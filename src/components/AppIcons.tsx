import { useId } from 'react';

/**
 * Unified soft-3D icon set matching Hassan's reference sheet:
 * mint/emerald/gold gradients, thin dark outlines, top highlight.
 * Pure inline SVG (no images) so the app stays light and fast.
 */
function useIds() {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (name: string) => `${name}-${raw}`;
}

interface IconProps {
  className?: string;
}

const OUTLINE = '#14532d';

export function AllWarrantiesIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('doc')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9f2e4" />
        </linearGradient>
        <linearGradient id={id('rib')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={id('seal')} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <path d="M8 26l10-3v14l-10-3 4-4zM56 26l-10-3v14l10-3-4-4z" fill={`url(#${id('rib')})`} stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M17 8h22l9 9v39H17z" fill={`url(#${id('doc')})`} stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M39 8v9h9" fill="#bfe9d2" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="23" y="15" width="11" height="3.4" rx="1.7" fill="#34d399" />
      <path d="M23 25h18M23 31h18M23 37h12" stroke="#9fd8bb" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M23 47c3-3 5 2 8-1" fill="none" stroke="#047857" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M40 50l-3 9 6-3 6 3-3-9z" fill={`url(#${id('rib')})`} stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="43" cy="45" r="8.5" fill={`url(#${id('seal')})`} stroke="#92400e" strokeWidth="1.6" strokeDasharray="3 2.4" />
      <circle cx="43" cy="45" r="5.6" fill="#2d8f56" stroke="#0f4c2c" strokeWidth="1.2" />
      <path d="m40.2 45 2 2 3.8-4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="27" cy="14" rx="7" ry="3" fill="#fff" opacity="0.55" />
    </svg>
  );
}

export function ActiveShieldIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('sh')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="0.55" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <path d="M32 4 54 12v18c0 14-9.4 24.4-22 30C19.4 54.4 10 44 10 30V12z" fill={`url(#${id('sh')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 9.5 49 15.6V30c0 11.4-7.4 20-17 24.8C22.4 50 15 41.4 15 30V15.6z" fill="none" stroke="#a7f3d0" strokeWidth="1.6" opacity="0.8" />
      <ellipse cx="23" cy="17" rx="8" ry="4.5" fill="#fff" opacity="0.35" transform="rotate(-18 23 17)" />
      <path d="m21 32.5 7.5 7.5L44 24" fill="none" stroke="#ecfdf5" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 19l1.2 3 3 1.2-3 1.2L20 27.4l-1.2-3-3-1.2 3-1.2zM45 38l.9 2.2 2.2.9-2.2.9L45 44.2l-.9-2.2-2.2-.9 2.2-.9z" fill="#d1fae5" />
    </svg>
  );
}

export function ExpiringSoonIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.55" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <radialGradient id={id('face')} cx="0.4" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#fef3c7" />
        </radialGradient>
      </defs>
      <path d="M30 4 52 12v18c0 14-9.4 24.4-22 30C17.4 54.4 8 44 8 30V12z" fill={`url(#${id('gold')})`} stroke="#92400e" strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 9.5 47 15.6V30c0 11.4-7.4 20-17 24.8C20.4 50 13 41.4 13 30V15.6z" fill="none" stroke="#fde68a" strokeWidth="1.6" opacity="0.9" />
      <ellipse cx="21" cy="17" rx="7" ry="4" fill="#fff" opacity="0.4" transform="rotate(-18 21 17)" />
      <circle cx="30" cy="31" r="13" fill={`url(#${id('face')})`} stroke="#92400e" strokeWidth="1.8" />
      <path d="M30 22v2.6M30 37.4V40M21 31h2.6M36.4 31H39M23.6 24.6l1.9 1.9M34.5 35.5l1.9 1.9M36.4 24.6l-1.9 1.9" stroke="#b45309" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M30 24v7l5 3.4" fill="none" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30" cy="31" r="1.8" fill="#78350f" />
      <path d="M47 38h11l-2.2 4.6a5 5 0 0 1 0 4.8L58 52H47l2.2-4.6a5 5 0 0 0 0-4.8z" fill={`url(#${id('face')})`} stroke="#92400e" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M50.5 42h4l-1.6 3h-0.8zM50.8 49h3.4l1.4 2h-6.2z" fill="#f59e0b" />
    </svg>
  );
}

