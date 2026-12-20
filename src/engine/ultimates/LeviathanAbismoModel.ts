import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';

export interface LeviathanEyeRig {
  side: -1 | 1;
  socketGroup: THREE.Group;
  eyeballBone: THREE.Group;
  pupilBone: THREE.Group;
  pupilMesh: THREE.Mesh;
  upperLidBone: THREE.Group;
  lowerLidBone: THREE.Group;
  corneaMesh: THREE.Mesh;
}

export interface LeviathanAnimState {
  time: number;
  swimFreq: number;
  swimAmp: number;
  finFlapFreq: number;
  finFlapAmp: number;
  jawOpen: number; // 0 (closed) .. 1 (~100 deg open)
  eyelidOpen: number; // 0 (fully closed) .. 1 (wide open)
  pupilConstriction: number; // 0 (dilated) .. 1 (razor vertical slit)
  bioPulse: number; // 0 .. 1 subtle bioluminescent shimmer
  headPitchOffset?: number;
  headYawOffset?: number;
}

const _tmpLocalTarget = new THREE.Vector3();
const _tmpWorldPos = new THREE.Vector3();
const _tmpInvMat = new THREE.Matrix4();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Converts a grayscale height canvas into a tangent-space RGB normal map CanvasTexture
 * so scales, armor plates, and ancient scars catch wet specular highlights without bloating triangle counts.
 */
function buildNormalTextureFromHeight(heightCanvas: HTMLCanvasElement, strength: number): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural wet reptilian-abyssal skin textures (Albedo + Normal + Emissive Bioluminescence)
 * strictly adhering to the Leviathan palette:
 * #081820 (deep navy-black), #263B45 (oceanic slate), #05090E (abyssal black), #38BFD0 (subtle bioluminescence).
 */
