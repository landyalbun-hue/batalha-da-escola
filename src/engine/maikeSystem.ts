/**
 * ACADEMIA NEXUS — MAIKE (DOMÍNIO DIMENSIONAL & TITÃ DO VAZIO: NHAR'ZUL)
 * Core state machine, Kamui-style true collision intangibility, persistent non-duplicating
 * dimensional inventory, destructible void prisons, and 5-second real-time Titan possession.
 */

export type MaikeForm = 'human' | 'titan';
export type MaikeDimension = 'arena' | 'void';

export type MaikeAbilityKey =
  | 'intangibility'
  | 'arsenal'
  | 'absorption'
  | 'prison'
  | 'portals'
  | 'advancedDomain'
  | 'titanPresence'
  | 'possession';

export type MaikeHumanExpression =
  | 'timido'
  | 'vergonha'
  | 'medo'
  | 'nervoso'
  | 'surpresa'
  | 'determinacao'
  | 'dor'
  | 'felicidade';

export type MaikeTitanExpression =
  | 'raiva'
  | 'ameacador'
  | 'rugido'
  | 'sorriso_monstruoso'
  | 'dominante'
  | 'dano';

export type MaikeWeaponVisualKind =
  | 'sword'
  | 'staff'
  | 'shield'
  | 'chains'
  | 'gauntlet'
  | 'spear';

export interface MaikeEquipmentItem {
  id: string;
  name: string;
  kind: MaikeWeaponVisualKind;
  attackBonus: number;
  defenseBonus: number;
  rangeBonus: number;
  description: string;
}

export const MAIKE_EQUIPMENT_CATALOG: MaikeEquipmentItem[] = [
  {
    id: 'espada_dimensional',
    name: 'Espada Dimensional',
    kind: 'sword',
    attackBonus: 1.24,
    defenseBonus: 1.0,
    rangeBonus: 0.75,
    description: 'Lâmina escura de fio púrpura guardada no Vazio. Aumenta alcance e poder de corte.',
  },
  {
    id: 'bastao_aco_vazio',
    name: 'Bastão Reforçado',
    kind: 'staff',
    attackBonus: 1.16,
    defenseBonus: 1.08,
    rangeBonus: 1.05,
    description: 'Bastão longo de liga pesada para manter distância e afastar rivais.',
  },
  {
    id: 'escudo_dimensional',
    name: 'Escudo do Vazio',
    kind: 'shield',
    attackBonus: 1.05,
    defenseBonus: 1.32,
    rangeBonus: 0.15,
    description: 'Escudo poligonal reforçado que reduz drasticamente o impacto ao materializar.',
  },
  {
    id: 'correntes_negras',
    name: 'Correntes Negras',
    kind: 'chains',
    attackBonus: 1.2,
    defenseBonus: 1.04,
    rangeBonus: 1.35,
    description: 'Correntes densas da dimensão particular ideais para prender e puxar alvos.',
  },
  {
    id: 'manopla_pesada',
    name: 'Manopla Pesada',
    kind: 'gauntlet',
    attackBonus: 1.3,
    defenseBonus: 1.12,
    rangeBonus: 0.25,
    description: 'Manopla maciça de obsidiana que amplifica socos físicos e quebra de guarda.',
  },
  {
    id: 'lanca_espacial',
    name: 'Lança Espacial',
    kind: 'spear',
    attackBonus: 1.28,
    defenseBonus: 1.0,
    rangeBonus: 1.25,
    description: 'Lança longa de cristal roxo para investidas através de portais.',
  },
];

export const DEFAULT_MAIKE_INVENTORY_IDS: string[] = [
  'espada_dimensional',
  'bastao_aco_vazio',
  'escudo_dimensional',
  'correntes_negras',
  'manopla_pesada',
  'lanca_espacial',
];

export interface MaikeMilestoneInfo {
  level: number;
  title: string;
  key: MaikeAbilityKey | 'none';
  summary: string;
}

