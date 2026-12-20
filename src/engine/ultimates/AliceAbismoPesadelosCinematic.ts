import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import { LeviathanAbismoModel } from './LeviathanAbismoModel';

export interface AliceCinematicHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
  aliceGlassShatterAlpha: number;
  aliceGlassShatterProgress: number;
  aliceWakeBlurAlpha: number;
  aliceWarpTintAlpha: number;
}

export interface AliceCinematicCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

interface AbyssBubble {
  pos: THREE.Vector3;
  speed: number;
  phase: number;
  scale: number;
}

interface WaterSplashDrop {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
}

interface PinkMote {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _quatEyePose = new THREE.Quaternion();
const _quatBreachPose = new THREE.Quaternion();
const _quatLerp = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const _scaleVec = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vEyeWorld = new THREE.Vector3();
const _vMouthWorld = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();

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

function createAbyssSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#020610');
  grad.addColorStop(0.32, '#081820');
  grad.addColorStop(0.56, '#142B38');
  grad.addColorStop(0.75, '#0B202C');
  grad.addColorStop(1.0, '#02070D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Heavy brooding overcast clouds across the dark ocean sky
  for (let i = 0; i < 42; i++) {
    const cx = (i * 83) % 512;
    const cy = 60 + ((i * 47) % 210);
    const rx = 55 + (i % 4) * 28;
    const ry = 14 + (i % 3) * 10;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, 'rgba(38, 59, 69, 0.44)');
    cg.addColorStop(1, 'rgba(5, 9, 14, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural psychological ocean-horror WebAudio synthesizer for Alice Superattack 1:
 * "Abismo dos Pesadelos".
 */
class AbismoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private waveSrc: AudioBufferSourceNode | null = null;
  private waveGain: GainNode | null = null;
  private heartbeatTimer: number | null = null;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.8;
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

  public startOceanHorrorBed(): void {
    if (this.droneOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(44, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 1.4);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.droneOsc = osc;
    this.droneGain = g;

    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (0.65 + 0.35 * Math.sin((i / len) * Math.PI * 2));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 360;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.16, now + 1.2);
    src.connect(filt);
    filt.connect(wg);
    wg.connect(this.masterGain);
    src.start(now);
    this.waveSrc = src;
    this.waveGain = wg;
  }

  public setSuspenseSilence(silent: boolean): void {
    if (!this.ctx || !this.droneGain || !this.waveGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(silent ? 0.03 : 0.2, now, 0.2);
    this.waveGain.gain.setTargetAtTime(silent ? 0.06 : 0.14, now, 0.2);
  }

  public startHeartbeats(): void {
    if (this.heartbeatTimer !== null || this.disposed) return;
    const pulse = () => {
      if (this.disposed) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      [0, 0.22].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.15);
        g.gain.setValueAtTime(idx === 0 ? 0.38 : 0.26, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
    };
    pulse();
    this.heartbeatTimer = window.setInterval(pulse, 820);
  }

  public stopHeartbeats(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public playIllusionShimmer(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [784, 932.33, 1174.66, 1567.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + i * 0.08 + 0.8);
      g.gain.setValueAtTime(0.11, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.85);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.9);
    });
  }

  public playEyeOpenDeepGroan(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(31, now + 2.4);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(150, now);
    filt.frequency.linearRampToValueAtTime(320, now + 1.2);
    filt.frequency.exponentialRampToValueAtTime(85, now + 2.5);
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.55);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.6);
  }

  public playMuffledAbyssRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.8);
    filt.type = 'lowpass';
    filt.frequency.value = 175;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.95);
  }

  public playLeviathanBreachSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // 1. Deafening abyssal Leviathan roar
    const rOsc = ctx.createOscillator();
    const rFilt = ctx.createBiquadFilter();
    const rG = ctx.createGain();
    rOsc.type = 'sawtooth';
    rOsc.frequency.setValueAtTime(128, now);
    rOsc.frequency.exponentialRampToValueAtTime(29, now + 2.0);
    rFilt.type = 'bandpass';
    rFilt.frequency.setValueAtTime(410, now);
    rFilt.frequency.exponentialRampToValueAtTime(110, now + 1.9);
    rG.gain.setValueAtTime(0.01, now);
    rG.gain.linearRampToValueAtTime(0.56, now + 0.14);
    rG.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    rOsc.connect(rFilt);
    rFilt.connect(rG);
    rG.connect(this.masterGain);
    rOsc.start(now);
    rOsc.stop(now + 2.15);

    // 2. Massive ocean column eruption splash noise
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1650, now);
    filt.frequency.exponentialRampToValueAtTime(260, now + 2.1);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.01, now);
    wg.gain.linearRampToValueAtTime(0.54, now + 0.12);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
    src.connect(filt);
    filt.connect(wg);
    wg.connect(this.masterGain);
    src.start(now);
  }

  public playJawSnapImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.36);
    g.gain.setValueAtTime(0.6, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playAliceEerieLaughAndShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const notes = [1174.66, 1046.5, 932.33, 783.99];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });

    const shatterAt = now + 0.9;
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.11));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.32, shatterAt);
    sg.gain.exponentialRampToValueAtTime(0.001, shatterAt + 0.45);
    src.connect(hp);
    hp.connect(sg);
    sg.connect(this.masterGain);
    src.start(shatterAt);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopHeartbeats();
    try {
      this.droneOsc?.stop();
    } catch {
      // ignore
    }
    try {
      this.waveSrc?.stop();
    } catch {
      // ignore
    }
    this.droneOsc = null;
    this.waveSrc = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

/**
 * Exclusive 22-second 3D oceanic psychological-horror cinematic for Alice Moura Superattack 1:
 * "Abismo dos Pesadelos" — Oceano Infinito & Articulated 250m Leviatã do Abismo.
 */
export class AliceAbismoPesadelosCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: AliceCinematicCallbacks;
  private readonly audio = new AbismoAudioEngine();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCameraFar: number;
  private readonly savedCameraFov: number;
  private readonly savedAttackerScale: THREE.Vector3;
  private readonly savedDefenderScale: THREE.Vector3;
  private readonly savedAttackerShadowVis: boolean;
  private readonly savedDefenderShadowVis: boolean;

  // Custom GLSL Displaced Ocean Surface (swell bulge + ripples + outward post-dive wave + foam!)
  private readonly oceanShaderMat: THREE.ShaderMaterial;
  private readonly rippleRings: THREE.Mesh[] = [];

  // Single Unified High-Craft Articulated 250-Meter 3D Leviatã do Abismo (NO floating separate eye!)
  private readonly leviathan: LeviathanAbismoModel;
  private readonly eyeRevealLight: THREE.PointLight;
  private readonly breachRimLight: THREE.DirectionalLight;

  // Breach Water Column, Foam Crown & Post-Dive Expanding Outward Wave Ring
  private readonly waterColumnMesh: THREE.Mesh;
  private readonly breachFoamRing: THREE.Mesh;
  private readonly outwardWaveMesh: THREE.Mesh;

  // Reusable Instanced Bubbles, Spray Droplets, & Pink Illusion Motes
  private readonly bubbleInstanced: THREE.InstancedMesh;
  private readonly bubbles: AbyssBubble[] = [];
  private readonly splashInstanced: THREE.InstancedMesh;
  private readonly splashDrops: WaterSplashDrop[] = [];
  private readonly pinkInstanced: THREE.InstancedMesh;
  private readonly pinkMotes: PinkMote[] = [];

  // Event guards
  private oceanSwapped = false;
  private shimmerPlayed = false;
  private suspenseTriggered = false;
  private eyeGroanPlayed = false;
  private muffledRoarPlayed = false;
  private breachPlayed = false;
  private jawSnapPlayed = false;
  private impactTriggered = false;
  private laughPlayed = false;
  private camInit = false;

  private readonly alicePos = new THREE.Vector3(-12.5, 0, 0);
  private readonly defenderPos = new THREE.Vector3(7.5, 0, 0);

  public readonly hudEffects: AliceCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    aliceGlassShatterAlpha: 0,
    aliceGlassShatterProgress: 0,
    aliceWakeBlurAlpha: 0,
    aliceWarpTintAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: AliceCinematicCallbacks,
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
    this.savedAttackerShadowVis = attacker.contactShadow.visible;
    this.savedDefenderShadowVis = defender.contactShadow.visible;

    this.camera.far = Math.max(this.savedCameraFar, 1400);
    this.camera.updateProjectionMatrix();

    this.envGroup.visible = false;
    this.scene.add(this.envGroup);

    // 1. Optimized Underwater & Surface Lighting Rig (wet specular highlights on Leviathan scales & golden iris!)
    const hemi = new THREE.HemisphereLight(0x6497b8, 0x030e17, 1.15);
    const moonDir = new THREE.DirectionalLight(0xaad5f2, 1.45);
    moonDir.position.set(-45, 95, 55);
    this.breachRimLight = new THREE.DirectionalLight(0x38bfd0, 0.85);
    this.breachRimLight.position.set(60, 35, -40);
    this.eyeRevealLight = new THREE.PointLight(0xe6ad36, 0, 68);
    this.eyeRevealLight.position.set(this.defenderPos.x, -4, 4);
    this.envGroup.add(hemi, moonDir, this.breachRimLight, this.eyeRevealLight);

    // 2. Infinite Overcast Horizonless Ocean Sky Dome
    const skyTex = this.trackTex(createAbyssSkyTexture());
    const skyGeom = this.trackGeom(new THREE.SphereGeometry(720, 24, 18));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, skyMat));

    // 3. Pitch-Black Abyssal Floor Deep Below (-260m)
    const abyssBottom = new THREE.Mesh(
      this.trackGeom(new THREE.CircleGeometry(640, 24)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x02050a })),
    );
    abyssBottom.rotation.x = -Math.PI / 2;
    abyssBottom.position.y = -260;
    this.envGroup.add(abyssBottom);

    // 4. Custom Animated GLSL Ocean Water Surface with Physical Leviathan Swell Dome & Outward Tsunami Wave!
    const oceanSegs = quality === 'high' ? 96 : quality === 'medium' ? 68 : 48;
    const oceanGeom = this.trackGeom(new THREE.PlaneGeometry(960, 960, oceanSegs, oceanSegs));
    oceanGeom.rotateX(-Math.PI / 2);
    this.oceanShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uTurbulence: { value: 0.25 },
          uFocusPos: { value: new THREE.Vector2(this.defenderPos.x, 0) },
          uRippleStrength: { value: 0 },
          uBulgeHeight: { value: 0 },
          uBulgeRadius: { value: 24.0 },
          uOutwardWaveRadius: { value: 0 },
          uOutwardWaveAmp: { value: 0 },
          uWindowClarity: { value: 0.55 },
        },
        vertexShader: `
          uniform float uTime;
          uniform float uTurbulence;
          uniform vec2 uFocusPos;
          uniform float uRippleStrength;
          uniform float uBulgeHeight;
          uniform float uBulgeRadius;
          uniform float uOutwardWaveRadius;
          uniform float uOutwardWaveAmp;
          varying vec3 vWorldPos;
          varying float vWave;
          varying float vFoam;
          void main() {
            vec3 pos = position;
            float w1 = sin(pos.x * 0.13 + uTime * 1.35) * cos(pos.z * 0.11 - uTime * 1.05);
            float w2 = sin((pos.x + pos.z) * 0.26 - uTime * 2.0) * 0.45;
            float d = length(pos.xz - uFocusPos);

            // Surface tremor ripples
            float rip = sin(d * 1.4 - uTime * 7.8) * exp(-d * 0.048) * uRippleStrength;

            // Physical dome swell pushed upward by the ascending 250m Leviathan!
            float bulgeNorm = exp(-(d * d) / max(1.0, uBulgeRadius * uBulgeRadius));
            float bulge = bulgeNorm * uBulgeHeight;

            // Massive outward-propagating tsunami wave rolling away after the dive!
            float waveBand = exp(-pow((d - uOutwardWaveRadius) / 13.5, 2.0));
            float outwardWave = waveBand * uOutwardWaveAmp;

            float h = (w1 + w2) * uTurbulence + rip * 0.55 + bulge + outwardWave;
            pos.y += h;
            vWave = h;
            vFoam = clamp(bulgeNorm * (uBulgeHeight * 0.16) + waveBand * (uOutwardWaveAmp * 0.22), 0.0, 1.0);

            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec2 uFocusPos;
          uniform float uWindowClarity;
          varying vec3 vWorldPos;
          varying float vWave;
          varying float vFoam;
          void main() {
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - abs(viewDir.y), 2.7);
            vec3 deepCol = vec3(0.015, 0.055, 0.095);
            vec3 midCol = vec3(0.045, 0.18, 0.26);
            vec3 sheenCol = vec3(0.36, 0.58, 0.72);
            vec3 foamCol = vec3(0.84, 0.94, 0.99);

            float shimmer = smoothstep(0.16, 0.58, vWave * 0.45 + sin(vWorldPos.x * 0.55 + uTime * 2.1) * 0.14);
            vec3 col = mix(deepCol, midCol, fresnel * 0.72 + shimmer * 0.26);
            col += sheenCol * fresnel * 0.42;

            // Seafoam streaks along rising dome & propagating tsunami wave crest
            float foamNoise = 0.65 + 0.35 * sin(vWorldPos.x * 1.1 + uTime * 3.0) * cos(vWorldPos.z * 1.1 - uTime * 2.4);
            float foamAmt = clamp(vFoam * foamNoise, 0.0, 0.92);
            col = mix(col, foamCol, foamAmt);

            // Clear translucent lens right over the opponent so the submerged Leviathan Eye glows eerily from below!
            float distFocus = length(vWorldPos.xz - uFocusPos);
            float baseAlpha = mix(uWindowClarity, 0.90, smoothstep(8.0, 44.0, distFocus));
            float alpha = clamp(mix(baseAlpha, 0.96, max(fresnel * 0.45, foamAmt)), 0.0, 0.98);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );
    const oceanMesh = new THREE.Mesh(oceanGeom, this.oceanShaderMat);
    oceanMesh.position.y = 0;
    oceanMesh.renderOrder = 4;
    this.envGroup.add(oceanMesh);

    // Expanding surface vibration rings around opponent's feet
    const ringGeom = this.trackGeom(new THREE.TorusGeometry(1.6, 0.09, 8, 32));
    ringGeom.rotateX(Math.PI / 2);
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    for (let i = 0; i < 4; i++) {
      const rm = new THREE.Mesh(ringGeom, ringMat);
      rm.position.set(this.defenderPos.x, 0.05, 0);
      rm.visible = false;
      this.envGroup.add(rm);
      this.rippleRings.push(rm);
    }

    // 5. High-Craft 250-Meter Articulated 3D Leviatã do Abismo (replaces both floating Eye AND old monster!)
    this.leviathan = new LeviathanAbismoModel(quality);
    this.leviathan.root.rotation.order = 'YXZ';
    this.leviathan.root.visible = false;
    this.envGroup.add(this.leviathan.root);

    // Precompute exact canonical orientation quaternions:
    // A) Eye-Reveal Pose (Scene 4): Rolled onto left flank so ONLY the right 12m eye faces straight UP toward opponent!
    _eulerTmp.set(0.24, -0.32, 1.28, 'YXZ');
    _quatEyePose.setFromEuler(_eulerTmp);
    // B) Vertical Breach Pose (Scene 5): Snout straight UP (+Y), 100° jaw opening in crisp heroic 3/4 profile to camera!
    _eulerTmp.set(-Math.PI / 2, -Math.PI * 0.44, 0, 'YXZ');
    _quatBreachPose.setFromEuler(_eulerTmp);

    // 6. Explosive Breach Water Column, Foam Crown & Outward Post-Dive Wave Ring
    const colGeom = this.trackGeom(new THREE.CylinderGeometry(11.0, 26.0, 52, 26, 1, true));
    const colMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xcbeeff,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.waterColumnMesh = new THREE.Mesh(colGeom, colMat);
    this.waterColumnMesh.position.set(this.defenderPos.x, 18, 0);
    this.waterColumnMesh.visible = false;
    this.waterColumnMesh.renderOrder = 5;
    this.envGroup.add(this.waterColumnMesh);

    const foamGeom = this.trackGeom(new THREE.TorusGeometry(18, 3.6, 10, 40));
    foamGeom.rotateX(Math.PI / 2);
    const foamMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.86, depthWrite: false }),
    );
    this.breachFoamRing = new THREE.Mesh(foamGeom, foamMat);
    this.breachFoamRing.position.set(this.defenderPos.x, 0.7, 0);
    this.breachFoamRing.visible = false;
    this.breachFoamRing.renderOrder = 5;
    this.envGroup.add(this.breachFoamRing);

    const outwardGeom = this.trackGeom(new THREE.TorusGeometry(22, 2.4, 10, 48));
    outwardGeom.rotateX(Math.PI / 2);
    const outwardMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.75, depthWrite: false }),
    );
    this.outwardWaveMesh = new THREE.Mesh(outwardGeom, outwardMat);
    this.outwardWaveMesh.position.set(this.defenderPos.x, 1.2, 0);
    this.outwardWaveMesh.visible = false;
    this.outwardWaveMesh.renderOrder = 5;
    this.envGroup.add(this.outwardWaveMesh);

    // 7. Reusable Instanced Rising Bubbles, Water Spray Droplets, & Scene 1 Pink Illusion Motes
    const bubbleCount = quality === 'low' ? 55 : 115;
    const bubbleGeom = this.trackGeom(new THREE.SphereGeometry(0.22, 8, 6));
    const bubbleMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.56, depthWrite: false }),
    );
    this.bubbleInstanced = new THREE.InstancedMesh(bubbleGeom, bubbleMat, bubbleCount);
    this.bubbleInstanced.frustumCulled = false;
    this.envGroup.add(this.bubbleInstanced);
    for (let i = 0; i < bubbleCount; i++) {
      this.bubbles.push({
        pos: new THREE.Vector3(
          this.defenderPos.x + (Math.random() - 0.5) * 40,
          -Math.random() * 55,
          (Math.random() - 0.5) * 40,
        ),
        speed: 1.9 + Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
        scale: 0.5 + Math.random() * 1.5,
      });
    }

    const splashCount = quality === 'low' ? 80 : 165;
    const splashGeom = this.trackGeom(new THREE.SphereGeometry(0.68, 7, 6));
    const splashMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.82 }),
    );
    this.splashInstanced = new THREE.InstancedMesh(splashGeom, splashMat, splashCount);
    this.splashInstanced.frustumCulled = false;
    this.envGroup.add(this.splashInstanced);
    for (let i = 0; i < splashCount; i++) {
      this.splashDrops.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), scale: 1 });
    }

    const pinkCount = quality === 'low' ? 36 : 70;
    const pinkGeom = this.trackGeom(new THREE.OctahedronGeometry(0.08, 0));
    const pinkMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    this.pinkInstanced = new THREE.InstancedMesh(pinkGeom, pinkMat, pinkCount);
    this.pinkInstanced.frustumCulled = false;
    this.scene.add(this.pinkInstanced);
    for (let i = 0; i < pinkCount; i++) {
      this.pinkMotes.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, active: false });
    }

    // Initial placement
    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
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

  private enterInfiniteOcean(): void {
    if (this.oceanSwapped) return;
    this.oceanSwapped = true;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = new THREE.Color(0x05101b);
    this.scene.fog = new THREE.FogExp2(0x05131f, 0.0052);
    this.attacker.contactShadow.visible = false;
    this.defender.contactShadow.visible = false;
    this.audio.startOceanHorrorBed();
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

  private emitPinkMote(origin: THREE.Vector3): void {
    for (const m of this.pinkMotes) {
      if (!m.active) {
        m.active = true;
        m.pos.set(
          origin.x + (Math.random() - 0.5) * 0.45,
          origin.y + (Math.random() - 0.5) * 0.45,
          origin.z + (Math.random() - 0.5) * 0.45,
        );
        m.vel.set((Math.random() - 0.5) * 0.8, 0.45 + Math.random() * 0.9, (Math.random() - 0.5) * 0.8);
        m.life = 0;
        m.maxLife = 1.1;
        return;
      }
    }
  }

  private triggerBreachSplash(intensity = 1.0): void {
    for (let i = 0; i < this.splashDrops.length; i++) {
      const d = this.splashDrops[i];
      const ang = (i / this.splashDrops.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = (12 + Math.random() * 28) * intensity;
      d.active = true;
      d.pos.set(
        this.defenderPos.x + Math.cos(ang) * (10 + Math.random() * 8),
        1.5 + Math.random() * 9,
        Math.sin(ang) * (10 + Math.random() * 8),
      );
      d.vel.set(Math.cos(ang) * spd, (22 + Math.random() * 30) * intensity, Math.sin(ang) * spd);
      d.scale = 0.75 + Math.random() * 1.65;
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(22, elapsed));
    this.oceanShaderMat.uniforms.uTime.value = t;
    this.oceanShaderMat.uniforms.uTurbulence.value =
      t >= 14.2 && t < 18.8
        ? 1.25
        : t >= 18.8
          ? THREE.MathUtils.lerp(1.15, 0.14, smoothstep(18.8, 21.4, t))
          : t >= 12 && t < 14.2
            ? 0.55
            : 0.26;
    this.oceanShaderMat.uniforms.uRippleStrength.value = t >= 12.2 && t < 17.5 ? 1.0 : 0.0;
    this.oceanShaderMat.uniforms.uBulgeHeight.value = 0;
    this.oceanShaderMat.uniforms.uOutwardWaveAmp.value = 0;
    this.oceanShaderMat.uniforms.uWindowClarity.value = t >= 9.4 && t < 15.6 ? 0.36 : 0.56;

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.34;
    this.hudEffects.fadeBlackAlpha = 0;
    this.hudEffects.aliceGlassShatterAlpha = 0;
    this.hudEffects.aliceGlassShatterProgress = 0;
    this.hudEffects.aliceWakeBlurAlpha = 0;
    this.hudEffects.aliceWarpTintAlpha = 0;

    if (t < 3.0) {
      this.updateScene1Activation(t, dt);
    } else if (t < 7.0) {
      this.updateScene2FearOfDepths(t, dt);
    } else if (t < 10.0) {
      this.updateScene3AliceWarning(t, dt);
    } else if (t < 14.0) {
      this.updateScene4GiantEye(t, dt);
    } else if (t < 19.0) {
      this.updateScene5Leviathan(t, dt);
    } else {
      this.updateScene6IllusionistSmile(t, dt);
    }

    this.updateInstancedParticles(t, dt);
  }

  /**
   * CENA 1 — ATIVAÇÃO DA ILUSÃO (0–3s)
   */
  private updateScene1Activation(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);

    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const extP = smoothstep(0.6, 1.8, t);
    this.attacker.rightShoulder.rotation.set(-1.45 * extP, 0.1 * extP, -0.1 * extP);
    this.attacker.head.rotation.set(-0.04, 0, 0.08 * extP);

    if (t >= 0.7) {
      if (!this.shimmerPlayed) {
        this.shimmerPlayed = true;
        this.audio.playIllusionShimmer();
      }
      this.attacker.root.updateMatrixWorld(true);
      this.attacker.rightHand.getWorldPosition(_vA);
      this.emitPinkMote(_vA);
      this.emitPinkMote(_vA);
    }

    if (t >= 1.55) {
      const wp = clamp01((t - 1.55) / 1.15);
      this.hudEffects.aliceWarpTintAlpha = Math.sin(wp * Math.PI) * 0.72;
    }
    if (t >= 2.1 && !this.oceanSwapped) {
      this.enterInfiniteOcean();
    }

    if (t < 1.35) {
      _vCamPos.set(this.alicePos.x + 1.85, 1.48, 1.25);
      _vB.set(this.alicePos.x, 1.44, 0);
      this.setCamera(_vCamPos, _vB, 32, t < 0.1 ? 0 : 7, dt);
    } else {
      this.attacker.root.updateMatrixWorld(true);
      this.attacker.rightHand.getWorldPosition(_vA);
      _vCamPos.set(_vA.x + 1.1, _vA.y + 0.15, _vA.z + 1.35);
      this.setCamera(_vCamPos, _vA, 34, 8, dt);
    }
  }

  /**
   * CENA 2 — MEDO DAS PROFUNDEZAS (3–7s)
   * The real 250m articulated Leviatã glides slowly deep beneath the dark ocean surface
   * (partially shrouded by underwater fog) so the opponent sees a colossal organic silhouette passing below!
   */
  private updateScene2FearOfDepths(t: number, dt: number): void {
    if (!this.oceanSwapped) this.enterInfiniteOcean();
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);

    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Real 3D Leviathan gliding slowly deep below (-54m) with slow swimming spine wave & closed eyelids!
    const swimP = clamp01((t - 3.0) / 4.0);
    this.leviathan.root.visible = true;
    this.leviathan.root.position.set(this.defenderPos.x - 10, -54, -85 + swimP * 145);
    this.leviathan.root.rotation.set(0.06, 0.12, 0, 'YXZ');
    this.leviathan.applyAnimation({
      time: t,
      swimFreq: 1.15,
      swimAmp: 0.16,
      finFlapFreq: 0.9,
      finFlapAmp: 0.24,
      jawOpen: 0.0,
      eyelidOpen: 0.0,
      pupilConstriction: 0.2,
      bioPulse: 0.18,
    });

    const lookAround = Math.sin((t - 3.0) * 3.8);
    const stepBack = smoothstep(5.9, 6.95, t);
    this.defender.root.position.set(this.defenderPos.x + stepBack * 1.2, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    if (t < 4.55) {
      this.defender.head.rotation.y = lookAround * 0.85;
      const panP = clamp01((t - 3.0) / 1.55);
      const ang = THREE.MathUtils.lerp(-0.9, 0.55, panP);
      _vCamPos.set(this.defenderPos.x + Math.sin(ang) * 19, 6.4, Math.cos(ang) * 19);
      _vA.set(0, 1.0, 0);
      this.setCamera(_vCamPos, _vA, 56, 6, dt);
    } else if (t < 5.3) {
      this.defender.head.rotation.x = 0.65;
      _vCamPos.set(this.defenderPos.x - 1.6, 0.55, 1.9);
      _vA.set(this.defenderPos.x, 0.15, 0);
      this.setCamera(_vCamPos, _vA, 40, 9, dt);
    } else {
      // 1st-person POV looking straight down into the abyss as the real 250m Leviathan glides silently below!
      this.defender.head.rotation.x = 0.85;
      _vCamPos.set(this.defenderPos.x, 1.68, 0.12);
      _vA.set(this.defenderPos.x, -46, -6);
      this.setCamera(_vCamPos, _vA, 62, 10, dt);
      this.hudEffects.vignetteAlpha = 0.6;
    }
  }

  /**
   * CENA 3 — O AVISO DE ALICE (7–10s)
   * Alice tilts head & warns: "Eu não queria ser você agora." -> silence + heartbeats ->
   * camera slowly plunges beneath the water toward the colossal dark submerged head!
   */
  private updateScene3AliceWarning(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);

    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.attacker.head.rotation.set(
      smoothstep(8.7, 9.6, t) * 0.35,
      0,
      0.16 * smoothstep(7.0, 7.9, t),
    );

    this.defender.root.position.set(this.defenderPos.x, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.head.rotation.x = smoothstep(8.8, 9.6, t) * 0.72;

    // Position the real Leviathan directly beneath the opponent with its thick eyelid CLOSED (looks like abyssal rock!)
    this.positionLeviathanForEyeReveal(t, 0.0, 0.15);

    if (t >= 8.75 && !this.suspenseTriggered) {
      this.suspenseTriggered = true;
      this.audio.setSuspenseSilence(true);
      this.audio.startHeartbeats();
    }

    if (t < 9.1) {
      _vCamPos.set(this.alicePos.x + 1.65, 1.46, 1.15);
      _vA.set(this.alicePos.x, 1.42, 0);
      this.setCamera(_vCamPos, _vA, 32, 7, dt);
    } else {
      // Camera slowly dives below the surface toward the dark closed armored eyelid structure!
      const diveP = smoothstep(9.1, 10.0, t);
      this.leviathan.getEyeWorldPosition(1, _vEyeWorld);
      _vCamPos.set(
        this.defenderPos.x - 5.5,
        THREE.MathUtils.lerp(1.5, -4.8, diveP),
        THREE.MathUtils.lerp(7.5, 13.5, diveP),
      );
      _vA.set(_vEyeWorld.x, THREE.MathUtils.lerp(-2, _vEyeWorld.y, diveP), _vEyeWorld.z);
      this.setCamera(_vCamPos, _vA, 52, 7, dt);
    }
  }

  /**
   * Positions the actual 250m 3D Leviathan tilted in abyssal fog so ONLY its single 12-meter
   * right eye faces straight UP directly beneath the opponent (rest of body hidden in darkness!).
   */
  private positionLeviathanForEyeReveal(t: number, eyelidOpen: number, pupilConstriction: number): void {
    this.leviathan.root.visible = true;
    this.leviathan.root.quaternion.copy(_quatEyePose);
    this.leviathan.applyAnimation({
      time: t,
      swimFreq: 0.75,
      swimAmp: 0.07,
      finFlapFreq: 0.55,
      finFlapAmp: 0.12,
      jawOpen: 0.0,
      eyelidOpen,
      pupilConstriction,
      bioPulse: 0.05 + eyelidOpen * 0.25,
    });
    // Seat the REAL right 12m eye directly underneath the opponent at y = -13.5m!
    _vB.set(this.defenderPos.x, -13.5 + eyelidOpen * 1.4, 0);
    this.leviathan.alignEyeToWorldPosition(1, _vB);
  }

  /**
   * CENA 4 — CORREÇÃO DA CENA DO OLHO (10–14s)
   * The eye is PART OF THE REAL 3D LEVIATHAN SKULL (no separate floating sphere!):
   * - Starts as a colossal dark structure (closed armored eyelid) hidden in deep fog
   * - Thick eyelid slowly opens -> reveals luminous 12m golden iris (#E6AD36) & wet cornea
   * - Vertical slit pupil independently rotates & constricts to lock onto the opponent above
   * - Camera ascends to top-down view: tiny opponent atop ONE massive glowing golden eye!
   */
  private updateScene4GiantEye(t: number, dt: number): void {
    this.resetJoints(this.defender);
    this.defender.root.position.set(this.defenderPos.x, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    // Deepen abyssal fog during Scene 4 so ONLY the single colossal 12m eye & immediate armored brow are visible!
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = damp(this.scene.fog.density, 0.017, 5, dt);
    }

    const openP = smoothstep(10.45, 11.95, t);
    const focusP = smoothstep(11.35, 12.6, t);
    this.positionLeviathanForEyeReveal(t, openP, THREE.MathUtils.lerp(0.18, 0.94, focusP));

    // Independent vertical slit pupil tracks & locks directly onto the opponent above!
    this.leviathan.getEyeWorldPosition(1, _vEyeWorld);
    const scanOffset = Math.sin(t * 2.6) * 9.5 * (1 - focusP);
    _vA.set(this.defenderPos.x + scanOffset, 1.5, Math.cos(t * 2.1) * 5.0 * (1 - focusP));
    this.leviathan.aimPupilsAtWorld(_vA, clamp01(dt * 8));

    this.eyeRevealLight.position.set(_vEyeWorld.x, _vEyeWorld.y + 7.5, _vEyeWorld.z + 2.0);
    this.eyeRevealLight.intensity = openP * 11.5;

    if (t >= 10.35 && !this.eyeGroanPlayed) {
      this.eyeGroanPlayed = true;
      this.audio.playEyeOpenDeepGroan();
    }
    if (t >= 13.15 && !this.muffledRoarPlayed) {
      this.muffledRoarPlayed = true;
      this.audio.playMuffledAbyssRoar();
    }

    // Trembling water ripples around opponent's feet
    const panic = smoothstep(12.0, 13.85, t);
    this.rippleRings.forEach((rm, idx) => {
      rm.visible = t >= 12.15;
      const cyc = (t * 1.65 + idx * 0.25) % 1;
      rm.scale.setScalar(0.5 + cyc * 5.6);
    });

    this.defender.head.rotation.set(0.68, Math.sin(t * 14) * 0.25 * panic, 0);
    this.defender.leftShoulder.rotation.set(-1.35 * panic, 0, 0.5 * panic);
    this.defender.rightShoulder.rotation.set(-1.35 * panic, 0, -0.5 * panic);
    this.defender.pelvis.position.x = Math.sin(t * 32) * 0.05 * panic;

    if (t < 11.98) {
      // Underwater close-up: dark seafloor-like armored eyelid slowly peels open revealing the 12m golden iris!
      _vCamPos.set(_vEyeWorld.x - 5.5, _vEyeWorld.y + 11.5, _vEyeWorld.z + 11.5);
      this.setCamera(_vCamPos, _vEyeWorld, 48, 6, dt);
      this.hudEffects.vignetteAlpha = 0.68;
    } else if (t < 13.15) {
      // Top-down vertiginous shot: tiny opponent standing on the surface above the single colossal golden eye!
      _vCamPos.set(this.defenderPos.x + 1.8, 26.5, 7.5);
      _vA.set(this.defenderPos.x, -7.5, 0);
      this.setCamera(_vCamPos, _vA, 56, 8, dt);
    } else {
      // Tense trembling close-up on the opponent's frightened face!
      const vib = 0.08 * panic;
      _vCamPos.set(
        this.defenderPos.x - 1.9 + Math.sin(t * 48) * vib,
        1.55 + Math.cos(t * 52) * vib,
        1.35,
      );
      _vA.set(this.defenderPos.x, 1.48, 0);
      this.setCamera(_vCamPos, _vA, 34, 12, dt);
    }
  }

  /**
   * CENA 5 — CORREÇÃO DA CENA EM QUE O MONSTRO ENGOLE O ADVERSÁRIO (14–19s)
   * 1. Animated 3D head/body rotation aligning the colossal jaws directly below the opponent (14.0–15.3s)
   * 2. Vertical ascent + progressive ~100° jaw opening + rising physical ocean dome & waves (15.3–16.0s)
   * 3. Terrified opponent face close-up -> rapid camera pull-back (15.35–16.05s)
   * 4. Explosive surface breach: jaws surge PAST opponent height, opponent visually enters the dark oral cavity,
   *    hidden ONLY once completely inside the mouth (t >= 17.02s), then jaws snap shut (25% Max HP ONCE at 17.12s!)
   * 5. Immediate dive back into the abyss + huge outward-propagating ocean wave!
   */
  private updateScene5Leviathan(t: number, dt: number): void {
    this.audio.stopHeartbeats();
    this.audio.setSuspenseSilence(false);

    // Open atmospheric visibility so the full colossal breaching silhouette reads clearly against the stormy sky!
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = damp(this.scene.fog.density, 0.0038, 6, dt);
    }

    this.resetJoints(this.attacker);
    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0); // Alice remains completely calm & immobile!

    this.leviathan.root.visible = true;
    const s5 = t - 14.0; // 0 .. 5s

    // 1. Animated Orientation Transition (14.0–15.25s):
    // Smoothly rotates the Leviathan from its tilted Eye-Reveal pose -> Vertical Ambush Breach pose!
    const turnP = smoothstep(0.0, 1.25, s5);
    _quatLerp.slerpQuaternions(_quatEyePose, _quatBreachPose, turnP);
    this.leviathan.root.quaternion.copy(_quatLerp);

    // 2. Vertical Trajectory & Progressive ~100° Jaw Opening + Decisive Snap Shut!
    // Reference: mouthCavityAnchor is +24.5m along snout axis; snoutTipAnchor is +56m along snout axis!
    let targetMouthY = -28;
    let jawOpen = 0.0;
    let swimFreq = 2.2;
    let swimAmp = 0.22;
    let finAmp = 0.35;

    if (s5 < 1.25) {
      // Phase A (14.0–15.25s): Turning & positioning directly below the opponent in the depths
      targetMouthY = THREE.MathUtils.lerp(-24, -64, turnP);
      jawOpen = smoothstep(0.45, 1.25, s5) * 0.35;
      swimFreq = 2.4;
      swimAmp = 0.24;
      finAmp = 0.42;
    } else if (s5 < 2.0) {
      // Phase B (15.25–16.0s): Rapid vertical ascent! Jaws open progressively toward ~100°, ocean domes up!
      const climbP = (s5 - 1.25) / 0.75;
      targetMouthY = THREE.MathUtils.lerp(-64, -26, Math.pow(climbP, 1.25));
      jawOpen = THREE.MathUtils.lerp(0.35, 0.94, climbP);
      swimFreq = 3.8;
      swimAmp = 0.32;
      finAmp = 0.56;
    } else if (s5 < 3.35) {
      // Phase C (16.0–17.35s): EXPLOSIVE SURFACE BREACH!
      // At s5=2.0 (t=16.0s): snout tip (~mouthY+31.5) bursts out of y=0!
      // At s5=2.95 (t=16.95s): mouthCavityAnchor reaches y=+6.2m, enveloping the opponent completely inside the open maw
      // while the colossal snout tip towers +37m above the ocean!
      const brP = (s5 - 2.0) / 1.35;
      targetMouthY = THREE.MathUtils.lerp(-26, 7.8, Math.sin(Math.min(1, brP * 1.08) * Math.PI * 0.5));
      if (t < 17.0) {
        jawOpen = THREE.MathUtils.lerp(0.94, 1.0, smoothstep(16.0, 16.55, t)); // FULL ~100° gape!
      } else {
        // Powerful snap-shut right after opponent is completely inside the dark oral cavity!
        jawOpen = THREE.MathUtils.lerp(1.0, 0.03, smoothstep(17.0, 17.28, t));
      }
      swimFreq = 3.2;
      swimAmp = 0.22;
      finAmp = 0.48;

      if (!this.breachPlayed) {
        this.breachPlayed = true;
        this.audio.playLeviathanBreachSplash();
        this.triggerBreachSplash(1.1);
        this.hudEffects.flashAlpha = 0.62;
      }
      if (t >= 17.06 && !this.jawSnapPlayed) {
        this.jawSnapPlayed = true;
        this.audio.playJawSnapImpact();
      }
      if (t >= 17.12 && !this.impactTriggered) {
        this.impactTriggered = true;
        this.callbacks.onImpactApplyDamage();
        this.hudEffects.flashAlpha = 0.85;
      }
    } else {
      // Phase D (17.35–19.0s): Immediate heavy plunge back into the infinite abyss!
      const sinkP = clamp01((s5 - 3.35) / 1.65);
      targetMouthY = THREE.MathUtils.lerp(7.8, -145, Math.pow(sinkP, 1.55));
      jawOpen = 0.03;
      swimFreq = 3.6;
      swimAmp = 0.34;
      finAmp = 0.38;
    }

    // Apply synchronized full-body skeletal animations
    this.leviathan.applyAnimation({
      time: t,
      swimFreq,
      swimAmp,
      finFlapFreq: swimFreq * 0.82,
      finFlapAmp: finAmp,
      jawOpen,
      eyelidOpen: 1.0,
      pupilConstriction: 0.96,
      bioPulse: 0.65,
    });

    // Align the REAL mouthCavityAnchor directly along the opponent's vertical column (x = defenderPos.x, z = 0)
    // so the opponent NEVER clips the skull, jaw, or teeth and enters straight into the cavernous mouth!
    this.leviathan.getMouthCavityWorldPosition(_vMouthWorld);
    this.leviathan.root.position.x += this.defenderPos.x - _vMouthWorld.x;
    this.leviathan.root.position.y += targetMouthY - _vMouthWorld.y;
    this.leviathan.root.position.z += 0 - _vMouthWorld.z;
    this.leviathan.root.updateMatrixWorld(true);

    // Keep golden eye spotlight illuminating the breaching head subtly
    this.leviathan.getEyeWorldPosition(1, _vEyeWorld);
    this.eyeRevealLight.position.set(_vEyeWorld.x, _vEyeWorld.y + 4, _vEyeWorld.z + 10);
    this.eyeRevealLight.intensity = t < 17.6 ? 5.5 : damp(this.eyeRevealLight.intensity, 0, 5, dt);

    // 3. Ocean Surface Bulge / Displaced Swell & Post-Dive Expanding Tsunami Wave!
    const bulgeEnv =
      t < 16.25
        ? smoothstep(14.8, 16.05, t)
        : 1 - smoothstep(16.25, 17.5, t);
    this.oceanShaderMat.uniforms.uBulgeHeight.value = bulgeEnv * 5.2;
    this.oceanShaderMat.uniforms.uBulgeRadius.value = 22.0 + bulgeEnv * 10.0;

    if (t >= 17.15) {
      const waveP = clamp01((t - 17.15) / 3.8);
      this.oceanShaderMat.uniforms.uOutwardWaveRadius.value = 14 + waveP * 165;
      this.oceanShaderMat.uniforms.uOutwardWaveAmp.value = Math.sin(Math.min(1, waveP * 1.4) * Math.PI) * 5.8;
    }

    // 4. Opponent Motion & Exact Inside-Mouth Visibility Cutoff!
    // Opponent rides the rising water dome into the open jaws and stays 100% VISIBLE until COMPLETELY inside the dark cavity (t >= 17.02s)!
    const insideMouth = t >= 17.02;
    this.defender.root.visible = !insideMouth;
    if (!insideMouth) {
      const domeRideY = smoothstep(14.9, 16.2, t) * 4.8 + smoothstep(16.2, 16.98, t) * 1.4;
      this.defender.root.position.set(this.defenderPos.x, domeRideY, 0);
      this.defender.head.rotation.x = 0.85;
      this.defender.leftShoulder.rotation.set(-2.3, 0, 0.75);
      this.defender.rightShoulder.rotation.set(-2.3, 0, -0.75);
      this.defender.torso.rotation.x = -0.22 * smoothstep(16.0, 16.95, t);
    }

    // 5. Explosive Water Column, Breach Foam Ring, & Outward Wave Crest Mesh
    const colVis = t >= 15.92 && t < 18.85;
    this.waterColumnMesh.visible = colVis;
    this.breachFoamRing.visible = colVis;
    if (colVis) {
      const cp = clamp01((t - 15.92) / 2.93);
      const env = Math.sin(cp * Math.PI);
      this.waterColumnMesh.scale.set(0.95 + cp * 0.95, Math.max(0.05, env * 1.35), 0.95 + cp * 0.95);
      this.breachFoamRing.scale.setScalar(0.85 + cp * 4.4);
      (this.breachFoamRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - cp) * 0.86);
    }

    const outWaveVis = t >= 17.25;
    this.outwardWaveMesh.visible = outWaveVis;
    if (outWaveVis) {
      const wp = clamp01((t - 17.25) / 3.6);
      this.outwardWaveMesh.scale.set(0.8 + wp * 6.5, 1.0 - wp * 0.5, 0.8 + wp * 6.5);
      (this.outwardWaveMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - wp) * 0.72);
    }

    // 6. Camera Choreography:
    // 14.0–15.35s: Underwater wide angle showing the Leviathan rotating & aligning its jaws upward below the opponent!
    // 15.35–15.95s: Terrified close-up on the opponent's face as the ocean domes upward beneath them!
    // 15.95–19.0s: Rapid pull-back to monumental wide shot: full 100° open jaws breach, swallow, snap shut, & dive!
    if (t < 15.35) {
      this.leviathan.getMouthCavityWorldPosition(_vMouthWorld);
      _vCamPos.set(this.defenderPos.x - 28, -22, 42);
      _vA.set(this.defenderPos.x, _vMouthWorld.y + 12, 0);
      this.setCamera(_vCamPos, _vA, 62, 7, dt);
    } else if (t < 15.95) {
      const vib = 0.09;
      const oppY = this.defender.root.position.y;
      _vCamPos.set(
        this.defenderPos.x - 1.85 + Math.sin(t * 50) * vib,
        oppY + 1.6 + Math.cos(t * 54) * vib,
        1.55,
      );
      _vA.set(this.defenderPos.x, oppY + 1.48, 0);
      this.setCamera(_vCamPos, _vA, 34, 15, dt);
    } else {
      const shake = t < 17.45 ? 1.2 : 0.2;
      const pullP = smoothstep(15.95, 16.38, t);
      _vCamPos.set(
        THREE.MathUtils.lerp(this.defenderPos.x - 10, this.alicePos.x - 14, pullP) + Math.sin(t * 52) * shake,
        THREE.MathUtils.lerp(9, 17.5, pullP) + Math.cos(t * 56) * shake,
        THREE.MathUtils.lerp(32, 74, pullP),
      );
      this.leviathan.getMouthCavityWorldPosition(_vMouthWorld);
      const lookY = t < 17.6 ? Math.max(8, _vMouthWorld.y + 10) : THREE.MathUtils.lerp(12, 3.5, smoothstep(17.6, 18.9, t));
      _vA.set(this.defenderPos.x - 2.5, lookY, 0);
      this.setCamera(_vCamPos, _vA, 58, 9, dt);
      this.hudEffects.speedLinesAlpha = t < 17.35 ? 0.58 : 0;
    }
  }

  /**
   * CENA 6 — FINALIZAÇÃO CINEMATOGRÁFICA (19–22s)
   * Huge wave rolls away into the distance -> ocean slowly returns to calm ->
   * Alice remains immobile & smiling -> camera approaches Alice's face -> illusion shatters back to real arena!
   */
  private updateScene6IllusionistSmile(t: number, dt: number): void {
    this.leviathan.root.visible = false;
    this.waterColumnMesh.visible = false;
    this.breachFoamRing.visible = false;
    this.eyeRevealLight.intensity = 0;
    this.rippleRings.forEach((r) => {
      r.visible = false;
    });

    // Huge outward wave continues rolling away across the dark ocean & settles to calm!
    const calmP = smoothstep(19.0, 21.0, t);
    const waveP = clamp01((t - 17.15) / 3.8);
    this.oceanShaderMat.uniforms.uOutwardWaveRadius.value = 14 + waveP * 185;
    this.oceanShaderMat.uniforms.uOutwardWaveAmp.value = (1 - calmP) * 3.8;
    this.outwardWaveMesh.visible = calmP < 0.96;
    if (this.outwardWaveMesh.visible) {
      this.outwardWaveMesh.scale.set(0.8 + waveP * 7.8, 0.55, 0.8 + waveP * 7.8);
      (this.outwardWaveMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - calmP) * 0.58);
    }

    this.resetJoints(this.attacker);
    this.attacker.root.position.copy(this.alicePos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.attacker.head.rotation.set(-0.04, 0, -0.1);

    if (t >= 19.85 && !this.laughPlayed) {
      this.laughPlayed = true;
      this.audio.playAliceEerieLaughAndShatter();
    }

    // Start showing the massive receding wave behind calm Alice (19.0–19.7s), then smoothly zoom onto Alice's smiling face!
    const zP = smoothstep(19.0, 21.35, t);
    _vCamPos.set(
      this.alicePos.x + THREE.MathUtils.lerp(4.4, 1.45, zP),
      THREE.MathUtils.lerp(2.1, 1.48, zP),
      THREE.MathUtils.lerp(3.6, 1.05, zP),
    );
    _vA.set(this.alicePos.x, 1.44, 0);
    this.setCamera(_vCamPos, _vA, THREE.MathUtils.lerp(42, 32, zP), 6, dt);

    if (t >= 20.8) {
      const sp = clamp01((t - 20.8) / 1.18);
      this.hudEffects.aliceGlassShatterAlpha = Math.sin(sp * Math.PI);
      this.hudEffects.aliceGlassShatterProgress = sp;
      this.hudEffects.fadeBlackAlpha = smoothstep(21.45, 21.98, t);
    }
  }

  private updateInstancedParticles(t: number, dt: number): void {
    // 1. Rising abyssal bubbles
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.pos.y += b.speed * dt;
      b.pos.x += Math.sin(t * 2.5 + b.phase) * 0.45 * dt;
      if (b.pos.y > -0.15) {
        b.pos.y = -52;
        b.pos.x = this.defenderPos.x + (Math.random() - 0.5) * 40;
      }
      _mat4.compose(b.pos, _quat.identity(), _scaleVec.setScalar(b.scale));
      this.bubbleInstanced.setMatrixAt(i, _mat4);
    }
    this.bubbleInstanced.instanceMatrix.needsUpdate = true;

    // 2. Reusable breach water spray droplets
    for (let i = 0; i < this.splashDrops.length; i++) {
      const d = this.splashDrops[i];
      if (!d.active) {
        _mat4.compose(_vA.set(0, -300, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.splashInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      d.vel.y -= 28 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.pos.y < -1) {
        d.active = false;
        _mat4.compose(_vA.set(0, -300, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.splashInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      _mat4.compose(d.pos, _quat.identity(), _scaleVec.setScalar(d.scale));
      this.splashInstanced.setMatrixAt(i, _mat4);
    }
    this.splashInstanced.instanceMatrix.needsUpdate = true;

    // 3. Pink illusion motes
    for (let i = 0; i < this.pinkMotes.length; i++) {
      const m = this.pinkMotes[i];
      if (!m.active) {
        _mat4.compose(_vA.set(0, -300, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.pinkInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        _mat4.compose(_vA.set(0, -300, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.pinkInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      m.pos.addScaledVector(m.vel, dt);
      const sc = 1 - m.life / m.maxLife;
      _mat4.compose(m.pos, _quat.identity(), _scaleVec.setScalar(Math.max(0.01, sc)));
      this.pinkInstanced.setMatrixAt(i, _mat4);
    }
    this.pinkInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.audio.dispose();
    this.leviathan.dispose();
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
    this.attacker.contactShadow.visible = this.savedAttackerShadowVis;
    this.defender.contactShadow.visible = this.savedDefenderShadowVis;

    this.scene.remove(this.pinkInstanced, this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
