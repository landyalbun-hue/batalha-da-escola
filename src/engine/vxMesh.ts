import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import {
  DEFAULT_VX_SKIN,
  resolveVxSkin,
  VX_ELEMENT_COLORS,
  VX_PALETTE,
  VxElement,
  VxExpression,
  VxSkinId,
} from './vxSystem';

/**
 * ============================================================================
 * VX (JONATHAN) — 3D ANIME LOW-POLY ARTICULATED RIG (1.92 m)
 * - Athletic muscular 1.92m physique, broad shoulders, defined jaw
 * - Bright blue eyes + 6 animated facial expressions
 * - Maike-inspired voluminous messy black hair with bold crimson-red front/side streaks
 * - 2 Purely Cosmetic Skins: 'uniforme_branco' (open white/gold Nexus jacket) & 'regata' (black tank)
 * - Dynamic elemental hand effects (Fire flames, Water swirls, Earth stone gauntlet, Air rings)
 * ============================================================================
 */

export interface VxSpecialRig {
  skinId: VxSkinId;
  faceMat: THREE.MeshStandardMaterial;
  faceTextures: Record<VxExpression, THREE.CanvasTexture>;
  currentExpression: VxExpression;
  /** Toggleable jacket parts for Skin 01 vs Skin 02 */
  jacketTorsoGroup: THREE.Group;
  jacketLeftUpper: THREE.Group;
  jacketLeftLower: THREE.Group;
  jacketRightUpper: THREE.Group;
  jacketRightLower: THREE.Group;
  bareLeftUpper: THREE.Group;
  bareLeftLower: THREE.Group;
  bareRightUpper: THREE.Group;
  bareRightLower: THREE.Group;
  /** Dynamic front hair strands for subtle wind motion */
  frontHairGroup: THREE.Group;
  /** Elemental hand/forearm visual overlays (Fire, Water, Earth gauntlet, Air) */
  rightFireWrap: THREE.Group;
  rightEarthGauntlet: THREE.Group;
  waterSwirlGroup: THREE.Group;
  airRingGroup: THREE.Group;
  earthWallMesh: THREE.Group;
  activeElement: VxElement | null;
  activeMoveName: string | null;
  earthWallTimer: number;
  applySkin: (skinId: VxSkinId) => void;
  setExpression: (expr: VxExpression) => void;
}

export interface VxAnimState {
  expression?: VxExpression;
  activeElement?: VxElement | null;
  activeMoveName?: string | null;
  earthWallActive?: boolean;
  skinId?: VxSkinId;
}

function createVxEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Dark gold-rimmed Academia Nexus shield
  ctx.fillStyle = '#11131a';
  ctx.beginPath();
  ctx.moveTo(14, 10);
  ctx.lineTo(50, 10);
  ctx.lineTo(50, 36);
  ctx.lineTo(32, 54);
  ctx.lineTo(14, 36);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = VX_PALETTE.goldTrim;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#f8df7a';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 32, 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Generates crisp 96x96 anime face textures for all 6 VX facial expressions
 * while strictly preserving VX's bright blue eyes, black brows, and jaw identity.
 */
