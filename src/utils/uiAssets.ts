export const UI_MODE_BACKGROUNDS = {
  vs: '/assets/ui/modes/combate_livre.png',
  tournament: '/assets/ui/modes/torneio.png',
  test: '/assets/ui/modes/treinamento.png',
  story: '/assets/ui/modes/historia.png',
  customize: '/assets/ui/modes/personagens.png',
} as const;

export const UI_VERSUS_BACKGROUNDS = {
  courtyard: '/assets/ui/versus/academia_nexus_bg.png',
  tournament: '/assets/ui/versus/torneio_arena_bg.png',
} as const;

export const UI_EFFECT_ASSETS = {
  portraitFrame: '/assets/ui/effects/portrait_frame.png',
} as const;

let preloaded = false;

/**
 * Gently warms only the 5 lightweight mode background PNGs (~1MB total) one-by-one
 * so mode transitions stay instant without causing a mobile RAM spike.
 * The 40 character portraits load lazily on demand inside the VS Character Select screen.
 */
export function preloadMenuAssets(): void {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;

  const urls: string[] = [...Object.values(UI_MODE_BACKGROUNDS)];
  urls.forEach((src, idx) => {
    window.setTimeout(() => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }, idx * 140);
  });
}