function createLeviathanSkinMaps(
  size: number,
  isHead: boolean,
): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hctx = heightCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = Math.min(512, size);
  emisCanvas.height = Math.min(512, size);
  const ectx = emisCanvas.getContext('2d')!;

  // Base oceanic gradient (dark abyssal dorsal -> deep navy flanks -> oceanic slate underside)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#05090E');
  baseGrad.addColorStop(0.38, '#081820');
  baseGrad.addColorStop(0.74, '#182A34');
  baseGrad.addColorStop(1.0, '#263B45');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#686868';
  hctx.fillRect(0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, emisCanvas.width, emisCanvas.height);

  // Subtle organic ocean mottling
  const blotCount = isHead ? 90 : 75;
  for (let i = 0; i < blotCount; i++) {
    const cx = hash2D(i, 1.3) * size;
    const cy = hash2D(i, 7.1) * size;
    const r = (0.04 + hash2D(i, 3.7) * 0.11) * size;
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    const dark = i % 2 === 0;
    g.addColorStop(0, dark ? 'rgba(5, 9, 14, 0.45)' : 'rgba(38, 59, 69, 0.34)');
    g.addColorStop(1, 'rgba(8, 24, 32, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Multi-scale overlapping organic scales:
  // Larger protective bony plates on dorsal top (low y), finer flexible scales near joints/flanks (mid/high y)
  const rows = isHead ? 36 : 30;
  for (let row = 0; row < rows; row++) {
    const v = row / rows;
    const isJointBand = v > 0.56 && v < 0.8;
    const cols = Math.round((isHead ? 28 : 22) * (isJointBand ? 1.55 : v < 0.32 ? 0.72 : 1.0));
    const cellW = size / cols;
    const cellH = size / rows;

    for (let col = 0; col < cols; col++) {
      const jitterX = (hash2D(col * 3.1, row * 5.7) - 0.5) * cellW * 0.28;
      const jitterY = (hash2D(col * 7.3, row * 2.9) - 0.5) * cellH * 0.24;
      const cx = (col + (row % 2) * 0.5) * cellW + jitterX;
      const cy = row * cellH + jitterY;
      const rx = cellW * (v < 0.32 ? 0.56 : 0.48);
      const ry = cellH * (v < 0.32 ? 0.68 : 0.56);

      // Scale albedo
      const shade = hash2D(col + 19, row + 41);
      ctx.fillStyle =
        v < 0.32
          ? shade > 0.5
            ? 'rgba(5, 11, 18, 0.52)'
            : 'rgba(20, 38, 48, 0.44)'
          : shade > 0.55
            ? 'rgba(38, 59, 69, 0.42)'
            : 'rgba(8, 24, 32, 0.48)';
      ctx.strokeStyle = 'rgba(2, 5, 10, 0.72)';
      ctx.lineWidth = Math.max(1, size / 512);

      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Scale height bump (raised center ridge, dark crevice rim)
      const hg = hctx.createRadialGradient(cx, cy - ry * 0.15, rx * 0.08, cx, cy, Math.max(rx, ry));
      hg.addColorStop(0.0, v < 0.32 ? '#e6e6e6' : '#c8c8c8');
      hg.addColorStop(0.68, '#8a8a8a');
      hg.addColorStop(1.0, '#262626');
      hctx.fillStyle = hg;
      hctx.beginPath();
      hctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  // Ancient battle scars & irregular bony ridges (heavier on the head for close-ups!)
  const scarCount = isHead ? 18 : 10;
  for (let i = 0; i < scarCount; i++) {
    const x0 = hash2D(i * 11.3, 4.1) * size;
    const y0 = (0.08 + hash2D(i * 4.7, 9.2) * 0.72) * size;
    const ang = (hash2D(i * 6.1, 2.3) - 0.5) * 1.4;
    const len = (0.06 + hash2D(i * 8.9, 5.5) * 0.14) * size;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;

    ctx.strokeStyle = 'rgba(56, 78, 88, 0.55)';
    ctx.lineWidth = Math.max(1.5, size * 0.0045);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 + 6, (y0 + y1) * 0.5 - 5, x1, y1);
    ctx.stroke();

    // Recessed groove in height map
    hctx.strokeStyle = '#181818';
    hctx.lineWidth = Math.max(2, size * 0.006);
    hctx.beginPath();
    hctx.moveTo(x0, y0);
    hctx.quadraticCurveTo((x0 + x1) * 0.5 + 6, (y0 + y1) * 0.5 - 5, x1, y1);
    hctx.stroke();
  }

  // Discreet deep-sea bioluminescent lateral lines (#38BFD0) — subtle, NOT neon!
  const ew = emisCanvas.width;
  const eh = emisCanvas.height;
  ectx.strokeStyle = '#38BFD0';
  ectx.shadowColor = '#38BFD0';
  ectx.shadowBlur = ew * 0.012;
  const bandY = isHead ? eh * 0.58 : eh * 0.52;
  ectx.lineWidth = Math.max(1.2, ew * 0.0042);
  ectx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const px = (i / 32) * ew;
    const py = bandY + Math.sin(i * 0.65) * eh * 0.025;
    if (i === 0) ectx.moveTo(px, py);
    else ectx.lineTo(px, py);
  }
  ectx.stroke();

  // Subtle recessed lateral sensory pores along the lateral line
  for (let i = 0; i < (isHead ? 14 : 22); i++) {
    const px = ((i + 0.5) / (isHead ? 14 : 22)) * ew;
    const py = bandY + (i % 2 === 0 ? -1 : 1) * eh * 0.045;
    const pr = ew * (isHead ? 0.005 : 0.0045);
    const pg = ectx.createRadialGradient(px, py, 0, px, py, pr * 2.2);
    pg.addColorStop(0, 'rgba(56, 191, 208, 0.85)');
    pg.addColorStop(1, 'rgba(56, 191, 208, 0)');
    ectx.fillStyle = pg;
    ectx.beginPath();
    ectx.arc(px, py, pr * 2.2, 0, Math.PI * 2);
    ectx.fill();
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  const normal = buildNormalTextureFromHeight(heightCanvas, isHead ? 2.8 : 2.1);

  const emissive = new THREE.CanvasTexture(emisCanvas);
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.needsUpdate = true;

  return { albedo, normal, emissive };
}

/**
 * Procedural radial golden abyssal eye iris (#E6AD36) with intricate fibrous striations,
 * oceanic caustic glint, and dark scleral perimeter.
 */
function createAbyssalGoldenIrisTexture(size: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  // Deep abyssal sclera at outer rim transitioning to rich luminous golden iris (#E6AD36)
  const rad = ctx.createRadialGradient(half, half, size * 0.06, half, half, half);
  rad.addColorStop(0.0, '#FFF4BF');
  rad.addColorStop(0.18, '#F6C958');
  rad.addColorStop(0.42, '#E6AD36');
  rad.addColorStop(0.66, '#B87618');
  rad.addColorStop(0.8, '#4F2B08');
  rad.addColorStop(0.89, '#0D1720');
  rad.addColorStop(1.0, '#05090E');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Fine radial iris muscle fibers & abyssal crypts
  ctx.save();
  ctx.translate(half, half);
  const strands = 260;
  for (let i = 0; i < strands; i++) {
    const a = (i / strands) * Math.PI * 2;
    const r0 = size * (0.09 + (i % 7) * 0.012);
    const r1 = size * (0.37 + (i % 9) * 0.008);
    ctx.strokeStyle =
      i % 5 === 0
        ? 'rgba(255, 246, 200, 0.55)'
        : i % 3 === 0
          ? 'rgba(230, 173, 54, 0.62)'
          : i % 2 === 0
            ? 'rgba(92, 46, 8, 0.58)'
            : 'rgba(18, 12, 8, 0.45)';
    ctx.lineWidth = Math.max(1, (size / 512) * (1.2 + (i % 3) * 0.7));
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    const bend = (hash2D(i, 3.1) - 0.5) * 0.09;
    ctx.quadraticCurveTo(
      Math.cos(a + bend) * ((r0 + r1) * 0.5),
      Math.sin(a + bend) * ((r0 + r1) * 0.5),
      Math.cos(a + bend * 0.4) * r1,
      Math.sin(a + bend * 0.4) * r1,
    );
    ctx.stroke();
  }

  // Subtle concentric collarette ring around center
  ctx.strokeStyle = 'rgba(255, 232, 148, 0.42)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle oceanic surface reflection caustics across upper quadrant of iris
  const glint = ctx.createRadialGradient(-size * 0.11, -size * 0.13, 0, -size * 0.11, -size * 0.13, size * 0.16);
  glint.addColorStop(0, 'rgba(204, 242, 255, 0.48)');
  glint.addColorStop(0.55, 'rgba(56, 191, 208, 0.16)');
  glint.addColorStop(1, 'rgba(56, 191, 208, 0)');
  ctx.fillStyle = glint;
  ctx.beginPath();
  ctx.arc(-size * 0.11, -size * 0.13, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wet organic oral cavity & muscular tongue textures.
 */
function createOralFleshMaps(size: number): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#07080D');
  grad.addColorStop(0.45, '#190D14');
  grad.addColorStop(0.85, '#2A141E');
  grad.addColorStop(1, '#140B10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, size, size);

  // Muscular mucosal ridges and wet striations
  for (let i = 0; i < 40; i++) {
    const y = (i / 40) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(54, 24, 34, 0.45)' : 'rgba(6, 4, 8, 0.55)';
    ctx.lineWidth = Math.max(2, size * 0.012);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + 8, size * 0.66, y - 8, size, y);
    ctx.stroke();

    hctx.strokeStyle = i % 2 === 0 ? '#b8b8b8' : '#3a3a3a';
    hctx.lineWidth = Math.max(2, size * 0.015);
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.bezierCurveTo(size * 0.33, y + 8, size * 0.66, y - 8, size, y);
    hctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  const normal = buildNormalTextureFromHeight(hc, 2.2);
  return { albedo, normal };
}

/**
 * Aged ivory tooth texture (#C9C5AF with darker mineralized gum-root base).
 */
function createToothIvoryTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#E7E4D4'); // Razor ivory tip
  g.addColorStop(0.45, '#C9C5AF'); // Core ivory
  g.addColorStop(0.82, '#8F8A74'); // Aged enamel striations
  g.addColorStop(1.0, '#3C342B'); // Root embedded in gum
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = 'rgba(40, 34, 24, 0.24)';
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * 128;
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x + (hash2D(i, 9) - 0.5) * 6, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an organic lofted parametric mesh from axial cross-section stations along Z.
 * Supports asymmetric dorsal/ventral profiles, bony ridge crests, and flat palate floors
 * so every part of the Leviathan looks sculpted like a prehistoric marine apex predator.
 */
function buildLoftedGeometry(
  zStations: number[],
  radialSegs: number,
  evalPoint: (
    stationIdx: number,
    tAlong: number,
    theta: number,
    out: THREE.Vector3,
  ) => void,
  closeFrontCap = true,
  closeBackCap = false,
): THREE.BufferGeometry {
  const rings = zStations.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let i = 0; i < rings; i++) {
    const tAlong = rings > 1 ? i / (rings - 1) : 0;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      evalPoint(i, tAlong, theta, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, tAlong);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (closeFrontCap) {
    const tipCenterIdx = positions.length / 3;
    evalPoint(rings - 1, 1, 0, p);
    const tipZ = zStations[rings - 1];
    positions.push(0, p.y * 0.35, tipZ);
    uvs.push(0.5, 1);
    const lastRingStart = (rings - 1) * cols;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(lastRingStart + j, tipCenterIdx, lastRingStart + j + 1);
    }
  }

  if (closeBackCap) {
    const backCenterIdx = positions.length / 3;
    const backZ = zStations[0];
    positions.push(0, 0, backZ);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(j + 1, backCenterIdx, j);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a realistic curved conical abyssal fang (base at y = 0, sharp curved point at y = length,
 * curving backward toward -Z so teeth hook prey inward naturally).
 */
function buildCurvedFangGeometry(
  baseRadius: number,
  length: number,
  curveBack: number,
  radialSegs: number,
  heightSegs: number,
): THREE.BufferGeometry {
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= heightSegs; i++) {
    const v = i / heightSegs;
    const r = baseRadius * Math.pow(1 - v, 0.88) * (1 - 0.1 * Math.sin(v * Math.PI));
    const y = v * length;
    const zCurve = -curveBack * v * v;
    const xFlattening = 0.78; // slightly oval blade-like reptilian tooth cross-section

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      const px = Math.cos(a) * r * xFlattening;
      const pz = Math.sin(a) * r + zCurve;
      positions.push(px, y, pz);
      uvs.push(u, 1 - v);
    }
  }

  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a hydrodynamic Mosasaur/Pliosaur-style swept flipper with airfoil cross-section thickness
 * (never a flat plane or primitive cone!).
 */
function buildHydrodynamicFlipperGeometry(
  span: number,
  chordRoot: number,
  thicknessRoot: number,
  side: -1 | 1,
  spanSegs: number,
  chordSegs: number,
): THREE.BufferGeometry {
  const cols = chordSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= spanSegs; i++) {
    const s = i / spanSegs; // 0 at shoulder .. 1 at wingtip
    const x = side * s * span;
    // Swept-back crescent hydrofoil contour
    const sweepBack = -Math.pow(s, 1.35) * span * 0.42;
    const chord = chordRoot * Math.pow(1 - s * 0.86, 0.72) * (1 + 0.16 * Math.sin(s * Math.PI));
    const thick = thicknessRoot * Math.pow(1 - s * 0.9, 0.85);
    const droopY = -Math.pow(s, 1.6) * span * 0.08;

    for (let j = 0; j <= chordSegs; j++) {
      const u = j / chordSegs;
      const theta = u * Math.PI * 2;
      // NACA-inspired teardrop cross section: thicker leading edge (+Z), sharp trailing edge (-Z)
      const cCos = Math.cos(theta);
      const cSin = Math.sin(theta);
      const localZ = cCos * chord * 0.5 + sweepBack;
      const foilTaper = 0.65 + 0.35 * cCos;
      const localY = cSin * thick * 0.5 * foilTaper + droopY;
      positions.push(x, localY, localZ);
      uvs.push(s, u);
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < chordSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      if (side > 0) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sculpted curved horseshoe lower mandible (U-shaped jaw with armored chin keel,
 * wide hollow center for tongue/throat cavity, and rear condyle sockets that pivot cleanly
 * at z = 0 without intersecting the upper skull!).
 */
function buildLowerMandibleGeometry(
  radialSegs: number,
  archSegs: number,
): THREE.BufferGeometry {
  // Trace horseshoe arch from left jaw hinge (t=0) around broad front chin (t=0.5) to right jaw hinge (t=1)
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= archSegs; i++) {
    const s = i / archSegs; // 0 .. 1
    const ang = (s - 0.5) * Math.PI; // -PI/2 (left rear) .. 0 (front chin tip) .. +PI/2 (right rear)
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);

    // Broad, powerful squared-off reptilian jaw outline (NOT rounded/cute!)
    const archX = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.78) * 14.8;
    const archZ = Math.pow(Math.max(0, cosA), 0.72) * 51.0 + 1.5;

    // Tangent along arch for cross-section orientation
    const nextAng = ang + 0.01;
    const nx = Math.sign(Math.sin(nextAng)) * Math.pow(Math.abs(Math.sin(nextAng)), 0.78) * 14.8;
    const nz = Math.pow(Math.max(0, Math.cos(nextAng)), 0.72) * 51.0 + 1.5;
    let tx = nx - archX;
    let tz = nz - archZ;
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;
    // Outward normal in XZ plane
    const outX = tz;
    const outZ = -tx;

    const chinBoost = Math.pow(Math.max(0, cosA), 1.4);
    const tubeWidth = 3.2 + chinBoost * 1.1; // Bone wall thickness
    const tubeHeight = 4.2 + (1 - chinBoost) * 1.4; // Deep heavy jaw bone

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const c = Math.cos(theta);
      const sn = Math.sin(theta);
      // Angular faceted jawline bottom keel
      const keel = sn < 0 ? 1.18 : 0.85;
      const px = archX + outX * (c * tubeWidth);
      const pz = archZ + outZ * (c * tubeWidth);
      const py = -2.8 + sn * tubeHeight * keel;
      positions.push(px, py, pz);
      uvs.push(s * 3.0, u);
    }
  }

  for (let i = 0; i < archSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-craft articulated 250-meter 3D "Leviatã do Abismo" apex marine creature model
 * for Alice Moura's Superattack 1 ("Abismo dos Pesadelos").
 *
 * Local coordinate system:
 *  - +Z = Forward toward snout tip (Head occupies z = -9 .. +56 -> 65m = 26% of 250m total length)
 *  - +Y = Dorsal (armored back & brow ridges)
 *  - -Z = Articulated vertebral spine & tail extending 185m behind the skull (total = 250m)
 *  - Eyes = Exactly TWO recessed 12m golden-iris vertical-pupil eyes seated inside armored orbital sockets
 */
export class LeviathanAbismoModel {
  public readonly root = new THREE.Group();
  public readonly headBone = new THREE.Group();
  public readonly lowerJawBone = new THREE.Group();
  public readonly tongueBone = new THREE.Group();
  public readonly eyes: [LeviathanEyeRig, LeviathanEyeRig];
  public readonly spineBones: THREE.Group[] = [];
  public readonly tailBones: THREE.Group[] = [];
  public readonly frontFinBones: [THREE.Group, THREE.Group];
  public readonly rearFinBones: [THREE.Group, THREE.Group];
  public readonly caudalFinBone = new THREE.Group();

  /** Anchor directly inside the cavernous dark mouth between upper & lower jaws (for exact swallow geometry) */
  public readonly mouthCavityAnchor = new THREE.Object3D();
  /** Anchor at the forward tip of the upper snout */
  public readonly snoutTipAnchor = new THREE.Object3D();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly headSkinMat: THREE.MeshPhysicalMaterial;
  private readonly bodySkinMat: THREE.MeshPhysicalMaterial;
  private readonly jawFoldMeshes: THREE.Mesh[] = [];

  constructor(quality: GraphicsQualityPreset) {
    // Quality-scaled LOD geometry & texture budgets (Android-optimized):
    // high: ~25k-32k tris, 2048 head tex | medium: ~11k-14k tris, 1024 head tex | low: ~4.2k tris, 512 head tex
    const headTexSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
    const bodyTexSize = quality === 'high' ? 1024 : quality === 'medium' ? 512 : 256;
    const irisTexSize = quality === 'high' ? 1024 : quality === 'medium' ? 512 : 256;

    const headRadialSegs = quality === 'high' ? 36 : quality === 'medium' ? 24 : 14;
    const bodyRadialSegs = quality === 'high' ? 22 : quality === 'medium' ? 16 : 10;
    const eyeSegs = quality === 'high' ? 28 : quality === 'medium' ? 20 : 14;
    const fangRadialSegs = quality === 'high' ? 9 : quality === 'medium' ? 7 : 5;
    const fangHeightSegs = quality === 'high' ? 6 : quality === 'medium' ? 4 : 3;
    const finSpanSegs = quality === 'high' ? 14 : quality === 'medium' ? 10 : 6;
    const finChordSegs = quality === 'high' ? 14 : quality === 'medium' ? 10 : 6;

    // 1. Procedural Wet PBR Textures & Materials (Exact Leviathan Palette)
    const headMaps = createLeviathanSkinMaps(headTexSize, true);
    const bodyMaps = createLeviathanSkinMaps(bodyTexSize, false);
    const irisTex = this.trackTex(createAbyssalGoldenIrisTexture(irisTexSize));
    const oralMaps = createOralFleshMaps(quality === 'low' ? 256 : 512);
    const toothTex = this.trackTex(createToothIvoryTexture());

    this.trackTex(headMaps.albedo);
    this.trackTex(headMaps.normal);
    this.trackTex(headMaps.emissive);
    this.trackTex(bodyMaps.albedo);
    this.trackTex(bodyMaps.normal);
    this.trackTex(bodyMaps.emissive);
    this.trackTex(oralMaps.albedo);
    this.trackTex(oralMaps.normal);

    // Wet armored head skin (#081820 / #263B45 / #05090E + subtle #38BFD0 pores)
    this.headSkinMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: headMaps.albedo,
        normalMap: headMaps.normal,
        normalScale: new THREE.Vector2(1.45, 1.45),
        emissive: new THREE.Color('#38BFD0'),
        emissiveMap: headMaps.emissive,
        emissiveIntensity: 0.48,
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
      }),
    );

    // Wet muscular oceanic body skin
    this.bodySkinMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: bodyMaps.albedo,
        normalMap: bodyMaps.normal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        emissive: new THREE.Color('#38BFD0'),
        emissiveMap: bodyMaps.emissive,
        emissiveIntensity: 0.42,
        roughness: 0.32,
        metalness: 0.06,
        clearcoat: 0.72,
        clearcoatRoughness: 0.2,
      }),
    );

    // Heavier ancient bony osteoderm armor plates (matte weathered bone-obsidian contrast!)
    const boneArmorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#13232C'),
        normalMap: headMaps.normal,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughness: 0.62,
        metalness: 0.16,
      }),
    );

    // Deep wet oral cavity & gums
    const oralFleshMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: oralMaps.albedo,
        normalMap: oralMaps.normal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.18,
        metalness: 0.02,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
        side: THREE.DoubleSide,
      }),
    );

    // Pitch-black wet esophagus depth
    const throatVoidMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#04060A'),
        side: THREE.DoubleSide,
      }),
    );

    // Curved organic ivory fangs (#C9C5AF)
    const toothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E8E4D3'),
        map: toothTex,
        roughness: 0.22,
        metalness: 0.06,
      }),
    );

    // Luminous golden eye iris (#E6AD36)
    const irisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: irisTex,
        emissive: new THREE.Color('#E6AD36'),
        emissiveMap: irisTex,
        emissiveIntensity: 0.82,
        roughness: 0.25,
        metalness: 0.05,
      }),
    );

    // Razor-black vertical slit pupil
    const pupilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#020305'),
      }),
    );

    // Glossy wet refractive cornea dome catching ocean surface glints
    const corneaMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#BCE8F5'),
        roughness: 0.04,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );

    // 2. Assemble Articulated Head (65m total = 26% of 250m creature)
    this.root.add(this.headBone);
    this.buildColossalHead(
      headRadialSegs,
      fangRadialSegs,
      fangHeightSegs,
      boneArmorMat,
      oralFleshMat,
      throatVoidMat,
      toothMat,
    );

    // 3. Build Exactly TWO Recessed 12-Meter Eyes inside Sculpted Supraorbital Sockets
    const leftEye = this.buildRecessedEye(-1, eyeSegs, irisMat, pupilMat, corneaMat, boneArmorMat);
    const rightEye = this.buildRecessedEye(1, eyeSegs, irisMat, pupilMat, corneaMat, boneArmorMat);
    this.eyes = [leftEye, rightEye];

    // 4. Build Articulated 185-Meter Muscular Spine, 4 Flippers, Dorsal Osteoderms & Broad Caudal Fin
    const { frontFins, rearFins } = this.buildArticulatedBodyAndTail(
      bodyRadialSegs,
      finSpanSegs,
      finChordSegs,
      boneArmorMat,
    );
    this.frontFinBones = frontFins;
    this.rearFinBones = rearFins;
  }

  /**
   * Builds the massive 65m prehistoric abyssal reptile skull, dorsal bone armor plates,
   * cavernous wet palate/throat, hinged 100° lower mandible, muscular tongue, and dual rows of 5m curved ivory fangs.
   */
  private buildColossalHead(
    headRadialSegs: number,
    fangRadialSegs: number,
    fangHeightSegs: number,
    boneArmorMat: THREE.Material,
    oralFleshMat: THREE.Material,
    throatVoidMat: THREE.Material,
    toothMat: THREE.Material,
  ): void {
    // 2A. Sculpted Upper Cranium & Broad Armored Snout (z = -9m .. +56m -> 65m total head!)
    const skullZ = [-9, -2, 6, 14, 22, 30, 38, 45, 51, 55, 56.5];
    const upperSkullGeom = this.trackGeom(
      buildLoftedGeometry(
        skullZ,
        headRadialSegs,
        (idx, _t, theta, out) => {
          const z = skullZ[idx];
          const zn = (z + 9) / 65.5; // 0 (occiput) .. 1 (snout tip)
          // Broad powerful prehistoric reptile width: wide rear cheeks (~18.5m half-width), robust squared snout (~9.2m half-width at z=51)
          const halfWidth =
            zn < 0.25
              ? THREE.MathUtils.lerp(16.2, 18.8, zn / 0.25)
              : zn < 0.84
                ? THREE.MathUtils.lerp(18.8, 10.2, Math.pow((zn - 0.25) / 0.59, 0.92))
                : THREE.MathUtils.lerp(10.2, 2.6, Math.pow((zn - 0.84) / 0.16, 1.4));

          // Tall dorsal crest above eyes, sloping ruggedly forward toward heavy snout bridge
          const dorsalHeight =
            zn < 0.35
              ? THREE.MathUtils.lerp(14.8, 16.4, zn / 0.35)
              : zn < 0.86
                ? THREE.MathUtils.lerp(16.4, 7.8, Math.pow((zn - 0.35) / 0.51, 1.05))
                : THREE.MathUtils.lerp(7.8, 1.8, Math.pow((zn - 0.86) / 0.14, 1.35));

          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);

          // Upper hemisphere forms the armored skull roof; lower hemisphere flattens cleanly into the upper jaw bite rim (y ~ 0.6)!
          const isDorsal = sinT >= 0;
          // Subtle anatomical concavity near eye sockets (z = 16..28, high lateral cheeks) so 12m eyes sit RECESSED!
          const eyeRecessMask =
            Math.exp(-Math.pow((z - 21.5) / 6.5, 2)) *
            Math.pow(Math.abs(cosT), 2.4) *
            Math.max(0, Math.sin(Math.max(0, sinT) * Math.PI));

          // Squared-off fierce reptilian snout profile (superellipse)
          const sqX = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.82);
          const browRidge =
            Math.exp(-Math.pow((z - 21.5) / 7.5, 2)) *
            Math.pow(Math.max(0, sinT), 1.6) *
            Math.pow(Math.abs(cosT), 1.4) *
            2.6;
          const centralCrest = Math.pow(Math.max(0, sinT), 5.0) * (1.8 - zn * 0.8);
          const ruggedBump = Math.sin(z * 0.45 + theta * 5.0) * 0.32 * (1 - zn * 0.5);

          let x = sqX * halfWidth * (1 - eyeRecessMask * 0.24);
          let y: number;
          if (isDorsal) {
            y = Math.pow(sinT, 0.72) * dorsalHeight + browRidge + centralCrest + ruggedBump;
          } else {
            // Arching upper palate cavity inside the mouth!
            const rimEdge = Math.pow(Math.abs(cosT), 2.2);
            const palateRoofY = THREE.MathUtils.lerp(3.2, 1.2, zn);
            y = THREE.MathUtils.lerp(palateRoofY, -0.35, rimEdge) + Math.min(0, sinT) * 0.3;
            x *= 0.94;
          }
          out.set(x, y, z);
        },
        true,
        false,
      ),
    );
    const upperSkullMesh = new THREE.Mesh(upperSkullGeom, this.headSkinMat);
    this.headBone.add(upperSkullMesh);

    // 2B. Irregular Natural Bony Armor Plates (Osteoderms) Across Skull Roof & Snout Bridge
    const plateSpecs: Array<[number, number, number, number, number, number, number]> = [
      // [x, y, z, sx, sy, sz, rotX]
      [0, 15.8, 3.0, 12.5, 2.4, 13.5, 0.08],
      [0, 16.5, 16.5, 11.2, 2.6, 12.0, 0.14],
      [0, 13.6, 29.0, 9.6, 2.2, 11.5, 0.22],
      [0, 10.6, 40.5, 8.2, 1.9, 10.2, 0.26],
      [0, 7.6, 49.5, 6.8, 1.5, 7.5, 0.34],
      // Asymmetric rugged lateral cheek plates + nostrils
      [-10.2, 13.2, 9.0, 5.2, 2.2, 11.0, 0.12],
      [10.2, 13.2, 9.0, 5.2, 2.2, 11.0, 0.12],
      [-9.4, 9.5, 33.0, 4.4, 1.8, 9.5, 0.2],
      [9.4, 9.5, 33.0, 4.4, 1.8, 9.5, 0.2],
      // Heavy rear occipital crown crests flaring backward
      [-8.5, 15.6, -5.5, 5.6, 3.0, 10.5, -0.22],
      [8.5, 15.6, -5.5, 5.6, 3.0, 10.5, -0.22],
      [0, 17.2, -6.5, 6.4, 3.4, 11.5, -0.26],
    ];
    const osteoGeom = this.trackGeom(new THREE.DodecahedronGeometry(1.0, 1));
    // Flatten & sculpt vertices slightly so each plate feels organic/craggy
    const op = osteoGeom.attributes.position;
    for (let i = 0; i < op.count; i++) {
      const vx = op.getX(i);
      const vy = op.getY(i);
      const vz = op.getZ(i);
      const n = 1 + 0.14 * Math.sin(vx * 5 + vz * 4);
      op.setXYZ(i, vx * n, vy * (vy > 0 ? 0.72 : 0.45) * n, vz * n);
    }
    osteoGeom.computeVertexNormals();
    for (const [px, py, pz, sx, sy, sz, rx] of plateSpecs) {
      const plate = new THREE.Mesh(osteoGeom, boneArmorMat);
      plate.position.set(px, py, pz);
      plate.scale.set(sx, sy, sz);
      plate.rotation.set(rx, px * 0.02, px * -0.035);
      this.headBone.add(plate);
    }

    // 2C. Wet Cavernous Upper Palate + Pitch-Black Deep Throat Cavity (depth enough to swallow opponent!)
    const palateGeom = this.trackGeom(
      new THREE.CylinderGeometry(8.5, 13.2, 42, 16, 1, true, -Math.PI * 0.5, Math.PI),
    );
    palateGeom.rotateX(Math.PI / 2);
    palateGeom.rotateZ(Math.PI);
    const palateMesh = new THREE.Mesh(palateGeom, oralFleshMat);
    palateMesh.position.set(0, 1.2, 26);
    palateMesh.scale.set(1.05, 0.52, 1);
    this.headBone.add(palateMesh);

    // Deep pitch-black abyssal throat gullet behind the tongue
    const gulletGeom = this.trackGeom(new THREE.CylinderGeometry(11.5, 7.2, 34, 16, 1, false));
    gulletGeom.rotateX(Math.PI / 2);
    const gulletMesh = new THREE.Mesh(gulletGeom, throatVoidMat);
    gulletMesh.position.set(0, -1.5, -2.5);
    this.headBone.add(gulletMesh);

    // Anchors for exact cinematic swallow & snout framing
    this.mouthCavityAnchor.position.set(0, -2.2, 24.5);
    this.snoutTipAnchor.position.set(0, 2.0, 56.0);
    this.headBone.add(this.mouthCavityAnchor, this.snoutTipAnchor);

    // 2D. Upper Gum Ridges & Two Rows of Organic Curved Ivory Teeth (Outer ~5m Fangs + Inner Palatal Row)
    const upperFangGeom = this.trackGeom(buildCurvedFangGeometry(0.95, 5.2, 1.35, fangRadialSegs, fangHeightSegs));
    const innerFangGeom = this.trackGeom(buildCurvedFangGeometry(0.58, 2.8, 0.82, fangRadialSegs, fangHeightSegs));
    const gumGeom = this.trackGeom(new THREE.CapsuleGeometry(1.15, 2.2, 4, 8));

    const upperToothPairs = 11;
    for (let i = 0; i < upperToothPairs; i++) {
      const s = i / (upperToothPairs - 1); // 0 (front snout) .. 1 (back corner)
      const z = THREE.MathUtils.lerp(52.5, 11.0, s);
      const halfW = THREE.MathUtils.lerp(5.8, 14.6, Math.pow(s, 0.68));
      // Largest front/mid hunting fangs are ~5.0–5.3m long, tapering smoothly toward back corner
      const lenScale = 0.68 + 0.36 * Math.sin((1 - s * 0.78) * Math.PI * 0.72);
      const yGum = THREE.MathUtils.lerp(0.65, -0.1, s);

      for (const side of [-1, 1]) {
        const x = side * halfW;
        // Fleshy gum collar anchoring the tooth root
        const gum = new THREE.Mesh(gumGeom, oralFleshMat);
        gum.position.set(x * 0.98, yGum + 0.3, z);
        gum.rotation.x = Math.PI / 2;
        this.headBone.add(gum);

        // Outer massive curved ivory fang pointing downward (-Y) & curving backward (-Z) into throat
        const fang = new THREE.Mesh(upperFangGeom, toothMat);
        fang.position.set(x * 0.96, yGum + 0.1, z);
        fang.rotation.set(-0.08, side * 0.14, Math.PI + side * 0.08);
        fang.scale.set(0.9 + (1 - s) * 0.22, lenScale, 0.9 + (1 - s) * 0.22);
        this.headBone.add(fang);

        // Inner palatal secondary gripping row (every second pair from front-mid)
        if (i >= 1 && i <= 8) {
          const inner = new THREE.Mesh(innerFangGeom, toothMat);
          inner.position.set(x * 0.76, yGum + 1.0, z - 0.8);
          inner.rotation.set(-0.2, side * 0.1, Math.PI + side * 0.14);
          inner.scale.setScalar(0.85 + 0.22 * (1 - s));
          this.headBone.add(inner);
        }
      }
    }

    // 2E. Hinged Colossal Lower Jaw (rotates cleanly up to ~100° = 1.74 rad with ZERO skull clipping!)
    // Hinge placed cleanly at rear ventral skull articulation (y = -2.2, z = 3.5)
    this.lowerJawBone.position.set(0, -2.2, 3.5);
    this.headBone.add(this.lowerJawBone);

    const mandibleGeom = this.trackGeom(
      buildLowerMandibleGeometry(
        Math.max(8, Math.floor(headRadialSegs * 0.55)),
        Math.max(18, Math.floor(headRadialSegs * 0.95)),
      ),
    );
    const mandibleMesh = new THREE.Mesh(mandibleGeom, this.headSkinMat);
    this.lowerJawBone.add(mandibleMesh);

    // Heavy armored chin keel plate underneath the lower jaw
    const chinPlate = new THREE.Mesh(osteoGeom, boneArmorMat);
    chinPlate.position.set(0, -6.2, 37.5);
    chinPlate.scale.set(8.6, 2.2, 16.5);
    chinPlate.rotation.x = -0.14;
    this.lowerJawBone.add(chinPlate);

    // Wet muscular oral floor sealing the bottom of the horseshoe mandible
    const floorShape = new THREE.Shape();
    floorShape.moveTo(-13.8, 1.5);
    floorShape.quadraticCurveTo(-13.2, 36.0, -7.2, 48.0);
    floorShape.quadraticCurveTo(0, 52.0, 7.2, 48.0);
    floorShape.quadraticCurveTo(13.2, 36.0, 13.8, 1.5);
    floorShape.closePath();
    const floorGeom = this.trackGeom(
      new THREE.ExtrudeGeometry(floorShape, { depth: 2.2, bevelEnabled: false }),
    );
    floorGeom.rotateX(Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeom, oralFleshMat);
    floorMesh.position.set(0, -2.4, 0);
    this.lowerJawBone.add(floorMesh);

    // Muscular wet articulated tongue resting inside the lower jaw cavity
    this.tongueBone.position.set(0, -1.6, 8.0);
    this.lowerJawBone.add(this.tongueBone);
    const tongueZ = [0, 7, 15, 23, 31, 37];
    const tongueGeom = this.trackGeom(
      buildLoftedGeometry(
        tongueZ,
        14,
        (idx, t, theta, out) => {
          const z = tongueZ[idx];
          const w = THREE.MathUtils.lerp(8.2, 2.8, Math.pow(t, 1.15));
          const h = THREE.MathUtils.lerp(2.8, 0.9, t);
          const ridge = Math.sin(t * Math.PI * 5) * 0.25;
          out.set(Math.cos(theta) * w, Math.sin(theta) * h + ridge + 0.8 * Math.sin(t * Math.PI), z);
        },
        true,
        false,
      ),
    );
    const tongueMesh = new THREE.Mesh(tongueGeom, oralFleshMat);
    this.tongueBone.add(tongueMesh);

    // Two Rows of Organic Curved Ivory Teeth Mounted Directly on the Lower Jaw (interlocking cleanly!)
    const lowerToothPairs = 10;
    for (let i = 0; i < lowerToothPairs; i++) {
      const s = i / (lowerToothPairs - 1);
      const z = THREE.MathUtils.lerp(49.2, 9.5, s);
      const halfW = THREE.MathUtils.lerp(5.1, 13.6, Math.pow(s, 0.7));
      const lenScale = 0.62 + 0.38 * Math.sin((1 - s * 0.72) * Math.PI * 0.72);
      const yGum = 0.35;

      for (const side of [-1, 1]) {
        const x = side * halfW;
        const gum = new THREE.Mesh(gumGeom, oralFleshMat);
        gum.position.set(x * 0.97, yGum - 0.35, z);
        gum.rotation.x = Math.PI / 2;
        this.lowerJawBone.add(gum);

        // Outer curved fang pointing UP (+Y) and curving backward (-Z)
        const fang = new THREE.Mesh(upperFangGeom, toothMat);
        fang.position.set(x * 0.95, yGum, z);
        fang.rotation.set(-0.08, side * -0.14, side * -0.06);
        fang.scale.set(0.86 + (1 - s) * 0.18, lenScale, 0.86 + (1 - s) * 0.18);
        this.lowerJawBone.add(fang);

        // Inner lower row
        if (i >= 1 && i <= 7) {
          const inner = new THREE.Mesh(innerFangGeom, toothMat);
          inner.position.set(x * 0.76, yGum - 0.25, z - 0.6);
          inner.rotation.set(-0.22, side * -0.08, side * -0.12);
          inner.scale.setScalar(0.82 + 0.18 * (1 - s));
          this.lowerJawBone.add(inner);
        }
      }
    }

    // Fleshy elastic jaw-corner muscular cheek folds (stretching smoothly as the jaw opens 100°!)
    const foldGeom = this.trackGeom(new THREE.CylinderGeometry(1.8, 2.4, 10.5, 8));
    for (const side of [-1, 1]) {
      const fold = new THREE.Mesh(foldGeom, oralFleshMat);
      fold.position.set(side * 13.8, -1.0, 9.5);
      fold.rotation.z = side * 0.15;
      this.headBone.add(fold);
      this.jawFoldMeshes.push(fold);
    }
  }

  /**
   * Builds ONE of the two symmetrical 12-meter (radius 6m) abyssal eyes recessed inside
   * heavy supraorbital bone armor plates, with animated upper/lower thick eyelids,
   * glossy wet cornea, and independently movable vertical slit pupil.
   */
  private buildRecessedEye(
    side: -1 | 1,
    eyeSegs: number,
    irisMat: THREE.Material,
    pupilMat: THREE.Material,
    corneaMat: THREE.Material,
    boneArmorMat: THREE.Material,
  ): LeviathanEyeRig {
    const socketGroup = new THREE.Group();
    // Seated cleanly into the sculpted upper-lateral orbital recess of the skull!
    socketGroup.position.set(side * 12.2, 7.4, 21.5);
    // Outward-and-slightly-forward predatory gaze angle (facing ±X with slight +Y/+Z cant)
    socketGroup.rotation.set(-0.22, side * (Math.PI * 0.5 - 0.26), 0);
    this.headBone.add(socketGroup);

    const eyeRadius = 6.0; // EXACT 12-meter diameter!

    // Deep sculpted dark orbital socket rim surrounding the eyeball so it NEVER bulges out
    const rimGeom = this.trackGeom(new THREE.TorusGeometry(eyeRadius * 1.03, 1.35, 10, eyeSegs));
    const rimMesh = new THREE.Mesh(rimGeom, boneArmorMat);
    rimMesh.position.set(0, 0, -0.4);
    rimMesh.scale.set(1.12, 0.96, 1.15);
    socketGroup.add(rimMesh);

    // Heavy jutting supraorbital bone armor plates overhanging the top of each eye
    const browGeom = this.trackGeom(new THREE.DodecahedronGeometry(1.0, 1));
    const browMain = new THREE.Mesh(browGeom, boneArmorMat);
    browMain.position.set(0, eyeRadius * 0.92, 1.2);
    browMain.scale.set(7.6, 2.2, 4.4);
    browMain.rotation.set(0.28, 0, side * -0.12);
    socketGroup.add(browMain);

    const browRear = new THREE.Mesh(browGeom, boneArmorMat);
    browRear.position.set(side * -4.2, eyeRadius * 0.65, 0.4);
    browRear.scale.set(4.5, 2.0, 3.8);
    browRear.rotation.set(0.18, side * 0.3, side * 0.25);
    socketGroup.add(browRear);

    // Recessed eyeball bone (rotates smoothly for subtle gaze tracking!)
    const eyeballBone = new THREE.Group();
    eyeballBone.position.set(0, 0, -1.6); // Recessed back inside socket!
    socketGroup.add(eyeballBone);

    // Golden radial iris eyeball dome (facing +Z in socket-local space!)
    const eyeballGeom = this.trackGeom(
      new THREE.SphereGeometry(eyeRadius, eyeSegs, Math.floor(eyeSegs * 0.75), 0, Math.PI * 2, 0, Math.PI * 0.68),
    );
    // Rotate sphere pole (+Y) onto +Z so polar UV radial iris maps cleanly centered on +Z!
    eyeballGeom.rotateX(Math.PI / 2);
    // Remap UVs to planar projection across the front iris face so the radial golden iris texture is distortion-free!
    const ePos = eyeballGeom.attributes.position;
    const eUv = eyeballGeom.attributes.uv;
    for (let i = 0; i < ePos.count; i++) {
      const px = ePos.getX(i);
      const py = ePos.getY(i);
      eUv.setXY(i, 0.5 + (px / (eyeRadius * 2.04)), 0.5 + (py / (eyeRadius * 2.04)));
    }
    eUv.needsUpdate = true;
    const eyeballMesh = new THREE.Mesh(eyeballGeom, irisMat);
    eyeballBone.add(eyeballMesh);

    // Independent Vertical Black Slit Pupil conforming tightly to the spherical eyeball curvature!
    const pupilBone = new THREE.Group();
    eyeballBone.add(pupilBone);

    const pupilShape = new THREE.Shape();
    pupilShape.moveTo(0, 3.85);
    pupilShape.bezierCurveTo(1.25, 2.1, 1.35, -2.1, 0, -3.85);
    pupilShape.bezierCurveTo(-1.35, -2.1, -1.25, 2.1, 0, 3.85);
    const pupilGeom = this.trackGeom(new THREE.ShapeGeometry(pupilShape, 14));
    // Project pupil vertices directly onto sphere surface (r = eyeRadius + 0.08) so it wraps organically!
    const pPos = pupilGeom.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      const rSq = eyeRadius * eyeRadius - px * px - py * py;
      const pz = Math.sqrt(Math.max(1.0, rSq)) + 0.09;
      pPos.setXYZ(i, px, py, pz);
    }
    pPos.needsUpdate = true;
    pupilGeom.computeVertexNormals();
    const pupilMesh = new THREE.Mesh(pupilGeom, pupilMat);
    pupilBone.add(pupilMesh);

    // Glossy wet cornea outer shell catching ocean surface reflections
    const corneaGeom = this.trackGeom(
      new THREE.SphereGeometry(eyeRadius + 0.22, eyeSegs, Math.floor(eyeSegs * 0.6), 0, Math.PI * 2, 0, Math.PI * 0.52),
    );
    corneaGeom.rotateX(Math.PI / 2);
    const corneaMesh = new THREE.Mesh(corneaGeom, corneaMat);
    corneaMesh.renderOrder = 3;
    eyeballBone.add(corneaMesh);

    // Thick, Armored, Scale-Textured Animated Upper & Lower Eyelids!
    // When closed (lidOpen = 0), upper and lower lids meet seamlessly across the center horizontal seam,
    // looking like dark armored seafloor rock/scales!
    const lidRadius = eyeRadius + 0.45;
    const upperLidBone = new THREE.Group();
    upperLidBone.position.copy(eyeballBone.position);
    socketGroup.add(upperLidBone);

    const lowerLidBone = new THREE.Group();
    lowerLidBone.position.copy(eyeballBone.position);
    socketGroup.add(lowerLidBone);

    // Each lid is a quarter-sphere armored hood covering top or bottom half of the +Z front hemisphere
    const lidGeom = this.trackGeom(
      new THREE.SphereGeometry(lidRadius, eyeSegs, 10, 0, Math.PI, 0, Math.PI * 0.56),
    );
    // Thick eyelid lip edge so close-ups show real heavy reptilian flesh/armor thickness!
    const lipGeom = this.trackGeom(
      new THREE.TorusGeometry(lidRadius * 0.99, 0.48, 8, eyeSegs, Math.PI),
    );

    const upperLidMesh = new THREE.Mesh(lidGeom, this.headSkinMat);
    const upperLipMesh = new THREE.Mesh(lipGeom, boneArmorMat);
    upperLipMesh.rotation.x = Math.PI / 2;
    upperLidBone.add(upperLidMesh, upperLipMesh);

    const lowerLidMesh = new THREE.Mesh(lidGeom, this.headSkinMat);
    lowerLidMesh.rotation.z = Math.PI;
    const lowerLipMesh = new THREE.Mesh(lipGeom, boneArmorMat);
    lowerLipMesh.rotation.x = Math.PI / 2;
    lowerLipMesh.rotation.z = Math.PI;
    lowerLidBone.add(lowerLidMesh, lowerLipMesh);

    return {
      side,
      socketGroup,
      eyeballBone,
      pupilBone,
      pupilMesh,
      upperLidBone,
      lowerLidBone,
      corneaMesh,
    };
  }

  /**
   * Builds the 185-meter articulated muscular oceanic spine (6 torso/abdomen vertebrae + 6 tail vertebrae
   * = 12 hierarchical bones), dorsal protective osteoderm plates & spines, 2 large front hydrodynamic
   * flippers, 2 smaller rear pelvic flippers, and a broad crescent caudal fluke.
   */
  private buildArticulatedBodyAndTail(
    radialSegs: number,
    finSpanSegs: number,
    finChordSegs: number,
    boneArmorMat: THREE.Material,
  ): {
    frontFins: [THREE.Group, THREE.Group];
    rearFins: [THREE.Group, THREE.Group];
  } {
    // 12 hierarchical vertebral segments stretching 185m behind the 65m head (total length = 250m!)
    const segLengths = [16, 18, 18, 17, 16, 15, 15, 14, 13, 12, 11, 10]; // sum = 175m + 14m caudal fluke -> ~250m total!
    const spineCount = 6; // indices 0..5 = spineBones, 6..11 = tailBones

    // Profile curve: broad muscular neck/shoulders near skull tapering smoothly to sleek powerful tail
    const widthCurve = (frac: number): number => {
      if (frac < 0.14) return THREE.MathUtils.lerp(16.2, 17.8, frac / 0.14); // massive muscular shoulders
      return THREE.MathUtils.lerp(17.8, 1.9, Math.pow((frac - 0.14) / 0.86, 1.08));
    };
    const heightCurve = (frac: number): number => {
      if (frac < 0.14) return THREE.MathUtils.lerp(14.5, 16.0, frac / 0.14);
      return THREE.MathUtils.lerp(16.0, 2.8, Math.pow((frac - 0.14) / 0.86, 1.05));
    };

    const dorsalSpineGeom = this.trackGeom(new THREE.ConeGeometry(1.0, 1.0, 6));
    const backPlateGeom = this.trackGeom(new THREE.DodecahedronGeometry(1.0, 1));

    let parentBone: THREE.Group = this.headBone;
    let cumulativeLen = 0;
    const totalSpineLen = segLengths.reduce((acc, v) => acc + v, 0);

    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      const f0 = cumulativeLen / totalSpineLen;
      const f1 = (cumulativeLen + len) / totalSpineLen;

      const bone = new THREE.Group();
      // First vertebral bone attaches cleanly behind the skull at z = -6.5m (with slight overlap for seamless joint fold!)
      bone.position.set(0, i === 0 ? 0.5 : 0, i === 0 ? -6.5 : -segLengths[i - 1] * 0.92);
      parentBone.add(bone);

      // Sculpted organic vertebral segment mesh with natural joint-fold taper & overlapping dorsal/ventral muscles
      const segZ = [2.2, -len * 0.25, -len * 0.65, -len - 1.6];
      const segGeom = this.trackGeom(
        buildLoftedGeometry(
          segZ,
          radialSegs,
          (sIdx, t, theta, out) => {
            const f = THREE.MathUtils.lerp(f0, f1, t);
            const w = widthCurve(f);
            const h = heightCurve(f);
            // Organic muscular fold swelling slightly in mid-segment & tucking neatly at articulation folds
            const foldBulge = sIdx === 0 || sIdx === segZ.length - 1 ? 0.94 : 1.03;
            const c = Math.cos(theta);
            const s = Math.sin(theta);
            // Hydrodynamic marine-reptile cross section: armored dorsal ridge, full muscular flanks, streamlined belly keel
            const dorsalRidge = Math.pow(Math.max(0, s), 5.0) * (1.5 * (1 - f * 0.65));
            const ventralKeel = Math.pow(Math.max(0, -s), 3.0) * (0.9 * (1 - f * 0.5));
            const lateralMuscle = Math.sin(theta * 2) * 0.04;
            out.set(
              c * w * foldBulge * (1 + lateralMuscle),
              s * h * foldBulge + dorsalRidge - ventralKeel,
              segZ[sIdx],
            );
          },
          false,
          false,
        ),
      );
      const segMesh = new THREE.Mesh(segGeom, this.bodySkinMat);
      bone.add(segMesh);

      // Dorsal protective armor osteoderm plate & swept-back bony spine along the entire back!
      const fMid = (f0 + f1) * 0.5;
      const hMid = heightCurve(fMid);
      const wMid = widthCurve(fMid);

      const plate = new THREE.Mesh(backPlateGeom, boneArmorMat);
      plate.position.set(0, hMid * 0.95, -len * 0.48);
      plate.scale.set(wMid * 0.42, 1.8 * (1 - fMid * 0.6) + 0.5, len * 0.46);
      bone.add(plate);

      // Swept-back bony dorsal fin spine (taller along torso, sleeker along tail)
      const spineH = THREE.MathUtils.lerp(9.5, 2.8, Math.pow(fMid, 0.85));
      const spine = new THREE.Mesh(dorsalSpineGeom, boneArmorMat);
      spine.position.set(0, hMid + spineH * 0.32, -len * 0.52);
      spine.rotation.x = -0.46; // swept backward hydrodynamically!
      spine.scale.set(0.85 + (1 - fMid) * 0.9, spineH, 1.6 + (1 - fMid) * 1.4);
      bone.add(spine);

      if (i < spineCount) {
        this.spineBones.push(bone);
      } else {
        this.tailBones.push(bone);
      }

      parentBone = bone;
      cumulativeLen += len;
    }

    // Two LARGE Front Hydrodynamic Pectoral Flippers mounted on Spine Segment 1 (muscular shoulders)
    const frontLeftGeom = this.trackGeom(
      buildHydrodynamicFlipperGeometry(42, 15.5, 3.8, -1, finSpanSegs, finChordSegs),
    );
    const frontRightGeom = this.trackGeom(
      buildHydrodynamicFlipperGeometry(42, 15.5, 3.8, 1, finSpanSegs, finChordSegs),
    );

    const leftFrontFinBone = new THREE.Group();
    leftFrontFinBone.position.set(-14.2, -3.8, -6.5);
    leftFrontFinBone.add(new THREE.Mesh(frontLeftGeom, this.bodySkinMat));
    // Shoulder joint armor fold
    const shArmorL = new THREE.Mesh(backPlateGeom, boneArmorMat);
    shArmorL.position.set(-2.5, 1.2, 0.5);
    shArmorL.scale.set(4.5, 2.5, 6.2);
    leftFrontFinBone.add(shArmorL);
    this.spineBones[1].add(leftFrontFinBone);

    const rightFrontFinBone = new THREE.Group();
    rightFrontFinBone.position.set(14.2, -3.8, -6.5);
    rightFrontFinBone.add(new THREE.Mesh(frontRightGeom, this.bodySkinMat));
    const shArmorR = new THREE.Mesh(backPlateGeom, boneArmorMat);
    shArmorR.position.set(2.5, 1.2, 0.5);
    shArmorR.scale.set(4.5, 2.5, 6.2);
    rightFrontFinBone.add(shArmorR);
    this.spineBones[1].add(rightFrontFinBone);

    // Two SMALLER Rear Pelvic Flippers mounted on Spine Segment 4
    const rearLeftGeom = this.trackGeom(
      buildHydrodynamicFlipperGeometry(23, 9.5, 2.2, -1, Math.max(5, finSpanSegs - 4), Math.max(6, finChordSegs - 4)),
    );
    const rearRightGeom = this.trackGeom(
      buildHydrodynamicFlipperGeometry(23, 9.5, 2.2, 1, Math.max(5, finSpanSegs - 4), Math.max(6, finChordSegs - 4)),
    );

    const leftRearFinBone = new THREE.Group();
    leftRearFinBone.position.set(-9.5, -3.2, -5.5);
    leftRearFinBone.add(new THREE.Mesh(rearLeftGeom, this.bodySkinMat));
    this.spineBones[4].add(leftRearFinBone);

    const rightRearFinBone = new THREE.Group();
    rightRearFinBone.position.set(9.5, -3.2, -5.5);
    rightRearFinBone.add(new THREE.Mesh(rearRightGeom, this.bodySkinMat));
    this.spineBones[4].add(rightRearFinBone);

    // Broad Sweeping Vertical-Crescent Caudal Tail Fin attached to the last tail bone!
    const lastTail = this.tailBones[this.tailBones.length - 1];
    this.caudalFinBone.position.set(0, 0, -9.2);
    lastTail.add(this.caudalFinBone);

    const flukeShape = new THREE.Shape();
    flukeShape.moveTo(0, 2.4);
    flukeShape.bezierCurveTo(-5.5, 11.5, -12.0, 21.0, -21.5, 23.5); // sweeping upper lobe
    flukeShape.bezierCurveTo(-15.0, 12.0, -11.5, 5.0, -10.0, 0); // trailing crescent notch
    flukeShape.bezierCurveTo(-11.5, -5.0, -14.5, -11.5, -19.5, -20.5); // sweeping lower lobe
    flukeShape.bezierCurveTo(-10.5, -17.0, -5.0, -9.5, 0, -2.4);
    flukeShape.closePath();

    const flukeGeom = this.trackGeom(
      new THREE.ExtrudeGeometry(flukeShape, {
        depth: 1.4,
        bevelEnabled: true,
        bevelThickness: 0.55,
        bevelSize: 0.45,
        bevelSegments: 2,
      }),
    );
    // Align extruded 2D fluke cleanly into the vertical YZ plane pointing backward (-Z)!
    flukeGeom.translate(0, 0, -0.7);
    flukeGeom.rotateY(-Math.PI / 2);
    const flukeMesh = new THREE.Mesh(flukeGeom, this.bodySkinMat);
    this.caudalFinBone.add(flukeMesh);

    return {
      frontFins: [leftFrontFinBone, rightFrontFinBone],
      rearFins: [leftRearFinBone, rightRearFinBone],
    };
  }

  /**
   * Drives synchronized skeletal animations across head, jaw (~0..100°), tongue,
   * eyelids, vertebral spine wave, tail propulsion, and pectoral/pelvic flippers.
   */
  public applyAnimation(state: LeviathanAnimState): void {
    const t = state.time;

    // 1. Subtle living head micro-motion + optional pitch/yaw offset
    this.headBone.rotation.set(
      (state.headPitchOffset ?? 0) + Math.sin(t * state.swimFreq * 0.65) * 0.025,
      (state.headYawOffset ?? 0) + Math.sin(t * state.swimFreq) * state.swimAmp * 0.14,
      Math.cos(t * state.swimFreq * 0.8) * 0.02,
    );

    // 2. Articulated Lower Jaw opening (0 = closed tightly .. 1 = ~100° wide gape = 1.745 rad!)
    const jawClamped = clamp01(state.jawOpen);
    this.lowerJawBone.rotation.x = jawClamped * 1.74;

    // Muscular tongue arches slightly inside the open maw
    this.tongueBone.rotation.x = -jawClamped * 0.14 + Math.sin(t * 3.8) * 0.04 * jawClamped;

    // Stretch elastic cheek folds naturally as the jaw opens wide
    for (const fold of this.jawFoldMeshes) {
      fold.scale.set(1, 0.45 + jawClamped * 1.45, 1);
      fold.position.y = -1.0 - jawClamped * 4.2;
      fold.rotation.x = jawClamped * 0.52;
    }

    // 3. Thick Armored Eyelids Opening/Closing Independently (0 = sealed shut, 1 = wide open)
    const lidOpen = clamp01(state.eyelidOpen);
    for (const eye of this.eyes) {
      // Closed = upper lid pitched forward (+0.02) and lower lid (-0.02) sealing across the center horizontal seam!
      // Open = upper lid rotates back -1.18 rad, lower lid rotates down +1.05 rad exposing the full 12m golden iris!
      eye.upperLidBone.rotation.x = THREE.MathUtils.lerp(0.02, -1.18, lidOpen);
      eye.lowerLidBone.rotation.x = THREE.MathUtils.lerp(-0.02, 1.05, lidOpen);

      // Vertical slit pupil constriction (menacing predator focus!)
      const slitWidth = THREE.MathUtils.lerp(1.38, 0.44, clamp01(state.pupilConstriction));
      eye.pupilMesh.scale.set(slitWidth, 1.02, 1.0);
    }

    // 4. Synchronized Undulatory Spine & Tail Wave (propagating naturally from neck -> caudal fluke!)
    const allVertebrae = [...this.spineBones, ...this.tailBones];
    for (let i = 0; i < allVertebrae.length; i++) {
      const frac = (i + 1) / allVertebrae.length;
      const phase = t * state.swimFreq - i * 0.52;
      const lateralYaw = Math.sin(phase) * state.swimAmp * (0.28 + frac * 1.05);
      const verticalPitch = Math.cos(phase * 0.72) * state.swimAmp * (0.08 + frac * 0.22);
      allVertebrae[i].rotation.set(verticalPitch, lateralYaw, Math.sin(phase) * 0.03 * frac);
    }

    // Powerful caudal tail fin whip slightly phase-delayed behind the final tail vertebra
    const tailPhase = t * state.swimFreq - allVertebrae.length * 0.52 - 0.45;
    this.caudalFinBone.rotation.y = Math.sin(tailPhase) * state.swimAmp * 1.45;

    // 5. Hydrodynamic Pectoral & Pelvic Flipper Rowing / Feathering Strokes
    const [lFront, rFront] = this.frontFinBones;
    const frontStroke = Math.sin(t * state.finFlapFreq) * state.finFlapAmp;
    const frontFeather = Math.cos(t * state.finFlapFreq) * state.finFlapAmp * 0.48;
    lFront.rotation.set(frontFeather, 0.24 - frontStroke * 0.25, -0.18 + frontStroke);
    rFront.rotation.set(frontFeather, -0.24 + frontStroke * 0.25, 0.18 - frontStroke);

    const [lRear, rRear] = this.rearFinBones;
    const rearStroke = Math.sin(t * state.finFlapFreq - 1.2) * state.finFlapAmp * 0.75;
    lRear.rotation.set(rearStroke * 0.35, 0.28, -0.12 + rearStroke);
    rRear.rotation.set(rearStroke * 0.35, -0.28, 0.12 - rearStroke);

    // 6. Subtle Deep-Sea Bioluminescent Pulse (never garish neon!)
    const bio = 0.28 + clamp01(state.bioPulse) * 0.38 + Math.sin(t * 1.8) * 0.07;
    this.headSkinMat.emissiveIntensity = bio;
    this.bodySkinMat.emissiveIntensity = bio * 0.88;
  }

  /**
   * Rotates each eyeball & vertical slit pupil independently to track and lock onto a world-space target
   * (such as the terrified opponent standing directly above on the ocean surface!).
   */
  public aimPupilsAtWorld(worldTarget: THREE.Vector3, lerpFactor = 1.0): void {
    this.root.updateMatrixWorld(true);
    for (const eye of this.eyes) {
      _tmpInvMat.copy(eye.socketGroup.matrixWorld).invert();
      _tmpLocalTarget.copy(worldTarget).applyMatrix4(_tmpInvMat);
      // Compute clamped angular yaw/pitch within the recessed orbital socket so eyeball never clips eyelids
      const yaw = THREE.MathUtils.clamp(Math.atan2(_tmpLocalTarget.x, Math.max(1.5, _tmpLocalTarget.z)), -0.34, 0.34);
      const pitch = THREE.MathUtils.clamp(
        -Math.atan2(_tmpLocalTarget.y, Math.max(1.5, _tmpLocalTarget.z)),
        -0.3,
        0.3,
      );
      eye.eyeballBone.rotation.y = THREE.MathUtils.lerp(eye.eyeballBone.rotation.y, yaw * 0.55, lerpFactor);
      eye.eyeballBone.rotation.x = THREE.MathUtils.lerp(eye.eyeballBone.rotation.x, pitch * 0.55, lerpFactor);
      eye.pupilBone.rotation.y = THREE.MathUtils.lerp(eye.pupilBone.rotation.y, yaw * 0.65, lerpFactor);
      eye.pupilBone.rotation.x = THREE.MathUtils.lerp(eye.pupilBone.rotation.x, pitch * 0.65, lerpFactor);
    }
  }

  /** Returns the world-space center of either the Left (0) or Right (1) 12-meter eye. */
  public getEyeWorldPosition(eyeIndex: 0 | 1, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.eyes[eyeIndex].eyeballBone.getWorldPosition(out);
    return out;
  }

  /** Returns the world-space center of the dark oral cavity (for verifying opponent entry before hiding). */
  public getMouthCavityWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.mouthCavityAnchor.getWorldPosition(out);
    return out;
  }

  /** Returns the world-space tip of the snout. */
  public getSnoutTipWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.snoutTipAnchor.getWorldPosition(out);
    return out;
  }

  /** Helper to place the Leviathan so one chosen eye sits at an exact target world coordinate. */
  public alignEyeToWorldPosition(eyeIndex: 0 | 1, desiredEyeWorldPos: THREE.Vector3): void {
    this.root.updateMatrixWorld(true);
    this.eyes[eyeIndex].eyeballBone.getWorldPosition(_tmpWorldPos);
    this.root.position.addScaledVector(_tmpWorldPos, -1).add(desiredEyeWorldPos);
    this.root.updateMatrixWorld(true);
  }

  private trackGeom<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
