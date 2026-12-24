import * as THREE from 'three';
import {
  BuiltCampusZone,
  ZoneBuilderCtx,
  addBoxCollider,
  addPortalArch,
  buildAnimeTree,
  buildBench,
  buildBoulderRock,
  buildCampusLamp,
  buildChairWithCollider,
  buildClassicalColumn,
  buildInvisibleMapBoundaryWalls,
  buildMonumentalFountain,
  buildMountainPeak,
  buildStaircaseRamp,
  createZoneCtx,
  disposeGroupHierarchy,
  makeBarkTex,
  makeBookshelfTex,
  makeCrestTex,
  makeGrassTex,
  makeMarbleTileTex,
  makeRockMountainTex,
  makeSignTex,
  makeStoneBumpTex,
  makeStonePlazaTex,
  makeTechFloorTex,
  makeWallPlasterTex,
  makeWoodFloorTex,
  placeAnimeTreeWithCollider,
} from './campusTexturesAndProps';

function addFloorLabelBox(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  yaw: number,
  title: string,
  subtitle: string,
  accent = '#f59e0b',
): void {
  const tex = makeSignTex(ctx, title, subtitle, '#0b1020', accent, '#fef3c7');
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  ctx.group.add(mesh);
}

// ============================================================================
// 1. ENTRADA PRINCIPAL DA ACADEMIA (~100m × 48m)
// ============================================================================
export function buildEntradaPrincipalZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_entrada_principal');
  const grassTex = makeGrassTex(ctx, 20, 26, '#488842');
  const stoneTex = makeStonePlazaTex(ctx, 12, 24, '#d6cfc2', '#958b7a');
  const stoneBump = makeStoneBumpTex(ctx, 12, 24);
  const wallTex = makeWallPlasterTex(ctx, 8, 2, '#e6dfd1', '#c7bca8');
  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 3, 3);
  const crestTex = makeCrestTex(ctx);

  // Lush outer grounds
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 140),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 }),
  );
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.receiveShadow = true;
  ctx.group.add(lawn);

  // Monumental 100m central avenue (z = -48 .. +48) with stone bump relief
  const avenue = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 98),
    new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneBump, bumpScale: 0.08, roughness: 0.58 }),
  );
  avenue.rotation.x = -Math.PI * 0.5;
  avenue.position.y = 0.03;
  avenue.receiveShadow = true;
  ctx.group.add(avenue);

  // Inlaid golden curb ribbons along avenue
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.78 });
  for (const sx of [-9.2, 9.2]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 96), goldTrimMat);
    curb.position.set(sx, 0.07, 0);
    ctx.group.add(curb);
  }

  // East branch walkway to Complexo Esportivo
  const eastPath = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 8),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.68 }),
  );
  eastPath.rotation.x = -Math.PI * 0.5;
  eastPath.position.set(17, 0.035, 4);
  ctx.group.add(eastPath);

  // Perimeter ornate walls & gilded iron fences
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#ebe5d8', roughness: 0.58 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.78 });

  for (const sx of [-24, 24]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.8, 96), wallMat);
    wall.position.set(sx, 1.9, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    ctx.group.add(wall);
    // Decorative pillars along perimeter wall
    for (let z = -44; z <= 44; z += 11) {
      const col = buildClassicalColumn(4.6, 0.45);
      col.position.set(sx + (sx > 0 ? -0.6 : 0.6), 0, z);
      ctx.group.add(col);
    }
  }

  // Monumental Twin Golden Gates at z = 18 (outer entrance) & z = -22 (inner arch)
  const buildGateArch = (zPos: number, label: string, sub: string) => {
    const g = new THREE.Group();
    for (const sx of [-10.5, 10.5]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 11.5, 3.4), wallMat);
      tower.position.set(sx, 5.75, 0);
      tower.castShadow = true;
      g.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.8, 4), goldTrimMat);
      cap.position.set(sx, 12.9, 0);
      cap.rotation.y = Math.PI * 0.25;
      g.add(cap);
      ctx.colliders.push({
        minX: sx - 1.9,
        maxX: sx + 1.9,
        minZ: zPos - 1.9,
        maxZ: zPos + 1.9,
      });
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(24.5, 2.2, 2.8), wallMat);
    lintel.position.set(0, 10.6, 0);
    lintel.castShadow = true;
    g.add(lintel);

    // Open double ornate gate leaves swung invitingly open
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.4, 5.2), darkIronMat);
      leaf.position.set(sx * 8.4, 3.2, -2.6);
      leaf.rotation.y = sx * 0.22;
      g.add(leaf);
      const leafGold = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 5.1), goldTrimMat);
      leafGold.position.set(sx * 8.4, 5.2, -2.6);
      leafGold.rotation.y = sx * 0.22;
      g.add(leafGold);
    }

    // Academy Crest Medallion
    const crest = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: crestTex, side: THREE.DoubleSide }),
    );
    crest.position.set(0, 10.8, 1.46);
    g.add(crest);
    const crestBack = crest.clone();
    crestBack.position.z = -1.46;
    crestBack.rotation.y = Math.PI;
    g.add(crestBack);

    const signTex = makeSignTex(ctx, label, sub, '#0b1020', '#f59e0b', '#fef3c7');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 1.8),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
    );
    sign.position.set(0, 8.6, 1.44);
    g.add(sign);

    // Architectural night uplights on towers
    for (const sx of [-10.5, 10.5]) {
      const l = new THREE.PointLight('#fbbf24', 0, 26, 1.5);
      l.position.set(sx, 11.2, 2.2);
      g.add(l);
      ctx.lampLights.push(l);
    }

    g.position.set(0, 0, zPos);
    ctx.group.add(g);
  };

  buildGateArch(18, 'ACADEMIA NEXUS', 'ASCENSÃO DOS DESPERTOS · PORTÃO SUL');
  buildGateArch(-22, 'PORTÃO INTERNO', 'ACESSO AO PÁTIO CENTRAL');

  // Guardhouses flanking the main gate
  const winMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });
  ctx.windowGlowMats.push(winMat);
  for (const sx of [-15.5, 15.5]) {
    const booth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 4.4), wallMat);
    booth.position.set(sx, 1.8, 18);
    booth.castShadow = true;
    ctx.group.add(booth);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.4, 4), darkIronMat);
    roof.position.set(sx, 4.3, 18);
    roof.rotation.y = Math.PI * 0.25;
    ctx.group.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 4.5), winMat);
    win.position.set(sx, 2.1, 18);
    ctx.group.add(win);
    ctx.colliders.push({ minX: sx - 2.3, maxX: sx + 2.3, minZ: 15.6, maxZ: 20.4 });
  }

  // Symmetrical ornamental fountains along the avenue
  const fountains = [
    buildMonumentalFountain(ctx, -14.5, -2, 3.2),
    buildMonumentalFountain(ctx, 14.5, -2, 3.2),
  ];

  // Cherry blossoms & emerald trees lining the gardens (with bark texture & solid trunk colliders)
  for (let z = -36; z <= 36; z += 12) {
    if (Math.abs(z - 18) < 5 || Math.abs(z + 2) < 5) continue;
    for (const sx of [-16, 16]) {
      placeAnimeTreeWithCollider(ctx, sx, 0, z, (z + sx) % 24 === 0, 1.18, barkTex);
    }
  }

  // Mossy landscape garden boulders flanking the avenue with solid colliders
  buildBoulderRock(ctx, -19.5, 0, -14, 1.4, 0.75, rockTex);
  buildBoulderRock(ctx, 19.5, 0, -14, 1.35, 0.72, rockTex);
  buildBoulderRock(ctx, -19.5, 0, 30, 1.5, 0.8, rockTex);
  buildBoulderRock(ctx, 19.5, 0, 30, 1.45, 0.78, rockTex);

  // Ornamental lamps & benches (ALL benches registered with solid yaw-aware colliders!)
  for (let z = -38; z <= 38; z += 14) {
    buildCampusLamp(ctx, -9.8, z, 0, z === -10 || z === 18);
    buildCampusLamp(ctx, 9.8, z, 0, z === -10 || z === 18);
  }
  for (const z of [-10, 8, 28]) {
    ctx.group.add(buildBench(-11.4, z, Math.PI * 0.5, 0, ctx));
    ctx.group.add(buildBench(11.4, z, -Math.PI * 0.5, 0, ctx));
    ctx.seatSpots.push({ x: -11.4, y: 0.45, z, yaw: Math.PI * 0.5 });
    ctx.seatSpots.push({ x: 11.4, y: 0.45, z, yaw: -Math.PI * 0.5 });
  }

  // Distant monumental Academy silhouette & scenic mountains beyond the north boundary
  const silMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#d8d0c2', roughness: 0.68 });
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(36, 22, 12), silMat);
  mainBody.position.set(0, 11, -64);
  ctx.group.add(mainBody);
  const clockTower = new THREE.Mesh(new THREE.BoxGeometry(7, 34, 7), silMat);
  clockTower.position.set(0, 17, -64);
  ctx.group.add(clockTower);
  buildMountainPeak(ctx, -56, -2, -88, 32, 46, rockTex, true);
  buildMountainPeak(ctx, 58, -2, -84, 34, 52, rockTex, true);

  // Portals
  addPortalArch(ctx, 0, 0, -44, 0, 'Pátio Central', 'Praça Principal & Edifícios', 'patio_central', '#fbbf24');
  addPortalArch(ctx, 0, 0, 44, Math.PI, 'Cidade Nexus', 'Lojas, Estação & Distrito Urbano', 'cidade_nexus', '#f43f5e');
  addPortalArch(ctx, 21.5, 0, 4, -Math.PI * 0.5, 'Complexo Esportivo', 'Pista 400m & Quadras', 'complexo_esportivo', '#ef4444');

  // Standing & patrol waypoints (morning arrivals walking up avenue)
  for (let z = -30; z <= 32; z += 10) {
    ctx.standingSpots.push({ x: -5.5, y: 0, z, yaw: 0.3 });
    ctx.standingSpots.push({ x: 5.5, y: 0, z, yaw: -0.3 });
    ctx.patrolWaypoints.push(new THREE.Vector3(-4.5, 0, z), new THREE.Vector3(4.5, 0, z));
  }

  const entradaBounds = { minX: -22.5, maxX: 22.5, minZ: -46.5, maxZ: 46.5 };
  buildInvisibleMapBoundaryWalls(ctx, entradaBounds, 18);

  return {
    zoneId: 'entrada_principal',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 32),
    spawnYaw: Math.PI,
    bounds: entradaBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (_x, _y, z) => (z > 18 ? 'Avenida Externa · Portão Sul' : z > -22 ? 'Alameda Monumental Nexus' : 'Acesso ao Pátio Central'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: ctx.standingSpots,
    patrolWaypoints: ctx.patrolWaypoints,
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      for (const f of fountains) {
        if (f.waterMat.map) {
          f.waterMat.map.offset.x = t * 0.04;
          f.waterMat.map.offset.y = t * 0.03;
        }
        f.sprayMesh.scale.y = 0.88 + Math.sin(t * 4.2) * 0.14;
      }
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 2. PÁTIO CENTRAL DA ACADEMIA (~120m × 120m)
// ============================================================================
export function buildPatioCentralZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_patio_central');
  const stoneTex = makeStonePlazaTex(ctx, 26, 26, '#d6cfc2', '#978e7f');
  const stoneBump = makeStoneBumpTex(ctx, 26, 26);
  const grassTex = makeGrassTex(ctx, 16, 16, '#4c8e45');
  const facadeTex = makeWallPlasterTex(ctx, 6, 3, '#ebe4d8', '#cec4b2');
  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 2, 2);

  // Grand 120x120 stone plaza with bump relief
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(124, 124),
    new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneBump, bumpScale: 0.08, roughness: 0.58 }),
  );
  plaza.rotation.x = -Math.PI * 0.5;
  plaza.receiveShadow = true;
  ctx.group.add(plaza);

  // Four lush quadrant flower gardens framing the central square
  const gardenMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 });
  const borderMat = new THREE.MeshStandardMaterial({ color: '#e2d9c8', roughness: 0.55 });
  for (const sx of [-24, 24]) {
    for (const sz of [-24, 24]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(22, 0.22, 22), gardenMat);
      lawn.position.set(sx, 0.11, sz);
      lawn.receiveShadow = true;
      ctx.group.add(lawn);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(22.8, 0.3, 22.8), borderMat);
      trim.position.set(sx, 0.06, sz);
      ctx.group.add(trim);
    }
  }

  // Monumental central fountain (radius 6.2m)
  const fountain = buildMonumentalFountain(ctx, 0, 0, 6.2);

  // Heroic Golden Awakened Sculptures on north/south plazas
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.25, metalness: 0.85 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#e5e0d5', roughness: 0.52 });
  for (const sz of [-17, 17]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.6), marbleMat);
    ped.position.set(0, 0.75, sz);
    const stat = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), goldMat);
    stat.position.set(0, 2.8, sz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 8, 24), goldMat);
    ring.position.set(0, 2.8, sz);
    ctx.group.add(ped, stat, ring);
    ctx.colliders.push({ minX: -1.6, maxX: 1.6, minZ: sz - 1.6, maxZ: sz + 1.6 });
  }

  // Covered stone pergolas/arcades along east & west borders (columns have solid colliders!)
  for (const sx of [-42, 42]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.55, 36), marbleMat);
    roof.position.set(sx, 4.9, 0);
    roof.castShadow = true;
    ctx.group.add(roof);
    for (let z = -15; z <= 15; z += 6) {
      const colX = sx - Math.sign(sx) * 2.1;
      const col = buildClassicalColumn(4.8, 0.36);
      col.position.set(colX, 0, z);
      ctx.group.add(col);
      addBoxCollider(ctx, colX, z, 0.55, 0.55);
    }
  }

  // Iconic perimeter building facades giving the plaza monumental anime skyline
  const winMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.28,
    roughness: 0.2,
  });
  ctx.windowGlowMats.push(winMat);

  const addFacade = (x: number, z: number, w: number, h: number, d: number, tint: string) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: facadeTex, color: tint, roughness: 0.58 }),
    );
    body.position.set(x, h * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    ctx.group.add(body);
    // Illuminated window ribbons
    for (let fy = 3.2; fy < h - 2; fy += 4.2) {
      const wBand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 1.4, d + 0.14), winMat);
      wBand.position.set(x, fy, z);
      ctx.group.add(wBand);
    }
  };
  addFacade(0, -59, 44, 18, 6, '#e7e0d3'); // Edifício Acadêmico North
  addFacade(-59, -18, 6, 14, 24, '#dbe2ea'); // Dormitório Alfa West
  addFacade(-59, 20, 6, 14, 24, '#cbd5e1'); // Dormitório Ômega SW
  addFacade(59, -18, 6, 13, 24, '#e9dcc9'); // Refeitório East
  addFacade(59, 20, 6, 16, 24, '#d6c6b2'); // Biblioteca SE

  // Blooming Cherry Trees + emerald shade trees around the gardens
  const treePositions: [number, number, boolean][] = [
    [-24, -24, true], [-18, -30, true], [-30, -18, false],
    [24, -24, true], [18, -30, true], [30, -18, false],
    [-24, 24, true], [-18, 30, false], [-30, 18, true],
    [24, 24, true], [18, 30, true], [30, 18, false],
  ];
  for (const [tx, tz, isCherry] of treePositions) {
    placeAnimeTreeWithCollider(ctx, tx, 0.2, tz, isCherry, 1.32, barkTex);
  }
  // Decorative mossy garden rocks inside each quadrant garden (with solid colliders!)
  for (const [rx, rz] of [[-29, -29], [29, -29], [-29, 29], [29, 29]]) {
    buildBoulderRock(ctx, rx, 0.2, rz, 1.35, 0.72, rockTex);
  }

  // Drifting cherry blossom petals (InstancedMesh — single draw call!)
  const petalCount = 120;
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: '#fbcfe8', side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalSeeds = Array.from({ length: petalCount }, (_, i) => ({
    x: ((i * 37) % 90) - 45,
    y: 1.5 + ((i * 19) % 10),
    z: ((i * 53) % 90) - 45,
    sp: 0.4 + (i % 5) * 0.15,
    ph: i * 0.7,
  }));
  const dummy = new THREE.Object3D();
  ctx.group.add(petalInst);

  // Benches & Lamps around the central plaza (ALL 8 benches have solid yaw-aware colliders!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = Math.cos(a) * 11.2;
    const bz = Math.sin(a) * 11.2;
    ctx.group.add(buildBench(bx, bz, -a - Math.PI * 0.5, 0, ctx));
    ctx.seatSpots.push({ x: bx, y: 0.45, z: bz, yaw: -a - Math.PI * 0.5 });
    buildCampusLamp(ctx, Math.cos(a) * 15, Math.sin(a) * 15, 0, i % 2 === 0);
  }

  // 9 Monumental Portals connecting to all major campus areas!
  addPortalArch(ctx, 0, 0, -53, 0, 'Edifício Acadêmico', '3 Andares · 6 Salas & Terraço', 'edificio_academico', '#38bdf8');
  addPortalArch(ctx, 0, 0, 53, Math.PI, 'Entrada Principal', 'Portões & Avenida Nexus', 'entrada_principal', '#f59e0b');
  addPortalArch(ctx, -53, 0, -18, Math.PI * 0.5, 'Dormitório Alfa', 'Pedro L · Clark · Sala Coletiva', 'dormitorio_alfa', '#60a5fa');
  addPortalArch(ctx, -53, 0, 20, Math.PI * 0.5, 'Dormitório Ômega', 'William · Morkai & Kaiju', 'dormitorio_omega', '#a855f7');
  addPortalArch(ctx, 53, 0, -18, -Math.PI * 0.5, 'Refeitório Nexus', 'Refeições & Convivência', 'refeitorio', '#fb923c');
  addPortalArch(ctx, 53, 0, 20, -Math.PI * 0.5, 'Biblioteca Nexus', '3 Andares & Arquivos', 'biblioteca', '#d97706');
  addPortalArch(ctx, -34, 0, -53, 0, 'Coliseu Nexus', 'Arena & Torneios Oficiais', 'coliseu_nexus', '#f43f5e');
  addPortalArch(ctx, 34, 0, -53, 0, 'Centro de Treinamento', '9 Setores de Poderes', 'centro_treinamento', '#22d3ee');
  addPortalArch(ctx, 36, 0, 53, Math.PI, 'Jardim dos Despertos', 'Lago Ornamental & Carpas', 'jardim_despertos', '#ec4899');

  // Standing & patrol points
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 13 + (i % 3) * 9;
    ctx.standingSpots.push({ x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, yaw: -a });
    ctx.patrolWaypoints.push(new THREE.Vector3(Math.cos(a) * 20, 0, Math.sin(a) * 20));
  }

  const patioBounds = { minX: -56, maxX: 56, minZ: -56, maxZ: 56 };
  buildInvisibleMapBoundaryWalls(ctx, patioBounds, 20);

  return {
    zoneId: 'patio_central',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 28),
    spawnYaw: Math.PI,
    bounds: patioBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x, _y, z) => (Math.hypot(x, z) < 15 ? 'Praça da Fonte Central' : z < -30 ? 'Esplanada Acadêmica' : 'Pátio Central (120×120m)'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: ctx.standingSpots,
    patrolWaypoints: ctx.patrolWaypoints,
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t, _dt, _period, _playerPos, particleFactor) => {
      if (fountain.waterMat.map) {
        fountain.waterMat.map.offset.x = t * 0.04;
        fountain.waterMat.map.offset.y = t * 0.025;
      }
      fountain.sprayMesh.scale.y = 0.88 + Math.sin(t * 4) * 0.14;
      const activePetals = Math.max(20, Math.floor(petalCount * Math.min(1, particleFactor)));
      petalInst.count = activePetals;
      for (let i = 0; i < activePetals; i++) {
        const p = petalSeeds[i];
        const py = ((p.y - t * p.sp) % 10 + 10) % 10 + 0.4;
        dummy.position.set(p.x + Math.sin(t * 0.8 + p.ph) * 1.4, py, p.z + Math.cos(t * 0.6 + p.ph) * 1.2);
        dummy.rotation.set(t * 1.2 + p.ph, t * 0.9, p.ph);
        dummy.updateMatrix();
        petalInst.setMatrixAt(i, dummy.matrix);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 3. EDIFÍCIO ACADÊMICO (3 ANDARES · 6 SALAS DE AULA · ARMÁRIOS · LABS)
// ============================================================================
export function buildEdificioAcademicoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_edificio_academico');
  const floorTex = makeMarbleTileTex(ctx, 14, 12, '#ebe5da', '#bfb6a6');
  const woodTex = makeWoodFloorTex(ctx, 8, 8, '#a67449');
  const wallTex = makeWallPlasterTex(ctx, 10, 4, '#f3eee4', '#d8cfbe');

  const floorHeights = [0, 5.0, 10.0];
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#f3eee4', roughness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.55,
    roughness: 0.12,
  });
  ctx.windowGlowMats.push(glassMat);

  // Digital chalkboard shared live texture for classrooms
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = 512;
  cbCanvas.height = 256;
  const cbCtx = cbCanvas.getContext('2d')!;
  const cbTex = new THREE.CanvasTexture(cbCanvas);
  cbTex.colorSpace = THREE.SRGBColorSpace;
  ctx.textures.push(cbTex);
  const chalkboardCanvas = { canvas: cbCanvas, ctx: cbCtx, texture: cbTex, lastKey: '' };

  // Outer building shell (width 44, depth 36, height 15.5)
  const buildShellWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    ctx.group.add(m);
  };
  buildShellWall(44, 15.6, 0.5, 0, 7.8, -18);
  buildShellWall(44, 15.6, 0.5, 0, 7.8, 18);
  buildShellWall(0.5, 15.6, 36, -22, 7.8, 0);
  buildShellWall(0.5, 15.6, 36, 22, 7.8, 0);
  // Roof skylight ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(44, 36), wallMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = 15.3;
  ctx.group.add(ceiling);

  // 3 Floor Slabs (with open central stair well at x: -5..5, z: -16..-4 on upper floors)
  for (let fi = 0; fi < 3; fi++) {
    const fy = floorHeights[fi];
    if (fi === 0) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(44, 0.3, 36),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }),
      );
      slab.position.set(0, -0.15, 0);
      slab.receiveShadow = true;
      ctx.group.add(slab);
    } else {
      // Left wing slab (x: -22..-4.5), Right wing slab (x: 4.5..22), South bridge (x: -4.5..4.5, z: -4..18)
      const slabMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58 });
      const leftS = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.3, 36), slabMat);
      leftS.position.set(-13.25, fy - 0.15, 0);
      leftS.receiveShadow = true;
      const rightS = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.3, 36), slabMat);
      rightS.position.set(13.25, fy - 0.15, 0);
      rightS.receiveShadow = true;
      const southBridge = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 22), slabMat);
      southBridge.position.set(0, fy - 0.15, 7);
      southBridge.receiveShadow = true;
      const northLanding = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 4), slabMat);
      northLanding.position.set(0, fy - 0.15, -16);
      northLanding.receiveShadow = true;
      ctx.group.add(leftS, rightS, southBridge, northLanding);

      // Glass safety railings around stair atrium (with solid colliders on floors 2 & 3)
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 10), glassMat);
      railL.position.set(-4.5, fy + 0.5, -9);
      const railR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 10), glassMat);
      railR.position.set(4.5, fy + 0.5, -9);
      ctx.group.add(railL, railR);
      addBoxCollider(ctx, -4.5, -9, 0.25, 4.8, fy - 0.3, fy + 3.5);
      addBoxCollider(ctx, 4.5, -9, 0.25, 4.8, fy - 0.3, fy + 3.5);
    }

    // Ceiling lights per floor
    for (const lx of [-14, 0, 14]) {
      const pl = new THREE.PointLight('#fef3c7', 0.85, 24, 1.6);
      pl.position.set(lx, fy + 4.2, 0);
      ctx.group.add(pl);
      ctx.lampLights.push(pl);
    }
  }

  // Walkable 3D Staircases: Floor 1 -> Floor 2 (left ramp x=-2.2) & Floor 2 -> Floor 3 (right ramp x=+2.2)
  const stair12 = buildStaircaseRamp(ctx, -2.2, 3.6, -4.0, -14.0, 0, 5.0, 18, '#dcd6ca', '#d4af37');
  const stair23 = buildStaircaseRamp(ctx, 2.2, 3.6, -4.0, -14.0, 5.0, 10.0, 18, '#dcd6ca', '#d4af37');

  // Helper to build a complete anime Classroom (6 rooms: 2 per floor on East & West wings!)
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: '#c49059', roughness: 0.65 });
  const chairMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 });
  const buildClassroom = (fi: number, side: -1 | 1, roomCode: string, subjectTitle: string) => {
    const fy = floorHeights[fi];
    const cx = side * 14.5;
    const cz = -4.5;

    // Warm classroom wood floor
    const cFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(13.8, 16),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 }),
    );
    cFloor.rotation.x = -Math.PI * 0.5;
    cFloor.position.set(cx, fy + 0.02, cz);
    ctx.group.add(cFloor);

    // Partial corridor partition wall with wide open double-doorway so player walks right in!
    const wallX = side * 7.5;
    for (const segZ of [-10.5, 1.5]) {
      const pWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.7, 4.4), wallMat);
      pWall.position.set(wallX, fy + 2.35, segZ);
      ctx.group.add(pWall);
      ctx.colliders.push({
        minX: wallX - 0.3,
        maxX: wallX + 0.3,
        minZ: segZ - 2.3,
        maxZ: segZ + 2.3,
        minY: fy - 0.5,
        maxY: fy + 4.6,
      });
    }

    // Room plaque over open doorway
    addFloorLabelBox(ctx, wallX - side * 0.25, fy + 3.7, -4.5, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, roomCode, subjectTitle, '#38bdf8');

    // Digital Chalkboard on North classroom wall
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 2.4),
      new THREE.MeshBasicMaterial({ map: cbTex }),
    );
    board.position.set(cx, fy + 2.3, cz - 7.4);
    ctx.group.add(board);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.9), deskWoodMat);
    podium.position.set(cx, fy + 0.48, cz - 5.6);
    podium.castShadow = true;
    ctx.group.add(podium);
    addBoxCollider(ctx, cx, cz - 5.6, 1.15, 0.5, fy - 0.3, fy + 3.5);

    if (fi === 0 && side === -1) {
      ctx.standingSpots.push({ x: cx, y: fy, z: cz - 6.3, yaw: 0 });
    }

    // 3x3 Student Desks + Detailed 4-Legged Chairs (ALL with floor-scoped solid colliders!)
    for (let r = 0; r < 3; r++) {
      for (let c = -1; c <= 1; c++) {
        const dx = cx + c * 3.1;
        const dz = cz - 2.2 + r * 2.8;
        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 0.78), deskWoodMat);
        deskTop.position.set(dx, fy + 0.74, dz);
        deskTop.castShadow = true;
        ctx.group.add(deskTop);
        for (const lx of [-0.56, 0.56]) {
          for (const lz of [-0.32, 0.32]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), chairMat);
            leg.position.set(dx + lx, fy + 0.36, dz + lz);
            ctx.group.add(leg);
          }
        }
        addBoxCollider(ctx, dx, dz, 0.68, 0.42, fy - 0.3, fy + 3.5);
        buildChairWithCollider(ctx, dx, fy, dz + 0.75, Math.PI, '#9c683e', '#334155', fy - 0.3, fy + 3.5);
        ctx.seatSpots.push({ x: dx, y: fy + 0.42, z: dz + 0.72, yaw: Math.PI });
      }
    }

    // Attend class hotspot in every classroom!
    ctx.hotspots.push({
      id: `class_${roomCode}`,
      label: `Assistir Aula · ${roomCode}`,
      sublabel: subjectTitle,
      position: new THREE.Vector3(cx, fy, cz - 4.2),
      radius: 2.5,
      action: 'attend_class',
      accentHex: '#38bdf8',
    });
  };

  // All 6 Classrooms across 3 Floors
  buildClassroom(0, -1, 'SALA 1-A', 'Física de Campos & Poderes');
  buildClassroom(0, 1, 'SALA 1-B', 'Tática & Controle de Aura');
  buildClassroom(1, -1, 'SALA 2-A', 'Laboratório de Energia');
  buildClassroom(1, 1, 'SALA 2-B', 'História dos Despertos');
  buildClassroom(2, -1, 'SALA 3-A', 'Combate Estratégico Avançado');
  buildClassroom(2, 1, 'SALA 3-B', 'Seminário Elite Nível S');

  // Floor 1: Reception Desk + Iconic Anime Student Lockers along South Corridor
  const reception = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.15, 1.6), trimMat);
  reception.position.set(0, 0.58, 10.5);
  ctx.group.add(reception);
  const recTop = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.1, 1.8), goldMat);
  recTop.position.set(0, 1.18, 10.5);
  ctx.group.add(recTop);
  ctx.colliders.push({ minX: -3.5, maxX: 3.5, minZ: 9.5, maxZ: 11.5, minY: -0.5, maxY: 3.5 });

  // Student Lockers (blue-steel banks on Floor 1 East & West South corridors — with colliders!)
  const lockerMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.65 });
  for (const sx of [-15, 15]) {
    for (let i = 0; i < 6; i++) {
      const lk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.65), lockerMat);
      lk.position.set(sx - 2.5 + i * 1.02, 1.1, 16.8);
      ctx.group.add(lk);
    }
    addBoxCollider(ctx, sx, 16.8, 3.2, 0.5, -0.3, 3.5);
  }

  // Floor 2: Educational Science Lab table with holographic atom on South landing (with collider!)
  const labTable = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.0, 2.2), trimMat);
  labTable.position.set(0, 5.5, 10.5);
  const holoOrb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.65, 1),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true }),
  );
  holoOrb.position.set(0, 6.8, 10.5);
  ctx.group.add(labTable, holoOrb);
  addBoxCollider(ctx, 0, 10.5, 2.7, 1.2, 4.6, 8.8);
  ctx.hotspots.push({
    id: 'acad_lab_study',
    label: 'Estudar no Lab Educacional (2º Andar)',
    sublabel: '+Inteligência · Simulação de Campos',
    position: new THREE.Vector3(0, 5.0, 8.6),
    radius: 2.6,
    action: 'study_desk',
    focusStat: 'inteligencia',
    accentHex: '#22d3ee',
  });

  // Floor Signs
  addFloorLabelBox(ctx, 0, 3.6, -17.5, 0, '1º ANDAR · RECEPÇÃO & SALAS 1A/1B', 'Suba a escada esquerda para o 2º Andar', '#fbbf24');
  addFloorLabelBox(ctx, 0, 8.6, -17.5, 0, '2º ANDAR · LABS & SALAS 2A/2B', 'Suba a escada direita para o 3º Andar', '#38bdf8');
  addFloorLabelBox(ctx, 0, 13.6, -17.5, 0, '3º ANDAR · ELITE & ACESSO AO TERRAÇO', 'Diretoria · Salas 3A/3B · Terraço', '#a855f7');

  // Portals across floors
  addPortalArch(ctx, 0, 0, 16.8, Math.PI, 'Pátio Central', 'Sair para a Praça Principal', 'patio_central', '#fbbf24');
  addPortalArch(ctx, -20.8, 0, 11, Math.PI * 0.5, 'Enfermaria Nexus', 'Ala Médica & Recuperação', 'enfermaria', '#2dd4bf');
  addPortalArch(ctx, 20.8, 0, 11, -Math.PI * 0.5, 'Biblioteca Nexus', '3 Andares de Conhecimento', 'biblioteca', '#d97706');
  addPortalArch(ctx, 0, 10.0, 16.2, Math.PI, 'Terraço Panorâmico', 'Subir ao Topo da Academia', 'terraco_panoramico', '#fb7185');
  addPortalArch(ctx, 20.8, 10.0, 11, -Math.PI * 0.5, 'Diretoria & Professores', 'Missões & Administração', 'diretoria', '#eab308');

  // Standing spots on all 3 floors
  ctx.standingSpots.push(
    { x: -4.2, y: 0, z: 6.5, yaw: 0.4 },
    { x: 4.2, y: 0, z: 6.5, yaw: -0.4 },
    { x: -6.5, y: 5.0, z: 6.5, yaw: 0.2 },
    { x: 6.5, y: 5.0, z: 6.5, yaw: -0.2 },
    { x: -5.5, y: 10.0, z: 6.5, yaw: 0.1 },
    { x: 5.5, y: 10.0, z: 6.5, yaw: -0.1 },
  );

  const getFloorHeightAt = (x: number, z: number, currentY = 0): number => {
    // Check stairs 1->2
    if (currentY < 6.8) {
      const h12 = stair12(x, z);
      if (h12 !== null && Math.abs(h12 - currentY) < 2.8) return h12;
    }
    // Check stairs 2->3
    if (currentY > 2.5) {
      const h23 = stair23(x, z);
      if (h23 !== null && Math.abs(h23 - currentY) < 2.8) return h23;
    }
    // Snap to closest valid floor slab
    if (currentY >= 7.6) return 10.0;
    if (currentY >= 2.6) return 5.0;
    return 0;
  };

  const acadBounds = { minX: -21, maxX: 21, minZ: -17, maxZ: 17 };
  buildInvisibleMapBoundaryWalls(ctx, acadBounds, 16);

  return {
    zoneId: 'edificio_academico',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 13.5),
    spawnYaw: Math.PI,
    bounds: acadBounds,
    cameraClamp: { minX: -21.2, maxX: 21.2, minZ: -17.2, maxZ: 17.2, minY: 0.8, maxY: 14.6 },
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (_x, y) =>
      y >= 7.5 ? '3º Andar · Salas 3A/3B & Terraço' : y >= 2.5 ? '2º Andar · Labs & Salas 2A/2B' : '1º Andar · Recepção, Armários & Salas 1A/1B',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    professorSpot: { x: -14.5, y: 0, z: -10.2, yaw: 0 },
    standingSpots: ctx.standingSpots,
    patrolWaypoints: [
      new THREE.Vector3(-8, 0, 5),
      new THREE.Vector3(8, 0, 5),
      new THREE.Vector3(0, 0, 0),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    chalkboardCanvas,
    updateDynamic: (t) => {
      holoOrb.rotation.y = t * 0.9;
      holoOrb.rotation.x = t * 0.45;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 4. DORMITÓRIO ALFA (3 ANDARES · QUARTOS PEDRO L, CLARK KENNY & SALA COLETIVA)
// ============================================================================
export function buildDormitorioAlfaZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_dormitorio_alfa');
  const woodTex = makeWoodFloorTex(ctx, 10, 10, '#9c6b41');
  const carpetTex = makeStonePlazaTex(ctx, 8, 8, '#1e3a5f', '#172c48');
  const wallTex = makeWallPlasterTex(ctx, 8, 3, '#efe9df', '#d4c9b6');

  const floorHeights = [0, 4.6, 9.2];
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#efe9df', roughness: 0.68 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#4a2e1b', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.85 });

  // Outer shell (36w x 28d x 14h)
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    ctx.group.add(m);
    return m;
  };
  addBox(36, 14.2, 0.5, 0, 7.1, -14, wallMat);
  addBox(36, 14.2, 0.5, 0, 7.1, 14, wallMat);
  addBox(0.5, 14.2, 28, -18, 7.1, 0, wallMat);
  addBox(0.5, 14.2, 28, 18, 7.1, 0, wallMat);
  addBox(36, 0.3, 28, 0, 14.1, 0, wallMat);

  for (let fi = 0; fi < 3; fi++) {
    const fy = floorHeights[fi];
    const fMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 });
    if (fi === 0) {
      addBox(36, 0.3, 28, 0, -0.15, 0, fMat);
    } else {
      addBox(14, 0.3, 28, -11, fy - 0.15, 0, fMat);
      addBox(14, 0.3, 28, 11, fy - 0.15, 0, fMat);
      addBox(8.2, 0.3, 18, 0, fy - 0.15, 5, fMat);
      addBox(8.2, 0.3, 4, 0, fy - 0.15, -12, fMat);
    }
    const l = new THREE.PointLight('#fde68a', 0.9, 26, 1.5);
    l.position.set(0, fy + 3.8, 2);
    ctx.group.add(l);
    ctx.lampLights.push(l);
  }

  // Walkable stairs
  const stair12 = buildStaircaseRamp(ctx, -1.9, 3.2, -3.5, -11.5, 0, 4.6, 16, '#d6c8b4', '#d4af37');
  const stair23 = buildStaircaseRamp(ctx, 1.9, 3.2, -3.5, -11.5, 4.6, 9.2, 16, '#d6c8b4', '#d4af37');

  // FLOOR 1: Common Lounge (Sofas, Rug, Big TV, Arcade/Game Table)
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 7),
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.9 }),
  );
  rug.rotation.x = -Math.PI * 0.5;
  rug.position.set(-10, 0.02, 4);
  ctx.group.add(rug);

  const sofaMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.8 });
  addBox(4.4, 0.9, 1.4, -10, 0.45, 7.2, sofaMat);
  addBox(1.4, 0.9, 3.8, -14.2, 0.45, 4.0, sofaMat);
  addBox(2.2, 0.45, 1.2, -10, 0.23, 4.2, darkWood);
  addBoxCollider(ctx, -10, 7.2, 2.25, 0.75, -0.3, 3.4);
  addBoxCollider(ctx, -14.2, 4.0, 0.75, 1.95, -0.3, 3.4);
  addBoxCollider(ctx, -10, 4.2, 1.15, 0.65, -0.3, 3.4);
  ctx.seatSpots.push({ x: -10, y: 0.5, z: 7.0, yaw: Math.PI }, { x: -13.9, y: 0.5, z: 4.0, yaw: Math.PI * 0.5 });

  // Wall TV screen
  const tvScreen = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 2.0, 0.18),
    new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.45 }),
  );
  tvScreen.position.set(-10, 2.1, 0.3);
  ctx.group.add(tvScreen);

  // Game table on East lounge + chairs (with solid colliders!)
  addBox(3.4, 0.85, 1.9, 10.5, 0.43, 5.2, new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 }));
  addBoxCollider(ctx, 10.5, 5.2, 1.75, 1.0, -0.3, 3.4);
  buildChairWithCollider(ctx, 9.4, 0, 6.7, Math.PI, '#9a653c', '#334155', -0.3, 3.4);
  buildChairWithCollider(ctx, 11.6, 0, 6.7, Math.PI, '#9a653c', '#334155', -0.3, 3.4);

  // FLOOR 2 WEST: QUARTO DO PEDRO L (Physics books, training bag, LEVITATING MAGNETIC METAL SPHERES!)
  const y2 = floorHeights[1];
  addFloorLabelBox(ctx, -6.5, y2 + 3.4, 0, Math.PI * 0.5, 'QUARTO · PEDRO L', 'Física · Treino · Magnetismo', '#a855f7');
  // Bed
  addBox(2.3, 0.65, 3.6, -15.5, y2 + 0.33, -9.5, new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.85 }));
  addBox(2.1, 0.25, 0.8, -15.5, y2 + 0.72, -10.8, new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }));
  addBoxCollider(ctx, -15.5, -9.5, 1.2, 1.85, y2 - 0.3, y2 + 3.6);
  // Desk + chair + stacked physics books
  addBox(3.2, 0.85, 1.3, -15.6, y2 + 0.43, -2.5, darkWood);
  addBoxCollider(ctx, -15.6, -2.5, 1.65, 0.7, y2 - 0.3, y2 + 3.6);
  buildChairWithCollider(ctx, -15.2, y2, -1.3, Math.PI, '#6d4c33', '#334155', y2 - 0.3, y2 + 3.6);
  for (let b = 0; b < 4; b++) {
    addBox(0.55, 0.12, 0.42, -15.2 + b * 0.12, y2 + 0.92 + b * 0.12, -2.4, new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? '#1e3a8a' : '#7c3aed' }));
  }
  // Punching bag
  const bag = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 1.6, 10),
    new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.65 }),
  );
  bag.position.set(-10.5, y2 + 2.1, -9.5);
  ctx.group.add(bag);
  addBoxCollider(ctx, -10.5, -9.5, 0.45, 0.45, y2 - 0.3, y2 + 3.6);

  // Levitating magnetic metallic spheres & violet field rings!
  const pedroMagGroup = new THREE.Group();
  pedroMagGroup.position.set(-11.8, y2 + 1.85, -3.5);
  const metalMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.92, roughness: 0.15 });
  const magRingMat = new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.68, side: THREE.DoubleSide });
  const pedroOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), metalMat);
    pedroOrbs.push(orb);
    pedroMagGroup.add(orb);
  }
  const magRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.035, 8, 28), magRingMat);
  magRing.rotation.x = Math.PI * 0.45;
  pedroMagGroup.add(magRing);
  ctx.group.add(pedroMagGroup);

  ctx.hotspots.push({
    id: 'pedro_room_train',
    label: 'Estudar Física & Magnetismo (Quarto Pedro L)',
    sublabel: '+Inteligência · +Domínio de Poder',
    position: new THREE.Vector3(-12.5, y2, -3.5),
    radius: 2.6,
    action: 'study_desk',
    focusStat: 'dominioPoder',
    accentHex: '#a855f7',
  });

  // FLOOR 2 EAST: QUARTO DO CLARK KENNY (Trophies, Gym bench, Stylish clothes, GLASS SUNGLASSES SHOWCASE!)
  addFloorLabelBox(ctx, 6.5, y2 + 3.4, 0, -Math.PI * 0.5, 'QUARTO · CLARK KENNY', 'Troféus · Treino · Coleção de Óculos', '#f59e0b');
  addBox(2.4, 0.65, 3.6, 15.4, y2 + 0.33, -9.5, new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.8 }));
  addBoxCollider(ctx, 15.4, -9.5, 1.25, 1.85, y2 - 0.3, y2 + 3.6);
  // Golden Trophy Shelf
  addBox(3.4, 2.2, 0.6, 12.2, y2 + 1.1, -13.2, darkWood);
  addBoxCollider(ctx, 12.2, -13.2, 1.75, 0.45, y2 - 0.3, y2 + 3.6);
  for (let t = 0; t < 4; t++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.1, 0.52, 10), goldMat);
    cup.position.set(11.1 + t * 0.72, y2 + 2.45, -13.1);
    ctx.group.add(cup);
  }
  // Compact workout bench & barbell
  addBox(1.8, 0.5, 0.65, 11.2, y2 + 0.25, -4.5, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 }));
  addBoxCollider(ctx, 11.2, -4.5, 0.95, 0.45, y2 - 0.3, y2 + 3.6);
  const barbell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), metalMat);
  barbell.rotation.z = Math.PI * 0.5;
  barbell.position.set(11.2, y2 + 0.95, -4.5);
  ctx.group.add(barbell);

  // Illuminated Glass Showcase of Sunglasses!
  const glassCase = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.9, 0.9),
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.35, roughness: 0.08 }),
  );
  glassCase.position.set(15.6, y2 + 1.05, -2.5);
  ctx.group.add(glassCase);
  addBoxCollider(ctx, 15.6, -2.5, 1.15, 0.55, y2 - 0.3, y2 + 3.6);
  const shadesMat = new THREE.MeshStandardMaterial({ color: '#09090b', metalness: 0.9, roughness: 0.1 });
  for (let s = 0; s < 3; s++) {
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.06), shadesMat);
    const lensR = lensL.clone();
    lensL.position.set(15.5, y2 + 0.65 + s * 0.48, -2.65);
    lensR.position.set(15.5, y2 + 0.65 + s * 0.48, -2.35);
    ctx.group.add(lensL, lensR);
  }
  ctx.hotspots.push({
    id: 'clark_room_train',
    label: 'Treino Rápido no Quarto do Clark Kenny',
    sublabel: '+Força Física · Inspiração do Colosso',
    position: new THREE.Vector3(12.2, y2, -4.2),
    radius: 2.6,
    action: 'train_stat',
    focusStat: 'forcaFisica',
    accentHex: '#f59e0b',
  });

  // FLOOR 3: Protagonist / Student Suite (Sleep + Study with solid colliders)
  const y3 = floorHeights[2];
  addFloorLabelBox(ctx, 0, y3 + 3.4, -13.5, 0, '3º ANDAR · ALA DOS ESTUDANTES', 'Dormir até o Próximo Dia · Estudar', '#60a5fa');
  addBox(2.5, 0.65, 3.8, -13.5, y3 + 0.33, -7.5, new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.82 }));
  addBoxCollider(ctx, -13.5, -7.5, 1.3, 1.95, y3 - 0.3, y3 + 3.6);
  addBox(3.0, 0.85, 1.2, 13.5, y3 + 0.43, -7.5, darkWood);
  addBoxCollider(ctx, 13.5, -7.5, 1.55, 0.65, y3 - 0.3, y3 + 3.6);
  buildChairWithCollider(ctx, 13.5, y3, -6.4, Math.PI, '#9a653c', '#334155', y3 - 0.3, y3 + 3.6);

  ctx.hotspots.push(
    {
      id: 'alfa_sleep_bed',
      label: 'Dormir até Amanhã (07:00)',
      sublabel: 'Restaurar 100% da Energia · Avançar Dia',
      position: new THREE.Vector3(-12.5, y3, -6.0),
      radius: 2.8,
      action: 'sleep_next_day',
      accentHex: '#60a5fa',
    },
    {
      id: 'alfa_study_desk',
      label: 'Revisar Anotações na Escrivaninha',
      sublabel: '+Inteligência · +Conhecimento Geral',
      position: new THREE.Vector3(12.5, y3, -6.2),
      radius: 2.6,
      action: 'study_desk',
      focusStat: 'inteligencia',
      accentHex: '#38bdf8',
    },
  );

  // Portals
  addPortalArch(ctx, 0, 0, 13.0, Math.PI, 'Pátio Central', 'Sair do Dormitório Alfa', 'patio_central', '#fbbf24');
  addPortalArch(ctx, -16.8, 0, 9, Math.PI * 0.5, 'Dormitório Ômega', 'Passarela Residencial', 'dormitorio_omega', '#a855f7');
  addPortalArch(ctx, 16.8, 0, 9, -Math.PI * 0.5, 'Refeitório Nexus', 'Área de Alimentação', 'refeitorio', '#fb923c');

  ctx.standingSpots.push(
    { x: -7, y: 0, z: 4, yaw: 0.4 },
    { x: 7, y: 0, z: 4, yaw: -0.4 },
    { x: -10, y: y2, z: -2, yaw: 0.5 },
    { x: 10, y: y2, z: -2, yaw: -0.5 },
  );

  const getFloorHeightAt = (x: number, z: number, currentY = 0): number => {
    if (currentY < 6.4) {
      const h12 = stair12(x, z);
      if (h12 !== null && Math.abs(h12 - currentY) < 2.6) return h12;
    }
    if (currentY > 2.2) {
      const h23 = stair23(x, z);
      if (h23 !== null && Math.abs(h23 - currentY) < 2.6) return h23;
    }
    if (currentY >= 7.0) return 9.2;
    if (currentY >= 2.4) return 4.6;
    return 0;
  };

  const alfaBounds = { minX: -17, maxX: 17, minZ: -13.2, maxZ: 13.2 };
  buildInvisibleMapBoundaryWalls(ctx, alfaBounds, 15);

  return {
    zoneId: 'dormitorio_alfa',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 10.2),
    spawnYaw: Math.PI,
    bounds: alfaBounds,
    cameraClamp: { minX: -17.2, maxX: 17.2, minZ: -13.3, maxZ: 13.3, minY: 0.8, maxY: 13.4 },
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, y) =>
      y >= 7.0
        ? '3º Andar · Suítes Estudantis'
        : y >= 2.4
        ? x < -4
          ? '2º Andar · Quarto do Pedro L'
          : x > 4
          ? '2º Andar · Quarto do Clark Kenny'
          : '2º Andar · Hall Alfa'
        : '1º Andar · Sala Coletiva Alfa',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: ctx.standingSpots,
    patrolWaypoints: [new THREE.Vector3(-6, 0, 5), new THREE.Vector3(6, 0, 5)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      magRing.rotation.z = t * 1.4;
      for (let i = 0; i < pedroOrbs.length; i++) {
        const a = t * 1.6 + (i / pedroOrbs.length) * Math.PI * 2;
        pedroOrbs[i].position.set(Math.cos(a) * 1.05, Math.sin(t * 2.2 + i) * 0.28, Math.sin(a) * 1.05);
        pedroOrbs[i].rotation.set(t, t * 0.7, 0);
      }
      bag.rotation.z = Math.sin(t * 1.8) * 0.08;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 5. DORMITÓRIO ÔMEGA (3 ANDARES · WILLIAM DUARTE & MORKAI + ALA KAIJU)
// ============================================================================
export function buildDormitorioOmegaZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_dormitorio_omega');
  const floorTex = makeTechFloorTex(ctx, 10, 10, '#1e2235', '#7c3aed');
  const floorHeights = [0, 4.6, 9.2];

  const wallMat = new THREE.MeshStandardMaterial({ color: '#27293d', roughness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.68 });

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    ctx.group.add(m);
    return m;
  };
  addBox(36, 14.2, 0.5, 0, 7.1, -14, wallMat);
  addBox(36, 14.2, 0.5, 0, 7.1, 14, wallMat);
  addBox(0.5, 14.2, 28, -18, 7.1, 0, wallMat);
  addBox(0.5, 14.2, 28, 18, 7.1, 0, wallMat);
  addBox(36, 0.3, 28, 0, 14.1, 0, wallMat);

  for (let fi = 0; fi < 3; fi++) {
    const fy = floorHeights[fi];
    const fMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58 });
    if (fi === 0) {
      addBox(36, 0.3, 28, 0, -0.15, 0, fMat);
    } else {
      addBox(14, 0.3, 28, -11, fy - 0.15, 0, fMat);
      addBox(14, 0.3, 28, 11, fy - 0.15, 0, fMat);
      addBox(8.2, 0.3, 18, 0, fy - 0.15, 5, fMat);
      addBox(8.2, 0.3, 4, 0, fy - 0.15, -12, fMat);
    }
    const l = new THREE.PointLight('#c4b5fd', 0.85, 26, 1.5);
    l.position.set(0, fy + 3.8, 2);
    ctx.group.add(l);
    ctx.lampLights.push(l);
  }

  const stair12 = buildStaircaseRamp(ctx, -1.9, 3.2, -3.5, -11.5, 0, 4.6, 16, '#334155', '#a855f7');
  const stair23 = buildStaircaseRamp(ctx, 1.9, 3.2, -3.5, -11.5, 4.6, 9.2, 16, '#334155', '#a855f7');

  // Floor 1 Lounge (sofas + coffee table with solid colliders)
  const darkSofa = new THREE.MeshStandardMaterial({ color: '#3b0764', roughness: 0.78 });
  addBox(4.8, 0.9, 1.4, -10.5, 0.45, 5.5, darkSofa);
  addBox(4.8, 0.9, 1.4, 10.5, 0.45, 5.5, darkSofa);
  addBoxCollider(ctx, -10.5, 5.5, 2.45, 0.75, -0.3, 3.4);
  addBoxCollider(ctx, 10.5, 5.5, 2.45, 0.75, -0.3, 3.4);
  ctx.seatSpots.push({ x: -10.5, y: 0.5, z: 5.5, yaw: Math.PI }, { x: 10.5, y: 0.5, z: 5.5, yaw: Math.PI });

  // FLOOR 2 WEST: QUARTO DO WILLIAM DUARTE (Dark minimalist lighting, tall obsidian books, shadow orb)
  const y2 = floorHeights[1];
  addFloorLabelBox(ctx, -6.5, y2 + 3.4, 0, Math.PI * 0.5, 'QUARTO · WILLIAM DUARTE', 'Minimalismo · Sombras · Livros', '#7c3aed');
  const shelfTex = makeBookshelfTex(ctx);
  addBox(3.6, 3.2, 0.6, -13.5, y2 + 1.6, -13.3, new THREE.MeshStandardMaterial({ map: shelfTex, color: '#6b7280' }));
  addBoxCollider(ctx, -13.5, -13.3, 1.85, 0.4, y2 - 0.3, y2 + 3.6);
  addBox(2.2, 0.42, 3.4, -15.6, y2 + 0.21, -5.5, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 }));
  addBoxCollider(ctx, -15.6, -5.5, 1.15, 1.75, y2 - 0.3, y2 + 3.6);
  const willOrb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.45, 1),
    new THREE.MeshStandardMaterial({ color: '#1e1b4b', emissive: '#9333ea', emissiveIntensity: 0.9 }),
  );
  willOrb.position.set(-11.2, y2 + 1.6, -5.5);
  ctx.group.add(willOrb);

  // FLOOR 2 EAST: QUARTO REFORÇADO DO MORKAI + ALA ADAPTADA PARA SEU KAIJU!
  addFloorLabelBox(ctx, 6.5, y2 + 3.4, 0, -Math.PI * 0.5, 'ALA REFORÇADA · MORKAI & KAIJU', 'Contenção Estrutural & Companheiro', '#10b981');
  // Heavy reinforced steel ribs
  for (let z = -12; z <= -2; z += 3.2) {
    addBox(0.55, 4.4, 0.55, 17.2, y2 + 2.2, z, steelMat);
    addBoxCollider(ctx, 17.2, z, 0.4, 0.4, y2 - 0.3, y2 + 4.0);
  }
  // Giant cushioned Kaiju platform
  addBox(5.2, 0.45, 5.2, 13.4, y2 + 0.23, -8.5, new THREE.MeshStandardMaterial({ color: '#064e3b', roughness: 0.8 }));

  // Stylized Animated 3D Kaiju Companion resting in Morkai's reinforced bay!
  const kaijuGroup = new THREE.Group();
  kaijuGroup.position.set(13.4, y2 + 0.45, -8.5);
  const kScaleMat = new THREE.MeshStandardMaterial({ color: '#115e59', roughness: 0.55, flatShading: true });
  const kGlowMat = new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 0.95 });
  const kTorso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), kScaleMat);
  kTorso.position.y = 1.25;
  kTorso.scale.set(1.1, 0.9, 1.35);
  const kHead = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.3), kScaleMat);
  kHead.position.set(0, 2.2, 1.15);
  const kEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), kGlowMat);
  kEyeL.position.set(-0.36, 2.35, 1.78);
  const kEyeR = kEyeL.clone();
  kEyeR.position.x = 0.36;
  kaijuGroup.add(kTorso, kHead, kEyeL, kEyeR);
  // Glowing dorsal spines along Kaiju's back
  for (let s = 0; s < 4; s++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 5), kGlowMat);
    spine.position.set(0, 2.1 - s * 0.18, 0.2 - s * 0.55);
    spine.rotation.x = -0.45;
    kaijuGroup.add(spine);
  }
  ctx.group.add(kaijuGroup);
  ctx.colliders.push({ minX: 10.6, maxX: 16.2, minZ: -11.2, maxZ: -5.8, minY: y2 - 0.5, maxY: y2 + 4.4 });

  ctx.hotspots.push({
    id: 'morkai_kaiju_bond',
    label: 'Observar Kaiju de Morkai',
    sublabel: '+Domínio de Poder · Vínculo de Invocação',
    position: new THREE.Vector3(10.0, y2, -6.0),
    radius: 2.8,
    action: 'train_stat',
    focusStat: 'dominioPoder',
    accentHex: '#10b981',
  });

  // FLOOR 3: Rest & Sleep (with bed collider!)
  const y3 = floorHeights[2];
  addBox(2.5, 0.65, 3.8, -13.5, y3 + 0.33, -7.5, new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.8 }));
  addBoxCollider(ctx, -13.5, -7.5, 1.3, 1.95, y3 - 0.3, y3 + 3.6);
  ctx.hotspots.push({
    id: 'omega_sleep_bed',
    label: 'Descansar no Dormitório Ômega (07:00)',
    sublabel: 'Restaurar 100% da Energia · Novo Dia',
    position: new THREE.Vector3(-12.2, y3, -6.0),
    radius: 2.8,
    action: 'sleep_next_day',
    accentHex: '#a855f7',
  });

  // Portals
  addPortalArch(ctx, 0, 0, 13.0, Math.PI, 'Pátio Central', 'Sair do Dormitório Ômega', 'patio_central', '#fbbf24');
  addPortalArch(ctx, 16.8, 0, 9, -Math.PI * 0.5, 'Dormitório Alfa', 'Passarela Residencial', 'dormitorio_alfa', '#60a5fa');
  addPortalArch(ctx, -16.8, 0, 9, Math.PI * 0.5, 'Jardim dos Despertos', 'Lago & Caminho das Cerejeiras', 'jardim_despertos', '#ec4899');

  const getFloorHeightAt = (x: number, z: number, currentY = 0): number => {
    if (currentY < 6.4) {
      const h12 = stair12(x, z);
      if (h12 !== null && Math.abs(h12 - currentY) < 2.6) return h12;
    }
    if (currentY > 2.2) {
      const h23 = stair23(x, z);
      if (h23 !== null && Math.abs(h23 - currentY) < 2.6) return h23;
    }
    if (currentY >= 7.0) return 9.2;
    if (currentY >= 2.4) return 4.6;
    return 0;
  };

  const omegaBounds = { minX: -17, maxX: 17, minZ: -13.2, maxZ: 13.2 };
  buildInvisibleMapBoundaryWalls(ctx, omegaBounds, 15);

  return {
    zoneId: 'dormitorio_omega',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 10.2),
    spawnYaw: Math.PI,
    bounds: omegaBounds,
    cameraClamp: { minX: -17.2, maxX: 17.2, minZ: -13.3, maxZ: 13.3, minY: 0.8, maxY: 13.4 },
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, y) =>
      y >= 7.0
        ? '3º Andar · Suítes Ômega'
        : y >= 2.4
        ? x < -4
          ? '2º Andar · Quarto de William Duarte'
          : x > 4
          ? '2º Andar · Alojamento Morkai & Kaiju'
          : '2º Andar · Hall Ômega'
        : '1º Andar · Sala Noturna Ômega',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -6.5, y: 0, z: 3, yaw: 0.3 },
      { x: 6.5, y: 0, z: 3, yaw: -0.3 },
      { x: -10, y: y2, z: -3, yaw: 0.5 },
      { x: 9.5, y: y2, z: -4, yaw: -0.5 },
    ],
    patrolWaypoints: [new THREE.Vector3(-6, 0, 4), new THREE.Vector3(6, 0, 4)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      willOrb.position.y = y2 + 1.6 + Math.sin(t * 2.1) * 0.18;
      willOrb.rotation.y = t * 0.9;
      kaijuGroup.scale.y = 1 + Math.sin(t * 1.9) * 0.045;
      kHead.rotation.y = Math.sin(t * 0.9) * 0.22;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 6. REFEITÓRIO NEXUS (Sunlit Wood-Slat Atrium, Counters, Kitchen, Vending)
// ============================================================================
export function buildRefeitorioZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_refeitorio');
  const woodTex = makeWoodFloorTex(ctx, 12, 10, '#c79b6b');
  const tileTex = makeMarbleTileTex(ctx, 10, 10, '#f0eae0', '#ccc3b4');
  const wallTex = makeWallPlasterTex(ctx, 8, 2, '#f5f0e8', '#dfd5c3');
  const barkTex = makeBarkTex(ctx, 2, 3);

  // Sunlit floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.42 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  // Slatted warm-wood architectural ceiling ribs (faithful to the reference artwork!)
  const slatMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 });
  for (let z = -17; z <= 17; z += 2.2) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(46, 0.35, 1.3), slatMat);
    rib.position.set(0, 8.6, z);
    ctx.group.add(rib);
  }
  // Soaring sunlit glass window wall on West side looking out onto lush trees & panoramic PNG sky
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#bae6fd',
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.36,
    roughness: 0.1,
  });
  ctx.windowGlowMats.push(glassMat);
  const westGlass = new THREE.Mesh(new THREE.PlaneGeometry(36, 8.6), glassMat);
  westGlass.rotation.y = Math.PI * 0.5;
  westGlass.position.set(-22.8, 4.3, 0);
  ctx.group.add(westGlass);
  // Decorative trees right outside the tall windows
  for (let z = -12; z <= 12; z += 8) {
    const extTree = buildAnimeTree(z === 0, 1.38, barkTex);
    extTree.position.set(-28, 0, z);
    ctx.group.add(extTree);
  }

  // Solid walls North, South, East
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#f5f0e8', roughness: 0.68 });
  const nWall = new THREE.Mesh(new THREE.BoxGeometry(46, 9, 0.5), wallMat);
  nWall.position.set(0, 4.5, -18);
  const sWall = nWall.clone();
  sWall.position.z = 18;
  const eWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 36), wallMat);
  eWall.position.set(23, 4.5, 0);
  ctx.group.add(nWall, sWall, eWall);

  // Curved Serving Counter ("REFEITÓRIO NEXUS") + Open Kitchen on East Wing
  const counterMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#8c5a34', roughness: 0.52 });
  const marbleTop = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 18), counterMat);
  counter.position.set(14.5, 0.55, -2);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 18.2), marbleTop);
  cTop.position.set(14.5, 1.14, -2);
  ctx.group.add(counter, cTop);
  ctx.colliders.push({ minX: 13.0, maxX: 22.8, minZ: -11.5, maxZ: 7.5 });

  // Illuminated canopy over serving counter
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 18.5), slatMat);
  canopy.position.set(14.8, 3.8, -2);
  ctx.group.add(canopy);
  addFloorLabelBox(ctx, 13.0, 3.8, -2, -Math.PI * 0.5, 'REFEITÓRIO NEXUS', 'Refeições Energéticas · Cozinha Aberta', '#fb923c');

  // Glowing Vending Machines along North Wall (with solid colliders!)
  const vendColors = ['#0284c7', '#e11d48', '#16a34a'];
  vendColors.forEach((vc, i) => {
    const vx = -14 + i * 2.4;
    const vm = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.5, 1.0),
      new THREE.MeshStandardMaterial({ color: vc, roughness: 0.35, metalness: 0.45 }),
    );
    vm.position.set(vx, 1.25, -16.8);
    const vGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.3),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' }),
    );
    vGlass.position.set(vx, 1.55, -16.28);
    ctx.group.add(vm, vGlass);
    addBoxCollider(ctx, vx, -16.8, 0.82, 0.58);
  });

  // 8 Communal Dining Tables (composite 4-legged) & 32 Detailed Chairs (ALL with solid colliders!)
  const tableMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#be8855', roughness: 0.52 });
  const legMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.6 });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = -13 + col * 7.2;
      const tz = -6 + row * 9.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.12, 1.8), tableMat);
      top.position.set(tx, 0.78, tz);
      top.castShadow = true;
      top.receiveShadow = true;
      ctx.group.add(top);
      for (const lx of [-1.75, 1.75]) {
        for (const lz of [-0.72, 0.72]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.12), legMat);
          leg.position.set(tx + lx, 0.38, tz + lz);
          ctx.group.add(leg);
        }
      }
      ctx.colliders.push({ minX: tx - 2.08, maxX: tx + 2.08, minZ: tz - 0.96, maxZ: tz + 0.96 });
      for (const s of [-1, 1]) {
        for (const cxOff of [-1.1, 1.1]) {
          buildChairWithCollider(ctx, tx + cxOff, 0, tz + s * 1.35, s > 0 ? Math.PI : 0, '#a0693e', '#334155');
          ctx.seatSpots.push({ x: tx + cxOff, y: 0.45, z: tz + s * 1.32, yaw: s > 0 ? Math.PI : 0 });
        }
      }
    }
  }

  // Pendant warm dome lights
  for (const lx of [-10, 0, 10]) {
    const pl = new THREE.PointLight('#fef3c7', 0.9, 24, 1.5);
    pl.position.set(lx, 6.2, 0);
    ctx.group.add(pl);
    ctx.lampLights.push(pl);
  }

  // Interactive Meal & Vending Hotspots
  ctx.hotspots.push(
    {
      id: 'cafeteria_hot_meal',
      label: 'Almoço Completo dos Despertos',
      sublabel: '+45 Energia · Refeição Nutritiva (Grátis)',
      position: new THREE.Vector3(11.6, 0, -2),
      radius: 3.0,
      action: 'eat_meal',
      energyDelta: 45,
      accentHex: '#fb923c',
    },
    {
      id: 'cafeteria_vending',
      label: 'Máquina de Bebidas Energéticas',
      sublabel: '+25 Energia · Rápido',
      position: new THREE.Vector3(-11.6, 0, -14.8),
      radius: 2.6,
      action: 'eat_meal',
      energyDelta: 25,
      accentHex: '#38bdf8',
    },
  );

  // Portals
  addPortalArch(ctx, 0, 0, 16.8, Math.PI, 'Pátio Central', 'Voltar à Praça Principal', 'patio_central', '#fbbf24');
  addPortalArch(ctx, 16, 0, 16.8, Math.PI, 'Dormitório Alfa', 'Ala Residencial Leste', 'dormitorio_alfa', '#60a5fa');

  const refBounds = { minX: -21.5, maxX: 21.5, minZ: -17, maxZ: 17 };
  buildInvisibleMapBoundaryWalls(ctx, refBounds, 10);

  return {
    zoneId: 'refeitorio',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 13.5),
    spawnYaw: Math.PI,
    bounds: refBounds,
    cameraClamp: { minX: -21.8, maxX: 21.8, minZ: -17.2, maxZ: 17.2, minY: 0.9, maxY: 8.1 },
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x) => (x > 9 ? 'Balcão de Refeições & Cozinha' : 'Salão Principal do Refeitório'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: 10.5, y: 0, z: -5, yaw: -1.5 },
      { x: 10.5, y: 0, z: 2, yaw: -1.5 },
      { x: -3, y: 0, z: 10, yaw: 0.2 },
    ],
    patrolWaypoints: [new THREE.Vector3(-8, 0, 11), new THREE.Vector3(8, 0, 11), new THREE.Vector3(10, 0, -4)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 7. BIBLIOTECA NEXUS (3 ANDARES · LIVROS FLUTUANTES · 7 TEMAS + SEÇÃO RESTRITA)
// ============================================================================
export function buildBibliotecaZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_biblioteca');
  const woodTex = makeWoodFloorTex(ctx, 10, 10, '#6e4526');
  const shelfTex = makeBookshelfTex(ctx);
  const floorHeights = [0, 4.8, 9.6];

  const mahogany = new THREE.MeshStandardMaterial({ color: '#452414', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.82 });
  const shelfMat = new THREE.MeshStandardMaterial({ map: shelfTex, roughness: 0.72 });

  // Outer shell (40w x 34d x 15.5h)
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    ctx.group.add(m);
    return m;
  };
  addBox(40, 15.5, 0.6, 0, 7.75, -17, mahogany);
  addBox(40, 15.5, 0.6, 0, 7.75, 17, mahogany);
  addBox(0.6, 15.5, 34, -20, 7.75, 0, mahogany);
  addBox(0.6, 15.5, 34, 20, 7.75, 0, mahogany);
  addBox(40, 0.4, 34, 0, 15.4, 0, mahogany);

  // 3 Gallery Levels with grand open central skylight well!
  for (let fi = 0; fi < 3; fi++) {
    const fy = floorHeights[fi];
    const fMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.58 });
    if (fi === 0) {
      addBox(40, 0.3, 34, 0, -0.15, 0, fMat);
    } else {
      // Perimeter mezzanine balconies around central atrium
      addBox(12, 0.3, 34, -14, fy - 0.15, 0, fMat);
      addBox(12, 0.3, 34, 14, fy - 0.15, 0, fMat);
      addBox(16.4, 0.3, 10, 0, fy - 0.15, 12, fMat);
      addBox(16.4, 0.3, 9, 0, fy - 0.15, -12.5, fMat);
      // Golden balustrades (with solid atrium railing colliders on Levels 2 & 3!)
      addBox(0.18, 1.0, 15, -8, fy + 0.5, -0.5, goldMat);
      addBox(0.18, 1.0, 15, 8, fy + 0.5, -0.5, goldMat);
      addBoxCollider(ctx, -8, -0.5, 0.28, 7.5, fy - 0.3, fy + 3.6);
      addBoxCollider(ctx, 8, -0.5, 0.28, 7.5, fy - 0.3, fy + 3.6);
    }
    // Towering wall-lined bookshelves on every level (with solid colliders!)
    for (let z = -13; z <= 11; z += 4.8) {
      addBox(1.1, 4.2, 4.2, -19.1, fy + 2.1, z, shelfMat);
      addBox(1.1, 4.2, 4.2, 19.1, fy + 2.1, z, shelfMat);
      addBoxCollider(ctx, -19.1, z, 0.65, 2.15, fy - 0.3, fy + 4.2);
      addBoxCollider(ctx, 19.1, z, 0.65, 2.15, fy - 0.3, fy + 4.2);
    }
    const l = new THREE.PointLight('#fbbf24', 0.95, 28, 1.5);
    l.position.set(0, fy + 3.9, 0);
    ctx.group.add(l);
    ctx.lampLights.push(l);
  }

  // Walkable Grand Stairs connecting Level 1 -> 2 -> 3
  const stair12 = buildStaircaseRamp(ctx, -11.5, 3.2, 7.5, -2.5, 0, 4.8, 16, '#8b5a34', '#eab308');
  const stair23 = buildStaircaseRamp(ctx, 11.5, 3.2, 7.5, -2.5, 4.8, 9.6, 16, '#8b5a34', '#eab308');

  // Floating Illuminated Magical Books orbiting the central atrium!
  const floatingBooks: { mesh: THREE.Mesh; radius: number; yBase: number; speed: number; phase: number }[] = [];
  const bookColors = ['#b91c1c', '#1d4ed8', '#7e22ce', '#d97706', '#0f766e', '#be185d'];
  for (let i = 0; i < 14; i++) {
    const bm = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.14, 0.7),
      new THREE.MeshStandardMaterial({
        color: bookColors[i % bookColors.length],
        emissive: '#fbbf24',
        emissiveIntensity: 0.35,
      }),
    );
    ctx.group.add(bm);
    floatingBooks.push({
      mesh: bm,
      radius: 2.2 + (i % 4) * 1.15,
      yBase: 2.4 + (i % 6) * 1.9,
      speed: 0.4 + (i % 3) * 0.18,
      phase: (i / 14) * Math.PI * 2,
    });
  }

  // Study tables with emerald banker lamps + chairs on Level 1 (ALL with solid colliders!)
  const lampGreen = new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#34d399', emissiveIntensity: 0.7 });
  for (const sx of [-5.2, 5.2]) {
    addBox(3.4, 0.85, 1.6, sx, 0.43, -2, mahogany);
    addBoxCollider(ctx, sx, -2, 1.75, 0.85, -0.3, 3.4);
    const gl = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 8), lampGreen);
    gl.position.set(sx, 1.15, -2);
    ctx.group.add(gl);
    buildChairWithCollider(ctx, sx - 0.8, 0, -0.7, Math.PI, '#784828', '#3b2213', -0.3, 3.4);
    buildChairWithCollider(ctx, sx + 0.8, 0, -0.7, Math.PI, '#784828', '#3b2213', -0.3, 3.4);
    ctx.seatSpots.push({ x: sx, y: 0.45, z: -0.7, yaw: Math.PI });
  }

  // Interactive Shelves for ALL 7 Library Categories + Unlockable Restricted Section!
  const bookHotspots: { id: string; label: string; sub: string; pos: [number, number, number]; cat: string; restricted?: boolean }[] = [
    { id: 'lib_historia', label: 'Acervo: História do Mundo & Despertos', sub: 'Crônicas & Origens', pos: [-16.5, 0, -8], cat: 'historia_mundo' },
    { id: 'lib_class', label: 'Acervo: Classificação de Poderes (E–S)', sub: 'Sistema Oficial Nexus', pos: [16.5, 0, -8], cat: 'classificacao_poderes' },
    { id: 'lib_taticas', label: 'Acervo: Estratégias de Combate', sub: 'Análise Tática & Duelos', pos: [-16.5, 4.8, -9], cat: 'estrategias_combate' },
    { id: 'lib_fisica', label: 'Acervo: Física & Ciência Aplicada', sub: 'Notas do Pedro L', pos: [16.5, 4.8, -9], cat: 'fisica_ciencia' },
    { id: 'lib_biografias', label: 'Acervo: Biografias & Registro dos Campeões', sub: 'Lendas & Torneios', pos: [-16.5, 9.6, -9], cat: 'biografias' },
    { id: 'lib_restrita', label: 'Seção Restrita · Arquivos Confidenciais', sub: 'Protocolo Ômega & Subsolo', pos: [0, 9.6, -13.2], cat: 'secao_restrita', restricted: true },
  ];

  // Golden energy barrier marking the Restricted Section on 3rd floor
  const sealBarrier = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 3.6),
    new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
  );
  sealBarrier.position.set(0, 11.4, -14.8);
  ctx.group.add(sealBarrier);
  addFloorLabelBox(ctx, 0, 13.4, -16.4, 0, 'SEÇÃO RESTRITA · NÍVEL 3', 'Acesso por Progressão no Modo História', '#f43f5e');

  for (const bh of bookHotspots) {
    ctx.hotspots.push({
      id: bh.id,
      label: bh.label,
      sublabel: bh.sub,
      position: new THREE.Vector3(...bh.pos),
      radius: 2.9,
      action: 'open_library_books',
      bookCategory: bh.cat,
      restricted: bh.restricted,
      accentHex: bh.restricted ? '#f43f5e' : '#eab308',
    });
  }

  // Portals
  addPortalArch(ctx, 0, 0, 15.8, Math.PI, 'Pátio Central', 'Sair da Biblioteca Nexus', 'patio_central', '#fbbf24');
  addPortalArch(ctx, -18.5, 0, 12, Math.PI * 0.5, 'Edifício Acadêmico', 'Salas de Aula', 'edificio_academico', '#38bdf8');
  addPortalArch(ctx, 18.5, 0, 12, -Math.PI * 0.5, 'Laboratório de Poderes', 'Ala Científica', 'laboratorio_poderes', '#06b6d4');

  const getFloorHeightAt = (x: number, z: number, currentY = 0): number => {
    if (currentY < 6.8) {
      const h12 = stair12(x, z);
      if (h12 !== null && Math.abs(h12 - currentY) < 2.8) return h12;
    }
    if (currentY > 2.4) {
      const h23 = stair23(x, z);
      if (h23 !== null && Math.abs(h23 - currentY) < 2.8) return h23;
    }
    if (currentY >= 7.2) return 9.6;
    if (currentY >= 2.4) return 4.8;
    return 0;
  };

  const bibBounds = { minX: -18.8, maxX: 18.8, minZ: -16, maxZ: 16 };
  buildInvisibleMapBoundaryWalls(ctx, bibBounds, 16);

  return {
    zoneId: 'biblioteca',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 12.2),
    spawnYaw: Math.PI,
    bounds: bibBounds,
    cameraClamp: { minX: -19, maxX: 19, minZ: -16.2, maxZ: 16.2, minY: 0.9, maxY: 14.8 },
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (_x, y, z) =>
      y >= 7.2
        ? z < -9
          ? '3º Nível · Seção Restrita'
          : '3º Nível · Biografias & Campeões'
        : y >= 2.4
        ? '2º Nível · Táticas & Ciência'
        : '1º Nível · Acervo Geral & Mesas',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -12, y: 0, z: -5, yaw: 0.4 },
      { x: 12, y: 0, z: -5, yaw: -0.4 },
      { x: -13, y: 4.8, z: -5, yaw: 0.4 },
      { x: 13, y: 4.8, z: -5, yaw: -0.4 },
    ],
    patrolWaypoints: [new THREE.Vector3(-5, 0, 6), new THREE.Vector3(5, 0, 6)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      for (const b of floatingBooks) {
        const a = t * b.speed + b.phase;
        b.mesh.position.set(Math.cos(a) * b.radius, b.yBase + Math.sin(t * 1.4 + b.phase) * 0.4, Math.sin(a) * b.radius);
        b.mesh.rotation.set(Math.sin(t + b.phase) * 0.2, -a, Math.cos(t + b.phase) * 0.15);
      }
      (sealBarrier.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(t * 2.8) * 0.08;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}
