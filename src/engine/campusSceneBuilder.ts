import * as THREE from 'three';
import { DayPeriod, ExplorableZoneId } from '../data/campusSchedule';

export interface WalkColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ZoneHotspot {
  id: string;
  label: string;
  sublabel: string;
  position: THREE.Vector3;
  radius: number;
  action:
    | 'attend_class'
    | 'go_courtyard'
    | 'go_classroom'
    | 'go_city'
    | 'go_dorm'
    | 'open_map'
    | 'sleep_next_day'
    | 'study_desk'
    | 'start_arena_duel';
}

export interface SeatSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface StandingSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface BuiltCampusZone {
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  colliders: WalkColliderBox[];
  getFloorHeightAt: (x: number, z: number) => number;
  hotspots: ZoneHotspot[];
  seatSpots: SeatSpot[];
  professorSpot?: StandingSpot;
  standingSpots: StandingSpot[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  lampLights: THREE.PointLight[];
  lampBulbMats: THREE.MeshStandardMaterial[];
  waterMeshes: THREE.Mesh[];
  chalkboardCanvas?: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    texture: THREE.CanvasTexture;
    lastKey: string;
  };
  updateDynamic?: (t: number, dt: number, period: DayPeriod) => void;
  dispose: () => void;
}

function createCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function disposeGroupHierarchy(root: THREE.Object3D, textures: THREE.Texture[]): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  for (const t of textures) t.dispose();
}

function makeWoodFloorTexture(): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#9c6e44';
      ctx.fillRect(0, 0, w, h);
      const plankH = 16;
      for (let y = 0; y < h; y += plankH) {
        const shade = (y / plankH) % 2 === 0 ? '#a9794c' : '#8f623a';
        ctx.fillStyle = shade;
        ctx.fillRect(0, y, w, plankH - 1);
        ctx.fillStyle = '#6c4627';
        ctx.fillRect(0, y + plankH - 1, w, 1);
        const offset = ((y / plankH) % 2) * 32;
        for (let x = offset; x < w; x += 64) {
          ctx.fillRect(x, y, 1, plankH);
        }
      }
    },
    6,
    6,
  );
}

function makeStoneTileTexture(baseHex = '#b8b3a6', groutHex = '#8d877a'): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      const sz = 32;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          const alt = ((x + y) / sz) % 2 === 0;
          ctx.fillStyle = alt ? baseHex : '#aba699';
          ctx.fillRect(x + 1, y + 1, sz - 2, sz - 2);
          ctx.strokeStyle = groutHex;
          ctx.strokeRect(x + 0.5, y + 0.5, sz - 1, sz - 1);
        }
      }
    },
    8,
    8,
  );
}

function makeNexusCrestTexture(): THREE.CanvasTexture {
  return createCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#142440';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(w / 2, 18);
    ctx.lineTo(w - 22, 36);
    ctx.lineTo(w - 26, 86);
    ctx.lineTo(w / 2, h - 16);
    ctx.lineTo(26, 86);
    ctx.lineTo(22, 36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', w / 2, h / 2 + 4);
  });
}

function makeSignTexture(title: string, bgHex: string, fgHex = '#ffffff'): THREE.CanvasTexture {
  return createCanvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, h / 2 + 1);
  });
}

export function paintClassroomChalkboard(
  canvasObj: NonNullable<BuiltCampusZone['chalkboardCanvas']>,
  clockStr: string,
  slotTitle: string,
  professor: string,
  isClass: boolean,
): void {
  const key = `${clockStr.slice(0, 4)}|${slotTitle}|${isClass}`;
  if (canvasObj.lastKey === key) return;
  canvasObj.lastKey = key;

  const { ctx, canvas, texture } = canvasObj;
  const w = canvas.width;
  const h = canvas.height;

  // Classic Yu-Gi-Oh! GX Tag Force deep slate-green lecture blackboard
  ctx.fillStyle = '#18382c';
  ctx.fillRect(0, 0, w, h);

  // Subtle chalk dust & grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = 32; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Top Header Bar
  ctx.fillStyle = '#0f261e';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ACADEMIA NEXUS · AUDITÓRIO PRINCIPAL', 22, 29);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(clockStr, w - 22, 30);

  // Main Lesson Heading
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(slotTitle, 24, 90);

  ctx.fillStyle = isClass ? '#86efac' : '#cbd5e1';
  ctx.font = '18px sans-serif';
  ctx.fillText(
    isClass
      ? `Instrutor: ${professor}   ·   Aula em andamento`
      : 'Sala aberta para estudo livre e revisão tática',
    24,
    122,
  );

  // Diagram / Chalk Formulas (Physics of Powers & Tactical Vectors)
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(125, 200, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(72, 200);
  ctx.lineTo(178, 200);
  ctx.moveTo(125, 146);
  ctx.lineTo(125, 254);
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = '16px monospace';
  ctx.fillText('F_mag = q · (v × B)', 210, 178);
  ctx.fillText('E_desperto = α · Domínio² + Foco', 210, 208);
  ctx.fillText('Regra Nexus: Controle > Força Bruta', 210, 238);

  texture.needsUpdate = true;
}

/**
 * Helper: Builds a low-poly tropical palm tree (multi-part composite)
 */
function buildPalmTree(trunkMat: THREE.Material, leafMat: THREE.Material, height = 4.2): THREE.Group {
  const g = new THREE.Group();
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const segH = height / segs;
    const rBot = 0.24 - i * 0.03;
    const rTop = 0.2 - i * 0.03;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.05, 6), trunkMat);
    seg.position.set(Math.sin(i * 0.35) * 0.18, segH * i + segH * 0.5, Math.cos(i * 0.2) * 0.12);
    seg.rotation.z = -i * 0.05;
    seg.castShadow = true;
    g.add(seg);
  }
  const crown = new THREE.Group();
  crown.position.set(0.32, height, 0.12);
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 1.85), leafMat);
    frond.position.set(Math.sin(ang) * 0.9, -0.1, Math.cos(ang) * 0.9);
    frond.rotation.y = ang;
    frond.rotation.x = 0.38;
    frond.castShadow = true;
    crown.add(frond);
  }
  g.add(crown);
  return g;
}

/**
 * Helper: Builds a campus street lamppost with glowing bulb
 */
function buildLamppost(
  poleMat: THREE.Material,
  bulbMat: THREE.MeshStandardMaterial,
  addLight: boolean,
  lampLights: THREE.PointLight[],
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.45, 6), poleMat);
  base.position.y = 0.225;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 6), poleMat);
  pole.position.y = 2.0;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 6), poleMat);
  cap.position.y = 4.05;
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), bulbMat);
  bulb.position.y = 3.78;
  g.add(base, pole, bulb, cap);
  if (addLight) {
    const pt = new THREE.PointLight('#fbbf24', 0, 14, 1.5);
    pt.position.y = 3.7;
    g.add(pt);
    lampLights.push(pt);
  }
  return g;
}

