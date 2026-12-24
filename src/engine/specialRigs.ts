import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import type { ClarkExpression, ClarkGlassesState, ClarkMood } from './clarkSystem';
import type { MalakorExpression, MalakorFormState } from './malakorSystem';

export interface InfinityRig {
  blindfold: THREE.Group;
  sixEyesGlow: THREE.Mesh[];
  barrierGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  shell: THREE.Mesh;
}

export interface EightGatesRig {
  auraGroup: THREE.Group;
  baseRing: THREE.Mesh;
  spiralRing: THREE.Mesh;
  pillars: THREE.Mesh[];
  auraMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
}


export interface MuscleGrowthRig {
  auraGroup: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  currentScale: number;
}

export interface LucioFrenzyRig {
  grinGroup: THREE.Group;
  eyeGlows: THREE.Mesh[];
  frenzyAura: THREE.Group;
  speedRing: THREE.Mesh;
  blades: THREE.Mesh[];
  auraMat: THREE.MeshBasicMaterial;
}

export interface SpecialRigState {
  infinityActive?: boolean;
  gateStage?: number; // 0..8
  malakorForm?: MalakorFormState;
  malakorHpRatio?: number;
  malakorScarStage?: 1 | 2 | 3 | 4 | 5;
  malakorGeneralAdaptation?: number;
  malakorExpression?: MalakorExpression;
  malakorTransformProgress?: number;
  malakorDomainActive?: boolean;
  malakorBodyEvolutionActive?: boolean;
  malakorPredatorActive?: boolean;
  malakorRegenGlowActive?: boolean;
  malakorShowEnergyBlades?: boolean;
  malakorBoneBladeCharge?: number;
  malakorFourArmComboStep?: number;
  malakorHumanBoxingStep?: number;
  muscleStage?: number; // 0..4
  frenzyActive?: boolean;
  mistushiPact?: 'human' | 'demon' | 'angel';
  mistushiTransformProgress?: number;
  mistushiTransformTarget?: 'human' | 'demon' | 'angel';
  mistushiFuryActive?: boolean;
  mistushiRegenActive?: boolean;
  maikeForm?: 'human' | 'titan';
  maikeIntangible?: boolean;
  maikeTransforming?: boolean;
  maikeTransformProgress?: number;
  maikeEquippedWeapon?: 'sword' | 'staff' | 'shield' | 'chains' | 'gauntlet' | 'spear' | null;
  maikePortalActive?: boolean;
  maikePortalPurpose?: 'none' | 'arsenal' | 'teleport' | 'absorb' | 'titan';
  maikePresencePulse?: number;
  maikeHumanExpression?:
    | 'timido'
    | 'vergonha'
    | 'medo'
    | 'nervoso'
    | 'surpresa'
    | 'determinacao'
    | 'dor'
    | 'felicidade';
  maikeTitanExpression?:
    | 'raiva'
    | 'ameacador'
    | 'rugido'
    | 'sorriso_monstruoso'
    | 'dominante'
    | 'dano';
  clarkMood?: ClarkMood;
  clarkGlassesState?: ClarkGlassesState;
  clarkGlassesAttached?: boolean;
  clarkExpression?: ClarkExpression;
  clarkAdjustGlassesTimer?: number;
  clarkHoldingObject?: boolean;
  clarkHoldingTwoHands?: boolean;
  clarkDroppedGlassesActive?: boolean;
  clarkDroppedGlassesPos?: THREE.Vector3;
  clarkDroppedGlassesRot?: THREE.Euler;
  clarkTriggerShatter?: boolean;
  clarkActiveSuperMove?: string | null;
  clarkSuperMoveTimer?: number;
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

// ============================================================================
// 1. PROF. JACK — BLINDFOLD, SIX EYES & MUGEN INFINITY SPATIAL BARRIER
// ============================================================================

export function attachInfinityRig(params: {
  root: THREE.Group;
  head: THREE.Group;
  hScale: number;
}): InfinityRig {
  const { root, head, hScale } = params;

  const blindfold = new THREE.Group();
  const bandMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#090d16',
      roughness: 0.85,
      metalness: 0.08,
      flatShading: true,
    }),
  );

  // Dark fabric blindfold wrapping smoothly over eyes
  const bandMain = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.072, 0.236), bandMat);
  bandMain.position.set(0, 0.025, 0.002);
  blindfold.add(bandMain);

  // Knot at back of blindfold
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.05), bandMat);
  knot.position.set(0, 0.025, -0.125);
  blindfold.add(knot);

  // Glowing Six Eyes glints peeking faintly when Infinity / Domain activates
  const sixEyesMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.35,
  });
  const sixEyesGlow: THREE.Mesh[] = [];
  [-0.048, 0.048].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.014), sixEyesMat);
    eye.position.set(ex, 0.026, 0.122);
    blindfold.add(eye);
    sixEyesGlow.push(eye);
  });

  head.add(blindfold);

  // Floating translucent spatial Mugen Infinity barrier around Jack
  const barrierGroup = new THREE.Group();
  barrierGroup.visible = false;
  barrierGroup.position.y = 1.08 * hScale;

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.08 * hScale, 1),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
    }),
  );
  barrierGroup.add(shell);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.14 * hScale, 0.024, 6, 24),
    new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  outerRing.rotation.x = Math.PI / 2.4;
  barrierGroup.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.88 * hScale, 0.02, 6, 20),
    new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  innerRing.rotation.x = -Math.PI / 3;
  barrierGroup.add(innerRing);

  root.add(barrierGroup);

  return { blindfold, sixEyesGlow, barrierGroup, outerRing, innerRing, shell };
}

