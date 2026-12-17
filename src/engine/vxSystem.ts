/**
 * ============================================================================
 * VX (JONATHAN) — CONTROLE DOS QUATRO ELEMENTOS SYSTEM
 * Skins (purely cosmetic), 6 animated facial expressions, 4-element combat
 * registry, 10-tier progression ladder, 4 official combo chains, and exclusive
 * Clark Kenny competitive friendship interactions.
 * ============================================================================
 */

export const VX_STUDENT_ID = 'vx';

export type VxSkinId = 'uniforme_branco' | 'regata';

export type VxExpression =
  | 'neutra'
  | 'confiante'
  | 'provocadora'
  | 'irritada'
  | 'surpresa'
  | 'determinada';

export type VxElement = 'fogo' | 'agua' | 'terra' | 'ar';

export interface VxSkinDefinition {
  id: VxSkinId;
  name: string;
  shortLabel: string;
  description: string;
}

export const VX_SKINS: readonly VxSkinDefinition[] = [
  {
    id: 'uniforme_branco',
    name: 'Skin 01 — Uniforme Branco',
    shortLabel: 'Uniforme Branco',
    description:
      'Jaqueta branca aberta com detalhes dourados e brasão N da Academia Nexus, regata preta, calça branca, cinto preto com fivela dourada, botas brancas e acessórios prateados.',
  },
  {
    id: 'regata',
    name: 'Skin 02 — Regata',
    shortLabel: 'Regata',
    description:
      'Sem jaqueta, exibindo a regata preta ajustada e o físico atlético musculoso, mantendo calça branca, cinto preto, botas e corrente prateada.',
  },
] as const;

export const DEFAULT_VX_SKIN: VxSkinId = 'uniforme_branco';

export function resolveVxSkin(skinId?: string | null): VxSkinId {
  return skinId === 'regata' ? 'regata' : 'uniforme_branco';
}

export const VX_PALETTE = {
  skin: '#dfb18d',
  skinShadow: '#be8a64',
  hairBlack: '#12131a',
  hairRed: '#d91926',
  hairRedBright: '#ff2b3a',
  eyeBlue: '#1da1ff',
  eyeCyan: '#7dd3fc',
  jacketWhite: '#f1f3f8',
  jacketShade: '#d5dbe6',
  goldTrim: '#e5b832',
  tankBlack: '#16181f',
  pantsWhite: '#edf0f5',
  beltBlack: '#181a21',
  bootWhite: '#eaedf3',
  bootBlack: '#1b1d24',
  silver: '#cfd7e3',
} as const;

export const VX_ELEMENT_COLORS: Record<
  VxElement,
  { primary: string; secondary: string; label: string }
> = {
  fogo: { primary: '#ff521b', secondary: '#ffbd2e', label: 'Fogo' },
  agua: { primary: '#0ea5e9', secondary: '#7dd3fc', label: 'Água' },
  terra: { primary: '#b45309', secondary: '#d97706', label: 'Terra' },
  ar: { primary: '#bae6fd', secondary: '#ffffff', label: 'Ar' },
};

export interface VxMoveMeta {
  name: string;
  element: VxElement;
  role: 'close' | 'ranged' | 'aoe' | 'trap' | 'defense' | 'mobility';
  burn?: boolean;
  interrupt?: boolean;
  immobilize?: boolean;
  knockdown?: boolean;
  launchUp?: boolean;
  counterShield?: boolean;
}

