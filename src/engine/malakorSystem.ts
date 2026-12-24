import type { PowerTechnique } from '../types/game';

/**
 * MALAKOR — ADAPTAÇÃO EVOLUTIVA & REAFIRMAÇÃO SUPREMA
 * Complete, independent biological adaptation & transformation state machine.
 *
 * STRICT RULES:
 * - Always starts every battle in 'HUMANO' with 0% adaptation and empty resistances.
 * - Tracks 14 independent damage types; adapting to one NEVER builds resistance to another.
 * - Transformation ('Reafirmação Suprema') is STRICTLY LOCKED while the 1st life bar > 0
 *   (hp > maxHp * 0.5). Reaching 100% adaptation in Human form NEVER triggers transformation.
 * - Automatically triggers ONCE per battle the instant the 1st life bar is destroyed
 *   (hp <= maxHp * 0.5 && hp > 0).
 * - Permanent until battle end; NEVER reverts to Human during combat; NEVER restores the lost
 *   1st life bar (all healing is capped at maxHp * 0.5 once transformed).
 */

export type MalakorFormState = 'HUMANO' | 'TRANSFORMANDO' | 'TRANSFORMADO';

export type MalakorDamageType =
  | 'impacto_fisico'
  | 'corte'
  | 'perfuracao'
  | 'fogo'
  | 'gelo'
  | 'eletricidade'
  | 'magnetismo'
  | 'gravidade'
  | 'pressao'
  | 'energia'
  | 'mental'
  | 'espacial'
  | 'temporal'
  | 'outro';

export type MalakorExpression =
  | 'neutro'
  | 'serio'
  | 'sorriso_arrogante'
  | 'irritado'
  | 'surpreso'
  | 'furia'
  | 'dor'
  | 'confiante'
  | 'desprezo'
  | 'concentrado'
  | 'sorriso_sombrio'
  | 'determinacao';

export const MALAKOR_DAMAGE_TYPE_LABELS: Record<MalakorDamageType, string> = {
  impacto_fisico: 'Impacto Físico',
  corte: 'Corte',
  perfuracao: 'Perfuração',
  fogo: 'Fogo',
  gelo: 'Gelo',
  eletricidade: 'Eletricidade',
  magnetismo: 'Magnetismo',
  gravidade: 'Gravidade',
  pressao: 'Pressão',
  energia: 'Energia',
  mental: 'Mental',
  espacial: 'Espacial',
  temporal: 'Temporal',
  outro: 'Híbrido',
};

export const MALAKOR_PORTRAITS = {
  human: '/assets/aistudio/35_Malakor_cffa2bc8.png',
  transformed: '/assets/ui/portraits/malakor_reafirmacao.jpg',
};

export const MALAKOR_CONFIG = {
  human: {
    heightMeters: 1.92,
    weightKg: 92,
    strengthMultiplier: 1.0,
    speedMultiplier: 1.0,
    defenseDivisor: 1.0,
    adaptationSpeed: 1.0,
    maxResistance: 0.6, // 60% max resistance per damage type in Human form
    colliderRadius: 0.5,
  },
  transformed: {
    heightMeters: 3.8,
    strengthMultiplier: 2.5,
    speedMultiplier: 1.5,
    defenseDivisor: 1.5,
    adaptationSpeed: 2.0,
    maxResistance: 0.9, // 90% max resistance per damage type in Transformed form
    colliderRadius: 0.88,
  },
  cutsceneDurationSec: 15.0,
  cutsceneDialogue: 'Você realmente acreditou que poderia me derrotar?',
  cutsceneBanner: 'MALAKOR — REAFIRMAÇÃO SUPREMA',
  maxTempAttackBuff: 1.45,
  maxTempSpeedBuff: 1.35,
  maxTempDefenseDivisor: 1.45,
  regenCapPerCastPct: 0.14,
} as const;

