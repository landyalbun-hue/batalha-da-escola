import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';

export interface KaijuEvolutionStageInfo {
  stage: number; // 0 (Mini) .. 5 (5ª Evolução at Lv.80)
  minLevel: number;
  name: string;
  shortLabel: string;
  scale: number; // relative to student height (~1.80m = 1.0)
  radius: number;
  baseHp: number;
  meleeDmg: number;
  lightningDmg: number;
}

export const KAIJU_EVOLUTION_STAGES: KaijuEvolutionStageInfo[] = [
  {
    stage: 0,
    minLevel: 1,
    name: 'Mini Kaiju',
    shortLabel: 'Base (Nv.1)',
    scale: 0.42,
    radius: 0.42,
    baseHp: 68,
    meleeDmg: 14,
    lightningDmg: 16,
  },
  {
    stage: 1,
    minLevel: 5,
    name: 'Kaiju Jovem',
    shortLabel: '1ª Ev. (Nv.5)',
    scale: 0.68,
    radius: 0.56,
    baseHp: 96,
    meleeDmg: 19,
    lightningDmg: 22,
  },
  {
    stage: 2,
    minLevel: 20,
    name: 'Kaiju Caçador',
    shortLabel: '2ª Ev. (Nv.20)',
    scale: 1.0,
    radius: 0.72,
    baseHp: 132,
    meleeDmg: 24,
    lightningDmg: 28,
  },
  {
    stage: 3,
    minLevel: 40,
    name: 'Kaiju Predador',
    shortLabel: '3ª Ev. (Nv.40)',
    scale: 1.34,
    radius: 0.88,
    baseHp: 175,
    meleeDmg: 30,
    lightningDmg: 35,
  },
  {
    stage: 4,
    minLevel: 60,
    name: 'Kaiju Tirano',
    shortLabel: '4ª Ev. (Nv.60)',
    scale: 1.68,
    radius: 1.02,
    baseHp: 225,
    meleeDmg: 36,
    lightningDmg: 42,
  },
  {
    stage: 5,
    minLevel: 80,
    name: 'Kaiju Soberano',
    shortLabel: '5ª Ev. (Nv.80 · 2×)',
    scale: 2.02,
    radius: 1.18,
    baseHp: 290,
    meleeDmg: 44,
    lightningDmg: 50,
  },
];

export const KAIJU_MEGA_MIN_LEVEL = 90;
export const KAIJU_MEGA_SCALE = 2.36;

export function getKaijuEvolutionStage(studentLevel: number): number {
  const lv = Math.max(1, studentLevel || 1);
  if (lv >= 80) return 5;
  if (lv >= 60) return 4;
  if (lv >= 40) return 3;
  if (lv >= 20) return 2;
  if (lv >= 5) return 1;
  return 0;
}

export function getKaijuEvolutionInfo(studentLevel: number): KaijuEvolutionStageInfo {
  return KAIJU_EVOLUTION_STAGES[getKaijuEvolutionStage(studentLevel)];
}

export function canKaijuMegaEvolve(studentLevel: number): boolean {
  return (studentLevel || 1) >= KAIJU_MEGA_MIN_LEVEL;
}

export interface KaijuRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tail1: THREE.Group;
  tail2: THREE.Group;
  tail3: THREE.Group;
  stageGroups: THREE.Group[]; // indices 0..4 correspond to evolutions 1..5
  megaGroup: THREE.Group;
  megaLeftWing: THREE.Group;
  megaRightWing: THREE.Group;
  megaHalo: THREE.Group;
  groundRing: THREE.Mesh;
  groundRingMat: THREE.MeshBasicMaterial;
  dorsalGlowMat: THREE.MeshStandardMaterial;
  eyeGlowMat: THREE.MeshBasicMaterial;
  hideMat: THREE.MeshStandardMaterial;
  currentScale: number;
  basePelvisY: number;
  dispose: () => void;
}

