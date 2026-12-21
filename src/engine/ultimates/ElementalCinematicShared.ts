import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';

export interface ElementalCinematicHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
  radialTintAlpha: number;
  radialTintColor: string;
  chromaticGhostAlpha: number;
}

export interface ElementalCinematicCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

export interface ElementalQualityBudget {
  texMain: number;
  texSub: number;
  subdivScale: number;
  particleScale: number;
  mirrorCount: number;
  lightningBranches: number;
  tornadoShells: number;
  rainCount: number;
  debrisCount: number;
  bladeCount: number;
}

export function getElementalQualityBudget(quality: GraphicsQualityPreset): ElementalQualityBudget {
  switch (quality) {
    case 'low':
      return {
        texMain: 256,
        texSub: 128,
        subdivScale: 0.55,
        particleScale: 0.35,
        mirrorCount: 44,
        lightningBranches: 14,
        tornadoShells: 2,
        rainCount: 240,
        debrisCount: 160,
        bladeCount: 64,
      };
    case 'medium':
      return {
        texMain: 512,
        texSub: 256,
        subdivScale: 0.75,
        particleScale: 0.6,
        mirrorCount: 84,
        lightningBranches: 24,
        tornadoShells: 3,
        rainCount: 520,
        debrisCount: 340,
        bladeCount: 120,
      };
    case 'high':
      return {
        texMain: 1024,
        texSub: 512,
        subdivScale: 1.0,
        particleScale: 0.85,
        mirrorCount: 130,
        lightningBranches: 36,
        tornadoShells: 4,
        rainCount: 900,
        debrisCount: 580,
        bladeCount: 200,
      };
    case 'cinematic':
      return {
        texMain: 2048,
        texSub: 1024,
        subdivScale: 1.45,
        particleScale: 1.35,
        mirrorCount: 220,
        lightningBranches: 68,
        tornadoShells: 6,
        rainCount: 1800,
        debrisCount: 1200,
        bladeCount: 380,
      };
    case 'ultra':
    default:
      return {
        texMain: 1024,
        texSub: 512,
        subdivScale: 1.25,
        particleScale: 1.0,
        mirrorCount: 180,
        lightningBranches: 52,
        tornadoShells: 5,
        rainCount: 1400,
        debrisCount: 900,
        bladeCount: 300,
      };
  }
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(0.0001, e1 - e0));
  return t * t * (3 - 2 * t);
}

export function damp(curr: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(curr, target, 1 - Math.exp(-lambda * Math.max(0.001, dt)));
}

export function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Measures the real standing height of a character rig so animations adapt to any opponent size without clipping. */
export function computeRigHeight(rig: ArticulatedCharacterRig): number {
  const sy = Math.max(0.65, Math.min(2.6, rig.root.scale.y || 1));
  return Math.max(1.35, (rig.basePelvisY * 2.0 + 0.12) * sy);
}

/** Extracts dominant clothing/accent hex colors from a character rig for Isadora's authentic opponent-memory reflections. */
export function extractRigPaletteColors(rig: ArticulatedCharacterRig): { primary: string; secondary: string; skin: string } {
  let primary = '#60a5fa';
  let secondary = '#e2e8f0';
  let skin = '#f1c29b';
  let found = 0;
  rig.root.traverse((obj) => {
    if (found >= 3) return;
    if (obj instanceof THREE.Mesh && obj.material && !Array.isArray(obj.material)) {
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (mat.color) {
        const hex = `#${mat.color.getHexString()}`;
        if (found === 0) primary = hex;
        else if (found === 1) secondary = hex;
        else skin = hex;
        found++;
      }
    }
  });
  return { primary, secondary, skin };
}

/** Resets every articulated joint on a character rig cleanly. */
export function resetRigJoints(rig: ArticulatedCharacterRig): void {
  rig.pelvis.position.set(0, rig.basePelvisY, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, 0);
  rig.rightElbow.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
}

/** Shared procedural WebAudio helper for earthquake rumbles, thunder, wind, psychic echoes, and shattering glass. */
export class ElementalAudioBase {
  protected ctx: AudioContext | null = null;
  protected masterGain: GainNode | null = null;
  protected noiseBuffer: AudioBuffer | null = null;
  protected activeSources: AudioScheduledSourceNode[] = [];
  protected timers: number[] = [];
  protected disposed = false;