export interface MalakorDamageRecord {
  exposure: number; // 0..100 adaptation progress for this specific damage type
  resistance: number; // 0..0.60 (human) or 0..0.90 (transformed)
  hitsReceived: number;
  recentHits: number;
  lastHitTime: number;
}

export interface MalakorRuntimeState {
  form: MalakorFormState;
  firstBarDestroyed: boolean;
  transformationUsed: boolean;
  transformProgress: number; // 0..1 across 15s cinematic
  generalAdaptation: number; // 0..100 overall organism evolution
  scarStage: 1 | 2 | 3 | 4 | 5;
  expression: MalakorExpression;
  expressionHoldTimer: number;
  damageRecords: Partial<Record<MalakorDamageType, MalakorDamageRecord>>;
  lastReceivedDamageType: MalakorDamageType | null;
  lastHitTimestamp: number;
  consecutiveSameTypeHits: number;

  // Active tactical timers (strictly non-infinite & bounded)
  absorptionWindowTimer: number;
  absorptionSupreme: boolean;
  absorbedBuffTimer: number;
  absorbedAttackMult: number;
  bodyEvolutionTimer: number;
  counterWindowTimer: number;
  predatorTimer: number;
  domainTimer: number;
  domainCenterX: number;
  domainCenterZ: number;
  domainRadius: number;
  regenGlowTimer: number;
  energyBladesTimer: number;
  boneBladeChargeTimer: number;
  fourArmComboStep: number;
  humanBoxingStep: number;
  totalHealingUsedTransformed: number;
  maxHpRef: number;
}

export interface MalakorSkillHudItem {
  name: string;
  energyCost: number;
  cooldownRemaining: number;
  maxCooldown: number;
  ready: boolean;
}

export interface MalakorHudData {
  form: MalakorFormState;
  formLabel: string;
  portraitUrl: string;
  generalAdaptationPct: number;
  scarStage: 1 | 2 | 3 | 4 | 5;
  topDamageType: MalakorDamageType | null;
  topDamageTypeLabel: string;
  topDamageResistancePct: number;
  firstBarDestroyed: boolean;
  transformationStatusLabel: string;
  ultimate2Available: boolean;
  activeSkills: MalakorSkillHudItem[];
}

export const MALAKOR_HUMAN_SKILLS: PowerTechnique[] = [
  {
    name: 'Punho Evolutivo',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 14,
    cooldown: 2.8,
    range: 3.1,
    damageMultiplier: 1.28,
    kind: 'melee',
    description:
      'Soco pesado carregado com energia adaptativa que escala conforme a adaptação atual de Malakor.',
  },
  {
    name: 'Lâminas de Energia',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 18,
    cooldown: 3.8,
    range: 9.2,
    damageMultiplier: 1.24,
    kind: 'projectile',
    description:
      'Lâminas cortantes de energia carmesim e roxa lançadas em sequência rápida a média distância.',
  },
  {
    name: 'Absorção e Conversão',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 16,
    cooldown: 6.5,
    range: 3.6,
    damageMultiplier: 0.7,
    kind: 'shield',
    description:
      'Postura defensiva que absorve parcialmente ataques recebidos, converte em energia, buff temporário e acelera a adaptação.',
  },
  {
    name: 'Evolução Corporal',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 22,
    cooldown: 9.5,
    range: 3.0,
    damageMultiplier: 0.65,
    kind: 'buff',
    description:
      'Fortalecimento biológico temporário: eleva força física, velocidade de combate e resistência corporal.',
  },
  {
    name: 'Contra-Ataque Adaptativo',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 20,
    cooldown: 5.4,
    range: 3.8,
    damageMultiplier: 1.48,
    kind: 'melee',
    description:
      'Postura de leitura imediata: pune golpes repetidos do adversário com contra-golpe carmesim de dano crescente.',
  },
  {
    name: 'Domínio Adaptativo',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 30,
    cooldown: 11.5,
    range: 6.0,
    damageMultiplier: 1.15,
    kind: 'area',
    description:
      'Expande um campo circular de análise biológica sob Malakor que acelera sua adaptação e pressiona o oponente.',
  },
];

