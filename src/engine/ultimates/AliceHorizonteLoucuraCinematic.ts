import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import type { AliceCinematicCallbacks, AliceCinematicHudEffects } from './AliceAbismoPesadelosCinematic';

interface MirrorShard {
  group: THREE.Group;
  orbitRadius: number;
  orbitAngle: number;
  orbitY: number;
  orbitSpeed: number;
}

interface CosmicStar {
  pos: THREE.Vector3;
  basePos: THREE.Vector3;
  scale: number;
  speed: number;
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

function createMirrorAliceReflectionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 145);
  g.addColorStop(0.0, '#4c1d95');
  g.addColorStop(0.6, '#1e1b4b');
  g.addColorStop(1.0, '#09090b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Stylized haunting reflection of Alice Moura (pink twin-buns hair silhouette + luminous eyes + eerie smile)
  ctx.fillStyle = '#be185d';
  ctx.beginPath();
  ctx.arc(72, 74, 34, 0, Math.PI * 2);
  ctx.arc(184, 74, 34, 0, Math.PI * 2);
  ctx.arc(128, 118, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 198, 178, 0.85)';
  ctx.beginPath();
  ctx.ellipse(128, 134, 42, 50, 0, 0, Math.PI * 2);
  ctx.fill();

  // Luminous pink-white eyes
  ctx.fillStyle = '#fbcfe8';
  ctx.beginPath();
  ctx.ellipse(110, 126, 9, 6, -0.1, 0, Math.PI * 2);
  ctx.ellipse(146, 126, 9, 6, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Subtle chilling smile
  ctx.strokeStyle = '#9d174d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 144, 18, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Cracked mirror sheen lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 220);
  ctx.lineTo(190, 40);
  ctx.moveTo(70, 240);
  ctx.lineTo(240, 90);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNebulaVoidSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#03010a';
  ctx.fillRect(0, 0, 512, 512);

  // Distant purple, magenta & deep violet cosmic nebulae
  const clouds: [number, number, number, string][] = [
    [120, 170, 170, 'rgba(126, 34, 206, 0.24)'],
    [360, 240, 200, 'rgba(190, 24, 93, 0.2)'],
    [250, 390, 180, 'rgba(88, 28, 135, 0.26)'],
    [90, 360, 140, 'rgba(217, 70, 239, 0.14)'],
  ];
  clouds.forEach(([x, y, r, col]) => {
    const ng = ctx.createRadialGradient(x, y, 8, x, y, r);
    ng.addColorStop(0, col);
    ng.addColorStop(1, 'rgba(3, 1, 10, 0)');
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, 512, 512);
  });

  // Distant faint stars
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let i = 0; i < 160; i++) {
    const sx = (i * 97) % 512;
    const sy = (i * 173) % 512;
    const sr = i % 7 === 0 ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural cosmic psychological-horror WebAudio synthesizer for Alice Ultimate 2:
 * "Horizonte da Loucura" — echoing whispers, surreal void vibrations, astral hum,
 * rising gravitational singularity pressure, strategic total silence, and crisp finger snap!
 */
class HorizonteAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cosmicOsc: OscillatorNode | null = null;
  private cosmicGain: GainNode | null = null;
  private gravityOsc: OscillatorNode | null = null;
  private gravityGain: GainNode | null = null;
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

  public startLimboDrone(): void {
    if (this.cosmicOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 1.0);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.cosmicOsc = osc;
    this.cosmicGain = g;
  }

  public setSilence(silent: boolean): void {
    if (!this.ctx || !this.cosmicGain) return;
    const now = this.ctx.currentTime;
    this.cosmicGain.gain.setTargetAtTime(silent ? 0.0001 : 0.22, now, 0.08);
    if (this.gravityGain && silent) {
      this.gravityGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  public playWarpEntrapment(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, now);
    filt.frequency.exponentialRampToValueAtTime(140, now + 1.6);
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 1.6);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.75);
  }

  public playEchoingLaughter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Surreal multi-echo ghostly high chime laugh bouncing across the limbo
    const motif = [1046.5, 932.33, 880, 783.99];
    for (let echo = 0; echo < 3; echo++) {
      motif.forEach((f, idx) => {
        const t = now + echo * 0.42 + idx * 0.12;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (1 - echo * 0.06), t);
        g.gain.setValueAtTime(0.11 / (echo + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    }
  }

  public playAstralManifestation(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Ethereal ominous choir-like cosmic chord swell
    [138.59, 207.65, 277.18, 415.3, 622.25].forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.985, now + 3.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 3.45);
    });
  }

  public startGravitationalPull(): void {
    if (this.gravityOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(95, now);
    filt.frequency.exponentialRampToValueAtTime(420, now + 5.8);
    osc.frequency.setValueAtTime(44, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 5.8);
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.38, now + 4.8);
    g.gain.exponentialRampToValueAtTime(0.001, now + 7.2);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 7.3);
    this.gravityOsc = osc;
    this.gravityGain = g;
  }

  public playFingerSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.007));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2700;
    bp.Q.value = 3.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.72, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1760, now);
    ping.frequency.exponentialRampToValueAtTime(880, now + 0.25);
    pg.gain.setValueAtTime(0.18, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    ping.connect(pg);
    pg.connect(this.masterGain);
    ping.start(now);
    ping.stop(now + 0.3);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.cosmicOsc?.stop();
    } catch {
      // ignore
    }
    try {
      this.gravityOsc?.stop();
    } catch {
      // ignore
    }
    this.cosmicOsc = null;
    this.gravityOsc = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