export function animateInfinityRig(
  inf: InfinityRig,
  active: boolean,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  inf.barrierGroup.visible = active;
  const eyeTargetOpacity = active ? 0.95 : 0.25 + Math.sin(elapsed * 3.2) * 0.1;
  for (const eye of inf.sixEyesGlow) {
    const m = eye.material as THREE.MeshBasicMaterial;
    m.opacity = damp(m.opacity, eyeTargetOpacity, 8, dt);
  }
  if (!active) return;

  inf.barrierGroup.position.y = 1.08 + airHeight;
  inf.outerRing.rotation.z += dt * 2.8;
  inf.outerRing.rotation.y += dt * 1.4;
  inf.innerRing.rotation.z -= dt * 3.6;
  inf.innerRing.rotation.x += dt * 1.1;
  inf.shell.rotation.y += dt * 0.9;
  const pulse = 1.0 + Math.sin(elapsed * 7.5) * 0.04;
  inf.barrierGroup.scale.setScalar(pulse);
}

// ============================================================================
// 2. LEE — ROCK LEE VISUAL DETAILS + 8 INNER GATES CHAKRA STEAM AURA
// ============================================================================

export function attachRockLeeDetailsAndGates(params: {
  root: THREE.Group;
  head: THREE.Group;
  pelvis: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  hScale: number;
  bulk: number;
}): EightGatesRig {
  const { root, head, pelvis, leftElbow, rightElbow, leftKnee, rightKnee, hScale, bulk } = params;

  // Iconic thick bushy dark eyebrows
  const browMat = new THREE.MeshBasicMaterial({ color: '#090b10' });
  [-0.048, 0.048].forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.024, 0.022), browMat);
    brow.position.set(bx, 0.052, 0.114);
    brow.rotation.z = bx < 0 ? -0.14 : 0.14;
    head.add(brow);
  });

  // Iconic bright red waist sash wrapping the green jumpsuit
  const sashMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.72, flatShading: true }),
  );
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.36 * bulk, 0.075 * hScale, 0.245 * bulk), sashMat);
  sash.position.set(0, 0.055 * hScale, 0);
  pelvis.add(sash);
  const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24 * hScale, 0.04), sashMat);
  sashTail.position.set(0.16 * bulk, -0.06 * hScale, 0.1 * bulk);
  sashTail.rotation.z = -0.22;
  pelvis.add(sashTail);

  // Iconic white hand & forearm bandages
  const bandageMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85, flatShading: true }),
  );
  const armLowerLen = 0.27 * hScale;
  [leftElbow, rightElbow].forEach((elbow) => {
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.115 * bulk, armLowerLen * 0.75, 0.115 * bulk), bandageMat);
    wrap.position.set(0, -armLowerLen * 0.62, 0);
    elbow.add(wrap);
  });

  // Iconic bright orange leg warmers on lower legs
  const warmerMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.78, flatShading: true }),
  );
  const legLowerLen = 0.4 * hScale;
  [leftKnee, rightKnee].forEach((knee) => {
    const warmer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074 * bulk, 0.088 * bulk, legLowerLen * 0.86, 8),
      warmerMat,
    );
    warmer.position.set(0, -legLowerLen * 0.54, 0);
    knee.add(warmer);
  });

  // 8 Inner Gates Dynamic Steam / Chakra Aura
  const auraGroup = new THREE.Group();
  auraGroup.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#22c55e',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#4ade80',
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 6, 20), ringMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.08;
  auraGroup.add(baseRing);

  const spiralRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 6, 18), ringMat);
  spiralRing.rotation.x = Math.PI / 2.6;
  spiralRing.position.y = 0.95;
  auraGroup.add(spiralRing);

  const pillars: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pillar = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.35, 5), auraMat);
    pillar.position.set(Math.cos(ang) * 0.56, 0.72, Math.sin(ang) * 0.56);
    auraGroup.add(pillar);
    pillars.push(pillar);
  }

  root.add(auraGroup);

  return { auraGroup, baseRing, spiralRing, pillars, auraMat, ringMat };
}