export const MAIKE_PROGRESSION_LADDER: MaikeMilestoneInfo[] = [
  {
    level: 1,
    title: 'Sem Poderes (Combate Físico)',
    key: 'none',
    summary: 'Apenas socos, chutes, esquivas e defesas básicas. Tímido, inseguro e atrapalhado.',
  },
  {
    level: 10,
    title: 'Despertar Dimensional',
    key: 'intangibility',
    summary: 'Desperta Intangibilidade real (colisão atravessa), Materialização e acesso à Dimensão Particular.',
  },
  {
    level: 20,
    title: 'Arsenal Dimensional',
    key: 'arsenal',
    summary: 'Abre portais curtos para armazenar e sacar equipamentos reais sem duplicação.',
  },
  {
    level: 35,
    title: 'Absorção Dimensional',
    key: 'absorption',
    summary: 'Ao tocar o alvo materializado, canaliza vórtice espacial para transportá-lo à dimensão particular.',
  },
  {
    level: 50,
    title: 'Prisão Dimensional',
    key: 'prison',
    summary: 'Ergue celas, grades, correntes e barreiras destrutíveis dentro da dimensão.',
  },
  {
    level: 65,
    title: 'Portais Espaciais',
    key: 'portals',
    summary: 'Teleporte de curto alcance, ataques surpresa por portal e reposicionamento tático.',
  },
  {
    level: 80,
    title: 'Domínio Dimensional Avançado',
    key: 'advancedDomain',
    summary: 'Intangibilidade mais rápida, prisões reforçadas, troca ágil de armas e IA tática precisa.',
  },
  {
    level: 90,
    title: 'Presença do Titã (Nhar\'Zul)',
    key: 'titanPresence',
    summary: 'Olhos roxos surgem em fendas, sussurros ecoam e o chão treme com a presença ancestral.',
  },
  {
    level: 100,
    title: 'Possessão Suprema — Titã do Vazio',
    key: 'possession',
    summary: 'Transformação real de 5s em Nhar\'Zul (5,00 m): 10× Vida, 10× Força, 3× Resistência, 1,5× Velocidade.',
  },
];

export interface MaikeTitanSkillInfo {
  name: string;
  description: string;
  energyCost: number;
  cooldown: number;
}

export const MAIKE_TITAN_SKILLS: MaikeTitanSkillInfo[] = [
  { name: 'Punho do Vazio', description: 'Golpe físico titânico com impacto dimensional devastador.', energyCost: 14, cooldown: 2.2 },
  { name: 'Esmagamento Dimensional', description: 'Salto e impacto no solo que gera fissuras de energia roxa.', energyCost: 22, cooldown: 3.6 },
  { name: 'Garras da Ruptura', description: 'Sequência veloz de cortes colossais que rasgam o espaço.', energyCost: 18, cooldown: 2.8 },
  { name: 'Agarrão Dimensional', description: 'Captura o adversário com mãos colossais e o arremessa contra fendas.', energyCost: 20, cooldown: 4.0 },
  { name: 'Arsenal Colossal', description: 'Saca armas e correntes gigantescas da dimensão particular.', energyCost: 18, cooldown: 3.4 },
  { name: 'Prisão do Abismo', description: 'Ergue uma prisão dimensional maciça e reforçada para conter o rival.', energyCost: 26, cooldown: 5.5 },
  { name: 'Intangibilidade Titânica', description: 'Desloca o corpo colossal para o Vazio, atravessando golpes inimigos.', energyCost: 16, cooldown: 4.2 },
  { name: 'Rugido do Vazio', description: 'Rugido trovejante de Nhar\'Zul que empurra e desestabiliza o adversário.', energyCost: 24, cooldown: 5.0 },
  { name: 'Colapso Dimensional', description: 'Técnica suprema de sucção e explosão espacial com preparação interrompível.', energyCost: 42, cooldown: 8.5 },
];

