import * as THREE from 'three';
import { ArenaId, ArenaMetadata } from '../types/game';
import { applyPS1Material, ArenaTextureSet } from './ps1Textures';

export type PropKind = 'metal_barrel' | 'crate' | 'stone_pillar' | 'planter' | 'crystal_pylon';

export interface ArenaProp {
  id: string;
  kind: PropKind;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  height: number;
  movable: boolean;
  isMetal: boolean;
  isStone: boolean;
  isPlant: boolean;
  hp: number;
  destroyed: boolean;
  thrownBySide: 1 | 2 | null;
  electrifiedTimer: number;
  frozenTimer: number;
}

export interface ArenaZone {
  id: string;
  kind: 'water' | 'light' | 'shadow' | 'metal' | 'plant';
  position: THREE.Vector3;
  radius: number;
}

export interface BuiltArena {
  id: ArenaId;
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  props: ArenaProp[];
  zones: ArenaZone[];
  lampLights: THREE.PointLight[];
  skyColorHex: string;
  fogDensity: number;
  update: (dt: number, elapsed: number, crowdExcitement: number) => void;
  dispose: () => void;
}

export const ARENA_LIST: ArenaMetadata[] = [
  {
    id: 'grand_tournament',
    name: 'Arena do Grande Torneio',
    subtitle: 'Estádio oficial da Academia Nexus com arquibancadas e plateia animada',
    environmentSummary: 'Iluminação intensa de holofotes · Ringue aberto · Plateia reativa',
    accentHex: '#f59e0b',
  },
  {
    id: 'industrial',
    name: 'Galpão Industrial',
    subtitle: 'Setor de testes com vigas metálicas, barris e galeria de observação',
    environmentSummary: 'Barris metálicos arremessáveis · Poça condutora · Cantos sombrios',
    accentHex: '#38bdf8',
  },
  {
    id: 'rooftop_academy',
    name: 'Terraço da Academia Nexus',
    subtitle: 'Heliporto elevado ao pôr do sol com horizonte urbano aberto',
    environmentSummary: 'Luz solar forte · Correntes de vento · Caixas e geradores metálicos',
    accentHex: '#fb923c',
  },
  {
    id: 'subterranean_ruins',
    name: 'Ruínas Subterrâneas',
    subtitle: 'Câmara ancestral alagada com pilares de pedra, musgo e cristais',
    environmentSummary: 'Rochas abundantes · Espelho d’água central · Vegetação e sombras',
    accentHex: '#2dd4bf',
  },
  {
    id: 'cidade_clandestina',
    name: 'Cidade — Luta Clandestina',
    subtitle: 'Ringue urbano noturno cercado por grades, prédios, carros com faróis e neons',
    environmentSummary: 'Asfalto molhado · Barris e caixas arremessáveis · Sombras urbanas e neon',
    accentHex: '#ec4899',
  },
  {
    id: 'campus_externo',
    name: 'Campus Externo da Academia',
    subtitle: 'Pátio aberto em frente à fachada da Academia Nexus com árvores, fonte e gramado',
    environmentSummary: 'Luz solar aberta · Fonte d’água · Jardins e pilares de pedra',
    accentHex: '#4ade80',
  },
];

function createPropHelper(
  group: THREE.Group,
  props: ArenaProp[],
  zones: ArenaZone[],
  textures: ArenaTextureSet,
  id: string,
  kind: PropKind,
  x: number,
  z: number,
) {
  const darkSteelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1a2029', roughness: 0.55, metalness: 0.65, flatShading: true }),
  );
  const barrelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.rustBarrel, roughness: 0.55, metalness: 0.72, flatShading: true }),
  );
  const crateMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.crateWood, roughness: 0.85, metalness: 0.12, flatShading: true }),
  );
  const pillarMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.stainedBrick, roughness: 0.92, metalness: 0.05, flatShading: true }),
  );
  const foliageMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#2d6a3e', roughness: 0.9, metalness: 0.0, flatShading: true }),
  );

  const pGroup = new THREE.Group();
  pGroup.position.set(x, 0, z);
  let radius = 0.6;
  let height = 1.2;
  let movable = true;
  let isMetal = false;
  let isStone = false;
  let isPlant = false;
  let hp = 85;

  if (kind === 'metal_barrel') {
    radius = 0.48;
    height = 1.15;
    isMetal = true;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.12, 8), barrelMat);
    body.position.y = 0.56;
    body.castShadow = true;
    body.receiveShadow = true;
    const rimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 8), darkSteelMat);
    rimTop.position.y = 1.12;
    const rimBot = rimTop.clone();
    rimBot.position.y = 0.04;
    pGroup.add(body, rimTop, rimBot);
  } else if (kind === 'crate') {
    radius = 0.72;
    height = 1.15;
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), crateMat);
    box.position.y = 0.575;
    box.castShadow = true;
    box.receiveShadow = true;
    pGroup.add(box);
  } else if (kind === 'stone_pillar') {
    radius = 0.85;
    height = 2.6;
    movable = false;
    isStone = true;
    hp = 260;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.5), darkSteelMat);
    base.position.y = 0.175;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.35, 1.25), pillarMat);
    shaft.position.y = 1.45;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(base, shaft);
  } else if (kind === 'crystal_pylon') {
    radius = 0.7;
    height = 2.1;
    movable = false;
    isStone = true;
    hp = 200;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.4, 6), pillarMat);
    base.position.y = 0.2;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: '#2dd4bf',
        emissive: '#0d9488',
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.2,
        flatShading: true,
      }),
    );
    crystal.scale.set(0.75, 1.75, 0.75);
    crystal.position.y = 1.3;
    pGroup.add(base, crystal);
  } else if (kind === 'planter') {
    radius = 0.78;
    height = 0.95;
    movable = false;
    isPlant = true;
    hp = 120;
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.0), darkSteelMat);
    tub.position.y = 0.275;
    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), foliageMat);
    bush1.position.set(-0.26, 0.72, 0);
    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), foliageMat);
    bush2.position.set(0.28, 0.68, 0.08);
    pGroup.add(tub, bush1, bush2);
    zones.push({ id: `zone_${id}`, kind: 'plant', position: new THREE.Vector3(x, 0, z), radius: 2.8 });
  }

  group.add(pGroup);
  props.push({
    id,
    kind,
    mesh: pGroup,
    position: new THREE.Vector3(x, 0, z),
    velocity: new THREE.Vector3(),
    radius,
    height,
    movable,
    isMetal,
    isStone,
    isPlant,
    hp,
    destroyed: false,
    thrownBySide: null,
    electrifiedTimer: 0,
    frozenTimer: 0,
  });
}

function disposeArenaGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

/**
 * ARENA 1: GALPÃO INDUSTRIAL (Reference Image 1)
 */
function buildIndustrialWarehouse(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.5, maxX: 10.5, minZ: -6.8, maxZ: 6.8 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const floorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.concreteFloor, roughness: 0.9, metalness: 0.08, flatShading: true }),
  );
  const corrugatedMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.corrugatedWall, roughness: 0.78, metalness: 0.35, flatShading: true }),
  );
  const brickMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.stainedBrick, roughness: 0.92, metalness: 0.05, flatShading: true }),
  );
  const darkSteelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#181e24', roughness: 0.58, metalness: 0.65, flatShading: true }),
  );
  const rustedSteelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#2b2623', roughness: 0.72, metalness: 0.45, flatShading: true }),
  );
  const hazardMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.85,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 24, 16, 12), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const stripH = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 0.35), hazardMat);
  stripH.rotation.x = -Math.PI / 2;
  stripH.position.set(0, 0.02, -7.2);
  const stripH2 = stripH.clone();
  stripH2.position.z = 7.2;
  const stripV = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 14.8), hazardMat);
  stripV.rotation.x = -Math.PI / 2;
  stripV.position.set(-10.8, 0.02, 0);
  const stripV2 = stripV.clone();
  stripV2.position.x = 10.8;
  group.add(stripH, stripH2, stripV, stripV2);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 0.6), corrugatedMat);
  backWall.position.set(0, 6, -10.5);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 22), corrugatedMat);
  leftWall.position.set(-13.8, 6, 0);
  group.add(leftWall);

  const catwalkBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 18), darkSteelMat);
  catwalkBase.position.set(-12.3, 0.7, -0.5);
  const obsBooth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.2, 9.5), darkSteelMat);
  obsBooth.position.set(-12.6, 3.0, 2.2);
  const obsWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 2.0),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.glassWindow,
        roughness: 0.3,
        metalness: 0.4,
        emissive: new THREE.Color('#22393e'),
        emissiveIntensity: 0.45,
      }),
    ),
  );
  obsWindow.rotation.y = Math.PI / 2;
  obsWindow.position.set(-11.55, 3.2, 2.2);
  group.add(catwalkBase, obsBooth, obsWindow);

  const rightLowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.2, 22), brickMat);
  rightLowerWall.position.set(13.6, 2.6, 0);
  const rightUpperWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.0, 22), corrugatedMat);
  rightUpperWall.position.set(13.8, 8.5, 0);
  group.add(rightLowerWall, rightUpperWall);

  for (let z = -9; z <= 6; z += 5) {
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(27, 0.55, 0.5), darkSteelMat);
    crossBeam.position.set(0, 10.2, z);
    const slopeL = new THREE.Mesh(new THREE.BoxGeometry(15, 0.45, 0.4), rustedSteelMat);
    slopeL.position.set(-6.8, 12.2, z);
    slopeL.rotation.z = 0.28;
    const slopeR = slopeL.clone();
    slopeR.position.x = 6.8;
    slopeR.rotation.z = -0.28;
    group.add(crossBeam, slopeL, slopeR);
  }

  const lampPositions: [number, number, number][] = [
    [0, 8.6, -8.5],
    [11.8, 7.6, -1.5],
    [-8.5, 8.6, -3.5],
    [0, 9.2, 1.0],
  ];
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffdf9e' });
  lampPositions.forEach(([lx, ly, lz], idx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), darkSteelMat);
    housing.position.set(lx, ly + 0.25, lz);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.36), bulbMat);
    bulb.position.set(lx, ly, lz);
    group.add(housing, bulb);
    if (idx === 0 || idx === 3) {
      const pLight = new THREE.PointLight('#ffcf86', 25, 28, 1.45);
      pLight.position.set(lx, ly - 0.4, lz);
      group.add(pLight);
      lampLights.push(pLight);
    }
  });

  const waterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 12),
    applyPS1Material(
      new THREE.MeshStandardMaterial({ map: textures.waterPool, roughness: 0.18, metalness: 0.45, transparent: true, opacity: 0.84 }),
    ),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(-4.8, 0.03, 3.4);
  group.add(waterMesh);
  zones.push({ id: 'zone_water', kind: 'water', position: new THREE.Vector3(-4.8, 0, 3.4), radius: 2.5 });
  zones.push({ id: 'zone_light', kind: 'light', position: new THREE.Vector3(0, 0, 0.5), radius: 3.4 });
  zones.push({ id: 'zone_shadow_1', kind: 'shadow', position: new THREE.Vector3(-8.5, 0, -5.2), radius: 3.2 });
  zones.push({ id: 'zone_shadow_2', kind: 'shadow', position: new THREE.Vector3(8.5, 0, -5.2), radius: 3.2 });

  createPropHelper(group, props, zones, textures, 'barrel_1', 'metal_barrel', -3.6, -4.6);
  createPropHelper(group, props, zones, textures, 'barrel_2', 'metal_barrel', 3.8, 4.2);
  createPropHelper(group, props, zones, textures, 'barrel_3', 'metal_barrel', 7.2, -3.6);
  createPropHelper(group, props, zones, textures, 'barrel_4', 'metal_barrel', -7.2, 2.2);
  createPropHelper(group, props, zones, textures, 'crate_1', 'crate', 0.4, -5.4);
  createPropHelper(group, props, zones, textures, 'pillar_1', 'stone_pillar', -7.2, -4.4);
  createPropHelper(group, props, zones, textures, 'pillar_2', 'stone_pillar', 7.2, 3.6);
  createPropHelper(group, props, zones, textures, 'planter_1', 'planter', 8.4, -5.4);

  return {
    id: 'industrial',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#0c1116',
    fogDensity: 0.03,
    update: (_dt, elapsed) => {
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 17.5 + Math.sin(elapsed * 6.5 + i * 2.1) * 1.1;
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ARENA 2: ARENA DO GRANDE TORNEIO (Stadium Colosseum with Animated PS1 Crowd / Plateia!)
 */
function buildGrandTournamentArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.5, maxX: 10.5, minZ: -6.5, maxZ: 6.5 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const ringMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.tournamentFloor, roughness: 0.8, metalness: 0.08, flatShading: true }),
  );
  const apronMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1b2434', roughness: 0.84, metalness: 0.22, flatShading: true }),
  );
  const goldTrimMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#d99b26', roughness: 0.42, metalness: 0.6, flatShading: true }),
  );
  const crimsonMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#8f1d28', roughness: 0.76, metalness: 0.14, flatShading: true }),
  );
  const bleacherMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.bleacherConcrete, roughness: 0.9, metalness: 0.08, flatShading: true }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#26303d', roughness: 0.56, metalness: 0.62, flatShading: true }),
  );

  // Outer stadium pit ground cleanly below stage base (no coplanar contact)
  const stadiumGround = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({ color: '#121824', roughness: 0.96, metalness: 0.04 }),
  );
  stadiumGround.rotation.x = -Math.PI / 2;
  stadiumGround.position.y = -0.92;
  group.add(stadiumGround);

  // Lower stage plinth: spans y = -0.90 to y = -0.10 (well below deck top!)
  const stageBase = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.8, 15.4), apronMat);
  stageBase.position.y = -0.5;
  group.add(stageBase);

  // Solid combat deck slab: spans y = -0.10 to y = 0.00 (ZERO coplanar floor z-fighting!)
  const combatDeck = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.1, 14.4), ringMat);
  combatDeck.position.y = -0.05;
  combatDeck.receiveShadow = true;
  group.add(combatDeck);

  // Perimeter crimson border curbs seated outside the deck edges (no overlap with deck top)
  const borderN = new THREE.Mesh(new THREE.BoxGeometry(23.3, 0.16, 0.45), crimsonMat);
  borderN.position.set(0, -0.01, -7.425);
  const borderS = borderN.clone();
  borderS.position.z = 7.425;
  const borderW = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 14.4), crimsonMat);
  borderW.position.set(-11.425, -0.01, 0);
  const borderE = borderW.clone();
  borderE.position.x = 11.425;
  group.add(borderN, borderS, borderW, borderE);

  // Center Nexus Tournament Emblem with polygonOffset (zero flicker!)
  const emblemOuter = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.22, 24),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  emblemOuter.rotation.x = -Math.PI / 2;
  emblemOuter.position.y = 0.016;
  const emblemInner = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 18),
    new THREE.MeshBasicMaterial({
      color: '#ef4444',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  emblemInner.rotation.x = -Math.PI / 2;
  emblemInner.position.y = 0.02;
  group.add(emblemOuter, emblemInner);

  // Ring corner posts: tall ceremonial pillars at back corners, low unobtrusive bollards in front
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const ringCorners: [number, number, boolean][] = [
    [-11.4, -7.4, true],
    [11.4, -7.4, true],
    [-11.4, 7.4, false],
    [11.4, 7.4, false],
  ];
  for (const [cx, cz, isBack] of ringCorners) {
    const h = isBack ? 2.1 : 0.72;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, 0.62), goldTrimMat);
    post.position.set(cx, h * 0.5, cz);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(isBack ? 0.38 : 0.24, 0), lampBulbMat);
    cap.position.set(cx, h + (isBack ? 0.28 : 0.18), cz);
    group.add(post, cap);
  }

  // 4 Outer Stadium Floodlight Towers positioned cleanly outside all grandstands
  const floodlightCoords: [number, number][] = [
    [-19.8, -17.2],
    [19.8, -17.2],
    [-19.2, 10.6],
    [19.2, 10.6],
  ];
  floodlightCoords.forEach(([sx, sz], idx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.85, 14.5, 0.85), steelMat);
    tower.position.set(sx, 6.35, sz);
    const lightRack = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.15, 0.7), steelMat);
    lightRack.position.set(sx, 13.4, sz);
    lightRack.lookAt(0, 1, 0);
    const lightFace = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.75, 0.16), lampBulbMat);
    const inwardDir = new THREE.Vector3(-sx, -12.4, -sz).normalize();
    lightFace.position.set(sx, 13.4, sz).addScaledVector(inwardDir, 0.44);
    lightFace.lookAt(0, 1, 0);
    group.add(tower, lightRack, lightFace);

    if (idx === 0 || idx === 3) {
      const pLight = new THREE.PointLight('#ffe8b6', 24, 42, 1.3);
      pLight.position.set(sx * 0.42, 9.6, sz * 0.42);
      group.add(pLight);
      lampLights.push(pLight);
    }
  });

  // Giant Overhead Tournament Scoreboard Arch positioned cleanly BEHIND the back grandstand (z = -18.8)
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.85, 11.8, 0.85), steelMat);
  archLeft.position.set(-10.5, 5.0, -18.8);
  const archRight = archLeft.clone();
  archRight.position.x = 10.5;
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(22.2, 2.0, 0.9), crimsonMat);
  archBeam.position.set(0, 10.6, -18.8);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(15.5, 1.25),
    new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
  );
  screenGlow.position.set(0, 10.6, -18.22);
  group.add(archLeft, archRight, archBeam, screenGlow);

  // Tiered Stadium Grandstands (Back, Left, and Right — camera in front is completely unobstructed)
  interface SpectatorSeat {
    x: number;
    y: number;
    z: number;
    yaw: number;
    phase: number;
    scale: number;
  }
  const seats: SpectatorSeat[] = [];

  // Deterministic pseudo-random for consistent crowd layout
  let crowdSeed = 1337;
  const nextRand = () => {
    crowdSeed = (crowdSeed * 16807) % 2147483647;
    return (crowdSeed - 1) / 2147483646;
  };

  // Back grandstand (5 stepped rows: z from -10.8 to -16.8)
  for (let row = 0; row < 5; row++) {
    const tierY = 0.25 + row * 1.05;
    const tierZ = -10.8 - row * 1.48;
    const step = new THREE.Mesh(new THREE.BoxGeometry(28.5, 1.05, 1.44), bleacherMat);
    step.position.set(0, tierY - 0.525, tierZ);
    group.add(step);

    for (let x = -12.8; x <= 12.8; x += 1.18) {
      if (nextRand() < 0.08) continue;
      seats.push({
        x: x + (nextRand() - 0.5) * 0.24,
        y: tierY,
        z: tierZ + (nextRand() - 0.5) * 0.2,
        yaw: 0,
        phase: nextRand() * Math.PI * 2,
        scale: 0.88 + nextRand() * 0.22,
      });
    }
  }

  // Left & Right side grandstands (4 stepped rows: x from ±14.6 to ±19.0, z from -8.8 to +6.8)
  for (const side of [-1, 1] as const) {
    for (let row = 0; row < 4; row++) {
      const tierY = 0.25 + row * 1.05;
      const tierX = side * (14.6 + row * 1.46);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.05, 17.6), bleacherMat);
      step.position.set(tierX, tierY - 0.525, -1.0);
      group.add(step);

      for (let z = -8.6; z <= 6.6; z += 1.24) {
        if (nextRand() < 0.1) continue;
        seats.push({
          x: tierX + (nextRand() - 0.5) * 0.2,
          y: tierY,
          z: z + (nextRand() - 0.5) * 0.22,
          yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
          phase: nextRand() * Math.PI * 2,
          scale: 0.88 + nextRand() * 0.22,
        });
      }
    }
  }

  // Animated Low-Poly PS1 Crowd (InstancedMesh with smooth accumulated phase — zero strobing!)
  const crowdCount = seats.length;
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.58, 0.28);
  const headGeo = new THREE.BoxGeometry(0.24, 0.25, 0.24);
  const armGeo = new THREE.BoxGeometry(0.68, 0.18, 0.16);

  const crowdMatTorso = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true });
  const crowdMatHead = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true });
  const crowdMatArms = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true });

  const crowdTorso = new THREE.InstancedMesh(torsoGeo, crowdMatTorso, crowdCount);
  const crowdHead = new THREE.InstancedMesh(headGeo, crowdMatHead, crowdCount);
  const crowdArms = new THREE.InstancedMesh(armGeo, crowdMatArms, crowdCount);
  crowdTorso.frustumCulled = false;
  crowdHead.frustumCulled = false;
  crowdArms.frustumCulled = false;

  const shirtPalette = [
    '#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#a855f7',
    '#e2e8f0', '#ec4899', '#06b6d4', '#f97316', '#64748b',
  ];
  const skinPalette = ['#f2d2bc', '#d9a480', '#b87d56', '#8d5638', '#e6bd9d'];
  const tmpColor = new THREE.Color();
  const dummy = new THREE.Object3D();

  for (let i = 0; i < crowdCount; i++) {
    tmpColor.set(shirtPalette[i % shirtPalette.length]);
    crowdTorso.setColorAt(i, tmpColor);
    crowdArms.setColorAt(i, tmpColor);
    tmpColor.set(skinPalette[i % skinPalette.length]);
    crowdHead.setColorAt(i, tmpColor);
  }
  if (crowdTorso.instanceColor) crowdTorso.instanceColor.needsUpdate = true;
  if (crowdHead.instanceColor) crowdHead.instanceColor.needsUpdate = true;
  if (crowdArms.instanceColor) crowdArms.instanceColor.needsUpdate = true;

  let crowdAnimPhase = 0;
  let smoothExcitement = 0.2;

  const updateCrowd = (dt: number, excitement: number) => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    smoothExcitement += (excitement - smoothExcitement) * Math.min(1, safeDt * 5.0);
    crowdAnimPhase += safeDt * (3.8 + smoothExcitement * 5.4);

    const cheerAmp = 0.06 + smoothExcitement * 0.24;
    for (let i = 0; i < crowdCount; i++) {
      const s = seats[i];
      const wave = Math.sin(crowdAnimPhase + s.phase);
      const bounce = Math.abs(wave) * cheerAmp;

      dummy.position.set(s.x, s.y + 0.34 * s.scale + bounce, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      crowdTorso.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, s.y + 0.78 * s.scale + bounce, s.z);
      dummy.updateMatrix();
      crowdHead.setMatrixAt(i, dummy.matrix);

      const armLift = 0.44 + wave * 0.12 + smoothExcitement * 0.28;
      dummy.position.set(s.x, s.y + armLift * s.scale + bounce, s.z);
      dummy.updateMatrix();
      crowdArms.setMatrixAt(i, dummy.matrix);
    }
    crowdTorso.instanceMatrix.needsUpdate = true;
    crowdHead.instanceMatrix.needsUpdate = true;
    crowdArms.instanceMatrix.needsUpdate = true;
  };
  updateCrowd(0.016, 0.2);

  group.add(crowdTorso, crowdHead, crowdArms);

  // Perimeter props so center ring stays open for duels and champion ceremony
  zones.push({ id: 'tourney_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 5.5 });
  createPropHelper(group, props, zones, textures, 't_barrel_1', 'metal_barrel', -8.8, -5.2);
  createPropHelper(group, props, zones, textures, 't_barrel_2', 'metal_barrel', 8.8, -5.2);
  createPropHelper(group, props, zones, textures, 't_crate_1', 'crate', -8.8, 5.0);
  createPropHelper(group, props, zones, textures, 't_crate_2', 'crate', 8.8, 5.0);

  return {
    id: 'grand_tournament',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#101628',
    fogDensity: 0.012,
    update: (dt, elapsed, excitement) => {
      updateCrowd(dt, excitement);
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 13.5 + smoothExcitement * 5.5 + Math.sin(elapsed * 3.0 + i) * 0.8;
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ARENA 3: TERRAÇO DA ACADEMIA NEXUS (Sunset High-Altitude Rooftop Deck)
 */
function buildRooftopArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.5, maxX: 10.5, minZ: -6.5, maxZ: 6.5 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const roofMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.rooftopFloor, roughness: 0.85, metalness: 0.12, flatShading: true }),
  );
  const parapetMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#333b48', roughness: 0.82, metalness: 0.25, flatShading: true }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#212833', roughness: 0.6, metalness: 0.6, flatShading: true }),
  );
  const hazardMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }),
  );

  // Rooftop slab extending downward like a skyscraper top
  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(26, 22, 18), parapetMat);
  towerBody.position.y = -11.01;
  group.add(towerBody);

  const roofFloor = new THREE.Mesh(new THREE.PlaneGeometry(25, 17, 14, 10), roofMat);
  roofFloor.rotation.x = -Math.PI / 2;
  roofFloor.position.y = 0.01;
  roofFloor.receiveShadow = true;
  group.add(roofFloor);

  // Helipad Circle & 'H' markings
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.85, 20),
    new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.03;
  group.add(padRing);

  // Rooftop perimeter low parapet wall + safety caution trim
  const pBack = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.9, 0.55), parapetMat);
  pBack.position.set(0, 0.45, -8.3);
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 17.2), parapetMat);
  pLeft.position.set(-12.4, 0.45, 0);
  const pRight = pLeft.clone();
  pRight.position.x = 12.4;
  group.add(pBack, pLeft, pRight);

  const hazBack = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 0.35), hazardMat);
  hazBack.rotation.x = -Math.PI / 2;
  hazBack.position.set(0, 0.025, -7.2);
  const hazFront = hazBack.clone();
  hazFront.position.z = 7.2;
  group.add(hazBack, hazFront);

  // Rooftop radar dish / academy antenna tower & glowing beacon
  const antBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.2), steelMat);
  antBase.position.set(-10.5, 1.4, -7.0);
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 7.5, 6), steelMat);
  antMast.position.set(-10.5, 6.2, -7.0);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshBasicMaterial({ color: '#fb7185' }));
  beacon.position.set(-10.5, 10.1, -7.0);
  group.add(antBase, antMast, beacon);

  // Distant low-poly city skyline beyond the rooftop drop-off (outdoor horizon!)
  const cityMat = new THREE.MeshStandardMaterial({ color: '#1f2336', roughness: 0.92, flatShading: true });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  const buildings: [number, number, number, number, number][] = [
    [-34, -28, 7, 36, 7],
    [-20, -34, 9, 44, 8],
    [-6, -38, 8, 30, 8],
    [10, -36, 10, 48, 9],
    [26, -30, 8, 38, 7],
    [36, -16, 7, 32, 8],
    [-36, -12, 8, 28, 7],
    [34, 8, 9, 34, 8],
    [-34, 10, 8, 30, 8],
  ];
  for (const [bx, bz, bw, bh, bd] of buildings) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cityMat);
    b.position.set(bx, bh * 0.5 - 24, bz);
    group.add(b);
    const roofBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), winGlowMat);
    roofBeacon.position.set(bx, bh - 23.6, bz);
    group.add(roofBeacon);
  }

  // Warm sunset rim & rooftop work lights
  const sunLight = new THREE.PointLight('#ff9e5e', 28, 40, 1.3);
  sunLight.position.set(0, 11, -12);
  const padLight = new THREE.PointLight('#fde68a', 14, 24, 1.5);
  padLight.position.set(0, 8, 4);
  group.add(sunLight, padLight);
  lampLights.push(sunLight, padLight);

  zones.push({ id: 'roof_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 6.5 });
  createPropHelper(group, props, zones, textures, 'r_barrel_1', 'metal_barrel', -5.4, -4.4);
  createPropHelper(group, props, zones, textures, 'r_barrel_2', 'metal_barrel', 5.6, 4.2);
  createPropHelper(group, props, zones, textures, 'r_crate_1', 'crate', 6.4, -4.4);
  createPropHelper(group, props, zones, textures, 'r_crate_2', 'crate', -6.2, 4.4);
  createPropHelper(group, props, zones, textures, 'r_planter_1', 'planter', 9.2, -5.0);

  return {
    id: 'rooftop_academy',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#3c2942',
    fogDensity: 0.013,
    update: (_dt, elapsed) => {
      beacon.visible = Math.sin(elapsed * 4.5) > -0.2;
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ARENA 4: RUÍNAS SUBTERRÂNEAS DE TREINO (Ancient Flooded Stone & Glowing Crystals)
 */
function buildSubterraneanRuinsArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.5, maxX: 10.5, minZ: -6.5, maxZ: 6.5 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const stoneFloorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: textures.ruinsStone, roughness: 0.88, metalness: 0.06, flatShading: true }),
  );
  const caveRockMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1b262a', roughness: 0.95, metalness: 0.04, flatShading: true }),
  );
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#2dd4bf',
    emissive: '#0d9488',
    emissiveIntensity: 0.9,
    roughness: 0.25,
    flatShading: true,
  });

  // Expansive stone chamber floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 32, 16, 12), stoneFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Central shallow ancient water pool
  const waterDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.0, 14),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.waterPool,
        roughness: 0.16,
        metalness: 0.45,
        transparent: true,
        opacity: 0.78,
      }),
    ),
  );
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.set(0, 0.03, 0);
  group.add(waterDisc);
  zones.push({ id: 'ruins_water', kind: 'water', position: new THREE.Vector3(0, 0, 0), radius: 4.4 });
  zones.push({ id: 'ruins_shadow_1', kind: 'shadow', position: new THREE.Vector3(-8.5, 0, -4.5), radius: 3.5 });
  zones.push({ id: 'ruins_shadow_2', kind: 'shadow', position: new THREE.Vector3(8.5, 0, -4.5), radius: 3.5 });

  // Natural cavern rock formations & ancient colonnade around perimeter
  const rockClusters: [number, number, number, number][] = [
    [-14, -9, 3.6, 8],
    [-8, -11.5, 4.2, 9],
    [0, -12, 4.8, 10],
    [8, -11.5, 4.0, 8.5],
    [14, -9, 3.8, 8],
    [-15, 0, 3.5, 7],
    [15, 0, 3.5, 7],
    [-14, 8, 3.2, 6],
    [14, 8, 3.2, 6],
  ];
  for (const [rx, rz, rr, rh] of rockClusters) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), caveRockMat);
    rock.scale.set(1.1, rh / rr * 0.65, 1.0);
    rock.position.set(rx, rh * 0.25, rz);
    group.add(rock);
  }

  // Giant glowing crystal spires around back cavern wall
  const spireCoords: [number, number, number][] = [
    [-9.5, 2.2, -9.2],
    [0, 3.0, -9.8],
    [9.5, 2.2, -9.2],
  ];
  spireCoords.forEach(([sx, sy, sz], idx) => {
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
    spire.scale.set(0.75, 2.2, 0.75);
    spire.position.set(sx, sy, sz);
    group.add(spire);

    if (idx === 1) {
      const pLight = new THREE.PointLight('#2dd4bf', 30, 34, 1.4);
      pLight.position.set(sx, sy + 1.8, sz + 2.2);
      group.add(pLight);
      lampLights.push(pLight);
    }
  });

  // Warm torchlight accents
  const torchLight = new THREE.PointLight('#f59e0b', 16, 22, 1.5);
  torchLight.position.set(0, 7.5, 3);
  group.add(torchLight);
  lampLights.push(torchLight);

  createPropHelper(group, props, zones, textures, 'ru_pillar_1', 'stone_pillar', -6.8, -4.4);
  createPropHelper(group, props, zones, textures, 'ru_pillar_2', 'stone_pillar', 6.8, -4.4);
  createPropHelper(group, props, zones, textures, 'ru_crystal_1', 'crystal_pylon', -7.2, 4.0);
  createPropHelper(group, props, zones, textures, 'ru_crystal_2', 'crystal_pylon', 7.2, 4.0);
  createPropHelper(group, props, zones, textures, 'ru_planter_1', 'planter', -3.2, -5.2);
  createPropHelper(group, props, zones, textures, 'ru_planter_2', 'planter', 3.4, 5.2);
  createPropHelper(group, props, zones, textures, 'ru_crate_1', 'crate', 0.2, -5.5);

  return {
    id: 'subterranean_ruins',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#0b181f',
    fogDensity: 0.022,
    update: (_dt, elapsed) => {
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 18 + Math.sin(elapsed * 3.2 + i * 1.7) * 3.0;
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ============================================================================
 * ARENA 5: CIDADE — LUTA CLANDESTINA (Nocturnal Underground Street-Fight Lot)
 * ============================================================================
 */
function buildClandestineCityArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const bounds = { minX: -11.0, maxX: 11.0, minZ: -7.4, maxZ: 7.4 };

  const asphaltMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#20242e',
      map: textures.concreteFloor,
      roughness: 0.78,
      metalness: 0.14,
      flatShading: true,
    }),
  );
  const concreteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#4b5563',
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const fencePostMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.55,
      metalness: 0.72,
      flatShading: true,
    }),
  );
  const fenceWireMat = new THREE.MeshBasicMaterial({
    color: '#64748b',
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });
  const buildingDarkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1b202c',
      map: textures.stainedBrick,
      roughness: 0.88,
      flatShading: true,
    }),
  );
  const buildingSlateMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#242b3a',
      roughness: 0.84,
      flatShading: true,
    }),
  );

  // Wet city asphalt floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 34, 14, 12), asphaltMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Painted underground street-fight chalk/paint ring lines
  const paintLineMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const ringBorder = new THREE.Mesh(new THREE.RingGeometry(6.1, 6.28, 28), paintLineMat);
  ringBorder.rotation.x = -Math.PI / 2;
  ringBorder.position.y = 0.016;
  group.add(ringBorder);

  const centerStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 12.2), paintLineMat);
  centerStripe.rotation.x = -Math.PI / 2;
  centerStripe.position.y = 0.015;
  group.add(centerStripe);

  // Wet rain puddle in corner (water zone) + urban alley shadow zones
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 12),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.waterPool,
        roughness: 0.12,
        metalness: 0.55,
        transparent: true,
        opacity: 0.74,
      }),
    ),
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(-5.8, 0.025, 3.6);
  group.add(puddle);
  zones.push({ id: 'city_puddle', kind: 'water', position: new THREE.Vector3(-5.8, 0, 3.6), radius: 2.8 });
  zones.push({ id: 'city_shadow_l', kind: 'shadow', position: new THREE.Vector3(-8.6, 0, -5.0), radius: 3.6 });
  zones.push({ id: 'city_shadow_r', kind: 'shadow', position: new THREE.Vector3(8.6, 0, -5.0), radius: 3.6 });
  zones.push({ id: 'city_metal_center', kind: 'metal', position: new THREE.Vector3(0, 0, 0), radius: 10.0 });

  // Perimeter chain-link fence & concrete Jersey barriers
  const buildFenceSegment = (x: number, z: number, len: number, rotY: number) => {
    const seg = new THREE.Group();
    seg.position.set(x, 0, z);
    seg.rotation.y = rotY;

    const jersey = new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 0.55), concreteMat);
    jersey.position.y = 0.375;
    jersey.receiveShadow = true;
    seg.add(jersey);

    const meshWall = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.7, Math.max(4, Math.round(len)), 4), fenceWireMat);
    meshWall.position.y = 2.1;
    seg.add(meshWall);

    const postCount = Math.max(2, Math.round(len / 4));
    for (let i = 0; i <= postCount; i++) {
      const px = -len / 2 + (i / postCount) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.55, 6), fencePostMat);
      post.position.set(px, 1.775, 0);
      seg.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), fencePostMat);
    topRail.position.y = 3.5;
    seg.add(topRail);

    group.add(seg);
  };

  buildFenceSegment(0, -8.6, 25.2, 0);
  buildFenceSegment(-12.6, 0, 17.4, Math.PI / 2);
  buildFenceSegment(12.6, 0, 17.4, Math.PI / 2);

  // Two parked blocky PS1 street-racer cars outside the fence casting headlight beams
  const buildParkedCar = (x: number, z: number, rotY: number, bodyHex: string) => {
    const car = new THREE.Group();
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    const bodyMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.4, metalness: 0.5, flatShading: true }),
    );
    const glassMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9, flatShading: true });
    const headMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 4.1), bodyMat);
    chassis.position.y = 0.62;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.56, 2.0), glassMat);
    cabin.position.set(0, 1.18, -0.2);
    car.add(chassis, cabin);

    const wheelCoords: [number, number][] = [
      [-0.92, 1.25],
      [0.92, 1.25],
      [-0.92, -1.25],
      [0.92, -1.25],
    ];
    for (const [wx, wz] of wheelCoords) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 8), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.36, wz);
      car.add(wheel);
    }

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.08), headMat);
    hlL.position.set(-0.6, 0.68, 2.06);
    const hlR = hlL.clone();
    hlR.position.x = 0.6;
    car.add(hlL, hlR);

    group.add(car);
  };

  buildParkedCar(-7.2, -10.6, 0.22, '#991b1b');
  buildParkedCar(7.4, -10.5, -0.25, '#1d4ed8');

  // Surrounding low-poly city buildings & vibrant neon signs
  const neonMeshes: THREE.Mesh[] = [];
  const cityBuildings: [number, number, number, number, number, string][] = [
    [-16, -15, 7, 15, 6, '#ec4899'],
    [-8, -17, 8, 19, 6, '#22d3ee'],
    [1, -18, 9, 22, 6, '#f59e0b'],
    [10, -17, 7, 17, 6, '#a855f7'],
    [17, -14, 7, 14, 6, '#ec4899'],
    [-19, -3, 6, 13, 10, '#22d3ee'],
    [19, -3, 6, 13, 10, '#f59e0b'],
  ];

  cityBuildings.forEach(([bx, bz, bw, bh, bd, neonHex], idx) => {
    const bMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      idx % 2 === 0 ? buildingDarkMat : buildingSlateMat,
    );
    bMesh.position.set(bx, bh / 2, bz);
    group.add(bMesh);

    // Glowing lit apartment windows
    const winMat = new THREE.MeshBasicMaterial({ color: idx % 3 === 0 ? '#fde68a' : '#38bdf8' });
    for (let wy = 3; wy < bh - 2; wy += 2.6) {
      for (let wx = -bw * 0.3; wx <= bw * 0.3; wx += 1.6) {
        if ((Math.round(wy + wx + idx) % 3) === 0) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05), winMat);
        win.position.set(bx + wx, wy, bz + bd / 2 + 0.04);
        group.add(win);
      }
    }

    // Neon vertical / horizontal urban billboard strip
    const neonBar = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.55, 0.72, 0.2),
      new THREE.MeshBasicMaterial({ color: neonHex }),
    );
    neonBar.position.set(bx, 5.2 + (idx % 3) * 1.8, bz + bd / 2 + 0.14);
    group.add(neonBar);
    neonMeshes.push(neonBar);
  });

  // Two sodium streetlights flanking the alley ring
  const lampCoords: [number, number, string][] = [
    [-10.5, -7.8, '#fb923c'],
    [10.5, -7.8, '#ec4899'],
    [0, -7.5, '#38bdf8'],
  ];
  lampCoords.forEach(([lx, lz, col], idx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), fencePostMat);
    pole.position.set(lx, 3.1, lz);
    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.2, 0.45), new THREE.MeshBasicMaterial({ color: col }));
    lampHead.position.set(lx, 6.2, lz + 0.35);
    group.add(pole, lampHead);

    if (idx < 2) {
      const pLight = new THREE.PointLight(col, 28, 30, 1.4);
      pLight.position.set(lx, 5.8, lz + 1.2);
      group.add(pLight);
      lampLights.push(pLight);
    }
  });

  // Interactive street-fight props (metal barrels & crates!)
  createPropHelper(group, props, zones, textures, 'city_barrel_1', 'metal_barrel', -6.8, -4.6);
  createPropHelper(group, props, zones, textures, 'city_barrel_2', 'metal_barrel', 6.8, -4.4);
  createPropHelper(group, props, zones, textures, 'city_barrel_3', 'metal_barrel', 5.8, 4.6);
  createPropHelper(group, props, zones, textures, 'city_crate_1', 'crate', -7.2, 4.2);
  createPropHelper(group, props, zones, textures, 'city_crate_2', 'crate', 0.4, -5.6);

  return {
    id: 'cidade_clandestina',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#0c1020',
    fogDensity: 0.017,
    update: (_dt, elapsed, excitement) => {
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 22 + Math.sin(elapsed * 5.2 + i * 2.1) * 3.5 + excitement * 6;
      }
      for (let i = 0; i < neonMeshes.length; i++) {
        const s = 1 + Math.sin(elapsed * 4 + i * 1.4) * 0.04;
        neonMeshes[i].scale.set(s, 1, 1);
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ============================================================================
 * ARENA 6: CAMPUS EXTERNO DA ACADEMIA (Open-Air Outdoor Courtyard)
 * ============================================================================
 */
function buildCampusExternoArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const bounds = { minX: -11.4, maxX: 11.4, minZ: -7.6, maxZ: 7.6 };

  const grassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#3a7a42', roughness: 0.94, metalness: 0.0, flatShading: true }),
  );
  const plazaStoneMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#a8a296',
      map: textures.concreteFloor,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const marbleTrimMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72, metalness: 0.1, flatShading: true }),
  );
  const academyWallMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78, flatShading: true }),
  );
  const academyRoofMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.68, flatShading: true }),
  );
  const glassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.25,
      metalness: 0.55,
      emissive: '#0c4a6e',
      emissiveIntensity: 0.35,
      flatShading: true,
    }),
  );
  const goldMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.65, flatShading: true }),
  );
  const barkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.92, flatShading: true }),
  );
  const leafMatA = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#2d6a3e', roughness: 0.88, flatShading: true }),
  );
  const leafMatB = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#408f4c', roughness: 0.86, flatShading: true }),
  );

  // Expansive campus lawn base slightly below courtyard stone (prevents Z-fighting)
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(76, 60), grassMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.05;
  lawn.receiveShadow = true;
  group.add(lawn);

  // Main paved stone campus courtyard deck flush at y = 0
  const plazaDeck = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.24, 18.0), plazaStoneMat);
  plazaDeck.position.y = -0.12;
  plazaDeck.receiveShadow = true;
  group.add(plazaDeck);

  // Courtyard inlaid stone border & Academia Nexus crest circle
  const crestRing = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.75, 24),
    new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  crestRing.rotation.x = -Math.PI / 2;
  crestRing.position.y = 0.015;
  group.add(crestRing);

  // Low campus stone curbing framing the plaza
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.38, 0.5), marbleTrimMat);
  curbN.position.set(0, 0.19, -9.0);
  const curbW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 18.2), marbleTrimMat);
  curbW.position.set(-12.8, 0.19, 0);
  const curbE = curbW.clone();
  curbE.position.x = 12.8;
  group.add(curbN, curbW, curbE);

  // Campus reflecting fountain near the north-center edge (water zone!)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, -10.8);
  const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.65, 14), marbleTrimMat);
  basinWall.position.y = 0.325;
  const fountainWater = new THREE.Mesh(
    new THREE.CircleGeometry(2.45, 14),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.waterPool,
        roughness: 0.15,
        metalness: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    ),
  );
  fountainWater.rotation.x = -Math.PI / 2;
  fountainWater.position.y = 0.56;
  const spoutCol = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.85, 8), marbleTrimMat);
  spoutCol.position.y = 0.92;
  const spoutBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.42, 0.35, 10), marbleTrimMat);
  spoutBowl.position.y = 1.78;
  const waterJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.95, 8),
    new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.72 }),
  );
  waterJet.position.y = 2.35;
  fountainGroup.add(basinWall, fountainWater, spoutCol, spoutBowl, waterJet);
  group.add(fountainGroup);

  zones.push({ id: 'campus_fountain_water', kind: 'water', position: new THREE.Vector3(0, 0, -6.4), radius: 3.4 });
  zones.push({ id: 'campus_sunlight', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 9.5 });

  // Grand Academia Nexus Main School Building in the background
  const schoolGroup = new THREE.Group();
  schoolGroup.position.set(0, 0, -19.5);

  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(28, 11.5, 7.5), academyWallMat);
  mainWing.position.y = 5.75;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(29.2, 1.6, 8.4), academyRoofMat);
  roof.position.y = 12.2;
  const clockTower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 4.6), academyWallMat);
  clockTower.position.set(0, 15.6, 0);
  const towerSpire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.6, 4), academyRoofMat);
  towerSpire.rotation.y = Math.PI / 4;
  towerSpire.position.set(0, 20.4, 0);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(1.3, 12), goldMat);
  clockFace.position.set(0, 16.0, 2.36);

  // Classical entrance columns & glass windows
  for (let cx = -11; cx <= 11; cx += 4.4) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 10.5, 8), marbleTrimMat);
    col.position.set(cx, 5.25, 4.0);
    schoolGroup.add(col);
  }
  for (let wx = -11; wx <= 11; wx += 3.6) {
    for (const wy of [3.5, 7.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.5), glassMat);
      win.position.set(wx, wy, 3.82);
      schoolGroup.add(win);
    }
  }
  const grandSteps = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.85, 2.4), marbleTrimMat);
  grandSteps.position.set(0, 0.425, 4.6);

  schoolGroup.add(mainWing, roof, clockTower, towerSpire, clockFace, grandSteps);
  group.add(schoolGroup);

  // Low-poly campus trees flanking the outdoor courtyard
  const treePositions: [number, number, number][] = [
    [-15.2, -10.2, 1.15],
    [-15.8, -3.0, 1.0],
    [-15.2, 4.8, 1.1],
    [15.2, -10.2, 1.15],
    [15.8, -3.0, 1.05],
    [15.2, 4.8, 1.1],
    [-10.2, -12.8, 0.95],
    [10.2, -12.8, 0.95],
  ];
  treePositions.forEach(([tx, tz, sc], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.4 * sc, 2.8 * sc, 6), barkMat);
    trunk.position.y = 1.4 * sc;
    const crown1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.75 * sc, 0),
      idx % 2 === 0 ? leafMatA : leafMatB,
    );
    crown1.position.set(0, 3.6 * sc, 0);
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * sc, 0), leafMatB);
    crown2.position.set(0.65 * sc, 4.5 * sc, 0.35 * sc);
    tree.add(trunk, crown1, crown2);
    group.add(tree);
  });

  // Campus benches along left & right stone borders
  const benchPositions: [number, number, number][] = [
    [-11.8, -3.2, Math.PI / 2],
    [-11.8, 3.2, Math.PI / 2],
    [11.8, -3.2, -Math.PI / 2],
    [11.8, 3.2, -Math.PI / 2],
  ];
  for (const [bx, bz, ry] of benchPositions) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.58), barkMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.1), barkMat);
    back.position.set(0, 0.78, -0.26);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.5), academyRoofMat);
    legL.position.set(-0.85, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.85;
    bench.add(seat, back, legL, legR);
    group.add(bench);
  }

  // Bright warm daylight fill
  const sunFill = new THREE.PointLight('#fffbeb', 28, 42, 1.2);
  sunFill.position.set(4, 14, 6);
  group.add(sunFill);
  lampLights.push(sunFill);

  // Interactive campus courtyard props (planters, decorative stone pillars & supply crates)
  createPropHelper(group, props, zones, textures, 'camp_planter_1', 'planter', -7.4, -4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_2', 'planter', 7.4, -4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_3', 'planter', -7.4, 4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_4', 'planter', 7.4, 4.8);
  createPropHelper(group, props, zones, textures, 'camp_pillar_1', 'stone_pillar', -9.2, 0.0);
  createPropHelper(group, props, zones, textures, 'camp_pillar_2', 'stone_pillar', 9.2, 0.0);
  createPropHelper(group, props, zones, textures, 'camp_crate_1', 'crate', 0.0, 5.8);

  return {
    id: 'campus_externo',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#6ea8dc',
    fogDensity: 0.0075,
    update: (_dt, elapsed) => {
      waterJet.scale.y = 0.92 + Math.sin(elapsed * 7.5) * 0.12;
      waterJet.rotation.y = elapsed * 2.2;
    },
    dispose: () => disposeArenaGroup(group),
  };
}

export function buildArenaById(arenaId: ArenaId, textures: ArenaTextureSet): BuiltArena {
  switch (arenaId) {
    case 'grand_tournament':
      return buildGrandTournamentArena(textures);
    case 'rooftop_academy':
      return buildRooftopArena(textures);
    case 'subterranean_ruins':
      return buildSubterraneanRuinsArena(textures);
    case 'cidade_clandestina':
      return buildClandestineCityArena(textures);
    case 'campus_externo':
      return buildCampusExternoArena(textures);
    case 'industrial':
    default:
      return buildIndustrialWarehouse(textures);
  }
}

export function getArenaMetadata(id: ArenaId): ArenaMetadata {
  return ARENA_LIST.find((a) => a.id === id) || ARENA_LIST[0];
}