export const VX_MOVE_REGISTRY: Record<string, VxMoveMeta> = {
  'Punho Incandescente': {
    name: 'Punho Incandescente',
    element: 'fogo',
    role: 'close',
    burn: true,
    interrupt: true,
  },
  'Dragão Carmesim': {
    name: 'Dragão Carmesim',
    element: 'fogo',
    role: 'ranged',
    burn: true,
  },
  'Inferno Circular': {
    name: 'Inferno Circular',
    element: 'fogo',
    role: 'aoe',
    burn: true,
  },
  'Lâmina Aquática': {
    name: 'Lâmina Aquática',
    element: 'agua',
    role: 'ranged',
  },
  'Prisão Oceânica': {
    name: 'Prisão Oceânica',
    element: 'agua',
    role: 'trap',
    immobilize: true,
  },
  'Tsunami Imperial': {
    name: 'Tsunami Imperial',
    element: 'agua',
    role: 'aoe',
    knockdown: true,
  },
  'Punho Titânico': {
    name: 'Punho Titânico',
    element: 'terra',
    role: 'close',
    knockdown: true,
  },
  'Espinhos Tectônicos': {
    name: 'Espinhos Tectônicos',
    element: 'terra',
    role: 'ranged',
    launchUp: true,
  },
  'Fortaleza Sísmica': {
    name: 'Fortaleza Sísmica',
    element: 'terra',
    role: 'defense',
    counterShield: true,
  },
  'Corte Celestial': {
    name: 'Corte Celestial',
    element: 'ar',
    role: 'ranged',
  },
  'Passo do Vendaval': {
    name: 'Passo do Vendaval',
    element: 'ar',
    role: 'mobility',
  },
  'Tornado Imperial': {
    name: 'Tornado Imperial',
    element: 'ar',
    role: 'aoe',
    launchUp: true,
  },
};

export function getVxMoveElement(techniqueName: string): VxElement {
  return VX_MOVE_REGISTRY[techniqueName]?.element ?? 'fogo';
}

/**
 * 4 Official Elemental Combo Chains executed dynamically by VX's AI when cooldowns & energy permit.
 */
export const VX_COMBO_CHAINS: ReadonlyArray<{
  id: string;
  label: string;
  steps: readonly string[];
  preferredMinDist: number;
  preferredMaxDist: number;
}> = [
  {
    id: 'combo_01',
    label: 'Combo 01 — Rajada Ígnea',
    steps: ['Passo do Vendaval', 'Punho Incandescente', 'Inferno Circular'],
    preferredMinDist: 2.0,
    preferredMaxDist: 8.5,
  },
  {
    id: 'combo_02',
    label: 'Combo 02 — Maré Tectônica',
    steps: ['Prisão Oceânica', 'Espinhos Tectônicos', 'Lâmina Aquática'],
    preferredMinDist: 3.5,
    preferredMaxDist: 10.5,
  },
  {
    id: 'combo_03',
    label: 'Combo 03 — Contra-Ataque Imperial',
    steps: ['Fortaleza Sísmica', 'Corte Celestial', 'Dragão Carmesim'],
    preferredMinDist: 1.5,
    preferredMaxDist: 9.5,
  },
  {
    id: 'combo_04',
    label: 'Combo 04 — Tempestade Oceânica',
    steps: ['Tornado Imperial', 'Tsunami Imperial'],
    preferredMinDist: 3.0,
    preferredMaxDist: 11.0,
  },
] as const;

export interface VxProgressionMilestone {
  level: number;
  title: string;
  summary: string;
}

export const VX_PROGRESSION_MILESTONES: readonly VxProgressionMilestone[] = [
  {
    level: 1,
    title: 'Domínio Elemental Inicial',
    summary: 'Acesso completo aos 4 elementos (12 ataques) com controle estratégico experiente.',
  },
  {
    level: 5,
    title: 'Soberania Elemental Desbloqueada',
    summary: 'Desbloqueia o Superataque cinematográfico Soberania Elemental — Colapso Absoluto (25% fixo).',
  },
  {
    level: 10,
    title: 'Precisão Elemental',
    summary: 'Melhoria na precisão dos ataques elementais e velocidade de projéteis.',
  },
  {
    level: 20,
    title: 'Eficiência Energética',
    summary: 'Redução no tempo de recarga das habilidades normais dos quatro elementos.',
  },
  {
    level: 30,
    title: 'Alcance Expandido',
    summary: 'Aumento no alcance efetivo das habilidades elementais de médio e longo alcance.',
  },
  {
    level: 40,
    title: 'Transição Fluida',
    summary: 'Melhoria na velocidade de troca entre Fogo, Água, Terra e Ar durante combos.',
  },
  {
    level: 50,
    title: 'Sinergia Elemental',
    summary: 'Aumento no impacto e eficiência das combinações elementais encadeadas.',
  },
  {
    level: 70,
    title: 'Mestre da Natureza',
    summary: 'Domínio elevado dos quatro elementos com resposta tática superior em qualquer distância.',
  },
  {
    level: 85,
    title: 'Soberania dos Elementos',
    summary: 'Combos elementais contínuos de alta eficiência e contra-ataques quase imediatos.',
  },
  {
    level: 100,
    title: 'Domínio Elemental Absoluto',
    summary: 'Controle máximo de Fogo, Água, Terra e Ar em batalha (Superataque mantido em 25% fixo).',
  },
] as const;