export const MAIKE_CONFIG = {
  id: 'maike',
  name: 'Maike',
  rarity: 'Desconhecida' as const,
  uniformColor: 'green',
  humanHeight: 1.75,
  titanHeight: 5.0,
  maxLevel: 100,
  awakeningLevel: 10,
  transformationDurationMs: 5000,
  entityName: "Nhar'Zul",

  unlocks: {
    intangibility: 10,
    arsenal: 20,
    absorption: 35,
    prison: 50,
    portals: 65,
    advancedDomain: 80,
    titanPresence: 90,
    possession: 100,
  } satisfies Record<MaikeAbilityKey, number>,

  titanMultipliers: {
    hp: 10,
    strength: 10,
    defense: 3,
    speed: 1.5,
  },

  personalityHuman: {
    shyness: 95,
    clumsiness: 90,
    confidence: 15,
    aggression: 10,
  },

  personalityTitan: {
    shyness: 0,
    clumsiness: 0,
    confidence: 100,
    aggression: 95,
  },
} as const;

export interface MaikePersonalityProfile {
  shyness: number;
  clumsiness: number;
  confidence: number;
  aggression: number;
}

export interface MaikeBaseStats {
  strength: number;
  defense: number;
  speed: number;
}

export interface MaikeEffectiveStats extends MaikeBaseStats {
  height: number;
}

export interface DimensionalPrison {
  id: string;
  targetId: string;
  structureType: 'cela' | 'grades' | 'correntes' | 'barreira' | 'prisao_abismo';
  hp: number;
  maxHp: number;
  createdAt: number;
  destroyed: boolean;
}

export interface TrappedOpponentSnapshot {
  targetId: string;
  preservedHp: number;
  preservedMaxHp: number;
  preservedEnergy: number;
  preservedAttributes: Record<string, number>;
  enteredAt: number;
  prison: DimensionalPrison | null;
}

export interface MaikeRuntimeState {
  id: string;
  name: string;
  level: number;
  form: MaikeForm;
  dimension: MaikeDimension;
  intangible: boolean;
  isAttacking: boolean;
  isTransforming: boolean;
  transformProgress: number; // 0..1 over 5000ms
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  energy: number;
  baseStats: MaikeBaseStats;
  /** Non-duplicating list of item IDs currently stored inside the Pocket Dimension */
  inventory: string[];
  /** Currently equipped item ID drawn out of the dimension (removed from inventory while held) */
  equippedItemId: string | null;
  /** Currently trapped opponent inside the pocket dimension (preserves all stats/HP) */
  trappedOpponent: TrappedOpponentSnapshot | null;
  /** Specific body parts temporarily phased into the void dimension */
  phasedParts: Record<string, MaikeDimension>;
  /** Intangibility timers */
  intangibleTimer: number;
  intangibilityCooldown: number;
  /** Active dimensional portal visual timer */
  portalTimer: number;
  portalPurpose: 'none' | 'arsenal' | 'teleport' | 'absorb' | 'titan';
  /** Lv.90 Titan Presence atmospheric timer */
  presenceTimer: number;
  presencePulse: number;
  /** Current expressive facial state */
  humanExpression: MaikeHumanExpression;
  titanExpression: MaikeTitanExpression;
}

export function getEquipmentById(id: string | null | undefined): MaikeEquipmentItem | null {
  if (!id) return null;
  return MAIKE_EQUIPMENT_CATALOG.find((item) => item.id === id) ?? null;
}

