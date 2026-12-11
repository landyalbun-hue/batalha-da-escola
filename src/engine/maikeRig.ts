import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import type {
  MaikeForm,
  MaikeHumanExpression,
  MaikeTitanExpression,
  MaikeWeaponVisualKind,
} from './maikeSystem';

// ============================================================================
// MAIKE RIG TYPES
// ============================================================================

export interface VoidTitanSkeleton {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftClawHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightClawHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  faceMat: THREE.MeshStandardMaterial;
  faceTextures: Record<MaikeTitanExpression, THREE.CanvasTexture>;
  fissureMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  auraGroup: THREE.Group;
  floatingRocks: { mesh: THREE.Mesh; angle: number; radius: number; baseY: number; speed: number }[];
  roarRing: THREE.Mesh;
  roarRingMat: THREE.MeshBasicMaterial;
  titanMaterials: THREE.MeshStandardMaterial[];
  basePelvisY: number;
  currentExpression: MaikeTitanExpression;
}

export interface MaikeDimensionalRig {
  humanFaceMat: THREE.MeshStandardMaterial;
  humanFaceTextures: Record<MaikeHumanExpression | 'possessed', THREE.CanvasTexture>;
  currentHumanExpr: MaikeHumanExpression | 'possessed';
  // Human body visual parts (for intangibility & hiding during full Titan form)
  humanPartsRoot: THREE.Group;
  humanMaterials: THREE.MeshStandardMaterial[];
  // Intangibility spatial distortion aura
  phaseGroup: THREE.Group;
  phaseRings: THREE.Mesh[];
  phaseFragments: { mesh: THREE.Mesh; angle: number; y: number; radius: number; speed: number }[];
  // Dimensional Portal behind/beside Maike (arsenal, teleport, Lv.90 eyes, Lv.100 transformation)
  portalGroup: THREE.Group;
  portalOuter: THREE.Mesh;
  portalInner: THREE.Mesh;
  portalCore: THREE.Mesh;
  portalEyesGroup: THREE.Group;
  // Energy shell for 5-second real-time transformation
  transformShell: THREE.Mesh;
  transformShellMat: THREE.MeshBasicMaterial;
  // Held dimensional weapons attached to right hand/forearm
  weaponsGroup: THREE.Group;
  weaponMeshes: Record<MaikeWeaponVisualKind, THREE.Group>;
  // Separate 5.00m Titã do Vazio (Nhar'Zul) articulated rig!
  titan: VoidTitanSkeleton;
}

export interface MaikeAnimState {
  form: MaikeForm;
  intangible: boolean;
  isTransforming: boolean;
  transformProgress: number; // 0..1 over 5s
  equippedWeapon: MaikeWeaponVisualKind | null;
  portalActive: boolean;
  portalPurpose?: 'none' | 'arsenal' | 'teleport' | 'absorb' | 'titan';
  presencePulse: number; // 0..1 Lv.90 Nhar'Zul eyes/tremor
  humanExpression: MaikeHumanExpression;
  titanExpression: MaikeTitanExpression;
}

// ============================================================================
// PROCEDURAL PS1 TEXTURES (ZERO EXTERNAL ASSETS — 100% CANVAS TEXTURES)
// ============================================================================

function makePS1CanvasTex(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

function createGreenUniformTex(baseHex: string, lightHex: string, darkHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 32, 32);

  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      const n = ((x * 19 + y * 29) % 13) / 13;
      if (n < 0.28) {
        ctx.fillStyle = darkHex;
        ctx.fillRect(x, y, 4, 4);
      } else if (n > 0.74) {
        ctx.fillStyle = lightHex;
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  return makePS1CanvasTex(c, true);
}

function createGreenNexusShieldTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Outer white-silver shield border
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.lineTo(54, 12);
  ctx.lineTo(50, 39);
  ctx.lineTo(32, 59);
  ctx.lineTo(14, 39);
  ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fillStyle = '#e6e6e6';
  ctx.fill();

  // Inner dark-green emblem fill
  ctx.beginPath();
  ctx.moveTo(32, 9);
  ctx.lineTo(49, 15);
  ctx.lineTo(46, 37);
  ctx.lineTo(32, 53);
  ctx.lineTo(18, 37);
  ctx.lineTo(15, 15);
  ctx.closePath();
  ctx.fillStyle = '#12351f';
  ctx.fill();

  // Bold white 'N'
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(21, 18, 5, 25);
  ctx.fillRect(38, 18, 5, 25);
  ctx.beginPath();
  ctx.moveTo(21, 18);
  ctx.lineTo(26, 18);
  ctx.lineTo(43, 43);
  ctx.lineTo(38, 43);
  ctx.closePath();
  ctx.fill();

  return makePS1CanvasTex(c, false);
}

function createTitanArmorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#100b19';
  ctx.fillRect(0, 0, 64, 64);

  // Faceted obsidian stone patches
  for (let i = 0; i < 42; i++) {
    const x = (i * 23) % 60;
    const y = (i * 37) % 60;
    ctx.fillStyle = i % 3 === 0 ? '#29163f' : '#181026';
    ctx.fillRect(x, y, 6 + (i % 5), 6 + ((i * 2) % 5));
  }

  // Glowing jagged magenta-purple energy cracks (#E040FF)
  ctx.strokeStyle = '#e040ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 10);
  ctx.lineTo(18, 22);
  ctx.lineTo(12, 36);
  ctx.lineTo(30, 50);
  ctx.lineTo(54, 42);
  ctx.stroke();

  ctx.strokeStyle = '#a000ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(46, 6);
  ctx.lineTo(36, 20);
  ctx.lineTo(44, 32);
  ctx.lineTo(28, 38);
  ctx.stroke();

  return makePS1CanvasTex(c, true);
}

