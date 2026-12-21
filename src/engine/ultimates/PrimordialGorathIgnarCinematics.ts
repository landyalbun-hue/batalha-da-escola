import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  animatePrimordialDemonRig,
  buildPrimordialFireDragon70m,
  type SculptedColossusHandle,
} from '../primordialDemonsRig';
import { soundSynth } from '../soundSynth';
import {
  clamp01,
  createAtmosphericSkyTexture,
  createProceduralRockTextures,
  createSculptedRockGeometry,
  ElementalCinematicCallbacks,
  ElementalCinematicHudEffects,
  getElementalQualityBudget,
  hash1,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';

const _vCam = new THREE.Vector3();
const _vLook = new THREE.Vector3();

function makeDefaultHudEffects(): ElementalCinematicHudEffects {
  return {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0.25,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: '#f59e0b',
    chromaticGhostAlpha: 0,
  };
}

function createSculptedMountain(
  radius: number,
  height: number,
  seed: number,
  mat: THREE.Material,
  detail = 22,
): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, height, detail, Math.max(8, Math.floor(detail * 0.6)));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = clamp01((y + height * 0.5) / height);
    const ridge = Math.sin(Math.atan2(z, x) * 5 + seed) * 0.18 + Math.cos(hNorm * 9 + seed) * 0.1;
    const n = (hash1(i * 17 + seed * 31) - 0.5) * 0.22;
    const scale = 1 + (ridge + n) * (1 - hNorm * 0.55);
    pos.setXYZ(i, x * scale, y + (hash1(i * 11 + seed) - 0.5) * height * 0.04, z * scale);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// 1. GORATH U1 — COLAPSO CONTINENTAL (32s · 40% Max HP · Cordilheira do Fim)
// ============================================================================
export class GorathColapsoContinentalCinematic {
  public readonly hudEffects = makeDefaultHudEffects();
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly leftMountain: THREE.Mesh;
  private readonly rightMountain: THREE.Mesh;
  private readonly debris: THREE.InstancedMesh;
  private readonly shockRing: THREE.Mesh;
  private readonly craterGlow: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private readonly dummy = new THREE.Object3D();
  private readonly debrisCount: number;
  private impactDone = false;
  private cuesFired = new Set<number>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.debrisCount = Math.min(260, Math.floor(budget.debrisCount * 0.45));
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#1c1512'], [0.55, '#5c341d'], [1, '#d97706']], '#f59e0b', 0.25);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#2b1a12', 0.0055);
    scene.add(this.root);