export function animateEightGatesRig(
  gates: EightGatesRig,
  bodyMaterials: THREE.MeshStandardMaterial[],
  gateStage: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  const active = gateStage > 0;
  gates.auraGroup.visible = active;

  // Color progression: Gates 1-5 Emerald Green -> Gates 6-7 Cyan/Turquoise Vapor -> Gate 8 Crimson Blood Vapor!
  if (gateStage >= 8) {
    gates.ringMat.color.setHex(0xef4444);
    gates.auraMat.color.setHex(0xf97316);
    gates.auraMat.opacity = 0.54;
  } else if (gateStage >= 6) {
    gates.ringMat.color.setHex(0x06b6d4);
    gates.auraMat.color.setHex(0x38bdf8);
    gates.auraMat.opacity = 0.44;
  } else if (gateStage >= 1) {
    gates.ringMat.color.setHex(0x22c55e);
    gates.auraMat.color.setHex(0x4ade80);
    gates.auraMat.opacity = 0.24 + gateStage * 0.035;
  }

  // Subtle heated red skin/suit glow from Gate 3 onward (signature red heat of Eight Gates!)
  if (bodyMaterials.length > 0) {
    const skinMat = bodyMaterials[0];
    if (gateStage >= 8) {
      skinMat.emissive.setHex(0xb91c1c);
      skinMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 18) * 0.15;
    } else if (gateStage >= 3) {
      skinMat.emissive.setHex(0x991b1b);
      skinMat.emissiveIntensity = 0.12 + (gateStage - 2) * 0.055;
    } else {
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;
    }
  }

  if (!active) return;

  gates.auraGroup.position.y = airHeight;
  const spinRate = 2.6 + gateStage * 0.95;
  gates.auraGroup.rotation.y += dt * spinRate;
  gates.spiralRing.rotation.z -= dt * (spinRate * 1.4);
  const scaleMult = 0.85 + gateStage * 0.085 + Math.sin(elapsed * 14) * 0.05;
  gates.auraGroup.scale.set(scaleMult, 0.85 + gateStage * 0.1, scaleMult);

  for (let i = 0; i < gates.pillars.length; i++) {
    const p = gates.pillars[i];
    p.scale.y = 0.8 + Math.sin(elapsed * 16 + i * 1.3) * 0.28 + gateStage * 0.06;
  }
}


// ============================================================================
// 4. BRUTUS — REAL-TIME 3D MUSCLE GROWTH & HYPERTROPHY SCALING (STAGES 0..4)
// ============================================================================

export function attachMuscleGrowthRig(root: THREE.Group): MuscleGrowthRig {
  const auraGroup = new THREE.Group();
  auraGroup.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#f97316',
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.05, 6, 18), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  auraGroup.add(ring);
  root.add(auraGroup);

  return { auraGroup, ring, ringMat, currentScale: 1.0 };
}

export function animateMuscleGrowthRig(
  rig: ArticulatedCharacterRig,
  muscleRig: MuscleGrowthRig,
  muscleStage: number,
  elapsed: number,
  dt: number,
): void {
  // Stage 0: 1.0x -> Stage 4: 1.72x overall height & massive width/arm bulk!
  const targetHeightScale = 1.0 + muscleStage * 0.18;
  muscleRig.currentScale = damp(muscleRig.currentScale, targetHeightScale, 5.2, dt);
  const s = muscleRig.currentScale;
  const extraWidth = 1.0 + (s - 1.0) * 0.32;

  rig.root.scale.set(s * extraWidth, s, s * extraWidth);

  // Extra muscular hypertrophy on torso, shoulders & biceps so muscles visibly swell!
  const limbBulk = 1.0 + muscleStage * 0.075;
  rig.torso.scale.set(
    damp(rig.torso.scale.x, 1.0 + muscleStage * 0.065, 5.5, dt),
    1.0,
    damp(rig.torso.scale.z, 1.0 + muscleStage * 0.07, 5.5, dt),
  );
  rig.leftShoulder.scale.setScalar(damp(rig.leftShoulder.scale.x, limbBulk, 5.5, dt));
  rig.rightShoulder.scale.setScalar(damp(rig.rightShoulder.scale.x, limbBulk, 5.5, dt));

  const active = muscleStage > 0;
  muscleRig.auraGroup.visible = active;
  if (active) {
    muscleRig.ring.rotation.z += dt * (1.8 + muscleStage * 0.6);
    muscleRig.ringMat.color.setHex(muscleStage >= 3 ? 0xdc2626 : 0xf97316);
    muscleRig.ringMat.opacity = 0.35 + muscleStage * 0.1 + Math.sin(elapsed * 8) * 0.08;
  }
}