function createMaikeHumanFaceTex(expr: MaikeHumanExpression | 'possessed'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  // Base warm tanned skin
  ctx.fillStyle = '#e6b89c';
  ctx.fillRect(0, 0, 64, 64);

  // Subtle PS1 chin & temple shading
  ctx.fillStyle = '#d39f81';
  ctx.fillRect(0, 54, 64, 10);
  ctx.fillRect(0, 0, 5, 64);
  ctx.fillRect(59, 0, 5, 64);

  // Shaggy hair shadow across top forehead
  ctx.fillStyle = '#17141e';
  ctx.fillRect(0, 0, 64, 13);
  ctx.fillRect(6, 12, 10, 7);
  ctx.fillRect(24, 11, 14, 9);
  ctx.fillRect(46, 12, 11, 6);

  // Blush marks for shy / embarrassed / happy states
  if (expr === 'timido' || expr === 'vergonha' || expr === 'nervoso' || expr === 'felicidade') {
    ctx.fillStyle = expr === 'vergonha' ? 'rgba(239, 90, 110, 0.62)' : 'rgba(235, 115, 125, 0.36)';
    ctx.fillRect(9, 38, 12, 5);
    ctx.fillRect(43, 38, 12, 5);
  }

  // Sweat drop for nervous / fear / embarrassed
  if (expr === 'nervoso' || expr === 'medo' || expr === 'vergonha') {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(52, 18, 4, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(53, 20, 2, 3);
  }

  // Eyebrows
  ctx.fillStyle = '#17141e';
  if (expr === 'timido' || expr === 'vergonha' || expr === 'medo' || expr === 'nervoso') {
    // Soft worried angled-up inner eyebrows
    ctx.fillRect(12, 23, 12, 2);
    ctx.fillRect(21, 21, 5, 2);
    ctx.fillRect(40, 23, 12, 2);
    ctx.fillRect(38, 21, 5, 2);
  } else if (expr === 'determinacao' || expr === 'possessed') {
    // Sharp furrowed intense eyebrows
    ctx.fillRect(12, 21, 13, 3);
    ctx.fillRect(21, 23, 6, 3);
    ctx.fillRect(39, 21, 13, 3);
    ctx.fillRect(37, 23, 6, 3);
  } else if (expr === 'surpresa') {
    ctx.fillRect(13, 18, 12, 2);
    ctx.fillRect(39, 18, 12, 2);
  } else {
    ctx.fillRect(13, 22, 12, 2);
    ctx.fillRect(39, 22, 12, 2);
  }

  // Eyes (large expressive anime brown eyes, or glowing purple when possessed!)
  const drawEye = (ex: number) => {
    if (expr === 'dor') {
      // Squeezed shut '>' '<' pain eyes
      ctx.fillStyle = '#17141e';
      ctx.fillRect(ex, 29, 11, 3);
      ctx.fillRect(ex + 2, 32, 7, 2);
      return;
    }
    if (expr === 'possessed') {
      // Glowing purple Nhar'Zul possession eyes!
      ctx.fillStyle = '#100b19';
      ctx.fillRect(ex - 1, 27, 13, 10);
      ctx.fillStyle = '#e040ff';
      ctx.fillRect(ex, 28, 11, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 3, 30, 5, 4);
      return;
    }

    const eyeH = expr === 'surpresa' || expr === 'medo' ? 11 : 9;
    // Dark lash line
    ctx.fillStyle = '#17141e';
    ctx.fillRect(ex - 1, 26, 13, 3);
    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ex, 28, 11, eyeH);
    // Warm brown iris
    const irisSize = expr === 'medo' ? 5 : 7;
    const irisOffset = expr === 'timido' || expr === 'vergonha' ? 3 : 2;
    ctx.fillStyle = '#5a341c';
    ctx.fillRect(ex + irisOffset, 29, irisSize, eyeH - 2);
    // Pupil
    ctx.fillStyle = '#1c1008';
    ctx.fillRect(ex + irisOffset + 2, 31, Math.max(2, irisSize - 4), Math.max(2, eyeH - 5));
    // White sparkle
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex + irisOffset + 1, 29, 2, 2);
  };

  drawEye(13);
  drawEye(40);

  // Subtle nose dot
  ctx.fillStyle = '#c48d6d';
  ctx.fillRect(31, 40, 2, 3);

  // Mouth per expression
  ctx.fillStyle = '#6c382c';
  switch (expr) {
    case 'timido':
      ctx.fillRect(28, 49, 8, 2);
      break;
    case 'vergonha':
      // Wavy nervous embarrassed mouth
      ctx.fillRect(26, 49, 4, 2);
      ctx.fillRect(30, 48, 4, 2);
      ctx.fillRect(34, 49, 4, 2);
      break;
    case 'nervoso':
      ctx.fillRect(26, 48, 12, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(28, 49, 8, 1);
      break;
    case 'medo':
    case 'surpresa':
      ctx.fillStyle = '#3b1518';
      ctx.fillRect(27, 46, 10, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(28, 46, 8, 2);
      break;
    case 'determinacao':
    case 'possessed':
      ctx.fillRect(25, 49, 14, 2);
      break;
    case 'dor':
      ctx.fillStyle = '#3b1518';
      ctx.fillRect(25, 47, 14, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(26, 47, 12, 2);
      ctx.fillRect(26, 51, 12, 2);
      break;
    case 'felicidade':
      ctx.fillStyle = '#8b3e35';
      ctx.fillRect(25, 47, 14, 5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(26, 47, 12, 2);
      break;
  }

  return makePS1CanvasTex(c, false);
}

function createTitanFaceTex(expr: MaikeTitanExpression): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  // Dark monstrous obsidian skull
  ctx.fillStyle = '#100b19';
  ctx.fillRect(0, 0, 64, 64);

  // Faceted violet brow plates
  ctx.fillStyle = '#29163f';
  ctx.fillRect(4, 6, 56, 14);
  ctx.fillRect(4, 38, 16, 18);
  ctx.fillRect(44, 38, 16, 18);

  // Glowing magenta-purple cracks across cheekbones & brow
  ctx.strokeStyle = '#e040ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.lineTo(30, 18);
  ctx.lineTo(35, 32);
  ctx.moveTo(10, 38);
  ctx.lineTo(22, 46);
  ctx.moveTo(54, 38);
  ctx.lineTo(42, 46);
  ctx.stroke();

  // Bright glowing purple eyes (#F080FF) with expression-specific angles!
  const eyeColor = expr === 'dano' ? '#ffffff' : '#f080ff';
  const glowColor = expr === 'raiva' || expr === 'rugido' ? '#e040ff' : '#a000ff';

  const drawTitanEye = (isLeft: boolean) => {
    const x = isLeft ? 10 : 38;
    ctx.fillStyle = glowColor;
    ctx.fillRect(x - 2, 21, 18, 12);

    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    if (expr === 'raiva' || expr === 'rugido') {
      // Fierce slashed angry triangular eyes
      if (isLeft) {
        ctx.moveTo(x, 22);
        ctx.lineTo(x + 15, 27);
        ctx.lineTo(x + 13, 31);
        ctx.lineTo(x + 2, 29);
      } else {
        ctx.moveTo(x + 15, 22);
        ctx.lineTo(x, 27);
        ctx.lineTo(x + 2, 31);
        ctx.lineTo(x + 13, 29);
      }
    } else if (expr === 'sorriso_monstruoso' || expr === 'dominante') {
      // Narrow predatory crescent eyes
      if (isLeft) {
        ctx.moveTo(x, 24);
        ctx.lineTo(x + 15, 26);
        ctx.lineTo(x + 12, 30);
        ctx.lineTo(x + 1, 29);
      } else {
        ctx.moveTo(x + 15, 24);
        ctx.lineTo(x, 26);
        ctx.lineTo(x + 3, 30);
        ctx.lineTo(x + 14, 29);
      }
    } else {
      ctx.rect(x + 1, 23, 13, 8);
    }
    ctx.closePath();
    ctx.fill();

    // Hot white core glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 5, 26, 4, 3);
  };
  drawTitanEye(true);
  drawTitanEye(false);

  // Upper jagged glowing fanged grin seam across lower face
  ctx.fillStyle = '#e040ff';
  const grinY = expr === 'rugido' ? 46 : 48;
  const teethCount = 6;
  for (let i = 0; i < teethCount; i++) {
    const tx = 11 + i * 7;
    ctx.beginPath();
    ctx.moveTo(tx, grinY);
    ctx.lineTo(tx + 3.5, grinY + (expr === 'sorriso_monstruoso' ? 9 : 7));
    ctx.lineTo(tx + 7, grinY);
    ctx.closePath();
    ctx.fill();
  }

  return makePS1CanvasTex(c, false);
}

// ============================================================================
// MODEL B: STANDALONE 5.00M TITÃ DO VAZIO (NHAR'ZUL) ARTICULATED 3D RIG
// ============================================================================

export function buildVoidTitanRig(texturesOut?: THREE.Texture[]): VoidTitanSkeleton {
  const root = new THREE.Group();
  root.name = 'VoidTitan_NharZul_5m';

  const armorTex = createTitanArmorTex();
  const rippedGreenTex = createGreenUniformTex('#245b32', '#2f7340', '#12351f');
  const nexusShieldTex = createGreenNexusShieldTex();

  const faceTextures: Record<MaikeTitanExpression, THREE.CanvasTexture> = {
    raiva: createTitanFaceTex('raiva'),
    ameacador: createTitanFaceTex('ameacador'),
    rugido: createTitanFaceTex('rugido'),
    sorriso_monstruoso: createTitanFaceTex('sorriso_monstruoso'),
    dominante: createTitanFaceTex('dominante'),
    dano: createTitanFaceTex('dano'),
  };

  if (texturesOut) {
    texturesOut.push(armorTex, rippedGreenTex, nexusShieldTex, ...Object.values(faceTextures));
  }

  // Exact Titan palette from brief & reference sheets:
  // #100B19 organic black armor, #29163F dark violet plates, #A000FF spikes, #E040FF fissures, #F080FF eyes, #245B32 shredded uniform
  const blackArmorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: armorTex,
      color: '#1b1428',
      roughness: 0.56,
      metalness: 0.28,
      emissive: '#3b0764',
      emissiveIntensity: 0.22,
      flatShading: true,
    }),
  );
  const violetPlateMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#29163f',
      roughness: 0.48,
      metalness: 0.35,
      emissive: '#220a3a',
      emissiveIntensity: 0.2,
      flatShading: true,
    }),
  );
  const crystalMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#a000ff',
      emissive: '#a000ff',
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.2,
      flatShading: true,
    }),
  );
  const fissureMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#f080ff',
      emissive: '#e040ff',
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  const tornGreenMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: rippedGreenTex,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
  );
  const whiteStripeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#e6e6e6',
      roughness: 0.78,
      flatShading: true,
    }),
  );
  const badgeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: nexusShieldTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.55,
      flatShading: true,
    }),
  );
  const faceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: faceTextures.ameacador,
      emissive: '#9333ea',
      emissiveIntensity: 0.45,
      roughness: 0.45,
      flatShading: true,
    }),
  );
  const fangGlowMat = new THREE.MeshBasicMaterial({ color: '#f080ff' });
  const mawInteriorMat = new THREE.MeshBasicMaterial({ color: '#2e044d' });

  const titanMaterials: THREE.MeshStandardMaterial[] = [
    blackArmorMat,
    violetPlateMat,
    crystalMat,
    fissureMat,
    tornGreenMat,
    whiteStripeMat,
    badgeMat,
    faceMat,
  ];

  // Exact 5.00m proportions:
  // Feet sit at y=0.00 -> Knee at y=1.18 -> Pelvis at y=2.36 -> Torso top at y=4.08 -> Head crown + spikes at y=5.00!
  const basePelvisY = 2.36;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  // Massive Obsidian Pelvis & Torn Green Pants Waistband/Shreds
  const pelvisCore = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.46, 0.76), blackArmorMat);
  pelvisCore.castShadow = true;
  pelvis.add(pelvisCore);

  const beltBand = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.82), violetPlateMat);
  beltBand.position.y = 0.16;
  pelvis.add(beltBand);

  // Torn green uniform cloth shreds hanging around Titan waist & thighs (signature visual detail!)
  const waistTatterCoords: [number, number, number, number, number, number][] = [
    [-0.44, -0.34, 0.34, 0.34, 0.72, 0.08],
    [0.44, -0.36, 0.34, 0.32, 0.68, 0.08],
    [0.0, -0.28, 0.39, 0.46, 0.52, 0.07],
    [-0.56, -0.32, 0.0, 0.1, 0.76, 0.56],
    [0.56, -0.32, 0.0, 0.1, 0.76, 0.56],
    [0.0, -0.38, -0.39, 0.88, 0.72, 0.08],
  ];
  for (const [tx, ty, tz, tw, th, td] of waistTatterCoords) {
    const shred = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), tornGreenMat);
    shred.position.set(tx, ty, tz);
    shred.rotation.z = tx * 0.25;
    pelvis.add(shred);
  }
  // White side stripes on torn green thigh tatters
  ([-1, 1] as const).forEach((s) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.66, 0.16), whiteStripeMat);
    stripe.position.set(s * 0.58, -0.3, 0.04);
    pelvis.add(stripe);
  });

  // Towering Muscular V-Tapered Titan Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.24, 0);
  pelvis.add(torso);

  const absBlock = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.68, 0.74), blackArmorMat);
  absBlock.position.y = 0.34;
  absBlock.castShadow = true;
  torso.add(absBlock);

  const chestBlock = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.96, 1.02), blackArmorMat);
  chestBlock.position.y = 1.08;
  chestBlock.castShadow = true;
  torso.add(chestBlock);

  // Sculpted angular pectoral obsidian plates
  ([-1, 1] as const).forEach((s) => {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.24), violetPlateMat);
    pec.position.set(s * 0.42, 1.18, 0.48);
    pec.rotation.y = s * -0.18;
    torso.add(pec);
  });

  // Glowing magenta-purple energy fissures zigzagging across Titan chest & abs (#E040FF)
  const chestFissure1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.32, 0.08), fissureMat);
  chestFissure1.position.set(0.02, 0.88, 0.56);
  chestFissure1.rotation.z = 0.12;
  const chestFissure2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.08), fissureMat);
  chestFissure2.position.set(0.0, 1.08, 0.57);
  chestFissure2.rotation.z = -0.22;
  const chestFissure3 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), fissureMat);
  chestFissure3.position.set(-0.08, 0.55, 0.42);
  chestFissure3.rotation.z = 0.28;
  torso.add(chestFissure1, chestFissure2, chestFissure3);

  // Torn green Academia Nexus vest remnants clinging to Titan's huge chest + white stripe + "N" shield!
  ([-1, 1] as const).forEach((s) => {
    const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.84, 0.18), tornGreenMat);
    vestPanel.position.set(s * 0.58, 1.12, 0.5);
    vestPanel.rotation.y = s * -0.22;
    vestPanel.rotation.z = s * -0.14;
    torso.add(vestPanel);

    const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.195), whiteStripeMat);
    vestStripe.position.set(s * 0.56, 1.15, 0.51);
    vestStripe.rotation.y = s * -0.22;
    vestStripe.rotation.z = s * -0.14;
    torso.add(vestStripe);
  });
  // Green/white Nexus "N" emblem on left chest remnant
  const chestBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), badgeMat);
  chestBadge.position.set(0.56, 1.24, 0.62);
  chestBadge.rotation.y = -0.22;
  torso.add(chestBadge);

  // Purple Crystalline Dorsal Spikes erupting from Titan's spine & upper back (#A000FF — NO wings!)
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.17 - i * 0.02, 0.72 - i * 0.08, 5), crystalMat);
    sp.position.set(0, 1.48 - i * 0.34, -0.58);
    sp.rotation.x = -0.78 - i * 0.14;
    torso.add(sp);
  }
  ([-1, 1] as const).forEach((s) => {
    const backCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.92, 5), crystalMat);
    backCrystal.position.set(s * 0.76, 1.66, -0.26);
    backCrystal.rotation.set(-0.32, 0, s * -0.45);
    torso.add(backCrystal);
  });

  // ============================================================================
  // MONSTROUS DEFORMED HEAD WITH ARTICULATED HINGED FANGED JAW (Crown = 5.00m!)
  // ============================================================================
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0.14); // World y ≈ 2.36 + 0.24 + 1.82 = 4.42; top spikes reach 5.00m!
  torso.add(head);

  const upperSkullMats = [
    blackArmorMat,
    blackArmorMat,
    blackArmorMat,
    blackArmorMat,
    faceMat,
    blackArmorMat,
  ];
  const upperSkull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.64), upperSkullMats);
  upperSkull.position.y = 0.08;
  upperSkull.castShadow = true;
  head.add(upperSkull);

  // Jagged crystalline brow ridges
  ([-1, 1] as const).forEach((s) => {
    const browHorn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), violetPlateMat);
    browHorn.position.set(s * 0.26, 0.32, 0.16);
    browHorn.rotation.set(0.35, 0, s * -0.45);
    head.add(browHorn);
  });

  // Spiky monstrous void-crystal hair/crest reaching exact 5.00m total height!
  const crestSpecs: [number, number, number, number, number, number, number][] = [
    [0, 0.44, -0.02, 0.14, 0.44, -0.12, 0],
    [-0.22, 0.4, -0.06, 0.13, 0.4, -0.22, 0.42],
    [0.22, 0.4, -0.06, 0.13, 0.4, -0.22, -0.42],
    [-0.32, 0.24, -0.14, 0.12, 0.38, -0.3, 0.72],
    [0.32, 0.24, -0.14, 0.12, 0.38, -0.3, -0.72],
    [0, 0.26, -0.32, 0.15, 0.46, -0.82, 0],
    [-0.18, 0.16, -0.32, 0.12, 0.36, -0.95, 0.35],
    [0.18, 0.16, -0.32, 0.12, 0.36, -0.95, -0.35],
  ];
  for (const [cx, cy, cz, cr, ch, rx, rz] of crestSpecs) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 4), blackArmorMat);
    spike.position.set(cx, cy, cz);
    spike.rotation.set(rx, 0, rz);
    head.add(spike);
  }

  // Articulated Hinged Lower Jaw with Glowing Purple Fangs!
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, -0.06);
  head.add(jaw);

  const lowerMandible = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.56), violetPlateMat);
  lowerMandible.position.set(0, -0.1, 0.14);
  jaw.add(lowerMandible);

  const mouthInner = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.34), mawInteriorMat);
  mouthInner.position.set(0, -0.02, 0.22);
  jaw.add(mouthInner);

  // Lower glowing jagged fangs
  const fangX = [-0.18, -0.09, 0, 0.09, 0.18];
  for (const fx of fangX) {
    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 4), fangGlowMat);
    lowerFang.position.set(fx, 0.03, 0.4);
    jaw.add(lowerFang);
  }

  // ============================================================================
  // COLOSSAL TITAN ARMS WITH MASSIVE PURPLE CRYSTAL CLAWS
  // ============================================================================
  const makeTitanArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.06, 1.38, 0.02);
    torso.add(shoulder);

    // Massive crystalline pauldron + twin shoulder crystal spikes
    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), violetPlateMat);
    pauldron.scale.set(1.15, 0.92, 1.05);
    pauldron.castShadow = true;
    shoulder.add(pauldron);

    const shSpike1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 5), crystalMat);
    shSpike1.position.set(side * 0.26, 0.44, -0.06);
    shSpike1.rotation.z = side * -0.58;
    const shSpike2 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 4), crystalMat);
    shSpike2.position.set(side * 0.44, 0.18, 0.1);
    shSpike2.rotation.z = side * -0.95;
    shoulder.add(shSpike1, shSpike2);

    const bicep = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.96, 0.5), blackArmorMat);
    bicep.position.y = -0.52;
    bicep.castShadow = true;
    shoulder.add(bicep);

    const bicepCrack = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.1, 0.52), fissureMat);
    bicepCrack.position.y = -0.48;
    bicepCrack.rotation.z = side * 0.28;
    shoulder.add(bicepCrack);

    const elbow = new THREE.Group();
    elbow.position.set(0, -1.0, 0);
    shoulder.add(elbow);

    // Colossal Gauntlet Forearm + Purple Crystal Elbow Blades
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.06, 0.58), blackArmorMat);
    forearm.position.y = -0.5;
    forearm.castShadow = true;
    elbow.add(forearm);

    const armCrack = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.11, 0.6), fissureMat);
    armCrack.position.y = -0.52;
    armCrack.rotation.z = side * -0.35;
    elbow.add(armCrack);

    const elbowCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.58, 4), crystalMat);
    elbowCrystal.position.set(side * 0.3, -0.18, -0.2);
    elbowCrystal.rotation.set(-0.6, 0, side * -0.7);
    elbow.add(elbowCrystal);

    // Enormous 4-Claw Crystal Hand
    const clawHand = new THREE.Group();
    clawHand.position.set(0, -1.08, 0.04);
    elbow.add(clawHand);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.42), violetPlateMat);
    palm.castShadow = true;
    clawHand.add(palm);

    // 4 massive razor purple claws + thumb claw
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const cx = (cIdx - 1.5) * 0.13;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.46, 4), crystalMat);
      claw.position.set(cx, -0.34, 0.12);
      claw.rotation.x = Math.PI + 0.32;
      clawHand.add(claw);
    }
    const thumb = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.36, 4), crystalMat);
    thumb.position.set(-side * 0.28, -0.18, 0.18);
    thumb.rotation.set(Math.PI + 0.4, 0, side * 0.55);
    clawHand.add(thumb);

    return { shoulder, elbow, clawHand };
  };

  const leftArm = makeTitanArm(-1);
  const rightArm = makeTitanArm(1);

  // ============================================================================
  // ROBUST CLAWED TITAN LEGS (Feet touch exact y = 0.00!)
  // ============================================================================
  const makeTitanLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.42, -0.12, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.08, 0.62), blackArmorMat);
    thigh.position.y = -0.54;
    thigh.castShadow = true;
    hip.add(thigh);

    const thighCrack = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.1, 0.64), fissureMat);
    thighCrack.position.y = -0.55;
    thighCrack.rotation.z = side * 0.32;
    hip.add(thighCrack);

    const knee = new THREE.Group();
    knee.position.set(0, -1.08, 0);
    hip.add(knee);

    const kneeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 4), violetPlateMat);
    kneeSpike.position.set(0, 0.04, 0.34);
    kneeSpike.rotation.x = 0.7;
    knee.add(kneeSpike);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.94, 0.54), blackArmorMat);
    shin.position.y = -0.47;
    shin.castShadow = true;
    knee.add(shin);

    const shinCrack = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.1, 0.56), fissureMat);
    shinCrack.position.y = -0.46;
    shinCrack.rotation.z = side * -0.25;
    knee.add(shinCrack);

    const ankleCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 4), crystalMat);
    ankleCrystal.position.set(side * 0.28, -0.78, -0.06);
    ankleCrystal.rotation.z = side * -0.65;
    knee.add(ankleCrystal);

    // Monstrous 3-clawed reptilian-titan foot grounded cleanly at y = -1.16 (world y = 2.36 - 0.12 - 1.08 - 1.16 = 0.00!)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.86), violetPlateMat);
    foot.position.set(0, -1.04, 0.16);
    foot.castShadow = true;
    knee.add(foot);

    for (const toeX of [-0.2, 0, 0.2]) {
      const toeClaw = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.36, 4), crystalMat);
      toeClaw.position.set(toeX, -1.08, 0.68);
      toeClaw.rotation.x = Math.PI / 2 + 0.16;
      knee.add(toeClaw);
    }

    return { hip, knee };
  };

  const leftLeg = makeTitanLeg(-1);
  const rightLeg = makeTitanLeg(1);

  // ============================================================================
  // PURPLE-BLACK DIMENSIONAL AURA & ORBITING VOID FRAGMENTS
  // ============================================================================
  const auraGroup = new THREE.Group();
  root.add(auraGroup);

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 2.05, 24),
    new THREE.MeshBasicMaterial({
      color: '#a000ff',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  auraGroup.add(groundRing);

  const floatingRocks: VoidTitanSkeleton['floatingRocks'] = [];
  const rockGeo = new THREE.DodecahedronGeometry(0.22, 0);
  for (let i = 0; i < 10; i++) {
    const rock = new THREE.Mesh(rockGeo, i % 3 === 0 ? crystalMat : blackArmorMat);
    const angle = (i / 10) * Math.PI * 2;
    const radius = 1.65 + (i % 3) * 0.42;
    const baseY = 0.7 + (i % 5) * 0.82;
    rock.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    rock.scale.setScalar(0.65 + (i % 3) * 0.28);
    auraGroup.add(rock);
    floatingRocks.push({ mesh: rock, angle, radius, baseY, speed: 0.75 + (i % 4) * 0.28 });
  }

  // Roar shockwave ring
  const roarRingMat = new THREE.MeshBasicMaterial({
    color: '#e040ff',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const roarRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.14, 6, 24), roarRingMat);
  roarRing.rotation.x = Math.PI / 2;
  roarRing.position.y = 2.6;
  roarRing.visible = false;
  root.add(roarRing);

  return {
    root,
    pelvis,
    torso,
    head,
    jaw,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftClawHand: leftArm.clawHand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightClawHand: rightArm.clawHand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    faceMat,
    faceTextures,
    fissureMat,
    crystalMat,
    auraGroup,
    floatingRocks,
    roarRing,
    roarRingMat,
    titanMaterials,
    basePelvisY,
    currentExpression: 'ameacador',
  };
}

// ============================================================================
// HELD DIMENSIONAL WEAPONS BUILDER (Lv.20+ ARSENAL DIMENSIONAL)
// ============================================================================

function buildDimensionalWeaponsGroup(): {
  group: THREE.Group;
  weapons: Record<MaikeWeaponVisualKind, THREE.Group>;
} {
  const group = new THREE.Group();
  group.position.set(0, -0.28, 0.05);

  const darkMetal = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1b1628', roughness: 0.42, metalness: 0.68, flatShading: true }),
  );
  const voidEdge = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#e040ff',
      emissive: '#a000ff',
      emissiveIntensity: 0.9,
      roughness: 0.25,
      flatShading: true,
    }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.78, flatShading: true }),
  );

  // 1. Espada Dimensional
  const sword = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 6), darkMetal);
  hilt.rotation.x = Math.PI / 2;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), voidEdge);
  guard.position.z = 0.12;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.025, 0.88), darkMetal);
  blade.position.z = 0.58;
  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.86), voidEdge);
  bladeGlow.position.z = 0.58;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), voidEdge);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 1.1;
  sword.add(hilt, guard, blade, bladeGlow, tip);

  // 2. Bastão Reforçado
  const staff = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.65, 8), steelMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.z = 0.35;
  const capA = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.14, 6), voidEdge);
  capA.rotation.x = Math.PI / 2;
  capA.position.z = 1.16;
  const capB = capA.clone();
  capB.position.z = -0.46;
  staff.add(pole, capA, capB);

  // 3. Escudo do Vazio
  const shield = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.07, 6), darkMetal);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(0.04, 0, 0.14);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 6), voidEdge);
  rim.position.set(0.04, 0, 0.15);
  shield.add(plate, rim);

  // 4. Correntes Negras
  const chains = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 5, 8), i % 2 === 0 ? darkMetal : voidEdge);
    link.position.set(0, -i * 0.02, 0.1 + i * 0.16);
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    chains.add(link);
  }
  const weight = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), voidEdge);
  weight.position.set(0, -0.1, 1.08);
  chains.add(weight);

  // 5. Manopla Pesada
  const gauntlet = new THREE.Group();
  const fistBlock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.24), darkMetal);
  fistBlock.position.set(0, -0.02, 0.04);
  const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.1), voidEdge);
  knuckles.position.set(0, -0.06, 0.16);
  gauntlet.add(fistBlock, knuckles);

  // 6. Lança Espacial
  const spear = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 1.55, 6), darkMetal);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.42;
  const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), voidEdge);
  spearHead.rotation.x = Math.PI / 2;
  spearHead.position.z = 1.38;
  spear.add(shaft, spearHead);

  const weapons: Record<MaikeWeaponVisualKind, THREE.Group> = {
    sword,
    staff,
    shield,
    chains,
    gauntlet,
    spear,
  };
  Object.values(weapons).forEach((w) => {
    w.visible = false;
    group.add(w);
  });

  return { group, weapons };
}

