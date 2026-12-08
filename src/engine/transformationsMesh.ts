import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip } from './characterMesh';

export type BeastForm = 'none' | 'gorilla' | 'panda' | 'rhino' | 'trex';

export interface ShadowArmorRig {
  parts: THREE.Object3D[];
  auraGroup: THREE.Group;
  cape: THREE.Mesh;
}

export interface BeastFormRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  jaw?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  frontLeftLeg?: THREE.Group;
  frontRightLeg?: THREE.Group;
  tail?: THREE.Group;
  baseBodyY: number;
}

export type BeastFormsMap = Record<Exclude<BeastForm, 'none'>, BeastFormRig>;

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

/**
 * Attaches an articulated 3D Shadow Armor (Armadura de Sombras) directly onto William's skeleton
 * so pauldrons, horned helm, cuirass, claw gauntlets, and shadow cape follow every punch and dash.
 */
export function attachShadowArmor(params: {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  hScale: number;
  bulk: number;
}): ShadowArmorRig {
  const { root, torso, head, leftShoulder, rightShoulder, leftElbow, rightElbow, hScale, bulk } = params;
  const parts: THREE.Object3D[] = [];

  const obsidianMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#0d0919',
      emissive: '#3b0764',
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.72,
      flatShading: true,
    }),
  );
  const darkPlateMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1e1038',
      emissive: '#4c1d95',
      emissiveIntensity: 0.35,
      roughness: 0.48,
      metalness: 0.58,
      flatShading: true,
    }),
  );
  const violetGlowMat = new THREE.MeshBasicMaterial({ color: '#c084fc' });
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });

  // 1. Torso Cuirass + Rib Plates + Glowing Core + Back Spikes + Shadow Cape
  const torsoArmor = new THREE.Group();
  torsoArmor.visible = false;

  const cuirass = new THREE.Mesh(
    new THREE.BoxGeometry(0.46 * bulk, 0.34 * hScale, 0.28 * bulk),
    obsidianMat,
  );
  cuirass.position.set(0, 0.36 * hScale, 0.01);
  cuirass.castShadow = true;
  torsoArmor.add(cuirass);

  const absPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.35 * bulk, 0.22 * hScale, 0.24 * bulk),
    darkPlateMat,
  );
  absPlate.position.set(0, 0.14 * hScale, 0.01);
  torsoArmor.add(absPlate);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068 * hScale, 0), violetGlowMat);
  coreGem.position.set(0, 0.36 * hScale, 0.16 * bulk);
  coreGem.scale.set(0.9, 1.35, 0.45);
  torsoArmor.add(coreGem);

  // Dorsal shadow spikes on back
  for (let i = 0; i < 3; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045 * hScale, 0.24 * hScale, 5), darkPlateMat);
    spike.position.set(0, (0.2 + i * 0.13) * hScale, -0.17 * bulk);
    spike.rotation.x = -0.85;
    torsoArmor.add(spike);
  }

  // Flowing tattered shadow cape
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.56 * bulk, 0.92 * hScale, 0.045),
    new THREE.MeshStandardMaterial({
      color: '#120826',
      emissive: '#3b0764',
      emissiveIntensity: 0.48,
      roughness: 0.8,
      flatShading: true,
    }),
  );
  cape.position.set(0, 0.05 * hScale, -0.17 * bulk);
  cape.rotation.x = 0.22;
  torsoArmor.add(cape);

  torso.add(torsoArmor);
  parts.push(torsoArmor);

  // 2. Horned Shadow Knight Helm + Glowing Eyes on Head
  const helmGroup = new THREE.Group();
  helmGroup.visible = false;

  const helmetShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.28 * hScale, 0.29 * hScale, 0.29 * hScale),
    obsidianMat,
  );
  helmetShell.position.set(0, 0.01 * hScale, 0.005);
  helmetShell.castShadow = true;
  helmGroup.add(helmetShell);

  const visorBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.295 * hScale, 0.075 * hScale, 0.12 * hScale),
    darkPlateMat,
  );
  visorBand.position.set(0, 0.02 * hScale, 0.11 * hScale);
  helmGroup.add(visorBand);

  [-0.062, 0.062].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.055 * hScale, 0.022 * hScale, 0.02), eyeGlowMat);
    eye.position.set(ex * hScale, 0.025 * hScale, 0.165 * hScale);
    eye.rotation.z = ex < 0 ? -0.22 : 0.22;
    helmGroup.add(eye);
  });

  // Curved obsidian demon-knight horns
  [-1, 1].forEach((side) => {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.042 * hScale, 0.24 * hScale, 5), obsidianMat);
    hornBase.position.set(side * 0.14 * hScale, 0.18 * hScale, 0.02);
    hornBase.rotation.set(0.22, 0, side * -0.52);
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.026 * hScale, 0.2 * hScale, 5), violetGlowMat);
    hornTip.position.set(side * 0.22 * hScale, 0.3 * hScale, 0.06);
    hornTip.rotation.set(0.35, 0, side * -0.28);
    helmGroup.add(hornBase, hornTip);
  });

  head.add(helmGroup);
  parts.push(helmGroup);

  // 3. Spiked Layered Pauldrons on Shoulders
  ([-1, 1] as const).forEach((side) => {
    const shoulder = side === -1 ? leftShoulder : rightShoulder;
    const pauldron = new THREE.Group();
    pauldron.visible = false;

    const mainCap = new THREE.Mesh(new THREE.BoxGeometry(0.22 * bulk, 0.18 * hScale, 0.24 * bulk), obsidianMat);
    mainCap.position.set(side * 0.04, 0.04, 0);
    mainCap.rotation.z = side * -0.25;
    const outerSpike = new THREE.Mesh(new THREE.ConeGeometry(0.048 * hScale, 0.26 * hScale, 5), darkPlateMat);
    outerSpike.position.set(side * 0.14 * bulk, 0.14 * hScale, 0);
    outerSpike.rotation.z = side * -0.68;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.23 * bulk, 0.028 * hScale, 0.25 * bulk), violetGlowMat);
    trim.position.set(side * 0.04, -0.02, 0);

    pauldron.add(mainCap, outerSpike, trim);
    shoulder.add(pauldron);
    parts.push(pauldron);
  });

  // 4. Shadow Claw Gauntlets on Forearms
  ([-1, 1] as const).forEach((side) => {
    const elbow = side === -1 ? leftElbow : rightElbow;
    const gauntlet = new THREE.Group();
    gauntlet.visible = false;

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.15 * bulk, 0.26 * hScale, 0.16 * bulk), darkPlateMat);
    guard.position.set(0, -0.18 * hScale, 0);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.036 * hScale, 0.28 * hScale, 4), violetGlowMat);
    blade.position.set(side * 0.06, -0.34 * hScale, 0.04);
    blade.rotation.x = Math.PI;
    gauntlet.add(guard, blade);
    elbow.add(gauntlet);
    parts.push(gauntlet);
  });

  // 5. Abyssal Swirling Aura Ring + Floating Obsidian Shards around Root
  const auraGroup = new THREE.Group();
  auraGroup.visible = false;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.04, 6, 20),
    new THREE.MeshBasicMaterial({ color: '#9333ea', transparent: true, opacity: 0.78 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  auraGroup.add(ring);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), darkPlateMat);
    shard.scale.set(0.65, 1.8, 0.65);
    shard.position.set(Math.cos(ang) * 0.92, 0.95 + (i % 2) * 0.35, Math.sin(ang) * 0.92);
    auraGroup.add(shard);
  }
  root.add(auraGroup);

  return { parts, auraGroup, cape };
}

