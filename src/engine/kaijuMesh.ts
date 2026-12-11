import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';

export type KaijuAnimClip =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'dodge'
  | 'bite'
  | 'claw'
  | 'punch'
  | 'tail'
  | 'shock_shot'
  | 'breath'
  | 'block'
  | 'hit'
  | 'roar'
  | 'victory'
  | 'ko'
  | 'summon'
  | 'despawn'
  | 'mega_evolve';

export interface KaijuFormSpec {
  level: number;
  stage: number; // 0..5
  height: number; // real meters (Morkai is 1.70m)
  name: string;
  shortLabel: string;
  radius: number;
  baseHp: number;
  meleeDmg: number;
  lightningDmg: number;
  abilities: string[];
}

export const KAIJU_PALETTE = {
  armorBlack: '#15121C',
  secondaryPlate: '#30243D',
  orangeEnergy: '#FF7800',
  purpleCrystal: '#9400FF',
  electricity: '#D54AFF',
  luminousCore: '#FFB300',
} as const;

export const KAIJU_FORMS: KaijuFormSpec[] = [
  {
    level: 1,
    stage: 0,
    height: 0.3,
    name: 'Forma Inicial',
    shortLabel: 'Base (Nv.1 · 0,30m)',
    radius: 0.28,
    baseHp: 64,
    meleeDmg: 13,
    lightningDmg: 15,
    abilities: ['Mordida Elétrica', 'Pequeno Choque', 'Arranhão Eletrificado'],
  },
  {
    level: 5,
    stage: 1,
    height: 0.6,
    name: '1ª Evolução',
    shortLabel: '1ª Ev. (Nv.5 · 0,60m)',
    radius: 0.42,
    baseHp: 94,
    meleeDmg: 18,
    lightningDmg: 21,
    abilities: ['Garras Elétricas', 'Esfera Elétrica', 'Investida Rápida'],
  },
  {
    level: 20,
    stage: 2,
    height: 1.1,
    name: '2ª Evolução',
    shortLabel: '2ª Ev. (Nv.20 · 1,10m)',
    radius: 0.58,
    baseHp: 132,
    meleeDmg: 23,
    lightningDmg: 27,
    abilities: ['Rajada Elétrica', 'Chicote de Cauda', 'Impulso Elétrico'],
  },
  {
    level: 35,
    stage: 3,
    height: 1.7,
    name: '3ª Evolução',
    shortLabel: '3ª Ev. (Nv.35 · 1,70m)',
    radius: 0.76,
    baseHp: 178,
    meleeDmg: 29,
    lightningDmg: 34,
    abilities: ['Punho Elétrico', 'Barreira Elétrica', 'Descarga Paralisante'],
  },
  {
    level: 50,
    stage: 4,
    height: 2.5,
    name: '4ª Evolução',
    shortLabel: '4ª Ev. (Nv.50 · 2,50m)',
    radius: 0.96,
    baseHp: 232,
    meleeDmg: 36,
    lightningDmg: 42,
    abilities: ['Explosão Elétrica', 'Impacto Sísmico Eletrificado', 'Absorção de Eletricidade'],
  },
  {
    level: 75,
    stage: 5,
    height: 3.4,
    name: '5ª Evolução',
    shortLabel: '5ª Ev. (Nv.75 · 3,40m)',
    radius: 1.18,
    baseHp: 300,
    meleeDmg: 44,
    lightningDmg: 52,
    abilities: ['Sopro Elétrico', 'Tempestade de Raios', 'Golpe do Trovão', 'Campo Elétrico'],
  },
];

export const MEGA_FORM = {
  requiredLevel: 80,
  height: 4.5,
  radius: 1.48,
  duration: 30000, // 30 seconds initial duration
  maxUsesPerBattle: 1,
  attackMultiplier: 2.0, // +100% strength
  defenseMultiplier: 1.75, // +75% resistance
  speedMultiplier: 1.3, // +30% speed
  name: 'Mega Evolução',
  shortLabel: 'Mega (Nv.80 · 4,50m)',
  abilities: [
    'Punho do Trovão',
    'Sobrecarga',
    'Rugido Elétrico',
    'Domínio da Tempestade',
    'Apocalipse Voltaico',
  ],
} as const;

export const MEGA_SEQUENCE_DURATION = 3.2; // 10-step real-time transformation timeline in seconds

export function getKaijuForm(level: number): KaijuFormSpec {
  const validLevel = Math.max(1, Math.min(100, Math.floor(level || 1)));
  return [...KAIJU_FORMS].reverse().find((form) => validLevel >= form.level) || KAIJU_FORMS[0];
}

export function getKaijuEvolutionStage(studentLevel: number): number {
  return getKaijuForm(studentLevel).stage;
}

export function canKaijuMegaEvolve(studentLevel: number): boolean {
  return (studentLevel || 1) >= MEGA_FORM.requiredLevel;
}

/**
 * Mastery bonus from level 80 to 100: improves Mega control (longer effective duration, lower exhaustion).
 */
export function getMegaMasteryFactor(studentLevel: number): number {
  return Math.max(0, Math.min(1, ((studentLevel || 1) - MEGA_FORM.requiredLevel) / 20));
}

// Per-stage distinct anatomical proportions (index 0..5 = permanent stages, index 6 = Mega!)
interface StageAnatomy {
  height: number;
  headScale: number;
  torsoW: number;
  torsoD: number;
  shoulderX: number;
  armScale: number;
  legBulk: number;
  tailScale: number;
  spineScale: number;
  fissureGlow: number;
  arcCount: number;
}