/**
 * 1. FULL 3D AERIAL DIORAMA — ILHA DA ACADEMIA NEXUS (Yu-Gi-Oh! GX Tag Force PS2 Style!)
 */
export function buildIslandOverviewScene(): BuiltCampusZone {
  const group = new THREE.Group();
  group.name = 'Ilha_Academia_Nexus_TagForce';
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const waterMeshes: THREE.Mesh[] = [];

  // 1) Expansive shimmering Ocean
  const oceanTex = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#0e6ba8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1888c7';
      for (let i = 0; i < 48; i++) {
        ctx.fillRect((i * 29) % w, (i * 19) % h, 14, 3);
      }
      ctx.fillStyle = '#38bdf8';
      for (let i = 0; i < 26; i++) {
        ctx.fillRect((i * 41 + 9) % w, (i * 27 + 5) % h, 9, 2);
      }
    },
    18,
    18,
  );
  textures.push(oceanTex);

  const oceanMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    roughness: 0.3,
    metalness: 0.15,
    flatShading: true,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 18, 18), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0;
  ocean.receiveShadow = true;
  group.add(ocean);
  waterMeshes.push(ocean);

  // Sandy beach ring around the island
  const sandMat = new THREE.MeshStandardMaterial({ color: '#e7cf98', roughness: 0.9, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({ color: '#3b8c4c', roughness: 0.88, flatShading: true });
  const grassHighMat = new THREE.MeshStandardMaterial({ color: '#2f7440', roughness: 0.88, flatShading: true });
  const cliffMat = new THREE.MeshStandardMaterial({ color: '#5c534a', roughness: 0.92, flatShading: true });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#d4cfc2', roughness: 0.82, flatShading: true });

  // Main Island Beach & Green Landmass (Multi-tiered Tag Force Duel Academy Island silhouette!)
  const beachBase = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 22.8, 0.7, 14), sandMat);
  beachBase.position.set(-1.5, 0.25, 1.5);
  beachBase.scale.set(1.18, 1, 0.95);
  beachBase.receiveShadow = true;
  group.add(beachBase);

  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(18.2, 20.2, 1.6, 14), grassMat);
  islandBase.position.set(-1.2, 1.0, 0.8);
  islandBase.scale.set(1.14, 1, 0.92);
  islandBase.receiveShadow = true;
  group.add(islandBase);

  // Upper Academy Plateau (North/Center)
  const academyPlateau = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 13.8, 2.2, 12), grassHighMat);
  academyPlateau.position.set(0.5, 2.5, -4.2);
  academyPlateau.scale.set(1.12, 1, 0.95);
  academyPlateau.receiveShadow = true;
  group.add(academyPlateau);

  // Volcanic / Mountain Peak behind the Academy (iconic GX Island backdrop!)
  const volcanoBase = new THREE.Mesh(new THREE.ConeGeometry(8.6, 9.5, 9), cliffMat);
  volcanoBase.position.set(3.2, 6.2, -14.5);
  volcanoBase.castShadow = true;
  volcanoBase.receiveShadow = true;
  group.add(volcanoBase);

  const volcanoRidgeL = new THREE.Mesh(new THREE.ConeGeometry(6.2, 6.8, 7), grassHighMat);
  volcanoRidgeL.position.set(-5.8, 4.8, -13.5);
  volcanoRidgeL.castShadow = true;
  group.add(volcanoRidgeL);

  const volcanoCap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, 1.2, 8), cliffMat);
  volcanoCap.position.set(3.2, 10.6, -14.5);
  group.add(volcanoCap);

  // =========================================================================
  // GIANT ACADEMIA NEXUS CITADEL (Monumental Tag Force Main Building + Dome!)
  // =========================================================================
  const whiteStoneMat = new THREE.MeshStandardMaterial({ color: '#ece9e1', roughness: 0.55, flatShading: true });
  const blueRoofMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.42, metalness: 0.2, flatShading: true });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.32, metalness: 0.65, flatShading: true });
  const windowGlow = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#38bdf8',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  windowGlowMats.push(windowGlow);

  const academyGroup = new THREE.Group();
  academyGroup.position.set(0, 3.6, -5.2);

  // Massive stepped base platform + Grand Staircase
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.2, 8.2), whiteStoneMat);
  basePlinth.position.y = 0.6;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  academyGroup.add(basePlinth);

  // Grand staircase connecting Courtyard to Academy
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.4 - s * 0.2, 0.45, 1.0), roadMat);
    step.position.set(0, -0.25 - s * 0.42, 4.5 + s * 0.72);
    academyGroup.add(step);
  }

  // Main Central Hall & Colossal Blue-Glass Dome (Tag Force signature!)
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 6.2), whiteStoneMat);
  mainHall.position.set(0, 2.8, 0);
  mainHall.castShadow = true;
  academyGroup.add(mainHall);

  const domeRing = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.55, 0.7, 14), goldTrimMat);
  domeRing.position.set(0, 4.85, 0);
  academyGroup.add(domeRing);

  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    blueRoofMat,
  );
  mainDome.position.set(0, 4.95, 0);
  mainDome.castShadow = true;
  academyGroup.add(mainDome);

  const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 6), goldTrimMat);
  domeSpire.position.set(0, 8.6, 0);
  academyGroup.add(domeSpire);

  // Glowing Front Windows & Nexus Emblem on Giant School Facade
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.1, 0.2), windowGlow);
  frontGlass.position.set(0, 2.75, 3.12);
  academyGroup.add(frontGlass);

  const crestTex = makeNexusCrestTexture();
  textures.push(crestTex);
  const crestPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({ map: crestTex }),
  );
  crestPlate.position.set(0, 4.15, 3.22);
  academyGroup.add(crestPlate);

  // Left & Right Giant Academic Wings with Blue Pitched Roofs & Twin Spires
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 4.8), whiteStoneMat);
    wing.position.set(side * 5.6, 2.4, 0.3);
    wing.castShadow = true;
    academyGroup.add(wing);

    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.5, 4), blueRoofMat);
    wingRoof.position.set(side * 5.6, 4.5, 0.3);
    wingRoof.rotation.y = Math.PI / 4;
    academyGroup.add(wingRoof);

    const wingWin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 0.2), windowGlow);
    wingWin.position.set(side * 5.6, 2.5, 2.72);
    academyGroup.add(wingWin);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.98, 5.2, 8), whiteStoneMat);
    tower.position.set(side * 8.1, 3.2, -0.4);
    tower.castShadow = true;
    academyGroup.add(tower);

    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.0, 8), blueRoofMat);
    towerRoof.position.set(side * 8.1, 6.7, -0.4);
    academyGroup.add(towerRoof);
  }

  // Central Tall Director's Tower (Torre do Conselho) behind the dome
  const dirTower = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 6.8, 8), whiteStoneMat);
  dirTower.position.set(0, 4.6, -2.9);
  dirTower.castShadow = true;
  academyGroup.add(dirTower);
  const dirRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 8), goldTrimMat);
  dirRoof.position.set(0, 9.1, -2.9);
  academyGroup.add(dirRoof);

  group.add(academyGroup);

  // =========================================================================
  // PÁTIO CENTRAL (Courtyard Plaza + Central Fountain)
  // =========================================================================
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.1, 0.22, 12), roadMat);
  plaza.position.set(0, 1.9, 3.4);
  plaza.receiveShadow = true;
  group.add(plaza);

  const fountainPool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.45, 0.38, 10),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25 }),
  );
  fountainPool.position.set(0, 2.15, 3.4);
  group.add(fountainPool);

  // =========================================================================
  // ESTÁDIO / ARENA NEXUS (East Wing Colosseum)
  // =========================================================================
  const arenaGroup = new THREE.Group();
  arenaGroup.position.set(10.8, 1.9, 1.4);
  const arenaWall = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 2.1, 14), whiteStoneMat);
  arenaWall.position.y = 1.05;
  arenaWall.castShadow = true;
  const arenaRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.34, 6, 14),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, flatShading: true }),
  );
  arenaRim.rotation.x = Math.PI / 2;
  arenaRim.position.y = 2.15;
  arenaGroup.add(arenaWall, arenaRim);
  group.add(arenaGroup);

  // =========================================================================
  // DORMITÓRIOS ALFA (Azul) & ÔMEGA (Roxo) & BIBLIOTECA (Teal)
  // =========================================================================
  const buildMiniCampusBuilding = (
    x: number,
    y: number,
    z: number,
    roofHex: string,
    w: number,
    h: number,
    d: number,
  ) => {
    const b = new THREE.Group();
    b.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whiteStoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.35, 4),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.45, flatShading: true }),
    );
    roof.position.y = h + 0.65;
    roof.rotation.y = Math.PI / 4;
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.42, d + 0.08), windowGlow);
    win.position.y = h * 0.52;
    b.add(body, roof, win);
    group.add(b);
  };

  buildMiniCampusBuilding(-9.8, 1.85, -1.2, '#2563eb', 3.6, 2.2, 2.8); // Dormitório Alfa
  buildMiniCampusBuilding(10.4, 2.2, -7.8, '#7e22ce', 3.8, 2.4, 2.9); // Dormitório Ômega
  buildMiniCampusBuilding(-6.8, 3.6, -8.8, '#0d9488', 3.4, 2.1, 3.0); // Biblioteca & Lab

  // =========================================================================
  // CIDADE DA ILHA (South-West Coastal City + Harbor Pier + Boats + Lighthouse)
  // =========================================================================
  const cityGround = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.35, 9.2),
    new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.85, flatShading: true }),
  );
  cityGround.position.set(-11.2, 1.72, 9.8);
  cityGround.receiveShadow = true;
  group.add(cityGround);

  // Connecting road between Academy Courtyard and Island City
  const roadBridge = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 1.8), roadMat);
  roadBridge.position.set(-5.6, 1.84, 6.8);
  roadBridge.rotation.y = -0.52;
  group.add(roadBridge);

  const cityPalette = ['#e11d48', '#f97316', '#0284c7', '#eab308', '#14b8a6', '#d97706', '#6366f1'];
  const cityBlocks: [number, number, number, number, number][] = [
    [-14.8, 7.2, 2.0, 2.6, 1.9],
    [-12.2, 6.8, 2.2, 3.4, 2.0],
    [-9.5, 7.2, 1.9, 2.3, 1.8],
    [-15.0, 10.2, 2.1, 2.9, 2.2],
    [-12.4, 11.8, 2.4, 2.1, 1.9],
    [-9.2, 11.4, 2.2, 3.0, 2.1],
    [-7.1, 9.5, 1.8, 2.4, 1.8],
    [-14.4, 13.0, 2.2, 2.2, 1.7],
  ];
  cityBlocks.forEach(([bx, bz, bw, bh, bd], idx) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.72, flatShading: true }),
    );
    body.position.set(bx, 1.9 + bh / 2, bz);
    body.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.16, 0.36, bd + 0.16),
      new THREE.MeshStandardMaterial({ color: cityPalette[idx % cityPalette.length], roughness: 0.55 }),
    );
    roof.position.set(bx, 1.9 + bh + 0.18, bz);
    const win = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, bh * 0.45, bd + 0.08), windowGlow);
    win.position.set(bx, 1.9 + bh * 0.55, bz);
    group.add(body, roof, win);
  });

  // Harbor Wooden Pier & Moored Ferry Boat (Cais do Porto)
  const dockMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.85, flatShading: true });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 6.5), dockMat);
  pier.position.set(-3.2, 0.85, 15.2);
  group.add(pier);

  const boatHull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 3.0), whiteStoneMat);
  boatHull.position.set(-0.9, 0.35, 16.4);
  const boatCabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 1.3), blueRoofMat);
  boatCabin.position.set(-0.9, 0.82, 16.1);
  group.add(boatHull, boatCabin);

  // Coastal Lighthouse near Porto
  const lighthouse = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 4.4, 8), whiteStoneMat);
  lighthouse.position.set(3.2, 2.5, 12.6);
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.68, 1.3, 8),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 }),
  );
  lhStripe.position.set(3.2, 2.8, 12.6);
  const lhBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.6 }),
  );
  lhBeacon.position.set(3.2, 4.95, 12.6);
  lampBulbMats.push(lhBeacon.material as THREE.MeshStandardMaterial);
  group.add(lighthouse, lhStripe, lhBeacon);

  // Tropical Forest Trees (InstancedMesh for crisp performance!)
  const treePositions: [number, number, number, number][] = [
    [-12, 1.8, -6.5, 1.1],
    [-13.5, 1.8, -4.5, 0.9],
    [-11.5, 1.8, 2.5, 1.0],
    [-4.5, 1.8, 8.2, 0.95],
    [5.8, 1.8, 6.8, 1.05],
    [8.2, 1.8, 7.6, 0.9],
    [13.4, 1.8, -2.8, 1.1],
    [14.8, 1.8, -4.8, 0.95],
    [6.5, 3.6, -10.4, 1.15],
    [-2.5, 3.6, -11.5, 1.05],
    [-9.5, 2.6, -9.8, 1.0],
    [1.8, 1.8, 9.6, 0.92],
    [4.4, 1.8, 9.2, 1.08],
    [9.4, 1.8, 5.2, 0.88],
    [-6.2, 1.8, 2.2, 0.94],
    [6.6, 1.8, -1.8, 1.0],
  ];
  const crownGeo = new THREE.ConeGeometry(0.95, 2.1, 6);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#1f6e3d', roughness: 0.85, flatShading: true });
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.0, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.9 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const dummy = new THREE.Object3D();
  treePositions.forEach(([tx, ty, tz, sc], i) => {
    dummy.position.set(tx, ty + 0.5 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, ty + 1.8 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  crowns.computeBoundingSphere();
  trunks.computeBoundingSphere();
  group.add(trunks, crowns);

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, 0),
    spawnYaw: 0,
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
    colliders: [],
    getFloorHeightAt: () => 0,
    hotspots: [],
    seatSpots: [],
    standingSpots: [],
    windowGlowMats,
    lampLights,
    lampBulbMats,
    waterMeshes,
    updateDynamic: (t, dt) => {
      oceanTex.offset.x = (oceanTex.offset.x + dt * 0.03) % 1;
      oceanTex.offset.y = (oceanTex.offset.y + dt * 0.015) % 1;
      boatHull.position.y = 0.35 + Math.sin(t * 2.2) * 0.07;
      boatCabin.position.y = 0.82 + Math.sin(t * 2.2) * 0.07;
    },
    dispose: () => disposeGroupHierarchy(group, textures),
  };
}