export function MyWarrantiesIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('sh')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="0.55" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#0f4c2c" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path d="M30 4 52 12v18c0 14-9.4 24.4-22 30C17.4 54.4 8 44 8 30V12z" fill={`url(#${id('sh')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 10 46.5 16v14c0 10.6-6.9 18.8-16.5 23.4C20.4 48.8 13.5 40.6 13.5 30V16z" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
      <ellipse cx="21" cy="17" rx="7" ry="4" fill="#fff" opacity="0.32" transform="rotate(-18 21 17)" />
      <path d="m20 31.5 7 7L42.5 23" fill="none" stroke="#ecfdf5" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M49 38l9 3.2V49c0 5.6-3.8 9.8-9 12-5.2-2.2-9-6.4-9-12v-7.8z" fill={`url(#${id('gold')})`} stroke="#92400e" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m44.5 49.5 3.2 3.2 5.8-6.2" fill="none" stroke="#0f4c2c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NotificationsIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('bell')} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#ccfbf1" />
          <stop offset="0.55" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#2d8f56" />
        </linearGradient>
        <radialGradient id={id('dot')} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="9" r="4.4" fill={`url(#${id('bell')})`} stroke={OUTLINE} strokeWidth="1.8" />
      <path d="M32 11c10 0 16 7.4 16 18v9l4.5 8h-41L16 38v-9c0-10.6 6-18 16-18z" fill={`url(#${id('bell')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="24" cy="24" rx="5" ry="9" fill="#fff" opacity="0.45" transform="rotate(-14 24 24)" />
      <path d="M15.5 42.5h33" stroke="#047857" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
      <circle cx="32" cy="52" r="5.4" fill={`url(#${id('bell')})`} stroke={OUTLINE} strokeWidth="1.8" />
      <circle cx="49" cy="16" r="6.4" fill={`url(#${id('dot')})`} stroke="#92400e" strokeWidth="1.6" />
      <circle cx="46.8" cy="13.8" r="1.8" fill="#fff" opacity="0.8" />
    </svg>
  );
}

export function TransferIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('arr')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={id('doc')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9f2e4" />
        </linearGradient>
        <radialGradient id={id('seal')} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <path d="M14 26a19 19 0 0 1 30-9.6" fill="none" stroke={`url(#${id('arr')})`} strokeWidth="6" strokeLinecap="round" />
      <path d="M50 38a19 19 0 0 1-30 9.6" fill="none" stroke={`url(#${id('arr')})`} strokeWidth="6" strokeLinecap="round" />
      <path d="M44 7.5 52.5 18 41 19zM20 56.5 11.5 46 23 45z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M24 18h13l6 6v22H24z" fill={`url(#${id('doc')})`} stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M37 18v6h6" fill="#bfe9d2" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M28.5 29h10M28.5 34h10M28.5 39h6" stroke="#9fd8bb" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M28.5 43c2-2 3.4 1.4 5.4-.6" fill="none" stroke="#047857" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M39 46l-2 6.4 4.4-2.2 4.4 2.2-2-6.4z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="41.4" cy="42.6" r="5.6" fill={`url(#${id('seal')})`} stroke="#92400e" strokeWidth="1.4" strokeDasharray="2.4 2" />
      <circle cx="41.4" cy="42.6" r="3.6" fill="#2d8f56" />
      <path d="m39.6 42.6 1.3 1.3 2.4-2.6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SettingsGearIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('gear')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#cbd5e1" />
          <stop offset="0.55" stopColor="#94a3b8" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <radialGradient id={id('hub')} cx="0.4" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e2e8f0" />
        </radialGradient>
      </defs>
      <path
        d="M37.5 6h-11l-1.8 7.2a24 24 0 0 0-5 2.4l-6.4-3.7-7.8 7.8 3.7 6.4a24 24 0 0 0-2.4 5L0 32.9v11l6.8 1.8a24 24 0 0 0 2.4 5l-3.7 6.4 7.8 7.8 6.4-3.7a24 24 0 0 0 5 2.4L26.5 71h11l1.8-7.2a24 24 0 0 0 5-2.4l6.4 3.7 7.8-7.8-3.7-6.4a24 24 0 0 0 2.4-5l6.8-1.8v-11l-6.8-1.8a24 24 0 0 0-2.4-5l3.7-6.4-7.8-7.8-6.4 3.7a24 24 0 0 0-5-2.4z"
        transform="translate(0,-7) scale(0.9) translate(3.5,3)"
        fill={`url(#${id('gear')})`}
        stroke="#475569"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="14.5" fill={`url(#${id('hub')})`} stroke="#475569" strokeWidth="1.8" />
      <ellipse cx="26" cy="24" rx="6" ry="3.4" fill="#fff" opacity="0.7" transform="rotate(-20 26 24)" />
      <path d="M23 27.5h18M23 36.5h18" stroke="#64748b" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="28" cy="27.5" r="3" fill="#f8fafc" stroke="#475569" strokeWidth="1.8" />
      <circle cx="37" cy="36.5" r="3" fill="#f8fafc" stroke="#475569" strokeWidth="1.8" />
    </svg>
  );
}

