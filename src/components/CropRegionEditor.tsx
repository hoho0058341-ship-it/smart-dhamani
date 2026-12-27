import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Crop, Loader2, PencilLine, RotateCcw, ScanBarcode, Square, X } from 'lucide-react';
import type { CropRegion } from '../utils/imageDecode';

interface CropRegionEditorProps {
  imageUrl: string;
  lang: 'ar' | 'en';
  busy: boolean;
  onConfirm: (crop: CropRegion) => void;
  onManual: () => void;
  onCancel: () => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const MIN = 0.08;
const DEFAULT_CROP: CropRegion = { x: 0.25, y: 0.32, width: 0.5, height: 0.36 };

type Handle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLES: Array<{ id: Exclude<Handle, 'move'>; className: string; cursor: string }> = [
  { id: 'nw', className: '-top-3 -left-3', cursor: 'cursor-nwse-resize' },
  { id: 'n', className: '-top-3 left-1/2 -translate-x-1/2', cursor: 'cursor-ns-resize' },
  { id: 'ne', className: '-top-3 -right-3', cursor: 'cursor-nesw-resize' },
  { id: 'e', className: 'top-1/2 -right-3 -translate-y-1/2', cursor: 'cursor-ew-resize' },
  { id: 'se', className: '-bottom-3 -right-3', cursor: 'cursor-nwse-resize' },
  { id: 's', className: '-bottom-3 left-1/2 -translate-x-1/2', cursor: 'cursor-ns-resize' },
  { id: 'sw', className: '-bottom-3 -left-3', cursor: 'cursor-nesw-resize' },
  { id: 'w', className: 'top-1/2 -left-3 -translate-y-1/2', cursor: 'cursor-ew-resize' },
];

/**
 * Manual crop for the QR/barcode area: drag the box to move it, drag any
 * corner or edge to resize width and height freely. Quick presets for a
 * square QR and a horizontal barcode, a zoomed preview of the selection,
 * and touch-action:none so the page never scrolls while dragging.
 * Coordinates are fractions of the image.
 */
export function CropRegionEditor({
  imageUrl,
  lang,
  busy,
  onConfirm,
  onManual,
  onCancel,
}: CropRegionEditorProps) {
  const ar = lang === 'ar';
  const [crop, setCrop] = useState<CropRegion>(DEFAULT_CROP);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: Handle;
    startX: number;
    startY: number;
    start: CropRegion;
  } | null>(null);

