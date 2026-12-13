import React from 'react';
import { Compass, FlaskConical, Maximize2, Minimize2, Play, Sliders, Swords, Trophy } from 'lucide-react';
import { isNativeAndroidApk, vibrateAndroid } from '../hooks/useAndroidApp';

export const MAIN_MENU_GIFS = [
  '/assets/aistudio/file_00000000855c820eb9ce9c7e3c53f90d_5f896df0.gif',
  '/assets/aistudio/file_000000000c78820ea82c09ce922c4054_517f9b75.gif',
  '/assets/aistudio/file_000000001500820e9974d1761638213b_1b991742.gif',
] as const;

const MAIN_MENU_MOBILE_BACKDROPS = [
  '/assets/ui/versus/academia_nexus_bg.png',
  '/assets/ui/modes/combate_livre.png',
  '/assets/ui/modes/torneio.png',
] as const;

function isCompactMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    Math.min(window.innerWidth, window.innerHeight) <= 640
  );
}

export type MainMenuDestination =
  | 'story'
  | 'vs'
  | 'tournament'
  | 'test'
  | 'customize'
  | 'resume_battle';

interface MainMenuScreenProps {
  gifIndex: number;
  hasActiveBattle: boolean;
  gameDay: number;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSelectMode: (dest: MainMenuDestination) => void;
}

const MENU_ITEMS: Array<{
  id: MainMenuDestination;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'story',
    title: 'Modo História',
    subtitle: 'Ilha & Escola Academia Nexus',
    accent: 'hover:border-amber-400 hover:bg-amber-500/20',
    icon: Compass,
  },
  {
    id: 'vs',
    title: 'Modo VS',
    subtitle: 'Seleção de Lutadores & Arenas 3D',
    accent: 'hover:border-red-400 hover:bg-red-500/20',
    icon: Swords,
  },
  {
    id: 'tournament',
    title: 'Modo Torneio',
    subtitle: 'Copa Oficial da Academia Nexus',
    accent: 'hover:border-yellow-400 hover:bg-yellow-500/20',
    icon: Trophy,
  },
  {
    id: 'test',
    title: 'Modo Teste',
    subtitle: 'Visualizadores 3D & 200 Poderes',
    accent: 'hover:border-sky-400 hover:bg-sky-500/20',
    icon: FlaskConical,
  },
  {
    id: 'customize',
    title: 'Modificar Personagens',
    subtitle: 'Treinar, Subir Nível & Trocar Poderes',
    accent: 'hover:border-emerald-400 hover:bg-emerald-500/20',
    icon: Sliders,
  },
];

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  gifIndex,
  hasActiveBattle,
  gameDay,
  isFullscreen = false,
  onToggleFullscreen,
  onSelectMode,
}) => {
  const safeIndex = ((gifIndex % MAIN_MENU_GIFS.length) + MAIN_MENU_GIFS.length) % MAIN_MENU_GIFS.length;
  const useLightBackdrop = isCompactMobileDevice();
  const activeBackdrop = useLightBackdrop
    ? MAIN_MENU_MOBILE_BACKDROPS[safeIndex]
    : MAIN_MENU_GIFS[safeIndex];
  const isNative = isNativeAndroidApk();

  const handleModeTap = (dest: MainMenuDestination) => {
    vibrateAndroid(12);
    onSelectMode(dest);
  };

  return (
    <div className="safe-area-pad fixed inset-0 z-40 flex h-full w-full overflow-hidden bg-[#080a10] text-slate-100 select-none">
      {/* Full-bleed Background (lightweight single-frame PNG on mobile to prevent WebView OOM, animated GIF on desktop) */}
      <img
        key={activeBackdrop}
        src={activeBackdrop}
        alt="Academia Nexus"
        referrerPolicy="no-referrer"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Measured cinematic left-to-right scrim for crisp readability while showcasing the animated GIF on the right */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070910]/94 via-[#0a0e18]/68 to-[#070910]/18" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070910]/85 via-transparent to-[#070910]/45" />

      {/* Top-Right Fullscreen Button (only needed outside the native Android APK, which is always fullscreen) */}
      {!isNative && onToggleFullscreen && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2 sm:top-5 sm:right-6">
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia horizontal'}
            className="flex items-center gap-1.5 border border-white/25 bg-[#0e1422]/85 px-2.5 py-1.5 text-xs font-bold text-slate-100 shadow-lg transition-all active:scale-95 hover:border-amber-400 hover:bg-amber-500/20 whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Janela' : 'Tela Cheia'}</span>
          </button>
        </div>
      )}

      {/* Left Naruto Storm-Style Mode Selection Column */}
      <div className="relative z-10 flex h-full w-full max-w-[430px] flex-col justify-between overflow-y-auto px-5 py-4 sm:px-8 sm:py-6">
        {/* Title Emblem Header */}
        <div className="shrink-0">
          <p className="font-mono-num text-[11px] font-semibold tracking-wider text-amber-300/95">
            Dia {gameDay} · Seleção de Modo de Jogo
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-black tracking-wide text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)] sm:text-4xl">
            ACADEMIA NEXUS
          </h1>
          <p className="text-xs font-semibold tracking-widest text-amber-200/90 uppercase sm:text-sm">
            Ascensão dos Despertos
          </p>
        </div>

        {/* Slanted Storm-Style Action Buttons */}
        <nav
          aria-label="Modos de jogo"
          className="my-3 flex flex-col gap-2 sm:my-4 sm:gap-2.5"
        >
          {MENU_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleModeTap(item.id)}
                className={`group relative flex w-full -skew-x-10 items-center gap-3 border border-white/15 bg-[#0e1422]/86 px-4 py-2.5 text-left shadow-lg transition-all duration-150 active:scale-[0.98] hover:translate-x-2 hover:shadow-amber-500/15 focus-visible:outline-2 focus-visible:outline-amber-400 sm:px-5 sm:py-3 ${item.accent}`}
              >
                <div className="flex h-9 w-9 shrink-0 skew-x-10 items-center justify-center border border-amber-400/45 bg-gradient-to-br from-amber-500/25 to-red-600/25 text-amber-300 transition-transform duration-150 group-hover:scale-105">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0 flex-1 skew-x-10">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-[10px] font-bold text-amber-400/80">
                      0{idx + 1}
                    </span>
                    <span className="truncate font-display text-sm font-extrabold tracking-wide text-white sm:text-base">
                      {item.title}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-300/90">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Quiet Footer Action */}
        <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
          {hasActiveBattle ? (
            <button
              onClick={() => handleModeTap('resume_battle')}
              className="flex items-center gap-1.5 border border-amber-400/75 bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-amber-200 transition-colors active:scale-95 hover:bg-amber-500 hover:text-slate-950 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              Voltar para a Arena Atual
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">
              Escolha um modo para começar
            </span>
          )}
          <span className="font-mono-num text-[10px] text-slate-400/90">
            Cena {safeIndex + 1}/3
          </span>
        </div>
      </div>
    </div>
  );
};