export function ScanInvoiceIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('frame')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={id('glow')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d1fae5" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="#6ee7b7" stopOpacity="0.45" />
          <stop offset="1" stopColor="#d1fae5" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect x="13" y="13" width="38" height="38" rx="4" fill={`url(#${id('glow')})`} />
      <path d="M8 22V14a6 6 0 0 1 6-6h8M42 8h8a6 6 0 0 1 6 6v8M56 42v8a6 6 0 0 1-6 6h-8M22 56h-8a6 6 0 0 1-6-6v-8" fill="none" stroke={`url(#${id('frame')})`} strokeWidth="5" strokeLinecap="round" />
      <path d="M20 19v9M24.5 19v9M29 19v9M33 19v9" stroke="#0f4c2c" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="38" y="18" width="9" height="9" rx="1.5" fill="none" stroke="#0f4c2c" strokeWidth="2.4" />
      <rect x="41" y="21" width="3" height="3" fill="#0f4c2c" />
      <rect x="18" y="37" width="9" height="9" rx="1.5" fill="none" stroke="#0f4c2c" strokeWidth="2.4" />
      <rect x="21" y="40" width="3" height="3" fill="#0f4c2c" />
      <path d="M31 38h4v4h-4zM38 38h3v3h-3zM44 41h3v3h-3zM31 45h3v3h-3zM38 46h4v2h-4zM45 47h2v2h-2z" fill="#0f4c2c" />
      <path d="M10 32h44" stroke="#2d8f56" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10 32h44" stroke="#a7f3d0" strokeWidth="6" strokeLinecap="round" opacity="0.35" />
    </svg>
  );
}