  protected ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.78;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer) {
        const sr = this.ctx.sampleRate;
        const len = sr * 2;
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  protected trackSource<T extends AudioScheduledSourceNode>(src: T): T {
    this.activeSources.push(src);
    return src;
  }

  public playNoiseBurst(opts: {
    duration: number;
    gain: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    attack?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = this.trackSource(ctx.createBufferSource());
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.Q.value = opts.q ?? 1.2;
    filter.frequency.setValueAtTime(Math.max(25, opts.freqStart), now);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(25, opts.freqEnd), now + opts.duration);
    }

    const g = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.03, opts.duration * 0.35);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + opts.duration + 0.04);
  }

  public playTone(opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    duration: number;
    gain: number;
    attack?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = this.trackSource(ctx.createOscillator());
    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), now);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
    }

    const g = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.02, opts.duration * 0.3);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + opts.duration + 0.04);
  }

  public playSeismicBoom(intensity = 1.0): void {
    this.playTone({ type: 'sine', freqStart: 78, freqEnd: 24, duration: 1.45, gain: 0.55 * intensity, attack: 0.015 });
    this.playTone({ type: 'triangle', freqStart: 130, freqEnd: 34, duration: 0.9, gain: 0.28 * intensity, attack: 0.01 });
    this.playNoiseBurst({
      duration: 1.5,
      gain: 0.44 * intensity,
      filterType: 'lowpass',
      freqStart: 420,
      freqEnd: 75,
      q: 1.4,
      attack: 0.02,
    });
  }

  public playThunderCrack(intensity = 1.0): void {
    this.playNoiseBurst({
      duration: 0.22,
      gain: 0.52 * intensity,
      filterType: 'highpass',
      freqStart: 1800,
      freqEnd: 420,
      q: 0.9,
      attack: 0.004,
    });
    this.playNoiseBurst({
      duration: 1.8,
      gain: 0.46 * intensity,
      filterType: 'lowpass',
      freqStart: 640,
      freqEnd: 65,
      q: 1.1,
      attack: 0.02,
    });
    this.playTone({ type: 'sawtooth', freqStart: 160, freqEnd: 32, duration: 1.2, gain: 0.24 * intensity, attack: 0.008 });
  }

  public playWindGust(duration = 1.6, gain = 0.26, highPitch = 980): void {
    this.playNoiseBurst({
      duration,
      gain,
      filterType: 'bandpass',
      freqStart: highPitch * 0.45,
      freqEnd: highPitch,
      q: 2.8,
      attack: duration * 0.2,
    });
  }

  public playPsychicPulse(freq = 280, duration = 0.95, gain = 0.24): void {
    this.playTone({ type: 'sine', freqStart: freq, freqEnd: freq * 1.45, duration, gain, attack: 0.05 });
    this.playTone({ type: 'sine', freqStart: freq * 1.505, freqEnd: freq * 0.92, duration, gain: gain * 0.65, attack: 0.06 });
  }

  public playGlassShatterBurst(): void {
    for (let i = 0; i < 6; i++) {
      const f = 1400 + hash1(i * 19.3) * 3200;
      this.playTone({
        type: 'triangle',
        freqStart: f,
        freqEnd: f * 0.72,
        duration: 0.24 + (i % 3) * 0.12,
        gain: 0.12,
        attack: 0.005,
      });
    }
    this.playNoiseBurst({
      duration: 0.7,
      gain: 0.34,
      filterType: 'highpass',
      freqStart: 2800,
      freqEnd: 1100,
      q: 1.5,
      attack: 0.005,
    });
  }

  public setMasterGain(v: number, rampSec = 0.15): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, v), now, Math.max(0.01, rampSec));
  }

  public dispose(): void {
    this.disposed = true;
    for (const id of this.timers) {
      window.clearInterval(id);
      window.clearTimeout(id);
    }
    this.timers.length = 0;
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore already-stopped sources
      }
    }
    this.activeSources.length = 0;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }
}