// ============================================================================
// MODEL A: COMPLETE MAIKE HUMANO (1.75M) + EMBEDDED 5.00M TITÃ DO VAZIO RIG
// ============================================================================

export function buildMaikeRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'Maike_Dimensional_Root';
  const texturesToDispose: THREE.Texture[] = [];

  // Exact Human Maike palette from brief & reference sheets:
  // #245B32 jacket/pants green, #12351F dark green, #E6E6E6 white stripes, #141219 black, #17141E wavy black hair
  const greenTex = createGreenUniformTex('#245b32', '#2f7340', '#12351f');
  const shieldTex = createGreenNexusShieldTex();
  const humanFaceTextures: Record<MaikeHumanExpression | 'possessed', THREE.CanvasTexture> = {
    timido: createMaikeHumanFaceTex('timido'),
    vergonha: createMaikeHumanFaceTex('vergonha'),
    medo: createMaikeHumanFaceTex('medo'),
    nervoso: createMaikeHumanFaceTex('nervoso'),
    surpresa: createMaikeHumanFaceTex('surpresa'),
    determinacao: createMaikeHumanFaceTex('determinacao'),
    dor: createMaikeHumanFaceTex('dor'),
    felicidade: createMaikeHumanFaceTex('felicidade'),
    possessed: createMaikeHumanFaceTex('possessed'),
  };
  texturesToDispose.push(greenTex, shieldTex, ...Object.values(humanFaceTextures));

  const skinMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e6b89c', roughness: 0.78, metalness: 0.02, flatShading: true }),
  );
  const humanFaceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: humanFaceTextures.timido,
      roughness: 0.74,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const hairMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#17141e', roughness: 0.72, metalness: 0.08, flatShading: true }),
  );
  const greenJacketMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: greenTex, roughness: 0.74, metalness: 0.06, flatShading: true }),
  );
  const darkGreenMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#12351f', roughness: 0.78, metalness: 0.06, flatShading: true }),
  );
  const whiteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e6e6e6', roughness: 0.72, metalness: 0.04, flatShading: true }),
  );
  const blackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#141219', roughness: 0.76, metalness: 0.12, flatShading: true }),
  );
  const badgeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: shieldTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.55,
      flatShading: true,
    }),
  );

  const humanMaterials: THREE.MeshStandardMaterial[] = [
    skinMat,
    humanFaceMat,
    hairMat,
    greenJacketMat,
    darkGreenMat,
    whiteMat,
    blackMat,
    badgeMat,
  ];

  // Exact 1.75m human proportions
  const hScale = 1.75 / 1.76;
  const legUpperLen = 0.41 * hScale;
  const legLowerLen = 0.40 * hScale;
  const footH = 0.095 * hScale;
  const basePelvisY = legUpperLen + legLowerLen + footH; // ~0.90m

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 1.16),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Power Aura Ground Ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.8, 18),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || '#a000ff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  // Human wrapper group
  const humanPartsRoot = new THREE.Group();
  humanPartsRoot.name = 'Maike_Human_175cm';
  root.add(humanPartsRoot);

  // Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  humanPartsRoot.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16 * hScale, 0.21), darkGreenMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045 * hScale, 0.23), blackMat);
  belt.position.y = 0.06 * hScale;
  pelvis.add(belt);

  // Torso — Green High-Collar Academia Nexus Tracksuit Jacket w/ Black Lower Band & Crisp White Front Stripe
  const torso = new THREE.Group();
  torso.position.set(0, 0.08 * hScale, 0);
  pelvis.add(torso);

  const torsoH = 0.48 * hScale;
  // Lower black trim / inner panel as seen in reference
  const lowerTorso = new THREE.Mesh(new THREE.BoxGeometry(0.33, torsoH * 0.4, 0.215), blackMat);
  lowerTorso.position.y = torsoH * 0.2;
  lowerTorso.castShadow = true;
  torso.add(lowerTorso);

  // Upper dark-green jacket chest
  const upperChest = new THREE.Mesh(new THREE.BoxGeometry(0.38, torsoH * 0.62, 0.235), greenJacketMat);
  upperChest.position.y = torsoH * 0.68;
  upperChest.castShadow = true;
  torso.add(upperChest);

  // Green side panels wrapping down over waist
  ([-1, 1] as const).forEach((s) => {
    const flank = new THREE.Mesh(new THREE.BoxGeometry(0.085, torsoH * 0.42, 0.225), greenJacketMat);
    flank.position.set(s * 0.135, torsoH * 0.22, 0);
    torso.add(flank);
  });

  // Crisp central vertical white stripe + subtle dark zipper line
  const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(0.056, torsoH * 0.96, 0.018), whiteMat);
  frontStripe.position.set(0, torsoH * 0.49, 0.12);
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, torsoH * 0.98, 0.022), blackMat);
  zipLine.position.set(0, torsoH * 0.49, 0.123);
  torso.add(frontStripe, zipLine);

  // Green High Collar with crisp white upper rim!
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.1 * hScale, 10), greenJacketMat);
  collar.position.set(0, torsoH + 0.025 * hScale, 0);
  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 5, 10), whiteMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.set(0, torsoH + 0.072 * hScale, 0);
  torso.add(collar, collarRim);

  // Academia Nexus Green/White "N" Shield Emblem on Left Chest & Back!
  const chestBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.095), badgeMat);
  chestBadge.position.set(0.105, torsoH * 0.72, 0.124);
  torso.add(chestBadge);

  const backBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.18), badgeMat);
  backBadge.position.set(0, torsoH * 0.66, -0.124);
  backBadge.rotation.y = Math.PI;
  torso.add(backBadge);

  // Neck & Head with Voluminous Wavy Medium-Long Black Hair & Irregular Bangs
  const neck = new THREE.Group();
  neck.position.set(0, torsoH + 0.04 * hScale, 0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, 0.09 * hScale, 6), skinMat);
  neckMesh.position.y = 0.03 * hScale;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.145 * hScale, 0);
  neck.add(head);

  const headMats = [skinMat, skinMat, hairMat, skinMat, humanFaceMat, hairMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.235, 0.22), headMats);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Voluminous Wavy Shaggy Medium-Long Black Hair (#17141E) with irregular bangs!
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.115, 0.275), hairMat);
  hairCrown.position.set(0, 0.12, -0.01);
  hairGroup.add(hairCrown);

  // Fluffy layered wavy puffs on top and back
  const puffCoords: [number, number, number, number, number, number][] = [
    [-0.08, 0.165, 0.02, 0.095, 0.08, 0.11],
    [0.075, 0.17, -0.01, 0.1, 0.085, 0.11],
    [0.0, 0.175, -0.05, 0.12, 0.08, 0.12],
    [-0.12, 0.05, -0.07, 0.075, 0.18, 0.13],
    [0.12, 0.05, -0.07, 0.075, 0.18, 0.13],
    [0.0, 0.0, -0.135, 0.25, 0.24, 0.09],
  ];
  for (const [px, py, pz, sx, sy, sz] of puffCoords) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), hairMat);
    puff.position.set(px, py, pz);
    puff.rotation.z = px * 1.4;
    hairGroup.add(puff);
  }

  // Irregular shaggy front bangs & side locks framing face
  const bangSpecs: [number, number, number, number, number, number][] = [
    [-0.075, 0.075, 0.122, 0.038, 0.12, 0.18],
    [-0.02, 0.082, 0.126, 0.044, 0.13, -0.1],
    [0.045, 0.078, 0.124, 0.04, 0.11, -0.22],
    [0.09, 0.068, 0.116, 0.036, 0.13, -0.26],
    [-0.125, -0.02, 0.065, 0.042, 0.17, 0.16],
    [0.125, -0.02, 0.065, 0.042, 0.17, -0.16],
  ];
  for (const [bx, by, bz, br, bh, rz] of bangSpecs) {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(br, bh, 4), hairMat);
    lock.position.set(bx, by, bz);
    lock.rotation.set(0.18, 0, Math.PI + rz);
    hairGroup.add(lock);
  }

  // Articulated Arms — Green sleeves with white outer stripes & black cuffs
  const armUpperLen = 0.29 * hScale;
  const armLowerLen = 0.27 * hScale;
  const armThick = 0.104;

  const makeHumanArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.19 + armThick * 0.45), torsoH * 0.89, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.BoxGeometry(armThick * 1.15, armThick * 1.15, armThick * 1.15), greenJacketMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(armThick, armUpperLen, armThick), greenJacketMat);
    upperArm.position.y = -armUpperLen * 0.5;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Outer white sleeve stripe
    const upperStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, armUpperLen * 0.96, 0.042), whiteMat);
    upperStripe.position.set(side * (armThick * 0.51), -armUpperLen * 0.5, 0);
    shoulder.add(upperStripe);

    const elbow = new THREE.Group();
    elbow.position.set(0, -armUpperLen, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(armThick * 0.9, armLowerLen, armThick * 0.9), greenJacketMat);
    forearm.position.y = -armLowerLen * 0.5;
    forearm.castShadow = true;
    elbow.add(forearm);

    const lowerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, armLowerLen * 0.92, 0.038), whiteMat);
    lowerStripe.position.set(side * (armThick * 0.46), -armLowerLen * 0.5, 0);
    elbow.add(lowerStripe);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(armThick * 0.94, 0.045, armThick * 0.94), blackMat);
    cuff.position.y = -armLowerLen + 0.025;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(armThick * 0.82, 0.095, armThick * 0.88), skinMat);
    hand.position.set(0, -armLowerLen - 0.04, 0.01);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeHumanArm(-1);
  const rightArm = makeHumanArm(1);

  // Attach dimensional weapons group to right elbow (held in right hand!)
  const { group: weaponsGroup, weapons: weaponMeshes } = buildDimensionalWeaponsGroup();
  rightArm.elbow.add(weaponsGroup);

  // Articulated Legs — Dark green cargo pants w/ bold white outer stripes & chunky black/white sneakers
  const legThick = 0.138;
  const makeHumanLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.108, -0.04 * hScale, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(legThick, legUpperLen, legThick * 1.05), darkGreenMat);
    thigh.position.y = -legUpperLen * 0.5;
    thigh.castShadow = true;
    hip.add(thigh);

    const thighStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, legUpperLen * 0.96, 0.046), whiteMat);
    thighStripe.position.set(side * (legThick * 0.51), -legUpperLen * 0.5, 0);
    hip.add(thighStripe);

    const knee = new THREE.Group();
    knee.position.set(0, -legUpperLen, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(legThick * 0.88, legLowerLen, legThick * 0.92), darkGreenMat);
    shin.position.y = -legLowerLen * 0.5;
    shin.castShadow = true;
    knee.add(shin);

    const shinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, legLowerLen * 0.94, 0.042), whiteMat);
    shinStripe.position.set(side * (legThick * 0.45), -legLowerLen * 0.5, 0);
    knee.add(shinStripe);

    // Chunky black-and-white sneaker
    const sneakerUpper = new THREE.Mesh(new THREE.BoxGeometry(legThick * 0.96, footH * 0.68, 0.24 * hScale), blackMat);
    sneakerUpper.position.set(0, -legLowerLen - footH * 0.34, 0.05 * hScale);
    sneakerUpper.castShadow = true;
    const sneakerSole = new THREE.Mesh(new THREE.BoxGeometry(legThick * 1.0, footH * 0.36, 0.255 * hScale), whiteMat);
    sneakerSole.position.set(0, -legLowerLen - footH * 0.82, 0.05 * hScale);
    const sneakerStripe = new THREE.Mesh(new THREE.BoxGeometry(legThick * 0.99, 0.02, 0.12), whiteMat);
    sneakerStripe.position.set(0, -legLowerLen - footH * 0.32, 0.08 * hScale);
    knee.add(sneakerUpper, sneakerSole, sneakerStripe);

    return { hip, knee, foot: sneakerUpper };
  };

  const leftLeg = makeHumanLeg(-1);
  const rightLeg = makeHumanLeg(1);

  // ============================================================================
  // INTANGIBILITY SPATIAL DISTORTION VFX (Swirling Purple Warp Rings + Fragments)
  // ============================================================================
  const phaseGroup = new THREE.Group();
  phaseGroup.visible = false;
  root.add(phaseGroup);

  const phaseRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.58 + i * 0.16, 0.022, 6, 20),
      new THREE.MeshBasicMaterial({
        color: i === 1 ? '#e040ff' : '#a000ff',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    ring.position.y = 0.65 + i * 0.38;
    ring.rotation.x = Math.PI / 2.2 + i * 0.4;
    phaseGroup.add(ring);
    phaseRings.push(ring);
  }

  const phaseFragments: MaikeDimensionalRig['phaseFragments'] = [];
  const fragGeo = new THREE.OctahedronGeometry(0.06, 0);
  const fragMat = new THREE.MeshBasicMaterial({ color: '#e040ff', transparent: true, opacity: 0.82 });
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(fragGeo, fragMat);
    const angle = (i / 8) * Math.PI * 2;
    const y = 0.4 + (i % 4) * 0.36;
    const radius = 0.62 + (i % 2) * 0.18;
    f.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    phaseGroup.add(f);
    phaseFragments.push({ mesh: f, angle, y, radius, speed: 2.2 + (i % 3) * 0.75 });
  }

  // ============================================================================
  // SWIRLING DIMENSIONAL PORTAL + NHAR'ZUL EYES (Lv.20/65/90/100)
  // ============================================================================
  const portalGroup = new THREE.Group();
  portalGroup.visible = false;
  portalGroup.position.set(0, 1.5, -1.25);
  root.add(portalGroup);

  const portalCore = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 20),
    new THREE.MeshBasicMaterial({ color: '#090412', side: THREE.DoubleSide }),
  );
  const portalInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.11, 6, 22),
    new THREE.MeshBasicMaterial({ color: '#e040ff', transparent: true, opacity: 0.9 }),
  );
  const portalOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.26, 0.08, 6, 24),
    new THREE.MeshBasicMaterial({ color: '#a000ff', transparent: true, opacity: 0.72 }),
  );
  portalGroup.add(portalCore, portalInner, portalOuter);

  // Giant glowing eyes of Nhar'Zul peeking out from inside the dimensional rift!
  const portalEyesGroup = new THREE.Group();
  portalEyesGroup.position.set(0, 0.2, 0.06);
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: '#f080ff' });
  ([-0.34, 0.34] as const).forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.03), eyeGlowMat);
    eye.position.set(ex, 0, 0);
    eye.rotation.z = ex < 0 ? -0.18 : 0.18;
    portalEyesGroup.add(eye);
  });
  portalGroup.add(portalEyesGroup);

  // Energy shell for the 5-second real-time Titan transformation
  const transformShellMat = new THREE.MeshBasicMaterial({
    color: '#c026d3',
    wireframe: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const transformShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), transformShellMat);
  transformShell.position.y = 1.25;
  transformShell.visible = false;
  root.add(transformShell);

  // Standard defensive shield dome
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.02, 1),
    new THREE.MeshBasicMaterial({
      color: '#a000ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shieldDome.position.set(0, basePelvisY + 0.25, 0);
  shieldDome.visible = false;
  root.add(shieldDome);

  // ============================================================================
  // EMBED SEPARATE 5.00M TITÃ DO VAZIO (NHAR'ZUL) RIG ON ROOT
  // ============================================================================
  const titan = buildVoidTitanRig(texturesToDispose);
  titan.root.visible = false;
  root.add(titan.root);

  const maikeRig: MaikeDimensionalRig = {
    humanFaceMat,
    humanFaceTextures,
    currentHumanExpr: 'timido',
    humanPartsRoot,
    humanMaterials,
    phaseGroup,
    phaseRings,
    phaseFragments,
    portalGroup,
    portalOuter,
    portalInner,
    portalCore,
    portalEyesGroup,
    transformShell,
    transformShellMat,
    weaponsGroup,
    weaponMeshes,
    titan,
  };

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    auraRing,
    shieldDome,
    contactShadow,
    maikeRig,
    bodyMaterials: [...humanMaterials],
    basePelvisY,
    height: 1.75,
    stance: 'defensive',
    texturesToDispose,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      texturesToDispose.forEach((t) => t.dispose());
    },
  };
}