export function CloudSyncIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('cloud')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ecfdf5" />
          <stop offset="0.55" stopColor="#a7f3d0" />
          <stop offset="1" stopColor="#6ee7b7" />
        </linearGradient>
        <linearGradient id={id('sh')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <path d="M20 52a11 11 0 0 1-1.4-21.9A15 15 0 0 1 47 25a12.5 12.5 0 0 1 9 12.2A10.5 10.5 0 0 1 47 52z" fill={`url(#${id('cloud')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="30" cy="27" rx="9" ry="4.5" fill="#fff" opacity="0.65" transform="rotate(-12 30 27)" />
      <path d="M25 38a8.5 8.5 0 0 1 13.6-4.4M43 42a8.5 8.5 0 0 1-13.6 4.4" fill="none" stroke="#047857" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M39.5 28.5l.6 6-5.8-1.8zM28.5 51.5l-.6-6 5.8 1.8z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M50 6l9 3.2V17c0 6-3.9 10.4-9 12.6C44.9 27.4 41 23 41 17V9.2z" fill={`url(#${id('sh')})`} stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m45.4 17.4 3.4 3.4 6-6.4" fill="none" stroke="#ecfdf5" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DashboardGridIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={id('tile')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#2d8f56" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="50" height="50" rx="10" fill={`url(#${id('bg')})`} stroke={OUTLINE} strokeWidth="2" />
      <rect x="14" y="14" width="16" height="16" rx="4" fill={`url(#${id('tile')})`} stroke="#0f4c2c" strokeWidth="1.6" />
      <rect x="34" y="14" width="16" height="16" rx="4" fill={`url(#${id('tile')})`} stroke="#0f4c2c" strokeWidth="1.6" opacity="0.85" />
      <rect x="14" y="34" width="16" height="16" rx="4" fill={`url(#${id('tile')})`} stroke="#0f4c2c" strokeWidth="1.6" opacity="0.85" />
      <rect x="34" y="34" width="16" height="16" rx="4" fill={`url(#${id('tile')})`} stroke="#0f4c2c" strokeWidth="1.6" />
      <path d="M16 16l10 0-10 9z" fill="#fff" opacity="0.35" />
      <ellipse cx="24" cy="12" rx="10" ry="3" fill="#fff" opacity="0.22" />
    </svg>
  );
}

export function AddWarrantyIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('cert')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <radialGradient id={id('plus')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#2d8f56" />
        </radialGradient>
        <radialGradient id={id('seal')} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <rect x="5" y="12" width="46" height="38" rx="6" fill={`url(#${id('cert')})`} stroke={OUTLINE} strokeWidth="2" />
      <rect x="10" y="17" width="36" height="28" rx="4" fill="none" stroke="#6ee7b7" strokeWidth="1.5" opacity="0.8" />
      <path d="M19 24h18M16 31h24M16 37h14" stroke="#a7f3d0" strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="22" cy="17" rx="9" ry="3" fill="#fff" opacity="0.22" />
      <path d="M15 48l-2.4 7 5-2.6 5 2.6-2.4-7z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="17.6" cy="45" r="5.8" fill={`url(#${id('seal')})`} stroke="#92400e" strokeWidth="1.4" strokeDasharray="2.4 2" />
      <circle cx="17.6" cy="45" r="3.4" fill="#a7f3d0" stroke="#0f4c2c" strokeWidth="1.1" />
      <path d="M27 44c2.4-2.4 4 1.6 6.4-.8" fill="none" stroke="#d1fae5" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="49" cy="46" r="11.5" fill={`url(#${id('plus')})`} stroke={OUTLINE} strokeWidth="2" />
      <ellipse cx="44.5" cy="40" rx="4.5" ry="2.6" fill="#fff" opacity="0.45" transform="rotate(-20 44.5 40)" />
      <path d="M49 40.5v11M43.5 46h11" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export function ClaimsIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('board')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e7f6ee" />
        </linearGradient>
        <linearGradient id={id('clip')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="1" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      <rect x="13" y="9" width="38" height="49" rx="6" fill={`url(#${id('board')})`} stroke={OUTLINE} strokeWidth="2" />
      <path d="M19 16h20l7 7v30H19z" fill={`url(#${id('paper')})`} stroke="#0f4c2c" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M39 16v7h7" fill="#bfe9d2" stroke="#0f4c2c" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M24 27h15M24 33h17M24 39h17" stroke="#9fd8bb" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 48c2.6-2.6 4.4 1.8 7-.8" fill="none" stroke="#047857" strokeWidth="1.7" strokeLinecap="round" />
      <ellipse cx="39" cy="47" rx="5" ry="3.4" fill="none" stroke="#d97706" strokeWidth="1.7" transform="rotate(-14 39 47)" />
      <rect x="24" y="5" width="16" height="10" rx="4" fill={`url(#${id('clip')})`} stroke="#475569" strokeWidth="1.7" />
      <circle cx="32" cy="10" r="2.4" fill="#f8fafc" stroke="#475569" strokeWidth="1.4" />
      <ellipse cx="24" cy="14" rx="7" ry="2.6" fill="#fff" opacity="0.25" />
    </svg>
  );
}

export function OffersIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('tag')} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#0f4c2c" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path d="M13 15l9 3-4 8zM51 49l-9-3 4-8z" fill={`url(#${id('gold')})`} stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M40 6l18 18-26 26a7 7 0 0 1-10 0L8 36a7 7 0 0 1 0-10z" fill={`url(#${id('tag')})`} stroke="#b45309" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M39 12l13 13-24 24a4 4 0 0 1-6 0L9 36a4 4 0 0 1 0-6z" fill="none" stroke="#fbbf24" strokeWidth="1.6" opacity="0.9" />
      <ellipse cx="26" cy="20" rx="8" ry="3.6" fill="#fff" opacity="0.28" transform="rotate(-32 26 20)" />
      <circle cx="47" cy="17" r="4" fill="#fef3c7" stroke="#92400e" strokeWidth="1.8" />
      <path d="M47 17 60 4" stroke="#d97706" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 21l3 4.4 5.2-1-1 5.2 4.4 3-4.4 3 1 5.2-5.2-1-3 4.4-3-4.4-5.2 1 1-5.2-4.4-3 4.4-3-1-5.2 5.2 1z" fill={`url(#${id('gold')})`} stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M27.5 37.5l9-9" stroke="#0f4c2c" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28" cy="28.5" r="2.5" fill="none" stroke="#0f4c2c" strokeWidth="2.2" />
      <circle cx="36" cy="36.5" r="2.5" fill="none" stroke="#0f4c2c" strokeWidth="2.2" />
    </svg>
  );
}

