import * as THREE from 'three';

/**
 * Deterministic 2D value-noise + fBm used to sculpt an irregular, organic geography for Ilha Nexus
 * (beaches, coves, peninsulas, coastal cliffs, central academy plateau, northern mountain ridge,
 * eastern forest hills, and a winding river carved from the northern peak to the southwest bay).
 */
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Winding river centerline X as a function of Z (flows from northern mountains z=-13 to southern bay z=+19).
 */
export function sampleRiverCenterX(z: number): number {
  return -6.2 - Math.sin((z + 10) * 0.22) * 3.1 - Math.max(0, z - 4) * 0.28;
}

/**
 * Exact irregular terrain height of Ilha Nexus at world coordinates (x, z).
 * Ocean level is y = 0.0.
 * Preserves clear, level plateaus around the Academia Nexus core, courtyard, city, dorms, colosseum,
 * and forest so all 20 NEXUS_ZONES sit naturally on the terrain.
 */
export function sampleIslandHeight(x: number, z: number): number {
  // Irregular coastline radius driven by multi-lobe angular harmonics + fBm
  const angle = Math.atan2(z - 0.5, x + 0.8);
  const coastMod =
    1.0 +
    0.16 * Math.cos(angle * 2.0 - 0.4) +
    0.11 * Math.sin(angle * 3.0 + 0.8) +
    0.07 * Math.cos(angle * 5.0 - 1.1) +
    0.08 * fbm(x * 0.065 + 4.1, z * 0.065 - 2.3, 3);

  // Elliptical base stretched East-West with southern harbor bay indentation
  const nx = (x + 1.1) / (24.5 * coastMod);
  const nz = (z - 0.6) / (21.5 * coastMod);
  const dist = Math.hypot(nx, nz);

  // Cove indentation at southwest harbor bay
  const bayDist = Math.hypot((x + 13.5) / 7.5, (z - 13.8) / 6.2);
  const bayCut = Math.max(0, 1 - bayDist) * 0.28;

  const landMask = 1.0 - smoothstep(0.68, 1.04, dist + bayCut);
  if (landMask <= 0.001) {
    // Seabed gently sloping below water
    return -1.4 * smoothstep(0.95, 1.35, dist) - 0.2;
  }

  // Base coastal elevation (beach -> grassy plains)
  let h = landMask * 1.95;

  // Natural rolling hills
  const hills = fbm(x * 0.085, z * 0.085, 4) * 1.15;
  h += hills * smoothstep(0.18, 0.72, landMask);

  // Elevated Central Academia Nexus Plateau (around x=0, z=-4.5)
  const acadDist = Math.hypot((x - 0.3) / 11.8, (z + 4.2) / 9.2);
  const acadPlateau = 1.0 - smoothstep(0.68, 1.08, acadDist);
  h = THREE.MathUtils.lerp(h, 3.35, acadPlateau * 0.88);

  // Flattened Courtyard Terrace (around x=0, z=+3.2)
  const patioDist = Math.hypot((x - 0.0) / 7.2, (z - 3.2) / 5.5);
  const patioFlat = 1.0 - smoothstep(0.62, 1.05, patioDist);
  h = THREE.MathUtils.lerp(h, 1.9, patioFlat * 0.82);

  // Flattened Coastal City Terrace (Southwest x=-10.5, z=+10.2)
  const cityDist = Math.hypot((x + 10.5) / 7.2, (z - 10.2) / 5.4);
  const cityFlat = 1.0 - smoothstep(0.65, 1.08, cityDist);
  h = THREE.MathUtils.lerp(h, 1.45, cityFlat * 0.8);

  // Northern Twin Mountain & Volcanic Ridge (behind Academy)
  const peakMain = Math.exp(-((x - 3.6) * (x - 3.6) + (z + 15.2) * (z + 15.2)) / 36.0) * 9.8;
  const peakWest = Math.exp(-((x + 6.4) * (x + 6.4) + (z + 14.0) * (z + 14.0)) / 30.0) * 6.4;
  const peakEast = Math.exp(-((x - 12.2) * (x - 12.2) + (z + 10.4) * (z + 10.4)) / 28.0) * 4.4;
  h += (peakMain + peakWest + peakEast) * smoothstep(0.12, 0.55, landMask);

  // Eastern Coastal Cliffs (steep rocky headlands)
  const cliffZone =
    smoothstep(10.5, 18.0, x) * smoothstep(-8.0, 4.0, z) * (1 - smoothstep(5.0, 14.0, z));
  h += cliffZone * (1.8 + Math.abs(fbm(x * 0.2, z * 0.2, 2)) * 1.4) * landMask;

  // Carved winding river channel from northern ridge (-12) down to southern bay (+17)
  if (z > -12.5 && z < 19.5) {
    const rx = sampleRiverCenterX(z);
    const riverDist = Math.abs(x - rx);
    const riverWidth = 1.35 + smoothstep(-8, 15, z) * 1.1;
    const riverCarve = 1.0 - smoothstep(riverWidth * 0.45, riverWidth * 1.45, riverDist);
    const riverFloor = Math.max(0.12, 1.85 - smoothstep(-12, 16, z) * 1.9);
    h = THREE.MathUtils.lerp(h, Math.min(h, riverFloor), riverCarve * 0.85);
  }

  // Smooth sandy beach shoreline fade down to sea floor
  if (h < 0.42) {
    h = THREE.MathUtils.lerp(-0.65, h, smoothstep(0.0, 0.35, landMask));
  }

  return h;
}