/**
 * 2. SALA DE AULA DA ACADEMIA NEXUS — ESTILO YU-GI-OH! GX TAG FORCE (PS2)
 * Stepped amphitheater lecture hall with tiered desks, raised professor podium,
 * dynamic chalkboard, tall sunlit arched windows, and walkable aisles & stairs!
 */
export function buildTagForceClassroomScene(): BuiltCampusZone {
  const group = new THREE.Group();
  group.name = 'Sala_Aula_TagForce';
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const colliders: WalkColliderBox[] = [];
  const seatSpots: SeatSpot[] = [];
  const standingSpots: StandingSpot[] = [];

  const woodTex = makeWoodFloorTexture();
  textures.push(woodTex);
  const crestTex = makeNexusCrestTexture();
  textures.push(crestTex);

  const floorMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72 });
  const wallCreamMat = new THREE.MeshStandardMaterial({ color: '#e9e2d0', roughness: 0.82 });
  const wainscotMat = new THREE.MeshStandardMaterial({ color: '#6b4628', roughness: 0.75 });
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: '#8a5930', roughness: 0.65 });
  const deskTopMat = new THREE.MeshStandardMaterial({ color: '#b5814b', roughness: 0.55 });
  const chairBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.6 });
  const metalDarkMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.5 });
  const trimGoldMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.4, metalness: 0.45 });

  // Main Lower Front Floor (z: -9.5 .. -2.8)
  const frontFloor = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.3, 7.2), floorMat);
  frontFloor.position.set(0, -0.15, -6.1);
  frontFloor.receiveShadow = true;
  group.add(frontFloor);

  // 4 Stepped Amphitheater Tiers (Classic Duel Academy Lecture Hall from Tag Force!)
  const tierDefs = [
    { zStart: -2.6, zEnd: 0.1, y: 0.34 },
    { zStart: 0.1, zEnd: 2.8, y: 0.68 },
    { zStart: 2.8, zEnd: 5.5, y: 1.02 },
    { zStart: 5.5, zEnd: 8.6, y: 1.36 },
  ];

  tierDefs.forEach((tier, tierIdx) => {
    const depth = tier.zEnd - tier.zStart;
    const zCenter = (tier.zStart + tier.zEnd) / 2;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(21.4, tier.y + 0.3, depth), floorMat);
    slab.position.set(0, tier.y / 2 - 0.15, zCenter);
    slab.receiveShadow = true;
    group.add(slab);

    // Warm dark wood stair riser strip along the front edge of each tier
    const riser = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.08, 0.08), wainscotMat);
    riser.position.set(0, tier.y - 0.02, tier.zStart + 0.04);
    group.add(riser);

    // Left & Right Long Tag Force Lecture Desks on each tier (leaving central stairs x in [-1.55, 1.55] and side aisles x < -8.6 / x > 8.6 clear!)
    for (const side of [-1, 1]) {
      const deskX = side * 5.1;
      const deskZ = tier.zStart + 0.72;
      const deskW = 6.6;

      // Continuous desk front modesty panel & writing surface
      const deskBody = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.74, 0.56), deskWoodMat);
      deskBody.position.set(deskX, tier.y + 0.37, deskZ);
      deskBody.castShadow = true;
      deskBody.receiveShadow = true;
      group.add(deskBody);

      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskW + 0.12, 0.08, 0.72), deskTopMat);
      deskTop.position.set(deskX, tier.y + 0.76, deskZ + 0.05);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      group.add(deskTop);

      // Register walkable collision box around the desk bench so Pedro walks smoothly around aisles!
      colliders.push({
        minX: deskX - deskW / 2 - 0.18,
        maxX: deskX + deskW / 2 + 0.18,
        minZ: deskZ - 0.4,
        maxZ: deskZ + 0.45,
      });

      // 3 Chairs + Notebooks + Exact Seat Coordinates per side per tier (24 total seats!)
      for (let s = -1; s <= 1; s++) {
        const seatX = deskX + s * 2.05;
        const chairZ = deskZ + 0.72;

        const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), chairBlueMat);
        chairSeat.position.set(seatX, tier.y + 0.44, chairZ);
        const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.08), chairBlueMat);
        chairBack.position.set(seatX, tier.y + 0.72, chairZ + 0.24);
        const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.44, 5), metalDarkMat);
        chairLeg.position.set(seatX, tier.y + 0.22, chairZ);
        group.add(chairSeat, chairBack, chairLeg);

        // Little notebook on desk
        if ((tierIdx + s + 5) % 2 === 0) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.04, 0.28),
            new THREE.MeshStandardMaterial({ color: s === 0 ? '#f8fafc' : '#fde68a', roughness: 0.8 }),
          );
          book.position.set(seatX + 0.12, tier.y + 0.82, deskZ + 0.05);
          book.rotation.y = (s * 0.15);
          group.add(book);
        }

        // Leave Pedro's front-left seat empty so Pedro can walk up to it or watch classmates around him
        const isPedroOwnSeat = tierIdx === 0 && side === -1 && s === 1;
        if (!isPedroOwnSeat) {
          seatSpots.push({
            x: seatX,
            y: tier.y,
            z: chairZ - 0.04,
            yaw: Math.PI, // facing front blackboard (-Z)
          });
        }
      }
    }
  });

  // Elevated Professor Stage & Podium at the Front
  const podiumStage = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 2.5), wainscotMat);
  podiumStage.position.set(0, 0.11, -7.8);
  podiumStage.receiveShadow = true;
  group.add(podiumStage);

  const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 0.72), deskWoodMat);
  lectern.position.set(0, 0.77, -7.1);
  lectern.castShadow = true;
  const lecternTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.84), deskTopMat);
  lecternTop.position.set(0, 1.34, -7.1);
  lecternTop.rotation.x = 0.12;
  group.add(lectern, lecternTop);
  colliders.push({ minX: -0.75, maxX: 0.75, minZ: -7.55, maxZ: -6.65 });

  // Dynamic Giant Tag Force Chalkboard on Front Wall
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = 768;
  cbCanvas.height = 288;
  const cbCtx = cbCanvas.getContext('2d')!;
  const cbTex = new THREE.CanvasTexture(cbCanvas);
  cbTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(cbTex);

  const chalkboardObj = { canvas: cbCanvas, ctx: cbCtx, texture: cbTex, lastKey: '' };
  paintClassroomChalkboard(chalkboardObj, '08:15', '1ª Aula: Física dos Poderes', 'Prof. Jack', true);

  const cbFrame = new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.45, 0.18), wainscotMat);
  cbFrame.position.set(0, 2.75, -9.25);
  const cbSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(8.95, 3.1),
    new THREE.MeshBasicMaterial({ map: cbTex }),
  );
  cbSurface.position.set(0, 2.75, -9.14);
  group.add(cbFrame, cbSurface);

  // Nexus Crest Banners flanking the Chalkboard
  for (const side of [-1, 1]) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.2),
      new THREE.MeshBasicMaterial({ map: crestTex }),
    );
    banner.position.set(side * 6.8, 3.1, -9.18);
    group.add(banner);
  }

  // Room Walls (Front, Back, Left with Tall Arched Windows, Right with Double Exit Doors)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(21.8, 6.8, 0.4), wallCreamMat);
  frontWall.position.set(0, 3.2, -9.5);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(21.8, 6.8, 0.4), wallCreamMat);
  backWall.position.set(0, 3.2, 8.8);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.8, 18.7), wallCreamMat);
  rightWall.position.set(10.7, 3.2, -0.35);
  const leftWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 18.7), wainscotMat);
  leftWallLower.position.set(-10.7, 0.75, -0.35);
  const leftWallUpper = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 18.7), wallCreamMat);
  leftWallUpper.position.set(-10.7, 5.95, -0.35);
  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(21.8, 0.35, 18.7),
    new THREE.MeshStandardMaterial({ color: '#ddd5c2', roughness: 0.9 }),
  );
  ceiling.position.set(0, 6.65, -0.35);
  group.add(frontWall, backWall, rightWall, leftWallLower, leftWallUpper, ceiling);

  // Tall Tag Force Panoramic Windows on Left Wall (glow according to Morning / Sunset / Night!)
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#7dd3fc',
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  windowGlowMats.push(winGlowMat);

  for (let w = 0; w < 4; w++) {
    const wz = -6.2 + w * 4.2;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.7), wallCreamMat);
    pillar.position.set(-10.6, 3.1, wz - 2.1);
    group.add(pillar);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.7, 3.2), winGlowMat);
    glass.position.set(-10.65, 3.35, wz);
    group.add(glass);

    // Window mullions
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.7, 0.12), wainscotMat);
    mullionV.position.set(-10.55, 3.35, wz);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 3.2), wainscotMat);
    mullionH.position.set(-10.55, 3.35, wz);
    group.add(mullionV, mullionH);
  }

  // Double Wooden Exit Door on Front-Right Wall (leading back to Courtyard / Island Map)
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.8, 2.2), wainscotMat);
  exitFrame.position.set(10.45, 1.4, -5.2);
  const exitSignTex = makeSignTexture('SAÍDA · PÁTIO', '#1e3a8a', '#fde047');
  textures.push(exitSignTex);
  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.42),
    new THREE.MeshBasicMaterial({ map: exitSignTex }),
  );
  exitSign.position.set(10.42, 3.15, -5.2);
  exitSign.rotation.y = -Math.PI / 2;
  group.add(exitFrame, exitSign);

  // Warm Ceiling Pendant Lamps
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fde68a',
    emissiveIntensity: 0.7,
  });
  lampBulbMats.push(bulbMat);
  for (const lx of [-4.8, 4.8]) {
    for (const lz of [-4.6, 1.8]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 5), metalDarkMat);
      rod.position.set(lx, 5.95, lz);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 8), trimGoldMat);
      shade.position.set(lx, 5.35, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bulbMat);
      bulb.position.set(lx, 5.18, lz);
      group.add(rod, shade, bulb);
    }
  }
  const roomLightA = new THREE.PointLight('#fff3d6', 2.4, 24, 1.2);
  roomLightA.position.set(0, 5.0, -3.5);
  const roomLightB = new THREE.PointLight('#fff3d6', 2.2, 24, 1.2);
  roomLightB.position.set(0, 5.3, 3.6);
  group.add(roomLightA, roomLightB);
  lampLights.push(roomLightA, roomLightB);

  // Standing spots for chatting outside class hours
  standingSpots.push(
    { x: -3.4, y: 0, z: -4.4, yaw: 0.5 },
    { x: 3.6, y: 0, z: -4.6, yaw: -0.6 },
    { x: 0.1, y: 0.34, z: -1.4, yaw: Math.PI },
    { x: -8.9, y: 0.34, z: -1.0, yaw: 1.4 },
    { x: 8.8, y: 0.68, z: 1.4, yaw: -1.3 },
    { x: 0.0, y: 1.02, z: 4.1, yaw: Math.PI },
    { x: -7.2, y: 0, z: -5.4, yaw: 0.8 },
    { x: 6.4, y: 0, z: -4.2, yaw: -0.9 },
  );

  // Smooth stepped floor height function so Pedro climbs the amphitheater stairs!
  const getFloorHeightAt = (_x: number, z: number): number => {
    if (z < -2.6) {
      if (z < -6.55 && Math.abs(_x) < 4.8) return 0.22; // Professor podium stage
      return 0;
    }
    if (z < 0.1) return 0.34;
    if (z < 2.8) return 0.68;
    if (z < 5.5) return 1.02;
    return 1.36;
  };

  const hotspots: ZoneHotspot[] = [
    {
      id: 'chalkboard_class',
      label: 'Lousa / Assistir Aula',
      sublabel: 'Acompanhar aula do Prof. Jack e ganhar XP para Pedro',
      position: new THREE.Vector3(0, 0.22, -5.6),
      radius: 2.7,
      action: 'attend_class',
    },
    {
      id: 'exit_courtyard',
      label: 'Sair para o Pátio Central',
      sublabel: 'Explorar o pátio da Academia Nexus',
      position: new THREE.Vector3(9.4, 0, -5.2),
      radius: 2.3,
      action: 'go_courtyard',
    },
    {
      id: 'open_island_map',
      label: 'Abrir Mapa da Ilha',
      sublabel: 'Ver todos os alunos espalhados pela ilha',
      position: new THREE.Vector3(0, 1.36, 7.6),
      radius: 2.5,
      action: 'open_map',
    },
  ];

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, -4.1),
    spawnYaw: Math.PI, // Facing Professor & Blackboard
    bounds: { minX: -9.8, maxX: 9.8, minZ: -8.2, maxZ: 8.1 },
    colliders,
    getFloorHeightAt,
    hotspots,
    seatSpots,
    professorSpot: { x: 0.9, y: 0.22, z: -7.6, yaw: 0 },
    standingSpots,
    windowGlowMats,
    lampLights,
    lampBulbMats,
    waterMeshes: [],
    chalkboardCanvas: chalkboardObj,
    dispose: () => disposeGroupHierarchy(group, textures),
  };
}

