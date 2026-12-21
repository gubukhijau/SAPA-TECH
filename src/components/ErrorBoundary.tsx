import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi kesalahan saat memuat bagian ini.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error.includes('Quota exceeded')
          ? 'Kuota harian database terlampaui. Kuota akan direset pada tengah malam waktu Pasifik.'
          : 'Terjadi kesalahan akses atau koneksi saat menyinkronkan dengan Firestore.';
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-6 py-16">
          <div className="nb-panel max-w-md w-full bg-[#FFFDF8] p-8">
            <h1 className="font-display text-xl font-extrabold text-[#14141A]">Halaman tidak dapat ditampilkan</h1>
            <p className="mt-2 text-sm text-[#52525B] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="nb-btn mt-6 px-5 py-2.5 text-sm font-bold bg-[#F7CE38] text-[#14141A] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