export function animateShadowArmor(
  armor: ShadowArmorRig,
  active: boolean,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  for (const p of armor.parts) {
    p.visible = active;
  }
  armor.auraGroup.visible = active;
  if (!active) return;

  armor.auraGroup.position.y = airHeight;
  armor.auraGroup.rotation.y += dt * 3.1;
  const s = 1 + Math.sin(elapsed * 8) * 0.06;
  armor.auraGroup.scale.set(s, 1, s);
  armor.cape.rotation.x = 0.24 + Math.sin(elapsed * 9.5) * 0.14;
}

// ============================================================================
// BILL — 4 FULL MULTI-PART PS1 LOW-POLY 3D ANIMAL METAMORPHOSIS MODELS
// ============================================================================

function buildGorillaRig(): BeastFormRig {
  const root = new THREE.Group();
  root.name = 'Bill_Form_Gorilla';
  root.visible = false;

  const furDark = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#1b1f24', roughness: 0.9, flatShading: true }));
  const silverBack = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.78, flatShading: true }));
  const skinMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.72, flatShading: true }));
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });

  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  // Massive hunched chest & silverback saddle
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.76, 0.68), furDark);
  chest.position.set(0, 0.36, 0.06);
  chest.rotation.x = 0.18;
  chest.castShadow = true;
  body.add(chest);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.56), skinMat);
  belly.position.set(0, -0.02, 0.05);
  body.add(belly);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.2), silverBack);
  saddle.position.set(0, 0.38, -0.26);
  saddle.rotation.x = 0.2;
  body.add(saddle);

  // Fierce Gorilla Head
  const head = new THREE.Group();
  head.position.set(0, 0.8, 0.24);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.44), furDark);
  skull.castShadow = true;
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 6), furDark);
  crest.position.set(0, 0.24, -0.04);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.18), skinMat);
  brow.position.set(0, 0.09, 0.2);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), skinMat);
  snout.position.set(0, -0.08, 0.2);
  head.add(skull, crest, brow, snout);

  [-0.09, 0.09].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.03), eyeMat);
    eye.position.set(ex, 0.03, 0.24);
    head.add(eye);
  });

  // Hulking knuckle-walking arms
  function makeArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * 0.6, 0.58, 0.06);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.34), furDark);
    upper.position.y = -0.3;
    upper.castShadow = true;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.36), furDark);
    fore.position.set(0, -0.86, 0.06);
    fore.castShadow = true;
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.38), skinMat);
    fist.position.set(0, -1.24, 0.08);
    arm.add(upper, fore, fist);
    body.add(arm);
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Short muscular gorilla legs grounded at y = 0
  function makeLeg(side: -1 | 1): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(side * 0.28, -0.18, -0.04);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.34), furDark);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.44), skinMat);
    foot.position.set(0, -0.64, 0.08);
    leg.add(thigh, foot);
    body.add(leg);
    return leg;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, baseBodyY: 0.95 };
}

