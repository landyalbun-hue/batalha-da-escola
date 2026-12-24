import type { MalakorHudData } from '../engine/malakorSystem';

export type Rarity =
  | 'Comum'
  | 'Incomum'
  | 'Raro'
  | 'Super-raro'
  | 'Épico'
  | 'Lendário'
  | 'Mítico'
  | 'Divino'
  | 'Transcendental'
  | 'Absoluto'
  | 'Não Listado'
  | 'Desconhecida';

export type RankLetter = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS' | 'EX';

export type AIState =
  | 'Observação'
  | 'Aproximação'
  | 'Perseguição'
  | 'Recuo'
  | 'Ataque básico'
  | 'Ataque especial'
  | 'Defesa'
  | 'Esquiva'
  | 'Contra-ataque'
  | 'Preparação de técnica'
  | 'Recuperação de energia'
  | 'Busca de cobertura'
  | 'Fuga'
  | 'Rendição'
  | 'Nocaute';

export type PowerArchetype =
  | 'projectile'
  | 'melee_enhance'
  | 'area_control'
  | 'stealth_mobility'
  | 'defensive_shield'
  | 'mental_disrupt'
  | 'terrain_prop'
  | 'time_prob'
  | 'summon_clone'
  | 'absorption_regen';

export type PowerEnvironmentTag =
  | 'metal'
  | 'shadow'
  | 'light'
  | 'water'
  | 'stone'
  | 'plant'
  | 'air'
  | 'heat'
  | 'cold'
  | 'sound'
  | 'none';

export type ArenaId =
  | 'industrial'
  | 'grand_tournament'
  | 'rooftop_academy'
  | 'subterranean_ruins'
  | 'cidade_clandestina'
  | 'campus_externo'
  | 'cidade_metropole'
  | 'cidade_destruida'
  | 'super_torneio'
  | 'dimensao_vazio'
  | 'campo_treinamento'
  | 'patio_escola'
  | 'vulcao_ilha'
  | 'floresta_ilha';

export interface ArenaMetadata {
  id: ArenaId;
  name: string;
  subtitle: string;
  environmentSummary: string;
  accentHex: string;
  thumbnailUrl: string;
}

export interface PowerTechnique {
  name: string;
  unlockRank: RankLetter;
  unlockLevel?: number;
  energyCost: number;
  cooldown: number;
  range: number;
  damageMultiplier: number;
  kind: 'projectile' | 'melee' | 'area' | 'buff' | 'dash' | 'shield' | 'debuff' | 'heal' | 'clone';
  description: string;
}

export interface MartialMoveDefinition {
  id: string;
  name: string;
  unlockLevel: number;
  damageMultiplier: number;
  knockback: number;
  staminaCost: number;
  clip: 'punch' | 'kick' | 'heavy' | 'grab' | 'jump';
  description: string;
}

export interface PowerDefinition {
  id: string;
  name: string;
  rarity: Rarity;
  archetype: PowerArchetype;
  environmentBonus: PowerEnvironmentTag;
  colorHex: string;
  secondaryHex: string;
  baseEnergyCost: number;
  baseRange: number;
  baseCooldown: number;
  weakness: string;
  combatBehavior: string;
  evolutionPotential: string;
  techniques: PowerTechnique[];
  isInitial30?: boolean;
}

export interface StudentAttributes {
  forcaFisica: number;
  velocidade: number;
  agilidade: number;
  resistencia: number;
  durabilidade: number;
  inteligencia: number;
  inteligenciaCombate: number;
  reflexos: number;
  precisao: number;
  energia: number;
  controleEnergetico: number;
  dominioPoder: number;
  criatividade: number;
  coragem: number;
  disciplina: number;
  agressividade: number;
  autocontrole: number;
  adaptacao: number;
  experienciaCombate: number;
  determinacao: number;
}

export type HairStyle =
  | 'short_clean'
  | 'spiky'
  | 'slick_back'
  | 'long_straight'
  | 'ponytail'
  | 'bob_cut'
  | 'messy'
  | 'twin_buns'
  | 'undercut'
  | 'shoulder_wave'
  | 'buzz'
  | 'curly_top'
  | 'bowl_cut';

export type OutfitStyle =
  | 'blazer'
  | 'martial_gi'
  | 'tracksuit'
  | 'tactical_coat'
  | 'combat_vest'
  | 'hoodie_tech'
  | 'tunic_layered';

export type StanceStyle =
  | 'boxer'
  | 'martial'
  | 'brawler'
  | 'agile'
  | 'poised'
  | 'defensive';

