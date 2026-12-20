import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';

export interface RaijinEyeRig {
  side: -1 | 1;
  socketGroup: THREE.Group;
  eyeballBone: THREE.Bone;
  pupilBone: THREE.Bone;
  pupilMesh: THREE.Mesh;
  upperLidBone: THREE.Bone;
  lowerLidBone: THREE.Bone;
  irisMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  eyeArc: THREE.Line;
}

export interface RaijinLimbRig {
  isFront: boolean;
  side: -1 | 1;
  shoulderBone: THREE.Bone;
  elbowBone: THREE.Bone;
  wristBone: THREE.Bone;
  fingerBases: THREE.Bone[];
  fingerTips: THREE.Bone[];
  clawArcs: THREE.Line[];
}

export interface RaijinAnimState {
  time: number;
  mode: 'flight' | 'roar' | 'dive' | 'idle' | 'forming' | 'dissolving';
  jawOpen: number; // 0 (closed) .. 1 (~80 deg open)
  eyelidOpen: number; // 0 (closed) .. 1 (wide open)
  pupilConstriction: number; // 0 (normal) .. 1 (razor vertical slit)
  eyeGlow: number; // 0 .. 2.5 progressive eye brilliance
  throatCharge: number; // 0 .. 1 condensed electricity inside throat & jaw
  formationProgress: number; // 0 .. 1 progressive head-to-tail materialization
  dissolutionProgress: number; // 0 .. 1 progressive body-to-sparks dissolution
  electricIntensity: number; // 0 .. 1.5 overall electric activity
  targetWorldPos?: THREE.Vector3 | null;
  headYawOffset?: number;
  headPitchOffset?: number;
  attackPosture?: number; // 0 .. 1 front limbs advancing forward during dive
}

export interface RaijinModelStats {
  triangleCount: number;
  boneCount: number;
  textureSize: number;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vPrevUp = new THREE.Vector3();
const _vLocal = new THREE.Vector3();
const _vWorldA = new THREE.Vector3();
const _vWorldB = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _invMat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(0.0001, e1 - e0));
  return t * t * (3 - 2 * t);
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Updates a multi-segment jagged electric arc between two points in its parent's local coordinate frame. */
function updateArcLine(
  line: THREE.Line,
  a: THREE.Vector3,
  b: THREE.Vector3,
  jitter: number,
  seed: number,
): void {
  const attr = line.geometry.attributes.position as THREE.BufferAttribute;
  const n = attr.count;
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1);
    const env = Math.sin(f * Math.PI);
    const jx = (hash1(seed + i * 17.3) - 0.5) * 2 * jitter * env;
    const jy = (hash1(seed + i * 31.7) - 0.5) * 2 * jitter * env;
    const jz = (hash1(seed + i * 47.9) - 0.5) * 2 * jitter * env;
    attr.setXYZ(
      i,
      THREE.MathUtils.lerp(a.x, b.x, f) + jx,
      THREE.MathUtils.lerp(a.y, b.y, f) + jy,
      THREE.MathUtils.lerp(a.z, b.z, f) + jz,
    );
  }
  attr.needsUpdate = true;
}

/** Converts a grayscale procedural height canvas into a crisp tangent-space RGB normal map. */
function buildNormalFromHeight(heightCanvas: HTMLCanvasElement, strength: number): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;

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

interface RaijinPbrMapSet {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  ao: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

/**
 * Generates realistic condensed-electricity dragon scale PBR maps (Albedo, Normal, Roughness, AO, Emissive).
 * Strictly honors the palette:
 * - Abyssal Blue: #081C35
 * - Electric Blue: #147CFF
 * - Light Cyan: #65D9FF
 * - Electric White: #E8FAFF
 * - Silver: #A9C4D9
 * Ensures detailed overlapping scales, ventral armor bands, specular relief, and crackling sub-scale
 * energy veins WITHOUT ever washing the dragon out into a flat blue or blown-out white silhouette!
 */
function createDragonScaleMaps(
  size: number,
  variant: 'head' | 'body' | 'limb' | 'tail',
): RaijinPbrMapSet {
  const aCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');
  const eCanvas = document.createElement('canvas');

  const eSize = Math.min(1024, size);
  aCanvas.width = aCanvas.height = size;
  hCanvas.width = hCanvas.height = size;
  rCanvas.width = rCanvas.height = size;
  aoCanvas.width = aoCanvas.height = size;
  eCanvas.width = eCanvas.height = eSize;

  const actx = aCanvas.getContext('2d')!;
  const hctx = hCanvas.getContext('2d')!;
  const rctx = rCanvas.getContext('2d')!;
  const aoctx = aoCanvas.getContext('2d')!;
  const ectx = eCanvas.getContext('2d')!;

  // Base deep condensed-electricity tonal gradient (dorsal abyssal -> electric-blue flanks -> silver-plated belly)
  const bg = actx.createLinearGradient(0, 0, 0, size);
  if (variant === 'body' || variant === 'tail') {
    bg.addColorStop(0.0, '#061529');
    bg.addColorStop(0.28, '#081C35');
    bg.addColorStop(0.55, '#0D3566');
    bg.addColorStop(0.76, '#1454A6');
    bg.addColorStop(0.88, '#4E7EA3');
    bg.addColorStop(1.0, '#A9C4D9');
  } else if (variant === 'head') {
    bg.addColorStop(0.0, '#081C35');
    bg.addColorStop(0.42, '#0E366A');
    bg.addColorStop(0.78, '#145CB8');
    bg.addColorStop(1.0, '#6B99BE');
  } else {
    bg.addColorStop(0.0, '#071930');
    bg.addColorStop(0.5, '#0F3E7A');
    bg.addColorStop(1.0, '#2B6CB0');
  }
  actx.fillStyle = bg;
  actx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#525252';
  hctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#7c7c7c';
  rctx.fillRect(0, 0, size, size);

  aoctx.fillStyle = '#d8d8d8';
  aoctx.fillRect(0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, eSize, eSize);

  // Overlapping sculpted hexagonal/shield draconic scales
  const rows = variant === 'head' ? 42 : variant === 'body' ? 48 : variant === 'tail' ? 38 : 30;
  const baseCols = variant === 'head' ? 34 : variant === 'body' ? 40 : variant === 'tail' ? 28 : 24;

  for (let row = 0; row < rows; row++) {
    const v = row / rows;
    const isVentralBand = (variant === 'body' || variant === 'tail') && v > 0.78;
    const cols = isVentralBand
      ? Math.max(8, Math.round(baseCols * 0.34))
      : Math.round(baseCols * (v < 0.25 ? 0.85 : 1.05));
    const cellW = size / cols;
    const cellH = size / rows;

    for (let col = 0; col < cols; col++) {
      const rnd = hash2D(col * 3.7 + 11, row * 5.1 + 19);
      const jx = (hash2D(col * 2.1, row * 8.3) - 0.5) * cellW * (isVentralBand ? 0.06 : 0.2);
      const jy = (hash2D(col * 6.9, row * 3.1) - 0.5) * cellH * 0.14;
      const cx = (col + (row % 2) * 0.5) * cellW + jx;
      const cy = (row + 0.5) * cellH + jy;
      const rx = cellW * (isVentralBand ? 0.56 : 0.54);
      const ry = cellH * (isVentralBand ? 0.62 : 0.68);

      // Shield/diamond scale path for crisp reptilian draconic silhouette
      const drawScalePath = (c2d: CanvasRenderingContext2D, sx: number, sy: number, rX: number, rY: number) => {
        c2d.beginPath();
        c2d.moveTo(sx, sy - rY);
        c2d.quadraticCurveTo(sx + rX * 1.05, sy - rY * 0.25, sx + rX * 0.85, sy + rY * 0.45);
        c2d.lineTo(sx, sy + rY * 1.02);
        c2d.lineTo(sx - rX * 0.85, sy + rY * 0.45);
        c2d.quadraticCurveTo(sx - rX * 1.05, sy - rY * 0.25, sx, sy - rY);
        c2d.closePath();
      };

      // Scale Albedo with metallic/icy sheen variation
      const grad = actx.createLinearGradient(cx, cy - ry, cx, cy + ry);
      if (isVentralBand) {
        grad.addColorStop(0.0, '#7AA2C4');
        grad.addColorStop(0.55, '#A9C4D9');
        grad.addColorStop(1.0, '#2C5682');
      } else if (rnd > 0.78) {
        grad.addColorStop(0.0, '#147CFF');
        grad.addColorStop(0.5, '#0F4C99');
        grad.addColorStop(1.0, '#081C35');
      } else if (rnd > 0.42) {
        grad.addColorStop(0.0, '#1B5E9E');
        grad.addColorStop(0.55, '#0B2D57');
        grad.addColorStop(1.0, '#061529');
      } else {
        grad.addColorStop(0.0, '#123B6D');
        grad.addColorStop(0.6, '#081C35');
        grad.addColorStop(1.0, '#040F1E');
      }
      actx.fillStyle = grad;
      drawScalePath(actx, cx, cy, rx, ry);
      actx.fill();

      // Subtle cyan-silver edge specular ridge on scale crest
      actx.strokeStyle = isVentralBand ? 'rgba(232,250,255,0.45)' : 'rgba(101,217,255,0.28)';
      actx.lineWidth = Math.max(0.9, size / 720);
      actx.stroke();

      // Height map: raised central keel along every scale + deep dark overlap crevices
      const hg = hctx.createRadialGradient(cx, cy - ry * 0.12, rx * 0.05, cx, cy, Math.max(rx, ry) * 1.05);
      hg.addColorStop(0.0, isVentralBand ? '#f4f4f4' : '#e4e4e4');
      hg.addColorStop(0.52, '#9a9a9a');
      hg.addColorStop(0.84, '#444444');
      hg.addColorStop(1.0, '#141414');
      hctx.fillStyle = hg;
      drawScalePath(hctx, cx, cy, rx, ry);
      hctx.fill();

      // Central draconic scale keel ridge
      hctx.strokeStyle = '#ffffff';
      hctx.lineWidth = Math.max(1, size / 680);
      hctx.beginPath();
      hctx.moveTo(cx, cy - ry * 0.65);
      hctx.lineTo(cx, cy + ry * 0.72);
      hctx.stroke();

      // Roughness variation: glossy polished scale centers (darker = lower roughness), matte crevices
      rctx.fillStyle = rnd > 0.65 ? '#363636' : isVentralBand ? '#484848' : '#585858';
      drawScalePath(rctx, cx, cy, rx * 0.82, ry * 0.82);
      rctx.fill();

      // Ambient Occlusion: dark shadow tucked underneath each scale overlap rim
      aoctx.strokeStyle = 'rgba(20, 20, 20, 0.78)';
      aoctx.lineWidth = Math.max(1.6, size / 380);
      drawScalePath(aoctx, cx, cy, rx, ry);
      aoctx.stroke();
    }
  }

  // Condensed Electricity Veins Circulating Irregularly BETWEEN Scales (Emissive Map)
  const scaleRatio = eSize / size;
  const veinCount = variant === 'head' ? 32 : variant === 'body' ? 46 : 26;
  for (let i = 0; i < veinCount; i++) {
    let x = hash1(i * 19.7 + 3) * eSize;
    let y = hash1(i * 7.3 + 11) * eSize;
    const isBright = i % 3 === 0;
    ectx.strokeStyle = isBright ? '#65D9FF' : '#147CFF';
    ectx.shadowColor = isBright ? '#E8FAFF' : '#147CFF';
    ectx.shadowBlur = eSize * (isBright ? 0.014 : 0.008);
    ectx.lineWidth = Math.max(1.0, eSize * (isBright ? 0.0042 : 0.0026));
    ectx.globalAlpha = isBright ? 0.85 : 0.58;
    ectx.beginPath();
    ectx.moveTo(x, y);
    const steps = 10 + (i % 7);
    for (let s = 0; s < steps; s++) {
      x += (hash2D(i * 5.3, s * 11.1) - 0.5) * eSize * 0.14;
      y += (hash2D(i * 9.1, s * 4.7) - 0.35) * eSize * 0.12;
      ectx.lineTo(x, y);
    }
    ectx.stroke();
  }
  // Subtle micro-glow along scale seams so condensed electricity breathes inside crevices
  ectx.globalAlpha = 0.24;
  ectx.shadowBlur = 0;
  for (let r = 0; r < rows; r += 2) {
    const py = (r / rows) * eSize;
    ectx.strokeStyle = r % 4 === 0 ? '#65D9FF' : '#147CFF';
    ectx.lineWidth = Math.max(0.8, 1.4 * scaleRatio);
    ectx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const px = (k / 24) * eSize;
      const wy = py + Math.sin(k * 1.4 + r) * (eSize / rows) * 0.35;
      if (k === 0) ectx.moveTo(px, wy);
      else ectx.lineTo(px, wy);
    }
    ectx.stroke();
  }
  ectx.globalAlpha = 1;

