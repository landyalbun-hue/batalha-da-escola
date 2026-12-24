export type UltimateCameraCue =
  | 'face_closeup'
  | 'low_hero'
  | 'orbit_attacker'
  | 'orbit_defender'
  | 'defender_pov'
  | 'rush_action'
  | 'aerial_rise'
  | 'planet_space'
  | 'sky_eclipse'
  | 'top_chessboard'
  | 'mind_palace'
  | 'theater_stage'
  | 'launch_track'
  | 'impact_detonation'
  | 'landing_pose';

export type UltimateActorPose =
  | 'calm_focus'
  | 'smirk'
  | 'shout_charge'
  | 'hand_extend'
  | 'levitate_dominion'
  | 'rush_combo'
  | 'uppercut_launch'
  | 'sky_dive'
  | 'finger_snap'
  | 'ground_slam'
  | 'spin_dance'
  | 'crossed_arms'
  | 'slingshot_pull'
  | 'bow_victory'
  | 'calm_land';

export type UltimateDefenderPose =
  | 'alert'
  | 'rush_blocked'
  | 'trapped_ground'
  | 'lifted_air'
  | 'barrage_hit'
  | 'frozen_still'
  | 'disoriented'
  | 'blasted_impact'
  | 'crater_down';

export interface UltimatePhaseCue {
  start: number;
  end: number;
  camera: UltimateCameraCue;
  attackerPose: UltimateActorPose;
  defenderPose: UltimateDefenderPose;
  fov?: number;
  roll?: number;
  slowMo?: number; // 0.25..1.0 animation time dilation
  shake?: number;
  fxStage: number; // 0..5 progressive FX cue
  showDialogue?: boolean;
  triggerImpact?: boolean;
  sfx?: 'start' | 'charge' | 'rush' | 'shatter' | 'roar' | 'timestop' | 'impact' | 'whoosh';
}

export interface UltimateDialogueCue {
  start: number;
  end: number;
  speaker?: string;
  text: string;
}

export interface UltimateStagedDamageCue {
  time: number;
  percent: number;
  colorHex?: string;
  isFinal?: boolean;
}

export interface UltimateDefinition {
  studentId: string;
  characterName: string;
  title: string;
  description: string;
  unlockLevel: number;
  durationSec: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skyHex: string;
  dialogue: string;
  dialogueStart: number;
  dialogueEnd: number;
  /** Optional multi-line or alternate-speaker dialogue cues (e.g., Nhar'Zul in Maike's superattack) */
  dialogues?: UltimateDialogueCue[];
  seriousDialogue?: string; // Clark Kenny when sunglasses are broken/dropped
  impactTime: number;
  /** Optional multi-stage damage cues summing to exact Max-HP damage (e.g., VX 5%+6%+5%+9% = 25%) */
  stagedDamageCues?: UltimateStagedDamageCue[];
  /** Visual prop theme key used by ultimateVisualBuilder */
  visualKey: string;
  phases: UltimatePhaseCue[];
}

export const ULTIMATE_AI_RULES = {
  warmupSeconds: 12,
  checkIntervalSeconds: 3,
  activationProbability: 0.08,
  missRetryCooldownSeconds: 5.0,
  maxPerBattle: 1,
} as const;

/**
 * Exact unlock level rule:
 * - Pedro L: Level 70
 * - All other 39 characters: Level 5
 */
export function getUltimateUnlockLevel(studentId: string): number {
  if (studentId === 'pedro_azevedo') return 70;
  if (
    studentId === 'gorath' ||
    studentId === 'ignar' ||
    studentId === 'zephyros' ||
    studentId === 'thalass' ||
    studentId === 'raikron' ||
    studentId === 'sylvar' ||
    studentId === 'nexus'
  ) {
    return 1;
  }
  return 5;
}

export function canUnlockUltimate(studentId: string, level: number): boolean {
  return level >= getUltimateUnlockLevel(studentId);
}

/**
 * Exact damage ratio over opponent's MAX HP (NO strength/level/rarity/crit/defense multipliers!):
 * - Pedro L: 80% (Lv.70+)
 * - Morkai: 27%
 * - Malakor: 60%
 * - Prof. Jack: 50%
 * - Luke: 30% (Lv.5-29), 50% (Lv.30-49), 70% (Lv.50-100)
 * - Primordial Demons (Lv.1): Gorath 40%, Ignar 40%, Zephyros 35%, Thalass 40%, Raikron 45%, Sylvar 40%, Nexus 75%
 * - All other characters: exactly 25%
 */
export function getUltimateDamageRatio(studentId: string, attackerLevel: number): number {
  if (studentId === 'pedro_azevedo') return 0.8;
  if (studentId === 'morkai') return 0.27;
  if (studentId === 'vilao_mahoraga') return 0.6;
  if (studentId === 'prof_jack') return 0.5;
  if (studentId === 'gorath' || studentId === 'ignar' || studentId === 'thalass' || studentId === 'sylvar') {
    return 0.4;
  }
  if (studentId === 'zephyros') return 0.35;
  if (studentId === 'raikron') return 0.45;
  if (studentId === 'nexus') return 0.75;
  if (studentId === 'luke') {
    if (attackerLevel >= 50) return 0.7;
    if (attackerLevel >= 30) return 0.5;
    return 0.3;
  }
  return 0.25;
}

export function computeUltimateDamage(
  studentId: string,
  attackerLevel: number,
  defenderMaxHp: number,
): number {
  const ratio = getUltimateDamageRatio(studentId, attackerLevel);
  return Math.max(1, Math.round(defenderMaxHp * ratio));
}