export interface VxProgressionBonuses {
  tierTitle: string;
  cooldownMultiplier: number;
  rangeBonus: number;
  normalDamageBonus: number;
  comboChainChance: number;
  precisionBonus: number;
}

/**
 * Computes VX's progression bonuses for normal attacks & AI mastery.
 * NOTE: Superattack damage is strictly unaffected (always fixed at 25% Max HP).
 */
export function getVxProgressionBonuses(level: number): VxProgressionBonuses {
  let tierTitle = VX_PROGRESSION_MILESTONES[0].title;
  for (const m of VX_PROGRESSION_MILESTONES) {
    if (level >= m.level) tierTitle = m.title;
  }

  return {
    tierTitle,
    cooldownMultiplier:
      level >= 100 ? 0.72 : level >= 85 ? 0.78 : level >= 70 ? 0.82 : level >= 40 ? 0.88 : level >= 20 ? 0.92 : 1.0,
    rangeBonus: level >= 70 ? 1.8 : level >= 30 ? 1.1 : 0,
    normalDamageBonus:
      level >= 100 ? 1.24 : level >= 85 ? 1.18 : level >= 70 ? 1.14 : level >= 50 ? 1.08 : 1.0,
    comboChainChance:
      level >= 85 ? 0.84 : level >= 50 ? 0.68 : level >= 40 ? 0.56 : 0.42,
    precisionBonus: level >= 10 ? 0.14 : 0,
  };
}

/**
 * Exclusive VX <-> Clark Kenny competitive friendship dialogues.
 */
export const VX_CLARK_INTRO_DIALOGUE: ReadonlyArray<{
  speakerId: 'arthur_montenegro' | 'vx';
  speakerName: string;
  line: string;
}> = [
  {
    speakerId: 'arthur_montenegro',
    speakerName: 'Clark Kenny',
    line: 'Quero ver se esses quatro elementos aguentam um soco meu.',
  },
  {
    speakerId: 'vx',
    speakerName: 'VX',
    line: 'Só um? Achei que você fosse mais forte.',
  },
  {
    speakerId: 'arthur_montenegro',
    speakerName: 'Clark Kenny',
    line: 'Gostei de você, novato.',
  },
  {
    speakerId: 'vx',
    speakerName: 'VX',
    line: 'Eu sei. Todo mundo gosta.',
  },
] as const;

export function isVxVsClarkMatch(idA: string, idB: string): boolean {
  return (
    (idA === 'vx' && idB === 'arthur_montenegro') ||
    (idA === 'arthur_montenegro' && idB === 'vx')
  );
}

export function getVxClarkVictoryQuote(
  winnerId: string | null,
  p1Id: string,
  p2Id: string,
): { speaker: string; line: string } | null {
  if (!winnerId || !isVxVsClarkMatch(p1Id, p2Id)) return null;
  if (winnerId === 'vx') {
    return {
      speaker: 'VX',
      line: 'Força bruta não resolve tudo, grandão.',
    };
  }
  if (winnerId === 'arthur_montenegro') {
    return {
      speaker: 'Clark Kenny',
      line: 'Quatro elementos e ainda faltou um: força!',
    };
  }
  return null;
}
