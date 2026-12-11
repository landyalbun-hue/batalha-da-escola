import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';
import type { ArticulatedCharacterRig } from './characterMesh';

function createPixelClothTexture(baseHex: string, lightHex: string, darkHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 32, 32);

  // Authentic PS1 low-res mottled textile shading blocks
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      const n = ((x * 13 + y * 29) % 11) / 11;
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

/**
 * Procedural low-res Academia Nexus Shield Emblem ("N") matching Morkai's chest & back badge.
 */
function createNexusShieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Outer lilac-white shield border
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

  // Inner deep purple shield fill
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

  // Bold serif "N" letter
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
 * Procedural low-res PS1 face texture for Morkai: warm tanned skin, sharp angled eyebrows,
 * expressive brown eyes, and a serious confident expression.
 */
function createMorkaiFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  // Base tanned skin with subtle low-poly shading
  ctx.fillStyle = '#dda67c';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#cf9368';
  ctx.fillRect(0, 0, 64, 12);
  ctx.fillRect(0, 52, 64, 12);
  ctx.fillStyle = '#e7b58c';
  ctx.fillRect(14, 16, 36, 30);

  // Confident serious angled eyebrows (brown)
  ctx.fillStyle = '#5c3818';
  // Left eyebrow
  ctx.beginPath();
  ctx.moveTo(10, 22);
  ctx.lineTo(27, 25);
  ctx.lineTo(26, 28);
  ctx.lineTo(10, 26);
  ctx.closePath();
  ctx.fill();
  // Right eyebrow
  ctx.beginPath();
  ctx.moveTo(54, 22);
  ctx.lineTo(37, 25);
  ctx.lineTo(38, 28);
  ctx.lineTo(54, 26);
  ctx.closePath();
  ctx.fill();

  // Expressive brown eyes
  const drawEye = (cx: number) => {
    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 7, 29, 14, 7);
    // Upper lash line
    ctx.fillStyle = '#18100c';
    ctx.fillRect(cx - 8, 28, 16, 3);
    // Warm chestnut-brown iris
    ctx.fillStyle = '#7c3a10';
    ctx.fillRect(cx - 4, 30, 8, 6);
    // Dark pupil
    ctx.fillStyle = '#1f0e06';
    ctx.fillRect(cx - 2, 31, 4, 4);
    // Tiny specular eye glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + 1, 30, 2, 2);
  };
  drawEye(20);
  drawEye(44);

  // Subtle nose bridge shadow
  ctx.fillStyle = '#bc7f56';
  ctx.fillRect(31, 37, 2, 7);
  ctx.fillRect(30, 43, 4, 2);

  // Serious confident mouth line
  ctx.fillStyle = '#73442b';
  ctx.fillRect(25, 50, 14, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

/**
 * Builds the official PS1 Low-Poly 3D model for Morkai (1.70m exact height).
 * Matches the attached reference sheets:
 * - Blonde angular Mod Cut hair with jagged irregular bangs
 * - Brown eyes, serious confident expression
 * - Purple Academia Nexus high-collar open jacket with white stripes & black undershirt
 * - Shield "N" emblem on left chest AND upper back
 * - Fingerless purple & black combat gloves
 * - Purple cargo pants with white side stripes, belt & silver buckle
 * - Purple, black & white sneakers
 */
export function buildMorkaiRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'Morkai_Root';

  const jacketTex = createPixelClothTexture('#4d1d82', '#6128a1', '#381361');
  const pantsTex = createPixelClothTexture('#3d1768', '#4c1e80', '#2b0f4c');
  const shieldTex = createNexusShieldTexture();
  const faceTex = createMorkaiFaceTexture();
  const texturesToDispose: THREE.Texture[] = [jacketTex, pantsTex, shieldTex, faceTex];

  const matSkin = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#dda67c', roughness: 0.78, metalness: 0.02, flatShading: true }),
  );
  const matFace = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.74, metalness: 0.02, flatShading: true }),
  );
  const matHairMain = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e3b04b', roughness: 0.62, metalness: 0.06, flatShading: true }),
  );
  const matHairDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#c48d2b', roughness: 0.68, metalness: 0.05, flatShading: true }),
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

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    matSkin,
    matFace,
    matHairMain,
    matHairDark,
    matJacket,
    matJacketDark,
    matShirt,
    matWhite,
    matPants,
    matDark,
    matSilver,
  ];

  // Exact 1.70m proportions: pelvis at 0.90m, legs down to y=0, crown of hair at 1.70m
  const basePelvisY = 0.9;

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Power aura ground ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.7, 16),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || '#9400FF',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.035;
  root.add(auraRing);

  // Pelvis / Waist + Black Belt + Silver Buckle + Right Hip Chain
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.21), matPants);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.052, 0.225), matDark);
  belt.position.y = 0.055;
  pelvis.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.022), matSilver);
  buckle.position.set(0, 0.055, 0.112);
  pelvis.add(buckle);

  const hipChain = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 5, 10, Math.PI), matSilver);
  hipChain.position.set(-0.145, 0.015, 0.04);
  hipChain.rotation.set(0.2, -0.5, Math.PI);
  pelvis.add(hipChain);

  // Torso: Black undershirt + Open Purple Nexus Jacket + High White-Trimmed Collar + Chest & Back "N" Shields
  const torso = new THREE.Group();
  torso.position.y = 0.075;
  pelvis.add(torso);

  // Inner black undershirt core
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.44, 0.205), matShirt);
  innerShirt.position.set(0, 0.22, 0);
  innerShirt.castShadow = true;
  torso.add(innerShirt);

  // Left & right open purple jacket front panels
  ([-1, 1] as const).forEach((side) => {
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.43, 0.115), matJacket);
    frontPanel.position.set(side * 0.125, 0.225, 0.068);
    frontPanel.castShadow = true;
    torso.add(frontPanel);

    // Crisp vertical white placket edge along jacket opening
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.425, 0.02), matWhite);
    placket.position.set(side * 0.062, 0.225, 0.122);
    torso.add(placket);

    // Diagonal white pocket trim near waist
    const pocketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.015, 0.018), matWhite);
    pocketTrim.position.set(side * 0.125, 0.11, 0.124);
    pocketTrim.rotation.z = side * 0.65;
    torso.add(pocketTrim);
  });

  // Back jacket shell
  const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.13), matJacket);
  backShell.position.set(0, 0.225, -0.052);
  backShell.castShadow = true;
  torso.add(backShell);

  // Bottom purple jacket hem band
  const jacketHem = new THREE.Mesh(new THREE.BoxGeometry(0.385, 0.055, 0.235), matJacketDark);
  jacketHem.position.set(0, 0.025, 0);
  torso.add(jacketHem);

  // White horizontal accent stripe on right chest (viewer's left, -X) matching reference
  const chestStripeR = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.032, 0.016), matWhite);
  chestStripeR.position.set(-0.125, 0.34, 0.124);
  torso.add(chestStripeR);

  // White shoulder-top yoke trim lines
  ([-1, 1] as const).forEach((side) => {
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.22), matWhite);
    yoke.position.set(side * 0.12, 0.44, 0.005);
    torso.add(yoke);
  });

  // Academia Nexus "N" Shield Emblem on LEFT CHEST (+X)
  const frontEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.088), matShield);
  frontEmblem.position.set(0.122, 0.335, 0.13);
  torso.add(frontEmblem);

  // Large Academia Nexus "N" Shield Emblem on UPPER BACK (-Z)
  const backEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.205), matShield);
  backEmblem.position.set(0, 0.28, -0.122);
  backEmblem.rotation.y = Math.PI;
  torso.add(backEmblem);

  // High Standing Purple Collar with Crisp White Top Rim
  const collarBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.03), matJacketDark);
  collarBack.position.set(0, 0.475, -0.075);
  const collarSideL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.085, 0.155), matJacket);
  collarSideL.position.set(0.085, 0.475, -0.005);
  const collarSideR = collarSideL.clone();
  collarSideR.position.x = -0.085;
  const collarTrimBack = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.016, 0.034), matWhite);
  collarTrimBack.position.set(0, 0.52, -0.075);
  const collarTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.16), matWhite);
  collarTrimL.position.set(0.085, 0.52, -0.005);
  const collarTrimR = collarTrimL.clone();
  collarTrimR.position.x = -0.085;
  torso.add(collarBack, collarSideL, collarSideR, collarTrimBack, collarTrimL, collarTrimR);

  // Neck + Sculpted Angular Head + Blonde Mod Cut Hair
  const neck = new THREE.Group();
  neck.position.y = 0.455;
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.085, 7), matSkin);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.175;
  neck.add(head);

  // Low-poly angular anime head with textured serious face on +Z
  const headMats = [matSkin, matSkin, matSkin, matSkin, matFace, matSkin];
  const skullMesh = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.215, 0.205), headMats);
  skullMesh.castShadow = true;
  head.add(skullMesh);

  // Sculpted angular anime chin
  const chinMesh = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.075, 5), matSkin);
  chinMesh.rotation.x = Math.PI;
  chinMesh.position.set(0, -0.118, 0.015);
  head.add(chinMesh);

  // Ears
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 0.042), matSkin);
    ear.position.set(side * 0.11, -0.005, -0.01);
    head.add(ear);
  });

  // =========================================================================
  // BLONDE ANGULAR MOD CUT HAIR (matching Morkai's reference sheets!)
  // =========================================================================
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  // Faceted polygonal hair crown volume
  const crownBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), matHairMain);
  crownBase.position.set(0, 0.075, -0.015);
  crownBase.scale.set(1.06, 0.85, 1.08);
  crownBase.castShadow = true;
  hairGroup.add(crownBase);

  // Shaggy irregular jagged bangs across forehead (signature Mod Cut silhouette!)
  const bangSpecs: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number; dark?: boolean }[] = [
    // Center prominent jagged bang between eyes
    { pos: [0.008, 0.055, 0.118], rot: [0.22, 0, Math.PI + 0.06], r: 0.036, h: 0.135 },
    // Left-center & right-center irregular bangs
    { pos: [-0.048, 0.062, 0.115], rot: [0.24, -0.1, Math.PI - 0.18], r: 0.038, h: 0.13 },
    { pos: [0.058, 0.06, 0.112], rot: [0.24, 0.1, Math.PI + 0.2], r: 0.036, h: 0.125 },
    // Outer sweeping temple bangs framing the face
    { pos: [-0.098, 0.032, 0.094], rot: [0.16, -0.25, Math.PI - 0.22], r: 0.042, h: 0.165, dark: true },
    { pos: [0.102, 0.034, 0.092], rot: [0.16, 0.25, Math.PI + 0.22], r: 0.042, h: 0.16, dark: true },
    // Flared side Mod Cut wing locks above/behind ears
    { pos: [-0.128, 0.055, 0.015], rot: [0.06, 0, Math.PI - 0.56], r: 0.044, h: 0.165 },
    { pos: [0.128, 0.055, 0.015], rot: [0.06, 0, Math.PI + 0.56], r: 0.044, h: 0.165 },
    { pos: [-0.126, 0.008, -0.025], rot: [-0.12, 0, Math.PI - 0.42], r: 0.04, h: 0.155, dark: true },
    { pos: [0.126, 0.008, -0.025], rot: [-0.12, 0, Math.PI + 0.42], r: 0.04, h: 0.155, dark: true },
    // Upper crown layered spiky mod-cut flares
    { pos: [-0.088, 0.125, 0.032], rot: [0.18, 0, 0.72], r: 0.044, h: 0.145 },
    { pos: [0.092, 0.122, 0.028], rot: [0.16, 0, -0.74], r: 0.044, h: 0.145 },
    { pos: [0.0, 0.148, -0.02], rot: [-0.25, 0, 0.08], r: 0.048, h: 0.135 },
    // Shaggy layered back & nape Mod Cut locks
    { pos: [0.0, 0.045, -0.128], rot: [-0.32, 0, Math.PI], r: 0.052, h: 0.185, dark: true },
    { pos: [-0.068, 0.042, -0.118], rot: [-0.3, -0.25, Math.PI - 0.22], r: 0.046, h: 0.175, dark: true },
    { pos: [0.068, 0.042, -0.118], rot: [-0.3, 0.25, Math.PI + 0.22], r: 0.046, h: 0.175, dark: true },
    { pos: [0.0, -0.035, -0.12], rot: [-0.18, 0, Math.PI], r: 0.048, h: 0.135, dark: true },
    { pos: [-0.058, -0.03, -0.105], rot: [-0.16, 0, Math.PI - 0.18], r: 0.04, h: 0.125, dark: true },
    { pos: [0.058, -0.03, -0.105], rot: [-0.16, 0, Math.PI + 0.18], r: 0.04, h: 0.125, dark: true },
  ];

  for (const b of bangSpecs) {
    const lock = new THREE.Mesh(
      new THREE.ConeGeometry(b.r, b.h, 4),
      b.dark ? matHairDark : matHairMain,
    );
    lock.position.set(b.pos[0], b.pos[1], b.pos[2]);
    lock.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    lock.castShadow = true;
    hairGroup.add(lock);
  }

  // =========================================================================
  // ARTICULATED ARMS (Purple jacket sleeves w/ white stripes, rolled cuffs, fingerless gloves)
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.4, 0);
    torso.add(shoulder);

    // Shoulder sleeve cap + white shoulder stripe
    const deltoid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.115, 0.125), matJacket);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.115), matJacket);
    upperSleeve.position.y = -0.13;
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    const outerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.25, 0.036), matWhite);
    outerStripe.position.set(side * 0.055, -0.11, 0);
    shoulder.add(outerStripe);

    // Bunched/rolled jacket cuff around elbow with white diagonal band
    const elbow = new THREE.Group();
    elbow.position.y = -0.245;
    shoulder.add(elbow);

    const rolledCuff = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.085, 0.122), matJacketDark);
    rolledCuff.position.y = -0.02;
    elbow.add(rolledCuff);

    const cuffStripe = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.025, 0.126), matWhite);
    cuffStripe.position.y = 0.01;
    elbow.add(cuffStripe);

    // Exposed athletic tanned forearm
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.155, 0.086), matSkin);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Fingerless purple & black combat glove
    const hand = new THREE.Group();
    hand.position.y = -0.23;
    elbow.add(hand);

    const gloveWrist = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.092), matDark);
    gloveWrist.position.y = 0.028;
    const gloveBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.068, 0.088), matJacket);
    gloveBody.position.y = -0.018;
    const gloveKnuckleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.092), matDark);
    gloveKnuckleTrim.position.y = -0.048;
    // Exposed tanned fingers below fingerless glove!
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.042, 0.076), matSkin);
    fingers.position.y = -0.074;
    hand.add(gloveWrist, gloveBody, gloveKnuckleTrim, fingers);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // ARTICULATED LEGS (Purple cargo pants + white outer stripes + purple/black/white sneakers)
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.06, 0);
    pelvis.add(hip);

    // Thigh (purple cargo pants)
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.39, 0.155), matPants);
    thigh.position.y = -0.195;
    thigh.castShadow = true;
    hip.add(thigh);

    // Crisp white outer vertical stripe on thigh
    const thighStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.385, 0.036), matWhite);
    thighStripe.position.set(side * 0.074, -0.195, 0.008);
    hip.add(thighStripe);

    // Sculpted 3D Cargo Side Pocket on outer thigh
    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.105), matJacketDark);
    cargoPocket.position.set(side * 0.082, -0.21, 0);
    hip.add(cargoPocket);

    const knee = new THREE.Group();
    knee.position.y = -0.39;
    hip.add(knee);

    // Shin (tapered purple pants)
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.32, 0.142), matPants);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);

    const shinStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.31, 0.034), matWhite);
    shinStripe.position.set(side * 0.068, -0.16, 0.008);
    knee.add(shinStripe);

    // Black tapered ankle cuff
    const ankleCuff = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.075, 0.116), matDark);
    ankleCuff.position.y = -0.335;
    knee.add(ankleCuff);

    // Chunky PS1 Purple, Black & White Sneaker (grounded flush at y = 0!)
    const foot = new THREE.Group();
    foot.position.set(0, -0.45, 0.04);
    knee.add(foot);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.048, 0.255), matWhite);
    sole.position.set(0, 0.024, 0.01);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.075, 0.225), matJacket);
    upper.position.set(0, 0.082, 0);
    upper.castShadow = true;
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.046, 0.075), matDark);
    toeCap.position.set(0, 0.068, 0.095);
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.075), matWhite);
    laces.position.set(0, 0.106, 0.045);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.042, 0.04), matWhite);
    tongue.position.set(0, 0.125, 0.008);
    foot.add(sole, upper, toeCap, laces, tongue);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Shield dome for defensive abilities
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.95, 1),
    new THREE.MeshBasicMaterial({
      color: '#D54AFF',
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    }),
  );
  shieldDome.position.set(0, basePelvisY + 0.2, 0);
  shieldDome.visible = false;
  root.add(shieldDome);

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
    bodyMaterials,
    basePelvisY,
    height: 1.7,
    stance: 'poised',
    texturesToDispose,
    dispose,
  };
}
