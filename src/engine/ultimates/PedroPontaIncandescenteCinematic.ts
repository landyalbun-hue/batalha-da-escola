import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  buildLiquidIronVial,
  buildMorphingLiquidIronSpike,
  buildTwistedPlateGeometry,
  createPedroMetalTextureSuite,
  LiquidIronVialRig,
  MorphingIronSpikeRig,
  PedroCinematicCallbacks,
  PedroCinematicHudEffects,
  PedroMetalTextureSuite,
} from './PedroMagneticAssets';

interface OrbitDroplet {
  angle: number;
  speed: number;
  radius: number;
  yOff: number;
  scale: number;
}

interface SparkParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

interface DestructibleRockPillar {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  shattered: boolean;
  shatterX: number;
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

/**
 * Procedural rising-tension magnetic induction & railgun launch WebAudio synthesizer
 * for Pedro L Superattack 1: "Ponta Incandescente Suprema".
 */
class PontaIncandescenteAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private spinOsc: OscillatorNode | null = null;
  private spinGain: GainNode | null = null;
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

  public startMagneticTensionBed(): void {
    if (this.humOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const hum = ctx.createOscillator();
    const hg = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(52, now);
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.18, now + 1.2);
    hum.connect(hg);
    hg.connect(this.masterGain);
    hum.start(now);
    this.humOsc = hum;
    this.humGain = hg;

    // Metallic induction spin oscillator (pitch rises smoothly in Scene 4!)
    const spin = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const sg = ctx.createGain();
    spin.type = 'sawtooth';
    spin.frequency.setValueAtTime(95, now);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(640, now);
    filt.Q.value = 4.2;
    sg.gain.setValueAtTime(0.0001, now);
    spin.connect(filt);
    filt.connect(sg);
    sg.connect(this.masterGain);
    spin.start(now);
    this.spinOsc = spin;
    this.spinGain = sg;
  }

  public updateSpinAndHeat(spin01: number, heat01: number): void {
    if (!this.ctx || !this.spinOsc || !this.spinGain || !this.humOsc || !this.humGain) return;
    const now = this.ctx.currentTime;
    const freq = 110 + spin01 * 760 + heat01 * 280;
    this.spinOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.spinGain.gain.setTargetAtTime(spin01 > 0.02 ? 0.05 + spin01 * 0.22 : 0.0001, now, 0.08);
    this.humOsc.frequency.setTargetAtTime(52 + heat01 * 48, now, 0.1);
    this.humGain.gain.setTargetAtTime(0.14 + heat01 * 0.2, now, 0.1);
  }

