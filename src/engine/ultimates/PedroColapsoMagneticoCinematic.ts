import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  buildColossalCompressedMetalSphere,
  buildDetailedCarGeometryGroup,
  buildSteelIBeamGeometry,
  buildTwistedPlateGeometry,
  ColossalMetalSphereRig,
  createPedroMetalTextureSuite,
  PedroCinematicCallbacks,
  PedroCinematicHudEffects,
  PedroMetalTextureSuite,
} from './PedroMagneticAssets';

interface DetachableCityProp {
  obj: THREE.Object3D;
  kind: 'car' | 'container' | 'pole' | 'beam' | 'pipe' | 'fence' | 'crane';
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
  spinSpeed: THREE.Vector3;
  liftDelay: number;
}

interface MetalRainFragment {
  meshType: 0 | 1 | 2 | 3; // 0=twistedPlate, 1=iBeamChunk, 2=pipePiece, 3=rebarBolt
  localIdx: number;
  stormAngle: number;
  stormRadius: number;
  stormY: number;
  fallDelay: number;
  fallSpeed: number;
  landPos: THREE.Vector3;
  rotAxis: THREE.Vector3;
  rotSpeed: number;
  scale: number;
  ascentSpeed: number;
}

interface DustPuff {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  growSpeed: number;
  life: number;
  maxLife: number;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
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

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Epic dark industrial magnetic collapse WebAudio engine for Pedro L Ultimate 2 ("Colapso Magnético").
 * Cuts all intense audio abruptly for Scene 7's haunting quiet wind & metallic pings!
 */
class ColapsoMagneticoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private rainTimer: number | null = null;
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

