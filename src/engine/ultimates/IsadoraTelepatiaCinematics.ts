import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  clamp01,
  computeRigHeight,
  createAtmosphericSkyTexture,
  damp,
  ElementalAudioBase,
  ElementalCinematicCallbacks,
  ElementalCinematicHudEffects,
  extractRigPaletteColors,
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

class IsadoraPsychicAudio extends ElementalAudioBase {
  private droneA: OscillatorNode | null = null;
  private droneB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  public startPsychicAmbience(): void {
    if (this.droneA || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 1.1);
    g.connect(this.masterGain);

    // Binaural ethereal psychic chord (216 Hz & 221 Hz gentle beating)
    const oA = this.trackSource(ctx.createOscillator());
    const oB = this.trackSource(ctx.createOscillator());
    oA.type = 'sine';
    oB.type = 'sine';
    oA.frequency.setValueAtTime(216, now);
    oB.frequency.setValueAtTime(221, now);
    oA.connect(g);
    oB.connect(g);
    oA.start(now);
    oB.start(now);

    this.droneA = oA;
    this.droneB = oB;
    this.droneGain = g;
  }

  public setSilenceMode(silent: boolean): void {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(silent ? 0.0001 : 0.16, now, 0.04);
  }

  public playHeartbeat(): void {
    this.playTone({ type: 'sine', freqStart: 68, freqEnd: 36, duration: 0.22, gain: 0.36, attack: 0.01 });
    const id = window.setTimeout(() => {
      if (!this.disposed) {
        this.playTone({ type: 'sine', freqStart: 58, freqEnd: 32, duration: 0.25, gain: 0.26, attack: 0.01 });
      }
    }, 180);
    this.timers.push(id);
  }

  public playWhisperOverload(): void {
    for (let i = 0; i < 4; i++) {
      this.playNoiseBurst({
        duration: 0.9 + i * 0.25,
        gain: 0.14,
        filterType: 'bandpass',
        freqStart: 620 + i * 380,
        freqEnd: 1400 + i * 260,
        q: 6.5,
        attack: 0.15,
      });
    }
  }

  public playFingerSnap(): void {
    this.playTone({ type: 'triangle', freqStart: 2200, freqEnd: 640, duration: 0.075, gain: 0.45, attack: 0.003 });
    this.playNoiseBurst({
      duration: 0.06,
      gain: 0.48,
      filterType: 'highpass',
      freqStart: 2600,
      q: 1.4,
      attack: 0.002,
    });
  }
}