export function createMaike(
  level = 1,
  options?: {
    hp?: number;
    maxHp?: number;
    energy?: number;
    baseStats?: Partial<MaikeBaseStats>;
    storedInventory?: string[];
  },
): MaikeRuntimeState {
  const clampedLevel = Math.max(1, Math.min(MAIKE_CONFIG.maxLevel, Math.floor(level)));
  const maxHp = options?.maxHp ?? 100;
  const hp = options?.hp ?? maxHp;

  // Deduplicate stored inventory IDs so no item can ever be duplicated
  const rawInv = options?.storedInventory && options.storedInventory.length > 0
    ? options.storedInventory
    : DEFAULT_MAIKE_INVENTORY_IDS;
  const uniqueInventory: string[] = [];
  for (const id of rawInv) {
    if (!uniqueInventory.includes(id) && getEquipmentById(id)) {
      uniqueInventory.push(id);
    }
  }

  return {
    id: MAIKE_CONFIG.id,
    name: MAIKE_CONFIG.name,
    level: clampedLevel,
    form: 'human',
    dimension: 'arena',
    intangible: false,
    isAttacking: false,
    isTransforming: false,
    transformProgress: 0,
    hp,
    maxHp,
    baseMaxHp: maxHp,
    energy: options?.energy ?? 100,
    baseStats: {
      strength: options?.baseStats?.strength ?? 10,
      defense: options?.baseStats?.defense ?? 10,
      speed: options?.baseStats?.speed ?? 10,
    },
    inventory: uniqueInventory,
    equippedItemId: null,
    trappedOpponent: null,
    phasedParts: {},
    intangibleTimer: 0,
    intangibilityCooldown: 0,
    portalTimer: 0,
    portalPurpose: 'none',
    presenceTimer: 0,
    presencePulse: 0,
    humanExpression: 'timido',
    titanExpression: 'ameacador',
  };
}

export function hasAbility(maike: Pick<MaikeRuntimeState, 'level'>, key: MaikeAbilityKey): boolean {
  return maike.level >= MAIKE_CONFIG.unlocks[key];
}

export function activateIntangibility(maike: MaikeRuntimeState, durationSec = 2.4): boolean {
  if (!hasAbility(maike, 'intangibility')) return false;
  if (maike.isAttacking || maike.isTransforming) return false;

  maike.intangible = true;
  maike.intangibleTimer = Math.max(maike.intangibleTimer, durationSec);
  maike.phasedParts.torso = 'void';
  maike.phasedParts.head = 'void';
  maike.phasedParts.limbs = 'void';
  return true;
}

export function materialize(maike: MaikeRuntimeState): void {
  maike.intangible = false;
  maike.intangibleTimer = 0;
  maike.phasedParts = {};
}

export function beginAttack(maike: MaikeRuntimeState): void {
  materialize(maike);
  maike.isAttacking = true;
}

export function finishAttack(maike: MaikeRuntimeState): void {
  maike.isAttacking = false;
}

export function canDealDamage(maike: Pick<MaikeRuntimeState, 'intangible' | 'isTransforming'>): boolean {
  return !maike.intangible && !maike.isTransforming;
}

/**
 * True collision intangibility check (Kamui-style, NOT a shield or defense buff):
 * - Conventional arena attacks pass completely through Maike while intangible (returns false).
 * - Attacks originating from inside the 'void' dimension CAN hit body parts phased into 'void' (returns true)!
 */
export function canReceiveHit(
  maike: Pick<MaikeRuntimeState, 'intangible' | 'phasedParts'>,
  attackDimension: MaikeDimension = 'arena',
  bodyPart = 'torso',
): boolean {
  if (!maike.intangible) return true;
  const partDimension = maike.phasedParts[bodyPart] ?? 'void';
  return attackDimension === 'void' && partDimension === 'void';
}

export function beginPossession(maike: MaikeRuntimeState): boolean {
  if (!hasAbility(maike, 'possession')) return false;
  if (maike.form === 'titan' || maike.isTransforming) return false;

  materialize(maike);
  maike.isAttacking = false;
  maike.isTransforming = true;
  maike.transformProgress = 0;
  maike.portalTimer = 5.2;
  maike.portalPurpose = 'titan';
  maike.humanExpression = 'medo';
  maike.titanExpression = 'rugido';
  return true;
}