// ============================================================================
// ANIMATION CONTROLLER FOR HUMAN MAIKE, 5S TRANSFORMATION & 5.00M VOID TITAN
// ============================================================================

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

export function animateVoidTitanSkeleton(
  titan: VoidTitanSkeleton,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
  expression: MaikeTitanExpression,
  intangible: boolean,
): void {
  // Update Titan facial expression texture cleanly
  if (titan.currentExpression !== expression) {
    titan.currentExpression = expression;
    titan.faceMat.map = titan.faceTextures[expression];
    titan.faceMat.needsUpdate = true;
  }

  const speed = 11;
  let pelvisY = titan.basePelvisY;
  let pelvisPitch = 0;
  let torsoPitch = 0.14; // Hulking forward predatory posture
  let torsoYaw = 0;
  let headPitch = -0.06;
  let jawOpen = 0.08 + Math.sin(elapsed * 3.5) * 0.04;

  let lShX = -0.42;
  let lShZ = 0.34;
  let lElX = -0.68;
  let rShX = -0.48;
  let rShZ = -0.34;
  let rElX = -0.68;

  let lHipX = -0.14;
  let lKneeX = 0.24;
  let rHipX = 0.14;
  let rKneeX = 0.22;

  let showRoarRing = false;

  switch (clip) {
    case 'idle': {
      const breath = Math.sin(elapsed * 2.8);
      pelvisY += breath * 0.07;
      torsoPitch = 0.15 + breath * 0.04;
      lShZ = 0.36 + breath * 0.05;
      rShZ = -0.36 - breath * 0.05;
      break;
    }
    case 'walk':
    case 'run': {
      const freq = clip === 'run' ? 8.4 : 5.4;
      const amp = clip === 'run' ? 0.68 : 0.44;
      const s = Math.sin(elapsed * freq);
      pelvisY += Math.abs(Math.cos(elapsed * freq)) * 0.12 - 0.06;
      torsoPitch = clip === 'run' ? 0.34 : 0.18;
      torsoYaw = s * 0.2;
      lHipX = s * amp;
      rHipX = -s * amp;
      lKneeX = Math.max(0.14, -s * amp + 0.32);
      rKneeX = Math.max(0.14, s * amp + 0.32);
      lShX = -s * amp * 0.8 - 0.3;
      rShX = s * amp * 0.8 - 0.3;
      break;
    }
    case 'punch': {
      const p = Math.min(1, clipTime / 0.4);
      const ext = Math.sin(p * Math.PI);
      torsoYaw = -0.45 + ext * 1.1;
      torsoPitch = 0.28 * ext;
      rShX = -1.75 * ext - 0.35;
      rElX = -0.15;
      lShX = -0.85;
      jawOpen = 0.35 * ext;
      break;
    }
    case 'kick': {
      const p = Math.min(1, clipTime / 0.46);
      const ext = Math.sin(p * Math.PI);
      torsoPitch = -0.2 * ext;
      rHipX = -1.4 * ext;
      rKneeX = 0.15;
      jawOpen = 0.28 * ext;
      break;
    }
    case 'heavy':
    case 'titan_smash': {
      // Colossal overhead double-fist ground smash!
      const p = Math.min(1, clipTime / 0.65);
      if (p < 0.42) {
        torsoPitch = -0.24;
        headPitch = -0.22;
        lShX = -2.65;
        rShX = -2.65;
        lShZ = 0.35;
        rShZ = -0.35;
        lElX = -0.3;
        rElX = -0.3;
        jawOpen = 0.55;
      } else {
        const slam = Math.sin(((p - 0.42) / 0.58) * Math.PI);
        pelvisY -= 0.28 * slam;
        torsoPitch = 0.62 * slam;
        lShX = -0.75 * slam;
        rShX = -0.75 * slam;
        lElX = -0.12;
        rElX = -0.12;
        jawOpen = 0.65 * slam;
        showRoarRing = p > 0.55;
      }
      break;
    }
    case 'grab': {
      torsoPitch = 0.32;
      lShX = -1.48;
      rShX = -1.48;
      lShZ = -0.18;
      rShZ = 0.18;
      lElX = -0.42;
      rElX = -0.42;
      jawOpen = 0.45;
      break;
    }
    case 'cast':
    case 'charge':
    case 'titan_collapse': {
      // Arms flung wide summoning colossal dimensional vortex!
      pelvisY -= 0.12;
      torsoPitch = -0.14;
      lShX = -1.55;
      rShX = -1.55;
      lShZ = 0.68;
      rShZ = -0.68;
      lElX = -0.25;
      rElX = -0.25;
      jawOpen = 0.58;
      showRoarRing = true;
      break;
    }
    case 'titan_roar':
    case 'victory': {
      // Head thrown back, arms wide, wide-open roaring fanged jaw!
      pelvisY += 0.06;
      torsoPitch = -0.26;
      headPitch = -0.42;
      lShX = -1.1;
      rShX = -1.1;
      lShZ = 0.92;
      rShZ = -0.92;
      lElX = -0.55;
      rElX = -0.55;
      jawOpen = 0.72 + Math.sin(elapsed * 22) * 0.08;
      showRoarRing = true;
      break;
    }
    case 'block': {
      lShX = -1.45;
      lShZ = -0.35;
      lElX = -1.45;
      rShX = -1.45;
      rShZ = 0.35;
      rElX = -1.45;
      break;
    }
    case 'hit': {
      torsoPitch = -0.3;
      headPitch = -0.28;
      jawOpen = 0.4;
      break;
    }
    case 'knockdown':
    case 'ko': {
      pelvisY = 0.52;
      pelvisPitch = -1.48;
      lShZ = 0.95;
      rShZ = -0.95;
      jawOpen = 0.25;
      break;
    }
    default:
      break;
  }

  titan.pelvis.position.y = damp(titan.pelvis.position.y, pelvisY + airHeight, speed, dt);
  titan.pelvis.rotation.x = damp(titan.pelvis.rotation.x, pelvisPitch, speed, dt);
  titan.torso.rotation.x = damp(titan.torso.rotation.x, torsoPitch, speed, dt);
  titan.torso.rotation.y = damp(titan.torso.rotation.y, torsoYaw, speed, dt);
  titan.head.rotation.x = damp(titan.head.rotation.x, headPitch, speed, dt);
  titan.jaw.rotation.x = damp(titan.jaw.rotation.x, jawOpen, 16, dt);

  titan.leftShoulder.rotation.x = damp(titan.leftShoulder.rotation.x, lShX, speed, dt);
  titan.leftShoulder.rotation.z = damp(titan.leftShoulder.rotation.z, lShZ, speed, dt);
  titan.leftElbow.rotation.x = damp(titan.leftElbow.rotation.x, lElX, speed, dt);
  titan.rightShoulder.rotation.x = damp(titan.rightShoulder.rotation.x, rShX, speed, dt);
  titan.rightShoulder.rotation.z = damp(titan.rightShoulder.rotation.z, rShZ, speed, dt);
  titan.rightElbow.rotation.x = damp(titan.rightElbow.rotation.x, rElX, speed, dt);

  titan.leftHip.rotation.x = damp(titan.leftHip.rotation.x, lHipX, speed, dt);
  titan.leftKnee.rotation.x = damp(titan.leftKnee.rotation.x, lKneeX, speed, dt);
  titan.rightHip.rotation.x = damp(titan.rightHip.rotation.x, rHipX, speed, dt);
  titan.rightKnee.rotation.x = damp(titan.rightKnee.rotation.x, rKneeX, speed, dt);

  // Pulse glowing magenta fissures & orbit floating void stones
  titan.fissureMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 6.5) * 0.35;
  titan.crystalMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 5.2) * 0.22;
  titan.auraGroup.position.y = airHeight;
  for (const r of titan.floatingRocks) {
    r.angle += dt * r.speed;
    r.mesh.position.set(
      Math.cos(r.angle) * r.radius,
      r.baseY + Math.sin(elapsed * 2.5 + r.angle) * 0.24,
      Math.sin(r.angle) * r.radius,
    );
    r.mesh.rotation.x += dt * 1.1;
    r.mesh.rotation.y += dt * 1.4;
  }

  // Roar shockwave ring
  titan.roarRing.visible = showRoarRing;
  if (showRoarRing) {
    const wave = (elapsed * 1.8) % 1;
    titan.roarRing.scale.setScalar(0.8 + wave * 2.2);
    titan.roarRingMat.opacity = (1 - wave) * 0.75;
  }

  // Titan Intangibility transparency support (Intangibilidade Titânica!)
  const targetAlpha = intangible ? 0.35 : 1.0;
  for (const m of titan.titanMaterials) {
    const isTrans = targetAlpha < 0.96;
    if (m.transparent !== isTrans && m !== titan.faceMat) {
      m.transparent = isTrans;
      m.needsUpdate = true;
    }
    m.opacity = damp(m.opacity, targetAlpha, 12, dt);
  }
}