/**
 * 3. PÁTIO CENTRAL DA ACADEMIA NEXUS (Explorable 3D Courtyard in front of the Giant School!)
 */
export function buildAcademyCourtyardScene(): BuiltCampusZone {
  const group = new THREE.Group();
  group.name = 'Patio_Central_Academia';
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const colliders: WalkColliderBox[] = [];

  const stoneTex = makeStoneTileTexture('#c8c2b4', '#9e9788');
  textures.push(stoneTex);
  const crestTex = makeNexusCrestTexture();
  textures.push(crestTex);

  // Extended green island grass beyond the playable plaza (natural outdoor perimeter!)
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: '#3b8c4c', roughness: 0.92 }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.06;
  grass.receiveShadow = true;
  group.add(grass);

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.16, 24),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.8 }),
  );
  plaza.position.set(0, -0.08, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Colossal Giant Academy Nexus Main Building Facade towering behind (-Z)!
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#eeebe3', roughness: 0.58, flatShading: true });
  const blueMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.42, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.55 });
  const winGlow = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#38bdf8',
    emissiveIntensity: 0.35,
  });
  windowGlowMats.push(winGlow);

  const mainFacade = new THREE.Mesh(new THREE.BoxGeometry(26, 11.5, 6), whiteMat);
  mainFacade.position.set(0, 5.75, -14.8);
  mainFacade.castShadow = true;
  group.add(mainFacade);

  const giantDome = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    blueMat,
  );
  giantDome.position.set(0, 11.4, -14.8);
  group.add(giantDome);

  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({ map: crestTex }),
  );
  crest.position.set(0, 7.6, -11.72);
  group.add(crest);

  // Grand Entryway Pillars & Doors to Classroom
  for (const px of [-4.2, -2.4, 2.4, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.2, 8), whiteMat);
    col.position.set(px, 3.1, -11.4);
    col.castShadow = true;
    group.add(col);
  }
  const grandDoor = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 4.2, 0.3),
    new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.7 }),
  );
  grandDoor.position.set(0, 2.1, -11.75);
  group.add(grandDoor);

  const hallSignTex = makeSignTexture('ENTRADA · SALAS DE AULA', '#1e3a8a', '#fde047');
  textures.push(hallSignTex);
  const hallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 0.9),
    new THREE.MeshBasicMaterial({ map: hallSignTex }),
  );
  hallSign.position.set(0, 4.9, -11.65);
  group.add(hallSign);

  // Facade windows
  for (const wx of [-9.0, -6.5, 6.5, 9.0]) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.4, 0.2), winGlow);
    wMesh.position.set(wx, 6.2, -11.74);
    group.add(wMesh);
  }

  // Ornate Central Water Fountain
  const fountainOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 0.65, 12), whiteMat);
  fountainOuter.position.set(0, 0.32, -0.5);
  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.05, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, metalness: 0.2 }),
  );
  fountainWater.position.set(0, 0.62, -0.5);
  const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 2.1, 8), whiteMat);
  fountainPillar.position.set(0, 1.35, -0.5);
  const fountainTop = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), goldMat);
  fountainTop.position.set(0, 2.55, -0.5);
  group.add(fountainOuter, fountainWater, fountainPillar, fountainTop);
  waterMeshes.push(fountainWater);
  colliders.push({ minX: -2.6, maxX: 2.6, minZ: -3.1, maxZ: 2.1 });

  // Palm Trees & Lampposts bordering the Courtyard
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#784824', roughness: 0.9, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.82, flatShading: true });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fbbf24', emissiveIntensity: 0.3 });
  lampBulbMats.push(bulbMat);

  for (const [px, pz] of [
    [-11.5, -8.5],
    [11.5, -8.5],
    [-11.5, 6.5],
    [11.5, 6.5],
    [-16, -2],
    [16, -2],
  ]) {
    const palm = buildPalmTree(trunkMat, leafMat, 4.6);
    palm.position.set(px, 0, pz);
    group.add(palm);
  }
  for (const [lx, lz] of [
    [-8.5, -5.5],
    [8.5, -5.5],
    [-8.5, 5.5],
    [8.5, 5.5],
  ]) {
    const lamp = buildLamppost(poleMat, bulbMat, true, lampLights);
    lamp.position.set(lx, 0, lz);
    group.add(lamp);
  }

  // City Gate Archway (South +Z)
  const gateTex = makeSignTexture('PONTE · CIDADE DA ILHA', '#c2410c', '#ffffff');
  textures.push(gateTex);
  const gateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.85),
    new THREE.MeshBasicMaterial({ map: gateTex }),
  );
  gateSign.position.set(0, 3.2, 11.4);
  gateSign.rotation.y = Math.PI;
  group.add(gateSign);

  const standingSpots: StandingSpot[] = [
    { x: -5.4, y: 0, z: -4.2, yaw: 0.6 },
    { x: 5.8, y: 0, z: -3.8, yaw: -0.7 },
    { x: -6.2, y: 0, z: 3.4, yaw: 1.1 },
    { x: 6.4, y: 0, z: 4.1, yaw: -1.2 },
    { x: -3.2, y: 0, z: 6.5, yaw: 0.3 },
    { x: 3.4, y: 0, z: 6.2, yaw: -0.4 },
    { x: -9.2, y: 0, z: -0.8, yaw: 1.5 },
    { x: 9.0, y: 0, z: -0.6, yaw: -1.5 },
    { x: -3.8, y: 0, z: -8.2, yaw: 0.2 },
    { x: 4.1, y: 0, z: -8.0, yaw: -0.3 },
  ];

  const hotspots: ZoneHotspot[] = [
    {
      id: 'enter_classroom',
      label: 'Entrar na Sala de Aula',
      sublabel: 'Auditório Principal (Estilo Tag Force)',
      position: new THREE.Vector3(0, 0, -10.2),
      radius: 2.8,
      action: 'go_classroom',
    },
    {
      id: 'walk_to_city',
      label: 'Ir para a Cidade da Ilha',
      sublabel: 'Praça, lojas e cais do porto',
      position: new THREE.Vector3(0, 0, 10.4),
      radius: 2.8,
      action: 'go_city',
    },
    {
      id: 'walk_to_dorm',
      label: 'Dormitório Alfa (Pedro)',
      sublabel: 'Descansar ou avançar para o próximo dia',
      position: new THREE.Vector3(-11.4, 0, 0),
      radius: 2.5,
      action: 'go_dorm',
    },
    {
      id: 'enter_arena',
      label: 'Estádio de Duelos',
      sublabel: 'Ir direto para a arena 3D de combates',
      position: new THREE.Vector3(11.4, 0, 0),
      radius: 2.5,
      action: 'start_arena_duel',
    },
  ];

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, 4.6),
    spawnYaw: Math.PI,
    bounds: { minX: -12.6, maxX: 12.6, minZ: -10.8, maxZ: 10.8 },
    colliders,
    getFloorHeightAt: () => 0,
    hotspots,
    seatSpots: [],
    standingSpots,
    windowGlowMats,
    lampLights,
    lampBulbMats,
    waterMeshes,
    dispose: () => disposeGroupHierarchy(group, textures),
  };
}