export const MALAKOR_TRANSFORMED_SKILLS: PowerTechnique[] = [
  {
    name: 'Massacre dos Quatro Punhos',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 18,
    cooldown: 3.2,
    range: 4.3,
    damageMultiplier: 1.72,
    kind: 'melee',
    description:
      'Sequência brutal sincronizada com os quatro braços de Malakor, esmagando defesas com impacto sísmico.',
  },
  {
    name: 'Execução Óssea',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 22,
    cooldown: 4.2,
    range: 5.2,
    damageMultiplier: 1.84,
    kind: 'dash',
    description:
      'Investida predatória dilacerante utilizando exclusivamente as quatro lâminas ósseas dos cotovelos.',
  },
  {
    name: 'Absorção Suprema',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 20,
    cooldown: 6.2,
    range: 4.6,
    damageMultiplier: 1.18,
    kind: 'shield',
    description:
      'Absorção evoluída que converte ataques recebidos em pulso carmesim explosivo, energia e adaptação acelerada.',
  },
  {
    name: 'Regeneração Extrema',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 28,
    cooldown: 11.5,
    range: 3.0,
    damageMultiplier: 0.4,
    kind: 'heal',
    description:
      'Regeneração biológica acelerada na segunda barra de vida (nunca restaura a primeira barra perdida).',
  },
  {
    name: 'Predador Adaptativo',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 22,
    cooldown: 5.6,
    range: 5.8,
    damageMultiplier: 1.78,
    kind: 'dash',
    description:
      'Avanço predatório com contra-ataque automático reforçado contra padrões já analisados pelo organismo.',
  },
  {
    name: 'Cataclismo Carmesim',
    unlockRank: 'F',
    unlockLevel: 1,
    energyCost: 36,
    cooldown: 10.5,
    range: 7.4,
    damageMultiplier: 2.08,
    kind: 'area',
    description:
      'Explosão carmesim e roxa em grande área dentro dos limites da arena que estilhaça o solo e devasta inimigos.',
  },
];

export function createMalakorRuntimeState(maxHp: number): MalakorRuntimeState {
  return {
    form: 'HUMANO',
    firstBarDestroyed: false,
    transformationUsed: false,
    transformProgress: 0,
    generalAdaptation: 0,
    scarStage: 1,
    expression: 'confiante',
    expressionHoldTimer: 0,
    damageRecords: {},
    lastReceivedDamageType: null,
    lastHitTimestamp: -99,
    consecutiveSameTypeHits: 0,
    absorptionWindowTimer: 0,
    absorptionSupreme: false,
    absorbedBuffTimer: 0,
    absorbedAttackMult: 1.0,
    bodyEvolutionTimer: 0,
    counterWindowTimer: 0,
    predatorTimer: 0,
    domainTimer: 0,
    domainCenterX: 0,
    domainCenterZ: 0,
    domainRadius: 4.4,
    regenGlowTimer: 0,
    energyBladesTimer: 0,
    boneBladeChargeTimer: 0,
    fourArmComboStep: 0,
    humanBoxingStep: -1,
    totalHealingUsedTransformed: 0,
    maxHpRef: maxHp,
  };
}

export function getMalakorActiveSkills(state: MalakorRuntimeState | null | undefined): PowerTechnique[] {
  if (state && state.form === 'TRANSFORMADO') {
    return MALAKOR_TRANSFORMED_SKILLS;
  }
  return MALAKOR_HUMAN_SKILLS;
}

export function computeMalakorScarStage(generalAdaptation: number): 1 | 2 | 3 | 4 | 5 {
  if (generalAdaptation >= 100) return 5;
  if (generalAdaptation >= 75) return 4;
  if (generalAdaptation >= 50) return 3;
  if (generalAdaptation >= 25) return 2;
  return 1;
}

