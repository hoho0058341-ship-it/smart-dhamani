import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone?: () => void;
}

/**
 * Brief branded splash screen showcasing the full DHAMANI logo on a seamless white canvas
 * with an emerald progress accent before smoothly fading into the application.
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'gone'>('visible');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const holdMs = prefersReduced ? 350 : 950;
    const fadeMs = prefersReduced ? 120 : 380;

    const fadeTimer = window.setTimeout(() => setPhase('fading'), holdMs);
    const doneTimer = window.setTimeout(() => {
      setPhase('gone');
      onDone?.();
    }, holdMs + fadeMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  if (phase === 'gone') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="جاري تحميل تطبيق ضماني الذكي | Smart Dhamani"
      className={`no-print fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-[380ms] ease-out ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center px-6">
        <img
          src={`${import.meta.env.BASE_URL}logo-full-trimmed.png`}
          alt="شعار ضماني الذكي | Smart Dhamani"
          className="h-auto w-[178px] select-none object-contain sm:w-[210px]"
        />
        <div className="mt-7 h-1 w-32 overflow-hidden rounded-full bg-[#e8f5ee]">
          <div className="h-full w-full origin-right animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-[#0f5132]" />
        </div>
        <p className="mt-3 text-[13px] font-bold text-[#0f5132]">
          ضماني الذكي <span className="text-[#c2dccd]">|</span>{' '}
          <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#198754]">
            Smart Dhamani
          </span>
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-[#0f5132]" aria-hidden="true" />
    </div>
  );
}