/**
 * Builds an articulated PS1 low-poly purple, electric-blue, and obsidian-black Kaiju.
 * Unscaled height is ~1.80 units (1.0× student height), so scaling by 0.42 produces a tiny Mini Kaiju,
 * scaling by 2.02 (Lv.80 / 5ª Evolução) produces a towering 2× student-height Kaiju,
 * and Mega Evolution (Lv.90+) scales to 2.36× with plasma wings & spinning thunder halo!
 */
export function buildKaijuRig(initialStage = 0, initialMega = false): KaijuRig {
  const root = new THREE.Group();
  root.name = 'Morkai_Kaiju';

  const hideMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#11121c', // obsidian black
      roughness: 0.72,
      metalness: 0.16,
      flatShading: true,
    }),
  );

  const armorBlackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1d1c2e', // dark charcoal-indigo plates
      roughness: 0.56,
      metalness: 0.28,
      flatShading: true,
    }),
  );

  const purpleScaleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#6d28d9', // royal kaiju purple
      emissive: '#3b0764',
      emissiveIntensity: 0.22,
      roughness: 0.52,
      metalness: 0.22,
      flatShading: true,
    }),
  );

  const neonPurpleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: '#7e22ce',
      emissiveIntensity: 0.48,
      roughness: 0.34,
      metalness: 0.32,
      flatShading: true,
    }),
  );

  const dorsalGlowMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8', // electric blue
      emissive: '#2563eb',
      emissiveIntensity: 0.75,
      roughness: 0.26,
      metalness: 0.35,
      flatShading: true,
    }),
  );

  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });

  const groundRingMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 18), groundRingMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.03;
  root.add(groundRing);

  const basePelvisY = 0.62;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  // Pelvis / Hips
  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.5), hideMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const bellyLower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.14), purpleScaleMat);
  bellyLower.position.set(0, -0.02, 0.24);
  pelvis.add(bellyLower);

  // Heavy Kaiju Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.12, 0.02);
  pelvis.add(torso);

  const chestMain = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.56), hideMat);
  chestMain.position.set(0, 0.36, 0.04);
  chestMain.castShadow = true;
  torso.add(chestMain);

  // Segmented Purple Kaiju Belly Plates
  for (let i = 0; i < 3; i++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46 - i * 0.04, 0.15, 0.12), purpleScaleMat);
    plate.position.set(0, 0.16 + i * 0.18, 0.31);
    torso.add(plate);
  }

  // Glowing Electric-Blue Chest Core
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), dorsalGlowMat);
  chestCore.position.set(0, 0.44, 0.34);
  chestCore.scale.set(1.15, 0.9, 0.55);
  torso.add(chestCore);

  // Base Dorsal Spines (visible even on Mini Kaiju!)
  for (let i = 0; i < 3; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26 + (i === 1 ? 0.08 : 0), 4), dorsalGlowMat);
    spine.position.set(0, 0.18 + i * 0.2, -0.28);
    spine.rotation.x = -0.82;
    torso.add(spine);
  }

  // Neck & Fierce Reptilian Kaiju Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.68, 0.12);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.34), hideMat);
  neckMesh.position.set(0, 0.12, 0.04);
  neckMesh.rotation.x = 0.18;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.28, 0.12);
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.46), hideMat);
  skull.position.set(0, 0.06, 0.08);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.34), armorBlackMat);
  snout.position.set(0, 0.02, 0.38);
  head.add(snout);

  // Brow ridges in purple
  ([-0.15, 0.15] as const).forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.26), purpleScaleMat);
    brow.position.set(bx, 0.17, 0.2);
    brow.rotation.z = bx < 0 ? 0.2 : -0.2;
    head.add(brow);
  });

  // Glowing Electric-Blue Kaiju Eyes
  ([-0.13, 0.13] as const).forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.08), eyeGlowMat);
    eye.position.set(ex, 0.09, 0.31);
    head.add(eye);
  });

  // Upper Fangs
  ([-0.1, 0, 0.1] as const).forEach((fx) => {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 4), fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(fx, -0.09, 0.47);
    head.add(fang);
  });

  // Articulated Lower Jaw (opens when roaring / firing lightning!)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.12);
  head.add(jaw);

  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.42), purpleScaleMat);
  jawMesh.position.set(0, -0.04, 0.22);
  jaw.add(jawMesh);

  ([-0.085, 0.085] as const).forEach((fx) => {
    const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 4), fangMat);
    lFang.position.set(fx, 0.04, 0.36);
    jaw.add(lFang);
  });

  // Muscular Clawed Kaiju Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 0.52, 0.14);
    torso.add(arm);

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), purpleScaleMat);
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), hideMat);
    upper.position.set(side * 0.04, -0.18, 0.08);
    upper.rotation.x = -0.45;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.3, 0.19), armorBlackMat);
    forearm.position.set(side * 0.06, -0.34, 0.24);
    forearm.rotation.x = -1.1;
    arm.add(forearm);

    // 3 sharp purple-blue claws
    ([-0.055, 0, 0.055] as const).forEach((cx) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 4), dorsalGlowMat);
      claw.position.set(side * 0.06 + cx, -0.37, 0.42);
      claw.rotation.x = Math.PI / 2.2;
      arm.add(claw);
    });

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Heavy Dinosaurian Stomping Legs (grounded flush at y = 0!)
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.24, -0.02, 0);
    pelvis.add(leg);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.3), hideMat);
    thigh.position.set(0, -0.18, 0.02);
    thigh.castShadow = true;
    leg.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.14), purpleScaleMat);
    kneePad.position.set(0, -0.3, 0.14);
    leg.add(kneePad);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.22), armorBlackMat);
    shin.position.set(0, -0.44, -0.02);
    shin.castShadow = true;
    leg.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), hideMat);
    foot.position.set(0, -0.54, 0.08);
    leg.add(foot);

    // 3 toe claws
    ([-0.07, 0, 0.07] as const).forEach((tx) => {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 4), purpleScaleMat);
      toe.position.set(tx, -0.55, 0.28);
      toe.rotation.x = Math.PI / 2;
      leg.add(toe);
    });

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // 3-Segment Articulated Sweeping Kaiju Tail
  const tail1 = new THREE.Group();
  tail1.position.set(0, -0.02, -0.26);
  pelvis.add(tail1);

  const tSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.48), hideMat);
  tSeg1.position.set(0, -0.04, -0.22);
  tSeg1.rotation.x = -0.22;
  tail1.add(tSeg1);

  const tSpine1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), dorsalGlowMat);
  tSpine1.position.set(0, 0.12, -0.24);
  tSpine1.rotation.x = -0.7;
  tail1.add(tSpine1);

  const tail2 = new THREE.Group();
  tail2.position.set(0, -0.1, -0.46);
  tail1.add(tail2);

  const tSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.48), armorBlackMat);
  tSeg2.position.set(0, -0.03, -0.22);
  tail2.add(tSeg2);

  const tSpine2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), purpleScaleMat);
  tSpine2.position.set(0, 0.1, -0.22);
  tSpine2.rotation.x = -0.75;
  tail2.add(tSpine2);

  const tail3 = new THREE.Group();
  tail3.position.set(0, -0.04, -0.46);
  tail2.add(tail3);

  const tTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 5), purpleScaleMat);
  tTip.position.set(0, 0, -0.24);
  tTip.rotation.x = -Math.PI / 2;
  tail3.add(tTip);

  // =========================================================================
  // PROGRESSIVE EVOLUTION PARTS (STAGES 1..5 unlocked at Lv 5, 20, 40, 60, 80)
  // =========================================================================
  const stageGroups: THREE.Group[] = [];

  // Stage 1 (Lv.5 — 1ª Evolução): Nasal horn + twin dorsal crystals
  const stage1Group = new THREE.Group();
  const nasalHorn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), neonPurpleMat);
  nasalHorn.position.set(0, 0.16, 0.44);
  nasalHorn.rotation.x = 0.45;
  head.add(stage1Group);
  stage1Group.add(nasalHorn);
  stageGroups.push(stage1Group);

  // Stage 2 (Lv.20 — 2ª Evolução): Double-row electric-blue dorsal ridges + chin spike
  const stage2Group = new THREE.Group();
  torso.add(stage2Group);
  ([-0.17, 0.17] as const).forEach((sx) => {
    for (let i = 0; i < 3; i++) {
      const sideFin = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28 + i * 0.04, 4), dorsalGlowMat);
      sideFin.position.set(sx, 0.16 + i * 0.2, -0.28);
      sideFin.rotation.set(-0.75, 0, sx < 0 ? 0.35 : -0.35);
      stage2Group.add(sideFin);
    }
  });
  stageGroups.push(stage2Group);

  // Stage 3 (Lv.40 — 3ª Evolução): Curved purple head horns + armored shoulder spikes
  const stage3Group = new THREE.Group();
  head.add(stage3Group);
  ([-1, 1] as const).forEach((side) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 5), neonPurpleMat);
    horn.position.set(side * 0.2, 0.26, -0.05);
    horn.rotation.set(-0.68, 0, side * -0.45);
    stage3Group.add(horn);
  });
  const stage3Torso = new THREE.Group();
  torso.add(stage3Torso);
  ([-1, 1] as const).forEach((side) => {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.32), armorBlackMat);
    pauldron.position.set(side * 0.44, 0.62, 0.08);
    pauldron.rotation.z = side * -0.25;
    const pSpike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 4), dorsalGlowMat);
    pSpike.position.set(side * 0.54, 0.74, 0.08);
    pSpike.rotation.z = side * -0.5;
    stage3Torso.add(pauldron, pSpike);
  });
  stage3Group.userData.extra = stage3Torso;
  stageGroups.push(stage3Group);

  // Stage 4 (Lv.60 — 4ª Evolução): Giant purple-blue jagged dorsal reactor plates & electrified tail crystal
  const stage4Group = new THREE.Group();
  torso.add(stage4Group);
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.44 + (i === 2 ? 0.14 : 0), 4),
      i % 2 === 0 ? dorsalGlowMat : neonPurpleMat,
    );
    plate.position.set(0, 0.1 + i * 0.2, -0.34);
    plate.rotation.x = -0.92;
    stage4Group.add(plate);
  }
  const stage4Tail = new THREE.Group();
  tail3.add(stage4Tail);
  const tailCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), dorsalGlowMat);
  tailCrystal.position.set(0, 0, -0.46);
  tailCrystal.scale.set(0.9, 0.9, 1.5);
  stage4Tail.add(tailCrystal);
  stage4Group.userData.extra = stage4Tail;
  stageGroups.push(stage4Group);

  // Stage 5 (Lv.80 — 5ª Evolução, 2× altura de um aluno!): Sovereign crown horns & colossal back spires
  const stage5Group = new THREE.Group();
  torso.add(stage5Group);
  ([-1, 1] as const).forEach((side) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.68, 5), dorsalGlowMat);
    spire.position.set(side * 0.28, 0.68, -0.34);
    spire.rotation.set(-0.62, 0, side * -0.42);
    stage5Group.add(spire);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 4), neonPurpleMat);
    crest.position.set(side * 0.22, 0.42, -0.36);
    crest.rotation.set(-0.85, 0, side * -0.32);
    stage5Group.add(crest);
  });
  const stage5Head = new THREE.Group();
  head.add(stage5Head);
  ([-1, 1] as const).forEach((side) => {
    const crownHorn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.5, 5), dorsalGlowMat);
    crownHorn.position.set(side * 0.28, 0.34, -0.14);
    crownHorn.rotation.set(-0.82, 0, side * -0.62);
    stage5Head.add(crownHorn);
  });
  stage5Group.userData.extra = stage5Head;
  stageGroups.push(stage5Group);

  // =========================================================================
  // MEGA EVOLUÇÃO (Lv.90+ mid-battle transformation!):
  // Electric plasma wings + rotating thunder crown halo + storm aura rings!
  // =========================================================================
  const megaGroup = new THREE.Group();
  megaGroup.visible = initialMega;
  torso.add(megaGroup);

  const wingBlueMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wingPurpleMat = new THREE.MeshBasicMaterial({
    color: '#c084fc',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const buildMegaWing = (side: -1 | 1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.34, 0.56, -0.26);

    // 3 jagged electric energy feathers/blades per wing
    for (let i = 0; i < 3; i++) {
      const len = 1.05 - i * 0.22;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.14 - i * 0.02, len, 4),
        i % 2 === 0 ? wingBlueMat : wingPurpleMat,
      );
      blade.position.set(side * (0.48 - i * 0.08), 0.22 - i * 0.24, -0.16 - i * 0.06);
      blade.rotation.set(-0.25, 0, side * (-1.18 - i * 0.26));
      wing.add(blade);
    }
    megaGroup.add(wing);
    return wing;
  };

  const megaLeftWing = buildMegaWing(-1);
  const megaRightWing = buildMegaWing(1);

  // Spinning Electric Thunder Halo behind shoulders
  const megaHalo = new THREE.Group();
  megaHalo.position.set(0, 0.76, -0.44);
  megaGroup.add(megaHalo);

  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.042, 6, 18), wingBlueMat);
  megaHalo.add(haloRing);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), wingPurpleMat);
    bolt.position.set(Math.cos(ang) * 0.68, Math.sin(ang) * 0.68, 0);
    megaHalo.add(bolt);
  }

  // Apply initial evolution visibility & scale
  const clampedStage = Math.max(0, Math.min(5, initialStage));
  const initScale = initialMega ? KAIJU_MEGA_SCALE : KAIJU_EVOLUTION_STAGES[clampedStage].scale;
  root.scale.setScalar(initScale);

  for (let i = 0; i < stageGroups.length; i++) {
    const show = clampedStage >= i + 1;
    stageGroups[i].visible = show;
    const extra = stageGroups[i].userData.extra as THREE.Group | undefined;
    if (extra) extra.visible = show;
  }

  const dispose = () => {
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  };

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    jaw,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tail1,
    tail2,
    tail3,
    stageGroups,
    megaGroup,
    megaLeftWing,
    megaRightWing,
    megaHalo,
    groundRing,
    groundRingMat,
    dorsalGlowMat,
    eyeGlowMat,
    hideMat,
    currentScale: initScale,
    basePelvisY,
    dispose,
  };
}

