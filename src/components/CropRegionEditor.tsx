import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Crop, Loader2, PencilLine, X } from 'lucide-react';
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

/**
 * Manual crop for the QR/barcode area: drag the box to move it, drag the
 * corner handle to resize. Coordinates are fractions of the image.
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
  // Default: bottom area, where the ZATCA QR usually is.
  const [crop, setCrop] = useState<CropRegion>({ x: 0.15, y: 0.5, width: 0.7, height: 0.45 });
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    start: CropRegion;
  } | null>(null);

  const onPointerDown = (mode: 'move' | 'resize') => (e: ReactPointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, start: crop };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame) return;
    const rect = frame.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    if (drag.mode === 'move') {
      setCrop({
        ...drag.start,
        x: clamp(drag.start.x + dx, 0, 1 - drag.start.width),
        y: clamp(drag.start.y + dy, 0, 1 - drag.start.height),
      });
    } else {
      setCrop({
        ...drag.start,
        width: clamp(drag.start.width + dx, 0.12, 1 - drag.start.x),
        height: clamp(drag.start.height + dy, 0.12, 1 - drag.start.y),
      });
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  return (
    <section className="animate-modal-in rounded-2xl border-2 border-[#198754]/50 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-extrabold text-[#0f5132]">
            {ar ? 'حدّد منطقة رمز QR / الباركود' : 'Select the QR / barcode area'}
          </h3>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[#3f5c4d]">
            {ar
              ? 'اسحب الإطار فوق الرمز، وكبّره أو صغّره من الزاوية، ثم اضغط «قصّ وإعادة المحاولة».'
              : 'Drag the frame over the code, resize from the corner, then tap “Crop & retry”.'}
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

      <div
        ref={frameRef}
        className="relative mx-auto w-full max-w-md touch-none select-none overflow-hidden rounded-xl border border-[#dcebe2] bg-[#0b291a]"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img src={imageUrl} alt="" className="block w-full" draggable={false} />
        <div
          role="slider"
          aria-label={ar ? 'إطار القص' : 'Crop frame'}
          onPointerDown={onPointerDown('move')}
          className="absolute cursor-move border-2 border-[#34d399] bg-[#198754]/15 shadow-[0_0_0_9999px_rgba(8,32,21,0.45)]"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
          }}
        >
          <span
            onPointerDown={onPointerDown('resize')}
            aria-hidden="true"
            className="absolute -bottom-3 -end-3 grid h-7 w-7 cursor-nwse-resize place-items-center rounded-full border-2 border-white bg-[#198754] text-white shadow"
          >
            <Crop className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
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
