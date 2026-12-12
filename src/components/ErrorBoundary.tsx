import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao carregar o jogo.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Academia Nexus ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#070a12] p-6 text-center text-slate-100">
          <div className="max-w-md border border-amber-400/50 bg-[#0d1324] p-6 shadow-2xl">
            <h1 className="font-display text-xl font-black tracking-wider text-amber-300 uppercase">
              Academia Nexus
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Ocorreu um erro temporário ao inicializar a tela.
            </p>
            {this.state.message && (
              <p className="mt-2 break-words bg-black/40 p-2 font-mono text-[11px] text-rose-300">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 border border-amber-400 bg-amber-500 px-5 py-2 font-display text-xs font-black tracking-wider text-slate-950 uppercase hover:bg-amber-400"
            >
              Recarregar Jogo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
