import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  clamp01,
  computeRigHeight,
  createAtmosphericSkyTexture,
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
import { RaijinDragonModel } from './RaijinDragonModel';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vFwd = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

class MiguelElectroAudio extends ElementalAudioBase {
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;

  public startElectricBed(): void {
    if (this.humOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = this.trackSource(ctx.createOscillator());
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.8);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.humOsc = osc;
    this.humGain = g;
  }

  public playElectricDash(): void {
    this.playTone({ type: 'sawtooth', freqStart: 980, freqEnd: 220, duration: 0.18, gain: 0.24, attack: 0.005 });
    this.playNoiseBurst({
      duration: 0.16,
      gain: 0.28,
      filterType: 'bandpass',
      freqStart: 2400,
      freqEnd: 780,
      q: 2.2,
      attack: 0.004,
    });
  }

  public playElectricPunchHit(heavy = false): void {
    this.playTone({
      type: 'triangle',
      freqStart: heavy ? 190 : 280,
      freqEnd: 42,
      duration: heavy ? 0.55 : 0.22,
      gain: heavy ? 0.55 : 0.34,
      attack: 0.004,
    });
    this.playNoiseBurst({
      duration: heavy ? 0.45 : 0.15,
      gain: heavy ? 0.45 : 0.26,
      filterType: 'highpass',
      freqStart: 1600,
      freqEnd: 400,
      q: 1.2,
      attack: 0.003,
    });
  }

  public playDragonThunderRoar(): void {
    this.playTone({ type: 'sawtooth', freqStart: 220, freqEnd: 56, duration: 2.1, gain: 0.32, attack: 0.12 });
    this.playTone({ type: 'square', freqStart: 142, freqEnd: 44, duration: 1.9, gain: 0.18, attack: 0.1 });
    this.playThunderCrack(1.2);
  }
}

