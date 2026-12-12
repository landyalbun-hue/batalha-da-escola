import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import type { ClarkExpression, ClarkGlassesState, ClarkMood } from './clarkSystem';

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

export interface MahoragaRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  dharmaWheel: THREE.Group;
  wheelMat: THREE.MeshStandardMaterial;
  swordGlowMat: THREE.MeshBasicMaterial;
  basePelvisY: number;
  currentWheelAngle: number;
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
  mahoragaActive?: boolean;
  dharmaWheelTargetAngle?: number;
  dharmaWheelFlash?: number;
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
// 3. VILÃO MAHORAGA — FULL ARTICULATED 3D DIVINE GENERAL MAHORAGA + DHARMA WHEEL
// ============================================================================

export function buildMahoragaRig(parentRoot: THREE.Group): MahoragaRig {
  const root = new THREE.Group();
  root.name = 'Mahoraga_Form';
  root.visible = false;

  const alabasterMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      roughness: 0.62,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const alabasterShadowMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.7,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  const clothMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.84,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  const sashMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const wheelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.45,
      roughness: 0.26,
      metalness: 0.85,
      flatShading: true,
    }),
  );
  const swordGlowMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

  const basePelvisY = 1.24;
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  // Pelvis + Ceremonial Dark Skirt + Crimson Obi Sash
  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.3), clothMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const obi = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.34), sashMat);
  obi.position.y = 0.09;
  pelvis.add(obi);

  const frontCloth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.06), clothMat);
  frontCloth.position.set(0, -0.26, 0.15);
  const backCloth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.06), clothMat);
  backCloth.position.set(0, -0.28, -0.15);
  pelvis.add(frontCloth, backCloth);

  // Towering Muscular Torso
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  pelvis.add(torso);

  const absMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.28), alabasterShadowMat);
  absMesh.position.y = 0.18;
  absMesh.castShadow = true;
  torso.add(absMesh);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.38), alabasterMat);
  chestMesh.position.y = 0.54;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Sculpted Pec ridges & Dorsal spine ridges
  [-0.17, 0.17].forEach((px) => {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), alabasterMat);
    pec.position.set(px, 0.58, 0.18);
    torso.add(pec);
  });

  // Neck + Iconic Winged Mahoraga Head
  const head = new THREE.Group();
  head.position.set(0, 0.94, 0.02);
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.34), alabasterMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Lower jaw with fierce grimace band
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.11, 0.28), alabasterShadowMat);
  jaw.position.set(0, -0.16, 0.04);
  head.add(jaw);
  const mouthLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.032, 0.03),
    new THREE.MeshBasicMaterial({ color: '#111827' }),
  );
  mouthLine.position.set(0, -0.12, 0.18);
  head.add(mouthLine);

  // Elongated rear crest-tail curving backward from Mahoraga's skull
  const tailSeg1 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 6), alabasterMat);
  tailSeg1.position.set(0, 0.16, -0.34);
  tailSeg1.rotation.x = -1.15;
  const tailSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 5), alabasterShadowMat);
  tailSeg2.position.set(0, 0.05, -0.68);
  tailSeg2.rotation.x = -1.85;
  head.add(tailSeg1, tailSeg2);

  // Four Sweeping Facial Wings (2 upper, 2 lower — iconic Mahoraga silhouette!)
  ([-1, 1] as const).forEach((side) => {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.06), alabasterMat);
    upperWing.position.set(side * 0.28, 0.12, 0.12);
    upperWing.rotation.set(0.15, side * -0.45, side * 0.36);
    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.055), alabasterShadowMat);
    lowerWing.position.set(side * 0.24, -0.01, 0.14);
    lowerWing.rotation.set(0.12, side * -0.38, side * 0.16);
    head.add(upperWing, lowerWing);
  });

  // Floating Eight-Handled Golden Dharma Wheel above Mahoraga's head!
  const dharmaWheel = new THREE.Group();
  dharmaWheel.position.set(0, 1.56, -0.22);
  torso.add(dharmaWheel);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.058, 7, 16), wheelMat);
  wheelRim.rotation.x = Math.PI / 2;
  dharmaWheel.add(wheelRim);

  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8), wheelMat);
  dharmaWheel.add(wheelHub);

  // 8 spokes + 8 golden handle orbs around the Dharma Wheel
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 6), wheelMat);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = ang;
    spoke.position.set(Math.cos(ang) * 0.36, 0, Math.sin(ang) * 0.36);
    dharmaWheel.add(spoke);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), wheelMat);
    orb.position.set(Math.cos(ang) * 0.72, 0, Math.sin(ang) * 0.72);
    dharmaWheel.add(orb);
  }

  // Massive Articulated Arms (+ Sword of Extermination on Right Forearm!)
  const makeMahoragaArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.44, 0.68, 0);
    torso.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), alabasterMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const bicep = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.2), alabasterMat);
    bicep.position.y = -0.24;
    bicep.castShadow = true;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.position.y = -0.45;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.19), alabasterShadowMat);
    forearm.position.y = -0.2;
    forearm.castShadow = true;
    elbow.add(forearm);

    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), alabasterMat);
    fist.position.y = -0.44;
    elbow.add(fist);

    // Right arm mounts the Sword of Extermination!
    if (side === 1) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.24), wheelMat);
      mount.position.set(0.06, -0.24, 0.04);
      elbow.add(mount);

      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.15), wheelMat);
      bladeCore.position.set(0.13, -0.68, 0.08);
      bladeCore.castShadow = true;
      elbow.add(bladeCore);

      const bladeEdge = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 4), swordGlowMat);
      bladeEdge.position.set(0.13, -1.26, 0.08);
      bladeEdge.rotation.x = Math.PI;
      elbow.add(bladeEdge);
    }

    return { shoulder, elbow };
  };

  const leftArm = makeMahoragaArm(-1);
  const rightArm = makeMahoragaArm(1);

  // Towering Muscular Legs
  const makeMahoragaLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.18, -0.06, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), alabasterMat);
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.56;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.54, 0.2), alabasterShadowMat);
    shin.position.y = -0.27;
    shin.castShadow = true;
    knee.add(shin);

    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.24, 0.22), clothMat);
    wrap.position.y = -0.36;
    knee.add(wrap);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.34), alabasterMat);
    foot.position.set(0, -0.58, 0.07);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = makeMahoragaLeg(-1);
  const rightLeg = makeMahoragaLeg(1);

  parentRoot.add(root);

  return {
    root,
    pelvis,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    dharmaWheel,
    wheelMat,
    swordGlowMat,
    basePelvisY,
    currentWheelAngle: 0,
  };
}

