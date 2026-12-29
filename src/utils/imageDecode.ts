// Decoding QR / barcode from a still image (studio upload or camera photo).
//
// Multi-barcode: a full invoice photo can hold the ZATCA QR plus one
// linear serial barcode per product, so every variant is scanned for
// ALL codes, not just the first hit. Variants: the full frame (plain
// and enhanced), overlapping tiles (small serial barcodes survive the
// downscale), the bottom area where ZATCA QR usually sits, and the
// user-cropped region when provided. Native BarcodeDetector (QR +
// Code 128/39 + EAN) is preferred; jsQR is the QR-only fallback for
// browsers without it — on those, only the QR is read from the photo
// and serials are added with the serial scanner instead.

import type { DetectedCode } from './multiBarcode';

export type { DetectedCode };

export interface CropRegion {
  /** Fractions of the image size, 0..1. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BarcodeDetectorResult {
  rawValue: string;
  format?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

type JsQRFunction = typeof import('jsqr').default;

let jsQRPromise: Promise<JsQRFunction> | null = null;

function loadJsQR(): Promise<JsQRFunction> {
  if (!jsQRPromise) {
    jsQRPromise = import('jsqr').then((mod) => mod.default);
  }
  return jsQRPromise;
}

function createDetector(): BarcodeDetectorInstance | null {
  const Ctor = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8'] });
  } catch {
    return null;
  }
}

/** True when this device/browser can detect several barcodes in one photo. */
export function supportsMultiBarcode(): boolean {
  return createDetector() !== null;
}

/** Grayscale + contrast stretch in place. Exported for tests. */
export function applyGrayscaleContrast(data: Uint8ClampedArray): void {
  let min = 255;
  let max = 0;
  const lum = new Uint8ClampedArray(data.length / 4);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
    const v = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    lum[j] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = Math.max(1, max - min);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
    const v = Math.round(((lum[j] - min) / range) * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
}

interface Variant {
  canvas: HTMLCanvasElement;
  label: string;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return ctx ? [canvas, ctx] : null;
}

/** Draw a region of the source image, optionally rotated/upscaled/enhanced. */
function renderVariant(
  img: HTMLImageElement,
  region: CropRegion,
  opts: { rotation?: number; upscale?: boolean; enhance?: boolean }
): HTMLCanvasElement | null {
  const sx = region.x * img.naturalWidth;
  const sy = region.y * img.naturalHeight;
  const sw = Math.max(1, region.width * img.naturalWidth);
  const sh = Math.max(1, region.height * img.naturalHeight);
  const rotation = opts.rotation ?? 0;
  const swapped = rotation === 90 || rotation === 270;
  // Cap the longest edge; upscale small crops so modules stay readable.
  let scale = Math.min(1, 1600 / Math.max(sw, sh));
  if (opts.upscale) scale = Math.min(3, 1600 / Math.max(sw, sh));
  const dw = sw * scale;
  const dh = sh * scale;
  const made = makeCanvas(swapped ? dh : dw, swapped ? dw : dh);
  if (!made) return null;
  const [canvas, ctx] = made;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  if (opts.enhance) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyGrayscaleContrast(imageData.data);
    ctx.putImageData(imageData, 0, 0);
  }
  return canvas;
}

async function tryDecodeCanvasAll(
  canvas: HTMLCanvasElement,
  detector: BarcodeDetectorInstance | null
): Promise<DetectedCode[]> {
  if (detector) {
    try {
      const results = await detector.detect(canvas);
      const hits = results
        .filter((r) => r.rawValue)
        .map((r) => ({ rawValue: r.rawValue, format: r.format }));
      if (hits.length) return hits;
    } catch {
      // Fall through to jsQR.
    }
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const jsQR = await loadJsQR();
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code?.data ? [{ rawValue: code.data, format: 'qr_code' }] : [];
}

function loadImage(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Decode ALL QR/barcodes from an image data URL (multi-barcode).
 * With a crop region, only that region is scanned. Without one, the
 * full frame and overlapping tiles are scanned so the invoice QR and
 * every product serial barcode in the same photo are all returned,
 * de-duplicated. Returns [] when nothing decodes — never invent data.
 * Without native BarcodeDetector only the QR can be read (jsQR).
 */
export async function decodeAllBarcodesFromImage(
  dataUrl: string,
  crop?: CropRegion
): Promise<DetectedCode[]> {
  const img = await loadImage(dataUrl);
  if (!img || !img.naturalWidth) return [];
  const detector = createDetector();

  const regions: Array<{ region: CropRegion; label: string }> = crop
    ? [{ region: crop, label: 'crop' }]
    : [
        { region: { x: 0, y: 0, width: 1, height: 1 }, label: 'full' },
        // Overlapping tiles: a small serial barcode can vanish when the
        // whole invoice is downscaled, but reads clearly in its tile.
        { region: { x: 0, y: 0, width: 0.65, height: 0.65 }, label: 'tile-tl' },
        { region: { x: 0.35, y: 0, width: 0.65, height: 0.65 }, label: 'tile-tr' },
        { region: { x: 0, y: 0.35, width: 0.65, height: 0.65 }, label: 'tile-bl' },
        { region: { x: 0.35, y: 0.35, width: 0.65, height: 0.65 }, label: 'tile-br' },
        { region: { x: 0, y: 0.55, width: 1, height: 0.45 }, label: 'bottom' },
      ];

  const found: DetectedCode[] = [];
  const seen = new Set<string>();
  const collect = (codes: DetectedCode[]) => {
    for (const code of codes) {
      const key = `${code.format || ''}:${code.rawValue}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push(code);
    }
  };

  for (const { region, label } of regions) {
    const variants: Variant[] = [];
    const plain = renderVariant(img, region, {});
    if (plain) variants.push({ canvas: plain, label: `${label}-plain` });
    // Enhanced retry only where it earns its cost: full frame and crop.
    if (label === 'full' || label === 'crop') {
      const enhanced = renderVariant(img, region, { enhance: true, upscale: true });
      if (enhanced) variants.push({ canvas: enhanced, label: `${label}-enhanced` });
    }
    for (const variant of variants) {
      collect(await tryDecodeCanvasAll(variant.canvas, detector));
    }
    // A crop is one chosen area; the full scan keeps going through the
    // tiles so later serial barcodes are not missed.
    if (crop && found.length) return found;
  }
  if (found.length) return found;

  // Rotated retries on the most promising region (crop, else bottom).
  const focus = crop ?? { x: 0, y: 0.55, width: 1, height: 0.45 };
  for (const rotation of [90, 180, 270]) {
    const rotated = renderVariant(img, focus, { rotation, enhance: true, upscale: true });
    if (!rotated) continue;
    collect(await tryDecodeCanvasAll(rotated, detector));
    if (found.length) return found;
  }
  return found;
}

/**
 * Decode a single QR/barcode text from an image data URL.
 * QR payloads win over linear barcodes. Returns '' when nothing
 * decodes — callers must not invent data.
 */
export async function decodeImageDataUrl(
  dataUrl: string,
  crop?: CropRegion
): Promise<string> {
  const codes = await decodeAllBarcodesFromImage(dataUrl, crop);
  const qr = codes.find((c) => (c.format || '').toLowerCase() === 'qr_code');
  return qr?.rawValue ?? codes[0]?.rawValue ?? '';
}
