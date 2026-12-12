import * as THREE from 'three';
import { ArenaId, ArenaMetadata, GraphicsQualityPreset } from '../types/game';
import { applyPS1Material, ArenaTextureSet } from './ps1Textures';
import { buildVoidDimensionSceneGroup } from './maikeRig';
import {
  buildDetailedAcademySchool,
  buildDetailedCar,
  buildDetailedHouse,
  buildDetailedTree,
  buildIslandHorizonBackdrop,
  createBannerTexture,
  PngCrowdPlacement,
  populatePngCrowd,
} from './arenaScenery';
import {
  buildCampoTreinamentoArena,
  buildFlorestaIlhaArena,
  buildInsaneSuperTorneioArena,
  buildPatioEscolaArena,
  buildVulcaoIlhaArena,
} from './extraArenas';
import type { ArenaDestructionLayer, ArenaLightingPreset, ImpactDecalKind } from './arenaAtmosphere';
import { enhanceBuiltArena } from './arenaOverhaul';
import {
  buildAnimeSkyscraper,
  buildRuinedSkyscraper,
  createArchitecturalTexture,
} from './arenaWorldBuilder';

export type PropKind =
  | 'metal_barrel'
  | 'crate'
  | 'stone_pillar'
  | 'planter'
  | 'crystal_pylon'
  | 'bench'
  | 'lamp_post'
  | 'vehicle_prop';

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
  heldBySide: 1 | 2 | null;
  massKg: number;
  label: string;
  liftable: boolean;
  destructibleStructure?: boolean;
  electrifiedTimer: number;
  frozenTimer: number;
  flammable?: boolean;
  burningTimer?: number;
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
  lightingPreset?: ArenaLightingPreset;
  destruction?: ArenaDestructionLayer;
  spawnWaterRipple?: (x: number, z: number) => void;
  spawnImpactDecal?: (x: number, z: number, radius: number, kind: ImpactDecalKind) => void;
  spawnDebrisBurst?: (x: number, y: number, z: number, colorHex: string, count?: number) => void;
  applyQuality?: (quality: GraphicsQualityPreset) => void;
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
    thumbnailUrl: '/assets/aistudio/grand_tournament_7d870fd6.png',
  },
  {
    id: 'industrial',
    name: 'Galpão Industrial',
    subtitle: 'Setor de testes com vigas metálicas, barris e galeria de observação',
    environmentSummary: 'Barris metálicos arremessáveis · Poça condutora · Cantos sombrios',
    accentHex: '#38bdf8',
    thumbnailUrl: '/assets/aistudio/industrial_3f1d1fcf.png',
  },
  {
    id: 'rooftop_academy',
    name: 'Terraço da Academia Nexus',
    subtitle: 'Heliporto elevado ao pôr do sol com horizonte urbano aberto',
    environmentSummary: 'Luz solar forte · Correntes de vento · Caixas e geradores metálicos',
    accentHex: '#fb923c',
    thumbnailUrl: '/assets/aistudio/rooftop_academy_9df603c3.png',
  },
  {
    id: 'subterranean_ruins',
    name: 'Ruínas Subterrâneas',
    subtitle: 'Câmara ancestral alagada com pilares de pedra, musgo e cristais',
    environmentSummary: 'Rochas abundantes · Espelho d’água central · Vegetação e sombras',
    accentHex: '#2dd4bf',
    thumbnailUrl: '/assets/aistudio/subterranean_ruins_card.png',
  },
  {
    id: 'cidade_clandestina',
    name: 'Cidade — Luta Clandestina',
    subtitle: 'Ringue urbano noturno cercado por grades, prédios, carros com faróis e neons',
    environmentSummary: 'Asfalto molhado · Barris e caixas arremessáveis · Sombras urbanas e neon',
    accentHex: '#ec4899',
    thumbnailUrl: '/assets/aistudio/cidade_clandestina_74f66269.png',
  },
  {
    id: 'campus_externo',
    name: 'Campus Externo da Academia',
    subtitle: 'Pátio aberto em frente à fachada da Academia Nexus com árvores, fonte e gramado',
    environmentSummary: 'Luz solar aberta · Fonte d’água · Jardins e pilares de pedra',
    accentHex: '#4ade80',
    thumbnailUrl: '/assets/aistudio/campus_externo_ef3572ee.png',
  },
  {
    id: 'cidade_metropole',
    name: 'Cidade — Avenida Central',
    subtitle: 'Grande cruzamento urbano à luz do dia cercado por arranha-céus, semáforos e carros',
    environmentSummary: 'Avenida ampla · Metais urbanos · Luz solar intensa e jardineiras',
    accentHex: '#38bdf8',
    thumbnailUrl: '/assets/aistudio/cidade_metropole_2f31f394.png',
  },
  {
    id: 'cidade_destruida',
    name: 'Cidade Destruída',
    subtitle: 'Metrópole devastada em chamas com prédios desabados, crateras, destroços e fumaça',
    environmentSummary: 'Crateras incandescentes · Pilares caídos · Barris e escombros de pedra',
    accentHex: '#f97316',
    thumbnailUrl: '/assets/aistudio/cidade_destruida_a446cadf.png',
  },
  {
    id: 'super_torneio',
    name: 'Arena do Super Torneio',
    subtitle: 'Mega-Coliseu Celestial com anéis holográficos, feixes de plasma, telões gigantes e plateia PNG em delírio',
    environmentSummary: 'Mega-ringue celestial · Drones e lasers · Plateia expressiva lotada',
    accentHex: '#facc15',
    thumbnailUrl: '/assets/aistudio/super_torneio_310ecb5b.png',
  },
  {
    id: 'campo_treinamento',
    name: 'Campo de Treinamento (Escola)',
    subtitle: 'Ginásio interno tecnológico da Academia Nexus com galeria de alunos no 2º andar e alvos de treino',
    environmentSummary: 'Arena interna Nexus · Galeria com plateia PNG · Barris e caixas táticas',
    accentHex: '#38bdf8',
    thumbnailUrl: '/assets/aistudio/campo_treinamento_e54ebbf6.png',
  },
  {
    id: 'patio_escola',
    name: 'Pátio da Escola (Academia Nexus)',
    subtitle: 'Grande pátio ensolarado diante da escola gigante da Academia Nexus, fonte, cerejeiras, carros e colegas',
    environmentSummary: 'Escola gigante ao fundo · Cerejeiras em flor · Fonte central e torcida',
    accentHex: '#a855f7',
    thumbnailUrl: '/assets/aistudio/patio_escola_119444f4.png',
  },
  {
    id: 'vulcao_ilha',
    name: 'Vulcão da Ilha',
    subtitle: 'Platô vulcânico de basalto sobre a caldeira ativa de lava com cascatas incandescentes e brasas',
    environmentSummary: 'Caldeira de magma · Rochas de obsidiana · Calor extremo e cristais',
    accentHex: '#ff5500',
    thumbnailUrl: '/assets/aistudio/vulcao_ilha_83c53ca2.png',
  },
  {
    id: 'floresta_ilha',
    name: 'Floresta da Ilha',
    subtitle: 'Clareira ancestral cercada por árvores gigantes, riacho cristalino, ruínas com musgo e vaga-lumes',
    environmentSummary: 'Árvores colossais · Riacho condutor · Vegetação densa e raios de sol',
    accentHex: '#22c55e',
    thumbnailUrl: '/assets/aistudio/floresta_ilha_5d7d0ad4.png',
  },
  {
    id: 'dimensao_vazio',
    name: 'Dimensão Particular — Vazio de Nhar\'Zul',
    subtitle: 'Dimensão misteriosa de Maike com monólitos flutuantes, portais, prisões e Nhar\'Zul adormecido',
    environmentSummary: 'Plataformas de obsidiana · Portais roxos · Prisão dimensional · Abismo do Titã',
    accentHex: '#e040ff',
    thumbnailUrl: '/assets/aistudio/dimensao_vazio_d885bfc5.png',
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
  let massKg = 250;
  let label = 'Objeto da Arena';
  let liftable = true;
  let destructibleStructure = false;

  if (kind === 'metal_barrel') {
    radius = 0.48;
    height = 1.15;
    isMetal = true;
    massKg = 420;
    label = 'Barril de Aço';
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
    massKg = 180;
    label = 'Caixa Reforçada';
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
    massKg = 14500;
    label = 'Pilar de Concreto';
    destructibleStructure = true;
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
    massKg = 4200;
    label = 'Monólito de Cristal';
    destructibleStructure = true;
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
    massKg = 950;
    label = 'Jardineira de Pedra';
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.0), darkSteelMat);
    tub.position.y = 0.275;
    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), foliageMat);
    bush1.position.set(-0.26, 0.72, 0);
    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), foliageMat);
    bush2.position.set(0.28, 0.68, 0.08);
    pGroup.add(tub, bush1, bush2);
    zones.push({ id: `zone_${id}`, kind: 'plant', position: new THREE.Vector3(x, 0, z), radius: 2.8 });
  } else if (kind === 'bench') {
    radius = 0.85;
    height = 0.88;
    movable = true;
    hp = 90;
    massKg = 140;
    label = 'Banco de Madeira';
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 0.56), crateMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.42, 0.1), crateMat);
    back.position.set(0, 0.74, -0.24);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.5), darkSteelMat);
    legL.position.set(-0.74, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.74;
    pGroup.add(seat, back, legL, legR);
  } else if (kind === 'lamp_post') {
    radius = 0.42;
    height = 3.2;
    movable = false;
    isMetal = true;
    hp = 160;
    massKg = 680;
    label = 'Poste Metálico';
    destructibleStructure = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6), darkSteelMat);
    pole.position.y = 1.55;
    pole.castShadow = true;
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.18, 0.32),
      new THREE.MeshBasicMaterial({ color: '#fde68a' }),
    );
    lamp.position.set(0.22, 3.1, 0);
    pGroup.add(pole, lamp);
  } else if (kind === 'vehicle_prop') {
    radius = 1.25;
    height = 1.35;
    movable = true;
    isMetal = true;
    hp = 240;
    massKg = 1450;
    label = 'Carro Urbano';
    destructibleStructure = true;
    const car = buildDetailedCar({ bodyHex: '#e11d48', style: 'sport' });
    car.scale.setScalar(0.68);
    pGroup.add(car);
  }

  const flammable = kind === 'crate' || kind === 'bench' || kind === 'planter';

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
    heldBySide: null,
    massKg,
    label,
    liftable,
    destructibleStructure,
    electrifiedTimer: 0,
    frozenTimer: 0,
    flammable,
    burningTimer: 0,
  });
}