function createVxFaceTexture(expr: VxExpression): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  // Base warm skin + defined anime jawline contour
  ctx.fillStyle = VX_PALETTE.skin;
  ctx.fillRect(0, 0, 96, 96);

  ctx.fillStyle = VX_PALETTE.skinShadow;
  ctx.fillRect(0, 0, 11, 96);
  ctx.fillRect(85, 0, 11, 96);
  ctx.fillRect(0, 84, 96, 12);

  // Forehead hair shadow
  ctx.fillStyle = 'rgba(20, 16, 28, 0.18)';
  ctx.fillRect(8, 0, 80, 15);

  // Defined anime nose ridge
  ctx.fillStyle = '#bd8762';
  ctx.fillRect(46, 40, 4, 15);
  ctx.fillStyle = '#9f6a47';
  ctx.fillRect(44, 54, 8, 3);

  const isAngry = expr === 'irritada';
  const isDet = expr === 'determinada';
  const isSurp = expr === 'surpresa';
  const isProv = expr === 'provocadora';
  const isConf = expr === 'confiante';

  // --- BRIGHT BLUE ANIME EYES ---
  const drawEye = (cx: number, isRight: boolean) => {
    const eyeH = isSurp ? 14 : isAngry || isDet ? 9 : isConf || isProv ? 10 : 11;
    const eyeY = isSurp ? 35 : 37;

    // Upper thick dark lash line
    ctx.fillStyle = '#111218';
    ctx.fillRect(cx - 10, eyeY - 2, 20, 3);

    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 9, eyeY + 1, 18, eyeH);

    // Bright blue iris
    const irisW = isSurp ? 9 : 11;
    const irisH = Math.max(7, eyeH - 1);
    ctx.fillStyle = '#0c4a9e';
    ctx.fillRect(cx - Math.floor(irisW / 2), eyeY + 1, irisW, irisH);

    ctx.fillStyle = VX_PALETTE.eyeBlue;
    ctx.fillRect(cx - Math.floor(irisW / 2) + 1, eyeY + 2, irisW - 2, irisH - 2);

    // Lower bright cyan glow inside iris
    ctx.fillStyle = VX_PALETTE.eyeCyan;
    ctx.fillRect(cx - 3, eyeY + irisH - 3, 6, 3);

    // Pupil
    ctx.fillStyle = '#09111f';
    ctx.fillRect(cx - 2, eyeY + Math.floor(irisH * 0.35), 4, 4);

    // Crisp anime catchlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + (isRight ? -4 : 2), eyeY + 2, 3, 3);

    // Subtle lower lid
    ctx.fillStyle = '#7c4f35';
    ctx.fillRect(cx - 7, eyeY + eyeH + 1, 14, 1);
  };

  drawEye(30, false);
  drawEye(66, true);

  // --- SHARP BLACK EYEBROWS ---
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = 4;
  ctx.lineCap = 'square';

  const drawBrow = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  if (isAngry) {
    drawBrow(17, 25, 41, 33);
    drawBrow(79, 25, 55, 33);
  } else if (isDet) {
    drawBrow(18, 28, 41, 32);
    drawBrow(78, 28, 55, 32);
  } else if (isSurp) {
    drawBrow(18, 23, 40, 21);
    drawBrow(78, 23, 56, 21);
  } else if (isProv) {
    // One eyebrow cocked up provocatively!
    drawBrow(18, 29, 41, 31);
    drawBrow(79, 24, 56, 28);
  } else if (isConf) {
    drawBrow(18, 29, 41, 30);
    drawBrow(78, 27, 55, 30);
  } else {
    // neutra
    drawBrow(19, 29, 41, 29);
    drawBrow(77, 29, 55, 29);
  }

  // --- EXPRESSIVE MOUTH ---
  ctx.strokeStyle = '#6b3626';
  ctx.lineWidth = 2.6;
  if (isAngry) {
    // Intense shouting / gritted battle teeth
    ctx.fillStyle = '#47151b';
    ctx.fillRect(34, 65, 28, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 66, 24, 4);
    ctx.fillRect(37, 73, 22, 3);
    ctx.strokeStyle = '#2c0d10';
    ctx.strokeRect(34, 65, 28, 12);
  } else if (isSurp) {
    ctx.fillStyle = '#571d22';
    ctx.beginPath();
    ctx.ellipse(48, 70, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(43, 66, 10, 2);
  } else if (isProv) {
    // Cocky swagger grin ("marra")
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(35, 69);
    ctx.quadraticCurveTo(50, 76, 65, 64);
    ctx.quadraticCurveTo(51, 70, 35, 69);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(35, 69);
    ctx.quadraticCurveTo(50, 76, 65, 64);
    ctx.stroke();
  } else if (isConf) {
    // Signature confident half-smirk
    ctx.beginPath();
    ctx.moveTo(37, 69);
    ctx.quadraticCurveTo(50, 72, 62, 65);
    ctx.stroke();
  } else if (isDet) {
    // Firm focused line
    ctx.beginPath();
    ctx.moveTo(37, 69);
    ctx.lineTo(59, 68);
    ctx.stroke();
  } else {
    // Neutra composed mouth
    ctx.beginPath();
    ctx.moveTo(39, 69);
    ctx.quadraticCurveTo(48, 71, 57, 69);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Helper to create a sculpted tapered layered hair strand (NO primitive cones!).
 */
function createHairLock(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d, 1, 2, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -h * 0.25) {
      // Taper lower tip naturally into an anime strand point
      pos.setX(i, pos.getX(i) * 0.32);
      pos.setZ(i, pos.getZ(i) * 0.45 + d * 0.14);
    } else if (y > h * 0.25) {
      pos.setX(i, pos.getX(i) * 0.85);
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds VX's Maike-inspired voluminous messy black hair with bold crimson-red front & side streaks.
 */
function buildVxHair(
  blackMat: THREE.Material,
  redMat: THREE.Material,
  redBrightMat: THREE.Material,
): { hairRoot: THREE.Group; frontHairGroup: THREE.Group } {
  const hairRoot = new THREE.Group();
  const frontHairGroup = new THREE.Group();

  // Voluminous sculpted crown base
  const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.12, 0.29), blackMat);
  crownBase.position.set(0, 0.115, -0.015);
  hairRoot.add(crownBase);

  const upperVolume = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.085, 0.27), blackMat);
  upperVolume.position.set(0.005, 0.165, -0.03);
  upperVolume.rotation.set(-0.08, 0.04, -0.04);
  hairRoot.add(upperVolume);

  // Back layered volume (messy irregular locks down to nape)
  const backMass = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.22, 0.11), blackMat);
  backMass.position.set(0, 0.01, -0.125);
  hairRoot.add(backMass);

  const backLocks: Array<[number, number, number, number, number, number, boolean]> = [
    [-0.1, -0.04, -0.155, 0.24, 0.14, 0.18, false],
    [-0.04, -0.06, -0.165, 0.22, 0.04, 0.05, false],
    [0.03, -0.055, -0.165, 0.26, -0.05, -0.08, false],
    [0.1, -0.035, -0.155, 0.24, -0.15, -0.18, false],
    [-0.07, 0.175, -0.115, -0.45, 0.1, 0.26, false],
    [0.01, 0.195, -0.105, -0.42, 0, -0.05, false],
    [0.08, 0.18, -0.11, -0.46, -0.12, -0.24, true],
  ];
  for (const [x, y, z, rx, ry, rz, isRed] of backLocks) {
    const lock = createHairLock(0.068, 0.17, 0.052, isRed ? redMat : blackMat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    hairRoot.add(lock);
  }

  // Swept messy crown tufts (Maike-style dynamic silhouette, layered flat-shaded strands)
  const crownStrands: Array<[number, number, number, number, number, number, number, boolean]> = [
    [-0.11, 0.18, 0.02, -0.35, 0.2, 0.58, 0.16, false],
    [-0.05, 0.205, 0.01, -0.25, 0.08, 0.24, 0.17, false],
    [0.03, 0.21, 0.015, -0.28, -0.1, -0.22, 0.18, true],
    [0.1, 0.185, 0.025, -0.34, -0.22, -0.52, 0.16, false],
    [0.07, 0.19, 0.07, -0.42, -0.18, -0.38, 0.15, true],
    [-0.09, 0.165, -0.06, -0.5, 0.25, 0.48, 0.17, false],
    [0.11, 0.165, -0.055, -0.52, -0.25, -0.48, 0.17, false],
  ];
  for (const [x, y, z, rx, ry, rz, len, isRed] of crownStrands) {
    const strand = createHairLock(0.062, len, 0.048, isRed ? redMat : blackMat);
    strand.position.set(x, y, z);
    strand.rotation.set(rx, ry, rz);
    hairRoot.add(strand);
  }

  // Side framing locks (black with signature crimson-red streaks framing temples/cheeks)
  const sideLocks: Array<[number, number, number, number, number, number, THREE.Material]> = [
    [-0.142, 0.02, 0.03, 0.08, 0.12, 0.12, blackMat],
    [-0.148, 0.045, -0.04, 0.14, 0.15, 0.18, blackMat],
    [-0.136, 0.015, 0.065, 0.06, 0.18, 0.14, redMat],
    [0.142, 0.02, 0.03, 0.08, -0.12, -0.12, blackMat],
    [0.148, 0.045, -0.04, 0.14, -0.15, -0.18, blackMat],
    [0.136, 0.02, 0.065, 0.08, -0.18, -0.16, redBrightMat],
  ];
  for (const [x, y, z, rx, ry, rz, mat] of sideLocks) {
    const lock = createHairLock(0.052, 0.19, 0.056, mat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    hairRoot.add(lock);
  }

  // Irregular messy forehead bangs with prominent red front streaks (animated subtly by wind)
  const bangSpecs: Array<[number, number, number, number, number, number, number, THREE.Material]> = [
    [-0.095, 0.08, 0.128, -0.22, 0.12, 0.22, 0.14, blackMat],
    [-0.042, 0.072, 0.138, -0.18, 0.06, 0.1, 0.16, blackMat],
    [0.012, 0.075, 0.142, -0.16, -0.05, -0.08, 0.155, redBrightMat],
    [0.058, 0.072, 0.138, -0.2, -0.14, -0.18, 0.165, redMat],
    [0.102, 0.082, 0.125, -0.24, -0.2, -0.28, 0.135, blackMat],
    [-0.014, 0.095, 0.136, -0.26, 0.03, 0.04, 0.13, blackMat],
  ];
  for (const [x, y, z, rx, ry, rz, len, mat] of bangSpecs) {
    const bang = createHairLock(0.048, len, 0.034, mat);
    bang.position.set(x, y, z);
    bang.rotation.set(rx, ry, rz);
    frontHairGroup.add(bang);
  }
  hairRoot.add(frontHairGroup);

  return { hairRoot, frontHairGroup };
}

export function buildVxRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
  initialSkinId?: string,
): ArticulatedCharacterRig {
  const resolvedSkin = resolveVxSkin(initialSkinId ?? DEFAULT_VX_SKIN);
  const root = new THREE.Group();
  const hScale = 1.92 / 1.76; // Exact 1.92 m tall muscular build!
  const sW = 1.15;
  const bulk = 1.1;

  const texturesToDispose: THREE.Texture[] = [];
  const emblemTex = createVxEmblemTexture();
  texturesToDispose.push(emblemTex);

  const faceTextures: Record<VxExpression, THREE.CanvasTexture> = {
    neutra: createVxFaceTexture('neutra'),
    confiante: createVxFaceTexture('confiante'),
    provocadora: createVxFaceTexture('provocadora'),
    irritada: createVxFaceTexture('irritada'),
    surpresa: createVxFaceTexture('surpresa'),
    determinada: createVxFaceTexture('determinada'),
  };
  (Object.values(faceTextures) as THREE.CanvasTexture[]).forEach((t) =>
    texturesToDispose.push(t),
  );

  // Materials
  const skinMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.skin,
      roughness: 0.72,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const faceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: faceTextures.confiante,
      roughness: 0.68,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const hairBlackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.hairBlack,
      roughness: 0.74,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const hairRedMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.hairRed,
      roughness: 0.6,
      metalness: 0.1,
      emissive: '#3d0508',
      emissiveIntensity: 0.3,
      flatShading: true,
    }),
  );
  const hairRedBrightMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.hairRedBright,
      roughness: 0.56,
      metalness: 0.1,
      emissive: '#59080e',
      emissiveIntensity: 0.35,
      flatShading: true,
    }),
  );
  const jacketWhiteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.jacketWhite,
      roughness: 0.65,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const jacketShadeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.jacketShade,
      roughness: 0.7,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const goldMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.goldTrim,
      roughness: 0.34,
      metalness: 0.68,
      emissive: '#4d3607',
      emissiveIntensity: 0.25,
      flatShading: true,
    }),
  );
  const tankBlackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.tankBlack,
      roughness: 0.82,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const pantsWhiteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.pantsWhite,
      roughness: 0.72,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const beltBlackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.beltBlack,
      roughness: 0.52,
      metalness: 0.18,
      flatShading: true,
    }),
  );
  const bootWhiteMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.bootWhite,
      roughness: 0.6,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const bootBlackMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.bootBlack,
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const silverMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: VX_PALETTE.silver,
      roughness: 0.26,
      metalness: 0.84,
      flatShading: true,
    }),
  );
  const emblemMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: emblemTex,
      transparent: true,
      roughness: 0.4,
      metalness: 0.35,
      flatShading: true,
    }),
  );

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    skinMat,
    faceMat,
    hairBlackMat,
    hairRedMat,
    hairRedBrightMat,
    jacketWhiteMat,
    jacketShadeMat,
    goldMat,
    tankBlackMat,
    pantsWhiteMat,
    beltBlackMat,
    bootWhiteMat,
    bootBlackMat,
    silverMat,
  ];

  // Pelvis (grounded so feet sit exactly at y = 0)
  const basePelvisY = 0.94 * hScale;
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  // Pelvis white pants block + black belt + gold buckle
  const hipsMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.35 * bulk, 0.18 * hScale, 0.22 * bulk),
    pantsWhiteMat,
  );
  pelvis.add(hipsMesh);

  const beltMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.365 * bulk, 0.058 * hScale, 0.235 * bulk),
    beltBlackMat,
  );
  beltMesh.position.y = 0.068 * hScale;
  pelvis.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.065 * hScale, 0.03),
    goldMat,
  );
  buckleMesh.position.set(0, 0.068 * hScale, 0.12 * bulk);
  pelvis.add(buckleMesh);

  // Torso (broad V-taper athletic muscular chest)
  const torso = new THREE.Group();
  torso.position.y = 0.09 * hScale;
  pelvis.add(torso);

  // Fitted black sleeveless tank top underneath (visible in BOTH skins!)
  const waistMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.33 * bulk, 0.19 * hScale, 0.21 * bulk),
    tankBlackMat,
  );
  waistMesh.position.y = 0.1 * hScale;
  torso.add(waistMesh);

  const chestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.41 * sW, 0.29 * hScale, 0.245 * bulk),
    tankBlackMat,
  );
  chestMesh.position.y = 0.31 * hScale;
  torso.add(chestMesh);

  // Exposed muscular upper chest skin & collarbones above the tank neckline
  const upperChestSkin = new THREE.Mesh(
    new THREE.BoxGeometry(0.24 * sW, 0.1 * hScale, 0.22 * bulk),
    skinMat,
  );
  upperChestSkin.position.set(0, 0.43 * hScale, 0.018);
  torso.add(upperChestSkin);

  // Subtle sculpted pectoral definition on the fitted black tank
  const pecL = new THREE.Mesh(
    new THREE.BoxGeometry(0.155 * sW, 0.12 * hScale, 0.045),
    tankBlackMat,
  );
  pecL.position.set(-0.085 * sW, 0.34 * hScale, 0.122 * bulk);
  const pecR = pecL.clone();
  pecR.position.x = 0.085 * sW;
  torso.add(pecL, pecR);

  // Silver chain & pendant necklace (worn on BOTH skins!)
  const chainNeck = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.0085, 5, 14),
    silverMat,
  );
  chainNeck.position.set(0, 0.455 * hScale, 0.032);
  chainNeck.rotation.x = Math.PI * 0.42;
  torso.add(chainNeck);

  const chainDropL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.11, 0.011), silverMat);
  chainDropL.position.set(-0.032, 0.385 * hScale, 0.132 * bulk);
  chainDropL.rotation.z = 0.24;
  const chainDropR = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.11, 0.011), silverMat);
  chainDropR.position.set(0.032, 0.385 * hScale, 0.132 * bulk);
  chainDropR.rotation.z = -0.24;
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), silverMat);
  pendant.position.set(0, 0.32 * hScale, 0.145 * bulk);
  pendant.scale.set(0.75, 1.25, 0.5);
  torso.add(chainDropL, chainDropR, pendant);

  // --- SKIN 01: OPEN WHITE ACADEMIA NEXUS JACKET WITH GOLD TRIM ---
  const jacketTorsoGroup = new THREE.Group();
  torso.add(jacketTorsoGroup);

  const jacketBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.445 * sW, 0.49 * hScale, 0.095 * bulk),
    jacketWhiteMat,
  );
  jacketBack.position.set(0, 0.235 * hScale, -0.095 * bulk);
  jacketTorsoGroup.add(jacketBack);

  // Open left & right jacket front panels (showing black tank & silver pendant in center!)
  const jacketPanelL = new THREE.Mesh(
    new THREE.BoxGeometry(0.145 * sW, 0.49 * hScale, 0.23 * bulk),
    jacketWhiteMat,
  );
  jacketPanelL.position.set(-0.165 * sW, 0.235 * hScale, 0.025 * bulk);
  const jacketPanelR = jacketPanelL.clone();
  jacketPanelR.position.x = 0.165 * sW;
  jacketTorsoGroup.add(jacketPanelL, jacketPanelR);

  // Gold front lapel trims & gold hem stripe
  const lapelTrimL = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.48 * hScale, 0.024),
    goldMat,
  );
  lapelTrimL.position.set(-0.092 * sW, 0.24 * hScale, 0.138 * bulk);
  const lapelTrimR = lapelTrimL.clone();
  lapelTrimR.position.x = 0.092 * sW;
  jacketTorsoGroup.add(lapelTrimL, lapelTrimR);

  const collarBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.28 * sW, 0.1 * hScale, 0.18),
    jacketWhiteMat,
  );
  collarBack.position.set(0, 0.49 * hScale, -0.045);
  const collarGoldTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.29 * sW, 0.022, 0.19),
    goldMat,
  );
  collarGoldTop.position.set(0, 0.535 * hScale, -0.045);
  jacketTorsoGroup.add(collarBack, collarGoldTop);

  // Gold shoulder epaulettes
  const epauL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.075), goldMat);
  epauL.position.set(-0.19 * sW, 0.475 * hScale, 0);
  const epauR = epauL.clone();
  epauR.position.x = 0.19 * sW;
  jacketTorsoGroup.add(epauL, epauR);

  // Academia Nexus Gold Shield Emblem ('N') on left chest panel
  const emblemPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.095), emblemMat);
  emblemPlane.position.set(-0.168 * sW, 0.35 * hScale, 0.145 * bulk);
  jacketTorsoGroup.add(emblemPlane);

  // Lower jacket tails hanging cleanly over white pants
  const tailL = new THREE.Mesh(
    new THREE.BoxGeometry(0.145 * sW, 0.15 * hScale, 0.2 * bulk),
    jacketShadeMat,
  );
  tailL.position.set(-0.165 * sW, -0.06 * hScale, 0.01);
  const tailR = tailL.clone();
  tailR.position.x = 0.165 * sW;
  const tailBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.44 * sW, 0.15 * hScale, 0.08 * bulk),
    jacketShadeMat,
  );
  tailBack.position.set(0, -0.06 * hScale, -0.095 * bulk);
  jacketTorsoGroup.add(tailL, tailR, tailBack);

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.y = 0.48 * hScale;
  torso.add(neck);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.068, 0.1 * hScale, 6),
    skinMat,
  );
  neckMesh.position.y = 0.045 * hScale;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.155 * hScale;
  neck.add(head);

  // Defined masculine anime head with crisp face plane
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.252, 0.232), headMats);
  head.add(headMesh);

  // Subtle sculpted ears + silver hoop earring on left ear
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.042), skinMat);
  earL.position.set(-0.12, -0.01, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.12;
  head.add(earL, earR);

  const earringL = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0038, 5, 10), silverMat);
  earringL.position.set(-0.126, -0.042, 0.002);
  earringL.rotation.y = Math.PI * 0.5;
  head.add(earringL);

  // Sculpted Maike-inspired black & red hair
  const { hairRoot, frontHairGroup } = buildVxHair(
    hairBlackMat,
    hairRedMat,
    hairRedBrightMat,
  );
  head.add(hairRoot);

  // --- MUSCULAR ARMS (Dual-Skin: Jacketed Sleeves vs Bare Muscular Tank Arms) ---
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.275 * sW, 0.425 * hScale, 0);
    torso.add(shoulder);

    // Skin 01 Jacket Upper Sleeve
    const jacketUpper = new THREE.Group();
    const jUpMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.135 * bulk, 0.29 * hScale, 0.135 * bulk),
      jacketWhiteMat,
    );
    jUpMesh.position.y = -0.135 * hScale;
    const jStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * bulk, 0.026, 0.14 * bulk),
      goldMat,
    );
    jStripe.position.y = -0.04 * hScale;
    jacketUpper.add(jUpMesh, jStripe);
    shoulder.add(jacketUpper);

    // Skin 02 Bare Muscular Deltoid + Bicep
    const bareUpper = new THREE.Group();
    const deltoid = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.078 * bulk, 0),
      skinMat,
    );
    deltoid.position.set(side * 0.006, -0.025 * hScale, 0);
    deltoid.scale.set(1.02, 1.12, 1.0);
    const bicep = new THREE.Mesh(
      new THREE.BoxGeometry(0.118 * bulk, 0.24 * hScale, 0.122 * bulk),
      skinMat,
    );
    bicep.position.y = -0.145 * hScale;
    bareUpper.add(deltoid, bicep);
    shoulder.add(bareUpper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.285 * hScale;
    shoulder.add(elbow);

    // Skin 01 Jacket Forearm + Gold Cuff
    const jacketLower = new THREE.Group();
    const jLoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.118 * bulk, 0.23 * hScale, 0.118 * bulk),
      jacketWhiteMat,
    );
    jLoMesh.position.y = -0.11 * hScale;
    const jCuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.124 * bulk, 0.032, 0.124 * bulk),
      goldMat,
    );
    jCuff.position.y = -0.215 * hScale;
    jacketLower.add(jLoMesh, jCuff);
    elbow.add(jacketLower);

    // Skin 02 Bare Muscular Forearm + Dark Wristband
    const bareLower = new THREE.Group();
    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(0.104 * bulk, 0.245 * hScale, 0.106 * bulk),
      skinMat,
    );
    forearm.position.y = -0.12 * hScale;
    const wristband = new THREE.Mesh(
      new THREE.BoxGeometry(0.108 * bulk, 0.042, 0.11 * bulk),
      beltBlackMat,
    );
    wristband.position.y = -0.22 * hScale;
    bareLower.add(forearm, wristband);
    elbow.add(bareLower);

    // Sculpted Fist / Hand
    const handMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.094, 0.1, 0.094),
      skinMat,
    );
    handMesh.position.y = -0.285 * hScale;
    elbow.add(handMesh);

    const handAnchor = new THREE.Object3D();
    handAnchor.position.set(0, -0.32 * hScale, 0.02);
    elbow.add(handAnchor);

    return { shoulder, elbow, handAnchor, jacketUpper, jacketLower, bareUpper, bareLower };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- ELEMENTAL ATTACK OVERLAYS ON RIGHT FIST / BODY ---
  // 1) Fire Fist Wrap (Punho Incandescente)
  const rightFireWrap = new THREE.Group();
  const fireMat = new THREE.MeshBasicMaterial({
    color: VX_ELEMENT_COLORS.fogo.primary,
    transparent: true,
    opacity: 0.85,
  });
  const fireCoreMat = new THREE.MeshBasicMaterial({
    color: VX_ELEMENT_COLORS.fogo.secondary,
    transparent: true,
    opacity: 0.9,
  });
  const fireSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), fireMat);
  const fireCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), fireCoreMat);
  rightFireWrap.add(fireSphere, fireCore);
  rightFireWrap.visible = false;
  rightArm.handAnchor.add(rightFireWrap);

  // 2) Earth Stone Gauntlet (Punho Titânico)
  const rightEarthGauntlet = new THREE.Group();
  const rockMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#6b4c32',
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const rockFist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), rockMat);
  const rockArmGuard = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.19), rockMat);
  rockArmGuard.position.y = 0.12;
  rightEarthGauntlet.add(rockFist, rockArmGuard);
  rightEarthGauntlet.visible = false;
  rightArm.handAnchor.add(rightEarthGauntlet);

  // 3) Water Swirl Halo
  const waterSwirlGroup = new THREE.Group();
  const waterRingMat = new THREE.MeshBasicMaterial({
    color: VX_ELEMENT_COLORS.agua.primary,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const wRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 5, 18), waterRingMat);
  wRing1.rotation.x = Math.PI * 0.45;
  wRing1.position.y = 1.05 * hScale;
  waterSwirlGroup.add(wRing1);
  waterSwirlGroup.visible = false;
  root.add(waterSwirlGroup);

  // 4) Air Wind Vortex Rings
  const airRingGroup = new THREE.Group();
  const airMat = new THREE.MeshBasicMaterial({
    color: VX_ELEMENT_COLORS.ar.primary,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 2; i++) {
    const aRing = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.2, 0.025, 5, 16), airMat);
    aRing.rotation.x = Math.PI * 0.5 + (i === 0 ? 0.18 : -0.18);
    aRing.position.y = (0.6 + i * 0.65) * hScale;
    airRingGroup.add(aRing);
  }
  airRingGroup.visible = false;
  root.add(airRingGroup);

  // 5) Fortaleza Sísmica (Defensive Rock Wall in front of VX)
  const earthWallMesh = new THREE.Group();
  const wallCenter = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.32), rockMat);
  wallCenter.position.set(0, 0.78, 1.05);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.25, 0.28), rockMat);
  wallLeft.position.set(-0.78, 0.62, 0.92);
  wallLeft.rotation.y = 0.35;
  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.25, 0.28), rockMat);
  wallRight.position.set(0.78, 0.62, 0.92);
  wallRight.rotation.y = -0.35;
  earthWallMesh.add(wallCenter, wallLeft, wallRight);
  earthWallMesh.visible = false;
  root.add(earthWallMesh);

  // --- LEGS (White tailored combat pants + White/Black boots) ---
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.112 * bulk, -0.075 * hScale, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.155 * bulk, 0.42 * hScale, 0.165 * bulk),
      pantsWhiteMat,
    );
    thigh.position.y = -0.21 * hScale;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.425 * hScale;
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.BoxGeometry(0.132 * bulk, 0.32 * hScale, 0.142 * bulk),
      pantsWhiteMat,
    );
    shin.position.y = -0.155 * hScale;
    knee.add(shin);

    // Stylish white boot with black strap & chunky black sole
    const bootUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.136 * bulk, 0.13 * hScale, 0.15 * bulk),
      bootWhiteMat,
    );
    bootUpper.position.y = -0.33 * hScale;
    const bootAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * bulk, 0.036, 0.156 * bulk),
      bootBlackMat,
    );
    bootAccent.position.y = -0.31 * hScale;
    const bootFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * bulk, 0.075 * hScale, 0.255),
      bootWhiteMat,
    );
    bootFoot.position.set(0, -0.405 * hScale, 0.048);
    const bootSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.146 * bulk, 0.036 * hScale, 0.265),
      bootBlackMat,
    );
    bootSole.position.set(0, -0.44 * hScale, 0.048);
    knee.add(bootUpper, bootAccent, bootFoot, bootSole);

    const footAnchor = new THREE.Object3D();
    footAnchor.position.set(0, -0.45 * hScale, 0.08);
    knee.add(footAnchor);

    return { hip, knee, footAnchor };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Ground contact shadow, subtle aura ring & shield dome (standard ArticulatedCharacterRig fields)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.74, 24),
    new THREE.MeshBasicMaterial({
      color: powerColorHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.95, 1),
    new THREE.MeshBasicMaterial({
      color: VX_ELEMENT_COLORS.terra.secondary,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldDome.visible = false;
  root.add(shieldDome);

  // Skin switcher (purely cosmetic, zero gameplay impact)
  const applySkin = (nextSkin: VxSkinId) => {
    const showJacket = nextSkin === 'uniforme_branco';
    vxRig.skinId = nextSkin;
    jacketTorsoGroup.visible = showJacket;
    leftArm.jacketUpper.visible = showJacket;
    leftArm.jacketLower.visible = showJacket;
    rightArm.jacketUpper.visible = showJacket;
    rightArm.jacketLower.visible = showJacket;
    leftArm.bareUpper.visible = !showJacket;
    leftArm.bareLower.visible = !showJacket;
    rightArm.bareUpper.visible = !showJacket;
    rightArm.bareLower.visible = !showJacket;
  };

  const setExpression = (expr: VxExpression) => {
    if (vxRig.currentExpression === expr) return;
    vxRig.currentExpression = expr;
    faceMat.map = faceTextures[expr];
    faceMat.needsUpdate = true;
  };

  const vxRig: VxSpecialRig = {
    skinId: resolvedSkin,
    faceMat,
    faceTextures,
    currentExpression: 'confiante',
    jacketTorsoGroup,
    jacketLeftUpper: leftArm.jacketUpper,
    jacketLeftLower: leftArm.jacketLower,
    jacketRightUpper: rightArm.jacketUpper,
    jacketRightLower: rightArm.jacketLower,
    bareLeftUpper: leftArm.bareUpper,
    bareLeftLower: leftArm.bareLower,
    bareRightUpper: rightArm.bareUpper,
    bareRightLower: rightArm.bareLower,
    frontHairGroup,
    rightFireWrap,
    rightEarthGauntlet,
    waterSwirlGroup,
    airRingGroup,
    earthWallMesh,
    activeElement: null,
    activeMoveName: null,
    earthWallTimer: 0,
    applySkin,
    setExpression,
  };

  applySkin(resolvedSkin);

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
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
    leftHand: leftArm.handAnchor,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.handAnchor,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.footAnchor,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.footAnchor,
    auraRing,
    shieldDome,
    contactShadow,
    vxRig,
    bodyMaterials,
    basePelvisY,
    height: 1.92,
    stance: 'poised',
    texturesToDispose,
    dispose,
  };
}

/**
 * Updates VX's dynamic facial expressions, hair breeze motion, skin sync,
 * and elemental hand/wall visuals during battle & cutscenes.
 */
export function animateVxRig(
  vxRig: VxSpecialRig,
  state: VxAnimState | undefined,
  clip: AnimClip,
  elapsed: number,
  dt: number,
): void {
  if (state?.skinId && state.skinId !== vxRig.skinId) {
    vxRig.applySkin(state.skinId);
  }

  // Determine natural facial expression from combat state unless overridden
  let expr: VxExpression = state?.expression ?? 'confiante';
  if (!state?.expression) {
    if (clip === 'hit' || clip === 'knockdown') {
      expr = 'surpresa';
    } else if (clip === 'ko' || clip === 'surrender') {
      expr = 'irritada';
    } else if (clip === 'heavy' || clip === 'cast' || clip === 'charge') {
      expr = 'determinada';
    } else if (clip === 'punch' || clip === 'kick') {
      expr = 'irritada';
    } else if (clip === 'victory') {
      expr = 'provocadora';
    } else if (clip === 'dodge' || clip === 'block') {
      expr = 'confiante';
    } else {
      expr = Math.sin(elapsed * 0.5) > 0.35 ? 'provocadora' : 'confiante';
    }
  }
  vxRig.setExpression(expr);

  // Subtle anime hair wind movement on forehead strands
  const windAmp = clip === 'run' || clip === 'cast' || clip === 'charge' ? 0.09 : 0.032;
  vxRig.frontHairGroup.rotation.x = Math.sin(elapsed * 5.2) * windAmp;
  vxRig.frontHairGroup.rotation.z = Math.cos(elapsed * 3.7) * (windAmp * 0.65);

  const move = state?.activeMoveName ?? vxRig.activeMoveName;
  const elem = state?.activeElement ?? vxRig.activeElement;
  const isAttackClip =
    clip === 'punch' || clip === 'heavy' || clip === 'cast' || clip === 'charge' || clip === 'kick';

  // Fire fist wrap (Punho Incandescente / Fire attacks)
  const showFire = isAttackClip && (move === 'Punho Incandescente' || elem === 'fogo');
  vxRig.rightFireWrap.visible = showFire;
  if (showFire) {
    vxRig.rightFireWrap.rotation.y += dt * 11;
    vxRig.rightFireWrap.rotation.x += dt * 7;
    const s = 0.92 + Math.sin(elapsed * 26) * 0.16;
    vxRig.rightFireWrap.scale.setScalar(s);
  }

  // Earth rock gauntlet (Punho Titânico)
  const showRockFist = isAttackClip && move === 'Punho Titânico';
  vxRig.rightEarthGauntlet.visible = showRockFist;
  if (showRockFist) {
    vxRig.rightEarthGauntlet.scale.setScalar(1.0 + Math.sin(elapsed * 16) * 0.05);
  }

  // Water swirl around VX
  const showWater = isAttackClip && elem === 'agua';
  vxRig.waterSwirlGroup.visible = showWater;
  if (showWater) {
    vxRig.waterSwirlGroup.rotation.y += dt * 6.5;
  }

  // Air wind vortex rings
  const showAir = isAttackClip && elem === 'ar';
  vxRig.airRingGroup.visible = showAir;
  if (showAir) {
    vxRig.airRingGroup.rotation.y -= dt * 9.5;
  }

  // Fortaleza Sísmica defensive rock wall
  const showWall = Boolean(state?.earthWallActive) || vxRig.earthWallTimer > 0;
  vxRig.earthWallMesh.visible = showWall;
  if (vxRig.earthWallTimer > 0) {
    vxRig.earthWallTimer = Math.max(0, vxRig.earthWallTimer - dt);
  }
}
