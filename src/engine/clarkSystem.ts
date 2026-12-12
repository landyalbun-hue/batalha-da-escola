import * as THREE from 'three';

/**
 * ============================================================================
 * CLARK KENNY — SUPERFORÇA SYSTEM, LIFTING PROGRESSION & SUNGLASSES PHYSICS
 * Reformulation of Arthur Montenegro (preserving internal ID 'arthur_montenegro')
 * ============================================================================
 */

export const CLARK_STUDENT_ID = 'arthur_montenegro';

export const CLARK_PALETTE = {
  redMain: '#C51B2D',
  redDark: '#790D19',
  white: '#EEEEEE',
  black: '#141414',
  hairBrown: '#50301F',
  hairHighlight: '#6E452E',
  lensDark: '#101014',
  chainSilver: '#BFC3CA',
  skinWarm: '#DFAA84',
  skinShadow: '#BA805B',
  eyeGreen: '#2E7D32',
  goldEmblem: '#EAB308',
} as const;

export type ClarkAbilityId =
  | 'colossalPunch'
  | 'environmentArsenal'
  | 'seismicRupture'
  | 'meteorUppercut'
  | 'supersonicImpact'
  | 'absoluteImpact';

export interface ClarkAbilityDef {
  id: ClarkAbilityId;
  name: string;
  level: number;
  cooldown: number; // ms
  summary: string;
}

export const CLARK_CONFIG = {
  name: 'Clark Kenny',
  previousName: 'Arthur Montenegro',
  height: 1.9,
  weight: 98,
  power: 'Superforça',
  uniform: 'red',
  maxLevel: 100,

  personality: {
    confidence: 95,
    charisma: 100,
    aggression: 55,
    extroversion: 95,
    shyness: 0,
    showmanship: 95,
  },

  liftingProgression: [
    [1, 500],
    [5, 1000],
    [10, 2000],
    [20, 5000],
    [35, 15000],
    [50, 50000],
    [75, 200000],
    [90, 500000],
    [100, 1000000],
  ] as readonly [number, number][],

  abilities: [
    {
      id: 'colossalPunch',
      name: 'Punho Colossal',
      level: 1,
      cooldown: 4000,
      summary: 'Soco concentrado devastador com onda de pressão, recuo intenso e tremor de câmera.',
    },
    {
      id: 'environmentArsenal',
      name: 'Arsenal do Ambiente',
      level: 5,
      cooldown: 6000,
      summary: 'Agarra, levanta e arremessa objetos reais do cenário respeitando o limite de peso do nível.',
    },
    {
      id: 'seismicRupture',
      name: 'Ruptura Sísmica',
      level: 15,
      cooldown: 10000,
      summary: 'Golpeia o chão com os dois punhos gerando rachaduras, fragmentos e onda circular de impacto.',
    },
    {
      id: 'meteorUppercut',
      name: 'Ascensão Meteórica',
      level: 30,
      cooldown: 8000,
      summary: 'Uppercut de lançamento vertical seguido de super-salto e esmagamento descendente.',
    },
    {
      id: 'supersonicImpact',
      name: 'Impacto Supersônico',
      level: 50,
      cooldown: 12000,
      summary: 'Palma supersônica que gera onda de pressão atmosférica, afasta inimigos e desvia projéteis leves.',
    },
    {
      id: 'absoluteImpact',
      name: 'Impacto Absoluto',
      level: 80,
      cooldown: 30000,
      summary: 'Salto colossal com queda de punho em velocidade extrema criando cratera e onda sísmica suprema.',
    },
  ] as readonly ClarkAbilityDef[],
} as const;

export type ClarkGlassesState = 'intact' | 'misaligned' | 'cracked' | 'dropped' | 'destroyed';
export type ClarkMood = 'relaxed' | 'serious';

export type ClarkExpression =
  | 'charming_smile'
  | 'smirk'
  | 'wink'
  | 'laugh'
  | 'confident'
  | 'surprise'
  | 'pain'
  | 'annoyed'
  | 'angry'
  | 'focused'
  | 'serious'
  | 'victory'
  | 'defeat';

export const CLARK_EXPRESSION_LABELS: Record<ClarkExpression, string> = {
  charming_smile: 'Sorriso Charmoso',
  smirk: 'Sorriso Provocador',
  wink: 'Piscadela',
  laugh: 'Risada',
  confident: 'Confiança',
  surprise: 'Surpresa',
  pain: 'Dor',
  annoyed: 'Irritação',
  angry: 'Raiva',
  focused: 'Concentração',
  serious: 'Sério',
  victory: 'Vitória',
  defeat: 'Derrota',
};