const STAGE_ANATOMY: StageAnatomy[] = [
  // Stage 0 (Lv.1 · 0.30m): Small chibi body, proportionally larger head, short arms & spines, few fissures
  { height: 0.3, headScale: 1.48, torsoW: 0.82, torsoD: 0.85, shoulderX: 0.34, armScale: 0.72, legBulk: 0.86, tailScale: 0.68, spineScale: 0.56, fissureGlow: 0.75, arcCount: 1 },
  // Stage 1 (Lv.5 · 0.60m): Developed legs, longer tail, initial armor plates, clearer spines
  { height: 0.6, headScale: 1.24, torsoW: 0.92, torsoD: 0.92, shoulderX: 0.38, armScale: 0.84, legBulk: 0.96, tailScale: 0.88, spineScale: 0.78, fissureGlow: 0.95, arcCount: 2 },
  // Stage 2 (Lv.20 · 1.10m): Athletic build, larger arms, developed jaw, elongated spines
  { height: 1.1, headScale: 1.08, torsoW: 1.0, torsoD: 1.0, shoulderX: 0.42, armScale: 0.96, legBulk: 1.02, tailScale: 1.0, spineScale: 1.02, fissureGlow: 1.15, arcCount: 3 },
  // Stage 3 (Lv.35 · 1.70m): Same height as Morkai, humanoid reptilian armored chest & muscular arms
  { height: 1.7, headScale: 0.98, torsoW: 1.1, torsoD: 1.08, shoulderX: 0.47, armScale: 1.08, legBulk: 1.08, tailScale: 1.08, spineScale: 1.18, fissureGlow: 1.35, arcCount: 4 },
  // Stage 4 (Lv.50 · 2.50m): Robust heavy shoulders, broad armor, powerful tail, intense orange fissures
  { height: 2.5, headScale: 0.94, torsoW: 1.24, torsoD: 1.18, shoulderX: 0.54, armScale: 1.18, legBulk: 1.2, tailScale: 1.18, spineScale: 1.36, fissureGlow: 1.6, arcCount: 5 },
  // Stage 5 (Lv.75 · 3.40m): 2x Morkai height! Extremely muscular, full organic armor, huge crystal spines
  { height: 3.4, headScale: 0.92, torsoW: 1.36, torsoD: 1.28, shoulderX: 0.6, armScale: 1.26, legBulk: 1.3, tailScale: 1.26, spineScale: 1.56, fissureGlow: 1.85, arcCount: 6 },
  // Mega (Lv.80 · 4.50m): Colossal apex Kaiju — giant curved purple horns, blazing fissures, massive crystals (NO WINGS!)
  { height: 4.5, headScale: 0.96, torsoW: 1.5, torsoD: 1.4, shoulderX: 0.68, armScale: 1.36, legBulk: 1.42, tailScale: 1.38, spineScale: 1.9, fissureGlow: 2.55, arcCount: 8 },
];

// Normalized model unscaled height is 1.70m (matching Morkai at scale 1.0)
const BASE_UNSCALED_HEIGHT = 1.7;

export interface KaijuRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  tail1: THREE.Group;
  tail2: THREE.Group;
  tail3: THREE.Group;
  dorsalGroup: THREE.Group;
  stageGroups: THREE.Group[][]; // [0..4] for stages 1..5
  megaArmorParts: THREE.Group[];
  megaHornsGroup: THREE.Group;
  electricArcs: THREE.Line[];
  megaStrikeBolts: THREE.Line[];
  megaShockRing: THREE.Mesh;
  megaShockMat: THREE.MeshBasicMaterial;
  groundRing: THREE.Mesh;
  groundRingMat: THREE.MeshBasicMaterial;
  armorMat: THREE.MeshStandardMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  fissureMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  arcMat: THREE.LineBasicMaterial;
  basePelvisY: number;
  currentScale: number;
  currentHeight: number;
  arcRefreshTimer: number;
  dispose: () => void;
}

