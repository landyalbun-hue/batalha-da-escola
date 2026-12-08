import React, { useState } from 'react';
import { MonitorDown, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const isLocalFile = typeof window !== 'undefined' && window.location.protocol === 'file:';

  // Hide when already running as an installed standalone PC/mobile app or local offline HTML
  if (isInstalled || isLocalFile) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        title="Instalar Academia Nexus como programa no PC (janela própria, atalho na Área de Trabalho e modo offline)"
        className={
          compact
            ? 'flex items-center gap-1 border border-sky-400/80 bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 transition-colors hover:bg-sky-500/40 whitespace-nowrap'
            : 'flex items-center gap-1.5 border border-sky-400/80 bg-sky-500/20 px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/35 whitespace-nowrap'
        }
      >
        <MonitorDown className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        <span>{compact ? 'Instalar App' : 'Instalar no PC'}</span>
      </button>

      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-slate-600 bg-[#0e1522] p-5 text-left text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 font-display text-base font-bold text-sky-300">
                <MonitorDown className="h-4 w-4" />
                Instalar Academia Nexus como Programa
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:text-white"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                <p>1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.</p>
                <p>2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</p>
                <p>3. O jogo abrirá em tela cheia como aplicativo próprio.</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
                <p className="text-slate-200">
                  Abra o seu link da <strong>Vercel</strong> no <strong>Microsoft Edge</strong> ou <strong>Google Chrome</strong> para instalar o jogo como um programa real do Windows (com ícone na Área de Trabalho, Menu Iniciar, janela sem abas e funcionamento 100% offline):
                </p>
                <div className="space-y-1.5 border border-slate-700/80 bg-[#131c2d] p-3 text-slate-200">
                  <p>1. Clique no ícone de <strong>Instalar App</strong> (monitor com seta) no canto direito da barra de endereço — ou abra o menu <strong>⋮ / ⋯ → Aplicativos → Instalar Academia Nexus</strong>.</p>
                  <p>2. Confirme em <strong>Instalar</strong> e marque <strong>Criar atalho na Área de Trabalho</strong>.</p>
                  <p className="text-amber-300">
                    Dica: No Edge/Chrome a aceleração 3D também costuma vir ativada por padrão, rodando o simulador liso a 60 FPS!
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full bg-sky-500 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-40 flex items-center gap-1.5 border border-amber-400/80 bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Modo Offline Ativo</span>
    </div>
  );
};
