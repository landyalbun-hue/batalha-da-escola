import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  ArticulatedStoneArmRig,
  buildColossalStoneArm,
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

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

interface FallingRock {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  active: boolean;
}

class GabrielGeoAudio extends ElementalAudioBase {
  private rumbleOsc: OscillatorNode | null = null;
  private rumbleGain: GainNode | null = null;

  public startSeismicAmbience(): void {
    if (this.rumbleOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = this.trackSource(ctx.createOscillator());
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(38, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.9);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.rumbleOsc = osc;
    this.rumbleGain = g;
  }

  public setRumbleLevel(level01: number): void {
    if (!this.ctx || !this.rumbleGain || !this.rumbleOsc) return;
    const now = this.ctx.currentTime;
    this.rumbleGain.gain.setTargetAtTime(0.04 + clamp01(level01) * 0.24, now, 0.08);
    this.rumbleOsc.frequency.setTargetAtTime(34 + clamp01(level01) * 24, now, 0.08);
  }

  public playRockGrind(duration = 2.2, intensity = 0.35): void {
    this.playNoiseBurst({
      duration,
      gain: intensity,
      filterType: 'bandpass',
      freqStart: 220,
      freqEnd: 95,
      q: 1.6,
      attack: 0.12,
    });
    this.playTone({ type: 'sawtooth', freqStart: 62, freqEnd: 34, duration: duration * 0.85, gain: intensity * 0.45, attack: 0.08 });
  }
}

// ============================================================================
// GABRIEL ROCHA — SUPERATAQUE 1: PUNHOS DOS TITÃS (22s · 25% Max HP ONCE)
// Exclusive Stage: Cânion dos Colossos
// ============================================================================
export class GabrielPunhosTitasCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new GabrielGeoAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  private readonly leftArm: ArticulatedStoneArmRig;
  private readonly rightArm: ArticulatedStoneArmRig;
  private readonly uppercutArm: ArticulatedStoneArmRig;
  private readonly leftCrackMesh: THREE.Mesh;
  private readonly rightCrackMesh: THREE.Mesh;
  private readonly centerCrackMesh: THREE.Mesh;
  private readonly shockwaveRing: THREE.Mesh;
  private readonly uppercutShockRing: THREE.Mesh;

  private readonly orbitRocksInst: THREE.InstancedMesh;
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly dustInst: THREE.InstancedMesh;
  private readonly debrisPool: FallingRock[] = [];
  private readonly dustPool: FallingRock[] = [];

  private readonly gabrielPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderBasePos = new THREE.Vector3(24, 0, 0);
  private readonly defHeight: number;
  private readonly atkHeight: number;

  private stompPlayed = false;
  private armsPlayed = false;
  private crushPlayed = false;
  private uppercutPlayed = false;
  private impactApplied = false;
  private crumblePlayed = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#ea580c',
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

    this.defHeight = computeRigHeight(defender);
    this.atkHeight = computeRigHeight(attacker);

    this.savedBg = scene.background;
    this.savedFog = scene.fog;
    this.savedCamFar = camera.far;
    this.savedCamFov = camera.fov;

    const budget = getElementalQualityBudget(quality);
    const detail = quality === 'ultra' ? 2 : quality === 'low' ? 1 : 2;

