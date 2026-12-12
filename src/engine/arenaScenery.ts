import * as THREE from 'three';
import { applyPS1Material } from './ps1Textures';

/**
 * ============================================================================
 * ARENA SCENERY & EXPRESSIVE PNG CROWD LIBRARY (PS1 / PS2 LOW-POLY 3D)
 * - Expressive transparent PNG cutout crowd spectators with faces & reactions
 * - Detailed composite 3D Houses, Cars, Giant Academia Nexus School & Trees
 * - Crisp CanvasTexture Jumbotrons, Skylines, and Island Horizon Backdrops
 * ============================================================================
 */

export interface PngCrowdPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale?: number;
  phase?: number;
  variant?: number;
}

export interface PngCrowdController {
  group: THREE.Group;
  update: (dt: number, elapsed: number, excitement: number) => void;
  dispose: () => void;
}

interface SpectatorArchetype {
  name: string;
  skin: string;
  hair: string;
  hairStyle: 'spiky' | 'ponytail' | 'bob' | 'mod' | 'headband' | 'beanie' | 'long' | 'twin';
  outfitMain: string;
  outfitAccent: string;
  eyeColor: string;
  hasGlasses?: boolean;
  hasSign?: string;
  signColor?: string;
}

const SPECTATOR_ARCHETYPES: SpectatorArchetype[] = [
  {
    name: 'nexus_boy',
    skin: '#f5cfa8',
    hair: '#1e293b',
    hairStyle: 'spiky',
    outfitMain: '#4c1d95',
    outfitAccent: '#e2e8f0',
    eyeColor: '#2563eb',
    hasSign: 'NEXUS!',
    signColor: '#facc15',
  },
  {
    name: 'nexus_girl',
    skin: '#f7d7b8',
    hair: '#eab308',
    hairStyle: 'ponytail',
    outfitMain: '#581c87',
    outfitAccent: '#facc15',
    eyeColor: '#16a34a',
  },
  {
    name: 'crimson_fan',
    skin: '#d9a47a',
    hair: '#7f1d1d',
    hairStyle: 'headband',
    outfitMain: '#dc2626',
    outfitAccent: '#fef08a',
    eyeColor: '#b91c1c',
    hasSign: 'GO!!',
    signColor: '#38bdf8',
  },
  {
    name: 'glasses_scholar',
    skin: '#f3cfb3',
    hair: '#334155',
    hairStyle: 'mod',
    outfitMain: '#1e3a8a',
    outfitAccent: '#38bdf8',
    eyeColor: '#0f172a',
    hasGlasses: true,
  },
  {
    name: 'emerald_student',
    skin: '#c48d63',
    hair: '#111827',
    hairStyle: 'bob',
    outfitMain: '#15803d',
    outfitAccent: '#f8fafc',
    eyeColor: '#7c2d12',
  },
  {
    name: 'street_beanie',
    skin: '#9d6844',
    hair: '#0f172a',
    hairStyle: 'beanie',
    outfitMain: '#ea580c',
    outfitAccent: '#1e293b',
    eyeColor: '#451a03',
  },
  {
    name: 'violet_cheer',
    skin: '#f6d5b8',
    hair: '#db2777',
    hairStyle: 'twin',
    outfitMain: '#be185d',
    outfitAccent: '#fbcfe8',
    eyeColor: '#9333ea',
    hasSign: '★',
    signColor: '#f472b6',
  },
  {
    name: 'cyan_jacket',
    skin: '#e5b892',
    hair: '#78350f',
    hairStyle: 'long',
    outfitMain: '#0284c7',
    outfitAccent: '#e0f2fe',
    eyeColor: '#0369a1',
  },
  {
    name: 'gold_vip',
    skin: '#f2cba6',
    hair: '#f8fafc',
    hairStyle: 'spiky',
    outfitMain: '#1e293b',
    outfitAccent: '#facc15',
    eyeColor: '#d97706',
  },
  {
    name: 'teal_casual',
    skin: '#b87d56',
    hair: '#451a03',
    hairStyle: 'headband',
    outfitMain: '#0f766e',
    outfitAccent: '#99f6e4',
    eyeColor: '#1e293b',
  },
];

/**
 * Generates a crisp alpha-transparent PNG-style anime/PS2 crowd spectator texture
 * with visible facial features, eyes, eyebrows, hairstyles, uniforms, and lively expressions.
 */
