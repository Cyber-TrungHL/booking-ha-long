import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Bắt lỗi giao diện ngoài dự kiến, hiển thị trang lỗi thay vì màn hình trắng. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Booking Hạ Long] Lỗi giao diện', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center bg-ivory px-6">
        <div className="max-w-md text-center">
          <p className="eyebrow">Đã có lỗi xảy ra</p>
          <h1 className="mt-3 font-serif text-[32px] leading-tight text-navy">Trang chưa thể hiển thị</h1>
          <p className="mt-3 text-[15px] text-muted">Dữ liệu của bạn vẫn an toàn. Hãy tải lại trang, nếu lỗi lặp lại vui lòng liên hệ bộ phận hỗ trợ.</p>
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={() => location.reload()} className="h-11 rounded-button bg-teal px-5 text-[15px] font-semibold text-white hover:bg-teal-hover">
              Tải lại trang
            </button>
            <a href={import.meta.env.BASE_URL} className="grid h-11 place-items-center rounded-button border border-line-strong px-5 text-[15px] font-semibold text-navy hover:bg-white">
              Về trang chủ
            </a>
          </div>
        </div>
      </div>
    );
  }
}
