import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';

export interface LukeCartoonHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
  cartoonPaintWarpAlpha: number;
  cartoonPaintWarpProgress: number;
  cartoonTitleAlpha: number;
  cartoonTitleProgress: number;
  cartoonRadialBgAlpha: number;
  cartoonPowAlpha: number;
  cartoonPowScale: number;
  cartoonTlimAlpha: number;
  cartoonTlimX: number;
  cartoonTlimY: number;
  cartoonIrisProgress: number;
  cartoonEndCardAlpha: number;
}

export interface LukeCartoonCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

interface SavedMaterialProps {
  color: THREE.Color;
  roughness: number;
  metalness: number;
  emissive: THREE.Color;
  emissiveIntensity: number;
}

interface AnimatedCloud {
  group: THREE.Group;
  basePos: THREE.Vector3;
  speed: number;
  phase: number;
  pupils: THREE.Mesh[];
  eyelids: THREE.Mesh[];
}

interface AnimatedTree {
  group: THREE.Group;
  phase: number;
  baseScale: number;
}

interface AnimatedFlower {
  group: THREE.Group;
  phase: number;
}

interface FlyingStar {
  mesh: THREE.Mesh;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

// Reusable math scratchpad — zero per-frame allocations in the render loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();
const _proj = new THREE.Vector3();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutElastic(x: number): number {
  const t = clamp01(x);
  if (t === 0 || t === 1) return t;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function createToonGradientTexture(): THREE.DataTexture {
  // Crisp 3-band classic cel-shading ramp
  const data = new Uint8Array([92, 178, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createCartoonMeadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4ade80';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cheerful diagonal cel-shaded grass stripes
  ctx.fillStyle = '#38cf6e';
  for (let i = -512; i < 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 28, 0);
    ctx.lineTo(i + 28 + 512, 512);
    ctx.lineTo(i + 512, 512);
    ctx.closePath();
    ctx.fill();
  }

  // Stylized cartoon grass tufts
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    const gx = ((i * 83) % 480) + 16;
    const gy = ((i * 137) % 480) + 16;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 6, gy - 14);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 1, gy - 17);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 7, gy - 13);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

function createCartoonSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0284c7');
  grad.addColorStop(0.28, '#22b8ff');
  grad.addColorStop(0.54, '#7dd3fc');
  grad.addColorStop(0.74, '#bae6fd');
  grad.addColorStop(1.0, '#fef9c3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft pastel cartoon horizon bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, 290, 512, 16);
  ctx.fillRect(0, 326, 512, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCartoonWinkBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Golden 4-point protagonist twinkle star with thick black cartoon ink outline
  ctx.save();
  ctx.translate(128, 128);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 105 : 28;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#09090b';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createQuestionMarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.font = '900 185px "Comic Sans MS", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText('?!', 128, 134);
  ctx.fillStyle = '#facc15';
  ctx.fillText('?!', 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPopEyesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  const drawEye = (cx: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, 64, 46, 52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    // Tiny panicked pinprick pupil
    ctx.beginPath();
    ctx.arc(cx, 54, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();

    // Specular dot
    ctx.beginPath();
    ctx.arc(cx + 5, 48, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  };

  drawEye(70);
  drawEye(186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarShapeGeometry(points: number, outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.22,
    bevelSize: depth * 0.18,
    bevelSegments: 2,
  });
  geom.center();
  return geom;
}

/**
 * Self-contained procedural WebAudio cartoon SFX & original upbeat melody engine.
 * Zero copyrighted samples; cleanly stops and releases every node on dispose().
 */
class CartoonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private disposed = false;

  // Original playful bouncy cartoon melody in C major (frequencies in Hz, 0 = rest)
  private readonly melodyNotes = [
    523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
    523.25, 587.33, 659.25, 783.99, 1046.5, 0, 783.99, 0,
    698.46, 880.0, 1046.5, 880.0, 783.99, 659.25, 523.25, 587.33,
    659.25, 783.99, 659.25, 587.33, 523.25, 0, 392.0, 0,
  ];
  private readonly bassNotes = [
    130.81, 196.0, 146.83, 196.0, 164.81, 220.0, 196.0, 146.83,
    130.81, 196.0, 130.81, 196.0, 174.61, 220.0, 196.0, 146.83,
  ];

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.82;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.16;
        this.musicGain.connect(this.masterGain);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public startCartoonMusic(): void {
    if (this.musicTimer !== null || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stepIdx = 0;

    const tick = () => {
      if (this.disposed || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const note = this.melodyNotes[this.stepIdx % this.melodyNotes.length];
      if (note > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        // Playful slight pitch bend on every 4th note
        if (this.stepIdx % 4 === 0) {
          osc.frequency.exponentialRampToValueAtTime(note * 1.03, now + 0.05);
          osc.frequency.exponentialRampToValueAtTime(note, now + 0.11);
        }
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.42, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      if (this.stepIdx % 2 === 0) {
        const bass = this.bassNotes[(this.stepIdx >> 1) % this.bassNotes.length];
        const bOsc = this.ctx.createOscillator();
        const bG = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bass, now);
        bG.gain.setValueAtTime(0.32, now);
        bG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        bOsc.connect(bG);
        bG.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.19);
      }

      this.stepIdx++;
    };

    tick();
    this.musicTimer = window.setInterval(tick, 148);
  }

  public setMusicVolume(vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(Math.max(0, vol), this.ctx.currentTime, 0.05);
  }

  public stopCartoonMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playFingerSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Crisp transient pop + bright magical sparkle ping
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.value = 3.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(2960, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playRealityWarp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Magical shimmering arpeggio + comical cartoon boing-warp
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.18);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.35);
    });

    // Slide-whistle swoosh into cartoon world
    const wOsc = ctx.createOscillator();
    const wG = ctx.createGain();
    wOsc.type = 'sine';
    wOsc.frequency.setValueAtTime(240, now);
    wOsc.frequency.exponentialRampToValueAtTime(1450, now + 0.45);
    wOsc.frequency.exponentialRampToValueAtTime(520, now + 0.85);
    wG.gain.setValueAtTime(0.24, now);
    wG.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
    wOsc.connect(wG);
    wG.connect(this.masterGain);
    wOsc.start(now);
    wOsc.stop(now + 0.9);
  }

  public playWinkDing(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [1318.5, 1975.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.22, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.3);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.31);
    });
  }

  public playElasticGrowth(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Classic escalating cartoon rubber stretch + rising slide whistle
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.7);
    osc.frequency.exponentialRampToValueAtTime(270, now + 0.95);
    osc.frequency.exponentialRampToValueAtTime(580, now + 1.8);
    osc.frequency.exponentialRampToValueAtTime(480, now + 2.1);
    osc.frequency.exponentialRampToValueAtTime(980, now + 3.2);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 4.0);
    g.gain.setValueAtTime(0.2, now);
    g.gain.setValueAtTime(0.22, now + 3.6);
    g.gain.exponentialRampToValueAtTime(0.001, now + 4.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 4.2);
  }

  public playGiantThump(intensity = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    g.gain.setValueAtTime(0.36 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playKickWindup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(1250, now + 1.1);
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(390, now + 1.1);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.22);
  }

  public playComicKickImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // 1. Massive comic bass POW thump
    const bass = ctx.createOscillator();
    const bG = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(185, now);
    bass.frequency.exponentialRampToValueAtTime(32, now + 0.38);
    bG.gain.setValueAtTime(0.65, now);
    bG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    bass.connect(bG);
    bG.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 0.44);

    // 2. Comical elastic BOING spring wobble!
    const boing = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const boingGain = ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(160, now + 0.04);
    boing.frequency.exponentialRampToValueAtTime(460, now + 0.25);
    boing.frequency.exponentialRampToValueAtTime(280, now + 0.62);
    lfo.frequency.value = 18;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(boing.frequency);
    boingGain.gain.setValueAtTime(0.32, now + 0.04);
    boingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    boing.connect(boingGain);
    boingGain.connect(this.masterGain);
    boing.start(now + 0.04);
    lfo.start(now + 0.04);
    boing.stop(now + 0.66);
    lfo.stop(now + 0.66);

    // 3. Crunchy slap burst
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.16), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.035));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playSkyLaunchWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Classic soaring cartoon launch whistle fading into the distant sky
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1240, now);
    osc.frequency.exponentialRampToValueAtTime(2200, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(420, now + 2.85);
    g.gain.setValueAtTime(0.24, now);
    g.gain.setValueAtTime(0.2, now + 1.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 3.0);
  }

  public playStarTlim(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Iconic crystalline "TLIM!" bell twinkle chime
    const freqs = [2093.0, 2637.02, 4186.01];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.015);
      g.gain.setValueAtTime(idx === 0 ? 0.34 : 0.18, now + idx * 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.015);
      osc.stop(now + 0.88);
    });
  }

  public playElasticShrink(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.72);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.86);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.94);
  }

  public playEpisodeEndCadence(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Original playful 5-note cartoon episode-outro cadence
    const notes = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.14, d: 0.14 },
      { f: 783.99, t: 0.28, d: 0.16 },
      { f: 659.25, t: 0.46, d: 0.14 },
      { f: 1046.5, t: 0.64, d: 0.55 },
    ];
    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      g.gain.setValueAtTime(0.28, now + t);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + t);
      osc.stop(now + t + d + 0.02);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopCartoonMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
    }
  }
}

/**
 * Exclusive 30-second real-time 3D Cartoon Dimension cinematic for Luke's Ultimate 2:
 * "O Protagonista Absoluto".
 */
export class LukeProtagonistUltimateCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly quality: GraphicsQualityPreset;
  private readonly callbacks: LukeCartoonCallbacks;

  private readonly envGroup = new THREE.Group();
  private readonly audio = new CartoonAudioEngine();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  // Saved original scene / camera / character state for 100% lossless restore
  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCameraFar: number;
  private readonly savedCameraFov: number;
  private readonly savedAttackerScale: THREE.Vector3;
  private readonly savedDefenderScale: THREE.Vector3;
  private readonly savedAttackerContactVis: boolean;
  private readonly savedDefenderContactVis: boolean;
  private readonly savedMaterialProps = new Map<THREE.MeshStandardMaterial, SavedMaterialProps>();
  private readonly attachedOutlines: { parent: THREE.Object3D; mesh: THREE.Mesh }[] = [];

  // Temporary cartoon character props
  private readonly lukeWinkStar: THREE.Mesh;
  private readonly lukeSnapBurst: THREE.Mesh;
  private readonly defenderQuestionMark: THREE.Mesh;
  private readonly defenderPopEyes: THREE.Mesh;
  private readonly treadmillDustGroup = new THREE.Group();
  private readonly treadmillPuffs: THREE.Mesh[] = [];

  // Exclusive 3D Cartoon World animated actors
  private readonly sunGroup = new THREE.Group();
  private readonly sunRaysGroup = new THREE.Group();
  private readonly sunLeftPupil: THREE.Mesh;
  private readonly sunRightPupil: THREE.Mesh;
  private readonly clouds: AnimatedCloud[] = [];
  private readonly trees: AnimatedTree[] = [];
  private readonly flowers: AnimatedFlower[] = [];
  private readonly giantShadowMesh: THREE.Mesh;
  private readonly kickShockwaveRing: THREE.Mesh;
  private readonly skyTwinkleStar: THREE.Group;

  // Pooled 3D impact stars & sky spiral smoke trail (zero runtime allocations)
  private readonly flyingStars: FlyingStar[] = [];
  private readonly smokePuffs: SmokePuff[] = [];
  private smokeEmitAccum = 0;

  // Timeline event guards
  private cartoonDimensionActive = false;
  private snap1Played = false;
  private warpPlayed = false;
  private musicStarted = false;
  private winkPlayed = false;
  private snap2Played = false;
  private growthPlayed = false;
  private thumpStage = 0;
  private windupPlayed = false;
  private impactTriggered = false;
  private launchPlayed = false;
  private tlimPlayed = false;
  private shrinkPlayed = false;
  private endCadencePlayed = false;

  // Layout anchors in Cartoon Dimension
  private readonly lukeOrigin = new THREE.Vector3(-4.2, 0, 0);
  private readonly defenderOrigin = new THREE.Vector3(4.2, 0, 0);
  private readonly giantLukeOrigin = new THREE.Vector3(-12.0, 0, 0);
  private readonly skyVanishPoint = new THREE.Vector3(165, 138, -88);
  private readonly defenderBaseHeight: number;
  private currentScale = 1;
  private camInitialized = false;

  public readonly hudEffects: LukeCartoonHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    cartoonPaintWarpAlpha: 0,
    cartoonPaintWarpProgress: 0,
    cartoonTitleAlpha: 0,
    cartoonTitleProgress: 0,
    cartoonRadialBgAlpha: 0,
    cartoonPowAlpha: 0,
    cartoonPowScale: 0.4,
    cartoonTlimAlpha: 0,
    cartoonTlimX: 50,
    cartoonTlimY: 28,
    cartoonIrisProgress: 0,
    cartoonEndCardAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: LukeCartoonCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.quality = quality;
    this.callbacks = callbacks;

    this.savedBackground = scene.background;
    this.savedFog = scene.fog;
    this.savedCameraFar = camera.far;
    this.savedCameraFov = camera.fov;
    this.savedAttackerScale = attacker.root.scale.clone();
    this.savedDefenderScale = defender.root.scale.clone();
    this.savedAttackerContactVis = attacker.contactShadow.visible;
    this.savedDefenderContactVis = defender.contactShadow.visible;
    this.defenderBaseHeight = Math.max(1.2, defender.height || 1.8);

    // Extend camera far plane cleanly so 100m giant Luke & sky horizon never clip
    this.camera.far = Math.max(this.savedCameraFar, 1200);
    this.camera.updateProjectionMatrix();

    // Pre-build the complete exclusive 3D Cartoon Dimension (initially hidden until Scene 1 snap)
    this.envGroup.visible = false;
    this.scene.add(this.envGroup);

    const toonGrad = this.trackTex(createToonGradientTexture());
    const outlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide }),
    );

    const addToonOutlinedMesh = (
      parent: THREE.Object3D,
      geom: THREE.BufferGeometry,
      mat: THREE.Material,
      outlineScale = 1.06,
      pos?: [number, number, number],
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geom, mat);
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      parent.add(m);
      const out = new THREE.Mesh(geom, outlineMat);
      out.scale.setScalar(outlineScale);
      m.add(out);
      return m;
    };

    // 1. Vibrant Cartoon Lighting inside envGroup
    const hemi = new THREE.HemisphereLight(0x9be7ff, 0x4ade80, 1.35);
    this.envGroup.add(hemi);
    const sunDirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    sunDirLight.position.set(70, 140, 80);
    this.envGroup.add(sunDirLight);

    // 2. Vibrant Cartoon Sky Dome
    const skyTex = this.trackTex(createCartoonSkyTexture());
    const skyGeom = this.trackGeom(new THREE.SphereGeometry(520, 28, 20));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    const skyMesh = new THREE.Mesh(skyGeom, skyMat);
    this.envGroup.add(skyMesh);

    // 3. Expansive Bright Cartoon Meadow Ground + Winding Yellow Path
    const meadowTex = this.trackTex(createCartoonMeadowTexture());
    const groundGeom = this.trackGeom(new THREE.CircleGeometry(460, 48));
    const groundMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: 0xffffff, map: meadowTex, gradientMap: toonGrad }),
    );
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.envGroup.add(ground);

    // Winding golden cartoon path
    const pathCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-120, 0.04, 18),
      new THREE.Vector3(-42, 0.04, 8),
      new THREE.Vector3(-8, 0.04, -1),
      new THREE.Vector3(24, 0.04, 4),
      new THREE.Vector3(75, 0.04, -14),
      new THREE.Vector3(160, 0.04, -36),
    ]);
    const pathGeom = this.trackGeom(new THREE.TubeGeometry(pathCurve, 44, 3.6, 8, false));
    pathGeom.scale(1, 0.04, 1);
    const pathMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: 0xfde68a, gradientMap: toonGrad }),
    );
    const pathMesh = new THREE.Mesh(pathGeom, pathMat);
    pathMesh.position.y = 0.04;
    this.envGroup.add(pathMesh);

    // 4. Rolling Stylized Green Cartoon Hills
    const hillGeom = this.trackGeom(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
    const hillMat1 = this.trackMat(new THREE.MeshToonMaterial({ color: 0x22c55e, gradientMap: toonGrad }));
    const hillMat2 = this.trackMat(new THREE.MeshToonMaterial({ color: 0x16a34a, gradientMap: toonGrad }));
    const hillSpecs: [number, number, number, number, number][] = [
      [-95, -85, 58, 22, 46],
      [0, -110, 74, 28, 52],
      [96, -92, 64, 25, 48],
      [-125, 45, 56, 20, 44],
      [135, 38, 62, 24, 52],
      [35, 118, 70, 24, 48],
      [-70, 115, 60, 21, 44],
    ];
    hillSpecs.forEach(([x, z, sx, sy, sz], idx) => {
      const m = addToonOutlinedMesh(this.envGroup, hillGeom, idx % 2 === 0 ? hillMat1 : hillMat2, 1.03, [x, -1.5, z]);
      m.scale.set(sx, sy, sz);
    });

    // 5. Exaggerated Curvy Cartoon Mountains Ring on Horizon
    const mtnGeom = this.trackGeom(new THREE.ConeGeometry(1, 2.2, 9));
    const snowGeom = this.trackGeom(new THREE.ConeGeometry(0.42, 0.85, 9));
    const mtnColors = [0x8b5cf6, 0x38bdf8, 0xa855f7, 0x6366f1, 0x14b8a6];
    const mtnMats = mtnColors.map((c) =>
      this.trackMat(new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad })),
    );
    const snowMat = this.trackMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad }));
    const mtnCount = quality === 'low' ? 10 : 16;
    for (let i = 0; i < mtnCount; i++) {
      const a = (i / mtnCount) * Math.PI * 2 + 0.15;
      const dist = 230 + (i % 3) * 32;
      const r = 34 + (i % 4) * 12;
      const h = 55 + (i % 3) * 26;
      const mGroup = new THREE.Group();
      mGroup.position.set(Math.cos(a) * dist, -2, Math.sin(a) * dist);
      mGroup.rotation.z = Math.sin(i * 1.9) * 0.1; // quirky cartoon tilt!
      const body = addToonOutlinedMesh(mGroup, mtnGeom, mtnMats[i % mtnMats.length], 1.045, [0, h * 0.5, 0]);
      body.scale.set(r, h * 0.48, r);
      const cap = addToonOutlinedMesh(mGroup, snowGeom, snowMat, 1.05, [0, h * 0.91, 0]);
      cap.scale.set(r * 0.96, h * 0.44, r * 0.96);
      this.envGroup.add(mGroup);
    }

    // 6. Animated Smiling Cartoon Sun (with pupils that track the opponent in Scene 5!)
    this.sunGroup.position.set(118, 152, -175);
    const sunDiscGeom = this.trackGeom(new THREE.SphereGeometry(22, 22, 18));
    const sunDiscMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    addToonOutlinedMesh(this.sunGroup, sunDiscGeom, sunDiscMat, 1.06);

    const rayGeom = this.trackGeom(new THREE.ConeGeometry(4.4, 15, 5));
    const rayMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const ray = addToonOutlinedMesh(this.sunRaysGroup, rayGeom, rayMat, 1.09);
      ray.position.set(Math.cos(ang) * 29, Math.sin(ang) * 29, 0);
      ray.rotation.z = ang - Math.PI / 2;
    }
    this.sunGroup.add(this.sunRaysGroup);

    // Sun eyes (white sclera + trackable black pupils + cute rosy cheeks + big smile)
    const eyeWhiteGeom = this.trackGeom(new THREE.SphereGeometry(3.8, 12, 10));
    const eyeWhiteMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const pupilGeom = this.trackGeom(new THREE.SphereGeometry(1.9, 10, 8));
    const blackMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x09090b }));
    const cheekGeom = this.trackGeom(new THREE.SphereGeometry(2.6, 10, 8));
    const cheekMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfb7185 }));

    const leftEye = addToonOutlinedMesh(this.sunGroup, eyeWhiteGeom, eyeWhiteMat, 1.12, [-7.2, 4.5, 19.6]);
    leftEye.scale.set(1, 1.18, 0.55);
    const rightEye = addToonOutlinedMesh(this.sunGroup, eyeWhiteGeom, eyeWhiteMat, 1.12, [7.2, 4.5, 19.6]);
    rightEye.scale.set(1, 1.18, 0.55);

    this.sunLeftPupil = new THREE.Mesh(pupilGeom, blackMat);
    this.sunLeftPupil.position.set(-7.2, 4.5, 22.1);
    this.sunGroup.add(this.sunLeftPupil);
    this.sunRightPupil = new THREE.Mesh(pupilGeom, blackMat);
    this.sunRightPupil.position.set(7.2, 4.5, 22.1);
    this.sunGroup.add(this.sunRightPupil);

    const lCheek = new THREE.Mesh(cheekGeom, cheekMat);
    lCheek.scale.set(1.25, 0.75, 0.4);
    lCheek.position.set(-12.2, -1.6, 18.8);
    this.sunGroup.add(lCheek);
    const rCheek = new THREE.Mesh(cheekGeom, cheekMat);
    rCheek.scale.set(1.25, 0.75, 0.4);
    rCheek.position.set(12.2, -1.6, 18.8);
    this.sunGroup.add(rCheek);

    const smileGeom = this.trackGeom(new THREE.TorusGeometry(6.8, 1.35, 8, 18, Math.PI));
    const smile = new THREE.Mesh(smileGeom, blackMat);
    smile.position.set(0, -1.2, 20.6);
    smile.rotation.z = Math.PI;
    this.sunGroup.add(smile);
    this.envGroup.add(this.sunGroup);

    // 7. Animated Cartoon Clouds with Cute Expressive Faces
    const cloudPuffGeom = this.trackGeom(new THREE.SphereGeometry(1, 14, 12));
    const cloudMat = this.trackMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad }));
    const cloudEyeGeom = this.trackGeom(new THREE.SphereGeometry(0.65, 8, 8));
    const cloudSmileGeom = this.trackGeom(new THREE.TorusGeometry(1.4, 0.32, 6, 12, Math.PI));
    const cloudCount = quality === 'low' ? 6 : 10;
    for (let i = 0; i < cloudCount; i++) {
      const cGroup = new THREE.Group();
      const ang = (i / cloudCount) * Math.PI * 2 + 0.3;
      const dist = 72 + (i % 3) * 44;
      const cy = 44 + (i % 4) * 24;
      const basePos = new THREE.Vector3(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
      cGroup.position.copy(basePos);

      // Composite 5-puff cartoon cloud silhouette
      const puffs: [number, number, number, number][] = [
        [0, 1.2, 0, 5.4],
        [-4.6, -0.3, 0.4, 4.1],
        [4.8, -0.2, 0.3, 4.3],
        [-2.2, 2.4, -0.6, 3.8],
        [2.5, 2.2, -0.4, 3.6],
      ];
      puffs.forEach(([px, py, pz, pr]) => {
        const p = addToonOutlinedMesh(cGroup, cloudPuffGeom, cloudMat, 1.07, [px, py, pz]);
        p.scale.set(pr, pr * 0.82, pr * 0.85);
      });

      // Cute eyes & smile on cloud front
      const pL = new THREE.Mesh(cloudEyeGeom, blackMat);
      pL.position.set(-1.6, 1.1, 4.5);
      const pR = new THREE.Mesh(cloudEyeGeom, blackMat);
      pR.position.set(1.6, 1.1, 4.5);
      const cSmile = new THREE.Mesh(cloudSmileGeom, blackMat);
      cSmile.position.set(0, 0.1, 4.5);
      cSmile.rotation.z = Math.PI;
      cGroup.add(pL, pR, cSmile);

      const scale = 1.1 + (i % 3) * 0.45;
      cGroup.scale.setScalar(scale);
      this.envGroup.add(cGroup);
      this.clouds.push({
        group: cGroup,
        basePos,
        speed: 0.45 + (i % 4) * 0.18,
        phase: i * 1.17,
        pupils: [pL, pR],
        eyelids: [],
      });
    }

    // 8. Dancing Cartoon Trees (composite curved trunk + triple-puff foliage crown + outlines)
    const trunkGeom = this.trackGeom(new THREE.CylinderGeometry(0.45, 0.85, 4.8, 8));
    const trunkMat = this.trackMat(new THREE.MeshToonMaterial({ color: 0xa16207, gradientMap: toonGrad }));
    const foliageGeom = this.trackGeom(new THREE.SphereGeometry(2.3, 12, 10));
    const foliageColors = [0x15803d, 0x22c55e, 0x10b981, 0x84cc16];
    const foliageMats = foliageColors.map((c) =>
      this.trackMat(new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad })),
    );
    const treeCount = quality === 'low' ? 12 : 20;
    for (let i = 0; i < treeCount; i++) {
      const tGroup = new THREE.Group();
      const ang = (i / treeCount) * Math.PI * 2;
      const dist = 24 + (i % 4) * 18;
      // Keep direct center kick corridor uncluttered
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist + (Math.abs(Math.sin(ang)) < 0.28 ? 16 : 0);
      tGroup.position.set(tx, 0, tz);

      const fMat = foliageMats[i % foliageMats.length];
      addToonOutlinedMesh(tGroup, trunkGeom, trunkMat, 1.09, [0, 2.3, 0]);
      addToonOutlinedMesh(tGroup, foliageGeom, fMat, 1.07, [0, 5.4, 0]);
      const p1 = addToonOutlinedMesh(tGroup, foliageGeom, fMat, 1.07, [-1.5, 4.6, 0.5]);
      p1.scale.setScalar(0.75);
      const p2 = addToonOutlinedMesh(tGroup, foliageGeom, fMat, 1.07, [1.5, 4.7, -0.4]);
      p2.scale.setScalar(0.78);

      const baseScale = 0.88 + (i % 3) * 0.28;
      tGroup.scale.setScalar(baseScale);
      this.envGroup.add(tGroup);
      this.trees.push({ group: tGroup, phase: i * 0.85, baseScale });
    }

    // 9. Dancing Colorful Cartoon Flowers
    const stemGeom = this.trackGeom(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6));
    const stemMat = this.trackMat(new THREE.MeshToonMaterial({ color: 0x15803d, gradientMap: toonGrad }));
    const petalGeom = this.trackGeom(new THREE.SphereGeometry(0.32, 8, 8));
    const centerGeom = this.trackGeom(new THREE.SphereGeometry(0.28, 8, 8));
    const flowerCenterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const petalMats = [0xf43f5e, 0xf97316, 0xec4899, 0x38bdf8, 0xc084fc].map((c) =>
      this.trackMat(new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad })),
    );
    const flowerCount = quality === 'low' ? 16 : 30;
    for (let i = 0; i < flowerCount; i++) {
      const fGroup = new THREE.Group();
      const ang = (i / flowerCount) * Math.PI * 2 + 0.2;
      const dist = 9.5 + (i % 5) * 6.2;
      const fx = Math.cos(ang) * dist;
      const fz = Math.sin(ang) * dist;
      // Avoid standing right on top of fighters
      if (Math.hypot(fx - this.defenderOrigin.x, fz) < 3.4) continue;
      fGroup.position.set(fx, 0, fz);

      const stem = new THREE.Mesh(stemGeom, stemMat);
      stem.position.y = 0.6;
      fGroup.add(stem);

      const head = new THREE.Group();
      head.position.y = 1.22;
      const pMat = petalMats[i % petalMats.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(petalGeom, pMat);
        pet.position.set(Math.cos(pa) * 0.36, Math.sin(pa) * 0.36, 0);
        pet.scale.set(1, 1, 0.45);
        head.add(pet);
      }
      const ctr = new THREE.Mesh(centerGeom, flowerCenterMat);
      ctr.position.z = 0.1;
      head.add(ctr);
      fGroup.add(head);

      this.envGroup.add(fGroup);
      this.flowers.push({ group: fGroup, phase: i * 0.72 });
    }

    // 10. Giant Dark Cartoon Shadow covering tiny opponent during Scene 3–4
    const shadowGeom = this.trackGeom(new THREE.CircleGeometry(1, 28));
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x052e16,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    this.giantShadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
    this.giantShadowMesh.rotation.x = -Math.PI / 2;
    this.giantShadowMesh.position.set(this.defenderOrigin.x, 0.08, 0);
    this.giantShadowMesh.scale.setScalar(0.01);
    this.giantShadowMesh.visible = false;
    this.envGroup.add(this.giantShadowMesh);

    // 11. Cartoon Impact Shockwave Ring (Scene 4)
    const ringGeom = this.trackGeom(new THREE.TorusGeometry(1.0, 0.24, 10, 28));
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }),
    );
    this.kickShockwaveRing = new THREE.Mesh(ringGeom, ringMat);
    this.kickShockwaveRing.visible = false;
    this.envGroup.add(this.kickShockwaveRing);

    // 12. 3D Gleaming 4-Point Sky Twinkle Star ("TLIM!" in Scene 5)
    this.skyTwinkleStar = new THREE.Group();
    this.skyTwinkleStar.position.copy(this.skyVanishPoint);
    const tlimGeom = this.trackGeom(createStarShapeGeometry(4, 9.5, 2.2, 1.4));
    const tlimMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const tlimCore = new THREE.Mesh(tlimGeom, tlimMat);
    const tlimGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.6 }),
    );
    const tlimGlow = new THREE.Mesh(tlimGeom, tlimGlowMat);
    tlimGlow.scale.setScalar(1.42);
    tlimGlow.rotation.z = Math.PI / 4;
    this.skyTwinkleStar.add(tlimCore, tlimGlow);
    this.skyTwinkleStar.visible = false;
    this.envGroup.add(this.skyTwinkleStar);

    // 13. Pooled 3D Colorful Cartoon Impact Stars (Scene 4 burst)
    const star5Geom = this.trackGeom(createStarShapeGeometry(5, 0.72, 0.34, 0.24));
    const starPalette = [0xfef08a, 0x38bdf8, 0xf43f5e, 0xa3e635, 0xf97316, 0xe879f9];
    const starMats = starPalette.map((c) => this.trackMat(new THREE.MeshBasicMaterial({ color: c })));
    const starCount = quality === 'low' ? 16 : 28;
    for (let i = 0; i < starCount; i++) {
      const m = new THREE.Mesh(star5Geom, starMats[i % starMats.length]);
      const out = new THREE.Mesh(star5Geom, outlineMat);
      out.scale.setScalar(1.16);
      m.add(out);
      m.visible = false;
      this.envGroup.add(m);
      this.flyingStars.push({
        mesh: m,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        scale: 1,
        life: 0,
        maxLife: 1.5,
      });
    }

    // 14. Pooled 3D Spiral Smoke Trail Puffs (Scene 5 sky launch)
    const smokeGeom = this.trackGeom(new THREE.SphereGeometry(1, 10, 8));
    const smokeMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad, transparent: true, opacity: 0.9 }),
    );
    const smokeCount = quality === 'low' ? 28 : 48;
    for (let i = 0; i < smokeCount; i++) {
      const m = new THREE.Mesh(smokeGeom, smokeMat);
      m.visible = false;
      this.envGroup.add(m);
      this.smokePuffs.push({
        mesh: m,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        life: 0,
        maxLife: 1.2,
      });
    }

    // 15. Temporary Character Comic Expression Overlays (cleanly removed on dispose!)
    const winkTex = this.trackTex(createCartoonWinkBadgeTexture());
    const winkGeom = this.trackGeom(new THREE.PlaneGeometry(0.55, 0.55));
    const winkMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: winkTex, transparent: true, depthTest: false, side: THREE.DoubleSide }),
    );
    this.lukeWinkStar = new THREE.Mesh(winkGeom, winkMat);
    this.lukeWinkStar.visible = false;
    this.scene.add(this.lukeWinkStar);

    const snapGeom = this.trackGeom(createStarShapeGeometry(6, 0.45, 0.16, 0.08));
    const snapMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }));
    this.lukeSnapBurst = new THREE.Mesh(snapGeom, snapMat);
    this.lukeSnapBurst.visible = false;
    this.scene.add(this.lukeSnapBurst);

    const qTex = this.trackTex(createQuestionMarkTexture());
    const qGeom = this.trackGeom(new THREE.PlaneGeometry(0.9, 0.9));
    const qMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: qTex, transparent: true, side: THREE.DoubleSide }),
    );
    this.defenderQuestionMark = new THREE.Mesh(qGeom, qMat);
    this.defenderQuestionMark.visible = false;
    this.envGroup.add(this.defenderQuestionMark);

    const popTex = this.trackTex(createPopEyesTexture());
    const popGeom = this.trackGeom(new THREE.PlaneGeometry(0.68, 0.34));
    const popMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: popTex, transparent: true, depthTest: false, side: THREE.DoubleSide }),
    );
    this.defenderPopEyes = new THREE.Mesh(popGeom, popMat);
    this.defenderPopEyes.visible = false;
    this.envGroup.add(this.defenderPopEyes);

    // Cartoon running-in-place dust puffs under opponent (Scene 4)
    const dustMat = this.trackMat(
      new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap: toonGrad }),
    );
    for (let i = 0; i < 6; i++) {
      const dm = addToonOutlinedMesh(this.treadmillDustGroup, smokeGeom, dustMat, 1.09);
      dm.scale.setScalar(0.35);
      this.treadmillPuffs.push(dm);
    }
    this.treadmillDustGroup.visible = false;
    this.envGroup.add(this.treadmillDustGroup);

    // Position fighters cleanly at stage start
    this.attacker.root.position.copy(this.lukeOrigin);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderOrigin);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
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

  private activateCartoonDimension(): void {
    if (this.cartoonDimensionActive) return;
    this.cartoonDimensionActive = true;

    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = new THREE.Color(0x38bdf8);
    this.scene.fog = new THREE.Fog(0xbae6fd, 210, 560);

    // Hide standard arena contact shadows (replaced by our cartoon shadow)
    this.attacker.contactShadow.visible = false;
    this.defender.contactShadow.visible = false;

    // Temporarily cartoonize BOTH real character models (Luke + current Opponent)
    const outlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide }),
    );
    const applyCartoonStyle = (rig: ArticulatedCharacterRig) => {
      // 1. Boost cel-pop saturation & clean flat lighting on original materials (preserving white hair & white clothes!)
      for (const mat of rig.bodyMaterials) {
        if (!this.savedMaterialProps.has(mat)) {
          this.savedMaterialProps.set(mat, {
            color: mat.color.clone(),
            roughness: mat.roughness,
            metalness: mat.metalness,
            emissive: mat.emissive.clone(),
            emissiveIntensity: mat.emissiveIntensity,
          });
        }
        const hsl = { h: 0, s: 0, l: 0 };
        mat.color.getHSL(hsl);
        // Preserve bright white tones cleanly while popping saturated colors
        if (hsl.s > 0.08) {
          mat.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.28 + 0.06), Math.min(0.92, hsl.l * 1.06));
        }
        mat.roughness = 0.88;
        mat.metalness = 0.0;
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity = 0.16;
      }

      // 2. Attach crisp black ink inverted-hull outlines to opaque body meshes
      const meshesToOutline: THREE.Mesh[] = [];
      rig.root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const m = obj as THREE.Mesh;
        if (
          m === rig.auraRing ||
          m === rig.shieldDome ||
          m === rig.contactShadow ||
          m.userData.__lukeCartoonOutline
        ) {
          return;
        }
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || (mat as THREE.Material).transparent) return;
        meshesToOutline.push(m);
      });

      for (const m of meshesToOutline) {
        const out = new THREE.Mesh(m.geometry, outlineMat);
        out.scale.setScalar(1.065);
        out.userData.__lukeCartoonOutline = true;
        out.castShadow = false;
        out.receiveShadow = false;
        m.add(out);
        this.attachedOutlines.push({ parent: m, mesh: out });
      }
    };

    applyCartoonStyle(this.attacker);
    applyCartoonStyle(this.defender);
  }

  private resetRigJoints(rig: ArticulatedCharacterRig): void {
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

  private spawnImpactStars(origin: THREE.Vector3): void {
    for (let i = 0; i < this.flyingStars.length; i++) {
      const s = this.flyingStars[i];
      const theta = (i / this.flyingStars.length) * Math.PI * 2 + (i % 3) * 0.2;
      const elev = 0.25 + ((i * 37) % 100) / 115;
      const spd = 16 + (i % 5) * 6.5;
      s.active = true;
      s.pos.copy(origin);
      s.vel.set(Math.cos(theta) * spd, Math.sin(elev * Math.PI * 0.5) * spd + 5, Math.sin(theta) * spd);
      s.rotSpeed.set((i % 2 ? 1 : -1) * 8, 9, (i % 3 ? -1 : 1) * 10);
      s.scale = 0.8 + (i % 4) * 0.42;
      s.life = 0;
      s.maxLife = 1.65 + (i % 3) * 0.35;
      s.mesh.position.copy(origin);
      s.mesh.scale.setScalar(s.scale);
      s.mesh.visible = true;
    }
  }

  private spawnSmokePuff(pos: THREE.Vector3, spiralPhase: number, size: number): void {
    for (const p of this.smokePuffs) {
      if (!p.active) {
        p.active = true;
        const r = 1.1 + size * 0.35;
        p.pos.set(
          pos.x + Math.cos(spiralPhase) * r,
          pos.y + Math.sin(spiralPhase) * r,
          pos.z + Math.sin(spiralPhase * 0.7) * r,
        );
        p.vel.set(Math.cos(spiralPhase) * 2.2, 1.4, Math.sin(spiralPhase) * 2.2);
        p.scale = size;
        p.life = 0;
        p.maxLife = 1.35;
        p.mesh.position.copy(p.pos);
        p.mesh.scale.setScalar(size);
        p.mesh.visible = true;
        return;
      }
    }
  }

  private setCameraInstantOrSmooth(pos: THREE.Vector3, look: THREE.Vector3, fov: number, lambda: number, dt: number): void {
    if (!this.camInitialized || lambda <= 0) {
      this.camera.position.copy(pos);
      _vCamLook.copy(look);
      this.camera.fov = fov;
      this.camInitialized = true;
    } else {
      this.camera.position.x = damp(this.camera.position.x, pos.x, lambda, dt);
      this.camera.position.y = damp(this.camera.position.y, pos.y, lambda, dt);
      this.camera.position.z = damp(this.camera.position.z, pos.z, lambda, dt);
      _vCamLook.x = damp(_vCamLook.x, look.x, lambda, dt);
      _vCamLook.y = damp(_vCamLook.y, look.y, lambda, dt);
      _vCamLook.z = damp(_vCamLook.z, look.z, lambda, dt);
      this.camera.fov = damp(this.camera.fov, fov, lambda, dt);
    }
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_vCamLook);
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(30, elapsed));

    // Reset per-frame HUD transients smoothly
    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 8, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0;
    this.hudEffects.fadeBlackAlpha = 0;
    this.hudEffects.cartoonPaintWarpAlpha = 0;
    this.hudEffects.cartoonTitleAlpha = 0;
    this.hudEffects.cartoonRadialBgAlpha = 0;
    this.hudEffects.cartoonPowAlpha = 0;
    this.hudEffects.cartoonTlimAlpha = 0;
    this.hudEffects.cartoonIrisProgress = 0;
    this.hudEffects.cartoonEndCardAlpha = 0;

    // Default prop visibilities (toggled per scene)
    this.lukeWinkStar.visible = false;
    this.lukeSnapBurst.visible = false;
    this.defenderQuestionMark.visible = false;
    this.defenderPopEyes.visible = false;
    this.treadmillDustGroup.visible = false;

    // Animate the living 3D Cartoon Dimension whenever visible
    if (this.cartoonDimensionActive) {
      this.updateCartoonWorld(t, dt);
    }

    // Dispatch exact 6-scene choreography (0–30s)
    if (t < 5.0) {
      this.updateScene1Wish(t, dt);
    } else if (t < 9.0) {
      this.updateScene2WelcomeCartoon(t, dt);
    } else if (t < 15.0) {
      this.updateScene3GiantTransformation(t, dt);
    } else if (t < 21.0) {
      this.updateScene4ProtagonistKick(t, dt);
    } else if (t < 26.0) {
      this.updateScene5SkyLaunch(t, dt);
    } else {
      this.updateScene6EpisodeEnd(t, dt);
    }

    // Update active 3D star & smoke particles
    this.updateParticles(dt);
  }

  private updateCartoonWorld(t: number, dt: number): void {
    // Rotating smiling sun rays + joyful bounce
    this.sunRaysGroup.rotation.z = t * 0.55;
    this.sunGroup.position.y = 152 + Math.sin(t * 2.2) * 2.5;
    this.sunGroup.lookAt(this.camera.position);

    // Sun pupils track the soaring opponent during Scene 5!
    if (t >= 21.0 && t < 26.0) {
      const defPos = this.defender.root.position;
      const dx = THREE.MathUtils.clamp((defPos.x - this.sunGroup.position.x) * 0.015, -1.7, 1.7);
      const dy = THREE.MathUtils.clamp((defPos.y - this.sunGroup.position.y) * 0.015, -1.7, 1.7);
      this.sunLeftPupil.position.set(-7.2 + dx, 4.5 + dy, 22.1);
      this.sunRightPupil.position.set(7.2 + dx, 4.5 + dy, 22.1);
    } else {
      const lookSway = Math.sin(t * 1.4) * 0.85;
      this.sunLeftPupil.position.set(-7.2 + lookSway, 4.5, 22.1);
      this.sunRightPupil.position.set(7.2 + lookSway, 4.5, 22.1);
    }

    // Floating smiling clouds
    for (const c of this.clouds) {
      c.group.position.x = c.basePos.x + Math.sin(t * c.speed + c.phase) * 7.5;
      c.group.position.y = c.basePos.y + Math.cos(t * c.speed * 1.4 + c.phase) * 2.2;
      c.group.lookAt(this.camera.position.x, c.group.position.y, this.camera.position.z);
    }

    // Dancing cartoon trees bouncing in rhythm with the upbeat cartoon beat!
    const beat = Math.sin(t * 6.8);
    for (const tr of this.trees) {
      const localBeat = Math.sin(t * 6.8 + tr.phase);
      tr.group.rotation.z = localBeat * 0.085;
      const sq = 1 + localBeat * 0.065;
      tr.group.scale.set(tr.baseScale / Math.sqrt(sq), tr.baseScale * sq, tr.baseScale / Math.sqrt(sq));
    }

    // Bobbing happy flowers
    for (const fl of this.flowers) {
      const fb = Math.sin(t * 7.2 + fl.phase);
      fl.group.rotation.z = fb * 0.22;
      fl.group.rotation.x = Math.cos(t * 5.2 + fl.phase) * 0.12;
      fl.group.scale.y = 1 + Math.abs(beat) * 0.1;
    }

    // Expanding shockwave ring animation
    if (this.kickShockwaveRing.visible) {
      this.kickShockwaveRing.scale.addScalar(dt * 28);
      const rMat = this.kickShockwaveRing.material as THREE.MeshBasicMaterial;
      rMat.opacity = Math.max(0, rMat.opacity - dt * 1.35);
      if (rMat.opacity <= 0.01) this.kickShockwaveRing.visible = false;
    }
  }

  /**
   * CENA 1 — O DESEJO (0–5s)
   * Slow zoom to Luke's confident smiling face -> raises right hand -> finger snap -> paint/ink warp to Cartoon Dimension!
   */
  private updateScene1Wish(t: number, dt: number): void {
    this.resetRigJoints(this.attacker);
    this.resetRigJoints(this.defender);

    this.attacker.root.scale.setScalar(1);
    this.defender.root.scale.setScalar(1);
    this.attacker.root.position.copy(this.lukeOrigin);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderOrigin);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    // Luke raises right arm confidently ready to snap his fingers
    const raiseP = smoothstep(0.4, 2.2, t);
    this.attacker.rightShoulder.rotation.set(-1.55 * raiseP, 0.22 * raiseP, -0.25 * raiseP);
    this.attacker.rightElbow.rotation.set(-0.65 * raiseP, 0, 0);
    this.attacker.leftShoulder.rotation.set(0.18, 0, 0.24);
    this.attacker.head.rotation.set(-0.04, -0.12 * raiseP, 0.05 * Math.sin(t * 1.8));

    // Defender watches cautiously
    this.defender.leftShoulder.rotation.set(-0.55, 0, 0.35);
    this.defender.rightShoulder.rotation.set(-0.55, 0, -0.35);

    // Finger snap beat at 3.45s!
    if (t >= 3.45) {
      if (!this.snap1Played) {
        this.snap1Played = true;
        this.audio.playFingerSnap();
        this.hudEffects.flashAlpha = 0.72;
      }
      // Snappy wrist flick
      const flick = smoothstep(3.45, 3.65, t);
      this.attacker.rightElbow.rotation.set(-0.65 - flick * 0.45, 0, flick * 0.35);
      this.attacker.rightHand.getWorldPosition(_vA);
      this.lukeSnapBurst.position.copy(_vA);
      this.lukeSnapBurst.visible = t < 4.35;
      const bScale = 0.3 + easeOutBack(clamp01((t - 3.45) * 3.5)) * 1.35;
      this.lukeSnapBurst.scale.setScalar(bScale);
      this.lukeSnapBurst.rotation.z = (t - 3.45) * 9;
    }

    // Paint-drip / ink-line reality warp transition (3.65–5.0s)
    if (t >= 3.65) {
      if (!this.warpPlayed) {
        this.warpPlayed = true;
        this.audio.playRealityWarp();
      }
      const wp = clamp01((t - 3.65) / 1.35);
      this.hudEffects.cartoonPaintWarpProgress = wp;
      this.hudEffects.cartoonPaintWarpAlpha = Math.sin(wp * Math.PI);
    }

    // Swap completely into the exclusive 3D Cartoon Dimension at peak warp (4.35s)
    if (t >= 4.35 && !this.cartoonDimensionActive) {
      this.activateCartoonDimension();
      this.hudEffects.flashAlpha = 0.85;
    }

    // Camera: smooth dramatic zoom onto Luke's face and raised snapping hand
    const zoomP = smoothstep(0.0, 3.3, t);
    _vCamPos.set(
      this.lukeOrigin.x + THREE.MathUtils.lerp(4.4, 2.05, zoomP),
      THREE.MathUtils.lerp(1.55, 1.56, zoomP),
      THREE.MathUtils.lerp(3.2, 1.48, zoomP),
    );
    _vA.set(this.lukeOrigin.x + 0.15, 1.48, 0.05);
    this.setCameraInstantOrSmooth(_vCamPos, _vA, THREE.MathUtils.lerp(46, 33, zoomP), t < 0.2 ? 0 : 7, dt);
  }

  /**
   * CENA 2 — BEM-VINDO AO MEU DESENHO (5–9s)
   * Panoramic showcase of Cartoon Dimension + animated title + confused opponent + Luke winks at camera!
   */
  private updateScene2WelcomeCartoon(t: number, dt: number): void {
    if (!this.cartoonDimensionActive) this.activateCartoonDimension();
    if (!this.musicStarted) {
      this.musicStarted = true;
      this.audio.startCartoonMusic();
    }

    this.resetRigJoints(this.attacker);
    this.resetRigJoints(this.defender);
    this.attacker.root.scale.setScalar(1);
    this.defender.root.scale.setScalar(1);
    this.attacker.root.position.copy(this.lukeOrigin);
    this.defender.root.position.copy(this.defenderOrigin);

    // Animated elastic title: "LUKE — O PROTAGONISTA ABSOLUTO" (5.2–8.5s)
    if (t >= 5.15 && t <= 8.55) {
      const p = clamp01((t - 5.15) / 0.55);
      const fadeOut = 1 - smoothstep(8.05, 8.55, t);
      this.hudEffects.cartoonTitleProgress = easeOutElastic(p);
      this.hudEffects.cartoonTitleAlpha = clamp01(p * 2) * fadeOut;
    }

    // Opponent looks around completely baffled with floating "?!" cartoon icon!
    const lookCycle = Math.sin((t - 5.0) * 5.2);
    this.defender.root.rotation.set(0, -Math.PI / 2 + lookCycle * 0.45, 0);
    this.defender.head.rotation.set(-0.22, lookCycle * 0.65, 0.14 * lookCycle);
    this.defender.leftShoulder.rotation.set(-0.4, 0, 0.85);
    this.defender.rightShoulder.rotation.set(-0.4, 0, -0.85);
    this.defender.pelvis.position.y = this.defender.basePelvisY + Math.abs(Math.sin(t * 7)) * 0.08;

    this.defenderQuestionMark.visible = true;
    this.defenderQuestionMark.position.set(
      this.defenderOrigin.x,
      this.defenderBaseHeight + 0.85 + Math.sin(t * 9) * 0.12,
      0,
    );
    this.defenderQuestionMark.lookAt(this.camera.position);

    // Luke bounces happily in cartoon squash-and-stretch, then turns to camera and WINKS (7.3–9.0s)!
    const bounce = Math.sin(t * 9.5);
    this.attacker.root.scale.set(1 - bounce * 0.05, 1 + bounce * 0.07, 1 - bounce * 0.05);

    if (t < 7.25) {
      // Wide panoramic crane shot showing the sky, smiling sun, clouds, hills, trees, flowers, and both fighters!
      this.attacker.root.rotation.set(0, Math.PI / 2, 0);
      this.attacker.leftShoulder.rotation.set(0, 0, 0.45);
      this.attacker.rightShoulder.rotation.set(0, 0, -0.45);
      const panP = smoothstep(5.0, 7.25, t);
      const ang = THREE.MathUtils.lerp(-0.95, 0.48, panP);
      _vCamPos.set(Math.sin(ang) * 20, THREE.MathUtils.lerp(9.5, 4.4, panP), Math.cos(ang) * 18);
      _vA.set(0, 3.0 - panP * 1.2, 0);
      this.setCameraInstantOrSmooth(_vCamPos, _vA, 54, t < 5.15 ? 0 : 6, dt);
    } else {
      // Luke breaks the 4th wall, faces camera directly, puts hands on hips & winks!
      if (!this.winkPlayed) {
        this.winkPlayed = true;
        this.audio.playWinkDing();
      }
      this.attacker.root.rotation.set(0, 0.18, 0);
      this.attacker.head.rotation.set(-0.04, 0.06, -0.12);
      this.attacker.rightShoulder.rotation.set(-1.35, 0.1, -0.65);
      this.attacker.rightElbow.rotation.set(-1.1, 0, 0); // cheerful peace/thumbs-up pose!
      this.attacker.leftShoulder.rotation.set(0.15, 0, 0.65);
      this.attacker.leftElbow.rotation.set(-0.7, 0, 0);

      // Gleaming cartoon wink star next to Luke's eye
      this.attacker.head.getWorldPosition(_vB);
      this.lukeWinkStar.visible = true;
      this.lukeWinkStar.position.set(_vB.x + 0.34, _vB.y + 0.14, _vB.z + 0.32);
      this.lukeWinkStar.lookAt(this.camera.position);
      const wPop = easeOutElastic(clamp01((t - 7.3) * 2.2));
      this.lukeWinkStar.scale.setScalar(wPop * 0.95);
      this.lukeWinkStar.rotation.z = (t - 7.3) * 2.8;

      _vCamPos.set(this.lukeOrigin.x + 0.35, 1.55, 2.35);
      _vA.set(this.lukeOrigin.x, 1.46, 0);
      this.setCameraInstantOrSmooth(_vCamPos, _vA, 34, 9, dt);
    }
  }

  /**
   * CENA 3 — TRANSFORMAÇÃO GIGANTE (9–15s)
   * Luke snaps again -> grows continuously with elastic squash-and-stretch up to 100m!
   * Camera starts near Luke's feet and cranes/tilts up to his giant smiling face.
   * Massive dark shadow covers the terrified tiny opponent with popping cartoon eyes.
   */
  private updateScene3GiantTransformation(t: number, dt: number): void {
    this.resetRigJoints(this.attacker);
    this.resetRigJoints(this.defender);

    // Move Luke slightly back so when he reaches 100m he towers majestically right over the tiny opponent
    const shiftP = smoothstep(9.9, 14.5, t);
    this.attacker.root.position.lerpVectors(this.lukeOrigin, this.giantLukeOrigin, shiftP);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Opponent tries nervously to step back as the shadow grows
    const retreatP = smoothstep(11.2, 14.8, t);
    this.defender.root.position.set(this.defenderOrigin.x + retreatP * 2.8, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.root.scale.setScalar(1);

    // Luke snaps at 9.95s
    if (t < 10.1) {
      const rp = smoothstep(9.0, 9.85, t);
      this.attacker.rightShoulder.rotation.set(-1.45 * rp, 0.15, -0.25);
      this.attacker.rightElbow.rotation.set(-0.55 * rp, 0, 0);
    }
    if (t >= 9.95 && !this.snap2Played) {
      this.snap2Played = true;
      this.audio.playFingerSnap();
      this.hudEffects.flashAlpha = 0.55;
    }

    // Continuous exponential-like cartoon growth: 1.8m -> 3m -> 10m -> 30m -> 60m -> 100m!
    // Scale 1.0 -> 55.5x (1.8m * 55.5 ≈ 100 meters!)
    let targetScale = 1.0;
    if (t >= 10.05) {
      if (!this.growthPlayed) {
        this.growthPlayed = true;
        this.audio.playElasticGrowth();
      }
      const gp = clamp01((t - 10.05) / 4.55);
      // Multi-stage escalating growth curve hitting 3m, 10m, 30m, 60m, 100m
      targetScale = 1.0 + Math.pow(gp, 2.05) * 54.5;

      // Play booming cartoon growth thumps at each milestone
      const stage = Math.floor(gp * 5);
      if (stage > this.thumpStage) {
        this.thumpStage = stage;
        this.audio.playGiantThump(0.75 + stage * 0.12);
      }

      // Juicy elastic squash-and-stretch ripple during growth
      const elasticWave = Math.sin(gp * Math.PI * 10) * 0.12 * (1 - gp * 0.45);
      const sx = targetScale * (1 - elasticWave * 0.7);
      const sy = targetScale * (1 + elasticWave * 1.15);
      const sz = targetScale * (1 - elasticWave * 0.7);
      this.attacker.root.scale.set(sx, sy, sz);
      this.currentScale = targetScale;

      // Confident hands-on-hips giant hero pose
      this.attacker.leftShoulder.rotation.set(0.15, 0, 0.55);
      this.attacker.leftElbow.rotation.set(-0.75, 0, 0);
      this.attacker.rightShoulder.rotation.set(0.15, 0, -0.55);
      this.attacker.rightElbow.rotation.set(-0.75, 0, 0);
      this.attacker.head.rotation.set(0.32 * smoothstep(11.5, 14.5, t), 0, 0); // looks down smiling at tiny opponent
    } else {
      this.attacker.root.scale.setScalar(1);
      this.currentScale = 1;
    }

    // Expanding giant elliptical shadow enveloping the tiny opponent!
    if (t >= 10.2) {
      const shP = smoothstep(10.2, 14.6, t);
      this.giantShadowMesh.visible = true;
      this.giantShadowMesh.position.set(this.defender.root.position.x - 1.5, 0.08, 0);
      this.giantShadowMesh.scale.set(1.5 + shP * 26, 1.2 + shP * 18, 1);
    }

    // Opponent looks way up in cartoon shock with popping eyes + shaky knees!
    const shockP = smoothstep(10.4, 12.2, t);
    this.defender.head.rotation.set(-0.92 * shockP, 0, Math.sin(t * 26) * 0.07 * shockP);
    this.defender.torso.rotation.set(-0.28 * shockP, 0, 0);
    this.defender.leftShoulder.rotation.set(-1.8 * shockP, 0, 0.55 * shockP);
    this.defender.rightShoulder.rotation.set(-1.8 * shockP, 0, -0.55 * shockP);
    this.defender.pelvis.position.x = Math.sin(t * 36) * 0.05 * shockP;

    if (shockP > 0.35) {
      this.defender.head.getWorldPosition(_vB);
      this.defenderPopEyes.visible = true;
      this.defenderPopEyes.position.set(_vB.x - 0.34, _vB.y + 0.06, _vB.z);
      this.defenderPopEyes.lookAt(this.camera.position);
      const popPulse = 1 + Math.sin(t * 22) * 0.14;
      this.defenderPopEyes.scale.set(popPulse * 1.15, popPulse * 1.25, 1);
    }

    // Camera choreography:
    // 9.0–10.8s: mid-shot framing Luke + opponent
    // 10.8–15.0s: dramatic low-to-high crane tilt starting near Luke's colossal sneakers and rising to his 100m smiling face!
    if (t < 10.75) {
      _vCamPos.set(this.attacker.root.position.x + 5.8, 2.2, 7.6);
      _vA.set(this.attacker.root.position.x + 1.8, 1.5, 0);
      this.setCameraInstantOrSmooth(_vCamPos, _vA, 48, 6.5, dt);
    } else {
      const craneP = smoothstep(10.75, 14.9, t);
      const lukeHeight = 1.8 * this.currentScale;
      const camX = this.defender.root.position.x + 10 + craneP * 54;
      const camY = THREE.MathUtils.lerp(1.4, lukeHeight * 0.86, Math.pow(craneP, 1.35));
      const camZ = THREE.MathUtils.lerp(9.5, 68, craneP);
      const lookY = THREE.MathUtils.lerp(1.6, lukeHeight * 0.89, craneP);
      _vCamPos.set(camX, camY, camZ);
      _vA.set(this.attacker.root.position.x + 3.0 * (1 - craneP), lookY, 0);
      this.setCameraInstantOrSmooth(_vCamPos, _vA, THREE.MathUtils.lerp(52, 46, craneP), 5.5, dt);
    }
  }

  /**
   * CENA 4 — O CHUTE DO PROTAGONISTA (15–21s)
   * Giant 100m Luke pulls right leg far back -> extreme close-up on colossal foot + tiny opponent running in place ->
   * "Até o próximo episódio!" -> synchronized massive kick contact + hit-stop slow-mo + yellow/red radial bg + "POW!" +
   * 3D colorful stars + exact 35% Max HP damage applied ONCE!
   */
  private updateScene4ProtagonistKick(t: number, dt: number): void {
    this.resetRigJoints(this.attacker);
    this.resetRigJoints(this.defender);

    const giantScale = 55.5;
    this.currentScale = giantScale;
    this.attacker.root.scale.setScalar(giantScale);
    this.attacker.root.position.copy(this.giantLukeOrigin);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Position opponent right inside the exact sweet-spot of Luke's colossal right sneaker kick arc!
    const contactX = this.giantLukeOrigin.x + 34.0;
    const defMidY = this.defenderBaseHeight * 0.55;

    this.giantShadowMesh.visible = true;
    this.giantShadowMesh.position.set(contactX, 0.08, 0);
    this.giantShadowMesh.scale.set(28, 18, 1);

    if (t >= 15.1 && !this.windupPlayed) {
      this.windupPlayed = true;
      this.audio.playKickWindup();
    }

    // 1. Pre-kick wind-up & close-up on Luke's gigantic foot (15.0 – 19.2s)
    if (t < 19.2) {
      // Opponent runs frantically in place like a classic cartoon treadmill!
      this.defender.root.position.set(contactX, 0, 0);
      this.defender.root.rotation.set(0, Math.PI / 2, 0); // facing away trying to flee!
      this.defender.root.scale.setScalar(1);

      const runCycle = t * 44; // hilarious cartoon blur-speed legs!
      this.defender.leftHip.rotation.x = Math.sin(runCycle) * 1.35;
      this.defender.leftKnee.rotation.x = Math.max(0, -Math.cos(runCycle) * 1.45);
      this.defender.rightHip.rotation.x = -Math.sin(runCycle) * 1.35;
      this.defender.rightKnee.rotation.x = Math.max(0, Math.cos(runCycle) * 1.45);
      this.defender.leftShoulder.rotation.set(-Math.sin(runCycle) * 1.2, 0, 0.55);
      this.defender.rightShoulder.rotation.set(Math.sin(runCycle) * 1.2, 0, -0.55);
      this.defender.torso.rotation.x = 0.36;
      this.defender.head.rotation.set(-0.2, -1.35, 0); // peeking back in horror at the giant foot!
      this.defender.pelvis.position.y = this.defender.basePelvisY + Math.abs(Math.sin(runCycle)) * 0.24;

      // Swirling cartoon dust puffs underneath spinning feet
      this.treadmillDustGroup.visible = true;
      this.treadmillDustGroup.position.set(contactX - 0.3, 0.35, 0);
      this.treadmillPuffs.forEach((p, idx) => {
        const a = t * 14 + idx * 1.05;
        p.position.set(Math.cos(a) * 0.7 - 0.4, Math.abs(Math.sin(a)) * 0.45, Math.sin(a) * 0.65);
        p.scale.setScalar(0.28 + Math.sin(a * 1.5) * 0.14);
      });

      // Giant Luke draws right leg way back, then swings forward explosively at 18.75–19.2s!
      const windP = smoothstep(15.0, 17.6, t);
      const swingP = smoothstep(18.75, 19.2, t);
      const kickHipX = THREE.MathUtils.lerp(1.28 * windP, -0.82, swingP);
      const kickKneeX = THREE.MathUtils.lerp(0.62 * windP, 0.12, swingP);
      this.attacker.rightHip.rotation.set(kickHipX, 0, 0);
      this.attacker.rightKnee.rotation.set(kickKneeX, 0, 0);
      this.attacker.torso.rotation.set(THREE.MathUtils.lerp(-0.28 * windP, 0.22, swingP), 0, 0);
      this.attacker.leftShoulder.rotation.set(-0.6 * windP, 0, 0.9 * windP);
      this.attacker.rightShoulder.rotation.set(0.8 * windP, 0, -0.75 * windP);
      this.attacker.head.rotation.set(0.38, 0, 0);

      // Compute exact giant foot world position so camera frames the colossal foot filling the screen!
      this.attacker.root.updateMatrixWorld(true);
      this.attacker.rightFoot.getWorldPosition(_vA);

      if (t < 15.85) {
        // Wide side shot showing Luke winding up his colossal leg
        _vCamPos.set(contactX + 18, 28, 72);
        _vA.set(this.giantLukeOrigin.x + 12, 34, 0);
        this.setCameraInstantOrSmooth(_vCamPos, _vA, 50, 7, dt);
      } else {
        // Extreme close-up on the GIGANTIC FOOT filling the screen, tiny opponent running frantically in background!
        this.hudEffects.speedLinesAlpha = smoothstep(16.6, 19.1, t) * 0.72;
        _vCamPos.set(
          THREE.MathUtils.lerp(_vA.x + 14, contactX + 7.5, swingP),
          THREE.MathUtils.lerp(Math.max(3.2, _vA.y - 2.0), defMidY + 1.8, swingP),
          THREE.MathUtils.lerp(15.5, 11.2, swingP),
        );
        _vB.set(
          THREE.MathUtils.lerp(contactX - 3.5, contactX, swingP),
          THREE.MathUtils.lerp(defMidY + 2.0, defMidY + 0.5, swingP),
          0,
        );
        this.setCameraInstantOrSmooth(_vCamPos, _vB, THREE.MathUtils.lerp(42, 36, swingP), 9, dt);
      }
      return;
    }

    // 2. MASSIVE COMIC KICK IMPACT + HIT-STOP SLOW-MO (19.2 – 21.0s)!
    if (!this.impactTriggered) {
      this.impactTriggered = true;
      // Apply exact 35% Max HP damage ONCE!
      this.callbacks.onImpactApplyDamage();
      this.audio.setMusicVolume(0.04);
      this.audio.playComicKickImpact();
      this.hudEffects.flashAlpha = 0.95;

      // Launch 3D cartoon stars & shockwave ring right at contact point!
      this.spawnImpactStars(_vA.set(contactX, defMidY + 0.6, 0));
      this.kickShockwaveRing.visible = true;
      this.kickShockwaveRing.position.set(contactX, defMidY + 0.6, 0);
      this.kickShockwaveRing.rotation.set(0, Math.PI / 2, 0);
      this.kickShockwaveRing.scale.setScalar(0.8);
      (this.kickShockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0.96;
    }

    const impElapsed = t - 19.2;
    const hitStopP = clamp01(impElapsed / 0.65);

    // Hold giant foot pressed directly into the elastically squashed opponent during slow-mo hit-stop, then follow-through!
    const followThrough = smoothstep(0.65, 1.8, impElapsed);
    this.attacker.rightHip.rotation.set(-0.82 - followThrough * 0.58, 0, 0);
    this.attacker.rightKnee.rotation.set(0.12, 0, 0);
    this.attacker.torso.rotation.set(0.24 - followThrough * 0.3, 0, 0);

    // Synchronize exact giant foot world contact point to opponent position!
    this.attacker.root.updateMatrixWorld(true);
    this.attacker.rightFoot.getWorldPosition(_vA);

    if (impElapsed < 0.72) {
      // Hilarious cartoon elastic squash right against Luke's giant sneaker (zero blood!)
      this.defender.root.position.set(_vA.x + 4.4, Math.max(defMidY, _vA.y), 0);
      this.defender.root.rotation.set(0, -Math.PI / 2, -0.35);
      this.defender.root.scale.set(0.45, 1.55, 1.38);
      this.defender.head.rotation.set(-0.4, 0, 0.35);
      this.defender.leftShoulder.rotation.set(-2.2, 0, 0.8);
      this.defender.rightShoulder.rotation.set(-2.2, 0, -0.8);
    } else {
      // Opponent pops off the giant sneaker beginning their diagonal flight!
      const popP = clamp01((impElapsed - 0.72) / 1.08);
      this.defender.root.position.set(
        _vA.x + 4.4 + popP * 32,
        Math.max(defMidY, _vA.y) + popP * 24,
        -popP * 10,
      );
      this.defender.root.scale.set(1.35 - popP * 0.35, 0.78 + popP * 0.22, 1.0);
      this.defender.root.rotation.set(popP * 7, -Math.PI / 2 + popP * 9, popP * 6);
    }

    // Yellow-and-red comic radial lines + giant "POW!" burst overlay
    const powFade = 1 - smoothstep(1.15, 1.75, impElapsed);
    this.hudEffects.cartoonRadialBgAlpha = clamp01(impElapsed * 8) * powFade;
    this.hudEffects.cartoonPowAlpha = clamp01(impElapsed * 9) * powFade;
    this.hudEffects.cartoonPowScale = 0.5 + easeOutBack(clamp01(impElapsed * 4.5)) * 0.72;
    this.hudEffects.speedLinesAlpha = 0.85 * powFade;

    // Dramatic lateral impact close-up camera with comic shake!
    const shake = (1 - hitStopP) * 0.85;
    _vCamPos.set(
      _vA.x + 6.5 + Math.sin(t * 75) * shake,
      Math.max(2.6, _vA.y + 1.2) + Math.cos(t * 82) * shake,
      14.5 + followThrough * 12,
    );
    _vB.set(_vA.x + 3.2, Math.max(2.0, _vA.y + 0.5), 0);
    this.setCameraInstantOrSmooth(_vCamPos, _vB, 38 + followThrough * 14, 14, dt);
  }

  /**
   * CENA 5 — ARREMESSO PARA O CÉU (21–26s)
   * Opponent rockets diagonally across the sky spinning wildly, piercing cartoon clouds with a 3D spiral smoke trail,
   * shrinking until vanishing at the horizon -> Sun's eyes follow -> bright white 4-point star flashes with "TLIM!" chime!
   */
  private updateScene5SkyLaunch(t: number, dt: number): void {
    if (!this.launchPlayed) {
      this.launchPlayed = true;
      this.audio.setMusicVolume(0.14);
      this.audio.playSkyLaunchWhistle();
    }

    this.giantShadowMesh.visible = false;

    // Keep Giant Luke smiling proudly in the lower corner below
    this.attacker.root.scale.setScalar(55.5);
    this.attacker.root.position.copy(this.giantLukeOrigin);

    const launchP = clamp01((t - 21.0) / 3.35);

    if (t < 24.4) {
      // Parabolic-diagonal rocket trajectory all the way to skyVanishPoint
      const startPos = _vA.set(this.giantLukeOrigin.x + 70, 26, -10);
      this.defender.root.position.lerpVectors(startPos, this.skyVanishPoint, launchP);
      // Add slight cartoon arc
      this.defender.root.position.y += Math.sin(launchP * Math.PI) * 18;

      // Wild cartoony multi-axis spin & shrinking into distance
      this.defender.root.rotation.set(t * 16, t * 21, t * 14);
      const shrinkScale = Math.max(0.06, 1.35 * (1 - launchP * 0.94));
      this.defender.root.scale.setScalar(shrinkScale);
      this.defender.root.visible = true;

      // Emit thick 3D spiral smoke trail behind flying opponent
      this.smokeEmitAccum += dt;
      if (this.smokeEmitAccum >= 0.048) {
        this.smokeEmitAccum = 0;
        this.spawnSmokePuff(this.defender.root.position, t * 14, 1.4 + (1 - launchP) * 1.8);
      }

      // Camera tracks the soaring opponent, then stops looking at the sky vanishing point
      const trackP = smoothstep(21.0, 23.4, t);
      _vCamPos.set(
        THREE.MathUtils.lerp(42, 74, trackP),
        THREE.MathUtils.lerp(24, 52, trackP),
        THREE.MathUtils.lerp(42, 34, trackP),
      );
      _vB.lerpVectors(this.defender.root.position, this.skyVanishPoint, smoothstep(23.1, 24.3, t));
      this.setCameraInstantOrSmooth(_vCamPos, _vB, 50, 7, dt);
      this.hudEffects.speedLinesAlpha = (1 - launchP) * 0.45;
    } else {
      // Opponent vanished past the sky horizon!
      this.defender.root.visible = false;

      // Hold steady sky framing aimed right at the vanishing point (with smiling Sun visible nearby!)
      _vCamPos.set(74, 52, 34);
      this.setCameraInstantOrSmooth(_vCamPos, this.skyVanishPoint, 48, 5, dt);

      // Iconic cartoon 4-point bright star flash + "TLIM!" chime (24.65 – 25.85s)!
      if (t >= 24.65 && t <= 25.92) {
        if (!this.tlimPlayed) {
          this.tlimPlayed = true;
          this.audio.playStarTlim();
        }
        const sp = clamp01((t - 24.65) / 1.15);
        const pulse = Math.sin(sp * Math.PI);
        this.skyTwinkleStar.visible = true;
        this.skyTwinkleStar.lookAt(this.camera.position);
        this.skyTwinkleStar.scale.setScalar(Math.max(0.01, pulse * 1.45));
        this.skyTwinkleStar.rotation.z = sp * Math.PI * 0.9;

        // Project 3D star coordinates to screen % for crisp "TLIM!" HUD callout
        _proj.copy(this.skyVanishPoint).project(this.camera);
        this.hudEffects.cartoonTlimX = THREE.MathUtils.clamp((_proj.x * 0.5 + 0.5) * 100, 20, 80);
        this.hudEffects.cartoonTlimY = THREE.MathUtils.clamp((-_proj.y * 0.5 + 0.5) * 100, 18, 68);
        this.hudEffects.cartoonTlimAlpha = pulse;
      } else {
        this.skyTwinkleStar.visible = false;
      }
    }
  }

  /**
   * CENA 6 — ENCERRAMENTO DO EPISÓDIO (26–30s)
   * Camera returns to Luke -> shrinks rapidly with elastic bounce to normal size -> straightens clothes ->
   * smiles at camera ("O protagonista sempre vence!") -> waves goodbye -> black circular iris-out + "FIM DO EPISÓDIO!"
   */
  private updateScene6EpisodeEnd(t: number, dt: number): void {
    this.skyTwinkleStar.visible = false;
    this.defender.root.visible = false;
    this.giantShadowMesh.visible = false;
    this.resetRigJoints(this.attacker);

    if (!this.shrinkPlayed) {
      this.shrinkPlayed = true;
      this.audio.stopCartoonMusic();
      this.audio.playElasticShrink();
    }

    const s6 = t - 26.0; // 0..4s
    const shrinkP = clamp01(s6 / 0.85);
    const scaleVal =
      shrinkP < 1
        ? THREE.MathUtils.lerp(55.5, 1.0, Math.pow(shrinkP, 0.42))
        : 1.0 + Math.sin((s6 - 0.85) * 18) * 0.08 * Math.exp(-(s6 - 0.85) * 4.5);

    this.attacker.root.position.set(0, 0, 0);
    this.attacker.root.rotation.set(0, 0, 0); // faces directly toward camera!
    this.attacker.root.scale.set(
      scaleVal * (shrinkP < 1 ? 1 : 1 - (scaleVal - 1) * 0.5),
      scaleVal,
      scaleVal * (shrinkP < 1 ? 1 : 1 - (scaleVal - 1) * 0.5),
    );

    if (s6 < 1.55) {
      // Straightening his white jacket proudly
      const brush = Math.sin(s6 * 14) * 0.25;
      this.attacker.leftShoulder.rotation.set(-0.65, 0.3, 0.35 + brush);
      this.attacker.leftElbow.rotation.set(-0.9, 0, 0);
      this.attacker.rightShoulder.rotation.set(-0.65, -0.3, -0.35 - brush);
      this.attacker.rightElbow.rotation.set(-0.9, 0, 0);
      this.attacker.head.rotation.set(-0.04, 0, 0.04);
    } else {
      // Cheerful protagonist wave to the player before the iris closes!
      const wave = Math.sin((s6 - 1.55) * 14);
      this.attacker.rightShoulder.rotation.set(-2.65, 0, -0.32 + wave * 0.26);
      this.attacker.rightElbow.rotation.set(-0.45, 0, wave * 0.22);
      this.attacker.leftShoulder.rotation.set(0.15, 0, 0.55);
      this.attacker.leftElbow.rotation.set(-0.65, 0, 0);
      this.attacker.head.rotation.set(-0.04, 0, -0.08 + wave * 0.05);

      // Little twinkle star beside Luke as he waves
      this.attacker.head.getWorldPosition(_vB);
      this.lukeWinkStar.visible = s6 < 3.45;
      this.lukeWinkStar.position.set(_vB.x + 0.42, _vB.y + 0.18, _vB.z + 0.24);
      this.lukeWinkStar.lookAt(this.camera.position);
      this.lukeWinkStar.scale.setScalar(0.85);
      this.lukeWinkStar.rotation.z = s6 * 3;
    }

    // Camera settles cleanly right in front of Luke for the iconic cartoon iris-out!
    const camY = THREE.MathUtils.lerp(4.0, 1.38, smoothstep(0.0, 0.9, s6));
    const camZ = THREE.MathUtils.lerp(12.0, 3.15, smoothstep(0.0, 0.9, s6));
    _vCamPos.set(0, camY, camZ);
    _vA.set(0, 1.28, 0);
    this.setCameraInstantOrSmooth(_vCamPos, _vA, 40, s6 < 0.12 ? 0 : 8, dt);

    // Classic black circular IRIS-OUT closing around Luke (27.65 – 29.95s) + "FIM DO EPISÓDIO!"
    if (t >= 27.65) {
      if (!this.endCadencePlayed) {
        this.endCadencePlayed = true;
        this.audio.playEpisodeEndCadence();
      }
      const ip = clamp01((t - 27.65) / 2.15);
      // Pause playfully at 68% closed while Luke waves, then snap shut!
      let iris = 0;
      if (ip < 0.42) {
        iris = smoothstep(0, 0.42, ip) * 0.68;
      } else if (ip < 0.72) {
        iris = 0.68;
      } else {
        iris = 0.68 + smoothstep(0.72, 1.0, ip) * 0.32;
      }
      this.hudEffects.cartoonIrisProgress = iris;
      this.hudEffects.cartoonEndCardAlpha = smoothstep(28.0, 28.5, t);
    }
  }

  private updateParticles(dt: number): void {
    // Update 3D flying cartoon stars
    for (const s of this.flyingStars) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vel.y -= 18 * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      s.mesh.rotation.x += s.rotSpeed.x * dt;
      s.mesh.rotation.y += s.rotSpeed.y * dt;
      s.mesh.rotation.z += s.rotSpeed.z * dt;
      const fade = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(Math.max(0.01, s.scale * fade));
    }

    // Update 3D spiral smoke puffs
    for (const p of this.smokePuffs) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const frac = p.life / p.maxLife;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      const curScale = p.scale * (0.7 + frac * 1.45) * (1 - frac);
      p.mesh.scale.setScalar(Math.max(0.01, curScale));
    }
  }

  public dispose(): void {
    // 1. Stop and release exclusive cartoon audio cleanly
    this.audio.dispose();

    // 2. Restore original arena, sky, fog, and camera parameters immediately
    this.callbacks.setOriginalArenaVisible?.(true);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.camera.far = this.savedCameraFar;
    this.camera.fov = this.savedCameraFov;
    this.camera.updateProjectionMatrix();

    // 3. Restore BOTH fighters' original scales, visibility, contact shadows, and materials 100% cleanly!
    this.attacker.root.scale.copy(this.savedAttackerScale);
    this.defender.root.scale.copy(this.savedDefenderScale);
    this.attacker.root.visible = true;
    this.defender.root.visible = true;
    this.attacker.contactShadow.visible = this.savedAttackerContactVis;
    this.defender.contactShadow.visible = this.savedDefenderContactVis;

    for (const [mat, saved] of this.savedMaterialProps.entries()) {
      mat.color.copy(saved.color);
      mat.roughness = saved.roughness;
      mat.metalness = saved.metalness;
      mat.emissive.copy(saved.emissive);
      mat.emissiveIntensity = saved.emissiveIntensity;
    }
    this.savedMaterialProps.clear();

    // 4. Detach all temporary black ink outline meshes from both fighter rigs
    for (const item of this.attachedOutlines) {
      item.parent.remove(item.mesh);
    }
    this.attachedOutlines.length = 0;

    // 5. Remove temporary scene-level props & exclusive Cartoon Dimension stage
    this.scene.remove(this.lukeWinkStar);
    this.scene.remove(this.lukeSnapBurst);
    this.scene.remove(this.envGroup);

    // 6. Dispose every tracked GPU geometry, material, and texture (zero leaks!)
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const tex of this.textures) tex.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