function buildPandaRig(): BeastFormRig {
  const root = new THREE.Group();
  root.name = 'Bill_Form_Panda';
  root.visible = false;

  const whiteFur = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85, flatShading: true }));
  const blackFur = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88, flatShading: true }));
  const eyeWhite = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  const body = new THREE.Group();
  body.position.y = 0.84;
  root.add(body);

  // Iconic plump white panda belly + black upper chest band
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.66, 0.74), whiteFur);
  belly.position.set(0, 0.08, 0.02);
  belly.castShadow = true;
  const shoulderBand = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.34, 0.78), blackFur);
  shoulderBand.position.set(0, 0.48, 0.02);
  shoulderBand.castShadow = true;
  body.add(belly, shoulderBand);

  // Round Panda Head + Black Ears + Black Eye Patches
  const head = new THREE.Group();
  head.position.set(0, 0.84, 0.12);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.48), whiteFur);
  skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), whiteFur);
  muzzle.position.set(0, -0.09, 0.25);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.06), blackFur);
  nose.position.set(0, -0.05, 0.34);
  head.add(skull, muzzle, nose);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), blackFur);
    ear.position.set(side * 0.22, 0.26, -0.02);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.05), blackFur);
    patch.position.set(side * 0.13, 0.04, 0.23);
    patch.rotation.z = side * -0.18;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeWhite);
    eye.position.set(side * 0.13, 0.05, 0.26);
    head.add(ear, patch, eye);
  });

  // Thick black Panda arms
  function makeArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * 0.56, 0.48, 0.06);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.28), blackFur);
    limb.position.y = -0.32;
    limb.castShadow = true;
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.32), blackFur);
    paw.position.set(0, -0.68, 0.04);
    arm.add(limb, paw);
    body.add(arm);
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Stubby black Panda legs grounded at y = 0
  function makeLeg(side: -1 | 1): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(side * 0.26, -0.24, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.32), blackFur);
    limb.position.y = -0.24;
    limb.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.42), blackFur);
    foot.position.set(0, -0.51, 0.06);
    leg.add(limb, foot);
    body.add(leg);
    return leg;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Pom tail
  const tail = new THREE.Group();
  tail.position.set(0, -0.12, -0.38);
  const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), whiteFur);
  tail.add(pom);
  body.add(tail);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, tail, baseBodyY: 0.84 };
}