/** Creates a procedural illuminated cyberpunk skyscraper facade CanvasTexture. */
function createCyberBuildingTexture(size: number, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 0, size, size);

  const cols = 10;
  const rows = 20;
  const cw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rnd = hash1(seed * 71 + r * 19 + c * 7);
      if (rnd > 0.36) {
        ctx.fillStyle = rnd > 0.85 ? '#7dd3fc' : rnd > 0.62 ? '#38bdf8' : '#1e3a5f';
        ctx.fillRect(c * cw + cw * 0.18, r * rh + rh * 0.22, cw * 0.64, rh * 0.54);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Updates a jagged 3D lightning bolt BufferGeometry between two world points. */
function updateJaggedBolt(line: THREE.Line, start: THREE.Vector3, end: THREE.Vector3, jitter: number, seed: number): void {
  const pos = line.geometry.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  for (let i = 0; i < count; i++) {
    const f = i / Math.max(1, count - 1);
    const env = Math.sin(f * Math.PI);
    const jx = (hash1(seed + i * 13.7) - 0.5) * 2 * jitter * env;
    const jy = (hash1(seed + i * 29.1) - 0.5) * 2 * jitter * env;
    const jz = (hash1(seed + i * 43.3) - 0.5) * 2 * jitter * env;
    pos.setXYZ(
      i,
      THREE.MathUtils.lerp(start.x, end.x, f) + jx,
      THREE.MathUtils.lerp(start.y, end.y, f) + jy,
      THREE.MathUtils.lerp(start.z, end.z, f) + jz,
    );
  }
  pos.needsUpdate = true;
}

// ============================================================================
// MIGUEL TORRES — SUPERATAQUE 1: VELOCIDADE DO RELÂMPAGO (22s · 25% Max HP ONCE)
// Exclusive Stage: Metrópole Elétrica
// ============================================================================
export class MiguelVelocidadeRelampagoCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new MiguelElectroAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  private readonly buildingMats: THREE.MeshStandardMaterial[] = [];
  private readonly skyBolts: THREE.Line[] = [];
  private readonly bodyBolts: THREE.Line[] = [];
  private readonly afterimageMeshes: THREE.Mesh[] = [];
  private readonly trailRibbon: THREE.Line;
  private readonly trailPoints: THREE.Vector3[] = [];
  private readonly fistChargeSphere: THREE.Mesh;
  private readonly streetBeamMesh: THREE.Mesh;
  private readonly shockRing: THREE.Mesh;
  private readonly electricLight: THREE.PointLight;
  private readonly rainInst: THREE.InstancedMesh;
  private readonly rainPos: THREE.Vector3[] = [];

  private readonly atkHeight: number;
  private readonly defHeight: number;
  private readonly defenderAnchor = new THREE.Vector3(24, 0, 0);

  private lastComboHitIdx = -1;
  private chargeBoltPlayed = false;
  private finalPunchPlayed = false;
  private impactApplied = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#38bdf8',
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

    // Swap immediately to exclusive stage: Metrópole Elétrica
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x050c1c);
    this.scene.fog = new THREE.FogExp2(0x07132b, 0.0052);
    this.camera.far = Math.max(this.savedCamFar, 1200);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Nocturnal Storm Lighting + Dynamic Lightning Point Light
    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x0a1326, 0.95);
    const moon = new THREE.DirectionalLight(0xbae6fd, 1.15);
    moon.position.set(-50, 90, 60);
    this.electricLight = new THREE.PointLight(0x38bdf8, 3.2, 55);
    this.electricLight.position.set(0, 3, 0);
    this.envGroup.add(hemi, moon, this.electricLight);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#020617'],
          [0.4, '#0c1c3d'],
          [0.78, '#172e5c'],
          [1, '#09152e'],
        ],
        '#38bdf8',
        0.2,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(620, 24, 16)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // 2. Wet Reflective Cyberpunk Asphalt Avenue
    const asphaltTex = createProceduralRockTextures(
      budget.texSub,
      { base: '#111827', vein: '#1e293b', strata: '#0f172a', crack: '#38bdf8' },
      14,
      14,
    );
    this.textures.push(asphaltTex.map, asphaltTex.bumpMap, asphaltTex.roughnessMap);
    const roadMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: asphaltTex.map,
        bumpMap: asphaltTex.bumpMap,
        bumpScale: 0.14,
        roughness: 0.16,
        metalness: 0.65,
      }),
    );
    const road = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(420, 180)), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(50, 0, 0);
    this.envGroup.add(road);

    // Glowing wet avenue lane markings
    const laneMat = this.trackM(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 }));
    for (let i = -4; i < 18; i++) {
      const dash = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(5.5, 0.25)), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(i * 12, 0.03, 0);
      this.envGroup.add(dash);
    }

    // 3. Detailed Futuristic Skyscrapers, Luminous Neon Signs & Electric Pylons
    const winTexA = this.trackT(createCyberBuildingTexture(Math.min(512, budget.texSub), 1));
    const winTexB = this.trackT(createCyberBuildingTexture(Math.min(512, budget.texSub), 2));
    const bMatA = this.trackM(
      new THREE.MeshStandardMaterial({
        map: winTexA,
        emissiveMap: winTexA,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.9,
        roughness: 0.35,
        metalness: 0.55,
      }),
    );
    const bMatB = this.trackM(
      new THREE.MeshStandardMaterial({
        map: winTexB,
        emissiveMap: winTexB,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.3,
        metalness: 0.6,
      }),
    );
    this.buildingMats.push(bMatA, bMatB);

    const neonColors = [0x38bdf8, 0x22d3ee, 0xe0f2fe, 0x818cf8];
    const neonMats = neonColors.map((c) => this.trackM(new THREE.MeshBasicMaterial({ color: c })));

    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = -40 + Math.floor(i / 2) * 22;
      const w = 12 + hash1(i * 7.3) * 8;
      const h = 34 + hash1(i * 13.7) * 54;
      const d = 12 + hash1(i * 5.9) * 8;
      const z = side * (17 + d * 0.5 + hash1(i * 9.1) * 5);
      const b = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(w, h, d)), i % 2 === 0 ? bMatA : bMatB);
      b.position.set(x, h * 0.5, z);
      this.envGroup.add(b);

      // Luminous vertical neon signage mounted on street side
      const sign = new THREE.Mesh(
        this.trackG(new THREE.BoxGeometry(0.45, 7.5, 2.2)),
        neonMats[i % neonMats.length],
      );
      sign.position.set(x, 12 + (i % 3) * 6, side * 16.5);
      this.envGroup.add(sign);
    }

    // Steel electric transmission poles & overhead power cables along the avenue
    const poleMat = this.trackM(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 }));
    const cableMat = this.trackM(new THREE.LineBasicMaterial({ color: 0x64748b }));
    for (let p = 0; p < 8; p++) {
      const x = -18 + p * 26;
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(this.trackG(new THREE.CylinderGeometry(0.22, 0.32, 16, 8)), poleMat);
        pole.position.set(x, 8, side * 12.5);
        const cross = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(0.25, 0.25, 3.6)), poleMat);
        cross.position.set(x, 14.8, side * 12.5);
        this.envGroup.add(pole, cross);
      }
      if (p > 0) {
        for (const side of [-1, 1]) {
          const pts = [
            new THREE.Vector3(x - 26, 14.8, side * 11.2),
            new THREE.Vector3(x - 13, 13.4, side * 11.2),
            new THREE.Vector3(x, 14.8, side * 11.2),
          ];
          const cable = new THREE.Line(this.trackG(new THREE.BufferGeometry().setFromPoints(pts)), cableMat);
          this.envGroup.add(cable);
        }
      }
    }

    // 4. Lightning Bolt Pools, Afterimage Silhouettes, Trail Ribbon, Charged Fist & Avenue Surge
    const boltMat = this.trackM(
      new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }),
    );
    const blueBoltMat = this.trackM(
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    for (let i = 0; i < 8; i++) {
      const pts = Array.from({ length: 12 }, () => new THREE.Vector3());
      const line = new THREE.Line(this.trackG(new THREE.BufferGeometry().setFromPoints(pts)), i % 2 === 0 ? boltMat : blueBoltMat);
      line.visible = false;
      this.envGroup.add(line);
      if (i < 4) this.skyBolts.push(line);
      else this.bodyBolts.push(line);
    }

    // Translucent Cyan Electric Afterimages for Hyper-Speed Dash
    const ghostGeo = this.trackG(new THREE.CapsuleGeometry(0.32, 1.05, 6, 10));
    const ghostMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    for (let g = 0; g < 6; g++) {
      const m = new THREE.Mesh(ghostGeo, ghostMat);
      m.visible = false;
      this.envGroup.add(m);
      this.afterimageMeshes.push(m);
    }

    // Continuous Lightning Trail Ribbon behind Miguel
    for (let i = 0; i < 18; i++) this.trailPoints.push(new THREE.Vector3(0, -20, 0));
    this.trailRibbon = new THREE.Line(
      this.trackG(new THREE.BufferGeometry().setFromPoints(this.trailPoints)),
      boltMat,
    );
    this.envGroup.add(this.trailRibbon);

    // Charged Right Fist Plasma Core + Avenue Electric Surge Beam + Shockwave Ring
    this.fistChargeSphere = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(0.45, 16, 12)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.fistChargeSphere.visible = false;
    this.envGroup.add(this.fistChargeSphere);

    this.streetBeamMesh = new THREE.Mesh(
      this.trackG(new THREE.CylinderGeometry(2.6, 1.4, 95, 16, 1, true)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.streetBeamMesh.rotation.z = -Math.PI / 2;
    this.streetBeamMesh.visible = false;
    this.envGroup.add(this.streetBeamMesh);

    this.shockRing = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(1.6, 0.24, 10, 40)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.shockRing.rotation.y = Math.PI / 2;
    this.shockRing.visible = false;
    this.envGroup.add(this.shockRing);

    // Moderate GPU-Instanced Rain Streaks
    const rainCount = Math.min(700, budget.rainCount);
    const rainGeo = this.trackG(new THREE.CylinderGeometry(0.014, 0.014, 1.35, 4));
    const rainMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    this.rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    for (let i = 0; i < rainCount; i++) {
      this.rainPos.push(
        new THREE.Vector3(-25 + hash1(i * 11.3) * 140, hash1(i * 7.1) * 42, (hash1(i * 17.7) - 0.5) * 45),
      );
    }
    this.envGroup.add(this.rainInst);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.set(0, 0, 0);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderAnchor);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startElectricBed();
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

  private pushTrail(p: THREE.Vector3): void {
    for (let i = this.trailPoints.length - 1; i > 0; i--) {
      this.trailPoints[i].copy(this.trailPoints[i - 1]);
    }
    this.trailPoints[0].copy(p);
    const attr = this.trailRibbon.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.trailPoints.length; i++) {
      attr.setXYZ(i, this.trailPoints[i].x, this.trailPoints[i].y, this.trailPoints[i].z);
    }
    attr.needsUpdate = true;
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let shake = 0;
    let targetFov = 48;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.8);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 8, dt);
    this.hudEffects.vignetteAlpha = 0.24;
    this.hudEffects.fadeBlackAlpha = t > 21.2 ? smoothstep(21.2, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.16;

    // Flicker city lights under Miguel's overload (recovers steadily in Scene 5!)
    const flicker = t < 19.0 ? 0.35 + Math.abs(Math.sin(t * 24)) * 0.65 : smoothstep(19.0, 20.8, t) * 1.1;
    for (const bm of this.buildingMats) bm.emissiveIntensity = flicker;

    // Electric arcs crackling around Miguel's body
    const mPos = this.attacker.root.position;
    for (let i = 0; i < this.bodyBolts.length; i++) {
      const bolt = this.bodyBolts[i];
      bolt.visible = true;
      const a1 = t * 8 + i * 1.6;
      _vA.set(mPos.x + Math.cos(a1) * 0.55, mPos.y + 0.35 + (i % 3) * 0.45, mPos.z + Math.sin(a1) * 0.55);
      _vB.set(mPos.x + Math.cos(a1 + 2.2) * 0.65, mPos.y + 0.9 + (i % 2) * 0.6, mPos.z + Math.sin(a1 + 2.2) * 0.65);
      updateJaggedBolt(bolt, _vA, _vB, 0.28, Math.floor(t * 28) + i * 11);
    }
    this.electricLight.position.set(mPos.x, mPos.y + 2.2, mPos.z);

    // ---------------- SCENE 1: SOBRECARGA ELÉTRICA (0 - 4s) ----------------
    if (t < 4.0) {
      const crouch = smoothstep(2.4, 3.8, t);
      this.attacker.torso.rotation.x = 0.52 * crouch;
      this.attacker.pelvis.position.y = this.attacker.basePelvisY - 0.28 * crouch;
      this.attacker.leftHip.rotation.x = -0.85 * crouch;
      this.attacker.leftKnee.rotation.x = 1.25 * crouch;
      this.attacker.rightHip.rotation.x = 0.45 * crouch;
      this.attacker.leftShoulder.rotation.set(-0.65, 0, 0.25);
      this.attacker.rightShoulder.rotation.set(-0.65, 0, -0.25);
      this.attacker.leftElbow.rotation.x = -1.35;
      this.attacker.rightElbow.rotation.x = -1.35;

      if (t < 2.2) {
        _camPos.set(1.85, this.atkHeight * 0.88, 0.65);
        _camLook.set(0, this.atkHeight * 0.85, 0);
        targetFov = 34;
      } else {
        _camPos.set(2.8, 1.15, 2.9);
        _camLook.set(0, 0.95, 0);
        targetFov = 46;
      }
      this.pushTrail(_vA.set(mPos.x, mPos.y + 1.0, mPos.z));
    }
    // ---------------- SCENE 2: ACELERAÇÃO (4 - 8s) ----------------
    else if (t < 8.0) {
      const p = clamp01((t - 4.0) / 4.0);
      if (t < 6.0) {
        // Blazing linear sprint down the wet neon avenue leaving electric trails & afterimages!
        const runP = clamp01((t - 4.0) / 2.0);
        const mx = runP * (this.defenderAnchor.x - 4.0);
        this.attacker.root.position.set(mx, 0, Math.sin(runP * Math.PI * 3) * 1.4);
        this.attacker.torso.rotation.x = 0.62;
        this.attacker.leftHip.rotation.x = Math.sin(t * 36) * 0.95;
        this.attacker.rightHip.rotation.x = -Math.sin(t * 36) * 0.95;
        this.attacker.leftShoulder.rotation.x = -Math.sin(t * 36) * 0.85;
        this.attacker.rightShoulder.rotation.x = Math.sin(t * 36) * 0.85;
        this.hudEffects.speedLinesAlpha = 0.78;
        this.pushTrail(_vA.set(mx, 1.0, this.attacker.root.position.z));

        for (let g = 0; g < this.afterimageMeshes.length; g++) {
          const gm = this.afterimageMeshes[g];
          gm.visible = true;
          gm.position.set(mx - (g + 1) * 1.35, 1.0, this.attacker.root.position.z);
        }

        // Lateral speed tracking camera
        _camPos.set(mx + 2.5, 1.45, 5.2);
        _camLook.set(mx + 1.5, 1.1, this.attacker.root.position.z);
        targetFov = 62;
      } else {
        // High-speed directional flash repositions encircling bewildered opponent!
        const slot = Math.floor((t - 6.0) * 4.5);
        const ang = slot * 1.55;
        const rad = 3.2;
        const mx = this.defenderAnchor.x + Math.cos(ang) * rad;
        const mz = Math.sin(ang) * rad;
        this.attacker.root.position.set(mx, 0, mz);
        this.attacker.root.rotation.y = Math.atan2(this.defenderAnchor.x - mx, -mz);
        this.defender.head.rotation.y = Math.sin(t * 14) * 0.95;
        this.pushTrail(_vA.set(mx, 1.0, mz));

        for (let g = 0; g < this.afterimageMeshes.length; g++) {
          const ga = (slot - g - 1) * 1.55;
          const gm = this.afterimageMeshes[g];
          gm.visible = true;
          gm.position.set(this.defenderAnchor.x + Math.cos(ga) * rad, 1.0, Math.sin(ga) * rad);
        }
        _camPos.set(this.defenderAnchor.x - 4.5 + p * 2, 2.2, 5.5);
        _camLook.set(this.defenderAnchor.x, 1.1, 0);
        targetFov = 54;
      }
      if (Math.floor(t * 3) !== this.lastComboHitIdx && t > 4.1) {
        this.lastComboHitIdx = Math.floor(t * 3);
        this.audio.playElectricDash();
      }
    }
    // ---------------- SCENE 3: COMBO RELÂMPAGO — 8 FULL-BODY ANIMATED HITS (8 - 14s) ----------------
    else if (t < 14.0) {
      const comboT = t - 8.0; // 0 .. 6.0s -> 8 hits of 0.75s each!
      const hitIdx = Math.min(7, Math.floor(comboT / 0.75));
      const hp = clamp01((comboT - hitIdx * 0.75) / 0.75);
      const dx = this.defenderAnchor.x;

      if (hitIdx + 100 !== this.lastComboHitIdx) {
        this.lastComboHitIdx = hitIdx + 100;
        this.audio.playElectricPunchHit(hitIdx === 5 || hitIdx === 7);
        this.hudEffects.flashAlpha = 0.32;
      }

      // Reset neutral limbs before each specific martial-arts hit pose
      resetRigJoints(this.attacker);
      resetRigJoints(this.defender);

      let mx = dx - 1.25;
      let my = 0;
      let mz = 0;
      let defY = 0;

      switch (hitIdx) {
        case 0: // 1. Soco frontal
          mx = dx - 1.25;
          this.attacker.torso.rotation.y = 0.65;
          this.attacker.rightShoulder.rotation.x = -1.65;
          this.defender.torso.rotation.x = -0.45 * Math.sin(hp * Math.PI);
          break;
        case 1: // 2. Deslocamento para trás do adversário
          mx = dx + 1.35;
          this.attacker.torso.rotation.x = 0.45;
          this.attacker.leftShoulder.rotation.x = -1.1;
          this.defender.head.rotation.y = 0.9;
          break;
        case 2: // 3. Chute lateral
          mx = dx + 1.25;
          this.attacker.torso.rotation.z = -0.38;
          this.attacker.rightHip.rotation.x = -1.65;
          this.attacker.rightKnee.rotation.x = 0.1;
          this.defender.torso.rotation.x = 0.52 * Math.sin(hp * Math.PI);
          break;
        case 3: // 4. Soco ascendente (uppercut)
          mx = dx - 1.1;
          this.attacker.torso.rotation.x = -0.25;
          this.attacker.rightShoulder.rotation.x = -2.55;
          defY = Math.sin(hp * Math.PI) * 2.4;
          this.defender.torso.rotation.x = -0.55;
          break;
        case 4: // 5. Deslocamento aéreo
          mx = dx - 0.8;
          my = 2.8;
          defY = 2.2;
          this.attacker.torso.rotation.x = 0.55;
          this.attacker.leftKnee.rotation.x = 1.2;
          break;
        case 5: // 6. Golpe descendente (axe slam)
          mx = dx - 0.9;
          my = 2.6 * (1 - hp);
          defY = 2.2 * (1 - hp);
          this.attacker.rightShoulder.rotation.x = -2.4 + hp * 2.2;
          this.attacker.leftShoulder.rotation.x = -2.4 + hp * 2.2;
          this.defender.pelvis.rotation.x = -0.45;
          break;
        case 6: { // 7. Sequência de socos rápidos
          const jab = Math.sin(hp * Math.PI * 8);
          mx = dx - 1.15;
          this.attacker.torso.rotation.y = jab * 0.65;
          this.attacker.leftShoulder.rotation.x = -1.55 + jab * 0.7;
          this.attacker.rightShoulder.rotation.x = -1.55 - jab * 0.7;
          this.defender.torso.rotation.x = -0.32 + jab * 0.18;
          this.defender.head.rotation.y = jab * 0.55;
          break;
        }
        case 7: // 8. Chute que lança o adversário para cima!
          mx = dx - 1.2;
          this.attacker.torso.rotation.x = -0.35;
          this.attacker.rightHip.rotation.x = -2.15;
          this.attacker.rightKnee.rotation.x = 0.08;
          defY = hp * 5.2;
          this.defender.pelvis.rotation.x = -0.85 * hp;
          break;
      }

      this.attacker.root.position.set(mx, my, mz);
      this.attacker.root.rotation.y = Math.atan2(dx - mx, -mz);
      this.defender.root.position.set(dx, defY, 0);
      this.pushTrail(_vA.set(mx, my + 1.0, mz));

      for (let g = 0; g < this.afterimageMeshes.length; g++) {
        this.afterimageMeshes[g].visible = g < 3;
        this.afterimageMeshes[g].position.set(mx - Math.sign(dx - mx) * (g + 1) * 0.65, my + 1.0, mz);
      }

      // Dynamic martial-arts cinema camera cutting cleanly on each hit!
      const cutAngle = (hitIdx * 1.15) % (Math.PI * 2);
      _camPos.set(dx + Math.cos(cutAngle) * 4.4, 1.45 + defY * 0.45, Math.sin(cutAngle) * 4.4);
      _camLook.set(dx, 1.05 + defY * 0.55, 0);
      targetFov = 50;
      shake = 0.24;
      this.hudEffects.speedLinesAlpha = 0.65;
    }
    // ---------------- SCENE 4: PUNHO DO RELÂMPAGO (14 - 19s) ----------------
    else if (t < 19.0) {
      for (const gm of this.afterimageMeshes) gm.visible = false;
      const dx = this.defenderAnchor.x;

      if (t < 16.2) {
        // Sky lightning bolts strike Miguel feeding his blazing right fist!
        const chargeP = smoothstep(14.0, 16.2, t);
        if (!this.chargeBoltPlayed) {
          this.chargeBoltPlayed = true;
          this.audio.playThunderCrack(1.1);
        }
        resetRigJoints(this.attacker);
        this.attacker.root.position.set(dx - 9.5, 0, 0);
        this.attacker.root.rotation.y = Math.PI / 2;
        this.attacker.torso.rotation.y = -0.62;
        this.attacker.rightShoulder.rotation.set(-1.35, 0, -0.35);
        this.attacker.rightElbow.rotation.x = -0.95;

        this.fistChargeSphere.visible = true;
        this.fistChargeSphere.position.set(dx - 9.8, 1.28, 0.42);
        this.fistChargeSphere.scale.setScalar(0.35 + chargeP * 1.15 + Math.sin(t * 36) * 0.12);

        // Sky lightning strikes straight into Miguel!
        for (let i = 0; i < this.skyBolts.length; i++) {
          this.skyBolts[i].visible = true;
          _vA.set(dx - 9.5 + (i - 1.5) * 4.5, 65, (i - 1.5) * 3.5);
          _vB.set(dx - 9.5, 1.3, 0);
          updateJaggedBolt(this.skyBolts[i], _vA, _vB, 2.4, Math.floor(t * 24) + i * 19);
        }

        // Defender lands dazed on the wet avenue
        const landY = Math.max(0, 5.2 * (1 - smoothstep(14.0, 15.0, t)));
        this.defender.root.position.set(dx, landY, 0);

        // Close-up orbiting Miguel's supercharged electrified right fist!
        _camPos.set(dx - 8.1, 1.38, 1.45 - chargeP * 0.4);
        _camLook.set(dx - 9.6, 1.28, 0.25);
        targetFov = 36;
        shake = 0.22 + chargeP * 0.25;
      } else {
        // Miguel accelerates and delivers PUNHO DO RELÂMPAGO ripping down the avenue!
        const dashP = smoothstep(16.2, 16.95, t);
        const post = smoothstep(16.95, 19.0, t);
        const mx = THREE.MathUtils.lerp(dx - 9.5, dx - 1.1, dashP);
        this.attacker.root.position.set(mx, 0, 0);
        this.attacker.torso.rotation.y = 0.72;
        this.attacker.rightShoulder.rotation.set(-1.62, 0, 0);
        this.attacker.rightElbow.rotation.x = -0.05;
        this.fistChargeSphere.visible = dashP < 0.98;
        this.fistChargeSphere.position.set(mx + 0.85, 1.25, 0);

        for (const sb of this.skyBolts) sb.visible = post < 0.45;

        if (t >= 16.95 && !this.finalPunchPlayed) {
          this.finalPunchPlayed = true;
          this.audio.playThunderCrack(1.55);
          this.audio.playElectricPunchHit(true);
          this.hudEffects.flashAlpha = 0.96;
        }
        if (t >= 17.4 && !this.impactApplied) {
          this.impactApplied = true;
          this.callbacks.onImpactApplyDamage();
        }

        if (t >= 16.95) {
          this.streetBeamMesh.visible = post < 0.82;
          this.streetBeamMesh.position.set(dx + 44, 1.8, 0);
          this.streetBeamMesh.scale.set(1 + post * 1.4, 1, 1 + post * 1.4);
          this.shockRing.visible = post < 0.85;
          this.shockRing.position.set(dx + post * 38, 1.6, 0);
          this.shockRing.scale.setScalar(1 + post * 10);

          // Opponent blasted far down the electrified street!
          this.defender.root.position.set(dx + post * 48, Math.sin(Math.min(1, post * 1.6) * Math.PI) * 3.8, 0);
          this.defender.pelvis.rotation.x = -1.35;
          shake = (1 - post) * 1.35;
          this.hudEffects.speedLinesAlpha = (1 - post) * 0.9;
        } else {
          this.hudEffects.speedLinesAlpha = 0.85;
        }

        _camPos.set(dx - 8.5 + post * 18, 2.8 + post * 3.5, 9.5 + post * 6);
        _camLook.set(dx + post * 22, 1.5, 0);
        targetFov = 58;
      }
    }
    // ---------------- SCENE 5: FINALIZAÇÃO (19 - 22s) ----------------
    else {
      this.streetBeamMesh.visible = false;
      this.shockRing.visible = false;
      this.fistChargeSphere.visible = false;
      for (const sb of this.skyBolts) sb.visible = false;

      // Miguel stands composed, slowly opening his hand as city lights stabilize
      this.attacker.torso.rotation.y = damp(this.attacker.torso.rotation.y, 0.12, 6, dt);
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, -0.35, 6, dt), 0, -0.15);
      this.attacker.rightElbow.rotation.x = damp(this.attacker.rightElbow.rotation.x, -0.55, 6, dt);

      const closeP = smoothstep(19.0, 21.6, t);
      _camPos.set(mPos.x + 2.3 - closeP * 0.65, this.atkHeight * 0.86, 0.95 - closeP * 0.35);
      _camLook.set(mPos.x, this.atkHeight * 0.85, 0);
      targetFov = 35;
    }

    // Update GPU-Instanced Rain Streaks
    for (let i = 0; i < this.rainPos.length; i++) {
      const rp = this.rainPos[i];
      rp.y -= 32 * dt;
      if (rp.y < 0) rp.y = 42;
      _mat4.makeTranslation(rp.x, rp.y, rp.z);
      this.rainInst.setMatrixAt(i, _mat4);
    }
    this.rainInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-11 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.fov = damp(this.camera.fov, targetFov, 8, dt);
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
// MIGUEL TORRES — SUPERATAQUE 2: DRAGÃO DO JULGAMENTO CELESTIAL (22s · 35% Max HP ONCE)
// Raijin — Dragão Celestial do Trovão (200m sculpted articulated 3D dragon)
// Exclusive Stage: Planície da Tempestade Eterna
// ============================================================================
export class MiguelDragaoJulgamentoCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new MiguelElectroAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  // Sculpted 200m Raijin 3D Dragon
  private readonly raijin: RaijinDragonModel;

  // Multi-layer Volumetric Storm Clouds (able to part radially during roar & impact!)
  private readonly stormVortexGroup = new THREE.Group();
  private readonly cloudLayers: { mesh: THREE.Mesh; basePos: THREE.Vector3; speed: number }[] = [];
  private readonly cloudChamberMat: THREE.MeshStandardMaterial;

  // Lighting Rig (synced with thunder & dragon illumination inside clouds)
  private readonly flashLight: THREE.PointLight;
  private readonly dragonCloudLight: THREE.PointLight;
  private readonly keyLight: THREE.DirectionalLight;

  // Dynamic Lightning Pools (Convergence streams, Sky-to-Dragon, Ground Impact Branches, Miguel Body Arcs)
  private readonly convergenceBolts: THREE.Line[] = [];
  private readonly externalBolts: THREE.Line[] = [];
  private readonly miguelBodyBolts: THREE.Line[] = [];

  // Roar Pressure Wave & Catastrophic Impact VFX
  private readonly roarWaveRing: THREE.Mesh;
  private readonly impactPillar: THREE.Mesh;
  private readonly impactCorePillar: THREE.Mesh;
  private readonly impactDome: THREE.Mesh;
  private readonly shockWaveRing: THREE.Mesh;
  private readonly dustWaveRing: THREE.Mesh;
  private readonly groundCrackGroup = new THREE.Group();

  // GPU-Instanced Torrential Rain, Hurled Impact Boulders & Rising Dissolution Fragments
  private readonly rainInst: THREE.InstancedMesh;
  private readonly rainPos: THREE.Vector3[] = [];
  private readonly boulderInst: THREE.InstancedMesh;
  private readonly boulderSeeds: { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Vector3; scale: number }[] = [];
  private readonly dissolveInst: THREE.InstancedMesh;
  private readonly dissolveSeeds: { offset: THREE.Vector3; velY: number; swirl: number; scale: number }[] = [];

  private readonly miguelPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderPos = new THREE.Vector3(64, 0, 0);
  private readonly defenderTargetPos = new THREE.Vector3(64, 1.2, 0);
  private readonly atkHeight: number;
  private readonly defHeight: number;

  private stormPlayed = false;
  private birthFlashPlayed = false;
  private roarPlayed = false;
  private divePlayed = false;
  private impactTriggered = false;
  private finaleFlashPlayed = false;
  private camInit = false;
  private lastCamShot = -1;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#147CFF',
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
    this.defenderTargetPos.set(this.defenderPos.x, this.defHeight * 0.65, 0);

    this.savedBg = scene.background;
    this.savedFog = scene.fog;
    this.savedCamFar = camera.far;
    this.savedCamFov = camera.fov;

    const budget = getElementalQualityBudget(quality);

    // Swap immediately to exclusive stage: Planície da Tempestade Eterna
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x040914);
    this.scene.fog = new THREE.FogExp2(0x071226, 0.00145);
    this.camera.far = Math.max(this.savedCamFar, 2600);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Cinematic Storm Lighting Rig (Key Moonlight + Cool Storm Hemi + Dynamic Thunder + Cloud Core Light)
    const hemi = new THREE.HemisphereLight(0x65d9ff, 0x081c35, 0.85);
    this.keyLight = new THREE.DirectionalLight(0xa9c4d9, 1.35);
    this.keyLight.position.set(-95, 160, 85);
    const rimLight = new THREE.DirectionalLight(0x147cff, 1.15);
    rimLight.position.set(110, 90, -120);
    this.flashLight = new THREE.PointLight(0xe8faff, 2.2, 520);
    this.flashLight.position.set(this.defenderPos.x, 125, 0);
    this.dragonCloudLight = new THREE.PointLight(0x65d9ff, 4.5, 240);
    this.dragonCloudLight.position.set(this.defenderPos.x, 150, 0);
    this.envGroup.add(hemi, this.keyLight, rimLight, this.flashLight, this.dragonCloudLight);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#02050d'],
          [0.38, '#081c35'],
          [0.72, '#0d2647'],
          [1, '#050c1a'],
        ],
        '#147CFF',
        0.22,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(1400, 32, 20)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // 2. Wet Reflective Mountainous Storm Plain
    const wetTex = createProceduralRockTextures(
      budget.texMain,
      { base: '#141e2e', vein: '#233247', strata: '#0b1322', crack: '#147CFF' },
      18,
      18,
    );
    this.textures.push(wetTex.map, wetTex.bumpMap, wetTex.roughnessMap);

    const plainMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: wetTex.map,
        bumpMap: wetTex.bumpMap,
        bumpScale: 0.42,
        roughnessMap: wetTex.roughnessMap,
        roughness: 0.24,
        metalness: 0.52,
      }),
    );
    const plain = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(1600, 1600)), plainMat);
    plain.rotation.x = -Math.PI / 2;
    this.envGroup.add(plain);

    // Sculpted Surrounding Storm Mountain Range & Foothill Outcrops
    const mntMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: wetTex.map,
        bumpMap: wetTex.bumpMap,
        bumpScale: 0.65,
        color: 0x162438,
        roughness: 0.82,
        metalness: 0.16,
      }),
    );
    for (let m = 0; m < 22; m++) {
      const ang = (m / 22) * Math.PI * 2;
      const dist = 290 + hash1(m * 13.7) * 240;
      const h = 115 + hash1(m * 7.9) * 195;
      const peak = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(78, 2, 2100 + m * 19, [1.5, h / 72, 1.35], 0.36)),
        mntMat,
      );
      peak.position.set(Math.cos(ang) * dist, h * 0.36, Math.sin(ang) * dist);
      this.envGroup.add(peak);
    }

    // Multi-Layer Volumetric Dark Storm Clouds (Strata at y = 105..215m so Raijin weaves through layers!)
    this.cloudChamberMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x07101f,
        emissive: 0x081c35,
        emissiveIntensity: 0.35,
        roughness: 0.96,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const upperCloudMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x0b1629,
        emissive: 0x147cff,
        emissiveIntensity: 0.14,
        roughness: 0.98,
        transparent: true,
        opacity: 0.84,
      }),
    );
    this.stormVortexGroup.position.set(this.defenderPos.x, 145, 0);
    const cloudCount = quality === 'ultra' ? 42 : quality === 'high' ? 32 : 22;
    const cloudGeoA = this.trackG(createSculptedRockGeometry(34, 1, 7001, [2.1, 0.56, 1.7], 0.32));
    const cloudGeoB = this.trackG(createSculptedRockGeometry(46, 1, 7009, [2.3, 0.5, 1.85], 0.28));

    for (let c = 0; c < cloudCount; c++) {
      const a = (c / cloudCount) * Math.PI * 2 + hash1(c * 5.3) * 0.4;
      const ring = c % 4;
      const r = 34 + ring * 44 + hash1(c * 11.1) * 24;
      const y = (ring - 1.5) * 26 + (hash1(c * 7.7) - 0.5) * 18;
      const cl = new THREE.Mesh(c % 2 === 0 ? cloudGeoA : cloudGeoB, c % 3 === 0 ? this.cloudChamberMat : upperCloudMat);
      const basePos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      cl.position.copy(basePos);
      cl.rotation.y = a;
      this.stormVortexGroup.add(cl);
      this.cloudLayers.push({ mesh: cl, basePos, speed: 0.18 + (c % 3) * 0.08 });
    }
    this.envGroup.add(this.stormVortexGroup);

    // 3. Instantiate the Brand-New 200m Sculpted Articulated Raijin Dragon!
    this.raijin = new RaijinDragonModel(quality);
    this.raijin.root.visible = false;
    this.envGroup.add(this.raijin.root);

    // 4. Lightning Pools (Converging Birth Streams, Branched External Storm Bolts, Miguel Subtle Body Arcs)
    const brightBoltMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0xe8faff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
      }),
    );
    const blueBoltMat = this.trackM(
      new THREE.LineBasicMaterial({
        color: 0x65d9ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      }),
    );
    const makeBolt = (ptsCount: number, mat: THREE.Material): THREE.Line => {
      const pts = Array.from({ length: ptsCount }, () => new THREE.Vector3());
      const l = new THREE.Line(this.trackG(new THREE.BufferGeometry().setFromPoints(pts)), mat);
      l.visible = false;
      l.frustumCulled = false;
      this.envGroup.add(l);
      return l;
    };

    const convCount = quality === 'low' ? 8 : 16;
    for (let i = 0; i < convCount; i++) {
      this.convergenceBolts.push(makeBolt(14, i % 2 === 0 ? brightBoltMat : blueBoltMat));
    }
    const extCount = quality === 'low' ? 6 : 12;
    for (let i = 0; i < extCount; i++) {
      this.externalBolts.push(makeBolt(14, i % 3 === 0 ? brightBoltMat : blueBoltMat));
    }
    for (let i = 0; i < 5; i++) {
      this.miguelBodyBolts.push(makeBolt(9, i % 2 === 0 ? brightBoltMat : blueBoltMat));
    }

    // 5. Roar Pressure Wave & Catastrophic Impact Column / Shockwave / Cracked Terrain
    this.roarWaveRing = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(6.5, 0.85, 12, 42)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0x65d9ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.roarWaveRing.visible = false;
    this.envGroup.add(this.roarWaveRing);

    this.impactPillar = new THREE.Mesh(
      this.trackG(new THREE.CylinderGeometry(16, 22, 340, 24, 1, true)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0x147cff,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.impactPillar.position.set(this.defenderPos.x, 170, 0);
    this.impactPillar.visible = false;
    this.envGroup.add(this.impactPillar);

    this.impactCorePillar = new THREE.Mesh(
      this.trackG(new THREE.CylinderGeometry(7.5, 10.5, 340, 20, 1, true)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe8faff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.impactCorePillar.position.set(this.defenderPos.x, 170, 0);
    this.impactCorePillar.visible = false;
    this.envGroup.add(this.impactCorePillar);

    this.impactDome = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(16, 26, 18)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0x65d9ff,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.impactDome.position.set(this.defenderPos.x, 4, 0);
    this.impactDome.visible = false;
    this.envGroup.add(this.impactDome);

    this.shockWaveRing = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(12, 1.8, 12, 48)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0xe8faff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.shockWaveRing.rotation.x = Math.PI / 2;
    this.shockWaveRing.position.set(this.defenderPos.x, 2.5, 0);
    this.shockWaveRing.visible = false;
    this.envGroup.add(this.shockWaveRing);

    this.dustWaveRing = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(16, 4.5, 10, 36)),
      this.trackM(
        new THREE.MeshStandardMaterial({
          color: 0x3b4d63,
          roughness: 1,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        }),
      ),
    );
    this.dustWaveRing.rotation.x = Math.PI / 2;
    this.dustWaveRing.position.set(this.defenderPos.x, 3.2, 0);
    this.dustWaveRing.visible = false;
    this.envGroup.add(this.dustWaveRing);

    // Sculpted Glowing Impact Crater & Radial Ground Fissure Cracks
    this.groundCrackGroup.position.set(this.defenderPos.x, 0.16, 0);
    this.groundCrackGroup.visible = false;
    const crackGlowMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0x65d9ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const craterRing = new THREE.Mesh(this.trackG(new THREE.RingGeometry(4, 48, 36)), crackGlowMat);
    craterRing.rotation.x = -Math.PI / 2;
    this.groundCrackGroup.add(craterRing);
    for (let f = 0; f < 14; f++) {
      const ang = (f / 14) * Math.PI * 2 + hash1(f * 3.7) * 0.25;
      const len = 36 + hash1(f * 11.3) * 52;
      const fissure = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(1.1 + hash1(f) * 1.4, len)), crackGlowMat);
      fissure.rotation.x = -Math.PI / 2;
      fissure.rotation.z = ang;
      fissure.position.set(Math.sin(ang) * (len * 0.5), 0.05, Math.cos(ang) * (len * 0.5));
      this.groundCrackGroup.add(fissure);
    }
    this.envGroup.add(this.groundCrackGroup);

    // 6. GPU-Instanced Rain, Hurled Impact Boulders & Rising Dissolution Electric Fragments
    const rainCount = Math.min(1100, budget.rainCount);
    this.rainInst = new THREE.InstancedMesh(
      this.trackG(new THREE.CylinderGeometry(0.022, 0.022, 2.8, 4)),
      this.trackM(new THREE.MeshBasicMaterial({ color: 0xa9c4d9, transparent: true, opacity: 0.3, depthWrite: false })),
      rainCount,
    );
    this.rainInst.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainPos.push(
        new THREE.Vector3(-45 + hash1(i * 11.3) * 210, hash1(i * 7.1) * 115, (hash1(i * 17.7) - 0.5) * 160),
      );
    }
    this.envGroup.add(this.rainInst);

    const boulderCount = Math.max(40, Math.floor(110 * budget.particleScale));
    this.boulderInst = new THREE.InstancedMesh(
      this.trackG(createSculptedRockGeometry(1.4, 1, 8801, [1.2, 0.85, 1.0], 0.34)),
      mntMat,
      boulderCount,
    );
    this.boulderInst.frustumCulled = false;
    for (let i = 0; i < boulderCount; i++) {
      const a = hash1(i * 19.3) * Math.PI * 2;
      const spd = 22 + hash1(i * 7.1) * 48;
      this.boulderSeeds.push({
        pos: new THREE.Vector3(this.defenderPos.x + Math.cos(a) * 6, 1.2, Math.sin(a) * 6),
        vel: new THREE.Vector3(Math.cos(a) * spd, 18 + hash1(i * 13.7) * 44, Math.sin(a) * spd),
        rot: new THREE.Vector3(hash1(i * 3.1) * 6, hash1(i * 5.7) * 6, hash1(i * 9.3) * 6),
        scale: 0.5 + hash1(i * 23.1) * 2.2,
      });
    }
    this.envGroup.add(this.boulderInst);

    const dissolveCount = Math.max(200, Math.floor(650 * budget.particleScale));
    this.dissolveInst = new THREE.InstancedMesh(
      this.trackG(new THREE.OctahedronGeometry(0.55, 0)),
      this.trackM(
        new THREE.MeshBasicMaterial({
          color: 0x65d9ff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      dissolveCount,
    );
    this.dissolveInst.frustumCulled = false;
    for (let i = 0; i < dissolveCount; i++) {
      const a = hash1(i * 17.3) * Math.PI * 2;
      const r = 4 + hash1(i * 11.9) * 58;
      this.dissolveSeeds.push({
        offset: new THREE.Vector3(Math.cos(a) * r, 3 + hash1(i * 5.3) * 75, Math.sin(a) * r),
        velY: 32 + hash1(i * 13.1) * 68,
        swirl: (hash1(i * 7.9) - 0.5) * 3.5,
        scale: 0.45 + hash1(i * 29.3) * 1.8,
      });
    }
    this.envGroup.add(this.dissolveInst);

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.copy(this.miguelPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startElectricBed();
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
    let targetFov = 50;
    let shotId = 0;
    let cloudPartPush = 0;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 7, dt);
    this.hudEffects.vignetteAlpha = 0.24;
    this.hudEffects.fadeBlackAlpha = t > 21.25 ? smoothstep(21.25, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.14;

    // Spin volumetric storm clouds & sync ambient thunder illumination
    this.stormVortexGroup.rotation.y = t * 0.24;
    const ambientThunder = Math.sin(t * 23) * Math.sin(t * 7.3) > 0.72 ? 5.2 : 0;
    this.flashLight.intensity = 2.0 + ambientThunder;
    this.cloudChamberMat.emissiveIntensity = 0.25 + ambientThunder * 0.14;

    // Subtle electric arcs across Miguel's body during activation & finale
    const showMiguelArcs = t < 4.5 || t >= 19.6;
    for (let i = 0; i < this.miguelBodyBolts.length; i++) {
      const b = this.miguelBodyBolts[i];
      b.visible = showMiguelArcs;
      if (showMiguelArcs) {
        const a = t * 7 + i * 1.3;
        _vA.set(this.miguelPos.x + Math.cos(a) * 0.45, 0.35 + (i % 3) * 0.42, Math.sin(a) * 0.45);
        _vB.set(this.miguelPos.x + Math.cos(a + 2.1) * 0.5, 0.9 + (i % 2) * 0.65, Math.sin(a + 2.1) * 0.5);
        updateJaggedBolt(b, _vA, _vB, 0.22, Math.floor(t * 26) + i * 19);
      }
    }

    // Hide transient pools by default; enable explicitly per scene
    for (const b of this.convergenceBolts) b.visible = false;
    for (const b of this.externalBolts) b.visible = false;
    this.roarWaveRing.visible = false;

    // =========================================================================
    // CENA 1 — FORMAÇÃO DA TEMPESTADE (0 – 4 SEGUNDOS)
    // =========================================================================
    if (t < 4.0) {
      if (!this.stormPlayed) {
        this.stormPlayed = true;
        this.audio.playThunderCrack(1.15);
        this.audio.playWindGust(4.2, 0.36, 580);
      }
      this.raijin.root.visible = false;
      this.attacker.rightShoulder.rotation.set(-2.92, 0, -0.18);
      this.attacker.torso.rotation.x = -0.14;

      // Thousands of storm discharges converging toward the dense central storm chamber overhead!
      const chamberCenter = _vC.set(this.defenderPos.x, 148, 0);
      for (let i = 0; i < this.convergenceBolts.length; i++) {
        const bolt = this.convergenceBolts[i];
        bolt.visible = true;
        const a = (i / this.convergenceBolts.length) * Math.PI * 2 + t * 0.65;
        const r = 135 + (i % 3) * 45;
        _vA.set(chamberCenter.x + Math.cos(a) * r, 165 + Math.sin(a * 2) * 30, Math.sin(a) * r);
        updateJaggedBolt(bolt, _vA, chamberCenter, 9.5, Math.floor(t * 22) + i * 17);
      }

      if (t < 1.55) {
        shotId = 1;
        const p = smoothstep(0, 1.55, t);
        _camPos.set(this.miguelPos.x + 8.5 - p * 3.5, 2.2 + p * 0.6, 8.2 - p * 3.2);
        _camLook.set(this.miguelPos.x + 14 * (1 - p), 24 * (1 - p) + this.atkHeight * 0.85, 0);
        targetFov = 54 - p * 8;
      } else {
        // Dramatic push-in to Miguel's face as he speaks: "Que o céu decida."
        shotId = 2;
        const p = smoothstep(1.55, 4.0, t);
        _camPos.set(this.miguelPos.x + 2.35 - p * 0.72, this.atkHeight * 0.87, 0.92 - p * 0.32);
        _camLook.set(this.miguelPos.x, this.atkHeight * 0.86, 0);
        targetFov = 34 - p * 4;
      }
      shake = 0.14;
    }

    // =========================================================================
    // CENA 2 — NASCIMENTO DO DRAGÃO (4 – 8 SEGUNDOS)
    // =========================================================================
    else if (t < 8.0) {
      const p = clamp01((t - 4.0) / 4.0);
      this.raijin.root.visible = true;

      // Progressive formation: ONLY eyes open in pitch-dark clouds (4.0-5.1s), then lightning reveals skull,
      // then horns -> snout -> jaw -> neck -> trunk -> limbs -> 60m tail condense progressively!
      const eyelidOpen = smoothstep(4.05, 4.95, t);
      const formationProgress =
        t < 5.05 ? 0.06 : 0.1 + smoothstep(5.05, 7.9, t) * 0.9;

      if (t >= 5.1 && !this.birthFlashPlayed) {
        this.birthFlashPlayed = true;
        this.hudEffects.flashAlpha = 0.68;
        this.audio.playThunderCrack(1.3);
      }

      // Raijin emerges steadily forward out of the dark cloud chamber along a sinuous ascending/gliding path
      const emergeDist = smoothstep(5.1, 8.0, t) * 58;
      this.raijin.poseSpineAlongPath((dist, out) => {
        const s = dist / 182;
        const ang = -0.35 - dist * 0.0095;
        const r = 92 + Math.sin(dist * 0.065 + t * 2.4) * 9;
        const y = 148 - emergeDist * 0.2 + Math.sin(dist * 0.055 + t * 2.2) * 11 + s * 18;
        out.set(this.defenderPos.x + Math.cos(ang) * r - emergeDist * 0.35, y, Math.sin(ang) * r);
      });

      this.raijin.applyAnimation({
        time: t,
        mode: 'forming',
        jawOpen: smoothstep(5.8, 7.4, t) * 0.22,
        eyelidOpen,
        pupilConstriction: 0.4 + p * 0.25,
        eyeGlow: 1.1 + smoothstep(4.2, 5.2, t) * 1.1,
        throatCharge: smoothstep(5.5, 7.6, t) * 0.28,
        formationProgress,
        dissolutionProgress: 0,
        electricIntensity: 1.25,
        targetWorldPos: this.defenderTargetPos,
      });

      this.raijin.getHeadWorldPosition(_vA);
      this.raijin.getHeadWorldForward(_vFwd);
      this.dragonCloudLight.position.copy(_vA);
      this.dragonCloudLight.intensity = t < 5.05 ? 0.6 : 5.8;

      // Converging electric streams pouring straight into the forming 3D dragon mesh!
      for (let i = 0; i < this.convergenceBolts.length; i++) {
        const bolt = this.convergenceBolts[i];
        bolt.visible = true;
        const a = (i / this.convergenceBolts.length) * Math.PI * 2 + t * 1.1;
        const r = 68 + (i % 3) * 26;
        _vB.set(_vA.x + Math.cos(a) * r, _vA.y + 38 + Math.sin(a) * 22, _vA.z + Math.sin(a) * r);
        updateJaggedBolt(bolt, _vB, _vA, 8.2, Math.floor(t * 24) + i * 23);
      }

      // Camera frames ONLY the glowing eyes emerging from dark storm clouds, then pulls back as head & body materialize!
      shotId = 3;
      const pull = smoothstep(5.15, 8.0, t);
      const distFront = THREE.MathUtils.lerp(24, 62, pull);
      const sideOff = THREE.MathUtils.lerp(4, 28, pull);
      _camPos.copy(_vA).addScaledVector(_vFwd, distFront);
      _camPos.x += sideOff;
      _camPos.y += THREE.MathUtils.lerp(2.5, -8, pull);
      this.raijin.getEyesCenterWorldPosition(_camLook);
      targetFov = THREE.MathUtils.lerp(36, 54, pull);
      shake = 0.22;
    }

    // =========================================================================
    // CENA 3 — REVELAÇÃO COLOSSAL (8 – 12 SEGUNDOS)
    // =========================================================================
    else if (t < 12.0) {
      const p = clamp01((t - 8.0) / 4.0);
      this.raijin.root.visible = true;

      // 200m Raijin weaves gracefully through multiple cloud layers illuminating them from within!
      const baseAng = -0.35 + p * 2.15;
      this.raijin.poseSpineAlongPath((dist, out) => {
        const a = baseAng - dist * 0.0115;
        const r = 98 + Math.sin(dist * 0.058 - t * 3.1) * 12;
        const y = 132 + Math.sin(dist * 0.048 - t * 2.6) * 22;
        out.set(this.defenderPos.x + Math.cos(a) * r, y, Math.sin(a) * r);
      });

      this.raijin.applyAnimation({
        time: t,
        mode: 'flight',
        jawOpen: 0.14 + Math.sin(t * 3.2) * 0.05,
        eyelidOpen: 1.0,
        pupilConstriction: 0.55,
        eyeGlow: 1.5,
        throatCharge: 0.22,
        formationProgress: 1.0,
        dissolutionProgress: 0,
        electricIntensity: 1.1,
        targetWorldPos: this.defenderTargetPos,
      });

      this.raijin.getHeadWorldPosition(_vA);
      this.raijin.getHeadWorldForward(_vFwd);
      this.dragonCloudLight.position.copy(_vA);
      this.dragonCloudLight.intensity = 7.2;

      // Layer 3 external discharges linking Raijin to the storm cloud layers
      for (let i = 0; i < this.externalBolts.length; i++) {
        const bolt = this.externalBolts[i];
        bolt.visible = true;
        const ba = i * 0.9 + t * 0.8;
        _vB.set(this.defenderPos.x + Math.cos(ba) * 120, 185, Math.sin(ba) * 120);
        updateJaggedBolt(bolt, _vB, _vA, 11.0, Math.floor(t * 22) + i * 19);
      }

      if (t < 9.75) {
        // Extreme close-up tracking Raijin's sculpted eyes, brow armor, antlers & electric scales!
        shotId = 4;
        const cu = clamp01((t - 8.0) / 1.75);
        this.raijin.getEyesCenterWorldPosition(_camLook);
        _camPos.copy(_vA).addScaledVector(_vFwd, 19.5 - cu * 3.5);
        _camPos.x += Math.cos(t * 0.8) * 9.5;
        _camPos.y += 2.8;
        targetFov = 38;
      } else {
        // Sweeping wide shot showcasing the full 200m serpentine dragon dwarfing the tiny opponent below!
        shotId = 5;
        const wp = smoothstep(9.75, 12.0, t);
        _camPos.set(
          this.defenderPos.x + THREE.MathUtils.lerp(36, 138, wp),
          THREE.MathUtils.lerp(6.5, 48, wp),
          THREE.MathUtils.lerp(32, 165, wp),
        );
        _camLook.set(this.defenderPos.x, THREE.MathUtils.lerp(95, 118, wp), 0);
        targetFov = 64;
      }
      shake = 0.24;
    }

    // =========================================================================
    // CENA 4 — RUGIDO DO TROVÃO (12 – 15 SEGUNDOS)
    // =========================================================================
    else if (t < 15.0) {
      const p = clamp01((t - 12.0) / 3.0);
      this.raijin.root.visible = true;

      // Miguel points decisively straight at the opponent!
      this.attacker.rightShoulder.rotation.set(-1.58, 0, 0);
      this.attacker.rightElbow.rotation.x = -0.05;
      this.attacker.torso.rotation.x = 0.08;

      if (t >= 13.15 && !this.roarPlayed) {
        this.roarPlayed = true;
        this.audio.playDragonThunderRoar();
        this.audio.playSeismicBoom(0.9);
        this.hudEffects.flashAlpha = 0.48;
      }

      // Raijin coils high above opponent, turning head directly toward opponent & opening jaw to FULL 80°!
      const coilAng = 1.8 + p * 0.55;
      this.raijin.poseSpineAlongPath((dist, out) => {
        if (dist < 14) {
          // Head & anterior neck crane decisively downward toward the opponent!
          const frac = dist / 14;
          const neckBaseX = this.defenderPos.x + Math.cos(coilAng) * 76;
          const neckBaseZ = Math.sin(coilAng) * 76;
          out.set(
            THREE.MathUtils.lerp(this.defenderPos.x + 28, neckBaseX, frac),
            THREE.MathUtils.lerp(116, 124, frac),
            THREE.MathUtils.lerp(22, neckBaseZ, frac),
          );
        } else {
          const d = dist - 14;
          const a = coilAng - d * 0.0125;
          const r = 76 + Math.sin(d * 0.06 + t * 2.5) * 10;
          const y = 124 + Math.sin(d * 0.05 + t * 2.2) * 14 + d * 0.14;
          out.set(this.defenderPos.x + Math.cos(a) * r, y, Math.sin(a) * r);
        }
      });

      const jawOpen = smoothstep(12.35, 13.45, t) * (1 - smoothstep(14.7, 15.0, t) * 0.15);
      const throatCharge = smoothstep(12.5, 13.6, t);
      this.raijin.applyAnimation({
        time: t,
        mode: 'roar',
        jawOpen,
        eyelidOpen: 1.0,
        pupilConstriction: 0.55 + smoothstep(12.2, 13.2, t) * 0.42, // Sharp lock-on constriction!
        eyeGlow: 1.55 + p * 0.95,
        throatCharge,
        formationProgress: 1.0,
        dissolutionProgress: 0,
        electricIntensity: 1.4,
        targetWorldPos: this.defenderTargetPos,
      });

      this.raijin.getHeadWorldPosition(_vA);
      this.raijin.getHeadWorldForward(_vFwd);
      this.dragonCloudLight.position.copy(_vA);
      this.dragonCloudLight.intensity = 7.5 + throatCharge * 5.0;

      // Pressure wave expanding outward from Raijin's roaring jaws, physically pushing nearby clouds away!
      if (t >= 13.15) {
        const rp = clamp01((t - 13.15) / 1.75);
        cloudPartPush = Math.sin(rp * Math.PI) * 38;
        this.roarWaveRing.visible = true;
        this.roarWaveRing.position.copy(_vA).addScaledVector(_vFwd, 12 + rp * 35);
        this.roarWaveRing.lookAt(_vB.copy(this.roarWaveRing.position).add(_vFwd));
        this.roarWaveRing.scale.setScalar(0.8 + rp * 7.8);
        (this.roarWaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.78;
      }

      // Stray thunderbolts hammering the plain around the opponent
      for (let i = 0; i < Math.min(6, this.externalBolts.length); i++) {
        const bolt = this.externalBolts[i];
        bolt.visible = true;
        const ba = i * 1.15 + Math.floor(t * 2.5);
        _vB.set(this.defenderPos.x + Math.cos(ba) * 38, 160, Math.sin(ba) * 38);
        _vC.set(this.defenderPos.x + Math.cos(ba) * 18, 0.2, Math.sin(ba) * 18);
        updateJaggedBolt(bolt, _vB, _vC, 8.5, Math.floor(t * 24) + i * 29);
      }

      if (t < 12.85) {
        // Cut to Miguel pointing decisively at the opponent
        shotId = 6;
        _camPos.set(this.miguelPos.x + 3.6, 1.62, 2.35);
        _camLook.set(this.miguelPos.x + 0.5, 1.38, 0);
        targetFov = 42;
      } else {
        // Dramatic FRONTAL CLOSE-UP of Raijin's 80-degree roaring mouth, bluish-ivory fangs & throat lightning!
        shotId = 7;
        const rZoom = smoothstep(12.85, 14.8, t);
        _camPos.copy(_vA).addScaledVector(_vFwd, 24.5 - rZoom * 4.5);
        _camPos.y -= 1.8;
        _camLook.copy(_vA).addScaledVector(_vFwd, 5.5);
        _camLook.y -= 1.2;
        targetFov = 46 + rZoom * 10;
        shake = 0.25 + throatCharge * 0.55;
      }
    }

    // =========================================================================
    // CENA 5 — MERGULHO CELESTIAL (15 – 19 SEGUNDOS)
    // =========================================================================
    else if (t < 19.0) {
      const slashP = smoothstep(15.0, 15.55, t);
      const diveP = smoothstep(15.5, 17.2, t);
      const post = smoothstep(17.2, 19.0, t);

      // Miguel violently slashes his hand downward!
      this.attacker.rightShoulder.rotation.set(THREE.MathUtils.lerp(-1.58, 0.22, slashP), 0, -0.1);
      this.attacker.torso.rotation.x = THREE.MathUtils.lerp(0.08, 0.28, slashP);

      if (t >= 15.45 && !this.divePlayed) {
        this.divePlayed = true;
        this.audio.playWindGust(2.2, 0.46, 980);
        this.audio.playThunderCrack(1.3);
      }

      // 200m Raijin plunges head-first down a graceful curving lightning dive straight onto the opponent!
      const diveEase = diveP * diveP;
      const headY = THREE.MathUtils.lerp(156, 3.2, diveEase);
      this.raijin.root.visible = t < 18.95;
      this.raijin.poseSpineAlongPath((dist, out) => {
        const spiralA = dist * 0.042 + t * 3.4;
        const spiralR = Math.min(28, dist * 0.16) * (1 - Math.exp(-dist * 0.045));
        out.set(
          this.defenderPos.x + Math.cos(spiralA) * spiralR,
          headY + dist * 0.94,
          Math.sin(spiralA) * spiralR,
        );
      }, t * 0.8);

      // Jaws open wide on final approach; front clawed legs advance forward in predatory attack posture!
      this.raijin.applyAnimation({
        time: t,
        mode: 'dive',
        jawOpen: 0.38 + smoothstep(16.2, 17.15, t) * 0.62,
        eyelidOpen: 1.0,
        pupilConstriction: 0.96,
        eyeGlow: 2.4,
        throatCharge: 0.75 + diveP * 0.25,
        formationProgress: 1.0,
        dissolutionProgress: post * 0.28,
        electricIntensity: 1.5,
        targetWorldPos: this.defenderTargetPos,
        attackPosture: 1.0,
      });

      this.raijin.getHeadWorldPosition(_vA);
      this.dragonCloudLight.position.copy(_vA);
      this.dragonCloudLight.intensity = 10.0;

      // Exact Visual Contact Impact at t = 17.2s -> EXACT 35% Max HP ONCE!
      if (t >= 17.2 && !this.impactTriggered) {
        this.impactTriggered = true;
        this.audio.playThunderCrack(1.85);
        this.audio.playSeismicBoom(1.65);
        this.hudEffects.flashAlpha = 0.98;
        this.impactPillar.visible = true;
        this.impactCorePillar.visible = true;
        this.impactDome.visible = true;
        this.shockWaveRing.visible = true;
        this.dustWaveRing.visible = true;
        this.groundCrackGroup.visible = true;
        this.callbacks.onImpactApplyDamage();
      }

      if (t >= 17.2) {
        cloudPartPush = 55 + post * 55;
        this.impactPillar.scale.set(1 + post * 1.45, 1, 1 + post * 1.45);
        this.impactCorePillar.scale.set(1 + post * 0.75, 1, 1 + post * 0.75);
        this.impactDome.scale.setScalar(1 + post * 6.8);
        this.shockWaveRing.scale.setScalar(1 + post * 11.5);
        (this.shockWaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - post) * 0.88;
        this.dustWaveRing.scale.setScalar(1 + post * 8.5);
        (this.dustWaveRing.material as THREE.MeshStandardMaterial).opacity = (1 - post) * 0.56;
        this.groundCrackGroup.scale.setScalar(0.85 + post * 1.45);

        // Branched radial ground-to-sky lightning bolts erupting from impact crater!
        for (let i = 0; i < this.externalBolts.length; i++) {
          const bolt = this.externalBolts[i];
          bolt.visible = true;
          const ba = (i / this.externalBolts.length) * Math.PI * 2 + t * 0.5;
          const rad = 28 + post * 95;
          _vB.set(this.defenderPos.x, 12 + (i % 3) * 35, 0);
          _vC.set(this.defenderPos.x + Math.cos(ba) * rad, i % 2 === 0 ? 0.3 : 120, Math.sin(ba) * rad);
          updateJaggedBolt(bolt, _vB, _vC, 12.5, Math.floor(t * 28) + i * 31);
        }

        this.defender.pelvis.rotation.x = -1.35;
        this.defender.root.position.set(
          this.defenderPos.x + post * 14,
          Math.sin(Math.min(1, post * 1.9) * Math.PI) * 4.2,
          0,
        );
        shake = Math.max(0.4, (1 - post) * 2.1);
        this.hudEffects.speedLinesAlpha = (1 - post) * 0.92;
      } else {
        this.hudEffects.speedLinesAlpha = diveP * 0.88;
        shake = 0.25 + diveP * 0.55;
      }

      // Multi-angle Hollywood dive choreography (Section 12):
      // 15.0–15.55s: Miguel slashing hand down
      // 15.55–16.05s: Behind Raijin's head looking down at opponent
      // 16.05–16.55s: Lateral full-body shot showing all 200m curving down
      // 16.55–17.2s: Terrified opponent looking straight up at open descending jaws
      // 17.2–19.0s: Grand distant panoramic shot of the catastrophic sky-to-ground impact!
      if (t < 15.55) {
        shotId = 8;
        _camPos.set(this.miguelPos.x + 3.4, 1.55, 2.2);
        _camLook.set(this.miguelPos.x + 0.3, 1.25, 0);
        targetFov = 44;
      } else if (t < 16.05) {
        shotId = 9;
        _camPos.set(_vA.x - 10, _vA.y + 24, _vA.z - 16);
        _camLook.copy(this.defenderPos);
        targetFov = 64;
      } else if (t < 16.55) {
        shotId = 10;
        _camPos.set(this.defenderPos.x - 105, Math.max(45, headY + 28), 115);
        _camLook.set(this.defenderPos.x, Math.max(30, headY + 25), 0);
        targetFov = 62;
      } else if (t < 17.2) {
        shotId = 11;
        _camPos.set(this.defenderPos.x + 4.5, this.defHeight * 1.05, 5.2);
        _camLook.set(this.defenderPos.x, Math.max(6, headY), 0);
        targetFov = 68;
      } else {
        shotId = 12;
        _camPos.set(this.defenderPos.x - 118 - post * 34, 42 + post * 32, 118 + post * 28);
        _camLook.set(this.defenderPos.x, 48, 0);
        targetFov = 66;
      }
    }

    // =========================================================================
    // CENA 6 — DISSOLUÇÃO DO DRAGÃO (19 – 22 SEGUNDOS)
    // =========================================================================
    else {
      const p = clamp01((t - 19.0) / 3.0);
      const dissP = clamp01((t - 19.0) / 1.55);

      this.impactPillar.visible = p < 0.28;
      this.impactCorePillar.visible = p < 0.24;
      this.impactDome.visible = p < 0.26;
      this.shockWaveRing.visible = false;
      this.dustWaveRing.visible = p < 0.45;
      cloudPartPush = (1 - p) * 60;

      // Raijin dissolves progressively into thousands of rising glowing electric fragments drifting to the clouds!
      this.raijin.root.visible = dissP < 0.96;
      if (this.raijin.root.visible) {
        this.raijin.applyAnimation({
          time: t,
          mode: 'dissolving',
          jawOpen: 0.45 * (1 - dissP),
          eyelidOpen: 1 - dissP * 0.5,
          pupilConstriction: 0.6,
          eyeGlow: 1.8 * (1 - dissP),
          throatCharge: 0.4 * (1 - dissP),
          formationProgress: 1.0,
          dissolutionProgress: 0.28 + dissP * 0.72,
          electricIntensity: 1.2 * (1 - dissP * 0.5),
          targetWorldPos: null,
        });
      }

      // One final lightning bolt flashes across the storm plain illuminating Miguel's serious face!
      if (t >= 20.55 && !this.finaleFlashPlayed) {
        this.finaleFlashPlayed = true;
        this.hudEffects.flashAlpha = 0.58;
        this.audio.playThunderCrack(0.75);
      }

      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, 0.06, 6, dt), 0, -0.15);
      this.attacker.torso.rotation.x = damp(this.attacker.torso.rotation.x, 0, 6, dt);

      if (t < 20.15) {
        // Watch thousands of glowing electric fragments ascending skyward back into the clouds
        shotId = 13;
        const ap = clamp01((t - 19.0) / 1.15);
        _camPos.set(this.defenderPos.x - 85, 28 + ap * 24, 92);
        _camLook.set(this.defenderPos.x, 45 + ap * 55, 0);
        targetFov = 58;
      } else {
        // Intimate close-up on Miguel's face with subtle electric discharges across his body!
        shotId = 14;
        const cp = smoothstep(20.15, 21.8, t);
        _camPos.set(this.miguelPos.x + 2.15 - cp * 0.45, this.atkHeight * 0.87, 0.82 - cp * 0.28);
        _camLook.set(this.miguelPos.x, this.atkHeight * 0.86, 0);
        targetFov = 34;
      }
    }

    // Apply physical outward cloud displacement during Roar & Impact
    for (let i = 0; i < this.cloudLayers.length; i++) {
      const cl = this.cloudLayers[i];
      const len = Math.hypot(cl.basePos.x, cl.basePos.z) || 1;
      const push = cloudPartPush * (1.2 - Math.min(0.6, len / 240));
      cl.mesh.position.set(
        cl.basePos.x + (cl.basePos.x / len) * push,
        cl.basePos.y + Math.sin(t * cl.speed + i) * 3.5,
        cl.basePos.z + (cl.basePos.z / len) * push,
      );
    }

    // Update GPU-Instanced Torrential Rain
    const rainActive = t < 20.2;
    for (let i = 0; i < this.rainPos.length; i++) {
      const rp = this.rainPos[i];
      rp.y -= 52 * dt;
      if (rp.y < 0) rp.y = 115;
      _mat4.makeTranslation(rp.x, rainActive ? rp.y : -300, rp.z);
      this.rainInst.setMatrixAt(i, _mat4);
    }
    this.rainInst.instanceMatrix.needsUpdate = true;

    // Update Hurled Impact Boulders (t >= 17.2s)
    const impactElapsed = Math.max(0, t - 17.2);
    for (let i = 0; i < this.boulderSeeds.length; i++) {
      const b = this.boulderSeeds[i];
      if (t < 17.2 || t > 20.2) {
        _mat4.makeScale(0, 0, 0);
      } else {
        const bx = b.pos.x + b.vel.x * impactElapsed;
        const by = Math.max(0.5, b.pos.y + b.vel.y * impactElapsed - 16 * impactElapsed * impactElapsed);
        const bz = b.pos.z + b.vel.z * impactElapsed;
        _euler.set(
          b.rot.x + impactElapsed * 2.4,
          b.rot.y + impactElapsed * 1.9,
          b.rot.z + impactElapsed * 2.1,
        );
        _quat.setFromEuler(_euler);
        _scale.setScalar(b.scale);
        _mat4.compose(_vA.set(bx, by, bz), _quat, _scale);
      }
      this.boulderInst.setMatrixAt(i, _mat4);
    }
    this.boulderInst.instanceMatrix.needsUpdate = true;

    // Update Rising Electric Dissolution Fragments (t >= 17.2s -> soaring skyward in Scene 6!)
    const dissElapsed = Math.max(0, t - 18.6);
    for (let i = 0; i < this.dissolveSeeds.length; i++) {
      const d = this.dissolveSeeds[i];
      if (t < 18.6) {
        _mat4.makeScale(0, 0, 0);
      } else {
        const ang = dissElapsed * d.swirl;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const rx = d.offset.x * ca - d.offset.z * sa;
        const rz = d.offset.x * sa + d.offset.z * ca;
        const ry = (d.offset.y + d.velY * dissElapsed) % 210;
        const sc = d.scale * Math.max(0.15, 1 - (t - 19.0) * 0.25);
        _scale.set(sc * 0.55, sc * 2.4, sc * 0.55);
        _mat4.compose(_vA.set(this.defenderPos.x + rx, ry, rz), _quat.identity(), _scale);
      }
      this.dissolveInst.setMatrixAt(i, _mat4);
    }
    this.dissolveInst.instanceMatrix.needsUpdate = true;

    // Snap camera immediately on clean editorial shot cuts; damp smoothly within each continuous shot!
    if (!this.camInit || shotId !== this.lastCamShot) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
      this.lastCamShot = shotId;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9.5 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.fov = damp(this.camera.fov, targetFov, 7.5, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camLook);
  }

  public dispose(): void {
    this.audio.dispose();
    this.raijin.dispose();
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