export function animateMaikeRig(
  rig: ArticulatedCharacterRig,
  maikeRig: MaikeDimensionalRig,
  state: MaikeAnimState,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): { shadowMult: number; overrideHumanVisibility: boolean } {
  const { form, intangible, isTransforming, transformProgress, equippedWeapon } = state;

  // 1. Human Facial Expression (switches to glowing purple eyes during Lv.100 transformation or Lv.90 presence!)
  const desiredExpr: MaikeHumanExpression | 'possessed' =
    isTransforming && transformProgress >= 0.16
      ? 'possessed'
      : state.presencePulse > 0.35
        ? 'possessed'
        : state.humanExpression;

  if (maikeRig.currentHumanExpr !== desiredExpr) {
    maikeRig.currentHumanExpr = desiredExpr;
    maikeRig.humanFaceMat.map = maikeRig.humanFaceTextures[desiredExpr];
    maikeRig.humanFaceMat.needsUpdate = true;
  }

  // 2. Shy / Clumsy Human extra posture tweaks (stumble, scratch_head, shy hunch)
  if (form === 'human' && !isTransforming) {
    if (clip === 'stumble') {
      rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, 0.42, 16, dt);
      rig.pelvis.rotation.z = damp(rig.pelvis.rotation.z, Math.sin(elapsed * 18) * 0.28, 16, dt);
      rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, 1.15, 14, dt);
      rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, -1.15, 14, dt);
    } else if (clip === 'scratch_head') {
      rig.head.rotation.z = damp(rig.head.rotation.z, 0.22, 12, dt);
      rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, -2.1, 14, dt);
      rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, -1.75, 14, dt);
    } else if (clip === 'idle' && (state.humanExpression === 'timido' || state.humanExpression === 'vergonha')) {
      rig.torso.rotation.x = damp(rig.torso.rotation.x, 0.12, 8, dt);
      rig.head.rotation.x = damp(rig.head.rotation.x, 0.14, 8, dt);
    }
  }

  // 3. Dimensional Arsenal Weapon visibility
  const showWeapons = form === 'human' && !isTransforming && equippedWeapon !== null;
  maikeRig.weaponsGroup.visible = showWeapons;
  if (showWeapons && equippedWeapon) {
    (Object.keys(maikeRig.weaponMeshes) as MaikeWeaponVisualKind[]).forEach((k) => {
      maikeRig.weaponMeshes[k].visible = k === equippedWeapon;
    });
  }

  // 4. Intangibility & Transformation spatial distortion vortex aura
  maikeRig.phaseGroup.visible = intangible || isTransforming;
  if (maikeRig.phaseGroup.visible) {
    const scaleFactor = isTransforming
      ? THREE.MathUtils.lerp(1.15, 3.15, THREE.MathUtils.clamp(transformProgress, 0, 1))
      : form === 'titan'
      ? 2.6
      : 1.0;
    maikeRig.phaseGroup.scale.setScalar(scaleFactor);
    maikeRig.phaseGroup.position.y = airHeight;
    const spinBoost = isTransforming ? 2.6 : 1.0;
    maikeRig.phaseRings.forEach((ring, idx) => {
      ring.rotation.z += dt * (3.2 + idx * 1.4) * spinBoost * (idx % 2 === 0 ? 1 : -1);
      ring.rotation.y += dt * 1.8 * spinBoost;
    });
    for (const f of maikeRig.phaseFragments) {
      f.angle += dt * f.speed * spinBoost;
      f.mesh.position.set(
        Math.cos(f.angle) * f.radius,
        f.y + Math.sin(elapsed * 6 + f.angle) * (isTransforming ? 0.28 : 0.14),
        Math.sin(f.angle) * f.radius,
      );
      f.mesh.rotation.y += dt * 3 * spinBoost;
    }
  }

  // 5. Real-Time 5-Second 4-Stage Cinematic Transformation (transformProgress 0 -> 1)
  if (isTransforming) {
    const p = THREE.MathUtils.clamp(transformProgress, 0, 1);
    const shakeAmp = p < 0.46 ? 0.05 + p * 0.14 : Math.max(0, (0.78 - p) * 0.16);
    const tremorX = Math.sin(elapsed * 48) * shakeAmp;
    const tremorZ = Math.cos(elapsed * 41) * shakeAmp * 0.6;

    // Giant swirling abyssal portal tears open behind Maike with Nhar'Zul's glowing purple eyes
    maikeRig.portalGroup.visible = true;
    const portalScale =
      p < 0.22
        ? THREE.MathUtils.lerp(0.12, 2.7, p / 0.22)
        : p < 0.85
        ? 2.7 + Math.sin(elapsed * 12) * 0.14
        : THREE.MathUtils.lerp(2.7, 0.9, (p - 0.85) / 0.15);
    maikeRig.portalGroup.position.set(0, 1.4 + p * 1.85, -1.65);
    maikeRig.portalGroup.scale.setScalar(portalScale);
    maikeRig.portalOuter.rotation.z += dt * 5.8;
    maikeRig.portalInner.rotation.z -= dt * 7.8;
    maikeRig.portalEyesGroup.visible = p >= 0.06 && p <= 0.62;
    if (maikeRig.portalEyesGroup.visible) {
      const eyeScale = 1.0 + Math.sin(elapsed * 16) * 0.16;
      maikeRig.portalEyesGroup.scale.set(eyeScale, eyeScale, 1);
    }

    // Enveloping dimensional energy cocoon & blinding flash at 0.46 eruption point
    maikeRig.transformShell.visible = p >= 0.14 && p <= 0.88;
    const eruptionBurst = Math.exp(-Math.pow((p - 0.46) / 0.11, 2));
    const shellBase = p < 0.46 ? THREE.MathUtils.lerp(0.65, 2.3, (p - 0.14) / 0.32) : THREE.MathUtils.lerp(2.3, 3.8, (p - 0.46) / 0.42);
    maikeRig.transformShell.scale.setScalar(Math.max(0.5, shellBase + eruptionBurst * 1.1));
    maikeRig.transformShell.position.y = 1.15 + p * 1.65;
    maikeRig.transformShell.rotation.y += dt * 7.4;
    maikeRig.transformShell.rotation.x += dt * 3.2;
    maikeRig.transformShellMat.opacity = Math.min(0.88, Math.max(0, Math.sin(((p - 0.14) / 0.74) * Math.PI) * 0.55 + eruptionBurst * 0.45));

    if (p < 0.22) {
      // STAGE 1 (0.00 -> 0.22): Abyssal rift opens, Maike recoils in terror clutching his head
      maikeRig.humanPartsRoot.visible = true;
      maikeRig.titan.root.visible = false;
      maikeRig.humanPartsRoot.scale.set(1, 1, 1);
      maikeRig.humanPartsRoot.position.set(tremorX, 0, tremorZ);
      rig.pelvis.position.y = damp(rig.pelvis.position.y, rig.basePelvisY - 0.1, 14, dt);
      rig.torso.rotation.x = damp(rig.torso.rotation.x, 0.24, 14, dt);
      rig.head.rotation.x = damp(rig.head.rotation.x, 0.2, 14, dt);
      rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, -2.25, 16, dt);
      rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, -2.25, 16, dt);
      rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, -1.75, 16, dt);
      rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, -1.75, 16, dt);
      return { shadowMult: 1.25, overrideHumanVisibility: true };
    } else if (p < 0.46) {
      // STAGE 2 (0.22 -> 0.46): Maike levitates upward, arches back, eyes burn bright purple (possessed)!
      const t2 = (p - 0.22) / 0.24;
      maikeRig.humanPartsRoot.visible = true;
      maikeRig.titan.root.visible = false;
      const grow = 1.0 + t2 * 0.52;
      const levitateY = Math.sin(t2 * Math.PI * 0.65) * 1.05;
      maikeRig.humanPartsRoot.scale.set(grow, grow, grow);
      maikeRig.humanPartsRoot.position.set(tremorX, levitateY, tremorZ);
      rig.torso.rotation.x = damp(rig.torso.rotation.x, -0.45, 14, dt);
      rig.head.rotation.x = damp(rig.head.rotation.x, -0.58, 14, dt);
      rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, -0.75, 14, dt);
      rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, -0.75, 14, dt);
      rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, 1.35, 14, dt);
      rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, -1.35, 14, dt);
      rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, -0.4, 14, dt);
      rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, -0.4, 14, dt);
      rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, 0.35, 12, dt);
      rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, 0.22, 12, dt);
      return { shadowMult: grow * 1.3, overrideHumanVisibility: true };
    } else if (p < 0.78) {
      // STAGE 3 (0.46 -> 0.78): Titã do Vazio erupts from crouch and swells smoothly to full 5.00 m!
      const t3 = (p - 0.46) / 0.32;
      const eased = 1 - Math.pow(1 - t3, 2.2);
      maikeRig.humanPartsRoot.visible = false;
      maikeRig.humanPartsRoot.scale.set(1, 1, 1);
      maikeRig.humanPartsRoot.position.set(0, 0, 0);
      maikeRig.titan.root.visible = true;
      const titanGrowth = THREE.MathUtils.lerp(0.36, 1.0, eased);
      maikeRig.titan.root.scale.setScalar(titanGrowth);
      maikeRig.titan.root.position.set(tremorX * 1.4, (1 - eased) * 0.45, tremorZ);
      animateVoidTitanSkeleton(
        maikeRig.titan,
        'charge',
        clipTime,
        elapsed,
        dt,
        airHeight,
        'raiva',
        false,
      );
      // Uncurl from feral crouch into towering colossal stance + super bright neon fissures!
      maikeRig.titan.torso.rotation.x = THREE.MathUtils.lerp(0.68, -0.18, eased);
      maikeRig.titan.leftShoulder.rotation.z = THREE.MathUtils.lerp(0.3, 1.25, eased);
      maikeRig.titan.rightShoulder.rotation.z = THREE.MathUtils.lerp(-0.3, -1.25, eased);
      maikeRig.titan.jaw.rotation.x = THREE.MathUtils.lerp(0.18, 0.58, eased);
      maikeRig.titan.fissureMat.emissiveIntensity = 3.4;
      maikeRig.titan.crystalMat.emissiveIntensity = 2.9;
      return { shadowMult: 1.5 + titanGrowth * 1.4, overrideHumanVisibility: true };
    } else {
      // STAGE 4 (0.78 -> 1.00): Full 5.00m Titã do Vazio slams down & unleashes thundering Rugido do Vazio!
      maikeRig.humanPartsRoot.visible = false;
      maikeRig.humanPartsRoot.scale.set(1, 1, 1);
      maikeRig.humanPartsRoot.position.set(0, 0, 0);
      maikeRig.titan.root.visible = true;
      maikeRig.titan.root.scale.setScalar(1.0);
      maikeRig.titan.root.position.set(0, 0, 0);
      animateVoidTitanSkeleton(
        maikeRig.titan,
        'titan_roar',
        clipTime,
        elapsed,
        dt,
        airHeight,
        'rugido',
        false,
      );
      maikeRig.titan.fissureMat.emissiveIntensity = 3.2;
      maikeRig.titan.crystalMat.emissiveIntensity = 2.6;
      return { shadowMult: 2.85, overrideHumanVisibility: true };
    }
  }

  // Reset transformation overlays when not transforming
  maikeRig.transformShell.visible = false;
  maikeRig.humanPartsRoot.scale.set(1, 1, 1);
  maikeRig.humanPartsRoot.position.set(0, 0, 0);
  maikeRig.titan.root.position.set(0, 0, 0);

  // 6. Portal display for Arsenal / Teleport / Absorption / Lv.90 Titan Presence
  const showPortal = state.portalActive || state.presencePulse > 0.08;
  maikeRig.portalGroup.visible = showPortal;
  if (showPortal) {
    const isPresence = state.presencePulse > 0.08 && !state.portalActive;
    const pScale = isPresence ? 1.45 : state.portalPurpose === 'arsenal' ? 0.62 : 1.18;
    maikeRig.portalGroup.scale.setScalar(pScale);
    if (state.portalPurpose === 'arsenal') {
      maikeRig.portalGroup.position.set(0.75, 1.15 + airHeight, 0.25);
    } else {
      maikeRig.portalGroup.position.set(0, (form === 'titan' ? 2.6 : 1.35) + airHeight, -1.15);
    }
    maikeRig.portalOuter.rotation.z += dt * 3.6;
    maikeRig.portalInner.rotation.z -= dt * 5.0;
    maikeRig.portalEyesGroup.visible = isPresence || state.portalPurpose === 'absorb';
  }

  // 7. Active Form Switch: Human (1.75m) vs Titã do Vazio (5.00m)
  if (form === 'titan') {
    maikeRig.humanPartsRoot.visible = false;
    maikeRig.titan.root.visible = true;
    maikeRig.titan.root.scale.set(1, 1, 1);
    animateVoidTitanSkeleton(
      maikeRig.titan,
      clip,
      clipTime,
      elapsed,
      dt,
      airHeight,
      state.titanExpression,
      intangible,
    );
    return { shadowMult: 2.65, overrideHumanVisibility: true };
  }

  // Human Form active
  maikeRig.humanPartsRoot.visible = true;
  maikeRig.titan.root.visible = false;

  // Apply intangibility translucency cleanly to Human Maike
  const targetAlpha = intangible ? 0.34 : 1.0;
  const isTrans = targetAlpha < 0.96;
  for (const m of maikeRig.humanMaterials) {
    if (m.transparent !== isTrans && m !== maikeRig.humanFaceMat) {
      m.transparent = isTrans;
      m.needsUpdate = true;
    }
    if (m === maikeRig.humanFaceMat) {
      m.transparent = isTrans;
    }
    m.opacity = damp(m.opacity, targetAlpha, 12, dt);
  }

  return { shadowMult: 1.0, overrideHumanVisibility: true };
}