/**
 * Spawns a finite liftable concrete rubble chunk from destroyed structures or crater impacts.
 * Never spawns infinitely (hard-capped at 16 active arena props).
 */
export function spawnArenaRubbleFragment(
  arena: BuiltArena,
  x: number,
  z: number,
  massKg = 460,
  label = 'Bloco de Concreto',
): ArenaProp | null {
  const activeCount = arena.props.filter((p) => !p.destroyed).length;
  if (activeCount >= 16) return null;

  const pGroup = new THREE.Group();
  const scale = THREE.MathUtils.clamp(0.55 + Math.log10(Math.max(100, massKg)) * 0.14, 0.62, 1.32);
  const concreteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#78716c',
      roughness: 0.94,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const rebarMat = new THREE.MeshStandardMaterial({
    color: '#3f3f46',
    roughness: 0.6,
    metalness: 0.75,
    flatShading: true,
  });

  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56 * scale, 0), concreteMat);
  rock.scale.set(1.15, 0.78, 0.95);
  rock.position.y = 0.42 * scale;
  rock.castShadow = true;
  rock.receiveShadow = true;
  pGroup.add(rock);

  // Exposed steel rebar rods for PS1 industrial rubble feel
  for (let i = 0; i < 2; i++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55 * scale, 5), rebarMat);
    rod.position.set((i === 0 ? -0.22 : 0.24) * scale, 0.52 * scale, 0.1 * scale);
    rod.rotation.set(0.35, 0, i === 0 ? 0.6 : -0.5);
    pGroup.add(rod);
  }

  const clampedX = THREE.MathUtils.clamp(x, arena.bounds.minX + 0.8, arena.bounds.maxX - 0.8);
  const clampedZ = THREE.MathUtils.clamp(z, arena.bounds.minZ + 0.8, arena.bounds.maxZ - 0.8);
  pGroup.position.set(clampedX, 0, clampedZ);
  arena.group.add(pGroup);

  const prop: ArenaProp = {
    id: `rubble_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    kind: 'crate',
    mesh: pGroup,
    position: new THREE.Vector3(clampedX, 0, clampedZ),
    velocity: new THREE.Vector3((Math.random() - 0.5) * 3.5, 3.2, (Math.random() - 0.5) * 3.5),
    radius: 0.55 * scale,
    height: 0.86 * scale,
    movable: true,
    isMetal: false,
    isStone: true,
    isPlant: false,
    hp: 95,
    destroyed: false,
    thrownBySide: null,
    heldBySide: null,
    massKg,
    label,
    liftable: true,
    destructibleStructure: false,
    electrifiedTimer: 0,
    frozenTimer: 0,
  };
  arena.props.push(prop);
  return prop;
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

  // Overhead Industrial Gantry Crane, Glowing Conduits, Spinning Exhaust Fans & Parked Patrol Car!
  const gantryRail = new THREE.Mesh(new THREE.BoxGeometry(26.5, 0.75, 0.9), rustedSteelMat);
  gantryRail.position.set(0, 9.2, -5.8);
  const craneCab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.4), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.6, flatShading: true }));
  craneCab.position.set(3.5, 8.6, -5.8);
  group.add(gantryRail, craneCab);

  // Glowing Industrial Reactor Pipes along the back wall
  const cyanPipeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  for (const px of [-9.5, -6.5, 6.5, 9.5]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 10.5, 6), darkSteelMat);
    pipe.position.set(px, 5.25, -10.0);
    const glowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.45, 6), cyanPipeMat);
    glowBand.position.set(px, 6.2, -10.0);
    group.add(pipe, glowBand);
  }

  // Twin Spinning Wall Ventilation Exhaust Fans on back wall
  const exhaustFans: THREE.Group[] = [];
  for (const fx of [-4.2, 4.2]) {
    const fanRim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.18, 6, 12), darkSteelMat);
    fanRim.position.set(fx, 7.6, -10.12);
    const fanHub = new THREE.Group();
    fanHub.position.set(fx, 7.6, -10.06);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.4, 0.08), rustedSteelMat);
      blade.rotation.z = (b / 4) * Math.PI;
      fanHub.add(blade);
    }
    group.add(fanRim, fanHub);
    exhaustFans.push(fanHub);
  }

  // Detailed Nexus Patrol Car parked by the back warehouse loading bay!
  const bayCar = buildDetailedCar({ style: 'police', headlightsOn: true, scale: 0.92 });
  bayCar.position.set(8.6, 0, -8.8);
  bayCar.rotation.y = -0.35;
  group.add(bayCar);

  // Expressive PNG Observers & Instructors watching from the elevated left observation catwalk!
  const indObservers: PngCrowdPlacement[] = [
    { x: -12.1, y: 1.45, z: -3.2, yaw: Math.PI / 2, scale: 0.95, phase: 0.4, variant: 3 },
    { x: -12.1, y: 1.45, z: -5.4, yaw: Math.PI / 2, scale: 0.96, phase: 1.8, variant: 0 },
    { x: -12.1, y: 1.45, z: -7.5, yaw: Math.PI / 2, scale: 0.94, phase: 3.1, variant: 8 },
  ];
  const indCrowd = populatePngCrowd(indObservers, { baseWidth: 1.0, baseHeight: 1.5 });
  group.add(indCrowd.group);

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
    fogDensity: 0.025,
    update: (dt, elapsed, excitement) => {
      indCrowd.update(dt, elapsed, excitement);
      for (let i = 0; i < exhaustFans.length; i++) {
        exhaustFans[i].rotation.z = elapsed * (i === 0 ? 2.6 : -2.9);
      }
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 18.5 + Math.sin(elapsed * 6.5 + i * 2.1) * 1.1;
      }
    },
    dispose: () => {
      indCrowd.dispose();
      disposeArenaGroup(group);
    },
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

  // Giant Overhead Tournament Scoreboard Arch with Crisp Glowing Nexus Banner Texture!
  const gtBannerTex = createBannerTexture('GRANDE TORNEIO NEXUS', 'ESTÁDIO OFICIAL DA ACADEMIA', '#f59e0b', '#12182b');
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 12.6, 0.95), steelMat);
  archLeft.position.set(-11.2, 5.4, -18.8);
  const archRight = archLeft.clone();
  archRight.position.x = 11.2;
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(23.8, 3.1, 1.0), crimsonMat);
  archBeam.position.set(0, 11.2, -18.8);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(18.6, 2.45),
    new THREE.MeshBasicMaterial({ map: gtBannerTex }),
  );
  screenGlow.position.set(0, 11.2, -18.22);
  group.add(archLeft, archRight, archBeam, screenGlow);

  // Sweeping Stadium Spotlight Beams & Outer Stadium Rim Canopy!
  const spotBeams: THREE.Mesh[] = [];
  for (const sx of [-16, 16]) {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 26, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fde68a',
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.set(sx, 12, -16.5);
    group.add(beam);
    spotBeams.push(beam);
  }

  // Distant Giant Academy Dome Silhouette & City Lights rising behind the stadium bowl
  const bgSchool = buildDetailedAcademySchool({ scale: 0.65, nightMode: true });
  bgSchool.position.set(0, -1.0, -44);
  group.add(bgSchool);

  // Tiered Stadium Grandstands Packed with Expressive PNG Crowd Spectators!
  const seats: PngCrowdPlacement[] = [];
  let crowdSeed = 1337;
  const nextRand = () => {
    crowdSeed = (crowdSeed * 16807) % 2147483647;
    return (crowdSeed - 1) / 2147483646;
  };

  // Back grandstand (5 stepped rows: z from -10.8 to -16.8)
  for (let row = 0; row < 5; row++) {
    const tierY = 0.25 + row * 1.08;
    const tierZ = -10.8 - row * 1.48;
    const step = new THREE.Mesh(new THREE.BoxGeometry(29.0, 1.08, 1.44), bleacherMat);
    step.position.set(0, tierY - 0.54, tierZ);
    group.add(step);

    for (let x = -13.2; x <= 13.2; x += 1.42) {
      if (nextRand() < 0.07) continue;
      seats.push({
        x: x + (nextRand() - 0.5) * 0.24,
        y: tierY,
        z: tierZ + (nextRand() - 0.5) * 0.18,
        yaw: (nextRand() - 0.5) * 0.16,
        phase: nextRand() * Math.PI * 2,
        scale: 0.92 + nextRand() * 0.18,
        variant: Math.floor(nextRand() * 10),
      });
    }
  }

  // Left & Right side grandstands (4 stepped rows: x from ±14.6 to ±19.0, z from -8.8 to +6.8)
  for (const side of [-1, 1] as const) {
    for (let row = 0; row < 4; row++) {
      const tierY = 0.25 + row * 1.08;
      const tierX = side * (14.6 + row * 1.46);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.08, 18.0), bleacherMat);
      step.position.set(tierX, tierY - 0.54, -1.0);
      group.add(step);

      for (let z = -8.6; z <= 6.6; z += 1.52) {
        if (nextRand() < 0.08) continue;
        seats.push({
          x: tierX + (nextRand() - 0.5) * 0.18,
          y: tierY,
          z: z + (nextRand() - 0.5) * 0.22,
          yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
          phase: nextRand() * Math.PI * 2,
          scale: 0.92 + nextRand() * 0.18,
          variant: Math.floor(nextRand() * 10),
        });
      }
    }
  }

  const pngCrowd = populatePngCrowd(seats, { baseWidth: 1.08, baseHeight: 1.62 });
  group.add(pngCrowd.group);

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
    fogDensity: 0.01,
    update: (dt, elapsed, excitement) => {
      pngCrowd.update(dt, elapsed, excitement);
      for (let i = 0; i < spotBeams.length; i++) {
        spotBeams[i].rotation.z = Math.sin(elapsed * 0.8 + i * 2.1) * 0.42;
      }
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 15.5 + excitement * 6.5 + Math.sin(elapsed * 3.0 + i) * 0.8;
      }
    },
    dispose: () => {
      pngCrowd.dispose();
      gtBannerTex.dispose();
      disposeArenaGroup(group);
    },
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

  // Sunset Island Ocean, Volcano Peak & Drifting Golden Clouds below the Rooftop!
  const sunsetHorizon = buildIslandHorizonBackdrop({
    includeVolcano: true,
    includeOcean: true,
    includeClouds: true,
    sunsetTint: true,
    yOffset: -14,
  });
  group.add(sunsetHorizon.group);

  // Rotating Rooftop Radar Dish
  const radarDish = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.7, 8), parapetMat);
  radarDish.position.set(10.2, 3.2, -7.2);
  radarDish.rotation.z = -0.6;
  const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.5, 6), steelMat);
  radarBase.position.set(10.2, 1.25, -7.2);
  group.add(radarBase, radarDish);

  // Adjacent Giant Academia Nexus Dome & Coastal Town Houses visible across the sunset skyline!
  const nearbySchool = buildDetailedAcademySchool({ scale: 0.85, nightMode: true });
  nearbySchool.position.set(-28, -16, -38);
  nearbySchool.rotation.y = 0.42;
  group.add(nearbySchool);

  const sunsetFacadeTex = createArchitecturalTexture('sunset_city', 101);
  const sunsetRoofs: Array<'antenna' | 'dome' | 'water_tower' | 'helipad' | 'stepped'> = [
    'antenna',
    'stepped',
    'helipad',
    'dome',
    'water_tower',
    'antenna',
  ];
  const buildings: [number, number, number, number, number][] = [
    [-20, -34, 9.5, 44, 8.5],
    [-6, -38, 8.5, 34, 8.5],
    [10, -36, 10.5, 48, 9.5],
    [26, -30, 8.5, 38, 8],
    [36, -16, 8, 32, 8.5],
    [-36, -12, 8.5, 28, 7.5],
  ];
  buildings.forEach(([bx, bz, bw, bh, bd], idx) => {
    const tower = buildAnimeSkyscraper({
      width: bw,
      depth: bd,
      height: bh,
      facadeTex: sunsetFacadeTex,
      accentColor: idx % 2 === 0 ? '#f97316' : '#38bdf8',
      trimColor: '#3b2d4a',
      roofStyle: sunsetRoofs[idx % sunsetRoofs.length],
      nightGlow: true,
    });
    tower.position.set(bx, -24, bz);
    group.add(tower);
  });

  // Detailed Town Houses on the hillside terrace below
  for (const [hx, hz, col] of [
    [22, -20, '#e8dcc8'],
    [32, -22, '#f5d0c5'],
    [-26, -22, '#dbeafe'],
  ] as [number, number, string][]) {
    const h = buildDetailedHouse({ wallHex: col, roofHex: '#7c2d12', nightGlow: true, scale: 1.4 });
    h.position.set(hx, -14, hz);
    group.add(h);
  }

  // Warm sunset rim & rooftop work lights
  const sunLight = new THREE.PointLight('#ff9e5e', 30, 44, 1.25);
  sunLight.position.set(0, 11, -12);
  const padLight = new THREE.PointLight('#fde68a', 16, 26, 1.45);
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
    skyColorHex: '#462c4d',
    fogDensity: 0.011,
    update: (dt, elapsed) => {
      beacon.visible = Math.sin(elapsed * 4.5) > -0.2;
      radarDish.rotation.y = elapsed * 0.9;
      for (let i = 0; i < sunsetHorizon.clouds.length; i++) {
        sunsetHorizon.clouds[i].position.x += dt * 0.4;
        if (sunsetHorizon.clouds[i].position.x > 65) sunsetHorizon.clouds[i].position.x = -65;
      }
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

  // Giant glowing crystal spires, ancient vaulted arches, cavern stalactites & subterranean waterfalls!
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

  // Ancient Carved Stone Temple Archway & Glowing Subterranean Waterfalls
  const templeArchL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.8, 1.8), caveRockMat);
  templeArchL.position.set(-5.8, 4.4, -10.8);
  const templeArchR = templeArchL.clone();
  templeArchR.position.x = 5.8;
  const templeLintel = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.6, 2.2), caveRockMat);
  templeLintel.position.set(0, 9.2, -10.8);
  group.add(templeArchL, templeArchR, templeLintel);

  const waterfalls: THREE.Mesh[] = [];
  const wfMat = new THREE.MeshBasicMaterial({ color: '#5eead4', transparent: true, opacity: 0.52 });
  for (const wx of [-4.2, 4.2]) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 10.5), wfMat);
    wf.position.set(wx, 5.2, -11.4);
    group.add(wf);
    waterfalls.push(wf);
  }

  // Hanging Cavern Stalactites & Floating Luminous Runic Crystal Shards
  for (let s = -10; s <= 10; s += 4.0) {
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.4, 5), caveRockMat);
    stal.rotation.x = Math.PI;
    stal.position.set(s, 11.4, -9.2 - (Math.abs(s) % 3));
    group.add(stal);
  }
  const floatRunes: THREE.Mesh[] = [];
  for (let r = 0; r < 6; r++) {
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
    rune.position.set(-7.5 + r * 3.0, 3.8 + (r % 2) * 1.4, -8.5);
    group.add(rune);
    floatRunes.push(rune);
  }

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
    fogDensity: 0.019,
    update: (_dt, elapsed) => {
      for (let i = 0; i < waterfalls.length; i++) {
        waterfalls[i].scale.x = 0.92 + Math.sin(elapsed * 7.5 + i) * 0.1;
      }
      for (let i = 0; i < floatRunes.length; i++) {
        floatRunes[i].rotation.y = elapsed * 1.8 + i;
        floatRunes[i].position.y = 3.8 + (i % 2) * 1.4 + Math.sin(elapsed * 2.2 + i) * 0.35;
      }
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

  // Detailed 3D Street-Racer Cars parked outside the fence with glowing volumetric headlights!
  const car1 = buildDetailedCar({ bodyHex: '#b91c1c', style: 'sport', headlightsOn: true });
  car1.position.set(-7.6, 0, -10.9);
  car1.rotation.y = 0.28;
  const car2 = buildDetailedCar({ bodyHex: '#1d4ed8', style: 'sport', headlightsOn: true });
  car2.position.set(7.6, 0, -10.8);
  car2.rotation.y = -0.32;
  const car3 = buildDetailedCar({ style: 'police', headlightsOn: false });
  car3.position.set(-15.5, 0, -8.5);
  car3.rotation.y = 0.72;
  group.add(car1, car2, car3);

  // Expressive PNG Underground Street-Fight Spectators cheering behind the chain-link fence!
  const streetCrowdSeats: PngCrowdPlacement[] = [];
  for (let x = -10.5; x <= 10.5; x += 2.1) {
    if (Math.abs(x) > 5.4 && Math.abs(x) < 9.5) continue; // Space for headlights
    streetCrowdSeats.push({
      x,
      y: 0.02,
      z: -9.5,
      yaw: 0,
      scale: 0.96,
      phase: x * 0.9,
      variant: Math.abs(Math.round(x * 3)) % 10,
    });
  }
  for (const side of [-1, 1] as const) {
    for (let z = -5.5; z <= 5.5; z += 2.6) {
      streetCrowdSeats.push({
        x: side * 13.6,
        y: 0.02,
        z,
        yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
        scale: 0.95,
        phase: z + side * 2,
        variant: Math.abs(Math.round(z * 2 + side * 5)) % 10,
      });
    }
  }
  const streetCrowd = populatePngCrowd(streetCrowdSeats, { baseWidth: 1.04, baseHeight: 1.56 });
  group.add(streetCrowd.group);

  // Detailed 3D Nighttime Urban Houses flanking the neon alley blocks!
  const urbanHouseL = buildDetailedHouse({ wallHex: '#334155', roofHex: '#1e293b', trimHex: '#94a3b8', nightGlow: true, scale: 1.1 });
  urbanHouseL.position.set(-17.8, 0, 5.2);
  urbanHouseL.rotation.y = Math.PI / 2;
  const urbanHouseR = buildDetailedHouse({ wallHex: '#3f3f46', roofHex: '#27272a', trimHex: '#a1a1aa', nightGlow: true, scale: 1.1 });
  urbanHouseR.position.set(17.8, 0, 5.2);
  urbanHouseR.rotation.y = -Math.PI / 2;
  group.add(urbanHouseL, urbanHouseR);

  // Surrounding architecturally detailed nocturnal apartment blocks & vibrant neon signs
  const neonMeshes: THREE.Mesh[] = [];
  const nightAptTex = createArchitecturalTexture('night_apt', 149);
  const cityBuildings: [number, number, number, number, number, string][] = [
    [-16, -16, 7.5, 17, 6.5, '#ec4899'],
    [-8, -18, 8.5, 22, 6.5, '#22d3ee'],
    [1, -19, 9.5, 25, 6.5, '#f59e0b'],
    [10, -18, 7.5, 20, 6.5, '#a855f7'],
    [17, -15, 7.5, 16, 6.5, '#ec4899'],
    [-19, -4, 6.5, 15, 9, '#22d3ee'],
    [19, -4, 6.5, 15, 9, '#f59e0b'],
  ];

  cityBuildings.forEach(([bx, bz, bw, bh, bd, neonHex], idx) => {
    const bldg = buildAnimeSkyscraper({
      width: bw,
      depth: bd,
      height: bh,
      facadeTex: nightAptTex,
      accentColor: neonHex,
      trimColor: '#1f2937',
      roofStyle: idx % 2 === 0 ? 'water_tower' : 'antenna',
      hasStorefront: true,
      nightGlow: true,
      neonColor: neonHex,
    });
    bldg.position.set(bx, 0, bz);
    group.add(bldg);

    const neonBar = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.58, 0.72, 0.22),
      new THREE.MeshBasicMaterial({ color: neonHex }),
    );
    neonBar.position.set(bx, 5.2 + (idx % 3) * 1.8, bz + bd / 2 + 0.36);
    group.add(neonBar);
    neonMeshes.push(neonBar);
  });

  // Sodium & Neon streetlights flanking the alley ring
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
    fogDensity: 0.0155,
    update: (dt, elapsed, excitement) => {
      streetCrowd.update(dt, elapsed, excitement);
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 22 + Math.sin(elapsed * 5.2 + i * 2.1) * 3.5 + excitement * 6;
      }
      for (let i = 0; i < neonMeshes.length; i++) {
        const s = 1 + Math.sin(elapsed * 4 + i * 1.4) * 0.04;
        neonMeshes[i].scale.set(s, 1, 1);
      }
    },
    dispose: () => {
      streetCrowd.dispose();
      disposeArenaGroup(group);
    },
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
  const academyRoofMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.68, flatShading: true }),
  );
  const barkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.92, flatShading: true }),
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

  // Monumental Upgraded Giant 3D Academia Nexus School + Island Horizon Backdrop!
  const campusHorizon = buildIslandHorizonBackdrop({ includeVolcano: true, includeOcean: true, includeClouds: true, yOffset: -0.6 });
  group.add(campusHorizon.group);

  const schoolGroup = buildDetailedAcademySchool({ scale: 0.96, nightMode: false });
  schoolGroup.position.set(0, 0, -24.5);
  group.add(schoolGroup);

  // Detailed 3D Island Town Houses & Parked Cars along the outer campus avenues
  const cHouseL = buildDetailedHouse({ wallHex: '#f5e6d3', roofHex: '#9a3412', stories: 2, scale: 1.1 });
  cHouseL.position.set(-26, 0, -14);
  cHouseL.rotation.y = 0.48;
  const cHouseR = buildDetailedHouse({ wallHex: '#e2e8f0', roofHex: '#1e3a8a', stories: 2, scale: 1.1 });
  cHouseR.position.set(26, 0, -14);
  cHouseR.rotation.y = -0.48;
  group.add(cHouseL, cHouseR);

  const cCarL = buildDetailedCar({ bodyHex: '#2563eb', style: 'sedan' });
  cCarL.position.set(-19.5, 0, 2.2);
  cCarL.rotation.y = 0.25;
  const cCarR = buildDetailedCar({ bodyHex: '#facc15', style: 'taxi' });
  cCarR.position.set(19.5, 0, -3.5);
  cCarR.rotation.y = -0.2;
  group.add(cCarL, cCarR);

  // Detailed Composite Campus Trees & Palms framing the outdoor courtyard
  const treePositions: [number, number, 'oak' | 'palm' | 'pine', number][] = [
    [-15.2, -10.2, 'oak', 1.15],
    [-15.8, -3.0, 'palm', 1.05],
    [-15.2, 4.8, 'oak', 1.1],
    [15.2, -10.2, 'oak', 1.15],
    [15.8, -3.0, 'palm', 1.05],
    [15.2, 4.8, 'oak', 1.1],
    [-10.2, -13.2, 'pine', 1.0],
    [10.2, -13.2, 'pine', 1.0],
  ];
  for (const [tx, tz, st, sc] of treePositions) {
    const tr = buildDetailedTree(st, sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // Expressive PNG Students cheering around the campus courtyard!
  const campusCrowdSeats: PngCrowdPlacement[] = [];
  for (const cx of [-9.5, -6.2, 6.2, 9.5]) {
    campusCrowdSeats.push({ x: cx, y: 0.02, z: -9.8, yaw: 0, scale: 0.96, phase: cx, variant: Math.abs(Math.round(cx)) % 10 });
  }
  const campusCrowd = populatePngCrowd(campusCrowdSeats, { baseWidth: 1.02, baseHeight: 1.54 });
  group.add(campusCrowd.group);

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

  createPropHelper(group, props, zones, textures, 'camp_planter_1', 'planter', -7.4, -4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_2', 'planter', 7.4, -4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_3', 'planter', -7.4, 4.8);
  createPropHelper(group, props, zones, textures, 'camp_planter_4', 'planter', 7.4, 4.8);
  createPropHelper(group, props, zones, textures, 'camp_pillar_1', 'stone_pillar', -9.2, 0.0);
  createPropHelper(group, props, zones, textures, 'camp_pillar_2', 'stone_pillar', 9.2, 0.0);
  createPropHelper(group, props, zones, textures, 'camp_bench_1', 'bench', -4.2, 5.8);
  createPropHelper(group, props, zones, textures, 'camp_bench_2', 'bench', 4.2, 5.8);

  return {
    id: 'campus_externo',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#6ea8dc',
    fogDensity: 0.0068,
    update: (dt, elapsed, excitement) => {
      campusCrowd.update(dt, elapsed, excitement);
      waterJet.scale.y = 0.92 + Math.sin(elapsed * 7.5) * 0.12;
      waterJet.rotation.y = elapsed * 2.2;
      for (let i = 0; i < campusHorizon.clouds.length; i++) {
        campusHorizon.clouds[i].position.x += dt * 0.42;
        if (campusHorizon.clouds[i].position.x > 65) campusHorizon.clouds[i].position.x = -65;
      }
    },
    dispose: () => {
      campusCrowd.dispose();
      disposeArenaGroup(group);
    },
  };
}

/**
 * ============================================================================
 * ARENA 7: CIDADE — AVENIDA CENTRAL (Daytime Downtown Metropolis Intersection)
 * ============================================================================
 */
function buildCidadeMetropoleArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const bounds = { minX: -11.4, maxX: 11.4, minZ: -7.5, maxZ: 7.5 };

  const asphaltMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#2c3340',
      map: textures.concreteFloor,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const sidewalkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.9, metalness: 0.05, flatShading: true }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72, flatShading: true }),
  );
  const whitePaintMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const yellowPaintMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Vast city asphalt ground extending to horizon
  const roadFloor = new THREE.Mesh(new THREE.PlaneGeometry(90, 80, 14, 12), asphaltMat);
  roadFloor.rotation.x = -Math.PI / 2;
  roadFloor.receiveShadow = true;
  group.add(roadFloor);

  // Raised concrete sidewalks flanking the battle intersection (back, left, right)
  const backSidewalk = new THREE.Mesh(new THREE.BoxGeometry(44, 0.24, 12), sidewalkMat);
  backSidewalk.position.set(0, 0.12, -14.8);
  backSidewalk.receiveShadow = true;
  const leftSidewalk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 34), sidewalkMat);
  leftSidewalk.position.set(-17.8, 0.12, 0);
  const rightSidewalk = leftSidewalk.clone();
  rightSidewalk.position.x = 17.8;
  group.add(backSidewalk, leftSidewalk, rightSidewalk);

  // Crosswalk stripes on east/west & north edges of the avenue intersection
  for (let i = -5; i <= 5; i++) {
    const stripeL = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.55), whitePaintMat);
    stripeL.rotation.x = -Math.PI / 2;
    stripeL.position.set(-10.8, 0.018, i * 1.15);
    const stripeR = stripeL.clone();
    stripeR.position.x = 10.8;
    group.add(stripeL, stripeR);
  }
  // Dashed yellow avenue divider line
  for (let x = -8.5; x <= 8.5; x += 2.8) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.2), yellowPaintMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.018, 0);
    group.add(dash);
  }

  // Architecturally rich anime skyscrapers with glass facades, storefronts, awnings & domed rooftops
  const metroDayTex = createArchitecturalTexture('modern_day', 187);
  const metroGlassTex = createArchitecturalTexture('modern_glass', 191);
  const metroShopTex = createArchitecturalTexture('anime_shop', 193);
  const billboardColors = ['#0ea5e9', '#f59e0b', '#ec4899', '#10b981', '#6366f1'];
  const metroRoofs: Array<'dome' | 'antenna' | 'helipad' | 'stepped' | 'water_tower'> = [
    'dome',
    'antenna',
    'helipad',
    'stepped',
    'dome',
    'water_tower',
    'stepped',
    'dome',
    'antenna',
  ];
  const towers: [number, number, number, number, number][] = [
    [-21, -18, 8.5, 24, 7.5],
    [-11, -20, 9.5, 30, 8.5],
    [0, -21, 10.5, 35, 8.5],
    [11, -20, 9.5, 28, 8.5],
    [21, -18, 8.5, 23, 7.5],
    [-22, -4, 7.5, 19, 9.5],
    [22, -4, 7.5, 21, 9.5],
    [-22, 9, 7.5, 17, 8.5],
    [22, 9, 7.5, 18, 8.5],
  ];
  towers.forEach(([bx, bz, bw, bh, bd], idx) => {
    const bGroup = buildAnimeSkyscraper({
      width: bw,
      depth: bd,
      height: bh,
      facadeTex: idx % 3 === 0 ? metroShopTex : idx % 2 === 0 ? metroDayTex : metroGlassTex,
      accentColor: billboardColors[idx % billboardColors.length],
      trimColor: '#e2e8f0',
      roofStyle: metroRoofs[idx % metroRoofs.length],
      hasStorefront: true,
    });
    bGroup.position.set(bx, 0, bz);
    if (bx < -20) bGroup.rotation.y = Math.PI / 2;
    else if (bx > 20) bGroup.rotation.y = -Math.PI / 2;
    group.add(bGroup);
  });

  // Detailed 3D Daytime City Cars (Taxi, Police, Sport, Sedan) + Moving Outer Avenue Traffic!
  const mcCar1 = buildDetailedCar({ style: 'taxi' });
  mcCar1.position.set(-14.2, 0, -6.2);
  mcCar1.rotation.y = Math.PI / 2;
  const mcCar2 = buildDetailedCar({ style: 'police' });
  mcCar2.position.set(14.2, 0, -6.2);
  mcCar2.rotation.y = -Math.PI / 2;
  const mcCar3 = buildDetailedCar({ bodyHex: '#e11d48', style: 'sport' });
  mcCar3.position.set(-7.4, 0, -10.8);
  mcCar3.rotation.y = 0.12;
  const mcCar4 = buildDetailedCar({ bodyHex: '#2563eb', style: 'sedan' });
  mcCar4.position.set(7.8, 0, -10.8);
  mcCar4.rotation.y = -0.08;
  group.add(mcCar1, mcCar2, mcCar3, mcCar4);

  // Moving background traffic car cruising smoothly along the far back avenue
  const movingTrafficCar = buildDetailedCar({ bodyHex: '#10b981', style: 'sport' });
  movingTrafficCar.position.set(-22, 0, -13.2);
  movingTrafficCar.rotation.y = Math.PI / 2;
  group.add(movingTrafficCar);

  // Detailed 3D Coastal City Houses tucked along the sunny avenues + Sidewalk Trees!
  const mHouseL = buildDetailedHouse({ wallHex: '#fef3c7', roofHex: '#c2410c', stories: 2, scale: 1.05 });
  mHouseL.position.set(-16.5, 0.22, -13.2);
  mHouseL.rotation.y = 0.25;
  const mHouseR = buildDetailedHouse({ wallHex: '#e0f2fe', roofHex: '#1d4ed8', stories: 2, scale: 1.05 });
  mHouseR.position.set(16.5, 0.22, -13.2);
  mHouseR.rotation.y = -0.25;
  group.add(mHouseL, mHouseR);

  for (const [tx, tz] of [[-15.2, 1.5], [15.2, 1.5], [-15.2, 7.5], [15.2, 7.5]] as [number, number][]) {
    const tr = buildDetailedTree('oak', 0.85);
    tr.position.set(tx, 0.22, tz);
    group.add(tr);
  }

  // Expressive PNG City Spectators watching the street battle from the sidewalks!
  const metroSeats: PngCrowdPlacement[] = [];
  for (let x = -11.5; x <= 11.5; x += 2.8) {
    metroSeats.push({ x, y: 0.26, z: -10.0, yaw: 0, scale: 0.94, phase: x, variant: Math.abs(Math.round(x * 2)) % 10 });
  }
  const metroCrowd = populatePngCrowd(metroSeats, { baseWidth: 1.02, baseHeight: 1.54 });
  group.add(metroCrowd.group);

  // Animated Traffic Lights at intersection corners
  const trafficGreenMeshes: THREE.Mesh[] = [];
  const trafficRedMeshes: THREE.Mesh[] = [];
  const signalCoords: [number, number, number][] = [
    [-12.2, -8.8, 0.35],
    [12.2, -8.8, -0.35],
  ];
  signalCoords.forEach(([sx, sz, ry]) => {
    const post = new THREE.Group();
    post.position.set(sx, 0, sz);
    post.rotation.y = ry;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6.0, 6), steelMat);
    pole.position.y = 3.0;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), steelMat);
    arm.position.set(sx < 0 ? 1.1 : -1.1, 5.7, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.36), steelMat);
    box.position.set(sx < 0 ? 1.8 : -1.8, 5.15, 0);
    const redLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.08), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    redLight.position.set(sx < 0 ? 1.8 : -1.8, 5.45, 0.19);
    const greenLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.08), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    greenLight.position.set(sx < 0 ? 1.8 : -1.8, 4.85, 0.19);
    trafficRedMeshes.push(redLight);
    trafficGreenMeshes.push(greenLight);
    post.add(pole, arm, box, redLight, greenLight);
    group.add(post);
  });

  const sunFill = new THREE.PointLight('#fffbeb', 28, 46, 1.2);
  sunFill.position.set(0, 15, 6);
  group.add(sunFill);
  lampLights.push(sunFill);

  zones.push({ id: 'metro_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 7.2 });
  zones.push({ id: 'metro_metal', kind: 'metal', position: new THREE.Vector3(0, 0, -4), radius: 9.5 });

  createPropHelper(group, props, zones, textures, 'mc_barrel_1', 'metal_barrel', -7.2, -5.0);
  createPropHelper(group, props, zones, textures, 'mc_barrel_2', 'metal_barrel', 7.2, -5.0);
  createPropHelper(group, props, zones, textures, 'mc_crate_1', 'crate', -7.8, 4.8);
  createPropHelper(group, props, zones, textures, 'mc_crate_2', 'crate', 7.8, 4.8);
  createPropHelper(group, props, zones, textures, 'mc_planter_1', 'planter', -9.8, 0.0);
  createPropHelper(group, props, zones, textures, 'mc_planter_2', 'planter', 9.8, 0.0);
  createPropHelper(group, props, zones, textures, 'mc_lamp_1', 'lamp_post', -9.2, -5.8);
  createPropHelper(group, props, zones, textures, 'mc_vehicle_1', 'vehicle_prop', 9.2, -5.6);

  return {
    id: 'cidade_metropole',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#7bb5e8',
    fogDensity: 0.008,
    update: (dt, elapsed, excitement) => {
      metroCrowd.update(dt, elapsed, excitement);
      movingTrafficCar.position.x += dt * 7.2;
      if (movingTrafficCar.position.x > 26) movingTrafficCar.position.x = -26;
      const greenPhase = Math.floor(elapsed / 4.5) % 2 === 0;
      for (let i = 0; i < trafficGreenMeshes.length; i++) {
        trafficGreenMeshes[i].visible = greenPhase;
        trafficRedMeshes[i].visible = !greenPhase;
      }
    },
    dispose: () => {
      metroCrowd.dispose();
      disposeArenaGroup(group);
    },
  };
}

/**
 * ============================================================================
 * ARENA 8: CIDADE DESTRUÍDA (Apocalyptic Ruined Downtown with Fire & Rubble)
 * ============================================================================
 */
function buildCidadeDestruidaArena(textures: ArenaTextureSet): BuiltArena {
  const group = new THREE.Group();
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const bounds = { minX: -11.2, maxX: 11.2, minZ: -7.4, maxZ: 7.4 };

  const scorchedMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#252024',
      map: textures.ruinsStone,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const rubbleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#4b4448',
      map: textures.stainedBrick,
      roughness: 0.95,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  const rebarMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#3b2420', roughness: 0.6, metalness: 0.72, flatShading: true }),
  );
  const emberMat = new THREE.MeshBasicMaterial({ color: '#f97316' });
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

  // Scorched cracked urban wasteland ground
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(86, 76, 16, 12), scorchedMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Glowing impact craters on the shattered street
  const craterCoords: [number, number, number][] = [
    [-3.6, -2.4, 2.2],
    [4.4, 2.1, 1.9],
    [0.2, -5.4, 1.6],
  ];
  for (const [cx, cz, cr] of craterCoords) {
    const craterRim = new THREE.Mesh(
      new THREE.RingGeometry(cr * 0.62, cr, 10),
      new THREE.MeshBasicMaterial({
        color: '#3f3538',
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    craterRim.rotation.x = -Math.PI / 2;
    craterRim.position.set(cx, 0.018, cz);
    const fissure = new THREE.Mesh(
      new THREE.CircleGeometry(cr * 0.42, 8),
      new THREE.MeshBasicMaterial({
        color: '#ea580c',
        transparent: true,
        opacity: 0.58,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    fissure.rotation.x = -Math.PI / 2;
    fissure.position.set(cx, 0.022, cz);
    group.add(craterRim, fissure);
  }

  // Collapsed & shattered textured skyscrapers with broken concrete slabs, exposed I-beams & fire glow!
  const ruinedFacadeTex = createArchitecturalTexture('ruined', 211);
  const ruinedTowers: [number, number, number, number, number, number][] = [
    [-19, -16, 8.5, 18, 7.5, 0.08],
    [-9, -18, 9.5, 22, 7.5, -0.06],
    [2, -19, 9.5, 15, 7.5, 0.1],
    [12, -17, 8.5, 23, 7.5, -0.09],
    [20, -14, 7.5, 16, 7.5, 0.07],
    [-19, -2, 6.5, 13, 9.5, -0.07],
    [19, -2, 6.5, 14, 9.5, 0.08],
  ];
  ruinedTowers.forEach(([bx, bz, bw, bh, bd, tilt], idx) => {
    const ruin = buildRuinedSkyscraper({
      width: bw,
      depth: bd,
      height: bh,
      ruinTex: ruinedFacadeTex,
      seed: 210 + idx * 13,
      burning: idx % 2 === 0,
    });
    ruin.position.set(bx, 0, bz);
    ruin.rotation.z = tilt;
    group.add(ruin);
  });

  // Detailed 3D Wrecked & Burning Cars + Ruined Houses amidst the urban rubble!
  const wreck1 = buildDetailedCar({ wrecked: true, style: 'sedan' });
  wreck1.position.set(-10.8, 0.35, -9.4);
  wreck1.rotation.y = 0.65;
  const wreck2 = buildDetailedCar({ wrecked: true, style: 'taxi' });
  wreck2.position.set(11.6, 0.25, -9.8);
  wreck2.rotation.y = -0.82;
  group.add(wreck1, wreck2);

  const ruinHouseL = buildDetailedHouse({ ruined: true, stories: 2, scale: 1.1 });
  ruinHouseL.position.set(-16.5, 0, 6.2);
  ruinHouseL.rotation.y = Math.PI / 2 - 0.14;
  const ruinHouseR = buildDetailedHouse({ ruined: true, stories: 1, scale: 1.15 });
  ruinHouseR.position.set(16.5, 0, 5.8);
  ruinHouseR.rotation.y = -Math.PI / 2 + 0.12;
  group.add(ruinHouseL, ruinHouseR);

  // Rising Glowing Ash & Ember Sparks drifting across the ruined city sky!
  const ruinEmbers: { mesh: THREE.Mesh; bx: number; bz: number; speed: number; phase: number }[] = [];
  const ashGeo = new THREE.OctahedronGeometry(0.18, 0);
  for (let i = 0; i < 24; i++) {
    const em = new THREE.Mesh(ashGeo, i % 2 === 0 ? emberMat : fireCoreMat);
    const bx = -14 + (i / 24) * 28;
    const bz = -11 + ((i * 5) % 18);
    em.position.set(bx, (i % 8) * 1.2, bz);
    group.add(em);
    ruinEmbers.push({ mesh: em, bx, bz, speed: 1.4 + (i % 4) * 0.45, phase: i * 1.2 });
  }

  // Toppled streetlight pole across rear rubble
  const fallenPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.5, 6), rebarMat);
  fallenPole.position.set(9.2, 0.35, -9.0);
  fallenPole.rotation.set(0.1, 0.4, Math.PI / 2 - 0.14);
  group.add(fallenPole);

  // Rubble boulders & flickering fire cones
  const fireFlames: THREE.Mesh[] = [];
  const firePositions: [number, number][] = [
    [-10.2, -8.8],
    [10.4, -8.6],
    [0.0, -10.8],
    [-13.5, 2.8],
    [13.5, 2.4],
  ];
  firePositions.forEach(([fx, fz], idx) => {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), rubbleMat);
    mound.scale.set(1.4, 0.55, 1.2);
    mound.position.set(fx, 0.3, fz);
    group.add(mound);

    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.85, 5), emberMat);
    outerFlame.position.set(fx, 1.25, fz);
    const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15, 5), fireCoreMat);
    innerFlame.position.set(fx, 1.0, fz);
    group.add(outerFlame, innerFlame);
    fireFlames.push(outerFlame, innerFlame);

    if (idx < 2) {
      const fLight = new THREE.PointLight('#fb923c', 30, 32, 1.35);
      fLight.position.set(fx * 0.72, 4.4, fz * 0.72);
      group.add(fLight);
      lampLights.push(fLight);
    }
  });

  zones.push({ id: 'ruin_shadow_1', kind: 'shadow', position: new THREE.Vector3(-8.2, 0, -4.5), radius: 3.6 });
  zones.push({ id: 'ruin_shadow_2', kind: 'shadow', position: new THREE.Vector3(8.2, 0, -4.5), radius: 3.6 });
  zones.push({ id: 'ruin_metal', kind: 'metal', position: new THREE.Vector3(0, 0, 0), radius: 9.5 });

  createPropHelper(group, props, zones, textures, 'cd_pillar_1', 'stone_pillar', -7.2, -4.2);
  createPropHelper(group, props, zones, textures, 'cd_pillar_2', 'stone_pillar', 7.2, 4.0);
  createPropHelper(group, props, zones, textures, 'cd_barrel_1', 'metal_barrel', -5.4, 4.6);
  createPropHelper(group, props, zones, textures, 'cd_barrel_2', 'metal_barrel', 5.8, -4.6);
  createPropHelper(group, props, zones, textures, 'cd_crate_1', 'crate', 0.2, 5.4);

  return {
    id: 'cidade_destruida',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#2b1518',
    fogDensity: 0.0155,
    update: (_dt, elapsed) => {
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 24 + Math.sin(elapsed * 9.5 + i * 2.4) * 5.2;
      }
      for (let i = 0; i < fireFlames.length; i++) {
        const fl = fireFlames[i];
        const flicker = 0.85 + Math.sin(elapsed * 14 + i * 1.9) * 0.25;
        fl.scale.set(0.92 + Math.cos(elapsed * 11 + i) * 0.1, flicker, 0.92);
        fl.rotation.y = elapsed * (i % 2 === 0 ? 2.4 : -2.8);
      }
      for (let i = 0; i < ruinEmbers.length; i++) {
        const e = ruinEmbers[i];
        const y = ((elapsed * e.speed + e.phase) % 11.5) + 0.5;
        e.mesh.position.set(e.bx + Math.sin(elapsed * 1.8 + e.phase) * 0.8, y, e.bz);
        e.mesh.rotation.y = elapsed * 2.6;
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ============================================================================
 * ARENA 9: ARENA DO SUPER TORNEIO (Colossal Golden Championship Mega-Coliseum)
 * ============================================================================
 */
function buildSuperTorneioArena(textures: ArenaTextureSet): BuiltArena {
  return buildInsaneSuperTorneioArena(textures, createPropHelper, disposeArenaGroup);
}

/**
 * ARENA 10: DIMENSÃO PARTICULAR — VAZIO DE NHAR'ZUL (Maike's Pocket Dimension)
 */
function buildVoidDimensionArena(textures: ArenaTextureSet): BuiltArena {
  const bounds = { minX: -11.0, maxX: 11.0, minZ: -7.2, maxZ: 7.2 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const voidScene = buildVoidDimensionSceneGroup(true);
  const group = voidScene.group;

  // Extra swirling celestial void rings & floating fractured island shard in the deep abyss!
  const voidRingA = new THREE.Mesh(
    new THREE.TorusGeometry(22, 0.24, 6, 36),
    new THREE.MeshBasicMaterial({ color: '#c026d3', transparent: true, opacity: 0.45 }),
  );
  voidRingA.position.set(0, 12, -16);
  voidRingA.rotation.x = 0.72;
  const voidRingB = new THREE.Mesh(
    new THREE.TorusGeometry(16, 0.18, 6, 28),
    new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.55 }),
  );
  voidRingB.position.set(0, 12, -16);
  voidRingB.rotation.y = 0.5;
  group.add(voidRingA, voidRingB);

  // Floating fractured shadow-echo of the Academia Nexus dome suspended in the void!
  const voidSchool = buildDetailedAcademySchool({ scale: 0.45, nightMode: true });
  voidSchool.position.set(-22, 7.5, -28);
  voidSchool.rotation.set(0.18, 0.55, -0.22);
  group.add(voidSchool);

  // Mystical purple & magenta dimensional lighting
  const voidKey = new THREE.PointLight('#c026d3', 32, 48, 1.25);
  voidKey.position.set(0, 11, -5);
  const voidRim = new THREE.PointLight('#a855f7', 24, 42, 1.3);
  voidRim.position.set(0, 8, 8);
  group.add(voidKey, voidRim);
  lampLights.push(voidKey, voidRim);

  zones.push({ id: 'void_shadow_center', kind: 'shadow', position: new THREE.Vector3(0, 0, 0), radius: 8.5 });
  createPropHelper(group, props, zones, textures, 'void_crystal_1', 'crystal_pylon', -7.8, 4.6);
  createPropHelper(group, props, zones, textures, 'void_crystal_2', 'crystal_pylon', 7.8, 4.6);

  return {
    id: 'dimensao_vazio',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#0a0414',
    fogDensity: 0.0135,
    update: (dt, elapsed, excitement) => {
      voidScene.update(dt, elapsed);
      voidRingA.rotation.z = elapsed * 0.25;
      voidRingB.rotation.z = -elapsed * 0.42;
      voidSchool.position.y = 7.5 + Math.sin(elapsed * 0.9) * 0.85;
      voidKey.intensity = 28 + Math.sin(elapsed * 2.8) * 5 + excitement * 6;
    },
    dispose: () => disposeArenaGroup(group),
  };
}

export function buildArenaById(arenaId: ArenaId, textures: ArenaTextureSet): BuiltArena {
  let built: BuiltArena;
  switch (arenaId) {
    case 'grand_tournament':
      built = buildGrandTournamentArena(textures);
      break;
    case 'rooftop_academy':
      built = buildRooftopArena(textures);
      break;
    case 'subterranean_ruins':
      built = buildSubterraneanRuinsArena(textures);
      break;
    case 'cidade_clandestina':
      built = buildClandestineCityArena(textures);
      break;
    case 'campus_externo':
      built = buildCampusExternoArena(textures);
      break;
    case 'cidade_metropole':
      built = buildCidadeMetropoleArena(textures);
      break;
    case 'cidade_destruida':
      built = buildCidadeDestruidaArena(textures);
      break;
    case 'super_torneio':
      built = buildSuperTorneioArena(textures);
      break;
    case 'campo_treinamento':
      built = buildCampoTreinamentoArena(textures, createPropHelper, disposeArenaGroup);
      break;
    case 'patio_escola':
      built = buildPatioEscolaArena(textures, createPropHelper, disposeArenaGroup);
      break;
    case 'vulcao_ilha':
      built = buildVulcaoIlhaArena(textures, createPropHelper, disposeArenaGroup);
      break;
    case 'floresta_ilha':
      built = buildFlorestaIlhaArena(textures, createPropHelper, disposeArenaGroup);
      break;
    case 'dimensao_vazio':
      built = buildVoidDimensionArena(textures);
      break;
    case 'industrial':
    default:
      built = buildIndustrialWarehouse(textures);
      break;
  }
  return enhanceBuiltArena(built);
}

export function getArenaMetadata(id: ArenaId): ArenaMetadata {
  return ARENA_LIST.find((a) => a.id === id) || ARENA_LIST[0];
}