export type CharacterAccessory =
  | 'none'
  | 'sunglasses'
  | 'glasses'
  | 'headband'
  | 'scarf'
  | 'earrings';

export interface CharacterVisualProfile {
  height: number; // meters: 1.58 - 1.94
  shoulderWidth: number; // 0.85 - 1.25 multiplier
  buildBulk: number; // 0.82 - 1.28 multiplier
  skinHex: string;
  hairStyle: HairStyle;
  hairHex: string;
  eyeHex?: string;
  accessory?: CharacterAccessory;
  outfitStyle: OutfitStyle;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  stance: StanceStyle;
  genderFrame: 'masculine' | 'feminine';
}

export interface PersonalityTraits {
  arrogance: number; // 0-1
  caution: number; // 0-1
  honor: number; // 0-1
  creativityBias: number; // 0-1
  patience: number; // 0-1
  recklessness: number; // 0-1
}

export interface StudentRecord {
  id: string;
  number: number;
  name: string;
  age: number;
  personality: string;
  story: string;
  traits: PersonalityTraits;
  defaultPowerId: string;
  powerId: string;
  level: number; // Explicit combat level (1..100), grows with every win & fight
  levelXp: number;
  rank: RankLetter;
  rankLevel: number; // 1-10
  xp: number;
  powerXp: number;
  attributes: StudentAttributes;
  visual: CharacterVisualProfile;
  wins: number;
  losses: number;
  kos: number;
  surrenders: number;
  tournamentsWon: number;
  role?: 'Aluno' | 'Professor' | 'Vilão';
  adaptedPowers?: Record<string, number>;
  pactChargesRemaining?: number;
  pactChargesDay?: number;
  maikeInventory?: string[];
  ultimateEnabled?: boolean;
  skinId?: string;
  isCustom?: boolean;
}

export interface LevelUpReport {
  studentId: string;
  studentName: string;
  oldLevel: number;
  newLevel: number;
  xpGained: number;
  rankedUp: boolean;
  newRank: RankLetter;
  unlockedMoves: string[];
  statBonusSummary: string;
}

export type ResolutionPreset = '320x180' | '480x270' | '640x360' | '960x540' | 'native';

export type CameraMode = 'horizontal' | 'third_person' | 'cinematic' | 'follow_p1' | 'follow_p2' | 'orbit';

export type GraphicsQualityPreset = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

export interface GraphicsSettings {
  resolution: ResolutionPreset;
  quality?: GraphicsQualityPreset;
  vertexJitter: boolean;
  scanlines: boolean;
  showHitboxes: boolean;
  soundEnabled: boolean;
  forceLandscapeMobile?: boolean;
  infiniteBattleTime?: boolean;
}

export interface FloatingDamageEvent {
  id: number;
  text: string;
  x: number; // normalized 0..1 screen coords
  y: number;
  color: string;
  isCrit: boolean;
  createdAt: number;
}

export interface CombatLogEntry {
  id: number;
  time: number;
  actor: string;
  message: string;
  tone: 'attack' | 'power' | 'defense' | 'ai' | 'system';
}

export interface FighterHudSnapshot {
  studentId: string;
  name: string;
  powerName: string;
  rarity: Rarity;
  level: number;
  wins: number;
  rank: RankLetter;
  rankLevel: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  aiState: AIState;
  aiThought: string;
  activeTechnique: string | null;
  comboCount: number;
  discoveredWeakness: boolean;
  patternMastery: number; // 0..100 learned about opponent
  colorHex: string;
  mistushiPact?: 'human' | 'demon' | 'angel';
  mistushiCharges?: number;
  mistushiMaxCharges?: number;
  mistushiManualPact?: boolean;
  mistushiTransforming?: boolean;
  maikeForm?: 'human' | 'titan';
  maikeIntangible?: boolean;
  maikeDimension?: 'arena' | 'void';
  maikeTransforming?: boolean;
  maikeTransformProgress?: number;
  maikeEquippedItem?: string | null;
  maikeStoredCount?: number;
  maikeOpponentInVoid?: boolean;
  maikePrisonHp?: number;
  maikePrisonMaxHp?: number;
  clarkMood?: 'relaxed' | 'serious';
  clarkGlassesState?: 'intact' | 'misaligned' | 'cracked' | 'dropped' | 'destroyed';
  clarkGlassesIntegrity?: number;
  clarkHeldObjectName?: string | null;
  clarkHeldObjectKg?: number;
  clarkLiftingCapacityKg?: number;
  ultimateUsed?: boolean;
  ultimate2Unlocked?: boolean;
  ultimate2Used?: boolean;
  ultimate2Active?: boolean;
  ultimate2Title?: string;
  ultimate2Duration?: number;
  malakor?: MalakorHudData;
}

