import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import type { VxCinematicCallbacks, VxCinematicHudEffects } from './VxSupremaciaElementalCinematic';

interface CloudCluster {
  group: THREE.Group;
  basePos: THREE.Vector3;
  blastDir: THREE.Vector3;
}

interface FireEmber {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface DragonSegment {
  group: THREE.Group;
  core: THREE.Mesh;
  flameRidge: THREE.Mesh;
  baseRadius: number;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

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

function createSunsetCloudSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#091a3a'); // deep stratospheric azure
  g.addColorStop(0.28, '#1d4ed8'); // crisp high-altitude blue
  g.addColorStop(0.52, '#38bdf8');
  g.addColorStop(0.68, '#fbbf24'); // golden dusk horizon band
  g.addColorStop(0.82, '#f97316');
  g.addColorStop(1.0, '#1e293b'); // far below clouds
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle glowing sunset sun halo on horizon
  const sunRad = ctx.createRadialGradient(380, 328, 8, 380, 328, 120);
  sunRad.addColorStop(0, 'rgba(255, 251, 220, 0.95)');
  sunRad.addColorStop(0.35, 'rgba(251, 191, 36, 0.55)');
  sunRad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(240, 190, 272, 260);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Exclusive procedural WebAudio soundtrack & SFX engine for VX Ultimate 2: "Dragão Celestial".
 * Epic rising orchestral chords peaking during dragon formation + flight, aerial throw, dragon roar & detonation.
 */
class DragaoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scoreTimer: number | null = null;
  private disposed = false;
  private bar = 0;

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

  public startEpicScore(): void {
    if (this.scoreTimer !== null || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.bar = 0;

    // Grandiose heroic progression in D minor / Bb / C / A -> D epic climax!
    const chords = [
      [146.83, 220.0, 293.66, 349.23],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.0, 261.63, 329.63],
      [146.83, 220.0, 293.66, 440.0],
    ];

    const tick = () => {
      if (this.disposed || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.bar % chords.length];
      // Climax surge around bars 10–18 (Dragon invocation & chase!)
      const grandeur = this.bar >= 9 && this.bar <= 18 ? 1.45 : 0.85;

      chord.forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        const filt = this.ctx!.createBiquadFilter();
        const g = this.ctx!.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(700 + grandeur * 1100, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.052 * grandeur, now + 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.95);
      });

      // Epic timpani hit
      const timp = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      timp.type = 'triangle';
      timp.frequency.setValueAtTime(98, now);
      timp.frequency.exponentialRampToValueAtTime(42, now + 0.32);
      tg.gain.setValueAtTime(0.2 * grandeur, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      timp.connect(tg);
      tg.connect(this.masterGain);
      timp.start(now);
      timp.stop(now + 0.36);

      this.bar++;
    };

    tick();
    this.scoreTimer = window.setInterval(tick, 920);
  }

  private playFilteredNoise(
    duration: number,
    vol: number,
    fStart: number,
    fEnd: number,
    type: BiquadFilterType = 'bandpass',
    q = 1.1,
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
    filt.frequency.setValueAtTime(fStart, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.12, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playGrabDash(): void {
    this.playFilteredNoise(0.55, 0.28, 1800, 320, 'bandpass', 1.4);
  }

  public playSupersonicAscent(): void {
    this.playFilteredNoise(3.5, 0.36, 360, 2600, 'bandpass', 1.5);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 2.8);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 3.15);
  }

  public playAerialThrow(): void {
    this.playFilteredNoise(0.85, 0.38, 2200, 280, 'bandpass', 1.2);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.35);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playDragonFormation(): void {
    this.playFilteredNoise(3.2, 0.32, 320, 1250, 'bandpass', 1.3);
  }

  public playDragonRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Deep layered fiery oriental dragon roar (growling modulated sawtooth + roaring flame noise)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(175, now);
    osc1.frequency.exponentialRampToValueAtTime(220, now + 0.25);
    osc1.frequency.exponentialRampToValueAtTime(68, now + 1.45);
    osc2.frequency.setValueAtTime(88, now);
    osc2.frequency.exponentialRampToValueAtTime(42, now + 1.45);

