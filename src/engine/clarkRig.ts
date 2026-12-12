import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import {
  CLARK_PALETTE,
  ClarkExpression,
  ClarkGlassesState,
  ClarkMood,
} from './clarkSystem';

/**
 * ============================================================================
 * CLARK KENNY — PS1 LOW-POLY 3D ARTICULATED RIG (EXACT HEIGHT: 1.90 m)
 * Reference: Tom Welling (Smallville) athletic 1.90m build, wavy brown hair,
 * green eyes, charismatic grin, open red Academia Nexus jacket, rolled sleeves
 * with white stripes, fitted white tee, silver chain, red cargo pants, chunky
 * red/white/black sneakers, and INDEPENDENT 3D DESTRUCTIBLE SUNGLASSES!
 * ============================================================================
 */

export interface ClarkSunglassesShard {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  active: boolean;
}

export interface ClarkSpecialRig {
  faceMat: THREE.MeshStandardMaterial;
  faceTextures: Record<ClarkExpression, THREE.CanvasTexture>;
  currentExpression: ClarkExpression;
  /** Independent 3D sunglasses attached to head */
  headGlassesGroup: THREE.Group;
  headGlassesCrackMeshes: THREE.Mesh[];
  headGlassesFrameL: THREE.Mesh;
  headGlassesFrameR: THREE.Mesh;
  /** World-space detached sunglasses (added to root so they stay grounded independently when dropped) */
  worldGlassesGroup: THREE.Group;
  worldGlassesCrackMeshes: THREE.Mesh[];
  /** Shattered 3D lens & frame fragments when sunglasses are destroyed */
  shardsGroup: THREE.Group;
  shards: ClarkSunglassesShard[];
  shardsActiveTimer: number;
  lastGlassesState: ClarkGlassesState;
  /** Overhead carry socket for lifted arena objects */
  carryAnchor: THREE.Group;
}

export interface ClarkRigAnimState {
  mood: ClarkMood;
  glassesState: ClarkGlassesState;
  glassesAttached: boolean;
  expression: ClarkExpression;
  adjustGlassesTimer?: number;
  holdingObject?: boolean;
  holdingTwoHands?: boolean;
  droppedGlassesActive?: boolean;
  droppedGlassesPos?: THREE.Vector3;
  droppedGlassesRot?: THREE.Euler;
  triggerShatter?: boolean;
  activeSuperMove?: string | null;
  superMoveTimer?: number;
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

/**
 * Procedural low-res Academia Nexus Gold-Laurel Shield Emblem ("N") for Clark's red jacket chest.
 */
function createClarkEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Golden laurel wreath halo
  ctx.strokeStyle = CLARK_PALETTE.goldEmblem;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(32, 33, 25, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 33, 25, -0.15 * Math.PI, 0.32 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 33, 25, 0.68 * Math.PI, 1.15 * Math.PI);
  ctx.stroke();

  // Dark shield body
  ctx.fillStyle = '#181822';
  ctx.beginPath();
  ctx.moveTo(15, 11);
  ctx.lineTo(49, 11);
  ctx.lineTo(49, 36);
  ctx.lineTo(32, 54);
  ctx.lineTo(15, 36);
  ctx.closePath();
  ctx.fill();

  // Gold & white shield border
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Bold white 'N'
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 32, 31);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Generates crisp PS1 Low-Poly face textures for all 13 of Clark Kenny's facial expressions!
 * Recognizable Tom Welling / Smallville inspired handsome features: warm skin, sharp jawline,
 * expressive green eyes, strong brown eyebrows, and charismatic smile — ZERO baked-in sunglasses!
 */
