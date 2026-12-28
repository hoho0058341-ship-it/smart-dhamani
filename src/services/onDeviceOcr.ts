/**
 * On-device invoice OCR (free, no Blaze, no card).
 *
 * The Tesseract engine + Arabic/English language files are downloaded
 * lazily the first time the user presses the OCR button, then cached
 * by the browser/app (IndexedDB), so app startup and the camera stay
 * fast. The photo never leaves the phone.
 */
import { extractOcrFields, type OcrExtractedFields } from '../utils/ocrFields';

export type OcrStage = 'preparing' | 'reading';

export interface OnDeviceOcrResult {
  fields: OcrExtractedFields;
  /** Length of recognized text; 0 means nothing readable was found. */
  textLength: number;
}

type TesseractWorker = {
  recognize: (
    image: string,
    options?: Record<string, unknown>,
    output?: Record<string, unknown>
  ) => Promise<{ data: { text: string } }>;
  setParameters?: (params: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};

let workerPromise: Promise<TesseractWorker> | null = null;
let progressHandler: ((stage: OcrStage, progress: number) => void) | null = null;

async function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker(['ara', 'eng'], undefined, {
        logger: (m: { status?: string; progress?: number }) => {
          if (!progressHandler) return;
          const status = m.status || '';
          if (status === 'recognizing text') {
            progressHandler('reading', m.progress ?? 0);
          } else {
            progressHandler('preparing', m.progress ?? 0);
          }
        },
      });
      // Full-page invoice: uniform block of text, preserve spacing so
      // label/value lines stay together for field extraction.
      await (worker as unknown as TesseractWorker)
        .setParameters?.({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
        .catch(() => undefined);
      return worker as unknown as TesseractWorker;
    })();
    // A failed first download (offline) must not poison later retries.
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/**
 * Light preprocessing: upscale small photos, cap huge ones, grayscale +
 * contrast stretch. Keeps Arabic print readable without heavy work.
 */
async function preprocessImage(dataUrl: string): Promise<string> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image-load'));
      el.src = dataUrl;
    });
    const maxSide = 2800;
    const minWidth = 1600;
    let scale = 1;
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (longest > maxSide) scale = maxSide / longest;
    else if (img.naturalWidth > 0 && img.naturalWidth < minWidth) {
      scale = Math.min(2, minWidth / img.naturalWidth);
    }
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const px = imageData.data;
    for (let i = 0; i < px.length; i += 4) {
      const gray = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      // Mild contrast stretch around mid-gray; no hard binarization,
      // which tends to break thin Arabic strokes.
      const stretched = Math.max(0, Math.min(255, (gray - 128) * 1.35 + 128));
      px[i] = stretched;
      px[i + 1] = stretched;
      px[i + 2] = stretched;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return dataUrl;
  }
}

const OCR_TIMEOUT_MS = 150_000;

export async function runOnDeviceOcr(
  dataUrl: string,
  onProgress?: (stage: OcrStage, progress: number) => void
): Promise<OnDeviceOcrResult> {
  progressHandler = onProgress ?? null;
  try {
    onProgress?.('preparing', 0);
    const [worker, prepared] = await Promise.all([getWorker(), preprocessImage(dataUrl)]);
    onProgress?.('reading', 0);
    const result = await Promise.race([
      worker.recognize(prepared),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('ocr-timeout')), OCR_TIMEOUT_MS)
      ),
    ]);
    const text = result?.data?.text || '';
    return { fields: extractOcrFields(text), textLength: text.trim().length };
  } catch (err) {
    // Drop a stuck worker so the next press starts clean.
    if (workerPromise) {
      const stuck = workerPromise;
      workerPromise = null;
      stuck.then((w) => w.terminate()).catch(() => undefined);
    }
    throw err;
  } finally {
    progressHandler = null;
  }
}