/** Generates a procedural dynamic memory-mirror CanvasTexture depicting the opponent's own silhouette & palette (no other characters!). */
function createOpponentMemoryMirrorTexture(
  size: number,
  palette: { primary: string; secondary: string; skin: string },
  variant: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * 1.45);
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // Iridescent psychic silver-violet mirror backing
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1e1033');
  bg.addColorStop(0.5, '#3b1c63');
  bg.addColorStop(1, '#130824');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle concentric psychic ripples inside glass
  ctx.strokeStyle = 'rgba(233, 213, 255, 0.28)';
  ctx.lineWidth = Math.max(1.5, w / 90);
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44, r * w * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stylized moving memory silhouette of the real opponent (tinted with opponent's own extracted palette!)
  const poseShift = (variant % 3 - 1) * w * 0.09;
  const armRaise = variant % 2 === 0 ? -h * 0.07 : h * 0.04;

  // Aura glow around reflection
  const aura = ctx.createRadialGradient(w * 0.5 + poseShift, h * 0.48, w * 0.06, w * 0.5 + poseShift, h * 0.48, w * 0.42);
  aura.addColorStop(0, `${palette.primary}99`);
  aura.addColorStop(0.65, `${palette.secondary}33`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  // Head silhouette
  ctx.fillStyle = palette.skin;
  ctx.globalAlpha = 0.82;
  ctx.beginPath();
  ctx.arc(w * 0.5 + poseShift, h * 0.29, w * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Torso & shoulders using opponent's primary uniform/outfit color
  ctx.fillStyle = palette.primary;
  ctx.beginPath();
  ctx.moveTo(w * 0.34 + poseShift, h * 0.43);
  ctx.lineTo(w * 0.66 + poseShift, h * 0.43);
  ctx.lineTo(w * 0.61 + poseShift, h * 0.72);
  ctx.lineTo(w * 0.39 + poseShift, h * 0.72);
  ctx.closePath();
  ctx.fill();

  // Arms in memory pose (clinging head or reaching out)
  ctx.strokeStyle = palette.secondary;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.36 + poseShift, h * 0.46);
  ctx.lineTo(w * 0.23 + poseShift, h * 0.42 + armRaise);
  ctx.moveTo(w * 0.64 + poseShift, h * 0.46);
  ctx.lineTo(w * 0.77 + poseShift, h * 0.42 - armRaise * 0.6);
  ctx.stroke();

  // Glass diagonal sheen & ornate silver border
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.15);
  ctx.lineTo(w * 0.55, 0);
  ctx.lineTo(w * 0.85, 0);
  ctx.lineTo(0, h * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = Math.max(3, w / 30);
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FloatingMirrorData {
  group: THREE.Group;
  orbitAngle: number;
  orbitRadius: number;
  baseY: number;
  speed: number;
  tilt: number;
}

// ============================================================================
// ISADORA BLACK — SUPERATAQUE 1: FRAGMENTAÇÃO MENTAL (22s · 25% Max HP ONCE)
// Exclusive Stage: Labirinto da Consciência
// ============================================================================
export class IsadoraFragmentacaoMentalCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new IsadoraPsychicAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  private readonly mirrors: FloatingMirrorData[] = [];
  private readonly stairsGroup = new THREE.Group();
  private readonly psychicWaveRing: THREE.Mesh;
  private readonly shatterWaveMesh: THREE.Mesh;
  private readonly lightDustInst: THREE.InstancedMesh;
  private readonly dustSeeds: { pos: THREE.Vector3; vel: THREE.Vector3; phase: number; scale: number }[] = [];

  private readonly atkHeight: number;
  private readonly defHeight: number;

  private invasionPlayed = false;
  private overloadPlayed = false;
  private silenceEntered = false;
  private snapPlayed = false;
  private impactApplied = false;
  private arenaRestored = false;
  private lastBeatTime = 0;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#a855f7',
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

    // Swap immediately to exclusive dimension: Labirinto da Consciência (initially blended in Scene 1)
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x160726);
    this.scene.fog = new THREE.FogExp2(0x210b3a, 0.014);
    this.camera.far = Math.max(this.savedCamFar, 900);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Violet & Silver Ethereal Psychic Lighting + Starry Void Dome
    const hemi = new THREE.HemisphereLight(0xf3e8ff, 0x2e1065, 1.3);
    const key = new THREE.DirectionalLight(0xe9d5ff, 1.55);
    key.position.set(22, 48, 28);
    const rim = new THREE.PointLight(0xd946ef, 3.2, 65);
    rim.position.set(0, 8, 0);
    this.envGroup.add(hemi, key, rim);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#090212'],
          [0.35, '#250942'],
          [0.7, '#4c1d95'],
          [1, '#1b0730'],
        ],
        '#c084fc',
        0.22,
        180,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(420, 24, 16)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // Reflective obsidian-violet psychic floor disc
    const floorMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x1e0b36,
        roughness: 0.16,
        metalness: 0.72,
        emissive: 0x3b0764,
        emissiveIntensity: 0.35,
      }),
    );
    const floor = new THREE.Mesh(this.trackG(new THREE.CircleGeometry(140, 48)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.envGroup.add(floor);

    // 2. Impossible Escher-Style Suspended Staircases & Floating Corridors
    const archMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x3b1d68,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const stepGeo = this.trackG(new THREE.BoxGeometry(3.2, 0.28, 1.0));
    for (let s = 0; s < 6; s++) {
      const flight = new THREE.Group();
      const ang = (s / 6) * Math.PI * 2;
      flight.position.set(Math.cos(ang) * 24, 6 + (s % 3) * 7, Math.sin(ang) * 24);
      flight.rotation.set(s % 2 === 0 ? 0.22 : Math.PI - 0.22, ang + 0.6, (s % 3 - 1) * 0.35);
      for (let st = 0; st < 12; st++) {
        const step = new THREE.Mesh(stepGeo, archMat);
        step.position.set(0, st * 0.55, st * 0.9);
        flight.add(step);
      }
      this.stairsGroup.add(flight);
    }
    this.envGroup.add(this.stairsGroup);

    // 3. Hundreds of Floating 3D Memory Mirrors showing the Opponent's own silhouette & colors!
    const oppPalette = extractRigPaletteColors(defender);
    const mirrorTexVariants = [0, 1, 2].map((v) =>
      this.trackT(createOpponentMemoryMirrorTexture(Math.min(256, budget.texSub), oppPalette, v)),
    );
    const frameMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xe9d5ff,
        emissive: 0xa855f7,
        emissiveIntensity: 0.55,
        metalness: 0.85,
        roughness: 0.22,
      }),
    );
    const glassMats = mirrorTexVariants.map((tex) =>
      this.trackM(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xd8b4fe,
          emissiveIntensity: 0.42,
          roughness: 0.1,
          metalness: 0.5,
          side: THREE.DoubleSide,
        }),
      ),
    );
    const mirrorPaneGeo = this.trackG(new THREE.PlaneGeometry(1.7, 2.55));
    const frameRimGeo = this.trackG(new THREE.BoxGeometry(1.86, 2.72, 0.08));

    const totalMirrors = Math.min(96, budget.mirrorCount);
    for (let i = 0; i < totalMirrors; i++) {
      const grp = new THREE.Group();
      const frame = new THREE.Mesh(frameRimGeo, frameMat);
      frame.position.z = -0.05;
      const pane = new THREE.Mesh(mirrorPaneGeo, glassMats[i % glassMats.length]);
      grp.add(frame, pane);

      const ring = Math.floor(i / 18);
      const orbitAngle = ((i % 18) / 18) * Math.PI * 2 + ring * 0.35;
      const orbitRadius = 4.6 + ring * 3.8 + hash1(i * 11.3) * 1.8;
      const baseY = 1.6 + ring * 2.2 + (hash1(i * 7.1) - 0.5) * 2.4;
      grp.position.set(Math.cos(orbitAngle) * orbitRadius, baseY, Math.sin(orbitAngle) * orbitRadius);
      grp.lookAt(0, baseY, 0);
      this.envGroup.add(grp);
      this.mirrors.push({
        group: grp,
        orbitAngle,
        orbitRadius,
        baseY,
        speed: (ring % 2 === 0 ? 1 : -1) * (0.28 + hash1(i * 5.7) * 0.35),
        tilt: (hash1(i * 13.1) - 0.5) * 0.25,
      });
    }

    // 4. Psychic Expansion Waves & Dissolving Luminous Dust Particles
    const waveMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.psychicWaveRing = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(1.6, 0.09, 10, 48)), waveMat);
    this.psychicWaveRing.rotation.x = Math.PI / 2;
    this.psychicWaveRing.visible = false;
    this.envGroup.add(this.psychicWaveRing);

    this.shatterWaveMesh = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(2.5, 24, 18)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xf5d0fe,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.BackSide,
        }),
      ),
    );
    this.shatterWaveMesh.visible = false;
    this.envGroup.add(this.shatterWaveMesh);

    const dustCount = Math.max(120, Math.floor(320 * budget.particleScale));
    const dustGeo = this.trackG(new THREE.OctahedronGeometry(0.11, 0));
    const dustMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xf5d0fe,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.lightDustInst = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    for (let i = 0; i < dustCount; i++) {
      const a = hash1(i * 17.1) * Math.PI * 2;
      const r = 2.5 + hash1(i * 9.3) * 22;
      this.dustSeeds.push({
        pos: new THREE.Vector3(Math.cos(a) * r, 0.6 + hash1(i * 5.3) * 11, Math.sin(a) * r),
        vel: new THREE.Vector3((hash1(i * 3.1) - 0.5) * 4, 0.8 + hash1(i * 8.1) * 2.5, (hash1(i * 6.7) - 0.5) * 4),
        phase: hash1(i * 21.7) * Math.PI * 2,
        scale: 0.45 + hash1(i * 11.9) * 1.2,
      });
    }
    this.envGroup.add(this.lightDustInst);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.set(-7.5, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.set(0, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startPsychicAmbience();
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
    let targetFov = 44;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.2);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = 0.28;
    this.hudEffects.fadeBlackAlpha = t > 21.25 ? smoothstep(21.25, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.2;
    this.hudEffects.chromaticGhostAlpha = damp(this.hudEffects.chromaticGhostAlpha, 0, 6, dt);

    // Subtle Escher architecture drift
    this.stairsGroup.rotation.y = t * 0.06;

    // ---------------- SCENE 1: INVASÃO TELEPÁTICA (0 - 4s) ----------------
    if (t < 4.0) {
      // Isadora raises right hand placing two fingers delicately against her temple
      const touchP = smoothstep(0.4, 1.35, t);
      this.attacker.rightShoulder.rotation.set(-1.35 * touchP, 0, -0.45 * touchP);
      this.attacker.rightElbow.rotation.x = -1.75 * touchP;

      if (t >= 1.35 && !this.invasionPlayed) {
        this.invasionPlayed = true;
        this.audio.playPsychicPulse(340, 1.4, 0.34);
        this.audio.playHeartbeat();
        this.hudEffects.flashAlpha = 0.35;
      }

      if (t >= 1.35) {
        const wp = clamp01((t - 1.35) / 1.8);
        this.psychicWaveRing.visible = true;
        this.psychicWaveRing.position.set(this.attacker.root.position.x + wp * 9.5, this.atkHeight * 0.82, 0);
        this.psychicWaveRing.scale.setScalar(0.5 + wp * 8.5);
        this.hudEffects.chromaticGhostAlpha = Math.sin(wp * Math.PI) * 0.65;
        // Opponent clutches head in telepathic disorientation
        this.defender.leftShoulder.rotation.set(-1.75 * wp, 0, 0.35);
        this.defender.rightShoulder.rotation.set(-1.75 * wp, 0, -0.35);
        this.defender.leftElbow.rotation.x = -1.55 * wp;
        this.defender.rightElbow.rotation.x = -1.55 * wp;
        this.defender.head.rotation.x = 0.25 * wp;
      }

      // Mirrors materialize gradually
      const mReveal = smoothstep(2.0, 3.9, t);
      for (const m of this.mirrors) {
        m.group.visible = mReveal > 0.02;
        m.group.scale.setScalar(mReveal);
      }

      if (t < 2.2) {
        // Extreme close-up on Isadora's piercing calm eyes
        _camPos.set(this.attacker.root.position.x + 1.35, this.atkHeight * 0.89, 0.32);
        _camLook.set(this.attacker.root.position.x, this.atkHeight * 0.88, 0);
        targetFov = 28;
      } else {
        _camPos.set(3.2, this.defHeight * 0.85, 3.6);
        _camLook.set(0, this.defHeight * 0.72, 0);
        targetFov = 46;
      }
    }
    // ---------------- SCENE 2: MEMÓRIAS FRAGMENTADAS (4 - 9s) ----------------
    else if (t < 9.0) {
      this.psychicWaveRing.visible = false;
      const p = clamp01((t - 4.0) / 5.0);

      // Mirrors float gently around opponent while Isadora walks serenely between them
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        m.group.visible = true;
        m.group.scale.setScalar(1);
        const a = m.orbitAngle + t * m.speed * 0.35;
        m.group.position.set(
          Math.cos(a) * m.orbitRadius,
          m.baseY + Math.sin(t * 1.4 + i) * 0.35,
          Math.sin(a) * m.orbitRadius,
        );
        m.group.lookAt(0, m.baseY, 0);
      }

      // Opponent turns around looking for an exit
      this.defender.root.rotation.y = -Math.PI / 2 + Math.sin(t * 2.2) * 1.35;
      this.defender.head.rotation.y = Math.sin(t * 3.8) * 0.75;

      // Isadora glides calmly closer among the mirrors
      const walkX = THREE.MathUtils.lerp(-9.5, -4.6, p);
      this.attacker.root.position.set(walkX, 0, Math.sin(p * Math.PI) * 1.2);
      this.attacker.leftHip.rotation.x = Math.sin(t * 4.5) * 0.28;
      this.attacker.rightHip.rotation.x = -Math.sin(t * 4.5) * 0.28;
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, -0.2, 6, dt), 0, -0.15);
      this.attacker.rightElbow.rotation.x = damp(this.attacker.rightElbow.rotation.x, -0.35, 6, dt);

      if (t < 6.8) {
        const ang = 0.6 + p * 1.8;
        _camPos.set(Math.cos(ang) * 7.2, 2.3 + p * 1.1, Math.sin(ang) * 7.2);
        _camLook.set(0, this.defHeight * 0.65, 0);
        targetFov = 54;
      } else {
        _camPos.set(walkX + 3.4, this.atkHeight * 0.78, 2.4);
        _camLook.set(walkX, this.atkHeight * 0.76, 0);
        targetFov = 40;
      }
    }
    // ---------------- SCENE 3: SOBRECARGA PSÍQUICA (9 - 14s) ----------------
    else if (t < 14.0) {
      const p = clamp01((t - 9.0) / 5.0);
      if (!this.overloadPlayed) {
        this.overloadPlayed = true;
        this.audio.playWhisperOverload();
        this.audio.playPsychicPulse(420, 2.2, 0.3);
      }
      if (t - this.lastBeatTime > Math.max(0.32, 0.8 - p * 0.45)) {
        this.lastBeatTime = t;
        this.audio.playHeartbeat();
      }

      // Isadora extends one graceful hand, then slowly closes fingers
      this.attacker.leftHip.rotation.x = damp(this.attacker.leftHip.rotation.x, 0, 8, dt);
      this.attacker.rightHip.rotation.x = damp(this.attacker.rightHip.rotation.x, 0, 8, dt);
      this.attacker.rightShoulder.rotation.set(-1.55, 0, -0.05);
      this.attacker.rightElbow.rotation.x = -0.12;

      // Mirrors accelerate into high-speed swirling vortex vibrating violently!
      const spinMult = 0.4 + p * p * 5.2;
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        const a = m.orbitAngle + t * m.speed * spinMult;
        const r = m.orbitRadius * (1 - p * 0.25);
        const vib = Math.sin(t * 48 + i) * 0.14 * p;
        m.group.position.set(Math.cos(a) * r + vib, m.baseY + Math.sin(t * 4 + i) * 0.3, Math.sin(a) * r + vib);
        m.group.lookAt(0, m.baseY, 0);
      }

      // Opponent clutches head staggering & losing balance
      this.defender.leftShoulder.rotation.set(-1.95, 0, 0.4);
      this.defender.rightShoulder.rotation.set(-1.95, 0, -0.4);
      this.defender.leftElbow.rotation.x = -1.75;
      this.defender.rightElbow.rotation.x = -1.75;
      this.defender.torso.rotation.x = 0.28 + Math.sin(t * 14) * 0.12;
      this.defender.torso.rotation.z = Math.sin(t * 9) * 0.18 * p;

      this.hudEffects.chromaticGhostAlpha = 0.25 + p * 0.72;
      this.hudEffects.radialTintAlpha = 0.22 + p * 0.32;
      this.psychicWaveRing.visible = true;
      this.psychicWaveRing.position.set(0, this.defHeight * 0.65, 0);
      this.psychicWaveRing.scale.setScalar(1 + ((t * 2.2) % 1) * 9);

      const camAng = t * 0.85;
      _camPos.set(Math.cos(camAng) * (6.2 - p * 1.4), 1.9 + Math.sin(t * 2) * 0.35, Math.sin(camAng) * (6.2 - p * 1.4));
      _camLook.set(0, this.defHeight * 0.68, 0);
      targetFov = 50 + p * 12;
    }
    // ---------------- SCENE 4: RUPTURA DA CONSCIÊNCIA (14 - 19s) ----------------
    else if (t < 19.0) {
      // 14.0 - 15.6s: ALL mirrors freeze instantaneously + eerie silence -> "Silêncio." -> Finger snap at 15.65s!
      if (!this.silenceEntered) {
        this.silenceEntered = true;
        this.audio.setSilenceMode(true);
      }

      if (t < 15.65) {
        this.psychicWaveRing.visible = false;
        this.hudEffects.chromaticGhostAlpha = 0.08;
        // Close-up on Isadora raising hand to snap fingers
        this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.15);
        this.attacker.rightElbow.rotation.x = -0.85;
        _camPos.set(this.attacker.root.position.x + 2.1, this.atkHeight * 0.84, 0.85);
        _camLook.set(this.attacker.root.position.x + 0.25, this.atkHeight * 0.82, 0);
        targetFov = 35;
      } else {
        // Finger snap! ALL mirrors shatter simultaneously & dissolve into harmless light dust before touching opponent!
        const post = clamp01((t - 15.65) / 3.35);
        if (!this.snapPlayed) {
          this.snapPlayed = true;
          this.audio.setSilenceMode(false);
          this.audio.playFingerSnap();
          this.audio.playGlassShatterBurst();
          this.audio.playPsychicPulse(180, 2.2, 0.45);
          this.hudEffects.flashAlpha = 0.92;
        }
        if (t >= 16.2 && !this.impactApplied) {
          this.impactApplied = true;
          this.callbacks.onImpactApplyDamage();
        }

        // Mirrors explode outward & vanish into glowing particles
        const shrink = Math.max(0.001, 1 - smoothstep(15.65, 16.55, t));
        for (const m of this.mirrors) {
          m.group.visible = shrink > 0.02;
          m.group.scale.setScalar(shrink);
          m.group.rotation.z += dt * 9;
        }

        // Massive violet-white psychic shockwave crosses opponent + labyrinth collapses
        this.shatterWaveMesh.visible = post < 0.72;
        this.shatterWaveMesh.position.set(0, this.defHeight * 0.65, 0);
        this.shatterWaveMesh.scale.setScalar(0.8 + post * 22);
        this.stairsGroup.position.y = -post * 24;

        // Opponent drops cleanly to their knees clutching head
        const kneel = smoothstep(16.0, 17.4, t);
        this.defender.pelvis.position.y = THREE.MathUtils.lerp(this.defender.basePelvisY, this.defender.basePelvisY * 0.56, kneel);
        this.defender.leftHip.rotation.x = -1.15 * kneel;
        this.defender.leftKnee.rotation.x = 2.05 * kneel;
        this.defender.rightHip.rotation.x = -1.15 * kneel;
        this.defender.rightKnee.rotation.x = 2.05 * kneel;
        this.defender.torso.rotation.x = 0.58 * kneel;

        this.hudEffects.speedLinesAlpha = (1 - post) * 0.75;
        _camPos.set(5.2 + post * 3.5, 2.1 + post * 1.4, 5.4);
        _camLook.set(0, this.defHeight * 0.52, 0);
        targetFov = 56 - post * 8;
      }
    }
    // ---------------- SCENE 5: RETORNO MENTAL (19 - 22s) ----------------
    else {
      // Restore original arena cleanly at t = 19.2s!
      if (t >= 19.2 && !this.arenaRestored) {
        this.arenaRestored = true;
        this.envGroup.visible = false;
        this.scene.background = this.savedBg;
        this.scene.fog = this.savedFog;
        this.callbacks.setOriginalArenaVisible?.(true);
        this.audio.setSilenceMode(true);
      }

      // Opponent remains kneeling clutching head; Isadora lowers hand observing calmly
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, 0.05, 6, dt), 0, -0.15);
      this.attacker.rightElbow.rotation.x = damp(this.attacker.rightElbow.rotation.x, -0.15, 6, dt);

      const closeP = smoothstep(19.6, 21.7, t);
      if (t < 20.3) {
        _camPos.set(3.2, 1.5, 3.8);
        _camLook.set(0, this.defHeight * 0.45, 0);
        targetFov = 42;
      } else {
        // Serene close-up on Isadora's calm eyes
        _camPos.set(this.attacker.root.position.x + 1.45 - closeP * 0.2, this.atkHeight * 0.89, 0.42);
        _camLook.set(this.attacker.root.position.x, this.atkHeight * 0.88, 0);
        targetFov = 30;
      }
      this.hudEffects.radialTintAlpha = 0.14 * (1 - closeP);
    }

    // Update Luminous Synapse / Dissolved Mirror Dust Particles (never colliding physically with opponent)
    const burstBoost = t >= 15.65 ? 2.6 : 0.45;
    for (let i = 0; i < this.dustSeeds.length; i++) {
      const ds = this.dustSeeds[i];
      const ang = ds.phase + t * 0.55;
      const rad = Math.max(2.0, Math.hypot(ds.pos.x, ds.pos.z) + (t >= 15.65 ? (t - 15.65) * 3.5 : 0));
      _pos.set(Math.cos(ang) * rad, (ds.pos.y + t * 0.6 * burstBoost) % 14, Math.sin(ang) * rad);
      _euler.set(t * 2 + i, t * 1.7, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(ds.scale * (t >= 15.65 ? Math.max(0.1, 1 - (t - 15.65) * 0.28) : 0.75));
      _mat4.compose(_pos, _quat, _scale);
      this.lightDustInst.setMatrixAt(i, _mat4);
    }
    this.lightDustInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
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
// ISADORA BLACK — SUPERATAQUE 2: SOBERANIA DA CONSCIÊNCIA (22s · 35% Max HP ONCE)
// Exclusive Stage: Trono da Mente Absoluta
// ============================================================================
export class IsadoraSoberaniaConscienciaCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new IsadoraPsychicAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  private readonly throneGroup = new THREE.Group();
  private readonly columnsGroup = new THREE.Group();
  private readonly synapseLines: THREE.Line[] = [];
  private readonly stepWaveRing: THREE.Mesh;
  private readonly collapseSphere: THREE.Mesh;
  private readonly thoughtInst: THREE.InstancedMesh;
  private readonly thoughtSeeds: { angle: number; radius: number; y: number; speed: number; scale: number }[] = [];
  private readonly eyeGlowL: THREE.Mesh;
  private readonly eyeGlowR: THREE.Mesh;

  private readonly atkHeight: number;
  private readonly defHeight: number;

  private capturePlayed = false;
  private lastStepPulse = -1;
  private collapsePlayed = false;
  private impactApplied = false;
  private arenaRestored = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#c084fc',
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

    // Swap immediately to exclusive dimension: Trono da Mente Absoluta
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x0d0418);
    this.scene.fog = new THREE.FogExp2(0x160729, 0.01);
    this.camera.far = Math.max(this.savedCamFar, 1200);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Violet & Silver Sovereign Lighting + Constellation Sky Dome
    const hemi = new THREE.HemisphereLight(0xe9d5ff, 0x1e0938, 1.25);
    const key = new THREE.DirectionalLight(0xf3e8ff, 1.6);
    key.position.set(35, 65, 25);
    const throneLight = new THREE.PointLight(0xd946ef, 4.5, 80);
    throneLight.position.set(-18, 16, 0);
    this.envGroup.add(hemi, key, throneLight);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#05010c'],
          [0.35, '#17062e'],
          [0.72, '#2e0d54'],
          [1, '#0c0318'],
        ],
        '#a855f7',
        0.18,
        280,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(560, 28, 18)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // Infinite Reflective Obsidian-Silver Hall Floor
    const hallMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x140826,
        roughness: 0.14,
        metalness: 0.78,
        emissive: 0x2e1065,
        emissiveIntensity: 0.25,
      }),
    );
    const floor = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(420, 420)), hallMat);
    floor.rotation.x = -Math.PI / 2;
    this.envGroup.add(floor);

    // 2. Monumental Ascending Staircase (18 glowing silver-edged obsidian steps leading up to x = -18, y = 7.2)
    const stepMat = this.trackM(
      new THREE.MeshStandardMaterial({ color: 0x22103d, roughness: 0.24, metalness: 0.65 }),
    );
    const trimMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xe9d5ff }),
    );
    for (let s = 0; s < 18; s++) {
      const step = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(0.95, 0.42, 7.5 + (18 - s) * 0.14)), stepMat);
      step.position.set(-2.5 - s * 0.82, 0.21 + s * 0.4, 0);
      const edge = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(0.08, 0.06, 7.55 + (18 - s) * 0.14)), trimMat);
      edge.position.set(-2.02 - s * 0.82, 0.42 + s * 0.4, 0);
      this.envGroup.add(step, edge);
    }
    // Sovereign Dais Platform at top of stairs
    const dais = new THREE.Mesh(this.trackG(new THREE.CylinderGeometry(6.8, 7.6, 7.4, 24)), stepMat);
    dais.position.set(-21, 3.7, 0);
    this.envGroup.add(dais);

    // 3. Detailed Ornate Astral Crystal Throne (dark obsidian crystal spires + silver-violet psychic halo!)
    const obsidianCrystalMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x190b2e,
        emissive: 0x6b21a8,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.82,
      }),
    );
    const psychicFiligreeMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xf5d0fe,
        emissive: 0xd946ef,
        emissiveIntensity: 1.15,
        roughness: 0.18,
        metalness: 0.6,
      }),
    );

    this.throneGroup.position.set(-19.5, 7.4, 0);
    const seat = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(1.75, 0.65, 2.2)), obsidianCrystalMat);
    seat.position.set(0, 0.45, 0);
    this.throneGroup.add(seat);

    // High faceted crystal spire crown-backrest (9 radiating obsidian crystal pillars!)
    for (let i = -4; i <= 4; i++) {
      const h = 4.8 - Math.abs(i) * 0.52;
      const spire = new THREE.Mesh(this.trackG(new THREE.OctahedronGeometry(0.38, 0)), obsidianCrystalMat);
      spire.scale.set(0.75, h, 0.62);
      spire.position.set(-0.78 - Math.abs(i) * 0.08, h * 0.58, i * 0.34);
      spire.rotation.x = i * 0.08;
      this.throneGroup.add(spire);
    }
    // Ornate curved armrests & floating silver-violet astral halo behind the throne
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(1.8, 0.28, 0.28)), psychicFiligreeMat);
      arm.position.set(0.1, 1.05, side * 1.05);
      this.throneGroup.add(arm);
    }
    const haloOuter = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(2.65, 0.06, 10, 48)), psychicFiligreeMat);
    haloOuter.rotation.y = Math.PI / 2;
    haloOuter.position.set(-1.1, 2.9, 0);
    const haloInner = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(1.9, 0.04, 8, 36)), trimMat);
    haloInner.rotation.y = Math.PI / 2;
    haloInner.position.set(-1.05, 2.9, 0);
    this.throneGroup.add(haloOuter, haloInner);
    this.envGroup.add(this.throneGroup);

    // 4. Giant Suspended Fluted Columns flanking the Infinite Hall
    const colGeo = this.trackG(new THREE.CylinderGeometry(1.15, 1.35, 36, 12));
    for (let c = 0; c < 14; c++) {
      const side = c % 2 === 0 ? -1 : 1;
      const row = Math.floor(c / 2);
      const col = new THREE.Mesh(colGeo, obsidianCrystalMat);
      col.position.set(-26 + row * 12, 19 + (row % 2) * 3, side * (12 + (row % 2) * 2.5));
      const ring = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(1.55, 0.09, 8, 24)), psychicFiligreeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -8;
      col.add(ring);
      this.columnsGroup.add(col);
    }
    this.envGroup.add(this.columnsGroup);

    // 5. Ethereal Glowing Psychic Synapse Threads (luminous consciousness links, NOT physical ropes!)
    const threadCount = Math.max(24, Math.floor(48 * budget.particleScale));
    const lineMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      }),
    );
    for (let i = 0; i < threadCount; i++) {
      const pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const geom = this.trackG(new THREE.BufferGeometry().setFromPoints(pts));
      const line = new THREE.Line(geom, lineMat);
      line.visible = false;
      this.envGroup.add(line);
      this.synapseLines.push(line);
    }

    // Footstep Psychic Ripple + Final Collapse Sphere
    this.stepWaveRing = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(1.2, 0.08, 8, 42)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xf5d0fe,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.stepWaveRing.rotation.x = Math.PI / 2;
    this.stepWaveRing.visible = false;
    this.envGroup.add(this.stepWaveRing);

    this.collapseSphere = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(2.2, 24, 18)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.BackSide,
        }),
      ),
    );
    this.collapseSphere.visible = false;
    this.envGroup.add(this.collapseSphere);

    // Floating Thought Crystal Shards
    const shardCount = Math.max(110, Math.floor(280 * budget.particleScale));
    const shardGeo = this.trackG(new THREE.OctahedronGeometry(0.14, 0));
    const shardMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe9d5ff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.thoughtInst = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    for (let i = 0; i < shardCount; i++) {
      this.thoughtSeeds.push({
        angle: hash1(i * 19.3) * Math.PI * 2,
        radius: 2.2 + hash1(i * 7.1) * 26,
        y: 0.8 + hash1(i * 11.7) * 18,
        speed: 0.25 + hash1(i * 5.9) * 0.9,
        scale: 0.45 + hash1(i * 13.3) * 1.4,
      });
    }
    this.envGroup.add(this.thoughtInst);

    // Subtle temporary psychic eye glow flares attached to Isadora's head during Scene 1 capture
    const eyeGlowMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xf5d0fe, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    const eg = this.trackG(new THREE.SphereGeometry(0.045, 8, 8));
    this.eyeGlowL = new THREE.Mesh(eg, eyeGlowMat);
    this.eyeGlowR = new THREE.Mesh(eg, eyeGlowMat);
    this.eyeGlowL.position.set(-0.065, 0.09, 0.14);
    this.eyeGlowR.position.set(0.065, 0.09, 0.14);
    this.eyeGlowL.visible = false;
    this.eyeGlowR.visible = false;
    this.attacker.head.add(this.eyeGlowL, this.eyeGlowR);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.set(-19.2, 7.65, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.set(4.5, 0, 0);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startPsychicAmbience();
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

  private updateSynapseThreads(t: number, connect01: number, sourcePos: THREE.Vector3, targetPos: THREE.Vector3): void {
    const show = connect01 > 0.02;
    for (let i = 0; i < this.synapseLines.length; i++) {
      const line = this.synapseLines[i];
      line.visible = show;
      if (!show) continue;
      const posAttr = line.geometry.attributes.position as THREE.BufferAttribute;
      const ang = (i / this.synapseLines.length) * Math.PI * 2 + t * 0.35;
      const outerR = 7.5 + (i % 5) * 1.4;
      const startX = THREE.MathUtils.lerp(targetPos.x + Math.cos(ang) * outerR, sourcePos.x, 0.35);
      const startY = THREE.MathUtils.lerp(1.5 + (i % 7) * 1.1, sourcePos.y + 1.2, 0.45);
      const startZ = Math.sin(ang) * outerR;

      const endY = targetPos.y + this.defHeight * (0.35 + (i % 5) * 0.13);
      const wave = Math.sin(t * 4.5 + i * 1.3) * 0.55;
      const midX = THREE.MathUtils.lerp(startX, targetPos.x, 0.5);
      const midY = THREE.MathUtils.lerp(startY, endY, 0.5) + wave;
      const midZ = THREE.MathUtils.lerp(startZ, targetPos.z, 0.5) + Math.cos(t * 3.8 + i) * 0.45;

      const tipX = THREE.MathUtils.lerp(startX, targetPos.x, connect01);
      const tipY = THREE.MathUtils.lerp(startY, endY, connect01);
      const tipZ = THREE.MathUtils.lerp(startZ, targetPos.z, connect01);

      posAttr.setXYZ(0, startX, startY, startZ);
      posAttr.setXYZ(1, THREE.MathUtils.lerp(startX, midX, connect01), THREE.MathUtils.lerp(startY, midY, connect01), THREE.MathUtils.lerp(startZ, midZ, connect01));
      posAttr.setXYZ(2, THREE.MathUtils.lerp(midX, tipX, 0.65), THREE.MathUtils.lerp(midY, tipY, 0.65), THREE.MathUtils.lerp(midZ, tipZ, 0.65));
      posAttr.setXYZ(3, tipX, tipY, tipZ);
      posAttr.needsUpdate = true;
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let targetFov = 46;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.1);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = 0.3;
    this.hudEffects.fadeBlackAlpha = t > 21.25 ? smoothstep(21.25, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.22;
    this.hudEffects.chromaticGhostAlpha = damp(this.hudEffects.chromaticGhostAlpha, 0, 6, dt);

    // ---------------- SCENE 1: CAPTURA DA CONSCIÊNCIA (0 - 4s) ----------------
    if (t < 4.0) {
      this.eyeGlowL.visible = t < 2.4;
      this.eyeGlowR.visible = t < 2.4;
      if (t >= 1.0 && !this.capturePlayed) {
        this.capturePlayed = true;
        this.audio.playPsychicPulse(240, 2.0, 0.35);
        this.hudEffects.flashAlpha = 0.45;
      }

      // Seated on Astral Throne pose ready for Scene 2, while Scene 1 focuses on Isadora's glowing eyes -> zoom into opponent's pupil!
      this.attacker.leftHip.rotation.x = -1.35;
      this.attacker.leftKnee.rotation.x = 1.45;
      this.attacker.rightHip.rotation.x = -1.35;
      this.attacker.rightKnee.rotation.x = 1.45;

      if (t < 1.9) {
        _camPos.set(this.attacker.root.position.x + 1.45, this.attacker.root.position.y + this.atkHeight * 0.78, 0.25);
        _camLook.set(this.attacker.root.position.x, this.attacker.root.position.y + this.atkHeight * 0.78, 0);
        targetFov = 28;
      } else {
        // Dramatic zoom straight toward opponent's pupil -> reality shifts!
        const zp = smoothstep(1.9, 3.85, t);
        _camPos.set(this.defender.root.position.x - (2.8 - zp * 2.15), this.defHeight * 0.88, 0.22 * (1 - zp));
        _camLook.set(this.defender.root.position.x, this.defHeight * 0.88, 0);
        targetFov = 34 - zp * 14;
        this.hudEffects.chromaticGhostAlpha = zp * 0.55;
      }
    }
    // ---------------- SCENE 2: O TRONO DE ISADORA (4 - 8s) ----------------
    else if (t < 8.0) {
      this.eyeGlowL.visible = false;
      this.eyeGlowR.visible = false;
      const p = clamp01((t - 4.0) / 4.0);

      // Isadora seated regally atop the Astral Throne
      this.attacker.root.position.set(-19.2, 7.65, 0);
      this.attacker.leftHip.rotation.x = -1.35;
      this.attacker.leftKnee.rotation.x = 1.45;
      this.attacker.rightHip.rotation.x = -1.35;
      this.attacker.rightKnee.rotation.x = 1.45;
      this.attacker.rightShoulder.rotation.set(-0.65, 0, -0.25);
      this.attacker.rightElbow.rotation.x = -1.1;

      // Ethereal psychic synapse threads emerge around opponent
      this.updateSynapseThreads(t, smoothstep(4.6, 7.8, t) * 0.75, this.attacker.root.position, this.defender.root.position);

      // Sweeping grand crane shot climbing up the monumental staircase toward Isadora's Astral Throne!
      _camPos.set(THREE.MathUtils.lerp(9.5, -11.5, p), THREE.MathUtils.lerp(2.4, 11.2, p), THREE.MathUtils.lerp(6.5, 4.8, p));
      _camLook.set(THREE.MathUtils.lerp(-6, -19.2, p), THREE.MathUtils.lerp(4.5, 9.2, p), 0);
      targetFov = 54 - p * 12;
    }
    // ---------------- SCENE 3: DOMÍNIO MENTAL (8 - 13s) ----------------
    else if (t < 13.0) {
      const connectP = smoothstep(8.0, 9.2, t);
      const kneelP = smoothstep(9.2, 10.6, t);
      const walkP = smoothstep(10.6, 13.0, t);

      this.updateSynapseThreads(t, 0.75 + connectP * 0.25, this.attacker.root.position, this.defender.root.position);

      // Opponent struggles trying to raise arms, then forced onto knees under mental sovereignty!
      const struggle = (1 - kneelP) * Math.sin(t * 16) * 0.28;
      this.defender.leftShoulder.rotation.set(-0.95 + struggle, 0, 0.45);
      this.defender.rightShoulder.rotation.set(-0.95 - struggle, 0, -0.45);
      this.defender.pelvis.position.y = THREE.MathUtils.lerp(this.defender.basePelvisY, this.defender.basePelvisY * 0.56, kneelP);
      this.defender.leftHip.rotation.x = -1.15 * kneelP;
      this.defender.leftKnee.rotation.x = 2.05 * kneelP;
      this.defender.rightHip.rotation.x = -1.15 * kneelP;
      this.defender.rightKnee.rotation.x = 2.05 * kneelP;
      this.defender.torso.rotation.x = 0.42 * kneelP;

      if (t < 10.6) {
        // Isadora gently lowers one finger commanding opponent to kneel
        this.attacker.rightShoulder.rotation.set(-1.35 + kneelP * 0.45, 0, -0.1);
        this.attacker.rightElbow.rotation.x = -0.25;
      } else {
        // Isadora rises gracefully from the throne & descends the monumental staircase!
        const x = THREE.MathUtils.lerp(-18.5, 2.2, walkP);
        const y = THREE.MathUtils.lerp(7.4, 0, Math.min(1, walkP * 1.15));
        this.attacker.root.position.set(x, y, 0);
        this.attacker.leftHip.rotation.x = Math.sin(t * 5.2) * 0.32;
        this.attacker.rightHip.rotation.x = -Math.sin(t * 5.2) * 0.32;
        this.attacker.leftKnee.rotation.x = 0.18;
        this.attacker.rightKnee.rotation.x = 0.18;
        this.attacker.rightShoulder.rotation.set(-0.12, 0, -0.15);

        // Each footstep emits a luminous silver-violet psychic ripple across the hall!
        const stepIdx = Math.floor(walkP * 5);
        if (stepIdx !== this.lastStepPulse) {
          this.lastStepPulse = stepIdx;
          this.audio.playPsychicPulse(280 + stepIdx * 28, 0.75, 0.22);
        }
        const frac = (walkP * 5) % 1;
        this.stepWaveRing.visible = true;
        this.stepWaveRing.position.set(x, y + 0.08, 0);
        this.stepWaveRing.scale.setScalar(0.6 + frac * 11);
      }

      if (t < 9.7) {
        // Close-up on opponent's face struggling mentally as they are forced to kneel
        _camPos.set(this.defender.root.position.x - 2.6, this.defHeight * (0.85 - kneelP * 0.22), 1.6);
        _camLook.set(this.defender.root.position.x, this.defHeight * (0.78 - kneelP * 0.25), 0);
        targetFov = 38;
      } else {
        // Majestic tracking shot as Isadora descends the grand staircase
        _camPos.set(this.attacker.root.position.x + 6.2, this.attacker.root.position.y + 2.4, 4.8);
        _camLook.set(this.attacker.root.position.x, this.attacker.root.position.y + this.atkHeight * 0.65, 0);
        targetFov = 46;
      }
    }
    // ---------------- SCENE 4: COLAPSO DA CONSCIÊNCIA (13 - 19s) ----------------
    else if (t < 19.0) {
      this.stepWaveRing.visible = false;
      this.attacker.root.position.set(this.defender.root.position.x - 1.35, 0, 0);
      this.attacker.leftHip.rotation.x = 0;
      this.attacker.rightHip.rotation.x = 0;

      // Isadora extends two fingers right before opponent's forehead (without touching!)
      const focusP = smoothstep(13.0, 16.0, t);
      this.attacker.rightShoulder.rotation.set(-1.32, 0, -0.04);
      this.attacker.rightElbow.rotation.x = -0.22;

      if (t < 16.4) {
        this.updateSynapseThreads(t, 1, this.attacker.root.position, this.defender.root.position);
        this.hudEffects.chromaticGhostAlpha = focusP * 0.68;
        this.hudEffects.radialTintAlpha = 0.24 + focusP * 0.35;

        // Orbital camera tightening around Isadora's fingers & opponent's forehead
        const ang = -0.7 + focusP * 1.4;
        _camPos.set(this.defender.root.position.x - 0.6 + Math.cos(ang) * 3.1, this.defHeight * 0.62, Math.sin(ang) * 3.1);
        _camLook.set(this.defender.root.position.x - 0.35, this.defHeight * 0.56, 0);
        targetFov = 42 - focusP * 10;
      } else {
        // "Descanse." -> Colossal psychic collapse shatters columns, throne & dimension!
        const post = clamp01((t - 16.4) / 2.6);
        this.updateSynapseThreads(t, 0, this.attacker.root.position, this.defender.root.position);
        if (!this.collapsePlayed) {
          this.collapsePlayed = true;
          this.audio.playPsychicPulse(120, 2.6, 0.55);
          this.audio.playGlassShatterBurst();
          this.hudEffects.flashAlpha = 0.95;
        }
        if (t >= 17.3 && !this.impactApplied) {
          this.impactApplied = true;
          this.callbacks.onImpactApplyDamage();
        }

        this.collapseSphere.visible = true;
        this.collapseSphere.position.set(this.defender.root.position.x, this.defHeight * 0.55, 0);
        this.collapseSphere.scale.setScalar(0.8 + post * 28);
        this.columnsGroup.position.y = -post * 22;
        this.throneGroup.position.y = 7.4 - post * 18;
        this.throneGroup.rotation.z = post * 0.35;

        // Opponent collapses unconscious onto floor
        const faint = smoothstep(16.8, 18.2, t);
        this.defender.pelvis.position.y = THREE.MathUtils.lerp(this.defender.basePelvisY * 0.56, 0.22, faint);
        this.defender.pelvis.rotation.x = (-Math.PI / 2 + 0.08) * faint;
        this.defender.leftHip.rotation.x = THREE.MathUtils.lerp(-1.15, 0.05, faint);
        this.defender.rightHip.rotation.x = THREE.MathUtils.lerp(-1.15, 0.05, faint);

        this.hudEffects.speedLinesAlpha = (1 - post) * 0.78;
        _camPos.set(this.defender.root.position.x + 6.5 + post * 4, 2.4 + post * 2.5, 6.2);
        _camLook.set(this.defender.root.position.x - 0.5, 1.1, 0);
        targetFov = 54;
      }
    }
    // ---------------- SCENE 5: SILÊNCIO ABSOLUTO (19 - 22s) ----------------
    else {
      if (t >= 19.2 && !this.arenaRestored) {
        this.arenaRestored = true;
        this.envGroup.visible = false;
        this.scene.background = this.savedBg;
        this.scene.fog = this.savedFog;
        this.callbacks.setOriginalArenaVisible?.(true);
        this.audio.setSilenceMode(true);
      }

      // Isadora stands effortlessly lowering her hand
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, 0.05, 6, dt), 0, -0.15);
      this.attacker.rightElbow.rotation.x = damp(this.attacker.rightElbow.rotation.x, -0.12, 6, dt);

      // Brief gentle stir on opponent near end
      const stir = smoothstep(20.4, 21.6, t);
      this.defender.torso.rotation.x = 0.08 + stir * 0.14;

      // Calm lateral profile close-up on Isadora's composed face
      _camPos.set(this.attacker.root.position.x + 0.35, this.atkHeight * 0.87, 1.85);
      _camLook.set(this.attacker.root.position.x + 0.15, this.atkHeight * 0.86, 0);
      targetFov = 32;
      this.hudEffects.radialTintAlpha = 0.12 * (1 - stir);
    }

    // Update Orbiting Thought Fragments
    const thoughtSpeed = t >= 13.0 && t < 16.4 ? 3.4 : 0.75;
    for (let i = 0; i < this.thoughtSeeds.length; i++) {
      const ts = this.thoughtSeeds[i];
      const ang = ts.angle + t * ts.speed * thoughtSpeed;
      const rad = t >= 13.0 && t < 16.4 ? Math.max(1.8, ts.radius * 0.35) : ts.radius;
      const cx = t >= 13.0 && t < 16.4 ? this.defender.root.position.x - 0.5 : -6;
      _pos.set(cx + Math.cos(ang) * rad, ts.y + Math.sin(t * 2 + i) * 0.45, Math.sin(ang) * rad);
      _euler.set(t * 1.5 + i, t * 2.1, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(ts.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.thoughtInst.setMatrixAt(i, _mat4);
    }
    this.thoughtInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
    }
    this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  public dispose(): void {
    this.audio.dispose();
    this.attacker.head.remove(this.eyeGlowL, this.eyeGlowR);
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