export function animateKaijuRig(
  rig: KaijuRig,
  params: {
    stage: number;
    isMega: boolean;
    isMoving: boolean;
    isAttacking: boolean;
    isCastingLightning: boolean;
    hitFlash: boolean;
    elapsed: number;
    dt: number;
  },
): void {
  const { stage, isMega, isMoving, isAttacking, isCastingLightning, hitFlash, elapsed, dt } = params;
  const clampedStage = Math.max(0, Math.min(5, stage));

  // Toggle evolution stage parts dynamically
  for (let i = 0; i < rig.stageGroups.length; i++) {
    const show = clampedStage >= i + 1;
    rig.stageGroups[i].visible = show;
    const extra = rig.stageGroups[i].userData.extra as THREE.Group | undefined;
    if (extra) extra.visible = show;
  }
  rig.megaGroup.visible = isMega;

  // Smoothly interpolate Kaiju scale (especially dramatic when Mega Evolution triggers mid-battle!)
  const targetScale = isMega ? KAIJU_MEGA_SCALE : KAIJU_EVOLUTION_STAGES[clampedStage].scale;
  rig.currentScale = THREE.MathUtils.damp(rig.currentScale, targetScale, 5.8, dt);
  rig.root.scale.setScalar(rig.currentScale);

  // Stomping walk cycle vs breathing idle
  const walkFreq = isMega ? 7.5 : Math.max(6.2, 10.5 - clampedStage * 0.65);
  const s = isMoving ? Math.sin(elapsed * walkFreq) : Math.sin(elapsed * 3.4);
  const legAmp = isMoving ? 0.52 : 0.06;

  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, s * legAmp, 12, dt);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -s * legAmp, 12, dt);
  rig.pelvis.position.y = THREE.MathUtils.damp(
    rig.pelvis.position.y,
    rig.basePelvisY + (isMoving ? Math.abs(Math.cos(elapsed * walkFreq)) * 0.065 : Math.sin(elapsed * 3.4) * 0.025),
    12,
    dt,
  );

  // Tail vigorous sway (whips harder when attacking!)
  const tailFreq = isAttacking ? 15 : isMoving ? 6.5 : 3.2;
  const tailAmp = isAttacking ? 0.55 : isMoving ? 0.34 : 0.18;
  rig.tail1.rotation.y = Math.sin(elapsed * tailFreq) * tailAmp;
  rig.tail2.rotation.y = Math.sin(elapsed * tailFreq - 0.8) * tailAmp * 1.25;
  rig.tail3.rotation.y = Math.sin(elapsed * tailFreq - 1.6) * tailAmp * 1.45;

  // Melee claw slash & jaw chomp vs lightning breath roar
  let torsoPitch = isMoving ? 0.22 : 0.12;
  let torsoYaw = 0;
  let lArmX = -0.25;
  let rArmX = -0.25;
  let jawOpen = 0.1 + Math.abs(Math.sin(elapsed * 3.5)) * 0.08;

  if (isCastingLightning) {
    torsoPitch = -0.18;
    jawOpen = 0.72 + Math.sin(elapsed * 26) * 0.08;
    lArmX = -0.75;
    rArmX = -0.75;
  } else if (isAttacking) {
    const slash = Math.sin(elapsed * 22);
    torsoPitch = 0.38;
    torsoYaw = slash * 0.52;
    lArmX = -1.35 + slash * 0.65;
    rArmX = -1.35 - slash * 0.65;
    jawOpen = 0.58;
  }

  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoPitch, 13, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoYaw, 13, dt);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmX, 14, dt);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmX, 14, dt);
  rig.jaw.rotation.x = THREE.MathUtils.damp(rig.jaw.rotation.x, jawOpen, 16, dt);

  // Dorsal electric-blue spine glow & hit flash feedback
  const chargeBoost = isCastingLightning ? 2.2 : isMega ? 1.55 : 0.55 + clampedStage * 0.16;
  rig.dorsalGlowMat.emissiveIntensity = chargeBoost + Math.sin(elapsed * (isMega ? 14 : 7)) * 0.35;
  rig.eyeGlowMat.color.setHex(isMega ? 0xe0f2fe : isCastingLightning ? 0x7dd3fc : 0x38bdf8);

  if (hitFlash) {
    rig.hideMat.emissive.setHex(0x9333ea);
    rig.hideMat.emissiveIntensity = 0.85;
  } else if (isMega) {
    rig.hideMat.emissive.setHex(0x3b0764);
    rig.hideMat.emissiveIntensity = 0.32 + Math.sin(elapsed * 12) * 0.1;
  } else {
    rig.hideMat.emissive.setHex(0x000000);
    rig.hideMat.emissiveIntensity = 0;
  }

  // Ground energy ring & Mega wings/halo animation
  rig.groundRing.rotation.z += dt * (isMega ? 4.2 : 1.6);
  rig.groundRingMat.color.setHex(isMega ? 0xc084fc : 0x38bdf8);
  rig.groundRingMat.opacity = isMega ? 0.78 : clampedStage >= 4 ? 0.55 : 0.38;

  if (isMega) {
    rig.megaHalo.rotation.z += dt * 3.8;
    const flap = Math.sin(elapsed * 7.5) * 0.22;
    rig.megaLeftWing.rotation.y = 0.25 + flap;
    rig.megaRightWing.rotation.y = -0.25 - flap;
  }
}
