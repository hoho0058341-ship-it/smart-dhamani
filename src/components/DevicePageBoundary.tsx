import { Component, type ErrorInfo, type ReactNode } from 'react';

interface DevicePageBoundaryProps {
  children: ReactNode;
  onClose: () => void;
}

interface DevicePageBoundaryState {
  hasError: boolean;
}

/**
 * v117 safety net for the unified device page: if rendering the page
 * ever throws for a specific warranty's data, the user sees a clear,
 * closable message instead of a silent dead button (the v116 failure
 * mode) or a full-app crash screen.
 */
export class DevicePageBoundary extends Component<
  DevicePageBoundaryProps,
  DevicePageBoundaryState
> {
  state: DevicePageBoundaryState = { hasError: false };

  static getDerivedStateFromError(): DevicePageBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Surfaced to the user via the fallback dialog below.
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/50 p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          className="w-full max-w-[420px] rounded-2xl border border-[#f5c2c7] bg-white p-6 text-center shadow-2xl"
        >
          <h2 className="text-[16px] font-extrabold text-[#9c2a2a]">
            تعذّر فتح صفحة الجهاز لهذا الضمان
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#4f6d5e]">
            حدث خطأ أثناء تجهيز بيانات هذا الجهاز. ضمانك وبياناتك سليمة — أغلق هذه
            الرسالة وحدّث البيانات ثم حاول مرة أخرى.
          </p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-[#1b6b3e] px-4 text-[13.5px] font-bold text-white hover:bg-[#155a34]"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }
}