// ============================================================================
// 5. LUCIO JONATHAM — MANIC WIDE GRIN WITH RAZOR-SHARP TEETH & FRENZY AURA
// ============================================================================

export function attachLucioRig(params: {
  root: THREE.Group;
  head: THREE.Group;
  hScale: number;
}): LucioFrenzyRig {
  const { root, head, hScale } = params;

  const grinGroup = new THREE.Group();

  // Dark gaping manic mouth cavity stretched wide across lower face
  const mouthBackMat = new THREE.MeshBasicMaterial({ color: '#1a060a' });
  const mouthBack = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.058, 0.018), mouthBackMat);
  mouthBack.position.set(0, -0.044, 0.114);
  grinGroup.add(mouthBack);

  // Gleaming razor-sharp serrated shark/fang teeth (upper & lower rows!)
  const fangMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const fangPositions = [-0.064, -0.042, -0.021, 0, 0.021, 0.042, 0.064];
  for (let i = 0; i < fangPositions.length; i++) {
    const fx = fangPositions[i];
    const isCanine = i === 1 || i === 5;
    const upperLen = isCanine ? 0.036 : 0.026;
    const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.011, upperLen, 4), fangMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(fx, -0.025, 0.124);
    grinGroup.add(upperFang);

    const lowerLen = isCanine ? 0.03 : 0.023;
    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.01, lowerLen, 4), fangMat);
    lowerFang.position.set(fx + (i % 2 === 0 ? 0.005 : -0.005), -0.063, 0.123);
    grinGroup.add(lowerFang);
  }

  // Wide unhinged glowing manic golden-crimson eyes with tiny pinprick pupils
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  const eyeGlows: THREE.Mesh[] = [];
  ([-0.048, 0.048] as const).forEach((ex, idx) => {
    const sclera = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, idx === 0 ? 0.038 : 0.03, 0.014),
      eyeGlowMat,
    );
    sclera.position.set(ex, 0.03, 0.116);
    grinGroup.add(sclera);
    eyeGlows.push(sclera);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.013, 0.016), pupilMat);
    pupil.position.set(ex + (idx === 0 ? 0.005 : -0.005), 0.031, 0.119);
    grinGroup.add(pupil);
  });

  head.add(grinGroup);

  // Chaotic razor-speed crimson/gold frenzy aura
  const frenzyAura = new THREE.Group();
  frenzyAura.visible = false;

  const auraMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const boltMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const speedRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.038, 6, 18), auraMat);
  speedRing.rotation.x = Math.PI / 2;
  speedRing.position.y = 0.08;
  frenzyAura.add(speedRing);

  const blades: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.95 * hScale, 4), i % 2 === 0 ? auraMat : boltMat);
    shard.position.set(Math.cos(ang) * 0.54, 0.65 * hScale, Math.sin(ang) * 0.54);
    shard.rotation.z = Math.cos(ang) * 0.25;
    frenzyAura.add(shard);
    blades.push(shard);
  }

  root.add(frenzyAura);
  return { grinGroup, eyeGlows, frenzyAura, speedRing, blades, auraMat };
}

export function animateLucioRig(
  rig: ArticulatedCharacterRig,
  lucio: LucioFrenzyRig,
  frenzyActive: boolean,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  // Subtle unhinged manic head twitch!
  const twitch = Math.sin(elapsed * 11.5) * 0.09 + Math.sin(elapsed * 23.0) * (frenzyActive ? 0.07 : 0.025);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, twitch, 14, dt);

  // Subtle chomping / grinning mouth pulse
  const jawPulse = 1.0 + Math.abs(Math.sin(elapsed * (frenzyActive ? 14 : 6))) * (frenzyActive ? 0.26 : 0.1);
  lucio.grinGroup.scale.set(1.0, jawPulse, 1.0);

  lucio.frenzyAura.visible = frenzyActive;
  if (!frenzyActive) return;

  lucio.frenzyAura.position.y = airHeight;
  lucio.frenzyAura.rotation.y += dt * 7.8;
  lucio.speedRing.rotation.z -= dt * 9.0;
  lucio.auraMat.opacity = 0.45 + Math.sin(elapsed * 20) * 0.18;
  for (let i = 0; i < lucio.blades.length; i++) {
    lucio.blades[i].scale.y = 0.8 + Math.sin(elapsed * 22 + i * 1.4) * 0.35;
  }
}