function createClarkFaceTexture(expr: ClarkExpression): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  // Warm tanned skin base with angular PS1 shading planes
  ctx.fillStyle = CLARK_PALETTE.skinWarm;
  ctx.fillRect(0, 0, 96, 96);

  // Sculpted cheekbone & jawline shadow planes
  ctx.fillStyle = CLARK_PALETTE.skinShadow;
  ctx.fillRect(0, 0, 12, 96);
  ctx.fillRect(84, 0, 12, 96);
  ctx.fillRect(0, 82, 96, 14);
  // Subtle forehead hair shadow
  ctx.fillStyle = 'rgba(60, 32, 18, 0.16)';
  ctx.fillRect(8, 0, 80, 16);

  // Subtle nose bridge & tip shadow
  ctx.fillStyle = '#bd835d';
  ctx.fillRect(45, 39, 6, 16);
  ctx.fillStyle = '#a46b48';
  ctx.fillRect(43, 53, 10, 4);

  const isSerious = expr === 'serious' || expr === 'focused' || expr === 'angry' || expr === 'annoyed';
  const isWink = expr === 'wink';
  const isPain = expr === 'pain' || expr === 'defeat';
  const isLaugh = expr === 'laugh' || expr === 'victory';
  const isSurprise = expr === 'surprise';

  // --- GREEN EYES (Smallville Clark signature!) ---
  const drawEye = (ex: number, isRight: boolean) => {
    if ((isWink && isRight) || isPain) {
      // Closed happy wink or wincing pain eye
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      if (isPain) {
        ctx.moveTo(ex - 7, 36);
        ctx.lineTo(ex + 6, 40);
        ctx.lineTo(ex - 7, 44);
      } else {
        ctx.moveTo(ex - 7, 41);
        ctx.quadraticCurveTo(ex, 36, ex + 7, 41);
      }
      ctx.stroke();
      return;
    }

    const eyeH = isSurprise ? 11 : isSerious ? 7.5 : 8.8;
    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ex - 8, 36, 16, eyeH);

    // Rich green iris
    ctx.fillStyle = CLARK_PALETTE.eyeGreen;
    ctx.fillRect(ex - 4, 37, 8, Math.max(5.5, eyeH - 2));

    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ex - 2, 38.5, 4, Math.max(3.5, eyeH - 4.5));

    // Bright eye highlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex - 3.5, 37.5, 2.5, 2.5);

    // Thick upper lash line
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(ex - 9, 34.5, 18, 2.8);
  };

  drawEye(30, false);
  drawEye(66, true);

  // --- STRONG MASCULINE BROWN EYEBROWS ---
  ctx.strokeStyle = '#3b2214';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'square';
  ctx.beginPath();
  if (expr === 'angry' || expr === 'serious' || expr === 'focused') {
    ctx.moveTo(19, 28);
    ctx.lineTo(39, 32);
    ctx.moveTo(77, 28);
    ctx.lineTo(57, 32);
  } else if (expr === 'annoyed') {
    ctx.moveTo(20, 30);
    ctx.lineTo(39, 32);
    ctx.moveTo(76, 27);
    ctx.lineTo(57, 31);
  } else if (isSurprise) {
    ctx.moveTo(20, 26);
    ctx.quadraticCurveTo(30, 21, 39, 26);
    ctx.moveTo(57, 26);
    ctx.quadraticCurveTo(66, 21, 76, 26);
  } else if (expr === 'smirk' || expr === 'confident') {
    ctx.moveTo(20, 29);
    ctx.lineTo(39, 28);
    ctx.moveTo(57, 29);
    ctx.lineTo(76, 26);
  } else {
    // Charming relaxed brow
    ctx.moveTo(20, 28);
    ctx.lineTo(39, 29);
    ctx.moveTo(57, 29);
    ctx.lineTo(76, 28);
  }
  ctx.stroke();

  // --- MOUTH / CHARISMATIC SMILE OR SERIOUS JAW ---
  ctx.strokeStyle = '#261410';
  ctx.lineWidth = 2.6;
  if (expr === 'charming_smile' || expr === 'wink' || expr === 'confident') {
    // Bright charismatic toothy grin!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(32, 65);
    ctx.quadraticCurveTo(48, 76, 65, 64);
    ctx.quadraticCurveTo(48, 67, 32, 65);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'smirk') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(35, 68);
    ctx.quadraticCurveTo(54, 71, 66, 62);
    ctx.quadraticCurveTo(52, 66, 35, 68);
    ctx.fill();
    ctx.stroke();
  } else if (isLaugh) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(30, 63);
    ctx.lineTo(66, 63);
    ctx.quadraticCurveTo(48, 82, 30, 63);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(34, 64, 28, 4.5);
  } else if (expr === 'angry') {
    // Gritted teeth fury
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(34, 65, 28, 8);
    ctx.strokeRect(34, 65, 28, 8);
    ctx.beginPath();
    ctx.moveTo(34, 69);
    ctx.lineTo(62, 69);
    ctx.stroke();
  } else if (isSurprise || isPain) {
    ctx.fillStyle = '#6b1c1c';
    ctx.beginPath();
    ctx.ellipse(48, 70, 8, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Focused / Serious / Annoyed firm line
    ctx.beginPath();
    ctx.moveTo(36, 68);
    ctx.lineTo(60, 67);
    ctx.stroke();
  }

  // Slight battle scrape on serious/angry/pain
  if (expr === 'pain' || expr === 'defeat' || expr === 'angry') {
    ctx.fillStyle = 'rgba(185, 28, 28, 0.55)';
    ctx.fillRect(20, 50, 7, 3);
    ctx.fillRect(22, 53, 3, 6);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Builds an independent 3D stylish angular black sunglasses assembly (used on Clark's head AND as the detached world physics object!).
 */
function buildSunglasses3DModel(): {
  group: THREE.Group;
  frameL: THREE.Mesh;
  frameR: THREE.Mesh;
  crackMeshes: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const frameMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: CLARK_PALETTE.black,
      roughness: 0.35,
      metalness: 0.45,
      flatShading: true,
    }),
  );
  const lensMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: CLARK_PALETTE.lensDark,
      roughness: 0.14,
      metalness: 0.78,
      emissive: '#1e293b',
      emissiveIntensity: 0.18,
      flatShading: true,
    }),
  );
  const crackMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });

  // Upper brow bar & bridge
  const browBar = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.018, 0.024), frameMat);
  browBar.position.set(0, 0.028, 0.004);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.024), frameMat);
  bridge.position.set(0, 0.014, 0.006);
  group.add(browBar, bridge);

  // Left & Right angular lens frames + dark lenses
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.068, 0.022), frameMat);
  frameL.position.set(-0.064, 0.0, 0.0);
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.052, 0.026), lensMat);
  lensL.position.set(0, 0, 0.002);
  frameL.add(lensL);

  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.068, 0.022), frameMat);
  frameR.position.set(0.064, 0.0, 0.0);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.052, 0.026), lensMat);
  lensR.position.set(0, 0, 0.002);
  frameR.add(lensR);

  // Temple arms reaching back along Clark's ears
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.17), frameMat);
  armL.position.set(-0.122, 0.018, -0.082);
  const armR = armL.clone();
  armR.position.x = 0.122;

  group.add(frameL, frameR, armL, armR);

  // Crack meshes (hidden until State 3: cracked!)
  const crackMeshes: THREE.Mesh[] = [];
  const crackCoords: [number, number, number, number][] = [
    [-0.066, 0.004, 0.017, 0.65],
    [-0.058, -0.005, 0.017, -0.55],
    [0.062, 0.006, 0.017, -0.45],
    [0.068, -0.006, 0.017, 0.72],
  ];
  for (const [cx, cy, cz, rz] of crackCoords) {
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.007, 0.004), crackMat);
    crack.position.set(cx, cy, cz);
    crack.rotation.z = rz;
    crack.visible = false;
    group.add(crack);
    crackMeshes.push(crack);
  }

  return { group, frameL, frameR, crackMeshes };
}

