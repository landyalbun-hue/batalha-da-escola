import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  FlaskConical,
  Maximize2,
  Minimize2,
  Play,
  Sliders,
  Swords,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { isNativeAndroidApk, vibrateAndroid } from '../hooks/useAndroidApp';

export interface MainMenuVideoEntry {
  id: string;
  characterName: string;
  videoUrl: string;
  posterUrl: string;
  objectPosition: string;
}

/**
 * Extensible registry of animated character background videos for the Mode Selection screen.
 * Add future character videos directly to this array and the rotation system will include them automatically.
 */
export const MAIN_MENU_VIDEOS: readonly MainMenuVideoEntry[] = [
  {
    id: 'pedro_l_lab',
    characterName: 'Pedro L',
    videoUrl: '/assets/aistudio/1000239460_f5015588.mp4',
    posterUrl: '/assets/ui/versus/academia_nexus_bg.png',
    objectPosition: 'center center',
  },
  {
    id: 'alice_moura_patio',
    characterName: 'Alice Moura',
    videoUrl: '/assets/aistudio/1000239489_069dd470.mp4',
    posterUrl: '/assets/ui/modes/combate_livre.png',
    objectPosition: 'center center',
  },
] as const;

/** Backwards-compatible alias for any external reference */
export const MAIN_MENU_GIFS = MAIN_MENU_VIDEOS;

/**
 * Picks a random video index that never repeats the immediately previous character.
 */
export function pickNextMenuVideoIndex(previousIndex: number): number {
  const count = MAIN_MENU_VIDEOS.length;
  if (count <= 1) return 0;
  if (count === 2) return previousIndex === 0 ? 1 : 0;
  let next = previousIndex;
  while (next === previousIndex) {
    next = Math.floor(Math.random() * count);
  }
  return next;
}

