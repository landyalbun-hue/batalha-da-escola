import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';

export interface VxCinematicHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
}

export interface VxCinematicCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

interface EmberParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface RainDrop {
  pos: THREE.Vector3;
  speed: number;
  orbitAngle: number;
  orbitRadius: number;
}

interface SteamPuff {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface RockDebris {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  scale: number;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colSkyFire = new THREE.Color(0x6b1d14);
const _colSkyStorm = new THREE.Color(0x132238);
const _colSkyWind = new THREE.Color(0x9bd7f5);
const _colFogFire = new THREE.Color(0x7c2d12);
const _colFogStorm = new THREE.Color(0x1e293b);
const _colFogWind = new THREE.Color(0xc7e8fa);

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(0.0001, e1 - e0));
  return t * t * (3 - 2 * t);
}

function damp(curr: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(curr, target, 1 - Math.exp(-lambda * dt));
}

function createRockyGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b3532';
  ctx.fillRect(0, 0, 512, 512);

  // Layered rocky texture patches
  for (let i = 0; i < 180; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const r = 10 + (i % 26);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(87, 74, 65, 0.45)' : i % 3 === 1 ? 'rgba(34, 30, 29, 0.5)' : 'rgba(115, 97, 84, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.8, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep tectonic cracks
  ctx.strokeStyle = 'rgba(15, 12, 11, 0.72)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 24; i++) {
    let cx = (i * 67) % 512;
    let cy = (i * 113) % 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += Math.cos(i + s * 1.3) * 24;
      cy += Math.sin(i * 0.7 + s * 1.7) * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.needsUpdate = true;
  return tex;
}

function createSkyGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#1e293b');
  g.addColorStop(0.42, '#64748b');
  g.addColorStop(0.72, '#cbd5e1');
  g.addColorStop(1.0, '#f8fafc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Exclusive procedural WebAudio engine for VX Superattack 1: "Supremacia Elemental".
 * Generates rising elemental tension score + fire, storm, rain, steam, wind compression & Kamehameha beam SFX.
 */
class SupremaciaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tensionTimer: number | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private disposed = false;
  private beat = 0;

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.78;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public startTensionScore(): void {
    if (this.tensionTimer !== null || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.beat = 0;

    // Rising elemental minor ostinato
    const scale = [146.83, 174.61, 220.0, 261.63, 293.66, 329.63, 349.23, 440.0];
    const tick = () => {
      if (this.disposed || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const intensity = Math.min(1, 0.35 + this.beat * 0.014);
      const baseNote = scale[this.beat % scale.length] * (this.beat > 36 ? 1.5 : 1.0);

      // Pulsing cinematic string/synth ostinato
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseNote, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(650 + intensity * 1800, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095 * intensity, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);

      // Low taiko tension pulse every 2 beats
      if (this.beat % 2 === 0) {
        const drum = this.ctx.createOscillator();
        const dg = this.ctx.createGain();
        drum.type = 'triangle';
        drum.frequency.setValueAtTime(92, now);
        drum.frequency.exponentialRampToValueAtTime(36, now + 0.22);
        dg.gain.setValueAtTime(0.18 * intensity, now);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        drum.connect(dg);
        dg.connect(this.masterGain);
        drum.start(now);
        drum.stop(now + 0.25);
      }
      this.beat++;
    };
    tick();
    this.tensionTimer = window.setInterval(tick, 230);
  }

  private playFilteredNoise(
    duration: number,
    vol: number,
    freqStart: number,
    freqEnd: number,
    type: BiquadFilterType = 'bandpass',
    q = 1.2,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const len = Math.max(100, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(freqStart, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.12, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playFlameIgnite(): void {
    this.playFilteredNoise(0.85, 0.26, 380, 1450, 'bandpass', 1.8);
  }

  public playDualFireWave(): void {
    this.playFilteredNoise(3.3, 0.34, 620, 260, 'lowpass', 1.1);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 2.8);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.9);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.95);
  }

  public playStormThunder(): void {
    this.playFilteredNoise(1.85, 0.42, 420, 75, 'lowpass', 0.8);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.2);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.32);
  }

  public startRainLoop(): void {
    if (this.rainNode || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1850;
    filt.Q.value = 0.65;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.55);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start();
    this.rainNode = src;
    this.rainGain = g;
  }

  public setRainVolume(vol: number): void {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(Math.max(0, vol), this.ctx.currentTime, 0.15);
  }

  public playSteamHiss(): void {
    this.playFilteredNoise(1.4, 0.24, 3400, 1200, 'highpass', 1.4);
  }

  public startWindCharge(): void {
    if (this.chargeOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 4.7);
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.32, now + 4.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.chargeOsc = osc;
    this.chargeGain = g;

    this.playFilteredNoise(4.6, 0.25, 320, 2200, 'bandpass', 2.4);
  }

  public playWindBeamFire(): void {
    if (this.chargeOsc && this.ctx && this.chargeGain) {
      try {
        this.chargeGain.gain.setTargetAtTime(0.001, this.ctx.currentTime, 0.04);
        this.chargeOsc.stop(this.ctx.currentTime + 0.12);
      } catch {
        // ignore already stopped
      }
      this.chargeOsc = null;
      this.chargeGain = null;
    }

    // Roaring supersonic air cannon + sub pressure boom
    this.playFilteredNoise(2.8, 0.48, 2600, 520, 'bandpass', 0.9);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.4);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.65);
  }

  public playWindImpactBoom(): void {
    this.playFilteredNoise(1.4, 0.52, 900, 120, 'lowpass', 0.7);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(138, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.tensionTimer !== null) {
      window.clearInterval(this.tensionTimer);
      this.tensionTimer = null;
    }
    try {
      this.rainNode?.stop();
    } catch {
      // ignore
    }
    try {
      this.chargeOsc?.stop();
    } catch {
      // ignore
    }
    this.rainNode = null;
    this.rainGain = null;
    this.chargeOsc = null;
    this.chargeGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

/**
 * Exclusive 20-second 3D anime cinematic for VX Superattack 1:
 * "Supremacia Elemental" — Vale da Tempestade Elemental.
 */
export class VxSupremaciaElementalCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: VxCinematicCallbacks;
  private readonly audio = new SupremaciaAudioEngine();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  // Saved arena & camera state for 100% lossless restore
  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCameraFar: number;
  private readonly savedCameraFov: number;
  private readonly savedAttackerScale: THREE.Vector3;
  private readonly savedDefenderScale: THREE.Vector3;

  // Dynamic lighting & sky refs
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly accentPointLight: THREE.PointLight;
  private readonly skyMat: THREE.MeshBasicMaterial;
  private readonly groundMat: THREE.MeshStandardMaterial;
  private readonly puddles: THREE.Mesh[] = [];
  private readonly stormClouds: { group: THREE.Group; basePos: THREE.Vector3; speed: number }[] = [];
  private readonly bushes: { mesh: THREE.Group; phase: number }[] = [];
  private readonly groundCracksGroup = new THREE.Group();

  // Scene 1–2 Fire FX
  private readonly leftHandFlame: THREE.Mesh;
  private readonly rightHandFlame: THREE.Mesh;
  private readonly fireStreamsGroup = new THREE.Group();
  private readonly fireCoreLeft: THREE.Mesh;
  private readonly fireCoreRight: THREE.Mesh;
  private readonly fireMergedWave: THREE.Mesh;
  private readonly fireGroundPatches: THREE.Mesh[] = [];

  // Scene 4–5 Wind Kamehameha FX
  private readonly windSphereGroup = new THREE.Group();
  private readonly windSphereCore: THREE.Mesh;
  private readonly windSphereShell: THREE.Mesh;
  private readonly windSphereRings: THREE.Mesh[] = [];
  private readonly windBeamGroup = new THREE.Group();
  private readonly windBeamCore: THREE.Mesh;
  private readonly windBeamOuter: THREE.Mesh;
  private readonly windBeamSpirals: THREE.Mesh[] = [];
  private readonly windBeamPressureRings: THREE.Mesh[] = [];

  // Instanced / pooled particles (zero per-frame allocations)
  private readonly emberInstanced: THREE.InstancedMesh;
  private readonly embers: EmberParticle[] = [];
  private readonly rainInstanced: THREE.InstancedMesh;
  private readonly rainDrops: RainDrop[] = [];
  private readonly steamInstanced: THREE.InstancedMesh;
  private readonly steamPuffs: SteamPuff[] = [];
  private readonly rockInstanced: THREE.InstancedMesh;
  private readonly rocks: RockDebris[] = [];

  // Event triggers
  private stageSwapped = false;
  private scoreStarted = false;
  private ignitePlayed = false;
  private fireWavePlayed = false;
  private stormPlayed = false;
  private rainStarted = false;
  private steamPlayed = false;
  private windChargePlayed = false;
  private beamFirePlayed = false;
  private impactTriggered = false;
  private camInit = false;

  private readonly vxBasePos = new THREE.Vector3(-8, 0, 0);
  private readonly defStartPos = new THREE.Vector3(6, 0, 0);

  public readonly hudEffects: VxCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: VxCinematicCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.callbacks = callbacks;

    this.savedBackground = scene.background;
    this.savedFog = scene.fog;
    this.savedCameraFar = camera.far;
    this.savedCameraFov = camera.fov;
    this.savedAttackerScale = attacker.root.scale.clone();
    this.savedDefenderScale = defender.root.scale.clone();

    this.camera.far = Math.max(this.savedCameraFar, 950);
    this.camera.updateProjectionMatrix();

    this.envGroup.visible = false;
    this.scene.add(this.envGroup);

    // 1. Dynamic Elemental Lighting
    this.hemiLight = new THREE.HemisphereLight(0xff8c5a, 0x2b1812, 1.05);
    this.dirLight = new THREE.DirectionalLight(0xffaa66, 1.5);
    this.dirLight.position.set(40, 80, 35);
    this.accentPointLight = new THREE.PointLight(0xff6b2b, 0, 48);
    this.envGroup.add(this.hemiLight, this.dirLight, this.accentPointLight);

    // 2. Dynamic Sky Dome
    const skyTex = this.trackTex(createSkyGradientTexture());
    const skyGeom = this.trackGeom(new THREE.SphereGeometry(460, 24, 18));
    this.skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skyTex, color: _colSkyFire.clone(), side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, this.skyMat));

    // 3. Expansive Rocky Valley Plain (transitions roughness/wetness dynamically during rain!)
    const rockTex = this.trackTex(createRockyGroundTexture());
    const groundGeom = this.trackGeom(new THREE.CircleGeometry(430, 48));
    this.groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: rockTex,
        color: 0xb9a89d,
        roughness: 0.92,
        metalness: 0.06,
      }),
    );
    const ground = new THREE.Mesh(groundGeom, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.envGroup.add(ground);

    // 4. Gigantic Ring of Storm Valley Mountains
    const mtnGeom = this.trackGeom(new THREE.ConeGeometry(1, 2.4, 7));
    const mtnMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x383238, roughness: 0.94, metalness: 0.05, flatShading: true }),
    );
    const mtnCount = quality === 'low' ? 14 : 22;
    for (let i = 0; i < mtnCount; i++) {
      const a = (i / mtnCount) * Math.PI * 2;
      const dist = 240 + (i % 3) * 45;
      const r = 46 + (i % 4) * 16;
      const h = 72 + (i % 5) * 28;
      const m = new THREE.Mesh(mtnGeom, mtnMat);
      m.position.set(Math.cos(a) * dist, h * 0.42, Math.sin(a) * dist);
      m.scale.set(r, h * 0.5, r * 0.85);
      m.rotation.y = i * 0.9;
      this.envGroup.add(m);
    }

    // 5. Scattered Multi-Part Rocks & Wind-Reactive Valley Scrub Vegetation
    const boulderGeom = this.trackGeom(new THREE.DodecahedronGeometry(1, 0));
    const boulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b4441, roughness: 0.9, flatShading: true }),
    );
    const rockCount = quality === 'low' ? 14 : 24;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + 0.25;
      const dist = 18 + (i % 6) * 18;
      const bx = Math.cos(a) * dist;
      const bz = Math.sin(a) * dist + (Math.abs(Math.sin(a)) < 0.24 ? 14 : 0);
      const rg = new THREE.Group();
      rg.position.set(bx, 0, bz);
      const mainR = new THREE.Mesh(boulderGeom, boulderMat);
      const sc = 1.1 + (i % 4) * 0.65;
      mainR.scale.set(sc * 1.25, sc * 0.72, sc);
      mainR.position.y = sc * 0.35;
      const subR = new THREE.Mesh(boulderGeom, boulderMat);
      subR.scale.set(sc * 0.6, sc * 0.45, sc * 0.55);
      subR.position.set(sc * 0.85, sc * 0.22, sc * 0.35);
      rg.add(mainR, subR);
      this.envGroup.add(rg);
    }

    const bladeGeom = this.trackGeom(new THREE.ConeGeometry(0.14, 1.1, 4));
    const bladeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3f5e39, roughness: 0.85 }));
    const bushCount = quality === 'low' ? 14 : 24;
    for (let i = 0; i < bushCount; i++) {
      const bg = new THREE.Group();
      const ang = (i / bushCount) * Math.PI * 2 + 0.5;
      const dist = 12 + (i % 5) * 9;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist + (Math.abs(Math.sin(ang)) < 0.3 ? 11 : 0);
      bg.position.set(x, 0, z);
      for (let b = 0; b < 4; b++) {
        const bl = new THREE.Mesh(bladeGeom, bladeMat);
        bl.position.set((b - 1.5) * 0.22, 0.5, (b % 2) * 0.16);
        bl.rotation.z = (b - 1.5) * 0.22;
        bg.add(bl);
      }
      this.envGroup.add(bg);
      this.bushes.push({ mesh: bg, phase: i * 0.7 });
    }

    // 6. Volumetric-Look Storm Clouds Overhead (fade in & darken during Scene 3)
    const cloudPuffGeom = this.trackGeom(new THREE.SphereGeometry(1, 10, 8));
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 1,
        metalness: 0,
        transparent: true,
        opacity: 0.0,
      }),
    );
    const cloudCount = quality === 'low' ? 10 : 16;
    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const a = (i / cloudCount) * Math.PI * 2;
      const dist = 28 + (i % 4) * 32;
      const basePos = new THREE.Vector3(Math.cos(a) * dist, 42 + (i % 3) * 14, Math.sin(a) * dist);
      cg.position.copy(basePos);
      for (let p = 0; p < 4; p++) {
        const pm = new THREE.Mesh(cloudPuffGeom, cloudMat);
        pm.position.set((p - 1.5) * 10, (p % 2) * 3.5, ((p * 7) % 3 - 1) * 6);
        pm.scale.set(16 + (p % 2) * 6, 7.5, 13);
        cg.add(pm);
      }
      this.envGroup.add(cg);
      this.stormClouds.push({ group: cg, basePos, speed: 0.5 + (i % 3) * 0.25 });
    }

    // 7. Wet Reflective Rain Puddles (appear in Scene 3+)
    const puddleGeom = this.trackGeom(new THREE.CircleGeometry(1, 18));
    const puddleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.06,
        metalness: 0.75,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    for (let i = 0; i < 12; i++) {
      const pm = new THREE.Mesh(puddleGeom, puddleMat);
      pm.rotation.x = -Math.PI / 2;
      pm.position.set(-14 + i * 5.2, 0.03, Math.sin(i * 2.1) * 7.5);
      pm.scale.set(2.4 + (i % 3) * 1.4, 1.7 + (i % 2) * 1.1, 1);
      this.envGroup.add(pm);
      this.puddles.push(pm);
    }

    // 8. Ground Crack Fissures under VX during Wind Kamehameha Charge (Scene 4–5)
    const crackGeom = this.trackGeom(new THREE.PlaneGeometry(0.32, 7.5));
    const crackMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x0b1120, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    for (let i = 0; i < 10; i++) {
      const cm = new THREE.Mesh(crackGeom, crackMat);
      cm.rotation.x = -Math.PI / 2;
      const ang = (i / 10) * Math.PI * 2;
      cm.rotation.z = ang;
      cm.position.set(Math.cos(ang) * 3.2, 0.05, Math.sin(ang) * 3.2);
      this.groundCracksGroup.add(cm);
    }
    this.groundCracksGroup.visible = false;
    this.envGroup.add(this.groundCracksGroup);

    // 9. Scene 1–2 Fire FX: Hand flames + Dual merged inferno streams + ground scorch flames
    const flameOrbGeom = this.trackGeom(new THREE.SphereGeometry(0.28, 12, 10));
    const flameOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.leftHandFlame = new THREE.Mesh(flameOrbGeom, flameOrbMat);
    this.rightHandFlame = new THREE.Mesh(flameOrbGeom, flameOrbMat);
    this.leftHandFlame.visible = false;
    this.rightHandFlame.visible = false;
    this.scene.add(this.leftHandFlame, this.rightHandFlame);

    const streamGeom = this.trackGeom(new THREE.CylinderGeometry(0.38, 1.35, 1, 14, 1, true));
    streamGeom.rotateZ(-Math.PI / 2);
    streamGeom.translate(0.5, 0, 0);
    const fireCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    );
    const fireOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.fireCoreLeft = new THREE.Mesh(streamGeom, fireCoreMat);
    this.fireCoreRight = new THREE.Mesh(streamGeom, fireCoreMat);
    this.fireMergedWave = new THREE.Mesh(streamGeom, fireOuterMat);
    this.fireStreamsGroup.add(this.fireCoreLeft, this.fireCoreRight, this.fireMergedWave);
    this.fireStreamsGroup.visible = false;
    this.envGroup.add(this.fireStreamsGroup);

    const patchGeom = this.trackGeom(new THREE.ConeGeometry(0.85, 2.2, 6));
    const patchMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 14; i++) {
      const fm = new THREE.Mesh(patchGeom, patchMat);
      fm.position.set(-2 + i * 2.2, 0.9, Math.sin(i * 1.9) * 3.8);
      fm.visible = false;
      this.envGroup.add(fm);
      this.fireGroundPatches.push(fm);
    }

    // 10. Scene 4 Compressed Wind Kamehameha Sphere (white & pale-cyan spinning air currents!)
    const windCoreGeom = this.trackGeom(new THREE.SphereGeometry(0.32, 16, 14));
    const windCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.95 }),
    );
    this.windSphereCore = new THREE.Mesh(windCoreGeom, windCoreMat);
    const windShellGeom = this.trackGeom(new THREE.SphereGeometry(0.54, 16, 14));
    const windShellMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.windSphereShell = new THREE.Mesh(windShellGeom, windShellMat);
    this.windSphereGroup.add(this.windSphereCore, this.windSphereShell);

    const airBandGeom = this.trackGeom(new THREE.TorusGeometry(0.62, 0.055, 8, 28));
    const airBandMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(airBandGeom, airBandMat);
      r.rotation.set(i * 0.65, i * 1.05, i * 0.4);
      r.scale.setScalar(0.85 + (i % 3) * 0.28);
      this.windSphereGroup.add(r);
      this.windSphereRings.push(r);
    }
    this.windSphereGroup.visible = false;
    this.envGroup.add(this.windSphereGroup);

    // 11. Scene 5 Giant Wind Kamehameha Beam (white + sky-blue compressed air column, spirals & Mach rings!)
    const beamCoreGeom = this.trackGeom(new THREE.CylinderGeometry(1.15, 2.35, 1, 18, 1, true));
    beamCoreGeom.rotateZ(-Math.PI / 2);
    beamCoreGeom.translate(0.5, 0, 0);
    const beamCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.windBeamCore = new THREE.Mesh(beamCoreGeom, beamCoreMat);

    const beamOuterGeom = this.trackGeom(new THREE.CylinderGeometry(2.4, 4.8, 1, 18, 1, true));
    beamOuterGeom.rotateZ(-Math.PI / 2);
    beamOuterGeom.translate(0.5, 0, 0);
    const beamOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.windBeamOuter = new THREE.Mesh(beamOuterGeom, beamOuterMat);
    this.windBeamGroup.add(this.windBeamCore, this.windBeamOuter);

    // Helical wind ribbons wrapping the Kamehameha air beam
    for (let h = 0; h < 2; h++) {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 40; s++) {
        const frac = s / 40;
        const ang = frac * Math.PI * 10 + h * Math.PI;
        const rad = 2.0 + frac * 2.5;
        pts.push(new THREE.Vector3(frac, Math.cos(ang) * rad * 0.03, Math.sin(ang) * rad * 0.03));
      }
      const helixGeom = this.trackGeom(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.025, 6, false));
      const helixMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      const hm = new THREE.Mesh(helixGeom, helixMat);
      this.windBeamGroup.add(hm);
      this.windBeamSpirals.push(hm);
    }

    // Concentric Mach pressure rings pulsing down the air beam
    const machRingGeom = this.trackGeom(new THREE.TorusGeometry(3.4, 0.28, 8, 28));
    machRingGeom.rotateY(Math.PI / 2);
    const machRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 10; i++) {
      const mr = new THREE.Mesh(machRingGeom, machRingMat);
      this.windBeamGroup.add(mr);
      this.windBeamPressureRings.push(mr);
    }
    this.windBeamGroup.visible = false;
    this.envGroup.add(this.windBeamGroup);

    // 12. Instanced Embers, Torrential Rain, Steam Puffs, & Rock Chunks
    const emberCount = quality === 'low' ? 60 : 120;
    const emberGeom = this.trackGeom(new THREE.OctahedronGeometry(0.14, 0));
    const emberMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfb923c, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92 }),
    );
    this.emberInstanced = new THREE.InstancedMesh(emberGeom, emberMat, emberCount);
    this.emberInstanced.frustumCulled = false;
    this.envGroup.add(this.emberInstanced);
    for (let i = 0; i < emberCount; i++) {
      this.embers.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), scale: 1, life: 0, maxLife: 1 });
    }

    const rainCount = quality === 'low' ? 180 : 340;
    const rainGeom = this.trackGeom(new THREE.BoxGeometry(0.035, 1.35, 0.035));
    const rainMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    this.rainInstanced = new THREE.InstancedMesh(rainGeom, rainMat, rainCount);
    this.rainInstanced.frustumCulled = false;
    this.rainInstanced.visible = false;
    this.envGroup.add(this.rainInstanced);
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        pos: new THREE.Vector3((Math.random() - 0.5) * 65, Math.random() * 34, (Math.random() - 0.5) * 45),
        speed: 28 + Math.random() * 14,
        orbitAngle: Math.random() * Math.PI * 2,
        orbitRadius: 2.2 + Math.random() * 14,
      });
    }

    const steamCount = quality === 'low' ? 28 : 54;
    const steamGeom = this.trackGeom(new THREE.SphereGeometry(0.95, 8, 6));
    const steamMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    this.steamInstanced = new THREE.InstancedMesh(steamGeom, steamMat, steamCount);
    this.steamInstanced.frustumCulled = false;
    this.envGroup.add(this.steamInstanced);
    for (let i = 0; i < steamCount; i++) {
      this.steamPuffs.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), scale: 1, life: 0, maxLife: 1.5 });
    }

    const rockDebrisCount = quality === 'low' ? 24 : 44;
    const rockDebrisGeom = this.trackGeom(new THREE.DodecahedronGeometry(0.35, 0));
    const rockDebrisMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92, flatShading: true }),
    );
    this.rockInstanced = new THREE.InstancedMesh(rockDebrisGeom, rockDebrisMat, rockDebrisCount);
    this.rockInstanced.frustumCulled = false;
    this.envGroup.add(this.rockInstanced);
    for (let i = 0; i < rockDebrisCount; i++) {
      this.rocks.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotSpeed: new THREE.Vector3(),
        scale: 1,
      });
    }

    // Position actors cleanly
    this.attacker.root.position.copy(this.vxBasePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defStartPos);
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

  private resetJoints(rig: ArticulatedCharacterRig): void {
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

  private swapToStormValley(): void {
    if (this.stageSwapped) return;
    this.stageSwapped = true;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = _colSkyFire.clone();
    this.scene.fog = new THREE.Fog(_colFogFire.clone(), 120, 420);
  }

  private setCamera(pos: THREE.Vector3, look: THREE.Vector3, fov: number, lambda: number, dt: number): void {
    if (!this.camInit || lambda <= 0) {
      this.camera.position.copy(pos);
      _vCamLook.copy(look);
      this.camera.fov = fov;
      this.camInit = true;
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

  private emitEmber(origin: THREE.Vector3, spread: number, vxBias = 14): void {
    for (const e of this.embers) {
      if (!e.active) {
        e.active = true;
        e.pos.set(
          origin.x + (Math.random() - 0.5) * spread,
          origin.y + (Math.random() - 0.5) * spread,
          origin.z + (Math.random() - 0.5) * spread,
        );
        e.vel.set(vxBias + Math.random() * 14, 2 + Math.random() * 6, (Math.random() - 0.5) * 8);
        e.scale = 0.6 + Math.random() * 1.4;
        e.life = 0;
        e.maxLife = 0.6 + Math.random() * 0.7;
        return;
      }
    }
  }

  private emitSteam(origin: THREE.Vector3): void {
    for (const s of this.steamPuffs) {
      if (!s.active) {
        s.active = true;
        s.pos.copy(origin);
        s.vel.set((Math.random() - 0.5) * 1.8, 3.2 + Math.random() * 2.5, (Math.random() - 0.5) * 1.8);
        s.scale = 0.8 + Math.random() * 1.3;
        s.life = 0;
        s.maxLife = 1.4 + Math.random() * 0.8;
        return;
      }
    }
  }

  private launchRocks(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (const r of this.rocks) {
      if (!r.active && spawned < count) {
        r.active = true;
        r.pos.set(origin.x + (Math.random() - 0.3) * 4, 0.3 + Math.random() * 1.5, (Math.random() - 0.5) * 4.5);
        r.vel.set(16 + Math.random() * 34, 6 + Math.random() * 14, (Math.random() - 0.5) * 14);
        r.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        r.rotSpeed.set(6, 8, 7);
        r.scale = 0.6 + Math.random() * 1.5;
        spawned++;
      }
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(20, elapsed));
    if (!this.scoreStarted) {
      this.scoreStarted = true;
      this.audio.startTensionScore();
    }

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.22;
    this.hudEffects.fadeBlackAlpha = 0;

    // Update dynamic lighting & atmosphere transitions across Fire -> Rain Storm -> Wind Kamehameha!
    this.updateAtmosphere(t, dt);

    // Animate VX dynamic hair wind reaction
    if (this.attacker.vxRig) {
      const windForce = t >= 10 && t < 18.2 ? 0.28 : t >= 6 && t < 10 ? 0.14 : 0.08;
      this.attacker.vxRig.frontHairGroup.rotation.x = Math.sin(t * 18) * windForce;
      this.attacker.vxRig.frontHairGroup.rotation.z = Math.cos(t * 14) * windForce * 0.7;
    }

    // Animate scrub vegetation bending violently in storm/wind
    const gustStrength = t >= 15 && t < 18.2 ? 1.15 : t >= 10 && t < 15 ? 0.75 : t >= 6.5 ? 0.42 : 0.12;
    for (const b of this.bushes) {
      b.mesh.rotation.z = -gustStrength * 0.7 - Math.sin(t * 12 + b.phase) * 0.25 * gustStrength;
    }

    // Dispatch exact 6 scenes (0–20s)
    if (t < 2.0) {
      this.updateScene1Activation(t, dt);
    } else if (t < 6.0) {
      this.updateScene2FireInferno(t, dt);
    } else if (t < 10.0) {
      this.updateScene3StormRain(t, dt);
    } else if (t < 15.0) {
      this.updateScene4WindCharge(t, dt);
    } else if (t < 18.0) {
      this.updateScene5WindBeam(t, dt);
    } else {
      this.updateScene6Finish(t, dt);
    }

    this.updateInstancedEffects(t, dt);
  }

  private updateAtmosphere(t: number, dt: number): void {
    if (!this.stageSwapped) return;

    const stormBlend = smoothstep(6.2, 8.2, t);
    const windBlend = smoothstep(10.6, 15.3, t);
    const calmBlend = smoothstep(18.2, 19.6, t);

    // Sky & fog color evolution: Red/Orange Fire -> Dark Storm Blue -> Bright White/Cyan Wind
    _colA.copy(_colSkyFire).lerp(_colSkyStorm, stormBlend).lerp(_colSkyWind, windBlend * (1 - calmBlend * 0.5));
    this.skyMat.color.copy(_colA);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_colA);
    }
    _colB.copy(_colFogFire).lerp(_colFogStorm, stormBlend).lerp(_colFogWind, windBlend * (1 - calmBlend * 0.5));
    if (this.scene.fog) {
      this.scene.fog.color.copy(_colB);
    }

    // Dynamic directional & hemisphere lighting
    this.dirLight.color.setHex(0xff8c42).lerp(new THREE.Color(0x60a5fa), stormBlend).lerp(new THREE.Color(0xf0f9ff), windBlend);
    this.dirLight.intensity = 1.45 - stormBlend * 0.35 + windBlend * 0.85;
    this.hemiLight.color.setHex(0xff7733).lerp(new THREE.Color(0x38bdf8), stormBlend).lerp(new THREE.Color(0xe0f2fe), windBlend);

    // Storm clouds roll overhead & darken during Scene 3+
    const cloudMat = this.stormClouds[0]?.group.children[0]
      ? ((this.stormClouds[0].group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial)
      : null;
    if (cloudMat) {
      cloudMat.opacity = clamp01(stormBlend * 0.92 * (1 - calmBlend * 0.5));
    }
    for (const c of this.stormClouds) {
      c.group.position.x = c.basePos.x + Math.sin(t * c.speed) * 12;
      c.group.position.y = c.basePos.y - stormBlend * 8;
    }

    // Wet reflective ground & puddles after rain starts (7.4s+)
    const wet = smoothstep(7.5, 9.6, t);
    this.groundMat.roughness = THREE.MathUtils.lerp(0.92, 0.24, wet);
    this.groundMat.metalness = THREE.MathUtils.lerp(0.06, 0.38, wet);
    if (this.puddles[0]) {
      (this.puddles[0].material as THREE.MeshStandardMaterial).opacity = wet * 0.72 * (1 - calmBlend * 0.4);
    }
    void dt;
  }

  /**
   * CENA 1 — ATIVAÇÃO ELEMENTAL (0–2s)
   * Close-up on VX's face (blue eyes, red streaks, confident smile) -> raises both hands with flames ->
   * dissolves battle arena into Vale da Tempestade Elemental -> pulls back showing VX facing opponent.
   */
  private updateScene1Activation(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('confiante');

    this.attacker.root.position.copy(this.vxBasePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defStartPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const raiseP = smoothstep(0.3, 1.5, t);
    this.attacker.leftShoulder.rotation.set(-1.35 * raiseP, 0.25 * raiseP, 0.35 * raiseP);
    this.attacker.leftElbow.rotation.set(-0.75 * raiseP, 0, 0);
    this.attacker.rightShoulder.rotation.set(-1.35 * raiseP, -0.25 * raiseP, -0.35 * raiseP);
    this.attacker.rightElbow.rotation.set(-0.75 * raiseP, 0, 0);

    // Flames spark between VX's fingers
    if (t >= 0.45) {
      if (!this.ignitePlayed) {
        this.ignitePlayed = true;
        this.audio.playFlameIgnite();
      }
      this.attacker.root.updateMatrixWorld(true);
      this.attacker.leftHand.getWorldPosition(_vA);
      this.attacker.rightHand.getWorldPosition(_vB);
      this.leftHandFlame.visible = true;
      this.rightHandFlame.visible = true;
      this.leftHandFlame.position.copy(_vA);
      this.rightHandFlame.position.copy(_vB);
      const flScale = (0.35 + raiseP * 0.65) * (0.9 + Math.sin(t * 28) * 0.15);
      this.leftHandFlame.scale.setScalar(flScale);
      this.rightHandFlame.scale.setScalar(flScale);
      this.emitEmber(_vA, 0.4, 2);
      this.emitEmber(_vB, 0.4, 2);
    }

    // Dissolve original arena into Vale da Tempestade Elemental at 1.25s!
    if (t >= 1.1 && t < 1.6) {
      this.hudEffects.flashAlpha = Math.max(this.hudEffects.flashAlpha, Math.sin(clamp01((t - 1.1) / 0.5) * Math.PI) * 0.85);
    }
    if (t >= 1.32 && !this.stageSwapped) {
      this.swapToStormValley();
    }

    if (t < 1.25) {
      // Face close-up showing VX's blue eyes, red hair streaks & confident grin
      _vCamPos.set(this.vxBasePos.x + 1.85, 1.62, 1.35);
      _vC.set(this.vxBasePos.x, 1.56, 0);
      this.setCamera(_vCamPos, _vC, 32, t < 0.1 ? 0 : 8, dt);
    } else {
      // Pull back showing VX confronting the opponent inside the Valley
      const pullP = smoothstep(1.25, 2.0, t);
      _vCamPos.set(
        THREE.MathUtils.lerp(this.vxBasePos.x + 2.5, -1.0, pullP),
        THREE.MathUtils.lerp(1.8, 3.2, pullP),
        THREE.MathUtils.lerp(3.5, 13.5, pullP),
      );
      _vC.set(THREE.MathUtils.lerp(this.vxBasePos.x, -0.5, pullP), 1.4, 0);
      this.setCamera(_vCamPos, _vC, 46, 7, dt);
    }
  }

  /**
   * CENA 2 — INFERNO ELEMENTAL (2–6s)
   * Close-up on palms flaring -> VX fires dual giant fire jets merging into a roaring flame wave ->
   * lateral tracking camera -> opponent pushed back by flames (ZERO damage here!) -> ground temporarily aflame.
   */
  private updateScene2FireInferno(t: number, dt: number): void {
    if (!this.stageSwapped) this.swapToStormValley();
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('provocadora');

    this.attacker.root.position.copy(this.vxBasePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // VX thrusts both arms forward firing dual flame streams
    this.attacker.leftShoulder.rotation.set(-1.52, 0.14, 0.12);
    this.attacker.rightShoulder.rotation.set(-1.52, -0.14, -0.12);
    this.attacker.torso.rotation.x = 0.12;

    this.attacker.root.updateMatrixWorld(true);
    this.attacker.leftHand.getWorldPosition(_vA);
    this.attacker.rightHand.getWorldPosition(_vB);

    const activeFire = t < 5.35;
    this.leftHandFlame.visible = activeFire;
    this.rightHandFlame.visible = activeFire;
    this.leftHandFlame.position.copy(_vA);
    this.rightHandFlame.position.copy(_vB);
    const flare = 1.15 + Math.sin(t * 36) * 0.25;
    this.leftHandFlame.scale.setScalar(flare);
    this.rightHandFlame.scale.setScalar(flare);

    if (t >= 2.55 && t < 5.35) {
      if (!this.fireWavePlayed) {
        this.fireWavePlayed = true;
        this.audio.playDualFireWave();
      }
      const waveP = clamp01((t - 2.55) / 1.35);
      const len = 3.5 + waveP * 28;
      this.fireStreamsGroup.visible = true;
      this.fireCoreLeft.position.copy(_vA);
      this.fireCoreLeft.scale.set(len * 0.45, 0.85, 0.85);
      this.fireCoreLeft.rotation.y = -0.09;
      this.fireCoreRight.position.copy(_vB);
      this.fireCoreRight.scale.set(len * 0.45, 0.85, 0.85);
      this.fireCoreRight.rotation.y = 0.09;
      this.fireMergedWave.position.set((_vA.x + _vB.x) * 0.5 + 3.2, 1.32, 0);
      this.fireMergedWave.scale.set(len, 1.65 + Math.sin(t * 28) * 0.22, 1.85);
      this.accentPointLight.color.setHex(0xff5a1f);
      this.accentPointLight.intensity = 6.5;
      this.accentPointLight.position.set(this.vxBasePos.x + len * 0.55, 2.5, 1.5);

      // Ignite ground patches behind the wave
      this.fireGroundPatches.forEach((p, idx) => {
        p.visible = this.vxBasePos.x + len > p.position.x;
        p.scale.set(1, 0.85 + Math.sin(t * 22 + idx) * 0.35, 1);
      });

      // Emit fiery sparks & embers along the wave
      for (let k = 0; k < 3; k++) {
        this.emitEmber(_vC.set(this.vxBasePos.x + 3 + Math.random() * len * 0.85, 1.2, (Math.random() - 0.5) * 3.5), 1.2, 18);
      }

      // Opponent gets pushed back by the roaring flame wave (visual knockback only!)
      const pushP = smoothstep(3.05, 5.2, t);
      const defX = this.defStartPos.x + pushP * 14.5;
      this.defender.root.position.set(defX, 0, 0);
      this.defender.root.rotation.set(0, -Math.PI / 2, 0);
      this.defender.torso.rotation.x = -0.32 * pushP;
      this.defender.leftShoulder.rotation.set(-1.35, 0, 0.55);
      this.defender.rightShoulder.rotation.set(-1.35, 0, -0.55);
      this.defender.pelvis.position.x = Math.sin(t * 38) * 0.06 * pushP;

      this.hudEffects.speedLinesAlpha = 0.42;
    } else {
      this.fireStreamsGroup.visible = false;
      this.accentPointLight.intensity = damp(this.accentPointLight.intensity, 1.5, 6, dt);
      // After 5.35s VX lowers arms calmly observing opponent pushed far back
      if (t >= 5.35) {
        this.attacker.leftShoulder.rotation.set(0, 0, 0.14);
        this.attacker.rightShoulder.rotation.set(0, 0, -0.14);
        this.defender.root.position.set(this.defStartPos.x + 14.5, 0, 0);
        this.defender.torso.rotation.x = 0.18;
      }
    }

    // Camera: 2.0–2.65s extreme close-up on blazing palms -> 2.65–5.4s lateral tracking shot -> 5.4–6.0s VX observing
    if (t < 2.65) {
      _vCamPos.set(this.vxBasePos.x + 2.35, 1.38, 1.55);
      _vC.set(this.vxBasePos.x + 0.85, 1.32, 0);
      this.setCamera(_vCamPos, _vC, 34, 10, dt);
    } else if (t < 5.35) {
      const trackP = smoothstep(2.65, 5.2, t);
      _vCamPos.set(THREE.MathUtils.lerp(-2, 16, trackP), 3.1 + Math.sin(t * 25) * 0.12, 13.5);
      _vC.set(THREE.MathUtils.lerp(2, 19, trackP), 1.45, 0);
      this.setCamera(_vCamPos, _vC, 50, 7, dt);
    } else {
      _vCamPos.set(this.vxBasePos.x + 3.2, 1.7, 3.8);
      _vC.set(this.vxBasePos.x, 1.45, 0);
      this.setCamera(_vCamPos, _vC, 40, 7, dt);
    }
  }

  /**
   * CENA 3 — INVOCAÇÃO DA TEMPESTADE (6–10s)
   * VX raises one hand to the sky -> dark storm clouds gather -> VX clenches fist ->
   * torrential rain extinguishes the flames with rising steam & wet puddles ->
   * VX walks slowly forward smiling: "Agora começa a ficar interessante."
   */
  private updateScene3StormRain(t: number, dt: number): void {
    this.fireStreamsGroup.visible = false;
    this.leftHandFlame.visible = false;
    this.rightHandFlame.visible = false;
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('confiante');

    this.defender.root.position.set(this.defStartPos.x + 14.5, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.head.rotation.x = -0.35; // looking up at the darkening storm

    if (t < 7.8) {
      this.attacker.root.position.copy(this.vxBasePos);
      this.attacker.root.rotation.set(0, Math.PI / 2, 0);
      // Raise right arm straight toward the storming sky
      const liftP = smoothstep(6.0, 6.85, t);
      this.attacker.rightShoulder.rotation.set(-2.95 * liftP, 0, -0.15);
      this.attacker.head.rotation.x = -0.45 * liftP;

      if (t >= 7.35 && !this.stormPlayed) {
        this.stormPlayed = true;
        this.audio.playStormThunder();
        this.hudEffects.flashAlpha = 0.85; // lightning flash!
      }
      if (t >= 7.45 && !this.rainStarted) {
        this.rainStarted = true;
        this.rainInstanced.visible = true;
        this.audio.startRainLoop();
      }
      if (t >= 7.55 && !this.steamPlayed) {
        this.steamPlayed = true;
        this.audio.playSteamHiss();
      }

      // Camera tracks VX's raised hand upward into the dark storm clouds!
      const skyP = smoothstep(6.2, 7.6, t);
      _vCamPos.set(this.vxBasePos.x + 3.4, THREE.MathUtils.lerp(1.5, 2.2, skyP), 4.6);
      _vC.set(this.vxBasePos.x + 1.5, THREE.MathUtils.lerp(2.0, 26.0, skyP), -4 * skyP);
      this.setCamera(_vCamPos, _vC, 50, 6.5, dt);
    } else {
      // Rain extinguishes ground flames into dense rising white steam!
      const extinguishP = smoothstep(7.5, 8.7, t);
      this.fireGroundPatches.forEach((p, idx) => {
        const sc = Math.max(0, 1 - extinguishP);
        p.visible = sc > 0.04;
        p.scale.setScalar(sc);
        if (sc > 0.05 && Math.random() < 0.25) {
          this.emitSteam(_vA.set(p.position.x, 0.4, p.position.z + (idx % 2 ? 0.4 : -0.4)));
        }
      });

      // VX walks slowly and confidently through the pouring rain toward opponent
      const walkP = smoothstep(7.8, 10.0, t);
      const walkX = this.vxBasePos.x + walkP * 3.4;
      this.attacker.root.position.set(walkX, 0, 0);
      this.attacker.root.rotation.set(0, Math.PI / 2, 0);
      const stride = Math.sin((t - 7.8) * 5.2);
      this.attacker.leftHip.rotation.x = stride * 0.42;
      this.attacker.rightHip.rotation.x = -stride * 0.42;
      this.attacker.leftKnee.rotation.x = Math.max(0, -stride * 0.45);
      this.attacker.rightKnee.rotation.x = Math.max(0, stride * 0.45);
      this.attacker.leftShoulder.rotation.x = -stride * 0.25;
      this.attacker.rightShoulder.rotation.x = stride * 0.25;
      this.attacker.pelvis.position.y = this.attacker.basePelvisY + Math.abs(stride) * 0.05;

      // Dramatic low hero dolly framing VX walking under the storm rain
      _vCamPos.set(walkX + 3.4, 1.55, 2.75);
      _vC.set(walkX + 0.1, 1.48, 0);
      this.setCamera(_vCamPos, _vC, 36, 7, dt);
    }
  }

  /**
   * CENA 4 — CARREGAMENTO DO KAMEHAMEHA DE VENTO (10–15s)
   * Classic Kamehameha stance at right hip -> extreme close-up on cupped hands forming compressed Wind Sphere
   * (spinning airflow currents + white/cyan core + rain spiraling around VX + cracking ground!) ->
   * orbiting camera -> final intense close-up on VX's blue eyes!
   */
  private updateScene4WindCharge(t: number, dt: number): void {
    this.fireGroundPatches.forEach((p) => {
      p.visible = false;
    });
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('determinada');

    if (!this.windChargePlayed) {
      this.windChargePlayed = true;
      this.audio.startWindCharge();
    }

    const vxX = this.vxBasePos.x + 3.4;
    this.attacker.root.position.set(vxX, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Classic Kamehameha wide grounded stance + both hands cupped at right hip!
    const chargeP = clamp01((t - 10.0) / 5.0);
    this.attacker.pelvis.position.y = this.attacker.basePelvisY - 0.18;
    this.attacker.torso.rotation.set(0.18, -0.58, 0);
    this.attacker.head.rotation.set(-0.08, 0.56, 0); // staring locked onto opponent!
    this.attacker.leftHip.rotation.set(-0.48, 0, 0.24);
    this.attacker.leftKnee.rotation.set(0.62, 0, 0);
    this.attacker.rightHip.rotation.set(0.35, 0, -0.24);
    this.attacker.rightKnee.rotation.set(0.45, 0, 0);
    // Both arms pulled cleanly to right side of waist, cupped hands facing each other
    this.attacker.rightShoulder.rotation.set(0.42, -0.35, -0.45);
    this.attacker.rightElbow.rotation.set(-1.35, 0, 0);
    this.attacker.leftShoulder.rotation.set(-0.55, -0.82, 0.22);
    this.attacker.leftElbow.rotation.set(-1.18, 0, 0);

    // Compressed Wind Sphere floating right between VX's cupped hands!
    this.attacker.root.updateMatrixWorld(true);
    this.attacker.rightHand.getWorldPosition(_vA);
    this.attacker.leftHand.getWorldPosition(_vB);
    _vC.addVectors(_vA, _vB).multiplyScalar(0.5);
    this.windSphereGroup.visible = true;
    this.windSphereGroup.position.copy(_vC);
    const spScale = (0.38 + chargeP * 1.38) * (1 + Math.sin(t * 34) * 0.07);
    this.windSphereGroup.scale.setScalar(spScale);
    this.windSphereRings.forEach((r, idx) => {
      r.rotation.x += dt * (9 + idx * 3.2) * (idx % 2 ? 1 : -1);
      r.rotation.y += dt * (11 + idx * 2.5);
      r.rotation.z += dt * (7 + idx * 2.0);
    });

    // Ground fissures crack beneath VX's feet as wind pressure intensifies
    if (chargeP > 0.35) {
      this.groundCracksGroup.visible = true;
      this.groundCracksGroup.position.set(vxX, 0, 0);
      this.groundCracksGroup.scale.setScalar(smoothstep(0.35, 0.95, chargeP) * 1.45);
    }

    this.accentPointLight.color.setHex(0xbae6fd);
    this.accentPointLight.intensity = 2.5 + chargeP * 8.5;
    this.accentPointLight.position.copy(_vC);

    // Opponent braces tightly against howling inward gale
    this.defender.root.position.set(this.defStartPos.x + 14.5, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.leftShoulder.rotation.set(-1.35, 0, 0.45);
    this.defender.rightShoulder.rotation.set(-1.35, 0, -0.45);
    this.defender.torso.rotation.x = 0.22;

    this.hudEffects.vignetteAlpha = 0.28 + chargeP * 0.34;
    this.hudEffects.speedLinesAlpha = chargeP * 0.48;

    // Multi-angle anime charge cinematography:
    // 10.0–11.6s: extreme close-up on cupped hands & spinning Wind Sphere
    // 11.6–13.9s: high-energy orbital shot around VX + quick cut glancing at braced opponent
    // 13.9–15.0s: dramatic extreme close-up on VX's determined blue eyes!
    if (t < 11.65) {
      _vCamPos.set(_vC.x + 1.05, _vC.y + 0.12, _vC.z + 1.45);
      this.setCamera(_vCamPos, _vC, 30, 9, dt);
    } else if (t < 13.85) {
      const orb = (t - 11.65) * 1.55;
      const rad = 4.6 - chargeP * 0.8;
      _vCamPos.set(vxX + Math.cos(orb) * rad, 1.55 + Math.sin(orb * 1.3) * 0.45, Math.sin(orb) * rad);
      _vA.set(vxX, 1.25, 0);
      this.setCamera(_vCamPos, _vA, 44, 8, dt);
    } else {
      // Intense close-up on VX's glowing blue eyes right before release!
      const shake = (t - 13.85) * 0.06;
      _vCamPos.set(vxX + 1.25 + Math.sin(t * 50) * shake, 1.62 + Math.cos(t * 54) * shake, 0.72);
      _vA.set(vxX + 0.08, 1.58, 0);
      this.setCamera(_vCamPos, _vA, 24, 14, dt);
    }
  }

  /**
   * CENA 5 — DISPARO DA RAJADA SUPREMA (15–18s)
   * VX thrusts both arms forward unleashing a colossal continuous Wind Kamehameha Beam!
   * Camera starts behind VX showing massive scale -> lateral cut at impact (16.35s) ->
   * applies exact 25% Max HP ONCE -> blasts opponent 300 cinematic meters!
   */
  private updateScene5WindBeam(t: number, dt: number): void {
    this.windSphereGroup.visible = false;
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('irritada');

    if (!this.beamFirePlayed) {
      this.beamFirePlayed = true;
      this.audio.playWindBeamFire();
      this.hudEffects.flashAlpha = 0.92;
      this.launchRocks(_vA.set(this.vxBasePos.x + 5, 0.5, 0), 22);
    }

    const vxX = this.vxBasePos.x + 3.4;
    this.attacker.root.position.set(vxX, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Classic Kamehameha full forward double-palm thrust!
    this.attacker.pelvis.position.y = this.attacker.basePelvisY - 0.16;
    this.attacker.torso.rotation.x = 0.24;
    this.attacker.leftHip.rotation.set(-0.45, 0, 0.22);
    this.attacker.leftKnee.rotation.set(0.55, 0, 0);
    this.attacker.rightHip.rotation.set(0.38, 0, -0.22);
    this.attacker.rightKnee.rotation.set(0.42, 0, 0);
    this.attacker.leftShoulder.rotation.set(-1.55, 0.12, 0.08);
    this.attacker.rightShoulder.rotation.set(-1.55, -0.12, -0.08);

    const beamElapsed = t - 15.0;
    const extendP = clamp01(beamElapsed / 1.35);
    const beamLen = 14 + extendP * 310;

    this.windBeamGroup.visible = true;
    this.windBeamGroup.position.set(vxX + 1.0, 1.32, 0);
    const pulse = 1 + Math.sin(t * 42) * 0.12;
    this.windBeamCore.scale.set(beamLen, pulse, pulse);
    this.windBeamOuter.scale.set(beamLen, pulse * 1.12, pulse * 1.12);
    this.windBeamSpirals.forEach((sp, idx) => {
      sp.scale.set(beamLen, 55, 55);
      sp.rotation.x = t * (idx === 0 ? 18 : -16);
    });
    this.windBeamPressureRings.forEach((mr, idx) => {
      const cycle = ((beamElapsed * 3.4 + idx / this.windBeamPressureRings.length) % 1);
      mr.position.x = cycle * Math.min(beamLen, 160);
      const rs = 0.55 + cycle * 1.75;
      mr.scale.set(1, rs, rs);
    });

    this.accentPointLight.color.setHex(0xe0f2fe);
    this.accentPointLight.intensity = 10;
    this.accentPointLight.position.set(vxX + 10, 3, 2);

    // Exact Impact at 16.35s — apply exact 25% Max HP ONCE & launch opponent 300m!
    if (t >= 16.35 && !this.impactTriggered) {
      this.impactTriggered = true;
      this.callbacks.onImpactApplyDamage();
      this.audio.playWindImpactBoom();
      this.hudEffects.flashAlpha = 0.96;
      this.launchRocks(_vA.set(this.defStartPos.x + 14.5, 1.0, 0), 22);
    }

    const baseDefX = this.defStartPos.x + 14.5;
    if (t < 16.35) {
      this.defender.root.position.set(baseDefX, 0, 0);
      this.defender.root.rotation.set(0, -Math.PI / 2, 0);
      this.defender.leftShoulder.rotation.set(-1.6, 0, 0.5);
      this.defender.rightShoulder.rotation.set(-1.6, 0, -0.5);
    } else {
      // Blasted violently 300 cinematic meters down the valley!
      const blastP = clamp01((t - 16.35) / 1.65);
      this.defender.root.position.set(
        baseDefX + Math.pow(blastP, 0.85) * 300,
        2.2 + Math.sin(blastP * Math.PI) * 14,
        Math.sin(blastP * 8) * 1.8,
      );
      this.defender.root.rotation.set(blastP * 11, -Math.PI / 2 + blastP * 9, blastP * 13);
    }

    this.hudEffects.speedLinesAlpha = 0.88;
    const shake = 0.45 * (1 - clamp01((t - 16.5) / 1.5));

    if (t < 16.25) {
      // Camera behind & slightly beside VX showcasing colossal Wind Kamehameha dimension!
      _vCamPos.set(vxX - 5.2 + Math.sin(t * 58) * shake, 2.7 + Math.cos(t * 62) * shake, 5.4);
      _vC.set(vxX + 26, 1.5, 0);
      this.setCamera(_vCamPos, _vC, 58, 9, dt);
    } else {
      // Dramatic lateral cut showing opponent caught & blasted across 300m!
      const panP = clamp01((t - 16.25) / 1.75);
      _vCamPos.set(
        baseDefX + panP * 68 + Math.sin(t * 64) * shake * 1.4,
        4.2 + panP * 6.5 + Math.cos(t * 68) * shake,
        18 + panP * 26,
      );
      _vC.set(baseDefX + panP * 125, 2.4 + panP * 5, 0);
      this.setCamera(_vCamPos, _vC, 56, 8, dt);
    }
  }

  /**
   * CENA 6 — FINALIZAÇÃO (18–20s)
   * Wind beam fades -> rain slows -> VX lowers arms watching the distance -> close-up smile -> restore arena!
   */
  private updateScene6Finish(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.attacker.vxRig?.setExpression('confiante');
    this.audio.setRainVolume(0.03);

    const endP = clamp01((t - 18.0) / 2.0);
    // Fade wind beam rapidly over first 0.55s
    const fadeBeam = 1 - smoothstep(18.0, 18.6, t);
    this.windBeamGroup.visible = fadeBeam > 0.02;
    if (this.windBeamGroup.visible) {
      this.windBeamCore.scale.set(280, fadeBeam, fadeBeam);
      this.windBeamOuter.scale.set(280, fadeBeam, fadeBeam);
    }

    const vxX = this.vxBasePos.x + 3.4;
    this.attacker.root.position.set(vxX, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    const relax = smoothstep(18.0, 18.75, t);
    this.attacker.leftShoulder.rotation.set(-1.4 * (1 - relax), 0, 0.14);
    this.attacker.rightShoulder.rotation.set(-1.4 * (1 - relax), 0, -0.14);

    // Close-up on VX's confident face watching the devastation
    _vCamPos.set(vxX + 1.95, 1.62, 1.45);
    _vC.set(vxX, 1.54, 0);
    this.setCamera(_vCamPos, _vC, 34, 7, dt);

    // Smooth cinematic dissolve back to battle arena in final 0.45s
    this.hudEffects.fadeBlackAlpha = smoothstep(19.52, 19.98, t);
    void endP;
  }

  private updateInstancedEffects(t: number, dt: number): void {
    // 1. Embers
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) {
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.emberInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      e.life += dt;
      if (e.life >= e.maxLife) {
        e.active = false;
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.emberInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      e.pos.addScaledVector(e.vel, dt);
      const s = e.scale * (1 - e.life / e.maxLife);
      _mat4.compose(e.pos, _quat.identity(), _scaleVec.setScalar(Math.max(0.01, s)));
      this.emberInstanced.setMatrixAt(i, _mat4);
    }
    this.emberInstanced.instanceMatrix.needsUpdate = true;

    // 2. Torrential Rain (falls diagonally in Scene 3, then SPIRALS around VX in Scene 4, then swept into beam in Scene 5!)
    if (this.rainInstanced.visible) {
      const vxX = this.vxBasePos.x + 3.4;
      const inVortex = t >= 10.2 && t < 15.0;
      const inBeam = t >= 15.0 && t < 18.2;
      const rainFade = t >= 18.2 ? Math.max(0.15, 1 - (t - 18.2) * 0.55) : 1;

      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i];
        if (inVortex) {
          // Swirl rain in a dramatic vortex orbiting VX's body!
          d.orbitAngle += dt * (4.5 + (14 - d.orbitRadius) * 0.4);
          d.pos.x = vxX + Math.cos(d.orbitAngle) * d.orbitRadius;
          d.pos.z = Math.sin(d.orbitAngle) * d.orbitRadius;
          d.pos.y = (d.pos.y + dt * 4.5) % 18;
          _euler.set(0, -d.orbitAngle, 0.75);
        } else if (inBeam) {
          // Drag raindrops horizontally at extreme speed along the Wind Kamehameha!
          d.pos.x += dt * 78;
          if (d.pos.x > 85) d.pos.x = vxX - 6;
          _euler.set(0, 0, Math.PI * 0.47);
        } else {
          d.pos.y -= d.speed * dt;
          d.pos.x -= 4.5 * dt;
          if (d.pos.y < 0) {
            d.pos.y = 26 + Math.random() * 10;
            d.pos.x = vxX + (Math.random() - 0.5) * 52;
            d.pos.z = (Math.random() - 0.5) * 36;
          }
          _euler.set(0, 0, -0.18);
        }
        _quat.setFromEuler(_euler);
        _scaleVec.set(1, rainFade, 1);
        _mat4.compose(d.pos, _quat, _scaleVec);
        this.rainInstanced.setMatrixAt(i, _mat4);
      }
      this.rainInstanced.instanceMatrix.needsUpdate = true;
    }

    // 3. Steam Puffs
    for (let i = 0; i < this.steamPuffs.length; i++) {
      const s = this.steamPuffs[i];
      if (!s.active) {
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.steamInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.steamInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      const frac = s.life / s.maxLife;
      s.pos.addScaledVector(s.vel, dt);
      const sc = s.scale * (0.6 + frac * 1.8) * Math.sin(frac * Math.PI);
      _mat4.compose(s.pos, _quat.identity(), _scaleVec.setScalar(Math.max(0.01, sc)));
      this.steamInstanced.setMatrixAt(i, _mat4);
    }
    this.steamInstanced.instanceMatrix.needsUpdate = true;

    // 4. Flying Rock Chunks
    for (let i = 0; i < this.rocks.length; i++) {
      const r = this.rocks[i];
      if (!r.active) {
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.rockInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      r.vel.y -= 24 * dt;
      r.pos.addScaledVector(r.vel, dt);
      r.rot.x += r.rotSpeed.x * dt;
      r.rot.y += r.rotSpeed.y * dt;
      r.rot.z += r.rotSpeed.z * dt;
      if (r.pos.y < 0.25) {
        r.pos.y = 0.25;
        r.vel.y *= -0.35;
        r.vel.x *= 0.8;
      }
      _quat.setFromEuler(r.rot);
      _mat4.compose(r.pos, _quat, _scaleVec.setScalar(r.scale));
      this.rockInstanced.setMatrixAt(i, _mat4);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.audio.dispose();
    this.callbacks.setOriginalArenaVisible?.(true);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.camera.far = this.savedCameraFar;
    this.camera.fov = this.savedCameraFov;
    this.camera.updateProjectionMatrix();

    this.attacker.root.scale.copy(this.savedAttackerScale);
    this.defender.root.scale.copy(this.savedDefenderScale);
    this.attacker.root.visible = true;
    this.defender.root.visible = true;
    if (this.attacker.vxRig) {
      this.attacker.vxRig.frontHairGroup.rotation.set(0, 0, 0);
      this.attacker.vxRig.setExpression('neutra');
    }

    this.scene.remove(this.leftHandFlame, this.rightHandFlame, this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