  public startHeavyMagneticScore(): void {
    if (this.droneOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(42, now);
    filt.type = 'lowpass';
    filt.frequency.value = 140;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 1.0);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.droneOsc = osc;
    this.droneGain = g;

    // Quiet atmospheric industrial wind bed (kept subtly audible during Scene 7 silence!)
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin((i / len) * Math.PI * 2));
    }
    const ws = ctx.createBufferSource();
    ws.buffer = buf;
    ws.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 420;
    wf.Q.value = 1.4;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.06, now);
    ws.connect(wf);
    wf.connect(wg);
    wg.connect(this.masterGain);
    ws.start(now);
    this.windSrc = ws;
    this.windGain = wg;
  }

  public playMagneticWaveRip(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.1);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  public startMetalRainClangs(): void {
    if (this.rainTimer !== null || this.disposed) return;
    const clang = () => {
      if (this.disposed) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const baseFreq = 260 + Math.random() * 940;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + 0.14);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    };
    clang();
    this.rainTimer = window.setInterval(clang, 110);
  }

  public stopMetalRainClangs(): void {
    if (this.rainTimer !== null) {
      window.clearInterval(this.rainTimer);
      this.rainTimer = null;
    }
  }

  public setFreezeSilence(silent: boolean): void {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(silent ? 0.002 : 0.34, now, 0.06);
  }

  public playAscentAndCompactionCreak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 2.8);
    filt.type = 'bandpass';
    filt.frequency.value = 280;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 3.05);
  }

  public playSphereSlamCataclysm(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Massive subterranean bass detonation
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(18, now + 1.6);
    sg.gain.setValueAtTime(0.85, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.7);

    // Crushing steel & debris explosion burst
    const len = Math.floor(ctx.sampleRate * 1.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 1.85);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.65, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  /** Cuts all heavy music/explosions for Scene 7 — leaving only wind and two quiet falling metal pings! */
  public enterSilentFinale(): void {
    this.stopMetalRainClangs();
    if (!this.ctx || !this.droneGain || !this.windGain || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.0001, now, 0.14);
    this.windGain.gain.setTargetAtTime(0.085, now, 0.2);

    [0.45, 1.15].forEach((delay, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 1120 : 880, now + delay);
      g.gain.setValueAtTime(0.055, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.25);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + delay);
      osc.stop(now + delay + 0.28);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopMetalRainClangs();
    try {
      this.droneOsc?.stop();
    } catch {
      // ignore
    }
    try {
      this.windSrc?.stop();
    } catch {
      // ignore
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

/**
 * Exclusive 22-second 3D cinematic for Pedro L Ultimate 2 (1-bar HP loss · 35% Fixed Max HP):
 * "Colapso Magnético" — Metrópole do Colapso, Thousands of GPU-Instanced Varied Metal Fragments,
 * 80m Recognizable Compressed Metal Sphere, 120m Crater, & Silent Cold Close-Up Finale.
 */
export class PedroColapsoMagneticoCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: PedroCinematicCallbacks;
  private readonly audio = new ColapsoMagneticoAudioEngine();
  private readonly textures: PedroMetalTextureSuite;

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCameraFar: number;
  private readonly savedCameraFov: number;
  private readonly savedAttackerScale: THREE.Vector3;
  private readonly savedDefenderScale: THREE.Vector3;

  // Dynamic Lights (eclipsing sky light + dramatic chiaroscuro half-face close-up rim light!)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunDirLight: THREE.DirectionalLight;
  private readonly chiaroscuroKeyLight: THREE.PointLight;

  // Atmospheric Magnetic Pulse Wave, Sky Shadow Disc, 80m Colossal Sphere, & 120m Crater!
  private readonly magneticWaveSphere: THREE.Mesh;
  private readonly skyShadowMesh: THREE.Mesh;
  private readonly colossalSphere: ColossalMetalSphereRig;
  private readonly descentRings: THREE.Mesh[] = [];
  private readonly craterGroup = new THREE.Group();
  private readonly impactShockwaveRing: THREE.Mesh;
  private readonly collapsingTowers: THREE.Group[] = [];

  // Detachable Recognizable 3D City Props (cars, containers, poles, beams, pipes, fences, crane boom)
  private readonly detachableProps: DetachableCityProp[] = [];

  // 4 GPU-Instanced Pools of Non-Cubic Metal Rain Fragments (thousands of visual pieces!)
  private readonly rainInstMeshes: [
    THREE.InstancedMesh,
    THREE.InstancedMesh,
    THREE.InstancedMesh,
    THREE.InstancedMesh,
  ];
  private readonly rainFragments: MetalRainFragment[] = [];

  // Impact Dust Cloud & Finale Floating Face Micro-Fragments
  private readonly dustInst: THREE.InstancedMesh;
  private readonly dustPuffs: DustPuff[] = [];
  private readonly faceFloatInst: THREE.InstancedMesh;

  // Event guards
  private waveRipPlayed = false;
  private rainSoundStarted = false;
  private freezeSilenceSet = false;
  private ascentCreakPlayed = false;
  private slamImpactPlayed = false;
  private impactDamageApplied = false;
  private silentFinaleEntered = false;
  private camInit = false;

  // Pedro stands in the central industrial avenue; Opponent stands 42m ahead (impact epicenter)!
  private readonly pedroPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderPos = new THREE.Vector3(46, 0, 0);
  private readonly sphereSkyCenter = new THREE.Vector3(46, 94, 0);

  public readonly hudEffects: PedroCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    pedroThermalDistortAlpha: 0,
    pedroMagneticPulseAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: PedroCinematicCallbacks,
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

    this.textures = createPedroMetalTextureSuite(quality);

    // Swap immediately to exclusive urban-industrial stage: Metrópole do Colapso!
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x131820);
    this.scene.fog = new THREE.FogExp2(0x19202a, 0.0022);
    this.camera.far = Math.max(this.savedCameraFar, 1800);
    this.camera.updateProjectionMatrix();

    this.scene.add(this.envGroup);

    // 1. Industrial Overcast Lighting + Chiaroscuro Half-Face Finale Light
    this.hemiLight = new THREE.HemisphereLight(0x8fa6bd, 0x161a21, 1.15);
    this.sunDirLight = new THREE.DirectionalLight(0xcbd9e8, 1.55);
    this.sunDirLight.position.set(-60, 120, 75);
    this.chiaroscuroKeyLight = new THREE.PointLight(0xdce8f8, 0, 6);
    this.envGroup.add(this.hemiLight, this.sunDirLight, this.chiaroscuroKeyLight);

    // 2. Dark Overcast Storm Sky Dome
    const skyGeom = this.trackG(new THREE.SphereGeometry(980, 28, 20));
    const skyMat = this.trackM(
      new THREE.MeshBasicMaterial({ map: this.textures.stormSkyTexture, side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, skyMat));

    // 3. Detailed Cracked Asphalt Avenue & Industrial District Ground
    const groundGeom = this.trackG(new THREE.PlaneGeometry(720, 720, 24, 24));
    groundGeom.rotateX(-Math.PI / 2);
    const groundMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x7d8590,
        map: this.textures.asphaltAlbedo,
        normalMap: this.textures.asphaltNormal,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.88,
        metalness: 0.06,
      }),
    );
    const groundMesh = new THREE.Mesh(groundGeom, groundMat);
    groundMesh.position.set(40, 0, 0);
    this.envGroup.add(groundMesh);

    // 4. Build Rich Abandoned Industrial City (Concrete Factories, Steel Truss Bridge, Transmission Towers,
    //    Cranes, Street Lamps, Fences, Abandoned Cars, Shipping Containers, Steel Girders & Pipes!)
    this.buildMetropoleDoColapso(quality);

    // 5. Atmospheric Silvery-Blue Magnetic Wave Pulse (Scene 1) & Eclipsing Sky Shadow Disc (Scene 5)
    const waveGeom = this.trackG(new THREE.SphereGeometry(1.0, 28, 20));
    const waveMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.magneticWaveSphere = new THREE.Mesh(waveGeom, waveMat);
    this.magneticWaveSphere.position.set(this.pedroPos.x, 1.2, 0);
    this.envGroup.add(this.magneticWaveSphere);

    const shadowGeom = this.trackG(new THREE.CircleGeometry(75, 36));
    shadowGeom.rotateX(-Math.PI / 2);
    const shadowMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.skyShadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
    this.skyShadowMesh.position.set(this.defenderPos.x, 0.06, 0);
    this.envGroup.add(this.skyShadowMesh);

    // 6. 80-METER COLOSSAL COMPRESSED METAL SPHERE (Recognizable crushed cars, girders, plates, containers & pipes!)
    this.colossalSphere = buildColossalCompressedMetalSphere(quality, this.textures);
    this.colossalSphere.root.visible = false;
    this.colossalSphere.root.position.copy(this.sphereSkyCenter);
    this.envGroup.add(this.colossalSphere.root);

    // Atmospheric Pressure Rings slicing around the magnetically propelled descending 80m sphere (Scene 6!)
    for (let i = 0; i < 3; i++) {
      const drGeom = this.trackG(new THREE.TorusGeometry(42 + i * 7, 1.2, 10, 48));
      drGeom.rotateX(Math.PI / 2);
      const drMat = this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const dr = new THREE.Mesh(drGeom, drMat);
      this.envGroup.add(dr);
      this.descentRings.push(dr);
    }

    // 7. 120-METER DIAMETER CRATER (radius 60m) + Radial Cracks + Circular Impact Shockwave Ring!
    this.build120MeterCrater();
    this.craterGroup.position.set(this.defenderPos.x, 0.08, 0);
    this.craterGroup.visible = false;
    this.envGroup.add(this.craterGroup);

    const shockGeom = this.trackG(new THREE.TorusGeometry(12, 2.2, 12, 48));
    shockGeom.rotateX(Math.PI / 2);
    const shockMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.impactShockwaveRing = new THREE.Mesh(shockGeom, shockMat);
    this.impactShockwaveRing.position.set(this.defenderPos.x, 2.5, 0);
    this.envGroup.add(this.impactShockwaveRing);

    // 8. THOUSANDS OF GPU-INSTANCED NON-CUBIC METALLIC RAIN FRAGMENTS (4 Distinct Shapes!)
    // Ultra: 1800 | High: 1200 | Medium: 720 | Low: 360
    const totalFrags = quality === 'ultra' ? 1800 : quality === 'high' ? 1200 : quality === 'medium' ? 720 : 360;
    const perPool = Math.floor(totalFrags / 4);

    const plateG = this.trackG(buildTwistedPlateGeometry(1.7, 1.1));
    const beamG = this.trackG(buildSteelIBeamGeometry(3.2, 0.42, 0.46));
    const pipeG = this.trackG(new THREE.CylinderGeometry(0.18, 0.18, 2.8, 7));
    const rebarG = this.trackG(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 5));

    const fragSteelMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b4,
        map: this.textures.rustedMetalAlbedo,
        normalMap: this.textures.rustedMetalNormal,
        roughnessMap: this.textures.rustedMetalRoughness,
        metalness: 0.84,
        roughness: 0.45,
      }),
    );
    const fragBrightMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: this.textures.polishedSteelAlbedo,
        normalMap: this.textures.polishedSteelNormal,
        metalness: 0.92,
        roughness: 0.25,
      }),
    );

    this.rainInstMeshes = [
      new THREE.InstancedMesh(plateG, fragSteelMat, perPool),
      new THREE.InstancedMesh(beamG, fragBrightMat, perPool),
      new THREE.InstancedMesh(pipeG, fragSteelMat, perPool),
      new THREE.InstancedMesh(rebarG, fragBrightMat, perPool),
    ];
    for (const m of this.rainInstMeshes) {
      m.frustumCulled = false;
      this.envGroup.add(m);
    }

    // Precompute deterministic trajectories for all fragments (zero heavy runtime physics!)
    for (let type = 0; type < 4; type++) {
      for (let i = 0; i < perPool; i++) {
        const seed = type * 10000 + i;
        const ang = hash1(seed + 1) * Math.PI * 2;
        const rad = 5 + Math.pow(hash1(seed + 2), 0.7) * 52;
        const landAng = hash1(seed + 3) * Math.PI * 2;
        const landR = 2.5 + hash1(seed + 4) * 34;
        this.rainFragments.push({
          meshType: type as 0 | 1 | 2 | 3,
          localIdx: i,
          stormAngle: ang,
          stormRadius: rad,
          stormY: 16 + hash1(seed + 5) * 36,
          fallDelay: hash1(seed + 6) * 2.5,
          fallSpeed: 38 + hash1(seed + 7) * 44,
          landPos: new THREE.Vector3(
            this.defenderPos.x + Math.cos(landAng) * landR,
            0.25 + hash1(seed + 8) * 0.5,
            Math.sin(landAng) * landR,
          ),
          rotAxis: new THREE.Vector3(hash1(seed + 9) - 0.5, hash1(seed + 10) - 0.5, hash1(seed + 11) - 0.5).normalize(),
          rotSpeed: 4 + hash1(seed + 12) * 10,
          scale: 0.55 + hash1(seed + 13) * 1.15,
          ascentSpeed: 0.75 + hash1(seed + 14) * 0.65,
        });
      }
    }

    // 9. Impact Dust Cloud Pool & Scene 7 Tiny Floating Metallic Shards Around Pedro's Face
    const dustCount = quality === 'low' ? 35 : 75;
    const dustGeom = this.trackG(new THREE.DodecahedronGeometry(3.2, 1));
    const dustMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x646b75,
        roughness: 0.98,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    this.dustInst = new THREE.InstancedMesh(dustGeom, dustMat, dustCount);
    this.dustInst.frustumCulled = false;
    this.envGroup.add(this.dustInst);
    for (let i = 0; i < dustCount; i++) {
      this.dustPuffs.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        growSpeed: 6,
        life: 0,
        maxLife: 2.5,
      });
    }

    const faceShardGeom = this.trackG(new THREE.OctahedronGeometry(0.018, 0));
    this.faceFloatInst = new THREE.InstancedMesh(faceShardGeom, fragBrightMat, 28);
    this.faceFloatInst.frustumCulled = false;
    this.envGroup.add(this.faceFloatInst);

    // Grounded initial positions + cold serious Pedro expression!
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.attacker.pedroLRig?.setExpression('serio');
    if (this.attacker.pedroLRig) {
      this.attacker.pedroLRig.vsHandShards.visible = false;
    }

    this.audio.startHeavyMagneticScore();
  }

  /**
   * Builds the detailed abandoned industrial city ("Metrópole do Colapso") with recognizable
   * concrete factories, truss bridge, transmission towers, cranes, street poles, fences,
   * abandoned cars, shipping containers, industrial pipes & detachable steel girders.
   */
  private buildMetropoleDoColapso(quality: GraphicsQualityPreset): void {
    const concreteMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x3b424d,
        normalMap: this.textures.industrialRockNormal,
        roughness: 0.9,
        metalness: 0.05,
      }),
    );
    const rustedSteelMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x7c8794,
        map: this.textures.rustedMetalAlbedo,
        normalMap: this.textures.rustedMetalNormal,
        roughnessMap: this.textures.rustedMetalRoughness,
        metalness: 0.82,
        roughness: 0.55,
      }),
    );
    const darkMetalMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x262d36,
        normalMap: this.textures.polishedSteelNormal,
        metalness: 0.85,
        roughness: 0.4,
      }),
    );
    const carGlassMat = this.trackM(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.45 }),
    );
    const carMats = [0x8b2c2c, 0x2a4a6e, 0x4e5d4b, 0x8f99a3, 0x91672b].map((c) =>
      this.trackM(
        new THREE.MeshStandardMaterial({
          color: c,
          normalMap: this.textures.rustedMetalNormal,
          metalness: 0.65,
          roughness: 0.38,
        }),
      ),
    );
    const containerMats = [0x7c2d23, 0x264b6e, 0x385442, 0x8a6427].map((c) =>
      this.trackM(
        new THREE.MeshStandardMaterial({
          color: c,
          map: this.textures.rustedMetalAlbedo,
          normalMap: this.textures.rustedMetalNormal,
          metalness: 0.72,
          roughness: 0.58,
        }),
      ),
    );

    // 1. Industrial Factory Buildings flanking the avenue (some collapse during Scene 6's 120m crater!)
    const bldgGeom = this.trackG(new THREE.BoxGeometry(1, 1, 1));
    const bldgSpecs: Array<[number, number, number, number, number, boolean]> = [
      [-18, -38, 22, 30, 18, false],
      [14, -42, 26, 42, 20, false],
      [48, -48, 24, 36, 22, true],
      [84, -44, 28, 46, 22, true],
      [-14, 40, 24, 34, 18, false],
      [18, 42, 22, 38, 20, false],
      [52, 48, 26, 40, 22, true],
      [88, 44, 24, 32, 20, true],
      [126, -24, 30, 52, 26, false],
      [126, 26, 28, 46, 24, false],
    ];
    for (const [bx, bz, bw, bh, bd, collapsible] of bldgSpecs) {
      const bg = new THREE.Group();
      bg.position.set(bx, 0, bz);
      const body = new THREE.Mesh(bldgGeom, concreteMat);
      body.scale.set(bw, bh, bd);
      body.position.y = bh * 0.5;
      bg.add(body);

      // Rooftop steel smokestacks / HVAC machinery housings
      const stack = new THREE.Mesh(this.trackG(new THREE.CylinderGeometry(1.4, 1.8, 12, 10)), rustedSteelMat);
      stack.position.set(bw * 0.2, bh + 6, 0);
      bg.add(stack);

      this.envGroup.add(bg);
      if (collapsible) this.collapsingTowers.push(bg);
    }

    // 2. Elevated Steel Truss Overpass Bridge spanning behind the opponent (x = 96)
    const bridgeDeck = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(10, 1.4, 88)), darkMetalMat);
    bridgeDeck.position.set(96, 15, 0);
    const trussBeamG = this.trackG(buildSteelIBeamGeometry(88, 0.9, 1.2));
    const trussTop = new THREE.Mesh(trussBeamG, rustedSteelMat);
    trussTop.position.set(96, 21, 0);
    this.envGroup.add(bridgeDeck, trussTop);

    // 3. Industrial Transmission Towers & Lattice Crane
    const towerMat = rustedSteelMat;
    const towerLocations: Array<[number, number]> = [
      [26, -26],
      [70, -28],
      [28, 28],
      [74, 29],
    ];
    for (const [tx, tz] of towerLocations) {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      const legGeom = this.trackG(new THREE.CylinderGeometry(0.28, 0.45, 34, 6));
      for (const lx of [-2.2, 2.2]) {
        for (const lz of [-2.2, 2.2]) {
          const leg = new THREE.Mesh(legGeom, towerMat);
          leg.position.set(lx * 0.65, 17, lz * 0.65);
          leg.rotation.set(lz * 0.05, 0, -lx * 0.05);
          tg.add(leg);
        }
      }
      const crossArm = new THREE.Mesh(this.trackG(buildSteelIBeamGeometry(14, 0.5, 0.6)), towerMat);
      crossArm.rotation.y = Math.PI / 2;
      crossArm.position.y = 28;
      tg.add(crossArm);
      this.envGroup.add(tg);
      this.collapsingTowers.push(tg);
    }

    // Helper to register any recognizable 3D metallic prop as magnetically detachable!
    let propSeed = 0;
    const registerDetachable = (obj: THREE.Object3D, kind: DetachableCityProp['kind']) => {
      propSeed++;
      const ang = hash1(propSeed * 13) * Math.PI * 2;
      this.detachableProps.push({
        obj,
        kind,
        basePos: obj.position.clone(),
        baseRot: obj.rotation.clone(),
        orbitAngle: ang,
        orbitRadius: 12 + hash1(propSeed * 17) * 34,
        orbitHeight: 16 + hash1(propSeed * 19) * 32,
        spinSpeed: new THREE.Vector3(
          (hash1(propSeed * 23) - 0.5) * 4,
          (hash1(propSeed * 29) - 0.5) * 4,
          (hash1(propSeed * 31) - 0.5) * 4,
        ),
        liftDelay: hash1(propSeed * 37) * 1.4,
      });
    };

    // 4. Recognizable Sculpted 3D Abandoned Cars parked along the avenue!
    const carPlacements: Array<[number, number, number]> = [
      [11, -9.5, 0.15],
      [21, 10.2, -0.32],
      [31, -11.4, 0.55],
      [39, 9.6, 2.85],
      [56, -10.8, 0.2],
      [64, 11.5, -0.45],
      [-7, 9.8, 0.1],
      [16, -15.5, 1.1],
      [48, 15.8, -0.8],
      [72, -8.5, 2.9],
    ];
    const activeCarCount = quality === 'low' ? 6 : carPlacements.length;
    for (let i = 0; i < activeCarCount; i++) {
      const [cx, cz, cyaw] = carPlacements[i];
      const car = buildDetailedCarGeometryGroup(carMats[i % carMats.length], darkMetalMat, carGlassMat, this.geometries);
      car.position.set(cx, 0, cz);
      car.rotation.y = cyaw;
      this.envGroup.add(car);
      registerDetachable(car, 'car');
    }

    // 5. Corrugated Industrial Shipping Containers
    const contGeom = this.trackG(new THREE.BoxGeometry(6.8, 2.7, 2.6));
    const contPlacements: Array<[number, number, number]> = [
      [24, -19, 0.25],
      [44, -20, -0.18],
      [62, -19, 0.1],
      [34, 20, 0.08],
      [58, 21, -0.3],
      [-4, -20, 0.4],
    ];
    for (let i = 0; i < contPlacements.length; i++) {
      const [x, z, rotY] = contPlacements[i];
      const cm = new THREE.Mesh(contGeom, containerMats[i % containerMats.length]);
      cm.position.set(x, 1.35, z);
      cm.rotation.y = rotY;
      this.envGroup.add(cm);
      registerDetachable(cm, 'container');
    }

    // 6. Detachable Steel I-Beams, Street Lamp Poles, Industrial Pipes & Metal Fences
    const poleGeom = this.trackG(new THREE.CylinderGeometry(0.14, 0.22, 8.2, 8));
    const beamGeom = this.trackG(buildSteelIBeamGeometry(9.5, 0.55, 0.65));
    const pipeGeom = this.trackG(new THREE.CylinderGeometry(0.45, 0.45, 11.5, 10));
    pipeGeom.rotateZ(Math.PI / 2);
    const fenceGeom = this.trackG(new THREE.BoxGeometry(6.0, 2.2, 0.14));

    for (let i = 0; i < 8; i++) {
      const x = -6 + i * 12;
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(poleGeom, darkMetalMat);
        pole.position.set(x, 4.1, side * 13.5);
        this.envGroup.add(pole);
        registerDetachable(pole, 'pole');
      }
      if (i % 2 === 0) {
        const beam = new THREE.Mesh(beamGeom, rustedSteelMat);
        beam.position.set(x + 4, 0.5, i % 4 === 0 ? -16 : 16);
        beam.rotation.y = 0.35 * i;
        this.envGroup.add(beam);
        registerDetachable(beam, 'beam');

        const pipe = new THREE.Mesh(pipeGeom, rustedSteelMat);
        pipe.position.set(x + 2, 0.6, i % 4 === 0 ? 17.5 : -17.5);
        this.envGroup.add(pipe);
        registerDetachable(pipe, 'pipe');

        const fence = new THREE.Mesh(fenceGeom, darkMetalMat);
        fence.position.set(x + 6, 1.1, i % 4 === 0 ? -14.2 : 14.2);
        this.envGroup.add(fence);
        registerDetachable(fence, 'fence');
      }
    }
  }

  /** Builds the monumental 120-meter diameter impact crater (radius 60m) with jagged rim & radial fissures! */
  private build120MeterCrater(): void {
    const craterMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x161920,
        normalMap: this.textures.industrialRockNormal,
        roughness: 0.96,
      }),
    );
    const rimMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x2c323d,
        normalMap: this.textures.industrialRockNormal,
        roughness: 0.92,
      }),
    );

    // 120-meter (radius 60m) scorched crater basin
    const basin = new THREE.Mesh(this.trackG(new THREE.CircleGeometry(60, 48)), craterMat);
    basin.rotation.x = -Math.PI / 2;
    this.craterGroup.add(basin);

    // Raised jagged 120-meter rocky rim ring
    const rim = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(60, 4.2, 10, 48)), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1, 1, 0.55);
    this.craterGroup.add(rim);

    // Radial fracture crack spokes radiating out to 78m!
    const crackGeom = this.trackG(new THREE.PlaneGeometry(2.4, 72));
    crackGeom.rotateX(-Math.PI / 2);
    const crackMat = this.trackM(new THREE.MeshBasicMaterial({ color: 0x05070b, depthWrite: false }));
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + (i % 2) * 0.14;
      const spoke = new THREE.Mesh(crackGeom, crackMat);
      spoke.rotation.y = ang;
      spoke.position.set(Math.sin(ang) * 44, 0.04, Math.cos(ang) * 44);
      this.craterGroup.add(spoke);
    }
  }

  private trackG<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackM<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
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

  private triggerCraterDustBurst(): void {
    for (let i = 0; i < this.dustPuffs.length; i++) {
      const p = this.dustPuffs[i];
      const ang = (i / this.dustPuffs.length) * Math.PI * 2;
      const spd = 16 + Math.random() * 44;
      p.active = true;
      p.pos.set(this.defenderPos.x + Math.cos(ang) * 14, 2 + Math.random() * 8, Math.sin(ang) * 14);
      p.vel.set(Math.cos(ang) * spd, 8 + Math.random() * 22, Math.sin(ang) * spd);
      p.scale = 1.6 + Math.random() * 2.4;
      p.growSpeed = 4.5 + Math.random() * 4;
      p.life = 0;
      p.maxLife = 2.6 + Math.random() * 1.4;
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(22, elapsed));

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.34;
    this.hudEffects.fadeBlackAlpha = 0;
    this.hudEffects.pedroThermalDistortAlpha = 0;
    this.hudEffects.pedroMagneticPulseAlpha = 0;
    this.chiaroscuroKeyLight.intensity = 0;

    if (t < 4.0) {
      this.updateScene1UrbanDomain(t, dt);
    } else if (t < 7.0) {
      this.updateScene2IronStorm(t, dt);
    } else if (t < 11.0) {
      this.updateScene3MetalRain(t, dt);
    } else if (t < 14.0) {
      this.updateScene4AscentOfMetals(t, dt);
    } else if (t < 18.0) {
      this.updateScene5ColossalSphere(t, dt);
    } else if (t < 20.0) {
      this.updateScene6MagneticCollapse(t, dt);
    } else {
      this.updateScene7SilentCloseUp(t, dt);
    }

    this.updateDustAndFaceShards(t, dt);
  }

  /**
   * CENA 1 — DOMÍNIO MAGNÉTICO URBANO (0–4s)
   * Extreme serious face close-up -> Pedro slowly spreads both arms -> atmospheric magnetic wave sweeps the city ->
   * rapid cuts showing cars sliding, poles bending, containers lifting, beams/pipes tearing loose!
   */
  private updateScene1UrbanDomain(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('serio');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const spreadP = smoothstep(0.6, 2.2, t);
    this.attacker.leftShoulder.rotation.set(-0.35 * spreadP, 0, 1.32 * spreadP);
    this.attacker.rightShoulder.rotation.set(-0.35 * spreadP, 0, -1.32 * spreadP);

    if (t >= 1.15 && !this.waveRipPlayed) {
      this.waveRipPlayed = true;
      this.audio.playMagneticWaveRip();
      this.hudEffects.pedroMagneticPulseAlpha = 0.78;
    }

    // Expanding silvery-blue atmospheric magnetic distortion wave sweeping across the city!
    const waveP = smoothstep(1.1, 3.2, t);
    this.magneticWaveSphere.visible = waveP > 0.01 && waveP < 0.99;
    this.magneticWaveSphere.scale.setScalar(1.5 + waveP * 145);
    (this.magneticWaveSphere.material as THREE.MeshBasicMaterial).opacity = Math.sin(waveP * Math.PI) * 0.28;

    // Vibrate, slide, bend, and begin lifting individual recognizable city props!
    const quake = smoothstep(1.2, 3.9, t);
    for (const p of this.detachableProps) {
      const vib = quake * 0.22 * Math.sin(t * 38 + p.orbitAngle * 9);
      if (p.kind === 'pole') {
        // Street poles visibly bend & wrench loose!
        p.obj.position.set(p.basePos.x + vib, p.basePos.y + Math.max(0, quake - 0.5) * 2.2, p.basePos.z);
        p.obj.rotation.set(p.baseRot.x, p.baseRot.y, quake * 0.42 * (p.basePos.z > 0 ? 1 : -1));
      } else if (p.kind === 'car') {
        // Cars slide noisily across the cracked asphalt & begin hovering!
        p.obj.position.set(
          p.basePos.x - quake * 2.6 + vib,
          p.basePos.y + smoothstep(2.6, 3.95, t) * 2.4,
          p.basePos.z + Math.sin(p.orbitAngle) * quake * 1.4,
        );
        p.obj.rotation.set(quake * 0.12, p.baseRot.y + quake * 0.28, vib * 0.2);
      } else {
        // Containers, beams, pipes & fences rattle and begin lifting off!
        p.obj.position.set(
          p.basePos.x + vib,
          p.basePos.y + smoothstep(2.2, 3.95, t) * (1.8 + (p.orbitAngle % 2)),
          p.basePos.z + vib,
        );
        p.obj.rotation.set(p.baseRot.x + quake * 0.18, p.baseRot.y + quake * 0.22, p.baseRot.z);
      }
    }

    this.hideAllRainFragments();

    // Rapid cinematic cuts highlighting Pedro's face -> sliding car -> bending pole/lifting container -> wide city pull!
    if (t < 1.35) {
      _vCamPos.set(1.05, 1.57, 0.45);
      _vB.set(0, 1.56, 0);
      this.setCamera(_vCamPos, _vB, 28, t < 0.08 ? 0 : 8, dt);
    } else if (t < 2.3) {
      // Quick cut to abandoned car sliding across asphalt!
      _vCamPos.set(7.5, 1.8, -5.0);
      _vB.set(11, 0.9, -9.5);
      this.setCamera(_vCamPos, _vB, 42, 16, dt);
    } else if (t < 3.15) {
      // Quick cut to shipping container & steel poles bending/lifting!
      _vCamPos.set(18, 3.6, -11);
      _vB.set(24, 3.2, -19);
      this.setCamera(_vCamPos, _vB, 46, 16, dt);
    } else {
      // Wide dramatic frame showing Pedro centered in the industrial storm as cars & beams lift all around!
      _vCamPos.set(-14, 6.5, 18);
      _vB.set(14, 3.5, 0);
      this.setCamera(_vCamPos, _vB, 54, 10, dt);
    }
  }

  /**
   * CENA 2 — TEMPESTADE DE FERRO (4–7s)
   * Pedro raises one hand -> cars, containers, beams & THOUSANDS of varied metallic fragments surge skyward
   * concentrating above the opponent -> opponent stares up completely surrounded -> Pedro slashes hand down!
   */
  private updateScene2IronStorm(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('focado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const s2 = t - 4.0; // 0..3s
    const riseP = smoothstep(0.0, 2.2, s2);
    const slashDownP = smoothstep(2.45, 2.98, s2);

    // Raise right hand high, then slash sharply downward at 6.5–7.0s to command the Iron Rain!
    this.attacker.rightShoulder.rotation.set(
      THREE.MathUtils.lerp(-2.55, -0.75, slashDownP),
      0,
      -0.12,
    );
    this.defender.head.rotation.x = -0.78; // Opponent looking straight up in terror!

    // Sweep cars, containers, beams & pipes up into the swirling storm overhead!
    for (const p of this.detachableProps) {
      const a = p.orbitAngle + t * 0.9;
      _vA.set(
        this.defenderPos.x + Math.cos(a) * p.orbitRadius,
        p.orbitHeight,
        Math.sin(a) * p.orbitRadius,
      );
      p.obj.position.lerpVectors(p.basePos, _vA, riseP);
      p.obj.rotation.set(
        p.baseRot.x + riseP * t * p.spinSpeed.x,
        p.baseRot.y + riseP * t * p.spinSpeed.y,
        p.baseRot.z + riseP * t * p.spinSpeed.z,
      );
    }

    // Surge THOUSANDS of GPU-instanced non-cubic fragments into a swirling metallic canopy above the opponent!
    for (let i = 0; i < this.rainFragments.length; i++) {
      const f = this.rainFragments[i];
      const a = f.stormAngle + t * (1.2 + (i % 5) * 0.25);
      const r = f.stormRadius * THREE.MathUtils.lerp(1.45, 0.85, riseP);
      const y = THREE.MathUtils.lerp(0.6, f.stormY, riseP);
      _vA.set(this.defenderPos.x + Math.cos(a) * r, y, Math.sin(a) * r);
      _euler.set(t * f.rotSpeed * 0.4, a, t * f.rotSpeed * 0.3);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(f.scale * Math.max(0.05, riseP));
      _mat4.compose(_vA, _quat, _scaleVec);
      this.rainInstMeshes[f.meshType].setMatrixAt(f.localIdx, _mat4);
    }
    this.flushRainInstMeshes();

    if (s2 < 1.55) {
      // Camera tilts skyward watching hundreds of cars, girders & thousands of shards swirl overhead!
      _vCamPos.set(this.defenderPos.x - 16, 4.5, 22);
      _vB.set(this.defenderPos.x, 26, 0);
      this.setCamera(_vCamPos, _vB, 60, 7, dt);
    } else if (s2 < 2.4) {
      // Close-up beside opponent staring up at the terrifying iron sky!
      _vCamPos.set(this.defenderPos.x - 2.6, 1.35, 2.4);
      _vB.set(this.defenderPos.x + 2, 18, 0);
      this.setCamera(_vCamPos, _vB, 56, 9, dt);
    } else {
      // Sharp cut to Pedro slashing his hand downward!
      _vCamPos.set(2.4, 1.65, 2.1);
      _vB.set(0.2, 1.45, 0);
      this.setCamera(_vCamPos, _vB, 38, 12, dt);
    }
  }

  /**
   * CENA 3 — CHUVA METÁLICA (7–11s)
   * Torrential rain of THOUSANDS of metallic fragments slams into the terrain at varied steep angles ->
   * sparks, metallic clangs, ricochets, foreground fly-bys, panoramic storm scale ->
   * Pedro stands utterly motionless controlling all pieces! (ZERO per-fragment damage!)
   */
  private updateScene3MetalRain(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('serio');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.06);

    // Opponent desperately shields head while metallic rain hammers all around them!
    this.defender.root.position.set(this.defenderPos.x + Math.sin(t * 9) * 0.45, 0, Math.cos(t * 7) * 0.35);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.torso.rotation.x = 0.34;
    this.defender.leftShoulder.rotation.set(-1.9, 0.35, 0.25);
    this.defender.rightShoulder.rotation.set(-1.9, -0.35, -0.25);
    this.defender.leftElbow.rotation.x = -1.4;
    this.defender.rightElbow.rotation.x = -1.4;

    if (!this.rainSoundStarted) {
      this.rainSoundStarted = true;
      this.audio.startMetalRainClangs();
    }

    const s3 = t - 7.0; // 0..4s

    // Keep heavy cars/containers swirling high in the outer storm ring
    for (const p of this.detachableProps) {
      const a = p.orbitAngle + t * 1.1;
      p.obj.position.set(
        this.defenderPos.x + Math.cos(a) * (p.orbitRadius + 6),
        p.orbitHeight + 8,
        Math.sin(a) * (p.orbitRadius + 6),
      );
      p.obj.rotation.set(t * p.spinSpeed.x, t * p.spinSpeed.y, t * p.spinSpeed.z);
    }

    // Rain THOUSANDS of varied metallic fragments down at steep angles + embed/ricochet!
    for (let i = 0; i < this.rainFragments.length; i++) {
      const f = this.rainFragments[i];
      const localT = s3 - f.fallDelay * 0.72;
      if (localT <= 0) {
        const a = f.stormAngle + t * 1.3;
        _vA.set(this.defenderPos.x + Math.cos(a) * f.stormRadius * 0.85, f.stormY, Math.sin(a) * f.stormRadius * 0.85);
        _euler.set(t * f.rotSpeed * 0.4, a, 0);
      } else {
        const fallDist = f.stormY - f.landPos.y;
        const fallDur = Math.max(0.25, fallDist / f.fallSpeed);
        const fp = clamp01(localT / fallDur);
        if (fp < 1) {
          // Steep slanted high-velocity plunge!
          const startX = f.landPos.x - 10 * (1 - fp);
          const startZ = f.landPos.z + (i % 2 === 0 ? 5 : -5) * (1 - fp);
          _vA.set(
            THREE.MathUtils.lerp(startX, f.landPos.x, fp),
            THREE.MathUtils.lerp(f.stormY, f.landPos.y, fp * fp),
            THREE.MathUtils.lerp(startZ, f.landPos.z, fp),
          );
          _euler.set(fp * 5 + i, fp * 3, 0.38);
        } else {
          // Ricochet bounce slightly, then stick jaggedly into the cracked asphalt!
          const bounceT = localT - fallDur;
          const hop = bounceT < 0.25 ? Math.sin((bounceT / 0.25) * Math.PI) * 1.2 : 0;
          _vA.set(f.landPos.x + Math.min(1.5, bounceT * 4) * (i % 2 === 0 ? 0.4 : -0.4), f.landPos.y + hop, f.landPos.z);
          _euler.set(0.55 + (i % 5) * 0.2, i * 1.3, 0.42);
        }
      }
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(f.scale);
      _mat4.compose(_vA, _quat, _scaleVec);
      this.rainInstMeshes[f.meshType].setMatrixAt(f.localIdx, _mat4);
    }
    this.flushRainInstMeshes();

    // Sweeping panoramic camera showcasing both motionless Pedro and the violent iron rainstorm!
    const shake = 0.28;
    const panP = s3 / 4.0;
    const ang = THREE.MathUtils.lerp(-0.7, 0.75, panP);
    _vCamPos.set(
      this.defenderPos.x + Math.sin(ang) * 26 + Math.sin(t * 48) * shake,
      6.5 + Math.cos(t * 52) * shake,
      Math.cos(ang) * 26,
    );
    _vB.set(this.defenderPos.x - 4, 3.2, 0);
    this.setCamera(_vCamPos, _vB, 56, 8, dt);
    this.hudEffects.speedLinesAlpha = 0.36;
  }

  /**
   * CENA 4 — ASCENSÃO DOS METAIS (11–14s)
   * Pedro slowly closes his fist -> ALL fragments FREEZE instantaneously mid-air in brief eerie silence (11.0–12.0s) ->
   * Pedro thrusts arm violently skyward -> EVERY metal piece, car, beam & container rips vertically up through the clouds,
   * darkening the entire industrial city below!
   */
  private updateScene4AscentOfMetals(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('determinado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.head.rotation.x = -0.82;

    const s4 = t - 11.0; // 0..3s
    const isFrozen = s4 < 0.95;

    if (isFrozen) {
      if (!this.freezeSilenceSet) {
        this.freezeSilenceSet = true;
        this.audio.stopMetalRainClangs();
        this.audio.setFreezeSilence(true);
      }
      // Pedro slowly closes his right fist -> everything locks motionless in mid-air!
      this.attacker.rightShoulder.rotation.set(-1.42, 0, -0.05);
      // Keep fragments suspended eerily frozen right above the ground / mid-air!
      for (let i = 0; i < this.rainFragments.length; i++) {
        const f = this.rainFragments[i];
        const hoverY = f.landPos.y + 1.2 + (i % 11) * 1.9;
        _vA.set(f.landPos.x, hoverY, f.landPos.z);
        _euler.set(i * 0.7, i * 1.1, 0.35);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(f.scale);
        _mat4.compose(_vA, _quat, _scaleVec);
        this.rainInstMeshes[f.meshType].setMatrixAt(f.localIdx, _mat4);
      }
      this.flushRainInstMeshes();

      _vCamPos.set(1.9, 1.52, 1.65);
      _vB.set(0.3, 1.45, 0);
      this.setCamera(_vCamPos, _vB, 34, 10, dt);
    } else {
      // VIOLENT SKYWARD ASCENT (11.95–14.0s)!
      if (!this.ascentCreakPlayed) {
        this.ascentCreakPlayed = true;
        this.audio.setFreezeSilence(false);
        this.audio.playAscentAndCompactionCreak();
        this.hudEffects.pedroMagneticPulseAlpha = 0.72;
      }

      const upP = smoothstep(0.95, 3.0, s4);
      this.attacker.rightShoulder.rotation.set(THREE.MathUtils.lerp(-1.42, -2.85, Math.min(1, upP * 2.5)), 0, -0.08);

      // Rip ALL cars, containers, poles, beams & pipes vertically into the storm clouds!
      for (const p of this.detachableProps) {
        const a = p.orbitAngle + t * 1.4;
        const targetR = THREE.MathUtils.lerp(p.orbitRadius + 6, 36, upP);
        p.obj.position.set(
          this.defenderPos.x + Math.cos(a) * targetR,
          THREE.MathUtils.lerp(p.orbitHeight + 8, this.sphereSkyCenter.y + Math.sin(p.orbitAngle * 3) * 18, upP),
          Math.sin(a) * targetR,
        );
        p.obj.rotation.set(t * p.spinSpeed.x * 1.5, t * p.spinSpeed.y * 1.5, t * p.spinSpeed.z * 1.5);
      }

      // Massive vertical metal streams rocketing skyward toward the 94m sky focal point!
      for (let i = 0; i < this.rainFragments.length; i++) {
        const f = this.rainFragments[i];
        const rise = Math.pow(upP, 1.15) * 94 * f.ascentSpeed;
        const spiralAng = f.stormAngle + upP * 4.5;
        const rad = THREE.MathUtils.lerp(Math.hypot(f.landPos.x - this.defenderPos.x, f.landPos.z), 40, upP);
        _vA.set(
          this.defenderPos.x + Math.cos(spiralAng) * rad,
          f.landPos.y + 1.5 + rise,
          Math.sin(spiralAng) * rad,
        );
        _euler.set(t * f.rotSpeed, spiralAng, 0);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(f.scale);
        _mat4.compose(_vA, _quat, _scaleVec);
        this.rainInstMeshes[f.meshType].setMatrixAt(f.localIdx, _mat4);
      }
      this.flushRainInstMeshes();

      // Darken the city lighting progressively as thousands of tons of metal eclipse the sky!
      this.sunDirLight.intensity = THREE.MathUtils.lerp(1.55, 0.65, upP);
      (this.skyShadowMesh.material as THREE.MeshBasicMaterial).opacity = upP * 0.55;

      // Dramatic vertical tracking camera sweeping upward alongside the ascending rivers of iron!
      _vCamPos.set(this.defenderPos.x - 24, THREE.MathUtils.lerp(6, 56, upP), 48);
      _vB.set(this.defenderPos.x, THREE.MathUtils.lerp(24, 86, upP), 0);
      this.setCamera(_vCamPos, _vB, 62, 7, dt);
      this.hudEffects.speedLinesAlpha = 0.5;
    }
  }

  /**
   * CENA 5 — FORMAÇÃO DA ESFERA COLOSSAL (14–18s)
   * All cars, beams, containers & fragments compress inward under Pedro's magnetic pressure into the
   * 80-METER COLOSSAL COMPRESSED METAL SPHERE -> orbital camera showcasing crushed cars, girders, plates & pipes ->
   * low-angle shot beside opponent looking straight up as the 80m sphere eclipses the entire sky ->
   * Pedro holds it suspended effortlessly with ONE hand!
   */
  private updateScene5ColossalSphere(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('serio');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    // Pedro holds the 80-meter sphere suspended with just ONE raised hand!
    this.attacker.rightShoulder.rotation.set(-2.65, 0, -0.1);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.defender.head.rotation.x = -0.9;

    const s5 = t - 14.0; // 0..4s
    const compactP = smoothstep(0.0, 2.3, s5);

    // Pull remaining loose city cars/containers cleanly into the compacting 80-meter sphere!
    for (const p of this.detachableProps) {
      const pull = smoothstep(0.0, 1.5, s5);
      p.obj.visible = pull < 0.96;
      const a = p.orbitAngle + t * 2.2;
      const r = THREE.MathUtils.lerp(42, 26, pull);
      p.obj.position.set(
        this.sphereSkyCenter.x + Math.cos(a) * r,
        this.sphereSkyCenter.y + Math.sin(p.orbitAngle * 2) * (1 - pull) * 24,
        Math.sin(a) * r,
      );
      p.obj.rotation.set(t * 3, a, t * 2);
    }

    // Spiral outer metal shards tightly around the 80m sphere crust
    for (let i = 0; i < this.rainFragments.length; i++) {
      const f = this.rainFragments[i];
      const a = f.stormAngle + t * (1.8 + (i % 4) * 0.4);
      const r = THREE.MathUtils.lerp(66, 44 + (i % 9) * 2.1, compactP);
      const elev = Math.sin(f.stormAngle * 3 + i) * THREE.MathUtils.lerp(42, 24, compactP);
      _vA.set(this.sphereSkyCenter.x + Math.cos(a) * r, this.sphereSkyCenter.y + elev, Math.sin(a) * r);
      _euler.set(t * f.rotSpeed * 0.5, a, i);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(f.scale * (i % 3 === 0 ? 1.1 : 0.0)); // keep ~33% orbiting visibly around sphere!
      _mat4.compose(_vA, _quat, _scaleVec);
      this.rainInstMeshes[f.meshType].setMatrixAt(f.localIdx, _mat4);
    }
    this.flushRainInstMeshes();

    // Activate & animate the detailed 80-meter Colossal Compressed Metal Sphere!
    this.colossalSphere.root.visible = true;
    this.colossalSphere.root.position.copy(this.sphereSkyCenter);
    this.colossalSphere.setCompaction(compactP, t);

    // Massive dark shadow blankets the entire industrial city below!
    this.sunDirLight.intensity = 0.52;
    (this.skyShadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.78;
    this.skyShadowMesh.scale.setScalar(1.15);

    if (s5 < 2.2) {
      // Sweeping orbital camera showcasing the 80m sphere's crushed cars, I-beams, containers, pipes & sparks!
      const orbA = THREE.MathUtils.lerp(-0.4, 1.8, s5 / 2.2);
      _vCamPos.set(
        this.sphereSkyCenter.x + Math.cos(orbA) * 92,
        this.sphereSkyCenter.y + 8,
        Math.sin(orbA) * 92,
      );
      this.setCamera(_vCamPos, this.sphereSkyCenter, 56, 8, dt);
    } else if (s5 < 3.3) {
      // Terrifying low-angle camera beside the opponent looking straight up: 80m sphere occupies the ENTIRE sky!
      _vCamPos.set(this.defenderPos.x - 4.2, 1.3, 4.8);
      _vB.set(this.sphereSkyCenter.x, this.sphereSkyCenter.y - 16, 0);
      this.setCamera(_vCamPos, _vB, 66, 10, dt);
    } else {
      // Heroic shot of Pedro holding the 80m sphere overhead with ONE calm hand!
      _vCamPos.set(-3.2, 2.2, 3.8);
      _vB.set(16, 26, 0);
      this.setCamera(_vCamPos, _vB, 56, 10, dt);
    }
  }

  /**
   * CENA 6 — COLAPSO MAGNÉTICO (18–20s)
   * Pedro slams hand violently down -> magnetically propelled (NOT mere gravity!) downward acceleration ->
   * atmospheric pressure rings & speed streaks -> terrified opponent close-up -> distant panoramic shot ->
   * 80m sphere obliterates the ground opening a 120-METER CRATER, collapsing nearby structures & dust storm!
   * Applies exact 35% Max HP ONCE at t = 18.85s!
   */
  private updateScene6MagneticCollapse(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('determinado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    // Violent downward magnetic slam pose!
    this.attacker.torso.rotation.x = 0.22;
    this.attacker.rightShoulder.rotation.set(-0.55, 0, -0.08);
    this.attacker.rightElbow.rotation.x = -0.1;

    const hitTime = 18.85;
    if (t < hitTime) {
      const dropP = clamp01((t - 18.0) / (hitTime - 18.0));
      // Extreme magnetic propulsion acceleration (cubic surge straight down!)
      const sphereY = THREE.MathUtils.lerp(this.sphereSkyCenter.y, 35.0, Math.pow(dropP, 2.2));
      this.colossalSphere.root.visible = true;
      this.colossalSphere.root.position.set(this.defenderPos.x, sphereY, 0);
      this.colossalSphere.setCompaction(1.0, t);

      // Atmospheric Mach pressure rings peeling upward off the magnetically accelerated 80m sphere!
      this.descentRings.forEach((dr, idx) => {
        dr.position.set(this.defenderPos.x, sphereY - 12 + idx * 18, 0);
        dr.scale.setScalar(1 + dropP * (0.4 + idx * 0.2));
        (dr.material as THREE.MeshBasicMaterial).opacity = Math.sin(dropP * Math.PI) * 0.65;
      });

      this.defender.root.position.copy(this.defenderPos);
      this.defender.root.rotation.set(0, -Math.PI / 2, 0);
      this.defender.head.rotation.x = -0.95;
      this.defender.leftShoulder.rotation.set(-2.2, 0, 0.7);
      this.defender.rightShoulder.rotation.set(-2.2, 0, -0.7);

      this.hudEffects.speedLinesAlpha = 0.68;
      this.hudEffects.pedroMagneticPulseAlpha = 0.6;

      if (t < 18.42) {
        // Quick terrified close-up on opponent staring up at the falling 80-meter steel juggernaut!
        _vCamPos.set(this.defenderPos.x - 2.2, 1.5, 1.6);
        _vB.set(this.defenderPos.x, 1.52, 0);
        this.setCamera(_vCamPos, _vB, 34, 15, dt);
      } else {
        // Wide distant panoramic shot framing the full 80-meter sphere slamming into the industrial metropolis!
        _vCamPos.set(-34, 28, 128);
        _vB.set(this.defenderPos.x, Math.max(24, sphereY * 0.6), 0);
        this.setCamera(_vCamPos, _vB, 58, 12, dt);
      }
    } else {
      // CATACLYSMIC 120-METER CRATER IMPACT (18.85–20.0s)!
      if (!this.slamImpactPlayed) {
        this.slamImpactPlayed = true;
        this.audio.playSphereSlamCataclysm();
        this.triggerCraterDustBurst();
        this.hudEffects.flashAlpha = 0.96;
        this.hudEffects.pedroMagneticPulseAlpha = 1.0;
      }
      if (!this.impactDamageApplied) {
        this.impactDamageApplied = true;
        this.callbacks.onImpactApplyDamage(); // EXACT 35% MAX HP APPLIED ONCE!
      }

      const post = clamp01((t - hitTime) / 1.15);
      this.colossalSphere.root.position.set(this.defenderPos.x, 31.0 - post * 4.5, 0);
      this.craterGroup.visible = true;
      this.craterGroup.scale.setScalar(0.35 + smoothstep(0, 0.35, post) * 0.65);

      this.descentRings.forEach((dr) => {
        (dr.material as THREE.MeshBasicMaterial).opacity = 0;
      });

      // Massive expanding circular impact shockwave ring across the city!
      this.impactShockwaveRing.scale.setScalar(1 + post * 13.5);
      (this.impactShockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - post) * 0.88;

      // Nearby industrial factories & transmission towers buckle and collapse from the shockwave!
      for (let i = 0; i < this.collapsingTowers.length; i++) {
        const tw = this.collapsingTowers[i];
        tw.rotation.z = damp(tw.rotation.z, (i % 2 === 0 ? 1 : -1) * 0.38, 4.5, dt);
        tw.position.y = damp(tw.position.y, -4.5, 3.5, dt);
      }

      this.defender.root.visible = false;
      this.hideAllRainFragments();

      const shake = (1 - post) * 2.8;
      _vCamPos.set(
        -38 + Math.sin(t * 58) * shake,
        34 + Math.cos(t * 62) * shake,
        142,
      );
      _vB.set(this.defenderPos.x, 18, 0);
      this.setCamera(_vCamPos, _vB, 60, 10, dt);
      this.hudEffects.speedLinesAlpha = (1 - post) * 0.65;
    }
  }

  /**
   * CENA 7 — CLOSE FINAL DE PEDRO (20–22s) — ABSOLUTE SILENCE & COLD SUPERIORITY!
   * All intense music/explosions stop -> only quiet wind & tiny metal pings ->
   * camera starts behind Pedro showing the vast smoking 120m crater & crushed 80m sphere ->
   * sweeps laterally into an EXTREME CLOSE-UP on Pedro's cold serious BLACK eyes,
   * half-lit / half-shadowed face, NO smile, NO celebration, ZERO dialogue, tiny metallic fragments floating past!
   */
  private updateScene7SilentCloseUp(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.attacker.pedroLRig?.setExpression('serio');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Subtle controlled breathing posture, arms relaxed at sides, zero celebration!
    const breath = Math.sin(t * 2.2) * 0.015;
    this.attacker.torso.rotation.x = breath;
    this.attacker.leftShoulder.rotation.z = 0.08;
    this.attacker.rightShoulder.rotation.z = -0.08;

    if (!this.silentFinaleEntered) {
      this.silentFinaleEntered = true;
      this.audio.enterSilentFinale();
    }

    // Dim ambient sky light & illuminate strictly HALF of Pedro's face with crisp chiaroscuro side light!
    this.hemiLight.intensity = damp(this.hemiLight.intensity, 0.34, 5, dt);
    this.sunDirLight.intensity = damp(this.sunDirLight.intensity, 0.25, 5, dt);
    this.chiaroscuroKeyLight.position.set(0.65, 1.66, 0.72); // Strictly illuminates right half of Pedro's face!
    this.chiaroscuroKeyLight.intensity = 3.2;

    const s7 = t - 20.0; // 0..2s
    if (s7 < 0.72) {
      // Behind Pedro overlooking the colossal 80m sphere embedded inside the smoking 120m crater!
      const p = s7 / 0.72;
      _vCamPos.set(THREE.MathUtils.lerp(-3.2, -1.6, p), 1.85, THREE.MathUtils.lerp(1.4, 2.2, p));
      _vB.set(this.defenderPos.x, 12, 0);
      this.setCamera(_vCamPos, _vB, 48, 8, dt);
    } else {
      // Lateral sweep directly into an EXTREME CLOSE-UP on Pedro's cold serious BLACK eyes!
      const p = smoothstep(0.72, 1.65, s7);
      _vCamPos.set(
        THREE.MathUtils.lerp(1.45, 0.72, p),
        1.59,
        THREE.MathUtils.lerp(0.68, 0.16, p),
      );
      _vB.set(0, 1.59, 0);
      this.setCamera(_vCamPos, _vB, THREE.MathUtils.lerp(30, 21, p), 8, dt);
    }

    this.hudEffects.vignetteAlpha = 0.62;
    this.hudEffects.fadeBlackAlpha = smoothstep(21.4, 21.98, t);
  }

  private hideAllRainFragments(): void {
    for (let type = 0; type < 4; type++) {
      const inst = this.rainInstMeshes[type];
      for (let i = 0; i < inst.count; i++) {
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        inst.setMatrixAt(i, _mat4);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  private flushRainInstMeshes(): void {
    for (const m of this.rainInstMeshes) {
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private updateDustAndFaceShards(t: number, dt: number): void {
    for (let i = 0; i < this.dustPuffs.length; i++) {
      const p = this.dustPuffs[i];
      if (!p.active) {
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.dustInst.setMatrixAt(i, _mat4);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.dustInst.setMatrixAt(i, _mat4);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 0.65);
      p.scale += p.growSpeed * dt;
      const fade = 1 - p.life / p.maxLife;
      _mat4.compose(p.pos, _quat.identity(), _scaleVec.setScalar(p.scale * fade));
      this.dustInst.setMatrixAt(i, _mat4);
    }
    this.dustInst.instanceMatrix.needsUpdate = true;

    // Tiny silvery metallic shards drifting silently around Pedro's face during Scene 7!
    const showFaceShards = t >= 19.8;
    for (let i = 0; i < this.faceFloatInst.count; i++) {
      if (!showFaceShards) {
        _mat4.compose(_vA.set(0, -200, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
      } else {
        const a = (i / this.faceFloatInst.count) * Math.PI * 2 + t * (0.55 + (i % 4) * 0.15);
        const r = 0.28 + (i % 5) * 0.085;
        _vA.set(
          this.pedroPos.x + Math.cos(a) * r,
          1.46 + ((i % 7) - 3) * 0.055 + Math.sin(t * 2 + i) * 0.02,
          Math.sin(a) * r,
        );
        _euler.set(t + i, a, t * 0.8);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(0.55 + (i % 4) * 0.28);
        _mat4.compose(_vA, _quat, _scaleVec);
      }
      this.faceFloatInst.setMatrixAt(i, _mat4);
    }
    this.faceFloatInst.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.audio.dispose();
    this.colossalSphere.dispose();
    this.textures.dispose();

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
    this.attacker.pedroLRig?.setExpression('neutro');

    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
