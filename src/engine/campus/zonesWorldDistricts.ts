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
  buildInvisibleMapBoundaryWalls,
  buildMonumentalFountain,
  buildMountainPeak,
  createZoneCtx,
  disposeGroupHierarchy,
  makeAsphaltRoadTex,
  makeAthleticsTrackTex,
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
  makeWaterCausticsTex,
  makeWoodFloorTex,
  placeAnimeTreeWithCollider,
} from './campusTexturesAndProps';
import { NexusCityTraffic } from '../world/nexusCityTraffic';
import { NexusCityCivilians } from '../world/nexusCityCivilians';

function addBannerSign(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  yaw: number,
  title: string,
  sub: string,
  accent: string,
): void {
  const tex = makeSignTex(ctx, title, sub, '#0b1020', accent, '#fef3c7');
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 1.0),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  ctx.group.add(m);
}

// ============================================================================
// 15. DIRETORIA & SALA DOS PROFESSORES (Mahogany Suite, Archives, Trophies)
// ============================================================================
export function buildDiretoriaZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_diretoria');
  const woodTex = makeWoodFloorTex(ctx, 10, 8, '#7a4b2a');
  const shelfTex = makeBookshelfTex(ctx);
  const crestTex = makeCrestTex(ctx);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 26),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  const dirWallTex = makeWallPlasterTex(ctx, 8, 2, '#f0e7da', '#c8b89f');
  const wallMat = new THREE.MeshStandardMaterial({ map: dirWallTex, color: '#f0e7da', roughness: 0.65 });
  const mahogany = new THREE.MeshStandardMaterial({ color: '#451f10', roughness: 0.52 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 });

  // Walls + Warm Coffered Ceiling
  const nW = new THREE.Mesh(new THREE.BoxGeometry(34, 6.8, 0.5), wallMat);
  nW.position.set(0, 3.4, -13);
  const sW = nW.clone();
  sW.position.z = 13;
  const wW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.8, 26), wallMat);
  wW.position.set(-17, 3.4, 0);
  const eW = wW.clone();
  eW.position.x = 17;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(34, 26), mahogany);
  ceil.rotation.x = Math.PI * 0.5;
  ceil.position.y = 6.8;
  ctx.group.add(nW, sW, wW, eW, ceil);

  // Director's Executive Desk, Executive Chair & Academy Crest (with solid colliders!)
  const dirDesk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.0, 1.8), mahogany);
  dirDesk.position.set(0, 0.5, -8.5);
  const dirChair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 1.0), new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.6 }));
  dirChair.position.set(0, 0.8, -10.5);
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: crestTex }));
  crest.position.set(0, 3.8, -12.6);
  ctx.group.add(dirDesk, dirChair, crest);
  ctx.colliders.push({ minX: -2.6, maxX: 2.6, minZ: -9.6, maxZ: -7.4 });
  addBoxCollider(ctx, 0, -10.5, 0.65, 0.6);

  // Faculty Meeting Table (West) + 4 Executive Chairs (ALL with solid colliders!)
  const meetTable = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 2.6), mahogany);
  meetTable.position.set(-9.5, 0.45, 0);
  meetTable.castShadow = true;
  ctx.group.add(meetTable);
  ctx.colliders.push({ minX: -12.8, maxX: -6.2, minZ: -1.5, maxZ: 1.5 });
  for (const cx of [-11.2, -7.8]) {
    buildChairWithCollider(ctx, cx, 0, -1.9, 0, '#582914', '#1e293b');
    buildChairWithCollider(ctx, cx, 0, 1.9, Math.PI, '#582914', '#1e293b');
    ctx.seatSpots.push({ x: cx, y: 0.45, z: -1.9, yaw: 0 }, { x: cx, y: 0.45, z: 1.9, yaw: Math.PI });
  }

  // Archives & Championship Trophies on East wall (ALL with solid colliders!)
  for (let z = -8; z <= 6; z += 4.5) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.6, 3.4), new THREE.MeshStandardMaterial({ map: shelfTex }));
    cab.position.set(16.1, 1.8, z);
    ctx.group.add(cab);
    addBoxCollider(ctx, 16.1, z, 0.65, 1.78);
  }
  for (let t = 0; t < 4; t++) {
    const tz = -7 + t * 2.2;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.12, 0.65, 10), goldMat);
    cup.position.set(11.5, 1.35, tz);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.9), mahogany);
    ped.position.set(11.5, 0.5, tz);
    ctx.group.add(cup, ped);
    addBoxCollider(ctx, 11.5, tz, 0.55, 0.55);
  }

  for (const lx of [-8, 0, 8]) {
    const pl = new THREE.PointLight('#fde68a', 0.95, 22, 1.5);
    pl.position.set(lx, 5.8, -2);
    ctx.group.add(pl);
    ctx.lampLights.push(pl);
  }

  ctx.hotspots.push({
    id: 'director_briefing',
    label: 'Falar com a Diretoria · Missões Oficiais',
    sublabel: 'Abrir Painel de Missões, Torneios & Promoção de Rank',
    position: new THREE.Vector3(0, 0, -5.8),
    radius: 3.2,
    action: 'director_mission',
    accentHex: '#eab308',
  });

  addPortalArch(ctx, 0, 0, 11.8, Math.PI, 'Edifício Acadêmico', 'Voltar ao 3º Andar', 'edificio_academico', '#38bdf8');
  addPortalArch(ctx, -15.8, 0, 8, Math.PI * 0.5, 'Pátio Central', 'Elevador para a Praça', 'patio_central', '#fbbf24');

  const dirBounds = { minX: -16, maxX: 16, minZ: -12, maxZ: 12 };
  buildInvisibleMapBoundaryWalls(ctx, dirBounds, 9);

  return {
    zoneId: 'diretoria',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 8.6),
    spawnYaw: Math.PI,
    bounds: dirBounds,
    cameraClamp: { minX: -16.2, maxX: 16.2, minZ: -12.2, maxZ: 12.2, minY: 0.9, maxY: 6.2 },
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: () => 'Diretoria & Sala dos Professores',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -6.5, y: 0, z: 3, yaw: 0.3 },
      { x: 6.5, y: 0, z: -2, yaw: -0.5 },
    ],
    patrolWaypoints: [new THREE.Vector3(-4, 0, 4), new THREE.Vector3(4, 0, 4)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 16. COMPLEXO AQUÁTICO (Glass-Roofed Olympic Natatorium · Animated Pool)
// ============================================================================
export function buildComplexoAquaticoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_complexo_aquatico');
  const deckTex = makeMarbleTileTex(ctx, 14, 12, '#e6edf4', '#c5d0dc');
  const deckBump = makeStoneBumpTex(ctx, 14, 12);
  const waterTex = makeWaterCausticsTex(ctx, 8, 5, '#0284c7');
  const barkTex = makeBarkTex(ctx, 2, 3);

  // Poolside tiled deck with bump relief
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 42),
    new THREE.MeshStandardMaterial({ map: deckTex, bumpMap: deckBump, bumpScale: 0.05, roughness: 0.32 }),
  );
  deck.rotation.x = -Math.PI * 0.5;
  deck.receiveShadow = true;
  ctx.group.add(deck);

  // Crystal-blue animated Olympic 8-lane pool (34m × 18m)
  const poolMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#38bdf8',
    roughness: 0.1,
    metalness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), poolMat);
  poolWater.rotation.x = -Math.PI * 0.5;
  poolWater.position.set(0, 0.08, -2);
  ctx.group.add(poolWater);
  ctx.waterMeshes.push(poolWater);

  // Floating Olympic lane dividers & diving starting blocks
  const laneColors = ['#ef4444', '#fbbf24', '#f8fafc'];
  for (let i = 0; i < 7; i++) {
    const lz = -9.8 + i * 2.25;
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 33.4, 6),
      new THREE.MeshStandardMaterial({ color: laneColors[i % 3], roughness: 0.4 }),
    );
    rope.rotation.z = Math.PI * 0.5;
    rope.position.set(0, 0.14, lz);
    ctx.group.add(rope);
  }
  const blockMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
  for (let i = 0; i < 6; i++) {
    const bz = -8.5 + i * 2.6;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 0.9), blockMat);
    block.position.set(-17.8, 0.36, bz);
    ctx.group.add(block);
    addBoxCollider(ctx, -17.8, bz, 0.52, 0.52);
  }

  // Soaring Arched Steel & Glass Conservatory Roof (matching reference artwork!)
  const archSteel = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.3 });
  const roofGlass = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  ctx.windowGlowMats.push(roofGlass);
  for (let x = -24; x <= 24; x += 8) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(20, 0.32, 6, 20, Math.PI), archSteel);
    arch.rotation.y = Math.PI * 0.5;
    arch.position.set(x, 0, 0);
    ctx.group.add(arch);
  }
  const glassCanopy = new THREE.Mesh(new THREE.CylinderGeometry(20.2, 20.2, 54, 16, 1, true, 0, Math.PI), roofGlass);
  glassCanopy.rotation.z = Math.PI * 0.5;
  ctx.group.add(glassCanopy);

  // Bleachers on North side (with solid collider!) + poolside benches + lush tropical planters outside glass
  const bleacherMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.65 });
  for (let r = 0; r < 3; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 1.3), bleacherMat);
    step.position.set(0, 0.4 + r * 0.65, -14.5 - r * 1.4);
    ctx.group.add(step);
  }
  addBoxCollider(ctx, 0, -15.8, 17.2, 2.2);
  ctx.group.add(buildBench(-12, 12.2, 0, 0, ctx), buildBench(12, 12.2, 0, 0, ctx));
  ctx.seatSpots.push({ x: -12, y: 0.45, z: 12.2, yaw: 0 }, { x: 12, y: 0.45, z: 12.2, yaw: 0 });
  for (let x = -22; x <= 22; x += 11) {
    const tree = buildAnimeTree(false, 1.25, barkTex);
    tree.position.set(x, 0, -25);
    ctx.group.add(tree);
  }

  // Keep player out of deep pool basin while allowing full poolside exploration
  ctx.colliders.push({ minX: -16.8, maxX: 16.8, minZ: -10.8, maxZ: 6.8 });

  ctx.hotspots.push({
    id: 'aquatic_swim_drill',
    label: 'Treino de Natação Olímpica & Fôlego',
    sublabel: '+Resistência · +Velocidade · +Energia Refrescada',
    position: new THREE.Vector3(-19.5, 0, -2),
    radius: 3.4,
    action: 'train_stat',
    focusStat: 'resistencia',
    accentHex: '#0ea5e9',
  });

  addPortalArch(ctx, 0, 0, 18.8, Math.PI, 'Complexo Esportivo', 'Pista 400m & Quadras', 'complexo_esportivo', '#ef4444');
  addPortalArch(ctx, -24.5, 0, 10, Math.PI * 0.5, 'Academia de Musculação', 'Pesos & Condicionamento', 'academia_musculacao', '#f97316');
  addPortalArch(ctx, 24.5, 0, 10, -Math.PI * 0.5, 'Pátio Central', 'Retornar à Praça', 'patio_central', '#fbbf24');

  const aquaBounds = { minX: -25.5, maxX: 25.5, minZ: -17, maxZ: 19.5 };
  buildInvisibleMapBoundaryWalls(ctx, aquaBounds, 16);

  return {
    zoneId: 'complexo_aquatico',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 14.5),
    spawnYaw: Math.PI,
    bounds: aquaBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: () => 'Complexo Aquático · Piscina Olímpica',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -19, y: 0, z: 4, yaw: 1.5 },
      { x: 19, y: 0, z: -2, yaw: -1.5 },
      { x: 0, y: 0, z: 10, yaw: Math.PI },
    ],
    patrolWaypoints: [
      new THREE.Vector3(-20, 0, 9),
      new THREE.Vector3(20, 0, 9),
      new THREE.Vector3(20, 0, -11),
      new THREE.Vector3(-20, 0, -11),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      if (poolMat.map) {
        poolMat.map.offset.x = t * 0.035;
        poolMat.map.offset.y = Math.sin(t * 0.6) * 0.06;
      }
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 17. COMPLEXO ESPORTIVO (400m OVAL TRACK, GREEN FIELD, COURTS, OBSTACLES)
// ============================================================================
export function buildComplexoEsportivoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_complexo_esportivo');
  const grassTex = makeGrassTex(ctx, 24, 18, '#3f8a42');
  const trackTex = makeAthleticsTrackTex(ctx, 10, 4);
  const barkTex = makeBarkTex(ctx, 2, 3);

  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 104),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }),
  );
  terrain.rotation.x = -Math.PI * 0.5;
  terrain.receiveShadow = true;
  ctx.group.add(terrain);

  // Full 400m Terracotta-Red Oval Running Track + White Lane Rings
  const trackMat = new THREE.MeshStandardMaterial({ map: trackTex, color: '#c44b37', roughness: 0.74 });
  const laneWhite = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const trackOuter = new THREE.Mesh(new THREE.RingGeometry(28, 36.5, 48), trackMat);
  trackOuter.rotation.x = -Math.PI * 0.5;
  trackOuter.scale.set(1.45, 0.85, 1);
  trackOuter.position.y = 0.04;
  ctx.group.add(trackOuter);
  for (const r of [28.3, 31.0, 33.8, 36.3]) {
    const line = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.14, 48), laneWhite);
    line.rotation.x = -Math.PI * 0.5;
    line.scale.set(1.45, 0.85, 1);
    line.position.y = 0.06;
    ctx.group.add(line);
  }

  // Central Sports Field Markings & Goals (with post colliders!)
  const fieldBorder = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), new THREE.MeshStandardMaterial({ map: grassTex, color: '#398842', roughness: 0.85 }));
  fieldBorder.rotation.x = -Math.PI * 0.5;
  fieldBorder.position.y = 0.05;
  ctx.group.add(fieldBorder);
  const goalMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.4, roughness: 0.3 });
  for (const sx of [-21, 21]) {
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 8), goalMat);
    postL.position.set(sx, 1.5, -3.5);
    const postR = postL.clone();
    postR.position.z = 3.5;
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.2, 8), goalMat);
    cross.rotation.x = Math.PI * 0.5;
    cross.position.set(sx, 3.0, 0);
    ctx.group.add(postL, postR, cross);
    addBoxCollider(ctx, sx, -3.5, 0.35, 0.35);
    addBoxCollider(ctx, sx, 3.5, 0.35, 0.35);
  }

  // Obstacle Agility Circuit on North Lawn (solid hurdle colliders!)
  const hurdMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const hx = -14 + i * 7;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, 2.8), hurdMat);
    h.position.set(hx, 0.5, -39);
    ctx.group.add(h);
    addBoxCollider(ctx, hx, -39, 0.35, 1.45);
  }

  // Stadium Bleachers (solid collider!) & Tall Night Floodlights & Sideline Benches & Perimeter Trees
  const standMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 });
  for (let r = 0; r < 4; r++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(52, 0.8, 1.5), standMat);
    b.position.set(0, 0.4 + r * 0.8, 37.5 + r * 1.6);
    ctx.group.add(b);
  }
  addBoxCollider(ctx, 0, 39.9, 26.2, 3.2);
  for (const [lx, lz] of [[-46, -34], [46, -34], [-46, 34], [46, 34]]) {
    buildCampusLamp(ctx, lx, lz, 0, true, 12.5, '#38bdf8');
    addBoxCollider(ctx, lx, lz, 0.55, 0.55);
  }
  for (const bx of [-16, -6, 6, 16]) {
    ctx.group.add(buildBench(bx, 34.2, Math.PI, 0, ctx));
    ctx.seatSpots.push({ x: bx, y: 0.45, z: 34.2, yaw: Math.PI });
  }
  for (const [tx, tz] of [[-54, -36], [-54, 34], [54, -36], [54, 34]]) {
    placeAnimeTreeWithCollider(ctx, tx, 0, tz, false, 1.45, barkTex);
  }

  // Oval jogging waypoints so NPC students actively run laps!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.patrolWaypoints.push(new THREE.Vector3(Math.cos(a) * 46, 0, Math.sin(a) * 27));
    ctx.standingSpots.push({ x: Math.cos(a) * 42, y: 0, z: Math.sin(a) * 24, yaw: -a });
  }

  ctx.hotspots.push(
    {
      id: 'sport_track_sprint',
      label: 'Competição de Velocidade (Pista 400m)',
      sublabel: '+Velocidade · +Agilidade · +XP',
      position: new THREE.Vector3(0, 0, 26.5),
      radius: 3.8,
      action: 'train_stat',
      focusStat: 'velocidade',
      accentHex: '#ef4444',
    },
    {
      id: 'sport_obstacle_circuit',
      label: 'Circuito de Obstáculos & Agilidade',
      sublabel: '+Agilidade · +Resistência',
      position: new THREE.Vector3(0, 0, -35),
      radius: 3.6,
      action: 'train_stat',
      focusStat: 'agilidade',
      accentHex: '#f59e0b',
    },
  );

  addPortalArch(ctx, -58, 0, 0, Math.PI * 0.5, 'Entrada Principal', 'Avenida Monumental', 'entrada_principal', '#f59e0b');
  addPortalArch(ctx, 58, 0, 0, -Math.PI * 0.5, 'Floresta de Treinamento', 'Trilha Externa (600×600m)', 'floresta_treinamento', '#16a34a');
  addPortalArch(ctx, -26, 0, -44, 0, 'Complexo Aquático', 'Piscina Olímpica', 'complexo_aquatico', '#0ea5e9');
  addPortalArch(ctx, 26, 0, -44, 0, 'Coliseu Nexus', 'Arena & Torneios', 'coliseu_nexus', '#f43f5e');

  const sportBounds = { minX: -62, maxX: 62, minZ: -47, maxZ: 45 };
  buildInvisibleMapBoundaryWalls(ctx, sportBounds, 20);

  return {
    zoneId: 'complexo_esportivo',
    group: ctx.group,
    spawnPos: new THREE.Vector3(-48, 0, 0),
    spawnYaw: Math.PI * 0.5,
    bounds: sportBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x, _y, z) => (Math.abs(x) < 22 && Math.abs(z) < 12 ? 'Campo Central Esportivo' : 'Pista de Corrida 400m · Complexo Esportivo'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: ctx.standingSpots,
    patrolWaypoints: ctx.patrolWaypoints,
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 18. FLORESTA DE TREINAMENTO (~600m × 600m · 4 SETORES COM STREAMING LOD!)
// ============================================================================
export function buildFlorestaTreinamentoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_floresta_treinamento');
  const forestGrass = makeGrassTex(ctx, 48, 48, '#2d6230');
  const waterTex = makeWaterCausticsTex(ctx, 12, 4, '#0369a1');
  const woodTex = makeWoodFloorTex(ctx, 6, 3, '#7c4e29');
  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 3, 3, '#64707d', '#365314');

  // Massive 600 × 600m wilderness floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(620, 620),
    new THREE.MeshStandardMaterial({ map: forestGrass, roughness: 0.94 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  // Dirt trail linking all 4 progressive danger sectors
  const trailMat = new THREE.MeshStandardMaterial({ color: '#785a3c', roughness: 0.92 });
  const mainTrail = new THREE.Mesh(new THREE.PlaneGeometry(10, 460), trailMat);
  mainTrail.rotation.x = -Math.PI * 0.5;
  mainTrail.position.set(0, 0.04, 20);
  ctx.group.add(mainTrail);

  // 4 Streamed Sector Groups (toggled by player distance vs graphics preset forestRadius for Android FPS!)
  const sector1Group = new THREE.Group(); // Orla & Acampamento (Nível E–D) center (0, 0, 175)
  const sector2Group = new THREE.Group(); // Rio, Ponte & Cachoeira (Nível C–B) center (-85, 0, 15)
  const sector3Group = new THREE.Group(); // Ruínas Antigas & Montanhas (Nível B–A) center (120, 0, -60)
  const sector4Group = new THREE.Group(); // Caverna Cristalina Profunda (Nível A–S) center (-120, 0, -175)
  ctx.group.add(sector1Group, sector2Group, sector3Group, sector4Group);

  const sectorDefs = [
    { group: sector1Group, center: new THREE.Vector3(0, 0, 175) },
    { group: sector2Group, center: new THREE.Vector3(-85, 0, 15) },
    { group: sector3Group, center: new THREE.Vector3(120, 0, -60) },
    { group: sector4Group, center: new THREE.Vector3(-120, 0, -175) },
  ];

  // SECTOR 1 — Orla & Acampamento (Nível E–D) — ALL tents, campfire, benches, trees & boulders have solid colliders!
  const tentMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.78 });
  for (const sx of [-16, 16]) {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.8, 4), tentMat);
    tent.position.set(sx, 1.9, 195);
    tent.rotation.y = Math.PI * 0.25;
    tent.castShadow = true;
    sector1Group.add(tent);
    addBoxCollider(ctx, sx, 195, 3.3, 3.3);
  }
  const campfire = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 1.5, 6),
    new THREE.MeshBasicMaterial({ color: '#fb923c' }),
  );
  campfire.position.set(0, 0.75, 192);
  sector1Group.add(campfire);
  addBoxCollider(ctx, 0, 192, 1.2, 1.2);
  // Camp benches around campfire
  sector1Group.add(buildBench(-5.5, 192, Math.PI * 0.5, 0, ctx), buildBench(5.5, 192, -Math.PI * 0.5, 0, ctx));
  ctx.seatSpots.push({ x: -5.5, y: 0.45, z: 192, yaw: Math.PI * 0.5 }, { x: 5.5, y: 0.45, z: 192, yaw: -Math.PI * 0.5 });

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 34 + (i % 4) * 18;
    const tx = Math.cos(a) * r;
    const tz = 175 + Math.sin(a) * r;
    // Keep main central trail clear
    if (Math.abs(tx) < 7.5) continue;
    placeAnimeTreeWithCollider(ctx, tx, 0, tz, i % 5 === 0, 1.5 + (i % 3) * 0.35, barkTex, sector1Group);
  }
  for (const [rx, rz] of [[-22, 182], [22, 182], [-26, 208], [26, 208]]) {
    buildBoulderRock(ctx, rx, 0, rz, 2.2, 0.85, rockTex, sector1Group);
  }
  addBannerSign(ctx, 0, 4.2, 212, Math.PI, 'SETOR 1 · ACAMPAMENTO DA ORLA', 'Perigo E–D · Área Segura de Partida', '#22c55e');

  // SECTOR 2 — Rio, Ponte de Madeira & Cachoeira (Nível C–B) — solid colliders on cliff, river shores, rocks & trees!
  const riverMat = new THREE.MeshStandardMaterial({ map: waterTex, color: '#38bdf8', roughness: 0.14, transparent: true, opacity: 0.88 });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(240, 22), riverMat);
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(-70, 0.08, 15);
  sector2Group.add(river);
  ctx.waterMeshes.push(river);
  // Keep player on the wooden river bridge (x = -5.6..5.6) instead of walking across the river!
  ctx.colliders.push(
    { minX: -195, maxX: -5.8, minZ: 4.5, maxZ: 25.5 },
    { minX: 5.8, maxX: 52, minZ: 4.5, maxZ: 25.5 },
  );
  // Walkable wooden river bridge at x = 0, z = 15
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 26), new THREE.MeshStandardMaterial({ map: woodTex }));
  bridgeDeck.position.set(0, 0.55, 15);
  bridgeDeck.receiveShadow = true;
  sector2Group.add(bridgeDeck);
  // Waterfall cliff mountain west of bridge (multi-ridge textured mountain with collider!)
  buildMountainPeak(ctx, -158, 0, 15, 24, 38, rockTex, false, sector2Group);
  const wFall = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
  wFall.rotation.y = Math.PI * 0.5;
  wFall.position.set(-138, 9, 15);
  sector2Group.add(wFall);
  for (let i = 0; i < 20; i++) {
    const tx = -160 + (i % 5) * 45;
    const tz = i % 2 === 0 ? -16 : 46;
    if (Math.abs(tx) < 8) continue;
    placeAnimeTreeWithCollider(ctx, tx, 0, tz, false, 1.7 + (i % 3) * 0.4, barkTex, sector2Group);
  }
  for (const [rx, rz] of [[-24, 34], [24, 34], [-42, -6], [-95, 38]]) {
    buildBoulderRock(ctx, rx, 0, rz, 2.6, 0.85, rockTex, sector2Group);
  }
  addBannerSign(ctx, 0, 4.2, 34, Math.PI, 'SETOR 2 · RIO & CACHOEIRA', 'Perigo C–B · Treino de Sobrevivência', '#38bdf8');

  // SECTOR 3 — Ruínas Antigas & Montanhas (Nível B–A) — solid colliders on pillars, mountains, altar & rocks!
  const ruinMat = new THREE.MeshStandardMaterial({ map: rockTex, color: '#9ca3af', roughness: 0.85, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = 120 + Math.cos(a) * 18;
    const pz = -60 + Math.sin(a) * 18;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 7 + (i % 3) * 3, 7), ruinMat);
    pillar.position.set(px, 4.5, pz);
    pillar.castShadow = true;
    sector3Group.add(pillar);
    addBoxCollider(ctx, px, pz, 1.45, 1.45);
  }
  // Towering textured mountain peaks flanking ruins (ALL with solid base colliders!)
  for (let m = 0; m < 4; m++) {
    buildMountainPeak(ctx, 195 + (m % 2) * 32, 0, -135 + m * 58, 28 + m * 5, 48 + m * 9, rockTex, true, sector3Group);
  }
  for (const [rx, rz] of [[92, -45], [148, -75], [105, -92]]) {
    buildBoulderRock(ctx, rx, 0, rz, 3.0, 0.9, rockTex, sector3Group);
  }
  const runeAltar = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.4, 0),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.85 }),
  );
  runeAltar.position.set(120, 3.2, -60);
  sector3Group.add(runeAltar);
  addBoxCollider(ctx, 120, -60, 2.5, 2.5);

  // SECTOR 4 — Caverna Cristalina Profunda (Nível A–S · Perigo Máximo!) — solid colliders on arch pillars, crystals & peaks!
  const cliffMat = new THREE.MeshStandardMaterial({ map: rockTex, color: '#5b6472', roughness: 0.9, flatShading: true });
  const cavernArch = new THREE.Mesh(new THREE.TorusGeometry(18, 6.5, 6, 12, Math.PI), cliffMat);
  cavernArch.position.set(-120, 0, -175);
  sector4Group.add(cavernArch);
  // Colliders for the left & right feet of the cavern rock arch (keeping the entrance tunnel open!)
  addBoxCollider(ctx, -138, -175, 6.0, 6.0);
  addBoxCollider(ctx, -102, -175, 6.0, 6.0);
  buildMountainPeak(ctx, -185, 0, -210, 34, 62, rockTex, true, sector4Group);
  buildMountainPeak(ctx, -60, 0, -225, 30, 54, rockTex, true, sector4Group);

  const crystalMat = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.95, flatShading: true });
  for (let c = 0; c < 10; c++) {
    const a = (c / 10) * Math.PI * 2;
    const cx = -120 + Math.cos(a) * 24;
    const cz = -175 + Math.sin(a) * 24;
    const cr = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.5 + (c % 3) * 2, 5), crystalMat);
    cr.position.set(cx, 2.8, cz);
    cr.rotation.z = (c % 2 === 0 ? 1 : -1) * 0.22;
    sector4Group.add(cr);
    addBoxCollider(ctx, cx, cz, 1.5, 1.5);
  }

  // Roaming 3D Forest Energy Beasts (patrolling Sectors 3 & 4!)
  const beasts: { mesh: THREE.Group; cx: number; cz: number; r: number; speed: number }[] = [];
  const beastConfigs = [
    { cx: 120, cz: -60, r: 24, speed: 0.55, color: '#f97316', parent: sector3Group },
    { cx: -120, cz: -175, r: 22, speed: 0.72, color: '#a855f7', parent: sector4Group },
    { cx: -75, cz: -55, r: 18, speed: 0.48, color: '#22d3ee', parent: sector2Group },
  ];
  for (const bc of beastConfigs) {
    const bg = new THREE.Group();
    const bm = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, flatShading: true });
    const glow = new THREE.MeshStandardMaterial({ color: bc.color, emissive: bc.color, emissiveIntensity: 0.95 });
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), bm);
    body.position.y = 1.8;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.3), glow);
    eye.position.set(0, 2.1, 1.45);
    bg.add(body, eye);
    bc.parent.add(bg);
    beasts.push({ mesh: bg, cx: bc.cx, cz: bc.cz, r: bc.r, speed: bc.speed });
  }

  // Hotspots across the 600x600m Forest
  ctx.hotspots.push(
    {
      id: 'forest_camp_rest',
      label: 'Descansar na Fogueira do Acampamento',
      sublabel: '+35 Energia · Ponto Seguro (Setor 1)',
      position: new THREE.Vector3(0, 0, 188),
      radius: 4.0,
      action: 'meditate_garden',
      energyDelta: 35,
      accentHex: '#fb923c',
    },
    {
      id: 'forest_ruins_train',
      label: 'Altar das Ruínas Antigas (Setor 3)',
      sublabel: '+Domínio de Poder · Desafio Nível B–A',
      position: new THREE.Vector3(120, 0, -52),
      radius: 4.5,
      action: 'train_stat',
      focusStat: 'dominioPoder',
      accentHex: '#f59e0b',
    },
    {
      id: 'forest_cavern_boss',
      label: 'Desafio da Caverna Cristalina (Setor 4)',
      sublabel: 'Combate de Sobrevivência Nível A–S',
      position: new THREE.Vector3(-120, 0, -162),
      radius: 5.0,
      action: 'start_arena_duel',
      accentHex: '#a855f7',
    },
  );

  // Portals at Forest Trailhead (South Edge)
  addPortalArch(ctx, 0, 0, 255, Math.PI, 'Jardim dos Despertos', 'Retornar à Academia', 'jardim_despertos', '#ec4899');
  addPortalArch(ctx, -28, 0, 255, Math.PI, 'Complexo Esportivo', 'Acesso à Pista 400m', 'complexo_esportivo', '#ef4444');

  const getFloorHeightAt = (x: number, z: number): number => {
    if (Math.abs(x) <= 5.6 && z >= 2 && z <= 28) return 0.78;
    return 0;
  };

  const forestBounds = { minX: -285, maxX: 285, minZ: -285, maxZ: 270 };
  buildInvisibleMapBoundaryWalls(ctx, forestBounds, 32);

  return {
    zoneId: 'floresta_treinamento',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 236),
    spawnYaw: Math.PI,
    bounds: forestBounds,
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, _y, z) =>
      z > 90
        ? 'Floresta · Setor 1: Acampamento (Nível E–D)'
        : z > -25
        ? 'Floresta · Setor 2: Rio & Cachoeira (Nível C–B)'
        : x > 10
        ? 'Floresta · Setor 3: Ruínas & Montanhas (Nível B–A)'
        : 'Floresta · Setor 4: Caverna Cristalina (Nível A–S)',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -10, y: 0, z: 196, yaw: 0.4 },
      { x: 10, y: 0, z: 196, yaw: -0.4 },
    ],
    patrolWaypoints: [new THREE.Vector3(-14, 0, 180), new THREE.Vector3(14, 0, 180)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t, _dt, _period, playerPos, _particleFactor, forestRadius) => {
      // Dynamic Android LOD Sector Streaming!
      const effectiveRadius = Math.max(120, forestRadius);
      for (const sd of sectorDefs) {
        sd.group.visible = playerPos.distanceTo(sd.center) < effectiveRadius + 135;
      }
      if (riverMat.map) {
        riverMat.map.offset.x = t * 0.08;
      }
      campfire.scale.y = 0.85 + Math.sin(t * 9) * 0.2;
      runeAltar.rotation.y = t * 0.9;
      for (const b of beasts) {
        const a = t * b.speed;
        b.mesh.position.set(b.cx + Math.cos(a) * b.r, Math.sin(t * 2.5) * 0.25, b.cz + Math.sin(a) * b.r);
        b.mesh.rotation.y = -a;
      }
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 19. SUBSOLO SECRETO (Instalações Subterrâneas · Câmaras · Arquivos Ômega)
// ============================================================================
export function buildSubsoloSecretoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_subsolo_secreto');
  const wetConcrete = makeTechFloorTex(ctx, 12, 16, '#0b1019', '#ef4444');

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 52),
    new THREE.MeshStandardMaterial({ map: wetConcrete, roughness: 0.16, metalness: 0.55 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#18202c', roughness: 0.78 });
  const rustPipe = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.45 });
  const addW = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    ctx.group.add(m);
  };
  addW(34, 7.2, 0.6, 0, 3.6, -26);
  addW(34, 7.2, 0.6, 0, 3.6, 26);
  addW(0.6, 7.2, 52, -17, 3.6, 0);
  addW(0.6, 7.2, 52, 17, 3.6, 0);
  addW(34, 0.4, 52, 0, 7.2, 0);

  // Overhead Industrial Pipes & Structural Ribs
  for (let z = -22; z <= 22; z += 6) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(33.5, 0.45, 0.55), rustPipe);
    rib.position.set(0, 6.7, z);
    ctx.group.add(rib);
  }

  // Glowing Bio-Containment Vats lining the subterranean chamber
  const vatCores: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const sx = i < 3 ? -11.5 : 11.5;
    const sz = -14 + (i % 3) * 11;
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, 5.2, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: '#4ade80', transparent: true, opacity: 0.28 }),
    );
    tube.position.set(sx, 2.8, sz);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.9, 0),
      new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.95 }),
    );
    core.position.set(sx, 2.8, sz);
    vatCores.push(core);
    ctx.group.add(tube, core);
    ctx.colliders.push({ minX: sx - 2.0, maxX: sx + 2.0, minZ: sz - 2.0, maxZ: sz + 2.0 });
  }

  // Flickering Red/Amber Emergency Beacons
  const emergencyLights: THREE.PointLight[] = [];
  for (const lz of [-18, 0, 18]) {
    const pl = new THREE.PointLight('#ef4444', 1.2, 24, 1.6);
    pl.position.set(0, 6.1, lz);
    ctx.group.add(pl);
    emergencyLights.push(pl);
  }

  // Confidential Research Console at the North Blast Door (with solid collider!)
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 1.6), rustPipe);
  consoleBox.position.set(0, 0.7, -21);
  ctx.group.add(consoleBox);
  addBoxCollider(ctx, 0, -21, 2.3, 0.9);
  addBannerSign(ctx, 0, 4.2, -25.2, 0, 'PROJETO ÔMEGA · SUBSOLO SECRETO', 'Arquivos Confidenciais da Fundação Nexus', '#ef4444');

  ctx.hotspots.push({
    id: 'secret_omega_files',
    label: 'Acessar Terminal Confidencial (Projeto Ômega)',
    sublabel: '+Conhecimento Científico · +Reputação · Revelação Secreta',
    position: new THREE.Vector3(0, 0, -18.5),
    radius: 3.4,
    action: 'inspect_secret',
    focusStat: 'inteligencia',
    accentHex: '#ef4444',
  });

  addPortalArch(ctx, 0, 0, 24.4, Math.PI, 'Laboratório de Poderes', 'Subir pelo Elevador Restrito', 'laboratorio_poderes', '#06b6d4');

  const subBounds = { minX: -15.8, maxX: 15.8, minZ: -24.5, maxZ: 24.8 };
  buildInvisibleMapBoundaryWalls(ctx, subBounds, 9);

  return {
    zoneId: 'subsolo_secreto',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 20.5),
    spawnYaw: Math.PI,
    bounds: subBounds,
    cameraClamp: { minX: -16, maxX: 16, minZ: -24.8, maxZ: 25, minY: 0.9, maxY: 6.4 },
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: () => 'Subsolo Secreto · Instalações Abandonadas',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [{ x: -5, y: 0, z: -8, yaw: 0.4 }],
    patrolWaypoints: [new THREE.Vector3(-4, 0, 6), new THREE.Vector3(4, 0, -6)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      vatCores.forEach((c, i) => {
        c.rotation.y = t * 0.8 + i;
        c.position.y = 2.8 + Math.sin(t * 1.5 + i) * 0.35;
      });
      emergencyLights.forEach((l, i) => {
        l.intensity = 0.85 + Math.sin(t * 4.5 + i * 2) * 0.45;
      });
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 20. CIDADE NEXUS 2.0 (5 Distritos · Trânsito Vivo · Civis · Orla Costeira)
// ============================================================================
export function buildCidadeNexusZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_cidade_nexus');
  const roadTex = makeAsphaltRoadTex(ctx, 16, 16);
  const plazaTex = makeStonePlazaTex(ctx, 14, 14, '#dcd5c7', '#a69e8e');
  const plazaBump = makeStoneBumpTex(ctx, 14, 14);
  const grassTex = makeGrassTex(ctx, 16, 16, '#4d9148');
  const cityWallTex = makeWallPlasterTex(ctx, 4, 3, '#f3efe6', '#d6cec0');
  const woodTex = makeWoodFloorTex(ctx, 14, 4, '#9a683a');
  const waterTex = makeWaterCausticsTex(ctx, 16, 6, '#0284c7');
  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 2, 2);

  // Base Urban Ground (250m x 240m covering all 5 interconnected districts)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(250, 240),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.78 }),
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.set(0, 0, 10);
  ground.receiveShadow = true;
  ctx.group.add(ground);

  // Dedicated Asphalt Avenue Roadways aligned exactly with NexusCityTraffic lanes!
  const asphaltMat = new THREE.MeshStandardMaterial({ color: '#2b323d', roughness: 0.85 });
  const laneMarkMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const yellowDashMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const addRoad = (x: number, z: number, w: number, d: number, isEW: boolean) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asphaltMat);
    r.rotation.x = -Math.PI * 0.5;
    r.position.set(x, 0.025, z);
    r.receiveShadow = true;
    ctx.group.add(r);
    const centerLine = new THREE.Mesh(
      new THREE.PlaneGeometry(isEW ? w - 6 : 0.2, isEW ? 0.2 : d - 6),
      yellowDashMat,
    );
    centerLine.rotation.x = -Math.PI * 0.5;
    centerLine.position.set(x, 0.032, z);
    ctx.group.add(centerLine);
  };
  addRoad(0, -24, 224, 9.6, true); // East-West Commercial Avenue
  addRoad(0, 52, 224, 9.6, true);  // East-West Coastal/Leisure Boulevard
  addRoad(-23, -10, 9.2, 170, false); // West North-South Boulevard
  addRoad(23, -10, 9.2, 170, false);  // East North-South Boulevard

  // Zebra Crosswalks at key intersections & pedestrian routes
  const addCrosswalk = (cx: number, cz: number, horizontal: boolean) => {
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(horizontal ? 0.55 : 2.8, horizontal ? 2.8 : 0.55),
        laneMarkMat,
      );
      stripe.rotation.x = -Math.PI * 0.5;
      stripe.position.set(horizontal ? cx + i * 1.15 : cx, 0.038, horizontal ? cz : cz + i * 1.15);
      ctx.group.add(stripe);
    }
  };
  addCrosswalk(0, -24, true);
  addCrosswalk(0, 52, true);
  addCrosswalk(-23, 0, false);
  addCrosswalk(23, 0, false);
  addCrosswalk(-23, 38, false);
  addCrosswalk(23, 38, false);

  // Android LOD Sector Groups (toggled cleanly by distance to playerPos!)
  const sectorComercial = new THREE.Group();
  const sectorResidencial = new THREE.Group();
  const sectorLazer = new THREE.Group();
  const sectorCosteiro = new THREE.Group();
  const sectorEsportivo = new THREE.Group();
  ctx.group.add(sectorComercial, sectorResidencial, sectorLazer, sectorCosteiro, sectorEsportivo);

  const sectorCenters = [
    { group: sectorComercial, center: new THREE.Vector3(0, 0, 8), radius: 115 },
    { group: sectorResidencial, center: new THREE.Vector3(-82, 0, -4), radius: 98 },
    { group: sectorLazer, center: new THREE.Vector3(72, 0, 22), radius: 98 },
    { group: sectorCosteiro, center: new THREE.Vector3(0, 0, 92), radius: 112 },
    { group: sectorEsportivo, center: new THREE.Vector3(76, 0, -56), radius: 98 },
  ];

  const winGlow = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.36 });
  ctx.windowGlowMats.push(winGlow);
  const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.38 });

  // Helper to place rich urban buildings with solid colliders & storefront signs
  const addCityBuilding = (
    parent: THREE.Group,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    title?: string,
    sub?: string,
    accent = '#38bdf8',
    signYaw = 0,
    signSide: 'n' | 's' | 'e' | 'w' = 's',
  ) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: cityWallTex, color, roughness: 0.62 }),
    );
    body.position.set(x, h * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    parent.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 }),
    );
    roof.position.set(x, h + 0.22, z);
    parent.add(roof);

    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, Math.min(2.8, h * 0.32), d * 0.74), winGlow);
    win.position.set(x, Math.min(2.4, h * 0.35), z);
    parent.add(win);

    ctx.colliders.push({
      minX: x - w * 0.5 - 0.45,
      maxX: x + w * 0.5 + 0.45,
      minZ: z - d * 0.5 - 0.45,
      maxZ: z + d * 0.5 + 0.45,
    });

    if (title && sub) {
      let sx = x;
      let sz = z;
      if (signSide === 'e') sx = x + w * 0.5 + 0.25;
      else if (signSide === 'w') sx = x - w * 0.5 - 0.25;
      else if (signSide === 'n') sz = z - d * 0.5 - 0.25;
      else sz = z + d * 0.5 + 0.25;
      const tex = makeSignTex(ctx, title, sub, '#0b1020', accent, '#fef3c7');
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(5.2, Math.max(3.6, w * 0.55)), 1.05),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      );
      m.position.set(sx, Math.min(5.2, h - 1.2), sz);
      m.rotation.y = signYaw;
      parent.add(m);
    }
  };

  // Helper to place urban street props (bus stops, trash bins, bike racks, vending machines)
  const addBusStop = (parent: THREE.Group, x: number, z: number, yaw: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.5), metalMat);
    roof.position.y = 2.45;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.2, 0.12),
      new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.48 }),
    );
    back.position.set(0, 1.2, -0.62);
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 6), metalMat);
    pL.position.set(-1.75, 1.22, -0.62);
    const pR = pL.clone();
    pR.position.x = 1.75;
    g.add(roof, back, pL, pR);
    parent.add(g);
    addBoxCollider(ctx, x, z, 1.9, 0.8);
  };

  const addUrbanBinAndPlanter = (parent: THREE.Group, x: number, z: number) => {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.72, 8),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.65 }),
    );
    bin.position.set(x, 0.36, z);
    parent.add(bin);
    addBoxCollider(ctx, x, z, 0.32, 0.32);
  };

  // ==========================================================================
  // 1) SETOR CENTRAL & CENTRO COMERCIAL (Praça, Lojas, Cafeteria, Shopping, Farmácia, Mercado)
  // ==========================================================================
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 62),
    new THREE.MeshStandardMaterial({ map: plazaTex, bumpMap: plazaBump, bumpScale: 0.06, roughness: 0.56 }),
  );
  plaza.rotation.x = -Math.PI * 0.5;
  plaza.position.set(0, 0.035, 14);
  plaza.receiveShadow = true;
  sectorComercial.add(plaza);
  const fountain = buildMonumentalFountain(ctx, 0, 12, 4.4);

  // Elevated Monorail Beam & Gliding Futuristic Train across North Commercial Edge
  const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.5 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(220, 0.9, 2.2), railMat);
  beam.position.set(0, 8.8, -36);
  sectorComercial.add(beam);
  for (let x = -96; x <= 96; x += 32) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.8, 1.4), railMat);
    pier.position.set(x, 4.4, -36);
    sectorComercial.add(pier);
    addBoxCollider(ctx, x, -36, 0.82, 0.82);
  }
  const trainGroup = new THREE.Group();
  const trainBody = new THREE.Mesh(
    new THREE.BoxGeometry(20, 2.4, 2.6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.25 }),
  );
  const trainStripe = new THREE.Mesh(
    new THREE.BoxGeometry(20.1, 0.45, 2.68),
    new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.6 }),
  );
  trainGroup.add(trainBody, trainStripe);
  trainGroup.position.set(0, 10.4, -36);
  sectorComercial.add(trainGroup);

  // Commercial Buildings flanking the Central Plaza (West & East sides cleanly outside traffic lanes!)
  addCityBuilding(sectorComercial, -42, -10, 18, 13, 14, '#f5e6d3', 'CAFETERIA AURORA & RAMEN', 'Restaurantes & Bebidas', '#fb923c', Math.PI * 0.5, 'e');
  addCityBuilding(sectorComercial, -42, 10, 18, 16, 16, '#dbeafe', 'SHOPPING & LOJA DE ROUPAS', 'Uniformes, Presentes & Moda', '#38bdf8', Math.PI * 0.5, 'e');
  addCityBuilding(sectorComercial, -42, 30, 18, 12, 14, '#ecfeff', 'FARMÁCIA VITALIS & EQUIP.', 'Itens de Recuperação & Suporte', '#06b6d4', Math.PI * 0.5, 'e');

  addCityBuilding(sectorComercial, 42, -10, 18, 14, 14, '#dcfce7', 'PADARIA & SUPERMERCADO NEXUS', 'Lanches, Pães & Energéticos', '#22c55e', -Math.PI * 0.5, 'w');
  addCityBuilding(sectorComercial, 42, 10, 18, 15, 16, '#ede9fe', 'NEXUS TECH & ELETRÔNICOS', 'Gadgets, Celulares & Acessórios', '#8b5cf6', -Math.PI * 0.5, 'w');

  // Commercial Hotspots
  ctx.hotspots.push(
    {
      id: 'city_cafe_aurora',
      label: 'Refeição na Cafeteria Aurora (+50 Energia)',
      sublabel: 'Restaurantes & Bebidas',
      position: new THREE.Vector3(-31, 0, -10),
      radius: 3.4,
      action: 'eat_meal',
      energyDelta: 50,
      accentHex: '#fb923c',
    },
    {
      id: 'city_shopping_nexus',
      label: 'Entrar no Shopping & Lojas Nexus',
      sublabel: 'Roupas, Presentes & Equipamentos',
      position: new THREE.Vector3(-31, 0, 10),
      radius: 3.6,
      action: 'city_shop',
      accentHex: '#38bdf8',
    },
    {
      id: 'city_supermarket',
      label: 'Comprar Suprimentos na Padaria & Mercado',
      sublabel: 'Suprimentos & Energéticos',
      position: new THREE.Vector3(31, 0, -10),
      radius: 3.6,
      action: 'city_shop',
      accentHex: '#22c55e',
    },
  );

  // Outdoor Café Aurora tables & chairs (solid colliders + floor-anchored seats!)
  const cafeWood = new THREE.MeshStandardMaterial({ color: '#9a5b32', roughness: 0.62 });
  for (const cz of [-14.5, -5.5]) {
    const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 14), cafeWood);
    tTop.position.set(-29.5, 0.78, cz);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.76, 8), railMat);
    tLeg.position.set(-29.5, 0.38, cz);
    sectorComercial.add(tTop, tLeg);
    addBoxCollider(ctx, -29.5, cz, 0.74, 0.74);
    buildChairWithCollider(ctx, -28.3, 0, cz, -Math.PI * 0.5, '#b45309', '#1e293b');
    ctx.seatSpots.push({ x: -28.3, y: 0.45, z: cz, yaw: -Math.PI * 0.5 });
  }

  // Bus stops, benches, bins & lamps around Central Plaza
  addBusStop(sectorComercial, -14, -17.5, 0);
  addBusStop(sectorComercial, 14, 45.5, Math.PI);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = Math.cos(a) * 14.5;
    const lz = 12 + Math.sin(a) * 14.5;
    buildCampusLamp(ctx, lx, lz, 0, i % 2 === 0);
    addBoxCollider(ctx, lx, lz, 0.38, 0.38);
    const bx = Math.cos(a) * 9.5;
    const bz = 12 + Math.sin(a) * 9.5;
    sectorComercial.add(buildBench(bx, bz, -a - Math.PI * 0.5, 0, ctx));
    ctx.seatSpots.push({ x: bx, y: 0.45, z: bz, yaw: -a - Math.PI * 0.5 });
  }
  addUrbanBinAndPlanter(sectorComercial, -13, 4);
  addUrbanBinAndPlanter(sectorComercial, 13, 20);

  // ==========================================================================
  // 2) BAIRRO RESIDENCIAL (Oeste: Casas, Prédios Residenciais, Praça & Parque)
  // ==========================================================================
  const resPark = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 52),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }),
  );
  resPark.rotation.x = -Math.PI * 0.5;
  resPark.position.set(-84, 0.04, 16);
  sectorResidencial.add(resPark);

  addCityBuilding(sectorResidencial, -74, -52, 16, 18, 14, '#e2e8f0', 'RESIDENCIAL SOL NASCENTE', 'Apartamentos · Bairro Oeste', '#60a5fa', 0, 's');
  addCityBuilding(sectorResidencial, -98, -52, 16, 22, 14, '#fef3c7', 'TORRE MIRANTE RESIDENCIAL', 'Moradia Urbana', '#f59e0b', 0, 's');
  addCityBuilding(sectorResidencial, -104, -10, 12, 7.5, 11, '#fed7aa');
  addCityBuilding(sectorResidencial, -104, 8, 12, 7.5, 11, '#fde68a');
  addCityBuilding(sectorResidencial, -104, 26, 12, 8.0, 11, '#d9f99d');

  for (const [tx, tz] of [[-70, 4], [-86, 6], [-74, 28], [-90, 30], [-66, 36]]) {
    placeAnimeTreeWithCollider(ctx, tx, 0, tz, true, 1.32, barkTex, sectorResidencial);
  }
  buildBoulderRock(ctx, -82, 0, 18, 1.6, 0.8, rockTex, sectorResidencial);
  sectorResidencial.add(buildBench(-76, 16, 0, 0, ctx), buildBench(-88, 16, Math.PI, 0, ctx));
  ctx.seatSpots.push({ x: -76, y: 0.45, z: 16, yaw: 0 }, { x: -88, y: 0.45, z: 16, yaw: Math.PI });

  // ==========================================================================
  // 3) DISTRITO DE LAZER (Sudeste: Cinema, Arcade, Karaokê, Praça de Festivais, Beco)
  // ==========================================================================
  const festivalPlaza = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshStandardMaterial({ map: plazaTex, color: '#e9d5ff', roughness: 0.58 }),
  );
  festivalPlaza.rotation.x = -Math.PI * 0.5;
  festivalPlaza.position.set(78, 0.04, 22);
  sectorLazer.add(festivalPlaza);

  addCityBuilding(sectorLazer, 42, 32, 18, 16, 16, '#1e1b4b', 'CINEMA ESTRELA NEXUS', 'Sessões & Encontros', '#f43f5e', -Math.PI * 0.5, 'w');
  addCityBuilding(sectorLazer, 78, -6, 22, 13, 14, '#312e81', 'ARCADE FLIPERAMA & KARAOKÊ', 'Jogos, Música & Diversão', '#22d3ee', 0, 's');
  addCityBuilding(sectorLazer, 104, 22, 16, 17, 16, '#475569', 'BECO SOMBRIO · DISTRITO SUL', 'Missões Secundárias & Rivais', '#a855f7', -Math.PI * 0.5, 'w');

  // Festival Community Stage & Glowing Lantern Arch
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.9, 6),
    new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.65 }),
  );
  stage.position.set(78, 0.45, 36);
  sectorLazer.add(stage);
  addBoxCollider(ctx, 78, 36, 6.2, 3.2);
  for (let i = 0; i < 6; i++) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#fb7185' : '#facc15' }),
    );
    lantern.position.set(66 + i * 4.8, 4.4, 22);
    sectorLazer.add(lantern);
  }
  sectorLazer.add(buildBench(70, 26, 0, 0, ctx), buildBench(86, 26, 0, 0, ctx));
  ctx.seatSpots.push({ x: 70, y: 0.45, z: 26, yaw: 0 }, { x: 86, y: 0.45, z: 26, yaw: 0 });

  ctx.hotspots.push(
    {
      id: 'city_cinema_arcade',
      label: 'Bilheteria do Cinema & Fliperama Arcade',
      sublabel: 'Distrito de Lazer · Encontros & Diversão',
      position: new THREE.Vector3(31, 0, 32),
      radius: 3.6,
      action: 'city_shop',
      accentHex: '#f43f5e',
    },
    {
      id: 'city_dark_alley',
      label: 'Investigar Beco Sombrio (Combate Secundário)',
      sublabel: 'Missões Secundárias & Rivais',
      position: new THREE.Vector3(93, 0, 22),
      radius: 3.8,
      action: 'start_arena_duel',
      accentHex: '#a855f7',
    },
  );

  // ==========================================================================
  // 4) DISTRITO COSTEIRO (Sul: Calçadão, Praia, Quiosques, Píer de Pesca, Ondas, Mirante)
  // ==========================================================================
  // Wooden Coastal Boardwalk (z = 60..72)
  const boardwalk = new THREE.Mesh(
    new THREE.PlaneGeometry(224, 12),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.74 }),
  );
  boardwalk.rotation.x = -Math.PI * 0.5;
  boardwalk.position.set(0, 0.05, 66);
  boardwalk.receiveShadow = true;
  sectorCosteiro.add(boardwalk);

  // Golden Sandy Beach (z = 72..98)
  const beachSand = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 28),
    new THREE.MeshStandardMaterial({ color: '#e6cfa3', roughness: 0.94 }),
  );
  beachSand.rotation.x = -Math.PI * 0.5;
  beachSand.position.set(0, 0.03, 86);
  beachSand.receiveShadow = true;
  sectorCosteiro.add(beachSand);

  // Animated Coastal Ocean Waves & Shoreline Foam (z = 96..136)
  const coastalWaterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#0ea5e9',
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.9,
  });
  const coastalOcean = new THREE.Mesh(new THREE.PlaneGeometry(246, 44), coastalWaterMat);
  coastalOcean.rotation.x = -Math.PI * 0.5;
  coastalOcean.position.set(0, 0.06, 116);
  sectorCosteiro.add(coastalOcean);
  ctx.waterMeshes.push(coastalOcean);

  const waveFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 2.6),
    new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 }),
  );
  waveFoam.rotation.x = -Math.PI * 0.5;
  waveFoam.position.set(0, 0.09, 96.5);
  sectorCosteiro.add(waveFoam);

  // Keep player out of deep ocean except on the walkable wooden fishing pier (x = -4..8)!
  ctx.colliders.push(
    { minX: -120, maxX: -4.2, minZ: 96.5, maxZ: 128 },
    { minX: 8.2, maxX: 120, minZ: 96.5, maxZ: 128 },
  );

  // Walkable Wooden Fishing Pier extending into the bay (x = 2, z = 92..116)
  const pierDeck = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.42, 26),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 }),
  );
  pierDeck.position.set(2, 0.35, 104);
  pierDeck.receiveShadow = true;
  sectorCosteiro.add(pierDeck);
  for (const px of [-3.4, 7.4]) {
    for (let pz = 94; pz <= 114; pz += 5) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.5, 6), cafeWood);
      post.position.set(px, 0.75, pz);
      sectorCosteiro.add(post);
    }
  }

  // Beach Kiosks, Colorful Umbrellas & Coastal Lookout Deck (Mirante)
  const kioskColors = ['#0284c7', '#f97316', '#10b981'];
  for (let i = 0; i < 3; i++) {
    const kx = -52 + i * 52;
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 3.2, 4.6),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }),
    );
    kiosk.position.set(kx, 1.6, 65);
    const awning = new THREE.Mesh(
      new THREE.ConeGeometry(5.2, 1.6, 4),
      new THREE.MeshStandardMaterial({ color: kioskColors[i], roughness: 0.7 }),
    );
    awning.rotation.y = Math.PI * 0.25;
    awning.position.set(kx, 3.9, 65);
    sectorCosteiro.add(kiosk, awning);
    addBoxCollider(ctx, kx, 65, 3.8, 2.5);
  }
  for (const [ux, uz, col] of [[-40, 82, '#ef4444'], [-24, 84, '#f59e0b'], [30, 82, '#06b6d4'], [48, 84, '#ec4899']] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), railMat);
    pole.position.set(ux, 1.2, uz);
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }),
    );
    top.position.set(ux, 2.35, uz);
    sectorCosteiro.add(pole, top);
    addBoxCollider(ctx, ux, uz, 0.4, 0.4);
  }
  sectorCosteiro.add(buildBench(-16, 67.5, 0, 0, ctx), buildBench(20, 67.5, 0, 0, ctx));
  ctx.seatSpots.push({ x: -16, y: 0.45, z: 67.5, yaw: 0 }, { x: 20, y: 0.45, z: 67.5, yaw: 0 });
  addBannerSign(ctx, 2, 3.8, 92, Math.PI, 'DISTRITO COSTEIRO · PÍER & PRAIA', 'Orla, Quiosques, Pesca & Mirante', '#0ea5e9');

  ctx.hotspots.push({
    id: 'city_coastal_pier',
    label: 'Relaxar & Pescar no Píer Costeiro (+30 Energia)',
    sublabel: 'Distrito Costeiro · Vista da Baía Nexus',
    position: new THREE.Vector3(2, 0.56, 111),
    radius: 3.6,
    action: 'meditate_garden',
    energyDelta: 30,
    accentHex: '#0ea5e9',
  });

  // ==========================================================================
  // 5) DISTRITO ESPORTIVO URBANO (Nordeste: Academia, Quadras, Campo, Pista, Piscina)
  // ==========================================================================
  const sportGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 54),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 }),
  );
  sportGrass.rotation.x = -Math.PI * 0.5;
  sportGrass.position.set(78, 0.04, -62);
  sectorEsportivo.add(sportGrass);

  addCityBuilding(sectorEsportivo, 52, -74, 16, 10, 14, '#fef2f2', 'ACADEMIA URBANA NEXUS', 'Musculação & Condicionamento', '#ef4444', 0, 's');

  // Outdoor Basketball / Multi-Sport Court
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 15),
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65 }),
  );
  court.rotation.x = -Math.PI * 0.5;
  court.position.set(82, 0.06, -54);
  sectorEsportivo.add(court);
  for (const hx of [70.5, 93.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 6), metalMat);
    post.position.set(hx, 1.8, -54);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.2, 1.9), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    board.position.set(hx, 3.4, -54);
    sectorEsportivo.add(post, board);
    addBoxCollider(ctx, hx, -54, 0.4, 0.4);
  }

  // Public Outdoor Swimming Pool (North-East Sports Complex)
  const urbanPool = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 11),
    coastalWaterMat,
  );
  urbanPool.rotation.x = -Math.PI * 0.5;
  urbanPool.position.set(84, 0.08, -76);
  sectorEsportivo.add(urbanPool);
  ctx.waterMeshes.push(urbanPool);
  addBoxCollider(ctx, 84, -76, 10.2, 5.7);

  ctx.hotspots.push({
    id: 'city_urban_sport_train',
    label: 'Treinar no Distrito Esportivo Urbano',
    sublabel: 'Quadras, Pista & Academia da Cidade (+55 XP)',
    position: new THREE.Vector3(64, 0, -54),
    radius: 3.8,
    action: 'train_stat',
    focusStat: 'velocidade',
    accentHex: '#ef4444',
  });

  // Live Urban Traffic (Cars, Buses, Cyclists, Working Traffic Signals) & Civilian Residents!
  const cityTraffic = new NexusCityTraffic();
  const cityCivilians = new NexusCityCivilians();
  ctx.group.add(cityTraffic.group, cityCivilians.group);

  // Portals back to Academy Nexus
  addPortalArch(ctx, 0, 0, -56, 0, 'Entrada Principal', 'Voltar à Academia Nexus', 'entrada_principal', '#f59e0b');
  addPortalArch(ctx, 16, 0, -56, 0, 'Estação Monotrilho · Pátio', 'Viagem Direta ao Pátio Central', 'patio_central', '#fbbf24');

  const cityBounds = { minX: -116, maxX: 116, minZ: -92, maxZ: 117 };
  buildInvisibleMapBoundaryWalls(ctx, cityBounds, 28);

  const getFloorHeightAt = (x: number, z: number): number => {
    // Walkable Wooden Fishing Pier elevation
    if (x >= -3.8 && x <= 7.8 && z >= 91 && z <= 117) return 0.56;
    return 0;
  };

  return {
    zoneId: 'cidade_nexus',
    group: ctx.group,
    spawnPos: new THREE.Vector3(14, 0, -17),
    spawnYaw: -0.55,
    bounds: cityBounds,
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, _y, z) => {
      if (z > 56) return 'Distrito Costeiro · Praia, Calçadão & Píer';
      if (x < -52) return 'Bairro Residencial · Parque & Moradias';
      if (x > 36 && z < -28) return 'Distrito Esportivo Urbano · Quadras & Piscina';
      if (x > 34 && z > 2) return 'Distrito de Lazer · Cinema, Arcade & Festivais';
      if (z < -28) return 'Estação do Monotrilho · Cidade Nexus';
      return 'Centro Comercial & Praça Central · Cidade Nexus';
    },
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -12, y: 0, z: -2, yaw: 0.6 },
      { x: 12, y: 0, z: -2, yaw: -0.6 },
      { x: -12, y: 0, z: 22, yaw: 1.0 },
      { x: 12, y: 0, z: 22, yaw: -1.0 },
      { x: -74, y: 0, z: 12, yaw: 0.4 },
      { x: 64, y: 0, z: 22, yaw: -0.8 },
    ],
    patrolWaypoints: [
      new THREE.Vector3(-15, 0, -14),
      new THREE.Vector3(15, 0, -14),
      new THREE.Vector3(15, 0, 38),
      new THREE.Vector3(-15, 0, 38),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t, dt, period, playerPos) => {
      // Android sector-based visibility culling across Cidade Nexus 2.0's 5 districts!
      for (const s of sectorCenters) {
        s.group.visible = playerPos.distanceTo(s.center) < s.radius + 55;
      }
      if (fountain.waterMat.map) {
        fountain.waterMat.map.offset.x = t * 0.04;
      }
      fountain.sprayMesh.scale.y = 0.88 + Math.sin(t * 4) * 0.14;
      if (coastalWaterMat.map) {
        coastalWaterMat.map.offset.x = t * 0.03;
        coastalWaterMat.map.offset.y = Math.sin(t * 0.85) * 0.05;
      }
      waveFoam.position.z = 96.5 + Math.sin(t * 1.45) * 0.75;
      trainGroup.position.x = ((t * 16 + 108) % 216) - 108;

      cityTraffic.update(dt, period, playerPos);
      cityCivilians.update(dt, period, playerPos, 78);
    },
    dispose: () => {
      cityTraffic.dispose();
      cityCivilians.dispose();
      disposeGroupHierarchy(ctx.group, ctx.textures);
    },
  };
}