/**
 * Classifies any incoming attack into one of Malakor's 14 independent damage types.
 * Adapting to one type NEVER leaks into any other type!
 */
export function classifyMalakorDamageType(params: {
  techniqueName?: string;
  attackerPowerId?: string;
  attackerPowerName?: string;
  isPowerHit?: boolean;
  effectTag?: string;
}): MalakorDamageType {
  const hay = `${params.techniqueName || ''} ${params.attackerPowerId || ''} ${params.attackerPowerName || ''} ${params.effectTag || ''}`.toLowerCase();

  if (!params.isPowerHit && !params.techniqueName) {
    return 'impacto_fisico';
  }
  if (/tempo|temporal|crono|parar|reverso|acelerar tempo/.test(hay)) return 'temporal';
  if (/espacial|dimens|vazio|portal|mugen|ilimitado|teleporte|distor/.test(hay)) return 'espacial';
  if (/mental|ilus|psic|medo|mente|pesadelo|alucin|hipno/.test(hay)) return 'mental';
  if (/gravid|peso|esmagamento gravit|buraco negro/.test(hay)) return 'gravidade';
  if (/magnet|ferro|metal|aço|aco|esfera de ferro/.test(hay)) return 'magnetismo';
  if (/raio|relamp|relâmp|eletr|choque|trov|volt/.test(hay)) return 'eletricidade';
  if (/gelo|crio|congel|nevasca|glacial|frio|geada/.test(hay)) return 'gelo';
  if (/fogo|chama|piro|lava|magma|incandesc|explos[aã]o solar|queim|calor/.test(hay)) return 'fogo';
  if (/press[aã]o|onda de choque|s[íi]smic|terremoto|s[oô]nic|som|v[áa]cuo/.test(hay)) return 'pressao';
  if (/perfur|lan[çc]a|estaca|agulha|tiro|proj[eé]til|espinho|flecha/.test(hay)) return 'perfuracao';
  if (/corte|l[âa]mina|espada|garra|foice|gume|fatiar|rasgo|presa/.test(hay)) return 'corte';
  if (/soco|punho|chute|pancada|investida|mordida|chifrada|esmagamento|for[çc]a|colossal|port[oõ]es|superforca/.test(hay)) {
    return 'impacto_fisico';
  }
  if (/energia|feixe|laser|plasma|luz|sombra|pacto|aura|espiral|converg/.test(hay) || params.isPowerHit) {
    return 'energia';
  }
  return 'outro';
}

export function getMalakorResistanceForType(
  state: MalakorRuntimeState | null | undefined,
  damageType: MalakorDamageType,
): number {
  if (!state) return 0;
  const rec = state.damageRecords[damageType];
  if (!rec) return 0;
  const cap =
    state.form === 'TRANSFORMADO'
      ? MALAKOR_CONFIG.transformed.maxResistance
      : MALAKOR_CONFIG.human.maxResistance;
  return Math.min(cap, Math.max(0, rec.resistance));
}

export function getMalakorStrengthMultiplier(state: MalakorRuntimeState | null | undefined): number {
  if (!state) return 1.0;
  const base =
    state.form === 'TRANSFORMADO'
      ? MALAKOR_CONFIG.transformed.strengthMultiplier
      : MALAKOR_CONFIG.human.strengthMultiplier;
  // Scar stages 4 & 5 provide subtle bounded strength evolution
  const stageBonus = state.scarStage >= 5 ? 1.18 : state.scarStage >= 4 ? 1.1 : 1.0;
  const bodyEvoBonus = state.bodyEvolutionTimer > 0 ? 1.2 : 1.0;
  const absorbedBonus = state.absorbedBuffTimer > 0 ? state.absorbedAttackMult : 1.0;
  return base * Math.min(MALAKOR_CONFIG.maxTempAttackBuff, stageBonus * bodyEvoBonus * absorbedBonus);
}