    // Swap immediately to exclusive stage: Cânion dos Colossos
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0xd96b27);
    this.scene.fog = new THREE.FogExp2(0xc46028, 0.0028);
    this.camera.far = Math.max(this.savedCamFar, 1600);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Lighting & Orange Sunset Sky Dome + Volumetric Sunbeams
    const hemi = new THREE.HemisphereLight(0xffb870, 0x5c2c16, 1.35);
    const sun = new THREE.DirectionalLight(0xffcf92, 2.05);
    sun.position.set(-90, 120, 70);
    const rim = new THREE.DirectionalLight(0xff7a2f, 0.9);
    rim.position.set(110, 40, -80);
    this.envGroup.add(hemi, sun, rim);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#431407'],
          [0.25, '#9a3412'],
          [0.52, '#ea580c'],
          [0.78, '#fb923c'],
          [1, '#fed7aa'],
        ],
        '#ffedd5',
        0.24,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(820, 28, 18)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // Volumetric sunlight shafts piercing the canyon rim
    const beamMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffd29d,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 5; i++) {
      const shaft = new THREE.Mesh(this.trackG(new THREE.ConeGeometry(22 + i * 5, 190, 14, 1, true)), beamMat);
      shaft.position.set(-40 + i * 32, 72, -35 + (i % 2) * 28);
      shaft.rotation.z = -0.45;
      shaft.rotation.x = 0.15;
      this.envGroup.add(shaft);
    }

    // 2. High-Resolution Striated Red Canyon PBR Rock Textures
    const canyonTex = createProceduralRockTextures(
      budget.texMain,
      { base: '#9e4727', vein: '#c2653b', strata: '#7c3219', crack: '#2e1107' },
      12,
      12,
    );
    this.textures.push(canyonTex.map, canyonTex.bumpMap, canyonTex.roughnessMap);

    const armTex = createProceduralRockTextures(
      budget.texSub,
      { base: '#7c3a21', vein: '#b45a33', strata: '#592514', crack: '#1f0b04' },
      3,
      3,
    );
    this.textures.push(armTex.map, armTex.bumpMap, armTex.roughnessMap);

    const floorMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: canyonTex.map,
        bumpMap: canyonTex.bumpMap,
        bumpScale: 0.45,
        roughnessMap: canyonTex.roughnessMap,
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    const armRockMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: armTex.map,
        bumpMap: armTex.bumpMap,
        bumpScale: 0.6,
        roughnessMap: armTex.roughnessMap,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );
    const darkRockMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x5c2b19,
        bumpMap: armTex.bumpMap,
        bumpScale: 0.65,
        roughness: 0.94,
        metalness: 0.06,
      }),
    );
    const crystalMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );

    // Cracked Canyon Floor
    const ground = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(760, 760, 28, 28)), floorMat);
    ground.rotation.x = -Math.PI / 2;
    this.envGroup.add(ground);

    // Monumental Reddish Canyon Walls, Cliffs & Rock Formations
    const wallSeeds = 26;
    for (let i = 0; i < wallSeeds; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const xPos = -140 + Math.floor(i / 2) * 32 + (hash1(i * 7.3) - 0.5) * 14;
      const zPos = side * (48 + hash1(i * 11.1) * 65);
      const h = 42 + hash1(i * 17.9) * 85;
      const cliff = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(24 + hash1(i * 5.1) * 16, detail, 300 + i * 19, [1.3, h / 24, 1.15], 0.32)),
        i % 3 === 0 ? darkRockMat : floorMat,
      );
      cliff.position.set(xPos, h * 0.42, zPos);
      this.envGroup.add(cliff);
    }
    // Distant Monumental Red Mountain Spires on horizon
    for (let m = 0; m < 10; m++) {
      const ang = (m / 10) * Math.PI * 2;
      const dist = 260 + hash1(m * 13.7) * 110;
      const peak = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(65, 2, 500 + m * 23, [1.4, 2.2 + hash1(m * 9.1), 1.3], 0.34)),
        darkRockMat,
      );
      peak.position.set(Math.cos(ang) * dist, 55, Math.sin(ang) * dist);
      this.envGroup.add(peak);
    }

    // 3. Glowing Tectonic Fissures & Shockwave Rings
    const crackMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    const makeCrack = (r: number) => {
      const m = new THREE.Mesh(this.trackG(new THREE.RingGeometry(r * 0.25, r, 24)), crackMat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.08;
      m.visible = false;
      this.envGroup.add(m);
      return m;
    };
    this.leftCrackMesh = makeCrack(9.5);
    this.leftCrackMesh.position.set(this.defenderBasePos.x, 0.08, -16);
    this.rightCrackMesh = makeCrack(9.5);
    this.rightCrackMesh.position.set(this.defenderBasePos.x, 0.08, 16);
    this.centerCrackMesh = makeCrack(12.5);
    this.centerCrackMesh.position.set(this.defenderBasePos.x + 12, 0.08, 0);

    const waveMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.shockwaveRing = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(2.2, 0.38, 10, 40)), waveMat);
    this.shockwaveRing.rotation.x = Math.PI / 2;
    this.shockwaveRing.visible = false;
    this.envGroup.add(this.shockwaveRing);

    this.uppercutShockRing = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(4.5, 0.65, 10, 40)), waveMat);
    this.uppercutShockRing.rotation.x = Math.PI / 2;
    this.uppercutShockRing.visible = false;
    this.envGroup.add(this.uppercutShockRing);

    // 4. Three Articulated 25m Giant Stone Arms (Left, Right, Underground Uppercut!)
    this.leftArm = buildColossalStoneArm(armRockMat, darkRockMat, crystalMat, detail, -1, (g) => this.trackG(g));
    this.rightArm = buildColossalStoneArm(armRockMat, darkRockMat, crystalMat, detail, 1, (g) => this.trackG(g));
    this.uppercutArm = buildColossalStoneArm(armRockMat, darkRockMat, crystalMat, detail, 1, (g) => this.trackG(g));

    this.leftArm.root.position.set(this.defenderBasePos.x, -28, -17);
    this.rightArm.root.position.set(this.defenderBasePos.x, -28, 17);
    this.uppercutArm.root.position.set(this.defenderBasePos.x + 12, -32, 0);
    this.uppercutArm.setFistCurl(1);
    this.envGroup.add(this.leftArm.root, this.rightArm.root, this.uppercutArm.root);

    // 5. GPU-Instanced Floating Orbit Rocks, Flying Boulders & Volumetric Dust Clouds
    const smallRockGeo = this.trackG(createSculptedRockGeometry(0.45, 1, 88, [1.2, 0.85, 1.0], 0.35));
    this.orbitRocksInst = new THREE.InstancedMesh(smallRockGeo, armRockMat, 42);
    this.envGroup.add(this.orbitRocksInst);

    const debrisCount = Math.min(360, budget.debrisCount);
    this.debrisInst = new THREE.InstancedMesh(smallRockGeo, armRockMat, debrisCount);
    this.envGroup.add(this.debrisInst);
    for (let i = 0; i < debrisCount; i++) {
      this.debrisPool.push({
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(hash1(i) * 6, hash1(i * 3) * 6, 0),
        rotVel: new THREE.Vector3((hash1(i * 5) - 0.5) * 6, (hash1(i * 7) - 0.5) * 6, (hash1(i * 9) - 0.5) * 6),
        scale: 0.4 + hash1(i * 11) * 2.1,
        active: false,
      });
    }

    const dustGeo = this.trackG(new THREE.DodecahedronGeometry(1.8, 1));
    const dustMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xd6a074,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    const dustCount = Math.max(40, Math.floor(110 * budget.particleScale));
    this.dustInst = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    this.envGroup.add(this.dustInst);
    for (let i = 0; i < dustCount; i++) {
      this.dustPool.push({
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(0.4, 0.6, 0.3),
        scale: 1,
        active: false,
      });
    }

    // Position real fighters cleanly facing each other along +X
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.copy(this.gabrielPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderBasePos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startSeismicAmbience();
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

  private spawnBurst(origin: THREE.Vector3, count: number, speed: number, minScale = 0.6, maxScale = 2.6): void {
    let spawned = 0;
    for (const r of this.debrisPool) {
      if (spawned >= count) break;
      r.active = true;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.9);
      r.pos.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6));
      r.vel.set(Math.cos(a) * spd, speed * (0.5 + Math.random() * 1.05), Math.sin(a) * spd);
      r.scale = minScale + Math.random() * (maxScale - minScale);
      spawned++;
    }
    let dustSpawned = 0;
    for (const d of this.dustPool) {
      if (dustSpawned >= Math.min(35, count)) break;
      d.active = true;
      const a = Math.random() * Math.PI * 2;
      d.pos.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 3, (Math.random() - 0.5) * 8));
      d.vel.set(Math.cos(a) * (4 + Math.random() * 12), 3 + Math.random() * 9, Math.sin(a) * (4 + Math.random() * 12));
      d.scale = 1.6 + Math.random() * 3.8;
      dustSpawned++;
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let shake = 0;
    let targetFov = 46;

    // Reset transient HUD cues
    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 7, dt);
    this.hudEffects.vignetteAlpha = 0.22;
    this.hudEffects.fadeBlackAlpha = t > 21.15 ? smoothstep(21.15, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.14;

    // Floating stones around Gabriel (Scene 1..4)
    const orbitFade = smoothstep(0.6, 2.2, t) * (1 - smoothstep(18.5, 20.5, t));
    for (let i = 0; i < 42; i++) {
      const ang = t * (0.9 + (i % 5) * 0.25) + (i / 42) * Math.PI * 2;
      const rad = 1.8 + (i % 7) * 0.55;
      const h = 0.4 + ((i * 0.37 + t * 0.4) % 3.2);
      _pos.set(this.gabrielPos.x + Math.cos(ang) * rad, orbitFade > 0.01 ? h : -40, this.gabrielPos.z + Math.sin(ang) * rad);
      _euler.set(t * 1.4 + i, t * 1.1, i);
      _quat.setFromEuler(_euler);
      _scale.setScalar((0.25 + (i % 4) * 0.16) * orbitFade);
      _mat4.compose(_pos, _quat, _scale);
      this.orbitRocksInst.setMatrixAt(i, _mat4);
    }
    this.orbitRocksInst.instanceMatrix.needsUpdate = true;

    // ---------------- SCENE 1: ATIVAÇÃO (0 - 3s) ----------------
    if (t < 3.0) {
      const stompP = smoothstep(0.9, 1.35, t);
      if (t >= 1.25 && !this.stompPlayed) {
        this.stompPlayed = true;
        this.audio.playSeismicBoom(0.85);
        this.hudEffects.flashAlpha = 0.42;
        this.spawnBurst(this.gabrielPos, 45, 11, 0.3, 1.1);
      }
      // Gabriel stomps right foot & clenches fists
      this.attacker.rightHip.rotation.x = Math.sin(stompP * Math.PI) * -0.95;
      this.attacker.rightKnee.rotation.x = Math.sin(stompP * Math.PI) * 1.1;
      this.attacker.leftShoulder.rotation.x = damp(this.attacker.leftShoulder.rotation.x, -0.55, 10, dt);
      this.attacker.rightShoulder.rotation.x = damp(this.attacker.rightShoulder.rotation.x, -0.55, 10, dt);
      this.attacker.leftElbow.rotation.x = -1.25;
      this.attacker.rightElbow.rotation.x = -1.25;

      // Seismic shockwave expands across canyon
      if (t >= 1.25) {
        const wp = clamp01((t - 1.25) / 1.4);
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(this.gabrielPos.x, 0.25, this.gabrielPos.z);
        this.shockwaveRing.scale.setScalar(1 + wp * 26);
        shake = (1 - wp) * 0.55;
      }

      // Close-up on Gabriel's determined face pulling slightly back on stomp
      const pull = smoothstep(1.2, 2.9, t);
      _camPos.set(this.gabrielPos.x + 1.9 + pull * 2.2, this.atkHeight * 0.88 - pull * 0.12, 0.65 + pull * 1.6);
      _camLook.set(this.gabrielPos.x, this.atkHeight * 0.84, 0);
      targetFov = 36 + pull * 8;
      this.audio.setRumbleLevel(0.45);
    }
    // ---------------- SCENE 2: MANIFESTAÇÃO DOS BRAÇOS (3 - 8s) ----------------
    else if (t < 8.0) {
      const p = clamp01((t - 3.0) / 5.0);
      this.shockwaveRing.visible = false;
      if (!this.armsPlayed) {
        this.armsPlayed = true;
        this.audio.playSeismicBoom(1.0);
        this.audio.playRockGrind(4.2, 0.42);
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x, 1, -16), 70, 18, 0.6, 2.4);
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x, 1, 16), 70, 18, 0.6, 2.4);
      }

      // Gabriel slams both palms down on canyon floor
      const slamP = smoothstep(3.0, 3.65, t);
      this.attacker.torso.rotation.x = damp(this.attacker.torso.rotation.x, 0.72 * slamP, 12, dt);
      this.attacker.leftShoulder.rotation.x = -1.45 * slamP;
      this.attacker.rightShoulder.rotation.x = -1.45 * slamP;
      this.attacker.pelvis.position.y = this.attacker.basePelvisY - 0.24 * slamP;

      // Cracks open & two 25m stone arms emerge from z = -17 and z = +17
      const rise = smoothstep(3.5, 6.8, t);
      const curl = smoothstep(6.2, 7.8, t);
      this.leftCrackMesh.visible = true;
      this.rightCrackMesh.visible = true;
      this.leftCrackMesh.scale.setScalar(0.3 + rise * 1.15);
      this.rightCrackMesh.scale.setScalar(0.3 + rise * 1.15);

      this.leftArm.root.position.set(this.defenderBasePos.x, -26 + rise * 26.5, -17);
      this.rightArm.root.position.set(this.defenderBasePos.x, -26 + rise * 26.5, 17);
      this.leftArm.shoulderPivot.rotation.set(0.28 * rise, 0, 0);
      this.rightArm.shoulderPivot.rotation.set(-0.28 * rise, 0, 0);
      this.leftArm.elbowPivot.rotation.x = 0.55 * rise;
      this.rightArm.elbowPivot.rotation.x = -0.55 * rise;
      this.leftArm.setFistCurl(curl);
      this.rightArm.setFistCurl(curl);

      // Defender looks alarmed from left to right
      this.defender.head.rotation.y = Math.sin(t * 4.5) * 0.75;
      shake = (1 - p) * 0.45 + 0.14;
      this.audio.setRumbleLevel(0.85);

      // Epic low-angle sweeping view revealing the 25m rocky arms erupting and clenching fists
      if (t < 4.3) {
        _camPos.set(this.gabrielPos.x + 3.4, 1.35, 3.1);
        _camLook.set(this.gabrielPos.x, 0.85, 0);
        targetFov = 46;
      } else {
        const sweep = smoothstep(4.3, 8.0, t);
        _camPos.set(this.defenderBasePos.x - 28 + sweep * 8, 5.5 + sweep * 13, 28 - sweep * 12);
        _camLook.set(this.defenderBasePos.x, 12 + sweep * 5, 0);
        targetFov = 54;
      }
    }
    // ---------------- SCENE 3: ESMAGAMENTO LATERAL (8 - 13s) ----------------
    else if (t < 13.0) {
      // Gabriel spreads arms wide, then violently slams both fists together!
      const windup = smoothstep(8.0, 10.2, t);
      const clap = smoothstep(10.2, 11.15, t);
      const recoil = smoothstep(11.4, 12.9, t);

      this.attacker.torso.rotation.x = damp(this.attacker.torso.rotation.x, 0.08, 10, dt);
      this.attacker.pelvis.position.y = damp(this.attacker.pelvis.position.y, this.attacker.basePelvisY, 10, dt);
      this.attacker.leftShoulder.rotation.z = THREE.MathUtils.lerp(1.35, -0.35, clap);
      this.attacker.rightShoulder.rotation.z = THREE.MathUtils.lerp(-1.35, 0.35, clap);
      this.attacker.leftShoulder.rotation.x = -1.15 * clap;
      this.attacker.rightShoulder.rotation.x = -1.15 * clap;

      // Giant 25m stone arms mirror Gabriel: draw wide -> slam straight onto defender from left & right!
      const armZ = THREE.MathUtils.lerp(18 + windup * 6, 4.4, clap * clap) + recoil * 4.5;
      this.leftArm.root.position.set(this.defenderBasePos.x, 0.5, -armZ);
      this.rightArm.root.position.set(this.defenderBasePos.x, 0.5, armZ);
      this.leftArm.shoulderPivot.rotation.set(0.75 + clap * 0.52, 0, 0);
      this.rightArm.shoulderPivot.rotation.set(-0.75 - clap * 0.52, 0, 0);
      this.leftArm.elbowPivot.rotation.x = 0.25;
      this.rightArm.elbowPivot.rotation.x = -0.25;
      this.leftArm.setFistCurl(1);
      this.rightArm.setFistCurl(1);

      if (t >= 11.05 && !this.crushPlayed) {
        this.crushPlayed = true;
        this.audio.playSeismicBoom(1.25);
        this.hudEffects.flashAlpha = 0.68;
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x, 4, 0), 120, 28, 0.7, 2.8);
      }

      if (t < 11.05) {
        // Defender looks frantically side-to-side realizing they're trapped
        this.defender.head.rotation.y = Math.sin(t * 9) * 0.9;
        this.defender.leftShoulder.rotation.x = -1.1;
        this.defender.rightShoulder.rotation.x = -1.1;
      } else {
        // Blasted backward along +X to x = defenderBasePos.x + 12 (waiting above 3rd arm!)
        const kb = smoothstep(11.05, 12.6, t);
        this.defender.root.position.set(
          this.defenderBasePos.x + kb * 12,
          Math.sin(kb * Math.PI) * 3.2,
          0,
        );
        this.defender.pelvis.rotation.x = -0.75 * Math.sin(kb * Math.PI);
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(this.defenderBasePos.x, 3.2, 0);
        this.shockwaveRing.scale.setScalar(1.5 + kb * 22);
        this.hudEffects.speedLinesAlpha = (1 - kb) * 0.7;
        shake = (1 - kb) * 1.1;
      }

      // Camera: quick cut to Gabriel's arms -> slow-mo lateral crush close-up
      if (t < 9.3) {
        _camPos.set(this.gabrielPos.x + 3.8, 1.8, 2.6);
        _camLook.set(this.gabrielPos.x, 1.35, 0);
        targetFov = 46;
      } else {
        const slowZoom = smoothstep(10.6, 11.6, t);
        _camPos.set(this.defenderBasePos.x - 19 + slowZoom * 5, 6.2 + slowZoom * 2, 16 - slowZoom * 4);
        _camLook.set(this.defenderBasePos.x + recoil * 8, 4.2, 0);
        targetFov = 54 - slowZoom * 10;
      }
      this.audio.setRumbleLevel(0.95);
    }
    // ---------------- SCENE 4: PUNHO SUBTERRÂNEO (13 - 18s) ----------------
    else if (t < 18.0) {
      const uppercutX = this.defenderBasePos.x + 12;
      this.shockwaveRing.visible = false;

      // Gabriel clenches right fist & performs upward uppercut motion
      const prep = smoothstep(13.0, 14.3, t);
      const punch = smoothstep(14.3, 15.1, t);
      this.attacker.rightShoulder.rotation.x = THREE.MathUtils.lerp(0.65 * prep, -2.75, punch);
      this.attacker.rightElbow.rotation.x = -0.35;
      this.attacker.torso.rotation.x = THREE.MathUtils.lerp(0.25 * prep, -0.25, punch);

      // Ground cracks directly under opponent
      this.centerCrackMesh.visible = true;
      this.centerCrackMesh.position.set(uppercutX, 0.09, 0);
      this.centerCrackMesh.scale.setScalar(0.35 + smoothstep(13.2, 14.6, t) * 1.45);

      // 3rd colossal stone arm erupts straight upward from underground!
      const erupt = smoothstep(14.35, 15.45, t);
      this.uppercutArm.root.position.set(uppercutX, -29 + erupt * 31.5, 0);
      this.uppercutArm.shoulderPivot.rotation.set(0, 0, 0);
      this.uppercutArm.elbowPivot.rotation.set(0, 0, 0);
      this.uppercutArm.setFistCurl(1);

      if (t >= 14.65 && !this.uppercutPlayed) {
        this.uppercutPlayed = true;
        this.audio.playSeismicBoom(1.45);
        this.hudEffects.flashAlpha = 0.88;
        this.spawnBurst(new THREE.Vector3(uppercutX, 3, 0), 180, 42, 0.8, 3.4);
      }

      // Launch opponent 150 meters skyward!
      if (t >= 14.75) {
        const launchP = clamp01((t - 14.75) / 2.85);
        const skyY = 150 * Math.pow(launchP, 0.72);
        this.defender.root.position.set(uppercutX + launchP * 14, skyY, 0);
        this.defender.pelvis.rotation.x = -1.25 - launchP * 4.2;
        this.defender.leftShoulder.rotation.x = -2.2;
        this.defender.rightShoulder.rotation.x = -2.2;

        this.uppercutShockRing.visible = true;
        this.uppercutShockRing.position.set(uppercutX, 6 + launchP * 24, 0);
        this.uppercutShockRing.scale.setScalar(1.2 + launchP * 16);
        this.hudEffects.speedLinesAlpha = 0.85 * (1 - launchP * 0.45);
        shake = Math.max(0.25, (1 - launchP) * 1.55);

        // Apply EXACT 25% Max HP ONCE at impact climax
        if (t >= 16.4 && !this.impactApplied) {
          this.impactApplied = true;
          this.callbacks.onImpactApplyDamage();
        }
      } else {
        this.defender.root.position.set(uppercutX, 0, 0);
        shake = 0.38;
      }

      // Camera: Gabriel uppercut -> erupting ground fist -> tracking opponent rising 150m into orange canyon sky!
      if (t < 14.2) {
        _camPos.set(this.gabrielPos.x + 3.2, 1.4, -2.5);
        _camLook.set(this.gabrielPos.x, 1.3, 0);
        targetFov = 42;
      } else if (t < 15.3) {
        _camPos.set(uppercutX - 24, 7.5, 22);
        _camLook.set(uppercutX, 14, 0);
        targetFov = 58;
      } else {
        const dy = this.defender.root.position.y;
        const dx = this.defender.root.position.x;
        _camPos.set(dx - 16, Math.max(10, dy - 7), 15);
        _camLook.set(dx, dy + this.defHeight * 0.45, 0);
        targetFov = 62;
      }
      this.audio.setRumbleLevel(1.0);
    }
    // ---------------- SCENE 5: FINALIZAÇÃO (18 - 22s) ----------------
    else {
      const p = clamp01((t - 18.0) / 4.0);
      this.uppercutShockRing.visible = false;

      // Opponent crashes down onto rocky terrain
      const fallP = clamp01((t - 18.0) / 1.05);
      const landY = 150 * Math.pow(1 - fallP, 2.2);
      this.defender.root.position.set(this.defenderBasePos.x + 18, landY, 0);
      if (fallP >= 0.98) {
        this.defender.pelvis.rotation.x = -Math.PI / 2 + 0.1;
        this.defender.pelvis.position.y = 0.24;
      }

      // Gabriel slowly closes hands -> all 3 giant stone arms shatter into hundreds of fragments
      if (t >= 18.7 && !this.crumblePlayed) {
        this.crumblePlayed = true;
        this.audio.playRockGrind(2.5, 0.36);
        this.audio.playSeismicBoom(0.75);
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x, 12, -14), 85, 22, 0.8, 2.6);
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x, 12, 14), 85, 22, 0.8, 2.6);
        this.spawnBurst(new THREE.Vector3(this.defenderBasePos.x + 12, 15, 0), 95, 24, 0.9, 2.8);
      }
      const dissolve = smoothstep(18.7, 20.1, t);
      const armScale = Math.max(0.001, 1 - dissolve);
      this.leftArm.root.scale.setScalar(armScale);
      this.rightArm.root.scale.setScalar(armScale);
      this.uppercutArm.root.scale.setScalar(armScale);
      this.leftArm.root.visible = armScale > 0.02;
      this.rightArm.root.visible = armScale > 0.02;
      this.uppercutArm.root.visible = armScale > 0.02;

      // Gabriel calm closing stance
      this.attacker.torso.rotation.x = damp(this.attacker.torso.rotation.x, 0.03, 8, dt);
      this.attacker.leftShoulder.rotation.set(damp(this.attacker.leftShoulder.rotation.x, -0.3, 8, dt), 0, 0.18);
      this.attacker.rightShoulder.rotation.set(damp(this.attacker.rightShoulder.rotation.x, -0.3, 8, dt), 0, -0.18);
      this.attacker.leftElbow.rotation.x = -0.65;
      this.attacker.rightElbow.rotation.x = -0.65;

      // Close-up moving smoothly to Gabriel's face for: "A própria terra luta comigo."
      if (t < 19.3) {
        _camPos.set(this.defenderBasePos.x - 16, 8, 22);
        _camLook.set(this.defenderBasePos.x + 10, 6, 0);
        targetFov = 50;
      } else {
        const closeP = smoothstep(19.3, 21.8, t);
        _camPos.set(this.gabrielPos.x + 2.4 - closeP * 0.7, this.atkHeight * 0.87, 0.85 - closeP * 0.35);
        _camLook.set(this.gabrielPos.x, this.atkHeight * 0.86, 0);
        targetFov = 34;
      }
      shake = (1 - p) * 0.32;
      this.audio.setRumbleLevel(0.2 * (1 - p));
    }

    // Update GPU-Instanced Falling Rocks & Volumetric Dust
    for (let i = 0; i < this.debrisPool.length; i++) {
      const r = this.debrisPool[i];
      if (!r.active) {
        _mat4.makeTranslation(0, -200, 0);
      } else {
        r.vel.y -= 28 * dt;
        r.pos.addScaledVector(r.vel, dt);
        if (r.pos.y < 0.3) {
          r.pos.y = 0.3;
          r.vel.multiplyScalar(0.35);
          r.vel.y = Math.abs(r.vel.y) * 0.25;
        }
        r.rot.x += r.rotVel.x * dt;
        r.rot.y += r.rotVel.y * dt;
        r.rot.z += r.rotVel.z * dt;
        _quat.setFromEuler(r.rot);
        _scale.setScalar(r.scale);
        _mat4.compose(r.pos, _quat, _scale);
      }
      this.debrisInst.setMatrixAt(i, _mat4);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.dustPool.length; i++) {
      const d = this.dustPool[i];
      if (!d.active) {
        _mat4.makeTranslation(0, -200, 0);
      } else {
        d.pos.addScaledVector(d.vel, dt);
        d.vel.multiplyScalar(1 - Math.min(0.8, dt * 1.1));
        d.scale += dt * 2.2;
        d.rot.y += dt * 0.6;
        _quat.setFromEuler(d.rot);
        _scale.setScalar(d.scale);
        _mat4.compose(d.pos, _quat, _scale);
      }
      this.dustInst.setMatrixAt(i, _mat4);
    }
    this.dustInst.instanceMatrix.needsUpdate = true;

    // Apply smooth camera + proportional seismic shake
    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-10 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.camera.position.z += (Math.random() - 0.5) * shake;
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
// GABRIEL ROCHA — SUPERATAQUE 2: TITÃ PRIMORDIAL (22s · 35% Max HP ONCE)
// Exclusive Stage: Vale das Montanhas Ancestrais
// ============================================================================
interface TitanAssemblePart {
  pivot: THREE.Group;
  targetLocalPos: THREE.Vector3;
  mountainStartPos: THREE.Vector3;
  delay: number;
}

export class GabrielTitaPrimordialCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: ElementalCinematicCallbacks;
  private readonly audio = new GabrielGeoAudio();

  private readonly envGroup = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly savedBg: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedCamFar: number;
  private readonly savedCamFov: number;

  // Valley Scenery
  private readonly sourceMountainGroup = new THREE.Group();
  private readonly mountainFissureMat: THREE.MeshBasicMaterial;
  private readonly waterfallMeshes: THREE.Mesh[] = [];
  private readonly distantTreesInst: THREE.InstancedMesh;
  private readonly treePositions: THREE.Vector3[] = [];
  private readonly gabrielPillar: THREE.Mesh;

  // 150m Articulated Primordial Mountain Titan
  private readonly titanRoot = new THREE.Group();
  private readonly titanHips = new THREE.Group();
  private readonly titanTorso = new THREE.Group();
  private readonly titanHead = new THREE.Group();
  private readonly titanJaw = new THREE.Group();
  private readonly titanLeftArm: ArticulatedStoneArmRig;
  private readonly titanRightArm: ArticulatedStoneArmRig;
  private readonly titanParts: TitanAssemblePart[] = [];

  // Impact VFX
  private readonly pressureRings: THREE.Mesh[] = [];
  private readonly craterGroup = new THREE.Group();
  private readonly seismicWaveMesh: THREE.Mesh;
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly debrisPool: FallingRock[] = [];
  private readonly dustInst: THREE.InstancedMesh;
  private readonly dustPool: FallingRock[] = [];

  private readonly gabrielPos = new THREE.Vector3(0, 0, 0);
  private readonly defenderPos = new THREE.Vector3(62, 0, 0);
  private readonly titanPos = new THREE.Vector3(-42, 0, 0);
  private readonly atkHeight: number;
  private readonly defHeight: number;

  private mountainSplitPlayed = false;
  private assemblePlayed = false;
  private punchSoundPlayed = false;
  private impactTriggered = false;
  private collapsePlayed = false;
  private camInit = false;

  public readonly hudEffects: ElementalCinematicHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#b45309',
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
    const detail = quality === 'ultra' ? 2 : 1;

    // Swap immediately to exclusive stage: Vale das Montanhas Ancestrais
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color(0x88b3d6);
    this.scene.fog = new THREE.FogExp2(0x9ab8cc, 0.0014);
    this.camera.far = Math.max(this.savedCamFar, 2600);
    this.camera.updateProjectionMatrix();
    this.scene.add(this.envGroup);

    // 1. Monumental Natural Daylight + Sky Dome
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b4d32, 1.35);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.0);
    sun.position.set(160, 240, 140);
    const rim = new THREE.DirectionalLight(0xf59e0b, 0.75);
    rim.position.set(-180, 90, -120);
    this.envGroup.add(hemi, sun, rim);

    const skyTex = this.trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#1e3a5f'],
          [0.35, '#4b82b4'],
          [0.72, '#9ec5e0'],
          [1, '#e8f1f8'],
        ],
        '#ffffff',
        0.38,
      ),
    );
    const sky = new THREE.Mesh(
      this.trackG(new THREE.SphereGeometry(1400, 28, 18)),
      this.trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.envGroup.add(sky);

    // 2. High-Res Mossy Granite & Valley Floor Textures
    const graniteTex = createProceduralRockTextures(
      budget.texMain,
      { base: '#635c54', vein: '#8c8376', strata: '#47423c', crack: '#1c1917', moss: '#3f6212' },
      4,
      4,
    );
    this.textures.push(graniteTex.map, graniteTex.bumpMap, graniteTex.roughnessMap);

    const valleyTex = createProceduralRockTextures(
      budget.texMain,
      { base: '#4d6b3c', vein: '#635a4b', strata: '#3f5a30', crack: '#2c3d22', moss: '#65a30d' },
      18,
      18,
    );
    this.textures.push(valleyTex.map, valleyTex.bumpMap, valleyTex.roughnessMap);

    const titanRockMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: graniteTex.map,
        bumpMap: graniteTex.bumpMap,
        bumpScale: 0.9,
        roughnessMap: graniteTex.roughnessMap,
        roughness: 0.9,
        metalness: 0.08,
      }),
    );
    const darkGraniteMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0x44403c,
        bumpMap: graniteTex.bumpMap,
        bumpScale: 0.95,
        roughness: 0.94,
        metalness: 0.06,
      }),
    );
    const amberCrystalMat = this.trackM(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.35,
      }),
    );
    const valleyFloorMat = this.trackM(
      new THREE.MeshStandardMaterial({
        map: valleyTex.map,
        bumpMap: valleyTex.bumpMap,
        bumpScale: 0.4,
        roughness: 0.92,
      }),
    );

    const ground = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(1800, 1800, 32, 32)), valleyFloorMat);
    ground.rotation.x = -Math.PI / 2;
    this.envGroup.add(ground);

    // Distant Ancestral Mountains & Animated Waterfalls
    const waterfallMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 340 + hash1(i * 17.3) * 260;
      const peakH = 140 + hash1(i * 9.7) * 190;
      const peak = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(95, 2, 700 + i * 31, [1.4, peakH / 90, 1.3], 0.35)),
        i % 2 === 0 ? titanRockMat : darkGraniteMat,
      );
      peak.position.set(Math.cos(ang) * dist, peakH * 0.42, Math.sin(ang) * dist);
      this.envGroup.add(peak);

      if (i % 4 === 1) {
        const wf = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(14, peakH * 0.78)), waterfallMat);
        wf.position.set(Math.cos(ang) * (dist - 55), peakH * 0.38, Math.sin(ang) * (dist - 55));
        wf.lookAt(0, peakH * 0.38, 0);
        this.envGroup.add(wf);
        this.waterfallMeshes.push(wf);
      }
    }

    // Low Valley Mist Clouds
    const cloudMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    for (let c = 0; c < 18; c++) {
      const cl = new THREE.Mesh(this.trackG(new THREE.SphereGeometry(28 + (c % 4) * 14, 12, 8)), cloudMat);
      cl.scale.set(2.4, 0.38, 1.4);
      cl.position.set(-280 + c * 42, 65 + (c % 3) * 22, (c % 2 === 0 ? -1 : 1) * (110 + (c % 5) * 32));
      this.envGroup.add(cl);
    }

    // Instanced Distant Pine Forest Trees (swaying on Titan punch!)
    const treeCount = Math.max(80, Math.floor(240 * budget.particleScale));
    const pineGeo = this.trackG(new THREE.ConeGeometry(4.2, 18, 7));
    pineGeo.translate(0, 9, 0);
    const pineMat = this.trackM(new THREE.MeshStandardMaterial({ color: 0x2d4c24, roughness: 0.92 }));
    this.distantTreesInst = new THREE.InstancedMesh(pineGeo, pineMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const ang = hash1(i * 19.1) * Math.PI * 2;
      const dist = 125 + hash1(i * 7.7) * 210;
      const p = new THREE.Vector3(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      this.treePositions.push(p);
      _scale.setScalar(0.75 + hash1(i * 3.9) * 1.1);
      _mat4.compose(p, _quat.identity(), _scale);
      this.distantTreesInst.setMatrixAt(i, _mat4);
    }
    this.distantTreesInst.instanceMatrix.needsUpdate = true;
    this.envGroup.add(this.distantTreesInst);

    // 3. Source Ancestral Mountain Behind Gabriel (cracks open in Scene 1, dismantles into Titan in Scene 2!)
    this.sourceMountainGroup.position.set(-140, 0, 0);
    const mMain = new THREE.Mesh(
      this.trackG(createSculptedRockGeometry(88, 2, 911, [1.15, 1.9, 1.35], 0.34)),
      titanRockMat,
    );
    mMain.position.set(0, 72, 0);
    this.sourceMountainGroup.add(mMain);
    this.mountainFissureMat = this.trackM(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    for (let f = 0; f < 5; f++) {
      const crack = new THREE.Mesh(this.trackG(new THREE.PlaneGeometry(5.5, 95)), this.mountainFissureMat);
      crack.position.set(76, 55 + (f - 2) * 14, (f - 2) * 26);
      crack.rotation.set(0, Math.PI / 2, (f - 2) * 0.28);
      this.sourceMountainGroup.add(crack);
    }
    this.envGroup.add(this.sourceMountainGroup);

    // Gabriel's rising stone pillar platform (Scene 3)
    this.gabrielPillar = new THREE.Mesh(
      this.trackG(createSculptedRockGeometry(2.6, detail, 404, [1.2, 5.2, 1.2], 0.25)),
      titanRockMat,
    );
    this.gabrielPillar.position.set(this.gabrielPos.x, -14, this.gabrielPos.z);
    this.envGroup.add(this.gabrielPillar);

    // 4. 150-METER ARTICULATED PRIMORDIAL MOUNTAIN TITAN!
    this.titanRoot.position.copy(this.titanPos);
    this.titanRoot.rotation.y = Math.PI / 2; // faces +X toward Gabriel & Opponent
    this.envGroup.add(this.titanRoot);

    this.titanHips.position.set(0, 56, 0);
    this.titanRoot.add(this.titanHips);

    const registerPart = (parent: THREE.Group, targetLocalPos: THREE.Vector3, delay: number) => {
      const pivot = new THREE.Group();
      pivot.position.copy(targetLocalPos);
      parent.add(pivot);
      this.titanParts.push({
        pivot,
        targetLocalPos: targetLocalPos.clone(),
        mountainStartPos: new THREE.Vector3(
          (hash1(delay * 51) - 0.5) * 90,
          targetLocalPos.y + (hash1(delay * 37) - 0.3) * 55,
          -95 + (hash1(delay * 73) - 0.5) * 60,
        ),
        delay,
      });
      return pivot;
    };

    // Massive Granite Pelvis + Two Thick Proportionate Legs (~56m tall)
    const pelvisPart = registerPart(this.titanHips, new THREE.Vector3(0, 0, 0), 0.06);
    pelvisPart.add(
      new THREE.Mesh(this.trackG(createSculptedRockGeometry(17, detail, 1001, [1.45, 0.88, 1.05], 0.28)), darkGraniteMat),
    );

    for (const side of [-1, 1] as const) {
      const legPart = registerPart(this.titanHips, new THREE.Vector3(side * 16.5, -26, 0), 0.02 + (side > 0 ? 0.04 : 0));
      for (let s = 0; s < 4; s++) {
        const seg = new THREE.Mesh(
          this.trackG(createSculptedRockGeometry(10.5 - s * 0.6, detail, 1020 + s * 13 + side, [1.0, 1.4, 1.05], 0.28)),
          s % 2 === 0 ? titanRockMat : darkGraniteMat,
        );
        seg.position.set(0, 18 - s * 13.5, s === 3 ? 3.5 : 0);
        legPart.add(seg);
      }
      // Glowing mineral crystal at Titan knee joint
      const kneeCry = new THREE.Mesh(this.trackG(new THREE.OctahedronGeometry(4.2, 0)), amberCrystalMat);
      kneeCry.position.set(0, -1, 9.5);
      legPart.add(kneeCry);
    }

    // Colossal Layered Mountain Torso (~56m tall, spanning y = 56..112m)
    this.titanTorso.position.set(0, 10, 0);
    this.titanHips.add(this.titanTorso);
    const torsoPart = registerPart(this.titanTorso, new THREE.Vector3(0, 26, 0), 0.14);
    torsoPart.add(
      new THREE.Mesh(this.trackG(createSculptedRockGeometry(26, detail, 1101, [1.45, 1.25, 0.95], 0.3)), titanRockMat),
    );
    // Broad overlapping stone chest plates + mineral spine crystals
    for (const side of [-1, 1] as const) {
      const pec = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(15.5, detail, 1110 + side, [1.15, 0.9, 0.72], 0.28)),
        darkGraniteMat,
      );
      pec.position.set(side * 15, 11, 16);
      torsoPart.add(pec);

      const pauldron = new THREE.Mesh(
        this.trackG(createSculptedRockGeometry(18, detail, 1125 + side, [1.35, 1.0, 1.1], 0.32)),
        titanRockMat,
      );
      pauldron.position.set(side * 34, 24, 2);
      torsoPart.add(pauldron);
    }
    // Glowing Amber Chest Core & Mineral Dorsal Spine
    for (let sp = 0; sp < 5; sp++) {
      const spineCry = new THREE.Mesh(this.trackG(new THREE.OctahedronGeometry(4.5, 0)), amberCrystalMat);
      spineCry.scale.set(0.6, 2.2, 0.7);
      spineCry.position.set(0, -14 + sp * 11, -22);
      spineCry.rotation.x = -0.35;
      torsoPart.add(spineCry);
    }

    // Sculpted Humanoid Stone Head (~y = 128..148m) with Glowing Amber Eyes & Articulated Stone Jaw
    this.titanHead.position.set(0, 62, 6);
    this.titanTorso.add(this.titanHead);
    const headPart = registerPart(this.titanHead, new THREE.Vector3(0, 8, 0), 0.32);
    headPart.add(
      new THREE.Mesh(this.trackG(createSculptedRockGeometry(11.5, detail, 1201, [0.95, 1.15, 1.05], 0.26)), titanRockMat),
    );
    // Rugged stone brow ridge & crown ridges
    const brow = new THREE.Mesh(
      this.trackG(createSculptedRockGeometry(7.5, 1, 1215, [1.55, 0.45, 0.85], 0.26)),
      darkGraniteMat,
    );
    brow.position.set(0, 4.2, 8.8);
    headPart.add(brow);
    // Glowing Amber Eyes
    const eyeMat = this.trackM(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(this.trackG(new THREE.BoxGeometry(3.2, 1.25, 1.6)), eyeMat);
      eye.position.set(s * 4.2, 1.6, 10.6);
      eye.rotation.z = s * -0.18;
      headPart.add(eye);
    }
    // Articulated Stone Jaw
    this.titanJaw.position.set(0, -5.5, 2.5);
    headPart.add(this.titanJaw);
    const jawMesh = new THREE.Mesh(
      this.trackG(createSculptedRockGeometry(7.2, 1, 1230, [1.15, 0.58, 1.0], 0.26)),
      darkGraniteMat,
    );
    jawMesh.position.set(0, -2.5, 4.2);
    this.titanJaw.add(jawMesh);

    // Two Colossal Articulated Stone Arms scaled to match the 150m Titan (each ~72m long with 5 articulated fingers!)
    const leftArmPart = registerPart(this.titanTorso, new THREE.Vector3(-42, 48, 0), 0.22);
    this.titanLeftArm = buildColossalStoneArm(titanRockMat, darkGraniteMat, amberCrystalMat, detail, -1, (g) =>
      this.trackG(g),
    );
    this.titanLeftArm.root.scale.setScalar(2.75);
    this.titanLeftArm.root.rotation.z = Math.PI; // hang downward from shoulder
    leftArmPart.add(this.titanLeftArm.root);

    const rightArmPart = registerPart(this.titanTorso, new THREE.Vector3(42, 48, 0), 0.25);
    this.titanRightArm = buildColossalStoneArm(titanRockMat, darkGraniteMat, amberCrystalMat, detail, 1, (g) =>
      this.trackG(g),
    );
    this.titanRightArm.root.scale.setScalar(2.75);
    this.titanRightArm.root.rotation.z = Math.PI;
    rightArmPart.add(this.titanRightArm.root);

    // 5. Punch Atmospheric Pressure Rings, Massive Impact Crater & Instanced Debris/Dust
    const ringMat = this.trackM(
      new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(9 + i * 5.5, 0.9, 10, 36)), ringMat);
      r.rotation.y = Math.PI / 2;
      r.visible = false;
      this.envGroup.add(r);
      this.pressureRings.push(r);
    }

    this.craterGroup.position.set(this.defenderPos.x, 0.12, 0);
    this.craterGroup.visible = false;
    const craterRim = new THREE.Mesh(
      this.trackG(new THREE.TorusGeometry(42, 6.2, 10, 36)),
      darkGraniteMat,
    );
    craterRim.rotation.x = Math.PI / 2;
    const craterCenter = new THREE.Mesh(
      this.trackG(new THREE.CircleGeometry(41, 32)),
      this.trackM(new THREE.MeshBasicMaterial({ color: 0x1c1510 })),
    );
    craterCenter.rotation.x = -Math.PI / 2;
    this.craterGroup.add(craterRim, craterCenter);
    this.envGroup.add(this.craterGroup);

    this.seismicWaveMesh = new THREE.Mesh(this.trackG(new THREE.TorusGeometry(6, 1.4, 10, 44)), ringMat);
    this.seismicWaveMesh.rotation.x = Math.PI / 2;
    this.seismicWaveMesh.position.set(this.defenderPos.x, 1.2, 0);
    this.seismicWaveMesh.visible = false;
    this.envGroup.add(this.seismicWaveMesh);

    const boulderGeo = this.trackG(createSculptedRockGeometry(1.1, 1, 1401, [1.2, 0.9, 1.1], 0.34));
    const debrisCount = Math.min(480, budget.debrisCount);
    this.debrisInst = new THREE.InstancedMesh(boulderGeo, titanRockMat, debrisCount);
    this.envGroup.add(this.debrisInst);
    for (let i = 0; i < debrisCount; i++) {
      this.debrisPool.push({
        pos: new THREE.Vector3(0, -300, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(hash1(i) * 6, hash1(i * 3) * 6, 0),
        rotVel: new THREE.Vector3((hash1(i * 5) - 0.5) * 4, (hash1(i * 7) - 0.5) * 4, (hash1(i * 9) - 0.5) * 4),
        scale: 1 + hash1(i * 11) * 4.5,
        active: false,
      });
    }

    const dustGeo = this.trackG(new THREE.DodecahedronGeometry(3.2, 1));
    const dustMat = this.trackM(
      new THREE.MeshStandardMaterial({ color: 0xc2b29f, roughness: 1, transparent: true, opacity: 0.38, depthWrite: false }),
    );
    const dustCount = Math.max(48, Math.floor(130 * budget.particleScale));
    this.dustInst = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    this.envGroup.add(this.dustInst);
    for (let i = 0; i < dustCount; i++) {
      this.dustPool.push({
        pos: new THREE.Vector3(0, -300, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(0.3, 0.5, 0.2),
        scale: 2,
        active: false,
      });
    }

    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);
    this.attacker.root.position.copy(this.gabrielPos);
    this.attacker.root.rotation.set(0, Math.PI / 2, 0);
    this.defender.root.position.copy(this.defenderPos);
    this.defender.root.rotation.set(0, -Math.PI / 2, 0);

    this.audio.startSeismicAmbience();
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

  private spawnRocks(origin: THREE.Vector3, count: number, spread: number, speed: number, minScale = 1.1, maxScale = 4.5): void {
    let n = 0;
    for (const r of this.debrisPool) {
      if (n >= count) break;
      r.active = true;
      const a = Math.random() * Math.PI * 2;
      r.pos.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.5, (Math.random() - 0.5) * spread));
      r.vel.set(Math.cos(a) * speed * (0.4 + Math.random() * 0.8), speed * (0.45 + Math.random() * 0.95), Math.sin(a) * speed * (0.4 + Math.random() * 0.8));
      r.scale = minScale + Math.random() * (maxScale - minScale);
      n++;
    }
    let dn = 0;
    for (const d of this.dustPool) {
      if (dn >= Math.min(45, count)) break;
      d.active = true;
      const a = Math.random() * Math.PI * 2;
      d.pos.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * spread * 0.8, 2 + Math.random() * 10, (Math.random() - 0.5) * spread * 0.8));
      d.vel.set(Math.cos(a) * (8 + Math.random() * 20), 6 + Math.random() * 14, Math.sin(a) * (8 + Math.random() * 20));
      d.scale = 2.5 + Math.random() * 6.5;
      dn++;
    }
  }

  public update(elapsed: number, dt: number): void {
    const t = Math.max(0, elapsed);
    let shake = 0;
    let targetFov = 50;
    let treeSway = 0.03;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.2);
    this.hudEffects.speedLinesAlpha = damp(this.hudEffects.speedLinesAlpha, 0, 7, dt);
    this.hudEffects.vignetteAlpha = 0.2;
    this.hudEffects.fadeBlackAlpha = t > 21.15 ? smoothstep(21.15, 21.95, t) : 0;
    this.hudEffects.radialTintAlpha = 0.08;

    // Animate waterfalls subtly shimmering
    for (let i = 0; i < this.waterfallMeshes.length; i++) {
      this.waterfallMeshes[i].scale.x = 0.94 + Math.sin(t * 7 + i) * 0.06;
    }

    // ---------------- SCENE 1: DESPERTAR DA MONTANHA (0 - 4s) ----------------
    if (t < 4.0) {
      const p = clamp01(t / 4.0);
      this.titanRoot.visible = false;
      this.sourceMountainGroup.visible = true;
      this.mountainFissureMat.opacity = smoothstep(1.2, 3.6, t);

      if (t >= 1.3 && !this.mountainSplitPlayed) {
        this.mountainSplitPlayed = true;
        this.audio.playSeismicBoom(1.1);
        this.audio.playRockGrind(2.8, 0.35);
        this.spawnRocks(new THREE.Vector3(-75, 40, 0), 90, 45, 20, 1.2, 3.8);
      }

      // Gabriel extends both arms commanding the mountain
      const spread = smoothstep(0.3, 1.5, t);
      this.attacker.leftShoulder.rotation.set(-0.55 * spread, 0, 1.15 * spread);
      this.attacker.rightShoulder.rotation.set(-0.55 * spread, 0, -1.15 * spread);

      // Trembling mountain
      this.sourceMountainGroup.position.x = -140 + Math.sin(t * 42) * p * 1.4;
      shake = 0.15 + p * 0.45;
      this.audio.setRumbleLevel(0.4 + p * 0.5);

      if (t < 2.2) {
        _camPos.set(this.gabrielPos.x + 3.2, this.atkHeight * 0.85, 2.2);
        _camLook.set(this.gabrielPos.x, this.atkHeight * 0.8, 0);
        targetFov = 40;
      } else {
        // Dramatic reveal of cracking background mountain behind Gabriel
        _camPos.set(this.gabrielPos.x + 14, 9, 16);
        _camLook.set(-125, 65, 0);
        targetFov = 58;
      }
    }
    // ---------------- SCENE 2: FORMAÇÃO DO TITÃ (4 - 10s) ----------------
    else if (t < 10.0) {
      const p = clamp01((t - 4.0) / 6.0);
      this.titanRoot.visible = true;
      this.sourceMountainGroup.scale.setScalar(Math.max(0.01, 1 - smoothstep(4.0, 7.6, t)));
      this.sourceMountainGroup.visible = t < 7.8;

      if (!this.assemblePlayed) {
        this.assemblePlayed = true;
        this.audio.playRockGrind(5.5, 0.48);
        this.audio.playSeismicBoom(1.25);
        this.spawnRocks(new THREE.Vector3(-42, 75, 0), 140, 85, 26, 1.6, 5.2);
      }

      // Assemble all Titan body parts dynamically from mountain boulders into 150m Primordial Titan!
      for (const part of this.titanParts) {
        const localP = smoothstep(part.delay, Math.min(0.95, part.delay + 0.55), p);
        const eased = 1 - Math.pow(1 - localP, 3);
        part.pivot.position.lerpVectors(part.mountainStartPos, part.targetLocalPos, eased);
        part.pivot.rotation.y = (1 - eased) * 1.4;
      }
      this.titanJaw.rotation.x = smoothstep(7.8, 9.2, t) * 0.35;
      this.titanLeftArm.setFistCurl(smoothstep(7.5, 9.6, t) * 0.7);
      this.titanRightArm.setFistCurl(smoothstep(7.5, 9.6, t) * 0.7);

      // Sweeping low-angle hero orbit showcasing the 150m mountain humanoid rising!
      const orbit = smoothstep(4.0, 10.0, t);
      const ang = -0.55 + orbit * 1.15;
      _camPos.set(this.titanPos.x + Math.cos(ang) * 145, 24 + orbit * 78, Math.sin(ang) * 145);
      _camLook.set(this.titanPos.x, 76 + orbit * 22, 0);
      targetFov = 58;
      shake = 0.38;
      this.audio.setRumbleLevel(0.9);
    }
    // ---------------- SCENE 3: CONTROLE ABSOLUTO (10 - 14s) ----------------
    else if (t < 14.0) {
      const p = clamp01((t - 10.0) / 4.0);
      this.sourceMountainGroup.visible = false;
      this.titanRoot.visible = true;
      for (const part of this.titanParts) {
        part.pivot.position.copy(part.targetLocalPos);
        part.pivot.rotation.set(0, 0, 0);
      }

      // Stone pillar raises Gabriel smoothly upward
      const lift = smoothstep(10.0, 11.4, t);
      this.gabrielPillar.position.set(this.gabrielPos.x, -11 + lift * 14, this.gabrielPos.z);
      this.attacker.root.position.set(this.gabrielPos.x, lift * 13.5, this.gabrielPos.z);

      // Gabriel draws right fist back -> 150m Titan mirrors the colossal wind-up!
      const wind = smoothstep(11.0, 13.8, t);
      this.attacker.torso.rotation.y = -0.55 * wind;
      this.attacker.rightShoulder.rotation.set(-1.35 * wind, 0, -0.45 * wind);
      this.attacker.rightElbow.rotation.x = -0.85 * wind;

      this.titanTorso.rotation.y = -0.52 * wind;
      this.titanRightArm.shoulderPivot.rotation.set(1.45 * wind, 0, -0.35 * wind);
      this.titanRightArm.elbowPivot.rotation.x = 0.85 * wind;
      this.titanRightArm.setFistCurl(0.5 + 0.5 * wind);
      this.titanJaw.rotation.x = 0.25 * wind;

      // Camera: pillar lift on Gabriel -> behind opponent looking UP at the 150m Primordial Titan winding up!
      if (t < 11.4) {
        _camPos.set(this.gabrielPos.x + 6.5, 4 + lift * 12, 6.2);
        _camLook.set(this.gabrielPos.x, 2 + lift * 13, 0);
        targetFov = 46;
      } else {
        _camPos.set(this.defenderPos.x + 14, this.defHeight * 1.15, 7.5);
        _camLook.set(this.titanPos.x + 20, 74, 0);
        targetFov = 62;
      }
      shake = 0.22 + wind * 0.25;
      this.audio.setRumbleLevel(0.85);
    }
    // ---------------- SCENE 4: SOCO PRIMORDIAL (14 - 19s) ----------------
    else if (t < 19.0) {
      const punchP = smoothstep(14.0, 16.5, t);
      const easePunch = punchP * punchP * (3 - 2 * punchP);

      // Gabriel punches forward -> Titan unleashes 150m Primordial Punch!
      this.attacker.torso.rotation.y = THREE.MathUtils.lerp(-0.55, 0.72, easePunch);
      this.attacker.rightShoulder.rotation.set(-1.55, 0, 0);
      this.attacker.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.85, -0.05, easePunch);

      this.titanTorso.rotation.y = THREE.MathUtils.lerp(-0.52, 0.65, easePunch);
      this.titanTorso.rotation.x = easePunch * 0.36;
      this.titanRightArm.shoulderPivot.rotation.set(THREE.MathUtils.lerp(1.45, -1.65, easePunch), 0, -0.15);
      this.titanRightArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(0.85, 0.08, easePunch);
      this.titanRightArm.setFistCurl(1);

      if (t >= 14.2 && !this.punchSoundPlayed) {
        this.punchSoundPlayed = true;
        this.audio.playWindGust(2.4, 0.42, 420);
        this.audio.playRockGrind(2.2, 0.38);
      }

      // Atmospheric pressure rings streaming around the advancing giant fist!
      const fistWorldX = THREE.MathUtils.lerp(-18, this.defenderPos.x - 4, easePunch);
      const fistWorldY = THREE.MathUtils.lerp(88, 16, easePunch);
      for (let i = 0; i < this.pressureRings.length; i++) {
        const ring = this.pressureRings[i];
        ring.visible = t >= 14.3 && t <= 17.6;
        ring.position.set(fistWorldX - i * 8, fistWorldY + i * 5.5, 4);
        ring.scale.setScalar(0.85 + Math.sin(t * 14 + i) * 0.14 + easePunch * 0.65);
      }

      // Impact at t = 16.5s -> catastrophic crater, seismic wave, swaying distant trees!
      if (t >= 16.5 && !this.impactTriggered) {
        this.impactTriggered = true;
        this.audio.playSeismicBoom(1.65);
        this.hudEffects.flashAlpha = 0.94;
        this.craterGroup.visible = true;
        this.seismicWaveMesh.visible = true;
        this.spawnRocks(this.defenderPos, 260, 48, 56, 1.5, 6.2);
        this.callbacks.onImpactApplyDamage();
      }

      if (t >= 16.5) {
        const post = clamp01((t - 16.5) / 2.5);
        this.seismicWaveMesh.scale.setScalar(1 + post * 38);
        this.craterGroup.scale.setScalar(0.75 + Math.min(1, post * 2.5) * 0.35);
        this.defender.root.position.set(this.defenderPos.x + post * 18, Math.sin(Math.min(1, post * 2) * Math.PI) * 5.5, 0);
        this.defender.pelvis.rotation.x = -1.3;
        treeSway = 0.36 * (1 - post * 0.6);
        shake = Math.max(0.35, (1 - post) * 1.95);
        this.hudEffects.speedLinesAlpha = (1 - post) * 0.85;
      } else {
        this.hudEffects.speedLinesAlpha = easePunch * 0.72;
        shake = 0.28 + easePunch * 0.55;
      }

      // Camera: tight close-up riding alongside the colossal stone fist -> explosive wide valley shockwave!
      if (t < 16.3) {
        _camPos.set(fistWorldX + 26, fistWorldY + 8, 30);
        _camLook.set(fistWorldX, fistWorldY, 0);
        targetFov = 58;
      } else {
        const post = clamp01((t - 16.3) / 2.7);
        _camPos.set(this.defenderPos.x + 55 + post * 45, 38 + post * 40, 88 + post * 35);
        _camLook.set(this.defenderPos.x - 10, 22, 0);
        targetFov = 62;
      }
      this.audio.setRumbleLevel(1.0);
    }
    // ---------------- SCENE 5: RETORNO À TERRA (19 - 22s) ----------------
    else {
      const p = clamp01((t - 19.0) / 3.0);
      this.seismicWaveMesh.visible = false;
      for (const r of this.pressureRings) r.visible = false;

      // Gabriel lowers arm -> Titan dismantles into thousands of tumbling boulders behind him
      this.attacker.rightShoulder.rotation.x = damp(this.attacker.rightShoulder.rotation.x, 0.08, 6, dt);
      this.attacker.torso.rotation.y = damp(this.attacker.torso.rotation.y, 0, 6, dt);
      this.attacker.root.position.y = damp(this.attacker.root.position.y, 0, 5, dt);
      this.gabrielPillar.position.y = damp(this.gabrielPillar.position.y, -14, 5, dt);

      if (t >= 19.45 && !this.collapsePlayed) {
        this.collapsePlayed = true;
        this.audio.playRockGrind(2.5, 0.42);
        this.audio.playSeismicBoom(0.95);
        this.spawnRocks(new THREE.Vector3(this.titanPos.x, 85, 0), 320, 75, 28, 2.0, 6.5);
      }

      const crumble = smoothstep(19.45, 21.6, t);
      this.titanRoot.position.y = -crumble * 65;
      this.titanRoot.scale.setScalar(Math.max(0.01, 1 - crumble * 0.85));

      // Close-up on Gabriel's calm, powerful face while the colossal Titan collapses behind him
      _camPos.set(this.gabrielPos.x + 2.8, this.attacker.root.position.y + this.atkHeight * 0.85, 0.9);
      _camLook.set(this.gabrielPos.x - 4, this.attacker.root.position.y + this.atkHeight * 0.88, 0);
      targetFov = 38;
      shake = (1 - p) * 0.4;
      this.audio.setRumbleLevel(0.25 * (1 - p));
    }

    // Sway distant pine trees under seismic pressure
    for (let i = 0; i < this.treePositions.length; i++) {
      const tp = this.treePositions[i];
      _euler.set(Math.sin(t * 5 + i) * treeSway, i, Math.cos(t * 4.2 + i) * treeSway);
      _quat.setFromEuler(_euler);
      _scale.setScalar(0.75 + hash1(i * 3.9) * 1.1);
      _mat4.compose(tp, _quat, _scale);
      this.distantTreesInst.setMatrixAt(i, _mat4);
    }
    this.distantTreesInst.instanceMatrix.needsUpdate = true;

    // Update GPU-instanced boulders & dust clouds
    for (let i = 0; i < this.debrisPool.length; i++) {
      const r = this.debrisPool[i];
      if (!r.active) {
        _mat4.makeTranslation(0, -400, 0);
      } else {
        r.vel.y -= 34 * dt;
        r.pos.addScaledVector(r.vel, dt);
        if (r.pos.y < 0.8) {
          r.pos.y = 0.8;
          r.vel.multiplyScalar(0.4);
          r.vel.y = Math.abs(r.vel.y) * 0.2;
        }
        r.rot.x += r.rotVel.x * dt;
        r.rot.y += r.rotVel.y * dt;
        _quat.setFromEuler(r.rot);
        _scale.setScalar(r.scale);
        _mat4.compose(r.pos, _quat, _scale);
      }
      this.debrisInst.setMatrixAt(i, _mat4);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.dustPool.length; i++) {
      const d = this.dustPool[i];
      if (!d.active) {
        _mat4.makeTranslation(0, -400, 0);
      } else {
        d.pos.addScaledVector(d.vel, dt);
        d.vel.multiplyScalar(1 - Math.min(0.8, dt * 0.85));
        d.scale += dt * 4.2;
        _quat.setFromEuler(d.rot);
        _scale.setScalar(d.scale);
        _mat4.compose(d.pos, _quat, _scale);
      }
      this.dustInst.setMatrixAt(i, _mat4);
    }
    this.dustInst.instanceMatrix.needsUpdate = true;

    if (!this.camInit) {
      this.camera.position.copy(_camPos);
      this.camInit = true;
    } else {
      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
    }
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.camera.position.z += (Math.random() - 0.5) * shake;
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
