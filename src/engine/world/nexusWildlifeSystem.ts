import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';
import type { NexusZoneId, WeatherCondition } from '../../data/nexusWorldCatalog';
import type { BuiltCampusZone } from '../campus/campusTexturesAndProps';

/**
 * NEXUS LIVING WILDLIFE SYSTEM (ETAPA 3 — NEXUS LIVING WORLD 3.0)
 *
 * Brings every outdoor zone of Academia Nexus & Cidade Nexus to life with
 * non-synchronized, Android-optimized 3D autonomous ambient wildlife:
 *  - Flocking & circling birds with flapping wings + perched/pecking ground birds
 *  - Colorful butterflies fluttering organically around gardens & lawns
 *  - Dragonflies darting over water ponds & coastal piers
 *  - Glowing golden-emerald fireflies at dusk & night
 *  - Drifting tumbling leaves & sakura petals responding to wind
 *  - Swimming pond koi / coastal fish in water features
 *  - Friendly urban cats & dogs wandering plazas, parks, and sidewalks
 */

interface FlyingBird {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  angle: number;
  speed: number;
  flapPhase: number;
  flapRate: number;
  bobPhase: number;
}

interface ButterflyAgent {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  homeX: number;
  homeY: number;
  homeZ: number;
  phase: number;
  speed: number;
  radius: number;
  isDragonfly: boolean;
}

interface FallingLeafSeed {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  phase: number;
}

interface FireflySeed {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
}

interface FishAgent {
  mesh: THREE.Group;
  tail: THREE.Mesh;
  centerX: number;
  y: number;
  centerZ: number;
  radius: number;
  angle: number;
  speed: number;
  phase: number;
}

interface UrbanAnimalAgent {
  root: THREE.Group;
  tail: THREE.Mesh;
  head: THREE.Group;
  legs: THREE.Mesh[];
  kind: 'cat' | 'dog';
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  state: 'walk' | 'idle' | 'sit';
  timer: number;
  phase: number;
}

const _leafDummy = new THREE.Object3D();
const _ffDummy = new THREE.Object3D();

const OUTDOOR_WILDLIFE_ZONES: Partial<
  Record<
    NexusZoneId,
    {
      birds: number;
      butterflies: number;
      dragonflies: number;
      leaves: number;
      fireflies: number;
      fish: number;
      cats: number;
      dogs: number;
      leafColor: string;
    }
  >
> = {
  entrada_principal: {
    birds: 6,
    butterflies: 5,
    dragonflies: 0,
    leaves: 24,
    fireflies: 18,
    fish: 0,
    cats: 1,
    dogs: 0,
    leafColor: '#f5b8cc',
  },
  patio_central: {
    birds: 7,
    butterflies: 6,
    dragonflies: 2,
    leaves: 28,
    fireflies: 20,
    fish: 4,
    cats: 1,
    dogs: 1,
    leafColor: '#f6c2d4',
  },
  jardim_despertos: {
    birds: 6,
    butterflies: 12,
    dragonflies: 6,
    leaves: 36,
    fireflies: 34,
    fish: 7,
    cats: 1,
    dogs: 0,
    leafColor: '#f7b2cb',
  },
  floresta_treinamento: {
    birds: 9,
    butterflies: 9,
    dragonflies: 4,
    leaves: 48,
    fireflies: 42,
    fish: 0,
    cats: 0,
    dogs: 0,
    leafColor: '#7fb354',
  },
  complexo_aquatico: {
    birds: 6,
    butterflies: 3,
    dragonflies: 5,
    leaves: 12,
    fireflies: 14,
    fish: 6,
    cats: 0,
    dogs: 0,
    leafColor: '#98c775',
  },
  complexo_esportivo: {
    birds: 5,
    butterflies: 3,
    dragonflies: 0,
    leaves: 18,
    fireflies: 14,
    fish: 0,
    cats: 0,
    dogs: 1,
    leafColor: '#88b861',
  },
  terraco_panoramico: {
    birds: 8,
    butterflies: 2,
    dragonflies: 0,
    leaves: 16,
    fireflies: 14,
    fish: 0,
    cats: 0,
    dogs: 0,
    leafColor: '#f7c8d6',
  },
  cidade_nexus: {
    birds: 9,
    butterflies: 6,
    dragonflies: 4,
    leaves: 24,
    fireflies: 24,
    fish: 8,
    cats: 3,
    dogs: 3,
    leafColor: '#e8b968',
  },
  coliseu_nexus: {
    birds: 4,
    butterflies: 0,
    dragonflies: 0,
    leaves: 12,
    fireflies: 10,
    fish: 0,
    cats: 0,
    dogs: 0,
    leafColor: '#c9a66b',
  },
};