    const rockTex = createProceduralRockTextures(budget.texSub, { base: '#5c4b41', vein: '#b45309', strata: '#42352e', crack: '#2c221d' });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);

    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.45,
      roughnessMap: rockTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.08,
    });
    this.disposables.push(rockMat);

    // Wide rocky valley floor (Cordilheira do Fim)
    const floorGeo = new THREE.PlaneGeometry(240, 240, 32, 32);
    const fPos = floorGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const dist = Math.hypot(fPos.getX(i), fPos.getY(i));
      fPos.setZ(i, dist > 18 ? (Math.sin(dist * 0.14) * 2.5 + hash1(i * 19) * 3.2) : 0);
    }
    floorGeo.computeVertexNormals();
    const floor = new THREE.Mesh(floorGeo, rockMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(floorGeo);

    // Lighting
    const hemi = new THREE.HemisphereLight('#fbbf24', '#261a14', 1.15);
    const sun = new THREE.DirectionalLight('#ffedd5', 2.4);
    sun.position.set(35, 55, 25);
    this.root.add(hemi, sun);

    // Distant jagged mountain range silhouette
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = 78 + (i % 3) * 14;
      const peak = createSculptedMountain(22 + (i % 4) * 6, 42 + (i % 3) * 18, i * 17, rockMat, 14);
      peak.position.set(Math.cos(a) * dist, 18, Math.sin(a) * dist);
      this.root.add(peak);
      this.disposables.push(peak.geometry);
    }

    // Two colossal rising & colliding tectonic mountains!
    const mDetail = quality === 'low' ? 14 : 24;
    this.leftMountain = createSculptedMountain(24, 58, 101, rockMat, mDetail);
    this.rightMountain = createSculptedMountain(24, 58, 202, rockMat, mDetail);
    this.leftMountain.position.set(-44, -36, 0);
    this.rightMountain.position.set(44, -36, 0);
    this.root.add(this.leftMountain, this.rightMountain);
    this.disposables.push(this.leftMountain.geometry, this.rightMountain.geometry);

    // Floating tectonic rock shards
    const shardGeo = createSculptedRockGeometry(1.1, 1, 77);
    this.debris = new THREE.InstancedMesh(shardGeo, rockMat, this.debrisCount);
    this.root.add(this.debris);
    this.disposables.push(shardGeo);

    // Tectonic fissure glow & shockwave ring
    const glowMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringGeo = new THREE.RingGeometry(2, 5.5, 42);
    this.shockRing = new THREE.Mesh(ringGeo, glowMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.shockRing.position.y = 0.25;
    this.root.add(this.shockRing);

    const craterGeo = new THREE.CircleGeometry(14, 32);
    this.craterGlow = new THREE.Mesh(craterGeo, glowMat.clone());
    this.craterGlow.rotation.x = -Math.PI / 2;
    this.craterGlow.position.y = 0.14;
    this.root.add(this.craterGlow);
    this.disposables.push(glowMat, ringGeo, craterGeo, this.craterGlow.material as THREE.Material);

    soundSynth.playPrimordialRoar('gorath', 1.2);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    // Position Gorath & Defender inside Cordilheira do Fim
    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -2);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 6 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 0-5s: Gorath slams fists into ground -> fissures crack open
    if (t >= 3.2 && !this.cuesFired.has(1)) {
      this.cuesFired.add(1);
      soundSynth.playPrimordialElementSfx('gorath', 'impact');
    }
    // 5-14s: Two colossal mountains rise violently on left & right flanks!
    const riseP = smoothstep(4.5, 13.5, t);
    // 14-22s: Gorath pulls his arms inward -> mountains grind & accelerate toward each other!
    const crushP = smoothstep(14.5, 22.8, t);
    const collapseX = THREE.MathUtils.lerp(42, 13.5, Math.pow(crushP, 1.85));
    const mountY = THREE.MathUtils.lerp(-36, 26, riseP) - smoothstep(23.5, 29, t) * 4;

    this.leftMountain.position.set(-collapseX, mountY, -2);
    this.rightMountain.position.set(collapseX, mountY, -2);
    this.leftMountain.rotation.z = -crushP * 0.24;
    this.rightMountain.rotation.z = crushP * 0.24;

    // Gorath arm choreography
    if (t < 5) {
      const slam = smoothstep(2.4, 3.6, t);
      this.attacker.leftShoulder.rotation.x = -2.2 + slam * 1.9;
      this.attacker.rightShoulder.rotation.x = -2.2 + slam * 1.9;
      this.attacker.torso.rotation.x = slam * 0.38;
    } else if (t < 23) {
      const pull = crushP;
      this.attacker.leftShoulder.rotation.z = 1.25 - pull * 1.1;
      this.attacker.rightShoulder.rotation.z = -1.25 + pull * 1.1;
      this.attacker.leftShoulder.rotation.x = -1.1;
      this.attacker.rightShoulder.rotation.x = -1.1;
    }

    // 22.8s CLIMAX COLLISION! Exact 40% damage applied ONCE
    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('gorath', 'impact');
      soundSynth.playPrimordialRoar('gorath', 1.4);
      this.callbacks.onImpactApplyDamage();
    }

    // Defender trapped & crushed at center
    if (t > 14 && t < 23) {
      this.defender.root.position.y = Math.sin(t * 26) * 0.14;
      this.defender.leftShoulder.rotation.x = -1.6;
      this.defender.rightShoulder.rotation.x = -1.6;
    } else if (t >= 23) {
      this.defender.pelvis.position.y = 0.28;
      this.defender.pelvis.rotation.x = -Math.PI * 0.48;
    }

    // Debris orbiting & exploding outward on impact
    const burst = smoothstep(22.8, 28, t);
    for (let i = 0; i < this.debrisCount; i++) {
      const a = hash1(i * 13) * Math.PI * 2 + t * 0.45;
      const r = 6 + hash1(i * 29) * 32 + burst * 28;
      const y = (hash1(i * 41) * 18 * riseP) + Math.sin(t * 2.2 + i) * 1.5;
      this.dummy.position.set(Math.cos(a) * r, Math.max(0.4, y), Math.sin(a) * r - 2);
      this.dummy.rotation.set(t + i, t * 0.7 + i, i);
      const sc = 0.4 + hash1(i * 53) * 1.4;
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.debris.setMatrixAt(i, this.dummy.matrix);
    }
    this.debris.instanceMatrix.needsUpdate = true;

    // Shockwave & glow
    const ringP = smoothstep(22.8, 27.5, t);
    this.shockRing.scale.setScalar(1 + ringP * 24);
    (this.shockRing.material as THREE.MeshBasicMaterial).opacity = ringP > 0 ? (1 - ringP) * 0.9 : 0;
    (this.craterGlow.material as THREE.MeshBasicMaterial).opacity = smoothstep(3, 14, t) * 0.55;

    // Dramatic Camera Choreography across full 32s
    const shake = t >= 22.6 && t < 25.5 ? (1 - (t - 22.6) / 2.9) * 1.35 : riseP > 0 && t < 22.6 ? 0.18 : 0;
    if (t < 6) {
      // Low dramatic hero closeup on Gorath
      _vCam.set(Math.sin(t * 0.4) * 5.2, 2.4, 18.5);
      _vLook.set(0, 2.2, 11);
    } else if (t < 15) {
      // Wide pull-back revealing the two colossal mountains emerging
      const p = (t - 6) / 9;
      _vCam.set(Math.sin(p * 1.1) * 18, 8 + p * 18, 42 + p * 24);
      _vLook.set(0, 12, -2);
    } else if (t < 23.2) {
      // High-tension shot tracking the defender between closing mountain walls
      const p = (t - 15) / 8.2;
      _vCam.set(Math.sin(p * 2.1) * 12, 6 + p * 16, 28 + p * 22);
      _vLook.set(0, 8, -2);
    } else {
      // Colossal dust & crater reveal + triumphant Gorath silhouette
      const p = clamp01((t - 23.2) / 8.8);
      _vCam.set(THREE.MathUtils.lerp(22, 7.5, p), THREE.MathUtils.lerp(26, 3.2, p), THREE.MathUtils.lerp(48, 19, p));
      _vLook.set(0, THREE.MathUtils.lerp(8, 2.4, p), THREE.MathUtils.lerp(-2, 11, p));
    }

    this.camera.position.set(
      _vCam.x + (Math.random() - 0.5) * shake,
      _vCam.y + (Math.random() - 0.5) * shake,
      _vCam.z,
    );
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.6 && t < 24.5 ? 62 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.6 ? (1 - (t - 22.8) / 0.8) * 0.92 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18 && t < 23.5 ? 0.65 : 0;
    this.hudEffects.vignetteAlpha = 0.35;
    this.hudEffects.radialTintColor = '#d97706';
    this.hudEffects.radialTintAlpha = t >= 22.5 && t < 26 ? 0.38 : 0.1;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 2. GORATH U2 — PUNHO DO NÚCLEO TERRESTRE (32s · 50% Max HP · Cratera do Núcleo)