function createElectricArcLine(segments: number, material: THREE.LineBasicMaterial): THREE.Line {
  const positions = new Float32Array((segments + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(geo, material);
  line.frustumCulled = false;
  return line;
}

function updateJaggedLine(
  line: THREE.Line,
  start: THREE.Vector3,
  end: THREE.Vector3,
  jitter: number,
): void {
  const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  const count = attr.count;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = THREE.MathUtils.lerp(start.x, end.x, t);
    const y = THREE.MathUtils.lerp(start.y, end.y, t);
    const z = THREE.MathUtils.lerp(start.z, end.z, t);
    const edgeFade = Math.sin(t * Math.PI);
    attr.setXYZ(
      i,
      x + (Math.random() - 0.5) * jitter * edgeFade,
      y + (Math.random() - 0.5) * jitter * edgeFade,
      z + (Math.random() - 0.5) * jitter * edgeFade,
    );
  }
  attr.needsUpdate = true;
}

/**
 * Builds the articulated PS1 Low-Poly bipedal reptilian Electric Kaiju (NO WINGS!).
 * Strictly follows the attached reference sheets & palette:
 * - Black organic armor (#15121C) + secondary plates (#30243D)
 * - Neon orange energy fissures (#FF7800) + luminous core (#FFB300)
 * - Glowing purple crystal dorsal spines & claws (#9400FF)
 * - Dynamic segmented purple lightning arcs (#D54AFF)
 * - Distinct anatomical geometry, armor, muscles, spines, and Mega curved purple horns!
 */
export function buildKaijuRig(initialStage = 0, initialMega = false): KaijuRig {
  const root = new THREE.Group();
  root.name = 'Morkai_Kaiju_V2';

  const armorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: KAIJU_PALETTE.armorBlack,
      roughness: 0.64,
      metalness: 0.24,
      flatShading: true,
    }),
  );
  const secondaryMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: KAIJU_PALETTE.secondaryPlate,
      roughness: 0.52,
      metalness: 0.34,
      flatShading: true,
    }),
  );
  const fissureMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: KAIJU_PALETTE.orangeEnergy,
      emissive: KAIJU_PALETTE.orangeEnergy,
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  const coreMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: KAIJU_PALETTE.luminousCore,
      emissive: KAIJU_PALETTE.orangeEnergy,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  const crystalMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: KAIJU_PALETTE.purpleCrystal,
      emissive: KAIJU_PALETTE.purpleCrystal,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.35,
      flatShading: true,
    }),
  );
  const eyeMat = new THREE.MeshBasicMaterial({ color: KAIJU_PALETTE.luminousCore });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#e9d5ff' });

  const arcMat = new THREE.LineBasicMaterial({
    color: KAIJU_PALETTE.electricity,
    transparent: true,
    opacity: 0.92,
  });

  const groundRingMat = new THREE.MeshBasicMaterial({
    color: KAIJU_PALETTE.electricity,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 18), groundRingMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.025;
  root.add(groundRing);

  // Expanding shockwave ring for Mega Evolution Step 8
  const megaShockMat = new THREE.MeshBasicMaterial({
    color: KAIJU_PALETTE.electricity,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const megaShockRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.0, 24), megaShockMat);
  megaShockRing.rotation.x = -Math.PI / 2;
  megaShockRing.position.y = 0.08;
  megaShockRing.visible = false;
  root.add(megaShockRing);

  // Progressive stage geometry buckets: stageGroups[0]=Stage1, ..., stageGroups[4]=Stage5
  const stageGroups: THREE.Group[][] = [[], [], [], [], []];
  const registerStageGroup = (stageIndex1Based: number, parent: THREE.Object3D): THREE.Group => {
    const g = new THREE.Group();
    parent.add(g);
    stageGroups[stageIndex1Based - 1].push(g);
    return g;
  };
  const megaArmorParts: THREE.Group[] = [];
  const registerMegaGroup = (parent: THREE.Object3D): THREE.Group => {
    const g = new THREE.Group();
    g.visible = initialMega;
    parent.add(g);
    megaArmorParts.push(g);
    return g;
  };

  // Base unscaled pelvis at y = 0.68 -> total height ~1.70m at scale = 1.0
  const basePelvisY = 0.68;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  // Angular obsidian pelvis + waist plates
  const pelvisCore = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.34), armorMat);
  pelvisCore.castShadow = true;
  pelvis.add(pelvisCore);

  const waistPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), secondaryMat);
  waistPlate.position.set(0, -0.02, 0.17);
  pelvis.add(waistPlate);

  // =========================================================================
  // TORSO (Angular black carapace + glowing neon-orange Y/bolt chest fissures + purple dorsal crystals)
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0.02);
  pelvis.add(torso);

  const absBlock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.3), armorMat);
  absBlock.position.set(0, 0.14, 0);
  absBlock.castShadow = true;
  torso.add(absBlock);

  const chestBlock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.4), armorMat);
  chestBlock.position.set(0, 0.42, 0.03);
  chestBlock.castShadow = true;
  torso.add(chestBlock);

  // Iconic Neon-Orange Stored-Energy Chest Fissure Pattern (Y-bolt + sternum core matching all 3 sheets!)
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), coreMat);
  chestCore.position.set(0, 0.38, 0.235);
  chestCore.scale.set(1.0, 1.35, 0.45);
  torso.add(chestCore);

  const chestVLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.035), fissureMat);
  chestVLeft.position.set(-0.11, 0.48, 0.23);
  chestVLeft.rotation.z = -0.45;
  const chestVRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.035), fissureMat);
  chestVRight.position.set(0.11, 0.48, 0.23);
  chestVRight.rotation.z = 0.45;
  const chestStem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.032), fissureMat);
  chestStem.position.set(0, 0.22, 0.205);
  torso.add(chestVLeft, chestVRight, chestStem);

  // Base Dorsal Purple Crystals (attached directly to torso so they stay locked in all animations!)
  const dorsalGroup = new THREE.Group();
  torso.add(dorsalGroup);
  for (let i = 0; i < 3; i++) {
    const cSpine = new THREE.Mesh(
      new THREE.ConeGeometry(0.068, 0.24 + (i === 1 ? 0.08 : 0), 4),
      crystalMat,
    );
    cSpine.position.set(0, 0.16 + i * 0.17, -0.22);
    cSpine.rotation.x = -0.82;
    dorsalGroup.add(cSpine);
  }

  // Stage 1+ Chest Secondary Armor Plates (#30243D)
  const s1Torso = registerStageGroup(1, torso);
  ([-0.16, 0.16] as const).forEach((px) => {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.12), secondaryMat);
    pec.position.set(px, 0.45, 0.2);
    s1Torso.add(pec);
  });

  // Stage 2+ Elongated Double-Row Dorsal Crystals + Lower Rib Fissures
  const s2Torso = registerStageGroup(2, dorsalGroup);
  ([-0.14, 0.14] as const).forEach((sx) => {
    for (let i = 0; i < 3; i++) {
      const sideCry = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.3 + i * 0.05, 4), crystalMat);
      sideCry.position.set(sx, 0.18 + i * 0.18, -0.22);
      sideCry.rotation.set(-0.78, 0, sx < 0 ? 0.32 : -0.32);
      s2Torso.add(sideCry);
    }
  });
  const s2Fissures = registerStageGroup(2, torso);
  ([-0.13, 0.13] as const).forEach((fx) => {
    const ribBolt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.03), fissureMat);
    ribBolt.position.set(fx, 0.26, 0.18);
    ribBolt.rotation.z = fx < 0 ? 0.38 : -0.38;
    s2Fissures.add(ribBolt);
  });

  // Stage 3+ Armored Chest Carapace & Rib Plates
  const s3Torso = registerStageGroup(3, torso);
  const sternumArmor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.14), secondaryMat);
  sternumArmor.position.set(0, 0.52, 0.18);
  s3Torso.add(sternumArmor);
  ([-0.24, 0.24] as const).forEach((sx) => {
    const ribPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.26), secondaryMat);
    ribPlate.position.set(sx, 0.24, 0.02);
    s3Torso.add(ribPlate);
  });

  // Stage 4+ Heavy Shoulder Ridge Plates & Giant Mid-Back Spires
  const s4Torso = registerStageGroup(4, dorsalGroup);
  for (let i = 0; i < 4; i++) {
    const bigSpire = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42 + (i === 2 ? 0.14 : 0), 4), crystalMat);
    bigSpire.position.set(0, 0.12 + i * 0.18, -0.28);
    bigSpire.rotation.x = -0.92;
    s4Torso.add(bigSpire);
  }

  // Stage 5+ Colossal Sweeping Purple Crystal Ridges along Upper Back & Shoulders
  const s5Torso = registerStageGroup(5, dorsalGroup);
  ([-1, 1] as const).forEach((side) => {
    const upperBlade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 5), crystalMat);
    upperBlade.position.set(side * 0.26, 0.64, -0.26);
    upperBlade.rotation.set(-0.62, 0, side * -0.46);
    const midBlade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 4), crystalMat);
    midBlade.position.set(side * 0.24, 0.38, -0.3);
    midBlade.rotation.set(-0.85, 0, side * -0.34);
    s5Torso.add(upperBlade, midBlade);
  });

  // Mega Evolution: Reinforced Angular Back Armor + Colossal Jagged Purple Crystal Spires (NO WINGS!)
  const megaTorso = registerMegaGroup(dorsalGroup);
  ([-1, 1] as const).forEach((side) => {
    const megaSpire1 = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.88, 5), crystalMat);
    megaSpire1.position.set(side * 0.32, 0.78, -0.32);
    megaSpire1.rotation.set(-0.58, 0, side * -0.58);
    const megaSpire2 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 4), crystalMat);
    megaSpire2.position.set(side * 0.36, 0.5, -0.34);
    megaSpire2.rotation.set(-0.8, 0, side * -0.48);
    megaTorso.add(megaSpire1, megaSpire2);
  });
  const megaBackPlate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.2), secondaryMat);
  megaBackPlate.position.set(0, 0.44, -0.18);
  megaTorso.add(megaBackPlate);

  // =========================================================================
  // NECK + REPTILIAN HEAD + ARTICULATED JAW + MEGA CURVED PURPLE HORNS
  // =========================================================================
  const neck = new THREE.Group();
  neck.position.set(0, 0.62, 0.08);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.26), armorMat);
  neckMesh.position.set(0, 0.1, 0.04);
  neckMesh.rotation.x = 0.2;
  neck.add(neckMesh);

  const neckFissure = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.03), fissureMat);
  neckFissure.position.set(0, 0.08, 0.175);
  neck.add(neckFissure);

  const head = new THREE.Group();
  head.position.set(0, 0.22, 0.08);
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.36), armorMat);
  skull.position.set(0, 0.05, 0.06);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.28), secondaryMat);
  snout.position.set(0, 0.015, 0.29);
  head.add(snout);

  // Sharp angular brow ridges
  ([-0.11, 0.11] as const).forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.22), secondaryMat);
    brow.position.set(bx, 0.14, 0.16);
    brow.rotation.z = bx < 0 ? 0.24 : -0.24;
    head.add(brow);
  });

  // Glowing Bright Neon-Orange Reptilian Eyes (#FFB300 / #FF7800)
  ([-0.105, 0.105] as const).forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.042, 0.055), eyeMat);
    eye.position.set(ex, 0.075, 0.24);
    eye.rotation.z = ex < 0 ? -0.18 : 0.18;
    head.add(eye);
  });

  // Swept-back purple head crest fins (signature Kaiju silhouette across all stages!)
  ([-1, 1] as const).forEach((side) => {
    const crestFin = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.28, 4), crystalMat);
    crestFin.position.set(side * 0.13, 0.16, -0.06);
    crestFin.rotation.set(-0.92, 0, side * -0.32);
    head.add(crestFin);
  });

  // Upper reptilian teeth
  ([-0.08, -0.028, 0.028, 0.08] as const).forEach((fx) => {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.068, 4), fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(fx, -0.072, 0.36);
    head.add(fang);
  });

  // Articulated Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.055, 0.08);
  head.add(jaw);

  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.34), armorMat);
  jawMesh.position.set(0, -0.03, 0.17);
  jaw.add(jawMesh);

  const jawGlow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.22), fissureMat);
  jawGlow.position.set(0, 0.018, 0.22);
  jaw.add(jawGlow);

  ([-0.068, 0.068] as const).forEach((fx) => {
    const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 4), fangMat);
    lFang.position.set(fx, 0.032, 0.29);
    jaw.add(lFang);
  });

  // Stage 2+ Extra Cheek Fin & Nose Ridge
  const s2Head = registerStageGroup(2, head);
  const noseRidge = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 4), crystalMat);
  noseRidge.position.set(0, 0.12, 0.34);
  noseRidge.rotation.x = 0.45;
  s2Head.add(noseRidge);

  // Stage 5+ Swept Apex Skull Crests
  const s5Head = registerStageGroup(5, head);
  ([-1, 1] as const).forEach((side) => {
    const apexCrest = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.42, 4), crystalMat);
    apexCrest.position.set(side * 0.17, 0.24, -0.1);
    apexCrest.rotation.set(-0.85, 0, side * -0.45);
    s5Head.add(apexCrest);
  });

  // MEGA EVOLUTION SIGNATURE: TWO LARGE CURVED PURPLE CRYSTAL HORNS CROWNING THE SKULL!
  const megaHornsGroup = registerMegaGroup(head);
  ([-1, 1] as const).forEach((side) => {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 5), crystalMat);
    hornBase.position.set(side * 0.18, 0.26, 0.08);
    hornBase.rotation.set(0.32, 0, side * -0.52);
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.36, 5), crystalMat);
    hornTip.position.set(side * 0.28, 0.54, 0.18);
    hornTip.rotation.set(0.08, 0, side * 0.18);
    megaHornsGroup.add(hornBase, hornTip);
  });

  // =========================================================================
  // ARTICULATED MUSCULAR ARMS (Orange fissures + purple claws + stage armor pauldrons)
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.42, 0.5, 0.04);
    torso.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.135, 0), armorMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const bicep = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), armorMat);
    bicep.position.y = -0.17;
    bicep.castShadow = true;
    shoulder.add(bicep);

    // Orange bicep fissure (visible from Stage 2+)
    const s2Arm = registerStageGroup(2, shoulder);
    const armFissure = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.06), fissureMat);
    armFissure.position.set(side * 0.015, -0.15, 0.06);
    armFissure.rotation.z = side * 0.42;
    s2Arm.add(armFissure);

    // Stage 4+ Broad Armored Shoulder Pauldron + Purple Crystal Spike
    const s4Shoulder = registerStageGroup(4, shoulder);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.24), secondaryMat);
    pauldron.position.set(side * 0.05, 0.08, 0);
    pauldron.rotation.z = side * -0.25;
    const pCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), crystalMat);
    pCrystal.position.set(side * 0.14, 0.18, -0.02);
    pCrystal.rotation.z = side * -0.58;
    s4Shoulder.add(pauldron, pCrystal);

    // Mega Reinforced Shoulder Crystal Cluster
    const megaShoulder = registerMegaGroup(shoulder);
    const mSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 4), crystalMat);
    mSpike.position.set(side * 0.16, 0.24, -0.04);
    mSpike.rotation.z = side * -0.68;
    megaShoulder.add(mSpike);

    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.29, 0.165), secondaryMat);
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Stage 3+ Forearm Purple Crystal Ridge & Orange Fissure
    const s3Forearm = registerStageGroup(3, elbow);
    const fCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 4), crystalMat);
    fCrystal.position.set(side * 0.09, -0.12, -0.04);
    fCrystal.rotation.set(-0.4, 0, side * -0.75);
    const fGlow = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.038, 0.05), fissureMat);
    fGlow.position.set(0, -0.16, 0.068);
    s3Forearm.add(fCrystal, fGlow);

    // Hand + 3 Sharp Purple Claws (#9400FF)
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.14), armorMat);
    palm.position.y = -0.32;
    elbow.add(palm);

    ([-0.045, 0, 0.045] as const).forEach((cx) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.155, 4), crystalMat);
      claw.position.set(cx, -0.43, 0.03);
      claw.rotation.x = Math.PI + 0.25;
      elbow.add(claw);
    });

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // ARTICULATED BIPEDAL LEGS (Grounded cleanly at y = 0 with 3 purple toe claws!)
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.18, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.34, 0.25), armorMat);
    thigh.position.set(0, -0.17, 0.02);
    thigh.castShadow = true;
    hip.add(thigh);

    // Stage 1+ Thigh Secondary Plate & Orange Fissure
    const s1Thigh = registerStageGroup(1, hip);
    const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.18, 0.12), secondaryMat);
    thighPlate.position.set(0, -0.16, 0.09);
    const thighFissure = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.04), fissureMat);
    thighFissure.position.set(side * 0.09, -0.18, 0.09);
    thighFissure.rotation.z = side * -0.22;
    s1Thigh.add(thighPlate, thighFissure);

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.2), secondaryMat);
    shin.position.set(0, -0.14, -0.01);
    shin.castShadow = true;
    knee.add(shin);

    // Stage 3+ Glowing Shin Fissure & Purple Knee Crystal
    const s3Shin = registerStageGroup(3, knee);
    const kneeCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), crystalMat);
    kneeCrystal.position.set(0, -0.02, 0.12);
    kneeCrystal.rotation.x = 0.65;
    const shinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.04), fissureMat);
    shinGlow.position.set(side * 0.06, -0.15, 0.09);
    s3Shin.add(kneeCrystal, shinGlow);

    // Heavy Reptilian Foot grounded flush at y = 0!
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.1, 0.3), armorMat);
    foot.position.set(0, -0.25, 0.07);
    knee.add(foot);

    ([-0.068, 0, 0.068] as const).forEach((tx) => {
      const toeClaw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 4), crystalMat);
      toeClaw.position.set(tx, -0.26, 0.26);
      toeClaw.rotation.x = Math.PI / 2;
      knee.add(toeClaw);
    });

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 3-SEGMENT ARTICULATED SPIKED TAIL (Independent motion + attached purple crystals)
  // =========================================================================
  const tail1 = new THREE.Group();
  tail1.position.set(0, -0.02, -0.18);
  pelvis.add(tail1);

  const tMesh1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), armorMat);
  tMesh1.position.set(0, -0.04, -0.2);
  tMesh1.rotation.x = -0.2;
  const tCry1 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), crystalMat);
  tCry1.position.set(0, 0.1, -0.22);
  tCry1.rotation.x = -0.75;
  tail1.add(tMesh1, tCry1);

  const tail2 = new THREE.Group();
  tail2.position.set(0, -0.1, -0.4);
  tail1.add(tail2);

  const tMesh2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.44), secondaryMat);
  tMesh2.position.set(0, -0.02, -0.21);
  const tCry2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), crystalMat);
  tCry2.position.set(0, 0.09, -0.2);
  tCry2.rotation.x = -0.78;
  tail2.add(tMesh2, tCry2);

  const tail3 = new THREE.Group();
  tail3.position.set(0, -0.02, -0.42);
  tail2.add(tail3);

  const tTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.48, 5), armorMat);
  tTip.position.set(0, 0.02, -0.22);
  tTip.rotation.x = -Math.PI / 2;
  const tTipCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), crystalMat);
  tTipCrystal.position.set(0, 0.07, -0.34);
  tTipCrystal.rotation.x = -1.15;
  tail3.add(tTip, tTipCrystal);

  // Stage 4+ Extra Tail Spikes & Mega Reinforced Tail Blade
  const s4Tail = registerStageGroup(4, tail2);
  const s4TailSpike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), crystalMat);
  s4TailSpike.position.set(0, 0.12, -0.34);
  s4TailSpike.rotation.x = -0.9;
  s4Tail.add(s4TailSpike);

  const megaTail = registerMegaGroup(tail3);
  const mTailBlade = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crystalMat);
  mTailBlade.position.set(0, 0.02, -0.46);
  mTailBlade.scale.set(0.75, 0.9, 1.85);
  megaTail.add(mTailBlade);

  // =========================================================================
  // DYNAMIC SEGMENTED PURPLE ELECTRICITY ARCS (#D54AFF) + MEGA GROUND STRIKES
  // =========================================================================
  const electricArcs: THREE.Line[] = [];
  for (let i = 0; i < 8; i++) {
    const arc = createElectricArcLine(7, arcMat);
    torso.add(arc);
    electricArcs.push(arc);
  }

  const megaStrikeBolts: THREE.Line[] = [];
  for (let i = 0; i < 4; i++) {
    const bolt = createElectricArcLine(8, arcMat);
    bolt.visible = false;
    root.add(bolt);
    megaStrikeBolts.push(bolt);
  }

  const clampedStage = Math.max(0, Math.min(5, initialStage));
  const initHeight = initialMega ? MEGA_FORM.height : KAIJU_FORMS[clampedStage].height;
  const initScale = initHeight / BASE_UNSCALED_HEIGHT;
  root.scale.setScalar(initScale);

  const dispose = () => {
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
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
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    tail1,
    tail2,
    tail3,
    dorsalGroup,
    stageGroups,
    megaArmorParts,
    megaHornsGroup,
    electricArcs,
    megaStrikeBolts,
    megaShockRing,
    megaShockMat,
    groundRing,
    groundRingMat,
    armorMat,
    secondaryMat,
    fissureMat,
    crystalMat,
    eyeMat,
    arcMat,
    basePelvisY,
    currentScale: initScale,
    currentHeight: initHeight,
    arcRefreshTimer: 0,
    dispose,
  };
}

