import * as THREE from 'three';
import type { AnimClip } from './characterMesh';
import type { MalakorExpression, MalakorFormState } from './malakorSystem';
import type { ExplorationAnimState } from './world/explorationAnimator';
import { nexusAnimationLibrary } from './animation/nexusAnimationLibrary';
import {
  addBoneCharRotation,
  applyBoneCharRotation,
  type BoneRestInfo,
  instantiateMalakorHumanGlb,
  instantiateMalakorMonsterGlb,
  loadMalakorHumanGltf,
  loadMalakorMonsterGltf,
  type MalakorHumanGlbInstance,
  type MalakorMonsterGlbInstance,
} from './malakorGlbLoader';

/**
 * MALAKOR — REAL GLB DUAL-FORM CHARACTER RIG & PROCEDURAL COMBAT ANIMATOR
 *
 * Uses the authentic binary GLB models:
 *  1) Human Form (`public/models/characters/malakor/human.glb`):
 *     - Visual height calibrated to ~2.15 combat units (matching Clark Kenny & roster scale)
 *     - +10% Head proportion via real `Head` bone (Neck untouched, zero facial distortion)
 *     - 12 real morph targets (Neutral, Serious, Confident, ColdSmile, Angry, Surprised,
 *       Thoughtful, SinisterSmile, Pain, CombatEffort, Screaming, Blinking)
 *     - Progressive red scar emission strictly on `Human | Scar mask` as HP drops
 *     - Technical boxing + martial arts combat style (tight guard, closed fists, Jab,
 *       Direto, Cruzado, Uppercut + 4 smooth combos synced to melee hits)
 *
 *  2) Transformed Form (`public/models/characters/malakor/Malakor-Android.glb`):
 *     - Visual height calibrated to ~3.05 combat units (~3.0m monstrous height)
 *     - Ash-grey musculature, glowing crimson marks (`Malakor | Marcas - emissivo`),
 *       glowing red eyes (`Malakor | Olhos - emissivo`), 4 articulated arms, elbow blades
 *     - Exclusive 4-arm combat stance (upper arms poised to strike, lower arms defending/grabbing)
 *     - Individual 4-arm strikes + 4-fist combo (Back L -> Back R -> Front L -> Front R)
 *     - Real bone mouth anchor (`head`/`jaw`) and hand grip anchors for Ultimate II cinematics
 */

export type MalakorHandId = 'frontL' | 'frontR' | 'backL' | 'backR' | 'humanR' | 'humanL';

export interface MalakorRigAnimInput {
  form: MalakorFormState;
  scarStage: 1 | 2 | 3 | 4 | 5;
  generalAdaptation: number;
  hpRatio?: number; // 0..1 for progressive red scar glow as Malakor loses HP
  expression: MalakorExpression;
  transformProgress: number; // 0..1 during transformation cinematic
  domainActive: boolean;
  bodyEvolutionActive: boolean;
  predatorActive: boolean;
  regenGlowActive: boolean;
  showEnergyBlades: boolean;
  boneBladeCharge: number; // 0..1
  fourArmComboStep: number;
  humanBoxingStep?: number;
}

export type MalakorCinematicMode =
  | null
  | 'transform_instability'
  | 'transform_kneel_pain'
  | 'transform_rupture'
  | 'transform_roar'
  | 'u2_kneel_breathe'
  | 'u2_glare_rise'
  | 'u2_monster_sprint'
  | 'u2_leg_slam'
  | 'u2_head_grab'
  | 'u2_final_throw'
  | 'u2_end_breathe';

export interface MalakorCinematicState {
  mode: MalakorCinematicMode;
  phaseTime: number;
  phaseProgress: number;
  /** -1 (left slam) to +1 (right slam) for u2_leg_slam */
  slamSide: number;
  /** 0..1 swing arc inside each slam */
  slamArc: number;
  /** 0..1 coat dissolve */
  coatDissolve: number;
  /** 0..1 human body dissolve */
  bodyDissolve: number;
  /** 0..1 monster emergence dissolve (1 = hidden, 0 = solid) */
  monsterDissolve: number;
  /** 0..1 eye glow boost */
  eyeBoost: number;
  /** 0..1 breathing intensity */
  breathIntensity: number;
}

export interface MalakorDualRig {
  human: { root: THREE.Group };
  transformed: { root: THREE.Group };
  domainMesh: THREE.Group;
  domainRingMat: THREE.MeshBasicMaterial;
  domainInnerMat: THREE.MeshBasicMaterial;

  humanGlb: MalakorHumanGlbInstance | null;
  monsterGlb: MalakorMonsterGlbInstance | null;
  energyBlades: THREE.Group[];
  disposed: boolean;

  // Mixer tracking (single authoritative mixer per form — zero conflicting controllers!)
  currentHumanActionName: string;
  currentHumanActionRef: THREE.AnimationAction | null;
  currentMonsterActionName: string;
  humanBoxingComboIdx: number;
  lastPunchClipTime: number;
  lastAttackClip: AnimClip;
  wasAirborne: boolean;
  jumpLandTimer: number;
  blinkTimer: number;
  morphWeights: Record<string, number>;

  // Smooth procedural bone blend memory
  cinematic: MalakorCinematicState;