/**
 * Builds the official PS1 Low-Poly 3D Articulated Character Rig for Clark Kenny (1.90 m exact height).
 */
export function buildClarkKennyRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'ClarkKenny_Root';

  const texturesToDispose: THREE.Texture[] = [];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  // All 13 facial expression textures pre-baked for instant zero-lag swaps
  const allExpressions: ClarkExpression[] = [
    'charming_smile',
    'smirk',
    'wink',
    'laugh',
    'confident',
    'surprise',
    'pain',
    'annoyed',
    'angry',
    'focused',
    'serious',
    'victory',
    'defeat',
  ];
  const faceTextures = {} as Record<ClarkExpression, THREE.CanvasTexture>;
  for (const e of allExpressions) {
    const t = createClarkFaceTexture(e);
    faceTextures[e] = t;
    texturesToDispose.push(t);
  }
  const emblemTex = createClarkEmblemTexture();
  texturesToDispose.push(emblemTex);

  const skinMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.skinWarm, roughness: 0.76, metalness: 0.02, flatShading: true }),
  );
  const faceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: faceTextures.charming_smile,
      roughness: 0.72,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const hairMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.hairBrown, roughness: 0.85, metalness: 0.04, flatShading: true }),
  );
  const hairHiMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.hairHighlight, roughness: 0.82, metalness: 0.04, flatShading: true }),
  );
  const redJacketMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.redMain, roughness: 0.74, metalness: 0.08, flatShading: true }),
  );
  const redDarkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.redDark, roughness: 0.8, metalness: 0.06, flatShading: true }),
  );
  const whiteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.white, roughness: 0.72, metalness: 0.05, flatShading: true }),
  );
  const blackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.black, roughness: 0.68, metalness: 0.14, flatShading: true }),
  );
  const silverMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: CLARK_PALETTE.chainSilver, roughness: 0.28, metalness: 0.85, flatShading: true }),
  );
  const emblemMat = new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true });

  bodyMaterials.push(skinMat, faceMat, hairMat, hairHiMat, redJacketMat, redDarkMat, whiteMat, blackMat, silverMat);

  // Height normalization: 1.90 m exact athletic human proportions!
  const hScale = 1.9 / 1.76; // ~1.0795
  const basePelvisY = 0.96 * hScale;

  // --- CONTACT SHADOW ---
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.74, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // --- PHYSICAL PRESSURE AURA RING & SHIELD ---
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.88, 18),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || '#C51B2D',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, 1),
    new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.08;
  shieldDome.visible = false;
  root.add(shieldDome);

  // --- PELVIS & BELT ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.19 * hScale, 0.24), redJacketMat);
  hipMesh.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.385, 0.055 * hScale, 0.255), blackMat);
  belt.position.y = 0.075 * hScale;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.058 * hScale, 0.03), silverMat);
  buckle.position.set(0, 0.075 * hScale, 0.132);
  pelvis.add(hipMesh, belt, buckle);

  // --- TORSO: FITTED WHITE TEE + OPEN RED NEXUS JACKET + SILVER DOG-TAG CHAIN ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.1 * hScale, 0);
  pelvis.add(torso);

  // Athletic tapered chest (fitted white shirt)
  const teeCore = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.48 * hScale, 0.24), whiteMat);
  teeCore.position.set(0, 0.24 * hScale, 0.008);
  teeCore.castShadow = true;
  // Sculpted pectoral chest plane
  const pecChest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.19 * hScale, 0.06), whiteMat);
  pecChest.position.set(0, 0.34 * hScale, 0.118);
  torso.add(teeCore, pecChest);

  // Silver neck chain & metallic dog-tag resting on the white tee!
  const chainLoop = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.009, 5, 12), silverMat);
  chainLoop.rotation.x = Math.PI / 2 + 0.32;
  chainLoop.position.set(0, 0.45 * hScale, 0.085);
  const dogTag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.056, 0.01), silverMat);
  dogTag.position.set(0, 0.36 * hScale, 0.152);
  torso.add(chainLoop, dogTag);

  // Open Red Jacket panels (left & right front flaps + full back panel + popped collar!)
  const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.51 * hScale, 0.11), redJacketMat);
  jacketBack.position.set(0, 0.25 * hScale, -0.09);
  jacketBack.castShadow = true;

  const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.5 * hScale, 0.265), redJacketMat);
  flapL.position.set(-0.165, 0.245 * hScale, 0.015);
  flapL.castShadow = true;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48 * hScale, 0.04), redDarkMat);
  lapelL.position.set(-0.085, 0.25 * hScale, 0.145);

  const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.5 * hScale, 0.265), redJacketMat);
  flapR.position.set(0.165, 0.245 * hScale, 0.015);
  flapR.castShadow = true;
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48 * hScale, 0.04), redDarkMat);
  lapelR.position.set(0.085, 0.25 * hScale, 0.145);

  // Popped athletic red collar with white top trim
  const collarBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11 * hScale, 0.055), redDarkMat);
  collarBack.position.set(0, 0.53 * hScale, -0.105);
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1 * hScale, 0.18), redJacketMat);
  collarL.position.set(-0.14, 0.525 * hScale, -0.02);
  collarL.rotation.z = 0.22;
  const collarR = collarL.clone();
  collarR.position.x = 0.14;
  collarR.rotation.z = -0.22;
  const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.018 * hScale, 0.062), whiteMat);
  collarTrim.position.set(0, 0.58 * hScale, -0.105);

  // Gold-Laurel Academia Nexus Shield Emblem on Left Chest!
  const chestBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.105), emblemMat);
  chestBadge.position.set(0.155, 0.365 * hScale, 0.154);

  torso.add(jacketBack, flapL, lapelL, flapR, lapelR, collarBack, collarL, collarR, collarTrim, chestBadge);

  // Overhead carry anchor socket for lifted arena objects (Arsenal do Ambiente)
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.96 * hScale, 0.1);
  torso.add(carryAnchor);

  // --- NECK & SCULPTED HEAD ---
  const neck = new THREE.Group();
  neck.position.set(0, 0.51 * hScale, 0.01);
  torso.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.1 * hScale, 7), skinMat);
  neckCyl.position.y = 0.04 * hScale;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.position.set(0, 0.11 * hScale, 0.01);
  neck.add(head);

  // Strong jawline angular PS1 head box (+Z uses dynamic expression faceMat!)
  const headGeo = new THREE.BoxGeometry(0.225, 0.255, 0.23);
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(headGeo, headMats);
  headMesh.position.y = 0.105;
  headMesh.castShadow = true;

  // Sculpted angular chin & ears
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.065, 0.18), skinMat);
  jawMesh.position.set(0, -0.005, 0.018);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.062, 0.042), skinMat);
  earL.position.set(-0.118, 0.095, 0.0);
  const earR = earL.clone();
  earR.position.x = 0.118;
  head.add(headMesh, jawMesh, earL, earR);

  // --- VOLUMINOUS WAVY BROWN HAIR (Smallville Clark Kent style!) ---
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.11, 0);
  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.115, 0.265), hairMat);
  hairCrown.position.set(0, 0.12, -0.012);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.21, 0.095), hairMat);
  hairBack.position.set(0, 0.015, -0.118);
  const hairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.155, 0.165), hairMat);
  hairSideL.position.set(-0.125, 0.055, -0.03);
  const hairSideR = hairSideL.clone();
  hairSideR.position.x = 0.125;
  hairGroup.add(hairCrown, hairBack, hairSideL, hairSideR);

  // Layered angular wavy brown hair locks sweeping across forehead & sides
  const lockSpecs: [number, number, number, number, number, number, number, boolean][] = [
    [-0.075, 0.165, 0.105, 0.085, 0.065, 0.11, 0.24, true],
    [0.01, 0.178, 0.112, 0.095, 0.07, 0.12, -0.15, false],
    [0.085, 0.158, 0.1, 0.085, 0.065, 0.11, -0.32, true],
    [-0.132, 0.125, 0.04, 0.06, 0.08, 0.11, 0.35, false],
    [0.132, 0.125, 0.04, 0.06, 0.08, 0.11, -0.35, true],
    [-0.09, 0.155, -0.09, 0.08, 0.085, 0.1, 0.2, false],
    [0.09, 0.155, -0.09, 0.08, 0.085, 0.1, -0.2, true],
    [0.0, 0.195, 0.01, 0.14, 0.065, 0.16, 0.08, true],
  ];
  for (const [lx, ly, lz, sx, sy, sz, rz, hi] of lockSpecs) {
    const lock = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), hi ? hairHiMat : hairMat);
    lock.position.set(lx, ly, lz);
    lock.rotation.set(0.18, rz * 0.6, rz);
    hairGroup.add(lock);
  }
  head.add(hairGroup);

  // --- INDEPENDENT 3D SUNGLASSES ON CLARK'S FACE ---
  const headShades = buildSunglasses3DModel();
  headShades.group.position.set(0, 0.126, 0.126);
  head.add(headShades.group);

  // --- DETACHED WORLD-SPACE SUNGLASSES (when dropped on arena floor!) ---
  const worldShades = buildSunglasses3DModel();
  worldShades.group.visible = false;
  root.add(worldShades.group);

  // --- 3D SUNGLASSES SHATTER SHARDS (State 5: Destroyed!) ---
  const shardsGroup = new THREE.Group();
  shardsGroup.visible = false;
  root.add(shardsGroup);
  const shardLensMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.15,
    metalness: 0.85,
    flatShading: true,
  });
  const shardFrameMat = new THREE.MeshStandardMaterial({
    color: CLARK_PALETTE.black,
    roughness: 0.4,
    metalness: 0.4,
    flatShading: true,
  });
  const shards: ClarkSunglassesShard[] = [];
  for (let i = 0; i < 12; i++) {
    const isFrame = i % 3 === 0;
    const mesh = new THREE.Mesh(
      isFrame ? new THREE.BoxGeometry(0.055, 0.016, 0.014) : new THREE.OctahedronGeometry(0.024, 0),
      isFrame ? shardFrameMat : shardLensMat,
    );
    shardsGroup.add(mesh);
    shards.push({
      mesh,
      vel: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
      active: false,
    });
  }

  // --- BROAD ATHLETIC ARMS (Rolled Red Sleeves w/ White Stripes + Muscular Forearms + Black Wristbands) ---
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.295, 0.44 * hScale, 0);
    torso.add(shoulder);

    // Broad red shoulder cap + upper sleeve with bold white stripe
    const deltoid = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.15 * hScale, 0.155), redJacketMat);
    deltoid.position.y = -0.04 * hScale;
    deltoid.castShadow = true;
    const upperSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.22 * hScale, 0.135), redJacketMat);
    upperSleeve.position.y = -0.17 * hScale;
    upperSleeve.castShadow = true;
    const sleeveStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.25 * hScale, 0.048), whiteMat);
    sleeveStripe.position.set(side * 0.068, -0.14 * hScale, 0);
    // Rolled cuff at elbow
    const rolledCuff = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.055 * hScale, 0.145), redDarkMat);
    rolledCuff.position.y = -0.275 * hScale;
    shoulder.add(deltoid, upperSleeve, sleeveStripe, rolledCuff);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3 * hScale, 0);
    shoulder.add(elbow);

    // Muscular bare forearm + black wristband + solid fist
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.245 * hScale, 0.112), skinMat);
    forearm.position.y = -0.125 * hScale;
    forearm.castShadow = true;
    const wristBand = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.055 * hScale, 0.12), blackMat);
    wristBand.position.y = -0.225 * hScale;
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.102, 0.108), skinMat);
    fist.position.y = -0.295 * hScale;
    fist.castShadow = true;
    elbow.add(forearm, wristBand, fist);

    return { shoulder, elbow, hand: fist };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- ATHLETIC LEGS (Red Cargo Pants w/ White Side Stripes + Chunky Red/Black/White Sneakers) ---
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, -0.06 * hScale, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.42 * hScale, 0.175), redJacketMat);
    thigh.position.y = -0.21 * hScale;
    thigh.castShadow = true;
    const thighStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.41 * hScale, 0.05), whiteMat);
    thighStripe.position.set(side * 0.084, -0.21 * hScale, 0);
    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14 * hScale, 0.12), redDarkMat);
    cargoPocket.position.set(side * 0.09, -0.25 * hScale, 0.02);
    hip.add(thigh, thighStripe, cargoPocket);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43 * hScale, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.39 * hScale, 0.16), redJacketMat);
    shin.position.y = -0.195 * hScale;
    shin.castShadow = true;
    const shinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38 * hScale, 0.044), whiteMat);
    shinStripe.position.set(side * 0.074, -0.195 * hScale, 0);

    // Chunky low-poly red/white/black sneakers!
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.425 * hScale, 0.045);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.055 * hScale, 0.285), whiteMat);
    sole.position.y = -0.02 * hScale;
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.088 * hScale, 0.25), redJacketMat);
    shoeUpper.position.set(0, 0.038 * hScale, -0.008);
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.065 * hScale, 0.09), whiteMat);
    toeCap.position.set(0, 0.028 * hScale, 0.095);
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.07 * hScale, 0.1), blackMat);
    laces.position.set(0, 0.056 * hScale, 0.035);
    shoeGroup.add(sole, shoeUpper, toeCap, laces);

    knee.add(shin, shinStripe, shoeGroup);
    return { hip, knee, foot: shoeGroup };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const clarkRig: ClarkSpecialRig = {
    faceMat,
    faceTextures,
    currentExpression: 'charming_smile',
    headGlassesGroup: headShades.group,
    headGlassesCrackMeshes: headShades.crackMeshes,
    headGlassesFrameL: headShades.frameL,
    headGlassesFrameR: headShades.frameR,
    worldGlassesGroup: worldShades.group,
    worldGlassesCrackMeshes: worldShades.crackMeshes,
    shardsGroup,
    shards,
    shardsActiveTimer: 0,
    lastGlassesState: 'intact',
    carryAnchor,
  };

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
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
    clarkRig,
    bodyMaterials,
    basePelvisY,
    height: 1.9,
    stance: 'brawler',
    texturesToDispose,
    dispose,
  };
}