function renderSpectatorPngCanvas(
  arch: SpectatorArchetype,
  mood: 'cheer' | 'hype',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 192);

  const isHype = mood === 'hype';

  // Soft dark anime outline helper
  const strokeOutline = (lw = 3) => {
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#0f172a';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  };

  // --- LEGS / LOWER PANTS ---
  ctx.fillStyle = '#1e293b';
  strokeOutline(3);
  ctx.beginPath();
  ctx.roundRect(42, 138, 18, 48, 5);
  ctx.roundRect(68, 138, 18, 48, 5);
  ctx.fill();
  ctx.stroke();

  // Shoes
  ctx.fillStyle = arch.outfitAccent;
  ctx.beginPath();
  ctx.roundRect(38, 178, 24, 11, 4);
  ctx.roundRect(66, 178, 24, 11, 4);
  ctx.fill();
  ctx.stroke();

  // --- ARMS (raised cheering / waving!) ---
  const drawArm = (side: -1 | 1, raised: boolean) => {
    ctx.save();
    ctx.fillStyle = arch.outfitMain;
    strokeOutline(3);
    ctx.beginPath();
    if (raised) {
      const sx = side === -1 ? 36 : 92;
      const ex = side === -1 ? 16 : 112;
      ctx.moveTo(sx, 86);
      ctx.lineTo(ex, 44);
      ctx.lineTo(ex + side * 12, 49);
      ctx.lineTo(sx + side * 6, 98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hand
      ctx.fillStyle = arch.skin;
      ctx.beginPath();
      ctx.arc(ex + side * 5, 42, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const sx = side === -1 ? 34 : 94;
      ctx.roundRect(side === -1 ? sx - 12 : sx - 2, 84, 14, 48, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = arch.skin;
      ctx.beginPath();
      ctx.arc(side === -1 ? sx - 5 : sx + 5, 134, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // In normal mood, raise right arm; in hype mood, raise BOTH arms!
  drawArm(-1, isHype || arch.hairStyle === 'twin');
  drawArm(1, true);

  // Optional cheering mini-sign held in raised right hand
  if (arch.hasSign) {
    ctx.save();
    ctx.translate(106, 26);
    ctx.rotate(isHype ? 0.14 : 0.06);
    ctx.fillStyle = arch.signColor || '#facc15';
    strokeOutline(2.5);
    ctx.beginPath();
    ctx.roundRect(-22, -16, 44, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(arch.hasSign, 0, -4);
    ctx.restore();
  }

  // --- TORSO / JACKET ---
  ctx.fillStyle = arch.outfitMain;
  strokeOutline(3);
  ctx.beginPath();
  ctx.moveTo(34, 82);
  ctx.lineTo(94, 82);
  ctx.lineTo(90, 144);
  ctx.lineTo(38, 144);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner shirt & jacket stripes
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(57, 83, 14, 58);
  ctx.fillStyle = arch.outfitAccent;
  ctx.fillRect(54, 84, 4, 58);
  ctx.fillRect(70, 84, 4, 58);

  // Nexus shield badge on chest
  ctx.fillStyle = '#a855f7';
  ctx.beginPath();
  ctx.moveTo(76, 95);
  ctx.lineTo(86, 95);
  ctx.lineTo(86, 105);
  ctx.lineTo(81, 110);
  ctx.lineTo(76, 105);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // High collar
  ctx.fillStyle = arch.outfitMain;
  strokeOutline(2.5);
  ctx.beginPath();
  ctx.roundRect(48, 72, 32, 14, 4);
  ctx.fill();
  ctx.stroke();

  // --- NECK ---
  ctx.fillStyle = arch.skin;
  ctx.fillRect(57, 68, 14, 14);

  // --- BACK HAIR (for long/ponytail/twin) ---
  ctx.fillStyle = arch.hair;
  strokeOutline(3);
  if (arch.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(89, 54, 14, 24, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (arch.hairStyle === 'long') {
    ctx.beginPath();
    ctx.roundRect(35, 36, 58, 52, 16);
    ctx.fill();
    ctx.stroke();
  } else if (arch.hairStyle === 'twin') {
    ctx.beginPath();
    ctx.ellipse(31, 56, 11, 22, 0.25, 0, Math.PI * 2);
    ctx.ellipse(97, 56, 11, 22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // --- FACE / HEAD ---
  ctx.fillStyle = arch.skin;
  strokeOutline(3);
  ctx.beginPath();
  ctx.ellipse(64, 49, 23, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.beginPath();
  ctx.arc(40, 50, 5.5, 0, Math.PI * 2);
  ctx.arc(88, 50, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cheek blush
  ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
  ctx.beginPath();
  ctx.ellipse(49, 56, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(79, 56, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- EXPRESSIVE EYES ---
  const drawEye = (ex: number) => {
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 48, isHype ? 6.5 : 5.8, isHype ? 7.2 : 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iris
    ctx.fillStyle = arch.eyeColor;
    ctx.beginPath();
    ctx.arc(ex, 48.5, isHype ? 4.2 : 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 48.5, isHype ? 2.1 : 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Anime specular eye highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.8, 46.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (isHype) {
      ctx.beginPath();
      ctx.arc(ex + 1.8, 50.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawEye(54);
  drawEye(74);

  // Glasses
  if (arch.hasGlasses) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(46, 42, 15, 11);
    ctx.strokeRect(67, 42, 15, 11);
    ctx.beginPath();
    ctx.moveTo(61, 47);
    ctx.lineTo(67, 47);
    ctx.stroke();
  }

  // Expressive Eyebrows
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  if (isHype) {
    // Raised excited/shocked eyebrows
    ctx.moveTo(47, 38);
    ctx.quadraticCurveTo(54, 34, 60, 38);
    ctx.moveTo(68, 38);
    ctx.quadraticCurveTo(74, 34, 81, 38);
  } else {
    // Determined cheering eyebrows
    ctx.moveTo(48, 39);
    ctx.lineTo(60, 41);
    ctx.moveTo(80, 39);
    ctx.lineTo(68, 41);
  }
  ctx.stroke();

  // Nose
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(64, 52);
  ctx.lineTo(62.5, 56);
  ctx.stroke();

  // --- EXPRESSIVE MOUTH ---
  strokeOutline(2.2);
  if (isHype) {
    // Wide hyped cheering/shouting mouth
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(64, 63.5, 8.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Upper teeth & tongue
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(57, 58, 14, 3.2);
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.ellipse(64, 67, 5.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bright open smile
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(64, 60.5, 6.8, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(58, 60.8, 12, 2.4);
  }

  // --- FRONT HAIR / BANGS / HEADGEAR ---
  ctx.fillStyle = arch.hair;
  strokeOutline(2.8);
  ctx.beginPath();
  if (arch.hairStyle === 'spiky') {
    ctx.moveTo(39, 44);
    ctx.lineTo(34, 24);
    ctx.lineTo(48, 30);
    ctx.lineTo(54, 14);
    ctx.lineTo(65, 25);
    ctx.lineTo(76, 13);
    ctx.lineTo(82, 29);
    ctx.lineTo(95, 24);
    ctx.lineTo(89, 44);
    ctx.lineTo(79, 36);
    ctx.lineTo(70, 41);
    ctx.lineTo(64, 34);
    ctx.lineTo(56, 41);
    ctx.lineTo(48, 36);
    ctx.closePath();
  } else if (arch.hairStyle === 'beanie') {
    // Cool street beanie hat
    ctx.fillStyle = arch.outfitAccent;
    ctx.moveTo(39, 41);
    ctx.quadraticCurveTo(64, 11, 89, 41);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = arch.outfitMain;
    ctx.beginPath();
    ctx.roundRect(38, 33, 52, 9, 4);
  } else {
    // Stylish anime bangs
    ctx.moveTo(39, 45);
    ctx.quadraticCurveTo(42, 18, 64, 18);
    ctx.quadraticCurveTo(86, 18, 89, 45);
    ctx.lineTo(80, 36);
    ctx.lineTo(73, 42);
    ctx.lineTo(65, 34);
    ctx.lineTo(57, 42);
    ctx.lineTo(48, 35);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Headband
  if (arch.hairStyle === 'headband') {
    ctx.fillStyle = arch.outfitAccent;
    ctx.fillRect(40, 31, 48, 6);
    ctx.strokeRect(40, 31, 48, 6);
  }

  // Hype sparks around head when cheering intensely!
  if (isHype) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, 20);
    ctx.lineTo(31, 27);
    ctx.moveTo(26, 12);
    ctx.lineTo(33, 21);
    ctx.moveTo(18, 30);
    ctx.lineTo(28, 33);
    ctx.stroke();
  }

  return canvas;
}

/**
 * Populates a 3D group with animated, expressive PNG cutout crowd spectators.
 * Shares textures & geometries cleanly across all spectators for high FPS!
 */
export function populatePngCrowd(
  placements: PngCrowdPlacement[],
  options?: { baseWidth?: number; baseHeight?: number },
): PngCrowdController {
  const group = new THREE.Group();
  const baseW = options?.baseWidth ?? 1.05;
  const baseH = options?.baseHeight ?? 1.58;

  const planeGeo = new THREE.PlaneGeometry(baseW, baseH);
  // Shift pivot to feet so scaling and bouncing happen cleanly from the ground!
  planeGeo.translate(0, baseH * 0.5, 0);

  const cheerMats: THREE.MeshLambertMaterial[] = [];
  const hypeMats: THREE.MeshLambertMaterial[] = [];
  const createdTextures: THREE.CanvasTexture[] = [];

  for (let i = 0; i < SPECTATOR_ARCHETYPES.length; i++) {
    const arch = SPECTATOR_ARCHETYPES[i];
    const cheerTex = new THREE.CanvasTexture(renderSpectatorPngCanvas(arch, 'cheer'));
    cheerTex.colorSpace = THREE.SRGBColorSpace;
    cheerTex.magFilter = THREE.LinearFilter;
    cheerTex.minFilter = THREE.LinearMipmapLinearFilter;
    createdTextures.push(cheerTex);

    const hypeTex = new THREE.CanvasTexture(renderSpectatorPngCanvas(arch, 'hype'));
    hypeTex.colorSpace = THREE.SRGBColorSpace;
    hypeTex.magFilter = THREE.LinearFilter;
    hypeTex.minFilter = THREE.LinearMipmapLinearFilter;
    createdTextures.push(hypeTex);

    cheerMats.push(
      new THREE.MeshLambertMaterial({
        map: cheerTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.24,
      }),
    );
    hypeMats.push(
      new THREE.MeshLambertMaterial({
        map: hypeTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        emissive: new THREE.Color('#fffbeb'),
        emissiveIntensity: 0.34,
      }),
    );
  }

  interface LiveSpectator {
    mesh: THREE.Mesh;
    baseY: number;
    yaw: number;
    phase: number;
    scale: number;
    archIdx: number;
    isHyped: boolean;
  }

  const liveList: LiveSpectator[] = [];
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const archIdx = (p.variant ?? i) % SPECTATOR_ARCHETYPES.length;
    const scale = p.scale ?? 1.0;
    const mesh = new THREE.Mesh(planeGeo, cheerMats[archIdx]);
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.y = p.yaw;
    mesh.scale.setScalar(scale);
    group.add(mesh);

    liveList.push({
      mesh,
      baseY: p.y,
      yaw: p.yaw,
      phase: p.phase ?? i * 1.17,
      scale,
      archIdx,
      isHyped: false,
    });
  }

  let animPhase = 0;
  let smoothExc = 0.25;

  return {
    group,
    update: (dt: number, _elapsed: number, excitement: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      smoothExc += (excitement - smoothExc) * Math.min(1, safeDt * 5.0);
      animPhase += safeDt * (4.2 + smoothExc * 6.4);
      const amp = 0.05 + smoothExc * 0.24;
      const hypeThreshold = 0.48;

      for (let i = 0; i < liveList.length; i++) {
        const s = liveList[i];
        const wave = Math.sin(animPhase + s.phase);
        const bounce = Math.abs(wave) * amp;
        s.mesh.position.y = s.baseY + bounce;
        s.mesh.rotation.z = Math.sin(animPhase * 0.65 + s.phase) * (0.04 + smoothExc * 0.08);

        // Dynamically switch PNG facial expression to wide-eyed hyped cheer on big impacts!
        const wantHype = smoothExc > hypeThreshold || (smoothExc > 0.3 && wave > 0.72);
        if (wantHype !== s.isHyped) {
          s.isHyped = wantHype;
          s.mesh.material = wantHype ? hypeMats[s.archIdx] : cheerMats[s.archIdx];
        }
      }
    },
    dispose: () => {
      planeGeo.dispose();
      cheerMats.forEach((m) => m.dispose());
      hypeMats.forEach((m) => m.dispose());
      createdTextures.forEach((t) => t.dispose());
    },
  };
}

/**
 * ============================================================================
 * CRISP CANVAS JUMBOTRON / SIGNAGE TEXTURE GENERATOR
 * ============================================================================
 */
export function createBannerTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  bgHex = '#090e1f',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.5, '#17203d');
  grad.addColorStop(1, bgHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Glowing frame border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 10; y < 120; y += 6) {
    ctx.fillRect(8, y, 496, 2);
  }

  // Left & right Nexus shield emblems
  const drawMiniShield = (cx: number) => {
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 34);
    ctx.lineTo(cx + 18, 34);
    ctx.lineTo(cx + 18, 70);
    ctx.lineTo(cx, 92);
    ctx.lineTo(cx - 18, 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#090e1f';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, 60);
  };
  drawMiniShield(44);
  drawMiniShield(468);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);

  // Subtitle text
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px sans-serif';
  ctx.fillText(subtitle, 256, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * ============================================================================
 * DETAILED COMPOSITE 3D HOUSE MODEL
 * Multi-part PS1/PS2 house: foundation, walls, corner trim, pitched gable roof,
 * chimney, front porch + door, framed glowing windows, balcony & flower trim.
 * ============================================================================
 */
export interface DetailedHouseOptions {
  wallHex?: string;
  roofHex?: string;
  trimHex?: string;
  stories?: 1 | 2;
  nightGlow?: boolean;
  ruined?: boolean;
  scale?: number;
}

export function buildDetailedHouse(opts: DetailedHouseOptions = {}): THREE.Group {
  const house = new THREE.Group();
  const stories = opts.stories ?? 2;
  const wallH = stories === 2 ? 5.2 : 3.2;
  const w = 5.4;
  const d = 4.6;
  const isNight = opts.nightGlow ?? false;
  const isRuined = opts.ruined ?? false;

  const wallMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: isRuined ? '#524b4d' : opts.wallHex ?? '#e8dcc8',
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const roofMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: isRuined ? '#3b2824' : opts.roofHex ?? '#9a3412',
      roughness: 0.78,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const trimMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: isRuined ? '#363235' : opts.trimHex ?? '#f8fafc',
      roughness: 0.72,
      flatShading: true,
    }),
  );
  const stoneMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92, flatShading: true }),
  );
  const doorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.75, flatShading: true }),
  );
  const winMat = isRuined
    ? new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9, flatShading: true })
    : isNight
      ? new THREE.MeshBasicMaterial({ color: '#fde68a' })
      : new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0c4a6e',
          emissiveIntensity: 0.25,
          roughness: 0.2,
          metalness: 0.65,
          flatShading: true,
        });

  // Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.5, d + 0.35), stoneMat);
  plinth.position.y = 0.25;
  house.add(plinth);

  // Main house walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  body.position.y = 0.5 + wallH * 0.5;
  house.add(body);

  // Corner pilasters & story belt trim
  for (const cx of [-w / 2, w / 2]) {
    for (const cz of [-d / 2, d / 2]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH + 0.08, 0.24), trimMat);
      pilaster.position.set(cx, 0.5 + wallH * 0.5, cz);
      house.add(pilaster);
    }
  }
  if (stories === 2) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.22, d + 0.22), trimMat);
    belt.position.y = 0.5 + wallH * 0.5;
    house.add(belt);
  }

  // Pitched Gable Roof (2 overhanging slopes + ridge + chimney)
  const roofBaseY = 0.5 + wallH;
  const roofH = 1.9;
  const slopeLen = Math.sqrt((d * 0.56) ** 2 + roofH ** 2);
  const slopeAngle = Math.atan2(roofH, d * 0.56);

  const roofF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.22, slopeLen), roofMat);
  roofF.position.set(0, roofBaseY + roofH * 0.46, d * 0.28);
  roofF.rotation.x = slopeAngle;
  if (isRuined) roofF.rotation.z = 0.14;

  const roofB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.22, slopeLen), roofMat);
  roofB.position.set(0, roofBaseY + roofH * 0.46, -d * 0.28);
  roofB.rotation.x = -slopeAngle;

  // Triangular gable fill (4-sided prism approximated with rotated box/cone)
  const gable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, d * 0.68, w - 0.12, 3), wallMat);
  gable.rotation.z = Math.PI / 2;
  gable.rotation.x = Math.PI / 6;
  gable.scale.set(0.75, 1, 1);
  gable.position.set(0, roofBaseY + roofH * 0.32, 0);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.76, 0.24, 0.28), trimMat);
  ridge.position.set(0, roofBaseY + roofH - 0.04, 0);

  // Brick Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.9, 0.68), stoneMat);
  chimney.position.set(w * 0.28, roofBaseY + roofH * 0.78, -d * 0.18);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.84), trimMat);
  chimneyCap.position.set(w * 0.28, roofBaseY + roofH * 0.78 + 0.98, -d * 0.18);

  house.add(roofF, roofB, gable, ridge, chimney, chimneyCap);

  // Front Porch, Steps & Wooden Entry Door
  const porchBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 1.1), stoneMat);
  porchBase.position.set(0, 0.21, d / 2 + 0.55);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 1.25), roofMat);
  porchRoof.position.set(0, 2.55, d / 2 + 0.55);
  porchRoof.rotation.x = 0.14;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 0.14), trimMat);
  postL.position.set(-0.95, 1.48, d / 2 + 1.0);
  const postR = postL.clone();
  postR.position.x = 0.95;

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.08, 0.14), trimMat);
  doorFrame.position.set(0, 1.54, d / 2 + 0.05);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.94, 0.16), doorMat);
  door.position.set(0, 1.5, d / 2 + 0.07);
  house.add(porchBase, porchRoof, postL, postR, doorFrame, door);

  // Framed Windows on front & sides
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.18, 0.12), trimMat);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.96), winMat);
    glass.position.z = 0.07;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.22), trimMat);
    sill.position.set(0, -0.6, 0.06);
    winGroup.add(frame, glass, sill);
    house.add(winGroup);
  };

  // Ground floor front windows
  addWindow(-1.75, 1.85, d / 2 + 0.03);
  addWindow(1.75, 1.85, d / 2 + 0.03);
  // Side windows
  addWindow(w / 2 + 0.03, 1.85, 0, Math.PI / 2);
  addWindow(-w / 2 - 0.03, 1.85, 0, -Math.PI / 2);

  if (stories === 2) {
    addWindow(-1.65, 4.2, d / 2 + 0.03);
    addWindow(0, 4.2, d / 2 + 0.03);
    addWindow(1.65, 4.2, d / 2 + 0.03);
    addWindow(w / 2 + 0.03, 4.2, 0, Math.PI / 2);
    addWindow(-w / 2 - 0.03, 4.2, 0, -Math.PI / 2);
  }

  if (opts.scale) house.scale.setScalar(opts.scale);
  return house;
}