export function RightsScaleIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('post')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="0.5" stopColor="#047857" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={id('pan')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path d="M32 5l3.4 5.4h-6.8z" fill={`url(#${id('post')})`} stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 16c7-3.4 14-4.6 22-4.6S47 12.6 54 16" fill="none" stroke={`url(#${id('post')})`} strokeWidth="4" strokeLinecap="round" />
      <path d="M10 16l2.6 2.8M54 16l-2.6 2.8" stroke="#047857" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="29" y="12" width="6" height="38" rx="3" fill={`url(#${id('post')})`} stroke={OUTLINE} strokeWidth="1.6" />
      <circle cx="32" cy="15" r="4.6" fill={`url(#${id('pan')})`} stroke="#92400e" strokeWidth="1.6" />
      <path d="M12 17 5 34M12 17l7 17M52 17l-7 17M52 17l7 17" stroke="#0f4c2c" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M2.5 34h19a9.5 7 0 0 1-19 0z" fill={`url(#${id('pan')})`} stroke="#92400e" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M42.5 34h19a9.5 7 0 0 1-19 0z" fill={`url(#${id('pan')})`} stroke="#92400e" strokeWidth="1.7" strokeLinejoin="round" />
      <ellipse cx="12" cy="36.5" rx="5.5" ry="1.8" fill="#fff" opacity="0.45" />
      <ellipse cx="52" cy="36.5" rx="5.5" ry="1.8" fill="#fff" opacity="0.45" />
      <path d="M24 50h16l3.4 7H20.6z" fill={`url(#${id('post')})`} stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
      <rect x="17" y="57" width="30" height="4" rx="2" fill="#064e3b" stroke={OUTLINE} strokeWidth="1.4" />
    </svg>
  );
}

export function PromoVideoIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('screen')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#2d8f56" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <radialGradient id={id('play')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#2d8f56" />
        </radialGradient>
      </defs>
      <rect x="5" y="13" width="54" height="38" rx="7" fill={`url(#${id('screen')})`} stroke={OUTLINE} strokeWidth="2" />
      <ellipse cx="24" cy="19" rx="11" ry="3.4" fill="#fff" opacity="0.22" />
      <g fill="#a7f3d0" opacity="0.75">
        <rect x="11" y="18" width="6" height="4" rx="1.4" />
        <rect x="47" y="18" width="6" height="4" rx="1.4" />
        <rect x="11" y="42" width="6" height="4" rx="1.4" />
        <rect x="47" y="42" width="6" height="4" rx="1.4" />
      </g>
      <circle cx="32" cy="32" r="12" fill={`url(#${id('play')})`} stroke="#0f4c2c" strokeWidth="1.8" />
      <ellipse cx="27.5" cy="25.5" rx="4.6" ry="2.6" fill="#fff" opacity="0.45" transform="rotate(-20 27.5 25.5)" />
      <path d="M28.5 25.5 40 32l-11.5 6.5z" fill="#fff" stroke="#d1fae5" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

