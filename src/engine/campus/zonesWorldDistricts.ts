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
// 20. CIDADE NEXUS (Distrito Urbano · Lojas · Cafeteria · Cinema · Monotrilho)
// ============================================================================
export function buildCidadeNexusZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_cidade_nexus');
  const roadTex = makeAsphaltRoadTex(ctx, 8, 12);
  const plazaTex = makeStonePlazaTex(ctx, 14, 14, '#dcd5c7', '#a69e8e');
  const plazaBump = makeStoneBumpTex(ctx, 14, 14);
  const grassTex = makeGrassTex(ctx, 10, 10, '#4d9148');
  const cityWallTex = makeWallPlasterTex(ctx, 4, 3, '#f3efe6', '#d6cec0');
  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 2, 2);

  // Expansive City Ground (textured urban asphalt!)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 130),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.76 }),
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  ctx.group.add(ground);

  // Central Public Fountain Plaza & Urban Park
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 44),
    new THREE.MeshStandardMaterial({ map: plazaTex, bumpMap: plazaBump, bumpScale: 0.07, roughness: 0.56 }),
  );
  plaza.rotation.x = -Math.PI * 0.5;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  ctx.group.add(plaza);
  const fountain = buildMonumentalFountain(ctx, 0, 0, 4.6);

  // South-West Urban Cherry Park (ALL trees & decorative boulders have solid colliders!)
  const park = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 28),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }),
  );
  park.rotation.x = -Math.PI * 0.5;
  park.position.set(-42, 0.04, 34);
  ctx.group.add(park);
  for (const [px, pz] of [[-50, 26], [-34, 28], [-44, 42], [-28, 40]]) {
    placeAnimeTreeWithCollider(ctx, px, 0, pz, true, 1.28, barkTex);
  }
  buildBoulderRock(ctx, -38, 0, 36, 1.5, 0.78, rockTex);
  buildBoulderRock(ctx, -50, 0, 38, 1.35, 0.72, rockTex);

  // Animated Elevated Monorail Beam & Sliding Futuristic Train across North City (piers have solid colliders!)
  const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.5 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(132, 0.9, 2.2), railMat);
  beam.position.set(0, 8.6, -34);
  ctx.group.add(beam);
  for (let x = -52; x <= 52; x += 26) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.6, 1.4), railMat);
    pier.position.set(x, 4.3, -34);
    ctx.group.add(pier);
    addBoxCollider(ctx, x, -34, 0.82, 0.82);
  }
  const trainGroup = new THREE.Group();
  const trainBody = new THREE.Mesh(
    new THREE.BoxGeometry(18, 2.4, 2.6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.25 }),
  );
  const trainStripe = new THREE.Mesh(
    new THREE.BoxGeometry(18.1, 0.45, 2.68),
    new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.65 }),
  );
  trainGroup.add(trainBody, trainStripe);
  trainGroup.position.set(0, 10.2, -34);
  ctx.group.add(trainGroup);

  // Vibrant Anime Commercial Buildings & Storefronts (Cafeteria, Shops, Cinema, Supermarket, Residences)
  const winGlow = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.4 });
  ctx.windowGlowMats.push(winGlow);

  const buildings: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    color: string;
    title: string;
    sub: string;
    accent: string;
    yaw: number;
    hotspot?: { action: 'eat_meal' | 'city_shop' | 'start_arena_duel'; label: string; hx: number; hz: number };
  }[] = [
    {
      x: -44, z: -12, w: 18, h: 12, d: 14, color: '#f5e6d3',
      title: 'CAFETERIA AURORA & RAMEN', sub: 'Restaurantes & Bebidas', accent: '#fb923c', yaw: Math.PI * 0.5,
      hotspot: { action: 'eat_meal', label: 'Refeição na Cafeteria Aurora (+50 Energia)', hx: -33, hz: -12 },
    },
    {
      x: -44, z: 8, w: 18, h: 14, d: 14, color: '#dbeafe',
      title: 'LOJA DE ROUPAS & EQUIPAMENTOS', sub: 'Presentes, Itens & Uniformes', accent: '#38bdf8', yaw: Math.PI * 0.5,
      hotspot: { action: 'city_shop', label: 'Entrar nas Lojas de Cidade Nexus', hx: -33, hz: 8 },
    },
    {
      x: 44, z: -12, w: 18, h: 15, d: 16, color: '#1e1b4b',
      title: 'CINEMA ESTRELA NEXUS', sub: 'Sessões & Encontros', accent: '#f43f5e', yaw: -Math.PI * 0.5,
      hotspot: { action: 'city_shop', label: 'Bilheteria & Lojas do Shopping', hx: 33, hz: -12 },
    },
    {
      x: 44, z: 12, w: 18, h: 12, d: 14, color: '#dcfce7',
      title: 'SUPERMERCADO NEXUS', sub: 'Suprimentos & Energéticos', accent: '#22c55e', yaw: -Math.PI * 0.5,
      hotspot: { action: 'city_shop', label: 'Comprar Suprimentos no Supermercado', hx: 33, hz: 12 },
    },
    {
      x: 44, z: 36, w: 18, h: 18, d: 16, color: '#475569',
      title: 'BECO SOMBRIO · DISTRITO SUL', sub: 'Missões Secundárias & Rivais', accent: '#a855f7', yaw: -Math.PI * 0.5,
      hotspot: { action: 'start_arena_duel', label: 'Investigar Beco (Combate Secundário)', hx: 33, hz: 36 },
    },
  ];

  for (const b of buildings) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      new THREE.MeshStandardMaterial({ map: cityWallTex, color: b.color, roughness: 0.6 }),
    );
    body.position.set(b.x, b.h * 0.5, b.z);
    body.castShadow = true;
    ctx.group.add(body);
    // Warm shopfront window glow
    const win = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.16, 2.8, b.d * 0.72), winGlow);
    win.position.set(b.x, 2.2, b.z);
    ctx.group.add(win);
    ctx.colliders.push({
      minX: b.x - b.w * 0.5 - 0.5,
      maxX: b.x + b.w * 0.5 + 0.5,
      minZ: b.z - b.d * 0.5 - 0.5,
      maxZ: b.z + b.d * 0.5 + 0.5,
    });

    const signX = b.x + (b.x < 0 ? b.w * 0.5 + 0.25 : -b.w * 0.5 - 0.25);
    addBannerSign(ctx, signX, 5.2, b.z, b.yaw, b.title, b.sub, b.accent);

    if (b.hotspot) {
      ctx.hotspots.push({
        id: `city_${b.title.slice(0, 10)}`,
        label: b.hotspot.label,
        sublabel: b.sub,
        position: new THREE.Vector3(b.hotspot.hx, 0, b.hotspot.hz),
        radius: 3.6,
        action: b.hotspot.action,
        energyDelta: b.hotspot.action === 'eat_meal' ? 50 : undefined,
        accentHex: b.accent,
      });
    }
  }

  // Outdoor Café Aurora tables & chairs with solid colliders
  const cafeWood = new THREE.MeshStandardMaterial({ color: '#9a5b32', roughness: 0.62 });
  for (const cz of [-16.5, -7.5]) {
    const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 14), cafeWood);
    tTop.position.set(-28.5, 0.78, cz);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.76, 8), railMat);
    tLeg.position.set(-28.5, 0.38, cz);
    ctx.group.add(tTop, tLeg);
    addBoxCollider(ctx, -28.5, cz, 0.76, 0.76);
    buildChairWithCollider(ctx, -27.2, 0, cz, -Math.PI * 0.5, '#b45309', '#1e293b');
    buildChairWithCollider(ctx, -29.8, 0, cz, Math.PI * 0.5, '#b45309', '#1e293b');
  }

  // Street lamps & plaza benches (ALL with solid colliders!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = Math.cos(a) * 18;
    const lz = Math.sin(a) * 18;
    buildCampusLamp(ctx, lx, lz, 0, i % 2 === 0);
    addBoxCollider(ctx, lx, lz, 0.4, 0.4);
    const bx = Math.cos(a) * 12;
    const bz = Math.sin(a) * 12;
    ctx.group.add(buildBench(bx, bz, -a - Math.PI * 0.5, 0, ctx));
    ctx.seatSpots.push({ x: bx, y: 0.45, z: bz, yaw: -a - Math.PI * 0.5 });
  }

  // Portals back to Academy
  addPortalArch(ctx, 0, 0, -52, 0, 'Entrada Principal', 'Voltar à Academia Nexus', 'entrada_principal', '#f59e0b');
  addPortalArch(ctx, 18, 0, -52, 0, 'Estação Monotrilho · Pátio', 'Viagem Direta ao Pátio Central', 'patio_central', '#fbbf24');

  const cityBounds = { minX: -62, maxX: 62, minZ: -56, maxZ: 56 };
  buildInvisibleMapBoundaryWalls(ctx, cityBounds, 24);

  return {
    zoneId: 'cidade_nexus',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, -42),
    spawnYaw: 0,
    bounds: cityBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x, _y, z) =>
      z < -26
        ? 'Estação do Monotrilho · Cidade Nexus'
        : x < -25 && z > 18
        ? 'Parque Urbano das Cerejeiras'
        : 'Praça Central & Avenida Comercial · Cidade Nexus',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -16, y: 0, z: -8, yaw: 0.6 },
      { x: 16, y: 0, z: -8, yaw: -0.6 },
      { x: -16, y: 0, z: 12, yaw: 1.0 },
      { x: 16, y: 0, z: 12, yaw: -1.0 },
    ],
    patrolWaypoints: [
      new THREE.Vector3(-24, 0, -18),
      new THREE.Vector3(24, 0, -18),
      new THREE.Vector3(24, 0, 22),
      new THREE.Vector3(-24, 0, 22),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      if (fountain.waterMat.map) {
        fountain.waterMat.map.offset.x = t * 0.04;
      }
      fountain.sprayMesh.scale.y = 0.88 + Math.sin(t * 4) * 0.14;
      // Smooth looping futuristic monorail glide across the skyline!
      trainGroup.position.x = ((t * 14 + 65) % 130) - 65;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}