/**
 * Triggers the 3D physical shatter burst of Clark's sunglasses into spinning lens & frame fragments!
 */
export function triggerClarkGlassesShatter(clarkRig: ClarkSpecialRig, originLocal?: THREE.Vector3): void {
  clarkRig.shardsGroup.visible = true;
  clarkRig.shardsActiveTimer = 2.6;
  const ox = originLocal?.x ?? 0;
  const oy = originLocal?.y ?? 1.72;
  const oz = originLocal?.z ?? 0.22;

  clarkRig.shards.forEach((s, i) => {
    const ang = (i / clarkRig.shards.length) * Math.PI * 2 + 0.3;
    const speed = 1.6 + (i % 4) * 0.65;
    s.mesh.position.set(ox + (Math.cos(ang) * 0.06), oy + (i % 3) * 0.02, oz);
    s.mesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    s.mesh.scale.setScalar(1.0);
    s.vel.set(Math.cos(ang) * speed, 1.8 + (i % 3) * 0.7, Math.sin(ang) * speed + 0.6);
    s.rotVel.set(7 + (i % 5) * 3, 9 + (i % 4) * 2.5, 6 + (i % 3) * 4);
    s.active = true;
  });
}

/**
 * Animates Clark Kenny's facial expressions, 5-state independent 3D sunglasses physics,
 * relaxed vs serious body language, sunglasses adjustment gesture, lifting/carrying,
 * and signature superstrength ability poses!
 */