export function updateTransformation(maike: MaikeRuntimeState, deltaMs: number): void {
  if (!maike.isTransforming) return;

  const hpPercent = maike.maxHp > 0 ? maike.hp / maike.maxHp : 1;
  maike.transformProgress = Math.min(
    1,
    maike.transformProgress + Math.max(0, deltaMs) / MAIKE_CONFIG.transformationDurationMs,
  );

  if (maike.transformProgress >= 1) {
    maike.isTransforming = false;
    maike.form = 'titan';
    // Non-stacking 10x HP boost on unleashing Nhar'Zul (preserving exact current HP percentage!)
    maike.maxHp = Math.max(10, Math.round(maike.baseMaxHp * MAIKE_CONFIG.titanMultipliers.hp));
    maike.hp = Math.max(1, Math.round(maike.maxHp * hpPercent));
    maike.titanExpression = 'dominante';
  }
}

/**
 * Computes effective combat stats from baseStats — NEVER stacks multipliers on repeated calls.
 */
export function getEffectiveStats(maike: Pick<MaikeRuntimeState, 'form' | 'baseStats'>): MaikeEffectiveStats {
  if (maike.form === 'titan') {
    return {
      strength: maike.baseStats.strength * MAIKE_CONFIG.titanMultipliers.strength,
      defense: maike.baseStats.defense * MAIKE_CONFIG.titanMultipliers.defense,
      speed: maike.baseStats.speed * MAIKE_CONFIG.titanMultipliers.speed,
      height: MAIKE_CONFIG.titanHeight,
    };
  }

  return {
    ...maike.baseStats,
    height: MAIKE_CONFIG.humanHeight,
  };
}

export function getPersonality(maike: Pick<MaikeRuntimeState, 'form'>): MaikePersonalityProfile {
  return maike.form === 'titan'
    ? { ...MAIKE_CONFIG.personalityTitan }
    : { ...MAIKE_CONFIG.personalityHuman };
}

export function endPossession(maike: MaikeRuntimeState): void {
  const hpPercent = maike.maxHp > 0 ? maike.hp / maike.maxHp : 1;
  maike.form = 'human';
  maike.isTransforming = false;
  maike.transformProgress = 0;
  maike.maxHp = maike.baseMaxHp;
  maike.hp = Math.max(1, Math.round(maike.maxHp * hpPercent));
  materialize(maike);
  maike.humanExpression = 'nervoso';
}

// ============================================================================
// NON-DUPLICATING PERSISTENT DIMENSIONAL INVENTORY (Lv.20+)
// ============================================================================

/**
 * Withdraws a unique item from the pocket dimension into Maike's hand.
 * Automatically returns any previously held item back into storage first.
 * Guarantees each item exists in ONLY ONE place — ZERO duplication!
 */
export function withdrawEquipment(maike: MaikeRuntimeState, itemId?: string): MaikeEquipmentItem | null {
  if (!hasAbility(maike, 'arsenal')) return null;

  // Return currently equipped item to storage before drawing another
  if (maike.equippedItemId) {
    if (!maike.inventory.includes(maike.equippedItemId)) {
      maike.inventory.push(maike.equippedItemId);
    }
    maike.equippedItemId = null;
  }

  if (maike.inventory.length === 0) return null;

  const targetId = itemId ?? maike.inventory[0];
  const idx = maike.inventory.indexOf(targetId);
  if (idx === -1) return null;

  maike.inventory.splice(idx, 1);
  maike.equippedItemId = targetId;
  maike.portalTimer = Math.max(maike.portalTimer, 1.25);
  maike.portalPurpose = 'arsenal';
  return getEquipmentById(targetId);
}

/**
 * Stores Maike's currently equipped item (or a newly collected unique item) back inside the dimension.
 * Rejects duplicates if the item already exists in inventory.
 */
export function storeEquipment(maike: MaikeRuntimeState, explicitItemId?: string): boolean {
  if (!hasAbility(maike, 'arsenal')) return false;

  const idToStore = explicitItemId ?? maike.equippedItemId;
  if (!idToStore || !getEquipmentById(idToStore)) return false;

  if (maike.inventory.includes(idToStore)) {
    // Already stored — never duplicate!
    if (maike.equippedItemId === idToStore) {
      maike.equippedItemId = null;
    }
    return false;
  }

  if (maike.equippedItemId === idToStore) {
    maike.equippedItemId = null;
  }
  maike.inventory.push(idToStore);
  maike.portalTimer = Math.max(maike.portalTimer, 1.0);
  maike.portalPurpose = 'arsenal';
  return true;
}