export class NexusWildlifeSystem {
  public readonly group = new THREE.Group();

  private activeZone: BuiltCampusZone | null = null;
  private birds: FlyingBird[] = [];
  private butterflies: ButterflyAgent[] = [];
  private fish: FishAgent[] = [];
  private urbanAnimals: UrbanAnimalAgent[] = [];

  private leafMesh: THREE.InstancedMesh | null = null;
  private leafSeeds: FallingLeafSeed[] = [];

  private fireflyMesh: THREE.InstancedMesh | null = null;
  private fireflyMat: THREE.MeshBasicMaterial | null = null;
  private fireflySeeds: FireflySeed[] = [];

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor() {
    this.group.name = 'NexusWildlifeSystem';
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.disposableGeos = [];
    this.disposableMats = [];
    this.birds = [];
    this.butterflies = [];
    this.fish = [];
    this.urbanAnimals = [];
    this.leafMesh = null;
    this.leafSeeds = [];
    this.fireflyMesh = null;
    this.fireflyMat = null;
    this.fireflySeeds = [];
    this.activeZone = null;
  }

  public bindZone(zoneId: NexusZoneId, zone: BuiltCampusZone, densityScale = 1.0): void {
    this.clear();
    const profile = OUTDOOR_WILDLIFE_ZONES[zoneId];
    if (!profile) return;

    this.activeZone = zone;
    const scale = Math.max(0.35, Math.min(1.25, densityScale));
    const b = zone.bounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const spanX = Math.max(12, b.maxX - b.minX);
    const spanZ = Math.max(12, b.maxZ - b.minZ);

    // 1) Flocking & Circling 3D Birds with flapping wings
    const birdCount = Math.max(1, Math.round(profile.birds * scale));
    const birdBodyGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.42, 5));
    birdBodyGeo.rotateX(Math.PI / 2);
    const birdWingGeo = this.trackGeo(new THREE.BoxGeometry(0.34, 0.025, 0.16));
    const birdMatLight = this.trackMat(new THREE.MeshStandardMaterial({ color: '#eef3f8', roughness: 0.72 }));
    const birdMatDark = this.trackMat(new THREE.MeshStandardMaterial({ color: '#3b4a5e', roughness: 0.76 }));

    for (let i = 0; i < birdCount; i++) {
      const root = new THREE.Group();
      const mat = i % 2 === 0 ? birdMatLight : birdMatDark;
      const body = new THREE.Mesh(birdBodyGeo, mat);
      root.add(body);

      const leftWing = new THREE.Mesh(birdWingGeo, mat);
      leftWing.position.set(-0.18, 0.02, 0);
      const rightWing = new THREE.Mesh(birdWingGeo, mat);
      rightWing.position.set(0.18, 0.02, 0);
      root.add(leftWing, rightWing);
      this.group.add(root);

      const r = Math.min(spanX, spanZ) * (0.24 + ((i * 19) % 10) * 0.025);
      this.birds.push({
        root,
        leftWing,
        rightWing,
        centerX: cx + (((i * 13) % 11) - 5) * 1.8,
        centerZ: cz + (((i * 17) % 11) - 5) * 1.8,
        radius: Math.max(6, Math.min(28, r)),
        altitude: 9.5 + (i % 5) * 2.4,
        angle: (i / birdCount) * Math.PI * 2,
        speed: (0.22 + (i % 4) * 0.06) * (i % 2 === 0 ? 1 : -1),
        flapPhase: i * 1.7,
        flapRate: 6.5 + (i % 4) * 1.1,
        bobPhase: i * 2.3,
      });
    }

    // 2) Butterflies & Pond Dragonflies
    const bflyCount = Math.round(profile.butterflies * scale);
    const dflyCount = Math.round(profile.dragonflies * scale);
    const bflyWingGeo = this.trackGeo(new THREE.PlaneGeometry(0.13, 0.11));
    const dflyWingGeo = this.trackGeo(new THREE.PlaneGeometry(0.16, 0.035));
    const bflyColors = ['#f59e0b', '#ec4899', '#38bdf8', '#fde047', '#c084fc'];
    const bflyMats = bflyColors.map((hex) =>
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: hex,
          side: THREE.DoubleSide,
        }),
      ),
    );
    const dflyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide }),
    );

    const totalInsects = bflyCount + dflyCount;
    for (let i = 0; i < totalInsects; i++) {
      const isDragonfly = i >= bflyCount;
      const root = new THREE.Group();
      const geo = isDragonfly ? dflyWingGeo : bflyWingGeo;
      const mat = isDragonfly ? dflyMat : bflyMats[i % bflyMats.length];
      const leftWing = new THREE.Mesh(geo, mat);
      leftWing.position.set(-0.065, 0, 0);
      const rightWing = new THREE.Mesh(geo, mat);
      rightWing.position.set(0.065, 0, 0);
      root.add(leftWing, rightWing);
      this.group.add(root);

      const hx = cx + (((i * 29) % 100) / 100 - 0.5) * spanX * 0.62;
      const hz = cz + (((i * 43) % 100) / 100 - 0.5) * spanZ * 0.62;
      const hy = zone.getFloorHeightAt(hx, hz, 0) + (isDragonfly ? 0.65 : 1.05 + (i % 4) * 0.32);
      this.butterflies.push({
        root,
        leftWing,
        rightWing,
        homeX: hx,
        homeY: hy,
        homeZ: hz,
        phase: i * 1.91,
        speed: isDragonfly ? 1.85 + (i % 3) * 0.35 : 0.72 + (i % 4) * 0.16,
        radius: isDragonfly ? 2.4 + (i % 3) * 0.7 : 1.5 + (i % 4) * 0.55,
        isDragonfly,
      });
    }

    // 3) Drifting Falling Leaves / Blossom Petals (Single InstancedMesh)
    const leafCount = Math.max(6, Math.round(profile.leaves * scale));
    const leafGeo = this.trackGeo(new THREE.PlaneGeometry(0.14, 0.09));
    const leafMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: profile.leafColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    this.leafMesh.frustumCulled = false;
    for (let i = 0; i < leafCount; i++) {
      this.leafSeeds.push({
        x: cx + (((i * 37) % 100) / 100 - 0.5) * spanX * 0.78,
        y: 1.0 + ((i * 19) % 110) / 10,
        z: cz + (((i * 53) % 100) / 100 - 0.5) * spanZ * 0.78,
        vx: 0.35 + (i % 4) * 0.14,
        vy: -(0.45 + (i % 5) * 0.11),
        vz: 0.2 + ((i * 3) % 4) * 0.12,
        rotX: i * 0.7,
        rotY: i * 1.1,
        rotZ: i * 0.5,
        phase: i * 1.37,
      });
    }
    this.group.add(this.leafMesh);

    // 4) Glowing Night Fireflies (Single InstancedMesh — visible at dusk/night)
    const ffCount = Math.max(6, Math.round(profile.fireflies * scale));
    const ffGeo = this.trackGeo(new THREE.SphereGeometry(0.052, 6, 6));
    this.fireflyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#d9f99d',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.fireflyMesh = new THREE.InstancedMesh(ffGeo, this.fireflyMat, ffCount);
    this.fireflyMesh.frustumCulled = false;
    for (let i = 0; i < ffCount; i++) {
      const fx = cx + (((i * 41) % 100) / 100 - 0.5) * spanX * 0.72;
      const fz = cz + (((i * 67) % 100) / 100 - 0.5) * spanZ * 0.72;
      const fy = zone.getFloorHeightAt(fx, fz, 0) + 0.7 + (i % 5) * 0.45;
      this.fireflySeeds.push({
        x: fx,
        y: fy,
        z: fz,
        phase: i * 2.13,
        speed: 0.65 + (i % 4) * 0.22,
      });
    }
    this.group.add(this.fireflyMesh);

    // 5) Swimming Pond / Coastal Fish (anchored directly to detected zone waterMeshes!)
    if (profile.fish > 0 && zone.waterMeshes.length > 0) {
      const fishCount = Math.round(profile.fish * scale);
      const fishBodyGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 7, 6));
      fishBodyGeo.scale(0.65, 0.72, 1.85);
      const fishTailGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.18, 4));
      fishTailGeo.rotateX(Math.PI / 2);
      const fishColors = ['#f97316', '#facc15', '#f43f5e', '#e2e8f0'];
      const fishMats = fishColors.map((hex) =>
        this.trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 })),
      );

      for (let i = 0; i < fishCount; i++) {
        const wm = zone.waterMeshes[i % zone.waterMeshes.length];
        const wPos = new THREE.Vector3();
        wm.getWorldPosition(wPos);
        const fGroup = new THREE.Group();
        const mat = fishMats[i % fishMats.length];
        const body = new THREE.Mesh(fishBodyGeo, mat);
        const tail = new THREE.Mesh(fishTailGeo, mat);
        tail.position.z = -0.22;
        fGroup.add(body, tail);
        this.group.add(fGroup);

        this.fish.push({
          mesh: fGroup,
          tail,
          centerX: wPos.x + (((i * 7) % 5) - 2) * 0.5,
          y: wPos.y - 0.08,
          centerZ: wPos.z + (((i * 11) % 5) - 2) * 0.5,
          radius: 1.0 + (i % 4) * 0.45,
          angle: (i / Math.max(1, fishCount)) * Math.PI * 2,
          speed: (0.45 + (i % 3) * 0.16) * (i % 2 === 0 ? 1 : -1),
          phase: i * 1.4,
        });
      }
    }

    // 6) Friendly Urban Cats & Dogs strolling plazas/lawns (never inside classrooms/dorms!)
    const totalCats = Math.round(profile.cats * scale);
    const totalDogs = Math.round(profile.dogs * scale);
    for (let i = 0; i < totalCats + totalDogs; i++) {
      const kind: 'cat' | 'dog' = i < totalCats ? 'cat' : 'dog';
      const animal = this.buildUrbanAnimal(kind, i, zone, cx, cz, spanX, spanZ);
      this.group.add(animal.root);
      this.urbanAnimals.push(animal);
    }
  }

  private buildUrbanAnimal(
    kind: 'cat' | 'dog',
    seed: number,
    zone: BuiltCampusZone,
    cx: number,
    cz: number,
    spanX: number,
    spanZ: number,
  ): UrbanAnimalAgent {
    const root = new THREE.Group();
    const isDog = kind === 'dog';
    const colors = isDog ? ['#c28b52', '#7a5230', '#e2cfa8'] : ['#334155', '#e59852', '#f1f5f9'];
    const coatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: colors[seed % colors.length],
        roughness: 0.85,
      }),
    );
    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 }));

    const bodyLen = isDog ? 0.58 : 0.42;
    const bodyH = isDog ? 0.24 : 0.18;
    const legH = isDog ? 0.28 : 0.19;

    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(bodyH * 0.9, bodyH, bodyLen)),
      coatMat,
    );
    body.position.set(0, legH + bodyH * 0.45, 0);
    body.castShadow = true;
    root.add(body);

    const head = new THREE.Group();
    head.position.set(0, legH + bodyH * 0.75, bodyLen * 0.52);
    const skull = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(bodyH * 0.82, bodyH * 0.78, bodyH * 0.85)),
      coatMat,
    );
    head.add(skull);
    const snout = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(bodyH * 0.42, bodyH * 0.34, bodyH * 0.45)),
      coatMat,
    );
    snout.position.set(0, -0.03, bodyH * 0.48);
    head.add(snout);
    const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.024, 5, 5)), darkMat);
    nose.position.set(0, -0.01, bodyH * 0.72);
    head.add(nose);

    // Ears
    const earGeo = this.trackGeo(new THREE.ConeGeometry(0.04, isDog ? 0.08 : 0.1, 4));
    const earL = new THREE.Mesh(earGeo, coatMat);
    earL.position.set(-0.06, bodyH * 0.46, -0.02);
    const earR = new THREE.Mesh(earGeo, coatMat);
    earR.position.set(0.06, bodyH * 0.46, -0.02);
    head.add(earL, earR);
    root.add(head);

    const tail = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.022, 0.032, isDog ? 0.26 : 0.32, 5)),
      coatMat,
    );
    tail.position.set(0, legH + bodyH * 0.65, -bodyLen * 0.52);
    tail.rotation.x = isDog ? -0.65 : -0.35;
    root.add(tail);

    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.028, legH, 5));
    const legs: THREE.Mesh[] = [];
    const offsets: [number, number][] = [
      [-bodyH * 0.32, bodyLen * 0.34],
      [bodyH * 0.32, bodyLen * 0.34],
      [-bodyH * 0.32, -bodyLen * 0.34],
      [bodyH * 0.32, -bodyLen * 0.34],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, legH * 0.5, lz);
      root.add(leg);
      legs.push(leg);
    }

    const hx = cx + (((seed * 31) % 100) / 100 - 0.5) * Math.min(26, spanX * 0.45);
    const hz = cz + (((seed * 47) % 100) / 100 - 0.5) * Math.min(26, spanZ * 0.45);
    const hy = zone.getFloorHeightAt(hx, hz, 0);
    root.position.set(hx, hy, hz);

    return {
      root,
      tail,
      head,
      legs,
      kind,
      homeX: hx,
      homeZ: hz,
      targetX: hx + 2.5,
      targetZ: hz + 1.5,
      yaw: seed * 1.4,
      state: 'walk',
      timer: 2.5 + (seed % 4),
      phase: seed * 1.73,
    };
  }

  public update(
    elapsed: number,
    dt: number,
    period: DayPeriod,
    weather: WeatherCondition,
    playerPos: THREE.Vector3,
  ): void {
    if (!this.activeZone) return;
    const isNight = period === 'noite' || period === 'entardecer';
    const windMul = weather === 'tempestade' ? 2.4 : weather === 'chuva' ? 1.55 : 1.0;

    // 1) Flying Birds
    const showBirds = weather !== 'tempestade';
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      b.root.visible = showBirds && !isNight;
      if (!b.root.visible) continue;
      b.angle += b.speed * dt;
      const x = b.centerX + Math.cos(b.angle) * b.radius;
      const z = b.centerZ + Math.sin(b.angle) * b.radius;
      const y = b.altitude + Math.sin(elapsed * 1.1 + b.bobPhase) * 0.85;
      b.root.position.set(x, y, z);
      // Tangent heading
      const tx = -Math.sin(b.angle) * Math.sign(b.speed);
      const tz = Math.cos(b.angle) * Math.sign(b.speed);
      b.root.rotation.y = Math.atan2(tx, tz);
      b.root.rotation.z = -0.18 * Math.sign(b.speed);

      // Glide/flap alternation so birds don't flap robotically in unison
      const glideWave = Math.sin(elapsed * 0.75 + b.flapPhase);
      const flapAmp = glideWave > -0.25 ? 0.65 : 0.12;
      const flap = Math.sin(elapsed * b.flapRate + b.flapPhase) * flapAmp;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // 2) Butterflies & Dragonflies (daytime & mild weather only)
    const showInsects = !isNight && weather !== 'chuva' && weather !== 'tempestade';
    for (let i = 0; i < this.butterflies.length; i++) {
      const bf = this.butterflies[i];
      bf.root.visible = showInsects;
      if (!showInsects) continue;
      const t = elapsed * bf.speed + bf.phase;
      const nx = bf.homeX + Math.sin(t) * bf.radius + Math.cos(t * 2.1) * 0.35;
      const nz = bf.homeZ + Math.cos(t * 0.85) * bf.radius;
      const ny = bf.homeY + Math.sin(t * 2.6) * (bf.isDragonfly ? 0.16 : 0.32);
      const dx = nx - bf.root.position.x;
      const dz = nz - bf.root.position.z;
      bf.root.position.set(nx, ny, nz);
      if (dx * dx + dz * dz > 1e-6) {
        bf.root.rotation.y = Math.atan2(dx, dz);
      }
      const flap = Math.sin(elapsed * (bf.isDragonfly ? 34 : 15) + bf.phase) * 0.85;
      bf.leftWing.rotation.z = flap;
      bf.rightWing.rotation.z = -flap;
    }

    // 3) Drifting Falling Leaves / Petals
    if (this.leafMesh) {
      const b = this.activeZone.bounds;
      for (let i = 0; i < this.leafSeeds.length; i++) {
        const l = this.leafSeeds[i];
        l.x += (l.vx * windMul + Math.sin(elapsed * 1.4 + l.phase) * 0.4) * dt;
        l.y += l.vy * dt;
        l.z += (l.vz * windMul + Math.cos(elapsed * 1.1 + l.phase) * 0.35) * dt;
        if (l.y < 0.08 || l.x > b.maxX || l.x < b.minX || l.z > b.maxZ || l.z < b.minZ) {
          l.x = playerPos.x + (Math.random() - 0.5) * 32;
          l.z = playerPos.z + (Math.random() - 0.5) * 32;
          l.y = 7.5 + Math.random() * 5.5;
        }
        _leafDummy.position.set(l.x, l.y, l.z);
        _leafDummy.rotation.set(
          l.rotX + elapsed * 1.6,
          l.rotY + elapsed * 1.2,
          l.rotZ + Math.sin(elapsed * 2 + l.phase) * 0.9,
        );
        _leafDummy.updateMatrix();
        this.leafMesh.setMatrixAt(i, _leafDummy.matrix);
      }
      this.leafMesh.instanceMatrix.needsUpdate = true;
    }

    // 4) Night Fireflies
    if (this.fireflyMesh && this.fireflyMat) {
      this.fireflyMesh.visible = isNight && weather !== 'tempestade';
      if (this.fireflyMesh.visible) {
        this.fireflyMat.opacity = period === 'noite' ? 0.88 : 0.42;
        for (let i = 0; i < this.fireflySeeds.length; i++) {
          const f = this.fireflySeeds[i];
          const t = elapsed * f.speed + f.phase;
          _ffDummy.position.set(
            f.x + Math.sin(t) * 1.25,
            f.y + Math.sin(t * 1.7) * 0.42,
            f.z + Math.cos(t * 0.9) * 1.25,
          );
          const pulse = 0.45 + 0.65 * Math.max(0, Math.sin(elapsed * 2.4 + f.phase));
          _ffDummy.scale.setScalar(pulse);
          _ffDummy.updateMatrix();
          this.fireflyMesh.setMatrixAt(i, _ffDummy.matrix);
        }
        this.fireflyMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 5) Swimming Fish
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      f.angle += f.speed * dt;
      const x = f.centerX + Math.cos(f.angle) * f.radius;
      const z = f.centerZ + Math.sin(f.angle) * f.radius;
      f.mesh.position.set(x, f.y, z);
      const tx = -Math.sin(f.angle) * Math.sign(f.speed);
      const tz = Math.cos(f.angle) * Math.sign(f.speed);
      f.mesh.rotation.y = Math.atan2(tx, tz);
      f.tail.rotation.y = Math.sin(elapsed * 9.5 + f.phase) * 0.42;
    }

    // 6) Urban Cats & Dogs
    const zBounds = this.activeZone.bounds;
    for (let i = 0; i < this.urbanAnimals.length; i++) {
      const a = this.urbanAnimals[i];
      a.timer -= dt;
      if (a.timer <= 0) {
        if (a.state === 'walk') {
          a.state = Math.random() < 0.5 ? 'idle' : 'sit';
          a.timer = 2.2 + Math.random() * 3.5;
        } else {
          a.state = 'walk';
          a.timer = 3.5 + Math.random() * 4.5;
          a.targetX = THREE.MathUtils.clamp(
            a.homeX + (Math.random() - 0.5) * 12,
            zBounds.minX + 2.5,
            zBounds.maxX - 2.5,
          );
          a.targetZ = THREE.MathUtils.clamp(
            a.homeZ + (Math.random() - 0.5) * 12,
            zBounds.minZ + 2.5,
            zBounds.maxZ - 2.5,
          );
        }
      }

      if (a.state === 'walk') {
        const dx = a.targetX - a.root.position.x;
        const dz = a.targetZ - a.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const spd = a.kind === 'dog' ? 1.45 : 0.95;
          const nx = a.root.position.x + (dx / dist) * spd * dt;
          const nz = a.root.position.z + (dz / dist) * spd * dt;
          const ny = this.activeZone.getFloorHeightAt(nx, nz, a.root.position.y);
          a.root.position.set(nx, ny, nz);
          const wantYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(wantYaw - a.yaw), Math.cos(wantYaw - a.yaw));
          a.yaw += diff * Math.min(1, dt * 6);
          a.root.rotation.y = a.yaw;
          const gait = Math.sin(elapsed * (a.kind === 'dog' ? 9.5 : 7.5) + a.phase) * 0.48;
          a.legs[0].rotation.x = gait;
          a.legs[1].rotation.x = -gait;
          a.legs[2].rotation.x = -gait;
          a.legs[3].rotation.x = gait;
        } else {
          a.state = 'idle';
          a.timer = 2.0;
        }
      } else {
        for (const l of a.legs) l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 8, dt);
      }

      // Friendly tail wag & head curiosity
      a.tail.rotation.z = Math.sin(elapsed * (a.kind === 'dog' ? 8.5 : 2.6) + a.phase) * (a.kind === 'dog' ? 0.45 : 0.22);
      a.head.rotation.y = Math.sin(elapsed * 0.9 + a.phase) * 0.28;
    }
  }

  public dispose(): void {
    this.clear();
  }
}