/** Creates high-detail procedural rock / sandstone / obsidian / asphalt PBR CanvasTextures (albedo + bump/normal + roughness). */
export function createProceduralRockTextures(
  size: number,
  palette: { base: string; vein: string; strata: string; crack: string; moss?: string },
  repeatX = 4,
  repeatY = 4,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void } {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base fill
  aCtx.fillStyle = palette.base;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Horizontal geological strata bands
  const bands = Math.max(14, Math.floor(size / 22));
  for (let i = 0; i < bands; i++) {
    const y = (i / bands) * size;
    const h = (size / bands) * (0.45 + hash1(i * 11.7) * 0.9);
    aCtx.fillStyle = i % 2 === 0 ? palette.strata : palette.vein;
    aCtx.globalAlpha = 0.22 + hash1(i * 5.3) * 0.22;
    aCtx.fillRect(0, y, size, h);
    bCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#5c5c5c';
    bCtx.globalAlpha = 0.35;
    bCtx.fillRect(0, y, size, h * 0.6);
  }
  aCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Granular mineral flecks & surface relief
  const specks = Math.min(2600, Math.floor((size * size) / 90));
  for (let i = 0; i < specks; i++) {
    const x = hash1(i * 3.17) * size;
    const y = hash1(i * 7.91) * size;
    const rad = 1 + hash1(i * 13.3) * (size / 68);
    aCtx.fillStyle = i % 3 === 0 ? palette.vein : i % 3 === 1 ? palette.strata : palette.crack;
    aCtx.globalAlpha = 0.22;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = i % 2 === 0 ? '#c8c8c8' : '#424242';
    bCtx.globalAlpha = 0.32;
    bCtx.fillRect(x, y, rad * 1.4, rad);

    rCtx.fillStyle = i % 5 === 0 ? '#8c8c8c' : '#e5e5e5';
    rCtx.globalAlpha = 0.25;
    rCtx.fillRect(x, y, rad * 1.6, rad * 1.2);
  }

  // Optional moss veins (for Gabriel's Primordial Mountain Titan)
  if (palette.moss) {
    aCtx.fillStyle = palette.moss;
    for (let m = 0; m < 18; m++) {
      const mx = hash1(m * 29.1) * size;
      const my = hash1(m * 17.7) * size;
      const rx = size * (0.04 + hash1(m * 4.1) * 0.08);
      const ry = size * (0.03 + hash1(m * 8.9) * 0.06);
      aCtx.globalAlpha = 0.42;
      aCtx.beginPath();
      aCtx.ellipse(mx, my, rx, ry, hash1(m) * Math.PI, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  // Deep organic cracks
  aCtx.globalAlpha = 0.72;
  aCtx.strokeStyle = palette.crack;
  bCtx.globalAlpha = 0.9;
  bCtx.strokeStyle = '#181818';
  for (let c = 0; c < 18; c++) {
    let cx = hash1(c * 21.1) * size;
    let cy = hash1(c * 9.7) * size;
    const lw = Math.max(1.2, size / 220);
    aCtx.lineWidth = lw;
    bCtx.lineWidth = lw * 1.6;
    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (hash1(c * 7 + s * 3.1) - 0.5) * (size * 0.16);
      cy += (hash1(c * 13 + s * 5.7) - 0.35) * (size * 0.16);
      aCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    bCtx.stroke();
  }

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(albedoCanvas, true);
  const bumpMap = configure(bumpCanvas, false);
  const roughnessMap = configure(roughCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Creates an organic multi-faceted jagged boulder geometry (strictly never a simple cube or smooth sphere). */
export function createSculptedRockGeometry(
  radius: number,
  detail: number,
  seed: number,
  stretch: [number, number, number] = [1, 1, 1],
  jaggedness = 0.28,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, Math.max(1, Math.min(3, Math.round(detail))));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    const n1 = Math.sin(nx * 4.3 + seed) * Math.cos(ny * 3.7 - seed * 0.7) * Math.sin(nz * 5.1 + seed * 1.3);
    const n2 = Math.cos(nx * 9.1 - ny * 7.4 + seed * 2.1) * 0.45;
    const strata = Math.sin(ny * 10.5 + seed) * 0.14;
    const disp = 1 + (n1 + n2 + strata) * jaggedness;
    pos.setXYZ(i, vx * disp * stretch[0], vy * disp * stretch[1], vz * disp * stretch[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Creates a curved crescent-moon translucent wind blade geometry for Bianca's Dança das Mil Lâminas. */
export function createCrescentWindBladeGeometry(radius: number, thickness: number, segments = 24): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const arcHalf = Math.PI * 0.44;
  for (let i = 0; i <= segments; i++) {
    const a = -arcHalf + (i / segments) * arcHalf * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = -arcHalf + (i / segments) * arcHalf * 2;
    const pinch = Math.cos((a / arcHalf) * (Math.PI * 0.5));
    const innerR = radius - thickness * Math.max(0.03, pinch * pinch);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.025, thickness * 0.16),
    bevelEnabled: true,
    bevelThickness: Math.max(0.015, thickness * 0.08),
    bevelSize: Math.max(0.015, thickness * 0.06),
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/** Builds a sky dome texture with rich vertical atmospheric gradient + subtle layered cloud bands. */
export function createAtmosphericSkyTexture(
  width: number,
  height: number,
  stops: [number, string][],
  cloudColor: string,
  cloudAlpha: number,
  starsCount = 0,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (starsCount > 0) {
    for (let i = 0; i < starsCount; i++) {
      const x = hash1(i * 11.3) * width;
      const y = hash1(i * 19.7) * height * 0.62;
      const r = 0.6 + hash1(i * 5.9) * 1.8;
      ctx.fillStyle = i % 4 === 0 ? '#e9d5ff' : '#ffffff';
      ctx.globalAlpha = 0.4 + hash1(i * 3.7) * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (cloudAlpha > 0.01) {
    ctx.fillStyle = cloudColor;
    for (let i = 0; i < 42; i++) {
      const cx = hash1(i * 17.3) * width;
      const cy = height * (0.14 + hash1(i * 23.1) * 0.44);
      const rx = width * (0.06 + hash1(i * 7.1) * 0.14);
      const ry = height * (0.018 + hash1(i * 13.9) * 0.045);
      ctx.globalAlpha = cloudAlpha * (0.35 + hash1(i * 2.9) * 0.65);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Articulated 25m Giant Stone Arm (shoulder, muscular forearm, sculpted fist, 5 individually articulated stone fingers, crystal joints). */
export interface ArticulatedStoneArmRig {
  root: THREE.Group;
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  wristPivot: THREE.Group;
  fingers: THREE.Group[];
  setFistCurl: (curl01: number) => void;
}

export function buildColossalStoneArm(
  rockMat: THREE.Material,
  darkRockMat: THREE.Material,
  crystalMat: THREE.Material,
  detail: number,
  sideSign: -1 | 1,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
): ArticulatedStoneArmRig {
  const root = new THREE.Group();
  const shoulderPivot = new THREE.Group();
  root.add(shoulderPivot);

  // Layered rocky shoulder pauldron (NOT a plain box)
  const shoulderCore = new THREE.Mesh(
    trackG(createSculptedRockGeometry(3.4, detail, 11 + sideSign, [1.15, 1.0, 1.05], 0.3)),
    rockMat,
  );
  shoulderPivot.add(shoulderCore);
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      trackG(createSculptedRockGeometry(1.85, Math.max(1, detail - 1), 21 + i * 7, [1.2, 0.65, 1.0], 0.32)),
      i % 2 === 0 ? darkRockMat : rockMat,
    );
    const ang = (i / 4) * Math.PI * 2;
    plate.position.set(Math.cos(ang) * 2.1, 0.8 + (i % 2) * 0.6, Math.sin(ang) * 2.1);
    plate.rotation.set(0.3 * Math.sin(ang), ang, 0.35 * Math.cos(ang));
    shoulderPivot.add(plate);
  }
  // Mineral crystal clusters embedded in shoulder joint
  for (let c = 0; c < 3; c++) {
    const crys = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.75 + c * 0.15, 0)), crystalMat);
    crys.scale.set(0.55, 1.85, 0.55);
    crys.position.set(sideSign * (1.8 + c * 0.45), 1.6 - c * 0.35, (c - 1) * 1.1);
    crys.rotation.set(0.3, c * 0.9, -sideSign * 0.5);
    shoulderPivot.add(crys);
  }

  // Sculpted upper arm (~8.5m) composed of overlapping striated granite boulders
  for (let u = 0; u < 4; u++) {
    const seg = new THREE.Mesh(
      trackG(createSculptedRockGeometry(2.35 - u * 0.1, detail, 41 + u * 9, [1.05, 1.35, 0.98], 0.27)),
      u % 2 === 0 ? rockMat : darkRockMat,
    );
    seg.position.set((u % 2 === 0 ? 0.25 : -0.25) * sideSign, 2.5 + u * 2.1, (u % 2 === 0 ? 0.2 : -0.2));
    shoulderPivot.add(seg);
  }

  // Elbow mineral joint + rock armor plates (~10m up from shoulder)
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, 9.6, 0);
  shoulderPivot.add(elbowPivot);

  const elbowCore = new THREE.Mesh(
    trackG(createSculptedRockGeometry(2.25, detail, 77, [1.1, 0.95, 1.15], 0.28)),
    darkRockMat,
  );
  elbowPivot.add(elbowCore);
  for (let c = 0; c < 3; c++) {
    const jointShard = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.62, 0)), crystalMat);
    jointShard.scale.set(0.5, 1.6, 0.5);
    jointShard.position.set(Math.cos(c * 2.1) * 1.9, 0.1, Math.sin(c * 2.1) * 1.9);
    jointShard.rotation.set(0.4, c, 0.5);
    elbowPivot.add(jointShard);
  }

  // Robust Forearm (~9.2m) with massive overlapping mineral armor plates
  for (let f = 0; f < 4; f++) {
    const rad = 2.1 + Math.sin((f / 3) * Math.PI) * 0.65;
    const plate = new THREE.Mesh(
      trackG(createSculptedRockGeometry(rad, detail, 105 + f * 13, [1.12, 1.4, 1.02], 0.28)),
      f % 2 === 0 ? rockMat : darkRockMat,
    );
    plate.position.set(0, 1.8 + f * 2.15, (f % 2 === 0 ? 0.18 : -0.18));
    elbowPivot.add(plate);
  }

  // Wrist + Colossal Sculpted Palm + 5 Articulated Multi-Phalanx Stone Fingers (~6.5m)
  const wristPivot = new THREE.Group();
  wristPivot.position.set(0, 9.5, 0);
  elbowPivot.add(wristPivot);

  const palm = new THREE.Mesh(
    trackG(createSculptedRockGeometry(2.75, detail, 151, [1.18, 1.05, 0.68], 0.24)),
    rockMat,
  );
  palm.position.set(0, 2.2, 0);
  wristPivot.add(palm);

  const knuckleRidge = new THREE.Mesh(
    trackG(createSculptedRockGeometry(1.55, Math.max(1, detail - 1), 167, [2.1, 0.58, 0.85], 0.26)),
    darkRockMat,
  );
  knuckleRidge.position.set(0, 4.3, 0.35);
  wristPivot.add(knuckleRidge);

  const fingers: THREE.Group[] = [];
  // 4 main fingers (index, middle, ring, pinky) + 1 opposable thumb
  const fingerSpecs = [
    { x: -2.05 * sideSign, y: 4.5, z: 0.2, len: 3.1, r: 0.66, thumb: false },
    { x: -0.72 * sideSign, y: 4.75, z: 0.25, len: 3.5, r: 0.7, thumb: false },
    { x: 0.68 * sideSign, y: 4.65, z: 0.22, len: 3.3, r: 0.67, thumb: false },
    { x: 1.95 * sideSign, y: 4.25, z: 0.15, len: 2.75, r: 0.58, thumb: false },
    { x: -2.75 * sideSign, y: 2.15, z: 0.85, len: 2.65, r: 0.72, thumb: true },
  ];

  for (let i = 0; i < fingerSpecs.length; i++) {
    const fs = fingerSpecs[i];
    const baseJoint = new THREE.Group();
    baseJoint.position.set(fs.x, fs.y, fs.z);
    if (fs.thumb) {
      baseJoint.rotation.z = sideSign * 0.68;
      baseJoint.rotation.y = sideSign * 0.55;
    }

    const prox = new THREE.Mesh(
      trackG(createSculptedRockGeometry(fs.r, Math.max(1, detail - 1), 200 + i * 11, [0.95, 1.45, 0.95], 0.24)),
      rockMat,
    );
    prox.position.set(0, fs.len * 0.3, 0);
    baseJoint.add(prox);

    const midJoint = new THREE.Group();
    midJoint.position.set(0, fs.len * 0.56, 0);
    baseJoint.add(midJoint);

    const dist = new THREE.Mesh(
      trackG(createSculptedRockGeometry(fs.r * 0.85, Math.max(1, detail - 1), 240 + i * 13, [0.9, 1.35, 0.9], 0.26)),
      darkRockMat,
    );
    dist.position.set(0, fs.len * 0.26, 0);
    midJoint.add(dist);

    baseJoint.userData.midJoint = midJoint;
    baseJoint.userData.isThumb = fs.thumb;
    wristPivot.add(baseJoint);
    fingers.push(baseJoint);
  }

  return {
    root,
    shoulderPivot,
    elbowPivot,
    wristPivot,
    fingers,
    setFistCurl: (curl01: number) => {
      const c = clamp01(curl01);
      for (const fg of fingers) {
        const isThumb = Boolean(fg.userData.isThumb);
        const mid = fg.userData.midJoint as THREE.Group;
        if (isThumb) {
          fg.rotation.x = c * 1.15;
          fg.rotation.z = sideSign * (0.68 - c * 0.95);
          mid.rotation.x = c * 0.95;
        } else {
          fg.rotation.x = c * 1.48;
          mid.rotation.x = c * 1.35;
        }
      }
    },
  };
}