/**
 * ============================================================================
 * DETAILED COMPOSITE 3D CAR MODEL
 * Sculpted hood/chassis, sloped cabin + tinted windshield, headlights/taillights,
 * bumper/grille, rear spoiler, 4 wheels with metallic rims, plus wrecked variant!
 * ============================================================================
 */
export interface DetailedCarOptions {
  bodyHex?: string;
  style?: 'sport' | 'sedan' | 'taxi' | 'police';
  headlightsOn?: boolean;
  wrecked?: boolean;
  scale?: number;
}

export function buildDetailedCar(opts: DetailedCarOptions = {}): THREE.Group {
  const car = new THREE.Group();
  const isWreck = opts.wrecked ?? false;
  const style = opts.style ?? 'sedan';
  const bodyHex = isWreck
    ? '#3b2b28'
    : style === 'taxi'
      ? '#facc15'
      : style === 'police'
        ? '#f8fafc'
        : opts.bodyHex ?? '#dc2626';

  const paintMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: isWreck ? 0.92 : 0.34,
      metalness: isWreck ? 0.25 : 0.62,
      flatShading: true,
    }),
  );
  const darkTrimMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#181e29', roughness: 0.65, metalness: 0.45, flatShading: true }),
  );
  const glassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: isWreck ? '#1f2937' : '#0f172a',
      roughness: 0.16,
      metalness: 0.85,
      emissive: isWreck ? '#000000' : '#0c4a6e',
      emissiveIntensity: 0.22,
      flatShading: true,
    }),
  );
  const chromeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88, flatShading: true }),
  );
  const tireMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.94, flatShading: true }),
  );
  const headMat = new THREE.MeshBasicMaterial({ color: opts.headlightsOn ? '#fef08a' : '#e2e8f0' });
  const tailMat = new THREE.MeshBasicMaterial({ color: isWreck ? '#450a0a' : '#ef4444' });

  // Lower sculpted body & front/rear fenders
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.56, 4.35), paintMat);
  lowerBody.position.set(0, 0.58, 0);
  car.add(lowerBody);

  // Slightly tapered front hood & rear deck
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 1.35), paintMat);
  hood.position.set(0, 0.88, 1.36);
  hood.rotation.x = 0.08;
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.95), paintMat);
  trunk.position.set(0, 0.9, -1.55);
  car.add(hood, trunk);

  // Sloped cabin roof & wrap-around greenhouse windows
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.65), paintMat);
  cabinRoof.position.set(0, 1.44, -0.18);
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.54, 1.98), glassMat);
  cabinGlass.position.set(0, 1.15, -0.18);
  // Sloped windshield panel
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.58, 0.1), glassMat);
  windshield.position.set(0, 1.15, 0.86);
  windshield.rotation.x = -0.46;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.56, 0.1), glassMat);
  rearGlass.position.set(0, 1.15, -1.2);
  rearGlass.rotation.x = 0.42;
  car.add(cabinRoof, cabinGlass, windshield, rearGlass);

  // Side mirrors
  const mirL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), paintMat);
  mirL.position.set(-1.02, 0.98, 0.62);
  const mirR = mirL.clone();
  mirR.position.x = 1.02;
  car.add(mirL, mirR);

  // Bumpers, front grille & license plate
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.24, 0.26), darkTrimMat);
  frontBumper.position.set(0, 0.38, 2.2);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -2.2;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.1), darkTrimMat);
  grille.position.set(0, 0.62, 2.18);
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.12), chromeMat);
  grilleBar.position.set(0, 0.62, 2.19);
  car.add(frontBumper, rearBumper, grille, grilleBar);

  // Headlights & Taillights
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), headMat);
    hl.position.set(sx, 0.68, 2.19);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.08), tailMat);
    tl.position.set(sx, 0.72, -2.19);
    car.add(hl, tl);

    if (opts.headlightsOn && !isWreck) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 4.4, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#fef08a',
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(sx, 0.55, 4.35);
      car.add(beam);
    }
  }

  // Sport rear spoiler / Taxi sign / Police lightbar
  if (style === 'sport' && !isWreck) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.34), darkTrimMat);
    wing.position.set(0, 1.24, -1.96);
    const stL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.18), darkTrimMat);
    stL.position.set(-0.62, 1.1, -1.96);
    const stR = stL.clone();
    stR.position.x = 0.62;
    car.add(wing, stL, stR);
  } else if (style === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.28), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
    sign.position.set(0, 1.62, -0.1);
    car.add(sign);
  } else if (style === 'police') {
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.24), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    barL.position.set(-0.28, 1.6, -0.1);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.24), new THREE.MeshBasicMaterial({ color: '#3b82f6' }));
    barR.position.set(0.28, 1.6, -0.1);
    car.add(barL, barR);
  }

  // 4 Detailed Wheels with Metallic Rims
  const wheelCoords: [number, number][] = [
    [-0.96, 1.32],
    [0.96, 1.32],
    [-0.96, -1.32],
    [0.96, -1.32],
  ];
  wheelCoords.forEach(([wx, wz], idx) => {
    if (isWreck && idx === 1) return; // Missing front wheel on wrecked car!
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.36, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.31, 6), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(tire, rim);
    car.add(wheelGroup);
  });

  if (isWreck) {
    car.rotation.z = 0.28;
    car.rotation.x = -0.12;
  }

  if (opts.scale) car.scale.setScalar(opts.scale);
  return car;
}