  public playVialCapPopAndFlow(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Crisp metallic screw-cap magnetic pop
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(1450, now);
    pop.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    pop.connect(pg);
    pg.connect(this.masterGain);
    pop.start(now);
    pop.stop(now + 0.17);

    // Liquid mercury/iron magnetic extraction resonance shimmer
    [320, 480, 710].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + 0.12 + idx * 0.08);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 1.8);
      g.gain.setValueAtTime(0.08, now + 0.12 + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + 0.12 + idx * 0.08);
      osc.stop(now + 1.95);
    });
  }

  public playSpikeForgeRing(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [880, 1320, 1760].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.12, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + 1.25);
    });
  }

  public playRailgunLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Supersonic magnetic discharge crack + sub-bass cannon punch
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(195, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    sg.gain.setValueAtTime(0.68, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.0);

    const len = Math.floor(ctx.sampleRate * 0.85);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.8);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  public playSupremeImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(135, now);
    boom.frequency.exponentialRampToValueAtTime(20, now + 1.45);
    bg.gain.setValueAtTime(0.75, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    boom.connect(bg);
    bg.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 1.55);

    const len = Math.floor(ctx.sampleRate * 1.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.48));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 1.85);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.58, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  public fadeOutEnd(): void {
    if (!this.ctx || !this.humGain || !this.spinGain) return;
    const now = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(0.001, now, 0.35);
    this.spinGain.gain.setTargetAtTime(0.001, now, 0.12);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.humOsc?.stop();
    } catch {
      // ignore
    }
    try {
      this.spinOsc?.stop();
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
 * Exclusive 22-second 3D cinematic for Pedro L Superattack 1 (Lv. 70 · 80% Fixed Max HP):
 * "Ponta Incandescente Suprema" — Campo da Ressonância Magnética.
 */
export class PedroPontaIncandescenteCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: PedroCinematicCallbacks;
  private readonly audio = new PontaIncandescenteAudioEngine();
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

  // Hero 3D Models
  private readonly vial: LiquidIronVialRig;
  private readonly spike: MorphingIronSpikeRig;
  private readonly liquidStreamMesh: THREE.Mesh;
  private readonly magneticRings: THREE.Mesh[] = [];
  private readonly fieldLineMeshes: THREE.Line[] = [];
  private readonly launchShockwaveMesh: THREE.Mesh;
  private readonly launchTrailMesh: THREE.Mesh;
  private readonly groundCrackMesh: THREE.Mesh;
  private readonly impactBurstMesh: THREE.Mesh;

  // Dynamic Lighting (Orange incandescent glow onto Pedro's serious face!)
  private readonly spikeGlowLight: THREE.PointLight;
  private readonly impactFlashLight: THREE.PointLight;

  // Instanced Orbiting Liquid Droplets, Ground Metallic Shards, Sparks & Knockback Dust
  private readonly dropletInst: THREE.InstancedMesh;
  private readonly droplets: OrbitDroplet[] = [];
  private readonly metalShardInst: THREE.InstancedMesh;
  private readonly shardBases: THREE.Vector3[] = [];
  private readonly sparkInst: THREE.InstancedMesh;
  private readonly sparks: SparkParticle[] = [];
  private readonly rockPillars: DestructibleRockPillar[] = [];

  // Event guards
  private capPopPlayed = false;
  private forgeRingPlayed = false;
  private launchPlayed = false;
  private impactTriggered = false;
  private endFadePlayed = false;
  private camInit = false;

  // Coordinates: Pedro at x = 0 facing +X; Opponent at x = 22 -> blasted +400m down the rocky valley!
  private readonly pedroPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderStartPos = new THREE.Vector3(24, 0, 0);
  private readonly spikeHoverPos = new THREE.Vector3(1.15, 1.48, 0);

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

    // Swap immediately to exclusive stage: Campo da Ressonância Magnética!
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x161d28);
    this.scene.fog = new THREE.FogExp2(0x1c2430, 0.0018);
    this.camera.far = Math.max(this.savedCameraFar, 1600);
    this.camera.updateProjectionMatrix();

    this.scene.add(this.envGroup);

    // 1. Dramatic Stormy Volumetric-Style Lighting + Dynamic Incandescent Spike Glow
    const hemi = new THREE.HemisphereLight(0x9cb4cc, 0x1a1e26, 1.15);
    const keyDir = new THREE.DirectionalLight(0xd8e6f4, 1.55);
    keyDir.position.set(-45, 85, 55);
    const rimDir = new THREE.DirectionalLight(0x60a5fa, 0.85);
    rimDir.position.set(80, 35, -60);
    this.spikeGlowLight = new THREE.PointLight(0xff7a18, 0, 18);
    this.spikeGlowLight.position.copy(this.spikeHoverPos);
    this.impactFlashLight = new THREE.PointLight(0xffa43b, 0, 120);
    this.impactFlashLight.position.set(this.defenderStartPos.x, 4, 0);
    this.envGroup.add(hemi, keyDir, rimDir, this.spikeGlowLight, this.impactFlashLight);

    // 2. Brooding Grey Overcast Sky Dome
    const skyGeom = this.trackG(new THREE.SphereGeometry(900, 28, 20));
    const skyMat = this.trackM(
      new THREE.MeshBasicMaterial({ map: this.textures.stormSkyTexture, side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, skyMat));

    // 3. Extensive Rocky Wasteland Valley (850m wide along +X for the 400m knockback trajectory!)
    const terrainGeom = this.trackG(new THREE.PlaneGeometry(1050, 480, 96, 48));
    terrainGeom.rotateX(-Math.PI / 2);
    const tPos = terrainGeom.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i);
      const vz = tPos.getZ(i);
      // Keep central knockback corridor relatively walkable while raising rugged ridges on the flanks!
      const corridorMask = smoothstep(14, 95, Math.abs(vz));
      const bump =
        Math.sin(vx * 0.032) * Math.cos(vz * 0.04) * 2.4 +
        Math.sin(vx * 0.11 + vz * 0.09) * 0.55 +
        corridorMask * (14 + Math.abs(Math.sin(vx * 0.022 + vz * 0.018)) * 34);
      tPos.setY(i, Math.max(-0.2, bump * corridorMask + (1 - corridorMask) * Math.sin(vx * 0.07) * 0.12));
    }
    terrainGeom.computeVertexNormals();
    const terrainMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x737b86,
        map: this.textures.industrialRockAlbedo,
        normalMap: this.textures.industrialRockNormal,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughness: 0.9,
        metalness: 0.08,
      }),
    );
    const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
    terrainMesh.position.set(220, 0, 0);
    this.envGroup.add(terrainMesh);

    // Distant sculpted mountain silhouettes framing the vast 450m horizon
    const mtnMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x2d3642,
        normalMap: this.textures.industrialRockNormal,
        roughness: 0.92,
      }),
    );
    const mtnGeom = this.trackG(new THREE.ConeGeometry(75, 110, 7));
    for (let i = 0; i < 16; i++) {
      const mtn = new THREE.Mesh(mtnGeom, mtnMat);
      const side = i % 2 === 0 ? -1 : 1;
      const x = -80 + i * 48;
      const z = side * (165 + (i % 3) * 45);
      mtn.position.set(x, 42, z);
      mtn.scale.set(1.1 + (i % 3) * 0.45, 0.8 + (i % 4) * 0.35, 1.2);
      mtn.rotation.y = i * 0.7;
      this.envGroup.add(mtn);
    }

    // Temporary destructible rock outcrops along the 400m knockback corridor (x = 55 .. 380)!
    const rockGeom = this.trackG(new THREE.DodecahedronGeometry(3.2, 1));
    const rPos = rockGeom.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      rPos.setY(i, rPos.getY(i) * 1.65);
    }
    rockGeom.computeVertexNormals();
    for (let i = 0; i < 10; i++) {
      const px = 62 + i * 34;
      const pz = (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.8);
      const rm = new THREE.Mesh(rockGeom, terrainMat);
      rm.position.set(px, 3.2, pz);
      rm.scale.set(0.85 + (i % 3) * 0.3, 1.0 + (i % 2) * 0.45, 0.9);
      rm.rotation.y = i * 1.1;
      this.envGroup.add(rm);
      this.rockPillars.push({ mesh: rm, basePos: rm.position.clone(), shattered: false, shatterX: px });
    }

    // 4. Hero 3D Models: Detailed 18cm Glass Vial + Continuous Vertex-Morphing 80cm Helical Iron Spike!
    this.vial = buildLiquidIronVial(quality, this.textures);
    this.envGroup.add(this.vial.root);

    this.spike = buildMorphingLiquidIronSpike(quality, this.textures);
    this.spike.root.visible = false;
    // Aim spike horizontally straight along +X (toward opponent!)
    this.spike.root.rotation.y = Math.PI / 2;
    this.envGroup.add(this.spike.root);

    // Continuous shimmering metallic liquid stream ribbon connecting uncapped vial -> floating ferrofluid mass
    const streamGeom = this.trackG(new THREE.CylinderGeometry(0.012, 0.022, 1.0, 14, 8));
    const streamMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xdce7f2,
        map: this.textures.polishedSteelAlbedo,
        metalness: 0.97,
        roughness: 0.08,
        clearcoat: 1.0,
      }),
    );
    this.liquidStreamMesh = new THREE.Mesh(streamGeom, streamMat);
    this.liquidStreamMesh.visible = false;
    this.envGroup.add(this.liquidStreamMesh);

    // 5. Concentric Magnetic Induction Rings (silvery-white/blue tones — NOT generic magic!) & 3D Field Lines
    for (let i = 0; i < 4; i++) {
      const rg = this.trackG(new THREE.TorusGeometry(0.24 + i * 0.14, 0.009, 10, 48));
      const rm = this.trackM(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xe2e8f0 : 0x7dd3fc,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const ring = new THREE.Mesh(rg, rm);
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(this.spikeHoverPos);
      this.envGroup.add(ring);
      this.magneticRings.push(ring);
    }

    // 3D Toroidal Magnetic Dipole Field Lines arching around the accelerating spike!
    const lineMat = this.trackM(
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }),
    );
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 24; s++) {
        const u = (s / 24) * Math.PI;
        const r = Math.sin(u) * (0.48 + (i % 2) * 0.16);
        const x = (s / 24 - 0.5) * 1.35;
        pts.push(new THREE.Vector3(x, Math.cos(ang) * r, Math.sin(ang) * r));
      }
      const lg = this.trackG(new THREE.BufferGeometry().setFromPoints(pts));
      const line = new THREE.Line(lg, lineMat);
      line.position.copy(this.spikeHoverPos);
      this.envGroup.add(line);
      this.fieldLineMeshes.push(line);
    }

    // Ground Cracks beneath Pedro's feet during Scene 4 extreme magnetic pressure
    const crackGeom = this.trackG(new THREE.RingGeometry(0.4, 3.8, 24, 1));
    crackGeom.rotateX(-Math.PI / 2);
    const crackMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0x090c12, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.groundCrackMesh = new THREE.Mesh(crackGeom, crackMat);
    this.groundCrackMesh.position.set(this.pedroPos.x, 0.03, 0);
    this.envGroup.add(this.groundCrackMesh);

    // Supersonic Launch Circular Shockwave & Blazing Orange Trail Cone
    const swGeom = this.trackG(new THREE.TorusGeometry(1.0, 0.16, 12, 48));
    swGeom.rotateY(Math.PI / 2);
    const swMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.launchShockwaveMesh = new THREE.Mesh(swGeom, swMat);
    this.launchShockwaveMesh.position.copy(this.spikeHoverPos);
    this.envGroup.add(this.launchShockwaveMesh);

    const trailGeom = this.trackG(new THREE.CylinderGeometry(0.05, 0.34, 14, 16, 1, true));
    trailGeom.rotateZ(-Math.PI / 2);
    const trailMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xff7b1a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.launchTrailMesh = new THREE.Mesh(trailGeom, trailMat);
    this.envGroup.add(this.launchTrailMesh);

    // Stylized Electromagnetic Burst Sphere on Impact (ZERO blood/piercing!)
    const impGeom = this.trackG(new THREE.SphereGeometry(1.0, 24, 18));
    const impMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffaa33,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.impactBurstMesh = new THREE.Mesh(impGeom, impMat);
    this.impactBurstMesh.position.set(this.defenderStartPos.x, 1.5, 0);
    this.envGroup.add(this.impactBurstMesh);

    // 6. Instanced Orbiting Liquid Silver Iron Droplets (Scene 2–3)
    const dropCount = quality === 'ultra' ? 72 : quality === 'high' ? 48 : quality === 'medium' ? 32 : 18;
    const dropGeom = this.trackG(new THREE.IcosahedronGeometry(0.022, 2));
    const dropMat = this.trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2eaf2,
        metalness: 0.98,
        roughness: 0.06,
        clearcoat: 1.0,
      }),
    );
    this.dropletInst = new THREE.InstancedMesh(dropGeom, dropMat, dropCount);
    this.dropletInst.frustumCulled = false;
    this.envGroup.add(this.dropletInst);
    for (let i = 0; i < dropCount; i++) {
      this.droplets.push({
        angle: (i / dropCount) * Math.PI * 2,
        speed: 2.8 + (i % 5) * 0.9,
        radius: 0.16 + (i % 7) * 0.042,
        yOff: ((i % 9) - 4) * 0.036,
        scale: 0.45 + (i % 5) * 0.25,
      });
    }

    // 7. Instanced Scattered Ground Metallic Fragments that Vibrate & Levitate with Pedro's Field!
    const shardCount = quality === 'ultra' ? 220 : quality === 'high' ? 140 : quality === 'medium' ? 85 : 42;
    const shardGeom = this.trackG(buildTwistedPlateGeometry(0.28, 0.18));
    const shardMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b4,
        map: this.textures.rustedMetalAlbedo,
        normalMap: this.textures.rustedMetalNormal,
        metalness: 0.88,
        roughness: 0.32,
      }),
    );
    this.metalShardInst = new THREE.InstancedMesh(shardGeom, shardMat, shardCount);
    this.metalShardInst.frustumCulled = false;
    this.envGroup.add(this.metalShardInst);
    for (let i = 0; i < shardCount; i++) {
      const ang = (i / shardCount) * Math.PI * 2 + i * 0.37;
      const r = 1.4 + (i % 19) * 1.15;
      this.shardBases.push(new THREE.Vector3(Math.cos(ang) * r, 0.08, Math.sin(ang) * r));
    }

    // 8. Reusable Instanced Sparks & Dust Pool
    const sparkCount = quality === 'ultra' ? 220 : quality === 'high' ? 150 : quality === 'medium' ? 90 : 48;
    const sparkGeom = this.trackG(new THREE.OctahedronGeometry(0.035, 0));
    const sparkMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffb347,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sparkInst = new THREE.InstancedMesh(sparkGeom, sparkMat, sparkCount);
    this.sparkInst.frustumCulled = false;
    this.envGroup.add(this.sparkInst);
    for (let i = 0; i < sparkCount; i++) {
      this.sparks.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 0.5, scale: 1 });
    }

    // Set initial grounded positions & serious expression
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderStartPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);
    this.attacker.pedroLRig?.setExpression('serio');
    if (this.attacker.pedroLRig) {
      this.attacker.pedroLRig.vsHandShards.visible = false;
    }

    this.audio.startMagneticTensionBed();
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

  private curlPedroRightFingers(curlAmount: number): void {
    const h = this.attacker.pedroLRig?.rightHand5;
    if (!h) return;
    const c = clamp01(curlAmount);
    h.thumb.base.rotation.z = -0.35 * c;
    h.index.base.rotation.x = 1.05 * c;
    h.index.tip.rotation.x = 0.85 * c;
    h.middle.base.rotation.x = 1.15 * c;
    h.middle.tip.rotation.x = 0.9 * c;
    h.ring.base.rotation.x = 1.2 * c;
    h.ring.tip.rotation.x = 0.95 * c;
    h.pinky.base.rotation.x = 1.25 * c;
    h.pinky.tip.rotation.x = 0.95 * c;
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

  private emitSpark(origin: THREE.Vector3, speedScale = 1.0, dirBiasX = 0): void {
    for (const sp of this.sparks) {
      if (!sp.active) {
        sp.active = true;
        sp.pos.copy(origin);
        sp.vel.set(
          dirBiasX + (Math.random() - 0.5) * 4.5 * speedScale,
          (Math.random() - 0.25) * 4.2 * speedScale,
          (Math.random() - 0.5) * 4.5 * speedScale,
        );
        sp.life = 0;
        sp.maxLife = 0.28 + Math.random() * 0.35;
        sp.scale = 0.65 + Math.random() * 1.15;
        return;
      }
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(22, elapsed));

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.32;
    this.hudEffects.fadeBlackAlpha = 0;
    this.hudEffects.pedroThermalDistortAlpha = 0;
    this.hudEffects.pedroMagneticPulseAlpha = 0;

    if (t < 4.0) {
      this.updateScene1Vial(t, dt);
    } else if (t < 7.0) {
      this.updateScene2Extraction(t, dt);
    } else if (t < 11.0) {
      this.updateScene3SpikeFormation(t, dt);
    } else if (t < 16.0) {
      this.updateScene4AccelerationAndHeat(t, dt);
    } else if (t < 20.0) {
      this.updateScene5SupremeLaunch(t, dt);
    } else {
      this.updateScene6Finale(t, dt);
    }

    this.updateGroundShardsAndSparks(t, dt);
  }

  /**
   * CENA 1 — O FRASCO DE FERRO LÍQUIDO (0–4s)
   * Serious face close-up -> pulls detailed 18cm glass vial -> extreme close-up as liquid iron ripples inside ->
   * "Agora eu sei controlar muito melhor o meu poder." -> close-up on black eyes -> tosses vial upward!
   */
  private updateScene1Vial(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('serio');

    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderStartPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const drawP = smoothstep(0.45, 1.35, t);
    const tossP = smoothstep(3.35, 3.98, t);

    // Raise right hand holding the 18cm glass vial, then flick upward to toss at 3.35–4.0s!
    this.attacker.rightShoulder.rotation.set(
      THREE.MathUtils.lerp(-0.2, -1.18, drawP) - tossP * 0.55,
      0.12 * drawP,
      -0.1 * drawP,
    );
    this.attacker.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.2, -1.05, drawP) + tossP * 0.55;
    this.curlPedroRightFingers(drawP * (1 - tossP));

    this.attacker.root.updateMatrixWorld(true);
    this.attacker.rightHand.getWorldPosition(_vA);

    this.vial.root.visible = true;
    this.vial.capGroup.position.set(0, 0.086, 0);
    this.vial.capGroup.rotation.set(0, 0, 0);
    if (tossP < 0.12) {
      this.vial.root.position.set(_vA.x + 0.05, _vA.y + 0.03, _vA.z);
      this.vial.root.rotation.set(0.15, t * 0.35, -0.18);
    } else {
      // Toss upward cleanly into the air ahead of Pedro!
      const airP = (tossP - 0.12) / 0.88;
      this.vial.root.position.set(
        THREE.MathUtils.lerp(_vA.x + 0.05, 1.05, airP),
        THREE.MathUtils.lerp(_vA.y + 0.03, 2.15, Math.sin(airP * Math.PI * 0.65)),
        THREE.MathUtils.lerp(_vA.z, 0, airP),
      );
      this.vial.root.rotation.set(airP * 2.1, airP * 1.4, -airP * 1.6);
    }
    // Shimmering liquid iron inside glass reacts visibly to Pedro's magnetism!
    this.vial.setFill(1.0, t, smoothstep(1.2, 3.2, t) * 1.35);

    this.spike.root.visible = false;
    this.liquidStreamMesh.visible = false;
    this.hideDroplets();
    this.audio.updateSpinAndHeat(0, 0);

    if (t < 1.35) {
      // Serious face close-up
      _vCamPos.set(1.35, 1.56, 0.72);
      _vB.set(0, 1.54, 0);
      this.setCamera(_vCamPos, _vB, 30, t < 0.08 ? 0 : 7, dt);
    } else if (t < 2.85) {
      // EXTREME CLOSE-UP on the 18cm glass vial in Pedro's hand as liquid silver iron stirs inside!
      _vCamPos.set(this.vial.root.position.x + 0.28, this.vial.root.position.y + 0.05, this.vial.root.position.z + 0.42);
      this.setCamera(_vCamPos, this.vial.root.position, 26, 9, dt);
    } else if (t < 3.45) {
      // Close-up zooming into Pedro's intense black eyes
      _vCamPos.set(0.92, 1.59, 0.24);
      _vB.set(0, 1.58, 0);
      this.setCamera(_vCamPos, _vB, 24, 10, dt);
    } else {
      // Track Pedro tossing the vial skyward
      _vCamPos.set(1.55, 1.65, 1.65);
      this.setCamera(_vCamPos, this.vial.root.position, 38, 9, dt);
    }
  }

  /**
   * CENA 2 — EXTRAÇÃO DO FERRO LÍQUIDO (4–7s)
   * Slow-motion vial spin -> Pedro extends hand -> metallic cap unscrews & pops off magnetically ->
   * continuous shimmering silver iron stream pours out into hovering ferrofluid mass with orbiting 3D droplets ->
   * empty glass vial tumbles to the ground!
   */
  private updateScene2Extraction(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.attacker.pedroLRig?.setExpression('focado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Pedro calmly extends right hand toward the floating vial
    const ext = smoothstep(4.0, 4.65, t);
    this.attacker.rightShoulder.rotation.set(-1.5 * ext, 0, -0.06);
    this.attacker.rightElbow.rotation.x = -0.14;
    this.curlPedroRightFingers(0.18);

    const s2 = t - 4.0; // 0..3s
    const capP = smoothstep(0.45, 1.1, s2);
    const drainP = smoothstep(0.75, 2.25, s2);
    const fallP = smoothstep(2.15, 2.98, s2);

    if (s2 >= 0.48 && !this.capPopPlayed) {
      this.capPopPlayed = true;
      this.audio.playVialCapPopAndFlow();
      this.hudEffects.pedroMagneticPulseAlpha = 0.55;
    }

    // Slow-motion floating glass vial -> tilts sideways as liquid drains -> empty glass falls to rocky ground!
    this.vial.root.visible = true;
    const vialY = THREE.MathUtils.lerp(2.22, 2.02, drainP) - Math.pow(fallP, 2.0) * 1.94;
    this.vial.root.position.set(1.12 - fallP * 0.22, Math.max(0.06, vialY), 0.14);
    this.vial.root.rotation.set(
      THREE.MathUtils.lerp(0.6, 1.85, drainP) + fallP * 1.4,
      s2 * 0.75,
      THREE.MathUtils.lerp(-0.4, -2.05, drainP),
    );
    this.vial.capGroup.position.set(0, 0.086 + capP * 0.55, capP * 0.25);
    this.vial.capGroup.rotation.set(capP * 5.0, capP * 9.0, capP * 3.0);
    this.vial.setFill(1 - drainP, t, 1.6);

    // Continuous shimmering liquid metal stream connecting uncapped neck -> hovering ferrofluid center!
    const streamActive = drainP > 0.03 && drainP < 0.98;
    this.liquidStreamMesh.visible = streamActive;
    if (streamActive) {
      _vA.copy(this.vial.root.position);
      _vB.copy(this.spikeHoverPos);
      const dist = Math.max(0.05, _vA.distanceTo(_vB));
      this.liquidStreamMesh.position.lerpVectors(_vA, _vB, 0.5);
      this.liquidStreamMesh.scale.set(1.15, dist, 1.15);
      _vC.subVectors(_vB, _vA).normalize();
      this.liquidStreamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _vC);
    }

    // Churning magnetically suspended silver ferrofluid blob grows smoothly as liquid exits the vial!
    this.spike.root.visible = drainP > 0.05;
    this.spike.root.position.copy(this.spikeHoverPos);
    this.spike.root.rotation.set(0, Math.PI / 2, 0);
    this.spike.root.scale.setScalar(Math.max(0.05, smoothstep(0.05, 0.88, drainP)));
    this.spike.updateMorph(0.0, t, 0.0);

    // Orbiting 3D liquid silver droplets circling the floating metal mass!
    this.updateOrbitingDroplets(t, drainP, 1.0, 0.0);

    // Slow-motion tracking camera circling smoothly around the extracting liquid iron!
    const ang = THREE.MathUtils.lerp(0.35, 1.15, s2 / 3.0);
    _vCamPos.set(
      this.spikeHoverPos.x + Math.cos(ang) * 1.18,
      THREE.MathUtils.lerp(2.05, 1.56, drainP),
      Math.sin(ang) * 1.18,
    );
    _vB.lerpVectors(this.vial.root.position, this.spikeHoverPos, drainP);
    this.setCamera(_vCamPos, _vB, 34, 7, dt);
  }

  /**
   * CENA 3 — FORMAÇÃO DA PONTA DE FERRO (7–11s)
   * Pedro subtly moves his articulated fingers -> orbiting droplets spiral inward ->
   * continuous vertex-by-vertex procedural morphing from liquid metal into the 80cm horizontal
   * conical iron spike with razor tip, wider base & carved helical rifling grooves!
   * Full 360° orbital camera showcases the glistening metallic spike pointed toward opponent!
   */
  private updateScene3SpikeFormation(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.attacker.pedroLRig?.setExpression('focado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    this.vial.root.visible = true;
    this.vial.root.position.set(0.9, 0.04, 0.14);
    this.vial.setFill(0, t, 0);
    this.liquidStreamMesh.visible = false;

    const s3 = t - 7.0; // 0..4s
    const morphP = smoothstep(0.15, 3.15, s3);

    if (s3 >= 2.7 && !this.forgeRingPlayed) {
      this.forgeRingPlayed = true;
      this.audio.playSpikeForgeRing();
    }

    // Subtle precise finger articulation as Pedro sculpts the spike magnetically!
    this.attacker.rightShoulder.rotation.set(-1.46, Math.sin(t * 1.8) * 0.06, -0.05);
    this.attacker.rightElbow.rotation.x = -0.18 + Math.sin(t * 2.2) * 0.04;
    this.curlPedroRightFingers(0.15 + Math.sin(t * 3.0) * 0.16);

    // Continuous procedural mesh morphing (NO instant swap!)
    this.spike.root.visible = true;
    this.spike.root.scale.setScalar(1.0);
    this.spike.root.position.set(this.spikeHoverPos.x, this.spikeHoverPos.y + Math.sin(t * 2.4) * 0.015, 0);
    this.spike.root.rotation.set(0, Math.PI / 2, s3 * 0.35);
    this.spike.updateMorph(morphP, t, 0.0);

    // Orbiting droplets spiral inward and absorb seamlessly into the forming 80cm spike!
    this.updateOrbitingDroplets(t, 1 - smoothstep(0.5, 2.8, s3), 1 - morphP * 0.85, 0.0);

    // Smooth 300-degree orbital camera showcasing the entire 80cm metallic structure & helical grooves!
    const orbAng = THREE.MathUtils.lerp(0.6, Math.PI * 1.85, s3 / 4.0);
    _vCamPos.set(
      this.spikeHoverPos.x + Math.cos(orbAng) * 1.28,
      this.spikeHoverPos.y + 0.18 + Math.sin(orbAng * 0.5) * 0.14,
      Math.sin(orbAng) * 1.28,
    );
    this.setCamera(_vCamPos, this.spikeHoverPos, 35, 8, dt);
  }

  /**
   * CENA 4 — ACELERAÇÃO E AQUECIMENTO (11–16s)
   * Pedro slowly rotates his hand -> spike spins rapidly around its longitudinal axis ->
   * 6-stage progressive magnetic induction heating (silver -> dark steel -> crimson tip -> red -> orange -> yellow core) ->
   * sparks, concentric rings, 3D field lines, orange glow on Pedro's face, cracking rocky ground,
   * opponent bracing against magnetic wind, extreme close-up on spinning helical incandescent spike,
   * and piercing final close-up on Pedro's concentrated black eyes!
   */
  private updateScene4AccelerationAndHeat(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('determinado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderStartPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    const s4 = t - 11.0; // 0..5s
    const spinP = smoothstep(0.0, 4.5, s4);
    const heatP = smoothstep(0.45, 4.75, s4);

    // Pedro slowly rotates his wrist/hand intensifying the magnetic field!
    this.attacker.rightShoulder.rotation.set(-1.52, 0.04, -0.05);
    this.attacker.rightElbow.rotation.set(-0.1, 0, s4 * 0.85);
    this.curlPedroRightFingers(0.32 + heatP * 0.35);

    // Opponent braces desperately against the roaring magnetic wind & pressure!
    const brace = smoothstep(1.2, 4.2, s4);
    this.defender.torso.rotation.x = 0.25 * brace;
    this.defender.leftShoulder.rotation.set(-1.35 * brace, 0.35 * brace, 0.2 * brace);
    this.defender.rightShoulder.rotation.set(-1.35 * brace, -0.35 * brace, -0.2 * brace);
    this.defender.leftElbow.rotation.x = -1.2 * brace;
    this.defender.rightElbow.rotation.x = -1.2 * brace;

    // Rapid longitudinal axis rotation + progressive 6-stage magnetic induction heating (stays 100% solid!)
    this.spike.root.visible = true;
    this.spike.root.position.copy(this.spikeHoverPos);
    const spinAngle = (1.5 + spinP * spinP * 44) * s4;
    this.spike.root.rotation.set(0, Math.PI / 2, spinAngle);
    this.spike.updateMorph(1.0, t, heatP);

    // Dynamic blazing orange point light bathing Pedro's face & uniform!
    this.spikeGlowLight.position.copy(this.spikeHoverPos);
    this.spikeGlowLight.intensity = heatP * 14.5;
    this.spikeGlowLight.color.set(heatP > 0.82 ? 0xffe47a : heatP > 0.45 ? 0xff6a00 : 0xdc2626);

    // Concentric magnetic rings & 3D dipole field lines intensify around the spinning projectile!
    this.magneticRings.forEach((ring, idx) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = spinP * (0.52 - idx * 0.08);
      const pulse = 1 + Math.sin(t * 14 + idx * 1.4) * 0.12;
      ring.scale.setScalar(pulse * (0.9 + heatP * 0.45));
      ring.position.set(this.spikeHoverPos.x + (idx - 1.5) * 0.22, this.spikeHoverPos.y, 0);
      ring.rotation.z = t * (4 + idx * 2.5) * (idx % 2 === 0 ? 1 : -1);
    });
    this.fieldLineMeshes.forEach((line, idx) => {
      (line.material as THREE.LineBasicMaterial).opacity = spinP * 0.46;
      line.rotation.x = t * 2.2 + idx * 0.2;
    });

    // Rocky ground cracks radiating beneath Pedro's feet!
    (this.groundCrackMesh.material as THREE.MeshBasicMaterial).opacity = smoothstep(1.8, 4.4, s4) * 0.88;
    this.groundCrackMesh.scale.setScalar(0.55 + smoothstep(1.8, 4.5, s4) * 1.15);

    // Emit incandescent metallic sparks off the spinning heated spike!
    const sparkEmit = heatP > 0.2 ? Math.ceil(heatP * 4) : 1;
    for (let i = 0; i < sparkEmit; i++) {
      _vA.set(
        this.spikeHoverPos.x + (Math.random() - 0.5) * 0.72,
        this.spikeHoverPos.y + (Math.random() - 0.5) * 0.1,
        (Math.random() - 0.5) * 0.1,
      );
      this.emitSpark(_vA, 0.8 + heatP * 1.2, -0.8);
    }

    this.hideDroplets();
    this.audio.updateSpinAndHeat(spinP, heatP);
    this.hudEffects.pedroThermalDistortAlpha = smoothstep(0.45, 1.0, heatP) * 0.72;
    this.hudEffects.vignetteAlpha = 0.35 + heatP * 0.25;

    const vib = heatP * 0.035;
    const jx = Math.sin(t * 58) * vib;
    const jy = Math.cos(t * 62) * vib;

    if (s4 < 2.35) {
      // EXTREME CLOSE-UP rotating partially around the spinning helical incandescent spike!
      const ang = THREE.MathUtils.lerp(0.55, 1.85, s4 / 2.35);
      _vCamPos.set(
        this.spikeHoverPos.x + Math.cos(ang) * 0.78 + jx,
        this.spikeHoverPos.y + 0.08 + jy,
        Math.sin(ang) * 0.78,
      );
      this.setCamera(_vCamPos, this.spikeHoverPos, 30, 10, dt);
    } else if (s4 < 3.65) {
      // Opponent bracing desperately in the magnetic storm, looking at the glowing orange projectile ahead
      _vCamPos.set(this.defenderStartPos.x - 2.6 + jx, 1.55 + jy, 1.9);
      _vB.set(this.defenderStartPos.x, 1.35, 0);
      this.setCamera(_vCamPos, _vB, 38, 10, dt);
    } else {
      // Dramatic orange-lit extreme close-up on Pedro's cold concentrated BLACK eyes right before launch!
      _vCamPos.set(0.84 + jx * 0.4, 1.59 + jy * 0.4, 0.22);
      _vB.set(0, 1.58, 0);
      this.setCamera(_vCamPos, _vB, 22, 12, dt);
    }
  }

  /**
   * CENA 5 — DISPARO MAGNÉTICO SUPREMO (16–20s)
   * Pedro violently thrusts hand forward -> colossal circular shockwave & pressure rings ->
   * alternating behind-projectile & side high-speed tracking cameras -> brief pre-impact slow-mo ->
   * stylized electromagnetic burst impact (NO gore/piercing, exact 80% Max HP ONCE at 17.55s!) ->
   * opponent violently blasted 400 CINEMATIC METERS smashing through temporary rock pillars!
   */
  private updateScene5SupremeLaunch(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);
    this.attacker.pedroLRig?.setExpression('determinado');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    // Violent forward palm-thrust pose!
    this.attacker.torso.rotation.y = -0.32;
    this.attacker.rightShoulder.rotation.set(-1.58, 0, -0.04);
    this.attacker.rightElbow.rotation.x = -0.04;
    this.curlPedroRightFingers(0.05);

    const s5 = t - 16.0; // 0..4s

    if (!this.launchPlayed) {
      this.launchPlayed = true;
      this.audio.playRailgunLaunch();
      this.hudEffects.flashAlpha = 0.72;
      this.hudEffects.pedroMagneticPulseAlpha = 0.9;
    }

    // Hide charging field lines after launch
    this.fieldLineMeshes.forEach((l) => {
      (l.material as THREE.LineBasicMaterial).opacity = 0;
    });
    this.magneticRings.forEach((r, idx) => {
      const rp = clamp01(s5 / 0.55);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.65;
      r.scale.setScalar(1 + rp * (5 + idx * 2.5));
    });

    // Huge circular launch shockwave expanding right in front of Pedro's palm!
    const swP = clamp01(s5 / 0.65);
    this.launchShockwaveMesh.scale.setScalar(0.5 + swP * 14.5);
    (this.launchShockwaveMesh.material as THREE.MeshBasicMaterial).opacity = (1 - swP) * 0.85;

    // Supersonic flight (16.0–17.55s with brief dramatic slow-mo right before impact at 17.2–17.55s!)
    const hitTime = 17.55;
    if (t < hitTime) {
      const flightLinear = clamp01((t - 16.0) / (hitTime - 16.0));
      // Fast acceleration out of palm, dramatic slow-motion stretch in final 18% before impact!
      const easedFlight =
        flightLinear < 0.78
          ? (flightLinear / 0.78) * 0.88
          : 0.88 + ((flightLinear - 0.78) / 0.22) * 0.12;
      const spikeX = THREE.MathUtils.lerp(this.spikeHoverPos.x, this.defenderStartPos.x - 0.55, easedFlight);

      this.spike.root.visible = true;
      this.spike.root.position.set(spikeX, 1.48, 0);
      this.spike.root.rotation.set(0, Math.PI / 2, t * 75);
      this.spike.updateMorph(1.0, t, 1.0);

      this.launchTrailMesh.visible = true;
      this.launchTrailMesh.position.set(spikeX - 7.0, 1.48, 0);
      (this.launchTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0.78;
      this.spikeGlowLight.position.set(spikeX, 1.5, 0);
      this.spikeGlowLight.intensity = 18;

      for (let i = 0; i < 4; i++) {
        this.emitSpark(this.spike.root.position, 2.2, -14);
      }

      this.defender.root.position.copy(this.defenderStartPos);
      this.defender.root.rotation.set(0, -Math.PI / 2, 0);
      this.defender.leftShoulder.rotation.set(-1.6, 0.4, 0.3);
      this.defender.rightShoulder.rotation.set(-1.6, -0.4, -0.3);

      this.hudEffects.speedLinesAlpha = flightLinear < 0.78 ? 0.78 : 0.28;
      this.hudEffects.pedroThermalDistortAlpha = 0.75;

      // Alternate between (1) behind-projectile camera, (2) high-speed lateral tracking camera, (3) slow-mo pre-impact shot!
      if (s5 < 0.52) {
        // Behind the incandescent spike tearing through air!
        _vCamPos.set(spikeX - 2.35, 1.72, 0.45);
        _vB.set(spikeX + 6, 1.48, 0);
        this.setCamera(_vCamPos, _vB, 62, 16, dt);
      } else if (s5 < 1.18) {
        // High-speed lateral tracking camera!
        _vCamPos.set(spikeX + 0.8, 1.78, 3.8);
        _vB.set(spikeX + 1.5, 1.48, 0);
        this.setCamera(_vCamPos, _vB, 52, 16, dt);
      } else {
        // Dramatic slow-motion shot inches before stylized impact!
        _vCamPos.set(this.defenderStartPos.x - 1.9, 1.55, 1.85);
        _vB.set(this.defenderStartPos.x - 0.2, 1.48, 0);
        this.setCamera(_vCamPos, _vB, 34, 14, dt);
      }
    } else {
      // IMPACT + 400-METER CINEMATIC KNOCKBACK & DESTRUCTION TRAIL (17.55–20.0s)!
      if (!this.impactTriggered) {
        this.impactTriggered = true;
        this.audio.playSupremeImpact();
        this.callbacks.onImpactApplyDamage(); // EXACT 80% MAX HP APPLIED ONCE!
        this.hudEffects.flashAlpha = 0.95;
        this.hudEffects.pedroMagneticPulseAlpha = 1.0;
      }

      this.spike.root.visible = false;
      this.launchTrailMesh.visible = false;
      this.spikeGlowLight.intensity = 0;

      const post = t - hitTime; // 0 .. 2.45s
      const kbP = clamp01(post / 2.25);
      // Smooth violent launch decelerating across 400 CINEMATIC METERS (x = 24 -> 424)!
      const defX = this.defenderStartPos.x + 400 * (1 - Math.pow(1 - kbP, 2.3));
      const defY = kbP < 0.62 ? Math.sin((kbP / 0.62) * Math.PI) * 7.2 + 0.6 : 0.35;

      this.defender.root.position.set(defX, defY, 0);
      this.defender.root.rotation.set(0, -Math.PI / 2, kbP < 0.7 ? post * 9.5 : Math.PI * 0.48);
      this.defender.pelvis.rotation.x = -0.85;
      this.defender.leftShoulder.rotation.set(-2.1, 0, 0.8);
      this.defender.rightShoulder.rotation.set(-2.1, 0, -0.8);

      // Stylized electromagnetic impact detonation sphere expanding & dissipating
      const bP = clamp01(post / 0.72);
      this.impactBurstMesh.position.set(this.defenderStartPos.x, 1.6, 0);
      this.impactBurstMesh.scale.setScalar(1.5 + bP * 24);
      (this.impactBurstMesh.material as THREE.MeshBasicMaterial).opacity = (1 - bP) * 0.88;
      this.impactFlashLight.intensity = (1 - bP) * 32;

      // Shatter temporary rock outcrops as the blasted opponent tears through the 400m rocky canyon!
      for (const pillar of this.rockPillars) {
        if (!pillar.shattered && defX >= pillar.shatterX - 3) {
          pillar.shattered = true;
          for (let k = 0; k < 6; k++) {
            this.emitSpark(pillar.basePos, 3.2, 16);
          }
        }
        if (pillar.shattered) {
          pillar.mesh.position.y = damp(pillar.mesh.position.y, -4.5, 5, dt);
          pillar.mesh.rotation.z -= dt * 3.8;
          pillar.mesh.position.x += dt * 22;
        }
      }

      // Emit continuous dust & metallic spark trail behind the sliding opponent
      for (let i = 0; i < 4; i++) {
        this.emitSpark(this.defender.root.position, 2.6, -10);
      }

      const shake = (1 - kbP) * 1.1;
      _vCamPos.set(
        defX - 18 + Math.sin(t * 58) * shake,
        7.5 + (1 - kbP) * 4.0 + Math.cos(t * 52) * shake,
        24 + kbP * 14,
      );
      _vB.set(defX + 4, Math.max(1.2, defY), 0);
      this.setCamera(_vCamPos, _vB, 56, 10, dt);
      this.hudEffects.speedLinesAlpha = (1 - kbP) * 0.7;
    }

    this.audio.updateSpinAndHeat(0, 0);
  }

  /**
   * CENA 6 — FINALIZAÇÃO (20–22s)
   * Returns to Pedro -> slowly lowers hand -> tiny metallic particles hover around him ->
   * serious face close-up -> dissolves back into real battle arena!
   */
  private updateScene6Finale(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.attacker.pedroLRig?.setExpression('serio');
    this.attacker.root.position.copy(this.pedroPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);

    if (!this.endFadePlayed) {
      this.endFadePlayed = true;
      this.audio.fadeOutEnd();
    }

    this.spike.root.visible = false;
    this.launchTrailMesh.visible = false;
    this.impactBurstMesh.visible = false;
    this.launchShockwaveMesh.visible = false;

    const s6 = t - 20.0; // 0..2s
    const lowerP = smoothstep(0.0, 1.15, s6);
    this.attacker.rightShoulder.rotation.set(THREE.MathUtils.lerp(-1.45, -0.06, lowerP), 0, -0.05);
    this.curlPedroRightFingers(0.25);

    // Calmly floating silver micro-particles orbiting Pedro
    this.updateOrbitingDroplets(t, 0.7, 2.2, 0.0);

    // Intimate serious face close-up overlooking the horizon
    const zP = smoothstep(0.0, 1.5, s6);
    _vCamPos.set(THREE.MathUtils.lerp(2.2, 1.18, zP), 1.56, THREE.MathUtils.lerp(1.4, 0.55, zP));
    _vB.set(0, 1.55, 0);
    this.setCamera(_vCamPos, _vB, 30, 7, dt);

    this.hudEffects.fadeBlackAlpha = smoothstep(21.35, 21.98, t);
  }

  private hideDroplets(): void {
    for (let i = 0; i < this.droplets.length; i++) {
      _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
      this.dropletInst.setMatrixAt(i, _mat4);
    }
    this.dropletInst.instanceMatrix.needsUpdate = true;
  }

  private updateOrbitingDroplets(t: number, alphaScale: number, radiusScale: number, centerOffsetX: number): void {
    if (alphaScale <= 0.01) {
      this.hideDroplets();
      return;
    }
    const cx = (t >= 20 ? this.pedroPos.x : this.spikeHoverPos.x) + centerOffsetX;
    const cy = t >= 20 ? 1.42 : this.spikeHoverPos.y;
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      const a = d.angle + t * d.speed;
      const r = d.radius * radiusScale;
      _vA.set(cx + Math.cos(a) * r, cy + d.yOff * radiusScale + Math.sin(t * 4 + i) * 0.025, Math.sin(a) * r);
      _euler.set(a, a * 0.7, 0);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(d.scale * alphaScale);
      _mat4.compose(_vA, _quat, _scaleVec);
      this.dropletInst.setMatrixAt(i, _mat4);
    }
    this.dropletInst.instanceMatrix.needsUpdate = true;
  }

  private updateGroundShardsAndSparks(t: number, dt: number): void {
    // Ground metallic fragments react progressively to Pedro's magnetic resonance!
    const magIntensity =
      t < 4
        ? smoothstep(1.5, 4.0, t) * 0.15
        : t < 11
          ? THREE.MathUtils.lerp(0.15, 0.45, (t - 4) / 7)
          : t < 16
            ? THREE.MathUtils.lerp(0.45, 1.0, (t - 11) / 5)
            : t < 20
              ? 0.65
              : 0.25;

    for (let i = 0; i < this.shardBases.length; i++) {
      const b = this.shardBases[i];
      const lift = magIntensity > 0.2 ? Math.pow(magIntensity, 1.4) * (0.4 + (i % 7) * 0.42) : 0;
      const vib = magIntensity * 0.08 * Math.sin(t * 24 + i * 1.9);
      const orbit = lift > 0.15 ? t * (0.45 + (i % 5) * 0.18) * magIntensity : 0;
      const cosO = Math.cos(orbit);
      const sinO = Math.sin(orbit);
      _vA.set(
        b.x * cosO - b.z * sinO + vib,
        b.y + lift + Math.sin(t * 3.5 + i) * lift * 0.18,
        b.x * sinO + b.z * cosO,
      );
      _euler.set(i * 0.6 + orbit, i * 0.9 + orbit * 1.3, i * 0.4);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(0.7 + (i % 4) * 0.35);
      _mat4.compose(_vA, _quat, _scaleVec);
      this.metalShardInst.setMatrixAt(i, _mat4);
    }
    this.metalShardInst.instanceMatrix.needsUpdate = true;

    // Update metallic sparks pool
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) {
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.sparkInst.setMatrixAt(i, _mat4);
        continue;
      }
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
        _mat4.compose(_vA.set(0, -100, 0), _quat.identity(), _scaleVec.set(0, 0, 0));
        this.sparkInst.setMatrixAt(i, _mat4);
        continue;
      }
      sp.vel.y -= 9.5 * dt;
      sp.pos.addScaledVector(sp.vel, dt);
      const sc = sp.scale * (1 - sp.life / sp.maxLife);
      _mat4.compose(sp.pos, _quat.identity(), _scaleVec.setScalar(Math.max(0.01, sc)));
      this.sparkInst.setMatrixAt(i, _mat4);
    }
    this.sparkInst.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.audio.dispose();
    this.vial.dispose();
    this.spike.dispose();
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
    this.curlPedroRightFingers(0);

    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
