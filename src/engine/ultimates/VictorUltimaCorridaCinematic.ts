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
  hash1,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';
import {
  applyNaturalSprintPose,
  attachVictorGodSpeedOverlay,
  buildCompositeCarProp,
  createAthleticsTrackTexture,
  createEarthTextures,
  createStormBuildingTextures,
  evaluatePlanetaryRaceTelemetry,
  getVictorQualityBudget,
  GodSpeedClockBank,
  VictorAfterimagePool,
  VictorCharacterOverlayHandle,
  VictorCinematicCallbacks,
  VictorGodSpeedAudio,
  VictorGodSpeedHudEffects,
} from './VictorGodSpeedShared';

const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

type BiomeKey = 'track' | 'metro' | 'desert' | 'forest' | 'mountain' | 'ocean' | 'earth';

/**
 * VICTOR ALMEIDA — SUPERATAQUE 2 (ULTIMATE 2): GOD SPEED — A ÚLTIMA CORRIDA
 * Duration: 22 seconds · Damage: 35% Max HP (applied ONCE on Supreme Kinetic Punch)
 * 7 Preloaded Continuous 3D Environments:
 *   1. Pista de Largada -> 2. Metrópole -> 3. Deserto -> 4. Floresta ->
 *   5. Montanhas Nevadas -> 6. Oceano -> 7. Planeta Terra (Orbital 3D Model) -> Return to Track
 */