function buildRhinoRig(): BeastFormRig {
  const root = new THREE.Group();
  root.name = 'Bill_Form_Rhino';
  root.visible = false;

  const hideMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.82, metalness: 0.14, flatShading: true }));
  const plateMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.62, metalness: 0.28, flatShading: true }));
  const hornMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.15, flatShading: true }));
  const hoofMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9, flatShading: true }));
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

  const body = new THREE.Group();
  body.position.y = 0.96;
  root.add(body);

  // Heavy horizontal quadruped armored torso
  const torsoMain = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.86, 1.85), hideMat);
  torsoMain.position.set(0, 0.18, 0);
  torsoMain.castShadow = true;
  const frontArmor = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.92, 0.66), plateMat);
  frontArmor.position.set(0, 0.22, 0.48);
  const rearArmor = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.84, 0.56), plateMat);
  rearArmor.position.set(0, 0.16, -0.58);
  body.add(torsoMain, frontArmor, rearArmor);

  // Lowered Armored Head + Massive Front & Rear Ivory Horns
  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.95);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.78), hideMat);
  skull.position.set(0, -0.04, 0.34);
  skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.44), plateMat);
  snout.position.set(0, -0.12, 0.78);
  head.add(skull, snout);

  // Giant curved front horn
  const frontHorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 6), hornMat);
  frontHorn.position.set(0, 0.22, 0.98);
  frontHorn.rotation.x = 0.52;
  frontHorn.castShadow = true;
  // Secondary rear horn
  const backHorn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 6), hornMat);
  backHorn.position.set(0, 0.24, 0.66);
  backHorn.rotation.x = 0.25;
  head.add(frontHorn, backHorn);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), plateMat);
    ear.position.set(side * 0.28, 0.28, 0.12);
    ear.rotation.z = side * -0.45;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), eyeMat);
    eye.position.set(side * 0.31, 0.02, 0.44);
    head.add(ear, eye);
  });

  // 4 Pillar Legs grounded at y = 0
  function makePillarLeg(x: number, z: number): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(x, -0.22, z);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.36), hideMat);
    upper.position.y = -0.29;
    upper.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.38), hoofMat);
    hoof.position.y = -0.65;
    leg.add(upper, hoof);
    body.add(leg);
    return leg;
  }
  const frontLeftLeg = makePillarLeg(-0.36, 0.62);
  const frontRightLeg = makePillarLeg(0.36, 0.62);
  const leftLeg = makePillarLeg(-0.36, -0.62);
  const rightLeg = makePillarLeg(0.36, -0.62);

  // Short whip tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.18, -0.94);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.52, 5), plateMat);
  tailMesh.position.set(0, -0.22, -0.06);
  tailMesh.rotation.x = -0.32;
  tail.add(tailMesh);
  body.add(tail);

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    frontLeftLeg,
    frontRightLeg,
    tail,
    baseBodyY: 0.96,
  };
}