export function getMalakorSpeedMultiplier(state: MalakorRuntimeState | null | undefined): number {
  if (!state) return 1.0;
  const base =
    state.form === 'TRANSFORMADO'
      ? MALAKOR_CONFIG.transformed.speedMultiplier
      : MALAKOR_CONFIG.human.speedMultiplier;
  const stageBonus = state.scarStage >= 5 ? 1.14 : state.scarStage >= 4 ? 1.08 : 1.0;
  const bodyEvoBonus = state.bodyEvolutionTimer > 0 ? 1.16 : 1.0;
  const predatorBonus = state.predatorTimer > 0 ? 1.18 : 1.0;
  return base * Math.min(MALAKOR_CONFIG.maxTempSpeedBuff, stageBonus * bodyEvoBonus * predatorBonus);
}

export function getMalakorBaseDefenseDivisor(state: MalakorRuntimeState | null | undefined): number {
  if (!state) return 1.0;
  const base =
    state.form === 'TRANSFORMADO'
      ? MALAKOR_CONFIG.transformed.defenseDivisor
      : MALAKOR_CONFIG.human.defenseDivisor;
  const stageBonus = state.scarStage >= 5 ? 1.18 : state.scarStage >= 3 ? 1.1 : 1.0;
  const bodyEvoBonus = state.bodyEvolutionTimer > 0 ? 1.16 : 1.0;
  return base * Math.min(MALAKOR_CONFIG.maxTempDefenseDivisor, stageBonus * bodyEvoBonus);
}

export function getMalakorMaxHealableHp(
  state: MalakorRuntimeState | null | undefined,
  maxHp: number,
): number {
  if (!state) return maxHp;
  // STRICT RULE: Once 1st life bar is destroyed, healing NEVER restores the lost 1st life bar!
  if (state.firstBarDestroyed || state.form === 'TRANSFORMADO' || state.form === 'TRANSFORMANDO') {
    return maxHp * 0.5;
  }
  return maxHp;
}

export function setMalakorExpression(
  state: MalakorRuntimeState,
  expression: MalakorExpression,
  holdSec = 1.4,
): void {
  state.expression = expression;
  state.expressionHoldTimer = Math.max(state.expressionHoldTimer, holdSec);
}

export interface MalakorHitResult {
  damageType: MalakorDamageType;
  newTypeResistancePct: number;
  generalAdaptationPct: number;
  stageIncreased: boolean;
  newStage: 1 | 2 | 3 | 4 | 5;
  shouldTransformNow: boolean;
}

/**
 * Registers an effective incoming hit on Malakor, advancing ONLY the matching damage type's
 * independent resistance + general adaptation, and evaluating the strict 1st-bar transformation gate.
 */