/**
 * ============================================================================
 * MONUMENTAL GIANT 3D ACADEMIA NEXUS SCHOOL MODEL
 * Multi-part citadel: terraced plinth, grand steps, portico pillars, colossal
 * blue-glass central dome with gold ring & spire, left & right pitched wings,
 * twin clock towers, illuminated windows, and giant glowing Nexus 'N' crest!
 * ============================================================================
 */
export function buildDetailedAcademySchool(options?: { scale?: number; nightMode?: boolean }): THREE.Group {
  const school = new THREE.Group();
  const isNight = options?.nightMode ?? false;

  const marbleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72, metalness: 0.08, flatShading: true }),
  );
  const creamWallMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78, metalness: 0.05, flatShading: true }),
  );
  const royalRoofMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.56, metalness: 0.28, flatShading: true }),
  );
  const purpleAccentMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#581c87', roughness: 0.5, metalness: 0.35, flatShading: true }),
  );
  const goldMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#854d0e',
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.82,
      flatShading: true,
    }),
  );
  const domeGlassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: isNight ? 0.58 : 0.32,
      roughness: 0.18,
      metalness: 0.72,
      flatShading: true,
    }),
  );
  const winMat = isNight
    ? new THREE.MeshBasicMaterial({ color: '#fde68a' })
    : new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0369a1',
        emissiveIntensity: 0.34,
        roughness: 0.22,
        metalness: 0.62,
        flatShading: true,
      });

  // 1. Broad Marble Foundation Plinth & Grand Entrance Stairs
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 15.5), marbleMat);
  plinth.position.set(0, 0.7, 0);
  school.add(plinth);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(13.5 - s * 0.4, 0.36, 1.4), marbleMat);
    step.position.set(0, 0.18 + s * 0.34, 8.6 - s * 0.45);
    school.add(step);
  }

  // 2. Central Auditorium Hall & Colossal Blue Glass Dome
  const centerHall = new THREE.Mesh(new THREE.BoxGeometry(15.5, 13.5, 13.2), creamWallMat);
  centerHall.position.set(0, 8.15, 0);
  const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 3.2, 12), marbleMat);
  drumBase.position.set(0, 16.2, 0);
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(6.35, 0.32, 6, 16), goldMat);
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.set(0, 17.6, 0);

  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(6.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
    domeGlassMat,
  );
  mainDome.position.set(0, 17.6, 0);

  const domeCupola = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.5, 8), goldMat);
  domeCupola.position.set(0, 23.8, 0);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.4, 6), goldMat);
  spire.position.set(0, 26.6, 0);
  const spireOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: '#bae6fd' }));
  spireOrb.position.set(0, 29.0, 0);

  school.add(centerHall, drumBase, goldRing, mainDome, domeCupola, spire, spireOrb);

  // 3. Classical Entrance Portico (6 Fluted Columns + Pediment + Purple Nexus Banner)
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.2, 3.4), marbleMat);
  porticoRoof.position.set(0, 11.4, 7.6);
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), royalRoofMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.scale.set(1.3, 1, 0.35);
  pediment.position.set(0, 13.4, 7.6);
  school.add(porticoRoof, pediment);

  for (let i = 0; i < 6; i++) {
    const cx = -5.5 + i * 2.2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 9.6, 8), marbleMat);
    col.position.set(cx, 6.2, 8.6);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 1.05), goldMat);
    cap.position.set(cx, 10.9, 8.6);
    school.add(col, cap);
  }

  // Grand double doors & glowing Nexus Shield Emblem
  const mainDoor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.2, 0.3), purpleAccentMat);
  mainDoor.position.set(0, 4.0, 6.65);
  const shieldFrame = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.7, 0.36, 6), goldMat);
  shieldFrame.rotation.x = Math.PI / 2;
  shieldFrame.position.set(0, 13.5, 9.25);
  const shieldCore = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.4, 0.42, 6), purpleAccentMat);
  shieldCore.rotation.x = Math.PI / 2;
  shieldCore.position.set(0, 13.5, 9.32);

  // Glowing 3D 'N' bars on the shield
  const nBarMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const nL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.75, 0.16), nBarMat);
  nL.position.set(-0.62, 13.5, 9.56);
  const nR = nL.clone();
  nR.position.x = 0.62;
  const nDiag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.05, 0.16), nBarMat);
  nDiag.position.set(0, 13.5, 9.56);
  nDiag.rotation.z = 0.58;
  school.add(mainDoor, shieldFrame, shieldCore, nL, nR, nDiag);

  // 4. Left & Right Academic Wings + Pitched Roofs + Windows + Twin Clock Towers
  for (const side of [-1, 1] as const) {
    const wx = side * 14.2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 10.2, 10.5), creamWallMat);
    wing.position.set(wx, 6.5, -0.4);
    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.5, 11.4), royalRoofMat);
    wingRoof.position.set(wx, 12.2, -0.4);
    const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.32, 11.5), goldMat);
    wingTrim.position.set(wx, 11.45, -0.4);
    school.add(wing, wingRoof, wingTrim);

    // 2 rows of framed windows on each wing
    for (let c = -4.2; c <= 4.2; c += 2.8) {
      for (const wy of [4.2, 8.2]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 0.18), marbleMat);
        frame.position.set(wx + c, wy, 4.92);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.95), winMat);
        glass.position.set(wx + c, wy, 5.04);
        school.add(frame, glass);
      }
    }

    // Twin Outer Towers with Golden Clocks & Pointed Spires
    const tx = side * 21.8;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.8, 16.5, 5.2), marbleMat);
    tower.position.set(tx, 9.6, 0.5);
    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5.2, 4), royalRoofMat);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(tx, 20.4, 0.5);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.25, 12), goldMat);
    clock.position.set(tx, 14.5, 3.16);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.4, 0.16), purpleAccentMat);
    banner.position.set(tx, 8.5, 3.16);
    school.add(tower, towerRoof, clock, banner);
  }

  if (options?.scale) school.scale.setScalar(options.scale);
  return school;
}