function buildTRexRig(): BeastFormRig {
  const root = new THREE.Group();
  root.name = 'Bill_Form_TRex';
  root.visible = false;

  const scaleGreen = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#2d4a26', roughness: 0.72, flatShading: true }));
  const stripeDark = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#1b2e17', roughness: 0.8, flatShading: true }));
  const bellyTan = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#a3b18a', roughness: 0.82, flatShading: true }));
  const ridgeAmber = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.45, metalness: 0.25, flatShading: true }));
  const fangMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  const mouthRed = new THREE.MeshBasicMaterial({ color: '#7f1d1d' });

  const body = new THREE.Group();
  body.position.y = 1.38;
  root.add(body);

  // Towering forward-tilted Tyrannosaurus torso
  const torsoMain = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 1.56), scaleGreen);
  torsoMain.position.set(0, 0.22, 0.08);
  torsoMain.rotation.x = -0.18;
  torsoMain.castShadow = true;
  const underBelly = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.26, 1.38), bellyTan);
  underBelly.position.set(0, -0.22, 0.14);
  underBelly.rotation.x = -0.18;
  body.add(torsoMain, underBelly);

  // Dorsal apex ridge spikes along back
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), ridgeAmber);
    spike.position.set(0, 0.74 - i * 0.06, 0.48 - i * 0.34);
    spike.rotation.x = -0.35;
    body.add(spike);
  }

  // Thick muscular neck + COLOSSAL T-Rex Head + Snapping Jaw with Fangs!
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.86);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.56), scaleGreen);
  neck.position.set(0, -0.05, -0.12);
  neck.rotation.x = 0.45;
  head.add(neck);

  const upperSkull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.98), scaleGreen);
  upperSkull.position.set(0, 0.3, 0.42);
  upperSkull.castShadow = true;
  const browCrest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.52), stripeDark);
  browCrest.position.set(0, 0.52, 0.24);
  const mouthInside = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.76), mouthRed);
  mouthInside.position.set(0, 0.08, 0.45);
  head.add(upperSkull, browCrest, mouthInside);

  // Blazing predator eyes
  [-0.35, 0.35].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.14), eyeMat);
    eye.position.set(ex, 0.4, 0.28);
    head.add(eye);
  });

  // Upper fangs
  for (const fx of [-0.24, 0.24]) {
    for (const fz of [0.46, 0.66, 0.84]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.15, 4), fangMat);
      fang.position.set(fx, 0.04, fz);
      fang.rotation.x = Math.PI;
      head.add(fang);
    }
  }

  // Articulated snapping Lower Jaw!
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.08, 0.1);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.84), bellyTan);
  lowerJaw.position.set(0, -0.08, 0.34);
  jaw.add(lowerJaw);
  for (const fx of [-0.2, 0.2]) {
    for (const fz of [0.36, 0.58]) {
      const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 4), fangMat);
      lFang.position.set(fx, 0.05, fz);
      jaw.add(lFang);
    }
  }
  head.add(jaw);

  // Iconic tiny two-clawed T-Rex forelimbs
  function makeTinyArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * 0.46, -0.02, 0.66);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), scaleGreen);
    upper.position.set(0, -0.12, 0.06);
    upper.rotation.x = -0.55;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), fangMat);
    claw.position.set(0, -0.24, 0.2);
    claw.rotation.x = 1.2;
    arm.add(upper, claw);
    body.add(arm);
    return arm;
  }
  const leftArm = makeTinyArm(-1);
  const rightArm = makeTinyArm(1);

  // Massive muscular T-Rex hind legs grounded cleanly at y = 0
  function makeRexLeg(side: -1 | 1): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(side * 0.48, -0.14, -0.08);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.56), stripeDark);
    thigh.position.set(0, -0.3, 0.02);
    thigh.rotation.x = -0.25;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.32), scaleGreen);
    shin.position.set(0, -0.82, -0.08);
    shin.rotation.x = 0.22;
    shin.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.58), stripeDark);
    foot.position.set(0, -1.15, 0.12);
    // 3 big toe claws
    for (const cx of [-0.14, 0, 0.14]) {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 4), fangMat);
      toe.position.set(cx, -1.18, 0.44);
      toe.rotation.x = Math.PI / 2;
      leg.add(toe);
    }
    leg.add(thigh, shin, foot);
    body.add(leg);
    return leg;
  }
  const leftLeg = makeRexLeg(-1);
  const rightLeg = makeRexLeg(1);

  // Long counterbalancing segmented T-Rex tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.18, -0.74);
  const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.92), scaleGreen);
  tailBase.position.set(0, 0.02, -0.42);
  tailBase.castShadow = true;
  const tailMid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.9), stripeDark);
  tailMid.position.set(0, 0.04, -1.22);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 5), scaleGreen);
  tailTip.position.set(0, 0.05, -2.02);
  tailTip.rotation.x = -Math.PI / 2;
  tail.add(tailBase, tailMid, tailTip);
  body.add(tail);

  return { root, body, head, jaw, leftArm, rightArm, leftLeg, rightLeg, tail, baseBodyY: 1.38 };
}

export function buildAllBeastForms(root: THREE.Group): BeastFormsMap {
  const gorilla = buildGorillaRig();
  const panda = buildPandaRig();
  const rhino = buildRhinoRig();
  const trex = buildTRexRig();
  root.add(gorilla.root, panda.root, rhino.root, trex.root);
  return { gorilla, panda, rhino, trex };
}

/**
 * Animates the currently active 3D beast form smoothly every frame with zero allocations.
 */