export interface BuiltIrregularIsland {
  terrainMesh: THREE.Mesh;
  riverMesh: THREE.Mesh;
  roadsGroup: THREE.Group;
  forestGroup: THREE.Group;
  treeLodLow: THREE.InstancedMesh;
  treeLodHigh: THREE.InstancedMesh;
  treeTrunkInstanced: THREE.InstancedMesh;
  rockInstanced: THREE.InstancedMesh;
  totalTreeCount: number;
  setVegetationDensity: (density: number) => void;
}

/**
 * Builds the complete irregular geographic heightfield for Ilha Nexus:
 * - Sculpted multi-biome vertex-colored terrain (sandy beaches, cliffs, grass, mountain rock, riverbed)
 * - Winding river ribbon from mountains to ocean bay
 * - Curved stone roads connecting the Academy, Courtyard, Dorms, City, Colosseum, and Forest
 * - InstancedMesh + LOD forest groves & coastal rocks
 */
export function buildIrregularNexusIslandTerrain(
  group: THREE.Group,
  waterMeshes: THREE.Mesh[],
  textures: {
    grassTex: THREE.Texture;
    roadTex: THREE.Texture;
    roadBump: THREE.Texture;
    cliffTex: THREE.Texture;
  },
): BuiltIrregularIsland {
  // 1) Irregular Heightfield Mesh (96x96 segments over 64x60m island footprint)
  const segsX = 96;
  const segsZ = 96;
  const width = 66;
  const depth = 62;
  const geo = new THREE.PlaneGeometry(width, depth, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cDeepSand = new THREE.Color('#d2b47c');
  const cBeachSand = new THREE.Color('#edd6a2');
  const cGrassLow = new THREE.Color('#4f9e52');
  const cGrassHigh = new THREE.Color('#3b8347');
  const cCliffRock = new THREE.Color('#6b7078');
  const cMountainPeak = new THREE.Color('#4f5561');
  const cVolcanicAsh = new THREE.Color('#3b373c');
  const cRiverBed = new THREE.Color('#4d7d82');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = sampleIslandHeight(x, z);
    pos.setY(i, h);

    // Estimate slope via finite differences to paint cliffs & beaches accurately
    const hx = sampleIslandHeight(x + 0.65, z);
    const hz = sampleIslandHeight(x, z + 0.65);
    const slope = Math.hypot(hx - h, hz - h) / 0.65;

    const rx = sampleRiverCenterX(z);
    const inRiver = z > -12 && z < 18.5 && Math.abs(x - rx) < 1.65;

    if (h < 0.05) {
      tmpColor.copy(cDeepSand);
    } else if (h < 0.62) {
      tmpColor.copy(cBeachSand).lerp(cGrassLow, smoothstep(0.28, 0.62, h));
    } else if (inRiver && h < 2.2) {
      tmpColor.copy(cRiverBed);
    } else if (h > 7.4) {
      tmpColor.copy(cMountainPeak).lerp(cVolcanicAsh, smoothstep(7.4, 10.2, h));
    } else if (slope > 0.68 || h > 5.0) {
      tmpColor.copy(cCliffRock).lerp(cMountainPeak, smoothstep(4.8, 7.6, h));
    } else {
      const grassMix = smoothstep(1.2, 4.2, h);
      tmpColor.copy(cGrassLow).lerp(cGrassHigh, grassMix);
      if (slope > 0.42) {
        tmpColor.lerp(cCliffRock, smoothstep(0.42, 0.68, slope) * 0.72);
      }
    }

    // Subtle organic variation
    const grain = (hash2(Math.floor(x * 2), Math.floor(z * 2)) - 0.5) * 0.06;
    colors[i * 3] = Math.max(0, Math.min(1, tmpColor.r + grain));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, tmpColor.g + grain));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, tmpColor.b + grain));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grassTex,
    bumpMap: textures.roadBump,
    bumpScale: 0.04,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.name = 'Ilha_Nexus_Terrain_Heightfield';
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 2) Winding River Ribbon following carved channel into ocean
  const riverSteps = 44;
  const riverVerts: number[] = [];
  const riverUvs: number[] = [];
  const riverIndices: number[] = [];
  for (let i = 0; i <= riverSteps; i++) {
    const t = i / riverSteps;
    const z = THREE.MathUtils.lerp(-11.8, 18.8, t);
    const cx = sampleRiverCenterX(z);
    const halfW = 0.85 + t * 1.15;
    const y = Math.max(0.08, sampleIslandHeight(cx, z) + 0.14);

    riverVerts.push(cx - halfW, y, z, cx + halfW, y, z);
    riverUvs.push(0, t * 8, 1, t * 8);
    if (i < riverSteps) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      riverIndices.push(a, c, b, b, c, d);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverVerts, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(riverUvs, 2));
  riverGeo.setIndex(riverIndices);
  riverGeo.computeVertexNormals();

  const riverMat = new THREE.MeshStandardMaterial({
    color: '#2596cc',
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.9,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.name = 'Ilha_Nexus_River';
  riverMesh.receiveShadow = true;
  group.add(riverMesh);
  waterMeshes.push(riverMesh);

  // 3) Curved Cobblestone Roads draped smoothly across terrain height
  const roadsGroup = new THREE.Group();
  roadsGroup.name = 'Ilha_Nexus_Curved_Roads';
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadTex,
    bumpMap: textures.roadBump,
    bumpScale: 0.05,
    roughness: 0.78,
  });

  const buildCurvedRoad = (points: [number, number][], halfWidth: number, segments = 28) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([px, pz]) => new THREE.Vector3(px, sampleIslandHeight(px, pz) + 0.11, pz)),
    );
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).setY(0).normalize();
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      const lx = p.x - side.x * halfWidth;
      const lz = p.z - side.z * halfWidth;
      const rx = p.x + side.x * halfWidth;
      const rz = p.z + side.z * halfWidth;
      const ly = Math.max(0.14, sampleIslandHeight(lx, lz) + 0.09);
      const ry = Math.max(0.14, sampleIslandHeight(rx, rz) + 0.09);
      verts.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, t * 6, 1, t * 6);
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(rGeo, roadMat);
    mesh.receiveShadow = true;
    roadsGroup.add(mesh);
  };

  // Main Avenue: Cidade Nexus -> Entrada Principal -> Pátio Central -> Academia
  buildCurvedRoad(
    [
      [-10.2, 10.6],
      [-5.6, 10.4],
      [-1.8, 9.2],
      [0.0, 8.2],
      [0.0, 4.0],
      [0.0, -1.8],
    ],
    1.15,
    34,
  );
  // East Scenic Loop: Pátio Central -> Dormitórios -> Coliseu -> Floresta
  buildCurvedRoad(
    [
      [0.5, 4.0],
      [5.5, 4.6],
      [10.2, 2.2],
      [12.2, -1.6],
      [9.4, -7.2],
      [5.2, -4.5],
    ],
    0.85,
    30,
  );
  // West Campus Loop: Pátio Central -> Biblioteca / Lab -> Jardim -> Floresta Norte
  buildCurvedRoad(
    [
      [-0.5, 3.6],
      [-5.4, 2.2],
      [-9.2, -1.8],
      [-8.0, -6.4],
      [-3.5, -5.2],
    ],
    0.8,
    24,
  );
  group.add(roadsGroup);

  // 4) InstancedMesh Forest & Coastal Rocks (with LOD & vegetationDensity scaling!)
  const forestGroup = new THREE.Group();
  forestGroup.name = 'Ilha_Nexus_Instanced_Forest';

  const treeTransforms: { x: number; y: number; z: number; scale: number; yaw: number; isSakura: boolean }[] = [];
  const exclusionCenters: [number, number, number][] = [
    [0, -4.8, 8.6], // Main Academy
    [0, 3.2, 5.2], // Courtyard
    [-10.2, 10.4, 5.8], // Cidade Nexus
    [11.6, 2.0, 4.6], // Coliseu
    [11.0, -3.5, 3.8], // Training complex
    [-9.5, -1.2, 3.8], // Dorms / Labs
  ];

  // Deterministic placement across natural forest belts
  for (let i = 0; i < 210; i++) {
    const r1 = hash2(i * 1.7 + 3, i * 2.3 + 9);
    const r2 = hash2(i * 3.1 + 7, i * 1.9 + 13);
    const x = (r1 * 2 - 1) * 23.5;
    const z = (r2 * 2 - 1) * 20.5;
    const h = sampleIslandHeight(x, z);
    if (h < 0.72 || h > 5.8) continue;

    // Avoid river channel
    if (z > -12 && z < 18 && Math.abs(x - sampleRiverCenterX(z)) < 2.2) continue;

    // Avoid major building footprints
    let blocked = false;
    for (const [ex, ez, er] of exclusionCenters) {
      if (Math.hypot(x - ex, z - ez) < er) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const scale = 0.72 + hash2(i + 51, i * 2) * 0.68;
    const yaw = hash2(i * 5, i + 17) * Math.PI * 2;
    const isSakura = (x < -3.5 && z > -2 && z < 6.5) || hash2(i + 91, i * 7) > 0.84;
    treeTransforms.push({ x, y: h - 0.05, z, scale, yaw, isSakura });
  }

  const totalTreeCount = treeTransforms.length;
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 1.05, 6);
  trunkGeo.translate(0, 0.52, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b472b', roughness: 0.92 });
  const treeTrunkInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTreeCount);
  treeTrunkInstanced.castShadow = true;
  treeTrunkInstanced.receiveShadow = true;

  // High-detail canopy (icosahedron) & Low-detail canopy (4-sided cone)
  const canopyHighGeo = new THREE.DodecahedronGeometry(0.76, 1);
  canopyHighGeo.translate(0, 1.42, 0);
  const canopyMatHigh = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.82,
    flatShading: true,
  });
  const treeLodHigh = new THREE.InstancedMesh(canopyHighGeo, canopyMatHigh, totalTreeCount);
  treeLodHigh.name = 'Forest_Canopy_Foliage_High';
  treeLodHigh.userData.__nexusFoliage = true;
  treeLodHigh.castShadow = true;
  treeLodHigh.receiveShadow = true;

  const canopyLowGeo = new THREE.ConeGeometry(0.75, 1.4, 5);
  canopyLowGeo.translate(0, 1.38, 0);
  const canopyMatLow = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    flatShading: true,
  });
  const treeLodLow = new THREE.InstancedMesh(canopyLowGeo, canopyMatLow, totalTreeCount);
  treeLodLow.name = 'Forest_Canopy_Foliage_Low';
  treeLodLow.userData.__nexusFoliage = true;
  treeLodLow.visible = false;

  const dummy = new THREE.Object3D();
  const cLeafGreen = new THREE.Color('#2f8545');
  const cLeafDeep = new THREE.Color('#1f6638');
  const cSakura = new THREE.Color('#f4a6c6');
  const cInst = new THREE.Color();

  for (let i = 0; i < totalTreeCount; i++) {
    const t = treeTransforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.yaw, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    treeTrunkInstanced.setMatrixAt(i, dummy.matrix);
    treeLodHigh.setMatrixAt(i, dummy.matrix);
    treeLodLow.setMatrixAt(i, dummy.matrix);

    if (t.isSakura) {
      cInst.copy(cSakura);
    } else {
      cInst.copy(cLeafGreen).lerp(cLeafDeep, hash2(i + 19, i * 3));
    }
    treeLodHigh.setColorAt(i, cInst);
    treeLodLow.setColorAt(i, cInst);
  }
  treeTrunkInstanced.instanceMatrix.needsUpdate = true;
  treeLodHigh.instanceMatrix.needsUpdate = true;
  treeLodLow.instanceMatrix.needsUpdate = true;
  if (treeLodHigh.instanceColor) treeLodHigh.instanceColor.needsUpdate = true;
  if (treeLodLow.instanceColor) treeLodLow.instanceColor.needsUpdate = true;

  // Coastal & Mountain Boulders via InstancedMesh
  const rockPts: { x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number }[] = [];
  for (let i = 0; i < 65; i++) {
    const ang = (i / 65) * Math.PI * 2 + hash2(i, 7) * 0.25;
    const rad = 16.5 + hash2(i + 11, i * 2) * 8.2;
    const x = Math.cos(ang) * rad * 1.08;
    const z = Math.sin(ang) * rad * 0.92;
    const h = sampleIslandHeight(x, z);
    if (h < -0.15 || h > 5.2) continue;
    rockPts.push({
      x,
      y: h - 0.1,
      z,
      sx: 0.65 + hash2(i, 31) * 1.15,
      sy: 0.45 + hash2(i, 43) * 0.9,
      sz: 0.65 + hash2(i, 59) * 1.1,
      yaw: hash2(i, 67) * Math.PI * 2,
    });
  }
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.cliffTex,
    color: '#7c828c',
    roughness: 0.94,
    flatShading: true,
  });
  const rockInstanced = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rockPts.length));
  rockInstanced.castShadow = true;
  rockInstanced.receiveShadow = true;
  for (let i = 0; i < rockPts.length; i++) {
    const r = rockPts[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(0.15, r.yaw, 0.1);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rockInstanced.setMatrixAt(i, dummy.matrix);
  }
  rockInstanced.instanceMatrix.needsUpdate = true;

  forestGroup.add(treeTrunkInstanced, treeLodHigh, treeLodLow, rockInstanced);
  group.add(forestGroup);

  const setVegetationDensity = (density: number) => {
    const count = Math.max(12, Math.round(totalTreeCount * Math.max(0.25, Math.min(1.0, density))));
    treeTrunkInstanced.count = count;
    treeLodHigh.count = count;
    treeLodLow.count = count;
    const useLowLod = density <= 0.4;
    treeLodHigh.visible = !useLowLod;
    treeLodLow.visible = useLowLod;
  };

  return {
    terrainMesh,
    riverMesh,
    roadsGroup,
    forestGroup,
    treeLodLow,
    treeLodHigh,
    treeTrunkInstanced,
    rockInstanced,
    totalTreeCount,
    setVegetationDensity,
  };
}