  const configure = (canvas: HTMLCanvasElement, isColor: boolean, repX: number, repY: number) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const rx = variant === 'body' ? 2 : variant === 'tail' ? 1.5 : 1;
  const ry = variant === 'body' ? 8 : variant === 'tail' ? 4 : 1;

  const albedo = configure(aCanvas, true, rx, ry);
  const normal = buildNormalFromHeight(hCanvas, variant === 'head' ? 2.8 : 2.3);
  normal.repeat.set(rx, ry);
  const roughness = configure(rCanvas, false, rx, ry);
  const ao = configure(aoCanvas, false, rx, ry);
  const emissive = configure(eCanvas, true, rx, ry);

  return { albedo, normal, roughness, ao, emissive };
}

/** Procedural striated horn / claw texture (metallic silver-abyssal with electric fractures). */
function createHornClawMaps(size: number, isClaw: boolean): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  const hc = document.createElement('canvas');
  const ec = document.createElement('canvas');
  c.width = c.height = hc.width = hc.height = size;
  ec.width = ec.height = Math.min(512, size);
  const ctx = c.getContext('2d')!;
  const hctx = hc.getContext('2d')!;
  const ectx = ec.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  if (isClaw) {
    g.addColorStop(0.0, '#E8FAFF');
    g.addColorStop(0.28, '#A9C4D9');
    g.addColorStop(0.68, '#3B6385');
    g.addColorStop(1.0, '#081C35');
  } else {
    g.addColorStop(0.0, '#E8FAFF');
    g.addColorStop(0.22, '#65D9FF');
    g.addColorStop(0.55, '#1D4B7A');
    g.addColorStop(1.0, '#081C35');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#787878';
  hctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, ec.width, ec.height);

  // Longitudinal organic ridges & growth rings
  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(232,250,255,0.22)' : 'rgba(5,14,28,0.45)';
    ctx.lineWidth = Math.max(1, size / 180);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (hash1(i * 3.7) - 0.5) * size * 0.04, size);
    ctx.stroke();

    hctx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#242424';
    hctx.lineWidth = Math.max(1.2, size / 160);
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x, size);
    hctx.stroke();
  }
  if (!isClaw) {
    // Organic antler growth rings
    for (let r = 0; r < 22; r++) {
      const y = (r / 22) * size;
      hctx.strokeStyle = '#303030';
      hctx.lineWidth = Math.max(1.5, size / 220);
      hctx.beginPath();
      hctx.moveTo(0, y);
      hctx.lineTo(size, y + Math.sin(r) * 4);
      hctx.stroke();
    }
    // Electric veins climbing horn tines
    ectx.strokeStyle = '#65D9FF';
    ectx.lineWidth = Math.max(1.2, ec.width * 0.008);
    for (let v = 0; v < 8; v++) {
      let vx = hash1(v * 11.3) * ec.width;
      ectx.beginPath();
      ectx.moveTo(vx, ec.height);
      for (let s = 1; s <= 10; s++) {
        vx += (hash2D(v, s * 7.1) - 0.5) * ec.width * 0.15;
        ectx.lineTo(vx, ec.height * (1 - s / 10));
      }
      ectx.stroke();
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;
  const normal = buildNormalFromHeight(hc, 2.2);
  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.needsUpdate = true;
  return { albedo, normal, emissive };
}

/** Procedural bluish-ivory fang enamel texture (#E8FAFF -> #A9C4D9 -> mineralized blue root). */
function createBluishIvoryTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#F4FCFF');
  g.addColorStop(0.32, '#DCEFF8');
  g.addColorStop(0.68, '#A9C4D9');
  g.addColorStop(0.9, '#496E91');
  g.addColorStop(1.0, '#162F4A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = 'rgba(20, 124, 255, 0.22)';
  for (let i = 0; i < 18; i++) {
    const x = (i / 18) * 128;
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + (hash1(i * 4.3) - 0.5) * 6, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural electric-blue dragon iris (#65D9FF / #147CFF / luminous #E8FAFF center ring) with fine radial fibers. */
function createRaijinIrisTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;

  const rad = ctx.createRadialGradient(half, half, size * 0.04, half, half, half);
  rad.addColorStop(0.0, '#FFFFFF');
  rad.addColorStop(0.14, '#E8FAFF');
  rad.addColorStop(0.36, '#65D9FF');
  rad.addColorStop(0.64, '#147CFF');
  rad.addColorStop(0.82, '#0A2E66');
  rad.addColorStop(0.92, '#081C35');
  rad.addColorStop(1.0, '#040B18');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    const r0 = size * (0.08 + (i % 5) * 0.014);
    const r1 = size * (0.39 + (i % 7) * 0.008);
    ctx.strokeStyle =
      i % 4 === 0
        ? 'rgba(232, 250, 255, 0.65)'
        : i % 2 === 0
          ? 'rgba(101, 217, 255, 0.55)'
          : 'rgba(8, 28, 53, 0.58)';
    ctx.lineWidth = Math.max(1, (size / 512) * 1.4);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    const bend = (hash1(i * 3.1) - 0.5) * 0.1;
    ctx.quadraticCurveTo(
      Math.cos(a + bend) * ((r0 + r1) * 0.5),
      Math.sin(a + bend) * ((r0 + r1) * 0.5),
      Math.cos(a + bend * 0.3) * r1,
      Math.sin(a + bend * 0.3) * r1,
    );
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural dark condensed-plasma oral cavity / gums / muscular tongue texture. */
function createDragonOralMaps(size: number): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  const hc = document.createElement('canvas');
  c.width = c.height = hc.width = hc.height = size;
  const ctx = c.getContext('2d')!;
  const hctx = hc.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0.0, '#071326');
  g.addColorStop(0.42, '#132645');
  g.addColorStop(0.78, '#1E3A63');
  g.addColorStop(1.0, '#0A1A33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const y = (i / 36) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(101, 217, 255, 0.22)' : 'rgba(5, 11, 22, 0.55)';
    ctx.lineWidth = Math.max(1.5, size * 0.012);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + 7, size * 0.66, y - 7, size, y);
    ctx.stroke();

    hctx.strokeStyle = i % 2 === 0 ? '#bdbdbd' : '#323232';
    hctx.lineWidth = Math.max(2, size * 0.015);
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.bezierCurveTo(size * 0.33, y + 7, size * 0.66, y - 7, size, y);
    hctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;
  const normal = buildNormalFromHeight(hc, 2.0);
  return { albedo, normal };
}

/**
 * Builds an organic lofted BufferGeometry from axial stations along Z (with uv2 populated for AO maps).
 */
function buildLoftedGeometry(
  stations: number,
  radialSegs: number,
  evalPoint: (tAlong: number, theta: number, out: THREE.Vector3) => void,
  closeFrontCap = true,
  closeBackCap = false,
): THREE.BufferGeometry {
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let i = 0; i < stations; i++) {
    const tAlong = stations > 1 ? i / (stations - 1) : 0;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      evalPoint(tAlong, theta, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, tAlong);
    }
  }

  for (let i = 0; i < stations - 1; i++) {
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
    const tipIdx = positions.length / 3;
    evalPoint(1, 0, p);
    const tipZ = p.z;
    let avgY = 0;
    for (let k = 0; k < 4; k++) {
      evalPoint(1, (k / 4) * Math.PI * 2, p);
      avgY += p.y * 0.25;
    }
    positions.push(0, avgY, tipZ);
    uvs.push(0.5, 1);
    const lastRing = (stations - 1) * cols;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(lastRing + j, tipIdx, lastRing + j + 1);
    }
  }

  if (closeBackCap) {
    const backIdx = positions.length / 3;
    evalPoint(0, 0, p);
    const backZ = p.z;
    positions.push(0, 0, backZ);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(j + 1, backIdx, j);
    }
  }

  const geom = new THREE.BufferGeometry();
  const posAttr = new THREE.Float32BufferAttribute(positions, 3);
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geom.setAttribute('position', posAttr);
  geom.setAttribute('uv', uvAttr);
  geom.setAttribute('uv2', uvAttr);
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Builds a curved tapered draconic fang or claw geometry curving organically backward along -Z. */
function buildCurvedFangOrClaw(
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
    const r = baseRadius * Math.pow(Math.max(0.001, 1 - v), 0.85);
    const y = v * length;
    const zCurve = -curveBack * v * v;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      positions.push(Math.cos(a) * r * 0.78, y, Math.sin(a) * r + zCurve);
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
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', uvAttr);
  geom.setAttribute('uv2', uvAttr);
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Builds a tapered organic horn branch along a 3D CatmullRomCurve3 with longitudinal fluting ridges. */
function buildTaperedBranchGeometry(
  points: THREE.Vector3[],
  baseR: number,
  tipR: number,
  tubularSegs: number,
  radialSegs: number,
  fluting = 0.08,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const r = THREE.MathUtils.lerp(baseR, tipR, Math.pow(t, 0.72));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const ringBump = 1 + Math.sin(t * Math.PI * 14) * 0.045 * (1 - t);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      const flute = 1 + Math.cos(a * 6) * fluting * (1 - t * 0.5);
      const rad = r * ringBump * flute;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      positions.push(pt.x + N.x * ca + B.x * sa, pt.y + N.y * ca + B.y * sa, pt.z + N.z * ca + B.z * sa);
      uvs.push(u, 1 - t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', uvAttr);
  geom.setAttribute('uv2', uvAttr);
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Builds a sculpted swept dorsal spine fin (organic curved blade with beveled thickness, NEVER a cone). */
function buildDorsalSpineGeometry(
  height: number,
  baseLength: number,
  thickness: number,
  segs = 8,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(baseLength * 0.25, height * 0.58, -baseLength * 0.72, height);
  shape.quadraticCurveTo(-baseLength * 0.45, height * 0.42, -baseLength, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.35,
    bevelSegments: Math.max(1, Math.min(3, Math.floor(segs / 3))),
    curveSegments: segs,
  });
  // Orient blade along YZ plane (leading edge +Z, sweeping back -Z, rising +Y)
  geo.rotateY(-Math.PI / 2);
  geo.translate(thickness * 0.5, 0, baseLength * 0.35);
  geo.computeVertexNormals();
  if (geo.attributes.uv) geo.setAttribute('uv2', geo.attributes.uv);
  return geo;
}

/**
 * Evaluates the anatomical muscular cross-section of Raijin's 182m body + tail (total 200m with 18m head).
 * s = 0 (occipital neck junction) .. 1 (60m tail tip).
 * theta = 0 (+X right flank), PI/2 (+Y dorsal spine), PI (-X left flank), 3*PI/2 (-Y flat armored belly).
 */
function evalDragonBodyProfile(s: number, theta: number, out: THREE.Vector3, totalBodyLen: number): void {
  // Anatomical radius profile along 182m body:
  // Neck (0..0.17): robust & agile (3.5..4.1m)
  // Pectoral chest & muscular torso (0.17..0.52): broad deep chest (5.4m wide, 4.9m tall)
  // Posterior trunk / waist (0.52..0.67): athletic taper (4.2..3.3m)
  // Tail (0.67..1.00 = ~60m): graceful taper down to bladed tip (3.3m -> 0.24m)
  let rx: number;
  let ry: number;
  if (s < 0.17) {
    const f = s / 0.17;
    rx = THREE.MathUtils.lerp(3.45, 4.35, smoothstep(0, 1, f));
    ry = THREE.MathUtils.lerp(3.25, 4.15, smoothstep(0, 1, f));
  } else if (s < 0.48) {
    const f = (s - 0.17) / 0.31;
    const chestSwell = Math.sin(f * Math.PI);
    rx = 4.35 + chestSwell * 1.25;
    ry = 4.15 + chestSwell * 0.95;
  } else if (s < 0.67) {
    const f = (s - 0.48) / 0.19;
    rx = THREE.MathUtils.lerp(4.35, 3.2, smoothstep(0, 1, f));
    ry = THREE.MathUtils.lerp(4.15, 2.95, smoothstep(0, 1, f));
  } else {
    const f = (s - 0.67) / 0.33;
    rx = THREE.MathUtils.lerp(3.2, 0.22, Math.pow(f, 0.88));
    ry = THREE.MathUtils.lerp(2.95, 0.26, Math.pow(f, 0.88));
  }

  const ct = Math.cos(theta);
  const st = Math.sin(theta);

  // Subtle anatomical cross-section sculpting:
  // 1. Dorsal vertebral ridge crest at top (st > 0.72)
  const dorsalRidge = st > 0.65 ? Math.pow((st - 0.65) / 0.35, 2) * 0.16 * (1 - s * 0.4) : 0;
  // 2. Lateral epaxial & rib musculature fullness on flanks
  const flankMuscle = Math.abs(ct) * 0.08 * Math.sin(clamp01((s - 0.1) / 0.55) * Math.PI);
  // 3. Flattened overlapping ventral belly armor plates underneath (st < -0.35)
  const bellyFlat = st < -0.35 ? 1 - Math.abs(st + 0.35) * 0.26 : 1;
  // 4. Subtle muscular vertebral segmentation ripple
  const muscleRipple = 1 + Math.sin(s * Math.PI * 36) * 0.022 * (1 - s * 0.65);

  const px = ct * rx * (1 + flankMuscle) * muscleRipple;
  const py = st * ry * bellyFlat * (1 + dorsalRidge) * muscleRipple;
  const pz = -s * totalBodyLen;
  out.set(px, py, pz);
}

/**
 * RAIJIN — DRAGÃO CELESTIAL DO TROVÃO (Miguel Torres Ultimate 2)
 * Complete 200-meter sculpted Oriental Electric Dragon with:
 * - 134 real articulated THREE.Bone skeleton (42 spine + head + jaw + 2 tongue + 2 eyes + 2 pupils + 4 eyelids
 *   + 14 whisker bones + 8 mane lock bones + 56 limb/finger bones across 4 clawed 5-fingered legs!)
 * - Continuous SkinnedMesh muscular serpentine body & 60m tail (ZERO spheres, ZERO uniform hose!)
 * - Sculpted Oriental head with elongated snout, flared nostrils, brow plates, cheekbones, branched antlers,
 *   flexible whiskers, 3D electric mane, recessed articulated eyes with independent vertical pupils,
 *   80-degree hinged jaw with bluish-ivory curved fangs, gums, tongue & throat plasma core
 * - 3 Independent toggleable Electric Effect Layers (Internal Core, Surface Arcs, External Discharges)
 * - Progressive head-to-tail Formation & body-to-sparks Dissolution!
 */
export class RaijinDragonModel {
  public readonly root = new THREE.Group();
  public readonly headBone: THREE.Bone;
  public readonly jawBone: THREE.Bone;
  public readonly eyes: [RaijinEyeRig, RaijinEyeRig];
  public readonly limbs: RaijinLimbRig[] = [];

  private readonly quality: GraphicsQualityPreset;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  // 42 spine bones (sibling layout under skeletonRoot for drift-free spline skinning)
  private readonly spineBoneCount = 42;
  private readonly bodyLength = 182; // + 18m head = 200m total!
  private readonly segSpacing: number;
  private readonly rootBone: THREE.Bone;
  private readonly spineBones: THREE.Bone[] = [];
  private readonly tongueBones: [THREE.Bone, THREE.Bone];
  private readonly whiskerChains: THREE.Bone[][] = [];
  private readonly maneBones: THREE.Bone[] = [];
  private readonly allBonesCount: number;

  // Body SkinnedMesh & Layer 1 Internal Electricity Core SkinnedMesh
  private readonly bodyMesh: THREE.SkinnedMesh;
  private readonly internalCoreMesh: THREE.SkinnedMesh;
  private readonly internalCoreMat: THREE.ShaderMaterial;

  // Materials for progressive formation/dissolution & electric toggle
  private readonly scalePbrMats: THREE.MeshPhysicalMaterial[] = [];
  private readonly hornMat: THREE.MeshPhysicalMaterial;
  private readonly dorsalCrestMat: THREE.MeshPhysicalMaterial;
  private readonly maneElectricMat: THREE.MeshBasicMaterial;
  private readonly throatCoreMesh: THREE.Mesh;
  private readonly throatCoreMat: THREE.MeshBasicMaterial;
  private readonly throatLight: THREE.PointLight;

  // Layer 2: Surface Electric Arcs (horns, teeth, dorsal spine, whiskers, claws)
  private readonly surfaceVfxGroup = new THREE.Group();
  private readonly hornArcs: THREE.Line[] = [];
  private readonly jawTeethArcs: THREE.Line[] = [];
  private readonly spineArcs: THREE.Line[] = [];
  private readonly whiskerArcs: THREE.Line[] = [];

  // Layer 3: External Electric Sparks & Tail Trail Particles
  private readonly externalVfxGroup = new THREE.Group();
  private readonly sparkInst: THREE.InstancedMesh;
  private readonly sparkSeeds: { boneIdx: number; angle: number; rad: number; speed: number; scale: number }[] = [];

  // Per-bone formation reveal helpers (dorsal spines & limb groups)
  private readonly dorsalBoneAttachments: THREE.Group[] = [];
  private readonly headDetailsGroup = new THREE.Group();
  private readonly hornGroups: THREE.Group[] = [];

  private electricEffectsEnabled = true;
  private readonly textureResolution: number;
  private readonly totalTriangles: number;

  constructor(quality: GraphicsQualityPreset = 'high') {
    this.quality = quality;
    this.segSpacing = this.bodyLength / (this.spineBoneCount - 1);

    // Quality scaling (keeps proportions & full anatomy identical across all 4 tiers!)
    const cfg =
      quality === 'ultra'
        ? { tex: 2048, bodyAxial: 220, bodyRadial: 44, headStations: 46, headRadial: 36, hornSegs: 26, hornRad: 14, fangSegs: 12, sparkCount: 420 }
        : quality === 'high'
          ? { tex: 1024, bodyAxial: 164, bodyRadial: 32, headStations: 34, headRadial: 28, hornSegs: 20, hornRad: 10, fangSegs: 10, sparkCount: 280 }
          : quality === 'medium'
            ? { tex: 512, bodyAxial: 112, bodyRadial: 22, headStations: 24, headRadial: 20, hornSegs: 14, hornRad: 8, fangSegs: 8, sparkCount: 160 }
            : { tex: 512, bodyAxial: 84, bodyRadial: 16, headStations: 18, headRadial: 14, hornSegs: 10, hornRad: 6, fangSegs: 6, sparkCount: 90 };

    this.textureResolution = cfg.tex;

    // 1. Procedural High-Res PBR Texture Sets (Individual maps per anatomical region!)
    const headMaps = createDragonScaleMaps(cfg.tex, 'head');
    const bodyMaps = createDragonScaleMaps(cfg.tex, 'body');
    const limbMaps = createDragonScaleMaps(Math.min(1024, cfg.tex), 'limb');
    const hornMaps = createHornClawMaps(Math.min(1024, cfg.tex), false);
    const clawMaps = createHornClawMaps(Math.min(512, cfg.tex), true);
    const oralMaps = createDragonOralMaps(Math.min(512, cfg.tex));
    const irisTex = this.trackT(createRaijinIrisTexture(Math.min(1024, cfg.tex)));
    const ivoryTex = this.trackT(createBluishIvoryTexture());

    for (const set of [headMaps, bodyMaps, limbMaps]) {
      this.textures.push(set.albedo, set.normal, set.roughness, set.ao, set.emissive);
    }
    this.textures.push(
      hornMaps.albedo,
      hornMaps.normal,
      hornMaps.emissive,
      clawMaps.albedo,
      clawMaps.normal,
      clawMaps.emissive,
      oralMaps.albedo,
      oralMaps.normal,
    );

    const makeScaleMat = (maps: RaijinPbrMapSet, clearcoat = 0.65): THREE.MeshPhysicalMaterial => {
      const m = this.trackM(
        new THREE.MeshPhysicalMaterial({
          map: maps.albedo,
          normalMap: maps.normal,
          normalScale: new THREE.Vector2(1.45, 1.45),
          roughnessMap: maps.roughness,
          roughness: 0.36,
          metalness: 0.32,
          aoMap: maps.ao,
          aoMapIntensity: 0.85,
          emissiveMap: maps.emissive,
          emissive: new THREE.Color('#147CFF'),
          emissiveIntensity: 0.78,
          clearcoat,
          clearcoatRoughness: 0.22,
          sheen: 0.45,
          sheenColor: new THREE.Color('#65D9FF'),
          sheenRoughness: 0.4,
        }),
      );
      this.scalePbrMats.push(m);
      return m;
    };

    const headScaleMat = makeScaleMat(headMaps, 0.72);
    const bodyScaleMat = makeScaleMat(bodyMaps, 0.64);
    const limbScaleMat = makeScaleMat(limbMaps, 0.62);

    this.hornMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        map: hornMaps.albedo,
        normalMap: hornMaps.normal,
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughness: 0.28,
        metalness: 0.48,
        emissiveMap: hornMaps.emissive,
        emissive: new THREE.Color('#65D9FF'),
        emissiveIntensity: 0.68,
        clearcoat: 0.75,
        clearcoatRoughness: 0.18,
      }),
    );

    const clawMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        map: clawMaps.albedo,
        normalMap: clawMaps.normal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.18,
        metalness: 0.72,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      }),
    );

    const fangMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        map: ivoryTex,
        roughness: 0.18,
        metalness: 0.16,
        emissive: new THREE.Color('#65D9FF'),
        emissiveIntensity: 0.18,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      }),
    );

    const oralMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: oralMaps.albedo,
        normalMap: oralMaps.normal,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.26,
        metalness: 0.12,
        emissive: new THREE.Color('#147CFF'),
        emissiveIntensity: 0.22,
      }),
    );

    this.dorsalCrestMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#147CFF'),
        emissive: new THREE.Color('#65D9FF'),
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.22,
        transparent: true,
        opacity: 0.86,
        clearcoat: 0.8,
      }),
    );

    this.maneElectricMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#65D9FF'),
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    // 2. Build 42-Bone Spine Skeleton (Bind Pose along -Z from 0 to -182m)
    this.rootBone = new THREE.Bone();
    this.rootBone.name = 'Raijin_Root';
    this.root.add(this.rootBone);

    for (let i = 0; i < this.spineBoneCount; i++) {
      const b = new THREE.Bone();
      b.name = i < 9 ? `Neck_${i}` : i < 28 ? `Trunk_${i - 9}` : `Tail_${i - 28}`;
      b.position.set(0, 0, -i * this.segSpacing);
      this.rootBone.add(b);
      this.spineBones.push(b);
    }

    // 3. Build Continuous SkinnedMesh Muscular 182m Body + 60m Tail (ZERO Spheres / ZERO Hose!)
    const bodyGeo = this.trackG(
      this.buildSkinnedBodyGeometry(cfg.bodyAxial, cfg.bodyRadial, 1.0),
    );
    const skeleton = new THREE.Skeleton(this.spineBones);
    this.bodyMesh = new THREE.SkinnedMesh(bodyGeo, bodyScaleMat);
    this.bodyMesh.frustumCulled = false;
    this.root.add(this.bodyMesh);
    this.rootBone.updateMatrixWorld(true);
    this.bodyMesh.bind(skeleton);

    // Layer 1: Internal Translucent Condensed-Electricity Current Core (Companion SkinnedMesh!)
    const coreGeo = this.trackG(
      this.buildSkinnedBodyGeometry(
        Math.max(48, Math.floor(cfg.bodyAxial * 0.55)),
        Math.max(12, Math.floor(cfg.bodyRadial * 0.5)),
        0.74,
      ),
    );
    this.internalCoreMat = this.trackM(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.85 },
          uFormation: { value: 1.0 },
          uDissolve: { value: 0.0 },
          uColorDeep: { value: new THREE.Color('#147CFF') },
          uColorBright: { value: new THREE.Color('#E8FAFF') },
        },
        vertexShader: `
          #include <common>
          #include <skinning_pars_vertex>
          varying vec2 vUv;
          varying vec3 vNormalW;
          void main() {
            vUv = uv;
            #include <skinbase_vertex>
            #include <begin_vertex>
            #include <skinning_vertex>
            #include <beginnormal_vertex>
            #include <skinnormal_vertex>
            vNormalW = normalize(normalMatrix * objectNormal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          uniform float uFormation;
          uniform float uDissolve;
          uniform vec3 uColorDeep;
          uniform vec3 uColorBright;
          varying vec2 vUv;
          varying vec3 vNormalW;
          void main() {
            if (vUv.y > uFormation + 0.02) discard;
            float wave1 = sin(vUv.y * 42.0 - uTime * 9.0 + sin(vUv.x * 18.84) * 1.4);
            float wave2 = sin(vUv.y * 95.0 - uTime * 15.0 - vUv.x * 12.56);
            float vein = smoothstep(0.45, 0.96, wave1 * 0.6 + wave2 * 0.4);
            float fresnel = pow(1.0 - abs(vNormalW.z), 1.8);
            vec3 col = mix(uColorDeep, uColorBright, vein * 0.78 + fresnel * 0.35);
            float alpha = (0.18 + vein * 0.52 + fresnel * 0.25) * uIntensity * (1.0 - uDissolve);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.internalCoreMesh = new THREE.SkinnedMesh(coreGeo, this.internalCoreMat);
    this.internalCoreMesh.frustumCulled = false;
    this.root.add(this.internalCoreMesh);
    this.internalCoreMesh.bind(skeleton);

    // 4. Sculpted Dorsal Spines, Electric Dorsal Crests & Elongated Tail Crest Fin along the 42 Spine Bones!
    const spineFinGeo = this.trackG(buildDorsalSpineGeometry(4.4, 3.6, 0.42, quality === 'ultra' ? 10 : 6));
    const crestBladeGeo = this.trackG(buildDorsalSpineGeometry(5.6, 4.4, 0.22, quality === 'ultra' ? 10 : 6));
    const tailTipFinGeo = this.trackG(buildDorsalSpineGeometry(6.8, 13.5, 0.28, 10));

    for (let i = 1; i < this.spineBoneCount; i++) {
      const s = i / (this.spineBoneCount - 1);
      const attach = new THREE.Group();
      this.spineBones[i].add(attach);
      this.dorsalBoneAttachments.push(attach);

      evalDragonBodyProfile(s, Math.PI * 0.5, _vA, this.bodyLength);
      const dorsalY = _vA.y;

      const scaleSize =
        s < 0.16
          ? THREE.MathUtils.lerp(0.82, 1.12, s / 0.16)
          : s < 0.66
            ? THREE.MathUtils.lerp(1.12, 0.78, (s - 0.16) / 0.5)
            : THREE.MathUtils.lerp(0.78, 0.24, (s - 0.66) / 0.34);

      const spineMesh = new THREE.Mesh(spineFinGeo, bodyScaleMat);
      spineMesh.position.set(0, dorsalY * 0.88, 0);
      spineMesh.scale.set(scaleSize, scaleSize, scaleSize * 1.15);
      attach.add(spineMesh);

      // Translucent electric ridge blade tucked beside dorsal spine
      if (i % 2 === 0 && i < this.spineBoneCount - 2) {
        const crest = new THREE.Mesh(crestBladeGeo, this.dorsalCrestMat);
        crest.position.set(0, dorsalY * 0.92, -0.8);
        crest.scale.set(scaleSize * 0.85, scaleSize * 1.18, scaleSize * 1.25);
        attach.add(crest);
      }

      // Elongated swept lightning tail-fin crest on the last 3 tail bones (NEVER a sphere!)
      if (i === this.spineBoneCount - 2) {
        const tailFinTop = new THREE.Mesh(tailTipFinGeo, this.dorsalCrestMat);
        tailFinTop.position.set(0, 0.18, -1.5);
        tailFinTop.scale.set(0.75, 0.85, 1.0);
        const tailFinBot = new THREE.Mesh(tailTipFinGeo, this.dorsalCrestMat);
        tailFinBot.position.set(0, -0.18, -1.5);
        tailFinBot.rotation.z = Math.PI;
        tailFinBot.scale.set(0.6, 0.65, 0.95);
        attach.add(tailFinTop, tailFinBot);
      }
    }

    // 5. Build Detailed Sculpted Oriental Dragon Head + Jaw + Eyes + Horns + Whiskers + 3D Mane
    this.headBone = new THREE.Bone();
    this.headBone.name = 'Head';
    this.headBone.position.set(0, 0.25, 0.8);
    this.spineBones[0].add(this.headBone);

    this.jawBone = new THREE.Bone();
    this.jawBone.name = 'LowerJaw';
    this.jawBone.position.set(0, -1.65, 1.2);
    this.headBone.add(this.jawBone);

    const tongue1 = new THREE.Bone();
    tongue1.name = 'Tongue_Base';
    tongue1.position.set(0, 0.35, 2.2);
    this.jawBone.add(tongue1);
    const tongue2 = new THREE.Bone();
    tongue2.name = 'Tongue_Tip';
    tongue2.position.set(0, 0.05, 4.4);
    tongue1.add(tongue2);
    this.tongueBones = [tongue1, tongue2];

    const { throatCore, throatMat, throatLight, eyes } = this.buildHeadAnatomy(
      headScaleMat,
      this.hornMat,
      fangMat,
      oralMat,
      irisTex,
      cfg,
    );
    this.throatCoreMesh = throatCore;
    this.throatCoreMat = throatMat;
    this.throatLight = throatLight;
    this.eyes = eyes;

    // 6. Build 4 Muscular Articulated Draconic Limbs (2 Front at spineBones[9], 2 Rear at spineBones[22])
    // Each limb has Shoulder/Hip -> Upper -> Elbow/Knee -> Forearm -> Wrist -> 5 Articulated Fingers w/ Curved Claws!
    this.limbs.push(
      this.buildDraconicLimb(true, -1, this.spineBones[9], limbScaleMat, clawMat, cfg),
      this.buildDraconicLimb(true, 1, this.spineBones[9], limbScaleMat, clawMat, cfg),
      this.buildDraconicLimb(false, -1, this.spineBones[22], limbScaleMat, clawMat, cfg),
      this.buildDraconicLimb(false, 1, this.spineBones[22], limbScaleMat, clawMat, cfg),
    );

    // 7. Layer 2 Surface Electric Arcs (Horns, Inter-Teeth, Dorsal Spine, Whiskers)
    this.headBone.add(this.surfaceVfxGroup);
    const arcWhiteMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0xe8faff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      }),
    );
    const arcCyanMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0x65d9ff,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
      }),
    );

    const makeArc = (ptsCount: number, mat: THREE.Material, parent: THREE.Object3D): THREE.Line => {
      const pts = Array.from({ length: ptsCount }, () => new THREE.Vector3());
      const l = new THREE.Line(this.trackG(new THREE.BufferGeometry().setFromPoints(pts)), mat);
      l.frustumCulled = false;
      parent.add(l);
      return l;
    };

    for (let i = 0; i < 6; i++) {
      this.hornArcs.push(makeArc(10, i % 2 === 0 ? arcWhiteMat : arcCyanMat, this.surfaceVfxGroup));
    }
    for (let i = 0; i < 8; i++) {
      this.jawTeethArcs.push(makeArc(8, i % 2 === 0 ? arcWhiteMat : arcCyanMat, this.surfaceVfxGroup));
    }
    for (let i = 0; i < 4; i++) {
      this.whiskerArcs.push(makeArc(10, arcCyanMat, this.surfaceVfxGroup));
    }
    for (let i = 0; i < 12; i++) {
      this.spineArcs.push(makeArc(12, i % 2 === 0 ? arcWhiteMat : arcCyanMat, this.externalVfxGroup));
    }

    // 8. Layer 3 External Electric Sparks & Flight Trail Particles (InstancedMesh)
    this.root.add(this.externalVfxGroup);
    const sparkGeo = this.trackG(new THREE.OctahedronGeometry(0.42, 0));
    const sparkMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0x65d9ff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, cfg.sparkCount);
    this.sparkInst.frustumCulled = false;
    for (let i = 0; i < cfg.sparkCount; i++) {
      this.sparkSeeds.push({
        boneIdx: Math.floor(hash1(i * 13.7) * this.spineBoneCount),
        angle: hash1(i * 19.1) * Math.PI * 2,
        rad: 2.2 + hash1(i * 7.3) * 6.5,
        speed: 1.4 + hash1(i * 5.9) * 3.2,
        scale: 0.35 + hash1(i * 23.3) * 1.45,
      });
    }
    this.externalVfxGroup.add(this.sparkInst);

    // Count exact bones & triangles for validation inspector readout!
    let boneCount = 0;
    let triCount = 0;
    this.root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) boneCount++;
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const g = m.geometry;
        if (g) {
          const singleTris = g.index
            ? Math.floor(g.index.count / 3)
            : g.attributes.position
              ? Math.floor(g.attributes.position.count / 3)
              : 0;
          const mult = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
          triCount += singleTris * mult;
        }
      }
    });
    this.allBonesCount = boneCount;
    this.totalTriangles = triCount;
  }

  private trackG<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackM<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackT<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public getStats(): RaijinModelStats {
    return {
      triangleCount: this.totalTriangles,
      boneCount: this.allBonesCount,
      textureSize: this.textureResolution,
    };
  }

  /** Enables or disables ALL 3 electric effect layers so raw sculpted anatomy can be validated cleanly. */
  public setElectricEffectsEnabled(enabled: boolean): void {
    this.electricEffectsEnabled = enabled;
    this.internalCoreMesh.visible = enabled;
    this.surfaceVfxGroup.visible = enabled;
    this.externalVfxGroup.visible = enabled;
    this.throatCoreMesh.visible = enabled;
    this.throatLight.visible = enabled;
    for (const limb of this.limbs) {
      for (const a of limb.clawArcs) a.visible = enabled;
    }
    for (const eye of this.eyes) {
      eye.eyeArc.visible = enabled;
    }
    for (const mat of this.scalePbrMats) {
      mat.emissiveIntensity = enabled ? 0.78 : 0.04;
    }
    this.hornMat.emissiveIntensity = enabled ? 0.68 : 0.04;
    this.dorsalCrestMat.emissiveIntensity = enabled ? 0.65 : 0.08;
    this.maneElectricMat.visible = enabled;
  }

  /** Builds the continuous skinned muscular body & 60m tail geometry with smooth 2-bone linear weights. */
  private buildSkinnedBodyGeometry(
    axialSegs: number,
    radialSegs: number,
    radiusScale: number,
  ): THREE.BufferGeometry {
    const cols = radialSegs + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];
    const indices: number[] = [];
    const p = new THREE.Vector3();

    for (let i = 0; i <= axialSegs; i++) {
      const s = i / axialSegs;
      const boneF = s * (this.spineBoneCount - 1);
      const b0 = Math.min(this.spineBoneCount - 1, Math.floor(boneF));
      const b1 = Math.min(this.spineBoneCount - 1, b0 + 1);
      const frac = boneF - b0;
      const w1 = frac * frac * (3 - 2 * frac);
      const w0 = 1 - w1;

      for (let j = 0; j <= radialSegs; j++) {
        const u = j / radialSegs;
        const theta = u * Math.PI * 2;
        evalDragonBodyProfile(s, theta, p, this.bodyLength);
        positions.push(p.x * radiusScale, p.y * radiusScale, p.z);
        uvs.push(u, s);
        skinIndices.push(b0, b1, 0, 0);
        skinWeights.push(w0, w1, 0, 0);
      }
    }

    for (let i = 0; i < axialSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + (j + 1);
        const d = i * cols + (j + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    // Tapered tail tip cap
    const tipIdx = positions.length / 3;
    positions.push(0, 0, -this.bodyLength - 1.2);
    uvs.push(0.5, 1);
    skinIndices.push(this.spineBoneCount - 1, this.spineBoneCount - 1, 0, 0);
    skinWeights.push(1, 0, 0, 0);
    const lastRing = axialSegs * cols;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(lastRing + j, lastRing + j + 1, tipIdx);
    }

    const geom = new THREE.BufferGeometry();
    const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', uvAttr);
    geom.setAttribute('uv2', uvAttr);
    geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  /**
   * Builds the sculpted Oriental Dragon Head:
   * - Elongated muscular snout, flared nostrils, wide upper maxilla, angular cheekbones
   * - Heavy supraorbital brow plates overhanging recessed sockets
   * - Lateral facial cheek spines
   * - 2 branched antler horns, 2 articulated 7-bone whiskers, 3D sculpted + luminous electric mane
   * - 2 articulated eyes with independent vertical slit pupils & eyelids
   * - Articulated 80-deg lower jaw with bluish-ivory curved fangs, gums, tongue & throat electric core
   */
  private buildHeadAnatomy(
    headMat: THREE.Material,
    hornMat: THREE.Material,
    fangMat: THREE.Material,
    oralMat: THREE.Material,
    irisTex: THREE.CanvasTexture,
    cfg: { headStations: number; headRadial: number; hornSegs: number; hornRad: number; fangSegs: number },
  ): {
    throatCore: THREE.Mesh;
    throatMat: THREE.MeshBasicMaterial;
    throatLight: THREE.PointLight;
    eyes: [RaijinEyeRig, RaijinEyeRig];
  } {
    this.headBone.add(this.headDetailsGroup);

    // 1. Upper Cranium & Elongated Oriental Snout (z = -3.4 to +15.8m)
    const upperSkullGeo = this.trackG(
      buildLoftedGeometry(
        cfg.headStations,
        cfg.headRadial,
        (t, theta, out) => {
          const z = THREE.MathUtils.lerp(-3.4, 15.8, t);
          const ct = Math.cos(theta);
          const st = Math.sin(theta);

          // Width profile: broad angular cheekbones at t=0.28 (w=5.1m), narrowing smoothly into strong
          // Oriental rectangular-rounded snout (w=3.0m), flaring slightly at nostrils (t=0.84)
          let halfW: number;
          if (t < 0.3) {
            halfW = THREE.MathUtils.lerp(3.8, 5.2, smoothstep(0, 0.3, t));
          } else if (t < 0.78) {
            halfW = THREE.MathUtils.lerp(5.2, 2.95, smoothstep(0.3, 0.78, t));
          } else {
            const nostrilFlare = Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.42;
            halfW = THREE.MathUtils.lerp(2.95, 1.55, smoothstep(0.78, 1, t)) + nostrilFlare;
          }

          // Height profile: tall armored brow crest at t=0.32, lower sculpted bridge along snout
          let topH: number;
          if (t < 0.36) {
            topH = THREE.MathUtils.lerp(3.2, 3.95, smoothstep(0, 0.36, t));
          } else if (t < 0.76) {
            topH = THREE.MathUtils.lerp(3.95, 2.15, smoothstep(0.36, 0.76, t));
          } else {
            topH = THREE.MathUtils.lerp(2.15, 0.78, smoothstep(0.76, 1, t));
          }

          // Flat palate roof underneath upper jaw (st < 0) so mouth opens cleanly with zero occlusion!
          const palateY = -1.25 + smoothstep(0.78, 1.0, t) * 0.55;
          let py: number;
          if (st >= 0) {
            // Sculpted central nasal ridge & lateral supraorbital brow ridges
            const nasalCrest = Math.pow(st, 4) * 0.48 * (1 - t * 0.3);
            const browShelf =
              Math.exp(-Math.pow((t - 0.38) / 0.14, 2)) *
              Math.exp(-Math.pow((Math.abs(ct) - 0.65) / 0.28, 2)) *
              0.72;
            // Subtle eye-socket recess right beneath the brow shelf
            const socketIndent =
              Math.exp(-Math.pow((t - 0.42) / 0.1, 2)) *
              Math.exp(-Math.pow((Math.abs(ct) - 0.88) / 0.18, 2)) *
              Math.exp(-Math.pow((st - 0.22) / 0.26, 2)) *
              0.85;
            py = palateY + (topH - palateY) * Math.pow(st, 0.78) + nasalCrest + browShelf - socketIndent * 0.3;
            halfW -= socketIndent * 0.72;
          } else {
            // Palate floor with arched upper lip margin
            py = palateY + st * 0.35 * (1 - Math.abs(ct) * 0.45);
          }

          // Pronounced Oriental cheekbones near t=0.28..0.44
          const cheekFlare =
            Math.exp(-Math.pow((t - 0.31) / 0.12, 2)) *
            Math.exp(-Math.pow((st + 0.08) / 0.35, 2)) *
            0.78;
          // Flared nostril ridges near t=0.84
          const nostrilRidge =
            Math.exp(-Math.pow((t - 0.85) / 0.06, 2)) *
            Math.exp(-Math.pow((Math.abs(ct) - 0.52) / 0.22, 2)) *
            (st > 0 ? 0.52 : 0);

          const px = ct * (halfW + cheekFlare + nostrilRidge * 0.3);
          out.set(px, py + nostrilRidge * 0.42, z);
        },
        true,
        true,
      ),
    );
    const upperSkullMesh = new THREE.Mesh(upperSkullGeo, headMat);
    this.headDetailsGroup.add(upperSkullMesh);

    // Flared Dark Nostril Cavities on Snout Tip
    const darkCavityMat = this.trackM(new THREE.MeshStandardMaterial({ color: 0x040914, roughness: 0.9 }));
    for (const s of [-1, 1]) {
      const nostril = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(0.44, 10, 8)), darkCavityMat);
      nostril.scale.set(0.65, 0.48, 1.45);
      nostril.position.set(s * 1.42, 0.95, 13.4);
      nostril.rotation.y = s * 0.32;
      this.headDetailsGroup.add(nostril);
    }

    // Armored Supraorbital Brow Plates + Cheekbone Armor + Lateral Facial Spines
    const browPlateGeo = this.trackG(buildDorsalSpineGeometry(1.75, 4.4, 0.78, 8));
    const cheekSpineGeo = this.trackG(buildCurvedFangOrClaw(0.55, 3.8, 0.95, 8, 6));
    for (const s of [-1, 1]) {
      // Heavy overhanging armored brow plate above each eye
      const brow = new THREE.Mesh(browPlateGeo, headMat);
      brow.position.set(s * 3.15, 2.45, 5.4);
      brow.rotation.set(0.18, s * 0.22, s * -0.58);
      this.headDetailsGroup.add(brow);

      // Swept-back lateral facial spines along cheekbones (4 per side)
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Mesh(cheekSpineGeo, hornMat);
        const sc = 1.0 - k * 0.14;
        sp.scale.setScalar(sc);
        sp.position.set(s * (4.65 - k * 0.35), 0.3 - k * 0.42, 1.5 - k * 1.15);
        sp.rotation.set(-1.18 - k * 0.08, s * 0.25, s * -1.18);
        this.headDetailsGroup.add(sp);
      }
    }

    // Sculpted Upper Oral Palate & Upper Gum Arch
    const upperPalate = new THREE.Mesh(
      this.trackG(new THREE.BoxGeometry(5.2, 0.45, 13.2)),
      oralMat,
    );
    upperPalate.position.set(0, -1.22, 7.6);
    this.headDetailsGroup.add(upperPalate);

    // 2. Two Sculpted Branched Antler-Style Draconic Horns (NEVER straight cones!)
    for (const s of [-1, 1]) {
      const hGroup = new THREE.Group();
      this.headDetailsGroup.add(hGroup);
      this.hornGroups.push(hGroup);

      // Main sinuous swept antler beam (~21m long!)
      const mainBeamPts = [
        new THREE.Vector3(s * 2.4, 3.1, 1.2),
        new THREE.Vector3(s * 3.8, 5.6, -2.8),
        new THREE.Vector3(s * 5.2, 8.8, -8.2),
        new THREE.Vector3(s * 6.4, 12.6, -14.2),
        new THREE.Vector3(s * 7.8, 16.2, -19.4),
      ];
      const mainBeam = new THREE.Mesh(
        this.trackG(buildTaperedBranchGeometry(mainBeamPts, 1.05, 0.14, cfg.hornSegs, cfg.hornRad, 0.09)),
        hornMat,
      );
      hGroup.add(mainBeam);

      // Brow Tine (sweeping upward/outward)
      const tine1Pts = [
        new THREE.Vector3(s * 4.1, 6.2, -3.9),
        new THREE.Vector3(s * 5.9, 8.6, -3.2),
        new THREE.Vector3(s * 6.8, 11.4, -2.0),
      ];
      const tine1 = new THREE.Mesh(
        this.trackG(buildTaperedBranchGeometry(tine1Pts, 0.56, 0.08, 12, 8, 0.07)),
        hornMat,
      );

      // Mid Crown Fork Tine
      const tine2Pts = [
        new THREE.Vector3(s * 5.5, 9.6, -9.5),
        new THREE.Vector3(s * 7.6, 12.2, -9.8),
        new THREE.Vector3(s * 9.2, 15.2, -11.4),
      ];
      const tine2 = new THREE.Mesh(
        this.trackG(buildTaperedBranchGeometry(tine2Pts, 0.52, 0.07, 12, 8, 0.07)),
        hornMat,
      );

      // Rear Upper Antler Fork
      const tine3Pts = [
        new THREE.Vector3(s * 6.6, 13.0, -14.6),
        new THREE.Vector3(s * 5.8, 15.8, -16.8),
        new THREE.Vector3(s * 5.4, 18.6, -18.2),
      ];
      const tine3 = new THREE.Mesh(
        this.trackG(buildTaperedBranchGeometry(tine3Pts, 0.42, 0.06, 10, 8, 0.06)),
        hornMat,
      );

      hGroup.add(tine1, tine2, tine3);
    }

    // 3. Two Long Flexible Articulated Oriental Whiskers (7 bones per whisker = 14 bones!)
    const whiskerSegGeo = this.trackG(new THREE.CylinderGeometry(0.14, 0.19, 3.6, 8));
    whiskerSegGeo.rotateX(Math.PI / 2);
    whiskerSegGeo.translate(0, 0, -1.8);
    for (const s of [-1, 1]) {
      const chain: THREE.Bone[] = [];
      let parent: THREE.Object3D = this.headBone;
      for (let w = 0; w < 7; w++) {
        const wb = new THREE.Bone();
        wb.name = `Whisker_${s > 0 ? 'L' : 'R'}_${w}`;
        if (w === 0) {
          wb.position.set(s * 2.55, -0.45, 11.4);
          wb.rotation.set(0.08, s * 0.62, 0);
        } else {
          wb.position.set(0, 0, -3.3);
        }
        parent.add(wb);
        chain.push(wb);

        const taper = Math.pow(1 - w / 7.5, 0.72);
        const seg = new THREE.Mesh(whiskerSegGeo, w < 4 ? this.dorsalCrestMat : this.maneElectricMat);
        seg.scale.set(taper, taper, 1.04);
        wb.add(seg);
        parent = wb;
      }
      this.whiskerChains.push(chain);
    }

    // 4. 3D Sculpted Electric Mane (8 articulated locks combining solid dark-blue blades + additive electric strands)
    const maneSolidGeo = this.trackG(buildDorsalSpineGeometry(8.8, 5.2, 0.42, 8));
    const maneGlowGeo = this.trackG(buildDorsalSpineGeometry(11.4, 6.2, 0.16, 8));
    for (let m = 0; m < 8; m++) {
      const ang = -Math.PI * 0.78 + (m / 7) * Math.PI * 1.56;
      const mb = new THREE.Bone();
      mb.name = `ManeLock_${m}`;
      mb.position.set(Math.sin(ang) * 4.2, Math.cos(ang) * 3.4 + 0.4, -1.6);
      mb.rotation.set(-0.22, 0, -ang);
      this.headBone.add(mb);
      this.maneBones.push(mb);

      const solidLock = new THREE.Mesh(maneSolidGeo, headMat);
      solidLock.scale.set(0.75, 0.92, 1.15);
      const glowLock = new THREE.Mesh(maneGlowGeo, this.maneElectricMat);
      glowLock.position.set(0, 0.3, -0.5);
      mb.add(solidLock, glowLock);
    }

    // 5. Exactly TWO Articulated Eyes Embedded in Sculpted Sockets (Iris + Independent Vertical Pupil + Cornea + Eyelids!)
    const buildEye = (side: -1 | 1): RaijinEyeRig => {
      const socketGroup = new THREE.Group();
      // Recessed directly beneath the overhanging armored brow plate!
      socketGroup.position.set(side * 3.35, 1.38, 4.95);
      socketGroup.rotation.y = side * 0.54; // Forward-lateral predatory stereoscopic placement
      this.headBone.add(socketGroup);

      // Detailed scaly orbital rim ring anchoring eye solidly into skull (NEVER floating!)
      const rim = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(1.18, 0.34, 10, 20)), headMat);
      rim.position.z = 0.08;
      socketGroup.add(rim);

      const eyeballBone = new THREE.Bone();
      eyeballBone.name = `Eye_${side > 0 ? 'L' : 'R'}`;
      socketGroup.add(eyeballBone);

      const irisMat = this.trackM(
        new THREE.MeshStandardMaterial({
          map: irisTex,
          emissiveMap: irisTex,
          emissive: new THREE.Color('#65D9FF'),
          emissiveIntensity: 1.35,
          roughness: 0.15,
          metalness: 0.08,
        }),
      );
      const eyeball = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(1.06, 22, 18)), irisMat);
      eyeball.rotation.y = -Math.PI / 2; // Align planar iris center to +Z of eyeballBone
      eyeballBone.add(eyeball);

      // Independent vertical slit pupil + glowing white core
      const pupilBone = new THREE.Bone();
      pupilBone.name = `Pupil_${side > 0 ? 'L' : 'R'}`;
      pupilBone.position.set(0, 0, 1.03);
      eyeballBone.add(pupilBone);

      const pupilMat = this.trackM(new THREE.MeshBasicMaterial({ color: 0x030916 }));
      const pupilMesh = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(0.42, 12, 10)), pupilMat);
      pupilMesh.scale.set(0.28, 1.48, 0.12);
      pupilBone.add(pupilMesh);

      const coreMat = this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe8faff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const coreGlow = new THREE.Mesh(this.trackG(new THREE.RingGeometry(0.18, 0.56, 20)), coreMat);
      coreGlow.position.z = 0.04;
      pupilBone.add(coreGlow);

      // Glossy reflective optical cornea
      const corneaMat = this.trackM(
        new THREE.MeshPhysicalMaterial({
          color: 0xe8faff,
          roughness: 0.04,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      const cornea = new THREE.Mesh(
        this.trackG(new THREE.SphereGeometry(1.12, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        corneaMat,
      );
      cornea.rotation.x = Math.PI / 2;
      eyeballBone.add(cornea);

      // Articulated scaled upper & lower eyelids
      const lidGeo = this.trackG(new THREE.SphereGeometry(1.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52));
      const upperLidBone = new THREE.Bone();
      upperLidBone.name = `UpperLid_${side > 0 ? 'L' : 'R'}`;
      const upperLid = new THREE.Mesh(lidGeo, headMat);
      upperLidBone.add(upperLid);
      socketGroup.add(upperLidBone);

      const lowerLidBone = new THREE.Bone();
      lowerLidBone.name = `LowerLid_${side > 0 ? 'L' : 'R'}`;
      const lowerLid = new THREE.Mesh(lidGeo, headMat);
      lowerLid.rotation.x = Math.PI;
      lowerLidBone.add(lowerLid);
      socketGroup.add(lowerLidBone);

      // Fine crackling electric discharge at outer corner of eye
      const arcPts = Array.from({ length: 7 }, () => new THREE.Vector3());
      const eyeArc = new THREE.Line(
        this.trackG(new THREE.BufferGeometry().setFromPoints(arcPts)),
        this.trackM(
          new THREE.LineBasicMaterial({
            color: 0xe8faff,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
          }),
        ),
      );
      socketGroup.add(eyeArc);

      return {
        side,
        socketGroup,
        eyeballBone,
        pupilBone,
        pupilMesh,
        upperLidBone,
        lowerLidBone,
        irisMat,
        coreMat,
        eyeArc,
      };
    };

    const eyes: [RaijinEyeRig, RaijinEyeRig] = [buildEye(-1), buildEye(1)];

    // 6. Articulated Lower Jaw (Hinged at jawBone, cleanly nested inside upper maxilla so teeth NEVER clip!)
    const lowerJawGeo = this.trackG(
      buildLoftedGeometry(
        Math.max(16, Math.floor(cfg.headStations * 0.65)),
        Math.max(12, Math.floor(cfg.headRadial * 0.65)),
        (t, theta, out) => {
          const z = THREE.MathUtils.lerp(-1.2, 13.6, t);
          const ct = Math.cos(theta);
          const st = Math.sin(theta);

          // Slightly narrower than upper jaw so closed bite nests cleanly with zero mesh intersection!
          const halfW = THREE.MathUtils.lerp(3.9, 1.35, Math.pow(t, 0.82));
          const depth = THREE.MathUtils.lerp(2.15, 0.82, Math.pow(t, 0.78));
          const py = st > 0 ? st * 0.25 : st * depth;
          const chinBarb = Math.exp(-Math.pow((t - 0.88) / 0.1, 2)) * (st < -0.5 ? -0.45 : 0);
          out.set(ct * halfW, py + chinBarb, z);
        },
        true,
        true,
      ),
    );
    const lowerJawMesh = new THREE.Mesh(lowerJawGeo, headMat);
    this.jawBone.add(lowerJawMesh);

    // Lower Oral Floor & Gums + Articulated Muscular Tongue
    const lowerGum = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(4.2, 0.38, 11.8)), oralMat);
    lowerGum.position.set(0, 0.14, 6.2);
    this.jawBone.add(lowerGum);

    const tongueSeg1 = new THREE.Mesh(this.trackG(new THREE.CapsuleGeometry(0.95, 3.6, 8, 12)), oralMat);
    tongueSeg1.rotation.x = Math.PI / 2;
    tongueSeg1.scale.set(1.15, 1.0, 0.45);
    tongueSeg1.position.set(0, 0.1, 1.8);
    this.tongueBones[0].add(tongueSeg1);

    const tongueSeg2 = new THREE.Mesh(this.trackG(new THREE.ConeGeometry(0.78, 3.4, 10)), oralMat);
    tongueSeg2.rotation.x = Math.PI / 2;
    tongueSeg2.scale.set(1.0, 1.0, 0.42);
    tongueSeg2.position.set(0, 0.0, 1.4);
    this.tongueBones[1].add(tongueSeg2);

    // 7. Bluish-Ivory Curved Fangs & Graduated Teeth (Seated firmly on gum arches — NEVER piercing jaw!)
    const bigFangGeo = this.trackG(buildCurvedFangOrClaw(0.36, 1.65, 0.42, cfg.fangSegs, 6));
    const medToothGeo = this.trackG(buildCurvedFangOrClaw(0.24, 1.05, 0.28, Math.max(6, cfg.fangSegs - 2), 5));
    const smallToothGeo = this.trackG(buildCurvedFangOrClaw(0.18, 0.72, 0.18, 6, 4));

    // Upper teeth (point downward -Y from upper palate at y = -1.25)
    const upperTeethZ = [13.5, 12.1, 10.6, 9.2, 7.8, 6.4, 5.1, 3.9];
    for (let i = 0; i < upperTeethZ.length; i++) {
      const tz = upperTeethZ[i];
      const frac = clamp01((tz - 3.5) / 10.5);
      const archX = THREE.MathUtils.lerp(3.15, 1.25, frac);
      const isCanine = i === 1;
      const geo = isCanine ? bigFangGeo : i < 4 ? medToothGeo : smallToothGeo;
      for (const s of [-1, 1]) {
        const tooth = new THREE.Mesh(geo, fangMat);
        tooth.position.set(s * archX, -1.2, tz);
        tooth.rotation.z = Math.PI; // Point downward
        tooth.rotation.y = s * -0.14;
        this.headDetailsGroup.add(tooth);
      }
    }

    // Lower teeth (point upward +Y from lower gum ridge, slightly inset so they interdigitate cleanly!)
    const lowerTeethZ = [12.0, 10.6, 9.1, 7.7, 6.3, 5.0, 3.8];
    for (let i = 0; i < lowerTeethZ.length; i++) {
      const tz = lowerTeethZ[i];
      const frac = clamp01((tz - 3.5) / 9.2);
      const archX = THREE.MathUtils.lerp(2.7, 1.02, frac);
      const isCanine = i === 0;
      const geo = isCanine ? bigFangGeo : i < 3 ? medToothGeo : smallToothGeo;
      for (const s of [-1, 1]) {
        const tooth = new THREE.Mesh(geo, fangMat);
        tooth.scale.setScalar(0.86);
        tooth.position.set(s * archX, 0.16, tz);
        tooth.rotation.y = s * -0.12;
        this.jawBone.add(tooth);
      }
    }

    // 8. Concentrated Throat Electric Plasma Core & Dynamic Light (Intensifies during Thunder Roar!)
    const throatMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe8faff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const throatCore = new THREE.Mesh(this.trackG(new THREE.IcosahedronGeometry(1.75, 2)), throatMat);
    throatCore.position.set(0, -1.05, 3.2);
    this.headBone.add(throatCore);

    const throatLight = new THREE.PointLight(0x65d9ff, 0, 85);
    throatLight.position.set(0, -0.8, 5.5);
    this.headBone.add(throatLight);

    return { throatCore, throatMat, throatLight, eyes };
  }

  /**
   * Builds one complete muscular articulated draconic limb:
   * Shoulder/Hip -> Muscular Upper -> Elbow/Knee w/ Bony Spur -> Muscular Forearm -> Wrist -> 5 Articulated Clawed Fingers!
   */
  private buildDraconicLimb(
    isFront: boolean,
    side: -1 | 1,
    parentSpineBone: THREE.Bone,
    limbMat: THREE.Material,
    clawMat: THREE.Material,
    cfg: { fangSegs: number },
  ): RaijinLimbRig {
    const scale = isFront ? 1.0 : 0.92;

    const shoulderBone = new THREE.Bone();
    shoulderBone.name = `${isFront ? 'Front' : 'Rear'}_Shoulder_${side > 0 ? 'L' : 'R'}`;
    shoulderBone.position.set(side * (isFront ? 4.35 : 3.55), isFront ? -1.45 : -1.25, 0);
    parentSpineBone.add(shoulderBone);

    // Muscular pectoral / pelvic deltoid girdle seamlessly anchored into the trunk
    const girdle = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(2.45 * scale, 14, 12)),
      limbMat,
    );
    girdle.scale.set(0.85, 1.15, 1.35);
    shoulderBone.add(girdle);

    // Sculpted Muscular Upper Limb (8.6m)
    const upperLen = 8.6 * scale;
    const upperGeo = this.trackG(
      buildLoftedGeometry(
        10,
        12,
        (t, theta, out) => {
          const r = (1.75 - t * 0.55 + Math.sin(t * Math.PI) * 0.42) * scale;
          out.set(Math.cos(theta) * r * 0.92, -t * upperLen, Math.sin(theta) * r * 1.12);
        },
        true,
        true,
      ),
    );
    shoulderBone.add(new THREE.Mesh(upperGeo, limbMat));

    // Elbow / Knee Articulation + Sculpted Bony Spur
    const elbowBone = new THREE.Bone();
    elbowBone.name = `${isFront ? 'Front' : 'Rear'}_Elbow_${side > 0 ? 'L' : 'R'}`;
    elbowBone.position.set(0, -upperLen, 0);
    shoulderBone.add(elbowBone);

    const elbowJoint = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(1.42 * scale, 12, 10)), limbMat);
    elbowBone.add(elbowJoint);

    const elbowSpur = new THREE.Mesh(
      this.trackG(buildCurvedFangOrClaw(0.45 * scale, 3.1 * scale, 0.65, 8, 5)),
      this.hornMat,
    );
    elbowSpur.position.set(0, 0.2, -1.1 * scale);
    elbowSpur.rotation.x = -1.35;
    elbowBone.add(elbowSpur);

    // Muscular Forearm / Shin (7.8m)
    const foreLen = 7.8 * scale;
    const foreGeo = this.trackG(
      buildLoftedGeometry(
        10,
        12,
        (t, theta, out) => {
          const r = (1.38 - t * 0.36 + Math.sin(t * Math.PI) * 0.26) * scale;
          out.set(Math.cos(theta) * r * 0.9, -t * foreLen, Math.sin(theta) * r * 1.05);
        },
        true,
        true,
      ),
    );
    elbowBone.add(new THREE.Mesh(foreGeo, limbMat));

    // Wrist / Ankle + Muscular Scaled Paw Pad + 5 Articulated Fingers w/ Curved Razor Claws!
    const wristBone = new THREE.Bone();
    wristBone.name = `${isFront ? 'Front' : 'Rear'}_Wrist_${side > 0 ? 'L' : 'R'}`;
    wristBone.position.set(0, -foreLen, 0);
    elbowBone.add(wristBone);

    const palm = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(1.48 * scale, 12, 10)), limbMat);
    palm.scale.set(1.25, 0.68, 1.38);
    palm.position.set(0, -0.5 * scale, 0.7 * scale);
    wristBone.add(palm);

    const fingerBases: THREE.Bone[] = [];
    const fingerTips: THREE.Bone[] = [];
    const clawGeo = this.trackG(buildCurvedFangOrClaw(0.32 * scale, 2.9 * scale, 1.05 * scale, cfg.fangSegs, 6));
    const phalanxGeo = this.trackG(new THREE.CapsuleGeometry(0.36 * scale, 1.45 * scale, 5, 8));
    phalanxGeo.rotateX(Math.PI / 2);

    // 4 Forward Digits + 1 Opposable Inner Dewclaw = 5 Articulated Fingers!
    const fingerSpecs = [
      { x: -1.18, z: 1.55, yaw: -0.34, len: 1.8, thumb: false },
      { x: -0.42, z: 1.85, yaw: -0.11, len: 2.15, thumb: false },
      { x: 0.42, z: 1.85, yaw: 0.11, len: 2.1, thumb: false },
      { x: 1.18, z: 1.5, yaw: 0.34, len: 1.72, thumb: false },
      { x: -side * 1.28, z: -0.25, yaw: -side * 1.65, len: 1.45, thumb: true },
    ];

    for (let f = 0; f < fingerSpecs.length; f++) {
      const fs = fingerSpecs[f];
      const baseB = new THREE.Bone();
      baseB.name = `DigitBase_${f}`;
      baseB.position.set(fs.x * scale, -0.55 * scale, fs.z * scale);
      baseB.rotation.set(0.28, fs.yaw, 0);
      wristBone.add(baseB);
      fingerBases.push(baseB);

      const prox = new THREE.Mesh(phalanxGeo, limbMat);
      prox.position.set(0, 0, fs.len * 0.42 * scale);
      prox.scale.set(1, 1, fs.len / 1.8);
      baseB.add(prox);

      const tipB = new THREE.Bone();
      tipB.name = `DigitTip_${f}`;
      tipB.position.set(0, 0, fs.len * 0.92 * scale);
      tipB.rotation.x = 0.48;
      baseB.add(tipB);
      fingerTips.push(tipB);

      const dist = new THREE.Mesh(phalanxGeo, limbMat);
      dist.scale.set(0.82, 0.82, 0.72);
      dist.position.set(0, 0, 0.65 * scale);
      tipB.add(dist);

      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.position.set(0, -0.05, 1.15 * scale);
      claw.rotation.x = Math.PI * 0.56;
      tipB.add(claw);
    }

    // Layer 2: Electric Arcs Crackling Between Claws
    const clawArcMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0xe8faff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      }),
    );
    const clawArcs: THREE.Line[] = [];
    for (let a = 0; a < 3; a++) {
      const pts = Array.from({ length: 7 }, () => new THREE.Vector3());
      const line = new THREE.Line(this.trackG(new THREE.BufferGeometry().setFromPoints(pts)), clawArcMat);
      wristBone.add(line);
      clawArcs.push(line);
    }

    return { isFront, side, shoulderBone, elbowBone, wristBone, fingerBases, fingerTips, clawArcs };
  }

  /**
   * Poses the entire 200m 42-bone spine along any parametric 3D flight/dive path `pathFn(distBehindNeck, out)`
   * using twist-free parallel transport frames so head leads direction changes and the body propagates smoothly!
   */
  public poseSpineAlongPath(
    pathFn: (distBehindNeck: number, out: THREE.Vector3) => void,
    rollHint = 0,
  ): void {
    // Compute initial stable reference up vector from the head tangent
    pathFn(0, _vA);
    pathFn(-4.5, _vB);
    _vFwd.subVectors(_vB, _vA).normalize();
    if (Math.abs(_vFwd.y) > 0.92) {
      _vPrevUp.set(Math.sin(rollHint), 0, Math.cos(rollHint)).normalize();
    } else {
      _vPrevUp.set(0, 1, 0);
    }

    for (let i = 0; i < this.spineBoneCount; i++) {
      const dist = i * this.segSpacing;
      pathFn(dist, _vA);
      pathFn(dist - Math.max(2.0, this.segSpacing * 0.65), _vB);
      _vFwd.subVectors(_vB, _vA);
      if (_vFwd.lengthSq() < 1e-6) _vFwd.set(0, 0, 1);
      else _vFwd.normalize();

      // Parallel transport up vector to avoid gimbal flip during steep vertical dives!
      _vRight.crossVectors(_vPrevUp, _vFwd);
      if (_vRight.lengthSq() < 1e-5) {
        _vRight.set(1, 0, 0).cross(_vFwd);
      }
      _vRight.normalize();
      _vUp.crossVectors(_vFwd, _vRight).normalize();
      _vPrevUp.copy(_vUp);

      // Build rotation matrix with local +Z = forward, +Y = up, +X = right
      _mat4.makeBasis(_vRight, _vUp, _vFwd);
      const bone = this.spineBones[i];
      bone.position.copy(_vA);
      bone.quaternion.setFromRotationMatrix(_mat4);
    }
  }

  /**
   * Poses the dragon in an organic S-curve serpentine flight loop centered near the origin (for the 3D Validator Viewer!).
   */
  public poseStandaloneSerpentine(state: RaijinAnimState): void {
    const t = state.time;
    const isRoar = state.mode === 'roar';
    const isDive = state.mode === 'dive';
    const isIdle = state.mode === 'idle';
    const waveSpeed = isDive ? 6.2 : isRoar ? 2.4 : isIdle ? 1.5 : 3.4;
    const latAmp = isDive ? 5.5 : isIdle ? 8.5 : 13.5;
    const vertAmp = isDive ? 4.2 : isRoar ? 7.0 : 8.5;

    this.poseSpineAlongPath((dist, out) => {
      const s = dist / this.bodyLength; // 0 (neck) .. 1 (tail tip)
      // Propagate undulation wave smoothly from anterior neck -> trunk -> tail!
      const phase = t * waveSpeed - s * 7.8;
      const env = 0.25 + smoothstep(0, 0.22, s) * (0.75 + s * 0.45);
      const x = Math.sin(phase) * latAmp * env;
      const yBase = isDive
        ? dist * 0.72 - 38
        : isRoar
          ? Math.cos(s * Math.PI * 1.45) * 14 + (1 - s) * 12
          : Math.sin(phase * 0.75 + 0.9) * vertAmp * env + Math.cos(s * Math.PI * 1.2) * 8;
      const z = isDive ? 42 - dist * 0.56 : 74 - dist * 0.92;
      out.set(x, yBase, z);
    });
  }

  /**
   * Applies full skeletal articulation (jaw, eyes/pupils/eyelids, whiskers, mane, 4 clawed limbs,
   * progressive formation & dissolution, and all 3 electric effect layers).
   */
  public applyAnimation(state: RaijinAnimState): void {
    const t = state.time;
    const jawAngle = clamp01(state.jawOpen) * ((80 * Math.PI) / 180); // Exact 0..80 deg!
    const formP = clamp01(state.formationProgress);
    const dissP = clamp01(state.dissolutionProgress);
    const elec = this.electricEffectsEnabled ? Math.max(0, state.electricIntensity) : 0;

    // 1. Head orientation subtle offsets + Jaw 0..80° + Articulated Tongue
    this.headBone.rotation.set(
      state.headPitchOffset ?? 0,
      state.headYawOffset ?? 0,
      Math.sin(t * 2.1) * 0.04,
    );
    this.jawBone.rotation.x = jawAngle;
    this.tongueBones[0].rotation.x = -0.18 + Math.sin(t * 9.5) * 0.08 * state.jawOpen;
    this.tongueBones[1].rotation.x = 0.14 + Math.cos(t * 12.0) * 0.14 * state.jawOpen;

    // 2. Progressive Formation & Dissolution (Eyes appear first -> Horns -> Snout -> Body -> Tail!)
    // Head & horns reveal progressively during formationProgress 0.12 .. 0.45
    const headReveal = smoothstep(0.12, 0.38, formP) * (1 - smoothstep(0.55, 0.98, dissP));
    const hornReveal = smoothstep(0.08, 0.34, formP) * (1 - smoothstep(0.42, 0.9, dissP));
    this.headDetailsGroup.visible = headReveal > 0.01;
    this.headDetailsGroup.scale.setScalar(Math.max(0.001, 0.35 + headReveal * 0.65));
    for (const hg of this.hornGroups) {
      hg.visible = hornReveal > 0.01;
      hg.scale.setScalar(Math.max(0.001, hornReveal));
    }

    // Body progressive reveal along spine (scales bones & dorsal attachments smoothly!)
    this.bodyMesh.visible = formP > 0.2 && dissP < 0.96;
    for (let i = 0; i < this.spineBoneCount; i++) {
      const s = i / (this.spineBoneCount - 1);
      const boneForm = smoothstep(0.18 + s * 0.65, 0.32 + s * 0.68, formP);
      const boneDiss = 1 - smoothstep(s * 0.45, 0.42 + s * 0.58, dissP);
      const visScale = clamp01(boneForm * boneDiss);
      if (i === 0) {
        // Keep bone 0 at scale 1 so eyes remain full size in Scene 2 darkness before skull forms!
        this.spineBones[0].scale.setScalar(1);
      } else {
        this.spineBones[i].scale.setScalar(Math.max(0.0001, visScale));
      }
      if (i > 0 && this.dorsalBoneAttachments[i - 1]) {
        this.dorsalBoneAttachments[i - 1].visible = visScale > 0.08;
      }
    }

    // Update Layer 1 Internal Electricity Shader Uniforms
    this.internalCoreMat.uniforms.uTime.value = t;
    this.internalCoreMat.uniforms.uIntensity.value = elec * 0.95;
    this.internalCoreMat.uniforms.uFormation.value = clamp01((formP - 0.16) / 0.84);
    this.internalCoreMat.uniforms.uDissolve.value = dissP;
    this.internalCoreMesh.visible = this.electricEffectsEnabled && formP > 0.18 && dissP < 0.98;

    // 3. Articulated Eyes: Eyelids, Independent Target-Tracking Pupils & Progressive Brilliance
    this.root.updateMatrixWorld(true);
    const eyelidClosedRot = 1.48;
    const upperOpen = THREE.MathUtils.lerp(0.06, -1.24, clamp01(state.eyelidOpen));
    const lowerOpen = THREE.MathUtils.lerp(-0.06, 1.15, clamp01(state.eyelidOpen));
    const pupilW = THREE.MathUtils.lerp(0.54, 0.14, clamp01(state.pupilConstriction));

    for (const eye of this.eyes) {
      eye.socketGroup.visible = dissP < 0.85 && formP > 0.01;
      eye.upperLidBone.rotation.x = upperOpen * (1 - clamp01(0)) + (1 - clamp01(state.eyelidOpen)) * (eyelidClosedRot * 0.05);
      eye.lowerLidBone.rotation.x = lowerOpen;
      eye.pupilMesh.scale.set(pupilW, 1.52, 0.12);
      eye.irisMat.emissiveIntensity = 0.65 + state.eyeGlow * 1.35;
      eye.coreMat.opacity = clamp01(0.35 + state.eyeGlow * 0.45);

      // Independent pupil & eyeball gaze tracking toward the opponent!
      if (state.targetWorldPos) {
        _invMat.copy(eye.socketGroup.matrixWorld).invert();
        _vLocal.copy(state.targetWorldPos).applyMatrix4(_invMat).normalize();
        const yaw = THREE.MathUtils.clamp(Math.atan2(_vLocal.x, Math.max(0.25, _vLocal.z)), -0.42, 0.42);
        const pitch = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(_vLocal.y, -0.7, 0.7)), -0.32, 0.32);
        eye.eyeballBone.rotation.set(pitch, yaw, 0);
      } else {
        eye.eyeballBone.rotation.set(Math.sin(t * 1.1) * 0.05, Math.cos(t * 0.9) * 0.08, 0);
      }

      // Delicate electric corner wisps
      if (this.electricEffectsEnabled && state.eyelidOpen > 0.2) {
        eye.eyeArc.visible = true;
        _vA.set(eye.side * -0.95, 0.12, 0.65);
        _vB.set(eye.side * -2.6, 0.45 + Math.sin(t * 11) * 0.35, -0.8);
        updateArcLine(eye.eyeArc, _vA, _vB, 0.32, Math.floor(t * 28) + eye.side * 19);
      } else {
        eye.eyeArc.visible = false;
      }
    }

    // 4. Flexible Oriental Whiskers & 3D Electric Mane Wind-Wave Animation
    for (let c = 0; c < this.whiskerChains.length; c++) {
      const side = c === 0 ? -1 : 1;
      const chain = this.whiskerChains[c];
      for (let w = 0; w < chain.length; w++) {
        const wb = chain[w];
        if (w === 0) {
          wb.rotation.set(
            0.08 + Math.sin(t * 4.2 + c) * 0.14,
            side * (0.64 + Math.cos(t * 3.4) * 0.18),
            Math.sin(t * 3.8) * 0.12,
          );
        } else {
          const lag = w * 0.65;
          wb.rotation.set(
            Math.sin(t * 5.6 - lag) * 0.24,
            Math.cos(t * 4.8 - lag) * 0.28 * side,
            0,
          );
        }
      }
    }
    for (let m = 0; m < this.maneBones.length; m++) {
      const mb = this.maneBones[m];
      mb.rotation.x = -0.22 + Math.sin(t * 6.4 + m * 0.85) * 0.16;
    }

    // 5. Four Muscular Articulated Limbs & 20 Clawed Fingers (Natural Flight + Attack Dive Reach!)
    const atk = clamp01(state.attackPosture ?? (state.mode === 'dive' ? 1 : 0));
    for (let l = 0; l < this.limbs.length; l++) {
      const limb = this.limbs[l];
      const phase = t * 2.8 + (limb.isFront ? 0 : 1.7) + (limb.side > 0 ? 0.5 : 0);
      if (limb.isFront) {
        // Front legs sweep smoothly back in flight, and extend aggressively forward during dive attack!
        limb.shoulderBone.rotation.set(
          THREE.MathUtils.lerp(0.55 + Math.sin(phase) * 0.24, -0.78, atk),
          limb.side * THREE.MathUtils.lerp(0.18, -0.25, atk),
          limb.side * (0.48 + Math.cos(phase) * 0.12 - atk * 0.18),
        );
        limb.elbowBone.rotation.set(
          THREE.MathUtils.lerp(-1.12 + Math.cos(phase) * 0.22, -0.42, atk),
          0,
          0,
        );
      } else {
        limb.shoulderBone.rotation.set(
          0.72 + Math.sin(phase) * 0.26,
          limb.side * 0.16,
          limb.side * (0.42 + Math.cos(phase) * 0.1),
        );
        limb.elbowBone.rotation.set(-0.95 + Math.cos(phase) * 0.2, 0, 0);
      }
      limb.wristBone.rotation.set(0.28 + Math.sin(phase * 1.3) * 0.14 - atk * 0.25, 0, 0);

      // 5 fingers curl/spread dynamically (spreading taut during roar/dive!)
      const grip = THREE.MathUtils.lerp(0.32 + Math.sin(phase) * 0.18, -0.18, atk);
      for (let f = 0; f < limb.fingerBases.length; f++) {
        limb.fingerBases[f].rotation.x = 0.24 + grip;
        limb.fingerTips[f].rotation.x = 0.44 + grip * 0.9;
      }

      // Layer 2: Electric arcs jumping between clawed digits
      for (let a = 0; a < limb.clawArcs.length; a++) {
        const arc = limb.clawArcs[a];
        if (!this.electricEffectsEnabled || formP < 0.55 || dissP > 0.7) {
          arc.visible = false;
        } else {
          arc.visible = true;
          const fA = limb.fingerBases[a];
          const fB = limb.fingerBases[a + 1];
          _vA.copy(fA.position).add(new THREE.Vector3(0, -0.3, 2.8));
          _vB.copy(fB.position).add(new THREE.Vector3(0, -0.3, 2.8));
          updateArcLine(arc, _vA, _vB, 0.55, Math.floor(t * 26) + l * 31 + a * 11);
        }
      }
    }

    // 6. Throat Electric Plasma Core & Inter-Teeth Lightning Arcs (Intensifies during Thunder Roar!)
    const throatP = clamp01(state.throatCharge) * (this.electricEffectsEnabled ? 1 : 0);
    this.throatCoreMesh.visible = throatP > 0.02;
    if (throatP > 0.02) {
      const pulse = 0.72 + throatP * 1.35 + Math.sin(t * 32) * 0.16;
      this.throatCoreMesh.scale.setScalar(pulse);
      this.throatCoreMat.opacity = clamp01(throatP * 0.92);
      this.throatLight.intensity = throatP * 8.5;
    } else {
      this.throatLight.intensity = 0;
    }

    // Layer 2 Surface Arcs on Horns, Inter-Teeth, Whiskers & Dorsal Spine
    if (this.electricEffectsEnabled && formP > 0.25 && dissP < 0.9) {
      // Horn arcs crawling across antler branches
      for (let i = 0; i < this.hornArcs.length; i++) {
        const s = i % 2 === 0 ? -1 : 1;
        const arc = this.hornArcs[i];
        arc.visible = hornReveal > 0.35;
        if (arc.visible) {
          if (i < 2) {
            _vA.set(s * 3.8, 5.6, -2.8);
            _vB.set(s * 6.8, 11.4, -2.0);
          } else if (i < 4) {
            _vA.set(s * 5.4, 9.2, -9.0);
            _vB.set(s * 9.0, 15.0, -11.2);
          } else {
            // Arc leaping across crown between left and right antlers!
            _vA.set(-5.8, 11.2, -11.5);
            _vB.set(5.8, 11.2, -11.5);
          }
          updateArcLine(arc, _vA, _vB, 1.35, Math.floor(t * 24) + i * 17);
        }
      }

      // Inter-teeth arcs connecting upper & lower fangs when mouth opens!
      const teethArcVisible = state.jawOpen > 0.18;
      for (let i = 0; i < this.jawTeethArcs.length; i++) {
        const arc = this.jawTeethArcs[i];
        arc.visible = teethArcVisible;
        if (teethArcVisible) {
          const s = i % 2 === 0 ? -1 : 1;
          const tz = 12.2 - Math.floor(i / 2) * 2.2;
          const tx = s * THREE.MathUtils.lerp(1.4, 2.7, Math.floor(i / 2) / 3);
          _vA.set(tx, -1.9, tz);
          // Transform lower-tooth point by jawAngle around jawBone hinge (0, -1.65, 1.2)
          const dz = tz - 1.2;
          const dy = 0.5;
          const cosJ = Math.cos(jawAngle);
          const sinJ = Math.sin(jawAngle);
          const ly = -1.65 + dy * cosJ - dz * sinJ;
          const lz = 1.2 + dy * sinJ + dz * cosJ;
          _vB.set(tx * 0.9, ly, lz);
          updateArcLine(arc, _vA, _vB, 0.55 + throatP * 0.45, Math.floor(t * 34) + i * 29);
        }
      }

      // Whisker arcs
      for (let i = 0; i < this.whiskerArcs.length; i++) {
        const s = i % 2 === 0 ? -1 : 1;
        const arc = this.whiskerArcs[i];
        arc.visible = true;
        _vA.set(s * 2.6, -0.45, 11.2);
        _vB.set(s * (7.2 + (i > 1 ? 4.5 : 0)), -1.5 + Math.sin(t * 5 + i) * 2.5, 4.5 - (i > 1 ? 6.5 : 0));
        updateArcLine(arc, _vA, _vB, 0.9, Math.floor(t * 22) + i * 13);
      }

      // Dorsal spine crackling arcs connecting body coils
      for (let i = 0; i < this.spineArcs.length; i++) {
        const idxA = Math.min(this.spineBoneCount - 4, 1 + i * 3);
        const idxB = Math.min(this.spineBoneCount - 1, idxA + 3);
        const sFrac = idxB / (this.spineBoneCount - 1);
        const arc = this.spineArcs[i];
        arc.visible = sFrac <= formP + 0.05;
        if (arc.visible) {
          _vWorldA.copy(this.spineBones[idxA].position);
          _vWorldB.copy(this.spineBones[idxB].position);
          _vWorldA.y += 3.2 * (1 - sFrac * 0.65);
          _vWorldB.y += 3.2 * (1 - sFrac * 0.65);
          updateArcLine(arc, _vWorldA, _vWorldB, 3.4, Math.floor(t * 24) + i * 41);
        }
      }
    } else {
      for (const a of this.hornArcs) a.visible = false;
      for (const a of this.jawTeethArcs) a.visible = false;
      for (const a of this.whiskerArcs) a.visible = false;
      for (const a of this.spineArcs) a.visible = false;
    }

    // 7. Layer 3 External Electric Sparks (Swirl tightly around Raijin & rise skyward during Dissolution!)
    if (this.electricEffectsEnabled) {
      this.sparkInst.visible = true;
      for (let i = 0; i < this.sparkSeeds.length; i++) {
        const sp = this.sparkSeeds[i];
        const bFrac = sp.boneIdx / (this.spineBoneCount - 1);
        const bone = this.spineBones[sp.boneIdx];
        if (bFrac > formP + 0.12 && dissP < 0.01) {
          _mat4.makeScale(0, 0, 0);
        } else {
          const ang = sp.angle + t * sp.speed;
          const r = sp.rad * (1 - bFrac * 0.55) + dissP * (22 + hash1(i * 3.1) * 35);
          const riseY = dissP * dissP * (65 + hash1(i * 11.7) * 95);
          _vA.set(
            bone.position.x + Math.cos(ang) * r,
            bone.position.y + Math.sin(ang * 0.8) * r * 0.75 + riseY,
            bone.position.z + Math.sin(ang) * r,
          );
          const sc = sp.scale * (0.45 + elec * 0.65) * (1 - dissP * 0.45);
          _scale.set(sc * 0.6, sc * 2.2, sc * 0.6);
          _quat.setFromAxisAngle(_vUp.set(0, 1, 0), ang);
          _mat4.compose(_vA, _quat, _scale);
        }
        this.sparkInst.setMatrixAt(i, _mat4);
      }
      this.sparkInst.instanceMatrix.needsUpdate = true;
    } else {
      this.sparkInst.visible = false;
    }
  }

  /** Returns the world-space position of Raijin's head bone (useful for close-up camera framing). */
  public getHeadWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.headBone.getWorldPosition(out);
  }

  /** Returns the world-space forward direction of Raijin's snout (+Z of headBone). */
  public getHeadWorldForward(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.headBone.getWorldQuaternion(_quat);
    return out.set(0, 0, 1).applyQuaternion(_quat).normalize();
  }

  /** Returns world position of the midpoint between both glowing eyes. */
  public getEyesCenterWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.eyes[0].socketGroup.getWorldPosition(_vWorldA);
    this.eyes[1].socketGroup.getWorldPosition(_vWorldB);
    return out.addVectors(_vWorldA, _vWorldB).multiplyScalar(0.5);
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