// ============================================================================
// REUSABLE 3D DIMENSÃO PARTICULAR (VAZIO DE NHAR'ZUL) ENVIRONMENT BUILDER
// Used by both ArenaBuilder ('dimensao_vazio') & MaikeViewerModal!
// ============================================================================

export interface VoidDimensionParts {
  group: THREE.Group;
  monoliths: { mesh: THREE.Mesh; baseY: number; phase: number; speed: number }[];
  portals: THREE.Group[];
  sleepingTitanEyes: THREE.Mesh[];
  prisonCageGroup: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

export function buildVoidDimensionSceneGroup(includePrisonDemo = true): VoidDimensionParts {
  const group = new THREE.Group();
  group.name = 'Dimensao_Particular_NharZul';

  const obsidianMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#110b1c',
      roughness: 0.72,
      metalness: 0.24,
      flatShading: true,
    }),
  );
  const darkVioletStoneMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#231338',
      roughness: 0.65,
      metalness: 0.28,
      flatShading: true,
    }),
  );
  const purpleGlowMat = new THREE.MeshBasicMaterial({
    color: '#a000ff',
    transparent: true,
    opacity: 0.85,
  });
  const magentaGlowMat = new THREE.MeshBasicMaterial({
    color: '#e040ff',
    transparent: true,
    opacity: 0.88,
  });

  // Main floating obsidian combat platform
  const mainPlatform = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 16), obsidianMat);
  mainPlatform.position.y = -0.7;
  mainPlatform.receiveShadow = true;
  group.add(mainPlatform);

  // Glowing purple geometric grid lines etched across the obsidian stone floor
  for (let gx = -10; gx <= 10; gx += 4) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 15.6), purpleGlowMat);
    line.position.set(gx, 0.015, 0);
    group.add(line);
  }
  for (let gz = -6; gz <= 6; gz += 4) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.02, 0.08), purpleGlowMat);
    line.position.set(0, 0.015, gz);
    group.add(line);
  }

  // Secondary floating obsidian stepping platforms & geometric monoliths
  const monoliths: VoidDimensionParts['monoliths'] = [];
  const monolithCoords: [number, number, number, number, number, number][] = [
    [-14, 2.2, -9, 2.2, 6.5, 2.2],
    [14, 2.8, -9, 2.4, 7.2, 2.4],
    [-16, 1.0, 2, 2.8, 3.8, 2.8],
    [16, 1.4, 2, 2.8, 4.2, 2.8],
    [-9, 4.8, -14, 1.8, 8.2, 1.8],
    [9, 5.2, -14, 1.8, 8.6, 1.8],
    [-12, -1.6, 9, 3.4, 1.4, 3.0],
    [12, -1.4, 9, 3.4, 1.4, 3.0],
    [0, 6.8, -16, 4.2, 1.6, 2.2],
  ];
  monolithCoords.forEach(([mx, my, mz, mw, mh, md], idx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, md), idx % 2 === 0 ? obsidianMat : darkVioletStoneMat);
    m.position.set(mx, my, mz);
    group.add(m);

    // Glowing rune band on monolith
    const rune = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.08, 0.14, md + 0.08), idx % 2 === 0 ? purpleGlowMat : magentaGlowMat);
    rune.position.y = 0;
    m.add(rune);

    monoliths.push({ mesh: m, baseY: my, phase: idx * 1.1, speed: 0.7 + (idx % 3) * 0.25 });
  });

  // Dimensional Equipment Storage Racks along left edge of pocket dimension
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-10.2, 0, -5.8);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 1.2), darkVioletStoneMat);
  rackBase.position.y = 0.175;
  rackGroup.add(rackBase);
  for (let i = 0; i < 4; i++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 0.14), purpleGlowMat);
    pillar.position.set(-1.0 + i * 0.66, 1.2, 0);
    rackGroup.add(pillar);
  }
  group.add(rackGroup);

  // Swirling Purple Dimensional Portals suspended around perimeter
  const portals: THREE.Group[] = [];
  const portalCoords: [number, number, number, number][] = [
    [-10.8, 2.8, -7.8, 0.35],
    [10.8, 2.8, -7.8, -0.35],
  ];
  for (const [px, py, pz, ry] of portalCoords) {
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    pg.rotation.y = ry;
    const core = new THREE.Mesh(new THREE.CircleGeometry(1.4, 18), new THREE.MeshBasicMaterial({ color: '#07030d', side: THREE.DoubleSide }));
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.12, 6, 20), magentaGlowMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 6, 20), purpleGlowMat);
    pg.add(core, ring1, ring2);
    group.add(pg);
    portals.push(pg);
  }

  // Deep Abyssal Region — Colossal Sleeping Silhouette of Nhar'Zul looming in the background!
  const sleepingGroup = new THREE.Group();
  sleepingGroup.position.set(0, -1.2, -23.5);
  const giantTorso = new THREE.Mesh(new THREE.BoxGeometry(10.5, 11.5, 5.2), obsidianMat);
  giantTorso.position.y = 5.5;
  const giantHead = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.0, 3.8), darkVioletStoneMat);
  giantHead.position.set(0, 12.6, 0.8);
  const giantHornL = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5.2, 4), purpleGlowMat);
  giantHornL.position.set(-4.8, 12.2, -0.4);
  giantHornL.rotation.z = 0.45;
  const giantHornR = giantHornL.clone();
  giantHornR.position.x = 4.8;
  giantHornR.rotation.z = -0.45;
  sleepingGroup.add(giantTorso, giantHead, giantHornL, giantHornR);

  const sleepingTitanEyes: THREE.Mesh[] = [];
  const titanEyeMat = new THREE.MeshBasicMaterial({ color: '#f080ff' });
  ([-1.15, 1.15] as const).forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.14), titanEyeMat);
    eye.position.set(ex, 12.9, 2.75);
    eye.rotation.z = ex < 0 ? -0.18 : 0.18;
    sleepingGroup.add(eye);
    sleepingTitanEyes.push(eye);
  });
  group.add(sleepingGroup);

  // Destructible Dimensional Prison Cage (can be toggled/damaged in Viewer or displayed in right corner!)
  const prisonCageGroup = new THREE.Group();
  prisonCageGroup.position.set(8.6, 0, -5.2);
  prisonCageGroup.visible = includePrisonDemo;
  const cageBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.18, 8), darkVioletStoneMat);
  cageBase.position.y = 0.09;
  const cageTop = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 8), darkVioletStoneMat);
  cageTop.position.y = 2.65;
  prisonCageGroup.add(cageBase, cageTop);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.56, 6), magentaGlowMat);
    bar.position.set(Math.cos(ang) * 1.32, 1.36, Math.sin(ang) * 1.32);
    prisonCageGroup.add(bar);
  }
  group.add(prisonCageGroup);

  return {
    group,
    monoliths,
    portals,
    sleepingTitanEyes,
    prisonCageGroup,
    update: (dt: number, elapsed: number) => {
      for (const m of monoliths) {
        m.mesh.position.y = m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.45;
      }
      for (const p of portals) {
        if (p.children[1]) p.children[1].rotation.z += dt * 2.1;
        if (p.children[2]) p.children[2].rotation.z -= dt * 1.5;
      }
      const eyeGlow = 0.72 + Math.sin(elapsed * 2.2) * 0.28;
      for (const e of sleepingTitanEyes) {
        e.scale.set(1, eyeGlow, 1);
      }
    },
  };
}