    lfo.frequency.value = 26;
    lfoGain.gain.value = 34;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(680, now);
    filt.frequency.exponentialRampToValueAtTime(260, now + 1.45);
    filt.Q.value = 1.6;

    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + 1.52);
    osc2.stop(now + 1.52);
    lfo.stop(now + 1.52);

    this.playFilteredNoise(1.45, 0.35, 1100, 240, 'bandpass', 1.1);
  }

  public playCelestialExplosion(): void {
    this.playDragonRoar();
    this.playFilteredNoise(2.2, 0.58, 1200, 85, 'lowpass', 0.7);
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.5);
    sg.gain.setValueAtTime(0.68, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.7);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.scoreTimer !== null) {
      window.clearInterval(this.scoreTimer);
      this.scoreTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

/**
 * Exclusive 22-second 3D aerial anime cinematic for VX Ultimate 2:
 * "Dragão Celestial" — Reino Acima das Nuvens & 80m Articulated Oriental Fire Dragon.
 */
export class VxDragaoCelestialCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: VxCinematicCallbacks;
  private readonly audio = new DragaoAudioEngine();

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
  private readonly defenderHeight: number;

  // Aerial stage lighting & props
  private readonly dragonLight: THREE.PointLight;
  private readonly cloudClusters: CloudCluster[] = [];
  private readonly windWhirlGroup = new THREE.Group();
  private readonly machRings: THREE.Mesh[] = [];
  private readonly throwShockRing: THREE.Mesh;
  private readonly windSwirlHandsGroup = new THREE.Group();

  // Articulated 80-meter Oriental Fire Dragon (head + jaw + horns + glowing eyes + 28 serpentine segments + 4 claws!)
  private readonly dragonRoot = new THREE.Group();
  private readonly dragonHeadGroup = new THREE.Group();
  private readonly dragonLowerJaw = new THREE.Group();
  private readonly dragonSegments: DragonSegment[] = [];
  private readonly dragonClaws: { group: THREE.Group; segIndex: number; side: number }[] = [];

  // Celestial Fire Explosion FX (Scene 6)
  private readonly explosionGroup = new THREE.Group();
  private readonly explosionCore: THREE.Mesh;
  private readonly explosionOuter: THREE.Mesh;
  private readonly explosionShockRing: THREE.Mesh;
  private readonly explosionHaloRing: THREE.Mesh;

  // Instanced Fire Embers
  private readonly emberInstanced: THREE.InstancedMesh;
  private readonly embers: FireEmber[] = [];

  // Event guards
  private aerialSwapped = false;
  private scoreStarted = false;
  private grabPlayed = false;
  private ascentPlayed = false;
  private throwPlayed = false;
  private dragonFormPlayed = false;
  private roarPlayed = false;
  private impactTriggered = false;
  private camInit = false;

  private readonly vxGroundOrigin = new THREE.Vector3(-4.5, 0, 0);
  private readonly defGroundOrigin = new THREE.Vector3(3.5, 0, 0);
  private readonly skyHoverPos = new THREE.Vector3(0, 12, 0);
  private readonly impactSkyPos = new THREE.Vector3(145, 16, -24);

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
    this.defenderHeight = Math.max(1.2, defender.height || 1.8);

    this.savedBackground = scene.background;
    this.savedFog = scene.fog;
    this.savedCameraFar = camera.far;
    this.savedCameraFov = camera.fov;
    this.savedAttackerScale = attacker.root.scale.clone();
    this.savedDefenderScale = defender.root.scale.clone();

    this.camera.far = Math.max(this.savedCameraFar, 1300);
    this.camera.updateProjectionMatrix();

    this.envGroup.visible = false;
    this.scene.add(this.envGroup);

    // 1. Golden Sunset High-Altitude Lighting + Dynamic Fire Dragon Glow
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0xf59e0b, 1.15);
    const sunDir = new THREE.DirectionalLight(0xffd27d, 1.85);
    sunDir.position.set(160, 75, -140);
    this.dragonLight = new THREE.PointLight(0xff6b1a, 0, 160);
    this.envGroup.add(hemi, sunDir, this.dragonLight);

    // 2. Deep Azure & Golden Dusk Stratosphere Sky Dome
    const skyTex = this.trackTex(createSunsetCloudSkyTexture());
    const skyGeom = this.trackGeom(new THREE.SphereGeometry(620, 28, 20));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, skyMat));

    // 3. Golden Volumetric Sunbeams piercing diagonally through the cloud deck
    const beamGeom = this.trackGeom(new THREE.ConeGeometry(28, 220, 12, 1, true));
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    for (let i = 0; i < 5; i++) {
      const bm = new THREE.Mesh(beamGeom, beamMat);
      bm.position.set(80 + i * 42, 48, -110 + i * 24);
      bm.rotation.set(0.15, 0, 0.45);
      this.envGroup.add(bm);
    }

    // 4. Distant Mountain Peaks barely visible 5 km below the sea of clouds!
    const mtnGeom = this.trackGeom(new THREE.ConeGeometry(42, 78, 7));
    const mtnMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.95, flatShading: true }),
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const d = 140 + (i % 3) * 85;
      const m = new THREE.Mesh(mtnGeom, mtnMat);
      m.position.set(Math.cos(a) * d, -108, Math.sin(a) * d);
      m.scale.set(1.4, 1 + (i % 3) * 0.45, 1.4);
      this.envGroup.add(m);
    }

    // 5. Vast Multi-Layer Sea of Golden-Lit Clouds (Reino Acima das Nuvens!)
    const cloudPuffGeom = this.trackGeom(new THREE.SphereGeometry(1, 12, 10));
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff7ed,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.14,
        roughness: 0.92,
        metalness: 0,
      }),
    );
    const cloudCount = quality === 'low' ? 22 : 38;
    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const isCorridor = i < 10;
      const pos = isCorridor
        ? new THREE.Vector3(24 + i * 16, 4 + Math.sin(i * 1.4) * 14, -4 - i * 2.4 + Math.cos(i * 2.1) * 16)
        : new THREE.Vector3(
            Math.cos((i / cloudCount) * Math.PI * 2) * (65 + (i % 5) * 48) + 45,
            -26 - (i % 3) * 12,
            Math.sin((i / cloudCount) * Math.PI * 2) * (65 + (i % 4) * 42),
          );
      cg.position.copy(pos);
      const puffs = isCorridor ? 4 : 5;
      for (let p = 0; p < puffs; p++) {
        const pm = new THREE.Mesh(cloudPuffGeom, cloudMat);
        pm.position.set((p - 2) * 9, (p % 2) * 3.5, ((p * 5) % 3 - 1) * 6);
        const r = isCorridor ? 8.5 + (p % 2) * 3 : 22 + (p % 3) * 9;
        pm.scale.set(r * 1.35, r * 0.52, r);
        cg.add(pm);
      }
      this.envGroup.add(cg);
      const blastDir = pos.clone().sub(this.impactSkyPos);
      if (blastDir.lengthSq() < 0.01) blastDir.set(0, -1, 1);
      blastDir.normalize();
      this.cloudClusters.push({ group: cg, basePos: pos.clone(), blastDir });
    }

    // 6. Supersonic Ascent Whirlwind & Atmospheric Mach Pressure Rings (attached in scene so visible during climb!)
    const whirlGeom = this.trackGeom(new THREE.ConeGeometry(4.2, 16, 16, 1, true));
    const whirlMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const whirlMesh = new THREE.Mesh(whirlGeom, whirlMat);
    whirlMesh.rotation.x = Math.PI;
    whirlMesh.position.y = -7.5;
    this.windWhirlGroup.add(whirlMesh);

    const machGeom = this.trackGeom(new THREE.TorusGeometry(2.8, 0.16, 8, 28));
    machGeom.rotateX(Math.PI / 2);
    const machMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    for (let i = 0; i < 6; i++) {
      const mr = new THREE.Mesh(machGeom, machMat);
      this.windWhirlGroup.add(mr);
      this.machRings.push(mr);
    }
    this.windWhirlGroup.visible = false;
    this.scene.add(this.windWhirlGroup);

    // Aerial throw circular shockwave
    const throwRingGeom = this.trackGeom(new THREE.TorusGeometry(1.5, 0.2, 8, 28));
    throwRingGeom.rotateY(Math.PI / 2);
    const throwRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.throwShockRing = new THREE.Mesh(throwRingGeom, throwRingMat);
    this.throwShockRing.visible = false;
    this.envGroup.add(this.throwShockRing);

    // Swirling invocation flame rings around VX (Scene 4)
    const swirlRingGeom = this.trackGeom(new THREE.TorusGeometry(2.6, 0.14, 8, 32));
    const swirlRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 3; i++) {
      const sr = new THREE.Mesh(swirlRingGeom, swirlRingMat);
      sr.rotation.set(i * 0.9, i * 1.1, 0);
      this.windSwirlHandsGroup.add(sr);
    }
    this.windSwirlHandsGroup.visible = false;
    this.envGroup.add(this.windSwirlHandsGroup);

    // 7. BUILD THE 80-METER ARTICULATED ANIMATED 3D ORIENTAL FIRE DRAGON!
    this.buildOrientalFireDragon();
    this.dragonRoot.visible = false;
    this.envGroup.add(this.dragonRoot);

    // 8. Celestial Fire Explosion Sphere & Cloud-Parting Shockwaves (Scene 6)
    const expCoreGeom = this.trackGeom(new THREE.SphereGeometry(1, 22, 18));
    const expCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.98 }),
    );
    this.explosionCore = new THREE.Mesh(expCoreGeom, expCoreMat);

    const expOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.explosionOuter = new THREE.Mesh(expCoreGeom, expOuterMat);
    this.explosionOuter.scale.setScalar(1.38);

    const shockGeom = this.trackGeom(new THREE.TorusGeometry(1, 0.12, 10, 36));
    shockGeom.rotateX(Math.PI / 2);
    const shockMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.explosionShockRing = new THREE.Mesh(shockGeom, shockMat);

    const haloMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.explosionHaloRing = new THREE.Mesh(shockGeom, haloMat);
    this.explosionHaloRing.rotation.z = Math.PI / 3;

    this.explosionGroup.add(this.explosionCore, this.explosionOuter, this.explosionShockRing, this.explosionHaloRing);
    this.explosionGroup.position.copy(this.impactSkyPos);
    this.explosionGroup.visible = false;
    this.envGroup.add(this.explosionGroup);

    // 9. Instanced Fiery Dragon Embers & Sparks
    const emberCount = quality === 'low' ? 90 : 180;
    const emberGeom = this.trackGeom(new THREE.OctahedronGeometry(0.45, 0));
    const emberMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending }),
    );
    this.emberInstanced = new THREE.InstancedMesh(emberGeom, emberMat, emberCount);
    this.emberInstanced.frustumCulled = false;
    this.envGroup.add(this.emberInstanced);
    for (let i = 0; i < emberCount; i++) {
      this.embers.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), scale: 1, life: 0, maxLife: 1 });
    }

    // Initial fighter placement
    this.attacker.root.position.copy(this.vxGroundOrigin);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defGroundOrigin);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
  }

  private buildOrientalFireDragon(): void {
    const coreMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    const fireBodyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const crimsonRidgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.84,
      }),
    );
    const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const toothMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));

    // --- ORIENTAL DRAGON HEAD (snout + skull + animated jaw + fiery fangs + curved antlers + glowing eyes + mane) ---
    const skullGeom = this.trackGeom(new THREE.BoxGeometry(3.2, 2.2, 4.4));
    const skull = new THREE.Mesh(skullGeom, crimsonRidgeMat);
    skull.position.set(0, 0.7, 0);
    this.dragonHeadGroup.add(skull);

    const snoutGeom = this.trackGeom(new THREE.BoxGeometry(2.5, 1.45, 4.2));
    const snout = new THREE.Mesh(snoutGeom, fireBodyMat);
    snout.position.set(0, 0.45, 3.4);
    this.dragonHeadGroup.add(snout);

    const headCore = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(1.75, 12, 10)), coreMat);
    headCore.position.set(0, 0.6, 1.2);
    this.dragonHeadGroup.add(headCore);

    // Blazing eyes
    const eyeGeom = this.trackGeom(new THREE.SphereGeometry(0.55, 8, 8));
    const lEye = new THREE.Mesh(eyeGeom, eyeMat);
    lEye.position.set(-1.35, 1.25, 1.7);
    lEye.scale.set(0.8, 0.55, 1.35);
    const rEye = new THREE.Mesh(eyeGeom, eyeMat);
    rEye.position.set(1.35, 1.25, 1.7);
    rEye.scale.set(0.8, 0.55, 1.35);
    this.dragonHeadGroup.add(lEye, rEye);

    // Twin sweeping fiery Oriental Antlers / Horns
    const hornGeom = this.trackGeom(new THREE.ConeGeometry(0.45, 5.4, 6));
    const lHorn = new THREE.Mesh(hornGeom, coreMat);
    lHorn.position.set(-1.55, 2.75, -1.9);
    lHorn.rotation.set(-0.95, 0, 0.32);
    const rHorn = new THREE.Mesh(hornGeom, coreMat);
    rHorn.position.set(1.55, 2.75, -1.9);
    rHorn.rotation.set(-0.95, 0, -0.32);
    this.dragonHeadGroup.add(lHorn, rHorn);

    // Flowing flame whiskers & flaming mane spikes
    const whiskerGeom = this.trackGeom(new THREE.ConeGeometry(0.24, 5.2, 5));
    const lWhisker = new THREE.Mesh(whiskerGeom, coreMat);
    lWhisker.position.set(-1.85, 0.15, 4.4);
    lWhisker.rotation.set(0.25, 0, 1.15);
    const rWhisker = new THREE.Mesh(whiskerGeom, coreMat);
    rWhisker.position.set(1.85, 0.15, 4.4);
    rWhisker.rotation.set(0.25, 0, -1.15);
    this.dragonHeadGroup.add(lWhisker, rWhisker);

    // Upper flaming fangs
    const fangGeom = this.trackGeom(new THREE.ConeGeometry(0.24, 0.95, 5));
    for (let f = 0; f < 4; f++) {
      const side = f % 2 === 0 ? -0.88 : 0.88;
      const fz = 2.6 + Math.floor(f / 2) * 1.9;
      const fang = new THREE.Mesh(fangGeom, toothMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side, -0.55, fz);
      this.dragonHeadGroup.add(fang);
    }

    // Articulated Lower Jaw (pivots open dynamically during ROAR & chomp!)
    this.dragonLowerJaw.position.set(0, -0.45, 0.6);
    const jawMesh = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(2.15, 0.95, 4.6)), crimsonRidgeMat);
    jawMesh.position.set(0, -0.4, 2.2);
    this.dragonLowerJaw.add(jawMesh);
    for (let f = 0; f < 4; f++) {
      const side = f % 2 === 0 ? -0.78 : 0.78;
      const fz = 2.1 + Math.floor(f / 2) * 1.8;
      const fang = new THREE.Mesh(fangGeom, toothMat);
      fang.position.set(side, 0.35, fz);
      this.dragonLowerJaw.add(fang);
    }
    this.dragonHeadGroup.add(this.dragonLowerJaw);
    this.dragonRoot.add(this.dragonHeadGroup);

    // --- 28 ARTICULATED SERPENTINE SPINE SEGMENTS (~80 meters total length!) ---
    const segCount = 28;
    const segCoreGeom = this.trackGeom(new THREE.SphereGeometry(1, 10, 8));
    const segOuterGeom = this.trackGeom(new THREE.DodecahedronGeometry(1.32, 0));
    const dorsalGeom = this.trackGeom(new THREE.ConeGeometry(0.42, 2.3, 5));

    for (let i = 0; i < segCount; i++) {
      const frac = i / (segCount - 1);
      // Thick majestic torso tapering into a sweeping flame tail
      const r = THREE.MathUtils.lerp(2.45, 0.42, Math.pow(frac, 1.25));
      const sg = new THREE.Group();
      const core = new THREE.Mesh(segCoreGeom, coreMat);
      core.scale.set(r * 0.72, r * 0.72, r * 1.45);
      const outer = new THREE.Mesh(segOuterGeom, i % 2 === 0 ? fireBodyMat : crimsonRidgeMat);
      outer.scale.set(r, r * 0.92, r * 1.6);
      const spine = new THREE.Mesh(dorsalGeom, coreMat);
      spine.position.set(0, r * 1.15, 0);
      spine.rotation.x = -0.35;
      spine.scale.setScalar(0.55 + (1 - frac) * 0.75);
      sg.add(core, outer, spine);
      this.dragonRoot.add(sg);
      this.dragonSegments.push({ group: sg, core, flameRidge: outer, baseRadius: r });
    }

    // --- 4 ORIENTAL FLAMING CLAWS / LIMBS ---
    const armGeom = this.trackGeom(new THREE.CylinderGeometry(0.45, 0.32, 3.2, 6));
    const talonGeom = this.trackGeom(new THREE.ConeGeometry(0.22, 1.5, 5));
    const clawAnchors = [
      { segIndex: 5, side: -1 },
      { segIndex: 5, side: 1 },
      { segIndex: 15, side: -1 },
      { segIndex: 15, side: 1 },
    ];
    clawAnchors.forEach(({ segIndex, side }) => {
      const cg = new THREE.Group();
      const limb = new THREE.Mesh(armGeom, crimsonRidgeMat);
      limb.position.set(side * 1.8, -1.2, 0.5);
      limb.rotation.set(0.45, 0, side * -0.55);
      cg.add(limb);
      for (let tIdx = -1; tIdx <= 1; tIdx++) {
        const talon = new THREE.Mesh(talonGeom, coreMat);
        talon.position.set(side * (2.6 + tIdx * 0.35), -2.6, 1.2 + Math.abs(tIdx) * 0.25);
        talon.rotation.set(1.25, 0, side * -0.35);
        cg.add(talon);
      }
      this.dragonRoot.add(cg);
      this.dragonClaws.push({ group: cg, segIndex, side });
    });
  }

  /**
   * Positions the 80m Oriental Fire Dragon head, 28 articulated serpentine spine segments, and 4 claws
   * along any parametric curve callback `samplePos(u)` where u=0 is head and u=1 is tail tip (~80m behind)!
   */
  private poseDragonAlongCurve(
    samplePos: (u: number, out: THREE.Vector3) => void,
    scaleMult: number,
    jawOpenAngle: number,
    t: number,
  ): void {
    samplePos(0, _vA);
    samplePos(0.03, _vB);
    this.dragonHeadGroup.position.copy(_vA);
    // Point dragon snout forward along movement tangent (_vA - _vB)
    _vC.copy(_vA).sub(_vB).normalize().add(_vA);
    this.dragonHeadGroup.lookAt(_vC);
    this.dragonHeadGroup.scale.setScalar(Math.max(0.01, scaleMult));
    this.dragonLowerJaw.rotation.x = jawOpenAngle;

    for (let i = 0; i < this.dragonSegments.length; i++) {
      const u = (i + 1) / (this.dragonSegments.length + 1);
      samplePos(u, _vA);
      samplePos(Math.max(0, u - 0.035), _vB);
      const seg = this.dragonSegments[i];
      seg.group.position.copy(_vA);
      seg.group.lookAt(_vB);
      const pulse = 1 + Math.sin(t * 16 - i * 0.65) * 0.12;
      seg.group.scale.setScalar(Math.max(0.01, scaleMult * pulse));
      seg.flameRidge.rotation.z = t * 5 + i * 0.5;
    }

    for (const cl of this.dragonClaws) {
      const seg = this.dragonSegments[cl.segIndex];
      if (!seg) continue;
      cl.group.position.copy(seg.group.position);
      cl.group.quaternion.copy(seg.group.quaternion);
      cl.group.scale.setScalar(Math.max(0.01, scaleMult));
    }

    // Dynamic fire lighting illuminating nearby clouds!
    this.dragonLight.position.copy(this.dragonHeadGroup.position);
    this.dragonLight.intensity = 16 * scaleMult;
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

  private activateAerialRealm(): void {
    if (this.aerialSwapped) return;
    this.aerialSwapped = true;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = new THREE.Color(0x1d4ed8);
    this.scene.fog = new THREE.Fog(0x93c5fd, 240, 620);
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

  private emitEmber(origin: THREE.Vector3, spread: number, speed = 14): void {
    for (const e of this.embers) {
      if (!e.active) {
        e.active = true;
        e.pos.set(
          origin.x + (Math.random() - 0.5) * spread,
          origin.y + (Math.random() - 0.5) * spread,
          origin.z + (Math.random() - 0.5) * spread,
        );
        e.vel.set((Math.random() - 0.5) * speed, (Math.random() - 0.2) * speed, (Math.random() - 0.5) * speed);
        e.scale = 0.7 + Math.random() * 1.9;
        e.life = 0;
        e.maxLife = 0.75 + Math.random() * 0.7;
        return;
      }
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(22, elapsed));
    if (!this.scoreStarted) {
      this.scoreStarted = true;
      this.audio.startEpicScore();
    }

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.18;
    this.hudEffects.fadeBlackAlpha = 0;

    // Animate VX dynamic front hair reacting to supersonic flight & wind currents
    if (this.attacker.vxRig) {
      const airForce = t >= 3 && t < 7 ? 0.34 : t >= 10 && t < 18 ? 0.22 : 0.1;
      this.attacker.vxRig.frontHairGroup.rotation.x = Math.sin(t * 24) * airForce;
      this.attacker.vxRig.frontHairGroup.rotation.z = Math.cos(t * 19) * airForce * 0.75;
    }

    // Dispatch exact 7 scenes (0–22s)
    if (t < 3.0) {
      this.updateScene1Capture(t, dt);
    } else if (t < 7.0) {
      this.updateScene2SupersonicClimb(t, dt);
    } else if (t < 10.0) {
      this.updateScene3AerialThrow(t, dt);
    } else if (t < 15.0) {
      this.updateScene4DragonInvocation(t, dt);
    } else if (t < 18.0) {
      this.updateScene5DragonChase(t, dt);
    } else if (t < 20.0) {
      this.updateScene6CelestialExplosion(t, dt);
    } else {
      this.updateScene7ReturnArena(t, dt);
    }

    this.updateEmbers(dt);
  }

  /**
   * CENA 1 — CAPTURA DO ADVERSÁRIO (0–3s)
   * Close-up on VX's face -> wind dash -> grabs opponent cleanly by chest/collar (adapted to height) ->
   * orbital camera as wind vortex swirls beneath VX -> VX looks skyward smiling.
   */
  private updateScene1Capture(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('confiante');

    const dashP = smoothstep(0.65, 1.25, t);
    const vxX = THREE.MathUtils.lerp(this.vxGroundOrigin.x, this.defGroundOrigin.x - 0.92, dashP);
    this.attacker.root.position.set(vxX, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defGroundOrigin);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    if (t >= 0.65 && !this.grabPlayed) {
      this.grabPlayed = true;
      this.audio.playGrabDash();
    }

    if (dashP > 0.75) {
      // VX grabs opponent firmly by front torso/collar (height-adaptive!)
      const liftY = Math.max(0.08, (1.92 - this.defenderHeight) * 0.25 + 0.12);
      this.attacker.rightShoulder.rotation.set(-1.45, -0.1, -0.05);
      this.attacker.rightElbow.rotation.set(-0.25, 0, 0);
      this.attacker.head.rotation.x = -0.35 * smoothstep(2.0, 2.9, t); // looks up at the sky & smiles!

      this.defender.root.position.set(this.defGroundOrigin.x, liftY, 0);
      this.defender.leftShoulder.rotation.set(-1.1, 0, 0.5);
      this.defender.rightShoulder.rotation.set(-1.1, 0, -0.5);
      this.defender.head.rotation.x = -0.25;

      // Swirling whirlwind forms beneath VX's feet
      this.windWhirlGroup.visible = true;
      this.windWhirlGroup.position.set(vxX + 0.4, 0.2, 0);
      this.windWhirlGroup.rotation.y = t * 14;
      this.windWhirlGroup.scale.setScalar(0.35 + smoothstep(1.3, 3.0, t) * 0.45);
    }

    if (t < 0.75) {
      _vCamPos.set(this.vxGroundOrigin.x + 1.8, 1.62, 1.35);
      _vA.set(this.vxGroundOrigin.x, 1.56, 0);
      this.setCamera(_vCamPos, _vA, 32, t < 0.1 ? 0 : 9, dt);
    } else {
      const orb = (t - 0.75) * 1.45;
      _vCamPos.set(this.defGroundOrigin.x - 0.4 + Math.cos(orb) * 4.6, 1.85, Math.sin(orb) * 4.6);
      _vA.set(this.defGroundOrigin.x - 0.4, 1.4, 0);
      this.setCamera(_vCamPos, _vA, 44, 7, dt);
    }
  }

  /**
   * CENA 2 — VOO SUPERSÔNICO (3–7s)
   * VX rockets straight up 5 km carrying the opponent with a colossal whirlwind & Mach rings ->
   * swaps seamlessly into Reino Acima das Nuvens!
   */
  private updateScene2SupersonicClimb(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('determinada');

    if (!this.ascentPlayed) {
      this.ascentPlayed = true;
      this.audio.playSupersonicAscent();
      this.hudEffects.flashAlpha = 0.65;
    }

    const climbP = clamp01((t - 3.0) / 4.0);
    // Swap to exclusive Reino Acima das Nuvens mid-ascent as they pierce the cloud ceiling (4.55s)
    if (t >= 4.4 && t < 4.9) {
      this.hudEffects.flashAlpha = Math.max(this.hudEffects.flashAlpha, Math.sin(clamp01((t - 4.4) / 0.5) * Math.PI) * 0.9);
    }
    if (t >= 4.6 && !this.aerialSwapped) {
      this.activateAerialRealm();
    }

    const curY = this.aerialSwapped
      ? THREE.MathUtils.lerp(-42, this.skyHoverPos.y, smoothstep(4.6, 7.0, t))
      : THREE.MathUtils.lerp(0, 68, Math.pow(climbP * 2.2, 1.6));

    this.attacker.root.position.set(0, curY, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.attacker.rightShoulder.rotation.set(-1.55, 0, -0.1);
    this.attacker.leftShoulder.rotation.set(0.35, 0, 0.25);

    this.defender.root.position.set(0.95, curY + 0.15, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.leftShoulder.rotation.set(-2.3, 0, 0.55);
    this.defender.rightShoulder.rotation.set(-2.3, 0, -0.55);
    this.defender.leftHip.rotation.x = 0.55;
    this.defender.rightHip.rotation.x = -0.35;

    // Massive supersonic whirlwind & Mach rings streaming below VX
    this.windWhirlGroup.visible = true;
    this.windWhirlGroup.position.set(0.3, curY, 0);
    this.windWhirlGroup.rotation.y = t * 24;
    this.windWhirlGroup.scale.setScalar(1.35);
    this.machRings.forEach((mr, idx) => {
      const cyc = ((t * 4.5 + idx / this.machRings.length) % 1);
      mr.position.y = 2.5 - cyc * 14;
      mr.scale.setScalar(0.65 + cyc * 1.45);
    });

    this.hudEffects.speedLinesAlpha = 0.85;

    // Alternate: lateral climb -> dramatic upward under-shot -> close-up on VX's smiling eyes!
    if (t < 4.55) {
      _vCamPos.set(6.5, curY - 1.5, 6.2);
      _vA.set(0.4, curY + 1.2, 0);
      this.setCamera(_vCamPos, _vA, 56, 10, dt);
    } else if (t < 5.95) {
      _vCamPos.set(3.2, curY - 8.5, 4.4);
      _vA.set(0.4, curY + 1.5, 0);
      this.setCamera(_vCamPos, _vA, 60, 10, dt);
    } else {
      _vCamPos.set(1.75, curY + 1.58, 1.4);
      _vA.set(0, curY + 1.52, 0);
      this.setCamera(_vCamPos, _vA, 34, 12, dt);
    }
  }

  /**
   * CENA 3 — ARREMESSO AÉREO (7–10s)
   * VX hovers abruptly above the sunset clouds -> "Vamos ver até onde você consegue voar." ->
   * spins using wind momentum and hurls opponent horizontally through layers of clouds!
   */
  private updateScene3AerialThrow(t: number, dt: number): void {
    if (!this.aerialSwapped) this.activateAerialRealm();
    this.windWhirlGroup.visible = false;
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.vxRig?.setExpression('provocadora');

    this.attacker.root.position.copy(this.skyHoverPos);

    if (t < 8.65) {
      // Hovering holding opponent, then spinning body with wind momentum!
      const spinP = smoothstep(8.1, 8.65, t);
      const yaw = Math.PI / 2 + spinP * Math.PI * 2;
      this.attacker.root.rotation.set(0, yaw, 0);
      this.attacker.rightShoulder.rotation.set(-1.5, 0, -0.15);

      const grabDist = 1.05;
      this.defender.root.position.set(
        this.skyHoverPos.x + Math.sin(yaw) * grabDist,
        this.skyHoverPos.y + 0.15,
        this.skyHoverPos.z + Math.cos(yaw) * grabDist,
      );
      this.defender.root.rotation.set(0, yaw + Math.PI, 0);

      _vCamPos.set(2.4, this.skyHoverPos.y + 1.75, 4.2);
      _vA.set(0.5, this.skyHoverPos.y + 1.35, 0);
      this.setCamera(_vCamPos, _vA, 42, 8, dt);
    } else {
      // RELEASE! Circular wind shockwave + opponent hurls far horizontally piercing cloud layers!
      if (!this.throwPlayed) {
        this.throwPlayed = true;
        this.audio.playAerialThrow();
        this.hudEffects.flashAlpha = 0.6;
        this.throwShockRing.visible = true;
        this.throwShockRing.position.set(this.skyHoverPos.x + 2.2, this.skyHoverPos.y + 1.2, 0);
        this.throwShockRing.scale.setScalar(0.5);
        (this.throwShockRing.material as THREE.MeshBasicMaterial).opacity = 0.92;
      }

      const flP = clamp01((t - 8.65) / 1.35);
      this.attacker.root.rotation.set(0, Math.PI / 2, 0);
      this.attacker.rightShoulder.rotation.set(-1.55, 0.35, -0.2);

      // Opponent tumbles wildly across the sky toward impactSkyPos!
      this.defender.root.position.lerpVectors(
        _vA.set(2.5, this.skyHoverPos.y + 0.5, 0),
        this.impactSkyPos,
        flP * 0.82,
      );
      this.defender.root.rotation.set(t * 14, t * 18, t * 11);

      // Expand shockwave ring
      if (this.throwShockRing.visible) {
        this.throwShockRing.scale.addScalar(dt * 18);
        const m = this.throwShockRing.material as THREE.MeshBasicMaterial;
        m.opacity = Math.max(0, m.opacity - dt * 1.4);
        if (m.opacity <= 0.02) this.throwShockRing.visible = false;
      }

      this.hudEffects.speedLinesAlpha = 0.58 * (1 - flP * 0.4);

      if (t < 9.15) {
        // Quick dramatic release close-up on VX's hand
        _vCamPos.set(2.2, this.skyHoverPos.y + 1.5, 2.2);
        _vA.set(1.2, this.skyHoverPos.y + 1.2, 0);
        this.setCamera(_vCamPos, _vA, 38, 12, dt);
      } else {
        // Track opponent smashing through layers of sunset clouds!
        _vCamPos.set(this.defender.root.position.x - 10, this.defender.root.position.y + 3.5, this.defender.root.position.z + 16);
        this.setCamera(_vCamPos, this.defender.root.position, 52, 8, dt);
      }
    }
  }

  /**
   * CENA 4 — INVOCAÇÃO DO DRAGÃO DE FOGO (10–15s)
   * VX opens arms & spins circular fire -> 80-meter Oriental Fire Dragon materializes coiling behind & above VX ->
   * 360° camera orbit showcasing its 80m majesty -> Dragon opens jaw & ROARS -> VX points: "Dragão Celestial!"
   */
  private updateScene4DragonInvocation(t: number, dt: number): void {
    this.throwShockRing.visible = false;
    this.resetJoints(this.attacker);
    this.attacker.vxRig?.setExpression(t > 13.7 ? 'irritada' : 'determinada');

    if (!this.dragonFormPlayed) {
      this.dragonFormPlayed = true;
      this.audio.playDragonFormation();
    }

    const s4 = t - 10.0; // 0..5s
    this.attacker.root.position.copy(this.skyHoverPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Keep distant opponent tumbling slowly near impactSkyPos waiting in dread
    this.defender.root.position.lerpVectors(
      _vA.set(this.impactSkyPos.x - 24, this.impactSkyPos.y + 2, this.impactSkyPos.z),
      this.impactSkyPos,
      clamp01(s4 / 5.0),
    );
    this.defender.root.rotation.set(t * 2.5, -Math.PI / 2, Math.sin(t * 4) * 0.4);

    // VX opens arms wide, swirls circular flames, then points forward at 13.7s ("Dragão Celestial!")
    if (s4 < 3.7) {
      const openP = smoothstep(0.0, 1.2, s4);
      const swirl = Math.sin(s4 * 3.8) * 0.45;
      this.attacker.leftShoulder.rotation.set(-0.4 + swirl, 0, 1.35 * openP);
      this.attacker.rightShoulder.rotation.set(-0.4 - swirl, 0, -1.35 * openP);
      this.windSwirlHandsGroup.visible = true;
      this.windSwirlHandsGroup.position.set(this.skyHoverPos.x, this.skyHoverPos.y + 1.2, 0);
      this.windSwirlHandsGroup.rotation.y = t * 6.5;
      this.windSwirlHandsGroup.rotation.x = t * 3.2;
      this.windSwirlHandsGroup.scale.setScalar(0.5 + smoothstep(0, 2.2, s4) * 2.4);
    } else {
      this.windSwirlHandsGroup.visible = false;
      this.attacker.rightShoulder.rotation.set(-1.55, 0, -0.05); // commanding point forward!
      this.attacker.leftShoulder.rotation.set(0.2, 0, 0.35);
    }

    // Materialize the 80-METER ORIENTAL FIRE DRAGON coiling majestically around, behind & above VX!
    const formScale = smoothstep(0.55, 2.35, s4);
    this.dragonRoot.visible = formScale > 0.02;
    if (this.dragonRoot.visible) {
      const headAngle = s4 * 1.15 - 0.6;
      const coilRadius = 24;
      // 80m helical dragon coiling smoothly around VX (arc length ~80m!)
      const sampleCoil = (u: number, out: THREE.Vector3) => {
        const ang = headAngle - u * Math.PI * 1.95;
        const rad = coilRadius + Math.sin(u * Math.PI * 3 + t * 2) * 3.5;
        const y = this.skyHoverPos.y + 16 - u * 24 + Math.cos(u * Math.PI * 4 + t * 3) * 3.2;
        out.set(this.skyHoverPos.x - 8 + Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      };

      // Dragon opens jaw & unleashes thunderous ROAR at 13.35s!
      const isRoaring = t >= 13.35;
      if (isRoaring && !this.roarPlayed) {
        this.roarPlayed = true;
        this.audio.playDragonRoar();
        this.hudEffects.flashAlpha = 0.52;
      }
      const jawOpen = isRoaring ? 0.72 + Math.sin(t * 28) * 0.14 : 0.14;
      this.poseDragonAlongCurve(sampleCoil, formScale * 1.25, jawOpen, t);

      // Stream embers off the colossal flaming body
      for (let k = 0; k < 3; k++) {
        this.emitEmber(this.dragonHeadGroup.position, 8, 12);
      }
    }

    // Camera: 10–11s close-up on VX -> 11–14.2s grand 360° orbit showing full 80m Fire Dragon -> 14.2–15s VX pointing!
    if (t < 11.0) {
      _vCamPos.set(this.skyHoverPos.x + 2.1, this.skyHoverPos.y + 1.62, 1.65);
      _vA.set(this.skyHoverPos.x, this.skyHoverPos.y + 1.5, 0);
      this.setCamera(_vCamPos, _vA, 34, 8, dt);
    } else if (t < 14.25) {
      const orbP = clamp01((t - 11.0) / 3.25);
      const ang = orbP * Math.PI * 2 + 0.4;
      const dist = THREE.MathUtils.lerp(18, 46, Math.sin(orbP * Math.PI));
      _vCamPos.set(
        this.skyHoverPos.x - 4 + Math.cos(ang) * dist,
        this.skyHoverPos.y + 12 + Math.sin(orbP * Math.PI) * 14,
        Math.sin(ang) * dist,
      );
      _vA.set(this.skyHoverPos.x - 4, this.skyHoverPos.y + 9, 0);
      this.setCamera(_vCamPos, _vA, 56, 6, dt);
    } else {
      _vCamPos.set(this.skyHoverPos.x + 3.4, this.skyHoverPos.y + 1.5, 2.8);
      _vA.set(this.skyHoverPos.x + 0.2, this.skyHoverPos.y + 1.45, 0);
      this.setCamera(_vCamPos, _vA, 38, 10, dt);
    }
  }

  /**
   * CENA 5 — PERSEGUIÇÃO DO DRAGÃO (15–18s)
   * VX slashes arm forward -> 80m Oriental Fire Dragon rockets along a sinuous serpentine path through clouds ->
   * alternates over-the-dragon's-head camera with terrified opponent seeing the blazing jaws approach!
   */
  private updateScene5DragonChase(t: number, dt: number): void {
    this.windSwirlHandsGroup.visible = false;
    this.resetJoints(this.attacker);
    this.attacker.vxRig?.setExpression('irritada');
    this.attacker.rightShoulder.rotation.set(-1.55, 0.2, -0.1);

    const chaseP = clamp01((t - 15.0) / 3.0);
    const startPt = _vD.set(this.skyHoverPos.x + 8, this.skyHoverPos.y + 10, 0);

    // Sinuous 80m serpentine flight path heading straight for impactSkyPos!
    const sampleChase = (u: number, out: THREE.Vector3) => {
      // Head at chaseP, tail extends 80m behind along the path!
      const pathT = chaseP - u * 0.56;
      const clampedT = Math.max(-0.25, pathT);
      out.lerpVectors(startPt, this.impactSkyPos, clampedT);
      // Natural oriental dragon sinusoidal undulation
      const wave = u * Math.PI * 5 - t * 9;
      out.y += Math.sin(wave) * 4.5 * (0.3 + u * 0.7);
      out.z += Math.cos(wave * 0.8) * 5.2 * (0.3 + u * 0.7);
    };

    const jawOpen = 0.28 + smoothstep(0.65, 1.0, chaseP) * 0.75;
    this.dragonRoot.visible = true;
    this.poseDragonAlongCurve(sampleChase, 1.32, jawOpen, t);

    // Emit blazing embers along the dragon's wake
    for (let k = 0; k < 4; k++) {
      this.emitEmber(this.dragonHeadGroup.position, 6, 18);
    }

    // Opponent hovers in mid-air looking back in terror as the dragon closes in!
    this.defender.root.position.copy(this.impactSkyPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.leftShoulder.rotation.set(-1.7, 0, 0.55);
    this.defender.rightShoulder.rotation.set(-1.7, 0, -0.55);

    this.hudEffects.speedLinesAlpha = 0.78;

    // Alternate: 15–16.6s exhilarating pursuit behind dragon's head -> 16.6–18s opponent POV watching blazing jaws charge!
    if (t < 16.65) {
      sampleChase(0.08, _vA);
      _vCamPos.set(_vA.x - 16, _vA.y + 7.5, _vA.z + 11);
      this.setCamera(_vCamPos, this.impactSkyPos, 58, 9, dt);
    } else {
      _vCamPos.set(this.impactSkyPos.x + 7.5, this.impactSkyPos.y + 2.4, this.impactSkyPos.z + 5.5);
      this.setCamera(_vCamPos, this.dragonHeadGroup.position, 48, 10, dt);
    }
  }

  /**
   * CENA 6 — EXPLOSÃO CELESTIAL (18–20s)
   * Brief dramatic slow-mo with dragon head filling screen -> exact impact at 18.45s ->
   * calls onImpactApplyDamage() ONCE (exact 35% Max HP!) -> colossal spherical fire explosion parting the clouds!
   */
  private updateScene6CelestialExplosion(t: number, dt: number): void {
    const s6 = t - 18.0; // 0..2s

    if (s6 < 0.45) {
      // Brief slow-motion right before impact — colossal roaring dragon head filling the frame!
      const slowP = s6 / 0.45;
      const headX = THREE.MathUtils.lerp(this.impactSkyPos.x - 10, this.impactSkyPos.x - 1.5, slowP);
      const sampleSlow = (u: number, out: THREE.Vector3) => {
        out.set(headX - u * 75, this.impactSkyPos.y + Math.sin(u * 10) * 3.5, this.impactSkyPos.z + Math.cos(u * 8) * 3.0);
      };
      this.dragonRoot.visible = true;
      this.poseDragonAlongCurve(sampleSlow, 1.45, 0.95, t * 0.25);

      _vCamPos.set(this.impactSkyPos.x + 5.8, this.impactSkyPos.y + 1.4, this.impactSkyPos.z + 4.2);
      this.setCamera(_vCamPos, this.dragonHeadGroup.position, 42, 14, dt);
      this.hudEffects.vignetteAlpha = 0.55;
      return;
    }

    // EXACT IMPACT AT 18.45s — APPLY EXACT 35% MAX HP ONCE!
    if (!this.impactTriggered) {
      this.impactTriggered = true;
      this.callbacks.onImpactApplyDamage();
      this.audio.playCelestialExplosion();
      this.hudEffects.flashAlpha = 1.0;
      this.dragonRoot.visible = false;
      this.explosionGroup.visible = true;
      for (let k = 0; k < 40; k++) {
        this.emitEmber(this.impactSkyPos, 18, 52);
      }
    }

    const expP = clamp01((s6 - 0.45) / 1.55);
    const radius = 6 + Math.pow(expP, 0.52) * 76;
    this.explosionGroup.visible = true;
    this.explosionCore.scale.setScalar(radius * 0.78);
    this.explosionOuter.scale.setScalar(radius);
    this.explosionShockRing.scale.setScalar(12 + expP * 145);
    this.explosionHaloRing.scale.setScalar(10 + expP * 115);
    this.explosionHaloRing.rotation.y = t * 4;

    (this.explosionCore.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - expP * 0.75);
    (this.explosionOuter.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 - expP * 0.68);
    (this.explosionShockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - expP * 0.9);
    (this.explosionHaloRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - expP * 0.82);

    this.dragonLight.position.copy(this.impactSkyPos);
    this.dragonLight.intensity = 32 * (1 - expP * 0.6);

    // Shockwave physically parts surrounding cloud banks outward!
    for (const c of this.cloudClusters) {
      c.group.position.copy(c.basePos).addScaledVector(c.blastDir, expP * 38);
    }

    // Opponent blasted downward through the parted clouds
    this.defender.root.position.set(
      this.impactSkyPos.x + expP * 24,
      this.impactSkyPos.y - expP * 75,
      this.impactSkyPos.z,
    );
    this.defender.root.rotation.set(t * 12, t * 9, t * 15);

    // Grand panoramic wide shot with intense explosion vibration!
    const shake = (1 - expP) * 2.2;
    _vCamPos.set(
      this.impactSkyPos.x - 45 + Math.sin(t * 72) * shake,
      this.impactSkyPos.y + 38 + Math.cos(t * 68) * shake,
      this.impactSkyPos.z + 115 + expP * 35,
    );
    this.setCamera(_vCamPos, this.impactSkyPos, 58, 7, dt);
    this.hudEffects.speedLinesAlpha = (1 - expP) * 0.8;
  }

  /**
   * CENA 7 — RETORNO À ARENA (20–22s)
   * Camera returns to VX hovering calmly above the clouds -> crosses arms smiling:
   * "Esse é o verdadeiro poder dos elementos." -> rapid wind descent -> restores original arena & controls!
   */
  private updateScene7ReturnArena(t: number, dt: number): void {
    this.dragonRoot.visible = false;
    this.explosionGroup.visible = false;
    this.resetJoints(this.attacker);
    this.attacker.vxRig?.setExpression('confiante');

    const s7 = t - 20.0; // 0..2s
    // VX crosses arms confidently, then dives swiftly downward using wind control at 21.25s!
    const diveP = smoothstep(1.25, 1.95, s7);
    const vy = this.skyHoverPos.y - diveP * 42;
    this.attacker.root.position.set(this.skyHoverPos.x, vy, this.skyHoverPos.z);
    this.attacker.root.rotation.set(diveP * 0.35, Math.PI / 2, 0);

    // Crossed arms confident stance
    this.attacker.leftShoulder.rotation.set(-0.85, 0.55, 0.35);
    this.attacker.leftElbow.rotation.set(-1.35, 0, 0);
    this.attacker.rightShoulder.rotation.set(-0.85, -0.55, -0.35);
    this.attacker.rightElbow.rotation.set(-1.35, 0, 0);

    if (s7 < 1.2) {
      this.emitEmber(_vA.set(this.skyHoverPos.x, this.skyHoverPos.y + 1.2, 0), 3.5, 4);
    }

    if (diveP > 0.05) {
      this.windWhirlGroup.visible = true;
      this.windWhirlGroup.position.set(this.skyHoverPos.x, vy + 2, 0);
      this.windWhirlGroup.scale.setScalar(0.85);
      this.hudEffects.speedLinesAlpha = diveP * 0.72;
    }

    _vCamPos.set(this.skyHoverPos.x + 2.6, vy + 1.65, 2.35);
    _vA.set(this.skyHoverPos.x, vy + 1.48, 0);
    this.setCamera(_vCamPos, _vA, 38, s7 < 0.15 ? 0 : 8, dt);

    // Clean cinematic transition back to original battle arena
    this.hudEffects.fadeBlackAlpha = smoothstep(21.48, 21.98, t);
  }

  private updateEmbers(dt: number): void {
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) {
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.emberInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      e.life += dt;
      if (e.life >= e.maxLife) {
        e.active = false;
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.emberInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      e.pos.addScaledVector(e.vel, dt);
      const s = e.scale * (1 - e.life / e.maxLife);
      _mat4.compose(e.pos, _quat.identity(), _scaleVec.setScalar(Math.max(0.01, s)));
      this.emberInstanced.setMatrixAt(i, _mat4);
    }
    this.emberInstanced.instanceMatrix.needsUpdate = true;
    void _up;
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

    this.scene.remove(this.windWhirlGroup, this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
