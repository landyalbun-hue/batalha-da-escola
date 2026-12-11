import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';

export type MistushiPactForm = 'human' | 'demon' | 'angel';

export interface MistushiSmokePuff {
  mesh: THREE.Mesh;
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
  riseSpeed: number;
  phase: number;
}

export interface MistushiPactRig {
  // Form body groups mounted on shared articulated skeleton
  humanParts: THREE.Object3D[];
  demonParts: THREE.Object3D[];
  angelParts: THREE.Object3D[];
  // Head swap groups (Demon transforms entire skull & jaw, Angel keeps human face/hair + golden eyes)
  humanHeadGroup: THREE.Group;
  demonHeadGroup: THREE.Group;
  demonJaw: THREE.Group;
  demonHorns: THREE.Group;
  humanSkullMesh: THREE.Mesh;
  humanFaceMat: THREE.MeshStandardMaterial;
  angelFaceMat: THREE.MeshStandardMaterial;
  // Angelic wings & halo
  angelWingsGroup: THREE.Group;
  leftWingInner: THREE.Group;
  leftWingOuter: THREE.Group;
  rightWingInner: THREE.Group;
  rightWingOuter: THREE.Group;
  angelHalo: THREE.Group;
  angelCoattailL: THREE.Group;
  angelCoattailR: THREE.Group;
  // Animated Demon red smoke aura
  demonSmokeGroup: THREE.Group;
  demonSmokePuffs: MistushiSmokePuff[];
  demonSmokeMat: THREE.MeshBasicMaterial;
  demonEmissiveMat: THREE.MeshStandardMaterial;
  // Transformation VFX (real-time transition overlays)
  demonTransformCloud: THREE.Group;
  demonTransformCloudMat: THREE.MeshBasicMaterial;
  angelTransformBeam: THREE.Group;
  angelTransformBeamMat: THREE.MeshBasicMaterial;
  angelRegenAura: THREE.Mesh;
  // State cache
  currentForm: MistushiPactForm;
}

export interface MistushiAnimState {
  pact: MistushiPactForm;
  transformProgress: number; // 0 = idle/complete, 0..1 = actively morphing
  transformTarget: MistushiPactForm;
  furyActive: boolean;
  regenActive: boolean;
}

function createPixelClothTexture(baseHex: string, lightHex: string, darkHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 32, 32);

  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      const n = ((x * 17 + y * 31) % 11) / 11;
      if (n < 0.28) {
        ctx.fillStyle = darkHex;
        ctx.fillRect(x, y, 4, 4);
      } else if (n > 0.74) {
        ctx.fillStyle = lightHex;
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createNexusShieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.lineTo(54, 12);
  ctx.lineTo(51, 38);
  ctx.lineTo(32, 59);
  ctx.lineTo(13, 38);
  ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fillStyle = '#c4a1ff';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(32, 9);
  ctx.lineTo(49, 15);
  ctx.lineTo(46, 36);
  ctx.lineTo(32, 53);
  ctx.lineTo(18, 36);
  ctx.lineTo(15, 15);
  ctx.closePath();
  ctx.fillStyle = '#261042';
  ctx.fill();

  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 31px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 32, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Procedural PS1 face texture for Mistushi:
 * - Human mode: reddish-brown intense eyes + subtle cheek scar
 * - Angelic mode: keeps exact human face + glowing golden eyes + radiant gold cheek sigil
 */
function createMistushiFaceTexture(angelic: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e3ab82';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#d3956b';
  ctx.fillRect(0, 0, 64, 12);
  ctx.fillRect(0, 52, 64, 12);
  ctx.fillStyle = '#ecc09b';
  ctx.fillRect(14, 16, 36, 30);

  // Sharp fierce black eyebrows
  ctx.fillStyle = '#18141c';
  ctx.beginPath();
  ctx.moveTo(9, 21);
  ctx.lineTo(27, 25);
  ctx.lineTo(26, 28);
  ctx.lineTo(9, 25);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(55, 21);
  ctx.lineTo(37, 25);
  ctx.lineTo(38, 28);
  ctx.lineTo(55, 25);
  ctx.closePath();
  ctx.fill();

  // Eyes: reddish-brown in Human form, bright glowing golden in Angelic form
  const drawEye = (cx: number) => {
    ctx.fillStyle = angelic ? '#fef9c3' : '#f8fafc';
    ctx.fillRect(cx - 7, 29, 14, 7);
    ctx.fillStyle = '#120d14';
    ctx.fillRect(cx - 8, 28, 16, 3);
    if (angelic) {
      // Glowing golden iris
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 5, 30, 10, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 3, 31, 6, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, 31, 3, 2);
    } else {
      // Reddish-brown eyes
      ctx.fillStyle = '#99281d';
      ctx.fillRect(cx - 4, 30, 8, 6);
      ctx.fillStyle = '#290908';
      ctx.fillRect(cx - 2, 31, 4, 4);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(cx + 1, 30, 2, 2);
    }
  };
  drawEye(20);
  drawEye(44);

  // Cheek scar (subtle dark in human form, luminous gold sigil in angelic form)
  ctx.strokeStyle = angelic ? '#fbbf24' : '#8a523c';
  ctx.lineWidth = angelic ? 2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(11, 39);
  ctx.lineTo(17, 46);
  ctx.moveTo(16, 40);
  ctx.lineTo(11, 45);
  ctx.stroke();

  if (angelic) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(53, 39);
    ctx.lineTo(47, 46);
    ctx.stroke();
  }

  // Nose & serious mouth
  ctx.fillStyle = '#bf825a';
  ctx.fillRect(31, 37, 2, 7);
  ctx.fillRect(30, 43, 4, 2);
  ctx.fillStyle = '#6f3f2c';
  ctx.fillRect(24, 50, 16, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Builds an articulated Low-Poly feathered wing (inner + outer sections) for Mistushi's Angelic Pact.
 */
function buildAngelWing(
  side: -1 | 1,
  matFeatherMain: THREE.Material,
  matFeatherSoft: THREE.Material,
  matGold: THREE.Material,
): { inner: THREE.Group; outer: THREE.Group } {
  const inner = new THREE.Group();
  inner.position.set(side * 0.11, 0.37, -0.115);

  // Golden mechanical/celestial wing clasp at scapula
  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), matGold);
  clasp.scale.set(1.1, 0.85, 0.7);
  inner.add(clasp);

  // Upper wing spar (white bone + gold spine)
  const sparIn = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.045), matFeatherMain);
  sparIn.position.set(side * 0.21, 0.14, -0.02);
  sparIn.rotation.z = side * 0.42;
  sparIn.castShadow = true;
  inner.add(sparIn);

  const goldTrimIn = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.026, 0.056), matGold);
  goldTrimIn.position.set(side * 0.21, 0.17, -0.015);
  goldTrimIn.rotation.z = side * 0.42;
  inner.add(goldTrimIn);

  // Inner primary & secondary Low-Poly angular feathers fanning downward
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const fLen = 0.44 + t * 0.18;
    const feather = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, fLen, 0.024),
      i % 2 === 0 ? matFeatherMain : matFeatherSoft,
    );
    feather.position.set(side * (0.1 + t * 0.3), 0.06 + t * 0.14 - fLen * 0.44, -0.03 - i * 0.008);
    feather.rotation.z = side * (0.18 + t * 0.22);
    feather.castShadow = true;
    inner.add(feather);
  }

  // Articulated Outer Wing Tip Joint
  const outer = new THREE.Group();
  outer.position.set(side * 0.39, 0.23, -0.03);
  inner.add(outer);

  const sparOut = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.062, 0.038), matFeatherMain);
  sparOut.position.set(side * 0.25, -0.03, -0.01);
  sparOut.rotation.z = -side * 0.22;
  sparOut.castShadow = true;
  outer.add(sparOut);

  // Sweeping long outer angelic flight feathers (layered angular PS1 blades)
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const fLen = 0.72 - t * 0.16;
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.062, fLen, 4),
      i % 2 === 0 ? matFeatherMain : matFeatherSoft,
    );
    feather.scale.set(1.0, 1.0, 0.28);
    feather.position.set(
      side * (0.06 + t * 0.46),
      0.02 - t * 0.1 - fLen * 0.45,
      -0.02 - i * 0.007,
    );
    feather.rotation.z = Math.PI + side * (0.34 + t * 0.32);
    feather.castShadow = true;
    outer.add(feather);
  }

  // Secondary coverts layer for rich volume
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const covert = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 4), matFeatherSoft);
    covert.scale.set(1.0, 1.0, 0.3);
    covert.position.set(side * (0.08 + t * 0.34), -0.06 - t * 0.06, 0.012);
    covert.rotation.z = Math.PI + side * (0.28 + t * 0.28);
    outer.add(covert);
  }

  return { inner, outer };
}