// Reusable scratch vectors for zero-GC lightning arc generation
const _arcA = new THREE.Vector3();
const _arcB = new THREE.Vector3();

const ARC_ANCHORS: [THREE.Vector3, THREE.Vector3][] = [
  [new THREE.Vector3(-0.34, 0.62, -0.2), new THREE.Vector3(0.34, 0.62, -0.2)],
  [new THREE.Vector3(-0.48, 0.45, 0.04), new THREE.Vector3(-0.56, 0.02, 0.14)],
  [new THREE.Vector3(0.48, 0.45, 0.04), new THREE.Vector3(0.56, 0.02, 0.14)],
  [new THREE.Vector3(0, 0.72, -0.26), new THREE.Vector3(0, 0.15, -0.26)],
  [new THREE.Vector3(-0.28, 0.85, -0.24), new THREE.Vector3(-0.52, 0.24, -0.05)],
  [new THREE.Vector3(0.28, 0.85, -0.24), new THREE.Vector3(0.52, 0.24, -0.05)],
  [new THREE.Vector3(-0.26, 1.15, 0.06), new THREE.Vector3(0.26, 1.15, 0.06)],
  [new THREE.Vector3(-0.35, 0.28, 0.2), new THREE.Vector3(0.35, 0.28, 0.2)],
];