export function registerMalakorIncomingHit(
  state: MalakorRuntimeState,
  params: {
    damageType: MalakorDamageType;
    effectiveDamage: number;
    maxHp: number;
    newHp: number;
    matchTime: number;
    isHeavy?: boolean;
    appliedDebuff?: boolean;
    bonusMultiplier?: number;
  },
): MalakorHitResult {
  const { damageType, effectiveDamage, maxHp, newHp, matchTime, isHeavy, appliedDebuff, bonusMultiplier = 1 } =
    params;

  const isTransformed = state.form === 'TRANSFORMADO';
  const adaptSpeed = isTransformed
    ? MALAKOR_CONFIG.transformed.adaptationSpeed
    : MALAKOR_CONFIG.human.adaptationSpeed;
  const domainMult = state.domainTimer > 0 ? 1.55 : 1.0;
  const maxRes = isTransformed
    ? MALAKOR_CONFIG.transformed.maxResistance
    : MALAKOR_CONFIG.human.maxResistance;

  let rec = state.damageRecords[damageType];
  if (!rec) {
    rec = {
      exposure: 0,
      resistance: 0,
      hitsReceived: 0,
      recentHits: 0,
      lastHitTime: -99,
    };
    state.damageRecords[damageType] = rec;
  }

  const timeSinceSame = matchTime - rec.lastHitTime;
  rec.recentHits = timeSinceSame <= 7.5 ? Math.min(8, rec.recentHits + 1) : 1;
  rec.hitsReceived += 1;
  rec.lastHitTime = matchTime;

  if (state.lastReceivedDamageType === damageType && matchTime - state.lastHitTimestamp <= 6.5) {
    state.consecutiveSameTypeHits += 1;
  } else {
    state.consecutiveSameTypeHits = 1;
  }
  state.lastReceivedDamageType = damageType;
  state.lastHitTimestamp = matchTime;

  // Gain scales with effective damage ratio, hit intensity, repetition frequency, and debuffs
  const dmgFraction = Math.min(0.28, Math.max(0.012, effectiveDamage / Math.max(1, maxHp)));
  const freqFactor = 1 + Math.min(0.9, (rec.recentHits - 1) * 0.22);
  const intensityFactor = (isHeavy ? 1.28 : 1.0) + (appliedDebuff ? 0.24 : 0);
  const exposureGain = (6.5 + dmgFraction * 92) * freqFactor * intensityFactor * adaptSpeed * domainMult * bonusMultiplier;

  rec.exposure = Math.min(100, rec.exposure + exposureGain);
  rec.resistance = Math.min(maxRes, (rec.exposure / 100) * maxRes);

  // General adaptation grows from effective hits and highest analyzed exposures
  const prevStage = state.scarStage;
  const generalGain = (4.2 + dmgFraction * 66) * intensityFactor * adaptSpeed * domainMult * bonusMultiplier;
  state.generalAdaptation = Math.min(100, state.generalAdaptation + generalGain);
  state.scarStage = computeMalakorScarStage(state.generalAdaptation);
  const stageIncreased = state.scarStage > prevStage;

  // Dynamic facial expression reaction
  if (isHeavy || dmgFraction > 0.09) {
    setMalakorExpression(state, 'dor', 0.75);
  } else if (state.consecutiveSameTypeHits >= 3) {
    setMalakorExpression(state, 'sorriso_arrogante', 1.25);
  } else if (stageIncreased) {
    setMalakorExpression(state, 'sorriso_sombrio', 1.5);
  }

  // STRICT TRANSFORMATION GATE:
  // 1st life bar is hp > maxHp * 0.5. Only when hp drops to <= maxHp * 0.5 (and > 0) does 1st bar break!
  const halfHp = maxHp * 0.5;
  if (newHp <= halfHp) {
    state.firstBarDestroyed = true;
  }

  const shouldTransformNow =
    state.form === 'HUMANO' &&
    state.firstBarDestroyed &&
    !state.transformationUsed &&
    newHp > 0;

  return {
    damageType,
    newTypeResistancePct: Math.round(rec.resistance * 100),
    generalAdaptationPct: Math.round(state.generalAdaptation),
    stageIncreased,
    newStage: state.scarStage,
    shouldTransformNow,
  };
}