/**
 * Builds the official 3-Form Articulated PS1 Low-Poly 3D Rig for MISTUSHI (1.78m).
 * Supports real-time seamless transitions between:
 *  1. Forma Humana — Black spiky hair w/ prominent white streak, reddish-brown eyes, purple Nexus uniform
 *  2. Pacto Demoníaco — Full cranial/jaw deformation w/ hinged fanged jaw, glowing red eyes, twin crimson horns,
 *     organic black armor w/ glowing red fissures, sharp claws, and animated swirling red smoke aura
 *  3. Pacto Angelical — Human face & spiky black/white hair w/ glowing golden eyes, white & gold armor coat,
 *     two large articulated feathered white wings, and floating golden halo
 */
export function buildMistushiRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'Mistushi_Root';

  const jacketTex = createPixelClothTexture('#4d1d82', '#6128a1', '#381361');
  const pantsTex = createPixelClothTexture('#3d1768', '#4c1e80', '#2b0f4c');
  const demonArmorTex = createPixelClothTexture('#15111b', '#23192b', '#0b080f');
  const angelClothTex = createPixelClothTexture('#f4f6fa', '#ffffff', '#dbe2ee');
  const shieldTex = createNexusShieldTexture();
  const humanFaceTex = createMistushiFaceTexture(false);
  const angelFaceTex = createMistushiFaceTexture(true);

  const texturesToDispose: THREE.Texture[] = [
    jacketTex,
    pantsTex,
    demonArmorTex,
    angelClothTex,
    shieldTex,
    humanFaceTex,
    angelFaceTex,
  ];

  // --- Shared / Human Materials ---
  const matSkin = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e3ab82', roughness: 0.78, metalness: 0.02, flatShading: true }),
  );
  const humanFaceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: humanFaceTex, roughness: 0.74, metalness: 0.02, flatShading: true }),
  );
  const angelFaceMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: angelFaceTex,
      roughness: 0.68,
      metalness: 0.05,
      emissive: '#fbbf24',
      emissiveIntensity: 0.14,
      flatShading: true,
    }),
  );
  const matHairBlack = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1a1622', roughness: 0.66, metalness: 0.08, flatShading: true }),
  );
  const matHairBlackDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#100d15', roughness: 0.72, metalness: 0.06, flatShading: true }),
  );
  const matHairWhite = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5, metalness: 0.1, flatShading: true }),
  );
  const matJacket = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: jacketTex, roughness: 0.72, metalness: 0.08, flatShading: true }),
  );
  const matJacketDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#2b104c', roughness: 0.76, metalness: 0.08, flatShading: true }),
  );
  const matShirt = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#16141f', roughness: 0.84, metalness: 0.04, flatShading: true }),
  );
  const matWhite = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#ece7f5', roughness: 0.52, metalness: 0.08, flatShading: true }),
  );
  const matPants = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.8, metalness: 0.05, flatShading: true }),
  );
  const matDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#15121c', roughness: 0.74, metalness: 0.14, flatShading: true }),
  );
  const matSilver = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.78, flatShading: true }),
  );
  const matShield = new THREE.MeshBasicMaterial({
    map: shieldTex,
    transparent: true,
    side: THREE.DoubleSide,
  });

  // --- Demon Pact Materials ---
  const matDemonArmor = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: demonArmorTex,
      roughness: 0.42,
      metalness: 0.36,
      flatShading: true,
    }),
  );
  const matDemonSkull = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#342632',
      roughness: 0.54,
      metalness: 0.22,
      flatShading: true,
    }),
  );
  const matDemonJawBone = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#4a3946',
      roughness: 0.5,
      metalness: 0.18,
      flatShading: true,
    }),
  );
  const matDemonHorn = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#991b1b',
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.35,
      flatShading: true,
    }),
  );
  const demonEmissiveMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#ff2438',
      emissive: '#ff1e2d',
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.15,
      flatShading: true,
    }),
  );
  const matDemonFang = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#fecaca',
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  const matDemonClaw = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1e1018',
      emissive: '#dc2626',
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.5,
      flatShading: true,
    }),
  );

  // --- Angel Pact Materials ---
  const matAngelWhite = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: angelClothTex,
      roughness: 0.46,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const matAngelGold = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      roughness: 0.26,
      metalness: 0.82,
      flatShading: true,
    }),
  );
  const matAngelGlow = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.2,
      flatShading: true,
    }),
  );
  const matAngelUndersuit = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1e1b2e',
      roughness: 0.72,
      metalness: 0.18,
      flatShading: true,
    }),
  );
  const matFeatherMain = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fef9c3',
      emissiveIntensity: 0.18,
      roughness: 0.42,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  const matFeatherSoft = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#fde68a',
      emissiveIntensity: 0.12,
      roughness: 0.5,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    matSkin,
    humanFaceMat,
    angelFaceMat,
    matHairBlack,
    matHairBlackDark,
    matHairWhite,
    matJacket,
    matJacketDark,
    matShirt,
    matWhite,
    matPants,
    matDark,
    matSilver,
    matDemonArmor,
    matDemonSkull,
    matDemonJawBone,
    matDemonHorn,
    demonEmissiveMat,
    matDemonFang,
    matDemonClaw,
    matAngelWhite,
    matAngelGold,
    matAngelGlow,
    matAngelUndersuit,
    matFeatherMain,
    matFeatherSoft,
  ];

  const humanParts: THREE.Object3D[] = [];
  const demonParts: THREE.Object3D[] = [];
  const angelParts: THREE.Object3D[] = [];

  // Exact 1.78m athletic proportions (scaled ~1.047x over 1.70m base)
  const basePelvisY = 0.94;

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Power aura ground ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.74, 18),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || '#c026d3',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.036;
  root.add(auraRing);

  // =========================================================================
  // PELVIS (Human / Demon / Angel meshes mounted on shared pelvis bone)
  // =========================================================================
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  // -- Human Pelvis
  const humanPelvis = new THREE.Group();
  const hPelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.155, 0.215), matPants);
  hPelvisMesh.castShadow = true;
  const hBelt = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.052, 0.23), matDark);
  hBelt.position.y = 0.058;
  const hBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.024), matSilver);
  hBuckle.position.set(0, 0.058, 0.116);
  humanPelvis.add(hPelvisMesh, hBelt, hBuckle);
  pelvis.add(humanPelvis);
  humanParts.push(humanPelvis);

  // -- Demon Pelvis (organic black armor + glowing red hip sigils)
  const demonPelvis = new THREE.Group();
  const dPelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.165, 0.225), matDemonArmor);
  dPelvisMesh.castShadow = true;
  const dPelvisCrest = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), demonEmissiveMat);
  dPelvisCrest.rotation.x = Math.PI;
  dPelvisCrest.position.set(0, 0.0, 0.112);
  const dHipSpikeL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), matDemonArmor);
  dHipSpikeL.position.set(-0.2, 0.05, 0);
  dHipSpikeL.rotation.z = 0.72;
  const dHipSpikeR = dHipSpikeL.clone();
  dHipSpikeR.position.x = 0.2;
  dHipSpikeR.rotation.z = -0.72;
  demonPelvis.add(dPelvisMesh, dPelvisCrest, dHipSpikeL, dHipSpikeR);
  pelvis.add(demonPelvis);
  demonParts.push(demonPelvis);

  // -- Angel Pelvis (dark undersuit + gold belt + split white/gold long coattails!)
  const angelPelvis = new THREE.Group();
  const aPelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.16, 0.22), matAngelUndersuit);
  aPelvisMesh.castShadow = true;
  const aGoldBelt = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.058, 0.238), matAngelGold);
  aGoldBelt.position.y = 0.056;
  const aBeltGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), matAngelGlow);
  aBeltGem.position.set(0, 0.056, 0.125);
  angelPelvis.add(aPelvisMesh, aGoldBelt, aBeltGem);

  const angelCoattailL = new THREE.Group();
  angelCoattailL.position.set(-0.11, 0.02, -0.02);
  const ctLMain = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.18), matAngelWhite);
  ctLMain.position.set(-0.02, -0.26, -0.02);
  ctLMain.rotation.z = -0.08;
  const ctLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.04, 0.19), matAngelGold);
  ctLTrim.position.set(-0.04, -0.5, -0.02);
  angelCoattailL.add(ctLMain, ctLTrim);
  angelPelvis.add(angelCoattailL);

  const angelCoattailR = new THREE.Group();
  angelCoattailR.position.set(0.11, 0.02, -0.02);
  const ctRMain = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.18), matAngelWhite);
  ctRMain.position.set(0.02, -0.26, -0.02);
  ctRMain.rotation.z = 0.08;
  const ctRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.04, 0.19), matAngelGold);
  ctRTrim.position.set(0.04, -0.5, -0.02);
  angelCoattailR.add(ctRMain, ctRTrim);
  angelPelvis.add(angelCoattailR);

  pelvis.add(angelPelvis);
  angelParts.push(angelPelvis);

  // =========================================================================
  // TORSO (Human Uniform / Demon Organic Armor / Angel White-Gold Coat + Wings)
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  // -- Human Torso (Academia Nexus open purple jacket + white trim + black undershirt + "N" shields)
  const humanTorso = new THREE.Group();
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.21), matShirt);
  innerShirt.position.set(0, 0.23, 0);
  innerShirt.castShadow = true;
  humanTorso.add(innerShirt);

  ([-1, 1] as const).forEach((side) => {
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.12), matJacket);
    frontPanel.position.set(side * 0.128, 0.235, 0.07);
    frontPanel.castShadow = true;
    humanTorso.add(frontPanel);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.445, 0.02), matWhite);
    placket.position.set(side * 0.062, 0.235, 0.126);
    humanTorso.add(placket);

    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.024, 0.228), matWhite);
    yoke.position.set(side * 0.125, 0.46, 0.005);
    humanTorso.add(yoke);
  });

  const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.395, 0.46, 0.135), matJacket);
  backShell.position.set(0, 0.235, -0.054);
  backShell.castShadow = true;
  const jacketHem = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.056, 0.242), matJacketDark);
  jacketHem.position.set(0, 0.028, 0);
  const frontEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), matShield);
  frontEmblem.position.set(0.126, 0.35, 0.134);
  const backEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.215), matShield);
  backEmblem.position.set(0, 0.29, -0.128);
  backEmblem.rotation.y = Math.PI;
  humanTorso.add(backShell, jacketHem, frontEmblem, backEmblem);

  // Standing high Nexus collar
  const hCollarBack = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.09, 0.03), matJacketDark);
  hCollarBack.position.set(0, 0.495, -0.078);
  const hCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.16), matJacket);
  hCollarL.position.set(0.088, 0.495, -0.005);
  const hCollarR = hCollarL.clone();
  hCollarR.position.x = -0.088;
  const hCollarTrimB = new THREE.Mesh(new THREE.BoxGeometry(0.194, 0.016, 0.035), matWhite);
  hCollarTrimB.position.set(0, 0.542, -0.078);
  const hCollarTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.166), matWhite);
  hCollarTrimL.position.set(0.088, 0.542, -0.005);
  const hCollarTrimR = hCollarTrimL.clone();
  hCollarTrimR.position.x = -0.088;
  humanTorso.add(hCollarBack, hCollarL, hCollarR, hCollarTrimB, hCollarTrimL, hCollarTrimR);

  torso.add(humanTorso);
  humanParts.push(humanTorso);

  // -- Demon Torso (Organic faceted black carapace + glowing crimson V-crest & dorsal spikes)
  const demonTorso = new THREE.Group();
  const dChestCore = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.47, 0.24), matDemonArmor);
  dChestCore.position.set(0, 0.24, 0);
  dChestCore.castShadow = true;
  demonTorso.add(dChestCore);

  // Sculpted angular pectoral carapace plates
  ([-1, 1] as const).forEach((side) => {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.19, 0.08), matDemonArmor);
    pec.position.set(side * 0.105, 0.34, 0.11);
    pec.rotation.y = -side * 0.18;
    demonTorso.add(pec);

    // Glowing crimson V-markings across chest & ribs
    const vSlash = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.03, 0.025), demonEmissiveMat);
    vSlash.position.set(side * 0.095, 0.32, 0.148);
    vSlash.rotation.z = side * 0.46;
    demonTorso.add(vSlash);

    const ribGlow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.022), demonEmissiveMat);
    ribGlow.position.set(side * 0.085, 0.19, 0.132);
    ribGlow.rotation.z = side * 0.28;
    demonTorso.add(ribGlow);

    // Jagged demonic shoulder-neck carapace spikes
    const collarSpike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 4), matDemonArmor);
    collarSpike.position.set(side * 0.165, 0.49, -0.03);
    collarSpike.rotation.set(-0.2, 0, -side * 0.48);
    demonTorso.add(collarSpike);
  });

  // Central glowing demon sternum core + back spine fissures
  const dCoreDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), demonEmissiveMat);
  dCoreDiamond.scale.set(0.85, 1.45, 0.55);
  dCoreDiamond.position.set(0, 0.27, 0.142);
  demonTorso.add(dCoreDiamond);

  for (let i = 0; i < 4; i++) {
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.12 - i * 0.012, 4), matDemonArmor);
    dorsal.position.set(0, 0.4 - i * 0.095, -0.145);
    dorsal.rotation.x = -Math.PI * 0.58;
    demonTorso.add(dorsal);

    const spineGlow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.055, 0.02), demonEmissiveMat);
    spineGlow.position.set(0, 0.38 - i * 0.095, -0.125);
    demonTorso.add(spineGlow);
  }
  torso.add(demonTorso);
  demonParts.push(demonTorso);

  // -- Angel Torso (White celestial high-collar armor coat + gold chest crest & filigree)
  const angelTorso = new THREE.Group();
  const aInnerBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.215), matAngelUndersuit);
  aInnerBody.position.set(0, 0.235, 0);
  aInnerBody.castShadow = true;
  angelTorso.add(aInnerBody);

  const aBreastplate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.245), matAngelWhite);
  aBreastplate.position.set(0, 0.3, 0.005);
  aBreastplate.castShadow = true;
  angelTorso.add(aBreastplate);

  // Metallic gold angelic chest V-crest & central radiant core
  ([-1, 1] as const).forEach((side) => {
    const goldWingPlate = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.042, 0.032), matAngelGold);
    goldWingPlate.position.set(side * 0.098, 0.365, 0.132);
    goldWingPlate.rotation.z = side * 0.36;
    angelTorso.add(goldWingPlate);

    const goldRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.024), matAngelGold);
    goldRibbon.position.set(side * 0.14, 0.21, 0.122);
    angelTorso.add(goldRibbon);
  });

  const aChestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), matAngelGlow);
  aChestGem.scale.set(0.85, 1.35, 0.55);
  aChestGem.position.set(0, 0.33, 0.14);
  angelTorso.add(aChestGem);

  // High white-and-gold celestial standing collar
  const aCollarBack = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.1, 0.032), matAngelWhite);
  aCollarBack.position.set(0, 0.5, -0.085);
  const aCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.1, 0.17), matAngelWhite);
  aCollarL.position.set(0.098, 0.5, -0.006);
  const aCollarR = aCollarL.clone();
  aCollarR.position.x = -0.098;
  const aCollarGoldB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.038), matAngelGold);
  aCollarGoldB.position.set(0, 0.552, -0.085);
  const aCollarGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.176), matAngelGold);
  aCollarGoldL.position.set(0.098, 0.552, -0.006);
  const aCollarGoldR = aCollarGoldL.clone();
  aCollarGoldR.position.x = -0.098;
  angelTorso.add(aCollarBack, aCollarL, aCollarR, aCollarGoldB, aCollarGoldL, aCollarGoldR);

  // Two Large Articulated White Feathered Wings mounted on Angel Torso
  const angelWingsGroup = new THREE.Group();
  const leftWing = buildAngelWing(-1, matFeatherMain, matFeatherSoft, matAngelGold);
  const rightWing = buildAngelWing(1, matFeatherMain, matFeatherSoft, matAngelGold);
  angelWingsGroup.add(leftWing.inner, rightWing.inner);
  angelTorso.add(angelWingsGroup);

  torso.add(angelTorso);
  angelParts.push(angelTorso);

  // =========================================================================
  // NECK + HEAD (Human/Angel Head vs Completely Transformed Demon Cranium & Jaw!)
  // =========================================================================
  const neck = new THREE.Group();
  neck.position.y = 0.475;
  torso.add(neck);

  const humanNeckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.09, 7), matSkin);
  humanNeckMesh.position.y = 0.042;
  neck.add(humanNeckMesh);

  const demonNeckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.095, 6), matDemonArmor);
  demonNeckMesh.position.y = 0.042;
  neck.add(demonNeckMesh);
  demonParts.push(demonNeckMesh);

  const head = new THREE.Group();
  head.position.y = 0.185;
  neck.add(head);

  // --- 1 & 3. HUMAN / ANGEL HEAD GROUP (Spiky upward black hair + prominent bright white lock!) ---
  const humanHeadGroup = new THREE.Group();
  head.add(humanHeadGroup);

  const headMats = [matSkin, matSkin, matSkin, matSkin, humanFaceMat, matSkin];
  const humanSkullMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.21), headMats);
  humanSkullMesh.castShadow = true;
  humanHeadGroup.add(humanSkullMesh);

  const chinMesh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.078, 5), matSkin);
  chinMesh.rotation.x = Math.PI;
  chinMesh.position.set(0, -0.122, 0.015);
  humanHeadGroup.add(chinMesh);

  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.056, 0.042), matSkin);
    ear.position.set(side * 0.112, -0.005, -0.01);
    humanHeadGroup.add(ear);
  });

  // Spiky upward black hair + signature white lock on the left side (+X)
  const hairGroup = new THREE.Group();
  humanHeadGroup.add(hairGroup);

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.148, 0), matHairBlack);
  crown.position.set(0, 0.08, -0.018);
  crown.scale.set(1.06, 0.88, 1.08);
  crown.castShadow = true;
  hairGroup.add(crown);

  const spikyHairSpecs: {
    pos: [number, number, number];
    rot: [number, number, number];
    r: number;
    h: number;
    mat: THREE.Material;
  }[] = [
    // Bold upward & swept-out black spikes
    { pos: [0.0, 0.185, 0.015], rot: [0.22, 0, -0.14], r: 0.058, h: 0.21, mat: matHairBlack },
    { pos: [-0.075, 0.165, 0.025], rot: [0.2, 0, 0.48], r: 0.054, h: 0.2, mat: matHairBlack },
    { pos: [-0.125, 0.115, 0.0], rot: [0.05, 0, 0.88], r: 0.052, h: 0.19, mat: matHairBlack },
    { pos: [-0.135, 0.05, -0.03], rot: [-0.15, 0, 1.18], r: 0.048, h: 0.175, mat: matHairBlackDark },
    { pos: [0.068, 0.168, 0.01], rot: [0.18, 0, -0.44], r: 0.052, h: 0.195, mat: matHairBlack },
    // SIGNATURE BRIGHT WHITE STREAK / LOCK ON LEFT SIDE (+X, viewer's right in front portrait!)
    { pos: [0.105, 0.112, 0.082], rot: [0.32, 0.18, -0.95], r: 0.048, h: 0.185, mat: matHairWhite },
    { pos: [0.072, 0.052, 0.118], rot: [0.28, 0.1, Math.PI + 0.24], r: 0.042, h: 0.155, mat: matHairWhite },
    { pos: [0.122, 0.042, 0.052], rot: [0.16, 0.25, Math.PI + 0.34], r: 0.042, h: 0.16, mat: matHairWhite },
    // Jagged dark front bangs
    { pos: [-0.012, 0.068, 0.12], rot: [0.24, 0, Math.PI - 0.08], r: 0.04, h: 0.14, mat: matHairBlack },
    { pos: [-0.068, 0.062, 0.112], rot: [0.22, -0.15, Math.PI - 0.26], r: 0.042, h: 0.15, mat: matHairBlack },
    { pos: [-0.105, 0.035, 0.085], rot: [0.14, -0.25, Math.PI - 0.3], r: 0.04, h: 0.155, mat: matHairBlackDark },
    // Swept-back rear spiky silhouette
    { pos: [0.0, 0.145, -0.095], rot: [-0.68, 0, 0], r: 0.062, h: 0.21, mat: matHairBlackDark },
    { pos: [-0.082, 0.11, -0.095], rot: [-0.58, -0.25, 0.42], r: 0.052, h: 0.19, mat: matHairBlackDark },
    { pos: [0.082, 0.11, -0.095], rot: [-0.58, 0.25, -0.42], r: 0.052, h: 0.19, mat: matHairBlackDark },
    { pos: [0.0, 0.025, -0.132], rot: [-0.35, 0, Math.PI], r: 0.058, h: 0.18, mat: matHairBlackDark },
  ];

  for (const sp of spikyHairSpecs) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 4), sp.mat);
    spike.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    spike.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    spike.castShadow = true;
    hairGroup.add(spike);
  }

  // Floating Golden Halo (Angel form only, hovering smoothly above spiky hair!)
  const angelHalo = new THREE.Group();
  angelHalo.position.set(0, 0.34, -0.01);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 6, 18), matAngelGlow);
  haloRing.rotation.x = Math.PI / 2 - 0.14;
  const haloOuterGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.008, 5, 18),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.55 }),
  );
  haloOuterGlow.rotation.x = Math.PI / 2 - 0.14;
  angelHalo.add(haloRing, haloOuterGlow);
  head.add(angelHalo);
  angelParts.push(angelHalo);

  // --- 2. COMPLETELY TRANSFORMED DEMON HEAD (Sculpted Demonic Skull, Hinged Fanged Jaw, Glowing Red Eyes, Curved Horns!) ---
  const demonHeadGroup = new THREE.Group();
  head.add(demonHeadGroup);
  demonParts.push(demonHeadGroup);

  // Upper demonic cranium & elongated predator snout (NO human face!)
  const demonCranium = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.17, 0.24), matDemonSkull);
  demonCranium.position.set(0, 0.045, 0.015);
  demonCranium.castShadow = true;
  demonHeadGroup.add(demonCranium);

  const demonSnout = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.095, 0.12), matDemonSkull);
  demonSnout.position.set(0, -0.015, 0.135);
  demonHeadGroup.add(demonSnout);

  // Sharp predatory brow ridge & cheekbones
  ([-1, 1] as const).forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.036, 0.085), matDemonArmor);
    brow.position.set(side * 0.062, 0.065, 0.135);
    brow.rotation.z = side * 0.28;
    demonHeadGroup.add(brow);

    // Piercing glowing crimson demonic eyes recessed beneath angry brow
    const dEye = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.024), demonEmissiveMat);
    dEye.position.set(side * 0.058, 0.036, 0.155);
    dEye.rotation.z = side * 0.24;
    demonHeadGroup.add(dEye);

    // Jagged lateral cheek blades
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.11, 4), matDemonArmor);
    cheek.position.set(side * 0.118, -0.01, 0.065);
    cheek.rotation.set(0.35, 0, -side * 1.15);
    demonHeadGroup.add(cheek);
  });

  // Upper jaw jagged triangular fangs (7 sharp teeth!)
  for (let i = -3; i <= 3; i++) {
    const isCanine = Math.abs(i) === 2;
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(isCanine ? 0.016 : 0.012, isCanine ? 0.052 : 0.034, 4),
      matDemonFang,
    );
    fang.rotation.x = Math.PI;
    fang.position.set(i * 0.024, -0.068, 0.175 - Math.abs(i) * 0.012);
    demonHeadGroup.add(fang);
  }

  // Articulated Hinged Demonic Lower Jaw (opens wide on roars, claws & attacks!)
  const demonJaw = new THREE.Group();
  demonJaw.position.set(0, -0.068, 0.02);
  demonHeadGroup.add(demonJaw);

  const jawBody = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.068, 0.19), matDemonJawBone);
  jawBody.position.set(0, -0.032, 0.075);
  demonJaw.add(jawBody);

  const jawChinPoint = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.065, 4), matDemonArmor);
  jawChinPoint.rotation.x = Math.PI * 0.85;
  jawChinPoint.position.set(0, -0.06, 0.15);
  demonJaw.add(jawChinPoint);

  // Dark glowing inner maw throat
  const innerMaw = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.032, 0.11), demonEmissiveMat);
  innerMaw.position.set(0, -0.004, 0.075);
  demonJaw.add(innerMaw);

  // Lower jaw jagged fangs interlocking upward
  for (let i = -2; i <= 2; i++) {
    const isCanine = Math.abs(i) === 2;
    const lFang = new THREE.Mesh(
      new THREE.ConeGeometry(isCanine ? 0.015 : 0.011, isCanine ? 0.048 : 0.032, 4),
      matDemonFang,
    );
    lFang.position.set(i * 0.026, 0.014, 0.15 - Math.abs(i) * 0.012);
    demonJaw.add(lFang);
  }

  // Twin Prominent Curved Crimson Demonic Horns (separate sub-group so they sprout dynamically on transform!)
  const demonHorns = new THREE.Group();
  demonHeadGroup.add(demonHorns);

  ([-1, 1] as const).forEach((side) => {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.17, 5), matDemonArmor);
    hornBase.position.set(side * 0.092, 0.165, 0.06);
    hornBase.rotation.set(0.32, 0, -side * 0.34);
    demonHorns.add(hornBase);

    const hornMid = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.21, 5), matDemonHorn);
    hornMid.position.set(side * 0.135, 0.27, 0.095);
    hornMid.rotation.set(0.45, 0, -side * 0.12);
    hornMid.castShadow = true;
    demonHorns.add(hornMid);

    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 4), demonEmissiveMat);
    hornTip.position.set(side * 0.142, 0.375, 0.14);
    hornTip.rotation.set(0.62, 0, side * 0.14);
    demonHorns.add(hornTip);
  });

  // Wild swept-back dark demonic hair crest behind the horns
  const demonHairSpecs: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number }[] = [
    { pos: [0, 0.165, -0.055], rot: [-0.55, 0, 0], r: 0.068, h: 0.24 },
    { pos: [-0.08, 0.14, -0.065], rot: [-0.45, -0.2, 0.45], r: 0.056, h: 0.22 },
    { pos: [0.08, 0.14, -0.065], rot: [-0.45, 0.2, -0.45], r: 0.056, h: 0.22 },
    { pos: [-0.125, 0.075, -0.04], rot: [-0.25, 0, 0.92], r: 0.048, h: 0.19 },
    { pos: [0.125, 0.075, -0.04], rot: [-0.25, 0, -0.92], r: 0.048, h: 0.19 },
    { pos: [0, 0.04, -0.135], rot: [-0.42, 0, Math.PI], r: 0.062, h: 0.19 },
  ];
  for (const dh of demonHairSpecs) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(dh.r, dh.h, 4), matHairBlackDark);
    spike.position.set(dh.pos[0], dh.pos[1], dh.pos[2]);
    spike.rotation.set(dh.rot[0], dh.rot[1], dh.rot[2]);
    demonHeadGroup.add(spike);
  }

  // =========================================================================
  // ARTICULATED ARMS (Human sleeves+gloves / Demon armored claws / Angel white-gold gauntlets)
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.415, 0);
    torso.add(shoulder);

    // -- Human Upper Arm
    const hUpper = new THREE.Group();
    const hDelt = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.12, 0.13), matJacket);
    hDelt.castShadow = true;
    const hSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.23, 0.12), matJacket);
    hSleeve.position.y = -0.135;
    hSleeve.castShadow = true;
    const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26, 0.038), matWhite);
    hStripe.position.set(side * 0.057, -0.115, 0);
    hUpper.add(hDelt, hSleeve, hStripe);
    shoulder.add(hUpper);
    humanParts.push(hUpper);

    // -- Demon Upper Arm (spiky organic pauldron + glowing crimson vein)
    const dUpper = new THREE.Group();
    const dPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.135, 0.155), matDemonArmor);
    dPauldron.rotation.z = -side * 0.22;
    dPauldron.castShadow = true;
    const dPauldronSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), matDemonArmor);
    dPauldronSpike.position.set(side * 0.095, 0.055, 0);
    dPauldronSpike.rotation.z = -side * 1.1;
    const dBicep = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.235, 0.125), matDemonArmor);
    dBicep.position.y = -0.138;
    const dVein = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.032), demonEmissiveMat);
    dVein.position.set(side * 0.058, -0.13, 0.02);
    dUpper.add(dPauldron, dPauldronSpike, dBicep, dVein);
    shoulder.add(dUpper);
    demonParts.push(dUpper);

    // -- Angel Upper Arm (winged white-and-gold celestial pauldron)
    const aUpper = new THREE.Group();
    const aPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.125, 0.152), matAngelWhite);
    aPauldron.rotation.z = -side * 0.18;
    aPauldron.castShadow = true;
    const aGoldRim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.034, 0.16), matAngelGold);
    aGoldRim.position.y = -0.055;
    aGoldRim.rotation.z = -side * 0.18;
    const aSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.23, 0.118), matAngelWhite);
    aSleeve.position.y = -0.138;
    aUpper.add(aPauldron, aGoldRim, aSleeve);
    shoulder.add(aUpper);
    angelParts.push(aUpper);

    // ELBOW
    const elbow = new THREE.Group();
    elbow.position.y = -0.255;
    shoulder.add(elbow);

    // -- Human Forearm & Fingerless Combat Glove
    const hLower = new THREE.Group();
    const hCuff = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.088, 0.126), matJacketDark);
    hCuff.position.y = -0.02;
    const hCuffStripe = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.025, 0.13), matWhite);
    hCuffStripe.position.y = 0.012;
    const hForearm = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.16, 0.088), matSkin);
    hForearm.position.y = -0.135;
    hLower.add(hCuff, hCuffStripe, hForearm);
    elbow.add(hLower);
    humanParts.push(hLower);

    // -- Demon Forearm (armored organic bracer + glowing crimson edge)
    const dLower = new THREE.Group();
    const dBracer = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.24, 0.122), matDemonArmor);
    dBracer.position.y = -0.12;
    dBracer.castShadow = true;
    const dElbowFin = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 4), matDemonArmor);
    dElbowFin.position.set(side * 0.055, -0.02, -0.06);
    dElbowFin.rotation.x = -0.95;
    const dForeVein = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.19, 0.03), demonEmissiveMat);
    dForeVein.position.set(side * 0.058, -0.125, 0.025);
    dLower.add(dBracer, dElbowFin, dForeVein);
    elbow.add(dLower);
    demonParts.push(dLower);

    // -- Angel Forearm (white & gold celestial gauntlet)
    const aLower = new THREE.Group();
    const aGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.23, 0.116), matAngelWhite);
    aGauntlet.position.y = -0.118;
    aGauntlet.castShadow = true;
    const aGoldCuff = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.048, 0.124), matAngelGold);
    aGoldCuff.position.y = -0.03;
    const aGoldWrist = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.038, 0.122), matAngelGold);
    aGoldWrist.position.y = -0.21;
    aLower.add(aGauntlet, aGoldCuff, aGoldWrist);
    elbow.add(aLower);
    angelParts.push(aLower);

    // HAND
    const hand = new THREE.Group();
    hand.position.y = -0.24;
    elbow.add(hand);

    // -- Human Glove
    const hHand = new THREE.Group();
    const hWrist = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.046, 0.094), matDark);
    hWrist.position.y = 0.028;
    const hGlove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.09), matDark);
    hGlove.position.y = -0.018;
    const hFingers = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.044, 0.078), matSkin);
    hFingers.position.y = -0.074;
    hHand.add(hWrist, hGlove, hFingers);
    hand.add(hHand);
    humanParts.push(hHand);

    // -- Demon Clawed Hand (3 razor-sharp glowing crimson-black claws!)
    const dHand = new THREE.Group();
    const dPalm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.098), matDemonArmor);
    dPalm.position.y = -0.015;
    dHand.add(dPalm);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.145, 4), matDemonClaw);
      claw.rotation.x = Math.PI - 0.18;
      claw.position.set(c * 0.032, -0.11, 0.025);
      dHand.add(claw);
    }
    hand.add(dHand);
    demonParts.push(dHand);

    // -- Angel Armored Hand
    const aHand = new THREE.Group();
    const aPalm = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.092, 0.092), matAngelGold);
    aPalm.position.y = -0.02;
    const aKnuckles = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.026, 0.098), matAngelGlow);
    aKnuckles.position.y = -0.055;
    aHand.add(aPalm, aKnuckles);
    hand.add(aHand);
    angelParts.push(aHand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // ARTICULATED LEGS (Human cargo pants / Demon organic greaves / Angel white-gold boots)
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.06, 0);
    pelvis.add(hip);

    // -- Human Thigh
    const hThighGrp = new THREE.Group();
    const hThigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.41, 0.16), matPants);
    hThigh.position.y = -0.205;
    hThigh.castShadow = true;
    const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.4, 0.038), matWhite);
    hStripe.position.set(side * 0.076, -0.205, 0.008);
    const hPocket = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.135, 0.11), matJacketDark);
    hPocket.position.set(side * 0.085, -0.22, 0);
    hThighGrp.add(hThigh, hStripe, hPocket);
    hip.add(hThighGrp);
    humanParts.push(hThighGrp);

    // -- Demon Thigh
    const dThighGrp = new THREE.Group();
    const dThigh = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.415, 0.168), matDemonArmor);
    dThigh.position.y = -0.205;
    dThigh.castShadow = true;
    const dThighGlow = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.036), demonEmissiveMat);
    dThighGlow.position.set(side * 0.078, -0.205, 0.032);
    dThighGrp.add(dThigh, dThighGlow);
    hip.add(dThighGrp);
    demonParts.push(dThighGrp);

    // -- Angel Thigh
    const aThighGrp = new THREE.Group();
    const aThigh = new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.41, 0.156), matAngelUndersuit);
    aThigh.position.y = -0.205;
    aThigh.castShadow = true;
    const aThighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.25, 0.162), matAngelWhite);
    aThighPlate.position.y = -0.21;
    const aThighTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.036), matAngelGold);
    aThighTrim.position.set(side * 0.074, -0.21, 0.015);
    aThighGrp.add(aThigh, aThighPlate, aThighTrim);
    hip.add(aThighGrp);
    angelParts.push(aThighGrp);

    // KNEE
    const knee = new THREE.Group();
    knee.position.y = -0.41;
    hip.add(knee);

    // -- Human Shin
    const hShinGrp = new THREE.Group();
    const hShin = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.34, 0.146), matPants);
    hShin.position.y = -0.17;
    hShin.castShadow = true;
    const hShinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.33, 0.035), matWhite);
    hShinStripe.position.set(side * 0.07, -0.17, 0.008);
    const hAnkle = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.078, 0.12), matDark);
    hAnkle.position.y = -0.355;
    hShinGrp.add(hShin, hShinStripe, hAnkle);
    knee.add(hShinGrp);
    humanParts.push(hShinGrp);

    // -- Demon Shin
    const dShinGrp = new THREE.Group();
    const dKneeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.12, 4), matDemonArmor);
    dKneeSpike.position.set(0, -0.02, 0.09);
    dKneeSpike.rotation.x = 0.65;
    const dShin = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.37, 0.154), matDemonArmor);
    dShin.position.y = -0.185;
    dShin.castShadow = true;
    const dShinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.28, 0.028), demonEmissiveMat);
    dShinGlow.position.set(0, -0.185, 0.078);
    dShinGrp.add(dKneeSpike, dShin, dShinGlow);
    knee.add(dShinGrp);
    demonParts.push(dShinGrp);

    // -- Angel Shin (White & Gold Greave + Gold Knee Guard)
    const aShinGrp = new THREE.Group();
    const aKneeGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), matAngelGold);
    aKneeGuard.scale.set(1.0, 1.15, 0.65);
    aKneeGuard.position.set(0, -0.02, 0.078);
    const aShin = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.365, 0.148), matAngelWhite);
    aShin.position.y = -0.185;
    aShin.castShadow = true;
    const aShinGold = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.026), matAngelGold);
    aShinGold.position.set(0, -0.185, 0.074);
    aShinGrp.add(aKneeGuard, aShin, aShinGold);
    knee.add(aShinGrp);
    angelParts.push(aShinGrp);

    // FOOT (grounded flush at y = 0!)
    const foot = new THREE.Group();
    foot.position.set(0, -0.47, 0.04);
    knee.add(foot);

    // -- Human Sneaker
    const hFoot = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.265), matWhite);
    sole.position.set(0, 0.024, 0.01);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.078, 0.232), matJacket);
    upper.position.set(0, 0.084, 0);
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.048, 0.078), matDark);
    toeCap.position.set(0, 0.07, 0.098);
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.038, 0.078), matWhite);
    laces.position.set(0, 0.11, 0.046);
    hFoot.add(sole, upper, toeCap, laces);
    foot.add(hFoot);
    humanParts.push(hFoot);

    // -- Demon Clawed Boot
    const dFoot = new THREE.Group();
    const dBoot = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.11, 0.26), matDemonArmor);
    dBoot.position.set(0, 0.056, 0.01);
    const dFootGlow = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.024, 0.22), demonEmissiveMat);
    dFootGlow.position.set(0, 0.042, 0.02);
    const dToeClawL = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 4), matDemonClaw);
    dToeClawL.rotation.x = Math.PI / 2;
    dToeClawL.position.set(-0.042, 0.032, 0.165);
    const dToeClawR = dToeClawL.clone();
    dToeClawR.position.x = 0.042;
    dFoot.add(dBoot, dFootGlow, dToeClawL, dToeClawR);
    foot.add(dFoot);
    demonParts.push(dFoot);

    // -- Angel White & Gold Celestial Boot
    const aFoot = new THREE.Group();
    const aSole = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.044, 0.265), matAngelGold);
    aSole.position.set(0, 0.022, 0.01);
    const aUpper = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.088, 0.238), matAngelWhite);
    aUpper.position.set(0, 0.086, 0.005);
    const aGoldToe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.052, 0.085), matAngelGold);
    aGoldToe.position.set(0, 0.068, 0.1);
    aFoot.add(aSole, aUpper, aGoldToe);
    foot.add(aFoot);
    angelParts.push(aFoot);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // ANIMATED RED SMOKE AURA (Demon Pact signature VFX!)
  // =========================================================================
  const demonSmokeGroup = new THREE.Group();
  const demonSmokeMat = new THREE.MeshBasicMaterial({
    color: '#dc2626',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const demonSmokeDarkMat = new THREE.MeshBasicMaterial({
    color: '#7f1d1d',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const demonSmokePuffs: MistushiSmokePuff[] = [];
  for (let i = 0; i < 16; i++) {
    const geom = new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.045, 0);
    const mesh = new THREE.Mesh(geom, i % 3 === 0 ? demonSmokeDarkMat : demonSmokeMat);
    demonSmokeGroup.add(mesh);
    demonSmokePuffs.push({
      mesh,
      angle: (i / 16) * Math.PI * 2,
      radius: 0.34 + (i % 4) * 0.08,
      baseY: (i / 16) * 1.75,
      speed: 1.4 + (i % 3) * 0.55,
      riseSpeed: 0.65 + (i % 4) * 0.22,
      phase: i * 0.9,
    });
  }
  demonSmokeGroup.visible = false;
  root.add(demonSmokeGroup);

  // =========================================================================
  // REAL-TIME TRANSFORMATION VFX OVERLAYS (Demon Smoke Burst & Angel Light Pillar)
  // =========================================================================
  const demonTransformCloud = new THREE.Group();
  const demonTransformCloudMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  for (let i = 0; i < 10; i++) {
    const cMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.1, 0), demonTransformCloudMat);
    const a = (i / 10) * Math.PI * 2;
    cMesh.position.set(Math.cos(a) * 0.42, 0.3 + (i / 10) * 1.45, Math.sin(a) * 0.42);
    demonTransformCloud.add(cMesh);
  }
  demonTransformCloud.visible = false;
  root.add(demonTransformCloud);

  const angelTransformBeam = new THREE.Group();
  const angelTransformBeamMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 3.6, 12, 1, true), angelTransformBeamMat);
  beamCyl.position.y = 1.8;
  const beamRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 6, 20), angelTransformBeamMat);
  beamRing1.rotation.x = Math.PI / 2;
  beamRing1.position.y = 0.25;
  const beamRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.028, 6, 20), angelTransformBeamMat);
  beamRing2.rotation.x = Math.PI / 2;
  beamRing2.position.y = 1.45;
  angelTransformBeam.add(beamCyl, beamRing1, beamRing2);
  angelTransformBeam.visible = false;
  root.add(angelTransformBeam);

  // Angelic Regeneration soft golden ring aura
  const angelRegenAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.03, 6, 20),
    new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  angelRegenAura.rotation.x = Math.PI / 2;
  angelRegenAura.position.y = 0.9;
  angelRegenAura.visible = false;
  root.add(angelRegenAura);

  // Shield dome for defensive abilities (Proteção Celestial uses golden dome)
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.98, 1),
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    }),
  );
  shieldDome.position.set(0, basePelvisY + 0.22, 0);
  shieldDome.visible = false;
  root.add(shieldDome);

  // Default initial visibility: Human Form
  demonParts.forEach((p) => (p.visible = false));
  angelParts.forEach((p) => (p.visible = false));
  humanParts.forEach((p) => (p.visible = true));
  humanHeadGroup.visible = true;
  demonHeadGroup.visible = false;

  const mistushiRig: MistushiPactRig = {
    humanParts,
    demonParts,
    angelParts,
    humanHeadGroup,
    demonHeadGroup,
    demonJaw,
    demonHorns,
    humanSkullMesh,
    humanFaceMat,
    angelFaceMat,
    angelWingsGroup,
    leftWingInner: leftWing.inner,
    leftWingOuter: leftWing.outer,
    rightWingInner: rightWing.inner,
    rightWingOuter: rightWing.outer,
    angelHalo,
    angelCoattailL,
    angelCoattailR,
    demonSmokeGroup,
    demonSmokePuffs,
    demonSmokeMat,
    demonEmissiveMat,
    demonTransformCloud,
    demonTransformCloudMat,
    angelTransformBeam,
    angelTransformBeamMat,
    angelRegenAura,
    currentForm: 'human',
  };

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
    texturesToDispose.forEach((t) => t.dispose());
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
    mistushiRig,
    bodyMaterials,
    basePelvisY,
    height: 1.78,
    stance: 'poised',
    texturesToDispose,
    dispose,
  };
}

