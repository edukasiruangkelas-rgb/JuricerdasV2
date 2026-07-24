import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  props: Props;
  state: State;

  constructor(props: Props) {
    super(props);
    this.props = props;
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-8">
          <div className="bg-white rounded-2xl p-12 border border-slate-100 text-center max-w-lg shadow-lg">
            <div className="w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-rose-600" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 mb-2">Terjadi Kesalahan</h2>
            <p className="text-sm text-slate-500 mb-6">
              Aplikasi mengalami error yang tidak terduga. Silakan muat ulang halaman.
            </p>
            {this.state.error && (
              <details className="mb-6 text-left">
                <summary className="text-[11px] font-bold text-slate-400 cursor-pointer hover:text-slate-600">
                  Detail Error
                </summary>
                <pre className="mt-2 p-3 bg-slate-50 rounded-lg text-[10px] text-red-600 font-mono overflow-x-auto max-h-40 overflow-y-auto">
                  {this.state.error.message}
                  {"\n"}
                  {this.state.error.stack?.split("\n").slice(0, 5).join("\n")}
                </pre>
              </details>
            )}
            <button
              onClick={this.handleReload}
              className="bg-[#1E62D4] hover:bg-[#1552BA] text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 text-sm mx-auto shadow-lg shadow-blue-500/15 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

// HOC untuk wrap per-page
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: React.ReactNode
): React.FC<P> {
  return function WrappedComponent(props: P) {
    return (
      <ErrorBoundary>
        <Component {...props} />
      </ErrorBoundary>
    );
  };
}