export function animateBeastForm(
  rig: BeastFormRig,
  form: Exclude<BeastForm, 'none'>,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  const spd = 14;
  let bodyY = rig.baseBodyY;
  let bodyPitch = 0;
  let bodyRoll = 0;
  let headPitch = 0;
  let jawOpen = 0.08 + Math.sin(elapsed * 3.5) * 0.04;
  let lArmX = -0.25;
  let rArmX = -0.25;
  let lLegX = 0;
  let rLegX = 0;
  let tailYaw = Math.sin(elapsed * 3.2) * 0.24;

  const isMoving =
    clip === 'walk' || clip === 'run' || clip === 'strafe_l' || clip === 'strafe_r' || clip === 'retreat';
  const isAttacking =
    clip === 'punch' || clip === 'kick' || clip === 'heavy' || clip === 'grab' || clip === 'cast';

  if (clip === 'idle' || clip === 'charge') {
    bodyY += Math.sin(elapsed * 4.2) * 0.045;
    if (form === 'gorilla') {
      // Iconic chest-pounding rhythm when charging/idle
      const beat = Math.sin(elapsed * (clip === 'charge' ? 14 : 5));
      lArmX = -0.9 + beat * 0.35;
      rArmX = -0.9 - beat * 0.35;
    } else if (form === 'trex') {
      headPitch = Math.sin(elapsed * 2.5) * 0.08;
      jawOpen = clip === 'charge' ? 0.42 : 0.14 + Math.sin(elapsed * 3.8) * 0.06;
    }
  } else if (isMoving) {
    const freq = clip === 'run' ? 12 : 8;
    const sw = Math.sin(elapsed * freq);
    lLegX = sw * 0.58;
    rLegX = -sw * 0.58;
    lArmX = -sw * 0.45;
    rArmX = sw * 0.45;
    bodyY += Math.abs(sw) * (form === 'rhino' ? 0.1 : 0.075);
    bodyPitch = form === 'rhino' ? 0.14 : 0.1;
    tailYaw = sw * 0.42;
  } else if (isAttacking) {
    const p = Math.min(1, clipTime / 0.36);
    const strike = Math.sin(p * Math.PI);
    if (form === 'gorilla') {
      // Overhead double-fist gorilla smash!
      lArmX = -2.4 + strike * 2.6;
      rArmX = -2.4 + strike * 2.6;
      bodyPitch = -0.25 + strike * 0.58;
      bodyY += (1 - strike) * 0.22;
    } else if (form === 'panda') {
      // Heavy spinning bear slam / belly bump!
      bodyRoll = strike * 0.35;
      bodyPitch = -0.15 + strike * 0.38;
      lArmX = -1.6 + strike * 1.4;
      rArmX = -0.6 - strike * 1.1;
    } else if (form === 'rhino') {
      // Lowered head upward horn gore thrust!
      headPitch = 0.35 - strike * 0.72;
      bodyPitch = 0.2 - strike * 0.25;
      lLegX = strike * 0.55;
      rLegX = -strike * 0.55;
    } else if (form === 'trex') {
      // Colossal T-Rex lunge chomp + tail whip!
      bodyPitch = 0.28 * strike;
      headPitch = 0.22 * strike;
      jawOpen = 0.12 + strike * 0.62;
      tailYaw = Math.sin(p * Math.PI * 2) * 0.85;
    }
  } else if (clip === 'block') {
    bodyY -= 0.1;
    lArmX = -1.2;
    rArmX = -1.2;
    headPitch = 0.25;
  } else if (clip === 'hit') {
    bodyPitch = -0.32;
    headPitch = -0.25;
    jawOpen = 0.45;
  } else if (clip === 'knockdown' || clip === 'ko') {
    bodyY = 0.45;
    bodyRoll = Math.PI * 0.44;
    headPitch = 0.2;
  } else if (clip === 'victory') {
    bodyY += Math.abs(Math.sin(elapsed * 5.2)) * 0.12;
    if (form === 'gorilla') {
      lArmX = -2.1 + Math.sin(elapsed * 12) * 0.45;
      rArmX = -2.1 - Math.sin(elapsed * 12) * 0.45;
    } else if (form === 'trex') {
      headPitch = -0.35;
      jawOpen = 0.55 + Math.sin(elapsed * 9) * 0.12;
    } else {
      headPitch = -0.25 + Math.sin(elapsed * 6) * 0.15;
    }
  }

  rig.body.position.y = damp(rig.body.position.y, bodyY + airHeight, spd, dt);
  rig.body.rotation.x = damp(rig.body.rotation.x, bodyPitch, spd, dt);
  rig.body.rotation.z = damp(rig.body.rotation.z, bodyRoll, spd, dt);
  rig.head.rotation.x = damp(rig.head.rotation.x, headPitch, spd, dt);

  if (rig.jaw) {
    rig.jaw.rotation.x = damp(rig.jaw.rotation.x, jawOpen, spd + 4, dt);
  }
  if (rig.leftArm) rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lArmX, spd, dt);
  if (rig.rightArm) rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rArmX, spd, dt);
  rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, lLegX, spd, dt);
  rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, rLegX, spd, dt);
  if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = damp(rig.frontLeftLeg.rotation.x, -lLegX, spd, dt);
  if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = damp(rig.frontRightLeg.rotation.x, -rLegX, spd, dt);
  if (rig.tail) rig.tail.rotation.y = damp(rig.tail.rotation.y, tailYaw, spd, dt);
}