/**
 * 4. CIDADE DA ILHA — PRAÇA & CAIS DO PORTO (Explorable 3D Coastal City!)
 */
export function buildIslandCityScene(): BuiltCampusZone {
  const group = new THREE.Group();
  group.name = 'Cidade_Da_Ilha_Nexus';
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const colliders: WalkColliderBox[] = [];

  const cobbleTex = makeStoneTileTexture('#9ca3af', '#64748b');
  textures.push(cobbleTex);

  // Shimmering Ocean extending along the south coast (+Z > 8.5)
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 90),
    new THREE.MeshStandardMaterial({ color: '#0e7490', roughness: 0.28, metalness: 0.18 }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.65, 42);
  group.add(ocean);
  waterMeshes.push(ocean);

  // Main Cobblestone City Square
  const square = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.8, 19),
    new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.85 }),
  );
  square.position.set(0, -0.4, -1);
  square.receiveShadow = true;
  group.add(square);

  // Wooden Harbor Pier extending over the ocean (+Z)
  const woodMat = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.88 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 8.5), woodMat);
  pier.position.set(0, -0.1, 11.8);
  pier.receiveShadow = true;
  group.add(pier);

  // Docked Island Ferry Boat
  const boatHull = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.0, 5.6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 }),
  );
  boatHull.position.set(4.5, -0.25, 13.5);
  const boatCabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.1, 2.4),
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 }),
  );
  boatCabin.position.set(4.5, 0.75, 13.1);
  group.add(boatHull, boatCabin);

  // Row of Colorful PS2 Town Storefronts along North & West Edges!
  const shopWinMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  windowGlowMats.push(shopWinMat);

  const shops: { x: number; z: number; title: string; wall: string; awning: string; rotY?: number }[] = [
    { x: -9.5, z: -10.8, title: 'CAFÉ DO PORTO', wall: '#f5e6cc', awning: '#ea580c' },
    { x: -3.2, z: -10.8, title: 'LOJA NEXUS', wall: '#e2e8f0', awning: '#2563eb' },
    { x: 3.2, z: -10.8, title: 'LIVRARIA ILHA', wall: '#fef3c7', awning: '#059669' },
    { x: 9.5, z: -10.8, title: 'ARCADE DUEL', wall: '#e0e7ff', awning: '#7c3aed' },
    { x: -15.4, z: -3.2, title: 'PADARIA SOL', wall: '#ffedd5', awning: '#dc2626', rotY: Math.PI / 2 },
    { x: 15.4, z: -3.2, title: 'TREINO CLUB', wall: '#dcfce7', awning: '#0284c7', rotY: -Math.PI / 2 },
  ];

  shops.forEach((s) => {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0, s.z);
    if (s.rotY) sg.rotation.y = s.rotY;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 5.4, 4.2),
      new THREE.MeshStandardMaterial({ color: s.wall, roughness: 0.78, flatShading: true }),
    );
    body.position.y = 2.7;
    body.castShadow = true;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.35, 1.3),
      new THREE.MeshStandardMaterial({ color: s.awning, roughness: 0.6 }),
    );
    awning.position.set(0, 2.75, 2.55);
    awning.rotation.x = 0.25;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.16), shopWinMat);
    glass.position.set(0, 1.35, 2.12);

    const signTex = makeSignTexture(s.title, s.awning);
    textures.push(signTex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 0.82),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    sign.position.set(0, 3.7, 2.16);
    sg.add(body, awning, glass, sign);
    group.add(sg);
  });

  // Distant Giant Academy Silhouette rising behind the City!
  const bgHill = new THREE.Mesh(
    new THREE.ConeGeometry(24, 16, 8),
    new THREE.MeshStandardMaterial({ color: '#2b6a3b', roughness: 0.95, flatShading: true }),
  );
  bgHill.position.set(0, 7, -42);
  const bgDome = new THREE.Mesh(
    new THREE.SphereGeometry(7.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 }),
  );
  bgDome.position.set(0, 14, -40);
  group.add(bgHill, bgDome);

  // Streetlamps & Palms along the Waterfront Promenade
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fbbf24', emissiveIntensity: 0.4 });
  lampBulbMats.push(bulbMat);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#784824', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.8 });

  for (const [lx, lz] of [
    [-9.5, 6.2],
    [9.5, 6.2],
    [-9.5, -4.5],
    [9.5, -4.5],
  ]) {
    const lamp = buildLamppost(poleMat, bulbMat, true, lampLights);
    lamp.position.set(lx, 0, lz);
    group.add(lamp);
  }
  for (const [px, pz] of [
    [-12.2, 6.5],
    [12.2, 6.5],
    [-4.8, 6.5],
    [4.8, 6.5],
  ]) {
    const palm = buildPalmTree(trunkMat, leafMat, 4.4);
    palm.position.set(px, 0, pz);
    group.add(palm);
  }

  const standingSpots: StandingSpot[] = [
    { x: -7.5, y: 0, z: -5.4, yaw: 0.4 },
    { x: -2.2, y: 0, z: -5.8, yaw: -0.3 },
    { x: 3.4, y: 0, z: -5.2, yaw: 0.2 },
    { x: 8.6, y: 0, z: -5.6, yaw: -0.5 },
    { x: -8.2, y: 0, z: 2.2, yaw: 0.8 },
    { x: 7.8, y: 0, z: 2.8, yaw: -0.9 },
    { x: -2.4, y: 0, z: 4.5, yaw: 0.2 },
    { x: 2.8, y: 0, z: 4.2, yaw: -0.4 },
    { x: -1.1, y: 0, z: 10.6, yaw: 0.0 },
    { x: 1.4, y: 0, z: 12.2, yaw: -0.3 },
  ];

  const hotspots: ZoneHotspot[] = [
    {
      id: 'city_to_courtyard',
      label: 'Voltar à Escola (Pátio)',
      sublabel: 'Subir a ponte para a Academia Nexus',
      position: new THREE.Vector3(0, 0, -7.2),
      radius: 2.5,
      action: 'go_courtyard',
    },
    {
      id: 'city_open_map',
      label: 'Cais do Porto · Mapa da Ilha',
      sublabel: 'Ver todos os pontos da Ilha da Academia',
      position: new THREE.Vector3(0, 0, 14.5),
      radius: 2.6,
      action: 'open_map',
    },
  ];

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, 1.5),
    spawnYaw: Math.PI,
    bounds: { minX: -12.8, maxX: 12.8, minZ: -8.0, maxZ: 15.2 },
    colliders,
    getFloorHeightAt: () => 0,
    hotspots,
    seatSpots: [],
    standingSpots,
    windowGlowMats,
    lampLights,
    lampBulbMats,
    waterMeshes,
    updateDynamic: (t) => {
      boatHull.position.y = -0.25 + Math.sin(t * 2.1) * 0.08;
      boatCabin.position.y = 0.75 + Math.sin(t * 2.1) * 0.08;
    },
    dispose: () => disposeGroupHierarchy(group, textures),
  };
}