export const ULTIMATE_CATALOG: Record<string, UltimateDefinition> = {
  // 01 — PEDRO L (Lv.70 · 80% · 22s)
  pedro_azevedo: {
    studentId: 'pedro_azevedo',
    characterName: 'Pedro L',
    title: 'Ponta Incandescente Suprema',
    description: 'Pedro L retira um pequeno frasco de ferro líquido, extrai o metal em gravidade zero por magnetismo, molda uma ponta helicoidal incandescente a altíssima rotação e a dispara em velocidade supersônica para arremessar o oponente a 400 metros.',
    unlockLevel: 70,
    durationSec: 22,
    primaryColor: '#ff7a18',
    secondaryColor: '#cbd5e1',
    accentColor: '#fde047',
    skyHex: '#161d28',
    dialogue: 'Agora eu sei controlar muito melhor o meu poder.',
    dialogueStart: 1.6,
    dialogueEnd: 3.7,
    impactTime: 17.55,
    visualKey: 'pedro_ponta_incandescente',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 4, end: 7, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 40, slowMo: 0.55, fxStage: 1, sfx: 'whoosh' },
      { start: 7, end: 11, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 42, shake: 0.08, fxStage: 2, sfx: 'charge' },
      { start: 11, end: 16, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 46, shake: 0.28, fxStage: 3, sfx: 'charge' },
      { start: 16, end: 20, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 56, shake: 0.85, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 20, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 38, fxStage: 5 },
    ],
  },

  // 02 — WILLIAM DUARTE (Lv.5 · 25% · 20s)
  william_duarte: {
    studentId: 'william_duarte',
    characterName: 'William Duarte',
    title: 'Eclipse do Abismo',
    description: 'William mergulha a arena em trevas densas, golpeia o alvo em alta velocidade a partir das sombras e invoca um eclipse abissal que esmaga o inimigo sob pressão sombria.',
    unlockLevel: 5,
    durationSec: 20,
    primaryColor: '#7c3aed',
    secondaryColor: '#1e1b4b',
    accentColor: '#c084fc',
    skyHex: '#070312',
    dialogue: 'Você nunca esteve no meu nível.',
    dialogueStart: 9.2,
    dialogueEnd: 13.4,
    impactTime: 17.0,
    visualKey: 'william_eclipse',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 50, shake: 0.25, fxStage: 1, sfx: 'rush' },
      { start: 8, end: 13, camera: 'sky_eclipse', attackerPose: 'calm_focus', defenderPose: 'lifted_air', fov: 52, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 13, end: 17, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 46, shake: 0.35, fxStage: 3, sfx: 'charge' },
      { start: 17, end: 20, camera: 'impact_detonation', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 54, slowMo: 0.5, shake: 0.85, fxStage: 4, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 03 — CLARK KENNY (Lv.5 · 25% · 22s — PUNHO DO COLOSSO)
  arthur_montenegro: {
    studentId: 'arthur_montenegro',
    characterName: 'Clark Kenny',
    title: 'Punho do Colosso',
    description: 'Clark retira seus óculos, concentra toda sua superforça física absoluta no punho direito até afundar e rachar o solo, e dispara um único soco esmagador que arremessa o adversário por 300 metros atravessando formações rochosas.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#b91c1c',
    secondaryColor: '#d97706',
    accentColor: '#f8fafc',
    skyHex: '#1b0809',
    dialogue: 'Foi só um soco.',
    seriousDialogue: 'Foi só um soco.',
    dialogueStart: 19.65,
    dialogueEnd: 21.85,
    impactTime: 10.95,
    visualKey: 'clark_colossus_punch',
    phases: [
      { start: 0, end: 3, camera: 'low_hero', attackerPose: 'smirk', defenderPose: 'alert', fov: 40, fxStage: 0 },
      { start: 3, end: 7, camera: 'orbit_attacker', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 34, shake: 0.18, fxStage: 1 },
      { start: 7, end: 10, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'alert', fov: 56, shake: 0.34, fxStage: 2 },
      { start: 10, end: 13, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 36, slowMo: 0.16, shake: 1.0, fxStage: 3, triggerImpact: true },
      { start: 13, end: 19, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 58, shake: 0.42, fxStage: 4 },
      { start: 19, end: 22, camera: 'face_closeup', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 40, fxStage: 5, showDialogue: true },
    ],
  },

  // 04 — HELENA VASCONCELOS (Lv.5 · 25% · 18s)
  helena_vasconcelos: {
    studentId: 'helena_vasconcelos',
    characterName: 'Helena Vasconcelos',
    title: 'Zero Absoluto',
    description: 'Helena congela a atmosfera inteira em cristais glaciais, aprisiona o adversário em um bloco de gelo absoluto e estala os dedos para estilhaçá-lo em mil fragmentos congelantes.',
    unlockLevel: 5,
    durationSec: 18,
    primaryColor: '#67e8f9',
    secondaryColor: '#0284c7',
    accentColor: '#ffffff',
    skyHex: '#041422',
    dialogue: 'A temperatura perfeita. O resultado inevitável.',
    dialogueStart: 8.6,
    dialogueEnd: 12.9,
    impactTime: 13.4,
    visualKey: 'helena_zero',
    phases: [
      { start: 0, end: 4, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 42, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'frozen_still', fov: 44, fxStage: 1, sfx: 'charge' },
      { start: 8, end: 13, camera: 'orbit_attacker', attackerPose: 'finger_snap', defenderPose: 'frozen_still', fov: 48, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 13, end: 18, camera: 'impact_detonation', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 54, slowMo: 0.45, shake: 0.8, fxStage: 3, triggerImpact: true, sfx: 'shatter' },
    ],
  },

  // 05 — DANTE FERREIRA (Lv.5 · 25% · 20s)
  dante_ferreira: {
    studentId: 'dante_ferreira',
    characterName: 'Dante Ferreira',
    title: 'Supernova Carmesim',
    description: 'Dante acende uma aura flamejante incandescente, atropela o rival com uma sequência explosiva de golpes de fogo e detona uma esfera solar carmesim à queima-roupa.',
    unlockLevel: 5,
    durationSec: 20,
    primaryColor: '#ff5722',
    secondaryColor: '#dc2626',
    accentColor: '#fde047',
    skyHex: '#1c0503',
    dialogue: 'VAMOS VER SE VOCÊ AGUENTA ISSO!',
    dialogueStart: 10.0,
    dialogueEnd: 14.0,
    impactTime: 15.2,
    visualKey: 'dante_supernova',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 38, shake: 0.25, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 54, roll: 0.08, shake: 0.35, fxStage: 1, sfx: 'rush' },
      { start: 9, end: 14, camera: 'low_hero', attackerPose: 'uppercut_launch', defenderPose: 'lifted_air', fov: 52, slowMo: 0.65, shake: 0.3, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 14, end: 18, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 60, slowMo: 0.5, shake: 0.92, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 18, end: 20, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 06 — LUNA MARTINS (Lv.5 · 25% · 16s)
  luna_martins: {
    studentId: 'luna_martins',
    characterName: 'Luna Martins',
    title: 'Apagamento Total',
    description: 'Luna desaparece completamente do campo visual e sensorial, cercando o oponente com golpes silenciosos de todos os ângulos antes de aplicar o golpe decisivo pelas costas.',
    unlockLevel: 5,
    durationSec: 16,
    primaryColor: '#a5b4fc',
    secondaryColor: '#6366f1',
    accentColor: '#e0e7ff',
    skyHex: '#0a0e1a',
    dialogue: 'Desculpa... mas eu preciso vencer.',
    dialogueStart: 8.4,
    dialogueEnd: 11.9,
    impactTime: 13.8,
    visualKey: 'luna_erase',
    phases: [
      { start: 0, end: 3, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 3, end: 8, camera: 'defender_pov', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 56, shake: 0.22, fxStage: 1, sfx: 'whoosh' },
      { start: 8, end: 12, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'disoriented', fov: 36, slowMo: 0.55, fxStage: 2, showDialogue: true },
      { start: 12, end: 16, camera: 'impact_detonation', attackerPose: 'rush_combo', defenderPose: 'crater_down', fov: 50, shake: 0.7, fxStage: 3, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 07 — VICTOR ALMEIDA (Lv.5 · 25% · 22s · GOD SPEED — ONE INCH PUNCH)
  victor_almeida: {
    studentId: 'victor_almeida',
    characterName: 'Victor Almeida',
    title: 'God Speed — One Inch Punch',
    description:
      'Na Metrópole da Chuva Congelada, Victor ativa o estado God Speed desacelerando a tempestade e o adversário até quase pararem, analisa o rival entre gotas suspensas e aplica um soco de uma polegada cuja onda de choque explode ao restaurar o tempo.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#38bdf8',
    secondaryColor: '#0f172a',
    accentColor: '#f0f9ff',
    skyHex: '#060b14',
    dialogue: 'Vamos ver se você consegue perceber.',
    dialogueStart: 1.8,
    dialogueEnd: 3.1,
    dialogues: [
      { start: 1.8, end: 3.1, speaker: 'Victor Almeida', text: 'Vamos ver se você consegue perceber.' },
      { start: 9.1, end: 11.0, speaker: 'Victor Almeida', text: 'Você ainda nem percebeu que eu saí do lugar.' },
      { start: 16.05, end: 17.05, speaker: 'Victor Almeida', text: 'Agora você pode reagir.' },
    ],
    impactTime: 17.12,
    visualKey: 'victor_god_speed_one_inch',
    phases: [
      { start: 0, end: 3, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 26, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 3, end: 6, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'frozen_still', fov: 44, fxStage: 1, sfx: 'timestop' },
      { start: 6, end: 11, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'frozen_still', fov: 36, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 11, end: 16, camera: 'face_closeup', attackerPose: 'hand_extend', defenderPose: 'frozen_still', fov: 26, slowMo: 0.2, fxStage: 3, sfx: 'charge' },
      { start: 16, end: 20, camera: 'launch_track', attackerPose: 'calm_focus', defenderPose: 'blasted_impact', fov: 58, shake: 0.85, fxStage: 4, showDialogue: true, triggerImpact: true, sfx: 'impact' },
      { start: 20, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 36, fxStage: 5 },
    ],
  },

  // 08 — SOFIA NAKAMURA (Lv.5 · 25% · 18s)
  sofia_nakamura: {
    studentId: 'sofia_nakamura',
    characterName: 'Sofia Nakamura',
    title: 'Fênix Celular',
    description: 'Sofia libera energia vital esmeralda em forma de asas celulares, regenera seu ímpeto durante o avanço e libera um pulso bioenergético concentrado que arremessa o rival.',
    unlockLevel: 5,
    durationSec: 18,
    primaryColor: '#34d399',
    secondaryColor: '#10b981',
    accentColor: '#fef08a',
    skyHex: '#051914',
    dialogue: 'Enquanto eu puder me levantar, ainda não acabou.',
    dialogueStart: 8.2,
    dialogueEnd: 12.2,
    impactTime: 14.4,
    visualKey: 'sofia_phoenix',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'orbit_attacker', attackerPose: 'crossed_arms', defenderPose: 'rush_blocked', fov: 44, shake: 0.15, fxStage: 1, sfx: 'charge' },
      { start: 8, end: 12, camera: 'low_hero', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 50, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 12, end: 16, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 54, shake: 0.78, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 16, end: 18, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 42, fxStage: 4 },
    ],
  },

  // 09 — GABRIEL ROCHA (Lv.5 · 25% · 22s)
  gabriel_rocha: {
    studentId: 'gabriel_rocha',
    characterName: 'Gabriel Rocha',
    title: 'Punhos dos Titãs',
    description: 'No Cânion dos Colossos, Gabriel faz emergir dois braços gigantescos de rocha articulados que esmagam o oponente pelos lados antes de um terceiro punho subterrâneo lançá-lo a 150 metros de altura.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#ea580c',
    secondaryColor: '#7c2d12',
    accentColor: '#fbbf24',
    skyHex: '#7c2d12',
    dialogue: 'Você está lutando no meu território.',
    dialogueStart: 1.0,
    dialogueEnd: 2.9,
    dialogues: [
      { start: 1.0, end: 2.9, text: 'Você está lutando no meu território.' },
      { start: 19.6, end: 21.8, text: 'A própria terra luta comigo.' },
    ],
    impactTime: 16.4,
    visualKey: 'gabriel_punhos_titas',
    phases: [
      { start: 0, end: 3, camera: 'face_closeup', attackerPose: 'ground_slam', defenderPose: 'alert', fov: 38, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 3, end: 8, camera: 'low_hero', attackerPose: 'ground_slam', defenderPose: 'trapped_ground', fov: 52, shake: 0.35, fxStage: 1, sfx: 'charge' },
      { start: 8, end: 13, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'barrage_hit', fov: 54, slowMo: 0.6, shake: 0.65, fxStage: 2, sfx: 'roar' },
      { start: 13, end: 18, camera: 'impact_detonation', attackerPose: 'uppercut_launch', defenderPose: 'blasted_impact', fov: 60, shake: 0.95, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 18, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 38, fxStage: 4, showDialogue: true },
    ],
  },

  // 10 — ISADORA BLACK (Lv.5 · 25% · 22s)
  isadora_black: {
    studentId: 'isadora_black',
    characterName: 'Isadora Black',
    title: 'Fragmentação Mental',
    description: 'Isadora invade telepaticamente a mente do adversário, aprisionando sua consciência no Labirinto da Consciência cercado por centenas de espelhos de memórias até estalar os dedos e provocar ruptura psíquica.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#c084fc',
    secondaryColor: '#4c1d95',
    accentColor: '#f5d0fe',
    skyHex: '#160726',
    dialogue: 'Seus pensamentos estão fazendo muito barulho.',
    dialogueStart: 1.6,
    dialogueEnd: 3.8,
    dialogues: [
      { start: 1.6, end: 3.8, text: 'Seus pensamentos estão fazendo muito barulho.' },
      { start: 14.3, end: 15.6, text: 'Silêncio.' },
    ],
    impactTime: 16.2,
    visualKey: 'isadora_fragmentacao_mental',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'disoriented', fov: 30, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 4, end: 9, camera: 'mind_palace', attackerPose: 'calm_focus', defenderPose: 'disoriented', fov: 52, fxStage: 1, sfx: 'timestop' },
      { start: 9, end: 14, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 54, fxStage: 2, sfx: 'charge' },
      { start: 14, end: 19, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'trapped_ground', fov: 56, fxStage: 3, showDialogue: true, triggerImpact: true, sfx: 'shatter' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'trapped_ground', fov: 36, fxStage: 4 },
    ],
  },

  // 11 — MIGUEL TORRES (Lv.5 · 25% · 22s)
  miguel_torres: {
    studentId: 'miguel_torres',
    characterName: 'Miguel Torres',
    title: 'Velocidade do Relâmpago',
    description: 'Na Metrópole Elétrica sob chuva, Miguel sobrecarrega o corpo com descargas de alta tensão, desfere um combo relâmpago de oito golpes em hipervelocidade e finaliza com o Punho do Relâmpago.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#38bdf8',
    secondaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    skyHex: '#050c1c',
    dialogue: 'Tente acompanhar.',
    dialogueStart: 1.6,
    dialogueEnd: 3.7,
    impactTime: 17.4,
    visualKey: 'miguel_velocidade_relampago',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 38, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 4, end: 8, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'disoriented', fov: 60, fxStage: 1, sfx: 'rush' },
      { start: 8, end: 14, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 52, shake: 0.3, fxStage: 2, sfx: 'rush' },
      { start: 14, end: 19, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 58, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 38, fxStage: 4 },
    ],
  },

  // 12 — BIANCA REIS (Lv.5 · 25% · 22s)
  bianca_reis: {
    studentId: 'bianca_reis',
    characterName: 'Bianca Reis',
    title: 'Dança das Mil Lâminas',
    description: 'No radiante Vale dos Ventos, Bianca executa uma dança aérea graciosa moldando centenas de lâminas curvas de ar comprimido entre pétalas de cerejeira antes de disparar a Lâmina Suprema de 30 metros.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#7dd3fc',
    secondaryColor: '#bae6fd',
    accentColor: '#ffffff',
    skyHex: '#4ea6eb',
    dialogue: 'Você consegue acompanhar o vento?',
    dialogueStart: 1.5,
    dialogueEnd: 3.8,
    impactTime: 17.6,
    visualKey: 'bianca_danca_mil_laminas',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'levitate_dominion', defenderPose: 'alert', fov: 38, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_attacker', attackerPose: 'spin_dance', defenderPose: 'alert', fov: 50, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 15, camera: 'orbit_defender', attackerPose: 'spin_dance', defenderPose: 'barrage_hit', fov: 54, fxStage: 2, sfx: 'whoosh' },
      { start: 15, end: 19, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 60, shake: 0.85, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 36, fxStage: 4 },
    ],
  },

  // 13 — NICOLAS SATO (Lv.5 · 25% · 18s)
  nicolas_sato: {
    studentId: 'nicolas_sato',
    characterName: 'Nicolas Sato',
    title: 'Queda de Meteoro',
    description: 'Nicolas acerta uma combinação marcial precisa que ergue o rival aos ares, salta acima dele e mergulha em queda meteórica concentrando toda sua força em um único ponto.',
    unlockLevel: 5,
    durationSec: 18,
    primaryColor: '#cbd5e1',
    secondaryColor: '#475569',
    accentColor: '#f97316',
    skyHex: '#0b1018',
    dialogue: 'Toda a força. Um único ponto.',
    dialogueStart: 8.4,
    dialogueEnd: 12.0,
    impactTime: 15.4,
    visualKey: 'nicolas_meteor',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 52, shake: 0.26, fxStage: 1, sfx: 'rush' },
      { start: 8, end: 12, camera: 'aerial_rise', attackerPose: 'uppercut_launch', defenderPose: 'lifted_air', fov: 54, slowMo: 0.55, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 12, end: 16, camera: 'launch_track', attackerPose: 'sky_dive', defenderPose: 'trapped_ground', fov: 62, roll: 0.09, shake: 0.85, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 16, end: 18, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 14 — VITÓRIA CAMPOS (Lv.5 · 25% · 19s)
  vitoria_campos: {
    studentId: 'vitoria_campos',
    characterName: 'Vitória Campos',
    title: 'Prisão Prismática Suprema',
    description: 'Vitória ergue barreiras energéticas prismáticas que encurralam o adversário em um poliedro de força pura, comprimindo o espaço até detonar tudo em uma onda cristalina.',
    unlockLevel: 5,
    durationSec: 19,
    primaryColor: '#22d3ee',
    secondaryColor: '#0ea5e9',
    accentColor: '#e0f2fe',
    skyHex: '#051520',
    dialogue: 'Minha defesa também é minha força.',
    dialogueStart: 9.2,
    dialogueEnd: 13.0,
    impactTime: 15.4,
    visualKey: 'vitoria_prism',
    phases: [
      { start: 0, end: 4, camera: 'low_hero', attackerPose: 'crossed_arms', defenderPose: 'rush_blocked', fov: 42, shake: 0.18, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 48, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 13, camera: 'face_closeup', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 40, slowMo: 0.65, shake: 0.25, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 13, end: 17, camera: 'impact_detonation', attackerPose: 'shout_charge', defenderPose: 'blasted_impact', fov: 56, shake: 0.85, fxStage: 3, triggerImpact: true, sfx: 'shatter' },
      { start: 17, end: 19, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 15 — RAFAEL MENDES (Lv.5 · 25% · 21s)
  rafael_mendes: {
    studentId: 'rafael_mendes',
    characterName: 'Rafael Mendes',
    title: 'Cerco Absoluto',
    description: 'Rafael projeta um tabuleiro tático luminoso sobre a arena e coordena ataques sincronizados de clones de combate por todos os flancos até selar o xeque-mate.',
    unlockLevel: 5,
    durationSec: 21,
    primaryColor: '#60a5fa',
    secondaryColor: '#1d4ed8',
    accentColor: '#dbeafe',
    skyHex: '#070f21',
    dialogue: 'Xeque-mate.',
    dialogueStart: 14.2,
    dialogueEnd: 17.2,
    impactTime: 18.4,
    visualKey: 'rafael_chess',
    phases: [
      { start: 0, end: 4, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 44, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 52, shake: 0.25, fxStage: 1, sfx: 'rush' },
      { start: 9, end: 14, camera: 'top_chessboard', attackerPose: 'calm_focus', defenderPose: 'disoriented', fov: 50, fxStage: 2, sfx: 'charge' },
      { start: 14, end: 17, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'trapped_ground', fov: 36, slowMo: 0.5, fxStage: 3, showDialogue: true },
      { start: 17, end: 21, camera: 'impact_detonation', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 56, shake: 0.85, fxStage: 4, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 16 — ALICE MOURA (Lv.5 · 25% · 22s · Abismo dos Pesadelos)
  alice_moura: {
    studentId: 'alice_moura',
    characterName: 'Alice Moura',
    title: 'Abismo dos Pesadelos',
    description:
      'Alice mergulha a mente do adversário em um oceano infinito de terror psicológico, desperta um olho abissal nas profundezas e faz um Leviatã ilusório engoli-lo antes de estilhaçar a ilusão.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#f472b6',
    secondaryColor: '#0e7490',
    accentColor: '#fbbf24',
    skyHex: '#040a14',
    dialogue: 'Eu não queria ser você agora.',
    dialogueStart: 7.1,
    dialogueEnd: 8.9,
    impactTime: 17.1,
    visualKey: 'alice_abismo_pesadelos',
    phases: [
      { start: 0, end: 3, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 46, fxStage: 0, sfx: 'start' },
      { start: 3, end: 7, camera: 'orbit_defender', attackerPose: 'levitate_dominion', defenderPose: 'disoriented', fov: 50, fxStage: 1, sfx: 'whoosh' },
      { start: 7, end: 10, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'disoriented', fov: 42, fxStage: 2, showDialogue: true },
      { start: 10, end: 14, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'trapped_ground', fov: 54, fxStage: 3, sfx: 'charge' },
      { start: 14, end: 19, camera: 'impact_detonation', attackerPose: 'levitate_dominion', defenderPose: 'blasted_impact', fov: 58, shake: 0.85, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 5, sfx: 'shatter' },
    ],
  },

  // 17 — ENZO RIBEIRO (Lv.5 · 25% · 20s)
  enzo_ribeiro: {
    studentId: 'enzo_ribeiro',
    characterName: 'Enzo Ribeiro',
    title: 'Mil Cortes de Milenium',
    description: 'Enzo conjura milhares de folhas afiadas como navalhas que giram em redemoinho, fundem-se em um dragão de origami gigante e avançam rasgando o alvo sem piedade.',
    unlockLevel: 5,
    durationSec: 20,
    primaryColor: '#f8fafc',
    secondaryColor: '#cbd5e1',
    accentColor: '#38bdf8',
    skyHex: '#0d1422',
    dialogue: 'Meu poder não é inútil!',
    dialogueStart: 9.8,
    dialogueEnd: 13.8,
    impactTime: 16.8,
    visualKey: 'enzo_origami',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 50, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 14, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'barrage_hit', fov: 54, shake: 0.28, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 14, end: 18, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 60, shake: 0.85, fxStage: 3, triggerImpact: true, sfx: 'roar' },
      { start: 18, end: 20, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 18 — CLARA FERNANDES (Lv.5 · 25% · 22s)
  clara_fernandes: {
    studentId: 'clara_fernandes',
    characterName: 'Clara Fernandes',
    title: 'Jardim do Fim',
    description: 'Clara faz brotar raízes monumentais e cipós espinhosos por todo o solo, erguendo o oponente até uma flor titânica que desabrocha em uma explosão botânica.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#22c55e',
    secondaryColor: '#15803d',
    accentColor: '#f472b6',
    skyHex: '#06180d',
    dialogue: 'A natureza sempre encontra uma maneira.',
    dialogueStart: 9.6,
    dialogueEnd: 13.8,
    impactTime: 17.5,
    visualKey: 'clara_garden',
    phases: [
      { start: 0, end: 4, camera: 'low_hero', attackerPose: 'ground_slam', defenderPose: 'alert', fov: 42, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 52, shake: 0.22, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 14, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'lifted_air', fov: 50, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 14, end: 19, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 58, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 19 — SAMUEL COSTA (Lv.5 · 25% · 18s)
  samuel_costa: {
    studentId: 'samuel_costa',
    characterName: 'Samuel Costa',
    title: 'Bastião Diamante',
    description: 'Samuel reveste o corpo inteiro com armadura de diamante inquebrável, absorve a investida inimiga sem recuar um passo e revida com uma carga blindada avassaladora.',
    unlockLevel: 5,
    durationSec: 18,
    primaryColor: '#e2e8f0',
    secondaryColor: '#38bdf8',
    accentColor: '#ffffff',
    skyHex: '#0c131d',
    dialogue: 'Vai precisar de muito mais do que isso.',
    dialogueStart: 8.2,
    dialogueEnd: 11.9,
    impactTime: 15.0,
    visualKey: 'samuel_diamond',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'crossed_arms', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'orbit_attacker', attackerPose: 'crossed_arms', defenderPose: 'rush_blocked', fov: 46, shake: 0.24, fxStage: 1, sfx: 'shatter' },
      { start: 8, end: 12, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 44, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 12, end: 16, camera: 'impact_detonation', attackerPose: 'rush_combo', defenderPose: 'blasted_impact', fov: 56, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 16, end: 18, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 20 — AURORA KLEIN (Lv.5 · 25% · 24s)
  aurora_klein: {
    studentId: 'aurora_klein',
    characterName: 'Aurora Klein',
    title: 'Singularidade Absoluta',
    description: 'Aurora inverte a gravidade fazendo detritos e o adversário flutuarem ao redor de uma singularidade violeta, comprimindo tudo antes de esmagar o alvo contra o chão.',
    unlockLevel: 5,
    durationSec: 24,
    primaryColor: '#8b5cf6',
    secondaryColor: '#312e81',
    accentColor: '#e879f9',
    skyHex: '#070415',
    dialogue: 'Até as leis do universo se curvam diante de mim.',
    dialogueStart: 10.0,
    dialogueEnd: 14.8,
    impactTime: 19.6,
    visualKey: 'aurora_singularity',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'aerial_rise', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 54, shake: 0.22, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 15, camera: 'orbit_attacker', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 52, slowMo: 0.6, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 15, end: 21, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 62, roll: 0.1, shake: 0.95, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 21, end: 24, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 21 — DIEGO LOPES (Lv.5 · 25% · 19s)
  diego_lopes: {
    studentId: 'diego_lopes',
    characterName: 'Diego Lopes',
    title: 'Estilingue do Caos',
    description: 'Diego estica os braços elásticos prendendo-se na arena como um estilingue humano, acumula tensão extrema e dispara-se como um projétil supersônico contra o adversário.',
    unlockLevel: 5,
    durationSec: 19,
    primaryColor: '#fb923c',
    secondaryColor: '#ea580c',
    accentColor: '#fef08a',
    skyHex: '#180d05',
    dialogue: 'Essa vai ser divertida!',
    dialogueStart: 9.2,
    dialogueEnd: 12.8,
    impactTime: 15.8,
    visualKey: 'diego_slingshot',
    phases: [
      { start: 0, end: 4, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 48, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 56, shake: 0.26, fxStage: 1, sfx: 'rush' },
      { start: 9, end: 13, camera: 'low_hero', attackerPose: 'slingshot_pull', defenderPose: 'disoriented', fov: 54, slowMo: 0.65, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 13, end: 17, camera: 'launch_track', attackerPose: 'rush_combo', defenderPose: 'blasted_impact', fov: 64, roll: 0.1, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 17, end: 19, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 22 — MAYA OLIVEIRA (Lv.5 · 25% · 20s)
  maya_oliveira: {
    studentId: 'maya_oliveira',
    characterName: 'Maya Oliveira',
    title: 'Réquiem Supersônico',
    description: 'Maya silencia completamente a arena, rege ondas acústicas magenta concêntricas que atingem o alvo em ritmo musical e estala os dedos liberando todo o som acumulado em uma explosão supersônica.',
    unlockLevel: 5,
    durationSec: 20,
    primaryColor: '#ec4899',
    secondaryColor: '#d946ef',
    accentColor: '#fbcfe8',
    skyHex: '#190612',
    dialogue: 'Escute o último movimento.',
    dialogueStart: 9.2,
    dialogueEnd: 13.8,
    impactTime: 15.2,
    visualKey: 'maya_requiem',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'timestop' },
      { start: 4, end: 9, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 50, shake: 0.18, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 14, camera: 'low_hero', attackerPose: 'spin_dance', defenderPose: 'barrage_hit', fov: 52, slowMo: 0.65, shake: 0.28, fxStage: 2, showDialogue: true, sfx: 'rush' },
      { start: 14, end: 18, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 62, shake: 0.92, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 18, end: 20, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 23 — LEONARDO CRUZ (Lv.5 · 25% · 19s)
  leonardo_cruz: {
    studentId: 'leonardo_cruz',
    characterName: 'Leonardo Cruz',
    title: 'Dínamo Perpétuo',
    description: 'Leonardo assume guarda absoluta, absorve toda a energia cinética dos ataques inimigos em linhas douradas pelo corpo e devolve tudo em um único contra-ataque devastador.',
    unlockLevel: 5,
    durationSec: 19,
    primaryColor: '#f59e0b',
    secondaryColor: '#fbbf24',
    accentColor: '#fef08a',
    skyHex: '#181004',
    dialogue: 'Receba de volta tudo o que me entregou.',
    dialogueStart: 9.0,
    dialogueEnd: 13.0,
    impactTime: 14.2,
    visualKey: 'leonardo_dynamo',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'crossed_arms', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_attacker', attackerPose: 'crossed_arms', defenderPose: 'rush_blocked', fov: 48, shake: 0.28, fxStage: 1, sfx: 'rush' },
      { start: 9, end: 13, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 40, slowMo: 0.55, shake: 0.25, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 13, end: 17, camera: 'launch_track', attackerPose: 'rush_combo', defenderPose: 'blasted_impact', fov: 62, roll: 0.08, shake: 0.95, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 17, end: 19, camera: 'landing_pose', attackerPose: 'crossed_arms', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 24 — YUMI TANAKA (Lv.5 · 25% · 21s)
  yumi_tanaka: {
    studentId: 'yumi_tanaka',
    characterName: 'Yumi Tanaka',
    title: 'Dança das Fendas',
    description: 'Yumi abre múltiplos portais azulados ao redor do alvo, atravessa fendas dimensionais golpeando de todos os ângulos e finaliza com um chute aéreo através de uma sequência de portais.',
    unlockLevel: 5,
    durationSec: 21,
    primaryColor: '#38bdf8',
    secondaryColor: '#6366f1',
    accentColor: '#e0f2fe',
    skyHex: '#070d20',
    dialogue: 'Consegue adivinhar onde eu vou aparecer agora?',
    dialogueStart: 10.2,
    dialogueEnd: 14.8,
    impactTime: 17.0,
    visualKey: 'yumi_rifts',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 10, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 56, shake: 0.26, fxStage: 1, sfx: 'whoosh' },
      { start: 10, end: 15, camera: 'aerial_rise', attackerPose: 'spin_dance', defenderPose: 'lifted_air', fov: 54, slowMo: 0.6, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 15, end: 19, camera: 'launch_track', attackerPose: 'sky_dive', defenderPose: 'blasted_impact', fov: 62, roll: 0.1, shake: 0.88, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 21, camera: 'landing_pose', attackerPose: 'bow_victory', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 25 — HEITOR BARBOSA (Lv.5 · 25% · 19s)
  heitor_barbosa: {
    studentId: 'heitor_barbosa',
    characterName: 'Heitor Barbosa',
    title: 'Tempestade Abrasiva',
    description: 'Heitor levanta um redemoinho sufocante de poeira mineral e partículas metálicas em alta velocidade que cega, corta e comprime o adversário até a detonação central.',
    unlockLevel: 5,
    durationSec: 19,
    primaryColor: '#d6d3d1',
    secondaryColor: '#92400e',
    accentColor: '#fbbf24',
    skyHex: '#171410',
    dialogue: 'Nunca subestime as pequenas coisas.',
    dialogueStart: 9.0,
    dialogueEnd: 13.0,
    impactTime: 17.0,
    visualKey: 'heitor_dust',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'defender_pov', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 56, shake: 0.22, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 13, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 54, slowMo: 0.65, shake: 0.3, fxStage: 2, showDialogue: true, sfx: 'rush' },
      { start: 13, end: 17, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 52, shake: 0.42, fxStage: 3, sfx: 'charge' },
      { start: 17, end: 19, camera: 'impact_detonation', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 58, shake: 0.9, fxStage: 4, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 26 — SERENA VALENTE (Lv.5 · 25% · 21s)
  serena_valente: {
    studentId: 'serena_valente',
    characterName: 'Serena Valente',
    title: 'Aurora Prismática',
    description: 'Serena conjura prismas celestiais de luz dourada que cercam o inimigo, refratam feixes solares convergentes e iluminam a arena em uma explosão radiante.',
    unlockLevel: 5,
    durationSec: 21,
    primaryColor: '#fef08a',
    secondaryColor: '#f59e0b',
    accentColor: '#ffffff',
    skyHex: '#141205',
    dialogue: 'A luz sempre encontra seu destino.',
    dialogueStart: 9.2,
    dialogueEnd: 13.8,
    impactTime: 16.0,
    visualKey: 'serena_aurora',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 52, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 14, camera: 'aerial_rise', attackerPose: 'levitate_dominion', defenderPose: 'trapped_ground', fov: 54, slowMo: 0.6, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 14, end: 19, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 62, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 21, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 27 — THEO CARDOSO (Lv.5 · 25% · 22s)
  theo_cardoso: {
    studentId: 'theo_cardoso',
    characterName: 'Theo Cardoso',
    title: 'Leviatã das Profundezas',
    description: 'Theo inunda a arena com correntes oceânicas gigantescas, aprisiona o alvo dentro de um vórtice aquático e invoca a pressão esmagadora das profundezas.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#0ea5e9',
    secondaryColor: '#0369a1',
    accentColor: '#bae6fd',
    skyHex: '#041221',
    dialogue: 'Não lute contra a corrente.',
    dialogueStart: 9.2,
    dialogueEnd: 13.8,
    impactTime: 16.5,
    visualKey: 'theo_tidal',
    phases: [
      { start: 0, end: 4, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 42, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'lifted_air', fov: 54, shake: 0.24, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 14, camera: 'sky_eclipse', attackerPose: 'spin_dance', defenderPose: 'lifted_air', fov: 56, slowMo: 0.65, shake: 0.3, fxStage: 2, showDialogue: true, sfx: 'roar' },
      { start: 14, end: 19, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 62, shake: 0.92, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 19, end: 22, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 28 — NAOMI SILVA (Lv.5 · 25% · 24s)
  naomi_silva: {
    studentId: 'naomi_silva',
    characterName: 'Naomi Silva',
    title: 'Ápice Evolutivo',
    description: 'Naomi analisa e assimila instantaneamente o ritmo do oponente, ativa sua adaptação biológica máxima e desfecha uma ofensiva perfeita e impossível de prever.',
    unlockLevel: 5,
    durationSec: 24,
    primaryColor: '#10b981',
    secondaryColor: '#f43f5e',
    accentColor: '#a7f3d0',
    skyHex: '#071713',
    dialogue: 'Você acabou de me ensinar como derrotá-lo.',
    dialogueStart: 10.0,
    dialogueEnd: 14.8,
    impactTime: 19.2,
    visualKey: 'naomi_apex',
    phases: [
      { start: 0, end: 4, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'rush_blocked', fov: 44, shake: 0.22, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 36, slowMo: 0.55, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 15, camera: 'low_hero', attackerPose: 'levitate_dominion', defenderPose: 'disoriented', fov: 48, slowMo: 0.65, shake: 0.25, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 15, end: 21, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'blasted_impact', fov: 60, shake: 0.9, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 21, end: 24, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 29 — OLIVER SANTOS (Lv.5 · 25% · 23s)
  oliver_santos: {
    studentId: 'oliver_santos',
    characterName: 'Oliver Santos',
    title: 'Jackpot do Destino',
    description: 'Oliver manipula as probabilidades ao extremo fazendo todos os imprevistos da arena confluírem contra o adversário em uma sequência improvável que culmina no acerto crítico do destino.',
    unlockLevel: 5,
    durationSec: 23,
    primaryColor: '#fbbf24',
    secondaryColor: '#10b981',
    accentColor: '#fef9c3',
    skyHex: '#131407',
    dialogue: 'Parece que hoje não é o seu dia.',
    dialogueStart: 14.0,
    dialogueEnd: 18.0,
    impactTime: 19.6,
    visualKey: 'oliver_jackpot',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 38, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_attacker', attackerPose: 'smirk', defenderPose: 'rush_blocked', fov: 48, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 14, camera: 'orbit_defender', attackerPose: 'finger_snap', defenderPose: 'disoriented', fov: 54, shake: 0.24, fxStage: 2, sfx: 'charge' },
      { start: 14, end: 18, camera: 'low_hero', attackerPose: 'smirk', defenderPose: 'trapped_ground', fov: 46, slowMo: 0.55, fxStage: 3, showDialogue: true, sfx: 'charge' },
      { start: 18, end: 21, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 60, shake: 0.92, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 21, end: 23, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 44, fxStage: 5 },
    ],
  },

  // 30 — AKIRA MORETTI (Lv.5 · 25% · 24s)
  akira_moretti: {
    studentId: 'akira_moretti',
    characterName: 'Akira Moretti',
    title: 'Estase Cronológica',
    description: 'Akira congela completamente o fluxo do tempo, desfere uma chuva de golpes precisos sobre o adversário paralisado e libera todos os impactos simultaneamente ao estalar os dedos.',
    unlockLevel: 5,
    durationSec: 24,
    primaryColor: '#fde047',
    secondaryColor: '#06b6d4',
    accentColor: '#ffffff',
    skyHex: '#090d16',
    dialogue: 'Um segundo é tudo de que preciso.',
    dialogueStart: 15.0,
    dialogueEnd: 19.0,
    impactTime: 20.2,
    visualKey: 'akira_chrono',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'sky_eclipse', attackerPose: 'hand_extend', defenderPose: 'frozen_still', fov: 52, slowMo: 0.25, fxStage: 1, sfx: 'timestop' },
      { start: 9, end: 15, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'frozen_still', fov: 48, slowMo: 0.6, fxStage: 2, sfx: 'rush' },
      { start: 15, end: 19, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'frozen_still', fov: 44, slowMo: 0.45, fxStage: 3, showDialogue: true, sfx: 'charge' },
      { start: 19, end: 22, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 62, shake: 0.96, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 22, end: 24, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 5 },
    ],
  },

  // 31 — LUKE (Lv.5 · 30%/50%/70% by level · 28s)
  luke: {
    studentId: 'luke',
    characterName: 'Luke',
    title: 'Desejo do Fim',
    description: 'Luke distorce as leis da realidade ao redor da arena, eleva o campo inteiro em luz violeta-dourada e pronuncia seu desejo absoluto, cujo poder escala conforme seu nível (30% / 50% / 70% da vida máxima).',
    unlockLevel: 5,
    durationSec: 28,
    primaryColor: '#e879f9',
    secondaryColor: '#fef08a',
    accentColor: '#f0abfc',
    skyHex: '#0b0214',
    dialogue: 'Eu desejo que esta batalha termine.',
    dialogueStart: 15.2,
    dialogueEnd: 20.0,
    impactTime: 21.8,
    visualKey: 'luke_wish',
    phases: [
      { start: 0, end: 4, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'rush_blocked', fov: 42, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 52, roll: 0.08, shake: 0.22, fxStage: 1, sfx: 'timestop' },
      { start: 9, end: 15, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 58, slowMo: 0.55, fxStage: 2, sfx: 'charge' },
      { start: 15, end: 20, camera: 'face_closeup', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 40, slowMo: 0.5, fxStage: 3, showDialogue: true, sfx: 'charge' },
      { start: 20, end: 25, camera: 'impact_detonation', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 66, slowMo: 0.4, shake: 1.0, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 25, end: 28, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 5 },
    ],
  },

  // 32 — BILL (Lv.5 · 25% · 26s · Gorilla -> Rhino -> T-Rex 3D models)
  bill: {
    studentId: 'bill',
    characterName: 'Bill',
    title: 'Fúria da Era Primordial',
    description: 'Bill se metamorfoseia em tempo real em um Gorila colossal, avança como um Rinoceronte blindado e culmina em um Tiranossauro Rex gigante esmagando o rival com fúria pré-histórica.',
    unlockLevel: 5,
    durationSec: 26,
    primaryColor: '#22c55e',
    secondaryColor: '#f59e0b',
    accentColor: '#fef08a',
    skyHex: '#0c1808',
    dialogue: 'Agora você vai conhecer o verdadeiro instinto!',
    dialogueStart: 0.6,
    dialogueEnd: 4.0,
    impactTime: 21.0,
    visualKey: 'bill_apex',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 38, shake: 0.22, fxStage: 0, showDialogue: true, sfx: 'roar' },
      { start: 4, end: 9, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 54, shake: 0.42, fxStage: 1, sfx: 'rush' },
      { start: 9, end: 14, camera: 'launch_track', attackerPose: 'rush_combo', defenderPose: 'lifted_air', fov: 58, shake: 0.48, fxStage: 2, sfx: 'roar' },
      { start: 14, end: 19, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'disoriented', fov: 52, slowMo: 0.65, shake: 0.55, fxStage: 3, sfx: 'roar' },
      { start: 19, end: 23, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 62, shake: 0.98, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 23, end: 26, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 44, fxStage: 5 },
    ],
  },

  // 33 — PROFESSOR JACK (Lv.5 · 50% · 29s)
  prof_jack: {
    studentId: 'prof_jack',
    characterName: 'Prof. Jack',
    title: 'Vazio Ilimitado — Colisão Absoluta',
    description: 'Prof. Jack suspende o espaço em um domínio infinito onde o adversário fica paralisado, funde forças opostas azul e vermelha e dispara uma colisão púrpura absoluta.',
    unlockLevel: 5,
    durationSec: 29,
    primaryColor: '#9333ea',
    secondaryColor: '#38bdf8',
    accentColor: '#ef4444',
    skyHex: '#030310',
    dialogue: 'Preste atenção. Esta será sua última aula de hoje.',
    dialogueStart: 13.5,
    dialogueEnd: 18.8,
    impactTime: 25.0,
    visualKey: 'jack_hollow',
    phases: [
      { start: 0, end: 4, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'rush_blocked', fov: 42, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 32, fxStage: 1, sfx: 'charge' },
      { start: 8, end: 13, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 48, shake: 0.2, fxStage: 2, sfx: 'charge' },
      { start: 13, end: 19, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'frozen_still', fov: 56, slowMo: 0.45, fxStage: 3, showDialogue: true, sfx: 'timestop' },
      { start: 19, end: 24, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'frozen_still', fov: 48, slowMo: 0.55, shake: 0.38, fxStage: 4, sfx: 'charge' },
      { start: 24, end: 27, camera: 'launch_track', attackerPose: 'finger_snap', defenderPose: 'blasted_impact', fov: 66, roll: 0.08, shake: 1.0, fxStage: 5, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 29, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 42, fxStage: 6 },
    ],
  },

  // 34 — LEE (Lv.5 · 25% · 26s)
  lee_oito_portoes: {
    studentId: 'lee_oito_portoes',
    characterName: 'Lee',
    title: 'Oitavo Portão — Gai Noturno',
    description: 'Lee abre o Oitavo Portão liberando vapor carmesim ardente, distorce o ar em velocidade extrema e dispara um chute dragônico em chamas que atravessa a arena.',
    unlockLevel: 5,
    durationSec: 26,
    primaryColor: '#ef4444',
    secondaryColor: '#f97316',
    accentColor: '#fef08a',
    skyHex: '#1f0305',
    dialogue: 'O esforço de uma vida inteira está neste golpe!',
    dialogueStart: 14.2,
    dialogueEnd: 18.8,
    impactTime: 20.5,
    visualKey: 'lee_nightguy',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, shake: 0.16, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 48, shake: 0.35, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 14, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 58, shake: 0.45, fxStage: 2, sfx: 'rush' },
      { start: 14, end: 19, camera: 'orbit_attacker', attackerPose: 'slingshot_pull', defenderPose: 'disoriented', fov: 54, slowMo: 0.5, shake: 0.45, fxStage: 3, showDialogue: true, sfx: 'roar' },
      { start: 19, end: 23, camera: 'launch_track', attackerPose: 'rush_combo', defenderPose: 'blasted_impact', fov: 66, roll: 0.14, shake: 1.0, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 23, end: 26, camera: 'landing_pose', attackerPose: 'ground_slam', defenderPose: 'crater_down', fov: 44, fxStage: 5 },
    ],
  },

  // 35 — MALAKOR (Lv.5 · 60% · 29s)
  vilao_mahoraga: {
    studentId: 'vilao_mahoraga',
    characterName: 'Malakor',
    title: 'Supremacia Evolutiva',
    description: 'As cicatrizes adaptativas de Malakor incendeiam em energia carmesim e roxa, neutralizando a técnica do oponente e desferindo uma retaliação evolutiva devastadora de 60% da vida máxima.',
    unlockLevel: 5,
    durationSec: 29,
    primaryColor: '#dc2626',
    secondaryColor: '#7e22ce',
    accentColor: '#f87171',
    skyHex: '#12040a',
    dialogue: 'Seu poder já foi completamente superado.',
    dialogueStart: 14.2,
    dialogueEnd: 18.8,
    impactTime: 25.5,
    visualKey: 'malakor_dharma',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'orbit_attacker', attackerPose: 'calm_focus', defenderPose: 'rush_blocked', fov: 48, shake: 0.25, fxStage: 1, sfx: 'charge' },
      { start: 9, end: 14, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 52, shake: 0.42, fxStage: 2, sfx: 'roar' },
      { start: 14, end: 19, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 50, slowMo: 0.55, shake: 0.32, fxStage: 3, showDialogue: true, sfx: 'charge' },
      { start: 19, end: 25, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 58, shake: 0.55, fxStage: 4, sfx: 'rush' },
      { start: 25, end: 29, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 64, shake: 1.0, fxStage: 5, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 36 — BRUTUS (Lv.5 · 25% · 23s)
  brutus_colosso: {
    studentId: 'brutus_colosso',
    characterName: 'Brutus',
    title: 'Impacto do Titã Colossal',
    description: 'Brutus expande sua massa muscular titânica, lança o oponente ao alto com um golpe sísmico e despenca dos céus esmagando o chão em uma onda de choque vulcânica.',
    unlockLevel: 5,
    durationSec: 23,
    primaryColor: '#f97316',
    secondaryColor: '#b91c1c',
    accentColor: '#fde047',
    skyHex: '#1a0c05',
    dialogue: 'QUERO VER AGUENTAR MEU PESO!',
    dialogueStart: 9.2,
    dialogueEnd: 13.8,
    impactTime: 18.2,
    visualKey: 'brutus_colossus',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 38, shake: 0.22, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 52, shake: 0.4, fxStage: 1, sfx: 'roar' },
      { start: 9, end: 14, camera: 'orbit_attacker', attackerPose: 'uppercut_launch', defenderPose: 'lifted_air', fov: 54, slowMo: 0.6, shake: 0.45, fxStage: 2, showDialogue: true, sfx: 'rush' },
      { start: 14, end: 20, camera: 'impact_detonation', attackerPose: 'sky_dive', defenderPose: 'blasted_impact', fov: 62, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 20, end: 23, camera: 'landing_pose', attackerPose: 'shout_charge', defenderPose: 'crater_down', fov: 46, fxStage: 4 },
    ],
  },

  // 37 — LUCIO JONATHAM (Lv.5 · 25% · 22s)
  lucio_jonatham: {
    studentId: 'lucio_jonatham',
    characterName: 'Lucio Jonatham',
    title: 'Tempestade das Mil Presas',
    description: 'Lucio entra em frenesi predador, rasga a arena em investidas velozes e selvagens de todos os lados e finaliza com um mergulho cortante de garras carmesim.',
    unlockLevel: 5,
    durationSec: 22,
    primaryColor: '#ef4444',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    skyHex: '#1b0408',
    dialogue: 'HAHAHAHA! NÃO PARA AGORA!',
    dialogueStart: 9.2,
    dialogueEnd: 14.5,
    impactTime: 19.2,
    visualKey: 'lucio_fangs',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 34, roll: -0.1, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'disoriented', fov: 58, roll: 0.12, shake: 0.3, fxStage: 1, sfx: 'whoosh' },
      { start: 9, end: 15, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 58, shake: 0.42, fxStage: 2, showDialogue: true, sfx: 'rush' },
      { start: 15, end: 19, camera: 'aerial_rise', attackerPose: 'shout_charge', defenderPose: 'trapped_ground', fov: 54, slowMo: 0.5, shake: 0.35, fxStage: 3, sfx: 'roar' },
      { start: 19, end: 22, camera: 'impact_detonation', attackerPose: 'sky_dive', defenderPose: 'crater_down', fov: 62, shake: 0.94, fxStage: 4, triggerImpact: true, sfx: 'impact' },
    ],
  },

  // 38 — MORKAI (Lv.5 · 27% · 30s · MANDATORY 4.50m Mega Evolution Kaiju at ALL levels!)
  morkai: {
    studentId: 'morkai',
    characterName: 'Morkai',
    title: 'Apocalipse Voltaico',
    description: 'Morkai ativa a Mega Evolução do seu Kaiju Elétrico de 4,50 m em tempo real, cerca o campo com descargas roxo-alaranjadas e dispara um feixe voltaico apocalíptico.',
    unlockLevel: 5,
    durationSec: 30,
    primaryColor: '#9400ff',
    secondaryColor: '#ff7800',
    accentColor: '#fde047',
    skyHex: '#0b0318',
    dialogue: 'Vamos mostrar a eles o nosso verdadeiro potencial.',
    dialogueStart: 18.2,
    dialogueEnd: 22.8,
    impactTime: 24.5,
    visualKey: 'morkai_kaiju',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 34, fxStage: 0, sfx: 'start' },
      { start: 4, end: 8, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 48, shake: 0.25, fxStage: 1, sfx: 'charge' },
      { start: 8, end: 13, camera: 'sky_eclipse', attackerPose: 'hand_extend', defenderPose: 'disoriented', fov: 56, shake: 0.45, fxStage: 2, sfx: 'roar' },
      { start: 13, end: 18, camera: 'rush_action', attackerPose: 'calm_focus', defenderPose: 'barrage_hit', fov: 58, shake: 0.5, fxStage: 3, sfx: 'rush' },
      { start: 18, end: 23, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 54, slowMo: 0.6, shake: 0.35, fxStage: 4, showDialogue: true, sfx: 'charge' },
      { start: 23, end: 27, camera: 'launch_track', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 64, shake: 1.0, fxStage: 5, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 30, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 48, fxStage: 6 },
    ],
  },

  // 39 — MISTUSHI (Lv.5 · 25% · 29s · Demon -> Angel dual-spirit sequence, NO daily charge consumed!)
  mistushi: {
    studentId: 'mistushi',
    characterName: 'Mistushi',
    title: 'Julgamento dos Dois Pactos',
    description: 'Mistushi canaliza simultaneamente o Pacto Demoníaco em uma ofensiva feroz e o Pacto Angelical nos céus, encerrando em um julgamento luminoso sem consumir cargas diárias.',
    unlockLevel: 5,
    durationSec: 29,
    primaryColor: '#ef4444',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    skyHex: '#130510',
    dialogue: 'Dois espíritos. Uma única vontade.',
    dialogueStart: 19.2,
    dialogueEnd: 23.0,
    impactTime: 24.5,
    visualKey: 'mistushi_pact',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 4, end: 9, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 48, shake: 0.3, fxStage: 1, sfx: 'roar' },
      { start: 9, end: 14, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 56, shake: 0.42, fxStage: 2, sfx: 'rush' },
      { start: 14, end: 19, camera: 'orbit_attacker', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 52, shake: 0.22, fxStage: 3, sfx: 'charge' },
      { start: 19, end: 23, camera: 'aerial_rise', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 56, slowMo: 0.55, fxStage: 4, showDialogue: true, sfx: 'charge' },
      { start: 23, end: 27, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 64, shake: 0.96, fxStage: 5, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 29, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 6 },
    ],
  },

  // 40 — MAIKE (Lv.5 · 25% · 33s · Scared Maike -> 5.00m Obsidian Void Titan Nhar'Zul!)
  maike: {
    studentId: 'maike',
    characterName: 'Maike',
    title: "Nhar'Zul — Colapso Dimensional",
    description: "A entidade Nhar'Zul assume o corpo de Maike em forma de Titã do Vazio de 5,00 m, arrasta a arena para a dimensão abissal e esmaga o espaço com um colapso dimensional.",
    unlockLevel: 5,
    durationSec: 33,
    primaryColor: '#a000ff',
    secondaryColor: '#e040ff',
    accentColor: '#ffffff',
    skyHex: '#060110',
    dialogue: 'Neste lugar, até a existência precisa da minha permissão.',
    dialogueStart: 20.2,
    dialogueEnd: 25.0,
    dialogues: [
      {
        start: 0.5,
        end: 3.9,
        speaker: "Nhar'Zul",
        text: 'Maike... permita que eu assuma.',
      },
      {
        start: 20.2,
        end: 25.0,
        speaker: "Nhar'Zul",
        text: 'Neste lugar, até a existência precisa da minha permissão.',
      },
    ],
    impactTime: 26.8,
    visualKey: 'maike_void',
    phases: [
      { start: 0, end: 4, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 4, end: 9, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 48, shake: 0.28, fxStage: 1, sfx: 'timestop' },
      { start: 9, end: 15, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'disoriented', fov: 56, shake: 0.34, fxStage: 2, sfx: 'charge' },
      { start: 15, end: 20, camera: 'low_hero', attackerPose: 'shout_charge', defenderPose: 'trapped_ground', fov: 56, shake: 0.55, fxStage: 3, sfx: 'roar' },
      { start: 20, end: 25, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 58, slowMo: 0.65, shake: 0.48, fxStage: 4, showDialogue: true, sfx: 'rush' },
      { start: 25, end: 30, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 66, shake: 1.0, fxStage: 5, triggerImpact: true, sfx: 'shatter' },
      { start: 30, end: 33, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 6 },
    ],
  },

  // 41 — VX (JONATHAN) — SUPERATAQUE 1: SUPREMACIA ELEMENTAL (Lv.5 · 25% fixo único · 20s exatos!)
  vx: {
    studentId: 'vx',
    characterName: 'VX',
    title: 'Supremacia Elemental',
    description:
      'VX substitui o campo pelo Vale da Tempestade Elemental, lança duas rajadas combinadas de fogo, invoca uma tempestade torrencial e concentra todo o vento em um gigantesco Kamehameha de ar comprimido que causa exatamente 25% da vida máxima.',
    unlockLevel: 5,
    durationSec: 20,
    primaryColor: '#38bdf8',
    secondaryColor: '#ff521b',
    accentColor: '#e0f2fe',
    skyHex: '#132238',
    dialogue: 'Agora começa a ficar interessante.',
    dialogueStart: 8.15,
    dialogueEnd: 10.0,
    dialogues: [
      {
        start: 8.15,
        end: 10.0,
        speaker: 'VX',
        text: 'Agora começa a ficar interessante.',
      },
    ],
    impactTime: 16.35,
    visualKey: 'vx_supremacia_elemental',
    phases: [
      { start: 0, end: 2, camera: 'face_closeup', attackerPose: 'smirk', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 2, end: 6, camera: 'rush_action', attackerPose: 'hand_extend', defenderPose: 'barrage_hit', fov: 50, shake: 0.35, fxStage: 1, sfx: 'charge' },
      { start: 6, end: 10, camera: 'low_hero', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 44, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 10, end: 15, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 40, shake: 0.4, fxStage: 3, sfx: 'charge' },
      { start: 15, end: 18, camera: 'impact_detonation', attackerPose: 'hand_extend', defenderPose: 'blasted_impact', fov: 58, shake: 0.95, fxStage: 4, triggerImpact: true, sfx: 'impact' },
      { start: 18, end: 20, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 36, fxStage: 5 },
    ],
  },

  // 42 — PERSONAGEM CRIADO PELO JOGADOR (Lv.5 · 25% fixo da vida máxima · 18s)
  custom_hero: {
    studentId: 'custom_hero',
    characterName: 'Meu Desperto',
    title: 'Despertar Supremo — Impacto Nexus',
    description:
      'O personagem criado concentra toda a sua aura despertada, dispara uma investida veloz que lança o adversário ao ar e descarrega uma detonação dourada devastadora causando exatamente 25% da vida máxima.',
    unlockLevel: 5,
    durationSec: 18,
    primaryColor: '#d4af37',
    secondaryColor: '#38bdf8',
    accentColor: '#fef08a',
    skyHex: '#090b16',
    dialogue: 'Esse é o poder que eu criei!',
    dialogueStart: 4.0,
    dialogueEnd: 8.5,
    impactTime: 13.8,
    visualKey: 'supernova',
    phases: [
      { start: 0, end: 3.5, camera: 'face_closeup', attackerPose: 'calm_focus', defenderPose: 'alert', fov: 36, fxStage: 0, sfx: 'start' },
      { start: 3.5, end: 8.5, camera: 'orbit_attacker', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 50, shake: 0.35, fxStage: 1, showDialogue: true, sfx: 'charge' },
      { start: 8.5, end: 12.2, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 58, shake: 0.55, fxStage: 2, sfx: 'rush' },
      { start: 12.2, end: 16.0, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 66, slowMo: 0.65, shake: 0.95, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 16.0, end: 18.0, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 43 — GORATH (U1 · Colapso Continental · 32s · 40% fixo da vida máxima · Lv.1)
  gorath: {
    studentId: 'gorath',
    characterName: 'Gorath',
    title: 'Colapso Continental',
    description:
      'Gorath pisa no solo e parte o continente em fendas de magma, ergue duas montanhas de granito de 50 metros para esmagar o alvo e desaba uma placa tectônica colossal causando exatamente 40% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#a16207',
    secondaryColor: '#ea580c',
    accentColor: '#fde047',
    skyHex: '#1c1009',
    dialogue: 'A terra não esquece... ela esmaga!',
    dialogueStart: 13.5,
    dialogueEnd: 17.5,
    impactTime: 22.8,
    visualKey: 'gorath_colapso_continental',
    phases: [
      { start: 0, end: 6, camera: 'low_hero', attackerPose: 'ground_slam', defenderPose: 'alert', fov: 46, shake: 0.45, fxStage: 0, sfx: 'start' },
      { start: 6, end: 13, camera: 'orbit_attacker', attackerPose: 'shout_charge', defenderPose: 'trapped_ground', fov: 56, shake: 0.65, fxStage: 1, sfx: 'roar' },
      { start: 13, end: 21, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 62, shake: 0.75, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 68, slowMo: 0.55, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 44 — IGNAR (U1 · Dragão do Inferno Primordial · 32s · 40% fixo da vida máxima · Lv.1)
  ignar: {
    studentId: 'ignar',
    characterName: 'Ignar',
    title: 'Dragão do Inferno Primordial',
    description:
      'Ignar converte o campo em uma caldeira vulcânica, invoca um dragão de fogo vivo de 70 metros que envolve o adversário e descarrega uma tempestade de plasma incandescente causando exatamente 40% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#ea580c',
    secondaryColor: '#dc2626',
    accentColor: '#fef08a',
    skyHex: '#1f0805',
    dialogue: 'Queime até que restem apenas cinzas primordiais!',
    dialogueStart: 13.0,
    dialogueEnd: 17.5,
    impactTime: 22.2,
    visualKey: 'ignar_dragao_inferno',
    phases: [
      { start: 0, end: 6, camera: 'face_closeup', attackerPose: 'shout_charge', defenderPose: 'alert', fov: 42, shake: 0.4, fxStage: 0, sfx: 'start' },
      { start: 6, end: 13, camera: 'sky_eclipse', attackerPose: 'levitate_dominion', defenderPose: 'trapped_ground', fov: 60, shake: 0.6, fxStage: 1, sfx: 'roar' },
      { start: 13, end: 21, camera: 'orbit_defender', attackerPose: 'hand_extend', defenderPose: 'barrage_hit', fov: 62, shake: 0.75, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 70, slowMo: 0.55, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'smirk', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 45 — ZEPHYROS (U1 · Prisão dos Mil Tornados · 32s · 35% fixo da vida máxima · Lv.1)
  zephyros: {
    studentId: 'zephyros',
    characterName: 'Zephyros',
    title: 'Prisão dos Mil Tornados',
    description:
      'Zephyros encerra o adversário dentro de um vórtice de tornados múltiplos, corta o ar em velocidade hipersônica com suas lâminas de vento e dispara uma implosão barométrica causando exatamente 35% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    accentColor: '#ffffff',
    skyHex: '#0b1929',
    dialogue: 'Nem o ar que você respira lhe pertence!',
    dialogueStart: 13.5,
    dialogueEnd: 17.8,
    impactTime: 22.8,
    visualKey: 'zephyros_prisao_tornados',
    phases: [
      { start: 0, end: 6, camera: 'orbit_attacker', attackerPose: 'spin_dance', defenderPose: 'alert', fov: 50, shake: 0.35, fxStage: 0, sfx: 'whoosh' },
      { start: 6, end: 13, camera: 'orbit_defender', attackerPose: 'rush_combo', defenderPose: 'lifted_air', fov: 60, shake: 0.55, fxStage: 1, sfx: 'rush' },
      { start: 13, end: 21, camera: 'rush_action', attackerPose: 'rush_combo', defenderPose: 'barrage_hit', fov: 64, shake: 0.7, fxStage: 2, showDialogue: true, sfx: 'whoosh' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'sky_dive', defenderPose: 'blasted_impact', fov: 68, slowMo: 0.55, shake: 0.95, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 46 — THALASS (U1 · Leviatã Abissal · 32s · 40% fixo da vida máxima · Lv.1)
  thalass: {
    studentId: 'thalass',
    characterName: 'Thalass',
    title: 'Leviatã Abissal',
    description:
      'Thalass inunda a arena com um oceano negro tempestuoso e desperta um Leviatã Abissal de 120 metros que emerge das profundezas para engolir e esmagar o oponente causando exatamente 40% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#0284c7',
    secondaryColor: '#0e7490',
    accentColor: '#67e8f9',
    skyHex: '#04121f',
    dialogue: 'O abismo reclama tudo o que respira.',
    dialogueStart: 13.5,
    dialogueEnd: 17.8,
    impactTime: 22.6,
    visualKey: 'thalass_leviata_abissal',
    phases: [
      { start: 0, end: 6, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 46, shake: 0.35, fxStage: 0, sfx: 'start' },
      { start: 6, end: 13, camera: 'orbit_defender', attackerPose: 'levitate_dominion', defenderPose: 'trapped_ground', fov: 58, shake: 0.6, fxStage: 1, sfx: 'roar' },
      { start: 13, end: 21, camera: 'sky_eclipse', attackerPose: 'hand_extend', defenderPose: 'lifted_air', fov: 64, shake: 0.75, fxStage: 2, showDialogue: true, sfx: 'charge' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 68, slowMo: 0.55, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 47 — RAIKRON (U1 · Deus da Tempestade · 32s · 45% fixo da vida máxima · Lv.1)
  raikron: {
    studentId: 'raikron',
    characterName: 'Raikron',
    title: 'Deus da Tempestade',
    description:
      'Raikron ascende às nuvens negras de supercélula, dispara dezenas de relâmpagos orbitais simultâneos sobre o alvo e desaba como um meteoro de plasma puro causando exatamente 45% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#7c3aed',
    secondaryColor: '#38bdf8',
    accentColor: '#f5f3ff',
    skyHex: '#0a071a',
    dialogue: 'Contemple o trovão que partiu os céus antigos!',
    dialogueStart: 13.5,
    dialogueEnd: 17.8,
    impactTime: 22.8,
    visualKey: 'raikron_deus_tempestade',
    phases: [
      { start: 0, end: 6, camera: 'aerial_rise', attackerPose: 'levitate_dominion', defenderPose: 'alert', fov: 48, shake: 0.4, fxStage: 0, sfx: 'start' },
      { start: 6, end: 13, camera: 'sky_eclipse', attackerPose: 'shout_charge', defenderPose: 'barrage_hit', fov: 60, shake: 0.65, fxStage: 1, sfx: 'charge' },
      { start: 13, end: 21, camera: 'rush_action', attackerPose: 'sky_dive', defenderPose: 'trapped_ground', fov: 64, shake: 0.8, fxStage: 2, showDialogue: true, sfx: 'rush' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 70, slowMo: 0.5, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 48 — SYLVAR (U1 · Floresta da Condenação · 32s · 40% fixo da vida máxima · Lv.1)
  sylvar: {
    studentId: 'sylvar',
    characterName: 'Sylvar',
    title: 'Floresta da Condenação',
    description:
      'Sylvar faz brotar uma floresta ancestral colossal de raízes negras e troncos espinhosos que aprisionam o oponente, drenam sua vitalidade e explodem em esporos carmesins causando exatamente 40% da vida máxima.',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#15803d',
    secondaryColor: '#991b1b',
    accentColor: '#86efac',
    skyHex: '#07140b',
    dialogue: 'Suas raízes agora pertencem à floresta eterna.',
    dialogueStart: 13.5,
    dialogueEnd: 17.8,
    impactTime: 22.4,
    visualKey: 'sylvar_floresta_condenacao',
    phases: [
      { start: 0, end: 6, camera: 'low_hero', attackerPose: 'hand_extend', defenderPose: 'alert', fov: 44, shake: 0.35, fxStage: 0, sfx: 'start' },
      { start: 6, end: 13, camera: 'orbit_defender', attackerPose: 'calm_focus', defenderPose: 'trapped_ground', fov: 56, shake: 0.55, fxStage: 1, sfx: 'charge' },
      { start: 13, end: 21, camera: 'orbit_attacker', attackerPose: 'levitate_dominion', defenderPose: 'lifted_air', fov: 60, shake: 0.7, fxStage: 2, showDialogue: true, sfx: 'roar' },
      { start: 21, end: 27, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 68, slowMo: 0.55, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 27, end: 32, camera: 'landing_pose', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 44, fxStage: 4 },
    ],
  },

  // 49 — NEXUS (U1 · Cataclismo dos Seis Elementos · 32s · 75% fixo da vida máxima · Lv.1)
  nexus: {
    studentId: 'nexus',
    characterName: 'Nexus',
    title: 'Cataclismo dos Seis Elementos',
    description:
      'Nexus estilhaça a arena transportando o duelo ao Planeta Primordial, aprisiona o rival entre seis montanhas cristalinas, raízes negras, tsunami abissal, tornado, seis relâmpagos violetas e magma em fusão — detonando todos os seis elementos em cataclismo absoluto (75% da vida máxima).',
    unlockLevel: 1,
    durationSec: 32,
    primaryColor: '#a855f7',
    secondaryColor: '#f59e0b',
    accentColor: '#ffffff',
    skyHex: '#070512',
    dialogue: 'Contemple o verdadeiro poder da natureza.',
    dialogueStart: 0.6,
    dialogueEnd: 3.1,
    impactTime: 27.8,
    visualKey: 'nexus_convergencia_elementos',
    phases: [
      { start: 0, end: 6, camera: 'face_closeup', attackerPose: 'levitate_dominion', defenderPose: 'alert', fov: 44, shake: 0.35, fxStage: 0, showDialogue: true, sfx: 'start' },
      { start: 6, end: 14, camera: 'orbit_attacker', attackerPose: 'hand_extend', defenderPose: 'trapped_ground', fov: 56, shake: 0.65, fxStage: 1, sfx: 'charge' },
      { start: 14, end: 24, camera: 'sky_eclipse', attackerPose: 'shout_charge', defenderPose: 'barrage_hit', fov: 64, shake: 0.85, fxStage: 2, sfx: 'roar' },
      { start: 24, end: 30, camera: 'impact_detonation', attackerPose: 'ground_slam', defenderPose: 'blasted_impact', fov: 72, slowMo: 0.42, shake: 1.0, fxStage: 3, triggerImpact: true, sfx: 'impact' },
      { start: 30, end: 32, camera: 'face_closeup', attackerPose: 'calm_land', defenderPose: 'crater_down', fov: 42, fxStage: 4 },
    ],
  },
};

export function getUltimateDefinition(studentId: string): UltimateDefinition {
  return ULTIMATE_CATALOG[studentId] || ULTIMATE_CATALOG.william_duarte;
}