// ============================================================================
export class GorathPunhoNucleoCinematic {
  public readonly hudEffects = makeDefaultHudEffects();
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly giantFist = new THREE.Group();
  private readonly orbitingBoulders: THREE.Mesh[] = [];
  private readonly explosionDome: THREE.Mesh;
  private readonly shockWave: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private roarDone = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#120806'], [0.55, '#4a1808'], [1, '#ea580c']], '#fbbf24', 0.25);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#240d07', 0.006);
    scene.add(this.root);

    const rockTex = createProceduralRockTextures(budget.texSub, { base: '#3f312b', vein: '#ff6a00', strata: '#2d221d', crack: '#1b1411' });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);

    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.5,
      roughness: 0.85,
      emissive: '#9a3412',
      emissiveIntensity: 0.35,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#ff6a00',
      emissive: '#fbbf24',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.disposables.push(rockMat, coreMat);

    // Cratera do Núcleo Primordial floor with glowing magma fissures
    const craterGeo = new THREE.RingGeometry(0.1, 110, 48, 12);
    const cPos = craterGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const r = Math.hypot(cPos.getX(i), cPos.getY(i));
      cPos.setZ(i, r > 22 ? (r - 22) * 0.42 + Math.sin(r * 0.4) * 2.5 : -Math.max(0, 1 - r / 22) * 1.4);
    }
    craterGeo.computeVertexNormals();
    const crater = new THREE.Mesh(craterGeo, rockMat);
    crater.rotation.x = -Math.PI / 2;
    this.root.add(crater);
    this.disposables.push(craterGeo);

    const hemi = new THREE.HemisphereLight('#fb923c', '#1a0c08', 1.2);
    const key = new THREE.DirectionalLight('#fde047', 2.5);
    key.position.set(22, 42, 30);
    this.root.add(hemi, key);

    // 8-meter Layered Mineral Fist constructed from sculpted granite plates & magma core knuckles!
    const palmGeo = createSculptedRockGeometry(3.4, 2, 15);
    const palm = new THREE.Mesh(palmGeo, rockMat);
    palm.scale.set(1.15, 1.0, 1.25);
    this.giantFist.add(palm);
    this.disposables.push(palmGeo);

    for (let k = -1.5; k <= 1.5; k += 1) {
      const knuckleGeo = createSculptedRockGeometry(1.15, 1, 30 + k * 7);
      const knuckle = new THREE.Mesh(knuckleGeo, rockMat);
      knuckle.position.set(k * 1.45, -0.4, 3.2);
      this.giantFist.add(knuckle);
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), coreMat);
      glow.position.set(k * 1.45, 0.25, 3.7);
      this.giantFist.add(glow);
      this.disposables.push(knuckleGeo, glow.geometry);
    }
    const coreVeins = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), coreMat);
    coreVeins.scale.set(1.05, 0.9, 1.15);
    this.giantFist.add(coreVeins);
    this.disposables.push(coreVeins.geometry);
    this.giantFist.scale.setScalar(0.01);
    this.root.add(this.giantFist);

    // Orbiting rock plates pulled from the crater into the fist
    const bCount = quality === 'low' ? 18 : 34;
    for (let i = 0; i < bCount; i++) {
      const bGeo = createSculptedRockGeometry(0.9 + hash1(i * 17) * 1.1, 1, i * 19);
      const b = new THREE.Mesh(bGeo, rockMat);
      this.root.add(b);
      this.orbitingBoulders.push(b);
      this.disposables.push(bGeo);
    }

    const domeGeo = new THREE.SphereGeometry(1, 24, 16);
    const domeMat = new THREE.MeshBasicMaterial({
      color: '#ff6a00',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.explosionDome = new THREE.Mesh(domeGeo, domeMat);
    this.root.add(this.explosionDome);

    const ringGeo = new THREE.RingGeometry(2, 6, 48);
    const ringMat = domeMat.clone();
    ringMat.side = THREE.DoubleSide;
    this.shockWave = new THREE.Mesh(ringGeo, ringMat);
    this.shockWave.rotation.x = -Math.PI / 2;
    this.shockWave.position.y = 0.25;
    this.root.add(this.shockWave);
    this.disposables.push(domeGeo, domeMat, ringGeo, ringMat);

    soundSynth.playPrimordialRoar('gorath', 1.3);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 14);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -4);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 4 && t < 24 ? 'heavy' : 'idle', t, dt);
    }

    // 4-15s: Tectonic boulders spiral into Gorath's raised right arm, forming the 8m colossal mineral fist!
    const buildP = smoothstep(4.5, 15.5, t);
    const strikeP = smoothstep(18.5, 22.4, t);
    const fistScale = THREE.MathUtils.lerp(0.01, 1.25, buildP);
    this.giantFist.scale.setScalar(fistScale);

    // Fist hovers high above Gorath during wind-up, then slams down directly onto the defender!
    const fistY = THREE.MathUtils.lerp(14.5, 2.2, Math.pow(strikeP, 2.2));
    const fistZ = THREE.MathUtils.lerp(10.5, -4.0, Math.pow(strikeP, 1.8));
    this.giantFist.position.set(0, fistY, fistZ);
    this.giantFist.rotation.x = THREE.MathUtils.lerp(-0.4, Math.PI * 0.42, strikeP);

    this.attacker.rightShoulder.rotation.x = -2.6 + strikeP * 2.1;
    this.attacker.torso.rotation.x = -0.2 + strikeP * 0.65;

    for (let i = 0; i < this.orbitingBoulders.length; i++) {
      const b = this.orbitingBoulders[i];
      const a = t * 1.8 + (i / this.orbitingBoulders.length) * Math.PI * 2;
      const pull = clamp01(1 - buildP * 0.85);
      const r = 4.5 + pull * 26;
      const blast = smoothstep(22.4, 29, t) * 38;
      b.position.set(
        Math.cos(a) * (r + blast),
        THREE.MathUtils.lerp(2 + (i % 5) * 1.4, fistY, buildP) + blast * 0.25,
        fistZ + Math.sin(a) * (r + blast),
      );
      b.rotation.set(t + i, t * 0.8, i);
    }

    if (t >= 16.5 && !this.roarDone) {
      this.roarDone = true;
      soundSynth.playPrimordialRoar('gorath', 1.45);
    }

    // 22.4s CLIMAX IMPACT -> 50% Max HP once
    if (t >= 22.4 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('gorath', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.4) {
      this.defender.pelvis.position.y = 0.22;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    const expP = smoothstep(22.4, 28.0, t);
    this.explosionDome.position.set(0, 1.5, -4);
    this.explosionDome.scale.setScalar(1 + expP * 38);
    (this.explosionDome.material as THREE.MeshBasicMaterial).opacity = expP > 0 ? Math.sin(expP * Math.PI) * 0.62 : 0;
    this.shockWave.position.set(0, 0.3, -4);
    this.shockWave.scale.setScalar(1 + expP * 28);
    (this.shockWave.material as THREE.MeshBasicMaterial).opacity = expP > 0 ? (1 - expP) * 0.88 : 0;

    // Camera choreography
    const shake = t >= 22.2 && t < 25.5 ? (1 - (t - 22.2) / 3.3) * 1.5 : 0;
    if (t < 6) {
      _vCam.set(4.5, 2.5, 20);
      _vLook.set(0, 2.4, 14);
    } else if (t < 18.5) {
      const p = (t - 6) / 12.5;
      _vCam.set(Math.sin(p * 1.8) * 20, 4 + p * 12, 28 + p * 14);
      _vLook.set(0, 10, 8);
    } else if (t < 23.4) {
      _vCam.set(16, 12, 18);
      _vLook.set(0, fistY * 0.6, fistZ);
    } else {
      const p = clamp01((t - 23.4) / 8.6);
      _vCam.set(THREE.MathUtils.lerp(28, 7, p), THREE.MathUtils.lerp(22, 3.4, p), THREE.MathUtils.lerp(36, 21, p));
      _vLook.set(0, 2.8, THREE.MathUtils.lerp(-4, 14, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.2 && t < 24.5 ? 64 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.4 && t < 23.3 ? (1 - (t - 22.4) / 0.9) * 0.95 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18.8 && t < 23.2 ? 0.72 : 0;
    this.hudEffects.radialTintColor = '#ea580c';
    this.hudEffects.radialTintAlpha = t >= 22.0 && t < 26 ? 0.42 : 0.12;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 3. IGNAR U1 — DRAGÃO DO INFERNO PRIMORDIAL (32s · 40% · Reino dos Vulcões)
// ============================================================================
export class IgnarDragaoInfernoCinematic {
  public readonly hudEffects = makeDefaultHudEffects();
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly dragon: SculptedColossusHandle;
  private readonly breathCone: THREE.Mesh;
  private readonly lavaBlast: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private dragonRoarDone = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#160604'], [0.55, '#5c1406'], [1, '#dc2626']], '#ff8800', 0.28);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#260904', 0.0045);
    scene.add(this.root);

    const basaltTex = createProceduralRockTextures(budget.texSub, { base: '#241c1b', vein: '#ff4500', strata: '#181211', crack: '#0d0909' });
    this.disposables.push(basaltTex.map, basaltTex.bumpMap, basaltTex.roughnessMap);

    const basaltMat = new THREE.MeshStandardMaterial({
      map: basaltTex.map,
      bumpMap: basaltTex.bumpMap,
      bumpScale: 0.4,
      roughness: 0.84,
      emissive: '#7c2d12',
      emissiveIntensity: 0.28,
    });
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#ff5500',
      emissive: '#ff8800',
      emissiveIntensity: 2.0,
      roughness: 0.25,
    });
    this.disposables.push(basaltMat, lavaMat);

    // Reino dos Vulcões: magma ocean + dark obsidian combat plateau + erupting volcanic cones
    const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), lavaMat);
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.y = -0.35;
    this.root.add(lavaSea);
    this.disposables.push(lavaSea.geometry);

    const plateau = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 1.2, 24), basaltMat);
    plateau.position.y = -0.6;
    this.root.add(plateau);
    this.disposables.push(plateau.geometry);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const dist = 68 + (i % 2) * 24;
      const volcano = createSculptedMountain(22, 48 + (i % 3) * 14, 300 + i * 19, basaltMat, 14);
      volcano.position.set(Math.cos(a) * dist, 20, Math.sin(a) * dist);
      this.root.add(volcano);
      this.disposables.push(volcano.geometry);
    }

    const hemi = new THREE.HemisphereLight('#fb923c', '#240804', 1.25);
    const key = new THREE.DirectionalLight('#ffedd5', 2.4);
    key.position.set(-20, 48, 30);
    this.root.add(hemi, key);

    // 70m Sculpted Winged Fire Dragon!
    this.dragon = buildPrimordialFireDragon70m(quality);
    this.dragon.group.position.set(0, 62, -65);
    this.root.add(this.dragon.group);

    // Molten dragon fire breath beam + detonation sphere
    const breathGeo = new THREE.ConeGeometry(7.5, 58, 18, 1, true);
    const breathMat = new THREE.MeshBasicMaterial({
      color: '#ff6a00',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.breathCone = new THREE.Mesh(breathGeo, breathMat);
    this.root.add(this.breathCone);

    const blastGeo = new THREE.SphereGeometry(1, 24, 16);
    const blastMat = new THREE.MeshBasicMaterial({
      color: '#ffaa00',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lavaBlast = new THREE.Mesh(blastGeo, blastMat);
    this.root.add(this.lavaBlast);
    this.disposables.push(breathGeo, breathMat, blastGeo, blastMat);

    soundSynth.playPrimordialRoar('ignar', 1.25);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -6);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // Dragon flight choreography: rises out of caldera (4-12s), circles overhead (12-18s), dives & blasts (18-24s)
    if (t < 12) {
      const p = smoothstep(3.5, 12, t);
      this.dragon.group.position.set(Math.sin(p * 2.2) * 28, THREE.MathUtils.lerp(-18, 36, p), THREE.MathUtils.lerp(-78, -22, p));
      this.dragon.group.lookAt(0, 14, 0);
    } else if (t < 18.5) {
      const p = (t - 12) / 6.5;
      const a = p * Math.PI * 1.45;
      this.dragon.group.position.set(Math.sin(a) * 34, 34 + Math.cos(a) * 6, Math.cos(a) * 34 - 8);
      this.dragon.group.lookAt(0, 4, -6);
    } else {
      const diveP = smoothstep(18.5, 22.8, t);
      const ascendP = smoothstep(24.5, 31, t);
      this.dragon.group.position.set(
        0,
        THREE.MathUtils.lerp(34, 16, diveP) + ascendP * 38,
        THREE.MathUtils.lerp(24, -18, diveP) - ascendP * 40,
      );
      this.dragon.group.lookAt(0, 1.2, -6);
    }
    this.dragon.update(t, t < 24 ? 0.72 : 0.45, t > 18 && t < 24.5 ? 0.62 : 0.24);

    if (t >= 11.5 && !this.dragonRoarDone) {
      this.dragonRoarDone = true;
      soundSynth.playPrimordialRoar('ignar', 1.45);
    }

    // Breath cone from dragon mouth to defender (19.5s - 24.5s)
    const breathVis = smoothstep(19.5, 20.5, t) * (1 - smoothstep(23.8, 25.2, t));
    const headWorld = new THREE.Vector3();
    this.dragon.head.getWorldPosition(headWorld);
    const targetPos = new THREE.Vector3(0, 1.2, -6);
    this.breathCone.position.copy(headWorld).lerp(targetPos, 0.5);
    this.breathCone.lookAt(targetPos);
    this.breathCone.rotateX(Math.PI / 2);
    const dist = headWorld.distanceTo(targetPos);
    this.breathCone.scale.set(1 + breathVis * 0.5, Math.max(0.1, dist / 58), 1 + breathVis * 0.5);
    (this.breathCone.material as THREE.MeshBasicMaterial).opacity = breathVis * 0.82;

    if (t >= 22.2 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('ignar', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    const blastP = smoothstep(22.0, 27.8, t);
    this.lavaBlast.position.set(0, 1.5, -6);
    this.lavaBlast.scale.setScalar(1 + blastP * 42);
    (this.lavaBlast.material as THREE.MeshBasicMaterial).opacity = blastP > 0 ? Math.sin(blastP * Math.PI) * 0.72 : 0;

    if (t >= 22.2) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.48;
    }

    // Camera choreography
    const shake = t >= 21.8 && t < 25.5 ? (1 - (t - 21.8) / 3.7) * 1.4 : 0;
    if (t < 5.5) {
      _vCam.set(4.5, 2.5, 19);
      _vLook.set(0, 2.3, 12);
    } else if (t < 18.5) {
      const p = (t - 5.5) / 13;
      _vCam.set(Math.sin(p * 1.5) * 28, 12 + p * 14, 34 + p * 12);
      _vLook.copy(this.dragon.group.position).multiplyScalar(0.6);
    } else if (t < 24.5) {
      _vCam.set(22, 11, 16);
      _vLook.set(0, 4, -6);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(24, 6.2, p), THREE.MathUtils.lerp(18, 2.6, p), THREE.MathUtils.lerp(28, 18, p));
      _vLook.set(0, 2.2, THREE.MathUtils.lerp(-6, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22 && t < 24.5 ? 64 : 50;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.2 && t < 23.1 ? (1 - (t - 22.2) / 0.9) * 0.95 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18.5 && t < 23.5 ? 0.68 : 0;
    this.hudEffects.radialTintColor = '#ff4500';
    this.hudEffects.radialTintAlpha = t >= 21.5 && t < 26 ? 0.45 : 0.14;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.dragon.dispose();
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 4. IGNAR U2 — SOL DA EXTINÇÃO (32s · 50% Max HP · Deserto do Sol Negro)
// ============================================================================
export class IgnarSolExtincaoCinematic {
  public readonly hudEffects = makeDefaultHudEffects();
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly solarStar = new THREE.Group();
  private readonly coronaRings: THREE.Mesh[] = [];
  private readonly glassSand: THREE.Mesh;
  private readonly shockWave: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private starFormedSfx = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    // Eclipse sky — pitch black zenith with burning solar rim
    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#040203'], [0.55, '#2d0a04'], [1, '#ea580c']], '#fde047', 0.26);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#1c0804', 0.0042);
    scene.add(this.root);

    // Desert dunes melting into shimmering molten obsidian glass!
    const sandGeo = new THREE.PlaneGeometry(260, 260, 36, 36);
    const sPos = sandGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      const d = Math.hypot(x, y);
      sPos.setZ(i, d > 16 ? Math.sin(x * 0.09) * Math.cos(y * 0.07) * 3.2 : 0);
    }
    sandGeo.computeVertexNormals();
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#522914',
      emissive: '#ff4500',
      emissiveIntensity: 0.15,
      roughness: 0.22,
      metalness: 0.55,
    });
    this.glassSand = new THREE.Mesh(sandGeo, glassMat);
    this.glassSand.rotation.x = -Math.PI / 2;
    this.root.add(this.glassSand);
    this.disposables.push(sandGeo, glassMat);

    // Black eclipse sun on the distant horizon
    const eclipseDisc = new THREE.Mesh(
      new THREE.CircleGeometry(28, 42),
      new THREE.MeshBasicMaterial({ color: '#050203' }),
    );
    eclipseDisc.position.set(0, 56, -120);
    const eclipseRing = new THREE.Mesh(
      new THREE.RingGeometry(27.5, 32, 42),
      new THREE.MeshBasicMaterial({ color: '#ff7b00', side: THREE.DoubleSide }),
    );
    eclipseRing.position.set(0, 56, -121);
    this.root.add(eclipseDisc, eclipseRing);
    this.disposables.push(eclipseDisc.geometry, eclipseDisc.material as THREE.Material, eclipseRing.geometry, eclipseRing.material as THREE.Material);

    const hemi = new THREE.HemisphereLight('#fb923c', '#180502', 1.15);
    const sun = new THREE.DirectionalLight('#fef08a', 2.6);
    sun.position.set(0, 48, 22);
    this.root.add(hemi, sun);

    // 25m Solar Plasma Star!
    const coreGeo = new THREE.IcosahedronGeometry(12.5, quality === 'low' ? 2 : 3);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#ff6a00',
      emissiveIntensity: 2.6,
      roughness: 0.1,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    this.solarStar.add(core);
    this.disposables.push(coreGeo, coreMat);

    const shellGeo = new THREE.IcosahedronGeometry(13.8, 2);
    const shellMat = new THREE.MeshBasicMaterial({
      color: '#ff4500',
      transparent: true,
      opacity: 0.42,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    this.solarStar.add(shell);
    this.disposables.push(shellGeo, shellMat);

    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.TorusGeometry(15.5 + i * 2.4, 0.55, 8, 40);
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? '#fef08a' : '#ff5500',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.set(i * 0.9, i * 0.7, 0);
      this.solarStar.add(ring);
      this.coronaRings.push(ring);
      this.disposables.push(rGeo, rMat);
    }
    this.solarStar.scale.setScalar(0.01);
    this.root.add(this.solarStar);

    const waveGeo = new THREE.RingGeometry(2, 9, 48);
    const waveMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockWave = new THREE.Mesh(waveGeo, waveMat);
    this.shockWave.rotation.x = -Math.PI / 2;
    this.shockWave.position.y = 0.35;
    this.root.add(this.shockWave);
    this.disposables.push(waveGeo, waveMat);

    soundSynth.playPrimordialRoar('ignar', 1.3);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    const floatY = smoothstep(2, 8, t) * 10 * (1 - smoothstep(26, 30, t));
    this.attacker.root.position.set(0, floatY, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -6);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 4 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 5-17s: Ignar compresses the 25m solar star above his raised hands -> desert sand melts to glowing glass!
    const growP = smoothstep(5, 16.5, t);
    const dropP = smoothstep(18.5, 22.8, t);
    const explodeP = smoothstep(22.8, 28.5, t);

    this.attacker.leftShoulder.rotation.x = -2.85 + dropP * 1.4;
    this.attacker.rightShoulder.rotation.x = -2.85 + dropP * 1.4;

    const starScale = THREE.MathUtils.lerp(0.01, 1.0, growP) * (1 + explodeP * 2.8);
    this.solarStar.scale.setScalar(starScale);
    this.solarStar.position.set(
      0,
      THREE.MathUtils.lerp(floatY + 18, 8.5, Math.pow(dropP, 2.0)),
      THREE.MathUtils.lerp(12, -6, Math.pow(dropP, 1.6)),
    );
    this.solarStar.rotation.y += dt * 1.6;
    for (let i = 0; i < this.coronaRings.length; i++) {
      this.coronaRings[i].rotation.x += dt * (1.2 + i * 0.6);
      this.coronaRings[i].rotation.z -= dt * (0.9 + i * 0.5);
    }

    // Sand glows hotter as the star nears the ground
    const gMat = this.glassSand.material as THREE.MeshStandardMaterial;
    gMat.emissiveIntensity = 0.15 + growP * 0.85 + dropP * 1.4;

    if (t >= 16.5 && !this.starFormedSfx) {
      this.starFormedSfx = true;
      soundSynth.playPrimordialRoar('ignar', 1.45);
    }

    // 22.8s CLIMAX DETONATION -> exact 50% Max HP once
    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('ignar', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.8) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    this.shockWave.position.set(0, 0.4, -6);
    this.shockWave.scale.setScalar(1 + explodeP * 32);
    (this.shockWave.material as THREE.MeshBasicMaterial).opacity = explodeP > 0 ? (1 - explodeP) * 0.95 : 0;

    // Camera Choreography
    const shake = t >= 22.6 && t < 26 ? (1 - (t - 22.6) / 3.4) * 1.6 : 0;
    if (t < 6) {
      _vCam.set(5, 3 + floatY * 0.4, 20);
      _vLook.set(0, 2.5 + floatY, 12);
    } else if (t < 18.5) {
      const p = (t - 6) / 12.5;
      _vCam.set(Math.sin(p * 1.6) * 28, 12 + p * 14, 38 + p * 18);
      _vLook.set(0, floatY + 14, 8);
    } else if (t < 24.0) {
      _vCam.set(24, 14, 22);
      _vLook.copy(this.solarStar.position);
    } else {
      const p = clamp01((t - 24) / 8);
      _vCam.set(THREE.MathUtils.lerp(32, 7.5, p), THREE.MathUtils.lerp(24, 3.2, p), THREE.MathUtils.lerp(42, 20, p));
      _vLook.set(0, 2.4, THREE.MathUtils.lerp(-6, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.6 && t < 25 ? 65 : 50;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 24.0 ? (1 - (t - 22.8) / 1.2) : 0;
    this.hudEffects.speedLinesAlpha = t >= 18.5 && t < 23.4 ? 0.72 : 0;
    this.hudEffects.radialTintColor = '#fbbf24';
    this.hudEffects.radialTintAlpha = t >= 22 && t < 27 ? 0.48 : 0.14;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}