/**
 * 5. DORMITÓRIO ALFA — ALA DO PEDRO (Cozy Tag Force Dorm where Pedro rests to advance day!)
 */
export function buildDormitoryScene(): BuiltCampusZone {
  const group = new THREE.Group();
  group.name = 'Dormitorio_Alfa_Pedro';
  const textures: THREE.Texture[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const colliders: WalkColliderBox[] = [];

  const woodTex = makeWoodFloorTexture();
  textures.push(woodTex);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.25, 10),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72 }),
  );
  floor.position.set(0, -0.125, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.6 });
  const backW = new THREE.Mesh(new THREE.BoxGeometry(12.4, 4.4, 0.3), wallMat);
  backW.position.set(0, 2.2, -5.1);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 10.4), wallMat);
  leftW.position.set(-6.1, 2.2, 0);
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 10.4), wallMat);
  rightW.position.set(6.1, 2.2, 0);
  group.add(backW, leftW, rightW);

  // Window looking out to the island sky
  const winGlow = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.7,
  });
  windowGlowMats.push(winGlow);
  const win = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.1, 0.14), winGlow);
  win.position.set(0, 2.4, -4.92);
  group.add(win);

  // Pedro's Bed (Left side)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 3.2), trimMat);
  bedFrame.position.set(-4.2, 0.28, -2.5);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.25, 3.0),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }),
  );
  mattress.position.set(-4.2, 0.62, -2.5);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.28, 2.1),
    new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.85 }),
  );
  blanket.position.set(-4.2, 0.64, -2.0);
  group.add(bedFrame, mattress, blanket);
  colliders.push({ minX: -5.4, maxX: -2.9, minZ: -4.2, maxZ: -0.8 });

  // Pedro's Physics & Boxe Study Desk (Right side)
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.9, 1.2),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 }),
  );
  desk.position.set(3.8, 0.45, -3.4);
  group.add(desk);
  colliders.push({ minX: 2.5, maxX: 5.1, minZ: -4.2, maxZ: -2.6 });

  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.8 }),
  );
  lampBulb.position.set(0, 3.8, 0);
  lampBulbMats.push(lampBulb.material as THREE.MeshStandardMaterial);
  const roomLight = new THREE.PointLight('#fff4d6', 2.4, 18, 1.3);
  roomLight.position.set(0, 3.6, 0);
  lampLights.push(roomLight);
  group.add(lampBulb, roomLight);

  const standingSpots: StandingSpot[] = [
    { x: -1.8, y: 0, z: 1.6, yaw: 0.6 },
    { x: 2.4, y: 0, z: 1.4, yaw: -0.8 },
    { x: 0.4, y: 0, z: -1.6, yaw: 0.1 },
    { x: 3.6, y: 0, z: 2.8, yaw: -1.2 },
  ];

  const hotspots: ZoneHotspot[] = [
    {
      id: 'sleep_bed',
      label: 'Dormir até Amanhã (07:00)',
      sublabel: 'Avançar para o próximo dia da Academia Nexus',
      position: new THREE.Vector3(-2.3, 0, -2.2),
      radius: 2.2,
      action: 'sleep_next_day',
    },
    {
      id: 'study_physics',
      label: 'Estudar Física & Magnetismo',
      sublabel: 'Treino mental de Pedro (+XP de Inteligência)',
      position: new THREE.Vector3(3.4, 0, -2.0),
      radius: 2.2,
      action: 'study_desk',
    },
    {
      id: 'dorm_exit',
      label: 'Sair para o Pátio / Mapa',
      sublabel: 'Explorar o campus da ilha',
      position: new THREE.Vector3(0, 0, 4.2),
      radius: 2.2,
      action: 'go_courtyard',
    },
  ];

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, 1.8),
    spawnYaw: Math.PI,
    bounds: { minX: -5.3, maxX: 5.3, minZ: -4.3, maxZ: 4.3 },
    colliders,
    getFloorHeightAt: () => 0,
    hotspots,
    seatSpots: [],
    standingSpots,
    windowGlowMats,
    lampLights,
    lampBulbMats,
    waterMeshes: [],
    dispose: () => disposeGroupHierarchy(group, textures),
  };
}

export function buildExplorableZone(zoneId: ExplorableZoneId): BuiltCampusZone {
  if (zoneId === 'sala_aula') return buildTagForceClassroomScene();
  if (zoneId === 'patio_central') return buildAcademyCourtyardScene();
  if (zoneId === 'cidade_ilha') return buildIslandCityScene();
  return buildDormitoryScene();
}
