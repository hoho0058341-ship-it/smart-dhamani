import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected runtime error',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured and displayed via graceful recovery UI
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem('dhamani-warranties-v3');
      localStorage.removeItem('dhamani-claims-v3');
      localStorage.removeItem('dhamani-notif-states-v3');
      localStorage.removeItem('dhamani-portal-session-v1');
    } catch {
      // Ignore storage access restrictions
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#f4faf6] p-5 text-[#0f2e20]"
      >
        <div className="w-full max-w-[440px] rounded-2xl border border-[#dcebe2] bg-white p-6 text-center shadow-lg">
          <h1 className="text-[18px] font-extrabold text-[#0f5132]">
            تعذر عرض الصفحة مؤقتاً
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#4f6d5e]">
            حدث خطأ غير متوقع أثناء تحميل البيانات المحفوظة. يمكنك إعادة التحميل أو مسح ذاكرة
            البيانات المؤقتة لاستعادة التطبيق بأمان.
          </p>
          <p
            dir="ltr"
            className="mt-3 rounded-xl border border-[#f5c2c7] bg-[#fff5f5] px-3 py-2 font-mono text-[11px] text-[#b42318]"
          >
            {this.state.errorMessage}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[42px] rounded-xl bg-[#0f5132] px-5 text-[13px] font-bold text-white hover:bg-[#0b3e26]"
            >
              إعادة التحميل
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="min-h-[42px] rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 text-[13px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              إصلاح البيانات وإعادة التشغيل
            </button>
          </div>
        </div>
      </div>
    );
  }
}