export const CLARK_GLASSES_LABELS: Record<ClarkGlassesState, string> = {
  intact: 'Intacto',
  misaligned: 'Desalinhado',
  cracked: 'Danificado',
  dropped: 'Derrubado',
  destroyed: 'Destruído',
};

export interface ClarkLiftableObject {
  id?: string;
  label?: string;
  massKg: number;
  liftable: boolean;
  destroyed: boolean;
  heldBy?: string | number | null;
}

export interface ClarkBattleState {
  mood: ClarkMood;
  glassesState: ClarkGlassesState;
  glassesIntegrity: number;
  glassesAttached: boolean;
  heldObject: ClarkLiftableObject | null;
  cooldowns: Record<string, number>;
}

export interface ClarkRuntimeState extends ClarkBattleState {
  expression: ClarkExpression;
  expressionTimer: number;
  tauntTimer: number;
  adjustGlassesTimer: number;
  pickupGlassesTimer: number;
  seriousTriggerReason: string | null;
  // Held physical arena prop tracking
  heldPropId: string | null;
  heldPropLabel: string | null;
  heldPropMassKg: number;
  carryTimer: number;
  pendingThrow: boolean;
  // Independent world-space dropped sunglasses physics
  droppedGlassesActive: boolean;
  droppedGlassesPos: THREE.Vector3;
  droppedGlassesVel: THREE.Vector3;
  droppedGlassesRot: THREE.Euler;
  droppedGlassesRotVel: THREE.Vector3;
  shatterTriggered: boolean;
  // Active signature move choreography
  activeSuperMove: ClarkAbilityId | null;
  superMoveTimer: number;
  superMoveHitDone: boolean;
  meteorPhase: 0 | 1 | 2;
  absolutePhase: 0 | 1 | 2;
}

/**
 * Exponential interpolation matching CLARK_CONFIG.liftingProgression (500 kg at Lv.1 -> 1,000,000 kg at Lv.100).
 */
export function getLiftingCapacity(level: number): number {
  const lv = Math.max(1, Math.min(100, Number(level) || 1));
  const table = CLARK_CONFIG.liftingProgression;

  for (let i = 0; i < table.length - 1; i++) {
    const [l1, w1] = table[i];
    const [l2, w2] = table[i + 1];

    if (lv >= l1 && lv <= l2) {
      const t = (lv - l1) / (l2 - l1);
      return Math.round(w1 * Math.pow(w2 / w1, t));
    }
  }
  return 1000000;
}

/**
 * Formats mass cleanly in Brazilian Portuguese ("500 kg", "15 toneladas", "1.000 toneladas").
 */
export function formatMassKg(kg: number): string {
  const safe = Math.max(0, Math.round(kg));
  if (safe < 1000) return `${safe} kg`;
  const tons = safe / 1000;
  if (tons >= 100) return `${Math.round(tons).toLocaleString('pt-BR')} t`;
  if (Number.isInteger(tons)) return `${tons.toLocaleString('pt-BR')} t`;
  return `${tons.toFixed(1).replace('.', ',')} t`;
}

export function formatMassLongPt(kg: number): string {
  const safe = Math.max(0, Math.round(kg));
  if (safe < 1000) return `${safe} kg`;
  const tons = safe / 1000;
  const formatted =
    tons >= 100 || Number.isInteger(tons)
      ? Math.round(tons).toLocaleString('pt-BR')
      : tons.toFixed(1).replace('.', ',');
  return `${formatted} ${tons === 1 ? 'tonelada' : 'toneladas'}`;
}

export function canLiftObject(
  clark: { level: number },
  object: ClarkLiftableObject | null | undefined,
): boolean {
  if (!object) return false;
  return (
    clark.level >= 5 &&
    object.liftable === true &&
    !object.destroyed &&
    !object.heldBy &&
    Number.isFinite(object.massKg) &&
    object.massKg > 0 &&
    object.massKg <= getLiftingCapacity(clark.level)
  );
}

export function createClarkBattleState(): ClarkBattleState {
  return {
    mood: 'relaxed',
    glassesState: 'intact',
    glassesIntegrity: 100,
    glassesAttached: true,
    heldObject: null,
    cooldowns: {},
  };
}