  const onPointerDown = (mode: Handle) => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, start: crop };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame) return;
    e.preventDefault();
    const rect = frame.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const s = drag.start;
    if (drag.mode === 'move') {
      setCrop({
        ...s,
        x: clamp(s.x + dx, 0, 1 - s.width),
        y: clamp(s.y + dy, 0, 1 - s.height),
      });
      return;
    }
    let { x, y, width, height } = s;
    if (drag.mode.includes('e')) width = clamp(s.width + dx, MIN, 1 - s.x);
    if (drag.mode.includes('s')) height = clamp(s.height + dy, MIN, 1 - s.y);
    if (drag.mode.includes('w')) {
      const nx = clamp(s.x + dx, 0, s.x + s.width - MIN);
      width = s.width + (s.x - nx);
      x = nx;
    }
    if (drag.mode.includes('n')) {
      const ny = clamp(s.y + dy, 0, s.y + s.height - MIN);
      height = s.height + (s.y - ny);
      y = ny;
    }
    setCrop({ x, y, width, height });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const presetSquare = () => {
    // 1:1 in image pixels, centred on the current selection.
    const aspect = imgSize ? imgSize.h / imgSize.w : 1;
    const side = Math.min(0.7, 0.7 * aspect, 1);
    const width = clamp(side, MIN, 1);
    const height = clamp(width / aspect, MIN, 1);
    setCrop({
      x: clamp(crop.x + crop.width / 2 - width / 2, 0, 1 - width),
      y: clamp(crop.y + crop.height / 2 - height / 2, 0, 1 - height),
      width,
      height,
    });
  };

  const presetBarcode = () => {
    const width = 0.9;
    const height = 0.22;
    setCrop({
      x: (1 - width) / 2,
      y: clamp(crop.y + crop.height / 2 - height / 2, 0, 1 - height),
      width,
      height,
    });
  };

  const previewAspect =
    imgSize && crop.height > 0 ? (crop.width * imgSize.w) / (crop.height * imgSize.h) : 4 / 3;

  return (
    <section className="animate-modal-in rounded-2xl border-2 border-[#198754]/50 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-extrabold text-[#0f5132]">
            {ar ? 'حدّد منطقة رمز QR / الباركود' : 'Select the QR / barcode area'}
          </h3>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[#3f5c4d]">
            {ar
              ? 'حرّك الإطار فوق الرمز ثم اضغط «قصّ وإعادة المحاولة».'
              : 'Move the frame over the code, then tap “Crop & retry”.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={ar ? 'إلغاء' : 'Cancel'}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#dcebe2] text-[#3f5c4d] hover:bg-[#e8f5ee]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={presetSquare}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
        >
          <Square className="h-4 w-4" />
          {ar ? 'مربع QR (1:1)' : 'QR square (1:1)'}
        </button>
        <button
          type="button"
          onClick={presetBarcode}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
        >
          <ScanBarcode className="h-4 w-4" />
          {ar ? 'باركود أفقي' : 'Horizontal barcode'}
        </button>
        <button
          type="button"
          onClick={() => setCrop(DEFAULT_CROP)}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
        >
          <RotateCcw className="h-4 w-4" />
          {ar ? 'إعادة ضبط' : 'Reset'}
        </button>
      </div>

      <div
        ref={frameRef}
        className="relative mx-auto w-fit max-w-full touch-none select-none overflow-hidden rounded-xl border border-[#dcebe2] bg-[#0b291a]"
        style={{ touchAction: 'none' }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img
          src={imageUrl}
          alt=""
          className="block max-h-[44dvh] w-auto max-w-full touch-none"
          style={{ touchAction: 'none' }}
          draggable={false}
          onLoad={(e) =>
            setImgSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
          }
        />
        <div
          role="slider"
          aria-label={ar ? 'إطار القص' : 'Crop frame'}
          onPointerDown={onPointerDown('move')}
          className="absolute cursor-move touch-none border-2 border-[#34d399] bg-[#198754]/15 shadow-[0_0_0_9999px_rgba(8,32,21,0.45)]"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
            touchAction: 'none',
          }}
        >
          {HANDLES.map((h) => (
            <span
              key={h.id}
              onPointerDown={onPointerDown(h.id)}
              aria-hidden="true"
              className={`absolute grid h-7 w-7 touch-none place-items-center rounded-full border-2 border-white bg-[#198754] shadow ${h.className} ${h.cursor}`}
              style={{ touchAction: 'none' }}
            />
          ))}
        </div>
      </div>

      {/* Zoomed preview of the selected region */}
      <div className="mx-auto mt-3 w-full max-w-md">
        <p className="mb-1.5 text-[12px] font-bold text-[#3f5c4d]">
          {ar ? 'معاينة مكبّرة للمنطقة المحددة' : 'Zoomed preview of the selection'}
        </p>
        <div
          className="relative mx-auto overflow-hidden rounded-xl border border-[#dcebe2] bg-[#0b291a]"
          style={{
            aspectRatio: String(previewAspect),
            width: `min(100%, ${Math.round(160 * previewAspect)}px)`,
          }}
        >
          <img
            src={imageUrl}
            alt=""
            draggable={false}
            className="absolute max-w-none"
            style={{
              width: `${100 / crop.width}%`,
              left: `${(-crop.x / crop.width) * 100}%`,
              top: `${(-crop.y / crop.height) * 100}%`,
              height: `${100 / crop.height}%`,
              objectFit: 'fill',
            }}
          />
        </div>
      </div>

      <div className="sticky bottom-[84px] z-20 mt-4 flex flex-wrap gap-2 rounded-2xl bg-white/95 p-2 shadow-[0_-4px_20px_rgba(15,81,50,0.15)] backdrop-blur">
        <button
          type="button"
          disabled={busy}
          onClick={() => onConfirm(crop)}
          className="flex min-h-[48px] flex-1 basis-[55%] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#198754] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#146c43] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crop className="h-4 w-4" />}
          <span>{ar ? 'قصّ وإعادة المحاولة' : 'Crop & retry'}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="flex min-h-[48px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-white px-3 text-[14px] font-bold text-[#3f5c4d] transition-colors hover:bg-[#e8f5ee] disabled:opacity-60"
        >
          <X className="h-4 w-4" />
          <span>{ar ? 'إلغاء' : 'Cancel'}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onManual}
          className="flex min-h-[48px] flex-1 basis-[35%] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 text-[14px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee] disabled:opacity-60"
        >
          <PencilLine className="h-4 w-4" />
          <span>{ar ? 'إدخال يدوي' : 'Manual entry'}</span>
        </button>
      </div>
    </section>
  );
}
