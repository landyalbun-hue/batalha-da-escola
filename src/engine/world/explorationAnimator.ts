import * as THREE from 'three';
import type { ArticulatedCharacterRig } from '../characterMesh';
import { animateMalakorHumanStoryMode } from '../malakorRig';

/**
 * All 25 dedicated Story Mode exploration animation states (completely decoupled from VS Combat!).
 */
export type ExplorationAnimState =
  | 'IdleRelaxed'
  | 'Walk'
  | 'Run'
  | 'Sprint'
  | 'TurnLeft'
  | 'TurnRight'
  | 'SitDown'
  | 'Sitting'
  | 'StandUp'
  | 'Study'
  | 'ReadBook'
  | 'Sleep'
  | 'WakeUp'
  | 'Talk'
  | 'Eat'
  | 'Drink'
  | 'UsePhone'
  | 'OpenDoor'
  | 'PickUpObject'
  | 'UseComputer'
  | 'ClimbStairs'
  | 'DescendStairs'
  | 'Greet'
  | 'Train'
  | 'Interact';

export interface ExplorationAnimContext {
  state: ExplorationAnimState;
  stateTime: number;
  /** Optional head-look yaw offset relative to character facing (-0.6 .. +0.6 rad) */
  headLookYaw?: number;
  /** Optional head pitch (-0.35 .. +0.35 rad) */
  headLookPitch?: number;
  /** Normalized movement speed 0..1 */
  moveSpeedRatio?: number;
  /** Optional vertical velocity when jumping or climbing */
  verticalOffset?: number;
  /** Exact chair/bench cushion height above floor (m) for flush seated pelvis alignment */
  seatHeight?: number;
  /** True while player is carrying Morkai's small Kaiju in their arms */
  carryingPet?: boolean;
  /** Smooth blend alpha factor (dt * speed) */
  dt: number;
}

/**
 * Optional AnimationMixer binding for GLB characters that ship real verified skeletal animation clips.
 * Only binds clip names that ACTUALLY exist on the loaded GLB — never invents fake clip names.
 */
export interface VerifiedGlbClipBinder {
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  activeClipName: string | null;
}

export function createVerifiedGlbClipBinder(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
): VerifiedGlbClipBinder {
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of clips) {
    if (clip && clip.name) {
      actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
    }
  }
  return { mixer, actions, activeClipName: null };
}

/**
 * Maps an ExplorationAnimState to an existing verified GLB clip ONLY if that clip truly exists.
 */