/**
 * Exclusive 22-second cosmic psychological-horror 3D cinematic for Alice Moura Ultimate 2:
 * "Horizonte da Loucura" — Limbo Astral, 800m Astral Head cloned from Alice's exact model,
 * animated GLSL Black Hole with gravitational lensing, & blurred 1st-person awakening!
 */
export class AliceHorizonteLoucuraCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: AliceCinematicCallbacks;
  private readonly audio = new HorizonteAudioEngine();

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

  // Floating Mirror Shards (Scene 2)
  private readonly mirrorShards: MirrorShard[] = [];
  private readonly mirrorGroup = new THREE.Group();

  // 800-Meter Cosmic Astral Head cloned directly from Alice's real head/hair mesh!
  private readonly astralHeadGroup = new THREE.Group();
  private readonly astralMouthVoid: THREE.Mesh;
  private readonly astralOrbitRings: THREE.Mesh[] = [];
  private readonly astralLight: THREE.PointLight;

  // Animated GLSL Black Hole & Gravitational Lensing Shader (Scene 4–5)
  private readonly blackHoleGroup = new THREE.Group();
  private readonly blackHoleShaderMat: THREE.ShaderMaterial;
  private readonly accretionDiskShaderMat: THREE.ShaderMaterial;

  // Event Horizon Temporal Ghost Echoes of the opponent (Scene 5)
  private readonly temporalEchoes: THREE.Group[] = [];

  // Instanced Cosmic Stars / Elongated Event-Horizon Warp Streaks
  private readonly starInstanced: THREE.InstancedMesh;
  private readonly stars: CosmicStar[] = [];

  // Event guards
  private limboActive = false;
  private arenaRestored = false;
  private warpPlayed = false;
  private laughPlayed = false;
  private silence1Triggered = false;
  private manifestPlayed = false;
  private gravityPlayed = false;
  private silence2Triggered = false;
  private impactTriggered = false;
  private snapPlayed = false;
  private camInit = false;

  private readonly aliceArenaPos = new THREE.Vector3(-4.2, 0, 0);
  private readonly defenderArenaPos = new THREE.Vector3(3.8, 0, 0);
  private readonly limboCenter = new THREE.Vector3(0, 0, 0);
  private readonly blackHolePos = new THREE.Vector3(0, -18, -145);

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

    this.camera.far = Math.max(this.savedCameraFar, 1600);
    this.camera.updateProjectionMatrix();

    this.envGroup.visible = false;
    this.scene.add(this.envGroup);

    // 1. Cold Cosmic Astral Lighting
    const hemi = new THREE.HemisphereLight(0xc084fc, 0x090314, 0.95);
    this.astralLight = new THREE.PointLight(0xf472b6, 0, 520);
    this.astralLight.position.set(0, 40, -90);
    this.envGroup.add(hemi, this.astralLight);

    // 2. Infinite Pitch-Black & Purple Nebula Void Sky Dome
    const skyTex = this.trackTex(createNebulaVoidSkyTexture());
    const skyGeom = this.trackGeom(new THREE.SphereGeometry(760, 24, 18));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    this.envGroup.add(new THREE.Mesh(skyGeom, skyMat));

    // 3. Floating Mirror Shards bearing Alice's smiling reflection (Scene 2)
    const mirrorTex = this.trackTex(createMirrorAliceReflectionTexture());
    const shardShape = new THREE.Shape();
    shardShape.moveTo(0, 1.3);
    shardShape.lineTo(0.85, 0.4);
    shardShape.lineTo(0.6, -1.15);
    shardShape.lineTo(-0.55, -1.0);
    shardShape.lineTo(-0.9, 0.35);
    shardShape.closePath();
    const shardGeom = this.trackGeom(new THREE.ShapeGeometry(shardShape));
    const mirrorFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: mirrorTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    const mirrorEdgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
    );
    const shardCount = quality === 'low' ? 9 : 14;
    for (let i = 0; i < shardCount; i++) {
      const sg = new THREE.Group();
      const face = new THREE.Mesh(shardGeom, i % 2 === 0 ? mirrorFaceMat : mirrorEdgeMat);
      const rim = new THREE.Mesh(shardGeom, mirrorEdgeMat);
      rim.scale.setScalar(1.06);
      rim.position.z = -0.02;
      sg.add(face, rim);
      this.mirrorGroup.add(sg);
      this.mirrorShards.push({
        group: sg,
        orbitRadius: 4.5 + (i % 4) * 2.8,
        orbitAngle: (i / shardCount) * Math.PI * 2,
        orbitY: ((i % 5) - 2) * 1.4,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 3) * 0.18),
      });
    }
    this.mirrorGroup.visible = false;
    this.envGroup.add(this.mirrorGroup);

    // 4. 800-METER ASTRAL MANIFESTATION CLONED DIRECTLY FROM ALICE'S ACTUAL 3D HEAD & PINK HAIR!
    const clonedHead = attacker.head.clone(true);
    clonedHead.position.set(0, 0, 0);
    clonedHead.rotation.set(0, 0, 0);
    // Transform cloned materials into luminous translucent pink/purple cosmic astral form while keeping Alice's real face!
    clonedHead.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const m = obj as THREE.Mesh;
      const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
      const std = origMat as THREE.MeshStandardMaterial;
      const clonedMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: std?.color ? std.color.clone().lerp(new THREE.Color(0xf472b6), 0.35) : new THREE.Color(0xf472b6),
          map: std?.map ?? null,
          emissive: new THREE.Color(0xd946ef),
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.82,
          roughness: 0.3,
          metalness: 0.15,
        }),
      );
      m.material = clonedMat;
    });
    // Monumental 800m cosmic scale via dramatic cinematic perspective!
    clonedHead.scale.setScalar(340);
    this.astralHeadGroup.add(clonedHead);

    // Flowing cosmic pink nebula aura rings framing Alice's giant head
    const auraRingGeom = this.trackGeom(new THREE.TorusGeometry(92, 2.2, 8, 48));
    const auraRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(auraRingGeom, auraRingMat);
      r.rotation.set(i * 0.55, i * 0.8, 0);
      r.scale.setScalar(1.0 + i * 0.24);
      this.astralHeadGroup.add(r);
      this.astralOrbitRings.push(r);
    }

    // Expanding pitch-black mouth opening centered directly on Alice's giant lower face!
    const mouthGeom = this.trackGeom(new THREE.CircleGeometry(1, 32));
    const mouthMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.astralMouthVoid = new THREE.Mesh(mouthGeom, mouthMat);
    this.astralMouthVoid.position.set(0, -18, 46);
    this.astralMouthVoid.scale.setScalar(0.01);
    this.astralHeadGroup.add(this.astralMouthVoid);

    this.astralHeadGroup.position.set(0, 12, -210);
    this.astralHeadGroup.visible = false;
    this.envGroup.add(this.astralHeadGroup);

    // 5. ANIMATED GLSL BLACK HOLE + GRAVITATIONAL LENSING + ACCRETION DISK (Scene 4–5)
    const bhPlaneGeom = this.trackGeom(new THREE.PlaneGeometry(115, 115));
    this.blackHoleShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            float r = length(vUv);
            float ang = atan(vUv.y, vUv.x);
            // Pitch-black singularity event horizon core
            float coreMask = smoothstep(0.24, 0.27, r);
            // Swirling gravitational lensing photon ring (white + gold + cosmic violet)
            float photonRing = exp(-pow((r - 0.28) * 14.0, 2.0)) * 1.45;
            float swirl = sin(ang * 5.0 - uTime * 4.5 + 4.5 / max(0.18, r)) * 0.5 + 0.5;
            float outerHalo = exp(-pow((r - 0.44) * 5.2, 2.0)) * (0.55 + swirl * 0.75);
            // Einstein lensing upper/lower warped arcs
            float lensArc = exp(-pow((r - 0.54) * 7.5, 2.0)) * pow(abs(sin(ang)), 2.2) * 0.85;
            vec3 gold = vec3(1.0, 0.84, 0.38);
            vec3 purple = vec3(0.75, 0.26, 0.98);
            vec3 white = vec3(1.0, 0.98, 1.0);
            vec3 col = white * photonRing + mix(purple, gold, swirl) * (outerHalo + lensArc);
            // Pure black center occluding everything behind the singularity
            float alpha = clamp((1.0 - coreMask) + (photonRing + outerHalo + lensArc) * 0.92, 0.0, 1.0) * uIntensity;
            vec3 finalCol = mix(vec3(0.0), col, coreMask);
            gl_FragColor = vec4(finalCol, alpha);
          }
        `,
      }),
    );
    const bhCoreQuad = new THREE.Mesh(bhPlaneGeom, this.blackHoleShaderMat);
    this.blackHoleGroup.add(bhCoreQuad);

    // Tilted 3D swirling accretion disk ring around the black hole
    const diskGeom = this.trackGeom(new THREE.RingGeometry(18, 62, 64, 4));
    this.accretionDiskShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vPos;
          void main() {
            vPos = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          varying vec2 vPos;
          void main() {
            float r = length(vPos);
            float ang = atan(vPos.y, vPos.x);
            float normR = clamp((r - 18.0) / 44.0, 0.0, 1.0);
            float spiral1 = sin(ang * 4.0 - uTime * 5.2 + normR * 12.0) * 0.5 + 0.5;
            float spiral2 = sin(ang * 7.0 - uTime * 7.8 + normR * 18.0) * 0.5 + 0.5;
            float edgeFade = smoothstep(0.0, 0.14, normR) * (1.0 - smoothstep(0.55, 1.0, normR));
            vec3 c1 = vec3(0.68, 0.25, 0.96);
            vec3 c2 = vec3(1.0, 0.85, 0.42);
            vec3 c3 = vec3(1.0, 0.98, 1.0);
            vec3 col = mix(c1, c2, spiral1);
            col = mix(col, c3, pow(spiral2, 3.0) * (1.0 - normR));
            float alpha = edgeFade * (0.45 + spiral1 * 0.55) * uIntensity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );
    const accretionDisk = new THREE.Mesh(diskGeom, this.accretionDiskShaderMat);
    accretionDisk.rotation.x = Math.PI * 0.39;
    accretionDisk.rotation.z = 0.18;
    this.blackHoleGroup.add(accretionDisk);

    this.blackHoleGroup.position.copy(this.blackHolePos);
    this.blackHoleGroup.visible = false;
    this.envGroup.add(this.blackHoleGroup);

    // 6. Temporal Echo Silhouettes of the Opponent (Scene 5 Eternal-Fall Illusion!)
    const echoMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const echoCapsule = this.trackGeom(new THREE.CapsuleGeometry(0.32, 1.15, 4, 8));
    for (let i = 0; i < 4; i++) {
      const eg = new THREE.Group();
      const em = new THREE.Mesh(echoCapsule, echoMat);
      em.position.y = 1.0;
      eg.add(em);
      eg.visible = false;
      this.envGroup.add(eg);
      this.temporalEchoes.push(eg);
    }

    // 7. Instanced Cosmic Stars / Elongated Event Horizon Warp Streaks
    const starCount = quality === 'low' ? 120 : 240;
    const starGeom = this.trackGeom(new THREE.BoxGeometry(0.28, 0.28, 0.28));
    const starMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf5d0fe, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending }),
    );
    this.starInstanced = new THREE.InstancedMesh(starGeom, starMat, starCount);
    this.starInstanced.frustumCulled = false;
    this.envGroup.add(this.starInstanced);
    for (let i = 0; i < starCount; i++) {
      const p = new THREE.Vector3(
        (Math.random() - 0.5) * 260,
        (Math.random() - 0.5) * 200,
        (Math.random() - 0.5) * 320 - 60,
      );
      this.stars.push({ pos: p.clone(), basePos: p, scale: 0.7 + Math.random() * 1.8, speed: 0.4 + Math.random() * 1.2 });
    }

    // Initial placement inside battle arena
    this.attacker.root.position.copy(this.aliceArenaPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderArenaPos);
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

  private enterLimboAstral(): void {
    if (this.limboActive) return;
    this.limboActive = true;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = new THREE.Color(0x03010a);
    this.scene.fog = new THREE.FogExp2(0x090218, 0.0022);
    this.attacker.root.visible = false; // Alice vanishes from opponent's sight!
    this.attacker.contactShadow.visible = false;
    this.defender.contactShadow.visible = false;
    this.audio.startLimboDrone();
  }

  private restoreRealArenaForWakeup(): void {
    if (this.arenaRestored) return;
    this.arenaRestored = true;
    this.envGroup.visible = false;
    this.callbacks.setOriginalArenaVisible?.(true);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.attacker.root.visible = true;
    this.defender.root.visible = true;
    this.attacker.contactShadow.visible = this.savedAttackerShadowVis;
    this.defender.contactShadow.visible = this.savedDefenderShadowVis;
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

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, Math.min(22, elapsed));
    this.blackHoleShaderMat.uniforms.uTime.value = t;
    this.accretionDiskShaderMat.uniforms.uTime.value = t;

    this.hudEffects.flashAlpha = damp(this.hudEffects.flashAlpha, 0, 7, dt);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.35;
    this.hudEffects.fadeBlackAlpha = 0;
    this.hudEffects.aliceGlassShatterAlpha = 0;
    this.hudEffects.aliceGlassShatterProgress = 0;
    this.hudEffects.aliceWakeBlurAlpha = 0;
    this.hudEffects.aliceWarpTintAlpha = 0;

    // Dispatch exact 6 scenes (0–22s)
    if (t < 3.0) {
      this.updateScene1Entrapment(t, dt);
    } else if (t < 7.0) {
      this.updateScene2LostInLimbo(t, dt);
    } else if (t < 11.0) {
      this.updateScene3AstralManifestation(t, dt);
    } else if (t < 15.0) {
      this.updateScene4BlackHole(t, dt);
    } else if (t < 19.0) {
      this.updateScene5EventHorizon(t, dt);
    } else {
      this.updateScene6Awakening(t, dt);
    }

    if (this.limboActive && !this.arenaRestored) {
      this.updateCosmicStars(t, dt);
    }
  }

  /**
   * CENA 1 — APRISIONAMENTO MENTAL (0–3s)
   * Extreme close-up on Alice's eyes -> extends hand -> purple-black illusion distortion engulfs opponent ->
   * arena vanishes instantly -> opponent falls into pitch-black Limbo Astral!
   */
  private updateScene1Entrapment(t: number, dt: number): void {
    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);

    if (t < 1.85) {
      this.attacker.root.position.copy(this.aliceArenaPos);
      this.attacker.root.rotation.set(0, Math.PI / 2, 0);
      this.attacker.rightShoulder.rotation.set(-1.5 * smoothstep(0.6, 1.35, t), 0, 0);
      this.defender.root.position.copy(this.defenderArenaPos);
      this.defender.root.rotation.set(0, -Math.PI / 2, 0);

      if (t >= 1.1 && !this.warpPlayed) {
        this.warpPlayed = true;
        this.audio.playWarpEntrapment();
      }
      this.hudEffects.aliceWarpTintAlpha = smoothstep(1.1, 1.8, t) * 0.9;

      // Extreme close-up on Alice's serene piercing eyes
      _vCamPos.set(this.aliceArenaPos.x + 1.15, 1.48, 0.72);
      _vA.set(this.aliceArenaPos.x, 1.46, 0);
      this.setCamera(_vCamPos, _vA, 26, t < 0.1 ? 0 : 9, dt);
    } else {
      // Arena vanishes instantly! Opponent tumbles downward into Limbo Astral!
      if (!this.limboActive) this.enterLimboAstral();
      const fallP = clamp01((t - 1.85) / 1.15);
      this.hudEffects.aliceWarpTintAlpha = (1 - fallP) * 0.85;
      const defY = THREE.MathUtils.lerp(22, 0, fallP);
      this.defender.root.position.set(0, defY, 0);
      this.defender.root.rotation.set(fallP * 2.4, Math.PI, fallP * 1.4);
      this.defender.leftShoulder.rotation.set(-2.4, 0, 0.6);
      this.defender.rightShoulder.rotation.set(-2.4, 0, -0.6);

      _vCamPos.set(3.5, defY + 4.2, 6.2);
      this.setCamera(_vCamPos, this.defender.root.position, 56, 8, dt);
    }
  }

  /**
   * CENA 2 — PERDIDO NO LIMBO (3–7s)
   * Opponent floats weightlessly trying to walk on empty air -> disorienting 1st/3rd person camera ->
   * mirror shards bearing Alice's smiling face drift around & vanish -> "Está procurando por mim?" -> TOTAL SILENCE!
   */
  private updateScene2LostInLimbo(t: number, dt: number): void {
    if (!this.limboActive) this.enterLimboAstral();
    this.resetJoints(this.defender);

    if (t >= 3.4 && !this.laughPlayed) {
      this.laughPlayed = true;
      this.audio.playEchoingLaughter();
    }

    const s2 = t - 3.0; // 0..4s
    // Opponent floats weightlessly scrambling legs & arms in mid-void
    this.defender.root.position.set(0, Math.sin(t * 2.2) * 0.45, 0);
    this.defender.root.rotation.set(Math.sin(t * 1.6) * 0.14, Math.sin(t * 2.1) * 1.1, Math.cos(t * 1.3) * 0.12);
    const flail = Math.sin(t * 7.5);
    this.defender.leftHip.rotation.x = flail * 0.65;
    this.defender.rightHip.rotation.x = -flail * 0.65;
    this.defender.leftShoulder.rotation.set(-1.3 + flail * 0.35, 0, 0.55);
    this.defender.rightShoulder.rotation.set(-1.3 - flail * 0.35, 0, -0.55);
    this.defender.head.rotation.y = Math.sin(t * 4.5) * 0.75;

    // Floating Mirror Shards orbiting opponent (disappear abruptly at 6.5s into complete silence!)
    const shardsVisible = t < 6.55;
    this.mirrorGroup.visible = shardsVisible;
    if (shardsVisible) {
      for (const sh of this.mirrorShards) {
        sh.orbitAngle += sh.orbitSpeed * dt;
        sh.group.position.set(
          Math.cos(sh.orbitAngle) * sh.orbitRadius,
          sh.orbitY + Math.sin(t * 2 + sh.orbitAngle) * 0.6,
          Math.sin(sh.orbitAngle) * sh.orbitRadius,
        );
        sh.group.lookAt(this.camera.position);
      }
    } else if (!this.silence1Triggered) {
      // Strategic TOTAL SILENCE right before the 800m Astral Head reveal!
      this.silence1Triggered = true;
      this.audio.setSilence(true);
    }

    // Disorienting alternating 3rd-person orbit & 1st-person POV looking at floating Alice mirrors
    if (s2 < 1.8) {
      const ang = s2 * 1.9;
      _vCamPos.set(Math.cos(ang) * 6.5, Math.sin(s2 * 2) * 1.8, Math.sin(ang) * 6.5);
      this.setCamera(_vCamPos, this.defender.root.position, 52, 7, dt);
    } else if (s2 < 3.1) {
      // 1st-person POV darting frantically between vanishing mirrors
      const dart = Math.sin(s2 * 5.2);
      _vCamPos.set(0, 1.3, 0.2);
      _vA.set(Math.sin(dart) * 8, 1.0 + Math.cos(s2 * 4) * 2.2, -Math.cos(dart) * 8);
      this.setCamera(_vCamPos, _vA, 60, 11, dt);
    } else {
      _vCamPos.set(0, 1.2, 5.5);
      this.setCamera(_vCamPos, this.defender.root.position, 44, 7, dt);
    }
  }

  /**
   * CENA 3 — MANIFESTAÇÃO ASTRAL DE ALICE (7–11s)
   * Pink glow blooms behind opponent -> turns slowly -> 800m translucent Astral Head cloned from Alice Moura
   * fills the entire cosmic sky while opponent looks microscopic! -> "Você nunca esteve no controle."
   */
  private updateScene3AstralManifestation(t: number, dt: number): void {
    this.mirrorGroup.visible = false;
    this.resetJoints(this.defender);

    if (!this.manifestPlayed) {
      this.manifestPlayed = true;
      this.audio.setSilence(false);
      this.audio.playAstralManifestation();
    }

    const s3 = t - 7.0; // 0..4s
    const emergeP = smoothstep(0.15, 2.2, s3);

    // Opponent turns slowly backward in sheer awe facing the colossal 800m Astral Alice!
    const turnP = smoothstep(0.0, 1.2, s3);
    this.defender.root.position.set(0, 0, 14);
    this.defender.root.rotation.set(0, THREE.MathUtils.lerp(0, Math.PI, turnP), 0);
    this.defender.head.rotation.x = -0.45 * emergeP;
    this.defender.leftShoulder.rotation.set(-0.6 * emergeP, 0, 0.35);
    this.defender.rightShoulder.rotation.set(-0.6 * emergeP, 0, -0.35);

    // Reveal the colossal 800m Astral Head of Alice Moura!
    this.astralHeadGroup.visible = true;
    this.astralHeadGroup.position.set(0, 14 + Math.sin(t * 0.9) * 2.5, THREE.MathUtils.lerp(-270, -185, emergeP));
    this.astralHeadGroup.scale.setScalar(0.35 + emergeP * 0.85);
    this.astralLight.intensity = emergeP * 24;
    this.astralOrbitRings.forEach((r, idx) => {
      r.rotation.z += dt * (0.4 + idx * 0.25) * (idx % 2 ? 1 : -1);
      r.rotation.y += dt * 0.28;
    });

    // Camera: 7–9.2s grand monumental panoramic showing microscopic opponent before 800m Alice ->
    // 9.2–11s chilling close-up on Alice's giant glowing astral eyes!
    if (t < 9.25) {
      const p = smoothstep(7.0, 9.25, t);
      _vCamPos.set(THREE.MathUtils.lerp(4, 14, p), THREE.MathUtils.lerp(2.5, 6.5, p), THREE.MathUtils.lerp(22, 42, p));
      _vA.set(0, 12, -160);
      this.setCamera(_vCamPos, _vA, 62, 6, dt);
    } else {
      _vCamPos.set(0, 32, -72);
      _vA.set(0, 30, -185);
      this.setCamera(_vCamPos, _vA, 40, 7, dt);
      this.hudEffects.vignetteAlpha = 0.55;
    }
  }

  /**
   * CENA 4 — O BURACO NEGRO (11–15s)
   * Alice's giant astral mouth opens -> reveals growing animated GLSL Black Hole with purple/white/gold accretion disk
   * & gravitational lensing -> opponent dragged helplessly clawing at empty air as cosmic bass builds!
   */
  private updateScene4BlackHole(t: number, dt: number): void {
    this.resetJoints(this.defender);

    if (!this.gravityPlayed) {
      this.gravityPlayed = true;
      this.audio.startGravitationalPull();
    }

    const s4 = t - 11.0; // 0..4s
    const openP = smoothstep(0.0, 2.4, s4);

    // Open Alice's giant mouth portal revealing the swirling cosmic Black Hole inside!
    this.astralHeadGroup.visible = true;
    this.astralHeadGroup.position.set(0, 14, -185);
    this.astralMouthVoid.scale.setScalar(Math.max(0.01, openP * 32));

    this.blackHoleGroup.visible = openP > 0.12;
    this.blackHoleGroup.position.set(0, -4, -138);
    this.blackHoleGroup.scale.setScalar(0.15 + openP * 1.15);
    this.blackHoleShaderMat.uniforms.uIntensity.value = openP;
    this.accretionDiskShaderMat.uniforms.uIntensity.value = openP;

    // Opponent is pulled inexorably backward toward the Black Hole, reaching desperately for anything solid!
    const pullP = smoothstep(1.2, 4.0, s4);
    const defZ = THREE.MathUtils.lerp(14, -36, pullP);
    this.defender.root.position.set(Math.sin(t * 6) * 0.4, -pullP * 2.5, defZ);
    this.defender.root.rotation.set(0.35 * pullP, Math.PI, Math.sin(t * 5) * 0.2);
    this.defender.leftShoulder.rotation.set(-2.35, 0.2, 0.35 + Math.sin(t * 14) * 0.25);
    this.defender.rightShoulder.rotation.set(-2.35, -0.2, -0.35 - Math.sin(t * 14) * 0.25);
    this.defender.leftHip.rotation.x = Math.sin(t * 12) * 0.6;
    this.defender.rightHip.rotation.x = -Math.sin(t * 12) * 0.6;

    this.hudEffects.vignetteAlpha = 0.42 + openP * 0.28;
    this.hudEffects.speedLinesAlpha = pullP * 0.55;

    if (t < 13.0) {
      // Push straight toward Alice's opening mouth revealing the swirling Black Hole!
      _vCamPos.set(0, 6, THREE.MathUtils.lerp(10, -42, smoothstep(11.0, 13.0, t)));
      this.setCamera(_vCamPos, this.blackHoleGroup.position, 56, 7, dt);
    } else {
      // Dramatic shot showing opponent's grasping hands dragged toward the massive swirling Singularity!
      _vCamPos.set(5.5, 1.5, defZ + 9.5);
      _vA.set(0, -3, -138);
      this.setCamera(_vCamPos, _vA, 58, 8, dt);
    }
  }

  /**
   * CENA 5 — HORIZONTE DE EVENTOS (15–19s)
   * Opponent pulled straight into the Black Hole -> extreme slow-mo eternal-fall illusion, temporal movement echoes,
   * elongated warp stars, ghostly flashes of Alice's head -> "Não existe saída..." -> darkness ->
   * exact 35% Max HP applied ONCE at 18.75s!
   */
  private updateScene5EventHorizon(t: number, dt: number): void {
    this.resetJoints(this.defender);
    const s5 = t - 15.0; // 0..4s
    const plungeP = clamp01(s5 / 3.6);

    // Opponent approaches & stalls perceptually in eternal slow-motion at the Event Horizon!
    const defZ = THREE.MathUtils.lerp(-36, -118, Math.pow(plungeP, 0.72));
    this.defender.root.position.set(0, -4 + Math.sin(t * 1.4) * 1.2, defZ);
    this.defender.root.rotation.set(s5 * 0.45, Math.PI + s5 * 0.6, s5 * 0.32);
    this.defender.leftShoulder.rotation.set(-2.1, 0, 0.65);
    this.defender.rightShoulder.rotation.set(-2.1, 0, -0.65);

    // Temporal movement echo silhouettes trailing behind the opponent!
    this.temporalEchoes.forEach((eg, idx) => {
      eg.visible = true;
      const lag = (idx + 1) * 2.2;
      eg.position.set(
        Math.sin(t * 2.2 - idx) * (idx + 1) * 0.45,
        this.defender.root.position.y + (idx + 1) * 0.35,
        defZ + lag * 1.6,
      );
      eg.rotation.copy(this.defender.root.rotation);
    });

    // Ghostly glimpses of Alice's giant Astral Head flickering at shifting angles of space
    const flicker = Math.sin(t * 4.5);
    this.astralHeadGroup.position.set(flicker * 32, 16 + Math.cos(t * 3.1) * 12, -195);
    this.blackHoleGroup.scale.setScalar(1.3 + plungeP * 0.85);
    this.blackHoleGroup.rotation.z = s5 * 0.75;

    this.hudEffects.speedLinesAlpha = 0.65 * (1 - plungeP * 0.5);
    this.hudEffects.aliceWarpTintAlpha = Math.sin(plungeP * Math.PI) * 0.55;
    this.hudEffects.vignetteAlpha = 0.65 + plungeP * 0.35;

    // Screen fades into absolute pitch-black consciousness loss + exact 35% Max HP damage ONCE!
    this.hudEffects.fadeBlackAlpha = smoothstep(18.15, 18.85, t);
    if (t >= 18.75 && !this.impactTriggered) {
      this.impactTriggered = true;
      this.callbacks.onImpactApplyDamage();
    }
    if (t >= 18.85 && !this.silence2Triggered) {
      this.silence2Triggered = true;
      this.audio.setSilence(true);
    }

    _vCamPos.set(Math.sin(s5 * 1.2) * 8, -1.5, defZ + 12);
    this.setCamera(_vCamPos, this.blackHoleGroup.position, 64 + plungeP * 14, 7, dt);
  }

  /**
   * CENA 6 — DESPERTAR DA ILUSÃO (19–22s)
   * Brief absolute silence -> crisp FINGER SNAP -> returns to REAL battle arena in blurred 1st-person POV
   * staring at serene Alice -> lateral shot as opponent collapses to ground -> Alice adjusts hair: "Foi apenas um sonho."
   */
  private updateScene6Awakening(t: number, dt: number): void {
    const s6 = t - 19.0; // 0..3s

    if (s6 < 0.28) {
      // Total black silence before the finger snap!
      this.hudEffects.fadeBlackAlpha = 1.0;
      return;
    }

    if (!this.snapPlayed) {
      this.snapPlayed = true;
      this.audio.playFingerSnap();
      this.restoreRealArenaForWakeup();
    }

    this.resetJoints(this.attacker);
    this.resetJoints(this.defender);

    // Alice stands completely calm & serene in the real battle arena, gently adjusting her pink hair!
    this.attacker.root.position.copy(this.aliceArenaPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    const brushHair = smoothstep(1.2, 2.5, s6);
    this.attacker.rightShoulder.rotation.set(-1.75 * brushHair, 0.25 * brushHair, -0.35 * brushHair);
    this.attacker.rightElbow.rotation.set(-1.35 * brushHair, 0, 0);
    this.attacker.head.rotation.set(-0.04, 0, 0.1 * brushHair);

    // Opponent briefly sways in shock, then collapses onto the arena floor!
    const collapseP = smoothstep(0.85, 1.55, s6);
    this.defender.root.position.set(this.defenderArenaPos.x, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, -collapseP * 1.48);
    this.defender.pelvis.position.y = THREE.MathUtils.lerp(this.defender.basePelvisY, 0.28, collapseP);

    // Fade in from black + blurred 1st-person wake-up vision clearing gradually!
    this.hudEffects.fadeBlackAlpha = 1 - smoothstep(0.28, 0.72, s6);
    this.hudEffects.aliceWakeBlurAlpha = (1 - smoothstep(0.35, 1.35, s6)) * 0.9;

    if (s6 < 1.15) {
      // Blurred 1st-person wake-up POV staring directly at calm Alice standing before the opponent!
      _vCamPos.set(this.defenderArenaPos.x - 0.5, THREE.MathUtils.lerp(1.48, 1.15, collapseP), 0.15);
      _vA.set(this.aliceArenaPos.x, 1.44, 0);
      this.setCamera(_vCamPos, _vA, 42, 0, dt);
    } else if (s6 < 1.9) {
      // Lateral shot capturing opponent collapsing to the floor while Alice stands serene
      _vCamPos.set(0, 1.85, 7.6);
      _vA.set(0.4, 0.85, 0);
      this.setCamera(_vCamPos, _vA, 44, 9, dt);
    } else {
      // Final gentle close-up on Alice's serene face: "Foi apenas um sonho."
      _vCamPos.set(this.aliceArenaPos.x + 1.65, 1.48, 1.15);
      _vA.set(this.aliceArenaPos.x, 1.44, 0);
      this.setCamera(_vCamPos, _vA, 32, 8, dt);
    }
  }

  private updateCosmicStars(t: number, dt: number): void {
    const isBlackHolePull = t >= 11.5 && t < 19.0;
    const isHorizonStretch = t >= 15.0 && t < 19.0;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (isBlackHolePull) {
        // Pull cosmic stars spiralling directly into the Black Hole!
        _vA.copy(this.blackHolePos).sub(s.pos);
        const dist = _vA.length();
        if (dist < 14) {
          s.pos.copy(s.basePos);
        } else {
          _vA.normalize();
          s.pos.addScaledVector(_vA, dt * (24 + s.speed * 35));
        }
      } else {
        s.pos.y = s.basePos.y + Math.sin(t * s.speed + i) * 1.4;
      }

      // Elongate stars along Z during Event Horizon eternal-fall!
      _scaleVec.set(s.scale, s.scale, isHorizonStretch ? s.scale * 14 : s.scale);
      _euler.set(0, 0, 0);
      _quat.setFromEuler(_euler);
      _mat4.compose(s.pos, _quat, _scaleVec);
      this.starInstanced.setMatrixAt(i, _mat4);
    }
    this.starInstanced.instanceMatrix.needsUpdate = true;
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
    this.attacker.contactShadow.visible = this.savedAttackerShadowVis;
    this.defender.contactShadow.visible = this.savedDefenderShadowVis;

    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