export function createClarkRuntimeState(): ClarkRuntimeState {
  return {
    ...createClarkBattleState(),
    expression: 'charming_smile',
    expressionTimer: 0,
    tauntTimer: 2.2,
    adjustGlassesTimer: 0,
    pickupGlassesTimer: 0,
    seriousTriggerReason: null,
    heldPropId: null,
    heldPropLabel: null,
    heldPropMassKg: 0,
    carryTimer: 0,
    pendingThrow: false,
    droppedGlassesActive: false,
    droppedGlassesPos: new THREE.Vector3(),
    droppedGlassesVel: new THREE.Vector3(),
    droppedGlassesRot: new THREE.Euler(),
    droppedGlassesRotVel: new THREE.Vector3(),
    shatterTriggered: false,
    activeSuperMove: null,
    superMoveTimer: 0,
    superMoveHitDone: false,
    meteorPhase: 0,
    absolutePhase: 0,
  };
}

export interface GlassesHitEvent {
  bodyPart: 'head' | 'body' | 'legs';
  impact: number; // 0..100 normalized intensity
  blocked?: boolean;
  evaded?: boolean;
}

/**
 * Applies physical damage to Clark's independent 3D sunglasses.
 * Dropping or destroying the glasses switches Clark's behavior to 'serious' (without granting any supernatural strength boost).
 */
export function damageGlasses(
  state: ClarkBattleState,
  hit: GlassesHitEvent,
): ClarkGlassesState | undefined {
  if (!state.glassesAttached) return undefined;
  if (hit.bodyPart !== 'head') return undefined;
  if (hit.blocked || hit.evaded) return undefined;

  const impact = Math.max(0, Math.min(100, hit.impact || 0));
  state.glassesIntegrity = Math.max(0, state.glassesIntegrity - impact);

  if (state.glassesIntegrity === 0) {
    state.glassesState = 'destroyed';
    state.glassesAttached = false;
    state.mood = 'serious';
  } else if (impact >= 45) {
    state.glassesState = 'dropped';
    state.glassesAttached = false;
    state.mood = 'serious';
  } else if (state.glassesIntegrity <= 55) {
    state.glassesState = 'cracked';
  } else if (state.glassesIntegrity <= 85) {
    state.glassesState = 'misaligned';
  }

  return state.glassesState;
}

export function getClarkAbilities(level: number): ClarkAbilityDef[] {
  const lv = Math.max(1, Math.min(100, Number(level) || 1));
  return CLARK_CONFIG.abilities.filter((ability) => lv >= ability.level);
}

export function getClarkNextAbility(level: number): ClarkAbilityDef | null {
  const lv = Math.max(1, Math.min(100, Number(level) || 1));
  return CLARK_CONFIG.abilities.find((ability) => lv < ability.level) || null;
}

export function getClarkCombatPersonality(state: Pick<ClarkBattleState, 'mood'>) {
  const base = CLARK_CONFIG.personality;
  if (state.mood === 'serious') {
    return {
      ...base,
      aggression: 85,
      showmanship: 10,
      focus: 100,
    };
  }
  return {
    ...base,
    focus: 65,
  };
}

/**
 * Normalized physical strength progression factor (0..1) from Level 1 to 100,
 * derived smoothly from log10(liftingCapacity / 500) so knockback, leap, shockwave radius
 * and throw impulse evolve smoothly without breaking combat balance.
 */
export function getClarkStrengthFactor(level: number): number {
  const cap = getLiftingCapacity(level);
  const ratio = Math.max(1, cap / 500);
  // log10(2000) ~= 3.301
  return Math.min(1, Math.log10(ratio) / Math.log10(2000));
}

export interface LiftingMilestoneDemo {
  level: number;
  massKg: number;
  label: string;
  objectKind:
    | 'barbell'
    | 'boulder'
    | 'steel_beam'
    | 'concrete_slab'
    | 'bus'
    | 'tank'
    | 'container'
    | 'bridge_pillar'
    | 'excavator';
}

export const CLARK_LIFT_MILESTONES: LiftingMilestoneDemo[] = [
  { level: 1, massKg: 500, label: 'Halter Colossal', objectKind: 'barbell' },
  { level: 5, massKg: 1000, label: 'Rocha Gigante', objectKind: 'boulder' },
  { level: 10, massKg: 2000, label: 'Viga de Aço', objectKind: 'steel_beam' },
  { level: 20, massKg: 5000, label: 'Bloco de Concreto', objectKind: 'concrete_slab' },
  { level: 35, massKg: 15000, label: 'Ônibus Urbano', objectKind: 'bus' },
  { level: 50, massKg: 50000, label: 'Tanque Blindado', objectKind: 'tank' },
  { level: 75, massKg: 200000, label: 'Contêiner Nexus', objectKind: 'container' },
  { level: 90, massKg: 500000, label: 'Pilar de Viaduto', objectKind: 'bridge_pillar' },
  { level: 100, massKg: 1000000, label: 'Escavadeira Colossal', objectKind: 'excavator' },
];