export function animateMahoragaRig(
  m: MahoragaRig,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
  wheelTargetAngle: number,
  wheelFlash: number,
): void {
  const speed = 13;
  let pelvisY = m.basePelvisY;
  let pelvisPitch = 0;
  let torsoPitch = 0.08;
  let torsoYaw = 0;
  let lShX = -0.45;
  let lShZ = 0.26;
  let lElX = -0.65;
  let rShX = -0.55;
  let rShZ = -0.26;
  let rElX = -0.55;
  let lHipX = -0.14;
  let lKneeX = 0.22;
  let rHipX = 0.14;
  let rKneeX = 0.22;

  switch (clip) {
    case 'idle': {
      pelvisY += Math.sin(elapsed * 3.4) * 0.04;
      torsoPitch = 0.08 + Math.sin(elapsed * 3.4) * 0.03;
      break;
    }
    case 'walk':
    case 'run': {
      const freq = clip === 'run' ? 9.5 : 6.4;
      const amp = clip === 'run' ? 0.72 : 0.45;
      const s = Math.sin(elapsed * freq);
      pelvisY += Math.abs(Math.cos(elapsed * freq)) * 0.06 - 0.04;
      torsoPitch = clip === 'run' ? 0.24 : 0.12;
      lHipX = s * amp;
      rHipX = -s * amp;
      lKneeX = Math.max(0.12, -s * amp + 0.32);
      rKneeX = Math.max(0.12, s * amp + 0.32);
      lShX = -s * amp * 0.75 - 0.25;
      rShX = s * amp * 0.75 - 0.35;
      break;
    }
    case 'punch':
    case 'heavy': {
      const p = Math.min(1, clipTime / (clip === 'heavy' ? 0.52 : 0.36));
      const swing = Math.sin(p * Math.PI);
      torsoYaw = -0.55 + swing * 1.2;
      torsoPitch = 0.28 * swing;
      rShX = -1.9 * swing - 0.3;
      rElX = -0.12;
      lShX = -0.7;
      break;
    }
    case 'kick': {
      const p = Math.min(1, clipTime / 0.42);
      const ext = Math.sin(p * Math.PI);
      torsoPitch = -0.18 * ext;
      rHipX = -1.45 * ext;
      rKneeX = 0.15;
      break;
    }
    case 'cast':
    case 'charge': {
      pelvisY -= 0.08;
      torsoPitch = -0.12;
      lShX = -1.3;
      rShX = -1.3;
      lShZ = 0.55;
      rShZ = -0.55;
      break;
    }
    case 'block': {
      lShX = -1.4;
      lShZ = -0.35;
      lElX = -1.5;
      rShX = -1.4;
      rShZ = 0.35;
      rElX = -1.5;
      break;
    }
    case 'hit': {
      torsoPitch = -0.35;
      break;
    }
    case 'knockdown':
    case 'ko': {
      pelvisY = 0.24;
      pelvisPitch = -1.48;
      lShZ = 0.9;
      rShZ = -0.9;
      break;
    }
    case 'victory': {
      rShX = -2.6;
      rShZ = -0.35;
      lShX = -0.5;
      break;
    }
    default:
      break;
  }

  m.pelvis.position.y = damp(m.pelvis.position.y, pelvisY + airHeight, speed, dt);
  m.pelvis.rotation.x = damp(m.pelvis.rotation.x, pelvisPitch, speed, dt);
  m.torso.rotation.x = damp(m.torso.rotation.x, torsoPitch, speed, dt);
  m.torso.rotation.y = damp(m.torso.rotation.y, torsoYaw, speed, dt);
  m.leftShoulder.rotation.x = damp(m.leftShoulder.rotation.x, lShX, speed, dt);
  m.leftShoulder.rotation.z = damp(m.leftShoulder.rotation.z, lShZ, speed, dt);
  m.leftElbow.rotation.x = damp(m.leftElbow.rotation.x, lElX, speed, dt);
  m.rightShoulder.rotation.x = damp(m.rightShoulder.rotation.x, rShX, speed, dt);
  m.rightShoulder.rotation.z = damp(m.rightShoulder.rotation.z, rShZ, speed, dt);
  m.rightElbow.rotation.x = damp(m.rightElbow.rotation.x, rElX, speed, dt);
  m.leftHip.rotation.x = damp(m.leftHip.rotation.x, lHipX, speed, dt);
  m.leftKnee.rotation.x = damp(m.leftKnee.rotation.x, lKneeX, speed, dt);
  m.rightHip.rotation.x = damp(m.rightHip.rotation.x, rHipX, speed, dt);
  m.rightKnee.rotation.x = damp(m.rightKnee.rotation.x, rKneeX, speed, dt);

  // Smoothly spin the Golden Eight-Handled Dharma Wheel & pulse gold on every adaptation!
  m.currentWheelAngle = damp(m.currentWheelAngle, wheelTargetAngle, 6.5, dt);
  m.dharmaWheel.rotation.y = m.currentWheelAngle;
  m.dharmaWheel.position.y = 1.56 + Math.sin(elapsed * 3.8) * 0.05;
  const flashGlow = Math.max(0, Math.min(1, wheelFlash));
  m.wheelMat.emissiveIntensity = 0.42 + flashGlow * 1.6;
  const wScale = 1.0 + flashGlow * 0.24;
  m.dharmaWheel.scale.setScalar(wScale);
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