function findMatchingGlbAction(
  binder: VerifiedGlbClipBinder,
  state: ExplorationAnimState,
): { name: string; action: THREE.AnimationAction } | null {
  const candidates: string[] =
    state === 'Sprint'
      ? ['sprint', 'run', 'walk', 'idle']
      : state === 'Run'
      ? ['run', 'sprint', 'walk', 'idle']
      : state === 'Walk' || state === 'ClimbStairs' || state === 'DescendStairs'
      ? ['walk', 'idle']
      : ['idle', 'idle_relaxed', 'breathing'];

  for (const cand of candidates) {
    const act = binder.actions.get(cand);
    if (act) return { name: cand, action: act };
  }
  return null;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

/**
 * Dedicated Story Mode Exploration Animator (Nexus World 2.0).
 *
 * CRITICAL POSTURE GUARANTEE:
 * - Completely separate from `animateCharacterRig` (VS Combat).
 * - Characters in Story Mode stand with arms naturally relaxed by their sides (NO raised combat fists!).
 * - Smooth natural opposite arm/leg swing when walking, athletic lean when running/sprinting.
 * - Full support for all 25 exploration & object-interaction states (sitting, sleeping, studying,
 *   reading, talking, eating, drinking, phone, opening doors, picking up, computer, stairs, greeting, training).
 * - Keeps feet grounded cleanly on the floor and smoothly blends transitions via exponential damping.
 */
export function applyExplorationPose(
  rig: ArticulatedCharacterRig,
  ctx: ExplorationAnimContext,
  glbBinder?: VerifiedGlbClipBinder | null,
): void {
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
  const t = ctx.stateTime;
  const state = ctx.state;
  const blend = 11.5;

  // Hide combat-only VFX overlays during peaceful Story Mode exploration
  if (rig.auraRing) rig.auraRing.visible = false;
  if (rig.shieldDome) rig.shieldDome.visible = false;

  // Professor Malakor (real human.glb + Nexus Animation System 2.0 UAL1 retargeted clips — NEVER combat posture!)
  if (rig.malakorRig) {
    rig.pelvis.visible = false;
    animateMalakorHumanStoryMode(rig.malakorRig, {
      state,
      stateTime: t,
      dt,
      headLookYaw: ctx.headLookYaw,
      moveSpeedRatio: ctx.moveSpeedRatio,
      formalWalk: true,
    });
    return;
  }

  // If a real GLB AnimationMixer is bound and has a matching verified clip, crossfade smoothly
  if (glbBinder && glbBinder.actions.size > 0) {
    const match = findMatchingGlbAction(glbBinder, state);
    if (match) {
      if (glbBinder.activeClipName !== match.name) {
        const prev = glbBinder.activeClipName
          ? glbBinder.actions.get(glbBinder.activeClipName)
          : null;
        match.action.reset().setEffectiveWeight(1).play();
        if (prev && prev !== match.action) {
          prev.crossFadeTo(match.action, 0.22, false);
        }
        glbBinder.activeClipName = match.name;
      }
      glbBinder.mixer.update(dt);
    }
  }

  // Target joint angles (all angles start from a natural relaxed human standing posture!)
  let pelvisY = rig.basePelvisY;
  let pelvisRotX = 0;
  let pelvisRotY = 0;
  let pelvisRotZ = 0;

  let torsoRotX = 0.02;
  let torsoRotY = 0;
  let torsoRotZ = 0;

  let headRotX = ctx.headLookPitch ?? 0;
  let headRotY = THREE.MathUtils.clamp(ctx.headLookYaw ?? 0, -0.62, 0.62);
  let headRotZ = 0;

  // Natural relaxed arms hanging down at sides (NO combat guard!)
  let lShX = 0.04;
  let lShY = 0;
  let lShZ = 0.11;
  let lElbX = -0.14;

  let rShX = 0.04;
  let rShY = 0;
  let rShZ = -0.11;
  let rElbX = -0.14;

  let lHipX = 0;
  let lHipZ = 0.03;
  let lKneeX = 0.04;

  let rHipX = 0;
  let rHipZ = -0.03;
  let rKneeX = 0.04;

  switch (state) {
    case 'IdleRelaxed': {
      const breath = Math.sin(t * 2.1);
      const sway = Math.sin(t * 0.95) * 0.018;
      pelvisY = rig.basePelvisY + breath * 0.008;
      torsoRotX = 0.02 + breath * 0.015;
      torsoRotZ = sway;
      // Subtle natural breathing in shoulders, arms relaxed downward
      lShX = 0.04 + breath * 0.015;
      rShX = 0.04 - breath * 0.012;
      lShZ = 0.1 + breath * 0.012;
      rShZ = -0.1 - breath * 0.012;
      lElbX = -0.13;
      rElbX = -0.13;
      headRotX += Math.sin(t * 1.1) * 0.02;
      break;
    }

    case 'Walk': {
      const cycle = t * 6.8;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      const stride = 0.44 * Math.max(0.55, ctx.moveSpeedRatio ?? 1);
      pelvisY = rig.basePelvisY + Math.abs(s) * 0.035 - 0.012;
      pelvisRotY = s * 0.07;
      torsoRotX = 0.06;
      torsoRotY = -s * 0.08;
      torsoRotZ = c * 0.025;

      // Opposite arm-to-leg natural relaxed swing
      lHipX = s * stride;
      rHipX = -s * stride;
      lKneeX = Math.max(0.04, -c * 0.48 + 0.14);
      rKneeX = Math.max(0.04, c * 0.48 + 0.14);

      lShX = -s * stride * 0.72 + 0.03;
      rShX = s * stride * 0.72 + 0.03;
      lShZ = 0.09;
      rShZ = -0.09;
      lElbX = -0.18 - Math.max(0, -s) * 0.24;
      rElbX = -0.18 - Math.max(0, s) * 0.24;
      break;
    }

    case 'Run':
    case 'Sprint': {
      const isSprint = state === 'Sprint';
      const freq = isSprint ? 12.2 : 9.8;
      const cycle = t * freq;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      const legAmp = isSprint ? 0.88 : 0.68;
      const armAmp = isSprint ? 0.85 : 0.65;

      pelvisY = rig.basePelvisY + Math.abs(s) * 0.065 - 0.04;
      pelvisRotY = s * 0.11;
      torsoRotX = isSprint ? 0.26 : 0.17;
      torsoRotY = -s * 0.14;
      headRotX += isSprint ? -0.16 : -0.1;

      lHipX = s * legAmp;
      rHipX = -s * legAmp;
      lKneeX = Math.max(0.08, -c * (isSprint ? 1.05 : 0.82) + 0.34);
      rKneeX = Math.max(0.08, c * (isSprint ? 1.05 : 0.82) + 0.34);

      lShX = -s * armAmp + 0.06;
      rShX = s * armAmp + 0.06;
      lShZ = 0.12;
      rShZ = -0.12;
      lElbX = isSprint ? -1.18 : -0.92;
      rElbX = isSprint ? -1.18 : -0.92;
      break;
    }

    case 'TurnLeft':
    case 'TurnRight': {
      const dir = state === 'TurnLeft' ? 1 : -1;
      const step = Math.sin(t * 7.5);
      pelvisY = rig.basePelvisY + Math.abs(step) * 0.02;
      torsoRotY = dir * 0.22;
      headRotY = dir * 0.36;
      lHipX = step * 0.18;
      rHipX = -step * 0.18;
      lKneeX = Math.max(0.05, Math.abs(step) * 0.22);
      rKneeX = Math.max(0.05, Math.abs(step) * 0.22);
      lShX = 0.05 - step * 0.12;
      rShX = 0.05 + step * 0.12;
      break;
    }

    case 'SitDown': {
      const p = Math.min(1, t / 0.45);
      const ease = p * p * (3 - 2 * p);
      const seatedPelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      pelvisY = THREE.MathUtils.lerp(rig.basePelvisY, seatedPelvisY, ease);
      torsoRotX = THREE.MathUtils.lerp(0.16, 0.04, ease);
      lHipX = -1.46 * ease;
      rHipX = -1.46 * ease;
      lKneeX = 1.44 * ease;
      rKneeX = 1.44 * ease;
      lShX = -0.35 * ease;
      rShX = -0.35 * ease;
      lElbX = -0.58 * ease;
      rElbX = -0.58 * ease;
      break;
    }

    case 'Sitting': {
      const breath = Math.sin(t * 1.9);
      const seatedPelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      pelvisY = seatedPelvisY + breath * 0.004;
      torsoRotX = 0.03 + breath * 0.015;
      lHipX = -1.48;
      rHipX = -1.48;
      lKneeX = 1.45;
      rKneeX = 1.45;
      lHipZ = 0.07;
      rHipZ = -0.07;
      // Hands resting casually on lap/knees
      lShX = -0.38;
      rShX = -0.38;
      lShZ = 0.14;
      rShZ = -0.14;
      lElbX = -0.62;
      rElbX = -0.62;
      headRotY += Math.sin(t * 0.65) * 0.12;
      break;
    }

    case 'StandUp': {
      const p = Math.min(1, t / 0.42);
      const ease = 1 - p * p * (3 - 2 * p);
      const seatedPelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      pelvisY = THREE.MathUtils.lerp(rig.basePelvisY, seatedPelvisY, ease);
      torsoRotX = 0.18 * Math.sin(p * Math.PI);
      lHipX = -1.46 * ease;
      rHipX = -1.46 * ease;
      lKneeX = 1.44 * ease;
      rKneeX = 1.44 * ease;
      lShX = -0.25 * ease;
      rShX = -0.25 * ease;
      lElbX = -0.4 * ease;
      rElbX = -0.4 * ease;
      break;
    }

    case 'Study': {
      const write = Math.sin(t * 5.2);
      const seatedPelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      pelvisY = seatedPelvisY;
      torsoRotX = 0.22;
      headRotX = 0.26;
      lHipX = -1.46;
      rHipX = -1.46;
      lKneeX = 1.44;
      rKneeX = 1.44;
      // Left hand stabilizes notebook, right hand writes gently
      lShX = -0.68;
      lShZ = 0.16;
      lElbX = -0.82;
      rShX = -0.74 + write * 0.05;
      rShY = 0.12 + write * 0.06;
      rShZ = -0.14;
      rElbX = -0.92 + Math.cos(t * 5.2) * 0.06;
      break;
    }

    case 'ReadBook': {
      const pageTurn = Math.sin(t * 1.4) > 0.92 ? 0.12 : 0;
      pelvisY = rig.basePelvisY + Math.sin(t * 1.8) * 0.008;
      torsoRotX = 0.06;
      headRotX = 0.26;
      // Both forearms lifted naturally holding a book in front of chest
      lShX = -0.58;
      lShY = -0.22;
      lShZ = 0.08;
      lElbX = -1.05;
      rShX = -0.58 - pageTurn;
      rShY = 0.22;
      rShZ = -0.08;
      rElbX = -1.05 - pageTurn;
      break;
    }

    case 'Sleep': {
      const slowBreath = Math.sin(t * 1.15);
      pelvisY = rig.basePelvisY - 0.48;
      pelvisRotX = -Math.PI / 2;
      torsoRotX = slowBreath * 0.02;
      headRotZ = 0.16;
      lShX = 0.08;
      rShX = 0.08;
      lShZ = 0.18;
      rShZ = -0.18;
      lElbX = -0.28;
      rElbX = -0.28;
      lKneeX = 0.12;
      rKneeX = 0.18;
      break;
    }

    case 'WakeUp': {
      const p = Math.min(1, t / 0.85);
      const ease = p * p * (3 - 2 * p);
      pelvisY = THREE.MathUtils.lerp(rig.basePelvisY - 0.48, rig.basePelvisY, ease);
      pelvisRotX = THREE.MathUtils.lerp(-Math.PI / 2, 0, ease);
      // Morning stretch arms briefly
      const stretch = Math.sin(p * Math.PI);
      lShX = -1.25 * stretch;
      rShX = -1.25 * stretch;
      lShZ = 0.35 * stretch + 0.1;
      rShZ = -0.35 * stretch - 0.1;
      lElbX = -0.35 * stretch - 0.12;
      rElbX = -0.35 * stretch - 0.12;
      break;
    }

    case 'Talk': {
      const gesture = Math.sin(t * 3.8);
      const nod = Math.sin(t * 2.5) * 0.08;
      pelvisY = rig.basePelvisY + Math.sin(t * 2.0) * 0.008;
      torsoRotY = Math.sin(t * 1.4) * 0.07;
      headRotX += nod;
      lShX = -0.22 + Math.max(0, gesture) * 0.18;
      lShZ = 0.14;
      lElbX = -0.68 - Math.max(0, gesture) * 0.28;
      rShX = -0.26 + Math.max(0, -gesture) * 0.22;
      rShZ = -0.14;
      rElbX = -0.74 - Math.max(0, -gesture) * 0.32;
      break;
    }

    case 'Eat': {
      const bite = Math.sin(t * 3.2);
      const lift = Math.max(0, bite);
      pelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      torsoRotX = 0.14;
      headRotX = 0.14 + lift * 0.08;
      lHipX = -1.46;
      rHipX = -1.46;
      lKneeX = 1.44;
      rKneeX = 1.44;
      lShX = -0.5;
      lElbX = -0.78;
      rShX = -0.55 - lift * 0.58;
      rShY = 0.22 * lift;
      rElbX = -0.82 - lift * 0.85;
      break;
    }

    case 'Drink': {
      const sip = 0.5 + 0.5 * Math.sin(t * 2.4 - 0.6);
      pelvisY = rig.basePelvisY;
      headRotX = -0.14 * sip;
      lShX = 0.05;
      lElbX = -0.15;
      rShX = -0.42 - sip * 0.78;
      rShY = 0.16 * sip;
      rShZ = -0.12;
      rElbX = -0.65 - sip * 1.05;
      break;
    }

    case 'UsePhone': {
      const scroll = Math.sin(t * 4.5) * 0.04;
      pelvisY = rig.basePelvisY;
      torsoRotX = 0.05;
      headRotX = 0.32;
      lShX = 0.04;
      lElbX = -0.16;
      rShX = -0.68 + scroll;
      rShY = 0.24;
      rShZ = -0.06;
      rElbX = -1.24;
      break;
    }

    case 'OpenDoor': {
      const p = Math.min(1, t / 0.55);
      const reach = Math.sin(p * Math.PI);
      torsoRotY = -0.16 * reach;
      rShX = -0.95 * reach;
      rShY = -0.25 * reach;
      rElbX = -0.38 * reach - 0.14;
      break;
    }

    case 'PickUpObject': {
      const p = Math.min(1, t / 0.65);
      const bend = Math.sin(p * Math.PI);
      pelvisY = rig.basePelvisY - 0.26 * bend;
      torsoRotX = 0.72 * bend;
      lHipX = -0.55 * bend;
      rHipX = -0.45 * bend;
      lKneeX = 0.82 * bend;
      rKneeX = 0.72 * bend;
      rShX = -1.15 * bend;
      rElbX = -0.22;
      break;
    }

    case 'UseComputer': {
      const typeL = Math.sin(t * 9.5) * 0.06;
      const typeR = Math.cos(t * 9.5) * 0.06;
      pelvisY = Math.max(0.32, (ctx.seatHeight ?? 0.45) + 0.06);
      torsoRotX = 0.12;
      headRotX = 0.08;
      lHipX = -1.46;
      rHipX = -1.46;
      lKneeX = 1.44;
      rKneeX = 1.44;
      lShX = -0.78 + typeL;
      lShY = -0.14;
      lElbX = -0.96 - typeL;
      rShX = -0.78 + typeR;
      rShY = 0.14;
      rElbX = -0.96 - typeR;
      break;
    }

    case 'ClimbStairs':
    case 'DescendStairs': {
      const isUp = state === 'ClimbStairs';
      const cycle = t * 6.4;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      pelvisY = rig.basePelvisY + Math.abs(s) * 0.05;
      torsoRotX = isUp ? 0.18 : -0.05;
      lHipX = s * (isUp ? 0.65 : 0.42) - (isUp ? 0.18 : 0);
      rHipX = -s * (isUp ? 0.65 : 0.42) - (isUp ? 0.18 : 0);
      lKneeX = Math.max(0.12, -c * (isUp ? 0.92 : 0.65) + 0.35);
      rKneeX = Math.max(0.12, c * (isUp ? 0.92 : 0.65) + 0.35);
      lShX = -s * 0.36;
      rShX = s * 0.36;
      lElbX = -0.32;
      rElbX = -0.32;
      break;
    }

    case 'Greet': {
      const wave = Math.sin(t * 7.5);
      torsoRotZ = -0.04;
      headRotZ = 0.06;
      rShX = -2.25;
      rShZ = -0.45 + wave * 0.22;
      rElbX = -0.52 + wave * 0.18;
      lShX = 0.05;
      lElbX = -0.14;
      break;
    }

    case 'Train': {
      // Athletic non-combat calisthenics / shadow warm-up
      const rep = Math.sin(t * 4.4);
      const squat = Math.max(0, rep);
      pelvisY = rig.basePelvisY - squat * 0.22;
      torsoRotX = 0.18 * squat + 0.08;
      lHipX = -0.62 * squat;
      rHipX = -0.62 * squat;
      lKneeX = 0.95 * squat + 0.08;
      rKneeX = 0.95 * squat + 0.08;
      lShX = -1.05 * squat - 0.2;
      rShX = -1.05 * squat - 0.2;
      lElbX = -0.48;
      rElbX = -0.48;
      break;
    }

    case 'Interact': {
      const p = Math.min(1, t / 0.5);
      const reach = Math.sin(p * Math.PI);
      torsoRotX = 0.12 * reach;
      rShX = -0.88 * reach;
      rElbX = -0.42 * reach - 0.14;
      break;
    }
  }

  // Gentle two-arm cradling pose when carrying Morkai's living 30cm Kaiju companion
  if (ctx.carryingPet) {
    lShX = -0.64;
    lShY = -0.34;
    lShZ = 0.06;
    lElbX = -1.22;
    rShX = -0.64;
    rShY = 0.34;
    rShZ = -0.06;
    rElbX = -1.22;
    headRotX = Math.max(headRotX, 0.08);
  }

  // Apply vertical jump/climb offset if any
  const yTarget = pelvisY + (ctx.verticalOffset ?? 0);

  // Smooth exponential damping across all joints
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, yTarget, blend, dt);
  rig.pelvis.rotation.x = dampAngle(rig.pelvis.rotation.x, pelvisRotX, blend, dt);
  rig.pelvis.rotation.y = dampAngle(rig.pelvis.rotation.y, pelvisRotY, blend, dt);
  rig.pelvis.rotation.z = dampAngle(rig.pelvis.rotation.z, pelvisRotZ, blend, dt);

  rig.torso.rotation.x = dampAngle(rig.torso.rotation.x, torsoRotX, blend, dt);
  rig.torso.rotation.y = dampAngle(rig.torso.rotation.y, torsoRotY, blend, dt);
  rig.torso.rotation.z = dampAngle(rig.torso.rotation.z, torsoRotZ, blend, dt);

  rig.head.rotation.x = dampAngle(rig.head.rotation.x, headRotX, blend, dt);
  rig.head.rotation.y = dampAngle(rig.head.rotation.y, headRotY, blend, dt);
  rig.head.rotation.z = dampAngle(rig.head.rotation.z, headRotZ, blend, dt);

  rig.leftShoulder.rotation.x = dampAngle(rig.leftShoulder.rotation.x, lShX, blend, dt);
  rig.leftShoulder.rotation.y = dampAngle(rig.leftShoulder.rotation.y, lShY, blend, dt);
  rig.leftShoulder.rotation.z = dampAngle(rig.leftShoulder.rotation.z, lShZ, blend, dt);
  rig.leftElbow.rotation.x = dampAngle(rig.leftElbow.rotation.x, lElbX, blend, dt);

  rig.rightShoulder.rotation.x = dampAngle(rig.rightShoulder.rotation.x, rShX, blend, dt);
  rig.rightShoulder.rotation.y = dampAngle(rig.rightShoulder.rotation.y, rShY, blend, dt);
  rig.rightShoulder.rotation.z = dampAngle(rig.rightShoulder.rotation.z, rShZ, blend, dt);
  rig.rightElbow.rotation.x = dampAngle(rig.rightElbow.rotation.x, rElbX, blend, dt);

  rig.leftHip.rotation.x = dampAngle(rig.leftHip.rotation.x, lHipX, blend, dt);
  rig.leftHip.rotation.z = dampAngle(rig.leftHip.rotation.z, lHipZ, blend, dt);
  rig.leftKnee.rotation.x = dampAngle(rig.leftKnee.rotation.x, lKneeX, blend, dt);

  rig.rightHip.rotation.x = dampAngle(rig.rightHip.rotation.x, rHipX, blend, dt);
  rig.rightHip.rotation.z = dampAngle(rig.rightHip.rotation.z, rHipZ, blend, dt);
  rig.rightKnee.rotation.x = dampAngle(rig.rightKnee.rotation.x, rKneeX, blend, dt);
}
