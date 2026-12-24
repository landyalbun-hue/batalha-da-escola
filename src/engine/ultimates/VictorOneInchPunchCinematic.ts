import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  clamp01,
  computeRigHeight,
  createAtmosphericSkyTexture,
  damp,
  hash1,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';
import {
  attachVictorGodSpeedOverlay,
  buildCompositeCarProp,
  createRaindropTeardropGeometry,
  createStormBuildingTextures,
  createWetAsphaltTextures,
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
const _handWorld = new THREE.Vector3();

interface HeroRaindropItem {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  deformAmt: number;
  baseScale: number;
  fallSpeed: number;
}

interface StreetObstacleItem {
  group: THREE.Group;
  originPos: THREE.Vector3;
  hitZ: number;
  smashed: boolean;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
}

/**
 * VICTOR ALMEIDA — SUPERATAQUE 1: GOD SPEED — ONE INCH PUNCH
 * Duration: 22 seconds · Unlock Level: 5 · Damage: 25% Max HP (applied ONCE on God Speed release)
 * Exclusive Stage: Metrópole da Chuva Congelada
 */
export class VictorOneInchPunchCinematic {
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
    raceTelemetry: null,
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

  // Stage actors & VFX
  private readonly rainInstanced: THREE.InstancedMesh;
  private readonly rainData: { x: number; y: number; z: number; speed: number; scale: number }[] = [];
  private readonly heroDrops: HeroRaindropItem[] = [];
  private readonly puddleRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; baseX: number; baseZ: number }[] = [];
  private readonly storefrontGlasses: { mesh: THREE.Mesh; baseX: number }[] = [];
  private readonly obstacles: StreetObstacleItem[] = [];
  private readonly debrisInstanced: THREE.InstancedMesh;
  private readonly debrisState: { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Euler; scale: number }[] = [];
  private readonly waterSprayInstanced: THREE.InstancedMesh;
  private readonly waterSprayState: { pos: THREE.Vector3; vel: THREE.Vector3; scale: number }[] = [];

  private readonly speedTrailGroup = new THREE.Group();
  private readonly speedTrailRibbons: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly afterimages: VictorAfterimagePool;
  private readonly pressureSphere: THREE.Mesh;
  private readonly pressureSphereMat: THREE.MeshBasicMaterial;
  private readonly impactShockRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly chestCompressRing: THREE.Mesh;
  private readonly chestCompressMat: THREE.MeshBasicMaterial;
  private readonly godSpeedLight: THREE.PointLight;
  private readonly keyLight: THREE.DirectionalLight;

  // One-shot trigger flags
  private firedHeartbeat = false;
  private firedGodSpeedOn = false;
  private firedDash1 = false;
  private firedDashLeft = false;
  private firedDashRight = false;
  private firedDashFront = false;
  private firedContact = false;
  private firedRelease = false;
  private damageApplied = false;
  private lastAfterimageTime = -1;
  private camInitialized = false;
  private disposed = false;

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

    // Hide original combat arena & switch to stormy night metropolis
    this.callbacks.setOriginalArenaVisible?.(false);
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.FogExp2(0x0a1322, 0.0145);
    scene.add(this.stageRoot);

    // Attach temporary non-destructive God Speed overlay to Victor
    this.overlay = attachVictorGodSpeedOverlay(attacker);
    this.afterimages = new VictorAfterimagePool(this.stageRoot, budget.afterimageCount);

    // 1. Stormy Night Sky Dome with brooding clouds
    const skyTex = trackT(
      createAtmosphericSkyTexture(
        budget.texMain,
        Math.max(256, budget.texMain / 2),
        [
          [0, '#03060d'],
          [0.32, '#081223'],
          [0.64, '#132238'],
          [1, '#09111d'],
        ],
        '#1f324d',
        0.52,
        0,
      ),
    );
    const skyDome = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(280, 28, 18)),
      trackM(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })),
    );
    this.stageRoot.add(skyDome);

    // 2. Three-point cinematic storm lighting
    const hemi = new THREE.HemisphereLight(0x6d99c7, 0x0b1220, 1.05);
    this.keyLight = new THREE.DirectionalLight(0xcbe5ff, 1.75);
    this.keyLight.position.set(18, 36, 16);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.2);
    rimLight.position.set(-20, 14, -22);
    this.godSpeedLight = new THREE.PointLight(0x9be2ff, 0, 22, 1.5);
    this.godSpeedLight.position.set(0, 2.2, 0);
    this.stageRoot.add(hemi, this.keyLight, rimLight, this.godSpeedLight);

    // 3. Wide wet-asphalt boulevard (extends > 560m along -Z for the 500m launch!)
    const asphalt = createWetAsphaltTextures(budget.texMain, 5, 65);
    this.disposableTex.push(asphalt.map, asphalt.bumpMap, asphalt.roughnessMap);
    const roadMat = trackM(
      new THREE.MeshStandardMaterial({
        map: asphalt.map,
        bumpMap: asphalt.bumpMap,
        bumpScale: 0.04,
        roughnessMap: asphalt.roughnessMap,
        roughness: 0.48,
        metalness: 0.28,
      }),
    );
    const roadMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(24, 660)), roadMat);
    roadMesh.rotation.x = -Math.PI * 0.5;
    roadMesh.position.set(0, 0, -250);
    roadMesh.receiveShadow = true;
    this.stageRoot.add(roadMesh);

    // Dashed yellow/white lane markings offset +0.02m above road to prevent Z-fighting
    const laneMat = trackM(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.1 }));
    const laneGeo = trackG(new THREE.PlaneGeometry(0.24, 4.2));
    const laneInst = new THREE.InstancedMesh(laneGeo, laneMat, 56);
    laneInst.frustumCulled = false;
    for (let i = 0; i < 56; i++) {
      _euler.set(-Math.PI * 0.5, 0, 0);
      _quat.setFromEuler(_euler);
      _pos.set(0, 0.02, 26 - i * 10);
      _scale.set(1, 1, 1);
      _m4.compose(_pos, _quat, _scale);
      laneInst.setMatrixAt(i, _m4);
    }
    laneInst.instanceMatrix.needsUpdate = true;
    this.stageRoot.add(laneInst);

    // Sidewalks + Curbs flanking both sides of the avenue
    const sidewalkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e2633, roughness: 0.36, metalness: 0.16 }));
    const swGeo = trackG(new THREE.BoxGeometry(10, 0.28, 660));
    const swL = new THREE.Mesh(swGeo, sidewalkMat);
    swL.position.set(-17, 0.14, -250);
    const swR = new THREE.Mesh(swGeo, sidewalkMat);
    swR.position.set(17, 0.14, -250);
    this.stageRoot.add(swL, swR);

    // 4. Detailed multi-part skyscrapers lining the avenue
    const facadeA = createStormBuildingTextures(budget.texMain, 11);
    const facadeB = createStormBuildingTextures(budget.texMain, 29);
    this.disposableTex.push(facadeA.map, facadeA.emissiveMap, facadeB.map, facadeB.emissiveMap);
    const bldMats = [
      trackM(
        new THREE.MeshStandardMaterial({
          map: facadeA.map,
          emissiveMap: facadeA.emissiveMap,
          emissive: new THREE.Color(0xcbdfff),
          emissiveIntensity: 0.65,
          roughness: 0.32,
          metalness: 0.42,
        }),
      ),
      trackM(
        new THREE.MeshStandardMaterial({
          map: facadeB.map,
          emissiveMap: facadeB.emissiveMap,
          emissive: new THREE.Color(0xdbeafe),
          emissiveIntensity: 0.58,
          roughness: 0.38,
          metalness: 0.36,
        }),
      ),
    ];
    const roofTrimMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.4 }));
    const glassMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0x264463,
        roughness: 0.08,
        metalness: 0.72,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
      }),
    );

    const bldCount = budget.buildingCount;
    for (let i = 0; i < bldCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const zPos = 22 - row * 28 + (hash1(i * 5.7) - 0.5) * 4;
      const w = 13 + hash1(i * 11.3) * 9;
      const d = 18 + hash1(i * 7.1) * 8;
      const h = 28 + hash1(i * 19.7) * 52;
      const bld = new THREE.Group();
      bld.position.set(side * (21.5 + w * 0.5), 0, zPos);

      const tower = new THREE.Mesh(trackG(new THREE.BoxGeometry(w, h, d)), bldMats[i % 2]);
      tower.position.y = h * 0.5;
      bld.add(tower);

      // Crown ledge + rooftop mechanical unit (multi-part silhouette)
      const crown = new THREE.Mesh(trackG(new THREE.BoxGeometry(w + 0.9, 1.1, d + 0.9)), roofTrimMat);
      crown.position.y = h + 0.55;
      bld.add(crown);

      const mech = new THREE.Mesh(trackG(new THREE.BoxGeometry(w * 0.42, 3.6, d * 0.38)), roofTrimMat);
      mech.position.set(0, h + 2.3, 0);
      bld.add(mech);

      // Street-level storefront glass panes on near buildings that vibrate on shockwave!
      if (row < 5) {
        const sf = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 4.4, d * 0.72)), glassMat);
        const gx = -side * (w * 0.5 + 0.12);
        sf.position.set(gx, 2.5, 0);
        bld.add(sf);
        this.storefrontGlasses.push({ mesh: sf, baseX: gx });
      }
      this.stageRoot.add(bld);
    }

    // 5. Streetlamps with volumetric glowing storm-mist cones
    const poleMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 }));
    const bulbMat = trackM(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    const coneMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const poleGeo = trackG(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8));
    const armGeo = trackG(new THREE.BoxGeometry(2.4, 0.12, 0.12));
    const bulbGeo = trackG(new THREE.BoxGeometry(0.62, 0.12, 0.28));
    const coneGeo = trackG(new THREE.ConeGeometry(3.2, 7.4, 14, 1, true));
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zPos = 18 - Math.floor(i / 2) * 32;
      const lamp = new THREE.Group();
      lamp.position.set(side * 12.6, 0.25, zPos);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.8;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-side * 1.1, 7.5, 0);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(-side * 2.1, 7.42, 0);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(-side * 2.1, 3.7, 0);
      lamp.add(pole, arm, bulb, cone);
      this.stageRoot.add(lamp);
    }

    // 6. Abandoned cars & urban signs (including smashable lane signs along the 500m launch trajectory!)
    const carColors = [0x263244, 0x3b262a, 0x1e293b, 0x334155, 0x2b3630];
    const carSpots: [number, number, number][] = [
      [-8.4, 7.5, 0.18],
      [8.6, -4.5, Math.PI - 0.14],
      [-8.8, -28, 0.06],
      [8.2, -52, Math.PI + 0.12],
      [-7.9, -95, -0.22],
      [8.5, -142, Math.PI - 0.08],
    ];
    for (let i = 0; i < carSpots.length; i++) {
      const car = buildCompositeCarProp(carColors[i % carColors.length], trackG, trackM);
      car.position.set(carSpots[i][0], 0, carSpots[i][1]);
      car.rotation.y = carSpots[i][2];
      this.stageRoot.add(car);
    }

    // Urban signs / temporary obstacles down the road that shatter as the opponent is launched 500m!
    const signPoleMat = trackM(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.78 }));
    const signPlateMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.25 }));
    const barrierMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5, metalness: 0.15 }));
    const obstacleZs = [-18, -42, -74, -112, -162, -218];
    for (let i = 0; i < obstacleZs.length; i++) {
      const ob = new THREE.Group();
      const xOff = (i % 2 === 0 ? -1.4 : 1.4) * (0.6 + hash1(i * 8.1) * 0.8);
      ob.position.set(xOff, 0, obstacleZs[i]);
      if (i % 2 === 0) {
        // Roadwork barricade
        const bar = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.95, 0.28)), barrierMat);
        bar.position.y = 0.52;
        const legL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.14, 0.95, 0.72)), signPoleMat);
        legL.position.set(-1.1, 0.48, 0);
        const legR = legL.clone();
        legR.position.x = 1.1;
        ob.add(bar, legL, legR);
      } else {
        // Urban street sign
        const post = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8)), signPoleMat);
        post.position.y = 1.6;
        const plate = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.72, 0.08)), signPlateMat);
        plate.position.y = 2.95;
        ob.add(post, plate);
      }
      this.stageRoot.add(ob);
      this.obstacles.push({
        group: ob,
        originPos: ob.position.clone(),
        hitZ: obstacleZs[i],
        smashed: false,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
      });
    }

    // 7. Animated puddle concentric ripple rings on the wet asphalt
    const ringGeo = trackG(new THREE.RingGeometry(0.18, 0.24, 24));
    for (let i = 0; i < 24; i++) {
      const mat = trackM(
        new THREE.MeshBasicMaterial({
          color: 0xbbe8ff,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = -Math.PI * 0.5;
      const bx = (hash1(i * 11.9) - 0.5) * 16;
      const bz = (hash1(i * 17.3) - 0.5) * 20 - 3;
      ring.position.set(bx, 0.03, bz);
      this.stageRoot.add(ring);
      this.puddleRings.push({ mesh: ring, mat, phase: hash1(i * 5.1), baseX: bx, baseZ: bz });
    }

    // 8. Instanced 3D Raindrops (sculpted teardrop geometry, NOT flat lines!)
    const dropGeo = trackG(createRaindropTeardropGeometry(0.015, 0.085, 8));
    const dropMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xdff5ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.22,
        roughness: 0.04,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.rainInstanced = new THREE.InstancedMesh(dropGeo, dropMat, budget.rainCount);
    this.rainInstanced.frustumCulled = false;
    for (let i = 0; i < budget.rainCount; i++) {
      this.rainData.push({
        x: (hash1(i * 3.17) - 0.5) * 26,
        y: hash1(i * 7.41) * 14 + 0.15,
        z: (hash1(i * 13.73) - 0.5) * 28 - 2,
        speed: 15.5 + hash1(i * 19.1) * 7.5,
        scale: 0.75 + hash1(i * 23.7) * 0.85,
      });
    }
    this.stageRoot.add(this.rainInstanced);

    // 9. Hero 3D Close-Up Suspended Raindrops right around Victor & the opponent (deformable by Victor's hand!)
    const heroDropGeo = trackG(createRaindropTeardropGeometry(0.021, 0.068, 12));
    const heroDropMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xf0f9ff,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.32,
        roughness: 0.02,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        transparent: true,
        opacity: 0.9,
      }),
    );
    for (let i = 0; i < budget.heroDropCount; i++) {
      const m = new THREE.Mesh(heroDropGeo, heroDropMat);
      // Cluster tightly around combat corridor (x in [-2.6, 2.6], y in [0.55, 2.55], z in [-5.8, 3.8])
      const bp = new THREE.Vector3(
        (hash1(i * 9.13) - 0.5) * 4.8,
        0.55 + hash1(i * 17.7) * 2.1,
        -5.6 + hash1(i * 29.3) * 9.2,
      );
      // Ensure a rich cluster directly in front of the opponent's chest for Scene 3 hand-sweep & Scene 4 One Inch Punch!
      if (i < 22) {
        bp.set(
          (hash1(i * 4.7) - 0.5) * 1.15,
          0.92 + hash1(i * 8.3) * 0.88,
          -2.15 + (hash1(i * 12.1) - 0.5) * 1.35,
        );
      }
      m.position.copy(bp);
      const bs = 0.72 + hash1(i * 6.9) * 0.65;
      m.scale.setScalar(bs);
      this.stageRoot.add(m);
      this.heroDrops.push({
        mesh: m,
        basePos: bp.clone(),
        pos: bp.clone(),
        vel: new THREE.Vector3(),
        deformAmt: 0,
        baseScale: bs,
        fallSpeed: 13.5 + hash1(i * 15.1) * 5.0,
      });
    }

    // 10. Kinetic white-blue speed-trail ribbons (NO lightning zigzags — smooth aerodynamic streams!)
    this.stageRoot.add(this.speedTrailGroup);
    for (let i = 0; i < 6; i++) {
      const mat = trackM(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf0f9ff : 0x7dd3fc,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.16, 4.6)), mat);
      mesh.rotation.x = Math.PI * 0.5;
      this.speedTrailGroup.add(mesh);
      this.speedTrailRibbons.push({ mesh, mat });
    }

    // 11. Pressure Dome (God Speed Ignition & Delayed Shockwave) + Chest Compression Ring
    this.pressureSphereMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xcbeeff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.pressureSphere = new THREE.Mesh(trackG(new THREE.SphereGeometry(1, 28, 20)), this.pressureSphereMat);
    this.pressureSphere.visible = false;
    this.stageRoot.add(this.pressureSphere);

    this.chestCompressMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.chestCompressRing = new THREE.Mesh(trackG(new THREE.RingGeometry(0.14, 0.28, 32)), this.chestCompressMat);
    this.chestCompressRing.visible = false;
    this.stageRoot.add(this.chestCompressRing);

    for (let i = 0; i < 5; i++) {
      const mat = trackM(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf8fafc : 0x7dd3fc,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(trackG(new THREE.RingGeometry(0.85, 1.05, 40)), mat);
      mesh.visible = false;
      this.stageRoot.add(mesh);
      this.impactShockRings.push({ mesh, mat });
    }

    // 12. Shockwave Debris & Asphalt Water-Sheet Spray (InstancedMesh)
    const debGeo = trackG(new THREE.DodecahedronGeometry(0.16, 0));
    const debMat = trackM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.22 }));
    this.debrisInstanced = new THREE.InstancedMesh(debGeo, debMat, budget.debrisCount);
    this.debrisInstanced.visible = false;
    this.debrisInstanced.frustumCulled = false;
    for (let i = 0; i < budget.debrisCount; i++) {
      this.debrisState.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(hash1(i) * 6, hash1(i + 7) * 6, 0),
        scale: 0.4 + hash1(i * 4.3) * 1.15,
      });
    }
    this.stageRoot.add(this.debrisInstanced);

    const sprayGeo = trackG(new THREE.SphereGeometry(0.11, 7, 6));
    const sprayMat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );
    this.waterSprayInstanced = new THREE.InstancedMesh(sprayGeo, sprayMat, Math.floor(budget.debrisCount * 0.9));
    this.waterSprayInstanced.visible = false;
    this.waterSprayInstanced.frustumCulled = false;
    for (let i = 0; i < this.waterSprayInstanced.count; i++) {
      this.waterSprayState.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0.6 + hash1(i * 9.7) * 1.6,
      });
    }
    this.stageRoot.add(this.waterSprayInstanced);

    // Ground initial positions (Victor at z = +2.6 facing -Z; Opponent at z = -3.0 facing +Z)
    resetRigJoints(attacker);
    resetRigJoints(defender);
    attacker.root.position.set(0, 0, 2.6);
    attacker.root.rotation.set(0, Math.PI, 0);
    defender.root.position.set(0, 0, -3.0);
    defender.root.rotation.set(0, 0, 0);
    this.overlay.setWetness(0.92);

    this.audio.startRainAmbience();
  }

  private spawnReleaseDebrisAndWater(): void {
    this.debrisInstanced.visible = true;
    this.waterSprayInstanced.visible = true;
    for (let i = 0; i < this.debrisState.length; i++) {
      const d = this.debrisState[i];
      const ang = (hash1(i * 11.1) - 0.5) * Math.PI * 1.1;
      const spd = 12 + hash1(i * 19.3) * 34;
      d.pos.set((hash1(i * 3.1) - 0.5) * 2.2, 0.3 + hash1(i * 5.7) * 1.6, -3.0 - hash1(i * 2.3) * 4);
      d.vel.set(Math.sin(ang) * spd * 0.72, 2.5 + hash1(i * 7.9) * 11, -Math.cos(ang) * spd - 14);
    }
    for (let i = 0; i < this.waterSprayState.length; i++) {
      const w = this.waterSprayState[i];
      const side = i % 2 === 0 ? 1 : -1;
      w.pos.set(side * (0.4 + hash1(i * 3.7) * 3.5), 0.12, -2.5 - hash1(i * 13.1) * 16);
      w.vel.set(side * (8 + hash1(i * 6.3) * 18), 3.2 + hash1(i * 8.9) * 7.5, -10 - hash1(i * 4.9) * 24);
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
      this.camera.position.x = damp(this.camera.position.x, pos.x, 10, dt);
      this.camera.position.y = damp(this.camera.position.y, pos.y, 10, dt);
      this.camera.position.z = damp(this.camera.position.z, pos.z, 10, dt);
      this.camera.fov = damp(this.camera.fov, fov, 8, dt);
    }
    if (shake > 0.001) {
      const t = this.clocks.cameraTime;
      this.camera.position.x += Math.sin(t * 71) * shake;
      this.camera.position.y += Math.cos(t * 63) * shake;
    }
    this.camera.lookAt(look);
    this.camera.updateProjectionMatrix();
  }

  public update(elapsed: number, dt: number): void {
    if (this.disposed) return;

    // Determine independent world time scale:
    // 0..3.45s = 1.0 (normal storm)
    // 3.45..3.95s = smooth plunge down to 0.001
    // 3.95..17.0s = 0.001 (GOD SPEED — world virtually frozen!)
    // 17.0..22.0s = 1.0 (instantaneous snap back to normal time!)
    let targetWorldScale = 1.0;
    if (elapsed >= 3.45 && elapsed < 3.95) {
      const p = smoothstep(3.45, 3.95, elapsed);
      targetWorldScale = THREE.MathUtils.lerp(1.0, 0.001, p);
    } else if (elapsed >= 3.95 && elapsed < 17.0) {
      targetWorldScale = 0.001;
    } else {
      targetWorldScale = 1.0;
    }
    this.clocks.advance(dt, targetWorldScale);
    const inGodSpeed = elapsed >= 3.7 && elapsed < 17.0;

    // Reset transient HUD flags each frame
    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - dt * 2.4);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.directionalBlurAlpha = 0;
    this.hudEffects.pressureWaveAlpha = 0;
    this.hudEffects.vignetteAlpha = inGodSpeed ? 0.34 : 0.24;
    this.hudEffects.godSpeedTintAlpha = damp(this.hudEffects.godSpeedTintAlpha, inGodSpeed ? 0.44 : 0, 7, dt);
    this.hudEffects.rainLensAlpha = elapsed < 3.4 || elapsed >= 17.0 ? 0.35 : 0.16;
    this.hudEffects.fadeBlackAlpha =
      elapsed < 0.45 ? 1 - smoothstep(0, 0.45, elapsed) : elapsed > 21.35 ? smoothstep(21.35, 22.0, elapsed) : 0;

    const a = this.attacker;
    const d = this.defender;
    const vt = this.clocks.victorTime;
    const wt = this.clocks.environmentTime;
    const worldDt = dt * targetWorldScale;

    // Update ambient afterimage pool (always decays in Victor's clock!)
    this.afterimages.update(dt);
    this.overlay.setEyeGlow(inGodSpeed ? 0.85 : 0);
    this.overlay.setAirflow(inGodSpeed ? 0.8 : 0, vt);
    this.godSpeedLight.intensity = damp(this.godSpeedLight.intensity, inGodSpeed ? 2.4 : 0, 7, dt);
    this.godSpeedLight.position.set(a.root.position.x, 1.55, a.root.position.z);

    // Hide default combat aura/shield
    a.auraRing.visible = false;
    d.auraRing.visible = false;
    a.shieldDome.visible = false;
    d.shieldDome.visible = false;

    // Update falling/frozen 3D instanced raindrops
    const stretchY = THREE.MathUtils.lerp(0.85, 2.6, clamp01(targetWorldScale));
    for (let i = 0; i < this.rainData.length; i++) {
      const r = this.rainData[i];
      r.y -= r.speed * worldDt;
      if (r.y < 0.08) {
        r.y = 14 + (i % 5) * 0.4;
      }
      _pos.set(r.x, r.y, r.z);
      _quat.identity();
      _scale.set(r.scale, r.scale * stretchY, r.scale);
      _m4.compose(_pos, _quat, _scale);
      this.rainInstanced.setMatrixAt(i, _m4);
    }
    this.rainInstanced.instanceMatrix.needsUpdate = true;

    // Update puddle concentric ripples (freeze cleanly during God Speed, erupt at 17.0s!)
    const postReleaseSurge = elapsed >= 17.0 && elapsed < 19.6 ? smoothstep(17.0, 17.4, elapsed) * (1 - smoothstep(18.6, 19.6, elapsed)) : 0;
    for (const pr of this.puddleRings) {
      pr.phase = (pr.phase + worldDt * (0.95 + postReleaseSurge * 1.4)) % 1;
      const rad = (0.35 + pr.phase * (2.6 + postReleaseSurge * 6.5));
      pr.mesh.scale.setScalar(rad);
      pr.mat.opacity = (1 - pr.phase) * (0.38 + postReleaseSurge * 0.45);
    }

    // Update opponent's subtle frozen breathing/alert pose before 17.0s
    if (elapsed < 17.0) {
      resetRigJoints(d);
      const opBreath = Math.sin(this.clocks.opponentTime * 3.0) * 0.025;
      d.pelvis.position.set(0, d.basePelvisY, 0);
      d.torso.rotation.set(0.06 + opBreath, 0, 0);
      d.leftShoulder.rotation.set(-0.62, 0.2, -0.18);
      d.leftElbow.rotation.set(-1.15, 0, 0);
      d.rightShoulder.rotation.set(-0.7, -0.2, 0.18);
      d.rightElbow.rotation.set(-1.05, 0, 0);
      // Scene 3 subtle almost-imperceptible eye/head twitch as opponent tries to track Victor
      if (elapsed >= 9.4 && elapsed < 11.2) {
        const twitch = smoothstep(9.4, 11.2, elapsed) * 0.032;
        d.head.rotation.y = twitch;
      }
      // Scene 4 stylized slight chest compression during One Inch contact (held frozen!)
      if (elapsed >= 14.35) {
        const comp = smoothstep(14.35, 14.75, elapsed);
        d.torso.rotation.x = 0.06 - comp * 0.16;
        d.pelvis.position.z = -comp * 0.04;
      }
    }

    // =========================================================================
    // SCENE 1 (0–3s): ANTES DA ACELERAÇÃO — Raindrop on cheek + Storm Reveal + Eye Close-Up
    // =========================================================================
    if (elapsed < 3.0) {
      resetRigJoints(a);
      a.root.position.set(0, 0, 2.6);
      a.root.rotation.set(0, Math.PI, 0);
      const breath = Math.sin(vt * 2.2) * 0.025;
      a.torso.rotation.x = breath;
      a.leftShoulder.rotation.set(0.08, 0, -0.1);
      a.rightShoulder.rotation.set(0.08, 0, 0.1);
      this.overlay.setEyelidsClosed(0);
      this.overlay.setKineticFist(0, vt);

      // 3D raindrop landing on Victor's face and trickling down his cheek!
      if (elapsed < 1.35) {
        const dropP = smoothstep(0.15, 1.32, elapsed);
        this.overlay.cheekDrop.visible = true;
        this.overlay.cheekDrop.position.set(0.056, 0.052 - dropP * 0.125, 0.116);
        _camPos.set(-0.18, 1.62 - dropP * 0.04, 1.98);
        _camLook.set(-0.04, 1.59 - dropP * 0.06, 2.55);
        this.setCameraInstantOrDamp(_camPos, _camLook, 24, dt, elapsed < 0.08);
      } else if (elapsed < 2.25) {
        // Pull back to reveal the stormy abandoned night city & opponent across the wet boulevard
        this.overlay.cheekDrop.visible = false;
        const p = smoothstep(1.35, 2.25, elapsed);
        _camPos.set(THREE.MathUtils.lerp(2.4, 6.2, p), THREE.MathUtils.lerp(1.7, 3.2, p), THREE.MathUtils.lerp(3.8, 7.6, p));
        _camLook.set(0, 1.35, -0.5);
        this.setCameraInstantOrDamp(_camPos, _camLook, THREE.MathUtils.lerp(38, 50, p), dt, elapsed < 1.4);
      } else {
        // Close-up on Victor's eyes as he breathes deeply & says "Vamos ver se você consegue perceber."
        this.overlay.cheekDrop.visible = false;
        _camPos.set(0.14, 1.62, 1.82);
        _camLook.set(0, 1.6, 2.6);
        this.setCameraInstantOrDamp(_camPos, _camLook, 25, dt, elapsed < 2.3);
      }
    }
    // =========================================================================
    // SCENE 2 (3–6s): ATIVAÇÃO DO GOD SPEED — Eyes close, Heartbeat, 0.001x Freeze, 360° Rain Orbit
    // =========================================================================
    else if (elapsed < 6.0) {
      resetRigJoints(a);
      a.root.position.set(0, 0, 2.6);
      a.root.rotation.set(0, Math.PI, 0);
      this.overlay.cheekDrop.visible = false;

      if (elapsed < 3.65) {
        // Victor slowly closes his eyes as the rain sound muffles
        const closeP = smoothstep(3.0, 3.45, elapsed);
        this.overlay.setEyelidsClosed(closeP);
        if (!this.firedHeartbeat && elapsed >= 3.25) {
          this.firedHeartbeat = true;
          this.audio.setGodSpeedRainDilation(true, 0.45);
          this.audio.playHeartbeat(1.1);
        }
        _camPos.set(0.06, 1.63, 1.88);
        _camLook.set(0, 1.61, 2.6);
        this.setCameraInstantOrDamp(_camPos, _camLook, 24, dt);
      } else {
        // Eyes snap open -> GOD SPEED ACTIVATES! Pressure wave expands across Victor!
        const openP = 1 - smoothstep(3.65, 3.82, elapsed);
        this.overlay.setEyelidsClosed(openP);
        if (!this.firedGodSpeedOn) {
          this.firedGodSpeedOn = true;
          this.audio.playGodSpeedIgnition(false);
          this.hudEffects.flashAlpha = 0.42;
        }
        const waveP = smoothstep(3.7, 4.75, elapsed);
        if (waveP < 0.99) {
          this.pressureSphere.visible = true;
          this.pressureSphere.position.set(0, 1.35, 2.6);
          this.pressureSphere.scale.setScalar(0.5 + waveP * 14.5);
          this.pressureSphereMat.opacity = (1 - waveP) * 0.48;
          this.hudEffects.pressureWaveAlpha = (1 - waveP) * 0.65;
        } else {
          this.pressureSphere.visible = false;
        }

        // Dramatic sweeping orbital camera gliding among hundreds of suspended 3D raindrops around Victor!
        const orbitP = smoothstep(3.85, 6.0, elapsed);
        const ang = Math.PI + orbitP * Math.PI * 1.45;
        const rad = THREE.MathUtils.lerp(1.4, 3.6, smoothstep(3.85, 4.6, elapsed));
        _camPos.set(Math.sin(ang) * rad, 1.55 + Math.sin(orbitP * Math.PI) * 0.38, 2.6 + Math.cos(ang) * rad);
        _camLook.set(0, 1.38, 2.6);
        this.setCameraInstantOrDamp(_camPos, _camLook, 44, dt);
      }
    }
    // =========================================================================
    // SCENE 3 (6–11s): OBSERVAÇÃO DO ADVERSÁRIO — Super-speed inspection + hand through frozen raindrops
    // =========================================================================
    else if (elapsed < 11.0) {
      this.overlay.setEyelidsClosed(0);
      this.pressureSphere.visible = false;
      resetRigJoints(a);

      // Step 1 (6.0–6.45s): Instant kinetic dash right up in front of opponent with white-blue trails + afterimages
      if (elapsed < 6.45) {
        const dp = smoothstep(6.0, 6.42, elapsed);
        if (!this.firedDash1) {
          this.firedDash1 = true;
          this.audio.playKineticDash(1.0);
        }
        const z = THREE.MathUtils.lerp(2.6, -2.18, dp);
        a.root.position.set(0, 0, z);
        a.root.rotation.set(0, Math.PI, 0);
        a.torso.rotation.x = 0.28 * (1 - dp);
        this.hudEffects.directionalBlurAlpha = (1 - dp) * 0.55;
        this.hudEffects.speedLinesAlpha = (1 - dp) * 0.45;
        if (elapsed - this.lastAfterimageTime > 0.07) {
          this.lastAfterimageTime = elapsed;
          this.afterimages.spawn(a.root.position, a.root.rotation.y, 0.24, 0.42);
        }
        this.updateSpeedTrails(a.root.position, 0.72 * (1 - dp));
        _camPos.set(2.3, 1.55, -0.4);
        _camLook.set(0, 1.38, -2.5);
        this.setCameraInstantOrDamp(_camPos, _camLook, 46, dt);
      }
      // Step 2 (6.45–7.55s): Victor brings his face close to opponent's face, tilts head slightly examining eyes
      else if (elapsed < 7.55) {
        this.updateSpeedTrails(a.root.position, 0);
        const p = smoothstep(6.45, 7.55, elapsed);
        a.root.position.set(0, 0, -2.28);
        a.root.rotation.set(0, Math.PI, 0);
        a.torso.rotation.x = 0.16;
        a.head.rotation.z = Math.sin(p * Math.PI) * 0.26;
        a.head.rotation.y = Math.sin(p * Math.PI * 1.5) * 0.1;
        a.leftShoulder.rotation.set(0.14, 0, -0.14);
        a.rightShoulder.rotation.set(0.14, 0, 0.14);
        _camPos.set(0.88, this.defenderHeight * 0.86, -2.62);
        _camLook.set(0, this.defenderHeight * 0.84, -2.68);
        this.setCameraInstantOrDamp(_camPos, _camLook, 30, dt, elapsed < 6.52);
      }
      // Step 3 (7.55–8.45s): Rapid kinetic zip to opponent's LEFT side, analyzing posture
      else if (elapsed < 8.45) {
        const dp = smoothstep(7.55, 7.82, elapsed);
        if (!this.firedDashLeft) {
          this.firedDashLeft = true;
          this.audio.playKineticDash(1.18);
          this.afterimages.spawn(a.root.position, a.root.rotation.y, 0.12, 0.5);
        }
        a.root.position.set(THREE.MathUtils.lerp(0, -1.05, dp), 0, THREE.MathUtils.lerp(-2.28, -2.92, dp));
        a.root.rotation.y = Math.atan2(d.root.position.x - a.root.position.x, d.root.position.z - a.root.position.z);
        a.leftShoulder.rotation.set(-0.32, 0.3, -0.1);
        a.leftElbow.rotation.set(-1.3, 0, 0);
        a.head.rotation.z = -0.12;
        this.hudEffects.directionalBlurAlpha = (1 - dp) * 0.45;
        this.updateSpeedTrails(a.root.position, (1 - dp) * 0.55);
        _camPos.set(-2.35, 1.48, -1.7);
        _camLook.set(-0.4, 1.32, -2.95);
        this.setCameraInstantOrDamp(_camPos, _camLook, 38, dt);
      }
      // Step 4 (8.45–9.3s): Rapid kinetic zip to opponent's RIGHT side, observing frozen expression
      else if (elapsed < 9.3) {
        const dp = smoothstep(8.45, 8.72, elapsed);
        if (!this.firedDashRight) {
          this.firedDashRight = true;
          this.audio.playKineticDash(1.26);
          this.afterimages.spawn(a.root.position, a.root.rotation.y, 0.12, 0.5);
        }
        a.root.position.set(THREE.MathUtils.lerp(-1.05, 1.05, dp), 0, -2.92);
        a.root.rotation.y = Math.atan2(d.root.position.x - a.root.position.x, d.root.position.z - a.root.position.z);
        a.torso.rotation.x = 0.12;
        a.head.rotation.z = 0.14;
        this.hudEffects.directionalBlurAlpha = (1 - dp) * 0.45;
        this.updateSpeedTrails(a.root.position, (1 - dp) * 0.55);
        _camPos.set(2.35, 1.52, -1.78);
        _camLook.set(0.35, 1.38, -2.95);
        this.setCameraInstantOrDamp(_camPos, _camLook, 36, dt);
      }
      // Step 5 (9.3–11.0s): Return in front & sweep hand gracefully through suspended 3D raindrops (they deform!)
      else {
        const dp = smoothstep(9.3, 9.6, elapsed);
        if (!this.firedDashFront) {
          this.firedDashFront = true;
          this.audio.playKineticDash(1.05);
          this.afterimages.spawn(a.root.position, a.root.rotation.y, 0.14, 0.45);
        }
        a.root.position.set(THREE.MathUtils.lerp(1.05, 0, dp), 0, THREE.MathUtils.lerp(-2.92, -1.88, dp));
        a.root.rotation.set(0, Math.PI, 0);
        this.updateSpeedTrails(a.root.position, (1 - dp) * 0.4);

        // Smooth horizontal hand sweep across suspended hero raindrops
        const sweepP = smoothstep(9.65, 10.75, elapsed);
        a.rightShoulder.rotation.set(-1.35, (sweepP - 0.5) * 1.45, 0.2);
        a.rightElbow.rotation.set(-0.32, 0, 0);
        a.head.rotation.y = (sweepP - 0.5) * 0.3;

        a.rightHand.getWorldPosition(_handWorld);
        for (const hd of this.heroDrops) {
          const dist = hd.pos.distanceTo(_handWorld);
          if (dist < 0.55) {
            const push = (1 - dist / 0.55) * 0.42;
            hd.deformAmt = Math.min(1, hd.deformAmt + dt * 2.8);
            hd.vel.x += ((hd.pos.x - _handWorld.x) + 0.35) * push * dt * 2.4;
            hd.vel.y += (hd.pos.y - _handWorld.y) * push * dt * 1.4;
            hd.vel.z += (hd.pos.z - _handWorld.z) * push * dt * 1.4;
          }
        }
        _camPos.set(0.95, 1.42, -1.05);
        _camLook.set(0, 1.32, -2.35);
        this.setCameraInstantOrDamp(_camPos, _camLook, 34, dt);
      }
    }
    // =========================================================================
    // SCENE 4 (11–16s): SOCO DE UMA POLEGADA — 2.54cm lateral close-up, kinetic buildup, slow-mo contact!
    // =========================================================================
    else if (elapsed < 16.0) {
      resetRigJoints(a);
      this.updateSpeedTrails(a.root.position, 0);

      // Stand firmly in classic Wing Chun / Bruce Lee One Inch Punch martial stance directly facing opponent
      const stanceZ = -2.28;
      a.root.position.set(0, 0, stanceZ);
      a.root.rotation.set(0, Math.PI, 0);

      // Grounded rooted martial stance: left foot forward, right knee slightly coiled, torso angled
      const stanceP = smoothstep(11.0, 11.75, elapsed);
      a.pelvis.position.set(0, a.basePelvisY - 0.08 * stanceP, 0);
      a.pelvis.rotation.y = -0.36 * stanceP;
      a.leftHip.rotation.set(-0.38 * stanceP, 0, 0.1 * stanceP);
      a.leftKnee.rotation.set(0.45 * stanceP, 0, 0);
      a.rightHip.rotation.set(0.32 * stanceP, 0, -0.1 * stanceP);
      a.rightKnee.rotation.set(0.35 * stanceP, 0, 0);
      a.leftShoulder.rotation.set(-0.55 * stanceP, 0.35 * stanceP, -0.25 * stanceP);
      a.leftElbow.rotation.set(-1.35 * stanceP, 0, 0);

      // Right fist poised 2.54cm (0.0254m) from opponent's chest, then explosive 1-inch snap at t = 14.3s!
      const heightAimPitch = THREE.MathUtils.clamp((this.defenderChestY - 1.24) * 0.65, -0.35, 0.42);
      const strikeP = smoothstep(14.22, 14.48, elapsed); // extreme short explosive snap
      const followThrough = smoothstep(14.48, 15.8, elapsed);

      // Coiled wrist/shoulder -> explosive hip snap + elbow drive
      a.torso.rotation.y = -0.32 * stanceP + strikeP * 0.58;
      a.torso.rotation.x = 0.08 * stanceP + strikeP * 0.14;
      a.rightShoulder.rotation.set(-1.38 - heightAimPitch - strikeP * 0.18, -0.22 * stanceP + strikeP * 0.24, 0.08);
      a.rightElbow.rotation.set(-0.62 * (1 - strikeP) - 0.08, 0, 0);
      a.root.position.z = stanceZ - strikeP * 0.14;

      // Concentrate kinetic energy around Victor's right arm (12.0..15.8s)
      const chargeP = smoothstep(12.0, 14.25, elapsed);
      this.overlay.setKineticFist(chargeP * (1 - followThrough * 0.45), vt);

      // Nearby raindrops drift gently outward due to concentrated air pressure around Victor's fist!
      a.rightHand.getWorldPosition(_handWorld);
      if (chargeP > 0.1) {
        for (const hd of this.heroDrops) {
          const dist = hd.pos.distanceTo(_handWorld);
          if (dist < 1.25 && dist > 0.01) {
            const push = (1 - dist / 1.25) * (0.18 + strikeP * 0.95);
            hd.vel.x += ((hd.pos.x - _handWorld.x) / dist) * push * dt;
            hd.vel.y += ((hd.pos.y - _handWorld.y) / dist) * push * dt;
            hd.vel.z += ((hd.pos.z - _handWorld.z) / dist) * push * dt;
          }
        }
      }

      // Moment of One Inch Punch contact (14.35s) — muffled compressed thump, pressure ripples, opponent STILL FROZEN!
      if (!this.firedContact && elapsed >= 14.35) {
        this.firedContact = true;
        this.audio.playMuffledOneInchContact();
        this.hudEffects.flashAlpha = 0.32;
      }

      if (elapsed >= 14.35) {
        const impP = smoothstep(14.35, 15.9, elapsed);
        this.chestCompressRing.visible = true;
        this.chestCompressRing.position.set(0, this.defenderChestY, -2.76);
        this.chestCompressRing.scale.setScalar(0.5 + impP * 2.8);
        this.chestCompressMat.opacity = (1 - impP * 0.72) * 0.85;

        this.pressureSphere.visible = true;
        this.pressureSphere.position.set(0, this.defenderChestY, -2.72);
        this.pressureSphere.scale.setScalar(0.18 + impP * 1.45);
        this.pressureSphereMat.opacity = (1 - impP * 0.65) * 0.36;
        this.hudEffects.pressureWaveAlpha = (1 - impP) * 0.48;
      } else {
        this.chestCompressRing.visible = false;
        this.pressureSphere.visible = false;
      }

      // Camera choreography for Scene 4:
      // 11.0–12.1s: establish stance; 12.1–14.2s: dramatic lateral extreme close-up showing 2.54cm fist-to-chest gap!
      // 14.2–16.0s: extreme slow-motion contact macro angle with subtle vibration
      if (elapsed < 12.1) {
        _camPos.set(1.85, 1.32, -1.65);
        _camLook.set(0, this.defenderChestY, -2.65);
        this.setCameraInstantOrDamp(_camPos, _camLook, 38, dt);
      } else if (elapsed < 14.25) {
        const zP = smoothstep(12.1, 14.2, elapsed);
        _camPos.set(THREE.MathUtils.lerp(1.18, 0.82, zP), this.defenderChestY + 0.04, -2.56);
        _camLook.set(0, this.defenderChestY, -2.68);
        this.setCameraInstantOrDamp(_camPos, _camLook, THREE.MathUtils.lerp(28, 22, zP), dt, elapsed < 12.16);
      } else {
        const shake = Math.max(0, 1 - (elapsed - 14.35) * 1.4) * 0.045;
        const pan = smoothstep(14.35, 16.0, elapsed);
        _camPos.set(0.92 + pan * 0.45, this.defenderChestY + 0.08, -2.42 + pan * 0.55);
        _camLook.set(0, this.defenderChestY, -2.8);
        this.setCameraInstantOrDamp(_camPos, _camLook, 26 + pan * 8, dt, false, shake);
      }
    }
    // =========================================================================
    // SCENE 5 (16–20s): DESATIVAÇÃO DO GOD SPEED — Step back, "Agora você pode reagir.", 500m Shockwave Launch!
    // =========================================================================
    else if (elapsed < 20.0) {
      this.overlay.setKineticFist(0, vt);
      this.chestCompressRing.visible = false;

      if (elapsed < 17.0) {
        // Victor calmly withdraws his fist & takes a few composed steps back
        const stepP = smoothstep(16.0, 16.92, elapsed);
        resetRigJoints(a);
        a.root.position.set(0, 0, THREE.MathUtils.lerp(-2.42, 0.55, stepP));
        a.root.rotation.set(0, Math.PI, 0);
        const walkSwing = Math.sin(stepP * Math.PI * 3) * (1 - stepP);
        a.leftHip.rotation.x = walkSwing * 0.35;
        a.rightHip.rotation.x = -walkSwing * 0.35;
        a.leftShoulder.rotation.x = -walkSwing * 0.25;
        a.rightShoulder.rotation.x = walkSwing * 0.25;

        // Push in on Victor's face as he delivers: "Agora você pode reagir."
        _camPos.set(0.28, 1.56, a.root.position.z - 1.12);
        _camLook.set(0, 1.54, a.root.position.z);
        this.setCameraInstantOrDamp(_camPos, _camLook, 28, dt, elapsed < 16.06);
      } else {
        // 17.0s: GOD SPEED DEACTIVATES! Time snaps back to 1.0x & DELAYED SHOCKWAVE DETONATES!
        if (!this.firedRelease) {
          this.firedRelease = true;
          this.audio.setGodSpeedRainDilation(false, 0.08);
          this.audio.playDelayedShockwaveDetonation(1.2);
          this.audio.playGlassShatterBurst();
          this.hudEffects.flashAlpha = 0.92;
          this.spawnReleaseDebrisAndWater();
        }
        if (!this.damageApplied && elapsed >= 17.12) {
          this.damageApplied = true;
          this.callbacks.onImpactApplyDamage();
        }

        // Victor stands rock-steady watching the shockwave unfold
        resetRigJoints(a);
        a.root.position.set(0, 0, 0.55);
        a.root.rotation.set(0, Math.PI, 0);

        const blastT = elapsed - 17.0; // 0..3.0s
        const blastP = clamp01(blastT / 2.8);

        // Expanding colossal shockwave pressure rings & dome
        this.pressureSphere.visible = blastT < 1.1;
        this.pressureSphere.position.set(0, this.defenderChestY, -3.0);
        this.pressureSphere.scale.setScalar(0.8 + blastT * 36);
        this.pressureSphereMat.opacity = Math.max(0, (1 - blastT / 1.1) * 0.52);

        for (let i = 0; i < this.impactShockRings.length; i++) {
          const r = this.impactShockRings[i];
          const delay = i * 0.08;
          const rp = clamp01((blastT - delay) / 0.95);
          r.mesh.visible = rp > 0 && rp < 1;
          r.mesh.position.set(0, this.defenderChestY, -3.0 - i * 4.5);
          r.mesh.scale.setScalar(0.8 + rp * (16 + i * 5));
          r.mat.opacity = (1 - rp) * 0.72;
        }

        // Vibrate nearby storefront glass panels from the pressure wave!
        const glassVib = Math.max(0, 1 - blastT * 1.1) * 0.14;
        for (let i = 0; i < this.storefrontGlasses.length; i++) {
          this.storefrontGlasses[i].mesh.position.x =
            this.storefrontGlasses[i].baseX + Math.sin(vt * 85 + i * 2.1) * glassVib;
        }

        // Launch the real opponent ~500m down the stormy avenue!
        const easeOut = 1 - Math.pow(1 - blastP, 2.35);
        const launchDist = easeOut * 285; // 500m cinematic visual perspective down avenue
        const arcY = Math.max(0.25, Math.sin(blastP * Math.PI) * 5.2 * (1 - blastP * 0.45));
        d.root.position.set(Math.sin(blastT * 4) * 0.5, arcY, -3.0 - launchDist);
        d.root.rotation.set(-1.35 - blastT * 3.8, blastT * 2.1, blastT * 2.7);
        d.torso.rotation.x = -0.55;
        d.leftShoulder.rotation.set(-1.8, 0, -0.7);
        d.rightShoulder.rotation.set(-1.8, 0, 0.7);

        // Smash street signs & road barricades as opponent blasts past them!
        for (const ob of this.obstacles) {
          if (!ob.smashed && d.root.position.z <= ob.hitZ + 2.5) {
            ob.smashed = true;
            const side = ob.originPos.x >= 0 ? 1 : -1;
            ob.vel.set(side * (9 + hash1(ob.hitZ) * 7), 7 + hash1(ob.hitZ * 2) * 5, -26);
            ob.angVel.set(6, 8 * side, -9 * side);
          }
          if (ob.smashed) {
            ob.vel.y -= 18 * dt;
            ob.group.position.addScaledVector(ob.vel, dt);
            ob.group.rotation.x += ob.angVel.x * dt;
            ob.group.rotation.y += ob.angVel.y * dt;
            ob.group.rotation.z += ob.angVel.z * dt;
            if (ob.group.position.y < 0.2) {
              ob.group.position.y = 0.2;
              ob.vel.multiplyScalar(0.5);
            }
          }
        }

        // Update flying debris & sideways asphalt water-sheet spray
        for (let i = 0; i < this.debrisState.length; i++) {
          const st = this.debrisState[i];
          st.vel.y -= 19 * dt;
          st.pos.addScaledVector(st.vel, dt);
          if (st.pos.y < 0.1) {
            st.pos.y = 0.1;
            st.vel.y *= -0.3;
          }
          st.rot.x += dt * 7;
          st.rot.y += dt * 5;
          _quat.setFromEuler(st.rot);
          _scale.setScalar(st.scale);
          _m4.compose(st.pos, _quat, _scale);
          this.debrisInstanced.setMatrixAt(i, _m4);
        }
        this.debrisInstanced.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < this.waterSprayState.length; i++) {
          const ws = this.waterSprayState[i];
          ws.vel.y -= 16 * dt;
          ws.pos.addScaledVector(ws.vel, dt);
          if (ws.pos.y < 0.05) ws.pos.y = 0.05;
          _quat.identity();
          _scale.set(ws.scale, ws.scale * 1.4, ws.scale);
          _m4.compose(ws.pos, _quat, _scale);
          this.waterSprayInstanced.setMatrixAt(i, _m4);
        }
        this.waterSprayInstanced.instanceMatrix.needsUpdate = true;

        this.hudEffects.speedLinesAlpha = Math.max(0, 0.72 * (1 - blastP * 0.75));
        this.hudEffects.pressureWaveAlpha = Math.max(0, 0.75 * (1 - blastT * 0.9));

        // High-speed tracking camera chasing the opponent's 500m street launch!
        const shake = Math.max(0, 0.42 * (1 - blastT * 0.55));
        _camPos.set(
          4.2 + Math.sin(blastP * 2.2) * 1.8,
          2.25 + blastP * 2.1,
          d.root.position.z + 9.5 + blastP * 4.5,
        );
        _camLook.set(d.root.position.x, Math.max(1.0, d.root.position.y), d.root.position.z - 6);
        this.setCameraInstantOrDamp(_camPos, _camLook, 58, dt, blastT < 0.06, shake);
      }
    }
    // =========================================================================
    // SCENE 6 (20–22s): FINALIZAÇÃO — Standing calmly in normal rain, opening/closing right hand, face close-up
    // =========================================================================
    else {
      this.pressureSphere.visible = false;
      for (const r of this.impactShockRings) r.mesh.visible = false;
      resetRigJoints(a);
      a.root.position.set(0, 0, 0.55);
      a.root.rotation.set(0, Math.PI, 0);

      // Slowly raises right hand and opens/closes it calmly under pouring rain
      const finP = smoothstep(20.0, 22.0, elapsed);
      a.rightShoulder.rotation.set(-0.62, -0.15, 0.14);
      a.rightElbow.rotation.set(-0.92 + Math.sin(finP * Math.PI * 2) * 0.14, 0, 0);
      a.head.rotation.x = 0.08 * (1 - finP);

      // Pull from medium rain shot into crisp close-up of Victor's face
      _camPos.set(
        THREE.MathUtils.lerp(1.4, 0.18, finP),
        THREE.MathUtils.lerp(1.42, 1.58, finP),
        THREE.MathUtils.lerp(-1.55, -0.45, finP),
      );
      _camLook.set(0, THREE.MathUtils.lerp(1.32, 1.56, finP), 0.55);
      this.setCameraInstantOrDamp(_camPos, _camLook, THREE.MathUtils.lerp(40, 28, finP), dt, elapsed < 20.08);
    }

    // Update Hero 3D Close-Up Raindrops (suspended + hand deformation during God Speed, falling normally otherwise!)
    for (const hd of this.heroDrops) {
      if (inGodSpeed) {
        // Subtle 0.001x drift + Victor hand-push deformation
        hd.pos.addScaledVector(hd.vel, dt);
        hd.vel.multiplyScalar(Math.exp(-2.2 * dt));
        hd.pos.y -= hd.fallSpeed * worldDt;
        const dStretch = 1 + hd.deformAmt * 0.65;
        const dSquash = 1 - hd.deformAmt * 0.25;
        hd.mesh.position.copy(hd.pos);
        hd.mesh.scale.set(hd.baseScale * dStretch, hd.baseScale * dSquash, hd.baseScale * dSquash);
      } else {
        hd.pos.y -= hd.fallSpeed * worldDt;
        if (hd.pos.y < 0.1) hd.pos.y = 3.2;
        hd.mesh.position.copy(hd.pos);
        hd.mesh.scale.set(hd.baseScale * 0.8, hd.baseScale * 2.1, hd.baseScale * 0.8);
      }
    }
  }

  private updateSpeedTrails(centerPos: THREE.Vector3, alpha: number): void {
    const show = alpha > 0.02;
    this.speedTrailGroup.visible = show;
    if (!show) return;
    for (let i = 0; i < this.speedTrailRibbons.length; i++) {
      const r = this.speedTrailRibbons[i];
      r.mat.opacity = alpha * (0.45 + (i % 2) * 0.25);
      r.mesh.position.set(
        centerPos.x + (i - 2.5) * 0.18,
        0.55 + (i % 3) * 0.42,
        centerPos.z + 1.85,
      );
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.audio.dispose();
    this.overlay.dispose();
    this.afterimages.dispose();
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
