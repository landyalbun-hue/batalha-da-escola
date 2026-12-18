import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import type { ClarkSpecialRig } from '../clarkRig';
import { soundSynth } from '../soundSynth';

type ClarkFaceKey = keyof ClarkSpecialRig['faceTextures'];

export interface ClarkColossusHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  bwImpactAlpha: number;
  impactLinesAlpha: number;
  fadeBlackAlpha: number;
}

export interface ClarkColossusEnvironmentCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

interface DebrisParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  scale: number;
  gravity: number;
  hoverMode: boolean;
  hoverBaseY: number;
  hoverPhase: number;
}

interface DustParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  growRate: number;
  life: number;
  maxLife: number;
}

interface RockBlockState {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

interface DestructibleRockFormation {
  x: number;
  shattered: boolean;
  group: THREE.Group;
  blocks: RockBlockState[];
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _fistWorld = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(0.001, dt)));
}

function setClarkFace(rig: ArticulatedCharacterRig, expr: ClarkFaceKey): void {
  if (!rig.clarkRig) return;
  const tex = rig.clarkRig.faceTextures[expr];
  if (tex && rig.clarkRig.faceMat.map !== tex) {
    rig.clarkRig.faceMat.map = tex;
    rig.clarkRig.faceMat.needsUpdate = true;
  }
}

function createCrimsonSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#090304');
    grad.addColorStop(0.28, '#1e0608');
    grad.addColorStop(0.52, '#4a1010');
    grad.addColorStop(0.7, '#7d2016');
    grad.addColorStop(0.84, '#3a120d');
    grad.addColorStop(1.0, '#140806');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle stratified atmospheric haze bands
    for (let i = 0; i < 24; i++) {
      const y = 80 + i * 5.5;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(185, 42, 24, 0.08)' : 'rgba(20, 4, 4, 0.12)';
      ctx.fillRect(0, y, 256, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStormCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Dense streaky crimson-charcoal storm cloud patches
    for (let i = 0; i < 64; i++) {
      const x = ((i * 53) % 256);
      const y = ((i * 97) % 256);
      const rx = 26 + (i % 5) * 14;
      const ry = 10 + (i % 4) * 7;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
      if (i % 3 === 0) {
        g.addColorStop(0, 'rgba(130, 28, 22, 0.45)');
        g.addColorStop(0.55, 'rgba(46, 10, 10, 0.28)');
        g.addColorStop(1, 'rgba(15, 4, 4, 0)');
      } else {
        g.addColorStop(0, 'rgba(24, 7, 8, 0.62)');
        g.addColorStop(0.6, 'rgba(54, 14, 14, 0.25)');
        g.addColorStop(1, 'rgba(10, 3, 4, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

function createRockyGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3c2b23';
    ctx.fillRect(0, 0, 256, 256);

    // Basalt & dry ochre mineral variation
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 256;
      const y = (i * 131) % 256;
      const w = 6 + (i % 16);
      const h = 4 + (i % 12);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(84, 58, 44, 0.45)'
          : i % 3 === 1
            ? 'rgba(38, 25, 21, 0.5)'
            : 'rgba(116, 82, 62, 0.22)';
      ctx.fillRect(x, y, w, h);
    }

    // Fine natural rock stress lines
    ctx.strokeStyle = 'rgba(18, 11, 9, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const sx = (i * 41) % 256;
      const sy = (i * 89) % 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18, sy + 9);
      ctx.lineTo(sx + 34, sy - 4);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 20);
  return tex;
}

function createGroundCrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    // Dark sunken center pit (pure physical shadow, zero magic glow)
    const pit = ctx.createRadialGradient(cx, cy, 4, cx, cy, 116);
    pit.addColorStop(0, 'rgba(10, 6, 5, 0.92)');
    pit.addColorStop(0.28, 'rgba(26, 17, 14, 0.72)');
    pit.addColorStop(0.62, 'rgba(52, 36, 28, 0.25)');
    pit.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pit;
    ctx.beginPath();
    ctx.arc(cx, cy, 116, 0, Math.PI * 2);
    ctx.fill();

    // Jagged radiating fault fissures
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const baseAngle = (i / rays) * Math.PI * 2 + (i % 2) * 0.11;
      const len = 72 + ((i * 29) % 48);
      ctx.strokeStyle = '#090504';
      ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let px = cx;
      let py = cy;
      for (let s = 1; s <= 5; s++) {
        const frac = s / 5;
        const jitter = ((i * 17 + s * 31) % 11 - 5) * 0.04;
        px = cx + Math.cos(baseAngle + jitter) * len * frac;
        py = cy + Math.sin(baseAngle + jitter) * len * frac;
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Secondary dry stone highlight edge
      ctx.strokeStyle = 'rgba(138, 102, 80, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy + 2);
      ctx.lineTo(px + 2, py + 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkidTrenchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    // Elongated carved gouge with raised dusty banks
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, 'rgba(110, 82, 64, 0)');
    g.addColorStop(0.22, 'rgba(115, 86, 66, 0.65)');
    g.addColorStop(0.42, 'rgba(20, 12, 9, 0.94)');
    g.addColorStop(0.58, 'rgba(14, 9, 7, 0.96)');
    g.addColorStop(0.78, 'rgba(115, 86, 66, 0.65)');
    g.addColorStop(1.0, 'rgba(110, 82, 64, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(10, 0, 236, 128);

    // Drag scrape striations along X
    ctx.strokeStyle = 'rgba(8, 5, 4, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 38 + i * 6.5;
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(242, y + ((i % 2) * 3 - 1.5));
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHandHeldSunglasses(): THREE.Group {
  const g = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#0c0d12',
    roughness: 0.16,
    metalness: 0.72,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.25,
    metalness: 0.85,
  });

  const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.044, 0.016), lensMat);
  leftLens.position.set(-0.052, 0, 0);
  const rightLens = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.044, 0.016), lensMat);
  rightLens.position.set(0.052, 0, 0);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.016), frameMat);
  bridge.position.set(0, 0.008, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.14), frameMat);
  leftArm.position.set(-0.095, 0.01, -0.07);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.14), frameMat);
  rightArm.position.set(0.095, 0.01, -0.07);

  g.add(leftLens, rightLens, bridge, leftArm, rightArm);
  return g;
}

/**
 * Exclusive temporary forearm/fist muscular tension & clench detail
 * attached ONLY during Punho do Colosso Scene 2–4 and cleanly removed afterward.
 */