export type MainMenuDestination =
  | 'story'
  | 'vs'
  | 'creator'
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
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'story',
    title: 'Modo História',
    subtitle: 'Ilha & Escola Academia Nexus',
    icon: Compass,
  },
  {
    id: 'vs',
    title: 'Modo VS',
    subtitle: 'Seleção de Lutadores & Arenas 3D',
    icon: Swords,
  },
  {
    id: 'creator',
    title: 'Criador de Personagem',
    subtitle: 'Crie seu Desperto (1 Slot) para VS & História',
    icon: UserPlus,
  },
  {
    id: 'tournament',
    title: 'Modo Torneio',
    subtitle: 'Copa Oficial da Academia Nexus',
    icon: Trophy,
  },
  {
    id: 'test',
    title: 'Modo Teste',
    subtitle: 'Visualizadores 3D & 200 Poderes',
    icon: FlaskConical,
  },
  {
    id: 'customize',
    title: 'Modificar Personagens',
    subtitle: 'Treinar, Skins, Mega Ataques & Poderes',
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
  const safeIndex =
    ((gifIndex % MAIN_MENU_VIDEOS.length) + MAIN_MENU_VIDEOS.length) %
    MAIN_MENU_VIDEOS.length;
  const activeVideo = MAIN_MENU_VIDEOS[safeIndex];
  const isNative = isNativeAndroidApk();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  // Ensure smooth autoplay and strict resource cleanup when leaving the menu
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    setVideoReady(false);

    el.muted = true;
    el.defaultMuted = true;
    el.loop = true;
    el.playsInline = true;

    const tryPlay = () => {
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay may wait for first interaction on restricted browsers
        });
      }
    };

    tryPlay();

    const onVisibility = () => {
      if (document.hidden) {
        el.pause();
      } else {
        tryPlay();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore cleanup errors on already-detached elements
      }
    };
  }, [activeVideo.videoUrl]);

  const handleModeTap = (dest: MainMenuDestination) => {
    vibrateAndroid(12);
    onSelectMode(dest);
  };

  return (
    <div className="safe-area-pad fixed inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-[#050507] text-amber-50 select-none">
      {/* Full-bleed Animated Character Video Background (aspect-ratio preserved, muted, looped) */}
      <video
        ref={videoRef}
        key={activeVideo.id}
        src={activeVideo.videoUrl}
        poster={activeVideo.posterUrl}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onCanPlay={() => setVideoReady(true)}
        onLoadedData={() => setVideoReady(true)}
        style={{ objectPosition: activeVideo.objectPosition }}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
          videoReady ? 'opacity-100' : 'opacity-80'
        }`}
      />

      {/* Soft cinematic black-and-gold veil for effortless text legibility without hiding the character scene */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(7, 6, 9, 0.42) 0%, rgba(5, 5, 7, 0.72) 65%, rgba(3, 3, 5, 0.88) 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-black/80" />

      {/* Subtle gold architectural hairline frame */}
      <div className="pointer-events-none absolute inset-2.5 border border-[#d4af37]/20 sm:inset-4" />

      {/* Top-Right Fullscreen Action */}
      {!isNative && onToggleFullscreen && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2 sm:top-5 sm:right-6">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia horizontal'}
            className="flex items-center gap-1.5 border border-[#d4af37]/45 bg-black/75 px-3 py-1.5 text-xs font-semibold text-amber-100 backdrop-blur-sm transition-all duration-200 hover:border-[#f3d168] hover:bg-[#d4af37]/20 active:scale-95 whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#eab308]" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#eab308]" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Janela' : 'Tela Cheia'}
            </span>
          </button>
        </div>
      )}

      {/* Centered Vertically Scrollable Black & Gold Mode Selection Column */}
      <div className="relative z-10 flex h-full w-full flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto my-auto flex w-full max-w-[440px] flex-col items-center text-center">
          {/* Emblem Header */}
          <header className="mb-5 w-full shrink-0 sm:mb-6">
            <div className="mb-2 flex items-center justify-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#d4af37]" />
              <span className="font-mono-num text-[10px] font-semibold tracking-[0.26em] text-[#e6c567] uppercase sm:text-[11px]">
                Dia {gameDay} · Seleção de Modo
              </span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#d4af37]" />
            </div>

            <h1
              className="font-display text-3xl font-black tracking-[0.12em] uppercase sm:text-5xl"
              style={{
                background:
                  'linear-gradient(180deg, #fff8dc 0%, #f3d168 48%, #b8860b 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 4px 16px rgba(0, 0, 0, 0.9))',
              }}
            >
              ACADEMIA NEXUS
            </h1>

            <p className="mt-1 font-display text-[11px] font-bold tracking-[0.34em] text-amber-200/90 uppercase drop-shadow sm:text-xs">
              Ascensão dos Despertos
            </p>
          </header>

          {/* Centered Mode Buttons (All modes unlocked and freely accessible) */}
          <nav
            aria-label="Modos de jogo"
            className="flex w-full flex-col items-center gap-2.5 sm:gap-3"
          >
            {MENU_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModeTap(item.id)}
                  className="group relative flex w-full items-center gap-3.5 overflow-hidden border border-[#d4af37]/40 bg-[#09080b]/82 px-4 py-3 text-left shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f5d77a] hover:bg-[#141009]/92 hover:shadow-[0_10px_28px_rgba(212,175,55,0.22)] focus-visible:outline-2 focus-visible:outline-[#f5d77a] active:scale-[0.985] sm:px-5 sm:py-3.5"
                >
                  {/* Subtle gold shimmer bar on left edge */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#f7df8d] via-[#d4af37] to-[#8a6612] opacity-75 transition-opacity duration-200 group-hover:opacity-100"
                  />

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#d4af37]/50 bg-gradient-to-br from-[#d4af37]/25 via-[#7c5c12]/20 to-black/80 text-[#f3d168] transition-transform duration-200 group-hover:scale-105 group-hover:border-[#f7df8d]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-display text-sm font-extrabold tracking-wider text-white uppercase transition-colors group-hover:text-[#fbe49d] sm:text-base">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono-num text-[10px] font-bold text-[#d4af37]/75 group-hover:text-[#f5d77a]">
                        0{idx + 1}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-amber-100/70 group-hover:text-amber-100/90">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Optional Resume Battle Action & Subtle Footer */}
          <footer className="mt-5 flex w-full shrink-0 flex-col items-center gap-2.5 pb-1">
            {hasActiveBattle && (
              <button
                type="button"
                onClick={() => handleModeTap('resume_battle')}
                className="flex w-full items-center justify-center gap-2 border border-[#f3d168] bg-gradient-to-r from-[#8f6b18]/85 via-[#d4af37]/90 to-[#8f6b18]/85 px-4 py-2.5 font-display text-xs font-black tracking-widest text-black uppercase shadow-[0_6px_22px_rgba(212,175,55,0.3)] transition-all duration-200 hover:brightness-110 active:scale-[0.985]"
              >
                <Play className="h-3.5 w-3.5 fill-black" />
                Voltar para a Arena Atual
              </button>
            )}

            <div className="flex items-center justify-center gap-2 text-[10px] tracking-[0.2em] text-amber-200/60 uppercase">
              <span>{activeVideo.characterName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">41 Despertos</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