export interface BattleHudSnapshot {
  phase: 'intro' | 'fighting' | 'ko' | 'finished' | 'cutscene';
  timerSeconds: number;
  p1: FighterHudSnapshot;
  p2: FighterHudSnapshot;
  winnerSide: 1 | 2 | 'draw' | null;
  finishReason: 'Nocaute' | 'Rendição' | 'Decisão por Tempo' | null;
  cinematicBanner: string | null;
  emergencyAwakening?: {
    side: 1 | 2;
    fighterName: string;
    title: string;
    colorHex: string;
  } | null;
  possessionCutscene?: {
    title: string;
    subtitle: string;
    progress: number;
    theme?: 'purple' | 'fire' | 'cyan' | 'crimson';
    dialogue?: string | null;
    bannerText?: string | null;
  } | null;
  ultimateCutscene?: {
    active: boolean;
    tier?: 1 | 2;
    attackerSide: 1 | 2;
    attackerName: string;
    dialogueSpeaker?: string | null;
    title: string;
    dialogue: string | null;
    primaryColor: string;
    accentColor: string;
    progress: number;
    flashAlpha: number;
    speedLinesAlpha: number;
    impactLanded: boolean;
    vignetteAlpha?: number;
    bwImpactAlpha?: number;
    impactLinesAlpha?: number;
    fadeBlackAlpha?: number;
    cartoonPaintWarpAlpha?: number;
    cartoonPaintWarpProgress?: number;
    cartoonTitleAlpha?: number;
    cartoonTitleProgress?: number;
    cartoonRadialBgAlpha?: number;
    cartoonPowAlpha?: number;
    cartoonPowScale?: number;
    cartoonTlimAlpha?: number;
    cartoonTlimX?: number;
    cartoonTlimY?: number;
    cartoonIrisProgress?: number;
    cartoonEndCardAlpha?: number;
    aliceGlassShatterAlpha?: number;
    aliceGlassShatterProgress?: number;
    aliceWakeBlurAlpha?: number;
    aliceWarpTintAlpha?: number;
    pedroThermalDistortAlpha?: number;
    pedroMagneticPulseAlpha?: number;
    elementalRadialTintAlpha?: number;
    elementalRadialTintColor?: string;
    elementalChromaticGhostAlpha?: number;
    victorGodSpeed?: {
      godSpeedTintAlpha: number;
      directionalBlurAlpha: number;
      pressureWaveAlpha: number;
      rainLensAlpha: number;
      raceTelemetry: {
        visible: boolean;
        opacity: number;
        currentSpeedKmh: number;
        distanceKm: number;
        planetaryProgressPct: number;
        maxSpeedKmh: number;
        raceElapsedSec: number;
        lapCompleteBanner: boolean;
        frozenAtImpact: boolean;
        biomeLabel: string;
      } | null;
    } | null;
  } | null;
  floatingDamages: FloatingDamageEvent[];
  recentLog: CombatLogEntry[];
}

export interface MatchSummary {
  id: string;
  timestamp: number;
  arenaId?: ArenaId;
  p1Id: string;
  p2Id: string;
  winnerId: string | null;
  reason: 'Nocaute' | 'Rendição' | 'Decisão por Tempo';
  durationSec: number;
  p1DamageDealt: number;
  p2DamageDealt: number;
  p1PowerHits: number;
  p2PowerHits: number;
  adaptedPowersUpdates?: Record<string, Record<string, number>>;
  pactChargesUpdates?: Record<string, number>;
  maikeInventoryUpdates?: Record<string, string[]>;
}

export type TournamentWishId =
  | 'level_up'
  | 'strength'
  | 'resistance'
  | 'defense'
  | 'speed'
  | 'power_mastery';

export interface TournamentWishOption {
  id: TournamentWishId;
  title: string;
  effectLabel: string;
  description: string;
}

export interface TournamentMatch {
  id: string;
  round: number; // 0 = quarter/round1, etc.
  slot: number;
  p1Id: string | null;
  p2Id: string | null;
  winnerId: string | null;
  reason?: string;
}

export interface TournamentState {
  id: string;
  name: string;
  size: 8 | 16 | 30;
  matches: TournamentMatch[];
  championId: string | null;
  wishGranted?: boolean;
  wishSummary?: string;
  createdAt: number;
}