function buildFistTensionRig(): {
  group: THREE.Group;
  veinMeshes: THREE.Mesh[];
  veinMat: THREE.MeshStandardMaterial;
  fingerGroup: THREE.Group;
  knuckleGlowRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Forearm muscular vein ridges (natural skin-crimson tension, zero magic glow!)
  const veinMat = new THREE.MeshStandardMaterial({
    color: '#8f3a2e',
    roughness: 0.52,
    metalness: 0.08,
    transparent: true,
    opacity: 0,
  });

  const veinMeshes: THREE.Mesh[] = [];
  const veinConfigs = [
    { pos: [0.036, 0.14, 0.028], rot: [0.12, 0.2, 0.25], len: 0.18 },
    { pos: [-0.034, 0.16, 0.026], rot: [-0.08, -0.15, -0.22], len: 0.17 },
    { pos: [0.008, 0.11, 0.042], rot: [0.05, 0.1, 0.12], len: 0.16 },
    { pos: [0.022, 0.06, -0.036], rot: [-0.1, 0.15, -0.18], len: 0.14 },
  ];

  for (const cfg of veinConfigs) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, cfg.len, 5), veinMat);
    mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    mesh.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    group.add(mesh);
    veinMeshes.push(mesh);
  }

  // Articulated fingers & thumb overlay around Clark's right hand so close-up shows fingers clenching!
  const skinTensionMat = new THREE.MeshStandardMaterial({
    color: '#d99e77',
    roughness: 0.58,
    metalness: 0.04,
  });
  const fingerGroup = new THREE.Group();
  fingerGroup.position.set(0, -0.02, 0.015);
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.024), skinTensionMat);
    finger.position.set(-0.036 + f * 0.024, -0.028, 0.028);
    finger.name = `finger_${f}`;
    fingerGroup.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.052, 0.026), skinTensionMat);
  thumb.position.set(0.044, -0.01, 0.026);
  thumb.rotation.z = 0.55;
  thumb.name = 'thumb';
  fingerGroup.add(thumb);
  group.add(fingerGroup);

  // Subtle physical compressed-air ring around knuckles (translucent air distortion, zero fire/magic)
  const knuckleGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.012, 8, 24),
    new THREE.MeshBasicMaterial({
      color: '#e5e7eb',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  knuckleGlowRing.rotation.x = Math.PI * 0.5;
  knuckleGlowRing.position.set(0, -0.03, 0);
  group.add(knuckleGlowRing);

  return { group, veinMeshes, veinMat, fingerGroup, knuckleGlowRing };
}

/**
 * Dedicated 22-Second 6-Scene Real-Time 3D Cinematic Controller for Clark Kenny's
 * 1st Super Attack: "Punho do Colosso" (100% pure physical superstrength).
 */
export class ClarkColossusPunchCinematic {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private attacker: ArticulatedCharacterRig;
  private defender: ArticulatedCharacterRig;
  private clarkGlassesBroken: boolean;
  private callbacks: ClarkColossusEnvironmentCallbacks;

  private envGroup = new THREE.Group();
  private textures: THREE.Texture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  // Saved original scene/camera/rig properties for 100% clean restoration
  private savedBackground: THREE.Scene['background'] = null;
  private savedFog: THREE.Scene['fog'] = null;
  private savedCameraFar = 420;
  private savedDefenderHeadScale = new THREE.Vector3(1, 1, 1);
  private savedClarkGlassesVisible = true;
  private savedClarkGlassesPos = new THREE.Vector3();
  private savedClarkGlassesRot = new THREE.Euler();
  private savedClarkFaceMap: THREE.Texture | null = null;

  // Stage set pieces
  private skyDome!: THREE.Mesh;
  private cloudLayer1!: THREE.Mesh;
  private cloudLayer2!: THREE.Mesh;
  private cloudTex1!: THREE.CanvasTexture;
  private cloudTex2!: THREE.CanvasTexture;
  private dramaticKeyLight!: THREE.DirectionalLight;
  private dramaticRimLight!: THREE.DirectionalLight;
  private dramaticAmbient!: THREE.HemisphereLight;
  private fistSpotlight!: THREE.PointLight;

  // Ground fractures & craters
  private feetCrackDisc!: THREE.Mesh;
  private takeoffCrackDisc!: THREE.Mesh;
  private impactCrackDisc!: THREE.Mesh;
  private skidTrenchMesh!: THREE.Mesh;

  // Pure physical air-pressure shockwaves & slipstream
  private shockwaveSphere!: THREE.Mesh;
  private shockwaveRing1!: THREE.Mesh;
  private shockwaveRing2!: THREE.Mesh;
  private airPressureRings: THREE.Mesh[] = [];
  private machCone!: THREE.Mesh;

  // Temporary attachments on Clark's hands
  private handGlasses: THREE.Group | null = null;
  private fistTension!: ReturnType<typeof buildFistTensionRig>;

  // Destructible rock formations along the ~300m flight path
  private rockFormations: DestructibleRockFormation[] = [];

  // Android-optimized InstancedMesh particles (rock fragments + dust clouds)
  private rockInstanced!: THREE.InstancedMesh;
  private dustInstanced!: THREE.InstancedMesh;
  private rockParticles: DebrisParticle[] = [];
  private dustParticles: DustParticle[] = [];
  private nextRockIdx = 0;
  private nextDustIdx = 0;

  // Choreography flags & state
  private swappedToExclusiveArena = false;
  private impactTriggered = false;
  private takeoffTriggered = false;
  private craterSkidSfxPlayed = false;
  private lastHeartbeatIdx = -1;
  private lastRumbleIdx = -1;
  private camCurrentPos = new THREE.Vector3();
  private camCurrentLook = new THREE.Vector3();
  private lastCameraCutId = -1;

  public hudEffects: ClarkColossusHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    bwImpactAlpha: 0,
    impactLinesAlpha: 0,
    fadeBlackAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    clarkGlassesBroken: boolean,
    quality: GraphicsQualityPreset,
    callbacks: ClarkColossusEnvironmentCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.clarkGlassesBroken = clarkGlassesBroken;
    this.callbacks = callbacks;

    // Capture original environment & rig states
    this.savedBackground = scene.background;
    this.savedFog = scene.fog;
    this.savedCameraFar = camera.far;
    this.savedDefenderHeadScale.copy(defender.head.scale);
    if (attacker.clarkRig) {
      this.savedClarkGlassesVisible = attacker.clarkRig.headGlassesGroup.visible;
      this.savedClarkGlassesPos.copy(attacker.clarkRig.headGlassesGroup.position);
      this.savedClarkGlassesRot.copy(attacker.clarkRig.headGlassesGroup.rotation);
      this.savedClarkFaceMap = attacker.clarkRig.faceMat.map;
    }

    this.camCurrentPos.copy(camera.position);
    this.camCurrentLook.set(0, 1.4, 0);

    this.buildExclusiveEnvironment(quality);
    this.attachTemporaryCharacterProps();

    // Hide exclusive stage briefly for the first 0.55s while darkening original arena
    this.envGroup.visible = false;
    this.scene.add(this.envGroup);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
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

  private buildExclusiveEnvironment(quality: GraphicsQualityPreset): void {
    const isLow = quality === 'low';
    const rockCount = isLow ? 56 : 96;
    const dustCount = isLow ? 64 : 112;

    // 1. Dark crimson-tinted sky dome centered around the 300m canyon corridor (x = 150)
    const skyTex = this.trackTex(createCrimsonSkyTexture());
    this.skyDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(520, 20, 14)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: skyTex,
          side: THREE.BackSide,
          fog: false,
          depthWrite: false,
        }),
      ),
    );
    this.skyDome.position.set(145, 20, 0);
    this.envGroup.add(this.skyDome);

    // 2. Fast-moving dense storm cloud layers
    this.cloudTex1 = this.trackTex(createStormCloudTexture());
    this.cloudTex2 = this.trackTex(createStormCloudTexture());
    this.cloudTex2.repeat.set(4, 3);

    this.cloudLayer1 = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(780, 420, 1, 1)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.cloudTex1,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      ),
    );
    this.cloudLayer1.rotation.x = Math.PI * 0.5;
    this.cloudLayer1.position.set(150, 68, 0);
    this.envGroup.add(this.cloudLayer1);

    this.cloudLayer2 = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(780, 420, 1, 1)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.cloudTex2,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      ),
    );
    this.cloudLayer2.rotation.x = Math.PI * 0.5;
    this.cloudLayer2.position.set(150, 46, 0);
    this.envGroup.add(this.cloudLayer2);

    // 3. Dramatic sculptural lighting (highlights Clark's muscles & fist, zero neon/magic hues)
    this.dramaticAmbient = new THREE.HemisphereLight('#9e4338', '#1b110e', 0.85);
    this.envGroup.add(this.dramaticAmbient);

    this.dramaticKeyLight = new THREE.DirectionalLight('#ffd7b5', 2.25);
    this.dramaticKeyLight.position.set(22, 34, 24);
    this.envGroup.add(this.dramaticKeyLight);

    this.dramaticRimLight = new THREE.DirectionalLight('#d9534f', 1.45);
    this.dramaticRimLight.position.set(-28, 18, -22);
    this.envGroup.add(this.dramaticRimLight);

    this.fistSpotlight = new THREE.PointLight('#fff1dc', 0, 14, 1.5);
    this.envGroup.add(this.fistSpotlight);

    // 4. Wide rocky wasteland terrain (~520m long so 300m launch reaches toward a vast horizon)
    const groundTex = this.trackTex(createRockyGroundTexture());
    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(560, 260, 42, 24));
    groundGeo.rotateX(-Math.PI * 0.5);
    const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gPos.count; i++) {
      const gx = gPos.getX(i);
      const gz = gPos.getZ(i);
      // Keep the central 24m combat & throw lane flat (y = 0) so characters stay firmly grounded
      const corridorDist = Math.max(0, Math.abs(gz) - 13);
      if (corridorDist > 0) {
        const ridge =
          Math.pow(corridorDist / 50, 1.45) * 26 +
          Math.sin(gx * 0.08 + gz * 0.11) * 2.8 +
          Math.cos(gx * 0.19 - gz * 0.07) * 1.4;
        gPos.setY(i, Math.max(0, ridge));
      } else {
        gPos.setY(i, 0);
      }
    }
    groundGeo.computeVertexNormals();

    const groundMesh = new THREE.Mesh(
      groundGeo,
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: groundTex,
          roughness: 0.94,
          metalness: 0.04,
        }),
      ),
    );
    groundMesh.position.set(175, -0.02, 0);
    this.envGroup.add(groundMesh);

    // 5. Distant horizon mountain silhouettes & canyon flanking mesas (scale landmarks for the 300m throw)
    const mesaMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2b1815',
        roughness: 0.95,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    const mesaGeo = this.trackGeo(new THREE.ConeGeometry(28, 52, 6));
    const horizonPoints = [
      { x: 375, z: -48, sx: 1.8, sy: 1.5, sz: 1.4 },
      { x: 392, z: 12, sx: 2.3, sy: 1.9, sz: 1.7 },
      { x: 368, z: 68, sx: 1.7, sy: 1.35, sz: 1.5 },
      { x: 110, z: -64, sx: 1.5, sy: 1.1, sz: 1.2 },
      { x: 220, z: -72, sx: 1.9, sy: 1.35, sz: 1.3 },
      { x: 145, z: 66, sx: 1.6, sy: 1.15, sz: 1.25 },
      { x: 270, z: 72, sx: 1.8, sy: 1.4, sz: 1.4 },
    ];
    for (const h of horizonPoints) {
      const m = new THREE.Mesh(mesaGeo, mesaMat);
      m.position.set(h.x, 20 * h.sy, h.z);
      m.scale.set(h.sx, h.sy, h.sz);
      m.rotation.y = h.x * 0.13;
      this.envGroup.add(m);
    }

    // 6. Ground crack decals (feet concentration, takeoff crater, punch impact crater, 36m skid trench)
    const crackTex = this.trackTex(createGroundCrackTexture());
    const crackGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    crackGeo.rotateX(-Math.PI * 0.5);

    this.feetCrackDisc = new THREE.Mesh(
      crackGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: crackTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.feetCrackDisc.position.set(0, 0.03, 0);
    this.envGroup.add(this.feetCrackDisc);

    this.takeoffCrackDisc = new THREE.Mesh(
      crackGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: crackTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.takeoffCrackDisc.position.set(-0.6, 0.035, 0);
    this.envGroup.add(this.takeoffCrackDisc);

    this.impactCrackDisc = new THREE.Mesh(
      crackGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: crackTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.impactCrackDisc.position.set(18.0, 0.04, 0);
    this.envGroup.add(this.impactCrackDisc);

    const skidTex = this.trackTex(createSkidTrenchTexture());
    const skidGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    skidGeo.rotateX(-Math.PI * 0.5);
    this.skidTrenchMesh = new THREE.Mesh(
      skidGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: skidTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.skidTrenchMesh.position.set(282, 0.05, 0);
    this.envGroup.add(this.skidTrenchMesh);

    // 7. Pure physical air-pressure shockwaves & Mach cone (zero fire, zero magic, zero lightning!)
    this.shockwaveSphere = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1, 20, 14)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#f1f5f9',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.shockwaveSphere.position.set(17.6, 1.4, 0);
    this.envGroup.add(this.shockwaveSphere);

    const ringGeo = this.trackGeo(new THREE.TorusGeometry(1, 0.08, 8, 28));
    this.shockwaveRing1 = new THREE.Mesh(
      ringGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#e2e8f0',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.shockwaveRing1.rotation.y = Math.PI * 0.5;
    this.shockwaveRing1.position.set(17.6, 1.4, 0);
    this.envGroup.add(this.shockwaveRing1);

    this.shockwaveRing2 = new THREE.Mesh(
      ringGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#cbd5e1',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    this.shockwaveRing2.rotation.x = Math.PI * 0.5;
    this.shockwaveRing2.position.set(17.6, 0.25, 0);
    this.envGroup.add(this.shockwaveRing2);

    // 3 concentric air-pressure distortion waves used during Scene 2 concentration
    for (let i = 0; i < 3; i++) {
      const pr = new THREE.Mesh(
        ringGeo,
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#d6d3d1',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        ),
      );
      pr.rotation.x = Math.PI * 0.5;
      this.envGroup.add(pr);
      this.airPressureRings.push(pr);
    }

    // Supersonic slipstream cone for Scene 3 sprint
    const coneGeo = this.trackGeo(new THREE.ConeGeometry(1.15, 3.6, 14, 1, true));
    coneGeo.rotateZ(-Math.PI * 0.5);
    this.machCone = new THREE.Mesh(
      coneGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#e7e5e4',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    this.envGroup.add(this.machCone);

    // 8. Five Destructible 3D Rock Formations spaced across the ~300m flight path
    const rockFormationMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#574135',
        roughness: 0.92,
        metalness: 0.06,
        flatShading: true,
      }),
    );
    const slabGeo = this.trackGeo(new THREE.DodecahedronGeometry(1.6, 0));
    const formationXs = [68, 118, 168, 218, 260];

    for (let fIdx = 0; fIdx < formationXs.length; fIdx++) {
      const fx = formationXs[fIdx];
      const fGroup = new THREE.Group();
      fGroup.position.set(fx, 0, 0);
      const blocks: RockBlockState[] = [];
      const blockOffsets = [
        { x: 0, y: 1.3, z: -1.1, sx: 1.5, sy: 2.1, sz: 1.4 },
        { x: 0.5, y: 2.8, z: 0.2, sx: 1.7, sy: 2.4, sz: 1.5 },
        { x: -0.4, y: 1.5, z: 1.2, sx: 1.4, sy: 2.0, sz: 1.3 },
        { x: 0.2, y: 4.5, z: -0.2, sx: 1.3, sy: 1.8, sz: 1.4 },
        { x: -0.6, y: 3.1, z: -0.9, sx: 1.1, sy: 1.5, sz: 1.2 },
      ];
      for (let b = 0; b < blockOffsets.length; b++) {
        const cfg = blockOffsets[b];
        const mesh = new THREE.Mesh(slabGeo, rockFormationMat);
        mesh.position.set(cfg.x, cfg.y, cfg.z);
        mesh.scale.set(cfg.sx, cfg.sy, cfg.sz);
        mesh.rotation.set(b * 0.4, fIdx * 0.7 + b, b * 0.3);
        fGroup.add(mesh);
        blocks.push({
          mesh,
          basePos: mesh.position.clone(),
          vel: new THREE.Vector3(),
          rotVel: new THREE.Vector3(),
        });
      }
      this.envGroup.add(fGroup);
      this.rockFormations.push({ x: fx, shattered: false, group: fGroup, blocks });
    }

    // 9. InstancedMesh rock debris fragments
    const debrisGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
    const debrisMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6b5345',
        roughness: 0.9,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    this.rockInstanced = new THREE.InstancedMesh(debrisGeo, debrisMat, rockCount);
    this.rockInstanced.frustumCulled = false;
    this.envGroup.add(this.rockInstanced);

    for (let i = 0; i < rockCount; i++) {
      this.rockParticles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(i * 0.5, i * 0.8, 0),
        rotSpeed: new THREE.Vector3(3, 4, 2),
        scale: 0,
        gravity: 18,
        hoverMode: false,
        hoverBaseY: 0.15,
        hoverPhase: i * 0.61,
      });
    }

    // Seed ambient floating/scattered rock pebbles around Clark for Scene 2 vibration
    for (let i = 0; i < Math.min(28, rockCount); i++) {
      const ang = (i / 28) * Math.PI * 2;
      const rad = 0.85 + (i % 5) * 0.55;
      const p = this.rockParticles[i];
      p.active = true;
      p.hoverMode = true;
      p.pos.set(Math.cos(ang) * rad, 0.08 + (i % 3) * 0.05, Math.sin(ang) * rad);
      p.hoverBaseY = p.pos.y;
      p.scale = 0.45 + (i % 4) * 0.25;
    }

    // 10. InstancedMesh physical dust & smoke clouds
    const dustGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.55, 0));
    const dustMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#8f725c',
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        flatShading: true,
      }),
    );
    this.dustInstanced = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    this.dustInstanced.frustumCulled = false;
    this.envGroup.add(this.dustInstanced);

    for (let i = 0; i < dustCount; i++) {
      this.dustParticles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        scale: 0,
        growRate: 1.4,
        life: 0,
        maxLife: 1.2,
      });
    }
  }

  private attachTemporaryCharacterProps(): void {
    // Temporary muscular tension / clenched fist overlay on Clark's right hand
    this.fistTension = buildFistTensionRig();
    this.attacker.rightHand.add(this.fistTension.group);

    // Temporary hand-held sunglasses for Scene 1 removal & Scene 6 re-equip (ONLY if intact)
    if (!this.clarkGlassesBroken) {
      this.handGlasses = buildHandHeldSunglasses();
      this.handGlasses.position.set(0, -0.05, 0.06);
      this.handGlasses.visible = false;
      this.attacker.leftHand.add(this.handGlasses);
    }
  }

  private spawnRockBurst(
    originX: number,
    originY: number,
    originZ: number,
    count: number,
    speedMin: number,
    speedMax: number,
    scaleMin: number,
    scaleMax: number,
    dirBiasX = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.rockParticles[this.nextRockIdx];
      this.nextRockIdx = (this.nextRockIdx + 1) % this.rockParticles.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.hoverMode = false;
      p.pos.set(
        originX + (Math.random() - 0.5) * 1.4,
        originY + Math.random() * 0.9,
        originZ + (Math.random() - 0.5) * 1.4,
      );
      p.vel.set(
        Math.cos(ang) * spd * 0.75 + dirBiasX,
        speedMin * 0.55 + Math.random() * speedMax * 0.65,
        Math.sin(ang) * spd,
      );
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rotSpeed.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
      );
      p.scale = scaleMin + Math.random() * (scaleMax - scaleMin);
      p.gravity = 22;
    }
  }

  private spawnDustBurst(
    originX: number,
    originY: number,
    originZ: number,
    count: number,
    spreadSpeed: number,
    baseScale: number,
    maxLife: number,
    biasX = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.dustParticles[this.nextDustIdx];
      this.nextDustIdx = (this.nextDustIdx + 1) % this.dustParticles.length;
      const ang = Math.random() * Math.PI * 2;
      p.active = true;
      p.pos.set(
        originX + (Math.random() - 0.5) * 1.2,
        Math.max(0.2, originY + Math.random() * 0.8),
        originZ + (Math.random() - 0.5) * 1.2,
      );
      p.vel.set(
        Math.cos(ang) * spreadSpeed * (0.5 + Math.random() * 0.7) + biasX,
        0.9 + Math.random() * spreadSpeed * 0.45,
        Math.sin(ang) * spreadSpeed * (0.5 + Math.random() * 0.7),
      );
      p.scale = baseScale * (0.7 + Math.random() * 0.6);
      p.growRate = baseScale * 1.35;
      p.life = 0;
      p.maxLife = maxLife * (0.75 + Math.random() * 0.45);
    }
  }

  private setCameraCut(cutId: number, pos: THREE.Vector3, look: THREE.Vector3, fov: number, dt: number, smooth = 12): void {
    if (cutId !== this.lastCameraCutId) {
      this.lastCameraCutId = cutId;
      this.camCurrentPos.copy(pos);
      this.camCurrentLook.copy(look);
    } else {
      const alpha = 1 - Math.exp(-smooth * dt);
      this.camCurrentPos.lerp(pos, alpha);
      this.camCurrentLook.lerp(look, alpha);
    }
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, fov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private addCameraShake(intensity: number, t: number): void {
    if (intensity <= 0.001) return;
    const sx = Math.sin(t * 71.3) * intensity + Math.cos(t * 113.7) * intensity * 0.5;
    const sy = Math.cos(t * 83.1) * intensity + Math.sin(t * 97.9) * intensity * 0.5;
    this.camera.position.x += sx;
    this.camera.position.y += sy;
  }

  public update(elapsed: number, dt: number): void {
    const aRig = this.attacker;
    const dRig = this.defender;

    // 0. Transition from original arena into exclusive wasteland at t = 0.55s
    if (elapsed < 0.55) {
      this.hudEffects.fadeBlackAlpha = smoothstep(0.05, 0.52, elapsed);
    } else if (elapsed < 1.15) {
      if (!this.swappedToExclusiveArena) {
        this.activateExclusiveStage();
      }
      this.hudEffects.fadeBlackAlpha = 1 - smoothstep(0.55, 1.12, elapsed);
    } else if (elapsed >= 21.25) {
      this.hudEffects.fadeBlackAlpha = smoothstep(21.25, 21.95, elapsed);
    } else {
      if (!this.swappedToExclusiveArena) {
        this.activateExclusiveStage();
      }
      this.hudEffects.fadeBlackAlpha = 0;
    }

    // Animate dense storm clouds rapidly across the crimson sky
    const cloudBoost = elapsed >= 3 && elapsed <= 13 ? 2.6 : 1.35;
    this.cloudTex1.offset.x += dt * 0.14 * cloudBoost;
    this.cloudTex1.offset.y += dt * 0.03 * cloudBoost;
    this.cloudTex2.offset.x += dt * 0.24 * cloudBoost;

    // Reset per-frame HUD transient overlays (modulated by active scene below)
    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.bwImpactAlpha = 0;
    this.hudEffects.impactLinesAlpha = 0;
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = damp(this.hudEffects.vignetteAlpha, 0.22, 6, dt);

    // =========================================================================
    // CENA 1 — PREPARAÇÃO (0.0 – 3.0s)
    // =========================================================================
    if (elapsed < 3.0) {
      const p = clamp01(elapsed / 3.0);
      aRig.root.position.set(0, 0, 0);
      aRig.root.rotation.set(0, Math.PI * 0.5, 0); // Facing +X
      dRig.root.position.set(18.0, 0, 0);
      dRig.root.rotation.set(0, -Math.PI * 0.5, 0);

      setClarkFace(aRig, elapsed < 1.4 ? 'charming_smile' : 'confident');

      // Clark removes his sunglasses smoothly with his left hand (if intact)
      const reachUp = smoothstep(0.75, 1.25, elapsed) * (1 - smoothstep(1.3, 2.05, elapsed));
      const lowerSide = smoothstep(1.25, 2.05, elapsed) * (1 - smoothstep(2.15, 2.55, elapsed));

      if (!this.clarkGlassesBroken && aRig.clarkRig) {
        if (elapsed >= 1.25) {
          aRig.clarkRig.headGlassesGroup.visible = false;
          if (this.handGlasses) {
            this.handGlasses.visible = elapsed < 2.38;
          }
        } else {
          aRig.clarkRig.headGlassesGroup.visible = true;
          if (this.handGlasses) this.handGlasses.visible = false;
        }
      }

      // Transition into coiled powerhouse stance between 2.0–3.0s
      const stance = smoothstep(2.0, 2.95, elapsed);
      aRig.pelvis.position.set(0, aRig.basePelvisY - stance * 0.14, 0);
      aRig.pelvis.rotation.set(0, 0, 0);
      aRig.torso.rotation.set(stance * 0.14, -stance * 0.52, 0);
      aRig.head.rotation.set(-0.04, stance * 0.45, 0);

      // Left arm lifts sunglasses off face, lowers them, then comes into guard
      aRig.leftShoulder.rotation.set(-reachUp * 1.75 - stance * 0.65, 0, 0.18 + lowerSide * 0.35 + stance * 0.25);
      aRig.leftElbow.rotation.set(-reachUp * 1.45 - stance * 0.75, 0, 0);
      // Right arm coils back ready to concentrate power
      aRig.rightShoulder.rotation.set(stance * 0.68, 0, -0.22 - stance * 0.18);
      aRig.rightElbow.rotation.set(-0.35 - stance * 0.95, 0, 0);

      aRig.leftHip.rotation.set(-stance * 0.35, 0, 0);
      aRig.leftKnee.rotation.set(stance * 0.55, 0, 0);
      aRig.rightHip.rotation.set(stance * 0.28, 0, 0);
      aRig.rightKnee.rotation.set(stance * 0.42, 0, 0);

      // Defender alert at x = 18
      this.poseDefenderAlert(dRig, elapsed);

      // Camera slowly rises from boots (y=0.35) up to Clark's confident face (y=1.62)
      const rise = smoothstep(0.45, 2.85, elapsed);
      _camTargetPos.set(
        2.15 - rise * 0.45,
        0.38 + rise * 1.24,
        1.15 - rise * 0.48,
      );
      _camTargetLook.set(0.05, 0.45 + rise * 1.15, 0);
      this.setCameraCut(1, _camTargetPos, _camTargetLook, 42 - rise * 5, dt, 9);

      // Ambient crimson wind dust
      if (Math.random() < dt * 10) {
        this.spawnDustBurst(2 + Math.random() * 14, 0.4, (Math.random() - 0.5) * 8, 1, 1.8, 0.9, 1.5, -3.5);
      }

      // Reset fist tension visibility
      this.fistTension.group.visible = false;
      this.fistSpotlight.intensity = 0;
      this.hudEffects.vignetteAlpha = 0.28 + p * 0.14;
    }

    // =========================================================================
    // CENA 2 — CONCENTRAÇÃO ABSOLUTA (3.0 – 7.0s)
    // =========================================================================
    else if (elapsed < 7.0) {
      const p = clamp01((elapsed - 3.0) / 4.0);
      const powerEase = p * p;

      // Ground sinks subtly under Clark's immense muscular pressure
      const sinkY = -0.14 * smoothstep(0.2, 0.95, p);
      aRig.root.position.set(0, sinkY, 0);
      aRig.root.rotation.set(0, Math.PI * 0.5, 0);
      dRig.root.position.set(18.0, 0, 0);
      dRig.root.rotation.set(0, -Math.PI * 0.5, 0);
      if (this.handGlasses) this.handGlasses.visible = false;

      setClarkFace(aRig, p < 0.55 ? 'serious' : 'angry');

      // Deep coiled powerhouse punch wind-up with muscular tremor
      const tremor = Math.sin(elapsed * 58) * (0.008 + powerEase * 0.022);
      aRig.pelvis.position.set(0, aRig.basePelvisY - 0.18 - powerEase * 0.06, 0);
      aRig.torso.rotation.set(0.18 + powerEase * 0.08, -0.68 - powerEase * 0.18, tremor * 0.4);
      aRig.head.rotation.set(-0.04, 0.62 + powerEase * 0.14, 0);
      aRig.leftShoulder.rotation.set(-0.92, 0, 0.35);
      aRig.leftElbow.rotation.set(-0.85, 0, 0);
      // Right fist held prominently at Clark's right flank so orbiting close-up showcases fingers & veins!
      aRig.rightShoulder.rotation.set(0.72 + tremor, 0, -0.34 - powerEase * 0.12);
      aRig.rightElbow.rotation.set(-1.32 - powerEase * 0.18 + tremor * 1.4, 0, 0);
      aRig.leftHip.rotation.set(-0.42, 0, 0);
      aRig.leftKnee.rotation.set(0.68, 0, 0);
      aRig.rightHip.rotation.set(0.32, 0, 0);
      aRig.rightKnee.rotation.set(0.54, 0, 0);

      // Update fist world matrix & activate muscular tension/veins/finger-clench rig
      aRig.root.updateMatrixWorld(true);
      aRig.rightHand.getWorldPosition(_fistWorld);

      this.fistTension.group.visible = true;
      this.fistTension.veinMat.opacity = smoothstep(0.1, 0.85, p) * 0.92;
      const veinSwell = 1.0 + powerEase * 0.55;
      for (const vm of this.fistTension.veinMeshes) {
        vm.scale.set(veinSwell, 1.0, veinSwell);
      }
      // Fingers slowly clench tightly into a crushing fist
      const clench = smoothstep(0.05, 0.72, p);
      for (const child of this.fistTension.fingerGroup.children) {
        if (child.name === 'thumb') {
          child.rotation.x = clench * 0.85;
        } else {
          child.rotation.x = clench * 1.45;
          child.position.z = 0.028 - clench * 0.016;
        }
      }
      // Compressed air ring around knuckles pulsing with pure air pressure
      const kRingMat = this.fistTension.knuckleGlowRing.material as THREE.MeshBasicMaterial;
      kRingMat.opacity = smoothstep(0.35, 1.0, p) * (0.28 + Math.sin(elapsed * 22) * 0.12);
      const kScale = 0.85 + Math.sin(elapsed * 18) * 0.22 + powerEase * 0.4;
      this.fistTension.knuckleGlowRing.scale.setScalar(kScale);

      // Focused dramatic lighting on right fist while vignette darkens frame edges
      this.fistSpotlight.position.set(_fistWorld.x + 0.45, _fistWorld.y + 0.35, _fistWorld.z + 0.65);
      this.fistSpotlight.intensity = 1.2 + powerEase * 4.2;
      this.dramaticKeyLight.intensity = 2.2 - powerEase * 0.75;
      this.hudEffects.vignetteAlpha = 0.42 + smoothstep(0.0, 0.9, p) * 0.5;

      // Ground cracks widen beneath Clark's boots
      const feetMat = this.feetCrackDisc.material as THREE.MeshBasicMaterial;
      feetMat.opacity = smoothstep(0.08, 0.55, p) * 0.95;
      const crackScale = 1.4 + powerEase * 5.8;
      this.feetCrackDisc.scale.set(crackScale, 1, crackScale);

      // Pulsing air-pressure rings pushing dust away from Clark
      for (let i = 0; i < this.airPressureRings.length; i++) {
        const ring = this.airPressureRings[i];
        const cycle = ((elapsed - 3.0) * 1.25 + i / 3) % 1;
        ring.position.set(0, 0.25 + cycle * 0.4, 0);
        const s = 0.6 + cycle * (4.5 + powerEase * 5.5);
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * (0.14 + powerEase * 0.28);
      }

      // Levitate & vibrate surrounding rock pebbles from seismic pressure, push dust outward
      for (let i = 0; i < Math.min(28, this.rockParticles.length); i++) {
        const rp = this.rockParticles[i];
        if (rp.hoverMode) {
          rp.pos.y =
            rp.hoverBaseY +
            powerEase * (0.35 + (i % 4) * 0.22) +
            Math.sin(elapsed * 9 + rp.hoverPhase) * (0.04 + powerEase * 0.08);
          rp.rot.x += dt * (1.2 + powerEase * 4.5);
          rp.rot.y += dt * (1.5 + powerEase * 3.8);
        }
      }
      if (Math.random() < dt * (12 + powerEase * 24)) {
        const ang = Math.random() * Math.PI * 2;
        this.spawnDustBurst(
          Math.cos(ang) * 1.1,
          0.25,
          Math.sin(ang) * 1.1,
          1,
          3.2 + powerEase * 5.5,
          0.65 + powerEase * 0.45,
          1.1,
        );
      }

      // Heartbeat & growing low-bass tension audio cues
      const beatTimes = [3.25, 4.2, 5.05, 5.78, 6.38, 6.82];
      for (let b = 0; b < beatTimes.length; b++) {
        if (elapsed >= beatTimes[b] && this.lastHeartbeatIdx < b) {
          this.lastHeartbeatIdx = b;
          soundSynth.playClarkHeartbeat(0.45 + b * 0.12);
        }
      }
      const rumbleTimes = [3.1, 4.55, 5.95];
      for (let r = 0; r < rumbleTimes.length; r++) {
        if (elapsed >= rumbleTimes[r] && this.lastRumbleIdx < r) {
          this.lastRumbleIdx = r;
          soundSynth.playClarkTensionRumble(0.4 + r * 0.3);
        }
      }

      // Extreme orbiting close-up around Clark's right fist
      const orbitAngle = -0.35 + p * Math.PI * 1.25;
      const orbitRadius = 0.92 - p * 0.16;
      _camTargetPos.set(
        _fistWorld.x + Math.sin(orbitAngle) * orbitRadius,
        _fistWorld.y + 0.08 + Math.sin(p * Math.PI) * 0.14,
        _fistWorld.z + Math.cos(orbitAngle) * orbitRadius,
      );
      _camTargetLook.copy(_fistWorld);
      this.setCameraCut(2, _camTargetPos, _camTargetLook, 33 - p * 4, dt, 10);
      this.addCameraShake(0.008 + powerEase * 0.042, elapsed);
    }

    // =========================================================================
    // CENA 3 — ARRANCADA BRUTAL (7.0 – 10.0s)
    // =========================================================================
    else if (elapsed < 10.0) {
      const p = clamp01((elapsed - 7.0) / 3.0);
      const sprintEase = p * p * (1.8 - 0.8 * p);

      if (!this.takeoffTriggered) {
        this.takeoffTriggered = true;
        soundSynth.playClarkSonicLaunch();
        this.hudEffects.flashAlpha = 0.42;
        (this.takeoffCrackDisc.material as THREE.MeshBasicMaterial).opacity = 0.95;
        this.takeoffCrackDisc.scale.set(9.5, 1, 9.5);
        // Massive backward ground explosion behind Clark's takeoff feet
        this.spawnRockBurst(-0.6, 0.3, 0, 28, 7, 20, 0.65, 1.85, -8.5);
        this.spawnDustBurst(-0.8, 0.5, 0, 22, 7.5, 1.4, 1.6, -6.0);
        // Clear Scene 2 air-pressure rings
        for (const r of this.airPressureRings) {
          (r.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      // Clark accelerates violently from x = 0 to x = 15.6 (just before Scene 4 extreme slow-mo contact at 18.0)
      const clarkX = THREE.MathUtils.lerp(0.0, 15.6, sprintEase);
      aRig.root.position.set(clarkX, 0, 0);
      aRig.root.rotation.set(0, Math.PI * 0.5, 0);
      dRig.root.position.set(18.0, 0, 0);
      dRig.root.rotation.set(0, -Math.PI * 0.5, 0);

      setClarkFace(aRig, 'angry');
      this.dramaticKeyLight.intensity = 2.25;
      this.fistSpotlight.intensity = 2.6;

      // Aggressive forward sprint leaning low with right fist cocked & tearing the air
      const stride = Math.sin(elapsed * 28);
      aRig.pelvis.position.set(0, aRig.basePelvisY - 0.22, 0);
      aRig.torso.rotation.set(0.46, -0.58, 0);
      aRig.head.rotation.set(-0.34, 0.52, 0);
      aRig.leftShoulder.rotation.set(-1.15, 0, 0.22);
      aRig.leftElbow.rotation.set(-0.65, 0, 0);
      aRig.rightShoulder.rotation.set(0.65, 0, -0.35);
      aRig.rightElbow.rotation.set(-1.25, 0, 0);
      aRig.leftHip.rotation.set(-0.65 + stride * 0.65, 0, 0);
      aRig.leftKnee.rotation.set(0.85, 0, 0);
      aRig.rightHip.rotation.set(-0.65 - stride * 0.65, 0, 0);
      aRig.rightKnee.rotation.set(0.85, 0, 0);

      aRig.root.updateMatrixWorld(true);
      aRig.rightHand.getWorldPosition(_fistWorld);
      this.fistSpotlight.position.set(_fistWorld.x + 0.6, _fistWorld.y + 0.3, _fistWorld.z + 0.6);

      // Slipstream Mach cone tearing dust clouds apart to both sides!
      this.machCone.position.set(clarkX + 0.55, 1.05, 0);
      this.machCone.scale.set(1.15, 1.15, 1.15);
      (this.machCone.material as THREE.MeshBasicMaterial).opacity = 0.26 + p * 0.22;

      // Parting dust wake blasting laterally off Clark's path
      if (Math.random() < dt * 42) {
        const sideSign = Math.random() < 0.5 ? -1 : 1;
        const pDust = this.dustParticles[this.nextDustIdx];
        this.nextDustIdx = (this.nextDustIdx + 1) % this.dustParticles.length;
        pDust.active = true;
        pDust.pos.set(clarkX - 0.4, 0.35 + Math.random() * 0.8, sideSign * 0.65);
        pDust.vel.set(-3.5, 1.4 + Math.random() * 1.8, sideSign * (7.5 + Math.random() * 5.0));
        pDust.scale = 0.85;
        pDust.growRate = 2.4;
        pDust.life = 0;
        pDust.maxLife = 0.95;
      }

      // Defender braces in rising dread as Clark closes in
      this.poseDefenderBraced(dRig, p);

      this.hudEffects.speedLinesAlpha = 0.78;
      this.hudEffects.vignetteAlpha = 0.38;

      // Dynamic multi-cut camera alternating: takeoff -> fist -> Clark face -> opponent
      if (elapsed < 7.9) {
        // Cut 3A: Explosive takeoff rear-quarter low chase
        _camTargetPos.set(clarkX - 3.2, 0.75, 2.5);
        _camTargetLook.set(clarkX + 1.2, 1.05, 0);
        this.setCameraCut(31, _camTargetPos, _camTargetLook, 58, dt, 18);
      } else if (elapsed < 8.65) {
        // Cut 3B: Extreme kinetic tracking shot locked onto right fist
        _camTargetPos.set(_fistWorld.x + 0.85, _fistWorld.y - 0.06, _fistWorld.z + 0.95);
        _camTargetLook.copy(_fistWorld);
        this.setCameraCut(32, _camTargetPos, _camTargetLook, 38, dt, 24);
      } else if (elapsed < 9.35) {
        // Cut 3C: Intense close-up on Clark's fierce grinning face
        _camTargetPos.set(clarkX + 1.45, 1.38, 0.55);
        _camTargetLook.set(clarkX + 0.15, 1.28, 0);
        this.setCameraCut(33, _camTargetPos, _camTargetLook, 36, dt, 24);
      } else {
        // Cut 3D: Opponent bracing in shock as Clark closes in fast
        _camTargetPos.set(19.9, 1.48, 1.42);
        _camTargetLook.set(17.5, 1.35, 0);
        this.setCameraCut(34, _camTargetPos, _camTargetLook, 44, dt, 18);
      }
      this.addCameraShake(0.08 + p * 0.06, elapsed);
    }

    // =========================================================================
    // CENA 4 — MEGA SOCO (10.0 – 13.0s) — EXTREME LATERAL IMPACT CLIMAX
    // =========================================================================
    else if (elapsed < 13.0) {
      const impactT = 10.95;
      const freezeEnd = 11.42;

      (this.machCone.material as THREE.MeshBasicMaterial).opacity = 0;

      if (elapsed < impactT) {
        // 10.0 – 10.95s: Drastic slow-motion approach of Clark's fist straight into opponent's face!
        const pre = clamp01((elapsed - 10.0) / (impactT - 10.0));
        // Heavy slow-mo deceleration right before contact
        const slowCurve = 1 - Math.pow(1 - pre, 2.4);

        const clarkX = THREE.MathUtils.lerp(15.85, 16.95, slowCurve);
        aRig.root.position.set(clarkX, 0, 0);
        aRig.root.rotation.set(0, Math.PI * 0.5, 0);
        dRig.root.position.set(18.0, 0, 0);
        dRig.root.rotation.set(0, -Math.PI * 0.5, 0);

        setClarkFace(aRig, 'angry');

        // Right arm extending straight forward into a colossal straight punch
        aRig.pelvis.position.set(0, aRig.basePelvisY - 0.14, 0);
        aRig.torso.rotation.set(0.22, THREE.MathUtils.lerp(-0.55, 0.36, slowCurve), 0);
        aRig.head.rotation.set(-0.08, THREE.MathUtils.lerp(0.45, -0.32, slowCurve), 0);
        aRig.rightShoulder.rotation.set(THREE.MathUtils.lerp(0.55, -1.56, slowCurve), 0, -0.05);
        aRig.rightElbow.rotation.set(THREE.MathUtils.lerp(-1.15, -0.04, slowCurve), 0, 0);
        aRig.leftShoulder.rotation.set(0.35, 0, 0.3);
        aRig.leftElbow.rotation.set(-0.95, 0, 0);
        aRig.leftHip.rotation.set(-0.45, 0, 0);
        aRig.leftKnee.rotation.set(0.65, 0, 0);
        aRig.rightHip.rotation.set(0.35, 0, 0);
        aRig.rightKnee.rotation.set(0.45, 0, 0);

        this.poseDefenderBraced(dRig, 1.0);
        dRig.head.scale.copy(this.savedDefenderHeadScale);

        aRig.root.updateMatrixWorld(true);
        aRig.rightHand.getWorldPosition(_fistWorld);
        this.fistSpotlight.position.set(_fistWorld.x, _fistWorld.y + 0.3, _fistWorld.z + 1.0);
        this.fistSpotlight.intensity = 3.8;

        // Extreme lateral close-up framing Clark's fist closing on opponent's face!
        _camTargetPos.set(17.55, 1.54, 1.92 - pre * 0.32);
        _camTargetLook.set(17.68, 1.52, 0);
        this.setCameraCut(41, _camTargetPos, _camTargetLook, 31 - pre * 3, dt, 16);
        this.hudEffects.vignetteAlpha = 0.55 + pre * 0.25;
      } else {
        // EXACT IMPACT AT 10.95s — APPLY 25% MAX HP DAMAGE ONCE!
        if (!this.impactTriggered) {
          this.impactTriggered = true;
          this.callbacks.onImpactApplyDamage();
          soundSynth.playClarkColossusImpact();
          this.hudEffects.flashAlpha = 0.96;

          // Huge multi-directional rock/ground fracture & dust explosion
          (this.impactCrackDisc.material as THREE.MeshBasicMaterial).opacity = 1.0;
          this.impactCrackDisc.scale.set(18.5, 1, 18.5);
          this.spawnRockBurst(18.0, 0.4, 0, 42, 10, 28, 0.7, 2.2, 6.0);
          this.spawnDustBurst(18.0, 1.0, 0, 32, 11.0, 1.7, 2.1, 4.0);
        }

        const sinceImpact = elapsed - impactT;

        if (elapsed < freezeEnd) {
          // 10.95 – 11.42s: HIT-STOP FREEZE + BLACK & WHITE IMPACT FRAME + FACIAL DEFORMATION!
          aRig.root.position.set(17.05, 0, 0);
          dRig.root.position.set(18.02, 0, 0);
          aRig.torso.rotation.set(0.24, 0.42, 0);
          aRig.rightShoulder.rotation.set(-1.58, 0, -0.02);
          aRig.rightElbow.rotation.set(-0.02, 0, 0);

          // Stylized anime facial impact squash/stretch deformation!
          dRig.head.scale.set(
            this.savedDefenderHeadScale.x * 1.28,
            this.savedDefenderHeadScale.y * 0.78,
            this.savedDefenderHeadScale.z * 0.66,
          );
          dRig.head.rotation.set(-0.28, 0.55, -0.32);
          dRig.torso.rotation.set(-0.32, 0.22, 0);

          // Black-and-white impact frame + dense manga impact lines!
          this.hudEffects.bwImpactAlpha = 1.0;
          this.hudEffects.impactLinesAlpha = 1.0;
          this.hudEffects.vignetteAlpha = 0.72;

          // Expanding shockwave beginning to burst out
          const sFrac = clamp01(sinceImpact / 0.47);
          this.shockwaveSphere.scale.setScalar(0.8 + sFrac * 8.5);
          (this.shockwaveSphere.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - sFrac * 0.35);
          this.shockwaveRing1.scale.setScalar(1.2 + sFrac * 12.0);
          (this.shockwaveRing1.material as THREE.MeshBasicMaterial).opacity = 0.82;
          this.shockwaveRing2.scale.setScalar(1.5 + sFrac * 15.0);
          (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = 0.75;

          this.fistSpotlight.position.set(17.7, 1.55, 1.2);
          this.fistSpotlight.intensity = 6.5;

          // Locked extreme lateral close-up with violent micro-shake
          _camTargetPos.set(17.62, 1.54, 1.68);
          _camTargetLook.set(17.75, 1.53, 0);
          this.setCameraCut(42, _camTargetPos, _camTargetLook, 29, dt, 30);
          this.addCameraShake(0.16, elapsed);
        } else {
          // 11.42 – 13.0s: RETURN TO FULL COLOR — COLOSSAL SHOCKWAVE BLASTS OPPONENT AWAY!
          const postP = clamp01((elapsed - freezeEnd) / (13.0 - freezeEnd));

          // Color snaps back cleanly over 0.14s
          this.hudEffects.bwImpactAlpha = 1 - smoothstep(0, 0.14, postP);
          this.hudEffects.impactLinesAlpha = 1 - smoothstep(0, 0.35, postP);
          this.hudEffects.speedLinesAlpha = 0.85;
          this.hudEffects.vignetteAlpha = 0.35;

          // Clark holds powerful follow-through pose
          aRig.root.position.set(17.05, 0, 0);
          aRig.torso.rotation.set(0.28, 0.48, 0);
          aRig.rightShoulder.rotation.set(-1.58, 0, -0.02);
          aRig.rightElbow.rotation.set(-0.02, 0, 0);

          // Defender rockets backward from x = 18 -> 38m, head gradually restores from squash
          const launchX = THREE.MathUtils.lerp(18.02, 38.0, postP * postP);
          const launchY = Math.sin(postP * Math.PI * 0.5) * 3.2;
          dRig.root.position.set(launchX, launchY, 0);
          dRig.pelvis.rotation.x = -0.8 - postP * 2.4;
          dRig.torso.rotation.x = -0.55;
          dRig.leftShoulder.rotation.set(-2.1, 0, 0.9);
          dRig.rightShoulder.rotation.set(-2.1, 0, -0.9);

          const restoreHead = smoothstep(0.15, 0.7, postP);
          dRig.head.scale.lerpVectors(
            _vA.set(
              this.savedDefenderHeadScale.x * 1.28,
              this.savedDefenderHeadScale.y * 0.78,
              this.savedDefenderHeadScale.z * 0.66,
            ),
            this.savedDefenderHeadScale,
            restoreHead,
          );

          // Colossal physical air shockwave expands up to 34m and dissipates
          this.shockwaveSphere.scale.setScalar(9.3 + postP * 26.0);
          (this.shockwaveSphere.material as THREE.MeshBasicMaterial).opacity = (1 - postP) * 0.38;
          this.shockwaveRing1.scale.setScalar(13.2 + postP * 32.0);
          (this.shockwaveRing1.material as THREE.MeshBasicMaterial).opacity = (1 - postP) * 0.65;
          this.shockwaveRing2.scale.setScalar(16.5 + postP * 36.0);
          (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = (1 - postP) * 0.58;

          this.fistSpotlight.intensity = (1 - postP) * 4.5;

          // Pull camera wide from impact as opponent blasts across frame!
          _camTargetPos.set(17.2 + postP * 6.5, 1.8 + postP * 2.4, 3.2 + postP * 7.8);
          _camTargetLook.set(THREE.MathUtils.lerp(18.5, launchX, 0.65), 1.6 + launchY * 0.35, 0);
          this.setCameraCut(43, _camTargetPos, _camTargetLook, 44 + postP * 14, dt, 10);
          this.addCameraShake((1 - postP) * 0.34, elapsed);
        }
      }
    }

    // =========================================================================
    // CENA 5 — ARREMESSO DEVASTADOR (13.0 – 19.0s) — 300 METERS THROUGH ROCKS!
    // =========================================================================
    else if (elapsed < 19.0) {
      this.fistTension.group.visible = false;
      this.fistSpotlight.intensity = 0;
      (this.shockwaveSphere.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.shockwaveRing1.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = 0;
      dRig.head.scale.copy(this.savedDefenderHeadScale);

      // Keep Clark standing calm back at the punch point
      aRig.root.position.set(16.8, 0, 0);

      const flightEnd = 16.8;
      let defX: number;
      let defY: number;

      if (elapsed < flightEnd) {
        // 13.0 – 16.8s: High-velocity 244m aerial launch (38m -> 282m) smashing 5 rock formations!
        const fp = clamp01((elapsed - 13.0) / (flightEnd - 13.0));
        defX = THREE.MathUtils.lerp(38.0, 282.0, fp);
        defY = 3.2 + Math.sin(fp * Math.PI) * 5.2 - fp * fp * 3.1;
        defY = Math.max(0.4, defY);

        dRig.root.position.set(defX, defY, 0);
        dRig.root.rotation.set(0, -Math.PI * 0.5, 0);
        // Wild tumbling spin through the air
        dRig.pelvis.rotation.set(-elapsed * 9.5, 0, Math.sin(elapsed * 7) * 0.55);
        dRig.torso.rotation.set(-0.4, 0, 0);
        dRig.leftShoulder.rotation.set(-2.2, 0, 1.1);
        dRig.rightShoulder.rotation.set(-2.2, 0, -1.1);
        dRig.leftHip.rotation.set(0.45, 0, 0);
        dRig.rightHip.rotation.set(-0.35, 0, 0);

        // Continuous slipstream dust wake behind tumbling opponent
        if (Math.random() < dt * 36) {
          this.spawnDustBurst(defX - 1.5, Math.max(0.4, defY - 0.5), 0, 1, 4.5, 1.35, 1.4, -5.0);
        }

        // Check collision with each of the 5 rock formations (ZERO extra damage!)
        for (const form of this.rockFormations) {
          if (!form.shattered && defX >= form.x - 1.5) {
            form.shattered = true;
            soundSynth.playClarkRockShatter(1.1);
            this.hudEffects.flashAlpha = 0.28;
            this.spawnRockBurst(form.x, 2.2, 0, 24, 9, 26, 0.85, 2.4, 18.0);
            this.spawnDustBurst(form.x, 1.8, 0, 20, 9.5, 2.2, 2.2, 10.0);

            for (let b = 0; b < form.blocks.length; b++) {
              const blk = form.blocks[b];
              const zSign = blk.basePos.z >= 0 ? 1 : -1;
              blk.vel.set(
                18 + b * 4.5,
                6 + (b % 3) * 5.5,
                zSign * (7 + b * 2.6),
              );
              blk.rotVel.set(4 + b * 1.5, -5 + b * 2.1, 3.5);
            }
          }
        }

        this.hudEffects.speedLinesAlpha = 0.72;

        // Alternate dynamically between tight close-up chase and distant panoramic vista!
        if (elapsed < 14.3) {
          // Cut 5A: Tight action camera beside tumbling opponent smashing through Rock #1 & #2
          _camTargetPos.set(defX + 4.2, defY + 0.9, 5.2);
          _camTargetLook.set(defX, defY, 0);
          this.setCameraCut(51, _camTargetPos, _camTargetLook, 52, dt, 22);
          this.addCameraShake(0.14, elapsed);
        } else if (elapsed < 15.6) {
          // Cut 5B: Sweeping distant panoramic camera demonstrating the colossal ~300m scale of destruction!
          _camTargetPos.set(defX - 12.0, 20.5, 44.0);
          _camTargetLook.set(defX - 16.0, 2.8, 0);
          this.setCameraCut(52, _camTargetPos, _camTargetLook, 60, dt, 10);
          this.addCameraShake(0.06, elapsed);
        } else {
          // Cut 5C: Dramatic front-low close chase smashing Rock #5 and dropping toward the rocky floor!
          _camTargetPos.set(defX + 6.5, Math.max(1.2, defY - 0.6), -4.2);
          _camTargetLook.set(defX, defY, 0);
          this.setCameraCut(53, _camTargetPos, _camTargetLook, 54, dt, 20);
          this.addCameraShake(0.16, elapsed);
        }
      } else {
        // 16.8 – 19.0s: GROUND IMPACT & 36-METER CRATER SKID (282m -> 318m = 300m total from punch!)
        const sp = clamp01((elapsed - flightEnd) / (19.0 - flightEnd));
        const decel = 1 - Math.pow(1 - sp, 2.6);

        if (!this.craterSkidSfxPlayed) {
          this.craterSkidSfxPlayed = true;
          soundSynth.playClarkCraterSkid();
          this.hudEffects.flashAlpha = 0.35;
          this.spawnRockBurst(282, 0.4, 0, 26, 7, 18, 0.6, 1.7, 12.0);
          this.spawnDustBurst(282, 0.6, 0, 22, 8.5, 2.0, 2.4, 8.0);
        }

        defX = THREE.MathUtils.lerp(282.0, 318.0, decel);
        defY = sp < 0.16 ? Math.sin((sp / 0.16) * Math.PI) * 0.65 : 0;

        dRig.root.position.set(defX, defY, 0);
        dRig.pelvis.position.set(0, 0.24, 0);
        dRig.pelvis.rotation.set(-Math.PI * 0.5 + 0.1, 0, 0);
        dRig.torso.rotation.set(0.1, 0, 0);
        dRig.leftShoulder.rotation.set(-0.6, 0, 1.0);
        dRig.rightShoulder.rotation.set(-0.6, 0, -1.0);

        // Progressively carve the long deep skid crater trench behind the sliding opponent!
        const trenchLen = Math.max(2.0, defX - 280.0);
        this.skidTrenchMesh.position.set(280.0 + trenchLen * 0.5, 0.05, 0);
        this.skidTrenchMesh.scale.set(trenchLen, 1, 6.2);
        (this.skidTrenchMesh.material as THREE.MeshBasicMaterial).opacity = 0.96;

        // Billowing dust & sliding rock debris along the trench
        if (sp < 0.85 && Math.random() < dt * 44) {
          this.spawnDustBurst(defX - 0.6, 0.35, (Math.random() - 0.5) * 1.4, 2, 5.2, 1.6, 2.0, -3.0);
          if (Math.random() < 0.45) {
            this.spawnRockBurst(defX, 0.2, 0, 2, 4, 11, 0.4, 1.0, 5.0);
          }
        }

        this.hudEffects.speedLinesAlpha = (1 - sp) * 0.48;

        // Track low alongside skid then pull back slightly to showcase the huge carved crater!
        _camTargetPos.set(defX + 4.8 + sp * 6.5, 1.45 + sp * 4.2, 5.6 + sp * 5.0);
        _camTargetLook.set(defX - 3.5 * sp, 0.45, 0);
        this.setCameraCut(54, _camTargetPos, _camTargetLook, 50 + sp * 6, dt, 12);
        this.addCameraShake((1 - sp) * 0.22, elapsed);
      }
    }

    // =========================================================================
    // CENA 6 — SUPERIORIDADE (19.0 – 22.0s) — "Foi só um soco."
    // =========================================================================
    else {
      const p = clamp01((elapsed - 19.0) / 3.0);
      this.fistTension.group.visible = false;
      this.fistSpotlight.intensity = 0;

      // Clark stands calm and triumphant at x = 16.5; behind him (+X) stretches the ruined 300m canyon!
      aRig.root.position.set(16.5, 0, 0);
      // Slight three-quarter hero angle looking back toward camera while the destroyed canyon frames behind him
      aRig.root.rotation.set(0, -Math.PI * 0.38, 0);
      dRig.root.position.set(318.0, 0, 0);

      setClarkFace(aRig, p < 0.35 ? 'confident' : 'charming_smile');

      // Relax right punch hand calmly down to his side
      const relax = smoothstep(0.0, 0.45, p);
      aRig.pelvis.position.set(0, aRig.basePelvisY, 0);
      aRig.pelvis.rotation.set(0, 0, 0);
      aRig.torso.rotation.set(0, THREE.MathUtils.lerp(0.28, -0.14, relax), 0);
      aRig.head.rotation.set(-0.04, 0.16, 0);
      aRig.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.9, 0.08, relax), 0, -0.18);
      aRig.rightElbow.rotation.set(THREE.MathUtils.lerp(-0.4, -0.18, relax), 0, 0);
      aRig.leftHip.rotation.set(0, 0, 0);
      aRig.leftKnee.rotation.set(0, 0, 0);
      aRig.rightHip.rotation.set(0, 0, 0);
      aRig.rightKnee.rotation.set(0, 0, 0);

      // Put sunglasses back on ONLY if they were intact before the superattack!
      if (!this.clarkGlassesBroken && aRig.clarkRig) {
        const putOnLift = smoothstep(0.08, 0.36, p) * (1 - smoothstep(0.42, 0.68, p));
        aRig.leftShoulder.rotation.set(-putOnLift * 1.72, 0, 0.22);
        aRig.leftElbow.rotation.set(-putOnLift * 1.48, 0, 0);

        if (p < 0.36) {
          aRig.clarkRig.headGlassesGroup.visible = false;
          if (this.handGlasses) this.handGlasses.visible = p > 0.05;
        } else {
          aRig.clarkRig.headGlassesGroup.visible = true;
          if (this.handGlasses) this.handGlasses.visible = false;
        }
      } else {
        // Sunglasses were already broken — calm relaxed stance without re-equipping glasses
        aRig.leftShoulder.rotation.set(0.06, 0, 0.2);
        aRig.leftElbow.rotation.set(-0.22, 0, 0);
      }

      // Drifting post-battle dust clouds along the shattered canyon behind Clark
      if (Math.random() < dt * 10) {
        this.spawnDustBurst(28 + Math.random() * 85, 0.8, (Math.random() - 0.5) * 14, 1, 2.2, 2.4, 2.6, 2.0);
      }

      // Camera positioned in front-left of Clark looking past him toward +X so BOTH
      // Clark's confident smile AND the colossal ruined rock canyon behind him fill the frame!
      _camTargetPos.set(14.0 - p * 0.45, 1.42 + p * 0.14, 1.35 - p * 0.2);
      _camTargetLook.set(17.1, 1.52, -0.15);
      this.setCameraCut(61, _camTargetPos, _camTargetLook, 40 - p * 3, dt, 8);
      this.hudEffects.vignetteAlpha = 0.32;
    }

    // Update shattered rock formation blocks ballistics
    this.updateShatteredFormations(dt);
    // Update InstancedMesh rock debris & dust plumes
    this.updateInstancedParticles(dt);
  }

  private activateExclusiveStage(): void {
    this.swappedToExclusiveArena = true;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.envGroup.visible = true;
    this.scene.background = new THREE.Color('#1a0708');
    this.scene.fog = new THREE.FogExp2('#2e0e0c', 0.0028);
    this.camera.far = 980;
    this.camera.updateProjectionMatrix();
  }

  private poseDefenderAlert(dRig: ArticulatedCharacterRig, t: number): void {
    dRig.pelvis.position.set(0, dRig.basePelvisY, 0);
    dRig.pelvis.rotation.set(0, 0, 0);
    dRig.torso.rotation.set(0.12, 0, 0);
    dRig.head.rotation.set(0, Math.sin(t * 2.2) * 0.06, 0);
    dRig.leftShoulder.rotation.set(-0.95, 0, 0.28);
    dRig.leftElbow.rotation.set(-0.85, 0, 0);
    dRig.rightShoulder.rotation.set(-0.95, 0, -0.28);
    dRig.rightElbow.rotation.set(-0.85, 0, 0);
    dRig.leftHip.rotation.set(-0.18, 0, 0);
    dRig.leftKnee.rotation.set(0.32, 0, 0);
    dRig.rightHip.rotation.set(0.18, 0, 0);
    dRig.rightKnee.rotation.set(0.28, 0, 0);
  }

  private poseDefenderBraced(dRig: ArticulatedCharacterRig, intensity: number): void {
    dRig.pelvis.position.set(0, dRig.basePelvisY - 0.14 * intensity, 0);
    dRig.pelvis.rotation.set(0, 0, 0);
    dRig.torso.rotation.set(-0.08 * intensity, 0, 0);
    dRig.head.rotation.set(-0.06 * intensity, 0, 0);
    dRig.leftShoulder.rotation.set(-1.35, 0, 0.45);
    dRig.leftElbow.rotation.set(-1.15, 0, 0);
    dRig.rightShoulder.rotation.set(-1.35, 0, -0.45);
    dRig.rightElbow.rotation.set(-1.15, 0, 0);
    dRig.leftHip.rotation.set(-0.35, 0, 0);
    dRig.leftKnee.rotation.set(0.55, 0, 0);
    dRig.rightHip.rotation.set(0.28, 0, 0);
    dRig.rightKnee.rotation.set(0.42, 0, 0);
  }

  private updateShatteredFormations(dt: number): void {
    for (const form of this.rockFormations) {
      if (!form.shattered) continue;
      for (const blk of form.blocks) {
        blk.vel.y -= 24 * dt;
        blk.mesh.position.addScaledVector(blk.vel, dt);
        blk.mesh.rotation.x += blk.rotVel.x * dt;
        blk.mesh.rotation.y += blk.rotVel.y * dt;
        blk.mesh.rotation.z += blk.rotVel.z * dt;
        if (blk.mesh.position.y < 0.7) {
          blk.mesh.position.y = 0.7;
          blk.vel.y *= -0.26;
          blk.vel.x *= 0.78;
          blk.vel.z *= 0.78;
          blk.rotVel.multiplyScalar(0.8);
        }
      }
    }
  }

  private updateInstancedParticles(dt: number): void {
    // 1. Rock fragments
    for (let i = 0; i < this.rockParticles.length; i++) {
      const p = this.rockParticles[i];
      if (!p.active || p.scale <= 0.01) {
        _scaleVec.set(0, 0, 0);
        _mat4.compose(_vB.set(0, -100, 0), _quat.identity(), _scaleVec);
        this.rockInstanced.setMatrixAt(i, _mat4);
        continue;
      }

      if (!p.hoverMode) {
        p.vel.y -= p.gravity * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.rot.x += p.rotSpeed.x * dt;
        p.rot.y += p.rotSpeed.y * dt;
        p.rot.z += p.rotSpeed.z * dt;
        if (p.pos.y < 0.14) {
          p.pos.y = 0.14;
          p.vel.y *= -0.32;
          p.vel.x *= 0.74;
          p.vel.z *= 0.74;
          p.rotSpeed.multiplyScalar(0.76);
        }
      }

      _quat.setFromEuler(p.rot);
      _scaleVec.setScalar(p.scale);
      _mat4.compose(p.pos, _quat, _scaleVec);
      this.rockInstanced.setMatrixAt(i, _mat4);
    }
    this.rockInstanced.instanceMatrix.needsUpdate = true;

    // 2. Dust plumes
    for (let i = 0; i < this.dustParticles.length; i++) {
      const d = this.dustParticles[i];
      if (!d.active) {
        _scaleVec.set(0, 0, 0);
        _mat4.compose(_vC.set(0, -100, 0), _quat.identity(), _scaleVec);
        this.dustInstanced.setMatrixAt(i, _mat4);
        continue;
      }

      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        _scaleVec.set(0, 0, 0);
        _mat4.compose(_vC.set(0, -100, 0), _quat.identity(), _scaleVec);
        this.dustInstanced.setMatrixAt(i, _mat4);
        continue;
      }

      const frac = d.life / d.maxLife;
      d.pos.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(Math.max(0.1, 1 - dt * 1.6));
      const curScale = (d.scale + d.growRate * frac) * Math.sin(frac * Math.PI);
      _euler.set(frac * 1.4, frac * 2.1, 0);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(Math.max(0.01, curScale));
      _mat4.compose(d.pos, _quat, _scaleVec);
      this.dustInstanced.setMatrixAt(i, _mat4);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    // 1. Restore original battle arena visibility, sky, fog, and camera far plane
    this.callbacks.setOriginalArenaVisible?.(true);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.camera.far = this.savedCameraFar;
    this.camera.updateProjectionMatrix();

    // 2. Restore defender head scale cleanly
    this.defender.head.scale.copy(this.savedDefenderHeadScale);

    // 3. Remove temporary Clark fist tension & hand sunglasses, restore head glasses & face
    this.attacker.rightHand.remove(this.fistTension.group);
    if (this.handGlasses) {
      this.attacker.leftHand.remove(this.handGlasses);
      this.handGlasses.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
      this.handGlasses = null;
    }
    this.fistTension.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material.dispose();
      }
    });

    if (this.attacker.clarkRig) {
      this.attacker.clarkRig.headGlassesGroup.visible = this.savedClarkGlassesVisible;
      this.attacker.clarkRig.headGlassesGroup.position.copy(this.savedClarkGlassesPos);
      this.attacker.clarkRig.headGlassesGroup.rotation.copy(this.savedClarkGlassesRot);
      if (this.savedClarkFaceMap) {
        this.attacker.clarkRig.faceMat.map = this.savedClarkFaceMap;
        this.attacker.clarkRig.faceMat.needsUpdate = true;
      }
    }

    // 4. Remove & dispose all exclusive stage GPU resources
    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
