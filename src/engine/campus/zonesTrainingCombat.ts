import * as THREE from 'three';
import {
  BuiltCampusZone,
  ZoneBuilderCtx,
  addBoxCollider,
  addPortalArch,
  buildBench,
  buildBoulderRock,
  buildCampusLamp,
  buildChairWithCollider,
  buildClassicalColumn,
  buildInvisibleMapBoundaryWalls,
  buildMountainPeak,
  buildStaircaseRamp,
  createZoneCtx,
  disposeGroupHierarchy,
  makeBarkTex,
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
import type { StudentAttributes } from '../../types/game';

function addPlaque(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  yaw: number,
  title: string,
  sub: string,
  accent: string,
): void {
  const tex = makeSignTex(ctx, title, sub, '#0b1020', accent, '#f8fafc');
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.95),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  ctx.group.add(mesh);
}

// ============================================================================
// 8. CENTRO DE TREINAMENTO (DOMO FUTURISTA · TODOS OS 9 SETORES DE PODERES)
// ============================================================================
export function buildCentroTreinamentoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_centro_treinamento');
  const techTex = makeTechFloorTex(ctx, 18, 18, '#141e33', '#22d3ee');

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(42, 36),
    new THREE.MeshStandardMaterial({ map: techTex, roughness: 0.42, metalness: 0.28 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  // Futuristic ribbed training dome shell
  const domeMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    wireframe: true,
    transparent: true,
    opacity: 0.26,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(43, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
  ctx.group.add(dome);

  // Central Combat Simulation Ring (Sector 8 — Simulação de Combate)
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    emissive: '#0284c7',
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const centerPad = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.35, 8), ringMat);
  centerPad.position.y = 0.175;
  ctx.group.add(centerPad);

  // Animated Holographic Sparring Pair in Sector 8
  const holoMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.75 });
  const holoMat2 = new THREE.MeshBasicMaterial({ color: '#f43f5e', wireframe: true, transparent: true, opacity: 0.75 });
  const holoA = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.0, 4, 8), holoMat);
  const holoB = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.0, 4, 8), holoMat2);
  holoA.position.set(-2.2, 1.35, 0);
  holoB.position.set(2.2, 1.35, 0);
  ctx.group.add(holoA, holoB);

  ctx.hotspots.push({
    id: 'train_sector_simulacao',
    label: 'Setor 8 · Simulação de Combate',
    sublabel: 'Iniciar Duelo Holográfico de Treino',
    position: new THREE.Vector3(0, 0, 8.2),
    radius: 3.0,
    action: 'start_arena_duel',
    accentHex: '#38bdf8',
  });

  // 8 Outer Radial Sectors around the Dome (completing all 9 sectors!)
  const sectors: {
    angle: number;
    title: string;
    sub: string;
    stat: keyof StudentAttributes;
    color: string;
  }[] = [
    { angle: 0, title: 'SETOR 1 · SUPERFORÇA', sub: 'Pilares de Impacto (Clark)', stat: 'forcaFisica', color: '#f97316' },
    { angle: Math.PI * 0.25, title: 'SETOR 2 · ELEMENTAL', sub: 'Fogo · Gelo · Relâmpago', stat: 'dominioPoder', color: '#ef4444' },
    { angle: Math.PI * 0.5, title: 'SETOR 3 · MENTAL', sub: 'Foco Psíquico & Telecinese', stat: 'inteligencia', color: '#a855f7' },
    { angle: Math.PI * 0.75, title: 'SETOR 4 · VELOCIDADE', sub: 'Portais de Aceleração', stat: 'velocidade', color: '#22d3ee' },
    { angle: Math.PI, title: 'SETOR 5 · DEFENSIVO', sub: 'Barreiras & Resistência', stat: 'resistencia', color: '#10b981' },
    { angle: Math.PI * 1.25, title: 'SETOR 6 · INVOCAÇÕES', sub: 'Círculo de Kaiju & Espíritos', stat: 'dominioPoder', color: '#14b8a6' },
    { angle: Math.PI * 1.5, title: 'SETOR 7 · PRECISÃO', sub: 'Alvos Holográficos Móveis', stat: 'agilidade', color: '#eab308' },
    { angle: Math.PI * 1.75, title: 'SETOR 9 · TESTES DESTRUTIVOS', sub: 'Monólito de Capacidade S', stat: 'forcaFisica', color: '#f43f5e' },
  ];

  const movingTargets: THREE.Mesh[] = [];
  const floatingMentalOrbs: THREE.Mesh[] = [];

  sectors.forEach((sec, idx) => {
    const r = 24.5;
    const sx = Math.cos(sec.angle) * r;
    const sz = Math.sin(sec.angle) * r;
    const yaw = -sec.angle - Math.PI * 0.5;

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.2, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.5 }),
    );
    pad.position.set(sx, 0.14, sz);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(4.9, 0.12, 6, 18),
      new THREE.MeshStandardMaterial({ color: sec.color, emissive: sec.color, emissiveIntensity: 0.7 }),
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(sx, 0.3, sz);
    ctx.group.add(pad, rim);

    // Sector-specific 3D centerpiece prop (with solid collider!)
    if (idx === 0 || idx === 7) {
      // Heavy titanium impact monolith
      const mono = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 4.2, 1.8),
        new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.78, roughness: 0.3 }),
      );
      mono.position.set(sx, 2.2, sz);
      mono.castShadow = true;
      ctx.group.add(mono);
      addBoxCollider(ctx, sx, sz, 1.15, 1.15);
    } else if (idx === 2) {
      for (let k = 0; k < 3; k++) {
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42, 0),
          new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.85 }),
        );
        orb.position.set(sx + (k - 1) * 1.4, 2.1, sz);
        ctx.group.add(orb);
        floatingMentalOrbs.push(orb);
      }
      addBoxCollider(ctx, sx, sz, 1.2, 1.2);
    } else if (idx === 6) {
      for (let k = 0; k < 3; k++) {
        const target = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.14, 8, 16),
          new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.75 }),
        );
        target.position.set(sx + (k - 1) * 2.1, 2.3, sz);
        target.userData = { baseX: sx + (k - 1) * 2.1, baseZ: sz, phase: k * 1.4 };
        ctx.group.add(target);
        movingTargets.push(target);
      }
      addBoxCollider(ctx, sx, sz, 1.2, 1.2);
    } else {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({ color: sec.color, emissive: sec.color, emissiveIntensity: 0.75, wireframe: idx === 5 }),
      );
      crystal.position.set(sx, 2.1, sz);
      ctx.group.add(crystal);
      addBoxCollider(ctx, sx, sz, 1.15, 1.15);
    }

    addPlaque(ctx, sx, 4.4, sz, yaw, sec.title, sec.sub, sec.color);
    ctx.hotspots.push({
      id: `train_sec_${idx}`,
      label: `Treinar · ${sec.title}`,
      sublabel: sec.sub,
      position: new THREE.Vector3(sx * 0.82, 0, sz * 0.82),
      radius: 3.1,
      action: 'train_stat',
      focusStat: sec.stat,
      accentHex: sec.color,
    });
    ctx.standingSpots.push({ x: sx * 0.76, y: 0, z: sz * 0.76, yaw });
  });

  // Overhead spotlights
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const pl = new THREE.PointLight('#38bdf8', 0.9, 38, 1.5);
    pl.position.set(Math.cos(a) * 18, 11, Math.sin(a) * 18);
    ctx.group.add(pl);
    ctx.lampLights.push(pl);
  }

  // Portals
  addPortalArch(ctx, 0, 0, 36.5, Math.PI, 'Pátio Central', 'Sair do Centro de Treinamento', 'patio_central', '#fbbf24');
  addPortalArch(ctx, 35.5, 0, 0, -Math.PI * 0.5, 'Academia de Musculação', 'Equipamentos & Força', 'academia_musculacao', '#f97316');
  addPortalArch(ctx, -35.5, 0, 0, Math.PI * 0.5, 'Coliseu Nexus', 'Arena & Torneios', 'coliseu_nexus', '#f43f5e');
  addPortalArch(ctx, 0, 0, -36.5, 0, 'Laboratório de Poderes', 'Análise Científica', 'laboratorio_poderes', '#06b6d4');

  const trainBounds = { minX: -38, maxX: 38, minZ: -38, maxZ: 38 };
  buildInvisibleMapBoundaryWalls(ctx, trainBounds, 18);

  return {
    zoneId: 'centro_treinamento',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 31.5),
    spawnYaw: Math.PI,
    bounds: trainBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x, _y, z) => (Math.hypot(x, z) < 10 ? 'Setor 8 · Simulação de Combate' : 'Centro de Treinamento (9 Setores)'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: ctx.standingSpots,
    patrolWaypoints: [
      new THREE.Vector3(14, 0, 14),
      new THREE.Vector3(-14, 0, 14),
      new THREE.Vector3(-14, 0, -14),
      new THREE.Vector3(14, 0, -14),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      holoA.position.x = -2.0 + Math.sin(t * 2.6) * 0.8;
      holoB.position.x = 2.0 - Math.sin(t * 2.6) * 0.8;
      holoA.position.y = 1.35 + Math.abs(Math.sin(t * 3.2)) * 0.35;
      holoB.position.y = 1.35 + Math.abs(Math.cos(t * 3.2)) * 0.35;
      for (const tg of movingTargets) {
        tg.position.y = 2.3 + Math.sin(t * 2.4 + tg.userData.phase) * 0.85;
        tg.rotation.y = t * 1.4;
      }
      floatingMentalOrbs.forEach((o, i) => {
        o.position.y = 2.1 + Math.sin(t * 2.0 + i) * 0.45;
        o.rotation.y = t * 1.2;
      });
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 9. ACADEMIA DE MUSCULAÇÃO (Sunlit Anime Gym: Racks, Supino, Esteiras, Sacos)
// ============================================================================
export function buildAcademiaMusculacaoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_academia_musculacao');
  const woodTex = makeWoodFloorTex(ctx, 10, 8, '#b58453');
  const matTex = makeTechFloorTex(ctx, 8, 8, '#1e293b', '#f97316');

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 30),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  // Center blue-rubber gym strip inspired by reference artwork
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 28),
    new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.5 }),
  );
  strip.rotation.x = -Math.PI * 0.5;
  strip.position.y = 0.02;
  ctx.group.add(strip);

  const gymWallTex = makeWallPlasterTex(ctx, 8, 2, '#ece8e0', '#d1cabd');
  const wallMat = new THREE.MeshStandardMaterial({ map: gymWallTex, color: '#ece8e0', roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.72, roughness: 0.35 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.8, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.45,
  });
  ctx.windowGlowMats.push(glassMat);

  // Walls + Giant Sunlit North Glass Curtain Wall
  const sWall = new THREE.Mesh(new THREE.BoxGeometry(38, 7.6, 0.5), wallMat);
  sWall.position.set(0, 3.8, 15);
  const wWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.6, 30), wallMat);
  wWall.position.set(-19, 3.8, 0);
  const eWall = wWall.clone();
  eWall.position.x = 19;
  const nGlass = new THREE.Mesh(new THREE.PlaneGeometry(38, 7.4), glassMat);
  nGlass.position.set(0, 3.7, -14.8);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(38, 30), new THREE.MeshStandardMaterial({ color: '#273043', roughness: 0.8 }));
  ceil.rotation.x = Math.PI * 0.5;
  ceil.position.y = 7.6;
  ctx.group.add(sWall, wWall, eWall, nGlass, ceil);

  // City skyline visible through tall North windows
  for (let i = -3; i <= 3; i++) {
    const bld = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 10 + (Math.abs(i) % 3) * 6, 4.5),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.8 }),
    );
    bld.position.set(i * 6.8, 5, -24);
    ctx.group.add(bld);
  }

  // West Wing: Squat Racks, Bench Press & Heavy Barbells
  for (let i = 0; i < 3; i++) {
    const z = -9 + i * 7.2;
    const rackL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), steelMat);
    rackL.position.set(-14.5, 1.3, z - 0.9);
    const rackR = rackL.clone();
    rackR.position.z = z + 0.9;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 0.65), ironMat);
    bench.position.set(-13.4, 0.26, z);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), steelMat);
    bar.rotation.x = Math.PI * 0.5;
    bar.position.set(-14.2, 1.45, z);
    for (const s of [-1.05, 1.05]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 12), ironMat);
      plate.rotation.x = Math.PI * 0.5;
      plate.position.set(-14.2, 1.45, z + s);
      ctx.group.add(plate);
    }
    ctx.group.add(rackL, rackR, bench, bar);
    ctx.colliders.push({ minX: -15.4, maxX: -12.4, minZ: z - 1.2, maxZ: z + 1.2 });
  }

  // East Wing: Treadmills, Stationary Bikes & Cable Machines
  for (let i = 0; i < 3; i++) {
    const z = -9 + i * 5.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 1.0), ironMat);
    base.position.set(13.5, 0.12, z);
    const consolePole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.4, 0.9), steelMat);
    consolePole.position.set(14.5, 0.75, z);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.4),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    screen.rotation.y = -Math.PI * 0.5;
    screen.position.set(14.37, 1.35, z);
    ctx.group.add(base, consolePole, screen);
    ctx.colliders.push({ minX: 12.1, maxX: 14.9, minZ: z - 0.6, maxZ: z + 0.6 });
  }

  // Swinging Heavy Boxing Bags (animated + solid colliders!)
  const bags: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const bz = 4.5 + i * 3.1;
    const bag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 1.85, 12),
      new THREE.MeshStandardMaterial({ color: i === 1 ? '#dc2626' : '#1f2937', roughness: 0.62 }),
    );
    bag.position.set(12.8, 2.25, bz);
    bag.castShadow = true;
    ctx.group.add(bag);
    bags.push(bag);
    addBoxCollider(ctx, 12.8, bz, 0.48, 0.48);
  }
  // Rest benches along South wing with solid colliders
  ctx.group.add(buildBench(-7.5, 11.8, Math.PI, 0, ctx), buildBench(7.5, 11.8, Math.PI, 0, ctx));
  ctx.seatSpots.push({ x: -7.5, y: 0.45, z: 11.8, yaw: Math.PI }, { x: 7.5, y: 0.45, z: 11.8, yaw: Math.PI });

  // Interactive Gym Hotspots tied directly to StudentAttributes!
  ctx.hotspots.push(
    {
      id: 'gym_bench_press',
      label: 'Supino & Agachamento Pesado',
      sublabel: '+Força Física · Ganho de Atributo Real',
      position: new THREE.Vector3(-11.2, 0, -2),
      radius: 3.0,
      action: 'train_stat',
      focusStat: 'forcaFisica',
      accentHex: '#f97316',
    },
    {
      id: 'gym_treadmill',
      label: 'Circuito de Esteiras & Bicicletas',
      sublabel: '+Velocidade & Resistência Cardiovascular',
      position: new THREE.Vector3(10.8, 0, -4),
      radius: 3.0,
      action: 'train_stat',
      focusStat: 'velocidade',
      accentHex: '#22d3ee',
    },
    {
      id: 'gym_boxing_bags',
      label: 'Treino de Saco de Pancadas',
      sublabel: '+Agilidade & +Resistência de Combate',
      position: new THREE.Vector3(10.5, 0, 7.5),
      radius: 3.0,
      action: 'train_stat',
      focusStat: 'resistencia',
      accentHex: '#ef4444',
    },
  );

  // Portals
  addPortalArch(ctx, 0, 0, 13.8, Math.PI, 'Centro de Treinamento', 'Voltar aos 9 Setores', 'centro_treinamento', '#22d3ee');
  addPortalArch(ctx, -17.8, 0, 10, Math.PI * 0.5, 'Complexo Esportivo', 'Pista 400m & Campo', 'complexo_esportivo', '#ef4444');
  addPortalArch(ctx, 17.8, 0, 10, -Math.PI * 0.5, 'Complexo Aquático', 'Piscina Olímpica', 'complexo_aquatico', '#0ea5e9');

  const gymBounds = { minX: -18, maxX: 18, minZ: -13.8, maxZ: 14 };
  buildInvisibleMapBoundaryWalls(ctx, gymBounds, 10);

  return {
    zoneId: 'academia_musculacao',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 10.5),
    spawnYaw: Math.PI,
    bounds: gymBounds,
    cameraClamp: { minX: -18.2, maxX: 18.2, minZ: -14.0, maxZ: 14.2, minY: 0.9, maxY: 7.0 },
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: (x) => (x < -5 ? 'Ala de Pesos & Supino' : x > 5 ? 'Esteiras & Sacos de Boxe' : 'Academia de Musculação Nexus'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -9.5, y: 0, z: -2, yaw: -1.5 },
      { x: 9.5, y: 0, z: -4, yaw: 1.5 },
      { x: 9.2, y: 0, z: 7, yaw: 1.5 },
    ],
    patrolWaypoints: [new THREE.Vector3(-4, 0, 4), new THREE.Vector3(4, 0, -4)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      bags.forEach((b, i) => {
        b.rotation.z = Math.sin(t * 2.2 + i * 1.1) * 0.14;
      });
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 10. COLISEU NEXUS (~180m ESTÁDIO · ARQUIBANCADAS · HOLO-TELÃO · LUTA AO VIVO)
// ============================================================================
export function buildColiseuNexusZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_coliseu_nexus');
  const floorTex = makeTechFloorTex(ctx, 18, 18, '#0c2731', '#2dd4bf');

  // Expansive stadium floor basin
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(66, 40),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.35 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  // Iconic Central Raised Ring Platform (Hexagonal Crest Arena inspired by reference!)
  const ringMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.42, metalness: 0.38 });
  const crimsonRim = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#b91c1c', emissiveIntensity: 0.45 });
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 1.0, 24), ringMat);
  stage.position.y = 0.5;
  stage.receiveShadow = true;
  const stageRim = new THREE.Mesh(new THREE.TorusGeometry(16.2, 0.42, 8, 32), crimsonRim);
  stageRim.rotation.x = Math.PI * 0.5;
  stageRim.position.y = 1.02;
  ctx.group.add(stage, stageRim);

  // Walkable ramps up onto the Central Arena Ring (South & North)
  const rampS = buildStaircaseRamp(ctx, 0, 5.2, 20.5, 15.6, 0, 1.0, 6, '#334155', '#f43f5e');
  const rampN = buildStaircaseRamp(ctx, 0, 5.2, -20.5, -15.6, 0, 1.0, 6, '#334155', '#f43f5e');

  // 4-Tier Monumental Stadium Grandstands + Crimson Seating + VIP Skyboxes
  const standStoneTex = makeStonePlazaTex(ctx, 18, 4, '#cbd5e1', '#94a3b8');
  const concreteMat = new THREE.MeshStandardMaterial({ map: standStoneTex, color: '#cbd5e1', roughness: 0.56 });
  const seatRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.62 });
  for (let tier = 0; tier < 4; tier++) {
    const r = 34 + tier * 7.5;
    const h = 3.2 + tier * 4.2;
    const stand = new THREE.Mesh(new THREE.TorusGeometry(r, 3.4, 6, 36), concreteMat);
    stand.rotation.x = Math.PI * 0.5;
    stand.position.y = h;
    const seatBand = new THREE.Mesh(new THREE.TorusGeometry(r - 1.2, 1.35, 5, 36), seatRed);
    seatBand.rotation.x = Math.PI * 0.5;
    seatBand.position.y = h + 1.8;
    ctx.group.add(stand, seatBand);
  }
  // Corner fighter prep benches with solid colliders
  for (const [bx, bz, byaw] of [[-21, 21, -Math.PI * 0.75], [21, 21, Math.PI * 0.75], [-21, -21, -Math.PI * 0.25], [21, -21, Math.PI * 0.25]] as const) {
    ctx.group.add(buildBench(bx, bz, byaw, 0, ctx));
    ctx.seatSpots.push({ x: bx, y: 0.45, z: bz, yaw: byaw });
  }

  // Suspended Futuristic Overhead Jumbotron & Holographic Screens + Floodlight Halo
  const jumboMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.3 });
  const holoScreenMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const jumboCore = new THREE.Mesh(new THREE.CylinderGeometry(11, 9.5, 6, 8), jumboMat);
  jumboCore.position.y = 24;
  const holoRing = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.5, 4.2, 8, 1, true), holoScreenMat);
  holoRing.position.y = 21.5;
  ctx.group.add(jumboCore, holoRing);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pl = new THREE.PointLight('#e0f2fe', 1.1, 65, 1.3);
    pl.position.set(Math.cos(a) * 28, 22, Math.sin(a) * 28);
    ctx.group.add(pl);
    ctx.lampLights.push(pl);
  }

  // LIVE ANIMATED 3D EXHIBITION SPARRING DUEL IN THE RING!
  const sparGroup = new THREE.Group();
  sparGroup.position.set(0, 1.0, 0);
  const f1Mat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75 });
  const f2Mat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.75 });
  const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 5, 10), f1Mat);
  const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 5, 10), f2Mat);
  const clashWave = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.12, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.8 }),
  );
  clashWave.rotation.x = Math.PI * 0.5;
  sparGroup.add(f1, f2, clashWave);
  ctx.group.add(sparGroup);

  // Underground Fighter Tunnel Entrance & Locker Room Sign
  addPlaque(ctx, 0, 5.2, -31.5, 0, 'TÚNEL DOS LUTADORES · VESTIÁRIOS', 'Acesso VIP & Aquecimento', '#f43f5e');

  // Hotspots: Watch Live Match & Start Official Duel/Tournament!
  ctx.hotspots.push(
    {
      id: 'coliseu_watch_match',
      label: 'Assistir Luta de Exibição ao Vivo',
      sublabel: '+Inteligência de Combate · Observar Rivais',
      position: new THREE.Vector3(-12, 0, 18.5),
      radius: 3.4,
      action: 'watch_colosseum',
      focusStat: 'inteligenciaCombate',
      accentHex: '#38bdf8',
    },
    {
      id: 'coliseu_official_duel',
      label: 'Entrar no Ringue · Duelo Oficial Nexus',
      sublabel: 'Combate 3D no Coliseu / Torneio',
      position: new THREE.Vector3(0, 1.0, 11.5),
      radius: 3.6,
      action: 'start_arena_duel',
      accentHex: '#f43f5e',
    },
  );

  // Portals
  addPortalArch(ctx, 0, 0, 30.5, Math.PI, 'Pátio Central', 'Sair do Coliseu Nexus', 'patio_central', '#fbbf24');
  addPortalArch(ctx, 29.5, 0, 0, -Math.PI * 0.5, 'Centro de Treinamento', '9 Setores de Poderes', 'centro_treinamento', '#22d3ee');
  addPortalArch(ctx, -29.5, 0, 0, Math.PI * 0.5, 'Complexo Esportivo', 'Pista 400m & Quadras', 'complexo_esportivo', '#ef4444');

  const getFloorHeightAt = (x: number, z: number): number => {
    const rS = rampS(x, z);
    if (rS !== null) return rS;
    const rN = rampN(x, z);
    if (rN !== null) return rN;
    if (Math.hypot(x, z) <= 16.0) return 1.0;
    return 0;
  };

  const coliseuBounds = { minX: -32, maxX: 32, minZ: -32, maxZ: 32 };
  buildInvisibleMapBoundaryWalls(ctx, coliseuBounds, 22);

  return {
    zoneId: 'coliseu_nexus',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 26.5),
    spawnYaw: Math.PI,
    bounds: coliseuBounds,
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, _y, z) => (Math.hypot(x, z) <= 16.5 ? 'Ringue Central do Coliseu Nexus' : 'Anel de Acesso & Arquibancadas'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -16, y: 0, z: 16, yaw: 0.8 },
      { x: 16, y: 0, z: 16, yaw: -0.8 },
      { x: -16, y: 0, z: -16, yaw: 2.3 },
      { x: 16, y: 0, z: -16, yaw: -2.3 },
    ],
    patrolWaypoints: [
      new THREE.Vector3(21, 0, 12),
      new THREE.Vector3(-21, 0, 12),
      new THREE.Vector3(-21, 0, -12),
      new THREE.Vector3(21, 0, -12),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      holoRing.rotation.y = t * 0.35;
      const orbit = t * 1.4;
      const dist = 2.6 + Math.sin(t * 3.8) * 1.6;
      f1.position.set(Math.cos(orbit) * dist, 1.1 + Math.abs(Math.sin(t * 4.5)) * 0.9, Math.sin(orbit) * dist);
      f2.position.set(-Math.cos(orbit) * dist, 1.1 + Math.abs(Math.cos(t * 4.5)) * 0.9, -Math.sin(orbit) * dist);
      const pulse = (t * 1.8) % 1;
      clashWave.scale.setScalar(0.6 + pulse * 4.2);
      clashWave.position.y = 1.2;
      (clashWave.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.78;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 11. TERRAÇO PANORÂMICO (TOPO DO EDIFÍCIO · JARDIM · GAZEBO · CIDADE 360°)
// ============================================================================
export function buildTerracoPanoramicoZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_terraco_panoramico');
  const woodTex = makeWoodFloorTex(ctx, 10, 8, '#a67649');
  const grassTex = makeGrassTex(ctx, 8, 8, '#4e9447');
  const waterTex = makeWaterCausticsTex(ctx, 3, 3, '#0ea5e9');

  // Elevated rooftop deck (42 × 32m)
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(42, 0.6, 32),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 }),
  );
  deck.position.y = -0.3;
  deck.receiveShadow = true;
  ctx.group.add(deck);

  // Perimeter ornate glass-and-gold safety parapet
  const glassRail = new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.42, roughness: 0.1 });
  const goldRail = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.8, roughness: 0.25 });
  const addFence = (w: number, d: number, x: number, z: number) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, d), glassRail);
    f.position.set(x, 0.58, z);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), goldRail);
    top.position.set(x, 1.18, z);
    ctx.group.add(f, top);
  };
  addFence(42, 0.14, 0, -15.8);
  addFence(42, 0.14, 0, 15.8);
  addFence(0.14, 32, -20.8, 0);
  addFence(0.14, 32, 20.8, 0);

  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 2, 2);

  // Rooftop raised gardens + mini koi pond (with solid colliders on tree, rocks, pond, gazebo columns, and benches!)
  const lawnL = new THREE.Mesh(new THREE.BoxGeometry(11, 0.35, 11), new THREE.MeshStandardMaterial({ map: grassTex }));
  lawnL.position.set(-12, 0.175, -6);
  ctx.group.add(lawnL);
  placeAnimeTreeWithCollider(ctx, -12.5, 0.35, -7, true, 1.18, barkTex);
  buildBoulderRock(ctx, -9.2, 0.35, -3.4, 0.95, 0.7, rockTex);
  buildBoulderRock(ctx, -15.2, 0.35, -9.5, 1.05, 0.72, rockTex);

  // Mini Koi Pond on East side (with solid water collider & decorative border rocks)
  const pondMat = new THREE.MeshStandardMaterial({ map: waterTex, color: '#38bdf8', roughness: 0.12, transparent: true, opacity: 0.88 });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4.4, 24), pondMat);
  pond.rotation.x = -Math.PI * 0.5;
  pond.position.set(11.5, 0.06, -5.5);
  ctx.group.add(pond);
  ctx.waterMeshes.push(pond);
  addBoxCollider(ctx, 11.5, -5.5, 4.1, 4.1);
  buildBoulderRock(ctx, 15.6, 0, -8.2, 1.1, 0.78, rockTex);

  // White Romantic Anime Gazebo at North Overlook (columns have colliders; center stays open for hotspot!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gx = Math.cos(a) * 3.4;
    const gz = -9.2 + Math.sin(a) * 3.4;
    const col = buildClassicalColumn(3.6, 0.18, '#f8fafc', '#eab308');
    col.position.set(gx, 0, gz);
    ctx.group.add(col);
    addBoxCollider(ctx, gx, gz, 0.35, 0.35);
  }
  const gazRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 1.7, 6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }),
  );
  gazRoof.position.set(0, 4.45, -9.2);
  ctx.group.add(gazRoof);

  // Romantic benches & night lanterns (with solid colliders!)
  ctx.group.add(buildBench(-5.5, -13.2, 0, 0, ctx), buildBench(5.5, -13.2, 0, 0, ctx));
  ctx.seatSpots.push({ x: -5.5, y: 0.45, z: -13.2, yaw: 0 }, { x: 5.5, y: 0.45, z: -13.2, yaw: 0 });
  buildCampusLamp(ctx, -16, -12, 0, true);
  buildCampusLamp(ctx, 16, -12, 0, true);
  buildCampusLamp(ctx, 0, -9.2, 0, true, 3.2);

  // 360° Distant Panoramic 3D Anime City Skyline below the rooftop!
  const skyColors = ['#334155', '#475569', '#1e293b', '#64748b'];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const dist = 56 + (i % 4) * 14;
    const h = 16 + (i * 7) % 34;
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(8 + (i % 3) * 3, h, 8 + (i % 2) * 3),
      new THREE.MeshStandardMaterial({ color: skyColors[i % skyColors.length], roughness: 0.72 }),
    );
    tower.position.set(Math.cos(a) * dist, -26 + h * 0.5, Math.sin(a) * dist);
    ctx.group.add(tower);
  }

  // Private Rooftop Story / Romance Hotspot!
  ctx.hotspots.push({
    id: 'terraco_private_moment',
    label: 'Contemplar o Horizonte · Cena Especial',
    sublabel: 'Diálogos Privados · Romance · +Foco Estratégico',
    position: new THREE.Vector3(0, 0, -9.2),
    radius: 3.2,
    action: 'rooftop_event',
    focusStat: 'inteligenciaCombate',
    accentHex: '#fb7185',
  });

  // Return Staircase Portal to Edifício Acadêmico (3º Andar)
  addPortalArch(ctx, 0, 0, 14.2, Math.PI, 'Edifício Acadêmico', 'Descer para o 3º Andar', 'edificio_academico', '#38bdf8');

  const terracoBounds = { minX: -19.8, maxX: 19.8, minZ: -14.8, maxZ: 14.8 };
  buildInvisibleMapBoundaryWalls(ctx, terracoBounds, 14);

  return {
    zoneId: 'terraco_panoramico',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 10.5),
    spawnYaw: Math.PI,
    bounds: terracoBounds,
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: () => 'Terraço Panorâmico · Topo da Academia',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -3.5, y: 0, z: -8.5, yaw: 0 },
      { x: 3.5, y: 0, z: -8.5, yaw: 0 },
      { x: -10, y: 0, z: 2, yaw: 0.6 },
    ],
    patrolWaypoints: [new THREE.Vector3(-8, 0, 4), new THREE.Vector3(8, 0, 4)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      if (pondMat.map) {
        pondMat.map.offset.x = t * 0.03;
        pondMat.map.offset.y = t * 0.02;
      }
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 12. JARDIM DOS DESPERTOS (~100×80m · LAGO · CARPAS 3D · CACHOEIRA · PONTES)
// ============================================================================
export function buildJardimDespertosZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_jardim_despertos');
  const grassTex = makeGrassTex(ctx, 20, 18, '#468a44');
  const waterTex = makeWaterCausticsTex(ctx, 6, 5, '#0284c7');
  const woodTex = makeWoodFloorTex(ctx, 6, 3, '#8f5932');

  // Expansive lush garden terrain
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 90),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }),
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  ctx.group.add(ground);

  // Shimmering Ornamental Lake (centered around x: 0, z: 0, elliptical 36 × 22m)
  const lakeMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#38bdf8',
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(17.5, 32), lakeMat);
  lake.rotation.x = -Math.PI * 0.5;
  lake.scale.set(1.25, 0.82, 1);
  lake.position.set(0, 0.06, 0);
  ctx.group.add(lake);
  ctx.waterMeshes.push(lake);

  // 10 Animated 3D Koi Fish swimming smoothly inside the ornamental lake!
  const koiList: { group: THREE.Group; rx: number; rz: number; speed: number; phase: number }[] = [];
  const koiColors = ['#f97316', '#f8fafc', '#fbbf24', '#ef4444'];
  for (let i = 0; i < 10; i++) {
    const kg = new THREE.Group();
    const kMat = new THREE.MeshStandardMaterial({ color: koiColors[i % koiColors.length], roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), kMat);
    body.rotation.x = Math.PI * 0.5;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4), kMat);
    tail.rotation.x = -Math.PI * 0.5;
    tail.position.z = -0.45;
    kg.add(body, tail);
    ctx.group.add(kg);
    koiList.push({
      group: kg,
      rx: 6 + (i % 4) * 3.1,
      rz: 4 + (i % 3) * 2.6,
      speed: 0.38 + (i % 3) * 0.14,
      phase: (i / 10) * Math.PI * 2,
    });
  }

  const barkTex = makeBarkTex(ctx, 2, 3);
  const rockTex = makeRockMountainTex(ctx, 3, 3);
  const stoneBridgeTex = makeStonePlazaTex(ctx, 4, 8, '#dad5ca', '#9e978b');
  const stoneBridgeBump = makeStoneBumpTex(ctx, 4, 8);

  // Cascading Rocky Waterfall on North Shore of the lake (multi-stone mossy crags + solid colliders!)
  for (let r = -2; r <= 2; r++) {
    buildBoulderRock(ctx, r * 3.2, 0, -16.8, 2.7 + (r === 0 ? 1.0 : 0), 1.05 + (2 - Math.abs(r)) * 0.22, rockTex);
  }
  // Scenic misty mountain peaks behind the garden sanctuary (with solid colliders!)
  buildMountainPeak(ctx, -36, -2, -52, 24, 34, rockTex, false);
  buildMountainPeak(ctx, 38, -2, -50, 26, 38, rockTex, false);
  buildMountainPeak(ctx, 2, -2, -58, 28, 42, rockTex, true);

  const waterfallMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.8), waterfallMat);
  waterfall.position.set(0, 2.9, -13.8);
  ctx.group.add(waterfall);

  // Keep player out of deep lake water outside the two walkable arched bridges (x = -6.5 and x = 7.5)!
  ctx.colliders.push(
    { minX: -20.5, maxX: -8.6, minZ: -11.5, maxZ: 11.5 },
    { minX: -4.4, maxX: 5.4, minZ: -13.2, maxZ: 13.2 },
    { minX: 9.6, maxX: 20.5, minZ: -11.5, maxZ: 11.5 },
  );

  // Two Walkable Arched Bridges spanning the lake: Wooden Bridge (West) & Stone Bridge (East)!
  const woodBridgeMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 });
  const stoneBridgeMat = new THREE.MeshStandardMaterial({ map: stoneBridgeTex, bumpMap: stoneBridgeBump, bumpScale: 0.06, roughness: 0.56 });
  const buildArchBridge = (bx: number, mat: THREE.Material) => {
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const z = THREE.MathUtils.lerp(-15.5, 15.5, t0 + 0.5 / segs);
      const archY = Math.sin(t0 * Math.PI) * 1.45;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 2.7), mat);
      plank.position.set(bx, archY + 0.12, z);
      plank.receiveShadow = true;
      ctx.group.add(plank);
    }
  };
  buildArchBridge(-6.5, woodBridgeMat);
  buildArchBridge(7.5, stoneBridgeMat);

  // Blooming Cherry Blossom Trees & Traditional Stone Lanterns (ALL with solid colliders!)
  const treeSpots: [number, number][] = [
    [-28, -22], [-34, -4], [-28, 18], [-14, 24],
    [28, -22], [34, -4], [28, 18], [14, 24],
    [-20, -24], [20, -24],
  ];
  for (const [tx, tz] of treeSpots) {
    placeAnimeTreeWithCollider(ctx, tx, 0, tz, true, 1.38, barkTex);
  }
  // Decorative mossy boulders framing the sanctuary trails
  for (const [rx, rz] of [[-32, 10], [32, 10], [-25, -14], [25, -14]]) {
    buildBoulderRock(ctx, rx, 0, rz, 1.45, 0.78, rockTex);
  }
  // Stone Lanterns along shoreline (with solid colliders!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const lx = Math.cos(a) * 24;
    const lz = Math.sin(a) * 16.5;
    buildCampusLamp(ctx, lx, lz, 0, i % 2 === 0, 2.1, '#f59e0b');
    addBoxCollider(ctx, lx, lz, 0.45, 0.45);
  }

  // Drifting Sakura Petals (InstancedMesh)
  const pCount = 100;
  const pInst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.18, 0.12),
    new THREE.MeshBasicMaterial({ color: '#fbcfe8', side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    pCount,
  );
  const pDummy = new THREE.Object3D();
  ctx.group.add(pInst);

  // Benches (with solid yaw-aware colliders!) & Meditation Hotspot
  ctx.group.add(buildBench(-22, 16, 0.6, 0, ctx), buildBench(22, 16, -0.6, 0, ctx));
  ctx.seatSpots.push({ x: -22, y: 0.45, z: 16, yaw: 0.6 }, { x: 22, y: 0.45, z: 16, yaw: -0.6 });

  ctx.hotspots.push({
    id: 'garden_meditate',
    label: 'Meditar à Beira do Lago das Carpas',
    sublabel: '+30 Energia · +Domínio de Poder · Paz Interior',
    position: new THREE.Vector3(-19.5, 0, 12.5),
    radius: 3.4,
    action: 'meditate_garden',
    energyDelta: 30,
    focusStat: 'dominioPoder',
    accentHex: '#ec4899',
  });

  // Portals
  addPortalArch(ctx, 0, 0, 34, Math.PI, 'Pátio Central', 'Voltar à Academia', 'patio_central', '#fbbf24');
  addPortalArch(ctx, -43, 0, 6, Math.PI * 0.5, 'Dormitório Ômega', 'Ala Residencial', 'dormitorio_omega', '#a855f7');
  addPortalArch(ctx, 43, 0, -14, -Math.PI * 0.5, 'Floresta de Treinamento', 'Trilha Selvagem (600×600m)', 'floresta_treinamento', '#16a34a');

  const getFloorHeightAt = (x: number, z: number): number => {
    if (z >= -15.5 && z <= 15.5 && (Math.abs(x + 6.5) <= 1.85 || Math.abs(x - 7.5) <= 1.85)) {
      const f = (z + 15.5) / 31;
      return Math.sin(f * Math.PI) * 1.45 + 0.16;
    }
    return 0;
  };

  const gardenBounds = { minX: -46, maxX: 46, minZ: -34, maxZ: 36 };
  buildInvisibleMapBoundaryWalls(ctx, gardenBounds, 20);

  return {
    zoneId: 'jardim_despertos',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 28),
    spawnYaw: Math.PI,
    bounds: gardenBounds,
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (x, _y, z) =>
      Math.abs(x + 6.5) <= 2 && Math.abs(z) <= 15
        ? 'Ponte de Madeira sobre o Lago'
        : Math.abs(x - 7.5) <= 2 && Math.abs(z) <= 15
        ? 'Ponte de Pedra · Vista da Cachoeira'
        : 'Jardim dos Despertos (100×80m)',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -24, y: 0, z: 6, yaw: 1.2 },
      { x: 24, y: 0, z: 6, yaw: -1.2 },
      { x: 0, y: 0, z: 20, yaw: Math.PI },
    ],
    patrolWaypoints: [
      new THREE.Vector3(-24, 0, 18),
      new THREE.Vector3(24, 0, 18),
      new THREE.Vector3(26, 0, -18),
      new THREE.Vector3(-26, 0, -18),
    ],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t, _dt, _period, _playerPos, particleFactor) => {
      if (lakeMat.map) {
        lakeMat.map.offset.x = t * 0.025;
        lakeMat.map.offset.y = t * 0.018;
      }
      for (const k of koiList) {
        const a = t * k.speed + k.phase;
        const nx = Math.cos(a) * k.rx;
        const nz = Math.sin(a * 1.2) * k.rz;
        const dx = -Math.sin(a) * k.rx * k.speed;
        const dz = Math.cos(a * 1.2) * k.rz * k.speed * 1.2;
        k.group.position.set(nx, 0.14, nz);
        k.group.rotation.y = Math.atan2(dx, dz);
      }
      const active = Math.max(20, Math.floor(pCount * Math.min(1, particleFactor)));
      pInst.count = active;
      for (let i = 0; i < active; i++) {
        const py = ((9 - t * (0.45 + (i % 4) * 0.12) + i) % 9 + 9) % 9 + 0.3;
        pDummy.position.set(((i * 37) % 80) - 40 + Math.sin(t + i) * 1.2, py, ((i * 53) % 60) - 30);
        pDummy.rotation.set(t + i, t * 0.7, i);
        pDummy.updateMatrix();
        pInst.setMatrixAt(i, pDummy.matrix);
      }
      pInst.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 13. ENFERMARIA NEXUS (Clean Aqua/White Medical Wing, 4 Beds, Recovery)
// ============================================================================
export function buildEnfermariaZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_enfermaria');
  const tileTex = makeMarbleTileTex(ctx, 10, 8, '#f1f5f9', '#cbd5e1');
  const medWallTex = makeWallPlasterTex(ctx, 8, 2, '#f8fafc', '#d5f3ee');

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 22),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.26 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: medWallTex, color: '#f8fafc', roughness: 0.62 });
  const aquaMat = new THREE.MeshStandardMaterial({ color: '#5eead4', roughness: 0.45 });
  const bedSheet = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.78 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.3 });

  // Clean medical walls + skylight ceiling
  const nWall = new THREE.Mesh(new THREE.BoxGeometry(28, 5.6, 0.4), wallMat);
  nWall.position.set(0, 2.8, -11);
  const sWall = nWall.clone();
  sWall.position.z = 11;
  const wWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.6, 22), wallMat);
  wWall.position.set(-14, 2.8, 0);
  const eWall = wWall.clone();
  eWall.position.x = 14;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), wallMat);
  ceil.rotation.x = Math.PI * 0.5;
  ceil.position.y = 5.6;
  ctx.group.add(nWall, sWall, wWall, eWall, ceil);

  // Aqua accent trim band along walls
  const trimN = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.55, 0.46), aquaMat);
  trimN.position.set(0, 4.9, -10.8);
  ctx.group.add(trimN);

  // 4 Articulated Medical Recovery Beds + Vital Sign Monitors
  const monitorScreens: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bz = -7.2 + i * 4.4;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.5), metalMat);
    frame.position.set(-9.5, 0.45, bz);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 1.4), bedSheet);
    mattress.position.set(-9.5, 0.82, bz);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 1.0), wallMat);
    pillow.position.set(-10.6, 1.02, bz);
    const mon = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.55, 0.72),
      new THREE.MeshBasicMaterial({ color: '#2dd4bf' }),
    );
    mon.position.set(-11.4, 1.6, bz + 1.0);
    monitorScreens.push(mon);
    ctx.group.add(frame, mattress, pillow, mon);
    ctx.colliders.push({ minX: -11.5, maxX: -7.7, minZ: bz - 0.9, maxZ: bz + 0.9 });
  }

  // Nurse Desk & Exam Counter on East Side + waiting bench & chair (with solid colliders!)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 8.5), wallMat);
  desk.position.set(8.5, 0.525, -2.5);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 8.7), aquaMat);
  deskTop.position.set(8.5, 1.08, -2.5);
  ctx.group.add(desk, deskTop);
  ctx.colliders.push({ minX: 7.2, maxX: 9.8, minZ: -7.0, maxZ: 2.0 });
  buildChairWithCollider(ctx, 10.6, 0, -2.5, -Math.PI * 0.5, '#0f766e', '#334155');
  ctx.group.add(buildBench(5.8, 7.2, Math.PI, 0, ctx));
  ctx.seatSpots.push({ x: 5.8, y: 0.45, z: 7.2, yaw: Math.PI });

  for (const lz of [-5, 5]) {
    const pl = new THREE.PointLight('#e0f2fe', 1.0, 22, 1.5);
    pl.position.set(0, 4.9, lz);
    ctx.group.add(pl);
    ctx.lampLights.push(pl);
  }

  ctx.hotspots.push({
    id: 'infirmary_full_heal',
    label: 'Tratamento & Recuperação Completa',
    sublabel: 'Restaura 100% Energia & Vitalidade após Combates',
    position: new THREE.Vector3(5.2, 0, -2.5),
    radius: 3.2,
    action: 'medical_heal',
    energyDelta: 100,
    accentHex: '#2dd4bf',
  });

  addPortalArch(ctx, 0, 0, 9.8, Math.PI, 'Edifício Acadêmico', 'Corredor do 1º Andar', 'edificio_academico', '#38bdf8');
  addPortalArch(ctx, 12.6, 0, 5.5, -Math.PI * 0.5, 'Pátio Central', 'Saída Externa', 'patio_central', '#fbbf24');

  const infBounds = { minX: -13, maxX: 13, minZ: -10, maxZ: 10 };
  buildInvisibleMapBoundaryWalls(ctx, infBounds, 8);

  return {
    zoneId: 'enfermaria',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 6.8),
    spawnYaw: Math.PI,
    bounds: infBounds,
    cameraClamp: { minX: -13.2, maxX: 13.2, minZ: -10.2, maxZ: 10.2, minY: 0.9, maxY: 5.0 },
    colliders: ctx.colliders,
    getFloorHeightAt: () => 0,
    getFloorLabelAt: () => 'Enfermaria Nexus · Ala de Recuperação',
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: 5.5, y: 0, z: -5, yaw: -1.5 },
      { x: -5.2, y: 0, z: -3, yaw: 1.5 },
    ],
    patrolWaypoints: [new THREE.Vector3(-3, 0, 3), new THREE.Vector3(3, 0, -3)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      monitorScreens.forEach((m, i) => {
        (m.material as THREE.MeshBasicMaterial).color.setHSL(0.47, 0.85, 0.5 + Math.sin(t * 4 + i) * 0.14);
      });
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}