  // Helper methods for cinematics & grab precision
  setCinematicMode: (partial: Partial<MalakorCinematicState>) => void;
  clearCinematicMode: () => void;
  getMouthWorldPosition: (out: THREE.Vector3) => boolean;
  getMouthWorldForward: (out: THREE.Vector3) => boolean;
  getHandGripWorldTransform: (
    hand: MalakorHandId,
    outPos: THREE.Vector3,
    outQuat?: THREE.Quaternion,
  ) => boolean;
  dispose: () => void;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _qA = new THREE.Quaternion();

const HUMAN_FINGER_PREFIXES = ['index', 'middle', 'ring', 'little'];
const MONSTER_FINGER_PREFIXES = ['index', 'middle', 'ring', 'little'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

/**
 * Per-morph anatomical safety ceilings calibrated from `human.glb` binary vertex deltas:
 * (`Screaming` alone moves jaw -6.2cm; `Surprised` -3.1cm; `Pain` -2.4cm.)
 * Keeping individual weights strictly bounded AND total non-blink sum <= 0.58 guarantees
 * expressive, intimidating facial acting with ZERO jaw/cheek/eye deformation!
 */
const MORPH_SAFETY_CAPS: Record<string, number> = {
  Neutral: 0.5,
  Serious: 0.52,
  Confident: 0.48,
  ColdSmile: 0.48,
  Angry: 0.42,
  Surprised: 0.2,
  Thoughtful: 0.42,
  SinisterSmile: 0.46,
  Pain: 0.28,
  CombatEffort: 0.42,
  Screaming: 0.16,
  Blinking: 0.85,
};

function resolveHumanMorphTargets(
  expression: MalakorExpression,
  clip: AnimClip,
  cinematicMode: MalakorCinematicMode,
  blinkWeight: number,
  cinematicPhaseProgress = 0,
): Record<string, number> {
  const w: Record<string, number> = {
    Neutral: 0,
    Serious: 0,
    Confident: 0,
    ColdSmile: 0,
    Angry: 0,
    Surprised: 0,
    Thoughtful: 0,
    SinisterSmile: 0,
    Pain: 0,
    CombatEffort: 0,
    Screaming: 0,
    Blinking: Math.min(0.85, blinkWeight),
  };

  // Transformation facial acting: composed strain -> lethal glare -> surge (NEVER distorted agony!)
  if (cinematicMode === 'transform_instability') {
    w.Serious = 0.34;
    w.Pain = 0.22;
    return w;
  }
  if (cinematicMode === 'transform_kneel_pain') {
    // Transitions cleanly from controlled strain to cold, intimidating focus as he raises his head!
    const glareT = clamp01((cinematicPhaseProgress - 0.3) / 0.5);
    w.Serious = THREE.MathUtils.lerp(0.32, 0.24, glareT);
    w.Pain = THREE.MathUtils.lerp(0.24, 0.0, glareT);
    w.Angry = THREE.MathUtils.lerp(0.14, 0.36, glareT);
    w.ColdSmile = glareT * 0.2;
    return w;
  }
  if (cinematicMode === 'transform_rupture') {
    w.Angry = 0.4;
    w.CombatEffort = 0.26;
    w.Screaming = 0.14;
    return w;
  }

  // Clip-driven dynamic combat expressions (capped for crisp anatomy)
  if (clip === 'hit' || clip === 'knockdown') {
    w.Pain = 0.26;
    w.Angry = 0.24;
    return w;
  }
  if (clip === 'ko' || clip === 'surrender') {
    w.Pain = 0.24;
    w.Blinking = Math.max(blinkWeight, 0.82);
    return w;
  }
  if (clip === 'punch' || clip === 'heavy' || clip === 'kick') {
    w.CombatEffort = 0.36;
    w.Serious = 0.24;
    w.Angry = clip === 'heavy' ? 0.26 : 0.14;
    return w;
  }
  if (clip === 'block' || clip === 'dodge' || clip === 'retreat') {
    w.Serious = 0.44;
    w.CombatEffort = 0.16;
    return w;
  }
  if (clip === 'cast' || clip === 'charge') {
    w.SinisterSmile = 0.34;
    w.Confident = 0.22;
    return w;
  }
  if (clip === 'victory') {
    w.ColdSmile = 0.4;
    w.Confident = 0.24;
    return w;
  }

  // Baseline personality expression mapping
  switch (expression) {
    case 'serio':
      w.Serious = 0.48;
      break;
    case 'confiante':
      w.Confident = 0.42;
      w.ColdSmile = 0.14;
      break;
    case 'sorriso_arrogante':
      w.ColdSmile = 0.42;
      w.Confident = 0.18;
      break;
    case 'sorriso_sombrio':
      w.SinisterSmile = 0.42;
      w.Serious = 0.16;
      break;
    case 'irritado':
      w.Angry = 0.36;
      w.Serious = 0.2;
      break;
    case 'furia':
      w.Angry = 0.42;
      w.CombatEffort = 0.2;
      break;
    case 'dor':
      w.Pain = 0.26;
      w.Serious = 0.2;
      break;
    case 'surpreso':
      w.Surprised = 0.18;
      w.Serious = 0.18;
      break;
    case 'concentrado':
    case 'determinacao':
      w.Serious = 0.42;
      w.Thoughtful = 0.16;
      break;
    case 'desprezo':
      w.ColdSmile = 0.32;
      w.Thoughtful = 0.18;
      break;
    default:
      w.Neutral = 0.35;
      w.Serious = 0.18;
      break;
  }
  return w;
}

function applyHumanMorphTargets(
  dual: MalakorDualRig,
  hGlb: MalakorHumanGlbInstance,
  targets: Record<string, number>,
  dt: number,
): void {
  const mesh = hGlb.bodyMesh;
  if (!mesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
  const dict = mesh.morphTargetDictionary;
  const infl = mesh.morphTargetInfluences;

  // Enforce per-morph safety caps and total non-blink additive budget <= 0.58
  let nonBlinkSum = 0;
  const capped: Record<string, number> = {};
  for (const name of Object.keys(dict)) {
    const cap = MORPH_SAFETY_CAPS[name] ?? 0.35;
    const val = Math.max(0, Math.min(cap, targets[name] ?? 0));
    capped[name] = val;
    if (name !== 'Blinking') nonBlinkSum += val;
  }
  const budgetScale = nonBlinkSum > 0.58 ? 0.58 / nonBlinkSum : 1.0;

  for (const name of Object.keys(dict)) {
    const idx = dict[name];
    const desired = name === 'Blinking' ? capped[name] : capped[name] * budgetScale;
    const prev = dual.morphWeights[name] ?? 0;
    const next = damp(prev, desired, 11, dt);
    dual.morphWeights[name] = next;
    infl[idx] = next;
  }
}

/**
 * Smoothly switches an AnimationMixer action with cross-fade.
 */
function playGlbAction(
  actions: Map<string, THREE.AnimationAction>,
  currentName: string,
  desiredName: string,
  fadeSec = 0.14,
  loopOnce = false,
  timeScale = 1.0,
): string {
  const nextAct = actions.get(desiredName);
  if (!nextAct) return currentName;

  if (currentName !== desiredName) {
    const prevAct = actions.get(currentName);
    nextAct.reset();
    nextAct.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    nextAct.clampWhenFinished = loopOnce;
    nextAct.timeScale = timeScale;
    nextAct.setEffectiveWeight(1);
    nextAct.play();
    if (prevAct && prevAct !== nextAct) {
      prevAct.crossFadeTo(nextAct, fadeSec, false);
    }
    return desiredName;
  }
  nextAct.timeScale = timeScale;
  if (!nextAct.isRunning() && !loopOnce) {
    nextAct.play();
  }
  return currentName;
}

/**
 * Single authoritative mixer switcher for Human Malakor across BOTH retargeted UAL1 clips
 * (`ual:<name>`) and native `human.glb` clips (`native:<name>`).
 * Eliminates duplicate AnimationMixers and guarantees silky crossFadeTo transitions.
 */
function playHumanUnifiedAction(
  dual: MalakorDualRig,
  hGlb: MalakorHumanGlbInstance,
  key: string,
  nextAct: THREE.AnimationAction | null | undefined,
  fadeSec = 0.14,
  loopOnce = false,
  timeScale = 1.0,
  forceRestart = false,
): boolean {
  if (!nextAct) return false;
  if (dual.currentHumanActionName !== key || forceRestart) {
    const prevAct = dual.currentHumanActionRef;
    nextAct.reset();
    nextAct.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    nextAct.clampWhenFinished = loopOnce;
    nextAct.timeScale = timeScale;
    nextAct.setEffectiveWeight(1);
    nextAct.play();
    if (prevAct && prevAct !== nextAct) {
      if (fadeSec > 0) prevAct.crossFadeTo(nextAct, fadeSec, false);
      else prevAct.stop();
    }
    dual.currentHumanActionName = key;
    dual.currentHumanActionRef = nextAct;
    return true;
  }
  nextAct.timeScale = timeScale;
  if (!nextAct.isRunning() && !loopOnce) {
    nextAct.play();
  }
  return true;
}

/**
 * Exclusive Human Malakor 3-Combo Sequencing:
 *  - Combo 1 (steps 0..1): Jab Esquerdo (`Punch_Jab`) -> Direto Direito (`Punch_Cross`)
 *  - Combo 2 (steps 2..4): Jab Esquerdo -> Jab Esquerdo -> Direto Direito
 *  - Combo 3 (steps 5..7): Direto Direito -> Jab Esquerdo -> Golpe Pesado Exclusivo
 */
export interface MalakorHumanComboStepDef {
  comboId: 1 | 2 | 3;
  comboLabel: string;
  stepName: string;
  ualClip: 'Punch_Jab' | 'Punch_Cross' | 'HEAVY_EXCLUSIVE';
  speedScale: number;
  /** Exact normalized contact window synchronized with peak fist extension */
  contactStartSec: number;
  contactEndSec: number;
}

export const MALAKOR_HUMAN_COMBO_SEQUENCE: readonly MalakorHumanComboStepDef[] = [
  // Combo 1: Jab Esquerdo + Direto Direito
  { comboId: 1, comboLabel: 'Combo 1 · Jab + Direto', stepName: 'Jab Esquerdo', ualClip: 'Punch_Jab', speedScale: 1.65, contactStartSec: 0.11, contactEndSec: 0.23 },
  { comboId: 1, comboLabel: 'Combo 1 · Jab + Direto', stepName: 'Direto Direito', ualClip: 'Punch_Cross', speedScale: 1.65, contactStartSec: 0.15, contactEndSec: 0.28 },
  // Combo 2: Jab Esquerdo + Jab Esquerdo + Direto Direito
  { comboId: 2, comboLabel: 'Combo 2 · Duplo Jab + Direto', stepName: 'Jab Esquerdo 1', ualClip: 'Punch_Jab', speedScale: 1.85, contactStartSec: 0.1, contactEndSec: 0.2 },
  { comboId: 2, comboLabel: 'Combo 2 · Duplo Jab + Direto', stepName: 'Jab Esquerdo 2', ualClip: 'Punch_Jab', speedScale: 1.9, contactStartSec: 0.1, contactEndSec: 0.2 },
  { comboId: 2, comboLabel: 'Combo 2 · Duplo Jab + Direto', stepName: 'Direto Direito', ualClip: 'Punch_Cross', speedScale: 1.7, contactStartSec: 0.15, contactEndSec: 0.28 },
  // Combo 3: Direto Direito + Jab Esquerdo + Golpe Pesado Exclusivo
  { comboId: 3, comboLabel: 'Combo 3 · Quebra-Guarda Adaptativa', stepName: 'Direto Direito', ualClip: 'Punch_Cross', speedScale: 1.7, contactStartSec: 0.15, contactEndSec: 0.28 },
  { comboId: 3, comboLabel: 'Combo 3 · Quebra-Guarda Adaptativa', stepName: 'Jab Esquerdo', ualClip: 'Punch_Jab', speedScale: 1.8, contactStartSec: 0.1, contactEndSec: 0.21 },
  { comboId: 3, comboLabel: 'Combo 3 · Quebra-Guarda Adaptativa', stepName: 'Golpe Pesado Adaptativo', ualClip: 'HEAVY_EXCLUSIVE', speedScale: 1.15, contactStartSec: 0.18, contactEndSec: 0.38 },
];

export function getMalakorHumanComboStep(stepIndex: number): MalakorHumanComboStepDef {
  const len = MALAKOR_HUMAN_COMBO_SEQUENCE.length;
  return MALAKOR_HUMAN_COMBO_SEQUENCE[((stepIndex % len) + len) % len];
}

/**
 * Curls human finger bones into tight, authentic closed boxing fists.
 * In human.glb, fingers extend downward (-Y in world) with local Z pointing outward (+X for L, -X for R).
 * Rotating around character-space Z curls fingers naturally inward toward the palm!
 */
function curlHumanFists(bones: Map<string, BoneRestInfo>, curlL: number, curlR: number): void {
  for (const side of ['L', 'R'] as const) {
    const c = side === 'L' ? curlL : curlR;
    const sign = side === 'L' ? -1 : 1; // curl inward toward palm
    for (const prefix of HUMAN_FINGER_PREFIXES) {
      applyBoneCharRotation(bones.get(`${prefix}01.${side}`), 0, 0, sign * 1.15 * c, 1);
      applyBoneCharRotation(bones.get(`${prefix}02.${side}`), 0, 0, sign * 1.35 * c, 1);
      applyBoneCharRotation(bones.get(`${prefix}03.${side}`), 0, 0, sign * 0.95 * c, 1);
    }
    applyBoneCharRotation(bones.get(`thumb01.${side}`), 0.35 * c, sign * 0.45 * c, sign * 0.55 * c, 1);
    applyBoneCharRotation(bones.get(`thumb02.${side}`), 0.25 * c, 0, sign * 0.72 * c, 1);
  }
}

/**
 * Curls monster claw fingers tightly into fists (strength 0..1) or open grab claws (0.25).
 */
function curlMonsterClaws(
  bones: Map<string, BoneRestInfo>,
  arms: { tag: 'front.L' | 'front.R' | 'back.L' | 'back.R'; curl: number }[],
): void {
  for (const { tag, curl } of arms) {
    const isLeft = tag.endsWith('.L');
    const sign = isLeft ? -1 : 1;
    for (const prefix of MONSTER_FINGER_PREFIXES) {
      addBoneCharRotation(bones.get(`${prefix}01.${tag}`), 0.22 * curl, 0, sign * 0.95 * curl);
      addBoneCharRotation(bones.get(`${prefix}02.${tag}`), 0.18 * curl, 0, sign * 1.05 * curl);
      addBoneCharRotation(bones.get(`${prefix}03.${tag}`), 0.12 * curl, 0, sign * 0.78 * curl);
    }
    addBoneCharRotation(bones.get(`thumb01.${tag}`), 0.28 * curl, sign * 0.35 * curl, sign * 0.48 * curl);
    addBoneCharRotation(bones.get(`thumb02.${tag}`), 0.2 * curl, 0, sign * 0.58 * curl);
  }
}

/**
 * Resets a set of bones cleanly back to rest quaternions (prevents drift across frames).
 */
function resetBonesToRest(bones: Map<string, BoneRestInfo>, names: string[]): void {
  for (const n of names) {
    const info = bones.get(n);
    if (info) {
      info.bone.quaternion.copy(info.restQuat);
      info.bone.position.copy(info.restPos);
    }
  }
}

const HUMAN_UPPER_AND_LEG_BONES = [
  'Hips',
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'Clavicle.L',
  'UpperArm.L',
  'Forearm.L',
  'Hand.L',
  'Clavicle.R',
  'UpperArm.R',
  'Forearm.R',
  'Hand.R',
  'Thigh.L',
  'Shin.L',
  'Foot.L',
  'Thigh.R',
  'Shin.R',
  'Foot.R',
  'CoatBack',
  'CoatBackHem',
  'CoatUpper.L',
  'CoatHem.L',
  'CoatUpper.R',
  'CoatHem.R',
];

/**
 * Technical Orthodox Boxing Stance & Punch Choreography for Human Malakor.
 * - Closed fists held cleanly near cheekbones/jaw, elbows tucked tight, knees softly bent,
 *   left foot slightly ahead of right foot, natural breathing + shoulder rhythm.
 * - 4 distinct boxing techniques: Jab, Direto, Cruzado, Uppercut + 4 smooth combos.
 */
function applyHumanBoxingPose(
  hGlb: MalakorHumanGlbInstance,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  comboIdx: number,
): void {
  const b = hGlb.bones;
  resetBonesToRest(b, HUMAN_UPPER_AND_LEG_BONES);

  const breath = Math.sin(elapsed * 2.5);
  const weave = Math.sin(elapsed * 1.85);
  const bob = Math.sin(elapsed * 5.0) * 0.5 + 0.5;

  // Baseline Orthodox Boxing Guard: left foot slightly forward, knees flexed, fists near cheekbones
  let hipsY = (b.get('Hips')?.restPos.y ?? 0.985) - 0.055 - bob * 0.015;
  let hipsYaw = -0.34 + weave * 0.05;
  let spinePitch = 0.09 + breath * 0.018;
  let chestYaw = -0.14 + weave * 0.06;
  let chestPitch = 0.06;
  let headYaw = 0.44 - weave * 0.08; // eyes locked straight ahead onto opponent
  let headPitch = 0.07; // chin tucked down defensively

  // Left arm (lead jab hand — higher, slightly forward protecting left cheek)
  let lUpperPitch = -0.82 - breath * 0.03;
  let lUpperYaw = 0.24;
  let lUpperRoll = -0.34; // elbow tucked in toward ribs (not chicken-winged!)
  let lForePitch = -1.52;
  let lForeYaw = -0.38;
  let lForeRoll = 0.24;
  let lHandRoll = 0.15;

  // Right arm (rear power hand — glued tight to right jaw/cheekbone)
  let rUpperPitch = -0.68 + breath * 0.025;
  let rUpperYaw = -0.22;
  let rUpperRoll = 0.36; // elbow tucked in tight
  let rForePitch = -1.78;
  let rForeYaw = 0.42;
  let rForeRoll = -0.22;
  let rHandRoll = -0.15;

  // Orthodox staggered footwork (left foot forward, right foot back, knees gently bent)
  let lThighPitch = -0.26;
  let lShinPitch = 0.34;
  let lFootPitch = -0.08;
  let rThighPitch = 0.16;
  let rShinPitch = 0.28;
  let rFootPitch = -0.18;

  // Dedicated technical combat stances: block, lateral slip dodge, defensive backstep, and boxing strikes (ZERO kicks!)
  if (clip === 'block') {
    // High tight boxing shell: both forearms raised vertically shielding jaw & cheekbones, chin tucked!
    hipsY -= 0.045;
    hipsYaw = -0.22;
    spinePitch = 0.14;
    chestPitch = 0.1;
    chestYaw = -0.06;
    headPitch = 0.14;
    headYaw = 0.24;
    lUpperPitch = -1.16;
    lUpperYaw = 0.34;
    lUpperRoll = -0.2;
    lForePitch = -1.86;
    lForeYaw = -0.18;
    rUpperPitch = -1.14;
    rUpperYaw = -0.34;
    rUpperRoll = 0.2;
    rForePitch = -1.88;
    rForeYaw = 0.18;
    lThighPitch = -0.36;
    lShinPitch = 0.5;
    rThighPitch = 0.12;
    rShinPitch = 0.44;
  } else if (clip === 'dodge') {
    // Crisp lateral boxing slip & shoulder roll (NOT a floor somersault!)
    const p = clamp01(clipTime / 0.34);
    const slip = Math.sin(p * Math.PI);
    const sideDir = comboIdx % 2 === 0 ? 1 : -1;
    hipsY -= 0.14 * slip;
    hipsYaw = -0.34 + sideDir * 0.42 * slip;
    spinePitch = 0.16 + 0.22 * slip;
    chestYaw = sideDir * 0.38 * slip;
    headYaw = -sideDir * 0.52 * slip + 0.25;
    headPitch = 0.04;
    lUpperPitch = -0.95;
    lForePitch = -1.78;
    rUpperPitch = -0.95;
    rForePitch = -1.82;
    lThighPitch = -0.44 - 0.18 * slip;
    lShinPitch = 0.62 + 0.22 * slip;
    rThighPitch = -0.08 - 0.14 * slip;
    rShinPitch = 0.48 + 0.18 * slip;
  } else if (clip === 'retreat') {
    // Controlled defensive backstep keeping fists up & weight ready to counter
    const stepCycle = Math.sin(elapsed * 9.5);
    hipsY -= 0.06 + Math.abs(stepCycle) * 0.02;
    hipsYaw = -0.42;
    spinePitch = 0.04;
    chestPitch = 0.04;
    headYaw = 0.42;
    lUpperPitch = -1.04;
    lForePitch = -1.22; // lead hand extended slightly measuring distance
    rUpperPitch = -0.78;
    rForePitch = -1.88;
    lThighPitch = -0.22 + stepCycle * 0.26;
    lShinPitch = 0.38 + Math.max(0, -stepCycle) * 0.28;
    rThighPitch = 0.22 - stepCycle * 0.26;
    rShinPitch = 0.34 + Math.max(0, stepCycle) * 0.28;
  } else if (clip === 'punch' || clip === 'heavy' || clip === 'kick') {
    // Full technical boxing strike suite (ZERO kicks — `kick` maps cleanly to tight Hook / Uppercut!):
    const strikeSequence: ('jab' | 'direto' | 'cruzado' | 'uppercut')[] =
      clip === 'kick'
        ? ['cruzado', 'uppercut']
        : clip === 'heavy'
          ? ['direto', 'uppercut', 'cruzado', 'direto']
          : ['jab', 'direto', 'jab', 'jab', 'direto', 'cruzado', 'jab', 'direto', 'uppercut'];
    const strike = strikeSequence[Math.abs(comboIdx) % strikeSequence.length];

    // Snappy boxing timing curve: fast acceleration -> crisp full extension -> quick snap back to guard
    const dur = clip === 'heavy' ? 0.46 : 0.34;
    const p = clamp01(clipTime / dur);
    const snap =
      p < 0.22
        ? (p / 0.22) * (p / 0.22) // fast explosive drive
        : p < 0.48
          ? 1.0 // impact extension window synced with meleeHitbox!
          : Math.max(0, 1 - (p - 0.48) / 0.52); // crisp return to boxing guard
    const prep = p < 0.18 ? Math.sin((p / 0.18) * Math.PI) : 0;

    if (strike === 'jab') {
      // JAB: fast straight lead left punch along +Z, zero wind-up telegraph, right hand glued to chin!
      hipsYaw = THREE.MathUtils.lerp(hipsYaw, -0.52, snap);
      chestYaw = THREE.MathUtils.lerp(chestYaw, -0.32, snap);
      spinePitch += 0.08 * snap;
      headYaw = 0.78 * snap + headYaw * (1 - snap);
      lUpperPitch = THREE.MathUtils.lerp(lUpperPitch, -1.56, snap);
      lUpperYaw = THREE.MathUtils.lerp(lUpperYaw, 0.04, snap);
      lUpperRoll = THREE.MathUtils.lerp(lUpperRoll, -0.52, snap);
      lForePitch = THREE.MathUtils.lerp(lForePitch, -0.08, snap); // straight full extension!
      lForeYaw = THREE.MathUtils.lerp(lForeYaw, 0.0, snap);
      lForeRoll = THREE.MathUtils.lerp(lForeRoll, 0.0, snap);
      lHandRoll = 0.85 * snap; // pronated boxing fist on impact
      // Rear right guard stays tightly protecting jaw
      rUpperPitch = -0.82;
      rForePitch = -1.92;
      lThighPitch -= 0.12 * snap;
      rThighPitch += 0.1 * snap;
    } else if (strike === 'direto') {
      // DIRETO (Right Cross): explosive hip & shoulder rotation driving rear right fist straight ahead!
      hipsYaw = THREE.MathUtils.lerp(-0.38 - prep * 0.18, 0.42, snap);
      chestYaw = THREE.MathUtils.lerp(-0.22 - prep * 0.15, 0.44, snap);
      spinePitch += 0.14 * snap;
      headYaw = THREE.MathUtils.lerp(headYaw, -0.76, snap);
      rUpperPitch = THREE.MathUtils.lerp(rUpperPitch + prep * 0.22, -1.58, snap);
      rUpperYaw = THREE.MathUtils.lerp(rUpperYaw, -0.02, snap);
      rUpperRoll = THREE.MathUtils.lerp(rUpperRoll, 0.48, snap);
      rForePitch = THREE.MathUtils.lerp(rForePitch, -0.06, snap); // razor-straight power punch
      rForeYaw = THREE.MathUtils.lerp(rForeYaw, 0.0, snap);
      rForeRoll = THREE.MathUtils.lerp(rForeRoll, 0.0, snap);
      rHandRoll = -0.85 * snap;
      // Left hand tucked tightly to cheek
      lUpperPitch = -0.85;
      lForePitch = -1.88;
      rThighPitch = THREE.MathUtils.lerp(rThighPitch, 0.34, snap);
      lThighPitch = THREE.MathUtils.lerp(lThighPitch, -0.36, snap);
      hipsY -= 0.03 * snap;
    } else if (strike === 'cruzado') {
      // CRUZADO (Tight Left Hook): controlled 90-degree elbow horizontal whip with torso torque!
      hipsYaw = THREE.MathUtils.lerp(-0.48 - prep * 0.24, 0.38, snap);
      chestYaw = THREE.MathUtils.lerp(-0.36 - prep * 0.2, 0.46, snap);
      spinePitch += 0.1 * snap;
      headYaw = THREE.MathUtils.lerp(headYaw, -0.72, snap);
      lUpperPitch = THREE.MathUtils.lerp(-0.75, -1.48, snap);
      lUpperYaw = THREE.MathUtils.lerp(-0.55 * prep, 0.72, snap);
      lUpperRoll = THREE.MathUtils.lerp(-0.45, -1.12, snap); // horizontal arm plane!
      lForePitch = THREE.MathUtils.lerp(-1.42, -1.32, snap); // crisp 90-deg bent hook — NOT a slap!
      lForeYaw = THREE.MathUtils.lerp(-0.3, -0.58, snap);
      lHandRoll = 0.35 * snap;
      // Right hand glued to jaw
      rUpperPitch = -0.86;
      rForePitch = -1.94;
      hipsY -= 0.025 * snap;
    } else {
      // UPPERCUT: dip knees & hips, then drive explosive rising right fist upward from below!
      const dip = p < 0.26 ? Math.sin((p / 0.26) * Math.PI) : 0;
      hipsY = (b.get('Hips')?.restPos.y ?? 0.985) - 0.18 * dip + 0.04 * snap - 0.05;
      hipsYaw = THREE.MathUtils.lerp(-0.46, 0.32, snap);
      chestYaw = THREE.MathUtils.lerp(-0.34, 0.36, snap);
      spinePitch = 0.22 * dip - 0.08 * snap + 0.06;
      headYaw = THREE.MathUtils.lerp(headYaw, -0.58, snap);
      headPitch = -0.1 * snap + 0.05;
      rUpperPitch = THREE.MathUtils.lerp(-0.22 + 0.32 * dip, -1.88, snap);
      rUpperYaw = THREE.MathUtils.lerp(-0.18, 0.24, snap);
      rUpperRoll = THREE.MathUtils.lerp(0.26, 0.18, snap);
      rForePitch = THREE.MathUtils.lerp(-1.35, -1.42, snap); // tight rising uppercut arc
      rForeYaw = 0.22 * snap;
      lUpperPitch = -0.88;
      lForePitch = -1.88;
      lThighPitch = -0.26 - 0.24 * dip + 0.14 * snap;
      lShinPitch = 0.34 + 0.42 * dip - 0.18 * snap;
      rThighPitch = 0.16 - 0.18 * dip + 0.12 * snap;
      rShinPitch = 0.28 + 0.42 * dip - 0.16 * snap;
    }
  }

  // Apply hips vertical offset & bone rotations cleanly in character-space axes
  const hipsInfo = b.get('Hips');
  if (hipsInfo) {
    hipsInfo.bone.position.y = hipsY;
    applyBoneCharRotation(hipsInfo, 0, hipsYaw, 0, 1);
  }
  applyBoneCharRotation(b.get('Spine'), spinePitch, chestYaw * 0.45, 0, 1);
  applyBoneCharRotation(b.get('Chest'), chestPitch, chestYaw * 0.55, 0, 1);
  applyBoneCharRotation(b.get('Neck'), headPitch * 0.35, headYaw * 0.35, 0, 1);
  applyBoneCharRotation(b.get('Head'), headPitch * 0.65, headYaw * 0.65, 0, 1);

  applyBoneCharRotation(b.get('Clavicle.L'), 0, 0, -0.06, 1);
  applyBoneCharRotation(b.get('UpperArm.L'), lUpperPitch, lUpperYaw, lUpperRoll, 1);
  applyBoneCharRotation(b.get('Forearm.L'), lForePitch, lForeYaw, lForeRoll, 1);
  applyBoneCharRotation(b.get('Hand.L'), 0, 0, lHandRoll, 1);

  applyBoneCharRotation(b.get('Clavicle.R'), 0, 0, 0.06, 1);
  applyBoneCharRotation(b.get('UpperArm.R'), rUpperPitch, rUpperYaw, rUpperRoll, 1);
  applyBoneCharRotation(b.get('Forearm.R'), rForePitch, rForeYaw, rForeRoll, 1);
  applyBoneCharRotation(b.get('Hand.R'), 0, 0, rHandRoll, 1);

  applyBoneCharRotation(b.get('Thigh.L'), lThighPitch, 0.12, -0.05, 1);
  applyBoneCharRotation(b.get('Shin.L'), lShinPitch, 0, 0, 1);
  applyBoneCharRotation(b.get('Foot.L'), lFootPitch, 0, 0, 1);

  applyBoneCharRotation(b.get('Thigh.R'), rThighPitch, -0.18, 0.06, 1);
  applyBoneCharRotation(b.get('Shin.R'), rShinPitch, 0, 0, 1);
  applyBoneCharRotation(b.get('Foot.R'), rFootPitch, 0, 0, 1);

  // Dynamic subtle coat tail sway matching torso rotation
  const coatSway = Math.sin(elapsed * 2.4) * 0.05 + chestYaw * 0.25;
  applyBoneCharRotation(b.get('CoatBack'), 0.08 + Math.abs(chestYaw) * 0.16, 0, coatSway, 1);
  applyBoneCharRotation(b.get('CoatUpper.L'), 0.06, 0, -0.08 + coatSway * 0.5, 1);
  applyBoneCharRotation(b.get('CoatUpper.R'), 0.06, 0, 0.08 + coatSway * 0.5, 1);

  // Tight closed boxing fists!
  curlHumanFists(b, 1.0, 1.0);
}

const MONSTER_KEY_BONES = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'jaw',
  'brow.L',
  'brow.R',
  'anchor.front.L',
  'upper.front.L',
  'fore.front.L',
  'hand.front.L',
  'anchor.front.R',
  'upper.front.R',
  'fore.front.R',
  'hand.front.R',
  'anchor.back.L',
  'upper.back.L',
  'fore.back.L',
  'hand.back.L',
  'anchor.back.R',
  'upper.back.R',
  'fore.back.R',
  'hand.back.R',
  'thigh.L',
  'shin.L',
  'foot.L',
  'thigh.R',
  'shin.R',
  'foot.R',
  'drape.front',
  'drape.L',
  'drape.R',
];

/**
 * Exclusive 4-Armed Monstrous Combat Guard & Individual 4-Arm Strikes / 4-Fist Combo.
 * - Upper/back arms: poised forward-outward at ready striking posture (NOT stuck artificially vertical!)
 * - Lower/front arms: tucked close to torso ready to defend or grab
 * - Knees flexed, torso inclined aggressively forward, fists clenched
 * - 4-Fist Combo sequence: 1. Superior Esquerdo (back.L) -> 2. Superior Direito (back.R)
 *   -> 3. Inferior Esquerdo (front.L) -> 4. Inferior Direito (front.R)
 * - Separated in vertical & lateral lanes so arms NEVER self-collide!
 */
function applyMonsterCombatPose(
  mGlb: MalakorMonsterGlbInstance,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  comboStep: number,
  expression: MalakorExpression,
): void {
  const b = mGlb.bones;
  resetBonesToRest(b, MONSTER_KEY_BONES);

  const breath = Math.sin(elapsed * 2.8);
  const pulse = Math.sin(elapsed * 1.9);

  // Aggressive crouched predatory stance
  let pelvisY = (b.get('pelvis')?.restPos.y ?? 0.96) - 0.11 - breath * 0.015;
  let pelvisYaw = -0.14 + pulse * 0.04;
  let spinePitch = 0.18 + breath * 0.025;
  let chestPitch = 0.12 + breath * 0.02;
  let chestYaw = -0.08;
  let headPitch = -0.16; // chin tucked, menacing stare forward
  let headYaw = 0.2;
  let jawOpen = 0.08 + Math.max(0, breath) * 0.06;

  // UPPER / BACK ARMS (poised forward-outward, elbows bent — ready to strike, NOT stuck upright!)
  let bL_uPitch = -0.58 - breath * 0.04;
  let bL_uYaw = 0.52; // brought forward past shoulders cleanly
  let bL_uRoll = -0.18;
  let bL_fPitch = -0.85;
  let bL_fYaw = 0.28;

  let bR_uPitch = -0.54 + breath * 0.04;
  let bR_uYaw = -0.52;
  let bR_uRoll = 0.18;
  let bR_fPitch = -0.88;
  let bR_fYaw = -0.28;

  // LOWER / FRONT ARMS (tucked closer to torso — defending & ready to grab/jab)
  let fL_uPitch = -0.46 + breath * 0.03;
  let fL_uYaw = 0.18;
  let fL_uRoll = -0.22;
  let fL_fPitch = -1.26;
  let fL_fYaw = -0.26;

  let fR_uPitch = -0.44 - breath * 0.03;
  let fR_uYaw = -0.18;
  let fR_uRoll = 0.22;
  let fR_fPitch = -1.28;
  let fR_fYaw = 0.26;

  let curlFL = 0.95;
  let curlFR = 0.95;
  let curlBL = 0.95;
  let curlBR = 0.95;

  // Legs: wide predatory crouch
  let lThighPitch = -0.36;
  let lShinPitch = 0.56;
  let rThighPitch = 0.12;
  let rShinPitch = 0.42;

  if (clip === 'punch' || clip === 'heavy' || clip === 'cast') {
    const dur = clip === 'heavy' ? 0.5 : 0.36;
    const p = clamp01(clipTime / dur);
    const windup = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) : 0;
    const strike =
      p < 0.2
        ? 0
        : p < 0.48
          ? clamp01((p - 0.2) / 0.16)
          : Math.max(0, 1 - (p - 0.48) / 0.52);

    if (clip === 'heavy') {
      // Brutal Double Upper + Lower Smash with forward lunge!
      pelvisY -= 0.07 * strike;
      spinePitch += 0.22 * strike - 0.14 * windup;
      chestPitch += 0.16 * strike - 0.12 * windup;
      jawOpen = 0.55 * strike + 0.15;
      // Upper arms slam down & forward wide
      bL_uPitch = THREE.MathUtils.lerp(-1.25 * windup - 0.5, -1.48, strike);
      bL_uYaw = THREE.MathUtils.lerp(0.15, 0.92, strike);
      bL_fPitch = THREE.MathUtils.lerp(-1.1, -0.18, strike);
      bR_uPitch = THREE.MathUtils.lerp(-1.25 * windup - 0.5, -1.48, strike);
      bR_uYaw = THREE.MathUtils.lerp(-0.15, -0.92, strike);
      bR_fPitch = THREE.MathUtils.lerp(-1.1, -0.18, strike);
      // Lower arms drive straight forward low
      fL_uPitch = THREE.MathUtils.lerp(0.15 * windup - 0.45, -1.35, strike);
      fL_fPitch = THREE.MathUtils.lerp(-1.3, -0.15, strike);
      fR_uPitch = THREE.MathUtils.lerp(0.15 * windup - 0.45, -1.35, strike);
      fR_fPitch = THREE.MathUtils.lerp(-1.3, -0.15, strike);
    } else if (clip === 'cast') {
      // Elbow Bone Blade Cross-Slash (elbows flare forward slicing with the 4 purple bone blades!)
      spinePitch += 0.14 * strike;
      chestYaw = THREE.MathUtils.lerp(-0.35 * windup, 0.45 * strike, strike);
      jawOpen = 0.48 * strike + 0.12;
      fL_uPitch = THREE.MathUtils.lerp(-0.6, -1.52, strike);
      fL_uRoll = THREE.MathUtils.lerp(-0.3, -1.05, strike);
      fL_fPitch = -1.65; // tight elbow-forward bone-blade slash!
      fR_uPitch = THREE.MathUtils.lerp(-0.6, -1.52, strike);
      fR_uRoll = THREE.MathUtils.lerp(0.3, 1.05, strike);
      fR_fPitch = -1.65;
      bL_uPitch = THREE.MathUtils.lerp(-0.5, -1.35, strike);
      bL_uYaw = 0.85 * strike;
      bL_fPitch = -1.55;
      bR_uPitch = THREE.MathUtils.lerp(-0.5, -1.35, strike);
      bR_uYaw = -0.85 * strike;
      bR_fPitch = -1.55;
    } else {
      // 4-FIST COMBO SEQUENCE:
      // 0: Superior Esquerdo (back.L)
      // 1: Superior Direito  (back.R)
      // 2: Inferior Esquerdo (front.L)
      // 3: Inferior Direito  (front.R)
      const step = Math.abs(comboStep) % 4;
      jawOpen = 0.34 * strike + 0.1;

      if (step === 0) {
        // 1. Superior Esquerdo (back.L) straight high power punch
        chestYaw = THREE.MathUtils.lerp(-0.22 * windup, -0.44, strike);
        spinePitch += 0.1 * strike;
        bL_uPitch = THREE.MathUtils.lerp(-0.35, -1.52, strike);
        bL_uYaw = THREE.MathUtils.lerp(0.18 - 0.35 * windup, 1.05, strike);
        bL_uRoll = THREE.MathUtils.lerp(-0.15, -0.32, strike);
        bL_fPitch = THREE.MathUtils.lerp(-1.15, -0.08, strike);
        bL_fYaw = THREE.MathUtils.lerp(0.2, 0.0, strike);
      } else if (step === 1) {
        // 2. Superior Direito (back.R) straight high power punch
        chestYaw = THREE.MathUtils.lerp(0.22 * windup, 0.44, strike);
        spinePitch += 0.1 * strike;
        bR_uPitch = THREE.MathUtils.lerp(-0.35, -1.52, strike);
        bR_uYaw = THREE.MathUtils.lerp(-0.18 + 0.35 * windup, -1.05, strike);
        bR_uRoll = THREE.MathUtils.lerp(0.15, 0.32, strike);
        bR_fPitch = THREE.MathUtils.lerp(-1.15, -0.08, strike);
        bR_fYaw = THREE.MathUtils.lerp(-0.2, 0.0, strike);
      } else if (step === 2) {
        // 3. Inferior Esquerdo (front.L) straight driving body punch
        pelvisYaw = THREE.MathUtils.lerp(-0.1, -0.38, strike);
        chestYaw = THREE.MathUtils.lerp(-0.18 * windup, -0.42, strike);
        spinePitch += 0.12 * strike;
        fL_uPitch = THREE.MathUtils.lerp(-0.25 + 0.25 * windup, -1.56, strike);
        fL_uYaw = THREE.MathUtils.lerp(0.1, 0.08, strike);
        fL_uRoll = THREE.MathUtils.lerp(-0.22, -0.35, strike);
        fL_fPitch = THREE.MathUtils.lerp(-1.35, -0.06, strike);
        fL_fYaw = 0;
        // Back left lifts slightly out of lane so zero clipping!
        bL_uPitch -= 0.24 * strike;
      } else {
        // 4. Inferior Direito (front.R) straight driving power cross
        pelvisYaw = THREE.MathUtils.lerp(-0.1, 0.38, strike);
        chestYaw = THREE.MathUtils.lerp(0.18 * windup, 0.46, strike);
        spinePitch += 0.14 * strike;
        fR_uPitch = THREE.MathUtils.lerp(-0.25 + 0.25 * windup, -1.56, strike);
        fR_uYaw = THREE.MathUtils.lerp(-0.1, -0.08, strike);
        fR_uRoll = THREE.MathUtils.lerp(0.22, 0.35, strike);
        fR_fPitch = THREE.MathUtils.lerp(-1.35, -0.06, strike);
        fR_fYaw = 0;
        // Back right lifts slightly out of lane so zero clipping!
        bR_uPitch -= 0.24 * strike;
      }
    }
  } else if (clip === 'block') {
    // Dedicated 4-Arm Double-Tier Guard: lower arms cross tightly shielding chest/jaw, upper arms guard overhead!
    pelvisY -= 0.06;
    spinePitch = 0.22;
    chestPitch = 0.14;
    headPitch = 0.06;
    jawOpen = 0.06;
    fL_uPitch = -1.12;
    fL_uYaw = 0.42;
    fL_uRoll = -0.18;
    fL_fPitch = -1.68;
    fL_fYaw = -0.45;
    fR_uPitch = -1.12;
    fR_uYaw = -0.42;
    fR_uRoll = 0.18;
    fR_fPitch = -1.68;
    fR_fYaw = 0.45;
    bL_uPitch = -1.25;
    bL_uYaw = 0.65;
    bL_fPitch = -1.45;
    bR_uPitch = -1.25;
    bR_uYaw = -0.65;
    bR_fPitch = -1.45;
    lThighPitch = -0.46;
    lShinPitch = 0.7;
    rThighPitch = -0.1;
    rShinPitch = 0.56;
  } else if (clip === 'dodge') {
    // Predatory 4-arm low lateral lunge keeping all 4 limbs coiled to strike
    const p = clamp01(clipTime / 0.36);
    const slip = Math.sin(p * Math.PI);
    const side = comboStep % 2 === 0 ? 1 : -1;
    pelvisY -= 0.14 * slip;
    pelvisYaw = side * 0.42 * slip;
    spinePitch = 0.28 + 0.14 * slip;
    chestYaw = side * 0.32 * slip;
    bL_uPitch = -0.45 - 0.3 * slip;
    bR_uPitch = -0.45 - 0.3 * slip;
    fL_uPitch = -0.65;
    fR_uPitch = -0.65;
    lThighPitch = -0.52;
    lShinPitch = 0.78;
    rThighPitch = -0.18;
    rShinPitch = 0.62;
  } else if (clip === 'charge') {
    // Towering 4-Arm Roar & Power Surge: upper arms spread skyward, lower arms clenched low, jaw wide open
    const heave = Math.sin(elapsed * 8.0) * 0.06;
    pelvisY -= 0.04;
    spinePitch = -0.1 + heave;
    chestPitch = -0.12;
    headPitch = -0.34;
    jawOpen = 0.58 + Math.max(0, heave) * 1.5;
    bL_uPitch = -1.95;
    bL_uYaw = 0.38;
    bL_uRoll = -0.58;
    bL_fPitch = -0.55;
    bR_uPitch = -1.95;
    bR_uYaw = -0.38;
    bR_uRoll = 0.58;
    bR_fPitch = -0.55;
    fL_uPitch = -0.25;
    fL_uRoll = -0.62;
    fL_fPitch = -0.82;
    fR_uPitch = -0.25;
    fR_uRoll = 0.62;
    fR_fPitch = -0.82;
  } else if (clip === 'grab') {
    curlFL = 0.35;
    curlFR = 0.35;
    fL_uPitch = -1.32;
    fL_fPitch = -0.45;
    fR_uPitch = -1.32;
    fR_fPitch = -0.45;
    jawOpen = 0.38;
  }

  // Apply pelvis + spine + head + facial expressions
  const pelvisInfo = b.get('pelvis');
  if (pelvisInfo) {
    pelvisInfo.bone.position.y = pelvisY;
    applyBoneCharRotation(pelvisInfo, 0, pelvisYaw, 0, 1);
  }
  applyBoneCharRotation(b.get('spine'), spinePitch, chestYaw * 0.45, 0, 1);
  applyBoneCharRotation(b.get('chest'), chestPitch, chestYaw * 0.55, 0, 1);
  applyBoneCharRotation(b.get('neck'), headPitch * 0.35, headYaw * 0.35, 0, 1);
  applyBoneCharRotation(b.get('head'), headPitch * 0.65, headYaw * 0.65, 0, 1);

  // Monster facial animation via real jaw & brow bones
  const angryBrow = expression === 'furia' || expression === 'irritado' || clip === 'heavy' ? 0.22 : 0.1;
  applyBoneCharRotation(b.get('jaw'), jawOpen, 0, 0, 1);
  applyBoneCharRotation(b.get('brow.L'), 0.08, 0, -angryBrow, 1);
  applyBoneCharRotation(b.get('brow.R'), 0.08, 0, angryBrow, 1);

  // 4 Independent Arms
  applyBoneCharRotation(b.get('upper.back.L'), bL_uPitch, bL_uYaw, bL_uRoll, 1);
  applyBoneCharRotation(b.get('fore.back.L'), bL_fPitch, bL_fYaw, 0, 1);

  applyBoneCharRotation(b.get('upper.back.R'), bR_uPitch, bR_uYaw, bR_uRoll, 1);
  applyBoneCharRotation(b.get('fore.back.R'), bR_fPitch, bR_fYaw, 0, 1);

  applyBoneCharRotation(b.get('upper.front.L'), fL_uPitch, fL_uYaw, fL_uRoll, 1);
  applyBoneCharRotation(b.get('fore.front.L'), fL_fPitch, fL_fYaw, 0, 1);

  applyBoneCharRotation(b.get('upper.front.R'), fR_uPitch, fR_uYaw, fR_uRoll, 1);
  applyBoneCharRotation(b.get('fore.front.R'), fR_fPitch, fR_fYaw, 0, 1);

  // Legs
  applyBoneCharRotation(b.get('thigh.L'), lThighPitch, 0.14, -0.06, 1);
  applyBoneCharRotation(b.get('shin.L'), lShinPitch, 0, 0, 1);
  applyBoneCharRotation(b.get('foot.L'), -(lThighPitch + lShinPitch) * 0.65, 0, 0, 1);

  applyBoneCharRotation(b.get('thigh.R'), rThighPitch, -0.14, 0.06, 1);
  applyBoneCharRotation(b.get('shin.R'), rShinPitch, 0, 0, 1);
  applyBoneCharRotation(b.get('foot.R'), -(rThighPitch + rShinPitch) * 0.65, 0, 0, 1);

  // Waist cloth drape subtle physics
  const drapeSway = Math.sin(elapsed * 2.5) * 0.06 + chestYaw * 0.2;
  applyBoneCharRotation(b.get('drape.front'), 0.12 + Math.abs(chestYaw) * 0.12, 0, drapeSway, 1);

  curlMonsterClaws(b, [
    { tag: 'front.L', curl: curlFL },
    { tag: 'front.R', curl: curlFR },
    { tag: 'back.L', curl: curlBL },
    { tag: 'back.R', curl: curlBR },
  ]);
}

/**
 * Applies dedicated skeletal cinematic poses for Ultimate II ("EXTINÇÃO DOS DESPERTOS"):
 *  - u2_kneel_breathe: Authentic kneeling posture (NEVER defeat clip!), head bowed, front hands braced,
 *    chest/shoulders heaving with breath, jaw parted so smoke exits directly from mouth!
 *  - u2_glare_rise: Slow head lift + menacing glare -> rising smoothly to full 3m stature
 *  - u2_monster_sprint: Predatory heavy sprint with all 4 arms pumping naturally
 *  - u2_leg_slam: Right front arm swings the grabbed opponent violently Left <-> Right 5 times!
 *  - u2_head_grab: Upper/front right hand hoists opponent by the head at eye level
 *  - u2_final_throw: Coils torso & whips arm forward to hurl opponent far across the stage
 *  - u2_end_breathe: Towering heavy-breathing finish settling back into 4-arm guard
 */
function applyMonsterUltimate2Pose(
  dual: MalakorDualRig,
  mGlb: MalakorMonsterGlbInstance,
  cs: MalakorCinematicState,
  elapsed: number,
  dt: number,
): void {
  const b = mGlb.bones;

  if (cs.mode === 'u2_monster_sprint') {
    // Use real GLB Run clip with high aggressive tempo + predatory forward hunch!
    dual.currentMonsterActionName = playGlbAction(
      mGlb.actions,
      dual.currentMonsterActionName,
      'Run',
      0.1,
      false,
      1.65,
    );
    mGlb.mixer.update(dt);
    addBoneCharRotation(b.get('spine'), 0.22, 0, 0);
    addBoneCharRotation(b.get('head'), -0.18, 0, 0);
    addBoneCharRotation(b.get('jaw'), 0.22 + Math.sin(elapsed * 14) * 0.06, 0, 0);
    return;
  }

  // All bespoke choreographed U2 stances start clean from rest pose (zero rotation drift!)
  resetBonesToRest(b, MONSTER_KEY_BONES);
  const breathCycle = Math.sin(cs.phaseTime * 2.55); // heavy rhythmic exhale every ~2.45s
  const breathAmt = cs.breathIntensity;

  if (cs.mode === 'u2_kneel_breathe' || cs.mode === 'u2_glare_rise') {
    // 00-05s: Full kneeling on ground, head down, front hands resting near ground, back arms tucked close
    // 05-09s: Head slowly raises (0..0.65), then stands up smoothly (0.65..1.0)
    const isGlareRise = cs.mode === 'u2_glare_rise';
    const liftHeadT = isGlareRise ? clamp01(cs.phaseProgress / 0.58) : 0;
    const standUpT = isGlareRise ? clamp01((cs.phaseProgress - 0.58) / 0.42) : 0;
    const smoothStand = standUpT * standUpT * (3 - 2 * standUpT);
    const kneelWeight = 1 - smoothStand;

    const restPelvisY = b.get('pelvis')?.restPos.y ?? 0.96;
    const kneelPelvisY = 0.44;
    const pelvisInfo = b.get('pelvis');
    if (pelvisInfo) {
      pelvisInfo.bone.position.y =
        THREE.MathUtils.lerp(restPelvisY - 0.1, kneelPelvisY, kneelWeight) +
        breathCycle * 0.014 * breathAmt;
      applyBoneCharRotation(pelvisInfo, 0.12 * kneelWeight, -0.06 * smoothStand, 0, 1);
    }

    // Chest & shoulders visibly rise/fall with heavy breathing
    const heave = breathCycle * 0.065 * breathAmt;
    applyBoneCharRotation(b.get('spine'), 0.36 * kneelWeight + 0.16 * smoothStand + heave, 0, 0, 1);
    applyBoneCharRotation(b.get('chest'), 0.24 * kneelWeight + 0.1 * smoothStand + heave * 1.2, 0, 0, 1);

    // Head: bowed down during 00-05s, lifts slowly to lock eyes during 05-09s!
    const headPitch = THREE.MathUtils.lerp(0.56, -0.22, liftHeadT * liftHeadT) * kneelWeight - 0.14 * smoothStand;
    applyBoneCharRotation(b.get('neck'), headPitch * 0.42, 0, 0, 1);
    applyBoneCharRotation(b.get('head'), headPitch * 0.58, 0, 0, 1);

    // Mouth opens slightly on exhale so smoke visibly pours out of mouth
    const exhaleOpen = Math.max(0, breathCycle) * 0.22 * breathAmt + 0.1 + liftHeadT * 0.08;
    applyBoneCharRotation(b.get('jaw'), exhaleOpen, 0, 0, 1);
    const browFury = THREE.MathUtils.lerp(0.06, 0.34, liftHeadT);
    applyBoneCharRotation(b.get('brow.L'), 0.1 * liftHeadT, 0, -browFury, 1);
    applyBoneCharRotation(b.get('brow.R'), 0.1 * liftHeadT, 0, browFury, 1);

    // Legs: authentic one-knee-down / deep crouch kneel (left knee forward planted, right knee resting on ground!)
    applyBoneCharRotation(b.get('thigh.L'), THREE.MathUtils.lerp(-0.34, -1.28, kneelWeight), 0.18 * kneelWeight, -0.08, 1);
    applyBoneCharRotation(b.get('shin.L'), THREE.MathUtils.lerp(0.54, 1.48, kneelWeight), 0, 0, 1);
    applyBoneCharRotation(b.get('foot.L'), THREE.MathUtils.lerp(-0.18, -0.22, kneelWeight), 0, 0, 1);

    applyBoneCharRotation(b.get('thigh.R'), THREE.MathUtils.lerp(0.12, 0.28, kneelWeight), -0.14 * kneelWeight, 0.06, 1);
    applyBoneCharRotation(b.get('shin.R'), THREE.MathUtils.lerp(0.42, 1.72, kneelWeight), 0, 0, 1);
    applyBoneCharRotation(b.get('foot.R'), THREE.MathUtils.lerp(-0.22, 0.35, kneelWeight), 0, 0, 1);

    // Front arms: braced down near/against the ground while kneeling -> lift into combat readiness while rising
    applyBoneCharRotation(
      b.get('upper.front.L'),
      THREE.MathUtils.lerp(-0.46, -0.78 - heave, kneelWeight),
      0.16,
      THREE.MathUtils.lerp(-0.22, -0.34, kneelWeight),
      1,
    );
    applyBoneCharRotation(
      b.get('fore.front.L'),
      THREE.MathUtils.lerp(-1.26, -0.32, kneelWeight),
      -0.12,
      0,
      1,
    );

    applyBoneCharRotation(
      b.get('upper.front.R'),
      THREE.MathUtils.lerp(-0.44, -0.82 - heave, kneelWeight),
      -0.16,
      THREE.MathUtils.lerp(0.22, 0.34, kneelWeight),
      1,
    );
    applyBoneCharRotation(
      b.get('fore.front.R'),
      THREE.MathUtils.lerp(-1.28, -0.28, kneelWeight),
      0.12,
      0,
      1,
    );

    // Back/upper arms: folded tight near shoulders/back while kneeling, breathing with torso
    applyBoneCharRotation(
      b.get('upper.back.L'),
      THREE.MathUtils.lerp(-0.58, -0.32 - heave * 1.4, kneelWeight),
      THREE.MathUtils.lerp(0.52, 0.22, kneelWeight),
      -0.25,
      1,
    );
    applyBoneCharRotation(b.get('fore.back.L'), THREE.MathUtils.lerp(-0.85, -1.25, kneelWeight), 0.2, 0, 1);

    applyBoneCharRotation(
      b.get('upper.back.R'),
      THREE.MathUtils.lerp(-0.54, -0.32 - heave * 1.4, kneelWeight),
      THREE.MathUtils.lerp(-0.52, -0.22, kneelWeight),
      0.25,
      1,
    );
    applyBoneCharRotation(b.get('fore.back.R'), THREE.MathUtils.lerp(-0.88, -1.25, kneelWeight), -0.2, 0, 1);

    curlMonsterClaws(b, [
      { tag: 'front.L', curl: 0.72 },
      { tag: 'front.R', curl: 0.72 },
      { tag: 'back.L', curl: 0.9 },
      { tag: 'back.R', curl: 0.9 },
    ]);
    return;
  }

  if (cs.mode === 'u2_leg_slam') {
    // 13-23s: Right Front Arm (`front.R`) grips opponent's ankle and slams them violently Left <-> Right!
    // cs.slamSide: -1 (slamming onto Malakor's left/+X side) .. +1 (slamming onto Malakor's right/-X side)
    // cs.slamArc: 0..1 within current swing (0.0..0.45 overhead hoist, 0.45..0.75 violent downward smash, 0.75..1.0 rebound)
    const side = cs.slamSide; // -1..+1
    const arc = cs.slamArc;
    const overhead = Math.sin(clamp01(arc / 0.65) * Math.PI); // peaks at top of swing
    const smash = arc >= 0.48 ? Math.sin(clamp01((arc - 0.48) / 0.34) * Math.PI) : 0;

    const restPelvisY = b.get('pelvis')?.restPos.y ?? 0.96;
    const pelvisInfo = b.get('pelvis');
    if (pelvisInfo) {
      pelvisInfo.bone.position.y = restPelvisY - 0.14 - smash * 0.14 + overhead * 0.06;
      applyBoneCharRotation(pelvisInfo, 0.08 * smash, -side * 0.58, 0, 1);
    }

    // Explosive torso twist & downward crunch on impact!
    applyBoneCharRotation(b.get('spine'), 0.14 + smash * 0.36 - overhead * 0.22, -side * 0.42, -side * 0.14, 1);
    applyBoneCharRotation(b.get('chest'), 0.1 + smash * 0.26 - overhead * 0.16, -side * 0.34, -side * 0.1, 1);
    applyBoneCharRotation(b.get('head'), -0.15 - overhead * 0.2 + smash * 0.25, side * 0.32, 0, 1);
    applyBoneCharRotation(b.get('jaw'), 0.38 + smash * 0.28, 0, 0, 1);
    applyBoneCharRotation(b.get('brow.L'), 0.12, 0, -0.32, 1);
    applyBoneCharRotation(b.get('brow.R'), 0.12, 0, 0.32, 1);

    // Grabbing Arm (`front.R`): overhead arc -> slamming straight down toward the ground!
    const armPitch = THREE.MathUtils.lerp(-0.95, -2.55, overhead) + smash * 1.35;
    const armYaw = -side * 0.78;
    const armRoll = 0.28 + side * 0.48;
    applyBoneCharRotation(b.get('upper.front.R'), armPitch, armYaw, armRoll, 1);
    applyBoneCharRotation(b.get('fore.front.R'), -0.35 - overhead * 0.25 + smash * 0.22, 0, 0, 1);

    // Counterbalance with the other 3 arms (natural power stance, zero clipping!)
    applyBoneCharRotation(b.get('upper.front.L'), -0.35 + smash * 0.25, 0.38, -0.52, 1);
    applyBoneCharRotation(b.get('fore.front.L'), -1.15, -0.25, 0, 1);

    applyBoneCharRotation(b.get('upper.back.L'), -0.52 - overhead * 0.25, 0.42, -0.38, 1);
    applyBoneCharRotation(b.get('fore.back.L'), -0.95, 0.2, 0, 1);

    applyBoneCharRotation(b.get('upper.back.R'), -0.42 - overhead * 0.2, -0.36, 0.36, 1);
    applyBoneCharRotation(b.get('fore.back.R'), -0.98, -0.2, 0, 1);

    // Planted wide legs absorbing slam recoil
    applyBoneCharRotation(b.get('thigh.L'), -0.44 - smash * 0.16, 0.22, -0.12, 1);
    applyBoneCharRotation(b.get('shin.L'), 0.68 + smash * 0.24, 0, 0, 1);
    applyBoneCharRotation(b.get('thigh.R'), -0.28 - smash * 0.14, -0.22, 0.12, 1);
    applyBoneCharRotation(b.get('shin.R'), 0.56 + smash * 0.22, 0, 0, 1);

    curlMonsterClaws(b, [
      { tag: 'front.R', curl: 1.0 }, // locked tightly around opponent's ankle!
      { tag: 'front.L', curl: 0.92 },
      { tag: 'back.L', curl: 0.92 },
      { tag: 'back.R', curl: 0.92 },
    ]);
    return;
  }

  if (cs.mode === 'u2_head_grab') {
    // 23-25s: Upper/Back Right hand (`back.R` or `front.R` hoisted high) holds opponent's head directly in front of Malakor's eyes!
    // Using `back.R` (upper right arm) explicitly as requested: "Imediatamente agarra sua cabeça utilizando uma das mãos superiores."
    const lift = clamp01(cs.phaseProgress / 0.35);
    const restPelvisY = b.get('pelvis')?.restPos.y ?? 0.96;
    const pelvisInfo = b.get('pelvis');
    if (pelvisInfo) {
      pelvisInfo.bone.position.y = restPelvisY - 0.04;
      applyBoneCharRotation(pelvisInfo, 0, 0.14, 0, 1);
    }

    applyBoneCharRotation(b.get('spine'), 0.04, 0.12, 0, 1);
    applyBoneCharRotation(b.get('chest'), 0.04, 0.1, 0, 1);
    // Cold intimidating stare straight at the suspended opponent's face
    applyBoneCharRotation(b.get('neck'), -0.04, -0.14, 0, 1);
    applyBoneCharRotation(b.get('head'), -0.05, -0.16, 0, 1);
    applyBoneCharRotation(b.get('jaw'), 0.16 + Math.sin(elapsed * 4) * 0.04, 0, 0, 1);
    applyBoneCharRotation(b.get('brow.L'), 0.1, 0, -0.28, 1);
    applyBoneCharRotation(b.get('brow.R'), 0.1, 0, 0.28, 1);

    // UPPER RIGHT ARM (`back.R`) extended forward & upward holding opponent's head at eye height!
    applyBoneCharRotation(
      b.get('upper.back.R'),
      THREE.MathUtils.lerp(-0.9, -1.68, lift),
      THREE.MathUtils.lerp(-0.6, -1.18, lift),
      0.12,
      1,
    );
    applyBoneCharRotation(b.get('fore.back.R'), THREE.MathUtils.lerp(-0.7, -0.26, lift), -0.12, 0, 1);

    // Other 3 arms poised threateningly low/back
    applyBoneCharRotation(b.get('upper.back.L'), -0.48, 0.38, -0.22, 1);
    applyBoneCharRotation(b.get('fore.back.L'), -0.95, 0.22, 0, 1);
    applyBoneCharRotation(b.get('upper.front.L'), -0.4, 0.18, -0.25, 1);
    applyBoneCharRotation(b.get('fore.front.L'), -1.15, -0.2, 0, 1);
    applyBoneCharRotation(b.get('upper.front.R'), -0.32, -0.12, 0.28, 1);
    applyBoneCharRotation(b.get('fore.front.R'), -1.18, 0.18, 0, 1);

    applyBoneCharRotation(b.get('thigh.L'), -0.16, 0.1, -0.05, 1);
    applyBoneCharRotation(b.get('shin.L'), 0.26, 0, 0, 1);
    applyBoneCharRotation(b.get('thigh.R'), 0.08, -0.1, 0.05, 1);
    applyBoneCharRotation(b.get('shin.R'), 0.2, 0, 0, 1);

    curlMonsterClaws(b, [
      { tag: 'back.R', curl: 0.68 }, // claws clamped around opponent's skull!
      { tag: 'back.L', curl: 0.9 },
      { tag: 'front.L', curl: 0.9 },
      { tag: 'front.R', curl: 0.9 },
    ]);
    return;
  }

  if (cs.mode === 'u2_final_throw') {
    // 25-28s: 0.0..0.32 coil torso & arm back -> 0.32..0.52 explosive whip forward (release at ~0.42!) -> 0.52..1.0 follow-through
    const p = cs.phaseProgress;
    const coil = p < 0.34 ? clamp01(p / 0.34) : Math.max(0, 1 - (p - 0.34) / 0.14);
    const whip = p >= 0.32 ? clamp01((p - 0.32) / 0.18) : 0;

    const restPelvisY = b.get('pelvis')?.restPos.y ?? 0.96;
    const pelvisInfo = b.get('pelvis');
    if (pelvisInfo) {
      pelvisInfo.bone.position.y = restPelvisY - 0.08 - whip * 0.08;
      applyBoneCharRotation(pelvisInfo, 0, THREE.MathUtils.lerp(-0.55 * coil, 0.68, whip), 0, 1);
    }

    applyBoneCharRotation(
      b.get('spine'),
      THREE.MathUtils.lerp(-0.16 * coil, 0.32, whip),
      THREE.MathUtils.lerp(-0.48 * coil, 0.52, whip),
      0,
      1,
    );
    applyBoneCharRotation(
      b.get('chest'),
      THREE.MathUtils.lerp(-0.12 * coil, 0.24, whip),
      THREE.MathUtils.lerp(-0.42 * coil, 0.44, whip),
      0,
      1,
    );
    applyBoneCharRotation(b.get('head'), -0.08, THREE.MathUtils.lerp(0.45 * coil, -0.45, whip), 0, 1);
    applyBoneCharRotation(b.get('jaw'), 0.15 + whip * 0.52, 0, 0, 1);

    // Upper right throwing arm coils wide back, then whips all the way forward & across!
    applyBoneCharRotation(
      b.get('upper.back.R'),
      THREE.MathUtils.lerp(-1.55, -1.78, whip),
      THREE.MathUtils.lerp(-0.25 + 0.65 * coil, -1.55, whip),
      THREE.MathUtils.lerp(0.65 * coil, -0.35, whip),
      1,
    );
    applyBoneCharRotation(b.get('fore.back.R'), THREE.MathUtils.lerp(-0.75 * coil - 0.2, -0.08, whip), 0, 0, 1);

    // Other 3 arms counterbalance the violent throw
    applyBoneCharRotation(b.get('upper.back.L'), -0.55, 0.35 - whip * 0.45, -0.45, 1);
    applyBoneCharRotation(b.get('fore.back.L'), -0.9, 0.2, 0, 1);
    applyBoneCharRotation(b.get('upper.front.L'), -0.5, 0.15 - whip * 0.35, -0.42, 1);
    applyBoneCharRotation(b.get('fore.front.L'), -1.1, -0.15, 0, 1);
    applyBoneCharRotation(b.get('upper.front.R'), -0.35, -0.25, 0.38, 1);
    applyBoneCharRotation(b.get('fore.front.R'), -1.05, 0.2, 0, 1);

    applyBoneCharRotation(b.get('thigh.L'), -0.34 - whip * 0.18, 0.15, -0.08, 1);
    applyBoneCharRotation(b.get('shin.L'), 0.52 + whip * 0.18, 0, 0, 1);
    applyBoneCharRotation(b.get('thigh.R'), 0.22 + whip * 0.18, -0.18, 0.08, 1);
    applyBoneCharRotation(b.get('shin.R'), 0.34, 0, 0, 1);

    curlMonsterClaws(b, [
      { tag: 'back.R', curl: whip > 0.55 ? 0.15 : 0.72 }, // hand flings open on release!
      { tag: 'back.L', curl: 0.9 },
      { tag: 'front.L', curl: 0.9 },
      { tag: 'front.R', curl: 0.9 },
    ]);
    return;
  }

  // u2_end_breathe (28-30s): standing tall, breathing heavily, arms settling cleanly back into 4-arm guard
  applyMonsterCombatPose(mGlb, 'idle', 0, elapsed, 0, 'sorriso_sombrio');
  const heave = Math.sin(elapsed * 3.4) * 0.055;
  addBoneCharRotation(b.get('chest'), heave, 0, 0);
  addBoneCharRotation(b.get('jaw'), Math.max(0, heave) * 3.5 + 0.08, 0, 0);
}

/**
 * Builds Malakor's Dual-Form GLB Rig mounted under `parentRoot`.
 * Preloads & binds BOTH `human.glb` and `Malakor-Android.glb` cleanly with zero geometric primitive fallbacks.
 */
export function buildMalakorDualRig(
  parentRoot: THREE.Group,
  _texturesToDispose: THREE.Texture[],
): MalakorDualRig {
  const humanRoot = new THREE.Group();
  humanRoot.name = 'Malakor_Human_Container';
  humanRoot.visible = true;

  const transformedRoot = new THREE.Group();
  transformedRoot.name = 'Malakor_Monster_Container';
  transformedRoot.visible = false;

  // Circular Domínio Adaptativo ground zone (Skill 6 Human)
  const domainMesh = new THREE.Group();
  domainMesh.visible = false;
  domainMesh.position.y = 0.05;

  const domainRingMat = new THREE.MeshBasicMaterial({
    color: '#dc2626',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const domainInnerMat = new THREE.MeshBasicMaterial({
    color: '#7e22ce',
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(3.85, 4.35, 32), domainRingMat);
  outerRing.rotation.x = -Math.PI / 2;
  const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(3.85, 32), domainInnerMat);
  innerDisc.rotation.x = -Math.PI / 2;
  const sigilRing = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.25, 6), domainRingMat);
  sigilRing.rotation.x = -Math.PI / 2;
  sigilRing.position.y = 0.015;
  domainMesh.add(outerRing, innerDisc, sigilRing);

  // Energy blade VFX attachments (for Human Skill 2: Lâminas de Energia — mounted to real Forearm bones once loaded)
  const energyBlades: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const bladeGroup = new THREE.Group();
    bladeGroup.visible = false;
    const bladeOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.68, 4),
      new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.85 }),
    );
    bladeOuter.rotation.x = Math.PI * 0.5;
    bladeOuter.position.z = 0.32;
    const bladeCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.58, 4),
      new THREE.MeshBasicMaterial({ color: '#c084fc' }),
    );
    bladeCore.rotation.x = Math.PI * 0.5;
    bladeCore.position.z = 0.3;
    bladeGroup.add(bladeOuter, bladeCore);
    energyBlades.push(bladeGroup);
  }

  parentRoot.add(humanRoot, transformedRoot, domainMesh);

  const dual: MalakorDualRig = {
    human: { root: humanRoot },
    transformed: { root: transformedRoot },
    domainMesh,
    domainRingMat,
    domainInnerMat,
    humanGlb: null,
    monsterGlb: null,
    energyBlades,
    disposed: false,
    currentHumanActionName: '',
    currentHumanActionRef: null,
    currentMonsterActionName: '',
    humanBoxingComboIdx: 0,
    lastPunchClipTime: 99,
    lastAttackClip: 'idle',
    wasAirborne: false,
    jumpLandTimer: 0,
    blinkTimer: 2.4,
    morphWeights: {},
    cinematic: {
      mode: null,
      phaseTime: 0,
      phaseProgress: 0,
      slamSide: -1,
      slamArc: 0,
      coatDissolve: 0,
      bodyDissolve: 0,
      monsterDissolve: 0,
      eyeBoost: 0,
      breathIntensity: 0,
    },
    setCinematicMode(partial) {
      Object.assign(dual.cinematic, partial);
    },
    clearCinematicMode() {
      dual.cinematic.mode = null;
      dual.cinematic.phaseTime = 0;
      dual.cinematic.phaseProgress = 0;
      dual.cinematic.coatDissolve = 0;
      dual.cinematic.bodyDissolve = 0;
      dual.cinematic.monsterDissolve = 0;
      dual.cinematic.eyeBoost = 0;
      dual.cinematic.breathIntensity = 0;
      if (dual.humanGlb) {
        for (const u of dual.humanGlb.coatDissolveUniforms) u.uDissolve.value = 0;
        for (const u of dual.humanGlb.bodyDissolveUniforms) u.uDissolve.value = 0;
      }
      if (dual.monsterGlb) {
        for (const u of dual.monsterGlb.dissolveUniforms) u.uDissolve.value = 0;
      }
    },
    getMouthWorldPosition(out: THREE.Vector3): boolean {
      const mGlb = dual.monsterGlb;
      if (mGlb && transformedRoot.visible) {
        transformedRoot.updateMatrixWorld(true);
        mGlb.mouthAnchor.getWorldPosition(out);
        return true;
      }
      const hGlb = dual.humanGlb;
      if (hGlb && humanRoot.visible) {
        humanRoot.updateMatrixWorld(true);
        hGlb.mouthAnchor.getWorldPosition(out);
        return true;
      }
      return false;
    },
    getMouthWorldForward(out: THREE.Vector3): boolean {
      const mGlb = dual.monsterGlb;
      if (mGlb && transformedRoot.visible) {
        transformedRoot.updateMatrixWorld(true);
        const headBone = mGlb.bones.get('head')?.bone;
        if (headBone) {
          headBone.getWorldQuaternion(_qA);
          out.set(0, 0, 1).applyQuaternion(_qA).normalize();
          return true;
        }
      }
      parentRoot.getWorldQuaternion(_qA);
      out.set(0, 0, 1).applyQuaternion(_qA).normalize();
      return true;
    },
    getHandGripWorldTransform(
      hand: MalakorHandId,
      outPos: THREE.Vector3,
      outQuat?: THREE.Quaternion,
    ): boolean {
      let anchor: THREE.Object3D | null = null;
      if (dual.monsterGlb && transformedRoot.visible) {
        transformedRoot.updateMatrixWorld(true);
        if (hand === 'frontL') anchor = dual.monsterGlb.frontLeftGrip;
        else if (hand === 'frontR') anchor = dual.monsterGlb.frontRightGrip;
        else if (hand === 'backL') anchor = dual.monsterGlb.backLeftGrip;
        else if (hand === 'backR') anchor = dual.monsterGlb.backRightGrip;
      } else if (dual.humanGlb && humanRoot.visible) {
        humanRoot.updateMatrixWorld(true);
        anchor = hand === 'humanL' ? dual.humanGlb.leftHandGrip : dual.humanGlb.rightHandGrip;
      }
      if (!anchor) return false;
      anchor.getWorldPosition(outPos);
      if (outQuat) anchor.getWorldQuaternion(outQuat);
      return true;
    },
    dispose() {
      dual.disposed = true;
      dual.humanGlb?.dispose();
      dual.monsterGlb?.dispose();
      dual.humanGlb = null;
      dual.monsterGlb = null;
      domainRingMat.dispose();
      domainInnerMat.dispose();
      for (const b of energyBlades) {
        b.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      }
    },
  };

  // Load BOTH GLBs immediately (instant if already preloaded via preloadMalakorModels!)
  loadMalakorHumanGltf()
    .then((gltf) => {
      if (dual.disposed) return;
      const inst = instantiateMalakorHumanGlb(gltf);
      dual.humanGlb = inst;
      humanRoot.add(inst.scene);
      // Attach energy blades to real Forearm.L / Forearm.R bones
      const fL = inst.bones.get('Forearm.L')?.bone;
      const fR = inst.bones.get('Forearm.R')?.bone;
      if (fL) {
        energyBlades[0].position.set(0, 0.24, 0.04);
        fL.add(energyBlades[0]);
      }
      if (fR) {
        energyBlades[1].position.set(0, 0.24, 0.04);
        fR.add(energyBlades[1]);
      }
      const initRetarget = inst.ensureRetargetedAction('Idle_Loop');
      if (initRetarget) {
        playHumanUnifiedAction(dual, inst, 'ual:Idle_Loop', initRetarget, 0.05, false, 1.0, true);
      } else {
        playHumanUnifiedAction(dual, inst, 'native:Idle', inst.actions.get('Idle'), 0.05, false, 1.0, true);
      }
    })
    .catch((err) => {
      console.error('[MalakorRig] Erro ao carregar human.glb:', err);
    });

  loadMalakorMonsterGltf()
    .then((gltf) => {
      if (dual.disposed) return;
      const inst = instantiateMalakorMonsterGlb(gltf);
      dual.monsterGlb = inst;
      transformedRoot.add(inst.scene);
      dual.currentMonsterActionName = playGlbAction(inst.actions, '', 'Idle', 0.05);
    })
    .catch((err) => {
      console.error('[MalakorRig] Erro ao carregar Malakor-Android.glb:', err);
    });

  return dual;
}