export function tickMalakorState(
  state: MalakorRuntimeState,
  dt: number,
  hpRatio: number,
  isAttacking: boolean,
  isKO: boolean,
): void {
  state.absorptionWindowTimer = Math.max(0, state.absorptionWindowTimer - dt);
  if (state.absorptionWindowTimer <= 0) state.absorptionSupreme = false;
  state.absorbedBuffTimer = Math.max(0, state.absorbedBuffTimer - dt);
  if (state.absorbedBuffTimer <= 0) state.absorbedAttackMult = 1.0;
  state.bodyEvolutionTimer = Math.max(0, state.bodyEvolutionTimer - dt);
  state.counterWindowTimer = Math.max(0, state.counterWindowTimer - dt);
  state.predatorTimer = Math.max(0, state.predatorTimer - dt);
  state.domainTimer = Math.max(0, state.domainTimer - dt);
  state.regenGlowTimer = Math.max(0, state.regenGlowTimer - dt);
  state.energyBladesTimer = Math.max(0, state.energyBladesTimer - dt);
  state.boneBladeChargeTimer = Math.max(0, state.boneBladeChargeTimer - dt);

  // Subtle passive evolution inside Domínio Adaptativo (never triggers transformation!)
  if (state.domainTimer > 0 && !isKO && state.form !== 'TRANSFORMANDO') {
    state.generalAdaptation = Math.min(100, state.generalAdaptation + dt * 2.8);
    state.scarStage = computeMalakorScarStage(state.generalAdaptation);
  }

  // Decay expression hold timer and revert to contextual baseline expression
  if (state.expressionHoldTimer > 0) {
    state.expressionHoldTimer = Math.max(0, state.expressionHoldTimer - dt);
  } else if (state.form === 'TRANSFORMADO') {
    state.expression = isAttacking ? 'furia' : hpRatio < 0.25 ? 'determinacao' : 'sorriso_sombrio';
  } else if (state.form === 'HUMANO') {
    if (isAttacking) {
      state.expression = state.scarStage >= 4 ? 'sorriso_sombrio' : 'serio';
    } else if (state.scarStage >= 4) {
      state.expression = 'sorriso_arrogante';
    } else if (hpRatio < 0.65) {
      state.expression = 'concentrado';
    } else {
      state.expression = 'confiante';
    }
  }
}

export function buildMalakorHudData(
  state: MalakorRuntimeState,
  techniqueCooldowns: Record<string, number>,
  currentEnergy: number,
  ultimate2Used: boolean,
): MalakorHudData {
  let topType: MalakorDamageType | null = null;
  let topExposure = 0;
  let topRes = 0;
  for (const [k, rec] of Object.entries(state.damageRecords) as [MalakorDamageType, MalakorDamageRecord | undefined][]) {
    if (!rec) continue;
    if (rec.exposure > topExposure || (rec.exposure === topExposure && rec.resistance > topRes)) {
      topType = k;
      topExposure = rec.exposure;
      topRes = rec.resistance;
    }
  }

  const activeList = getMalakorActiveSkills(state);
  const activeSkills: MalakorSkillHudItem[] = activeList.map((sk) => {
    const cd = Math.max(0, techniqueCooldowns[sk.name] || 0);
    return {
      name: sk.name,
      energyCost: sk.energyCost,
      cooldownRemaining: Number(cd.toFixed(1)),
      maxCooldown: sk.cooldown,
      ready: cd <= 0.05 && currentEnergy >= sk.energyCost,
    };
  });

  const isTransformed = state.form === 'TRANSFORMADO';
  const isTransforming = state.form === 'TRANSFORMANDO';

  return {
    form: state.form,
    formLabel: isTransformed
      ? 'REAFIRMAÇÃO SUPREMA'
      : isTransforming
        ? 'DESPERTANDO...'
        : 'FORMA HUMANA',
    portraitUrl: isTransformed ? MALAKOR_PORTRAITS.transformed : MALAKOR_PORTRAITS.human,
    generalAdaptationPct: Math.round(state.generalAdaptation),
    scarStage: state.scarStage,
    topDamageType: topType,
    topDamageTypeLabel: topType ? MALAKOR_DAMAGE_TYPE_LABELS[topType] : 'Analisando...',
    topDamageResistancePct: Math.round(topRes * 100),
    firstBarDestroyed: state.firstBarDestroyed,
    transformationStatusLabel: isTransformed
      ? 'REAFIRMAÇÃO SUPREMA ATIVA'
      : isTransforming
        ? 'REAFIRMAÇÃO EM CURSO'
        : 'REAFIRMAÇÃO BLOQUEADA (1ª BARRA)',
    ultimate2Available: isTransformed && state.firstBarDestroyed && !ultimate2Used,
    activeSkills,
  };
}
