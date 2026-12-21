import { ArenaId, ArenaMetadata } from '../../types/game';
import { ARENA_LIST } from '../../engine/arenaBuilder';
import { OFFICIAL_CHARACTER_PORTRAITS } from '../../utils/characterPortrait';

/**
 * Exact 20 fighters shown on Page 1 of Equipe A (Left 4x5 grid).
 * Row 1: Pedro, William, Clark Kenny, Helena
 * Row 2: Gabriel, Isadora, Miguel, Bianca
 * Row 3: Enzo, Clara, Samuel, Aurora
 * Row 4: Heitor, Serena, Theo, Naomi
 * Row 5: Prof. Jack, Lee, Malakor, Brutus
 */
export const TEAM_A_INITIAL_IDS: readonly string[] = [
  'pedro_azevedo',
  'william_duarte',
  'arthur_montenegro',
  'helena_vasconcelos',
  'gabriel_rocha',
  'isadora_black',
  'miguel_torres',
  'bianca_reis',
  'enzo_ribeiro',
  'clara_fernandes',
  'samuel_costa',
  'aurora_klein',
  'heitor_barbosa',
  'serena_valente',
  'theo_cardoso',
  'naomi_silva',
  'prof_jack',
  'lee_oito_portoes',
  'vilao_mahoraga',
  'brutus_colosso',
] as const;

/**
 * Exact 20 fighters shown on Page 1 of Equipe B (Right 4x5 grid).
 * Row 1: Dante, Luna, Victor, Sofia
 * Row 2: Nicolas, Vitória, Rafael, Alice
 * Row 3: Diego, Maya, Leonardo, Yumi
 * Row 4: Oliver, Akira, Luke, Bill
 * Row 5: Lucio Jonatham, Morkai, Mistushi, Maike
 */
export const TEAM_B_INITIAL_IDS: readonly string[] = [
  'dante_ferreira',
  'luna_martins',
  'victor_almeida',
  'sofia_nakamura',
  'nicolas_sato',
  'vitoria_campos',
  'rafael_mendes',
  'alice_moura',
  'diego_lopes',
  'maya_oliveira',
  'leonardo_cruz',
  'yumi_tanaka',
  'oliver_santos',
  'akira_moretti',
  'luke',
  'bill',
  'lucio_jonatham',
  'morkai',
  'mistushi',
  'maike',
] as const;

/**
 * Additional fighters beyond the original 40 (Page 3 on both Equipe A and Equipe B).
 */
export const TEAM_EXTRA_IDS: readonly string[] = ['vx'] as const;

/**
 * Dedicated Category — DEMÔNIOS PRIMORDIAIS (Page 4 on both Equipe A and Equipe B).
 */
export const TEAM_DEMONS_IDS: readonly string[] = [
  'gorath',
  'ignar',
  'zephyros',
  'thalass',
  'raikron',
  'sylvar',
  'nexus',
] as const;

/**
 * Exact 14-arena sequence for the 7x2 Arena Selection grid, mapped to original game IDs.
 */
export const VS_ARENA_ORDER: readonly ArenaId[] = [
  'grand_tournament',
  'industrial',
  'rooftop_academy',
  'subterranean_ruins',
  'cidade_clandestina',
  'campus_externo',
  'cidade_metropole',
  'cidade_destruida',
  'super_torneio',
  'campo_treinamento',
  'patio_escola',
  'vulcao_ilha',
  'floresta_ilha',
  'dimensao_vazio',
] as const;

export const VS_ARENA_IMAGES: Record<ArenaId, string> = {
  grand_tournament: '/assets/ui/arenas/grand_tournament_7d870fd6.png',
  industrial: '/assets/ui/arenas/industrial_3f1d1fcf.png',
  rooftop_academy: '/assets/ui/arenas/rooftop_academy_9df603c3.png',
  subterranean_ruins: '/assets/ui/arenas/subterranean_ruins_card.png',
  cidade_clandestina: '/assets/ui/arenas/cidade_clandestina_74f66269.png',
  campus_externo: '/assets/ui/arenas/campus_externo_ef3572ee.png',
  cidade_metropole: '/assets/ui/arenas/cidade_metropole_2f31f394.png',
  cidade_destruida: '/assets/ui/arenas/cidade_destruida_a446cadf.png',
  super_torneio: '/assets/ui/arenas/super_torneio_310ecb5b.png',
  campo_treinamento: '/assets/ui/arenas/campo_treinamento_e54ebbf6.png',
  patio_escola: '/assets/ui/arenas/patio_escola_119444f4.png',
  vulcao_ilha: '/assets/ui/arenas/vulcao_ilha_83c53ca2.png',
  floresta_ilha: '/assets/ui/arenas/floresta_ilha_5d7d0ad4.png',
  dimensao_vazio: '/assets/ui/arenas/dimensao_vazio_d885bfc5.png',
};

export const VS_FACADE_BG = '/assets/ui/versus/academia_nexus_bg.png';

export function getOrderedVsArenas(): ArenaMetadata[] {
  const byId = new Map<ArenaId, ArenaMetadata>();
  ARENA_LIST.forEach((a) => byId.set(a.id, a));
  return VS_ARENA_ORDER.map((id) => byId.get(id)).filter(
    (a): a is ArenaMetadata => Boolean(a),
  );
}

export function getVsArenaImage(arenaId: ArenaId): string {
  return VS_ARENA_IMAGES[arenaId] || VS_ARENA_IMAGES.grand_tournament;
}

export function isCompactMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    Math.min(window.innerWidth, window.innerHeight) <= 640
  );
}

let vsPreloadStarted = false;

/**
 * Preloads the 40 portrait PNGs and 14 arena thumbnails asynchronously on desktop.
 * Skipped on mobile/Android WebView so images decode lazily on demand without spiking RAM.
 */
export function preloadVsModeAssets(): void {
  if (vsPreloadStarted || typeof window === 'undefined' || isCompactMobileViewport()) return;
  vsPreloadStarted = true;

  const urls = [
    VS_FACADE_BG,
    ...Object.values(VS_ARENA_IMAGES),
    ...Object.values(OFFICIAL_CHARACTER_PORTRAITS),
  ];

  const batchSize = 6;
  let index = 0;

  const loadBatch = () => {
    const end = Math.min(urls.length, index + batchSize);
    for (let i = index; i < end; i++) {
      const img = new Image();
      img.decoding = 'async';
      img.src = urls[i];
    }
    index = end;
    if (index < urls.length) {
      window.setTimeout(loadBatch, 90);
    }
  };

  loadBatch();
}

function preloadSingleImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    if (!url || typeof window === 'undefined') {
      resolve();
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

/**
 * Ensures the selected fighters' portraits and arena image are decoded before transitioning into 3D combat.
 */
export async function loadBattleAssets(params: {
  fighterA: string;
  fighterB: string;
  arena: ArenaId;
  onProgress?: (pct: number) => void;
}): Promise<void> {
  const urls = [
    OFFICIAL_CHARACTER_PORTRAITS[params.fighterA] || '',
    OFFICIAL_CHARACTER_PORTRAITS[params.fighterB] || '',
    getVsArenaImage(params.arena),
  ];

  params.onProgress?.(20);
  await preloadSingleImage(urls[0]);
  params.onProgress?.(50);
  await preloadSingleImage(urls[1]);
  params.onProgress?.(80);
  await preloadSingleImage(urls[2]);
  params.onProgress?.(100);
}