/**
 * ============================================================================
 * DETAILED COMPOSITE 3D TREES (Oak, Pine, Palm, Ancient Forest)
 * ============================================================================
 */
export function buildDetailedTree(
  style: 'oak' | 'pine' | 'palm' | 'ancient' = 'oak',
  scale = 1.0,
): THREE.Group {
  const tree = new THREE.Group();
  const barkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: style === 'ancient' ? '#4a3222' : '#5c3c24',
      roughness: 0.94,
      flatShading: true,
    }),
  );
  const leafDark = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: style === 'pine' ? '#1b4d3e' : style === 'palm' ? '#2e7d32' : '#235c36',
      roughness: 0.88,
      flatShading: true,
    }),
  );
  const leafBright = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: style === 'pine' ? '#276749' : style === 'palm' ? '#43a047' : '#3d8b47',
      roughness: 0.84,
      flatShading: true,
    }),
  );

  if (style === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.4, 6), barkMat);
    trunk.position.y = 1.2;
    tree.add(trunk);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(2.0 - i * 0.42, 2.5 - i * 0.2, 7),
        i % 2 === 0 ? leafDark : leafBright,
      );
      cone.position.y = 2.7 + i * 1.45;
      tree.add(cone);
    }
  } else if (style === 'palm') {
    // Segmented gently curved palm trunk
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.22 - i * 0.02, 0.28 - i * 0.02, 1.35, 6), barkMat);
      seg.position.set(i * 0.16, 0.65 + i * 1.22, 0);
      seg.rotation.z = -0.09 - i * 0.03;
      tree.add(seg);
    }
    const topX = 0.65;
    const topY = 5.3;
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.3), f % 2 === 0 ? leafBright : leafDark);
      frond.position.set(topX + Math.sin(ang) * 1.05, topY - 0.15, Math.cos(ang) * 1.05);
      frond.rotation.y = ang;
      frond.rotation.x = 0.36;
      tree.add(frond);
    }
  } else if (style === 'ancient') {
    // Massive forest giant with buttressed roots & layered wide canopies
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.95, 5.2, 7), barkMat);
    trunk.position.y = 2.6;
    tree.add(trunk);
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.4;
      const root = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 1.35), barkMat);
      root.position.set(Math.sin(ang) * 0.72, 0.65, Math.cos(ang) * 0.72);
      root.rotation.y = ang;
      root.rotation.x = 0.45;
      tree.add(root);
    }
    const canopyClusters: [number, number, number, number][] = [
      [0, 6.2, 0, 2.7],
      [-1.7, 5.4, 0.9, 1.9],
      [1.8, 5.6, -0.7, 2.0],
      [0.4, 7.6, 0.4, 1.85],
    ];
    canopyClusters.forEach(([cx, cy, cz, cr], idx) => {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), idx % 2 === 0 ? leafDark : leafBright);
      leaf.scale.set(1.15, 0.78, 1.15);
      leaf.position.set(cx, cy, cz);
      tree.add(leaf);
    });
  } else {
    // Classic lush oak tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.8, 6), barkMat);
    trunk.position.y = 1.4;
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 0), leafDark);
    c1.position.set(0, 3.6, 0);
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), leafBright);
    c2.position.set(0.85, 4.35, 0.35);
    const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), leafBright);
    c3.position.set(-0.78, 4.15, -0.3);
    tree.add(trunk, c1, c2, c3);
  }

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * ============================================================================
 * DISTANT ISLAND HORIZON, CLOUDS & VOLCANO SILHOUETTE BACKDROP
 * Makes outdoor battles feel genuinely anchored on Academia Nexus Island!
 * ============================================================================
 */
