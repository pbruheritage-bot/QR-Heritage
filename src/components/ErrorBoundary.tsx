import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Phone, RotateCcw } from 'lucide-react';
import { HOTEL_PHONE_DISPLAY, HOTEL_PHONE_HREF } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application error caught by ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h1 className="text-lg font-semibold text-[#0F2544]">
              เกิดข้อผิดพลาดชั่วคราว
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              ระบบไม่สามารถโหลดข้อมูลได้ในขณะนี้ กรุณาลองรีเฟรชหน้าเว็บอีกครั้ง หรือติดต่อฟร้อนเพื่อขอความช่วยเหลือ
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>โหลดหน้าเว็บใหม่</span>
              </button>
              <a
                href={HOTEL_PHONE_HREF}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0F2544] hover:bg-slate-50 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#8F6D2E]" />
                <span>โทรติดต่อฟร้อน {HOTEL_PHONE_DISPLAY}</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