export class VictorUltimaCorridaCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: VictorCinematicCallbacks;
  private readonly audio = new VictorGodSpeedAudio();
  private readonly clocks = new GodSpeedClockBank();
  private readonly overlay: VictorCharacterOverlayHandle;

  public readonly hudEffects: VictorGodSpeedHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    fadeBlackAlpha: 0,
    godSpeedTintAlpha: 0,
    directionalBlurAlpha: 0,
    pressureWaveAlpha: 0,
    rainLensAlpha: 0,
    raceTelemetry: {
      visible: false,
      opacity: 0,
      currentSpeedKmh: 0,
      distanceKm: 0,
      planetaryProgressPct: 0,
      maxSpeedKmh: 0,
      raceElapsedSec: 0,
      lapCompleteBanner: false,
      frozenAtImpact: false,
      biomeLabel: 'Pista de Largada',
    },
  };

  private readonly stageRoot = new THREE.Group();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTex: THREE.Texture[] = [];

  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedFov: number;
  private readonly defenderHeight: number;
  private readonly defenderChestY: number;

  // 7 Preloaded 3D Environment Groups
  private readonly trackGroup = new THREE.Group();
  private readonly metroGroup = new THREE.Group();
  private readonly desertGroup = new THREE.Group();
  private readonly forestGroup = new THREE.Group();
  private readonly mountainGroup = new THREE.Group();
  private readonly oceanGroup = new THREE.Group();
  private readonly earthGroup = new THREE.Group();

  // Dynamic Biome Props
  private readonly startingBlockGroup = new THREE.Group();
  private readonly trackCrackGroup = new THREE.Group();
  private readonly craterGroup = new THREE.Group();
  private readonly metroScrollGroup = new THREE.Group();
  private readonly desertScrollGroup = new THREE.Group();
  private readonly forestScrollGroup = new THREE.Group();
  private readonly mountainScrollGroup = new THREE.Group();
  private readonly oceanScrollGroup = new THREE.Group();

  // Instanced Biome & Impact Particles
  private readonly sandInstanced: THREE.InstancedMesh;
  private readonly leafInstanced: THREE.InstancedMesh;
  private readonly snowInstanced: THREE.InstancedMesh;
  private readonly splashInstanced: THREE.InstancedMesh;
  private readonly oceanWakeMesh: THREE.Mesh;
  private readonly debrisInstanced: THREE.InstancedMesh;
  private readonly debrisState: { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Euler; scale: number }[] = [];

  // 3D Planet Earth + Equatorial Kinetic Speed Trail
  private readonly earthSphere: THREE.Mesh;
  private readonly earthCloudSphere: THREE.Mesh;
  private readonly earthTrailMesh: THREE.Mesh;
  private readonly earthTrailGeo: THREE.BufferGeometry;
  private readonly earthTrailTotalIndices: number;
  private readonly earthHeadFlare: THREE.Mesh;

  // Victor Speed VFX & Lighting
  private readonly afterimages: VictorAfterimagePool;
  private readonly speedConeGroup = new THREE.Group();
  private readonly speedConeMats: THREE.MeshBasicMaterial[] = [];
  private readonly shockRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly shockDome: THREE.Mesh;
  private readonly shockDomeMat: THREE.MeshBasicMaterial;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly kineticLight: THREE.PointLight;

  // Timeline one-shot cues & state
  private activeBiome: BiomeKey = 'track';
  private heartbeatsFired = 0;
  private firedMaxGodSpeed = false;
  private firedLaunch = false;
  private firedImpact = false;
  private damageApplied = false;
  private firedExhaustionBreath = 0;
  private lastStepAudioTime = -1;
  private lastAfterimageTime = -1;
  private stridePhase = 0;
  private scrollOffset = 0;
  private camInitialized = false;
  private disposed = false;

  // Frozen final telemetry snapshot captured at impact
  private frozenTelemetry = {
    speedKmh: 20_000_000,
    distanceKm: 40075,
    progressPct: 100,
    maxSpeedKmh: 20_000_000,
    raceElapsedSec: 10.2,
  };

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: VictorCinematicCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.callbacks = callbacks;

    this.savedBackground = scene.background;
    this.savedFog = scene.fog as THREE.Fog | THREE.FogExp2 | null;
    this.savedFov = camera.fov;

    this.defenderHeight = computeRigHeight(defender);
    this.defenderChestY = this.defenderHeight * 0.66;

    const budget = getVictorQualityBudget(quality);
    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposableGeos.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      this.disposableMats.push(m);
      return m;
    };
    const trackT = <T extends THREE.Texture>(t: T): T => {
      this.disposableTex.push(t);
      return t;
    };

    this.callbacks.setOriginalArenaVisible?.(false);
    scene.add(this.stageRoot);

    this.overlay = attachVictorGodSpeedOverlay(attacker);
    this.afterimages = new VictorAfterimagePool(this.stageRoot, budget.afterimageCount);

    // Master Lighting Rig (dynamically tinted per biome)
    this.hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x263140, 1.15);
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(28, 42, 22);
    this.kineticLight = new THREE.PointLight(0x9be2ff, 0, 26, 1.4);
    this.stageRoot.add(this.hemiLight, this.sunLight, this.kineticLight);

    // =========================================================================
    // ENVIRONMENT 1: PISTA DE LARGADA (Athletics Stadium Track + Starting Blocks + Bleachers)
    // =========================================================================
    const trackTex = createAthleticsTrackTexture(budget.texMain);
    this.disposableTex.push(trackTex.map, trackTex.bumpMap);
    const trackMat = trackM(
      new THREE.MeshStandardMaterial({
        map: trackTex.map,
        bumpMap: trackTex.bumpMap,
        bumpScale: 0.035,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );
    const trackPlane = new THREE.Mesh(trackG(new THREE.PlaneGeometry(18, 220)), trackMat);
    trackPlane.rotation.x = -Math.PI * 0.5;
    trackPlane.position.set(0, 0, -60);
    this.trackGroup.add(trackPlane);

    // Stadium infield grass flanking the athletics track
    const grassMat = trackM(new THREE.MeshStandardMaterial({ color: 0x265434, roughness: 0.88, metalness: 0.02 }));
    const grassL = new THREE.Mesh(trackG(new THREE.PlaneGeometry(140, 240)), grassMat);
    grassL.rotation.x = -Math.PI * 0.5;
    grassL.position.set(-79, -0.02, -60);
    const grassR = new THREE.Mesh(trackG(new THREE.PlaneGeometry(140, 240)), grassMat);
    grassR.rotation.x = -Math.PI * 0.5;
    grassR.position.set(79, -0.02, -60);
    this.trackGroup.add(grassL, grassR);

    // Empty tiered stadium bleachers on left & right sides
    const concreteMat = trackM(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.1 }));
    const seatMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.58, metalness: 0.15 }));
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 6; tier++) {
        const step = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 0.9, 130)), tier % 2 === 0 ? concreteMat : seatMat);
        step.position.set(side * (16 + tier * 2.1), 0.45 + tier * 0.88, -22);
        this.trackGroup.add(step);
      }
      // Tall stadium floodlight towers
      for (let t = 0; t < 3; t++) {
        const tower = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.48, 26, 8)), concreteMat);
        tower.position.set(side * 28, 13, 18 - t * 48);
        const rack = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 2.2, 0.7)), trackM(new THREE.MeshBasicMaterial({ color: 0xfff8e7 })));
        rack.position.set(side * 26.5, 25.5, 18 - t * 48);
        rack.rotation.y = side * -0.4;
        this.trackGroup.add(tower, rack);
      }
    }

    // Open golden-dusk athletic stadium sky dome
    const trackSkyTex = trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#0c1c36'],
          [0.42, '#1e4270'],
          [0.72, '#4e7ca8'],
          [0.88, '#d69c6c'],
          [1, '#1e293b'],
        ],
        '#f8e6d0',
        0.34,
        0,
      ),
    );
    const trackSky = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(260, 24, 16)),
      trackM(new THREE.MeshBasicMaterial({ map: trackSkyTex, side: THREE.BackSide, fog: false })),
    );
    this.trackGroup.add(trackSky);

    // Composite 3D Professional Sprinter Starting Blocks (slotted aluminum rail + dual angled rubber foot pedals!)
    const railMat = trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.84 }));
    const pedalMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.76, metalness: 0.12 }));
    const rail = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.11, 0.05, 0.92)), railMat);
    rail.position.set(0, 0.025, 0.35);
    const pedalL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.15, 0.16, 0.11)), pedalMat);
    pedalL.position.set(-0.14, 0.09, 0.22);
    pedalL.rotation.x = 0.58;
    const pedalR = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.15, 0.16, 0.11)), pedalMat);
    pedalR.position.set(0.14, 0.09, 0.56);
    pedalR.rotation.x = 0.64;
    this.startingBlockGroup.add(rail, pedalL, pedalR);
    this.startingBlockGroup.position.set(0, 0, 1.45);
    this.trackGroup.add(this.startingBlockGroup);

    // Ground cracks at starting line (revealed on explosive launch)
    const crackMat = trackM(new THREE.MeshBasicMaterial({ color: 0x0b0e14, side: THREE.DoubleSide }));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const crack = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.08, 1.6 + hash1(i * 5) * 1.4)), crackMat);
      crack.rotation.x = -Math.PI * 0.5;
      crack.rotation.z = ang;
      crack.position.set(Math.cos(ang) * 0.65, 0.025, 1.35 + Math.sin(ang) * 0.65);
      this.trackCrackGroup.add(crack);
    }
    this.trackCrackGroup.visible = false;
    this.trackGroup.add(this.trackCrackGroup);

    // Impact Crater on the track (revealed on Scene 6 Supreme Kinetic Punch!)
    const craterRock = createProceduralRockTextures(
      Math.min(1024, budget.texMain),
      { base: '#3d332d', vein: '#57483f', strata: '#29221e', crack: '#120e0c' },
      3,
      3,
    );
    this.disposableTex.push(craterRock.map, craterRock.bumpMap, craterRock.roughnessMap);
    const craterMat = trackM(
      new THREE.MeshStandardMaterial({
        map: craterRock.map,
        bumpMap: craterRock.bumpMap,
        bumpScale: 0.12,
        roughness: 0.9,
      }),
    );
    const craterCore = new THREE.Mesh(trackG(new THREE.CircleGeometry(5.8, 32)), crackMat);
    craterCore.rotation.x = -Math.PI * 0.5;
    craterCore.position.set(0, 0.028, -2.5);
    this.craterGroup.add(craterCore);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rim = new THREE.Mesh(trackG(createSculptedRockGeometry(0.95 + hash1(i * 4) * 0.65, 1, i * 11, [1.4, 0.55, 1.1], 0.3)), craterMat);
      rim.position.set(Math.cos(ang) * 5.6, 0.25, -2.5 + Math.sin(ang) * 5.6);
      rim.rotation.y = ang;
      this.craterGroup.add(rim);
    }
    this.craterGroup.visible = false;
    this.trackGroup.add(this.craterGroup);
    this.stageRoot.add(this.trackGroup);

    // =========================================================================
    // ENVIRONMENT 2: METRÓPOLE (High-speed urban highway, bridges, tunnels, vehicles)
    // =========================================================================
    const metroAsphalt = trackM(new THREE.MeshStandardMaterial({ color: 0x1b222e, roughness: 0.62, metalness: 0.16 }));
    const metroRoad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(24, 340)), metroAsphalt);
    metroRoad.rotation.x = -Math.PI * 0.5;
    metroRoad.position.set(0, 0, -100);
    this.metroGroup.add(metroRoad);
    this.metroGroup.add(this.metroScrollGroup);

    const bldTex = createStormBuildingTextures(Math.min(1024, budget.texMain), 42);
    this.disposableTex.push(bldTex.map, bldTex.emissiveMap);
    const metroBldMat = trackM(
      new THREE.MeshStandardMaterial({
        map: bldTex.map,
        emissiveMap: bldTex.emissiveMap,
        emissive: new THREE.Color(0xbae6fd),
        emissiveIntensity: 0.45,
        roughness: 0.36,
        metalness: 0.42,
      }),
    );
    const bridgeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.22 }));
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 40 - Math.floor(i / 2) * 24;
      const h = 24 + hash1(i * 13.7) * 44;
      const tower = new THREE.Mesh(trackG(new THREE.BoxGeometry(14, h, 18)), metroBldMat);
      tower.position.set(side * 22, h * 0.5, z);
      this.metroScrollGroup.add(tower);
    }
    // Overpass bridges & illuminated concrete tunnel arches
    for (let b = 0; b < 4; b++) {
      const z = -10 - b * 60;
      const span = new THREE.Mesh(trackG(new THREE.BoxGeometry(30, 2.2, 8)), bridgeMat);
      span.position.set(0, 9.5, z);
      const pillarL = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 9.5, 4)), bridgeMat);
      pillarL.position.set(-13.5, 4.75, z);
      const pillarR = pillarL.clone();
      pillarR.position.x = 13.5;
      this.metroScrollGroup.add(span, pillarL, pillarR);
    }
    // Parked/traffic vehicles streaking past
    for (let c = 0; c < 6; c++) {
      const car = buildCompositeCarProp(c % 2 === 0 ? 0x334155 : 0x7c2d12, trackG, trackM);
      car.position.set(c % 2 === 0 ? -5.8 : 5.8, 0, 18 - c * 36);
      this.metroScrollGroup.add(car);
    }
    this.metroGroup.visible = false;
    this.stageRoot.add(this.metroGroup);

    // =========================================================================
    // ENVIRONMENT 3: DESERTO (Sculpted Golden Dunes + Sandstone Rocks + Giant Sand Wake)
    // =========================================================================
    const sandMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd9a15b, roughness: 0.92, metalness: 0.02 }));
    const duneGeo = trackG(new THREE.PlaneGeometry(240, 360, 36, 48));
    duneGeo.rotateX(-Math.PI * 0.5);
    const dPos = duneGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dPos.count; i++) {
      const x = dPos.getX(i);
      const z = dPos.getZ(i);
      const corridor = smoothstep(3.5, 16, Math.abs(x));
      const h = (Math.sin(x * 0.06 + z * 0.03) * 6.5 + Math.cos(z * 0.045) * 4.2 + 5.5) * corridor;
      dPos.setY(i, Math.max(0, h));
    }
    duneGeo.computeVertexNormals();
    const duneMesh = new THREE.Mesh(duneGeo, sandMat);
    duneMesh.position.set(0, 0, -80);
    this.desertGroup.add(duneMesh);
    this.desertGroup.add(this.desertScrollGroup);

    const sandstoneMat = trackM(new THREE.MeshStandardMaterial({ color: 0xa15d34, roughness: 0.88, metalness: 0.04 }));
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rock = new THREE.Mesh(
        trackG(createSculptedRockGeometry(3.5 + hash1(i * 9.1) * 4.5, 1, i * 17, [1.5, 1.1, 1.3], 0.3)),
        sandstoneMat,
      );
      rock.position.set(side * (14 + hash1(i * 6.3) * 26), 1.8, 30 - i * 18);
      this.desertScrollGroup.add(rock);
    }

    // Giant billowing sand wake behind Victor (InstancedMesh)
    const sandPuffGeo = trackG(new THREE.DodecahedronGeometry(0.45, 0));
    const sandPuffMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xe6b873, roughness: 0.95, transparent: true, opacity: 0.72 }),
    );
    this.sandInstanced = new THREE.InstancedMesh(sandPuffGeo, sandPuffMat, budget.sandCount);
    this.sandInstanced.frustumCulled = false;
    this.desertGroup.add(this.sandInstanced);
    this.desertGroup.visible = false;
    this.stageRoot.add(this.desertGroup);

    // =========================================================================
    // ENVIRONMENT 4: FLORESTA (Trail, River, Composite Multi-Part Trees, Swirling Leaves)
    // =========================================================================
    const forestGroundMat = trackM(new THREE.MeshStandardMaterial({ color: 0x2c4727, roughness: 0.92 }));
    const trailMat = trackM(new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 }));
    const riverMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.14, metalness: 0.48 }));
    const forestFloor = new THREE.Mesh(trackG(new THREE.PlaneGeometry(220, 340)), forestGroundMat);
    forestFloor.rotation.x = -Math.PI * 0.5;
    forestFloor.position.set(0, 0, -80);
    const trail = new THREE.Mesh(trackG(new THREE.PlaneGeometry(6.5, 340)), trailMat);
    trail.rotation.x = -Math.PI * 0.5;
    trail.position.set(0, 0.02, -80);
    const river = new THREE.Mesh(trackG(new THREE.PlaneGeometry(14, 340)), riverMat);
    river.rotation.x = -Math.PI * 0.5;
    river.position.set(16, 0.015, -80);
    this.forestGroup.add(forestFloor, trail, river, this.forestScrollGroup);

    // Composite instanced trees (trunks + layered conical canopies with per-instance color variation!)
    const trunkGeo = trackG(new THREE.CylinderGeometry(0.32, 0.48, 4.6, 7));
    const trunkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.92 }));
    const canopyGeo = trackG(new THREE.ConeGeometry(2.6, 7.2, 8));
    const canopyMat = trackM(new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 0.85 }));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, budget.treeCount);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, budget.treeCount);
    trunkInst.frustumCulled = canopyInst.frustumCulled = false;
    const tintColor = new THREE.Color();
    for (let i = 0; i < budget.treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (6.2 + hash1(i * 8.3) * 32) + (side === 1 ? 14 : 0);
      const z = 40 - hash1(i * 15.7) * 260;
      const s = 0.78 + hash1(i * 4.1) * 0.65;
      _quat.identity();
      _pos.set(x, 2.3 * s, z);
      _scale.set(s, s, s);
      _m4.compose(_pos, _quat, _scale);
      trunkInst.setMatrixAt(i, _m4);

      _pos.set(x, 6.2 * s, z);
      _scale.set(s, s, s);
      _m4.compose(_pos, _quat, _scale);
      canopyInst.setMatrixAt(i, _m4);
      tintColor.setHSL(0.31 + (hash1(i * 3.1) - 0.5) * 0.06, 0.46, 0.24 + hash1(i * 6.7) * 0.14);
      canopyInst.setColorAt(i, tintColor);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    this.forestScrollGroup.add(trunkInst, canopyInst);

    // Swirling displaced forest leaves (InstancedMesh)
    const leafGeo = trackG(new THREE.PlaneGeometry(0.18, 0.1));
    const leafMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7, side: THREE.DoubleSide }));
    this.leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, budget.sandCount);
    this.leafInstanced.frustumCulled = false;
    this.forestGroup.add(this.leafInstanced);
    this.forestGroup.visible = false;
    this.stageRoot.add(this.forestGroup);

    // =========================================================================
    // ENVIRONMENT 5: MONTANHAS NEVADAS (Jagged Alpine Peaks, Snow Ridges, Ice Particles)
    // =========================================================================
    const snowMat = trackM(new THREE.MeshStandardMaterial({ color: 0xe6f0fa, roughness: 0.65, metalness: 0.08 }));
    const cliffMat = trackM(new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.84, metalness: 0.14 }));
    const ridgeFloor = new THREE.Mesh(trackG(new THREE.PlaneGeometry(180, 340)), snowMat);
    ridgeFloor.rotation.x = -Math.PI * 0.5;
    ridgeFloor.position.set(0, 0, -80);
    this.mountainGroup.add(ridgeFloor, this.mountainScrollGroup);

    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const peakH = 26 + hash1(i * 11.9) * 38;
      const peak = new THREE.Mesh(
        trackG(createSculptedRockGeometry(10 + hash1(i * 5.7) * 8, 1, i * 23, [1.2, peakH / 12, 1.15], 0.34)),
        i % 3 === 0 ? snowMat : cliffMat,
      );
      peak.position.set(side * (18 + hash1(i * 7.3) * 28), peakH * 0.36, 36 - i * 16);
      this.mountainScrollGroup.add(peak);
    }
    const snowFlakeGeo = trackG(new THREE.OctahedronGeometry(0.08, 0));
    const snowFlakeMat = trackM(new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 }));
    this.snowInstanced = new THREE.InstancedMesh(snowFlakeGeo, snowFlakeMat, budget.snowCount);
    this.snowInstanced.frustumCulled = false;
    this.mountainGroup.add(this.snowInstanced);
    this.mountainGroup.visible = false;
    this.stageRoot.add(this.mountainGroup);

    // =========================================================================
    // ENVIRONMENT 6: OCEANO (Sunlit 3D Waves, Footstep Water Explosions, Long White Wake!)
    // =========================================================================
    const oceanGeo = trackG(new THREE.PlaneGeometry(340, 380, 32, 36));
    oceanGeo.rotateX(-Math.PI * 0.5);
    const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i++) {
      const x = oPos.getX(i);
      const z = oPos.getZ(i);
      oPos.setY(i, Math.sin(x * 0.14 + z * 0.09) * 0.32 + Math.cos(z * 0.18) * 0.18);
    }
    oceanGeo.computeVertexNormals();
    const oceanMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0x074b78,
        roughness: 0.12,
        metalness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    );
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, -0.15, -90);
    this.oceanGroup.add(oceanMesh, this.oceanScrollGroup);

    // Long foaming white wake trailing behind Victor on the ocean surface!
    const wakeMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe6f7ff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.oceanWakeMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(1.9, 95)), wakeMat);
    this.oceanWakeMesh.rotation.x = -Math.PI * 0.5;
    this.oceanWakeMesh.position.set(0, 0.06, 48);
    this.oceanGroup.add(this.oceanWakeMesh);

    const splashGeo = trackG(new THREE.SphereGeometry(0.18, 7, 6));
    const splashMat = trackM(new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.82 }));
    this.splashInstanced = new THREE.InstancedMesh(splashGeo, splashMat, budget.splashCount);
    this.splashInstanced.frustumCulled = false;
    this.oceanGroup.add(this.splashInstanced);
    this.oceanGroup.visible = false;
    this.stageRoot.add(this.oceanGroup);

    // =========================================================================
    // ENVIRONMENT 7: PLANETA TERRA (3D Spherical Earth, Cloud Deck, GLSL Atmosphere, Equatorial Trail)
    // =========================================================================
    const earthTex = createEarthTextures(budget.texEarth);
    this.disposableTex.push(earthTex.map, earthTex.roughnessMap, earthTex.cloudMap);
    const earthR = 14;
    const earthMat = trackM(
      new THREE.MeshStandardMaterial({
        map: earthTex.map,
        roughnessMap: earthTex.roughnessMap,
        roughness: 0.85,
        metalness: 0.12,
      }),
    );
    this.earthSphere = new THREE.Mesh(trackG(new THREE.SphereGeometry(earthR, budget.earthSegments, budget.earthSegments)), earthMat);
    this.earthGroup.add(this.earthSphere);

    // Drifting translucent cloud layer
    const cloudMat = trackM(
      new THREE.MeshStandardMaterial({
        map: earthTex.cloudMap,
        transparent: true,
        opacity: 0.75,
        roughness: 0.9,
        depthWrite: false,
      }),
    );
    this.earthCloudSphere = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(earthR * 1.016, budget.earthSegments, budget.earthSegments)),
      cloudMat,
    );
    this.earthGroup.add(this.earthCloudSphere);

    // Custom GLSL Fresnel Atmospheric Blue Scattering Halo
    const atmoMat = trackM(
      new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color(0x56b9ff) },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vViewPos = mv.xyz;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vec3 viewDir = normalize(-vViewPos);
            float rim = pow(1.0 - max(0.0, dot(viewDir, vNormal)), 3.2);
            gl_FragColor = vec4(glowColor, rim * 0.88);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthWrite: false,
      }),
    );
    const atmoMesh = new THREE.Mesh(trackG(new THREE.SphereGeometry(earthR * 1.065, 42, 32)), atmoMat);
    this.earthGroup.add(atmoMesh);

    // Starfield sphere surrounding Planet Earth
    const starPositions = new Float32Array(1200 * 3);
    for (let i = 0; i < 1200; i++) {
      const th = hash1(i * 7.3) * Math.PI * 2;
      const ph = Math.acos(2 * hash1(i * 13.1) - 1);
      const rad = 110 + hash1(i * 3.7) * 40;
      starPositions[i * 3] = rad * Math.sin(ph) * Math.cos(th);
      starPositions[i * 3 + 1] = rad * Math.cos(ph);
      starPositions[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = trackG(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starPts = new THREE.Points(
      starGeo,
      trackM(new THREE.PointsMaterial({ color: 0xeef6ff, size: 0.75, sizeAttenuation: true })),
    );
    this.earthGroup.add(starPts);

    // Glowing White-Blue Equatorial Kinetic Speed Trail wrapping 360° around Earth!
    const orbitPts: THREE.Vector3[] = [];
    const orbitSegs = 96;
    const trailR = earthR * 1.032;
    for (let i = 0; i <= orbitSegs; i++) {
      const ang = (i / orbitSegs) * Math.PI * 2;
      orbitPts.push(new THREE.Vector3(Math.sin(ang) * trailR, Math.sin(ang * 2) * 0.45, Math.cos(ang) * trailR));
    }
    const orbitCurve = new THREE.CatmullRomCurve3(orbitPts);
    this.earthTrailGeo = trackG(new THREE.TubeGeometry(orbitCurve, 128, 0.24, 8, false));
    this.earthTrailTotalIndices = this.earthTrailGeo.index ? this.earthTrailGeo.index.count : 0;
    const earthTrailMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xbfeaff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.earthTrailMesh = new THREE.Mesh(this.earthTrailGeo, earthTrailMat);
    this.earthGroup.add(this.earthTrailMesh);

    this.earthHeadFlare = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.62, 14, 12)),
      trackM(new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95 })),
    );
    this.earthGroup.add(this.earthHeadFlare);

    this.earthGroup.visible = false;
    this.stageRoot.add(this.earthGroup);

    // =========================================================================
    // SHARED SPEED CONES, SHOCKWAVE RINGS, AND SUPREME IMPACT DEBRIS
    // =========================================================================
    this.stageRoot.add(this.speedConeGroup);
    for (let i = 0; i < 4; i++) {
      const m = trackM(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf0f9ff : 0x7dd3fc,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const cone = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.55 + i * 0.34, 2.6 + i * 0.7, 22, 1, true)), m);
      cone.rotation.x = -Math.PI * 0.5;
      cone.position.z = 0.6 + i * 0.85;
      this.speedConeGroup.add(cone);
      this.speedConeMats.push(m);
    }
    this.speedConeGroup.visible = false;

    this.shockDomeMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shockDome = new THREE.Mesh(trackG(new THREE.SphereGeometry(1, 28, 20)), this.shockDomeMat);
    this.shockDome.visible = false;
    this.stageRoot.add(this.shockDome);

    for (let i = 0; i < 6; i++) {
      const m = trackM(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffffff : 0x7dd3fc,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const ring = new THREE.Mesh(trackG(new THREE.RingGeometry(0.85, 1.08, 42)), m);
      ring.visible = false;
      this.stageRoot.add(ring);
      this.shockRings.push({ mesh: ring, mat: m });
    }

    const debGeo = trackG(createSculptedRockGeometry(0.24, 1, 13, [1.2, 0.8, 1.0], 0.3));
    const debMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4b3f39, roughness: 0.88 }));
    this.debrisInstanced = new THREE.InstancedMesh(debGeo, debMat, budget.debrisCount);
    this.debrisInstanced.visible = false;
    this.debrisInstanced.frustumCulled = false;
    for (let i = 0; i < budget.debrisCount; i++) {
      this.debrisState.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(hash1(i) * 6, hash1(i + 3) * 6, 0),
        scale: 0.45 + hash1(i * 5.7) * 1.45,
      });
    }
    this.stageRoot.add(this.debrisInstanced);

    // Initial track setup: Victor in lane 4 at z = +1.0, Opponent near start/return line at z = -2.8
    this.switchBiome('track');
    resetRigJoints(attacker);
    resetRigJoints(defender);
    attacker.root.position.set(0, 0, 1.0);
    attacker.root.rotation.set(0, Math.PI, 0);
    defender.root.position.set(0, 0, -2.8);
    defender.root.rotation.set(0, 0, 0);
  }

  private switchBiome(biome: BiomeKey): void {
    this.activeBiome = biome;
    this.trackGroup.visible = biome === 'track';
    this.metroGroup.visible = biome === 'metro';
    this.desertGroup.visible = biome === 'desert';
    this.forestGroup.visible = biome === 'forest';
    this.mountainGroup.visible = biome === 'mountain';
    this.oceanGroup.visible = biome === 'ocean';
    this.earthGroup.visible = biome === 'earth';

    switch (biome) {
      case 'track':
        this.scene.background = new THREE.Color(0x162d4d);
        this.scene.fog = new THREE.FogExp2(0x284366, 0.0065);
        this.hemiLight.color.setHex(0xd6e8ff);
        this.hemiLight.groundColor.setHex(0x3a2520);
        this.sunLight.color.setHex(0xffebd0);
        this.sunLight.intensity = 2.2;
        break;
      case 'metro':
        this.scene.background = new THREE.Color(0x0c1728);
        this.scene.fog = new THREE.FogExp2(0x13243b, 0.011);
        this.hemiLight.color.setHex(0x8bc6f5);
        this.sunLight.color.setHex(0xe0f2fe);
        this.sunLight.intensity = 1.9;
        break;
      case 'desert':
        this.scene.background = new THREE.Color(0xe6b578);
        this.scene.fog = new THREE.FogExp2(0xdca96c, 0.0085);
        this.hemiLight.color.setHex(0xfff3d6);
        this.hemiLight.groundColor.setHex(0x9a6532);
        this.sunLight.color.setHex(0xffe0a3);
        this.sunLight.intensity = 2.6;
        break;
      case 'forest':
        this.scene.background = new THREE.Color(0x6fa6d6);
        this.scene.fog = new THREE.FogExp2(0x557c68, 0.01);
        this.hemiLight.color.setHex(0xd4f2dc);
        this.hemiLight.groundColor.setHex(0x1e381f);
        this.sunLight.color.setHex(0xfff5db);
        this.sunLight.intensity = 2.1;
        break;
      case 'mountain':
        this.scene.background = new THREE.Color(0x9fc2e6);
        this.scene.fog = new THREE.FogExp2(0xcbe0f5, 0.0095);
        this.hemiLight.color.setHex(0xe8f4ff);
        this.hemiLight.groundColor.setHex(0x63768c);
        this.sunLight.color.setHex(0xf8fbff);
        this.sunLight.intensity = 2.35;
        break;
      case 'ocean':
        this.scene.background = new THREE.Color(0x4ea5e8);
        this.scene.fog = new THREE.FogExp2(0x7ac3f2, 0.0052);
        this.hemiLight.color.setHex(0xe0f4ff);
        this.hemiLight.groundColor.setHex(0x074b78);
        this.sunLight.color.setHex(0xfff6e0);
        this.sunLight.intensity = 2.55;
        break;
      case 'earth':
        this.scene.background = new THREE.Color(0x01030a);
        this.scene.fog = null;
        this.hemiLight.color.setHex(0x3a5c8a);
        this.hemiLight.groundColor.setHex(0x050812);
        this.sunLight.color.setHex(0xfffaf0);
        this.sunLight.intensity = 2.85;
        this.sunLight.position.set(42, 20, 34);
        break;
    }
  }

  private setCameraInstantOrDamp(
    pos: THREE.Vector3,
    look: THREE.Vector3,
    fov: number,
    dt: number,
    snap = false,
    shake = 0,
  ): void {
    if (snap || !this.camInitialized) {
      this.camera.position.copy(pos);
      this.camera.fov = fov;
      this.camInitialized = true;
    } else {
      this.camera.position.x = damp(this.camera.position.x, pos.x, 11, dt);
      this.camera.position.y = damp(this.camera.position.y, pos.y, 11, dt);
      this.camera.position.z = damp(this.camera.position.z, pos.z, 11, dt);
      this.camera.fov = damp(this.camera.fov, fov, 9, dt);
    }
    if (shake > 0.001) {
      const t = this.clocks.cameraTime;
      this.camera.position.x += Math.sin(t * 78) * shake;
      this.camera.position.y += Math.cos(t * 67) * shake;
    }
    this.camera.lookAt(look);
    this.camera.updateProjectionMatrix();
  }

  private spawnImpactDebris(): void {
    this.debrisInstanced.visible = true;
    for (let i = 0; i < this.debrisState.length; i++) {
      const st = this.debrisState[i];
      const ang = hash1(i * 13.7) * Math.PI * 2;
      const spd = 12 + hash1(i * 17.9) * 38;
      st.pos.set(Math.cos(ang) * 1.4, 0.25 + hash1(i * 4.3) * 1.6, -2.6 + Math.sin(ang) * 1.4);
      st.vel.set(Math.cos(ang) * spd * 0.72, 6 + hash1(i * 9.3) * 18, Math.sin(ang) * spd * 0.65 - 18);
    }
  }

  public update(elapsed: number, dt: number): void {
    if (this.disposed) return;

    // Independent God Speed clocks: world freezes to 0.001x during 4.2s..17.45s, snaps back at impact!
    const inGodSpeed = elapsed >= 4.2 && elapsed < 17.45;
    const worldScale = inGodSpeed ? 0.001 : 1.0;
    this.clocks.advance(dt, worldScale);

    const a = this.attacker;
    const d = this.defender;
    const vt = this.clocks.victorTime;

    a.auraRing.visible = false;
    d.auraRing.visible = false;
    a.shieldDome.visible = false;
    d.shieldDome.visible = false;
    this.afterimages.update(dt);

    // Base HUD reset
    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.directionalBlurAlpha = 0;
    this.hudEffects.pressureWaveAlpha = 0;
    this.hudEffects.vignetteAlpha = inGodSpeed ? 0.34 : 0.22;
    this.hudEffects.godSpeedTintAlpha = damp(this.hudEffects.godSpeedTintAlpha, inGodSpeed ? 0.42 : 0, 7, dt);
    this.hudEffects.fadeBlackAlpha =
      elapsed < 0.35 ? 1 - smoothstep(0, 0.35, elapsed) : elapsed > 21.4 ? smoothstep(21.4, 22.0, elapsed) : 0;

    this.overlay.setEyeGlow(inGodSpeed ? 0.95 : 0);
    this.overlay.setAirflow(inGodSpeed ? 0.92 : 0, vt);
    this.kineticLight.intensity = damp(this.kineticLight.intensity, inGodSpeed ? 2.8 : 0, 8, dt);

    // Update coupled planetary race telemetry (active from explosive launch at 5.65s until fade-out in Scene 7)
    const tel = this.hudEffects.raceTelemetry!;
    if (elapsed < 5.65) {
      tel.visible = false;
      tel.opacity = 0;
      tel.lapCompleteBanner = false;
      tel.frozenAtImpact = false;
    } else if (elapsed < 17.45) {
      const raceElapsed = elapsed - 5.65;
      const evalRes = evaluatePlanetaryRaceTelemetry(raceElapsed, 10.2, 40075, 20_000_000);
      tel.visible = true;
      tel.opacity = smoothstep(5.65, 6.1, elapsed);
      tel.currentSpeedKmh = evalRes.speedKmh;
      tel.distanceKm = evalRes.distanceKm;
      tel.planetaryProgressPct = evalRes.progressPct;
      tel.maxSpeedKmh = evalRes.maxSpeedKmh;
      tel.raceElapsedSec = evalRes.raceElapsedSec;
      tel.lapCompleteBanner = elapsed >= 15.1 && elapsed <= 16.5;
      tel.frozenAtImpact = false;
      this.frozenTelemetry = evalRes;
      this.audio.updateEpicRaceIntensity(evalRes.progressPct / 100);
    } else {
      // Freeze counters on final values at impact, then smoothly fade out during Victor's exhaustion!
      tel.visible = elapsed < 21.35;
      tel.opacity = 1 - smoothstep(19.6, 21.25, elapsed);
      tel.currentSpeedKmh = this.frozenTelemetry.speedKmh;
      tel.distanceKm = this.frozenTelemetry.distanceKm;
      tel.planetaryProgressPct = 100;
      tel.maxSpeedKmh = this.frozenTelemetry.maxSpeedKmh;
      tel.raceElapsedSec = this.frozenTelemetry.raceElapsedSec;
      tel.lapCompleteBanner = false;
      tel.frozenAtImpact = true;
    }

    // Keep opponent standing practically frozen near start/return line when track is visible before impact
    if (elapsed < 17.45 && this.activeBiome === 'track') {
      d.root.visible = true;
      resetRigJoints(d);
      d.root.position.set(0, 0, -2.8);
      d.root.rotation.set(0, 0, 0);
      d.leftShoulder.rotation.set(-0.55, 0.2, -0.16);
      d.leftElbow.rotation.set(-1.05, 0, 0);
      d.rightShoulder.rotation.set(-0.62, -0.2, 0.16);
      d.rightElbow.rotation.set(-0.98, 0, 0);
    }

    // =========================================================================
    // SCENE 1 (0–4s): PREPARAÇÃO DE UM ATLETA — Starting blocks crouch + 5 alternating close-ups + 3 heartbeats
    // =========================================================================
    if (elapsed < 4.0) {
      if (this.activeBiome !== 'track') this.switchBiome('track');
      a.root.visible = true;
      this.speedConeGroup.visible = false;
      this.overlay.setKineticFist(0, vt);
      this.overlay.setSweatVisible(false, vt);
      this.overlay.setEyelidsClosed(0);

      // Authentic sprinter starting-block preparation posture:
      // 0..2.2s: "On your marks" (one knee low near track, hands behind line, head bowed)
      // 2.2..4.0s: "Set!" (hips rise smoothly, spine aligns taut, tension coils!)
      const setLift = smoothstep(2.2, 3.6, elapsed);
      resetRigJoints(a);
      a.root.position.set(0, 0, 1.0);
      a.root.rotation.set(0, Math.PI, 0);

      a.pelvis.position.set(0, THREE.MathUtils.lerp(0.46, 0.66, setLift), 0.16);
      a.pelvis.rotation.set(THREE.MathUtils.lerp(0.68, 0.96, setLift), 0, 0);
      a.torso.rotation.set(THREE.MathUtils.lerp(0.42, 0.34, setLift), 0, 0);
      a.head.rotation.set(THREE.MathUtils.lerp(0.28, -0.18, setLift), 0, 0);

      // Hands planted behind white start line supporting weight
      a.leftShoulder.rotation.set(-1.32 - setLift * 0.18, 0, -0.08);
      a.rightShoulder.rotation.set(-1.32 - setLift * 0.18, 0, 0.08);
      a.leftElbow.rotation.set(-0.14, 0, 0);
      a.rightElbow.rotation.set(-0.14, 0, 0);

      // Front knee bent forward, rear knee near ground rising on "Set!"
      a.leftHip.rotation.set(-1.55 + setLift * 0.35, 0, 0);
      a.leftKnee.rotation.set(1.72 - setLift * 0.48, 0, 0);
      a.rightHip.rotation.set(-0.72 - setLift * 0.22, 0, 0);
      a.rightKnee.rotation.set(1.88 - setLift * 0.68, 0, 0);

      // Three tense heartbeats as ambient sound hushes
      if (this.heartbeatsFired === 0 && elapsed >= 1.85) {
        this.heartbeatsFired = 1;
        this.audio.playSneakerStep('track', 0.22);
        this.audio.playBreath(false);
        this.audio.playHeartbeat(0.95);
      } else if (this.heartbeatsFired === 1 && elapsed >= 2.65) {
        this.heartbeatsFired = 2;
        this.audio.playHeartbeat(1.1);
      } else if (this.heartbeatsFired === 2 && elapsed >= 3.45) {
        this.heartbeatsFired = 3;
        this.audio.playHeartbeat(1.25);
      }

      // 5 Alternating Athletic Close-Ups: 1. Sneakers -> 2. Fingers -> 3. Coiled Legs -> 4. Breathing -> 5. Eyes
      if (elapsed < 0.85) {
        _camPos.set(0.75, 0.24, 1.82);
        _camLook.set(0, 0.12, 1.42);
        this.setCameraInstantOrDamp(_camPos, _camLook, 28, dt, elapsed < 0.06);
      } else if (elapsed < 1.65) {
        _camPos.set(-0.68, 0.22, 0.22);
        _camLook.set(0, 0.14, 0.64);
        this.setCameraInstantOrDamp(_camPos, _camLook, 26, dt, elapsed < 0.91);
      } else if (elapsed < 2.45) {
        _camPos.set(1.38, 0.56, 1.05);
        _camLook.set(0, 0.52, 1.12);
        this.setCameraInstantOrDamp(_camPos, _camLook, 32, dt, elapsed < 1.71);
      } else if (elapsed < 3.2) {
        _camPos.set(-0.92, 0.86, 0.18);
        _camLook.set(0, 0.72, 0.92);
        this.setCameraInstantOrDamp(_camPos, _camLook, 30, dt, elapsed < 2.51);
      } else {
        _camPos.set(0.18, 0.74, -0.05);
        _camLook.set(0, 0.68, 0.78);
        this.setCameraInstantOrDamp(_camPos, _camLook, 24, dt, elapsed < 3.26);
      }
    }
    // =========================================================================
    // SCENE 2 (4–6s): GOD SPEED MÁXIMO — Head lift, Maximum Ignition, Explosive Launch off Starting Blocks!
    // =========================================================================
    else if (elapsed < 6.0) {
      if (this.activeBiome !== 'track') this.switchBiome('track');
      a.root.visible = true;
      tel.biomeLabel = 'Pista de Largada';

      if (!this.firedMaxGodSpeed && elapsed >= 4.2) {
        this.firedMaxGodSpeed = true;
        this.audio.playGodSpeedIgnition(true);
        this.audio.startEpicRaceScore();
        this.hudEffects.flashAlpha = 0.48;
      }

      if (elapsed < 5.38) {
        // Coiled maximum God Speed crouch — head lifts subtly, ground vibrates, pressure aura builds!
        const p = smoothstep(4.0, 5.38, elapsed);
        resetRigJoints(a);
        a.root.position.set(0, 0, 1.0);
        a.root.rotation.set(0, Math.PI, 0);
        a.pelvis.position.set(0, 0.66 - p * 0.05, 0.16);
        a.pelvis.rotation.set(0.96, 0, 0);
        a.torso.rotation.set(0.32, 0, 0);
        a.head.rotation.set(THREE.MathUtils.lerp(-0.18, -0.62, p), 0, 0);
        a.leftShoulder.rotation.set(-1.5, 0, -0.08);
        a.rightShoulder.rotation.set(-1.5, 0, 0.08);
        a.leftHip.rotation.set(-1.22, 0, 0);
        a.leftKnee.rotation.set(1.26, 0, 0);
        a.rightHip.rotation.set(-0.92, 0, 0);
        a.rightKnee.rotation.set(1.22, 0, 0);

        this.shockDome.visible = elapsed >= 4.2;
        const wP = smoothstep(4.2, 5.35, elapsed);
        this.shockDome.position.set(0, 0.72, 1.0);
        this.shockDome.scale.setScalar(0.5 + wP * 11);
        this.shockDomeMat.opacity = (1 - wP) * 0.42;
        this.hudEffects.pressureWaveAlpha = (1 - wP) * 0.55;

        const vib = p * 0.045;
        _camPos.set(THREE.MathUtils.lerp(0.24, 0.62, p), 0.72, THREE.MathUtils.lerp(-0.1, -0.35, p));
        _camLook.set(0, 0.66, 0.85);
        this.setCameraInstantOrDamp(_camPos, _camLook, THREE.MathUtils.lerp(24, 34, p), dt, false, vib);
      } else {
        // 5.38s: EXPLOSIVE LAUNCH! Blocks kick backward, track fractures, giant pressure ring explodes, Victor vanishes!
        const lp = smoothstep(5.38, 5.98, elapsed);
        if (!this.firedLaunch) {
          this.firedLaunch = true;
          this.audio.playDelayedShockwaveDetonation(0.85);
          this.audio.playKineticDash(1.35);
          this.hudEffects.flashAlpha = 0.72;
          this.trackCrackGroup.visible = true;
        }
        // Kick starting blocks violently backward!
        this.startingBlockGroup.position.set(0, Math.sin(lp * Math.PI) * 0.9, 1.45 + lp * 5.2);
        this.startingBlockGroup.rotation.x = lp * 4.5;

        // Victor rockets down the track out of frame leaving crisp afterimages!
        a.root.position.set(0, 0, 1.0 - lp * 48);
        a.root.rotation.set(0, Math.PI, 0);
        this.stridePhase += dt * 28;
        applyNaturalSprintPose(a, this.stridePhase, 1.0);
        if (elapsed - this.lastAfterimageTime > 0.05) {
          this.lastAfterimageTime = elapsed;
          this.afterimages.spawn(a.root.position, a.root.rotation.y, 0.34, 0.42);
        }
        this.speedConeGroup.visible = true;
        this.speedConeGroup.position.set(0, 1.05, a.root.position.z);
        for (const m of this.speedConeMats) m.opacity = 0.45 * (1 - lp * 0.4);

        // Huge ground launch pressure ring
        const r0 = this.shockRings[0];
        r0.mesh.visible = true;
        r0.mesh.position.set(0, 0.95, 0.6);
        r0.mesh.rotation.set(0, 0, 0);
        r0.mesh.scale.setScalar(0.8 + lp * 24);
        r0.mat.opacity = (1 - lp) * 0.82;

        this.hudEffects.speedLinesAlpha = 0.85;
        this.hudEffects.directionalBlurAlpha = 0.72;
        _camPos.set(1.65, 1.15, 2.2);
        _camLook.set(0, 1.0, -14);
        this.setCameraInstantOrDamp(_camPos, _camLook, 58, dt, false, 0.14 * (1 - lp));
      }
    }
    // =========================================================================
    // SCENE 3 (6–9s): ACELERAÇÃO PLANETÁRIA (Metrópole) — Authentic high-speed sprint across streets, bridges, tunnels
    // =========================================================================
    else if (elapsed < 9.0) {
      if (this.activeBiome !== 'metro') {
        this.switchBiome('metro');
        this.afterimages.clear();
        this.scrollOffset = 0;
        this.shockDome.visible = false;
        for (const r of this.shockRings) r.mesh.visible = false;
      }
      tel.biomeLabel = 'Metrópole';
      a.root.visible = true;
      d.root.visible = false;

      const p = smoothstep(6.0, 9.0, elapsed);
      const scrollSpeed = 95 + p * 115;
      this.scrollOffset = (this.scrollOffset + dt * scrollSpeed) % 60;
      this.metroScrollGroup.position.z = this.scrollOffset;

      a.root.position.set(0, 0, 0);
      a.root.rotation.set(0, Math.PI, 0);
      this.stridePhase += dt * (20 + p * 14);
      applyNaturalSprintPose(a, this.stridePhase, 1.0);
      this.kineticLight.position.set(0, 1.4, -0.4);

      this.speedConeGroup.visible = true;
      this.speedConeGroup.position.set(0, 1.05, 0);
      for (let i = 0; i < this.speedConeMats.length; i++) {
        this.speedConeMats[i].opacity = (0.28 + p * 0.25) * (1 - i * 0.15);
      }

      if (elapsed - this.lastAfterimageTime > 0.065) {
        this.lastAfterimageTime = elapsed;
        this.afterimages.spawn(new THREE.Vector3(0, 0, 1.65), Math.PI, 0.34, 0.24);
      }
      if (elapsed - this.lastStepAudioTime > 0.16) {
        this.lastStepAudioTime = elapsed;
        this.audio.playSneakerStep('asphalt', 0.15);
      }

      this.hudEffects.speedLinesAlpha = 0.55 + p * 0.3;
      this.hudEffects.directionalBlurAlpha = 0.45 + p * 0.3;

      // Dynamic side-tracking athletic camera showing Victor's full natural sprint mechanics!
      const sideX = THREE.MathUtils.lerp(3.4, -3.2, smoothstep(6.0, 8.9, elapsed));
      _camPos.set(sideX, 1.28 + Math.sin(vt * 2.4) * 0.18, 0.65);
      _camLook.set(0, 1.05, -2.2);
      this.setCameraInstantOrDamp(_camPos, _camLook, 52 + p * 12, dt, elapsed < 6.08, 0.03);
    }
    // =========================================================================
    // SCENE 4 (9–13s): ATRAVESSANDO O MUNDO — Deserto -> Floresta -> Montanhas Nevadas -> Oceano!
    // =========================================================================
    else if (elapsed < 13.0) {
      a.root.visible = true;
      d.root.visible = false;
      a.root.position.set(0, 0, 0);
      a.root.rotation.set(0, Math.PI, 0);
      this.stridePhase += dt * 34;
      applyNaturalSprintPose(a, this.stridePhase, 1.0);
      this.kineticLight.position.set(0, 1.4, -0.4);

      this.speedConeGroup.visible = true;
      this.speedConeGroup.position.set(0, 1.05, 0);
      for (let i = 0; i < this.speedConeMats.length; i++) {
        this.speedConeMats[i].opacity = 0.42 * (1 - i * 0.14);
      }

      this.hudEffects.speedLinesAlpha = 0.78;
      this.hudEffects.directionalBlurAlpha = 0.62;

      if (elapsed < 10.0) {
        // 9.0–10.0s: DESERTO + gigantic sand plume behind Victor
        if (this.activeBiome !== 'desert') {
          this.switchBiome('desert');
          this.scrollOffset = 0;
          this.audio.playWindGust(1.1, 0.24, 920);
        }
        tel.biomeLabel = 'Deserto';
        this.scrollOffset = (this.scrollOffset + dt * 165) % 54;
        this.desertScrollGroup.position.z = this.scrollOffset;
        if (elapsed - this.lastStepAudioTime > 0.14) {
          this.lastStepAudioTime = elapsed;
          this.audio.playSneakerStep('sand', 0.18);
        }
        // Billowing sand wake
        for (let i = 0; i < this.sandInstanced.count; i++) {
          const prog = (i / this.sandInstanced.count + vt * 2.8) % 1;
          const spread = 0.35 + prog * 4.6;
          _pos.set((hash1(i * 5.1) - 0.5) * spread * 2, 0.25 + prog * 3.8 * hash1(i * 9.7), 0.7 + prog * 28);
          _quat.identity();
          _scale.setScalar(0.5 + prog * 2.4);
          _m4.compose(_pos, _quat, _scale);
          this.sandInstanced.setMatrixAt(i, _m4);
        }
        this.sandInstanced.instanceMatrix.needsUpdate = true;

        _camPos.set(4.6, 2.2, 4.2);
        _camLook.set(0, 1.15, -3.0);
        this.setCameraInstantOrDamp(_camPos, _camLook, 58, dt, elapsed < 9.07, 0.04);
      } else if (elapsed < 11.0) {
        // 10.0–11.0s: FLORESTA + swirling displaced leaves streaming between trees
        if (this.activeBiome !== 'forest') {
          this.switchBiome('forest');
          this.scrollOffset = 0;
          this.audio.playWindGust(1.0, 0.24, 1380);
        }
        tel.biomeLabel = 'Floresta';
        this.scrollOffset = (this.scrollOffset + dt * 185) % 60;
        this.forestScrollGroup.position.z = this.scrollOffset;
        for (let i = 0; i < this.leafInstanced.count; i++) {
          const prog = (i / this.leafInstanced.count + vt * 3.1) % 1;
          const ang = prog * 12 + i;
          const rad = 0.6 + prog * 4.2;
          _pos.set(Math.cos(ang) * rad, 0.4 + hash1(i * 4.7) * 4.2, 0.6 + prog * 22);
          _euler.set(vt * 8 + i, vt * 6, i);
          _quat.setFromEuler(_euler);
          _scale.setScalar(0.8 + hash1(i * 3.1) * 1.1);
          _m4.compose(_pos, _quat, _scale);
          this.leafInstanced.setMatrixAt(i, _m4);
        }
        this.leafInstanced.instanceMatrix.needsUpdate = true;

        _camPos.set(-3.2, 1.65, 3.6);
        _camLook.set(0, 1.15, -4.5);
        this.setCameraInstantOrDamp(_camPos, _camLook, 62, dt, elapsed < 10.07, 0.04);
      } else if (elapsed < 12.0) {
        // 11.0–12.0s: MONTANHAS NEVADAS + snow/ice particle bursts
        if (this.activeBiome !== 'mountain') {
          this.switchBiome('mountain');
          this.scrollOffset = 0;
          this.audio.playWindGust(1.0, 0.28, 1750);
        }
        tel.biomeLabel = 'Montanhas Nevadas';
        this.scrollOffset = (this.scrollOffset + dt * 205) % 48;
        this.mountainScrollGroup.position.z = this.scrollOffset;
        if (elapsed - this.lastStepAudioTime > 0.14) {
          this.lastStepAudioTime = elapsed;
          this.audio.playSneakerStep('snow', 0.18);
        }
        for (let i = 0; i < this.snowInstanced.count; i++) {
          const prog = (i / this.snowInstanced.count + vt * 3.4) % 1;
          _pos.set((hash1(i * 8.1) - 0.5) * 14, 0.2 + hash1(i * 11.3) * 6.5, -14 + prog * 36);
          _quat.identity();
          _scale.setScalar(0.7 + hash1(i * 2.9) * 1.3);
          _m4.compose(_pos, _quat, _scale);
          this.snowInstanced.setMatrixAt(i, _m4);
        }
        this.snowInstanced.instanceMatrix.needsUpdate = true;

        _camPos.set(4.8, 2.8, 3.2);
        _camLook.set(0, 1.1, -4.0);
        this.setCameraInstantOrDamp(_camPos, _camLook, 60, dt, elapsed < 11.07, 0.045);
      } else {
        // 12.0–13.0s: OCEANO — Running across open ocean with explosive splashes & AERIAL camera!
        if (this.activeBiome !== 'ocean') {
          this.switchBiome('ocean');
          this.scrollOffset = 0;
          this.audio.playWindGust(1.1, 0.3, 1500);
        }
        tel.biomeLabel = 'Oceano';
        if (elapsed - this.lastStepAudioTime > 0.12) {
          this.lastStepAudioTime = elapsed;
          this.audio.playSneakerStep('ocean', 0.24);
        }
        // Long white foam wake pulsing dynamically behind Victor
        this.oceanWakeMesh.scale.x = 1 + Math.sin(vt * 24) * 0.12;
        for (let i = 0; i < this.splashInstanced.count; i++) {
          const prog = (i / this.splashInstanced.count + vt * 3.6) % 1;
          const side = i % 2 === 0 ? 1 : -1;
          _pos.set(
            side * (0.35 + prog * 4.2 + hash1(i * 4.1) * 1.4),
            Math.max(0.05, Math.sin(prog * Math.PI) * (3.2 + hash1(i * 7.7) * 2.2)),
            0.5 + prog * 28,
          );
          _quat.identity();
          _scale.setScalar(0.6 + Math.sin(prog * Math.PI) * 1.6);
          _m4.compose(_pos, _quat, _scale);
          this.splashInstanced.setMatrixAt(i, _m4);
        }
        this.splashInstanced.instanceMatrix.needsUpdate = true;

        // Sweeping aerial shot showing Victor cutting across the sunlit ocean leaving a massive white wake!
        const aerialP = smoothstep(12.0, 13.0, elapsed);
        _camPos.set(THREE.MathUtils.lerp(6.5, 11.5, aerialP), THREE.MathUtils.lerp(8.5, 16.5, aerialP), THREE.MathUtils.lerp(9.5, 16.0, aerialP));
        _camLook.set(0, 0.4, 3.0);
        this.setCameraInstantOrDamp(_camPos, _camLook, 56, dt, elapsed < 12.07, 0.03);
      }
    }
    // =========================================================================
    // SCENE 5 (13–16s): VOLTA COMPLETA AO PLANETA — Ascending into orbit, 3D Earth + 360° Equatorial Trail!
    // =========================================================================
    else if (elapsed < 16.0) {
      if (this.activeBiome !== 'earth') {
        this.switchBiome('earth');
        this.afterimages.clear();
        this.audio.playWindGust(2.2, 0.32, 2200);
      }
      tel.biomeLabel = 'Órbita Planetária';
      a.root.visible = false;
      d.root.visible = false;
      this.speedConeGroup.visible = false;

      const orbP = smoothstep(13.0, 15.85, elapsed);
      // Gently rotate Earth & drifting cloud sphere
      this.earthSphere.rotation.y = 0.65 + orbP * 0.42;
      this.earthCloudSphere.rotation.y = 0.72 + orbP * 0.56;

      // Animate the white-blue equatorial kinetic trail completing a full 360° circle around Earth!
      const lapProg = smoothstep(13.05, 15.35, elapsed);
      const drawCount = Math.floor(this.earthTrailTotalIndices * clamp01(lapProg));
      this.earthTrailGeo.setDrawRange(0, drawCount);

      const headAng = lapProg * Math.PI * 2;
      const trailR = 14 * 1.032;
      this.earthHeadFlare.position.set(
        Math.sin(headAng) * trailR,
        Math.sin(headAng * 2) * 0.45,
        Math.cos(headAng) * trailR,
      );
      this.earthHeadFlare.scale.setScalar(0.85 + Math.sin(vt * 28) * 0.2);

      // Camera pulls out from atmospheric ascent to full planet framing, then dives back down at 15.5s!
      const pullOut = smoothstep(13.0, 14.3, elapsed);
      const diveBack = smoothstep(15.45, 16.0, elapsed);
      const camDist = THREE.MathUtils.lerp(22, 42, pullOut) * (1 - diveBack * 0.52);
      const camAng = -0.35 + orbP * 0.85;
      _camPos.set(Math.sin(camAng) * camDist, 8.5 * (1 - diveBack * 0.6), Math.cos(camAng) * camDist);
      _camLook.set(0, 0, 0);
      this.setCameraInstantOrDamp(_camPos, _camLook, 44 + diveBack * 20, dt, elapsed < 13.08);
      this.hudEffects.speedLinesAlpha = 0.35 + diveBack * 0.55;
      this.hudEffects.directionalBlurAlpha = diveBack * 0.65;
    }
    // =========================================================================
    // SCENE 6 (16–19s): SOCO CINÉTICO SUPREMO — Maximum speed approach, slow-mo fist contact, 1,000m Launch!
    // =========================================================================
    else if (elapsed < 19.0) {
      if (this.activeBiome !== 'track') {
        this.switchBiome('track');
        this.afterimages.clear();
        this.startingBlockGroup.position.set(0, 0, 6.2);
        this.trackCrackGroup.visible = true;
      }
      tel.biomeLabel = 'Retorno à Pista';
      a.root.visible = true;
      d.root.visible = true;

      if (elapsed < 17.45) {
        // 16.0–17.45s: Victor rockets back toward the frozen opponent, kinetic energy compressing into his RIGHT FIST!
        const approachP = smoothstep(16.0, 17.05, elapsed);
        const slowContactP = smoothstep(17.05, 17.45, elapsed);
        const victorZ = THREE.MathUtils.lerp(36, -1.35, approachP) - slowContactP * 0.52;
        a.root.position.set(0, 0, victorZ);
        a.root.rotation.set(0, Math.PI, 0);

        // Sprint -> Explosive Kinetic Straight Punch wind-up & delivery!
        if (elapsed < 16.95) {
          this.stridePhase += dt * 36;
          applyNaturalSprintPose(a, this.stridePhase, 1.0);
          a.rightShoulder.rotation.set(0.65, -0.3, 0.2);
          a.rightElbow.rotation.set(-1.3, 0, 0);
        } else {
          resetRigJoints(a);
          const aimPitch = THREE.MathUtils.clamp((this.defenderChestY - 1.24) * 0.55, -0.32, 0.36);
          a.pelvis.position.set(0, a.basePelvisY - 0.1, 0);
          a.torso.rotation.set(0.32, 0.48 * slowContactP, 0);
          a.rightShoulder.rotation.set(-1.46 - aimPitch, 0.15, 0.06);
          a.rightElbow.rotation.set(-0.12, 0, 0);
          a.leftShoulder.rotation.set(0.62, 0.25, -0.35);
          a.leftHip.rotation.set(-0.62, 0, 0);
          a.leftKnee.rotation.set(0.74, 0, 0);
          a.rightHip.rotation.set(0.55, 0, 0);
          a.rightKnee.rotation.set(0.42, 0, 0);
        }

        const chargeK = smoothstep(16.15, 17.42, elapsed);
        this.overlay.setKineticFist(chargeK * 1.25, vt);
        this.kineticLight.position.set(0, 1.35, victorZ - 0.5);
        this.kineticLight.intensity = 2.5 + chargeK * 5.0;

        this.speedConeGroup.visible = true;
        this.speedConeGroup.position.set(0, 1.15, victorZ);
        for (const m of this.speedConeMats) m.opacity = 0.55;

        if (elapsed - this.lastAfterimageTime > 0.055 && elapsed < 17.05) {
          this.lastAfterimageTime = elapsed;
          this.afterimages.spawn(a.root.position, Math.PI, 0.36, 0.35);
        }

        this.hudEffects.speedLinesAlpha = elapsed < 17.05 ? 0.85 : 0.45;
        this.hudEffects.directionalBlurAlpha = elapsed < 17.05 ? 0.72 : 0.28;

        // 16.0–16.8s: Close-up on Victor's intensely focused sprinting face!
        // 16.8–17.45s: Extreme slow-motion lateral framing of the charged fist approaching the frozen opponent!
        if (elapsed < 16.82) {
          _camPos.set(0.45, 1.48, victorZ - 1.28);
          _camLook.set(0, 1.42, victorZ);
          this.setCameraInstantOrDamp(_camPos, _camLook, 32, dt, elapsed < 16.08, 0.04);
        } else {
          _camPos.set(1.95, this.defenderChestY + 0.08, -2.05);
          _camLook.set(0, this.defenderChestY, -2.45);
          this.setCameraInstantOrDamp(_camPos, _camLook, 32, dt, elapsed < 16.88, 0.025);
        }
      } else {
        // 17.45s: SUPREME KINETIC IMPACT! God Speed deactivates, epic music cuts, 1,000m Launch + Crater!
        if (!this.firedImpact) {
          this.firedImpact = true;
          this.audio.cutEpicRaceScore();
          this.audio.playDelayedShockwaveDetonation(1.45);
          this.hudEffects.flashAlpha = 0.96;
          this.craterGroup.visible = true;
          this.spawnImpactDebris();
        }
        if (!this.damageApplied && elapsed >= 17.52) {
          this.damageApplied = true;
          this.callbacks.onImpactApplyDamage();
        }

        const blastT = elapsed - 17.45; // 0..1.55s
        const blastP = clamp01(blastT / 1.5);
        this.speedConeGroup.visible = false;
        this.overlay.setKineticFist(Math.max(0, 1 - blastT * 3.5), vt);

        // Victor follows through firmly planted at the crater edge
        resetRigJoints(a);
        a.root.position.set(0, 0, -1.65);
        a.root.rotation.set(0, Math.PI, 0);
        a.pelvis.position.set(0, a.basePelvisY - 0.12, 0);
        a.torso.rotation.set(0.28, 0.42, 0);
        a.rightShoulder.rotation.set(-1.42, 0.18, 0.06);
        a.leftHip.rotation.set(-0.55, 0, 0);
        a.leftKnee.rotation.set(0.65, 0, 0);

        // Colossal shockwave dome & 6 concentric atmospheric pressure rings
        this.shockDome.visible = blastT < 1.1;
        this.shockDome.position.set(0, this.defenderChestY, -2.8);
        this.shockDome.scale.setScalar(1.2 + blastT * 52);
        this.shockDomeMat.opacity = Math.max(0, (1 - blastT / 1.1) * 0.62);

        for (let i = 0; i < this.shockRings.length; i++) {
          const r = this.shockRings[i];
          const rp = clamp01((blastT - i * 0.06) / 0.9);
          r.mesh.visible = rp > 0 && rp < 1;
          r.mesh.position.set(0, this.defenderChestY, -2.8 - i * 8);
          r.mesh.rotation.set(0, 0, 0);
          r.mesh.scale.setScalar(1.2 + rp * (26 + i * 7));
          r.mat.opacity = (1 - rp) * 0.85;
        }

        // Launch opponent ~1,000m cinematically down the horizon!
        const easeOut = 1 - Math.pow(1 - blastP, 2.5);
        const launchDist = easeOut * 480;
        const arcY = Math.max(0.3, Math.sin(blastP * Math.PI) * 14.5);
        d.root.position.set(Math.sin(blastT * 6) * 0.8, arcY, -2.8 - launchDist);
        d.root.rotation.set(-1.4 - blastT * 5.2, blastT * 3.1, blastT * 3.8);

        // Hurled crater boulders & volumetric dust debris
        for (let i = 0; i < this.debrisState.length; i++) {
          const st = this.debrisState[i];
          st.vel.y -= 22 * dt;
          st.pos.addScaledVector(st.vel, dt);
          if (st.pos.y < 0.12) {
            st.pos.y = 0.12;
            st.vel.y *= -0.25;
          }
          st.rot.x += dt * 8;
          st.rot.y += dt * 6;
          _quat.setFromEuler(st.rot);
          _scale.setScalar(st.scale);
          _m4.compose(st.pos, _quat, _scale);
          this.debrisInstanced.setMatrixAt(i, _m4);
        }
        this.debrisInstanced.instanceMatrix.needsUpdate = true;

        this.hudEffects.speedLinesAlpha = Math.max(0, 0.88 * (1 - blastP * 0.7));
        this.hudEffects.pressureWaveAlpha = Math.max(0, 0.85 * (1 - blastT * 0.9));

        const shake = Math.max(0, 0.62 * (1 - blastT * 0.6));
        _camPos.set(6.8 + blastP * 5.5, 3.2 + blastP * 4.5, 5.2 - blastP * 12);
        _camLook.set(0, 2.2, -16 - blastP * 120);
        this.setCameraInstantOrDamp(_camPos, _camLook, 62, dt, blastT < 0.05, shake);
      }
    }
    // =========================================================================
    // SCENE 7 (19–22s): EXAUSTÃO DE VICTOR — Music silent, hands on knees, heavy panting, sweat, leg tremble!
    // =========================================================================
    else {
      this.shockDome.visible = false;
      for (const r of this.shockRings) r.mesh.visible = false;
      this.speedConeGroup.visible = false;
      this.overlay.setKineticFist(0, vt);
      this.overlay.setSweatVisible(true, vt);

      const exP = smoothstep(19.0, 22.0, elapsed);
      // Heavy panting audio in quiet post-impact atmosphere
      if (this.firedExhaustionBreath === 0 && elapsed >= 19.15) {
        this.firedExhaustionBreath = 1;
        this.audio.playBreath(true);
      } else if (this.firedExhaustionBreath === 1 && elapsed >= 20.15) {
        this.firedExhaustionBreath = 2;
        this.audio.playBreath(true);
      } else if (this.firedExhaustionBreath === 2 && elapsed >= 21.1) {
        this.firedExhaustionBreath = 3;
        this.audio.playBreath(true);
      }

      // Detailed exhausted body posture:
      // Bent forward at waist, hands braced on knees, shoulders heaving deeply, subtle knee/leg tremble, eyes closing briefly
      resetRigJoints(a);
      a.root.position.set(0, 0, -1.65);
      a.root.rotation.set(0, Math.PI, 0);

      const heave = Math.sin(vt * 5.2); // rapid fatigued breathing
      const legTremble = Math.sin(vt * 29) * 0.028 * (1 - exP * 0.35);

      a.pelvis.position.set(0, a.basePelvisY - 0.14 + heave * 0.015, 0);
      a.pelvis.rotation.set(0.24, 0, 0);
      a.torso.rotation.set(0.64 + heave * 0.075, 0, 0);
      a.neck.rotation.set(-0.22 - heave * 0.04, 0, 0);
      a.head.rotation.set(-0.12 + Math.sin(vt * 2.6) * 0.05, 0, 0);

      // Hands braced down on bent knees
      a.leftShoulder.rotation.set(-0.78 + heave * 0.06, 0, -0.06);
      a.leftElbow.rotation.set(-0.22, 0, 0);
      a.rightShoulder.rotation.set(-0.78 + heave * 0.06, 0, 0.06);
      a.rightElbow.rotation.set(-0.22, 0, 0);

      // Bent legs with authentic fatigue tremble
      a.leftHip.rotation.set(-0.44 + legTremble, 0, 0.05);
      a.leftKnee.rotation.set(0.56 - legTremble, 0, 0);
      a.rightHip.rotation.set(-0.38 - legTremble, 0, -0.05);
      a.rightKnee.rotation.set(0.52 + legTremble, 0, 0);

      // Momentarily closes eyes in genuine exhaustion around 19.6..20.5s
      const fatigueBlink = smoothstep(19.5, 19.85, elapsed) * (1 - smoothstep(20.25, 20.6, elapsed));
      this.overlay.setEyelidsClosed(fatigueBlink);

      // Camera starts showing Victor's full exhausted body, then slowly pushes in on his panting face!
      _camPos.set(
        THREE.MathUtils.lerp(2.2, 0.22, exP),
        THREE.MathUtils.lerp(1.18, 1.16, exP),
        THREE.MathUtils.lerp(-4.25, -2.82, exP),
      );
      _camLook.set(0, THREE.MathUtils.lerp(0.96, 1.18, exP), -1.85);
      this.setCameraInstantOrDamp(_camPos, _camLook, THREE.MathUtils.lerp(42, 26, exP), dt, elapsed < 19.07);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.audio.dispose();
    this.overlay.dispose();
    this.afterimages.dispose();
    this.attacker.root.visible = true;
    this.defender.root.visible = true;
    this.scene.remove(this.stageRoot);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();
    this.callbacks.setOriginalArenaVisible?.(true);

    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTex) t.dispose();
  }
}
