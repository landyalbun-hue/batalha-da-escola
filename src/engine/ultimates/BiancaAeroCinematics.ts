import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  clamp01,
  computeRigHeight,
  createAtmosphericSkyTexture,
  createCrescentWindBladeGeometry,
  createProceduralRockTextures,
  createSculptedRockGeometry,
  damp,
  ElementalAudioBase,
  ElementalCinematicCallbacks,
  ElementalCinematicHudEffects,
  getElementalQualityBudget,
  hash1,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

class BiancaAeroAudio extends ElementalAudioBase {
  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  public startWindAmbience(): void {
    if (this.windSrc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = this.trackSource(ctx.createBufferSource());
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = 2.6;
    flt.frequency.setValueAtTime(420, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.9);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    this.windSrc = src;
    this.windFilter = flt;
    this.windGain = g;
  }

  public setWindIntensity(level01: number, silence = false): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    const targetG = silence ? 0.0001 : 0.05 + clamp01(level01) * 0.28;
    this.windGain.gain.setTargetAtTime(targetG, now, 0.08);
    this.windFilter.frequency.setTargetAtTime(280 + clamp01(level01) * 1100, now, 0.08);
  }

  public playAirSlash(heavy = false): void {
    this.playNoiseBurst({
      duration: heavy ? 1.4 : 0.35,
      gain: heavy ? 0.45 : 0.22,
      filterType: 'bandpass',
      freqStart: heavy ? 1800 : 2400,
      freqEnd: heavy ? 320 : 750,
      q: 3.2,
      attack: 0.015,
    });
    this.playTone({
      type: 'sine',
      freqStart: heavy ? 680 : 1200,
      freqEnd: heavy ? 120 : 420,
      duration: heavy ? 0.95 : 0.24,
      gain: heavy ? 0.24 : 0.1,
      attack: 0.01,
    });
  }
}

/** Creates an open-ended vertex-deformable spiral tornado funnel mesh (strictly NEVER a plain spinning solid cylinder). */
interface DeformableTornadoShell {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  height: number;
  baseBottomR: number;
  baseTopR: number;
  twistSign: number;
}

function createDeformableTornadoFunnel(
  height: number,
  bottomR: number,
  topR: number,
  radialSegs: number,
  heightSegs: number,
  mat: THREE.Material,
  twistSign: number,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
): DeformableTornadoShell {
  const geo = trackG(new THREE.CylinderGeometry(topR, bottomR, height, radialSegs, heightSegs, true));
  geo.translate(0, height * 0.5, 0);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const basePositions = new Float32Array(posAttr.array.length);
  basePositions.set(posAttr.array as Float32Array);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, basePositions, height, baseBottomR: bottomR, baseTopR: topR, twistSign };
}

function deformTornadoFunnel(shell: DeformableTornadoShell, time: number, intensity: number): void {
  const posAttr = shell.mesh.geometry.attributes.position as THREE.BufferAttribute;
  const base = shell.basePositions;
  const count = posAttr.count;
  for (let i = 0; i < count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    const bz = base[i * 3 + 2];
    const hNorm = clamp01(by / shell.height);
    // Curved organic funnel flare (narrow swirling base -> gracefully flared upper vortex!)
    const flare = 0.55 + Math.pow(hNorm, 1.55) * 1.45;
    const angle = Math.atan2(bz, bx);
    const spiral = Math.sin(angle * 4 + hNorm * 14 - time * 8.5 * shell.twistSign) * (0.14 * intensity);
    const swayX = Math.sin(hNorm * 3.8 - time * 2.2) * (6.5 * hNorm * intensity);
    const swayZ = Math.cos(hNorm * 3.2 - time * 1.9) * (6.5 * hNorm * intensity);
    const rScale = flare * (1 + spiral);
    posAttr.setXYZ(i, bx * rScale + swayX, by, bz * rScale + swayZ);
  }
  posAttr.needsUpdate = true;
}

// ============================================================================
// BIANCA REIS — SUPERATAQUE 1: DANÇA DAS MIL LÂMINAS (22s · 25% Max HP ONCE)
// Exclusive Stage: Vale dos Ventos
// ============================================================================
interface BladeInstance {
  orbitAngle: number;
  orbitRadius: number;
  orbitY: number;
  launchDelay: number;
  startPos: THREE.Vector3;
  scale: number;
}

export class BiancaDancaMilLaminasCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new BiancaAeroAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  private readonly cherryTrees: THREE.Group[] = [];
  private readonly riverMesh: THREE.Mesh;
  private readonly waterfallMesh: THREE.Mesh;
  private readonly windRibbons: THREE.Mesh[] = [];
  private readonly bladesInst: THREE.InstancedMesh;
  private readonly bladeSeeds: BladeInstance[] = [];
  private readonly supremeBladeGroup = new THREE.Group();
  private readonly slashMarkRings: THREE.Mesh[] = [];
  private readonly petalInst: THREE.InstancedMesh;
  private readonly petalSeeds: { pos: THREE.Vector3; speed: number; phase: number; scale: number }[] = [];

  private readonly biancaPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderPos = new THREE.Vector3(34, 0, 0);
  private readonly atkHeight: number;
  private readonly defHeight: number;

  private stormSlashIdx = -1;
  private supremeLaunchPlayed = false;
  private impactApplied = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#e0f2fe',
    chromaticGhostAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: ElementalCinematicCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.callbacks = callbacks;

    this.atkHeight = computeRigHeight(attacker);
    this.defHeight = computeRigHeight(defender);

    this.savedBg = scene.background;
    this.savedFog = scene.fog;
    this.savedCamFar = camera.far;
    this.savedCamFov = camera.fov;

    const budget = getElementalQualityBudget(quality);

    // Swap immediately to exclusive radiant stage: Vale dos Ventos!
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x7cc4f5);
    this.scene.fog = new THREE.FogExp2(0xc4e5fa, 0.0018);
    this.camera.far = Math.max(this.savedCamFar, 1500);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Bright Natural Sunlight, Blue Sky Dome & Sunbeams
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x4d7c3f, 1.45);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.95);
    sun.position.set(110, 180, 90);
    this.envGroup.add(hemi, sun);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#1d6ec2'],
          [0.38, '#4ea6eb'],
          [0.72, '#a7d8f8'],
          [1, '#eff8ff'],
        ],
        '#ffffff',
        0.52,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(850, 28, 18)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // Sunrays piercing through the valley
    const beamMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(this.trackG(new THREE.ConeGeometry(16 + i * 5, 160, 12, 1, true)), beamMat);
      ray.position.set(-20 + i * 32, 68, -28 + (i % 2) * 24);
      ray.rotation.z = -0.35;
      this.envGroup.add(ray);
    }

    // 2. Flower-Dotted Meadow Ground, Lush Green Mountains, River & Waterfall
    const meadowTex = createProceduralRockTextures(
      budget.texMain,
      { base: '#4ea346', vein: '#7bc950', strata: '#3c8c38', crack: '#2f6e2d', moss: '#f9a8d4' },
      20,
      20,
    );
    this.textures.push(meadowTex.map, meadowTex.bumpMap, meadowTex.roughnessMap);
    const meadowMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: meadowTex.map,
        bumpMap: meadowTex.bumpMap,
        bumpScale: 0.25,
        roughness: 0.9,
      }),
    );
    const ground = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(980, 980)), meadowMat);
    ground.rotation.x = -Math.PI / 2;
    this.envGroup.add(ground);

    // Shimmering River & Cascading Cliff Waterfall
    const waterMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        roughness: 0.14,
        metalness: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.riverMesh = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(24, 520)), waterMat);
    this.riverMesh.rotation.x = -Math.PI / 2;
    this.riverMesh.position.set(16, 0.06, -42);
    this.riverMesh.rotation.z = 0.22;
    this.envGroup.add(this.riverMesh);

    this.waterfallMesh = new THREE.Mesh(
      this.trackG(new THREE.PlaneGeometry(18, 125)),
      this.trackM(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78, side: THREE.DoubleSide })),
    );
    this.waterfallMesh.position.set(62, 58, -165);
    this.envGroup.add(this.waterfallMesh);

    // Lush Green Surrounding Mountain Peaks
    const mntMat = this.trackM(new THREE.MeshStandardMaterial({ color: 0x3c7d41, roughness: 0.92 }));
    for (let m = 0; m < 12; m++) {
      const ang = (m / 12) * Math.PI * 2;
      const dist = 240 + hash1(m * 11.3) * 140;
      const h = 85 + hash1(m * 7.1) * 120;
      const peak = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(75, 1, 4100 + m * 19, [1.5, h / 72, 1.4], 0.28)),
        mntMat,
      );
      peak.position.set(Math.cos(ang) * dist, h * 0.4, Math.sin(ang) * dist);
      this.envGroup.add(peak);
    }

    // Blossoming Cherry Trees reacting continuously to Bianca's wind!
    const trunkMat = this.trackM(new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.95 }));
    const blossomMat = this.trackM(
      new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0xf472b6, emissiveIntensity: 0.14, roughness: 0.82 }),
    );
    const trunkGeo = this.trackG(new THREE.CylinderGeometry(0.45, 0.75, 6.5, 8));
    trunkGeo.translate(0, 3.25, 0);
    const canopyGeo = this.trackG(createSculptedRockGeometry(3.8, 1, 4201, [1.25, 0.82, 1.18], 0.22));
    for (let tIdx = 0; tIdx < 16; tIdx++) {
      const side = tIdx % 2 === 0 ? -1 : 1;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      const canopy = new THREE.Mesh(canopyGeo, blossomMat);
      canopy.position.set(0, 7.2, 0);
      tree.add(trunk, canopy);
      tree.position.set(-22 + Math.floor(tIdx / 2) * 16, 0, side * (16 + (tIdx % 3) * 10));
      tree.scale.setScalar(0.85 + hash1(tIdx * 9.3) * 0.6);
      this.envGroup.add(tree);
      this.cherryTrees.push(tree);
    }

    // 3. Translucent Pale-White Atmospheric Wind Ribbons + Hundreds of Crescent Wind Blades!
    const windRibbonMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(1.6 + i * 0.85, 0.08, 8, 42)), windRibbonMat);
      r.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.2 : -0.2);
      this.envGroup.add(r);
      this.windRibbons.push(r);
    }

    const bladeGeo = this.trackG(createCrescentWindBladeGeometry(1.25, 0.36, 18));
    const bladeMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const bladeCount = budget.bladeCount;
    this.bladesInst = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
    for (let i = 0; i < bladeCount; i++) {
      this.bladeSeeds.push({
        orbitAngle: (i / bladeCount) * Math.PI * 2 * 3,
        orbitRadius: 2.2 + (i % 7) * 0.85,
        orbitY: 1.5 + (i % 9) * 0.65,
        launchDelay: (i / bladeCount) * 4.5,
        startPos: new THREE.Vector3(),
        scale: 0.55 + hash1(i * 11.7) * 1.15,
      });
    }
    this.envGroup.add(this.bladesInst);

    // Colossal 30-Meter Compressed-Air Crescent Blade (Scene 4!)
    const bigBladeGeo = this.trackG(createCrescentWindBladeGeometry(15.0, 3.8, 32));
    const bigOuter = new THREE.Mesh(bigBladeGeo, bladeMat);
    const bigCore = new THREE.Mesh(
      this.trackG(createCrescentWindBladeGeometry(14.5, 1.5, 28)),
      this.trackM(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    this.supremeBladeGroup.add(bigOuter, bigCore);
    this.supremeBladeGroup.rotation.x = Math.PI / 2; // horizontal cutting crescent!
    this.supremeBladeGroup.visible = false;
    this.envGroup.add(this.supremeBladeGroup);

    // Stylized Ground Wind-Slash Impact Rings (zero graphic wounds!)
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(this.trackG(new THREE.RingGeometry(1.2, 2.2 + i * 0.8, 24)), windRibbonMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.envGroup.add(ring);
      this.slashMarkRings.push(ring);
    }

    // Floating Cherry Blossoms & Leaves reacting continuously to wind
    const petalCount = Math.max(140, Math.floor(380 * budget.particleScale));
    const petalGeo = this.trackG(new THREE.PlaneGeometry(0.22, 0.14));
    const petalMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xfbcfe8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
    );
    this.petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
    for (let i = 0; i < petalCount; i++) {
      this.petalSeeds.push({
        pos: new THREE.Vector3(-25 + hash1(i * 13.7) * 110, 0.5 + hash1(i * 7.3) * 18, (hash1(i * 19.1) - 0.5) * 65),
        speed: 1.5 + hash1(i * 5.1) * 4.5,
        phase: hash1(i * 17.9) * Math.PI * 2,
        scale: 0.7 + hash1(i * 3.7) * 1.3,
      });
    }
    this.envGroup.add(this.petalInst);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.copy(this.biancaPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startWindAmbience();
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

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let shake = 0;
    let targetFov = 46;
    let windPower = 0.25;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = 0.14;
    this.hudEffects.fadeBlackAlpha = t > 21.25 ? smoothstep(21.25, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.1;

    // Shimmering waterfall & river response
    this.waterfallMesh.scale.x = 0.94 + Math.sin(t * 8) * 0.06;

    // ---------------- SCENE 1: DESPERTAR DOS VENTOS (0 - 4s) ----------------
    if (t < 4.0) {
      const lift = smoothstep(1.2, 3.8, t);
      this.attacker.root.position.set(0, lift * 3.2, 0);
      this.attacker.leftShoulder.rotation.set(-0.35 * lift, 0, 1.35 * lift);
      this.attacker.rightShoulder.rotation.set(-0.35 * lift, 0, -1.35 * lift);
      windPower = 0.35 + lift * 0.35;

      // Translucent wind ribbons spiral gracefully around Bianca
      for (let i = 0; i < this.windRibbons.length; i++) {
        const r = this.windRibbons[i];
        r.visible = true;
        r.position.set(0, this.attacker.root.position.y + 0.5 + i * 0.45, 0);
        r.rotation.z = t * (2.6 + i * 0.7);
        r.scale.setScalar(0.5 + lift * 0.85);
      }

      if (t < 2.1) {
        _camPos.set(1.75, this.attacker.root.position.y + this.atkHeight * 0.88, 0.55);
        _camLook.set(0, this.attacker.root.position.y + this.atkHeight * 0.86, 0);
        targetFov = 34;
      } else {
        const pull = smoothstep(2.1, 4.0, t);
        _camPos.set(3.2 + pull * 3.5, 1.8 + lift * 2.5, 4.2 + pull * 2.5);
        _camLook.set(0, this.attacker.root.position.y + 1.0, 0);
        targetFov = 48;
      }
    }
    // ---------------- SCENE 2: DANÇA AÉREA (4 - 9s) ----------------
    else if (t < 9.0) {
      const p = clamp01((t - 4.0) / 5.0);
      windPower = 0.65;

      // Bianca performs graceful fluid aerial pirouette sculpting crescent blades!
      this.attacker.root.position.set(Math.sin(t * 1.1) * 1.4, 3.4 + Math.sin(t * 2.2) * 0.45, Math.cos(t * 1.1) * 1.4);
      this.attacker.root.rotation.y = Math.PI / 2 + t * 2.2;
      this.attacker.leftShoulder.rotation.set(-0.6 + Math.sin(t * 3.2) * 0.7, 0, 1.25);
      this.attacker.rightShoulder.rotation.set(-0.6 - Math.sin(t * 3.2) * 0.7, 0, -1.25);
      this.attacker.leftHip.rotation.x = 0.25;
      this.attacker.rightHip.rotation.x = -0.35;
      this.attacker.rightKnee.rotation.x = 0.75;

      for (let i = 0; i < this.windRibbons.length; i++) {
        this.windRibbons[i].position.copy(this.attacker.root.position).add(new THREE.Vector3(0, 0.6 + i * 0.4, 0));
        this.windRibbons[i].rotation.z = t * 4.2 + i;
      }

      const ang = t * 0.85;
      _camPos.set(Math.cos(ang) * 9.5, 4.5 + p * 1.8, Math.sin(ang) * 9.5);
      _camLook.copy(this.attacker.root.position).add(new THREE.Vector3(0, 0.9, 0));
      targetFov = 50;
    }
    // ---------------- SCENE 3: TEMPESTADE DE LÂMINAS (9 - 15s) ----------------
    else if (t < 15.0) {
      const p = clamp01((t - 9.0) / 6.0);
      windPower = 0.9;

      // Bianca spins launching hundreds of crescent wind blades from all angles!
      this.attacker.root.position.set(0, 4.2, 0);
      this.attacker.root.rotation.y = Math.PI / 2 + Math.sin(p * Math.PI * 2) * 0.8;
      this.attacker.leftShoulder.rotation.set(-1.35, 0, 0.8);
      this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.8);

      // Opponent raises arms defensively as stylized wind slashes strike around him
      this.defender.leftShoulder.rotation.set(-1.45, 0, 0.35);
      this.defender.rightShoulder.rotation.set(-1.45, 0, -0.35);
      this.defender.leftElbow.rotation.x = -1.55;
      this.defender.rightElbow.rotation.x = -1.55;
      this.defender.torso.rotation.x = 0.25 + Math.sin(t * 20) * 0.08;

      const sIdx = Math.floor(t * 3.5);
      if (sIdx !== this.stormSlashIdx) {
        this.stormSlashIdx = sIdx;
        this.audio.playAirSlash(false);
      }

      for (let i = 0; i < this.slashMarkRings.length; i++) {
        const ring = this.slashMarkRings[i];
        ring.visible = true;
        const rp = ((t * 1.8 + i * 0.25) % 1);
        ring.position.set(this.defenderPos.x + (i - 1.5) * 2.2, 0.15 + i * 0.55, (i % 2 === 0 ? -1 : 1) * 1.8);
        ring.scale.setScalar(0.5 + rp * 2.8);
      }

      // Dynamic tracking shots following crescent blades across the valley onto opponent!
      if (t < 11.4) {
        _camPos.set(16 + p * 8, 5.2, 9.5);
        _camLook.set(this.defenderPos.x - 4, 2.0, 0);
        targetFov = 54;
      } else {
        const orbit = t * 0.95;
        _camPos.set(this.defenderPos.x + Math.cos(orbit) * 8.5, 2.8, Math.sin(orbit) * 8.5);
        _camLook.set(this.defenderPos.x, 1.3, 0);
        targetFov = 52;
      }
      this.hudEffects.speedLinesAlpha = 0.45;
      shake = 0.22;
    }
    // ---------------- SCENE 4: LÂMINA SUPREMA (15 - 19s) ----------------
    else if (t < 19.0) {
      for (const r of this.slashMarkRings) r.visible = false;
      const chargeP = smoothstep(15.0, 16.5, t);
      const slashP = smoothstep(16.5, 18.6, t);
      windPower = 1.0;

      // Bianca gathers all currents between her hands -> sweeps both arms forward launching 30m Crescent Blade!
      this.attacker.root.position.set(0, 4.8, 0);
      this.attacker.root.rotation.y = Math.PI / 2;
      if (t < 16.5) {
        this.attacker.leftShoulder.rotation.set(-1.35, 0, 0.45 * (1 - chargeP));
        this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.45 * (1 - chargeP));
        this.supremeBladeGroup.visible = true;
        this.supremeBladeGroup.position.set(2.5, 5.0, 0);
        this.supremeBladeGroup.scale.setScalar(0.15 + chargeP * 0.85);
      } else {
        if (!this.supremeLaunchPlayed) {
          this.supremeLaunchPlayed = true;
          this.audio.playAirSlash(true);
          this.hudEffects.flashAlpha = 0.55;
        }
        this.attacker.leftShoulder.rotation.set(-1.55, 0, 0.65);
        this.attacker.rightShoulder.rotation.set(-1.55, 0, -0.65);
        const bx = THREE.MathUtils.lerp(2.5, 115, slashP);
        this.supremeBladeGroup.visible = true;
        this.supremeBladeGroup.position.set(bx, 3.6, 0);
        this.supremeBladeGroup.scale.setScalar(1.0 + slashP * 0.45);
        this.hudEffects.speedLinesAlpha = 0.85 * (1 - slashP * 0.4);

        // Blade hits defender at t = 17.2s -> launches defender far down the valley + applies 25% Max HP ONCE!
        if (bx >= this.defenderPos.x - 4) {
          if (!this.impactApplied) {
            this.impactApplied = true;
            this.hudEffects.flashAlpha = 0.88;
            this.audio.playSeismicBoom(0.95);
            this.callbacks.onImpactApplyDamage();
          }
          const kb = clamp01((bx - this.defenderPos.x) / 60);
          this.defender.root.position.set(this.defenderPos.x + kb * 65, Math.sin(Math.min(1, kb * 1.8) * Math.PI) * 5.2, 0);
          this.defender.pelvis.rotation.x = -1.3;
          shake = 0.95 * (1 - kb);
        }
      }

      if (t < 16.5) {
        const ang = -0.6 + chargeP * 1.9;
        _camPos.set(Math.cos(ang) * 12, 6.2, Math.sin(ang) * 12);
        _camLook.set(2.0, 4.8, 0);
        targetFov = 54;
      } else {
        const bx = this.supremeBladeGroup.position.x;
        _camPos.set(Math.min(72, bx - 14), 10.5, 28);
        _camLook.set(bx + 6, 3.5, 0);
        targetFov = 60;
      }
    }
    // ---------------- SCENE 5: CALMARIA (19 - 22s) ----------------
    else {
      const p = clamp01((t - 19.0) / 3.0);
      this.supremeBladeGroup.visible = false;
      for (const r of this.windRibbons) r.visible = false;
      windPower = 0.14;

      // Bianca descends softly to the flower-dotted meadow with a serene smile
      const descend = smoothstep(19.0, 20.5, t);
      this.attacker.root.position.set(0, 4.8 * (1 - descend), 0);
      this.attacker.root.rotation.y = Math.PI / 2;
      this.attacker.leftShoulder.rotation.set(damp(this.attacker.leftShoulder.rotation.x, 0.05, 6, dt), 0, 0.16);
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, 0.05, 6, dt), 0, -0.16);
      this.attacker.leftHip.rotation.x = 0;
      this.attacker.rightHip.rotation.x = 0;
      this.attacker.rightKnee.rotation.x = 0;

      _camPos.set(1.95 - p * 0.45, this.attacker.root.position.y + this.atkHeight * 0.87, 0.72 - p * 0.25);
      _camLook.set(0, this.attacker.root.position.y + this.atkHeight * 0.86, 0);
      targetFov = 34;
    }

    this.audio.setWindIntensity(windPower);

    // Bend cherry trees organically with wind intensity!
    for (let i = 0; i < this.cherryTrees.length; i++) {
      this.cherryTrees[i].rotation.z = -(windPower * 0.34 + Math.sin(t * 4.5 + i) * 0.06 * windPower);
    }

    // Update Orbiting & Launching Crescent Wind Blades (Scenes 2..3)
    const showBlades = t >= 4.2 && t < 15.8;
    for (let i = 0; i < this.bladeSeeds.length; i++) {
      const bs = this.bladeSeeds[i];
      if (!showBlades) {
        _mat4.makeTranslation(0, -200, 0);
      } else if (t < 9.0) {
        const reveal = smoothstep(4.2, 7.6, t);
        const a = bs.orbitAngle + t * 2.8;
        _pos.set(
          this.attacker.root.position.x + Math.cos(a) * bs.orbitRadius,
          this.attacker.root.position.y + bs.orbitY - 2.0,
          Math.sin(a) * bs.orbitRadius,
        );
        bs.startPos.copy(_pos);
        _euler.set(Math.PI / 2, a, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(bs.scale * reveal);
        _mat4.compose(_pos, _quat, _scale);
      } else {
        const lt = clamp01((t - 9.0 - bs.launchDelay) / 1.15);
        if (lt <= 0 || lt >= 1) {
          _mat4.makeTranslation(0, -200, 0);
        } else {
          _pos.lerpVectors(
            bs.startPos,
            new THREE.Vector3(this.defenderPos.x + (hash1(i * 3.3) - 0.5) * 4, 1.2 + (i % 5) * 0.4, (hash1(i * 7.7) - 0.5) * 4),
            lt,
          );
          _euler.set(Math.PI / 2, lt * 12 + i, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(bs.scale);
          _mat4.compose(_pos, _quat, _scale);
        }
      }
      this.bladesInst.setMatrixAt(i, _mat4);
    }
    this.bladesInst.instanceMatrix.needsUpdate = true;

    // Update Floating Pink Cherry Petals responding continuously to wind!
    for (let i = 0; i < this.petalSeeds.length; i++) {
      const ps = this.petalSeeds[i];
      ps.pos.x += (1.2 + windPower * 16) * dt * (ps.speed * 0.3);
      ps.pos.y += Math.sin(t * 2.4 + ps.phase) * dt * 1.4;
      if (ps.pos.x > 85) ps.pos.x = -25;
      _euler.set(t * 2.5 + ps.phase, t * 1.9, ps.phase);
      _quat.setFromEuler(_euler);
      _scale.setScalar(ps.scale);
      _mat4.compose(ps.pos, _quat, _scale);
      this.petalInst.setMatrixAt(i, _mat4);
    }
    this.petalInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  public dispose(): void {
    this.audio.dispose();
    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.scene.background = this.savedBg;
    this.scene.fog = this.savedFog;
    this.camera.far = this.savedCamFar;
    this.camera.fov = this.savedCamFov;
    this.camera.updateProjectionMatrix();
    this.callbacks.setOriginalArenaVisible?.(true);
  }
}

// ============================================================================
// BIANCA REIS — SUPERATAQUE 2: IMPERATRIZ DOS FURACÕES (22s · 35% Max HP ONCE)
// Exclusive Stage: Arquipélago da Tempestade
// ============================================================================
export class BiancaImperatrizFuracoesCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new BiancaAeroAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  // Dynamic Animated Ocean & Archipelago
  private readonly oceanMesh: THREE.Mesh;
  private readonly oceanBasePos: Float32Array;
  private readonly stormCloudDeck = new THREE.Group();
  private readonly sunbeamShafts: THREE.Mesh[] = [];

  // 4 Deformable 300m Funnel Tornadoes + Merged Colossal Super-Hurricane!
  private readonly tornadoGroups: THREE.Group[] = [];
  private readonly tornadoShells: DeformableTornadoShell[] = [];
  private readonly downburstColumn: THREE.Mesh;
  private readonly machRings: THREE.Mesh[] = [];
  private readonly impactShockRing: THREE.Mesh;
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly debrisSeeds: { angle: number; radius: number; y: number; speed: number; scale: number }[] = [];

  private readonly defenderBase = new THREE.Vector3(48, 2.2, 0);
  private readonly atkHeight: number;
  private readonly defHeight: number;

  private tornadoesPlayed = false;
  private mergePlayed = false;
  private updraftPlayed = false;
  private silenceEntered = false;
  private downburstPlayed = false;
  private impactTriggered = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#bae6fd',
    chromaticGhostAlpha: 0,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: ElementalCinematicCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.callbacks = callbacks;

    this.atkHeight = computeRigHeight(attacker);
    this.defHeight = computeRigHeight(defender);

    this.savedBg = scene.background;
    this.savedFog = scene.fog;
    this.savedCamFar = camera.far;
    this.savedCamFov = camera.fov;

    const budget = getElementalQualityBudget(quality);

    // Swap immediately to exclusive maritime stage: Arquipélago da Tempestade
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x1f3a52);
    this.scene.fog = new THREE.FogExp2(0x284359, 0.00095);
    this.camera.far = Math.max(this.savedCamFar, 2800);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Dramatic Storm-to-Radiant Sky Dome & Maritime Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x16324a, 1.3);
    const sun = new THREE.DirectionalLight(0xfff7ed, 1.85);
    sun.position.set(160, 320, 120);
    this.envGroup.add(hemi, sun);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#0c4a8a'], // brilliant azure sky above the storm!
          [0.32, '#2d7dc4'],
          [0.58, '#4e6f8c'],
          [0.82, '#243a4f'],
          [1, '#102030'],
        ],
        '#e2e8f0',
        0.38,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(1650, 28, 18)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // 2. Animated Vertex-Wave Ocean + Mountainous Archipelago Islands
    const oceanGeo = this.trackG(new THREE.PlaneGeometry(2200, 2200, 36, 36));
    oceanGeo.rotateX(-Math.PI / 2);
    const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
    this.oceanBasePos = new Float32Array(oPos.array.length);
    this.oceanBasePos.set(oPos.array as Float32Array);

    const oceanMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x0e4d72,
        emissive: 0x082f49,
        emissiveIntensity: 0.28,
        roughness: 0.18,
        metalness: 0.55,
      }),
    );
    this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.envGroup.add(this.oceanMesh);

    const islandTex = createProceduralRockTextures(
      budget.texSub,
      { base: '#4a5560', vein: '#64748b', strata: '#334155', crack: '#1e293b', moss: '#3f7c3c' },
      6,
      6,
    );
    this.textures.push(islandTex.map, islandTex.bumpMap, islandTex.roughnessMap);
    const islandMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: islandTex.map,
        bumpMap: islandTex.bumpMap,
        bumpScale: 0.65,
        roughness: 0.88,
      }),
    );

    // Central Battle Island Plateau (Bianca at x = 0, Defender at x = 48)
    const centralIsland = new THREE.Mesh(
      this.trackG(createSculptedRockGeometry(68, 2, 5101, [1.5, 0.18, 1.15], 0.18)),
      islandMat,
    );
    centralIsland.position.set(24, -4.5, 0);
    this.envGroup.add(centralIsland);

    // Surrounding Mountainous Archipelago Islands with Cliff Waterfalls
    const wfMat = this.trackM(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.35;
      const dist = 240 + hash1(i * 11.7) * 280;
      const h = 75 + hash1(i * 19.3) * 140;
      const isl = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(82, 1, 5200 + i * 29, [1.5, h / 78, 1.3], 0.34)),
        islandMat,
      );
      isl.position.set(Math.cos(ang) * dist, h * 0.25, Math.sin(ang) * dist);
      this.envGroup.add(isl);

      if (i % 3 === 0) {
        const wf = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(10, h * 0.65)), wfMat);
        wf.position.set(Math.cos(ang) * (dist - 50), h * 0.3, Math.sin(ang) * (dist - 50));
        wf.lookAt(24, h * 0.3, 0);
        this.envGroup.add(wf);
      }
    }

    // 3. Layered Storm Cloud Deck (y = 175..235m — pierced in Scene 4!) + Finale Sunbeams
    const cloudMat = this.trackM(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 1, transparent: true, opacity: 0.78 }),
    );
    this.stormCloudDeck.position.set(this.defenderBase.x, 205, 0);
    for (let c = 0; c < 28; c++) {
      const a = (c / 28) * Math.PI * 2;
      const r = 45 + (c % 5) * 44;
      const cl = new THREE.Mesh(this.trackG(new THREE.DodecahedronGeometry(36 + (c % 3) * 14, 1)), cloudMat);
      cl.scale.set(2.2, 0.45, 1.6);
      cl.position.set(Math.cos(a) * r, (c % 3 - 1) * 18, Math.sin(a) * r);
      this.stormCloudDeck.add(cl);
    }
    this.envGroup.add(this.stormCloudDeck);

    const sunbeamMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 4; i++) {
      const sb = new THREE.Mesh(this.trackG(new THREE.ConeGeometry(28 + i * 10, 260, 14, 1, true)), sunbeamMat);
      sb.position.set(this.defenderBase.x + (i - 1.5) * 28, 120, (i % 2 === 0 ? -1 : 1) * 18);
      sb.rotation.z = -0.22;
      sb.visible = false;
      this.envGroup.add(sb);
      this.sunbeamShafts.push(sb);
    }

    // 4. Four 300-Meter Deformable Multi-Shell Funnel Tornadoes (strictly NO plain cylinders!)
    const outerWindMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const innerWindMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const shellsPerTornado = Math.min(3, Math.max(2, budget.tornadoShells - 1));
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const tg = new THREE.Group();
      for (let s = 0; s < shellsPerTornado; s++) {
        const sh = createDeformableTornadoFunnel(
          300,
          7 + s * 4.5,
          36 + s * 16,
          18,
          16,
          s === 0 ? innerWindMat : outerWindMat,
          s % 2 === 0 ? 1 : -1,
          (g) => this.trackG(g),
        );
        tg.add(sh.mesh);
        this.tornadoShells.push(sh);
      }
      tg.visible = false;
      this.envGroup.add(tg);
      this.tornadoGroups.push(tg);
    }

    // 5. Colossal Downward Compressed-Air Column + Atmospheric Mach Pressure Rings + Impact Shockwave
    this.downburstColumn = new THREE.Mesh(
      this.trackG(new THREE.CylinderGeometry(14, 24, 340, 20, 1, true)),
      innerWindMat,
    );
    this.downburstColumn.position.set(this.defenderBase.x, 170, 0);
    this.downburstColumn.visible = false;
    this.envGroup.add(this.downburstColumn);

    const ringMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(12 + i * 6, 1.1, 10, 42)), ringMat);
      r.rotation.x = Math.PI / 2;
      r.visible = false;
      this.envGroup.add(r);
      this.machRings.push(r);
    }

    this.impactShockRing = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(10, 2.2, 10, 48)), ringMat);
    this.impactShockRing.rotation.x = Math.PI / 2;
    this.impactShockRing.position.set(this.defenderBase.x, 2.5, 0);
    this.impactShockRing.visible = false;
    this.envGroup.add(this.impactShockRing);

    // Orbiting Rocks, Leaves & Ocean Spray Debris inside the Hurricane
    const debrisCount = Math.min(360, budget.debrisCount);
    const debrisGeo = this.trackG(createSculptedRockGeometry(0.95, 1, 5601, [1.3, 0.85, 1.1], 0.35));
    this.debrisInst = new THREE.InstancedMesh(debrisGeo, islandMat, debrisCount);
    for (let i = 0; i < debrisCount; i++) {
      this.debrisSeeds.push({
        angle: hash1(i * 19.3) * Math.PI * 2,
        radius: 14 + hash1(i * 7.1) * 75,
        y: 3 + hash1(i * 11.7) * 190,
        speed: 1.4 + hash1(i * 5.9) * 3.2,
        scale: 0.5 + hash1(i * 13.3) * 2.2,
      });
    }
    this.envGroup.add(this.debrisInst);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.set(0, 2.2, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderBase);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startWindAmbience();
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

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let shake = 0;
    let targetFov = 54;
    let windPower = 0.45;
    let silentSky = false;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.3);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = 0.2;
    this.hudEffects.fadeBlackAlpha = t > 21.25 ? smoothstep(21.25, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.12;

    // Animate surging ocean waves proportionally to storm intensity!
    const waveAmp = t >= 4.0 && t < 19.8 ? 4.8 : 1.6;
    const oPos = this.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i++) {
      const bx = this.oceanBasePos[i * 3];
      const bz = this.oceanBasePos[i * 3 + 2];
      const wy = Math.sin(bx * 0.025 + t * 2.4) * Math.cos(bz * 0.025 + t * 1.9) * waveAmp;
      oPos.setY(i, wy);
    }
    oPos.needsUpdate = true;

    // Spin volumetric storm cloud deck
    this.stormCloudDeck.rotation.y = t * 0.55;

    // ---------------- SCENE 1: ASCENSÃO DA IMPERATRIZ (0 - 4s) ----------------
    if (t < 4.0) {
      const ascend = smoothstep(0.6, 3.8, t);
      this.attacker.root.position.set(0, 2.2 + ascend * 26, 0);
      this.attacker.leftShoulder.rotation.set(-0.35, 0, 1.35 * ascend);
      this.attacker.rightShoulder.rotation.set(-0.35, 0, -1.35 * ascend);
      windPower = 0.35 + ascend * 0.45;

      _camPos.set(6.5 + ascend * 6, 4 + ascend * 24, 8.5 + ascend * 4);
      _camLook.set(0, 2.2 + ascend * 26 + 1.2, 0);
      targetFov = 48 + ascend * 10;
    }
    // ---------------- SCENE 2: OS QUATRO TORNADOS (4 - 9s) ----------------
    else if (t < 9.0) {
      const p = clamp01((t - 4.0) / 5.0);
      windPower = 0.88;
      if (!this.tornadoesPlayed) {
        this.tornadoesPlayed = true;
        this.audio.playWindGust(4.8, 0.42, 720);
      }

      // 4 colossal 300m deformable funnel tornadoes spawn at 4 cardinal points and spiral inward!
      const orbitR = THREE.MathUtils.lerp(105, 32, p);
      for (let i = 0; i < 4; i++) {
        const tg = this.tornadoGroups[i];
        tg.visible = true;
        const a = (i / 4) * Math.PI * 2 + p * 1.65;
        tg.position.set(this.defenderBase.x + Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR);
        tg.scale.set(0.35 + Math.min(1, p * 2.2) * 0.65, 0.25 + Math.min(1, p * 2.2) * 0.75, 0.35 + Math.min(1, p * 2.2) * 0.65);
        tg.rotation.y = t * 2.8;
      }
      for (const sh of this.tornadoShells) deformTornadoFunnel(sh, t, 1.0);

      this.attacker.root.position.set(0, 28 + Math.sin(t * 2) * 0.8, 0);
      _camPos.set(this.defenderBase.x - 135 + p * 25, 45 + p * 35, 135 - p * 25);
      _camLook.set(this.defenderBase.x, 75, 0);
      targetFov = 62;
      shake = 0.28;
    }
    // ---------------- SCENE 3: FORMAÇÃO DO FURACÃO COLOSSAL (9 - 13s) ----------------
    else if (t < 13.0) {
      const p = clamp01((t - 9.0) / 4.0);
      windPower = 1.0;
      if (!this.mergePlayed) {
        this.mergePlayed = true;
        this.audio.playWindGust(4.0, 0.52, 860);
        this.audio.playSeismicBoom(0.85);
      }

      // Bianca joins hands -> 4 tornadoes converge into ONE Colossal Hurricane Super-Vortex!
      this.attacker.leftShoulder.rotation.set(-1.35, 0, 0.25);
      this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.25);
      this.attacker.root.position.set(this.defenderBase.x, 82, 0);

      const mergeR = (1 - smoothstep(9.0, 10.6, t)) * 32;
      for (let i = 0; i < 4; i++) {
        const tg = this.tornadoGroups[i];
        tg.visible = true;
        const a = (i / 4) * Math.PI * 2 + t * 1.4;
        tg.position.set(this.defenderBase.x + Math.cos(a) * mergeR, 0, Math.sin(a) * mergeR);
        tg.scale.set(1.25 + p * 0.45, 1.05, 1.25 + p * 0.45);
        tg.rotation.y = t * 3.6;
      }
      for (const sh of this.tornadoShells) deformTornadoFunnel(sh, t, 1.25);

      // Opponent pulled swirling into the eye of the colossal hurricane!
      const pullA = t * 4.8;
      this.defender.root.position.set(
        this.defenderBase.x + Math.cos(pullA) * (12 * (1 - p * 0.7)),
        2.2 + p * 28,
        Math.sin(pullA) * (12 * (1 - p * 0.7)),
      );
      this.defender.pelvis.rotation.x = -0.5;

      // Rapidly climbing helicopter shot revealing the immense hurricane spiral & ocean swells!
      _camPos.set(this.defenderBase.x - 160, 40 + p * 145, 155);
      _camLook.set(this.defenderBase.x, 85 + p * 55, 0);
      targetFov = 66;
      shake = 0.36;
    }
    // ---------------- SCENE 4: ARREMESSO ACIMA DAS NUVENS (13 - 16s) ----------------
    else if (t < 16.0) {
      const p = clamp01((t - 13.0) / 3.0);
      if (!this.updraftPlayed) {
        this.updraftPlayed = true;
        this.audio.playAirSlash(true);
      }

      // Bianca raises one hand violently -> updraft launches opponent above the storm cloud deck (y = 265m!)
      const riseP = smoothstep(13.0, 14.8, t);
      const defY = THREE.MathUtils.lerp(30, 265, 1 - Math.pow(1 - riseP, 2.4));
      this.defender.root.position.set(this.defenderBase.x, defY, 0);
      this.defender.pelvis.rotation.x = -0.65 * (1 - smoothstep(14.6, 15.6, t));

      // Above the clouds (t >= 14.8s): serene blue sky & sudden brief tranquil silence!
      if (t >= 14.8) {
        if (!this.silenceEntered) {
          this.silenceEntered = true;
          this.audio.setWindIntensity(0, true);
        }
        silentSky = true;
        // Bianca appears floating gracefully above the suspended opponent!
        this.attacker.root.position.set(this.defenderBase.x - 1.5, 276, 0);
        this.attacker.leftShoulder.rotation.set(-0.25, 0, 0.85);
        this.attacker.rightShoulder.rotation.set(-0.25, 0, -0.85);
        _camPos.set(this.defenderBase.x + 12, 268, 12);
        _camLook.set(this.defenderBase.x, 271, 0);
        targetFov = 46;
      } else {
        this.attacker.root.position.set(this.defenderBase.x, 82, 0);
        this.attacker.rightShoulder.rotation.set(-2.95, 0, 0);
        _camPos.set(this.defenderBase.x + 18, defY - 6, 18);
        _camLook.set(this.defenderBase.x, defY + 2, 0);
        targetFov = 60;
        this.hudEffects.speedLinesAlpha = 0.8;
      }
      for (const sh of this.tornadoShells) deformTornadoFunnel(sh, t, 1.0);
    }
    // ---------------- SCENE 5: PRESSÃO ATMOSFÉRICA SUPREMA (16 - 20s) ----------------
    else if (t < 20.0) {
      const chargeP = smoothstep(16.0, 16.8, t);
      const slamP = smoothstep(16.8, 18.25, t);
      const post = smoothstep(18.25, 20.0, t);
      windPower = 1.0;

      // Bianca extends open palm downward concentrating colossal compressed-air column!
      this.attacker.root.position.set(this.defenderBase.x - 1.5, 276, 0);
      this.attacker.rightShoulder.rotation.set(-0.35, 0, -0.15);
      this.attacker.rightElbow.rotation.x = -0.15;

      if (t >= 16.75 && !this.downburstPlayed) {
        this.downburstPlayed = true;
        this.audio.playAirSlash(true);
        this.audio.playWindGust(3.0, 0.58, 1200);
        this.hudEffects.flashAlpha = 0.55;
      }

      // Colossal downward wind column & concentric Mach pressure rings blast opponent back through the clouds!
      this.downburstColumn.visible = t >= 16.7 && post < 0.85;
      const defY = THREE.MathUtils.lerp(265, 2.2, slamP * slamP);
      this.defender.root.position.set(this.defenderBase.x, defY, 0);
      this.defender.pelvis.rotation.x = -1.4;

      for (let i = 0; i < this.machRings.length; i++) {
        const r = this.machRings[i];
        r.visible = t >= 16.5 && post < 0.85;
        r.position.set(this.defenderBase.x, Math.max(4, defY + i * 28), 0);
        r.scale.setScalar(0.85 + chargeP * 0.4 + post * 2.5);
      }

      // Catastrophic island & ocean impact at t = 18.25s -> 35% Max HP ONCE!
      if (t >= 18.25 && !this.impactTriggered) {
        this.impactTriggered = true;
        this.audio.playSeismicBoom(1.6);
        this.hudEffects.flashAlpha = 0.96;
        this.impactShockRing.visible = true;
        this.callbacks.onImpactApplyDamage();
      }

      if (t >= 18.25) {
        this.impactShockRing.scale.setScalar(1 + post * 24);
        // Storm clouds disperse outward on catastrophic impact!
        this.stormCloudDeck.scale.setScalar(1 + post * 1.4);
        shake = Math.max(0.3, (1 - post) * 1.9);
        this.hudEffects.speedLinesAlpha = (1 - post) * 0.88;
      } else {
        this.hudEffects.speedLinesAlpha = slamP * 0.85;
        shake = 0.25 + slamP * 0.45;
      }

      // Camera rides downward with opponent plunging through the cloud deck -> wide ocean shockwave!
      if (t < 18.2) {
        _camPos.set(this.defenderBase.x + 22, Math.max(12, defY + 14), 26);
        _camLook.set(this.defenderBase.x, defY, 0);
        targetFov = 64;
      } else {
        _camPos.set(this.defenderBase.x - 135 - post * 35, 58 + post * 35, 135);
        _camLook.set(this.defenderBase.x, 18, 0);
        targetFov = 62;
      }
    }
    // ---------------- SCENE 6: O OLHO DA TEMPESTADE (20 - 22s) ----------------
    else {
      const p = clamp01((t - 20.0) / 2.0);
      this.downburstColumn.visible = false;
      this.impactShockRing.visible = false;
      for (const r of this.machRings) r.visible = false;
      for (const tg of this.tornadoGroups) tg.visible = false;
      for (const sb of this.sunbeamShafts) sb.visible = true;
      windPower = 0.16;

      // Bianca floats serenely in breaking golden sunlight closing eyes with a peaceful smile
      this.attacker.root.position.set(this.defenderBase.x - 18, 36, 0);
      this.attacker.root.rotation.y = Math.PI / 2;
      this.attacker.leftShoulder.rotation.set(-0.12, 0, 0.35);
      this.attacker.rightShoulder.rotation.set(-0.12, 0, -0.35);

      _camPos.set(this.attacker.root.position.x + 2.0 - p * 0.45, this.attacker.root.position.y + this.atkHeight * 0.87, 0.72 - p * 0.25);
      _camLook.set(this.attacker.root.position.x, this.attacker.root.position.y + this.atkHeight * 0.86, 0);
      targetFov = 34;
    }

    if (!silentSky) this.audio.setWindIntensity(windPower, false);

    // Update Orbiting Hurricane Debris (rocks, spray & leaves swirling inside funnel)
    const showDebris = t >= 4.2 && t < 19.8;
    for (let i = 0; i < this.debrisSeeds.length; i++) {
      const ds = this.debrisSeeds[i];
      if (!showDebris) {
        _mat4.makeTranslation(0, -300, 0);
      } else {
        const a = ds.angle + t * ds.speed;
        const r = ds.radius * (t >= 9.0 ? 0.65 : 1.0);
        _pos.set(this.defenderBase.x + Math.cos(a) * r, (ds.y + t * 18) % 210, Math.sin(a) * r);
        _euler.set(t * 3 + i, t * 2.2, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(ds.scale);
        _mat4.compose(_pos, _quat, _scale);
      }
      this.debrisInst.setMatrixAt(i, _mat4);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  public dispose(): void {
    this.audio.dispose();
    this.scene.remove(this.envGroup);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.scene.background = this.savedBg;
    this.scene.fog = this.savedFog;
    this.camera.far = this.savedCamFar;
    this.camera.fov = this.savedCamFov;
    this.camera.updateProjectionMatrix();
    this.callbacks.setOriginalArenaVisible?.(true);
  }
}