export function animateClarkRig(
  rig: ArticulatedCharacterRig,
  clarkRig: ClarkSpecialRig,
  state: ClarkRigAnimState,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));

  // 1. Dynamic Facial Expression Swap
  if (clarkRig.currentExpression !== state.expression) {
    clarkRig.currentExpression = state.expression;
    clarkRig.faceMat.map = clarkRig.faceTextures[state.expression] || clarkRig.faceTextures.charming_smile;
    clarkRig.faceMat.needsUpdate = true;
  }

  // 2. Independent 3D Sunglasses State Rendering (States 1..5)
  const gState = state.glassesState;
  const attached = state.glassesAttached && gState !== 'dropped' && gState !== 'destroyed';
  clarkRig.headGlassesGroup.visible = attached;

  if (attached) {
    const isMisaligned = gState === 'misaligned';
    const isCracked = gState === 'cracked';
    const targetRotZ = isMisaligned ? 0.24 : isCracked ? -0.1 : 0;
    const targetPosY = isMisaligned ? 0.114 : 0.126;
    clarkRig.headGlassesGroup.rotation.z = damp(clarkRig.headGlassesGroup.rotation.z, targetRotZ, 12, safeDt);
    clarkRig.headGlassesGroup.position.y = damp(clarkRig.headGlassesGroup.position.y, targetPosY, 12, safeDt);

    // Subtle bent frame deformation when cracked
    clarkRig.headGlassesFrameL.rotation.z = isCracked ? 0.12 : 0;
    clarkRig.headGlassesFrameR.rotation.z = isCracked ? -0.16 : 0;
    for (const cm of clarkRig.headGlassesCrackMeshes) {
      cm.visible = isCracked;
    }
  }

  // Trigger shatter fragments once when transitioning to 'destroyed' or explicitly requested
  if (
    state.triggerShatter ||
    (gState === 'destroyed' && clarkRig.lastGlassesState !== 'destroyed')
  ) {
    triggerClarkGlassesShatter(clarkRig, new THREE.Vector3(0, 1.72 + airHeight, 0.22));
  }
  clarkRig.lastGlassesState = gState;

  // Detached World-Space Dropped Sunglasses (State 4: stays physically on the arena floor!)
  if (state.droppedGlassesActive && state.droppedGlassesPos && gState === 'dropped') {
    clarkRig.worldGlassesGroup.visible = true;
    // Convert world-space position into rig.root local space so it does NOT move with Clark!
    const invMatrix = rig.root.matrixWorld.clone().invert();
    const localPos = state.droppedGlassesPos.clone().applyMatrix4(invMatrix);
    clarkRig.worldGlassesGroup.position.copy(localPos);
    if (state.droppedGlassesRot) {
      clarkRig.worldGlassesGroup.rotation.set(
        state.droppedGlassesRot.x,
        state.droppedGlassesRot.y - rig.root.rotation.y,
        state.droppedGlassesRot.z,
      );
    }
    for (const cm of clarkRig.worldGlassesCrackMeshes) {
      cm.visible = false;
    }
  } else {
    clarkRig.worldGlassesGroup.visible = false;
  }

  // Update 3D Shatter Shards physics (gravity + floor bounce + spin)
  if (clarkRig.shardsActiveTimer > 0) {
    clarkRig.shardsActiveTimer -= safeDt;
    const fade = Math.min(1, clarkRig.shardsActiveTimer / 0.5);
    for (const s of clarkRig.shards) {
      if (!s.active) continue;
      s.vel.y -= 14.5 * safeDt;
      s.mesh.position.addScaledVector(s.vel, safeDt);
      if (s.mesh.position.y < 0.03) {
        s.mesh.position.y = 0.03;
        s.vel.y = Math.abs(s.vel.y) * 0.38;
        s.vel.x *= 0.72;
        s.vel.z *= 0.72;
      }
      s.mesh.rotation.x += s.rotVel.x * safeDt;
      s.mesh.rotation.y += s.rotVel.y * safeDt;
      s.mesh.rotation.z += s.rotVel.z * safeDt;
      s.mesh.scale.setScalar(Math.max(0.01, fade));
    }
    if (clarkRig.shardsActiveTimer <= 0) {
      clarkRig.shardsGroup.visible = false;
    }
  }

  // 3. Signature Body Language & Combat Poses Overlay
  const isSerious = state.mood === 'serious';

  // Idle posture contrast: Relaxed confident swagger vs Locked-in Serious brawler!
  if (clip === 'idle' && !state.holdingObject && !state.activeSuperMove) {
    if (!isSerious) {
      // Cool relaxed Smallville posture: slight cocky hip tilt, relaxed shoulders, subtle swagger
      const sway = Math.sin(elapsed * 2.1);
      rig.torso.rotation.y = damp(rig.torso.rotation.y, -0.18 + sway * 0.06, 8, safeDt);
      rig.torso.rotation.x = damp(rig.torso.rotation.x, -0.04, 8, safeDt);
      rig.head.rotation.y = damp(rig.head.rotation.y, 0.16 - sway * 0.04, 8, safeDt);
      rig.leftShoulder.rotation.set(0.18, 0, 0.24);
      rig.leftElbow.rotation.x = -0.42;
      rig.rightShoulder.rotation.set(0.14, 0, -0.22);
      rig.rightElbow.rotation.x = -0.35;
    } else {
      // Serious combat crouch: fists raised high, leaning forward, locked gaze
      rig.torso.rotation.x = damp(rig.torso.rotation.x, 0.14, 10, safeDt);
      rig.torso.rotation.y = damp(rig.torso.rotation.y, -0.24, 10, safeDt);
      rig.leftShoulder.rotation.set(-0.92, 0.22, 0.18);
      rig.leftElbow.rotation.x = -1.25;
      rig.rightShoulder.rotation.set(-0.78, -0.26, -0.18);
      rig.rightElbow.rotation.x = -1.35;
    }
  }

  // Adjusting sunglasses animation (Clark raises right hand smoothly to frame!)
  if ((state.adjustGlassesTimer ?? 0) > 0 && attached && clip === 'idle') {
    rig.rightShoulder.rotation.set(-1.32, -0.38, -0.12);
    rig.rightElbow.rotation.set(-1.72, 0.25, 0);
    rig.head.rotation.set(-0.08, -0.12, 0.05);
  }

  // Carrying lifted arena object overhead!
  if (state.holdingObject) {
    if (state.holdingTwoHands !== false) {
      rig.leftShoulder.rotation.set(-2.95, 0, 0.22);
      rig.leftElbow.rotation.x = -0.28;
      rig.rightShoulder.rotation.set(-2.95, 0, -0.22);
      rig.rightElbow.rotation.x = -0.28;
      rig.torso.rotation.x = -0.08;
    } else {
      rig.rightShoulder.rotation.set(-2.98, 0, -0.18);
      rig.rightElbow.rotation.x = -0.22;
    }
  }

  // Dedicated Choreography for Clark's 6 Signature Superstrength Abilities!
  const move = state.activeSuperMove;
  const mt = state.superMoveTimer ?? clipTime;
  if (move === 'colossalPunch') {
    // 1. Pull back -> 2. Twist torso -> 3. Explosive straight punch!
    if (mt < 0.24) {
      rig.torso.rotation.y = -0.82;
      rig.rightShoulder.rotation.set(0.35, -0.45, -0.55);
      rig.rightElbow.rotation.x = -1.15;
      rig.leftShoulder.rotation.set(-0.95, 0.25, 0.12);
    } else {
      rig.torso.rotation.y = 0.68;
      rig.torso.rotation.x = 0.24;
      rig.rightShoulder.rotation.set(-1.58, 0.08, -0.08);
      rig.rightElbow.rotation.x = -0.06;
      rig.leftShoulder.rotation.set(0.45, 0, 0.35);
    }
  } else if (move === 'seismicRupture') {
    // Raise both fists skyward -> violent crouch & double-fist floor slam!
    if (mt < 0.28) {
      rig.torso.rotation.x = -0.25;
      rig.leftShoulder.rotation.set(-2.85, 0, 0.28);
      rig.rightShoulder.rotation.set(-2.85, 0, -0.28);
      rig.leftElbow.rotation.x = -0.45;
      rig.rightElbow.rotation.x = -0.45;
    } else {
      rig.pelvis.position.y = rig.basePelvisY - 0.32 + airHeight;
      rig.torso.rotation.x = 0.78;
      rig.leftShoulder.rotation.set(-1.32, 0.22, 0.14);
      rig.rightShoulder.rotation.set(-1.32, -0.22, -0.14);
      rig.leftElbow.rotation.x = -0.14;
      rig.rightElbow.rotation.x = -0.14;
    }
  } else if (move === 'meteorUppercut') {
    // Skyward launching uppercut -> midair smash down!
    if (mt < 0.38) {
      rig.torso.rotation.y = 0.52;
      rig.torso.rotation.x = -0.22;
      rig.rightShoulder.rotation.set(-2.72, 0.12, -0.2);
      rig.rightElbow.rotation.x = -0.65;
    } else {
      rig.torso.rotation.x = 0.45;
      rig.leftShoulder.rotation.set(-1.65, 0.18, 0.15);
      rig.rightShoulder.rotation.set(-1.65, -0.18, -0.15);
    }
  } else if (move === 'supersonicImpact') {
    // Wide arms spread -> thunderous shockwave clap directly ahead!
    if (mt < 0.26) {
      rig.torso.rotation.x = -0.14;
      rig.leftShoulder.rotation.set(-1.45, 0, 1.28);
      rig.rightShoulder.rotation.set(-1.45, 0, -1.28);
      rig.leftElbow.rotation.x = -0.22;
      rig.rightElbow.rotation.x = -0.22;
    } else {
      rig.torso.rotation.x = 0.18;
      rig.leftShoulder.rotation.set(-1.48, -0.58, 0.08);
      rig.rightShoulder.rotation.set(-1.48, 0.58, -0.08);
      rig.leftElbow.rotation.x = -0.28;
      rig.rightElbow.rotation.x = -0.28;
    }
  } else if (move === 'absoluteImpact') {
    // Deep crouch -> soaring leap with fist cocked -> devastating meteoric fist dive into the floor!
    if (mt < 0.28) {
      rig.pelvis.position.y = rig.basePelvisY - 0.34 + airHeight;
      rig.torso.rotation.x = 0.45;
      rig.rightShoulder.rotation.set(0.45, -0.3, -0.45);
      rig.leftShoulder.rotation.set(-0.6, 0.2, 0.3);
    } else if (airHeight > 0.35) {
      rig.torso.rotation.x = 0.35;
      rig.rightShoulder.rotation.set(-2.55, 0, -0.25);
      rig.rightElbow.rotation.x = -0.55;
      rig.leftShoulder.rotation.set(0.35, 0, 0.45);
    } else {
      rig.pelvis.position.y = rig.basePelvisY - 0.38;
      rig.torso.rotation.x = 0.82;
      rig.rightShoulder.rotation.set(-1.25, -0.15, -0.12);
      rig.rightElbow.rotation.x = -0.08;
      rig.leftShoulder.rotation.set(0.55, 0, 0.42);
    }
  } else if (clip === 'victory') {
    // Extravagant charismatic victory flex & grin!
    rig.torso.rotation.y = Math.sin(elapsed * 2.5) * 0.18;
    rig.leftShoulder.rotation.set(-1.65, 0, 0.95);
    rig.leftElbow.rotation.x = -1.55;
    rig.rightShoulder.rotation.set(-1.65, 0, -0.95);
    rig.rightElbow.rotation.x = -1.55;
  }
}
