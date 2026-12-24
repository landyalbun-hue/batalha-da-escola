import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';
import type { NexusZoneId, WeatherCondition } from '../../data/nexusWorldCatalog';

/**
 * NEXUS DISTANT HORIZON 3D (ETAPA 3 — NEXUS LIVING WORLD 3.0)
 *
 * Completely replaces static 2D panoramic PNG backdrop cylinders with genuine
 * Android-optimized 3D LOD geometry around the island & campus:
 *  - Distant ocean ring extending cleanly to the horizon
 *  - Multi-layered 3D mountain peaks & rolling green coastal hills (InstancedMesh)
 *  - Distant island silhouettes & cliffs across the bay
 *  - Distant Cidade Nexus skyline towers with warm night-lit windows (InstancedMesh)
 *  - Low-poly distant forest pine band along the foothills (InstancedMesh)
 *  - Drifting 3D volumetric-style puffy clouds orbiting slowly overhead
 *
 * Draw-call budget: <= 9 draw calls total (ultra-lightweight for Android APK).
 */

interface CloudSeed {
  angle: number;
  radius: number;
  y: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  speed: number;
  rotY: number;
}

const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();

export class NexusDistantHorizon3D {
  public readonly group = new THREE.Group();

  private oceanMesh: THREE.Mesh;
  private oceanMat: THREE.MeshStandardMaterial;

  private mountainInst: THREE.InstancedMesh;
  private mountainMat: THREE.MeshStandardMaterial;

  private hillInst: THREE.InstancedMesh;
  private hillMat: THREE.MeshStandardMaterial;

  private forestInst: THREE.InstancedMesh;
  private forestMat: THREE.MeshStandardMaterial;

  private skylineInst: THREE.InstancedMesh;
  private skylineMat: THREE.MeshStandardMaterial;
  private skylineWindowInst: THREE.InstancedMesh;
  private skylineWindowMat: THREE.MeshBasicMaterial;

  private cloudInst: THREE.InstancedMesh;
  private cloudMat: THREE.MeshStandardMaterial;
  private cloudSeeds: CloudSeed[] = [];

  private lastPeriod: DayPeriod | '' = '';
  private lastWeather: WeatherCondition | '' = '';
  private lastZone: NexusZoneId | 'island_map' | '' = '';

  constructor() {
    this.group.name = 'NexusDistantHorizon3D';

    // 1) Distant Ocean Horizon Ring (annulus from r=58 to r=235 so it never Z-fights local ground)
    const oceanGeo = new THREE.RingGeometry(58, 238, 64, 2);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: '#256fa8',
      roughness: 0.36,
      metalness: 0.14,
      fog: false,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanMesh.position.y = -2.4;
    this.oceanMesh.renderOrder = -8;
    this.group.add(this.oceanMesh);

    // 2) Outer Distant 3D Mountain Range (46 sculpted multi-sided peaks around the bay)
    const mtnGeo = new THREE.ConeGeometry(1, 1, 6);
    mtnGeo.translate(0, 0.5, 0);
    this.mountainMat = new THREE.MeshStandardMaterial({
      color: '#5a738a',
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
      fog: false,
    });
    const mtnCount = 46;
    this.mountainInst = new THREE.InstancedMesh(mtnGeo, this.mountainMat, mtnCount);
    this.mountainInst.frustumCulled = false;
    for (let i = 0; i < mtnCount; i++) {
      const angle = (i / mtnCount) * Math.PI * 2 + Math.sin(i * 3.1) * 0.06;
      // Leave a natural open ocean gap in the south-east coastal vista
      const isOceanGap = angle > 0.35 && angle < 1.15;
      const dist = isOceanGap ? 195 + (i % 3) * 14 : 142 + ((i * 23) % 52);
      const radius = isOceanGap ? 14 + (i % 4) * 5 : 22 + ((i * 17) % 24);
      const height = isOceanGap ? 10 + (i % 3) * 5 : 26 + ((i * 31) % 34);
      _dummy.position.set(Math.cos(angle) * dist, -3.2, Math.sin(angle) * dist);
      _dummy.rotation.set(0, i * 0.85, 0);
      _dummy.scale.set(radius, height, radius * (0.78 + (i % 4) * 0.12));
      _dummy.updateMatrix();
      this.mountainInst.setMatrixAt(i, _dummy.matrix);
    }
    this.mountainInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.mountainInst);