// ============================================================================
// 14. LABORATÓRIO DE PODERES (Containment Vats, Holograms, Observation Deck & Secret Hatch)
// ============================================================================
export function buildLaboratorioPoderesZone(): BuiltCampusZone {
  const ctx = createZoneCtx('zone_laboratorio_poderes');
  const techTex = makeTechFloorTex(ctx, 14, 14, '#0c1526', '#06b6d4');

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 36),
    new THREE.MeshStandardMaterial({ map: techTex, roughness: 0.35, metalness: 0.45 }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  ctx.group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#111c33', roughness: 0.55, metalness: 0.45 });
  const addW = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    ctx.group.add(m);
  };
  addW(42, 10, 0.5, 0, 5, -18);
  addW(42, 10, 0.5, 0, 5, 18);
  addW(0.5, 10, 36, -21, 5, 0);
  addW(0.5, 10, 36, 21, 5, 0);
  addW(42, 0.4, 36, 0, 10, 0);

  // 6 Glowing Cylindrical Power Containment Chambers
  const cores: THREE.Mesh[] = [];
  const coreColors = ['#06b6d4', '#a855f7', '#f59e0b', '#ec4899', '#22c55e', '#38bdf8'];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const idx = i % 3;
    const cx = side * 14.5;
    const cz = -9 + idx * 7.5;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 5.4, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.32, roughness: 0.1 }),
    );
    glass.position.set(cx, 2.9, cz);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.55, 16), wallMat);
    capB.position.set(cx, 0.275, cz);
    const capT = capB.clone();
    capT.position.y = 5.65;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 1),
      new THREE.MeshStandardMaterial({ color: coreColors[i], emissive: coreColors[i], emissiveIntensity: 0.95 }),
    );
    core.position.set(cx, 2.9, cz);
    cores.push(core);
    ctx.group.add(glass, capB, capT, core);
    ctx.colliders.push({ minX: cx - 2.1, maxX: cx + 2.1, minZ: cz - 2.1, maxZ: cz + 2.1 });
  }

  // Central Holographic Power Signature Scanner
  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.1, 8, 32),
    new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.75 }),
  );
  holoRing.rotation.x = Math.PI * 0.5;
  holoRing.position.set(0, 2.4, -2);
  ctx.group.add(holoRing);

  // Raised North Observation Deck (walkable via stair ramp!) + Lab analysis desks & chairs with solid colliders
  const obsDeck = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 6), wallMat);
  obsDeck.position.set(0, 2.85, -14.5);
  ctx.group.add(obsDeck);
  const obsRamp = buildStaircaseRamp(ctx, -6.5, 2.6, -7.5, -11.5, 0, 3.0, 10, '#1e293b', '#06b6d4');

  // Research tables & chairs flanking center scanner (solid colliders!)
  for (const sx of [-7.8, 7.8]) {
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.2), wallMat);
    tMesh.position.set(sx, 0.45, 7.2);
    ctx.group.add(tMesh);
    addBoxCollider(ctx, sx, 7.2, 1.25, 0.65, -0.3, 2.4);
    buildChairWithCollider(ctx, sx, 0, 8.3, Math.PI, '#0284c7', '#1e293b', -0.3, 2.4);
  }

  // Hotspots
  ctx.hotspots.push({
    id: 'lab_power_eval',
    label: 'Avaliação Científica de Poder & Aura',
    sublabel: '+Domínio de Poder · +Conhecimento Científico',
    position: new THREE.Vector3(0, 0, 2.5),
    radius: 3.2,
    action: 'power_eval',
    focusStat: 'dominioPoder',
    accentHex: '#06b6d4',
  });

  // Portals (including Secret Blast Door to Subsolo Secreto!)
  addPortalArch(ctx, 0, 0, 16.5, Math.PI, 'Centro de Treinamento', 'Retornar ao Domo', 'centro_treinamento', '#22d3ee');
  addPortalArch(ctx, -19.5, 0, 12, Math.PI * 0.5, 'Biblioteca Nexus', 'Arquivos & Livros', 'biblioteca', '#eab308');
  addPortalArch(ctx, 0, 3.0, -16.8, 0, 'Subsolo Secreto', 'Elevador Restrito · Protocolo Ômega', 'subsolo_secreto', '#ef4444');

  const getFloorHeightAt = (x: number, z: number, currentY = 0): number => {
    const r = obsRamp(x, z);
    if (r !== null) return r;
    if (z <= -11.4 && Math.abs(x) <= 8.2 && currentY > 1.2) return 3.0;
    return 0;
  };

  const labBounds = { minX: -19.8, maxX: 19.8, minZ: -17.2, maxZ: 17 };
  buildInvisibleMapBoundaryWalls(ctx, labBounds, 12);

  return {
    zoneId: 'laboratorio_poderes',
    group: ctx.group,
    spawnPos: new THREE.Vector3(0, 0, 12.5),
    spawnYaw: Math.PI,
    bounds: labBounds,
    cameraClamp: { minX: -20, maxX: 20, minZ: -17.4, maxZ: 17.2, minY: 0.9, maxY: 9.2 },
    colliders: ctx.colliders,
    getFloorHeightAt,
    getFloorLabelAt: (_x, y) => (y > 1.8 ? 'Deck de Observação · Acesso ao Subsolo' : 'Laboratório de Poderes Nexus'),
    hotspots: ctx.hotspots,
    seatSpots: ctx.seatSpots,
    standingSpots: [
      { x: -6.5, y: 0, z: 2, yaw: 0.5 },
      { x: 6.5, y: 0, z: 2, yaw: -0.5 },
    ],
    patrolWaypoints: [new THREE.Vector3(-8, 0, 6), new THREE.Vector3(8, 0, 6)],
    windowGlowMats: ctx.windowGlowMats,
    lampLights: ctx.lampLights,
    lampBulbMats: ctx.lampBulbMats,
    waterMeshes: ctx.waterMeshes,
    updateDynamic: (t) => {
      holoRing.rotation.z = t * 0.8;
      holoRing.position.y = 2.4 + Math.sin(t * 2.0) * 0.25;
      cores.forEach((c, i) => {
        c.rotation.y = t * 1.1 + i;
        c.position.y = 2.9 + Math.sin(t * 1.8 + i) * 0.35;
      });
    },
    dispose: () => disposeGroupHierarchy(ctx.group, ctx.textures),
  };
}