/**
 * Returns the complete persistent inventory list (stored + currently equipped) for saving to storage.
 */
export function exportPersistentInventory(maike: MaikeRuntimeState): string[] {
  const all = [...maike.inventory];
  if (maike.equippedItemId && !all.includes(maike.equippedItemId)) {
    all.push(maike.equippedItemId);
  }
  return all;
}

// ============================================================================
// DIMENSIONAL ABSORPTION (Lv.35+) & DESTRUCTIBLE PRISONS (Lv.50+)
// ============================================================================

export function absorbTarget(
  maike: MaikeRuntimeState,
  target: {
    targetId: string;
    hp: number;
    maxHp: number;
    energy: number;
    attributes?: Record<string, number>;
  },
  now = Date.now(),
): TrappedOpponentSnapshot | null {
  if (!hasAbility(maike, 'absorption')) return null;
  if (maike.intangible || maike.isTransforming) return null;

  // Preserve exact opponent HP, maxHP, energy, and attributes
  const snapshot: TrappedOpponentSnapshot = {
    targetId: target.targetId,
    preservedHp: target.hp,
    preservedMaxHp: target.maxHp,
    preservedEnergy: target.energy,
    preservedAttributes: { ...(target.attributes ?? {}) },
    enteredAt: now,
    prison: null,
  };
  maike.trappedOpponent = snapshot;
  maike.portalTimer = Math.max(maike.portalTimer, 1.8);
  maike.portalPurpose = 'absorb';
  return snapshot;
}

export function createDimensionalPrison(
  maike: MaikeRuntimeState,
  targetId: string,
  structureType?: DimensionalPrison['structureType'],
  now = Date.now(),
): DimensionalPrison | null {
  if (!hasAbility(maike, 'prison')) return null;

  const isTitan = maike.form === 'titan';
  const advanced = hasAbility(maike, 'advancedDomain');
  const maxHp = isTitan ? 240 : advanced ? 155 : 105;
  const chosenType: DimensionalPrison['structureType'] =
    structureType ?? (isTitan ? 'prisao_abismo' : advanced ? 'correntes' : 'cela');

  const prison: DimensionalPrison = {
    id: `prison_${targetId}_${now}`,
    targetId,
    structureType: chosenType,
    hp: maxHp,
    maxHp,
    createdAt: now,
    destroyed: false,
  };

  if (maike.trappedOpponent && maike.trappedOpponent.targetId === targetId) {
    maike.trappedOpponent.prison = prison;
  } else {
    maike.trappedOpponent = {
      targetId,
      preservedHp: 100,
      preservedMaxHp: 100,
      preservedEnergy: 100,
      preservedAttributes: {},
      enteredAt: now,
      prison,
    };
  }
  return prison;
}

/**
 * Applies damage from a trapped opponent trying to break out of the Dimensional Prison.
 * Returns true if the prison shattered and the opponent escaped!
 */
export function damageDimensionalPrison(maike: MaikeRuntimeState, damage: number): boolean {
  const trapped = maike.trappedOpponent;
  if (!trapped || !trapped.prison || trapped.prison.destroyed) return false;

  trapped.prison.hp = Math.max(0, trapped.prison.hp - Math.max(0, damage));
  if (trapped.prison.hp <= 0) {
    trapped.prison.destroyed = true;
    maike.trappedOpponent = null;
    return true;
  }
  return false;
}

export function releasePrisoner(maike: MaikeRuntimeState): TrappedOpponentSnapshot | null {
  const prev = maike.trappedOpponent;
  maike.trappedOpponent = null;
  return prev;
}