/**
 * Animates Malakor's active GLB form (Human boxing / Monster 4-arm combat / Transformation / Ultimate II).
 */
export function animateMalakorDualRig(
  dual: MalakorDualRig,
  state: MalakorRigAnimInput,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): { shadowMult: number } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const cs = dual.cinematic;
  const isTransforming = state.form === 'TRANSFORMANDO' || cs.mode === 'transform_rupture';

  // During rupture overlap, BOTH human (dissolving out) and monster (emerging in) can be visible simultaneously!
  const ruptureOverlap = cs.mode === 'transform_rupture';
  const showTransformed =
    state.form === 'TRANSFORMADO' ||
    cs.mode === 'transform_roar' ||
    (cs.mode !== null && cs.mode.startsWith('u2_')) ||
    (isTransforming && state.transformProgress >= 0.56);
  const showHuman = !showTransformed || (ruptureOverlap && cs.bodyDissolve < 0.98);

  dual.human.root.visible = showHuman;
  dual.transformed.root.visible = showTransformed || (ruptureOverlap && cs.monsterDissolve < 0.98);

  // Grounding & airborne height offset
  dual.human.root.position.y = airHeight;
  dual.transformed.root.position.y = airHeight;

  // Domain Adaptive circular field animation
  dual.domainMesh.visible = state.domainActive && cs.mode === null;
  if (dual.domainMesh.visible) {
    dual.domainMesh.rotation.y += safeDt * 1.15;
    const pulse = 1 + Math.sin(elapsed * 5.2) * 0.04;
    dual.domainMesh.scale.set(pulse, 1, pulse);
    dual.domainRingMat.opacity = 0.62 + Math.sin(elapsed * 6.5) * 0.16;
  }

  // Natural blinking timer
  dual.blinkTimer -= safeDt;
  let blinkWeight = 0;
  if (dual.blinkTimer <= 0) {
    const blinkProgress = -dual.blinkTimer / 0.16;
    if (blinkProgress < 1) {
      blinkWeight = Math.sin(blinkProgress * Math.PI);
    } else {
      dual.blinkTimer = 2.8 + Math.random() * 2.4;
    }
  }

  // Advance human boxing combo index whenever a new punch/heavy swing starts
  if ((clip === 'punch' || clip === 'heavy') && (clipTime < dual.lastPunchClipTime - 0.04 || dual.lastAttackClip !== clip)) {
    dual.humanBoxingComboIdx = (dual.humanBoxingComboIdx + 1) % 12;
  }
  dual.lastPunchClipTime = clipTime;
  dual.lastAttackClip = clip;

  // =========================================================================
  // A) ANIMATE REAL HUMAN GLB (`human.glb` — 2.15 units, +10% Head, Boxing!)
  // =========================================================================
  const hGlb = dual.humanGlb;
  if (hGlb && dual.human.root.visible) {
    // 1. Progressive red scar emission strictly on `Human | Scar mask` as HP drops!
    const hpLoss = state.hpRatio !== undefined ? clamp01(1 - state.hpRatio) : (state.scarStage - 1) * 0.22;
    const stageFactor = (state.scarStage - 1) / 4; // 0..1
    const scarIntensity = Math.max(hpLoss, stageFactor * 0.85, isTransforming ? 1.0 : 0);
    const scarPulse = 0.78 + Math.sin(elapsed * (4.5 + scarIntensity * 7.5)) * 0.22;

    if (hGlb.scarMaterial) {
      if (scarIntensity <= 0.04) {
        hGlb.scarMaterial.emissive.set('#220408');
        hGlb.scarMaterial.emissiveIntensity = 0.05;
      } else {
        hGlb.scarMaterial.emissive.set(scarIntensity > 0.78 ? '#ff1e38' : '#dc2626');
        hGlb.scarMaterial.emissiveIntensity = (0.2 + scarIntensity * 2.85) * scarPulse;
      }
    }
    if (hGlb.irisMaterial) {
      hGlb.irisMaterial.emissive.set('#ef4444');
      hGlb.irisMaterial.emissiveIntensity = 0.35 + scarIntensity * 1.45 + cs.eyeBoost * 1.5;
    }
    if (hGlb.faceMaterial) {
      // STRICT: Never glow the face itself!
      hGlb.faceMaterial.emissiveIntensity = 0;
    }

    // Dissolve shader uniforms (used during Transformation Step 3: coat dissolves first, then body)
    for (const u of hGlb.coatDissolveUniforms) u.uDissolve.value = cs.coatDissolve;
    for (const u of hGlb.bodyDissolveUniforms) u.uDissolve.value = cs.bodyDissolve;

    // Energy blades visibility
    for (const blade of dual.energyBlades) {
      blade.visible = state.showEnergyBlades && cs.mode === null;
    }

    // Track airborne -> landing transition for Jump_Start / Jump_Loop / Jump_Land
    if (airHeight > 0.14) {
      dual.wasAirborne = true;
      dual.jumpLandTimer = 0;
    } else if (dual.wasAirborne && airHeight <= 0.05) {
      dual.wasAirborne = false;
      dual.jumpLandTimer = 0.28;
    } else if (dual.jumpLandTimer > 0) {
      dual.jumpLandTimer = Math.max(0, dual.jumpLandTimer - safeDt);
    }

    const useRetarget = nexusAnimationLibrary.isRetargetingEnabled() && nexusAnimationLibrary.isLoaded();

    // 2. Animation selection: Redone Dynamic Transformation Choreography OR Clean Boxing Combat
    if (cs.mode === 'transform_instability' || cs.mode === 'transform_kneel_pain' || cs.mode === 'transform_rupture') {
      // Dedicated skeletal choreography (ZERO static poses, ZERO Fixing_Kneeling repair loop,
      // ZERO staring permanently at the floor, ZERO distorted face!)
      const b = hGlb.bones;
      resetBonesToRest(b, HUMAN_UPPER_AND_LEG_BONES);
      const restHipsY = b.get('Hips')?.restPos.y ?? 0.985;
      const breath = Math.sin(elapsed * 3.4);

      if (cs.mode === 'transform_instability') {
        // Phase 1 (0–2.8s): Recoils from final 1st-bar hit -> loses balance -> drops cleanly to ONE knee
        // with left hand braced on obsidian floor, right fist clenched near thigh, deep rhythmic breathing!
        const dropT = clamp01(cs.phaseProgress / 0.58);
        const smoothDrop = dropT * dropT * (3 - 2 * dropT);
        const recoil = cs.phaseProgress < 0.26 ? Math.sin((cs.phaseProgress / 0.26) * Math.PI) : 0;

        const hipsInfo = b.get('Hips');
        if (hipsInfo) {
          hipsInfo.bone.position.y = THREE.MathUtils.lerp(restHipsY - 0.04, 0.52, smoothDrop) + breath * 0.012;
          applyBoneCharRotation(hipsInfo, 0.08 * smoothDrop, -0.18 * smoothDrop, 0, 1);
        }
        applyBoneCharRotation(b.get('Spine'), -0.18 * recoil + 0.36 * smoothDrop + breath * 0.035, 0.08 * smoothDrop, 0, 1);
        applyBoneCharRotation(b.get('Chest'), -0.12 * recoil + 0.22 * smoothDrop + breath * 0.045, 0.06 * smoothDrop, 0, 1);
        // Head dips momentarily during impact fall (raises cleanly in Phase 2!)
        applyBoneCharRotation(b.get('Neck'), 0.14 * smoothDrop, 0, 0, 1);
        applyBoneCharRotation(b.get('Head'), 0.18 * smoothDrop - 0.1 * recoil, 0.08 * smoothDrop, 0, 1);

        // One-knee kneel: left foot planted forward, right knee grounded!
        applyBoneCharRotation(b.get('Thigh.L'), THREE.MathUtils.lerp(-0.2, -1.24, smoothDrop), 0.14 * smoothDrop, -0.06, 1);
        applyBoneCharRotation(b.get('Shin.L'), THREE.MathUtils.lerp(0.28, 1.38, smoothDrop), 0, 0, 1);
        applyBoneCharRotation(b.get('Foot.L'), THREE.MathUtils.lerp(-0.08, -0.16, smoothDrop), 0, 0, 1);

        applyBoneCharRotation(b.get('Thigh.R'), THREE.MathUtils.lerp(0.14, 0.22, smoothDrop), -0.12 * smoothDrop, 0.06, 1);
        applyBoneCharRotation(b.get('Shin.R'), THREE.MathUtils.lerp(0.24, 1.66, smoothDrop), 0, 0, 1);
        applyBoneCharRotation(b.get('Foot.R'), THREE.MathUtils.lerp(-0.14, 0.32, smoothDrop), 0, 0, 1);

        // Left hand braced firmly on obsidian ground; right fist clenched tightly near thigh/knee!
        applyBoneCharRotation(b.get('UpperArm.L'), THREE.MathUtils.lerp(-0.5, -0.88, smoothDrop), 0.18, -0.22, 1);
        applyBoneCharRotation(b.get('Forearm.L'), THREE.MathUtils.lerp(-1.1, -0.18, smoothDrop), -0.12, 0, 1);
        applyBoneCharRotation(b.get('Hand.L'), 0.45 * smoothDrop, 0, 0, 1);

        applyBoneCharRotation(b.get('UpperArm.R'), THREE.MathUtils.lerp(-0.5, -0.58, smoothDrop), -0.24, 0.28, 1);
        applyBoneCharRotation(b.get('Forearm.R'), THREE.MathUtils.lerp(-1.2, -0.92, smoothDrop), 0.18, 0, 1);
        curlHumanFists(b, 0.18, 1.0); // left palm braced open on ground, right fist clenched!
        hGlb.scene.position.x = Math.sin(elapsed * 32) * 0.008 * recoil;
      } else if (cs.mode === 'transform_kneel_pain') {
        // Phase 2 (2.8–6.4s): Scars glow red -> SLOWLY RAISES HEAD & LOCKS EYES STRAIGHT AT OPPONENT ->
        // clenches BOTH fists -> pushes off ground into upright coiled power stance!
        const liftHeadT = clamp01(cs.phaseProgress / 0.56);
        const smoothLift = liftHeadT * liftHeadT * (3 - 2 * liftHeadT);
        const standT = clamp01((cs.phaseProgress - 0.6) / 0.4);
        const smoothStand = standT * standT * (3 - 2 * standT);
        const kneelW = 1 - smoothStand;
        const clenchT = clamp01((cs.phaseProgress - 0.42) / 0.25);

        const hipsInfo = b.get('Hips');
        if (hipsInfo) {
          hipsInfo.bone.position.y = THREE.MathUtils.lerp(0.52, restHipsY - 0.06, smoothStand) + breath * 0.01;
          applyBoneCharRotation(hipsInfo, 0.08 * kneelW, -0.18 * kneelW, 0, 1);
        }
        applyBoneCharRotation(b.get('Spine'), 0.34 * kneelW + 0.06 * smoothStand + breath * 0.03, 0.06 * kneelW, 0, 1);
        applyBoneCharRotation(b.get('Chest'), 0.2 * kneelW + 0.04 * smoothStand + breath * 0.035, 0.04 * kneelW, 0, 1);

        // CRITICAL: Head slowly rises from bowed (+0.32 total) to straight/level (-0.06) looking DIRECTLY at opponent!
        const targetHeadTotal = THREE.MathUtils.lerp(0.32, -0.08, smoothLift) * kneelW - 0.04 * smoothStand;
        applyBoneCharRotation(b.get('Neck'), targetHeadTotal * 0.4, 0, 0, 1);
        applyBoneCharRotation(b.get('Head'), targetHeadTotal * 0.6, THREE.MathUtils.lerp(0.08, 0.0, smoothLift), 0, 1);

        applyBoneCharRotation(b.get('Thigh.L'), THREE.MathUtils.lerp(-0.24, -1.24, kneelW), 0.14 * kneelW, -0.06, 1);
        applyBoneCharRotation(b.get('Shin.L'), THREE.MathUtils.lerp(0.36, 1.38, kneelW), 0, 0, 1);
        applyBoneCharRotation(b.get('Foot.L'), THREE.MathUtils.lerp(-0.1, -0.16, kneelW), 0, 0, 1);

        applyBoneCharRotation(b.get('Thigh.R'), THREE.MathUtils.lerp(0.14, 0.22, kneelW), -0.12 * kneelW, 0.06, 1);
        applyBoneCharRotation(b.get('Shin.R'), THREE.MathUtils.lerp(0.32, 1.66, kneelW), 0, 0, 1);
        applyBoneCharRotation(b.get('Foot.R'), THREE.MathUtils.lerp(-0.16, 0.32, kneelW), 0, 0, 1);

        // Left arm lifts off ground & clenches fist tightly at side as energy circulates; right arm coils powerfully!
        applyBoneCharRotation(b.get('UpperArm.L'), THREE.MathUtils.lerp(-0.88, -0.28, smoothStand + clenchT * 0.4), 0.15, THREE.MathUtils.lerp(-0.22, -0.42, clenchT), 1);
        applyBoneCharRotation(b.get('Forearm.L'), THREE.MathUtils.lerp(-0.18, -1.05, clenchT), -0.12, 0, 1);

        applyBoneCharRotation(b.get('UpperArm.R'), THREE.MathUtils.lerp(-0.58, -0.28, smoothStand), -0.18, THREE.MathUtils.lerp(0.28, 0.42, clenchT), 1);
        applyBoneCharRotation(b.get('Forearm.R'), THREE.MathUtils.lerp(-0.92, -1.08, clenchT), 0.14, 0, 1);

        curlHumanFists(b, THREE.MathUtils.lerp(0.18, 1.0, clenchT), 1.0);
        hGlb.scene.position.x = Math.sin(elapsed * 40) * 0.01 * smoothStand;
      } else {
        // Phase 3 (6.4–10.6s): Coat tears/dissolves & supernatural energy surges outward before burst-masked swap!
        const surge = clamp01(cs.phaseProgress / 0.5);
        const hipsInfo = b.get('Hips');
        if (hipsInfo) {
          hipsInfo.bone.position.y = restHipsY - 0.07;
          applyBoneCharRotation(hipsInfo, 0, 0, 0, 1);
        }
        applyBoneCharRotation(b.get('Spine'), THREE.MathUtils.lerp(0.12, -0.14, surge), 0, 0, 1);
        applyBoneCharRotation(b.get('Chest'), THREE.MathUtils.lerp(0.08, -0.12, surge), 0, 0, 1);
        applyBoneCharRotation(b.get('Neck'), -0.06 * surge, 0, 0, 1);
        applyBoneCharRotation(b.get('Head'), -0.1 * surge, 0, 0, 1);
        // Both arms flare wide & tense as crimson/purple energy erupts and coat rips away!
        applyBoneCharRotation(b.get('UpperArm.L'), -0.28, -0.18 * surge, -0.58 - 0.25 * surge, 1);
        applyBoneCharRotation(b.get('Forearm.L'), -1.02 + 0.35 * surge, 0, 0, 1);
        applyBoneCharRotation(b.get('UpperArm.R'), -0.28, 0.18 * surge, 0.58 + 0.25 * surge, 1);
        applyBoneCharRotation(b.get('Forearm.R'), -1.02 + 0.35 * surge, 0, 0, 1);
        applyBoneCharRotation(b.get('Thigh.L'), -0.26, 0.16, -0.1, 1);
        applyBoneCharRotation(b.get('Shin.L'), 0.42, 0, 0, 1);
        applyBoneCharRotation(b.get('Thigh.R'), -0.26, -0.16, 0.1, 1);
        applyBoneCharRotation(b.get('Shin.R'), 0.42, 0, 0, 1);
        curlHumanFists(b, 1.0, 1.0);
        hGlb.scene.position.x = Math.sin(elapsed * 48) * 0.018;
      }

      // Dynamic coat flare under surging energy
      const coatFlare = cs.mode === 'transform_rupture' ? 0.42 : 0.16;
      applyBoneCharRotation(b.get('CoatBack'), coatFlare, 0, Math.sin(elapsed * 9) * 0.12, 1);
      applyBoneCharRotation(b.get('CoatUpper.L'), coatFlare * 0.7, 0, -0.2, 1);
      applyBoneCharRotation(b.get('CoatUpper.R'), coatFlare * 0.7, 0, 0.2, 1);
    } else {
      hGlb.scene.position.x = 0;

      // Determine exclusive 3-combo step for VS Human Malakor
      const comboStepIdx = state.humanBoxingStep ?? dual.humanBoxingComboIdx;
      const comboDef = getMalakorHumanComboStep(comboStepIdx);

      // Single-Authority Animation Routing (ZERO conflicting controllers & ZERO kicks on Human Malakor!)
      const useBoxingProcedural =
        clip === 'idle' ||
        clip === 'punch' ||
        clip === 'heavy' ||
        clip === 'kick' ||
        clip === 'block' ||
        clip === 'dodge' ||
        clip === 'retreat';

      if (useBoxingProcedural) {
        // Complete procedural orthodox boxing authority (closed fists, natural torso torque, zero kicks, zero mixer conflict!)
        applyHumanBoxingPose(
          hGlb,
          clip === 'punch' && comboDef.ualClip === 'HEAVY_EXCLUSIVE' ? 'heavy' : clip,
          clipTime,
          elapsed,
          comboStepIdx,
        );
      } else {
        let handledByRetarget = false;
        if (useRetarget) {
          if (clip === 'walk' || clip === 'run' || clip === 'strafe_l' || clip === 'strafe_r') {
            const locoClip = clip === 'run' ? 'Jog_Fwd_Loop' : 'Walk_Loop';
            const locoAct = hGlb.ensureRetargetedAction(locoClip);
            if (locoAct) {
              playHumanUnifiedAction(dual, hGlb, `ual:${locoClip}`, locoAct, 0.12, false, clip === 'run' ? 1.2 : 1.15);
              hGlb.mixer.update(safeDt);
              // Keep upper body in tight combat-ready boxing guard while advancing!
              applyBoneCharRotation(hGlb.bones.get('UpperArm.L'), -0.78, 0.22, -0.32, 0.78);
              applyBoneCharRotation(hGlb.bones.get('Forearm.L'), -1.48, -0.32, 0, 0.78);
              applyBoneCharRotation(hGlb.bones.get('UpperArm.R'), -0.68, -0.22, 0.34, 0.78);
              applyBoneCharRotation(hGlb.bones.get('Forearm.R'), -1.72, 0.36, 0, 0.78);
              curlHumanFists(hGlb.bones, 1.0, 1.0);
              handledByRetarget = true;
            }
          } else if (clip === 'hit') {
            const hitClip = comboStepIdx % 2 === 0 ? 'Hit_Chest' : 'Hit_Head';
            const hitAct = hGlb.ensureRetargetedAction(hitClip);
            if (hitAct) {
              playHumanUnifiedAction(dual, hGlb, `ual:${hitClip}`, hitAct, 0.06, true, 1.25);
              hGlb.mixer.update(safeDt);
              curlHumanFists(hGlb.bones, 0.9, 0.9);
              handledByRetarget = true;
            }
          } else if (clip === 'jump' || airHeight > 0.14) {
            const jumpName = clipTime < 0.18 && airHeight < 0.7 ? 'Jump_Start' : 'Jump_Loop';
            const jAct = hGlb.ensureRetargetedAction(jumpName);
            if (jAct) {
              playHumanUnifiedAction(dual, hGlb, `ual:${jumpName}`, jAct, 0.08, jumpName === 'Jump_Start', 1.2);
              hGlb.mixer.update(safeDt);
              curlHumanFists(hGlb.bones, 0.95, 0.95);
              handledByRetarget = true;
            }
          } else if (dual.jumpLandTimer > 0) {
            const landAct = hGlb.ensureRetargetedAction('Jump_Land');
            if (landAct) {
              playHumanUnifiedAction(dual, hGlb, 'ual:Jump_Land', landAct, 0.07, true, 1.35);
              hGlb.mixer.update(safeDt);
              curlHumanFists(hGlb.bones, 0.95, 0.95);
              handledByRetarget = true;
            }
          }
        }

        if (!handledByRetarget) {
          // Sanitized native GLB clips for casts, charge, knockdown, get-up, victory, defeat & locomotion fallback (NEVER Kick!)
          let glbClip = 'Idle';
          let loopOnce = false;
          let speed = 1.0;
          switch (clip) {
            case 'walk':
            case 'strafe_l':
            case 'strafe_r':
              glbClip = 'Walk';
              speed = 1.15;
              break;
            case 'run':
              glbClip = 'Run';
              speed = 1.15;
              break;
            case 'jump':
              glbClip = 'Jump';
              loopOnce = true;
              break;
            case 'cast':
              glbClip = state.domainActive ? 'AdaptiveDomain' : 'EnergySlash';
              loopOnce = true;
              speed = 1.25;
              break;
            case 'charge':
              glbClip = 'EnergyCharge';
              break;
            case 'hit':
              glbClip = 'HitReaction';
              loopOnce = true;
              speed = 1.2;
              break;
            case 'knockdown':
              glbClip = clipTime > 0.85 ? 'GetUp' : 'Knockdown';
              loopOnce = true;
              break;
            case 'ko':
            case 'surrender':
              glbClip = 'Defeat';
              loopOnce = true;
              break;
            case 'victory':
              glbClip = 'Victory';
              loopOnce = true;
              break;
            default:
              glbClip = 'Idle';
              break;
          }
          playHumanUnifiedAction(dual, hGlb, `native:${glbClip}`, hGlb.actions.get(glbClip), 0.12, loopOnce, speed);
          hGlb.mixer.update(safeDt);
          if (clip === 'walk' || clip === 'run' || clip === 'strafe_l' || clip === 'strafe_r' || clip === 'cast' || clip === 'charge') {
            curlHumanFists(hGlb.bones, 1.0, 1.0);
          }
        }
      }
    }

    // 3. Enforce exact original GLB Head & Neck scale & rest translation (ZERO facial distortion or stretching!)
    const headInfo = hGlb.bones.get('Head');
    if (headInfo) {
      headInfo.bone.scale.copy(headInfo.restScale);
      headInfo.bone.position.copy(headInfo.restPos);
    }
    const neckInfo = hGlb.bones.get('Neck');
    if (neckInfo) {
      neckInfo.bone.scale.copy(neckInfo.restScale);
      neckInfo.bone.position.copy(neckInfo.restPos);
    }

    // 4. Drive all 12 real morph targets dynamically within strict anatomical caps
    const morphTargets = resolveHumanMorphTargets(
      state.expression,
      clip,
      cs.mode,
      blinkWeight,
      cs.phaseProgress,
    );
    applyHumanMorphTargets(dual, hGlb, morphTargets, safeDt);
  }

  // =========================================================================
  // B) ANIMATE REAL MONSTER GLB (`Malakor-Android.glb` — ~3.05 units, 4 ARMS!)
  // =========================================================================
  const mGlb = dual.monsterGlb;
  if (mGlb && dual.transformed.root.visible) {
    // Dissolve uniforms during Stage 3 transformation reveal
    for (const u of mGlb.dissolveUniforms) u.uDissolve.value = cs.monsterDissolve;

    // Luminous crimson body marks & blazing red eyes
    const glowPulse = 0.8 + Math.sin(elapsed * 6.5) * 0.2;
    if (mGlb.marksMaterial) {
      const markBoost = state.boneBladeCharge * 0.9 + (state.predatorActive ? 0.55 : 0) + cs.eyeBoost * 0.8;
      mGlb.marksMaterial.emissive.set(state.regenGlowActive ? '#c026d3' : '#ef4444');
      mGlb.marksMaterial.emissiveIntensity = (1.5 + markBoost) * glowPulse;
    }
    if (mGlb.eyesMaterial) {
      mGlb.eyesMaterial.emissive.set('#ff1a35');
      mGlb.eyesMaterial.emissiveIntensity = (2.2 + cs.eyeBoost * 3.0) * glowPulse;
    }

    // Cinematic vs Dedicated 4-Arm Live Combat Monster Animation
    if (cs.mode === 'transform_rupture') {
      // Emerging powerfully from the crimson-violet energy burst with all 4 arms unfolding independently!
      const emerge = 1 - cs.monsterDissolve;
      const b = mGlb.bones;
      resetBonesToRest(b, MONSTER_KEY_BONES);
      const pelvisInfo = b.get('pelvis');
      if (pelvisInfo) {
        pelvisInfo.bone.position.y = (pelvisInfo.restPos.y ?? 0.96) - 0.18 * (1 - emerge);
      }
      applyBoneCharRotation(b.get('spine'), THREE.MathUtils.lerp(0.32, 0.06, emerge), 0, 0, 1);
      applyBoneCharRotation(b.get('chest'), THREE.MathUtils.lerp(0.24, 0.04, emerge), 0, 0, 1);
      applyBoneCharRotation(b.get('head'), THREE.MathUtils.lerp(0.22, -0.1, emerge), 0, 0, 1);
      applyBoneCharRotation(b.get('jaw'), 0.14 + emerge * 0.26, 0, 0, 1);
      // Upper arms unfold outward high; lower arms brace forward-downward
      applyBoneCharRotation(b.get('upper.back.L'), THREE.MathUtils.lerp(-0.4, -1.25, emerge), 0.35 + emerge * 0.35, -0.35, 1);
      applyBoneCharRotation(b.get('fore.back.L'), THREE.MathUtils.lerp(-1.4, -0.75, emerge), 0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.back.R'), THREE.MathUtils.lerp(-0.4, -1.25, emerge), -0.35 - emerge * 0.35, 0.35, 1);
      applyBoneCharRotation(b.get('fore.back.R'), THREE.MathUtils.lerp(-1.4, -0.75, emerge), -0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.front.L'), -0.55, 0.22, -0.28 - emerge * 0.2, 1);
      applyBoneCharRotation(b.get('fore.front.L'), -1.15, -0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.front.R'), -0.55, -0.22, 0.28 + emerge * 0.2, 1);
      applyBoneCharRotation(b.get('fore.front.R'), -1.15, 0.2, 0, 1);
      curlMonsterClaws(b, [
        { tag: 'front.L', curl: 0.85 },
        { tag: 'front.R', curl: 0.85 },
        { tag: 'back.L', curl: 0.72 },
        { tag: 'back.R', curl: 0.72 },
      ]);
      const emergeScale = THREE.MathUtils.lerp(0.86, 1.0, emerge);
      dual.transformed.root.scale.setScalar(emergeScale);
    } else if (cs.mode === 'transform_roar') {
      // Dedicated 4-Arm Reveal & Roar: upper pair flares high showing bone blades, lower pair claws outward, thunderous roar!
      dual.transformed.root.scale.setScalar(1.0);
      const b = mGlb.bones;
      resetBonesToRest(b, MONSTER_KEY_BONES);
      const p4 = cs.phaseProgress;
      const roarEnv = p4 < 0.2 ? p4 / 0.2 : p4 < 0.74 ? 1.0 : Math.max(0, 1 - (p4 - 0.74) / 0.26);
      const armWave = Math.sin(elapsed * 5.2) * 0.14;

      const pelvisInfo = b.get('pelvis');
      if (pelvisInfo) {
        pelvisInfo.bone.position.y = (pelvisInfo.restPos.y ?? 0.96) - 0.08;
      }
      applyBoneCharRotation(b.get('spine'), -0.14 * roarEnv + 0.08, 0, 0, 1);
      applyBoneCharRotation(b.get('chest'), -0.16 * roarEnv + 0.06, 0, 0, 1);
      applyBoneCharRotation(b.get('neck'), -0.18 * roarEnv, 0, 0, 1);
      applyBoneCharRotation(b.get('head'), -0.28 * roarEnv, Math.sin(elapsed * 18) * 0.03 * roarEnv, 0, 1);
      applyBoneCharRotation(b.get('jaw'), 0.14 + 0.56 * roarEnv, 0, 0, 1);
      applyBoneCharRotation(b.get('brow.L'), 0.12, 0, -0.32, 1);
      applyBoneCharRotation(b.get('brow.R'), 0.12, 0, 0.32, 1);

      // Independent 4-arm articulation: Upper arms sweep skyward-outward, Lower arms drive wide & low!
      applyBoneCharRotation(b.get('upper.back.L'), -1.55 - 0.38 * roarEnv + armWave, 0.45, -0.58 * roarEnv - 0.18, 1);
      applyBoneCharRotation(b.get('fore.back.L'), -0.72 + 0.2 * roarEnv, 0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.back.R'), -1.55 - 0.38 * roarEnv - armWave, -0.45, 0.58 * roarEnv + 0.18, 1);
      applyBoneCharRotation(b.get('fore.back.R'), -0.72 + 0.2 * roarEnv, -0.2, 0, 1);

      applyBoneCharRotation(b.get('upper.front.L'), -0.35 + 0.18 * roarEnv - armWave * 0.7, 0.12, -0.68 * roarEnv - 0.22, 1);
      applyBoneCharRotation(b.get('fore.front.L'), -0.95 + 0.25 * roarEnv, -0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.front.R'), -0.35 + 0.18 * roarEnv + armWave * 0.7, -0.12, 0.68 * roarEnv + 0.22, 1);
      applyBoneCharRotation(b.get('fore.front.R'), -0.95 + 0.25 * roarEnv, 0.2, 0, 1);

      applyBoneCharRotation(b.get('thigh.L'), -0.32, 0.18, -0.1, 1);
      applyBoneCharRotation(b.get('shin.L'), 0.5, 0, 0, 1);
      applyBoneCharRotation(b.get('thigh.R'), -0.24, -0.18, 0.1, 1);
      applyBoneCharRotation(b.get('shin.R'), 0.46, 0, 0, 1);

      curlMonsterClaws(b, [
        { tag: 'front.L', curl: 0.35 },
        { tag: 'front.R', curl: 0.35 },
        { tag: 'back.L', curl: 0.42 },
        { tag: 'back.R', curl: 0.42 },
      ]);
    } else if (cs.mode !== null && cs.mode.startsWith('u2_')) {
      dual.transformed.root.scale.setScalar(1.0);
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
    } else {
      dual.transformed.root.scale.setScalar(1.0);
      const useMonsterCombatProcedural =
        clip === 'idle' ||
        clip === 'punch' ||
        clip === 'heavy' ||
        clip === 'cast' ||
        clip === 'grab' ||
        clip === 'block' ||
        clip === 'dodge' ||
        clip === 'charge';

      if (useMonsterCombatProcedural) {
        applyMonsterCombatPose(mGlb, clip, clipTime, elapsed, state.fourArmComboStep, state.expression);
      } else {
        let glbClip = 'Idle';
        let loopOnce = false;
        let speed = 1.0;
        switch (clip) {
          case 'walk':
          case 'strafe_l':
          case 'strafe_r':
          case 'retreat':
            glbClip = 'Walk';
            speed = 1.1;
            break;
          case 'run':
            glbClip = 'Run';
            speed = 1.32;
            break;
          case 'jump':
            glbClip = 'Jump';
            loopOnce = true;
            break;
          case 'kick':
            glbClip = 'QuadPunch';
            loopOnce = true;
            speed = 1.45;
            break;
          case 'hit':
            glbClip = 'HitReaction';
            loopOnce = true;
            speed = 1.15;
            break;
          case 'knockdown':
            glbClip = clipTime > 0.85 ? 'GetUp' : 'Knockdown';
            loopOnce = true;
            break;
          case 'ko':
          case 'surrender':
            glbClip = 'Defeat';
            loopOnce = true;
            break;
          case 'victory':
            glbClip = 'Victory';
            loopOnce = true;
            break;
          default:
            glbClip = 'Idle';
            break;
        }
        dual.currentMonsterActionName = playGlbAction(
          mGlb.actions,
          dual.currentMonsterActionName,
          glbClip,
          0.12,
          loopOnce,
          speed,
        );
        mGlb.mixer.update(safeDt);

        // Enforce independent 4-arm predatory pumping during Walk / Run so upper arms never look frozen!
        if (clip === 'run' || clip === 'walk' || clip === 'strafe_l' || clip === 'strafe_r' || clip === 'retreat') {
          const pump = Math.sin(elapsed * (clip === 'run' ? 10.5 : 6.2));
          const b = mGlb.bones;
          addBoneCharRotation(b.get('spine'), clip === 'run' ? 0.16 : 0.06, 0, 0);
          addBoneCharRotation(b.get('upper.back.L'), -0.32 + pump * 0.28, 0.24, -0.14);
          addBoneCharRotation(b.get('upper.back.R'), -0.32 - pump * 0.28, -0.24, 0.14);
          addBoneCharRotation(b.get('fore.back.L'), -0.35, 0, 0);
          addBoneCharRotation(b.get('fore.back.R'), -0.35, 0, 0);
        }
      }
    }
  }

  return {
    shadowMult: showTransformed ? 1.55 : 1.08,
  };
}

// =============================================================================
// STORY MODE EXPLORATION ANIMATOR FOR PROFESSOR MALAKOR (UAL1 RETARGETED!)
// =============================================================================
export type MalakorStoryProceduralOverlay =
  | null
  | 'study'
  | 'read_book'
  | 'sleep'
  | 'eat'
  | 'phone'
  | 'teach'
  | 'stairs';

export interface MalakorStoryAnimInput {
  state: ExplorationAnimState;
  stateTime: number;
  dt: number;
  headLookYaw?: number;
  moveSpeedRatio?: number;
  formalWalk?: boolean;
  expression?: MalakorExpression;
  /** Optional direct UAL1 clip name (used by 3D Animation Lab to preview every verified Story clip directly) */
  overrideUalClip?: string | null;
  /** Optional direct procedural overlay for the 7 Story activities absent from UAL1_Standard.glb */
  overrideProceduralOverlay?: MalakorStoryProceduralOverlay;
}

/**
 * Animates Professor Malakor (`human.glb`) in Story Mode using verified retargeted clips from
 * `UAL1_Standard.glb` — NEVER combat stance!
 * Falls back cleanly to native `Idle`/`Walk`/`Run` if retargeting is disabled via safety switch.
 */
export function animateMalakorHumanStoryMode(
  dual: MalakorDualRig,
  input: MalakorStoryAnimInput,
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, input.dt));
  dual.human.root.visible = true;
  dual.transformed.root.visible = false;
  dual.domainMesh.visible = false;

  const hGlb = dual.humanGlb;
  if (!hGlb) return;

  // Hide combat energy blades & keep scars calm/unlit in school exploration
  for (const blade of dual.energyBlades) blade.visible = false;
  if (hGlb.scarMaterial) {
    hGlb.scarMaterial.emissive.set('#220408');
    hGlb.scarMaterial.emissiveIntensity = 0.04;
  }
  if (hGlb.irisMaterial) {
    hGlb.irisMaterial.emissive.set('#ef4444');
    hGlb.irisMaterial.emissiveIntensity = 0.28;
  }
  if (hGlb.faceMaterial) {
    hGlb.faceMaterial.emissiveIntensity = 0;
  }

  const useRetarget = nexusAnimationLibrary.isRetargetingEnabled() && nexusAnimationLibrary.isLoaded();
  const s = input.state;
  const formal = input.formalWalk ?? true;

  let desiredUal: string = 'Idle_Loop';
  let loopOnce = false;
  let speedScale = 1.0;
  let proceduralOverlay: MalakorStoryProceduralOverlay = null;

  if (input.overrideUalClip) {
    desiredUal = input.overrideUalClip;
    loopOnce =
      desiredUal === 'Sitting_Enter' ||
      desiredUal === 'Sitting_Exit' ||
      desiredUal === 'Interact' ||
      desiredUal === 'PickUp_Table' ||
      desiredUal === 'Jump_Start' ||
      desiredUal === 'Jump_Land';
    proceduralOverlay = input.overrideProceduralOverlay ?? null;
  } else {
    switch (s) {
      case 'IdleRelaxed':
        desiredUal = 'Idle_Loop';
        break;
      case 'Talk':
      case 'Greet':
        desiredUal = 'Idle_Talking_Loop';
        break;
      case 'Walk':
      case 'TurnLeft':
      case 'TurnRight':
        desiredUal = formal ? 'Walk_Formal_Loop' : 'Walk_Loop';
        speedScale = Math.max(0.75, input.moveSpeedRatio ?? 1.0);
        break;
      case 'Run':
        desiredUal = 'Jog_Fwd_Loop';
        speedScale = 1.05;
        break;
      case 'Sprint':
        desiredUal = 'Sprint_Loop';
        speedScale = 1.1;
        break;
      case 'SitDown':
        desiredUal = 'Sitting_Enter';
        loopOnce = true;
        break;
      case 'Sitting':
        desiredUal = 'Sitting_Idle_Loop';
        break;
      case 'StandUp':
      case 'WakeUp':
        desiredUal = 'Sitting_Exit';
        loopOnce = true;
        break;
      case 'Interact':
      case 'OpenDoor':
        desiredUal = 'Interact';
        loopOnce = true;
        break;
      case 'PickUpObject':
        desiredUal = 'PickUp_Table';
        loopOnce = true;
        break;
      case 'Study':
      case 'UseComputer':
        desiredUal = 'Sitting_Idle_Loop';
        proceduralOverlay = 'study';
        break;
      case 'ReadBook':
        desiredUal = 'Idle_Loop';
        proceduralOverlay = 'read_book';
        break;
      case 'Eat':
      case 'Drink':
        desiredUal = 'Sitting_Idle_Loop';
        proceduralOverlay = 'eat';
        break;
      case 'Sleep':
        desiredUal = 'Sitting_Idle_Loop';
        proceduralOverlay = 'sleep';
        break;
      case 'UsePhone':
        desiredUal = 'Idle_Loop';
        proceduralOverlay = 'phone';
        break;
      case 'ClimbStairs':
      case 'DescendStairs':
        desiredUal = 'Walk_Loop';
        proceduralOverlay = 'stairs';
        break;
      case 'Train':
        desiredUal = 'Jog_Fwd_Loop';
        break;
      default:
        desiredUal = 'Idle_Loop';
        break;
    }
    if (input.overrideProceduralOverlay) {
      proceduralOverlay = input.overrideProceduralOverlay;
    }
  }

  let played = false;
  if (useRetarget) {
    const act = hGlb.ensureRetargetedAction(desiredUal);
    if (act) {
      played = playHumanUnifiedAction(
        dual,
        hGlb,
        `story_ual:${desiredUal}`,
        act,
        0.18,
        loopOnce,
        speedScale,
      );
    }
  }
  if (!played) {
    const fallbackNative =
      s === 'Sprint' ? 'Sprint' : s === 'Run' ? 'Run' : s === 'Walk' ? 'Walk' : 'Idle';
    playHumanUnifiedAction(
      dual,
      hGlb,
      `story_native:${fallbackNative}`,
      hGlb.actions.get(fallbackNative),
      0.16,
      false,
      speedScale,
    );
  }

  hGlb.mixer.update(safeDt);

  // Subtle head-look toward nearby students/turn direction
  if (input.headLookYaw && Math.abs(input.headLookYaw) > 0.01) {
    addBoneCharRotation(hGlb.bones.get('Neck'), 0, input.headLookYaw * 0.35, 0);
    addBoneCharRotation(hGlb.bones.get('Head'), 0, input.headLookYaw * 0.65, 0);
  }

  // Dedicated procedural overlays for pending Story activities absent from UAL1_Standard.glb
  const t = input.stateTime;
  if (proceduralOverlay === 'study') {
    addBoneCharRotation(hGlb.bones.get('Chest'), 0.2, 0, 0);
    addBoneCharRotation(hGlb.bones.get('Head'), 0.24, Math.sin(t * 0.8) * 0.08, 0);
    addBoneCharRotation(hGlb.bones.get('Forearm.R'), -0.25, Math.sin(t * 4.5) * 0.08, 0);
  } else if (proceduralOverlay === 'read_book') {
    addBoneCharRotation(hGlb.bones.get('Head'), 0.26, Math.sin(t * 0.6) * 0.06, 0);
    applyBoneCharRotation(hGlb.bones.get('UpperArm.L'), -0.52, 0.25, -0.15, 0.8);
    applyBoneCharRotation(hGlb.bones.get('Forearm.L'), -0.95, 0.25, 0, 0.8);
    applyBoneCharRotation(hGlb.bones.get('UpperArm.R'), -0.52, -0.25, 0.15, 0.8);
    applyBoneCharRotation(hGlb.bones.get('Forearm.R'), -0.95, -0.25, 0, 0.8);
  } else if (proceduralOverlay === 'phone') {
    addBoneCharRotation(hGlb.bones.get('Head'), 0.28, -0.08, 0);
    applyBoneCharRotation(hGlb.bones.get('UpperArm.R'), -0.45, -0.15, 0.18, 0.85);
    applyBoneCharRotation(hGlb.bones.get('Forearm.R'), -1.15, -0.2, 0, 0.85);
  } else if (proceduralOverlay === 'eat') {
    const scoop = Math.max(0, Math.sin(t * 2.1));
    addBoneCharRotation(hGlb.bones.get('Head'), 0.12 + scoop * 0.08, 0, 0);
    applyBoneCharRotation(hGlb.bones.get('UpperArm.R'), -0.42 - scoop * 0.35, -0.12, 0.12, 0.8);
    applyBoneCharRotation(hGlb.bones.get('Forearm.R'), -0.85 - scoop * 0.45, -0.15, 0, 0.8);
  } else if (proceduralOverlay === 'sleep') {
    applyBoneCharRotation(hGlb.bones.get('Spine'), 0.14, 0, 0, 0.85);
    applyBoneCharRotation(hGlb.bones.get('Head'), 0.35 + Math.sin(t * 1.1) * 0.03, 0.12, 0.14, 0.85);
  } else if (proceduralOverlay === 'teach') {
    const gest = Math.sin(t * 2.4);
    addBoneCharRotation(hGlb.bones.get('UpperArm.R'), -0.35 + gest * 0.14, -0.12, 0.15);
    addBoneCharRotation(hGlb.bones.get('Forearm.R'), -0.45 + gest * 0.12, 0, 0);
  } else if (proceduralOverlay === 'stairs') {
    addBoneCharRotation(hGlb.bones.get('Spine'), s === 'ClimbStairs' ? 0.14 : -0.06, 0, 0);
  }

  // Gentle coat sway
  const walkAmt = s === 'Walk' || s === 'Run' || s === 'Sprint' ? 1 : 0.25;
  const sway = Math.sin(t * (s === 'Sprint' ? 9 : 4.2)) * 0.08 * walkAmt;
  applyBoneCharRotation(hGlb.bones.get('CoatBack'), 0.05 + 0.08 * walkAmt, 0, sway, 0.55);

  // Enforce exact original GLB Head & Neck scale and rest position (ZERO distortion!)
  const headInfoStory = hGlb.bones.get('Head');
  if (headInfoStory) {
    headInfoStory.bone.scale.copy(headInfoStory.restScale);
    headInfoStory.bone.position.copy(headInfoStory.restPos);
  }
  const neckInfoStory = hGlb.bones.get('Neck');
  if (neckInfoStory) {
    neckInfoStory.bone.scale.copy(neckInfoStory.restScale);
    neckInfoStory.bone.position.copy(neckInfoStory.restPos);
  }

  // Natural blinking & calm Professor expression
  dual.blinkTimer -= safeDt;
  let blinkWeight = 0;
  if (dual.blinkTimer <= 0) {
    const bp = -dual.blinkTimer / 0.16;
    if (bp < 1) blinkWeight = Math.sin(bp * Math.PI);
    else dual.blinkTimer = 3.0 + Math.random() * 2.5;
  }
  const storyExpr: MalakorExpression =
    input.expression ?? (s === 'Talk' || s === 'Greet' ? 'confiante' : 'serio');
  const morphs = resolveHumanMorphTargets(storyExpr, 'idle', null, blinkWeight);
  if (proceduralOverlay === 'sleep') {
    morphs.Blinking = 0.95;
    morphs.Serious = 0.1;
  }
  applyHumanMorphTargets(dual, hGlb, morphs, safeDt);
}

// =============================================================================
// 4-ARM MONSTER MALAKOR DEDICATED ANIMATION SUITE (12 INDEPENDENT MOVES!)
// =============================================================================
export type MonsterFourArmAnimId =
  | 'monster_idle'
  | 'monster_sprint'
  | 'monster_punch_bl'
  | 'monster_punch_br'
  | 'monster_punch_fl'
  | 'monster_punch_fr'
  | 'monster_quad_combo'
  | 'monster_grab_leg'
  | 'monster_grab_head'
  | 'monster_lift'
  | 'monster_throw'
  | 'monster_kneel'
  | 'monster_rise_slow'
  | 'monster_roar'
  | 'monster_pant_smoke';

export interface MonsterShowcaseResult {
  emitMouthSmoke: boolean;
  smokeIntensity: number;
}

/**
 * Drives ALL 12 exclusive 4-arm Monster Malakor animations independently on
 * `upper.back.L`, `upper.back.R`, `upper.front.L`, `upper.front.R` (NEVER applies 2-arm UAL1 clips!).
 */
export function animateMalakorMonsterShowcase(
  dual: MalakorDualRig,
  animId: MonsterFourArmAnimId,
  animTime: number,
  elapsed: number,
  dt: number,
  expression: MalakorExpression = 'furia',
): MonsterShowcaseResult {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  dual.human.root.visible = false;
  dual.transformed.root.visible = true;
  dual.transformed.root.scale.setScalar(1.0);

  const mGlb = dual.monsterGlb;
  if (!mGlb) return { emitMouthSmoke: false, smokeIntensity: 0 };

  const b = mGlb.bones;

  // Keep glowing crimson marks & red eyes vivid
  const glowPulse = 0.85 + Math.sin(elapsed * 6.0) * 0.15;
  if (mGlb.marksMaterial) {
    mGlb.marksMaterial.emissive.set('#ef4444');
    mGlb.marksMaterial.emissiveIntensity = 1.65 * glowPulse;
  }
  if (mGlb.eyesMaterial) {
    mGlb.eyesMaterial.emissive.set('#ff1a35');
    mGlb.eyesMaterial.emissiveIntensity = 2.45 * glowPulse;
  }

  switch (animId) {
    case 'monster_idle':
      applyMonsterCombatPose(mGlb, 'idle', animTime, elapsed, 0, expression);
      return { emitMouthSmoke: false, smokeIntensity: 0 };

    case 'monster_sprint': {
      dual.currentMonsterActionName = playGlbAction(
        mGlb.actions,
        dual.currentMonsterActionName,
        'Run',
        0.1,
        false,
        1.55,
      );
      mGlb.mixer.update(safeDt);
      // Aggressive forward hunch + independent 4-arm sprint pumping
      const pump = Math.sin(animTime * 11.5);
      addBoneCharRotation(b.get('spine'), 0.24, 0, 0);
      addBoneCharRotation(b.get('head'), -0.18, 0, 0);
      addBoneCharRotation(b.get('jaw'), 0.24 + Math.max(0, pump) * 0.1, 0, 0);
      addBoneCharRotation(b.get('upper.back.L'), -0.25 + pump * 0.35, 0.2, 0);
      addBoneCharRotation(b.get('upper.back.R'), -0.25 - pump * 0.35, -0.2, 0);
      return { emitMouthSmoke: true, smokeIntensity: 0.45 };
    }

    case 'monster_punch_bl':
      applyMonsterCombatPose(mGlb, 'punch', animTime % 0.48, elapsed, 0, expression);
      return { emitMouthSmoke: false, smokeIntensity: 0 };
    case 'monster_punch_br':
      applyMonsterCombatPose(mGlb, 'punch', animTime % 0.48, elapsed, 1, expression);
      return { emitMouthSmoke: false, smokeIntensity: 0 };
    case 'monster_punch_fl':
      applyMonsterCombatPose(mGlb, 'punch', animTime % 0.48, elapsed, 2, expression);
      return { emitMouthSmoke: false, smokeIntensity: 0 };
    case 'monster_punch_fr':
      applyMonsterCombatPose(mGlb, 'punch', animTime % 0.48, elapsed, 3, expression);
      return { emitMouthSmoke: false, smokeIntensity: 0 };

    case 'monster_quad_combo': {
      const stepDur = 0.42;
      const stepIdx = Math.floor(animTime / stepDur) % 4;
      const localT = animTime % stepDur;
      applyMonsterCombatPose(mGlb, 'punch', localT, elapsed, stepIdx, 'furia');
      return { emitMouthSmoke: true, smokeIntensity: 0.35 };
    }

    case 'monster_grab_leg': {
      const cycleDur = 1.1;
      const slamIdx = Math.floor(animTime / cycleDur);
      const arc = (animTime % cycleDur) / cycleDur;
      const cs: MalakorCinematicState = {
        ...dual.cinematic,
        mode: 'u2_leg_slam',
        phaseTime: animTime,
        phaseProgress: arc,
        slamSide: slamIdx % 2 === 0 ? -1 : 1,
        slamArc: arc,
      };
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
      return { emitMouthSmoke: true, smokeIntensity: 0.4 };
    }

    case 'monster_grab_head': {
      const cs: MalakorCinematicState = {
        ...dual.cinematic,
        mode: 'u2_head_grab',
        phaseTime: animTime,
        phaseProgress: Math.min(1, animTime / 1.6),
      };
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
      return { emitMouthSmoke: true, smokeIntensity: 0.3 };
    }

    case 'monster_lift': {
      // Exclusive 4-arm overhead lift: both upper arms hoist opponent sky-high while lower arms brace!
      resetBonesToRest(b, MONSTER_KEY_BONES);
      const lift = clamp01(Math.sin(Math.min(1, (animTime % 2.4) / 1.4) * Math.PI * 0.5));
      const pelvisInfo = b.get('pelvis');
      if (pelvisInfo) {
        pelvisInfo.bone.position.y = (pelvisInfo.restPos.y ?? 0.96) - 0.1 * (1 - lift);
        applyBoneCharRotation(pelvisInfo, 0, 0, 0, 1);
      }
      applyBoneCharRotation(b.get('spine'), THREE.MathUtils.lerp(0.28, -0.14, lift), 0, 0, 1);
      applyBoneCharRotation(b.get('chest'), THREE.MathUtils.lerp(0.18, -0.1, lift), 0, 0, 1);
      applyBoneCharRotation(b.get('head'), THREE.MathUtils.lerp(0.1, -0.28, lift), 0, 0, 1);
      applyBoneCharRotation(b.get('jaw'), 0.25 + lift * 0.28, 0, 0, 1);
      applyBoneCharRotation(b.get('brow.L'), 0.1, 0, -0.28, 1);
      applyBoneCharRotation(b.get('brow.R'), 0.1, 0, 0.28, 1);

      // Both upper arms hoist high overhead
      applyBoneCharRotation(b.get('upper.back.L'), THREE.MathUtils.lerp(-0.9, -2.55, lift), 0.72, -0.22, 1);
      applyBoneCharRotation(b.get('fore.back.L'), THREE.MathUtils.lerp(-0.9, -0.35, lift), 0.15, 0, 1);
      applyBoneCharRotation(b.get('upper.back.R'), THREE.MathUtils.lerp(-0.9, -2.55, lift), -0.72, 0.22, 1);
      applyBoneCharRotation(b.get('fore.back.R'), THREE.MathUtils.lerp(-0.9, -0.35, lift), -0.15, 0, 1);

      // Lower arms brace wide for counterbalance
      applyBoneCharRotation(b.get('upper.front.L'), -0.42, 0.28, -0.4, 1);
      applyBoneCharRotation(b.get('fore.front.L'), -1.1, -0.2, 0, 1);
      applyBoneCharRotation(b.get('upper.front.R'), -0.42, -0.28, 0.4, 1);
      applyBoneCharRotation(b.get('fore.front.R'), -1.1, 0.2, 0, 1);

      applyBoneCharRotation(b.get('thigh.L'), -0.32, 0.18, -0.1, 1);
      applyBoneCharRotation(b.get('shin.L'), 0.48, 0, 0, 1);
      applyBoneCharRotation(b.get('thigh.R'), -0.32, -0.18, 0.1, 1);
      applyBoneCharRotation(b.get('shin.R'), 0.48, 0, 0, 1);

      curlMonsterClaws(b, [
        { tag: 'back.L', curl: 0.78 },
        { tag: 'back.R', curl: 0.78 },
        { tag: 'front.L', curl: 0.92 },
        { tag: 'front.R', curl: 0.92 },
      ]);
      return { emitMouthSmoke: true, smokeIntensity: 0.5 };
    }

    case 'monster_throw': {
      const cs: MalakorCinematicState = {
        ...dual.cinematic,
        mode: 'u2_final_throw',
        phaseTime: animTime,
        phaseProgress: (animTime % 2.1) / 2.1,
      };
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
      return { emitMouthSmoke: true, smokeIntensity: 0.55 };
    }

    case 'monster_kneel': {
      const cs: MalakorCinematicState = {
        ...dual.cinematic,
        mode: 'u2_kneel_breathe',
        phaseTime: animTime,
        phaseProgress: 0.5,
        breathIntensity: 1.0,
      };
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
      return { emitMouthSmoke: true, smokeIntensity: 0.95 };
    }

    case 'monster_rise_slow': {
      const cs: MalakorCinematicState = {
        ...dual.cinematic,
        mode: 'u2_glare_rise',
        phaseTime: animTime,
        phaseProgress: Math.min(1, (animTime % 3.8) / 3.4),
        breathIntensity: 0.9,
      };
      applyMonsterUltimate2Pose(dual, mGlb, cs, elapsed, safeDt);
      return { emitMouthSmoke: true, smokeIntensity: 0.8 };
    }

    case 'monster_roar': {
      dual.currentMonsterActionName = playGlbAction(
        mGlb.actions,
        dual.currentMonsterActionName,
        'Roar',
        0.14,
        false,
        0.95,
      );
      mGlb.mixer.update(safeDt);
      addBoneCharRotation(b.get('jaw'), 0.52, 0, 0);
      addBoneCharRotation(b.get('brow.L'), 0.14, 0, -0.35);
      addBoneCharRotation(b.get('brow.R'), 0.14, 0, 0.35);
      return { emitMouthSmoke: true, smokeIntensity: 1.0 };
    }

    case 'monster_pant_smoke': {
      // Heavy panting stance with exaggerated chest heave, jaw exhaling hot dark-red smoke!
      applyMonsterCombatPose(mGlb, 'idle', animTime, elapsed, 0, 'furia');
      const exhale = Math.sin(animTime * 3.1);
      const heave = exhale * 0.09;
      addBoneCharRotation(b.get('spine'), 0.1 + heave * 0.6, 0, 0);
      addBoneCharRotation(b.get('chest'), 0.08 + heave * 1.1, 0, 0);
      addBoneCharRotation(b.get('head'), -0.04 - heave * 0.5, 0, 0);
      addBoneCharRotation(b.get('jaw'), 0.16 + Math.max(0, exhale) * 0.28, 0, 0);
      return { emitMouthSmoke: exhale > -0.15, smokeIntensity: 0.6 + Math.max(0, exhale) * 0.5 };
    }
  }
}

// Keep unused scratch vectors cleanly exported/internal without TS warnings
void _vA;
void _vB;