export interface KaijuAnimateParams {
  stage: number; // 0..5
  isMega: boolean;
  clip: KaijuAnimClip;
  clipTime: number;
  elapsed: number;
  dt: number;
  hitFlash?: boolean;
  electricityEnabled?: boolean;
  /** Optional 0..MEGA_SEQUENCE_DURATION timer for the 10-step real-time Mega Evolution sequence */
  megaSequenceTime?: number;
}

/**
 * Animates all 19 Kaiju clips, enforces stage-specific anatomical proportions & armor visibility,
 * updates dynamic segmented purple lightning arcs, and plays the 10-step Mega Evolution sequence!
 */
export function animateKaijuRig(rig: KaijuRig, params: KaijuAnimateParams): void {
  const {
    stage,
    isMega,
    clip,
    clipTime,
    elapsed,
    dt,
    hitFlash = false,
    electricityEnabled = true,
    megaSequenceTime = -1,
  } = params;

  const clampedStage = Math.max(0, Math.min(5, stage));
  const inMegaSeq = megaSequenceTime >= 0 && megaSequenceTime <= MEGA_SEQUENCE_DURATION;
  const effectiveMega = isMega || (inMegaSeq && megaSequenceTime >= 1.25);

  const anatomy = STAGE_ANATOMY[effectiveMega ? 6 : clampedStage];

  // 1. Toggle distinct evolutionary armor & crystal groups per stage
  for (let s = 0; s < rig.stageGroups.length; s++) {
    const visible = clampedStage >= s + 1 || effectiveMega;
    for (const g of rig.stageGroups[s]) {
      g.visible = visible;
    }
  }

  // Toggle Mega armor & curved horns (with smooth growth animation during Mega sequence Step 6-7!)
  const megaGrowProgress = inMegaSeq
    ? THREE.MathUtils.clamp((megaSequenceTime - 1.2) / 1.0, 0, 1)
    : effectiveMega
    ? 1
    : 0;
  for (const mg of rig.megaArmorParts) {
    mg.visible = megaGrowProgress > 0.01;
    if (mg.visible) {
      mg.scale.setScalar(THREE.MathUtils.lerp(0.15, 1.0, megaGrowProgress));
    }
  }

  // 2. Apply real anatomical proportion morphing per evolution stage (NOT just uniform scaling!)
  const morphSpd = 6.5;
  rig.head.scale.setScalar(THREE.MathUtils.damp(rig.head.scale.x, anatomy.headScale, morphSpd, dt));
  rig.torso.scale.set(
    THREE.MathUtils.damp(rig.torso.scale.x, anatomy.torsoW, morphSpd, dt),
    1.0,
    THREE.MathUtils.damp(rig.torso.scale.z, anatomy.torsoD, morphSpd, dt),
  );
  rig.leftShoulder.position.x = THREE.MathUtils.damp(rig.leftShoulder.position.x, -anatomy.shoulderX, morphSpd, dt);
  rig.rightShoulder.position.x = THREE.MathUtils.damp(rig.rightShoulder.position.x, anatomy.shoulderX, morphSpd, dt);
  rig.leftShoulder.scale.setScalar(THREE.MathUtils.damp(rig.leftShoulder.scale.x, anatomy.armScale, morphSpd, dt));
  rig.rightShoulder.scale.setScalar(THREE.MathUtils.damp(rig.rightShoulder.scale.x, anatomy.armScale, morphSpd, dt));
  rig.leftHip.scale.set(
    THREE.MathUtils.damp(rig.leftHip.scale.x, anatomy.legBulk, morphSpd, dt),
    1.0,
    THREE.MathUtils.damp(rig.leftHip.scale.z, anatomy.legBulk, morphSpd, dt),
  );
  rig.rightHip.scale.set(
    THREE.MathUtils.damp(rig.rightHip.scale.x, anatomy.legBulk, morphSpd, dt),
    1.0,
    THREE.MathUtils.damp(rig.rightHip.scale.z, anatomy.legBulk, morphSpd, dt),
  );
  rig.tail1.scale.setScalar(THREE.MathUtils.damp(rig.tail1.scale.x, anatomy.tailScale, morphSpd, dt));
  rig.dorsalGroup.scale.setScalar(THREE.MathUtils.damp(rig.dorsalGroup.scale.x, anatomy.spineScale, morphSpd, dt));

  // 3. Exact meter height scaling (0.30m -> 0.60m -> 1.10m -> 1.70m -> 2.50m -> 3.40m -> 4.50m)
  let targetHeight = anatomy.height;
  if (inMegaSeq) {
    const baseH = KAIJU_FORMS[clampedStage].height;
    const growT = THREE.MathUtils.clamp((megaSequenceTime - 1.15) / 1.05, 0, 1);
    const smoothT = growT * growT * (3 - 2 * growT);
    targetHeight = THREE.MathUtils.lerp(baseH, MEGA_FORM.height, smoothT);
  }
  let summonScaleFactor = 1.0;
  if (clip === 'summon') {
    summonScaleFactor = THREE.MathUtils.clamp(clipTime / 0.55, 0.08, 1.0);
  } else if (clip === 'despawn') {
    summonScaleFactor = THREE.MathUtils.clamp(1.0 - clipTime / 0.65, 0.05, 1.0);
  }

  rig.currentHeight = THREE.MathUtils.damp(rig.currentHeight, targetHeight, inMegaSeq ? 7.5 : 5.8, dt);
  rig.currentScale = (rig.currentHeight / BASE_UNSCALED_HEIGHT) * summonScaleFactor;
  rig.root.scale.setScalar(Math.max(0.02, rig.currentScale));

  // 4. Skeletal Joint Pose across all 19 Kaiju Animation Clips!
  const poseSpeed = 14;
  let pelvisY = rig.basePelvisY;
  let pelvisPitch = 0;
  let pelvisRoll = 0;
  let torsoPitch = 0.14;
  let torsoYaw = 0;
  let headPitch = 0.02;
  let jawOpen = 0.1 + Math.abs(Math.sin(elapsed * 3.2)) * 0.06;
  let lShX = -0.35;
  let lShZ = 0.22;
  let lElX = -0.55;
  let rShX = -0.35;
  let rShZ = -0.22;
  let rElX = -0.55;
  let lHipX = -0.1;
  let lKneeX = 0.18;
  let rHipX = 0.1;
  let rKneeX = 0.18;
  let tailFreq = 3.2;
  let tailAmp = 0.2;

  const activeClip: KaijuAnimClip = inMegaSeq ? 'mega_evolve' : clip;

  switch (activeClip) {
    case 'idle': {
      pelvisY += Math.sin(elapsed * 3.4) * 0.028;
      torsoPitch = 0.14 + Math.sin(elapsed * 3.4) * 0.03;
      lShX = -0.35 + Math.sin(elapsed * 3.4) * 0.06;
      rShX = -0.35 - Math.sin(elapsed * 3.4) * 0.06;
      break;
    }
    case 'walk':
    case 'run': {
      const isRun = activeClip === 'run';
      const freq = isRun ? 10.5 : 6.8;
      const amp = isRun ? 0.68 : 0.44;
      const s = Math.sin(elapsed * freq);
      pelvisY += Math.abs(Math.cos(elapsed * freq)) * (isRun ? 0.08 : 0.045) - 0.02;
      torsoPitch = isRun ? 0.34 : 0.18;
      torsoYaw = s * (isRun ? 0.22 : 0.12);
      lHipX = s * amp;
      rHipX = -s * amp;
      lKneeX = Math.max(0.08, -s * amp + 0.28);
      rKneeX = Math.max(0.08, s * amp + 0.28);
      lShX = -s * amp * 0.8 - 0.25;
      rShX = s * amp * 0.8 - 0.25;
      tailFreq = isRun ? 9.5 : 6.0;
      tailAmp = isRun ? 0.42 : 0.28;
      break;
    }
    case 'jump': {
      const p = Math.sin(Math.min(1, clipTime / 0.75) * Math.PI);
      pelvisY += p * 0.55;
      torsoPitch = -0.14 * p;
      lShX = -1.25 * p - 0.3;
      rShX = -1.25 * p - 0.3;
      lHipX = -0.65 * p;
      lKneeX = 0.95 * p;
      rHipX = -0.45 * p;
      rKneeX = 0.75 * p;
      break;
    }
    case 'dodge': {
      const p = Math.sin(Math.min(1, clipTime / 0.45) * Math.PI);
      pelvisY -= 0.14 * p;
      pelvisRoll = 0.45 * p;
      torsoPitch = 0.32 * p;
      lShX = -0.8;
      rShX = -0.8;
      lKneeX = 0.65;
      rKneeX = 0.65;
      break;
    }
    case 'bite': {
      const p = Math.min(1, clipTime / 0.52);
      const lunge = Math.sin(p * Math.PI);
      pelvisY -= 0.06 * lunge;
      torsoPitch = 0.55 * lunge;
      headPitch = -0.25 * lunge;
      jawOpen = p < 0.55 ? 0.85 * lunge : 0.04;
      lShX = 0.25;
      rShX = 0.25;
      break;
    }
    case 'claw': {
      const p = Math.min(1, clipTime / 0.48);
      const slash = Math.sin(p * Math.PI * 2);
      torsoPitch = 0.35;
      torsoYaw = slash * 0.65;
      lShX = -1.55 + slash * 0.75;
      rShX = -1.55 - slash * 0.75;
      lElX = -0.25;
      rElX = -0.25;
      jawOpen = 0.48;
      break;
    }
    case 'punch': {
      const p = Math.min(1, clipTime / 0.52);
      const ext = Math.sin(p * Math.PI);
      torsoPitch = 0.28 * ext;
      torsoYaw = -0.58 + ext * 1.28;
      rShX = -1.82 * ext - 0.25;
      rElX = -0.08;
      lShX = 0.15;
      lElX = -0.95;
      jawOpen = 0.35 * ext;
      break;
    }
    case 'tail': {
      const p = Math.min(1, clipTime / 0.62);
      const spin = Math.sin(p * Math.PI);
      torsoYaw = spin * 1.45;
      pelvisPitch = 0.12 * spin;
      tailFreq = 18;
      tailAmp = 0.92;
      break;
    }
    case 'shock_shot':
    case 'breath': {
      const isBreath = activeClip === 'breath';
      torsoPitch = isBreath ? -0.2 : -0.08;
      headPitch = isBreath ? -0.22 : -0.1;
      jawOpen = isBreath ? 0.82 + Math.sin(elapsed * 28) * 0.08 : 0.62;
      lShX = -0.95;
      lShZ = 0.52;
      rShX = -0.95;
      rShZ = -0.52;
      tailFreq = 11;
      tailAmp = 0.32;
      break;
    }
    case 'block': {
      pelvisY -= 0.08;
      torsoPitch = 0.2;
      lShX = -1.45;
      lShZ = -0.35;
      lElX = -1.35;
      rShX = -1.45;
      rShZ = 0.35;
      rElX = -1.35;
      break;
    }
    case 'hit': {
      torsoPitch = -0.38;
      headPitch = -0.28;
      jawOpen = 0.55;
      lShZ = 0.65;
      rShZ = -0.65;
      break;
    }
    case 'roar':
    case 'victory': {
      const surge = Math.sin(elapsed * 12) * 0.06;
      torsoPitch = -0.26;
      headPitch = -0.36;
      jawOpen = 0.88 + surge;
      lShX = -2.05 + surge;
      lShZ = 0.62;
      lElX = -0.4;
      rShX = -2.05 - surge;
      rShZ = -0.62;
      rElX = -0.4;
      tailFreq = 10;
      tailAmp = 0.4;
      break;
    }
    case 'ko': {
      pelvisY = 0.2;
      pelvisPitch = -1.45;
      torsoPitch = 0;
      jawOpen = 0.25;
      lShZ = 0.95;
      rShZ = -0.95;
      tailAmp = 0.03;
      break;
    }
    case 'summon': {
      const p = Math.min(1, clipTime / 0.7);
      torsoPitch = -0.22 * (1 - p) + 0.14;
      jawOpen = 0.65 * (1 - p * 0.5);
      lShX = -1.5 * (1 - p) - 0.35;
      rShX = -1.5 * (1 - p) - 0.35;
      break;
    }
    case 'despawn': {
      torsoPitch = -0.15;
      lShZ = 0.6;
      rShZ = -0.6;
      break;
    }
    case 'mega_evolve': {
      // 10-step Real-Time Mega Evolution Sequence:
      // 0..1.1s: Stops & crouches while fissures pulse & ground lightning strikes
      // 1.1..2.3s: Body expands, armor swells, horns & crystals erupt
      // 2.3..3.2s: Arena shockwave erupts & Kaiju unleashes colossal ROAR!
      const t = inMegaSeq ? megaSequenceTime : (clipTime % MEGA_SEQUENCE_DURATION);
      if (t < 1.15) {
        pelvisY -= 0.1;
        torsoPitch = 0.36;
        headPitch = 0.25;
        jawOpen = 0.2;
        lShX = -0.95;
        lShZ = -0.18;
        rShX = -0.95;
        rShZ = 0.18;
        lKneeX = 0.45;
        rKneeX = 0.45;
      } else if (t < 2.25) {
        const g = (t - 1.15) / 1.1;
        torsoPitch = THREE.MathUtils.lerp(0.36, -0.28, g);
        headPitch = THREE.MathUtils.lerp(0.25, -0.35, g);
        jawOpen = THREE.MathUtils.lerp(0.25, 0.85, g);
        lShX = THREE.MathUtils.lerp(-0.95, -2.1, g);
        lShZ = THREE.MathUtils.lerp(-0.18, 0.68, g);
        rShX = THREE.MathUtils.lerp(-0.95, -2.1, g);
        rShZ = THREE.MathUtils.lerp(0.18, -0.68, g);
      } else {
        const vib = Math.sin(elapsed * 26) * 0.06;
        torsoPitch = -0.28 + vib;
        headPitch = -0.38;
        jawOpen = 0.92;
        lShX = -2.15 + vib;
        lShZ = 0.72;
        rShX = -2.15 - vib;
        rShZ = -0.72;
        tailFreq = 16;
        tailAmp = 0.55;
      }
      break;
    }
  }

  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, pelvisY, poseSpeed, dt);
  rig.pelvis.rotation.x = THREE.MathUtils.damp(rig.pelvis.rotation.x, pelvisPitch, poseSpeed, dt);
  rig.pelvis.rotation.z = THREE.MathUtils.damp(rig.pelvis.rotation.z, pelvisRoll, poseSpeed, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoPitch, poseSpeed, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoYaw, poseSpeed, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headPitch, poseSpeed, dt);
  rig.jaw.rotation.x = THREE.MathUtils.damp(rig.jaw.rotation.x, jawOpen, 18, dt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, lShX, poseSpeed, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, lShZ, poseSpeed, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, lElX, poseSpeed, dt);
  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, rShX, poseSpeed, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, rShZ, poseSpeed, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, rElX, poseSpeed, dt);
  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, lHipX, poseSpeed, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeX, poseSpeed, dt);
  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, rHipX, poseSpeed, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeX, poseSpeed, dt);

  // Articulated 3-segment tail wave
  rig.tail1.rotation.y = Math.sin(elapsed * tailFreq) * tailAmp;
  rig.tail2.rotation.y = Math.sin(elapsed * tailFreq - 0.85) * tailAmp * 1.25;
  rig.tail3.rotation.y = Math.sin(elapsed * tailFreq - 1.7) * tailAmp * 1.5;

  // 5. Emissive Orange Fissures, Purple Crystals & Eyes
  const seqFissurePulse =
    inMegaSeq && megaSequenceTime >= 0.4
      ? 1.4 + Math.abs(Math.sin(elapsed * 22)) * 2.2
      : 0;
  const castBoost = activeClip === 'breath' || activeClip === 'shock_shot' || activeClip === 'roar' ? 1.15 : 0;

  rig.fissureMat.emissiveIntensity =
    anatomy.fissureGlow + Math.sin(elapsed * (effectiveMega ? 14 : 6)) * 0.25 + seqFissurePulse + castBoost;
  rig.crystalMat.emissiveIntensity =
    (effectiveMega ? 1.55 : 0.65 + clampedStage * 0.14) +
    Math.sin(elapsed * (effectiveMega ? 16 : 7.5)) * 0.22 +
    castBoost;

  rig.eyeMat.color.set(effectiveMega || seqFissurePulse > 0.5 ? '#FFF0A0' : KAIJU_PALETTE.luminousCore);

  if (hitFlash) {
    rig.armorMat.emissive.set(KAIJU_PALETTE.electricity);
    rig.armorMat.emissiveIntensity = 0.8;
  } else if (effectiveMega) {
    rig.armorMat.emissive.set('#2a0845');
    rig.armorMat.emissiveIntensity = 0.3 + Math.sin(elapsed * 12) * 0.08;
  } else {
    rig.armorMat.emissive.setHex(0x000000);
    rig.armorMat.emissiveIntensity = 0;
  }

  // Ground electric ring
  rig.groundRing.visible = electricityEnabled;
  rig.groundRing.rotation.z += dt * (effectiveMega ? 4.4 : 1.7);
  rig.groundRingMat.color.set(effectiveMega ? KAIJU_PALETTE.electricity : KAIJU_PALETTE.purpleCrystal);
  rig.groundRingMat.opacity = effectiveMega ? 0.72 : 0.28 + clampedStage * 0.06;

  // 6. Dynamic Segmented 3D Purple Lightning Arcs (#D54AFF)
  rig.arcRefreshTimer -= dt;
  const activeArcCount = electricityEnabled
    ? inMegaSeq
      ? 8
      : Math.min(rig.electricArcs.length, anatomy.arcCount)
    : 0;

  const shouldRedrawArcs = rig.arcRefreshTimer <= 0;
  if (shouldRedrawArcs) {
    rig.arcRefreshTimer = effectiveMega || inMegaSeq ? 0.045 : 0.075;
  }

  for (let i = 0; i < rig.electricArcs.length; i++) {
    const line = rig.electricArcs[i];
    const show = i < activeArcCount;
    line.visible = show;
    if (show && shouldRedrawArcs) {
      const [a, b] = ARC_ANCHORS[i % ARC_ANCHORS.length];
      _arcA.copy(a);
      _arcB.copy(b);
      updateJaggedLine(line, _arcA, _arcB, effectiveMega || inMegaSeq ? 0.26 : 0.14);
    }
  }

  // 7. Mega Evolution Sequence Step 4 (Ground Lightning Strikes) & Step 8 (Expanding Arena Shockwave!)
  const showGroundStrikes = electricityEnabled && inMegaSeq && megaSequenceTime >= 0.85 && megaSequenceTime <= 2.45;
  for (let i = 0; i < rig.megaStrikeBolts.length; i++) {
    const bolt = rig.megaStrikeBolts[i];
    bolt.visible = showGroundStrikes;
    if (showGroundStrikes && shouldRedrawArcs) {
      const ang = (i / rig.megaStrikeBolts.length) * Math.PI * 2 + elapsed * 1.4;
      const r = 0.78 + (i % 2) * 0.28;
      _arcA.set(Math.cos(ang) * r * 0.55, 2.4, Math.sin(ang) * r * 0.55);
      _arcB.set(Math.cos(ang) * r, 0.03, Math.sin(ang) * r);
      updateJaggedLine(bolt, _arcA, _arcB, 0.34);
    }
  }

  const showShockwave = electricityEnabled && inMegaSeq && megaSequenceTime >= 2.15 && megaSequenceTime <= 2.95;
  rig.megaShockRing.visible = showShockwave;
  if (showShockwave) {
    const st = (megaSequenceTime - 2.15) / 0.8;
    const sc = 0.5 + st * 3.4;
    rig.megaShockRing.scale.setScalar(sc);
    rig.megaShockMat.opacity = (1 - st) * 0.85;
  }
}