    // 3) Mid-Distance Rolling Coastal Hills & Neighboring Islands (38 organic domes)
    const hillGeo = new THREE.DodecahedronGeometry(1, 1);
    hillGeo.scale(1, 0.44, 1);
    this.hillMat = new THREE.MeshStandardMaterial({
      color: '#4f7d58',
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
      fog: false,
    });
    const hillCount = 38;
    this.hillInst = new THREE.InstancedMesh(hillGeo, this.hillMat, hillCount);
    this.hillInst.frustumCulled = false;
    for (let i = 0; i < hillCount; i++) {
      const angle = (i / hillCount) * Math.PI * 2 + 0.12;
      const dist = 102 + ((i * 19) % 38);
      const rx = 18 + ((i * 13) % 16);
      const ry = 8 + ((i * 7) % 11);
      const rz = 15 + ((i * 11) % 14);
      _dummy.position.set(Math.cos(angle) * dist, -2.5, Math.sin(angle) * dist);
      _dummy.rotation.set(0, i * 1.1, 0);
      _dummy.scale.set(rx, ry, rz);
      _dummy.updateMatrix();
      this.hillInst.setMatrixAt(i, _dummy.matrix);
    }
    this.hillInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.hillInst);

    // 4) Low-Poly Distant Forest Silhouette Band along foothills (110 pine cones in 1 draw call)
    const pineGeo = new THREE.ConeGeometry(1, 2.8, 5);
    pineGeo.translate(0, 1.4, 0);
    this.forestMat = new THREE.MeshStandardMaterial({
      color: '#2e5938',
      roughness: 0.94,
      flatShading: true,
      fog: false,
    });
    const forestCount = 110;
    this.forestInst = new THREE.InstancedMesh(pineGeo, this.forestMat, forestCount);
    this.forestInst.frustumCulled = false;
    for (let i = 0; i < forestCount; i++) {
      // Cluster trees primarily around northern/western island ridge (leave bay open)
      const frac = i / forestCount;
      const angle = 1.2 + frac * (Math.PI * 1.68);
      const dist = 84 + ((i * 17) % 34);
      const sc = 2.6 + ((i * 7) % 18) * 0.18;
      _dummy.position.set(Math.cos(angle) * dist, -1.6 + ((i * 5) % 4) * 0.7, Math.sin(angle) * dist);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.set(sc, sc * (1.1 + (i % 3) * 0.2), sc);
      _dummy.updateMatrix();
      this.forestInst.setMatrixAt(i, _dummy.matrix);
    }
    this.forestInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.forestInst);

    // 5) Distant Cidade Nexus Skyline Towers (34 buildings clustered along the western/southern bay)
    const bldGeo = new THREE.BoxGeometry(1, 1, 1);
    bldGeo.translate(0, 0.5, 0);
    this.skylineMat = new THREE.MeshStandardMaterial({
      color: '#6e8199',
      roughness: 0.72,
      metalness: 0.15,
      fog: false,
    });
    const winGeo = new THREE.BoxGeometry(1.03, 0.82, 1.03);
    winGeo.translate(0, 0.52, 0);
    this.skylineWindowMat = new THREE.MeshBasicMaterial({
      color: '#ffd98a',
      transparent: true,
      opacity: 0.16,
      fog: false,
    });

    const bldCount = 34;
    this.skylineInst = new THREE.InstancedMesh(bldGeo, this.skylineMat, bldCount);
    this.skylineWindowInst = new THREE.InstancedMesh(winGeo, this.skylineWindowMat, bldCount);
    this.skylineInst.frustumCulled = false;
    this.skylineWindowInst.frustumCulled = false;

    for (let i = 0; i < bldCount; i++) {
      // Cluster skyline along two arcs across the bay (southwest & northwest coast)
      const arcBase = i < 20 ? Math.PI * 1.05 : Math.PI * 1.62;
      const spread = i < 20 ? 0.62 : 0.36;
      const t = i < 20 ? i / 20 : (i - 20) / 14;
      const angle = arcBase + t * spread;
      const dist = 114 + ((i * 13) % 24);
      const w = 4.2 + (i % 5) * 1.6;
      const d = 4.2 + ((i * 3) % 4) * 1.5;
      const h = 11 + ((i * 17) % 24);
      _dummy.position.set(Math.cos(angle) * dist, -2.2, Math.sin(angle) * dist);
      _dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);
      _dummy.scale.set(w, h, d);
      _dummy.updateMatrix();
      this.skylineInst.setMatrixAt(i, _dummy.matrix);
      this.skylineWindowInst.setMatrixAt(i, _dummy.matrix);
    }
    this.skylineInst.instanceMatrix.needsUpdate = true;
    this.skylineWindowInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.skylineInst);
    this.group.add(this.skylineWindowInst);

    // 6) Drifting 3D Puffy Cloud Clusters (28 stylized low-poly cloud puffs in 1 InstancedMesh)
    const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: '#f2f6fb',
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
      transparent: true,
      opacity: 0.84,
      fog: false,
    });
    const cloudCount = 36;
    this.cloudInst = new THREE.InstancedMesh(cloudGeo, this.cloudMat, cloudCount);
    this.cloudInst.frustumCulled = false;
    for (let i = 0; i < cloudCount; i++) {
      const cluster = Math.floor(i / 3);
      const sub = i % 3;
      const baseAngle = (cluster / 12) * Math.PI * 2;
      const angle = baseAngle + (sub - 1) * 0.055;
      const radius = 128 + ((cluster * 19) % 48) + sub * 3.2;
      const y = 44 + ((cluster * 13) % 22) + (sub === 1 ? 2.4 : 0);
      this.cloudSeeds.push({
        angle,
        radius,
        y,
        scaleX: (sub === 1 ? 15 : 10.5) + (cluster % 4) * 2.1,
        scaleY: (sub === 1 ? 4.6 : 3.2) + (cluster % 3) * 0.6,
        scaleZ: (sub === 1 ? 9.5 : 7.0) + (cluster % 3) * 1.4,
        speed: 0.0045 + (cluster % 4) * 0.0014,
        rotY: cluster * 0.9,
      });
    }
    this.group.add(this.cloudInst);
    this.updateCloudMatrices(0);
  }

  private updateCloudMatrices(elapsed: number): void {
    for (let i = 0; i < this.cloudSeeds.length; i++) {
      const c = this.cloudSeeds[i];
      const a = c.angle + elapsed * c.speed;
      _dummy.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
      _dummy.rotation.set(0, c.rotY - a * 0.25, 0);
      _dummy.scale.set(c.scaleX, c.scaleY, c.scaleZ);
      _dummy.updateMatrix();
      this.cloudInst.setMatrixAt(i, _dummy.matrix);
    }
    this.cloudInst.instanceMatrix.needsUpdate = true;
  }

  public update(
    elapsed: number,
    period: DayPeriod,
    weather: WeatherCondition,
    zoneKey: NexusZoneId | 'island_map',
    anchorX: number,
    anchorY: number,
    anchorZ: number,
  ): void {
    const show = zoneKey !== 'subsolo_secreto';
    this.group.visible = show;
    if (!show) return;

    // Follow camera/player horizontally so the 3D horizon always surrounds the active zone seamlessly
    const baseY = zoneKey === 'island_map' ? -2.2 : Math.min(anchorY - 1.2, 6);
    this.group.position.set(anchorX, baseY, anchorZ);

    // Subtle animated ocean shimmer & drifting 3D clouds
    this.oceanMesh.position.y = -2.4 + Math.sin(elapsed * 0.7) * 0.14;
    this.updateCloudMatrices(elapsed);

    if (period !== this.lastPeriod || weather !== this.lastWeather || zoneKey !== this.lastZone) {
      this.lastPeriod = period;
      this.lastWeather = weather;
      this.lastZone = zoneKey;
      this.applyAtmospherePalette(period, weather);
    }
  }

  private applyAtmospherePalette(period: DayPeriod, weather: WeatherCondition): void {
    // Base daytime balanced anime horizon palette
    let ocean = '#2570ab';
    let mtn = '#5c758f';
    let hill = '#4d7d57';
    let forest = '#2d5939';
    let skyline = '#6c7f96';
    let cloud = '#edf3fa';
    let cloudOp = 0.84;
    let winOp = 0.08;

    if (period === 'manha') {
      ocean = '#3674a6';
      mtn = '#757594';
      hill = '#5a8058';
      forest = '#345c3d';
      skyline = '#85849c';
      cloud = '#fae0c8';
      winOp = 0.18;
    } else if (period === 'entardecer') {
      ocean = '#3a547d';
      mtn = '#6e586e';
      hill = '#5c6648';
      forest = '#384534';
      skyline = '#665b70';
      cloud = '#f2b188';
      winOp = 0.45;
    } else if (period === 'noite') {
      ocean = '#10243d';
      mtn = '#1c2a42';
      hill = '#1b302b';
      forest = '#13241d';
      skyline = '#233147';
      cloud = '#354969';
      cloudOp = 0.42;
      winOp = 0.78;
    }

    this.oceanMat.color.set(ocean);
    this.mountainMat.color.set(mtn);
    this.hillMat.color.set(hill);
    this.forestMat.color.set(forest);
    this.skylineMat.color.set(skyline);
    this.cloudMat.color.set(cloud);

    if (weather === 'nublado') {
      _tmpCol.set('#7a8c9e');
      this.oceanMat.color.lerp(_tmpCol, 0.32);
      this.mountainMat.color.lerp(_tmpCol, 0.35);
      this.cloudMat.color.lerp(new THREE.Color('#a4b2c2'), 0.55);
      cloudOp = 0.92;
    } else if (weather === 'chuva') {
      _tmpCol.set('#4c5f73');
      this.oceanMat.color.lerp(_tmpCol, 0.48);
      this.mountainMat.color.lerp(_tmpCol, 0.52);
      this.hillMat.color.lerp(_tmpCol, 0.35);
      this.cloudMat.color.lerp(new THREE.Color('#6b7b8f'), 0.72);
      cloudOp = 0.95;
    } else if (weather === 'tempestade') {
      _tmpCol.set('#222e40');
      this.oceanMat.color.lerp(_tmpCol, 0.65);
      this.mountainMat.color.lerp(_tmpCol, 0.7);
      this.hillMat.color.lerp(_tmpCol, 0.6);
      this.cloudMat.color.lerp(new THREE.Color('#344154'), 0.82);
      cloudOp = 0.96;
    } else if (weather === 'neblina') {
      _tmpCol.set('#a8b8c7');
      this.mountainMat.color.lerp(_tmpCol, 0.55);
      this.hillMat.color.lerp(_tmpCol, 0.42);
      this.skylineMat.color.lerp(_tmpCol, 0.5);
    }

    this.cloudMat.opacity = cloudOp;
    this.skylineWindowMat.opacity = winOp;
  }

  public dispose(): void {
    this.oceanMesh.geometry.dispose();
    this.oceanMat.dispose();
    this.mountainInst.geometry.dispose();
    this.mountainMat.dispose();
    this.hillInst.geometry.dispose();
    this.hillMat.dispose();
    this.forestInst.geometry.dispose();
    this.forestMat.dispose();
    this.skylineInst.geometry.dispose();
    this.skylineMat.dispose();
    this.skylineWindowInst.geometry.dispose();
    this.skylineWindowMat.dispose();
    this.cloudInst.geometry.dispose();
    this.cloudMat.dispose();
  }
}