export function buildIslandHorizonBackdrop(options?: {
  includeVolcano?: boolean;
  includeOcean?: boolean;
  includeClouds?: boolean;
  sunsetTint?: boolean;
  yOffset?: number;
}): { group: THREE.Group; clouds: THREE.Mesh[] } {
  const group = new THREE.Group();
  const clouds: THREE.Mesh[] = [];
  const yOff = options?.yOffset ?? 0;
  const sunset = options?.sunsetTint ?? false;

  if (options?.includeOcean !== false) {
    const ocean = new THREE.Mesh(
      new THREE.CircleGeometry(155, 24),
      new THREE.MeshStandardMaterial({
        color: sunset ? '#1e3a5f' : '#0ea5e9',
        roughness: 0.35,
        metalness: 0.42,
        flatShading: true,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = yOff - 1.6;
    group.add(ocean);
  }

  // Rolling distant island mountain ridge
  const hillMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: sunset ? '#312e4a' : '#2d5a47',
      roughness: 0.94,
      flatShading: true,
    }),
  );
  const hillSpecs: [number, number, number, number][] = [
    [-58, -52, 22, 16],
    [-26, -64, 24, 18],
    [32, -62, 26, 20],
    [62, -46, 20, 15],
    [-66, -12, 18, 12],
    [68, -10, 19, 13],
  ];
  for (const [hx, hz, hr, hh] of hillSpecs) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat);
    hill.position.set(hx, yOff + hh * 0.42 - 2.0, hz);
    group.add(hill);
  }

  // Iconic distant Island Volcano Peak with glowing caldera rim
  if (options?.includeVolcano !== false) {
    const volcGroup = new THREE.Group();
    volcGroup.position.set(42, yOff - 2, -68);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(24, 34, 8),
      applyPS1Material(
        new THREE.MeshStandardMaterial({ color: sunset ? '#3b2434' : '#374151', roughness: 0.95, flatShading: true }),
      ),
    );
    cone.position.y = 17;
    const glowRim = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 5.2, 2.2, 8),
      new THREE.MeshBasicMaterial({ color: '#f97316' }),
    );
    glowRim.position.y = 32.5;
    volcGroup.add(cone, glowRim);
    group.add(volcGroup);
  }

  // Low-poly drifting sky clouds
  if (options?.includeClouds !== false) {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: sunset ? '#fdba74' : '#f8fafc',
      transparent: true,
      opacity: sunset ? 0.62 : 0.78,
    });
    const cloudCoords: [number, number, number, number][] = [
      [-34, 24, -46, 1.4],
      [-6, 28, -54, 1.7],
      [26, 25, -48, 1.5],
      [48, 22, -32, 1.2],
      [-48, 21, -26, 1.15],
    ];
    for (const [cx, cy, cz, cs] of cloudCoords) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4 * cs, 0), cloudMat);
      puff.scale.set(2.1, 0.52, 0.95);
      puff.position.set(cx, yOff + cy, cz);
      group.add(puff);
      clouds.push(puff);
    }
  }

  return { group, clouds };
}