export function ExpiredIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('gray')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#cbd5e1" />
          <stop offset="0.55" stopColor="#94a3b8" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <radialGradient id={id('face')} cx="0.4" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e2e8f0" />
        </radialGradient>
      </defs>
      <path d="M32 4 54 12v18c0 14-9.4 24.4-22 30C19.4 54.4 10 44 10 30V12z" fill={`url(#${id('gray')})`} stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 9.5 49 15.6V30c0 11.4-7.4 20-17 24.8C22.4 50 15 41.4 15 30V15.6z" fill="none" stroke="#e2e8f0" strokeWidth="1.6" opacity="0.9" />
      <ellipse cx="23" cy="17" rx="7" ry="4" fill="#fff" opacity="0.4" transform="rotate(-18 23 17)" />
      <circle cx="32" cy="32" r="13" fill={`url(#${id('face')})`} stroke="#475569" strokeWidth="1.8" />
      <path d="M26.5 26.5l11 11M37.5 26.5l-11 11" stroke="#dc2626" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function CustomersIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={id('face')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#fef3c7" /><stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
        <linearGradient id={id('side')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#a7f3d0" /><stop offset="1" stopColor="#2d8f56" />
        </linearGradient>
      </defs>
      <circle cx="15" cy="24" r="7" fill={`url(#${id('side')})`} stroke={OUTLINE} strokeWidth="1.8" />
      <circle cx="49" cy="24" r="7" fill={`url(#${id('side')})`} stroke={OUTLINE} strokeWidth="1.8" />
      <path d="M4 52c1.5-8 6-12 11-12s9.5 4 11 12zM38 52c1.5-8 6-12 11-12s9.5 4 11 12z" fill={`url(#${id('side')})`} stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="32" cy="20" r="10" fill={`url(#${id('face')})`} stroke="#92400e" strokeWidth="1.9" />
      <ellipse cx="28" cy="15" rx="4" ry="2.4" fill="#fff" opacity="0.55" transform="rotate(-18 28 15)" />
      <path d="M15 58c2-11 8.5-16 17-16s15 5 17 16z" fill={`url(#${id('body')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 42l-4 7 4 4 4-4z" fill="#ecfdf5" stroke="#0f4c2c" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

export function BranchesIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('shop')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d9f2e4" />
        </linearGradient>
        <linearGradient id={id('awn')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={id('pin')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <path d="M12 24l4-13h32l4 13a7 7 0 0 1-13 3.4A7.5 7.5 0 0 1 32 30a7.5 7.5 0 0 1-7-2.6A7 7 0 0 1 12 24z" fill={`url(#${id('awn')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 11l-2 14M42 11l2 14" stroke="#a7f3d0" strokeWidth="3" strokeLinecap="round" />
      <path d="M15 32v24h34V32" fill={`url(#${id('shop')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <rect x="20" y="38" width="10" height="10" rx="2" fill="#a7f3d0" stroke="#0f4c2c" strokeWidth="1.6" />
      <path d="M37 56V40a5 5 0 0 1 10 0v16z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M50 34c5 0 9 3.8 9 8.6 0 6.4-9 13.4-9 13.4s-9-7-9-13.4C41 37.8 45 34 50 34z" fill={`url(#${id('pin')})`} stroke="#92400e" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="50" cy="43" r="3.6" fill="#fffbeb" stroke="#92400e" strokeWidth="1.4" />
    </svg>
  );
}

export function WalletIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('wal')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#2d8f56" /><stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <radialGradient id={id('coin')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <circle cx="42" cy="13" r="9" fill={`url(#${id('coin')})`} stroke="#92400e" strokeWidth="1.8" />
      <path d="M42 8v10M38.5 10.5c1-1.4 6-1.4 7 0M38.5 15.5c1 1.4 6 1.4 7 0" fill="none" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 20a6 6 0 0 1 6-6h38a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill={`url(#${id('wal')})`} stroke={OUTLINE} strokeWidth="2" />
      <path d="M8 24h44" stroke="#6ee7b7" strokeWidth="2" opacity="0.7" />
      <ellipse cx="24" cy="20" rx="10" ry="3" fill="#fff" opacity="0.25" />
      <path d="M38 32h20v14H38a7 7 0 0 1 0-14z" fill="#ecfdf5" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="46" cy="39" r="3.4" fill={`url(#${id('coin')})`} stroke="#92400e" strokeWidth="1.4" />
    </svg>
  );
}

export function StoreIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('shop')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d9f2e4" />
        </linearGradient>
        <linearGradient id={id('awn')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={id('seal')} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <path d="M10 25l4.5-14h35L54 25a7.5 7.5 0 0 1-14.5 3.4A8 8 0 0 1 32 31a8 8 0 0 1-7.5-2.6A7.5 7.5 0 0 1 10 25z" fill={`url(#${id('awn')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M21 11l-2.4 15M43 11l2.4 15" stroke="#a7f3d0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M14 33v23h36V33" fill={`url(#${id('shop')})`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <rect x="19" y="39" width="11" height="11" rx="2" fill="#a7f3d0" stroke="#0f4c2c" strokeWidth="1.6" />
      <path d="M38 56V41a5 5 0 0 1 10 0v15z" fill="#2d8f56" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="52" cy="50" r="8" fill={`url(#${id('seal')})`} stroke="#92400e" strokeWidth="1.6" strokeDasharray="3 2.4" />
      <circle cx="52" cy="50" r="5" fill="#2d8f56" />
      <path d="m49.4 50 1.9 1.9 3.5-3.8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WhatsAppIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={id('bub')} cx="0.35" cy="0.28" r="1">
          <stop offset="0" stopColor="#6ee7b7" /><stop offset="0.55" stopColor="#25d366" /><stop offset="1" stopColor="#128c4a" />
        </radialGradient>
      </defs>
      <path d="M32 5a27 27 0 0 0-23 41.6L5 59l12.8-3.7A27 27 0 1 0 32 5z" fill={`url(#${id('bub')})`} stroke="#0b5c34" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="23" cy="16" rx="9" ry="4.5" fill="#fff" opacity="0.35" transform="rotate(-18 23 16)" />
      <path d="M21.5 17.5c.8-1.7 2.6-2.6 4.3-2l2.7 1c1 .4 1.6 1.4 1.4 2.5l-.7 3.2c-.2 1 .2 2 1 2.7a26 26 0 0 0 8.6 6.2c.9.4 2 .3 2.8-.3l2.5-1.9c.9-.7 2.1-.7 3-.1l2.5 1.7c1.4 1 1.8 2.9 1 4.4-1 1.8-2.9 3-5 3.2C34.4 39 25 29.6 25.9 18.5c.1-.4.3-.7.6-1z" fill="#ffffff" transform="translate(-3.5,4) scale(1.06)" />
    </svg>
  );
}

/** Charter of merchant & customer rights: royal-green scroll with a gold seal. */
export function CharterIcon({ className = 'h-11 w-11' }: IconProps) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id('scroll')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9f2e4" />
        </linearGradient>
        <linearGradient id={id('royal')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b6b3e" />
          <stop offset="1" stopColor="#0f4c2c" />
        </linearGradient>
        <radialGradient id={id('gold')} cx="0.35" cy="0.3" r="0.95">
          <stop offset="0" stopColor="#f0cb6c" />
          <stop offset="1" stopColor="#d4a63a" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="17" ry="3.4" fill="#0f4c2c" opacity="0.18" />
      <path d="M17 7h24a6 6 0 0 1 6 6v38a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6V13a6 6 0 0 1 6-6z" fill={`url(#${id('scroll')})`} stroke="#0f4c2c" strokeWidth="1.9" />
      <path d="M11 13a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v6H11z" fill={`url(#${id('royal')})`} stroke="#0f4c2c" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="24" y="11.2" width="16" height="3.6" rx="1.8" fill="#d4a63a" />
      <path d="M18 27h20M18 33.5h20M18 40h12" stroke="#9fd8bb" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 47c3-3 5 2 8-1" fill="none" stroke="#0f4c2c" strokeWidth="1.9" strokeLinecap="round" />
      <path d="m43 46-2.6 9.4 5.6-3 5.6 3L49 46z" fill={`url(#${id('royal')})`} stroke="#0f4c2c" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="46" cy="42" r="8.6" fill={`url(#${id('gold')})`} stroke="#0f4c2c" strokeWidth="1.6" strokeDasharray="3 2.4" />
      <circle cx="46" cy="42" r="5.7" fill="#0f4c2c" />
      <path d="m43.2 42 2 2 3.8-4" fill="none" stroke="#f0cb6c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="23" cy="23" rx="7" ry="2.8" fill="#fff" opacity="0.55" transform="rotate(-14 23 23)" />
    </svg>
  );
}