/**
 * Updates Mistushi's 3-form visuals, real-time morphing animations (Demon smoke + cranial/horn growth,
 * Angel golden light column + wing unfurl + halo rise), demonic jaw articulation, swirling red smoke aura,
 * and articulated angelic wing flapping / flight physics.
 */
export function animateMistushiRig(
  rig: ArticulatedCharacterRig,
  mRig: MistushiPactRig,
  state: MistushiAnimState,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
): void {
  const { pact, transformProgress, transformTarget, furyActive, regenActive } = state;
  const isTransforming = transformProgress > 0.01 && transformProgress < 0.99;

  // Determine active visible form (switches cleanly at midpoint 0.42 during real-time morph!)
  const visibleForm: MistushiPactForm = isTransforming
    ? transformProgress < 0.42
      ? mRig.currentForm
      : transformTarget
    : pact;

  if (!isTransforming) {
    mRig.currentForm = pact;
  }

  const isDemon = visibleForm === 'demon';
  const isAngel = visibleForm === 'angel';
  const isHuman = visibleForm === 'human';

  for (const p of mRig.humanParts) p.visible = isHuman;
  for (const p of mRig.demonParts) p.visible = isDemon;
  for (const p of mRig.angelParts) p.visible = isAngel;

  // Head swap: Demon completely replaces human face & skull; Angel keeps human face + golden eyes!
  mRig.humanHeadGroup.visible = !isDemon;
  mRig.demonHeadGroup.visible = isDemon;

  // Swap face material on human skull between reddish-brown (human) and glowing golden eyes (angel)
  const skullMats = mRig.humanSkullMesh.material as THREE.MeshStandardMaterial[];
  const targetFaceMat = isAngel ? mRig.angelFaceMat : mRig.humanFaceMat;
  if (skullMats[4] !== targetFaceMat) {
    skullMats[4] = targetFaceMat;
  }

  // Update ground aura ring & shield dome tint to match active pact
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  const shieldMat = rig.shieldDome.material as THREE.MeshBasicMaterial;
  if (isDemon) {
    auraMat.color.setHex(0xff1e2d);
    shieldMat.color.setHex(0xef4444);
  } else if (isAngel) {
    auraMat.color.setHex(0xfacc15);
    shieldMat.color.setHex(0xfbbf24);
  } else {
    auraMat.color.setHex(0xa855f7);
    shieldMat.color.setHex(0xc084fc);
  }

  // =========================================================================
  // REAL-TIME TRANSFORMATION VFX & PROGRESSIVE MORPHING
  // =========================================================================
  if (isTransforming && transformTarget === 'demon') {
    // Demon Transformation: red smoke envelops body -> jaw/head deforms -> horns sprout -> armor expands
    mRig.demonTransformCloud.visible = true;
    mRig.demonTransformCloud.position.y = airHeight;
    mRig.demonTransformCloud.rotation.y = elapsed * 4.5;
    const smokeEnv = Math.sin(transformProgress * Math.PI);
    mRig.demonTransformCloudMat.opacity = smokeEnv * 0.72;
    const expand = 0.72 + smokeEnv * 0.65;
    mRig.demonTransformCloud.scale.set(expand, 0.85 + smokeEnv * 0.4, expand);

    if (isDemon) {
      const growT = THREE.MathUtils.clamp((transformProgress - 0.42) / 0.58, 0, 1);
      const hornScale = THREE.MathUtils.lerp(0.15, 1.0, growT);
      mRig.demonHorns.scale.set(hornScale, hornScale, hornScale);
      mRig.demonJaw.rotation.x = Math.sin(growT * Math.PI) * 0.58; // Roar jaw open as transformation finishes!
    }
    // Dramatic hunched-to-roar transformation posture
    rig.torso.rotation.x = THREE.MathUtils.lerp(0.32, -0.18, transformProgress);
    rig.leftShoulder.rotation.z = -0.35 - smokeEnv * 0.65;
    rig.rightShoulder.rotation.z = 0.35 + smokeEnv * 0.65;
  } else {
    mRig.demonTransformCloud.visible = false;
    mRig.demonTransformCloudMat.opacity = 0;
    mRig.demonHorns.scale.set(1, 1, 1);
  }

  if (isTransforming && transformTarget === 'angel') {
    // Angel Transformation: golden light column -> armor materializes -> wings open -> halo ascends
    mRig.angelTransformBeam.visible = true;
    mRig.angelTransformBeam.position.y = airHeight;
    mRig.angelTransformBeam.rotation.y = elapsed * 2.8;
    const beamEnv = Math.sin(transformProgress * Math.PI);
    mRig.angelTransformBeamMat.opacity = beamEnv * 0.42;
    const beamWidth = 0.65 + (1 - transformProgress) * 0.55;
    mRig.angelTransformBeam.scale.set(beamWidth, 1.0, beamWidth);

    if (isAngel) {
      const openT = THREE.MathUtils.clamp((transformProgress - 0.42) / 0.58, 0, 1);
      mRig.angelHalo.position.y = THREE.MathUtils.lerp(0.62, 0.34, openT);
      mRig.angelHalo.scale.setScalar(THREE.MathUtils.lerp(0.25, 1.0, openT));
      mRig.angelWingsGroup.scale.setScalar(THREE.MathUtils.lerp(0.2, 1.0, openT));
    }
    // Graceful arms-open ascension posture
    rig.torso.rotation.x = -0.12 * beamEnv;
    rig.leftShoulder.rotation.z = -0.45 * beamEnv;
    rig.rightShoulder.rotation.z = 0.45 * beamEnv;
  } else {
    mRig.angelTransformBeam.visible = false;
    mRig.angelTransformBeamMat.opacity = 0;
    mRig.angelWingsGroup.scale.set(1, 1, 1);
    mRig.angelHalo.scale.set(1, 1, 1);
  }

  // =========================================================================
  // DEMON FORM: SWIRLING RED SMOKE AURA + PREDATOR JAW + AGGRESSIVE STANCE
  // =========================================================================
  mRig.demonSmokeGroup.visible = isDemon;
  if (isDemon) {
    const furyBoost = furyActive ? 1.55 : 1.0;
    mRig.demonEmissiveMat.emissiveIntensity = (furyActive ? 2.15 : 1.4) + Math.sin(elapsed * 9) * 0.28;
    mRig.demonSmokeMat.opacity = furyActive ? 0.54 : 0.38;

    for (const p of mRig.demonSmokePuffs) {
      const a = p.angle + elapsed * p.speed * furyBoost;
      const yCycle = (p.baseY + elapsed * p.riseSpeed * furyBoost) % 1.88;
      const r = p.radius * (0.85 + Math.sin(elapsed * 3.5 + p.phase) * 0.22);
      p.mesh.position.set(Math.cos(a) * r, airHeight + 0.14 + yCycle, Math.sin(a) * r);
      const s = Math.sin((yCycle / 1.88) * Math.PI) * (furyActive ? 1.28 : 1.0);
      p.mesh.scale.setScalar(Math.max(0.05, s));
      p.mesh.rotation.set(elapsed * 1.4 + p.phase, elapsed * 1.9, 0);
    }

    // Articulated Demon Jaw opens fiercely during strikes, charges, heavy blows, & victory roar
    let targetJawOpen = 0.08 + Math.sin(elapsed * 5.2) * 0.05;
    if (clip === 'heavy' || clip === 'cast' || clip === 'charge' || clip === 'victory') {
      targetJawOpen = 0.52 + Math.sin(clipTime * 16) * 0.1;
    } else if (clip === 'punch' || clip === 'kick' || clip === 'grab') {
      targetJawOpen = 0.36;
    } else if (clip === 'hit') {
      targetJawOpen = 0.44;
    } else if (clip === 'ko') {
      targetJawOpen = 0.14;
    }
    mRig.demonJaw.rotation.x = THREE.MathUtils.damp(mRig.demonJaw.rotation.x, targetJawOpen, 14, dt);

    // Aggressive hunched predator posture overlay in Demon Pact
    if (clip === 'idle' || clip === 'walk') {
      rig.torso.rotation.x += 0.16;
      rig.head.rotation.x -= 0.12;
      rig.leftElbow.rotation.x = Math.min(rig.leftElbow.rotation.x, -0.75);
      rig.rightElbow.rotation.x = Math.min(rig.rightElbow.rotation.x, -0.75);
    }
  }

  // =========================================================================
  // ANGEL FORM: ARTICULATED WING FLAPPING, AERIAL FLIGHT & FLOATING HALO
  // =========================================================================
  if (isAngel) {
    // Floating golden halo gently hovers & tilts above head
    if (!isTransforming) {
      mRig.angelHalo.position.y = 0.34 + Math.sin(elapsed * 4.2) * 0.025;
      mRig.angelHalo.rotation.y = elapsed * 1.2;
      mRig.angelHalo.rotation.z = Math.sin(elapsed * 2.4) * 0.08;
    }

    // Articulated wing motion depending on grounded vs flying vs dodging vs casting
    const isAirborne = airHeight > 0.14;
    let flapFreq = isAirborne ? 7.2 : 2.3;
    let flapAmp = isAirborne ? 0.44 : 0.09;
    let baseSweepY = isAirborne ? 0.36 : 0.48;
    let baseSpreadZ = isAirborne ? 0.18 : -0.04;
    let outerFoldY = isAirborne ? 0.14 : 0.32;

    if (clip === 'dodge' || clip === 'run') {
      flapFreq = 10.5;
      flapAmp = 0.34;
      baseSweepY = 0.72; // Swept back aerodynamically for high-speed aerial dodge
      outerFoldY = 0.25;
    } else if (clip === 'cast' || clip === 'heavy' || clip === 'victory') {
      flapFreq = 5.5;
      flapAmp = 0.22;
      baseSweepY = 0.08; // Wide majestic angelic wing spread!
      baseSpreadZ = 0.32;
      outerFoldY = -0.05;
    } else if (clip === 'block') {
      baseSweepY = -0.28; // Wings wrap slightly forward defensively!
      baseSpreadZ = 0.08;
      outerFoldY = 0.48;
    } else if (clip === 'ko') {
      flapAmp = 0.0;
      baseSweepY = 0.85;
      baseSpreadZ = -0.28;
      outerFoldY = 0.65;
    }

    const flap = Math.sin(elapsed * flapFreq) * flapAmp;
    const flapLag = Math.sin(elapsed * flapFreq - 0.75) * flapAmp * 0.72;

    // Left Wing (-X) & Right Wing (+X) symmetrical articulation
    mRig.leftWingInner.rotation.y = THREE.MathUtils.damp(
      mRig.leftWingInner.rotation.y,
      baseSweepY + flap,
      12,
      dt,
    );
    mRig.leftWingInner.rotation.z = THREE.MathUtils.damp(
      mRig.leftWingInner.rotation.z,
      baseSpreadZ + flap * 0.35,
      12,
      dt,
    );
    mRig.leftWingOuter.rotation.y = THREE.MathUtils.damp(
      mRig.leftWingOuter.rotation.y,
      outerFoldY + flapLag,
      12,
      dt,
    );

    mRig.rightWingInner.rotation.y = THREE.MathUtils.damp(
      mRig.rightWingInner.rotation.y,
      -(baseSweepY + flap),
      12,
      dt,
    );
    mRig.rightWingInner.rotation.z = THREE.MathUtils.damp(
      mRig.rightWingInner.rotation.z,
      -(baseSpreadZ + flap * 0.35),
      12,
      dt,
    );
    mRig.rightWingOuter.rotation.y = THREE.MathUtils.damp(
      mRig.rightWingOuter.rotation.y,
      -(outerFoldY + flapLag),
      12,
      dt,
    );

    // Coattails flutter smoothly while flying or sprinting
    const coatFlutter = (isAirborne || clip === 'run' ? 0.28 : 0.05) + Math.sin(elapsed * 6) * 0.06;
    mRig.angelCoattailL.rotation.x = coatFlutter;
    mRig.angelCoattailR.rotation.x = coatFlutter;

    // Divine Regeneration subtle radiant ascending ring
    mRig.angelRegenAura.visible = regenActive;
    if (regenActive) {
      const rMat = mRig.angelRegenAura.material as THREE.MeshBasicMaterial;
      const cycle = (elapsed * 1.4) % 1;
      mRig.angelRegenAura.position.y = airHeight + 0.15 + cycle * 1.6;
      rMat.opacity = Math.sin(cycle * Math.PI) * 0.65;
      mRig.angelRegenAura.scale.setScalar(0.85 + Math.sin(cycle * Math.PI) * 0.25);
    }
  } else {
    mRig.angelRegenAura.visible = false;
  }
}
