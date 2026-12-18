import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';
import type { NexusZoneId } from '../../data/nexusWorldCatalog';
import type { StudentAttributes } from '../../types/game';

export interface WalkColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional vertical bounds for multi-story buildings (so 2nd/3rd floor furniture doesn't block 1st floor) */
  minY?: number;
  maxY?: number;
}

export type ZoneHotspotAction =
  | 'travel_zone'
  | 'attend_class'
  | 'open_map'
  | 'sleep_next_day'
  | 'study_desk'
  | 'open_library_books'
  | 'eat_meal'
  | 'train_stat'
  | 'medical_heal'
  | 'power_eval'
  | 'start_arena_duel'
  | 'watch_colosseum'
  | 'meditate_garden'
  | 'rooftop_event'
  | 'city_shop'
  | 'director_mission'
  | 'inspect_secret'
  | 'sit_bench';

export interface ZoneHotspot {
  id: string;
  label: string;
  sublabel: string;
  position: THREE.Vector3;
  radius: number;
  action: ZoneHotspotAction;
  targetZoneId?: NexusZoneId;
  focusStat?: keyof StudentAttributes;
  rewardXp?: number;
  energyDelta?: number;
  bookCategory?: string;
  restricted?: boolean;
  accentHex?: string;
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
  zoneId: NexusZoneId | 'island_overview';
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  cameraClamp?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    minY: number;
    maxY: number;
  };
  colliders: WalkColliderBox[];
  getFloorHeightAt: (x: number, z: number, currentY?: number) => number;
  getFloorLabelAt?: (x: number, y: number, z: number) => string;
  hotspots: ZoneHotspot[];
  seatSpots: SeatSpot[];
  professorSpot?: StandingSpot;
  standingSpots: StandingSpot[];
  patrolWaypoints?: THREE.Vector3[];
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
  updateDynamic?: (
    t: number,
    dt: number,
    period: DayPeriod,
    playerPos: THREE.Vector3,
    particleFactor: number,
    forestRadius: number,
  ) => void;
  dispose: () => void;
}

export interface ZoneBuilderCtx {
  group: THREE.Group;
  textures: THREE.Texture[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  lampLights: THREE.PointLight[];
  lampBulbMats: THREE.MeshStandardMaterial[];
  waterMeshes: THREE.Mesh[];
  colliders: WalkColliderBox[];
  hotspots: ZoneHotspot[];
  seatSpots: SeatSpot[];
  standingSpots: StandingSpot[];
  patrolWaypoints: THREE.Vector3[];
}

export function createZoneCtx(name: string): ZoneBuilderCtx {
  const group = new THREE.Group();
  group.name = name;
  return {
    group,
    textures: [],
    windowGlowMats: [],
    lampLights: [],
    lampBulbMats: [],
    waterMeshes: [],
    colliders: [],
    hotspots: [],
    seatSpots: [],
    standingSpots: [],
    patrolWaypoints: [],
  };
}

export function disposeGroupHierarchy(root: THREE.Object3D, textures: THREE.Texture[]): void {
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

export function createCanvasTex(
  ctx: ZoneBuilderCtx,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  smooth = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  draw(c, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  ctx.textures.push(tex);
  return tex;
}

export function makeStonePlazaTex(ctx: ZoneBuilderCtx, rx = 14, ry = 14, base = '#cdc6b8', grout = '#999080'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      const sz = 32;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          const alt = ((x + y) / sz) % 2 === 0;
          c.fillStyle = alt ? base : '#bfb7a7';
          c.fillRect(x + 1, y + 1, sz - 2, sz - 2);
          c.strokeStyle = grout;
          c.lineWidth = 1.5;
          c.strokeRect(x + 0.5, y + 0.5, sz - 1, sz - 1);
        }
      }
      // Subtle inlaid gold/slate border detail
      c.strokeStyle = 'rgba(212, 175, 55, 0.25)';
      c.lineWidth = 2;
      c.strokeRect(4, 4, w - 8, h - 8);
    },
    rx,
    ry,
  );
}

export function makeGrassTex(ctx: ZoneBuilderCtx, rx = 18, ry = 18, base = '#4d8b47'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 480; i++) {
        const x = (i * 71) % w;
        const y = (i * 113) % h;
        c.fillStyle = i % 3 === 0 ? '#5ea355' : i % 3 === 1 ? '#3d7438' : '#6cb65e';
        c.fillRect(x, y, 4 + (i % 5), 2 + (i % 4));
      }
      // Tiny wildflowers
      for (let i = 0; i < 22; i++) {
        const x = (i * 97 + 19) % w;
        const y = (i * 149 + 31) % h;
        c.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#fef08a';
        c.fillRect(x, y, 3, 3);
      }
    },
    rx,
    ry,
  );
}

export function makeWoodFloorTex(ctx: ZoneBuilderCtx, rx = 8, ry = 8, warm = '#a77647'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = warm;
      c.fillRect(0, 0, w, h);
      const plankH = 24;
      for (let y = 0; y < h; y += plankH) {
        c.fillStyle = (y / plankH) % 2 === 0 ? warm : '#96663a';
        c.fillRect(0, y, w, plankH - 1);
        c.fillStyle = 'rgba(42,24,10,0.45)';
        c.fillRect(0, y + plankH - 1, w, 1.5);
        const off = ((y / plankH) % 2) * 48;
        for (let x = off; x < w; x += 96) {
          c.fillRect(x, y, 1.5, plankH);
        }
      }
    },
    rx,
    ry,
  );
}

export function makeTechFloorTex(ctx: ZoneBuilderCtx, rx = 10, ry = 10, bg = '#1e293b', line = '#38bdf8'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(148,163,184,0.22)';
      c.lineWidth = 2;
      for (let i = 0; i <= w; i += 64) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, h);
        c.stroke();
        c.beginPath();
        c.moveTo(0, i);
        c.lineTo(w, i);
        c.stroke();
      }
      c.strokeStyle = line;
      c.globalAlpha = 0.35;
      c.lineWidth = 3;
      c.strokeRect(8, 8, w - 16, h - 16);
      c.globalAlpha = 1;
    },
    rx,
    ry,
  );
}

export function makeWaterCausticsTex(ctx: ZoneBuilderCtx, rx = 5, ry = 5, deep = '#0ea5e9'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = deep;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const x = (i * 61) % w;
        const y = (i * 89) % h;
        const r = 18 + (i % 5) * 10;
        const grad = c.createRadialGradient(x, y, 2, x, y, r);
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
        grad.addColorStop(0.6, 'rgba(56, 189, 248, 0.16)');
        grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
    },
    rx,
    ry,
  );
}

export function makeCrestTex(ctx: ZoneBuilderCtx): THREE.CanvasTexture {
  return createCanvasTex(ctx, 256, 256, (c, w, h) => {
    c.fillStyle = '#0f172a';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 10;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#1e3a8a';
    c.beginPath();
    c.moveTo(w / 2, 28);
    c.lineTo(w - 38, 62);
    c.lineTo(w - 46, 174);
    c.lineTo(w / 2, h - 26);
    c.lineTo(46, 174);
    c.lineTo(38, 62);
    c.closePath();
    c.fill();
    c.strokeStyle = '#fcd34d';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#fef3c7';
    c.font = 'bold 104px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('N', w / 2, h / 2 + 8);
  });
}

export function makeSignTex(
  ctx: ZoneBuilderCtx,
  title: string,
  subtitle: string,
  bg = '#0f172a',
  border = '#f59e0b',
  fg = '#fef3c7',
): THREE.CanvasTexture {
  return createCanvasTex(ctx, 512, 128, (c, w, h) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = border;
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = fg;
    c.font = 'bold 34px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.52);
    if (subtitle) {
      c.fillStyle = '#cbd5e1';
      c.font = '600 20px sans-serif';
      c.fillText(subtitle, w / 2, h * 0.76);
    }
  });
}

export function makeBookshelfTex(ctx: ZoneBuilderCtx): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    256,
    256,
    (c, w, h) => {
      c.fillStyle = '#3b2213';
      c.fillRect(0, 0, w, h);
      const colors = ['#991b1b', '#1e3a8a', '#166534', '#92400e', '#581c87', '#0f766e', '#b45309', '#334155'];
      for (let row = 0; row < 5; row++) {
        const sy = row * 50 + 6;
        c.fillStyle = '#5c3720';
        c.fillRect(0, sy + 40, w, 6);
        let x = 6;
        let idx = row * 7;
        while (x < w - 12) {
          const bw = 9 + ((idx * 5) % 10);
          const bh = 28 + ((idx * 7) % 11);
          c.fillStyle = colors[idx % colors.length];
          c.fillRect(x, sy + 40 - bh, bw - 1, bh);
          c.fillStyle = 'rgba(253, 224, 71, 0.55)';
          c.fillRect(x + 1, sy + 40 - bh + 5, bw - 3, 2);
          x += bw;
          idx++;
        }
      }
    },
    1,
    1,
  );
}

/**
 * Reusable high-craft anime 3D architectural column with plinth, fluted shaft & gilded capital.
 */
export function buildClassicalColumn(height: number, radius = 0.48, color = '#ece7dc', gold = '#d4af37'): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: gold, roughness: 0.3, metalness: 0.78 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.7, 0.55, radius * 2.7), stoneMat);
  plinth.position.y = 0.275;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, height - 1.1, 10), stoneMat);
  shaft.position.y = height * 0.5;
  shaft.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.06, 6, 12), goldMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = height - 0.65;
  const capital = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.8, 0.45, radius * 2.8), stoneMat);
  capital.position.y = height - 0.225;

  g.add(plinth, shaft, ring, capital);
  return g;
}

/**
 * Layered anime cherry-blossom or emerald tree (never a bare sphere!).
 */
export function buildAnimeTree(
  isCherry = true,
  scale = 1.0,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: isCherry ? '#5b3b2d' : '#5c4028', roughness: 0.92 });
  const leafColor1 = isCherry ? '#f9a8d4' : '#3d8b40';
  const leafColor2 = isCherry ? '#fbcfe8' : '#58a84b';
  const leafColor3 = isCherry ? '#f472b6' : '#2e6e34';

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.44 * scale, 3.2 * scale, 7), trunkMat);
  trunk.position.y = 1.6 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  // Two angled main boughs
  for (const s of [-1, 1]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.2 * scale, 1.9 * scale, 6), trunkMat);
    branch.position.set(s * 0.65 * scale, 3.1 * scale, s * 0.2 * scale);
    branch.rotation.z = -s * 0.58;
    g.add(branch);
  }

  const puffs = [
    { pos: [0, 4.35, 0], r: 1.75, c: leafColor1 },
    { pos: [-1.25, 3.75, 0.45], r: 1.35, c: leafColor2 },
    { pos: [1.3, 3.8, -0.35], r: 1.4, c: leafColor2 },
    { pos: [0.3, 3.9, 1.15], r: 1.2, c: leafColor3 },
    { pos: [-0.45, 3.9, -1.1], r: 1.25, c: leafColor3 },
  ];
  for (const p of puffs) {
    const mat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.85, flatShading: true });
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r * scale, 1), mat);
    crown.position.set(p.pos[0] * scale, p.pos[1] * scale, p.pos[2] * scale);
    crown.scale.set(1.15, 0.82, 1.1);
    crown.castShadow = true;
    g.add(crown);
  }

  return g;
}

/**
 * Ornate Victorian/Anime campus lamppost that glows warmly at dusk & night.
 */
export function buildCampusLamp(
  ctx: ZoneBuilderCtx,
  x: number,
  z: number,
  y = 0,
  addPointLight = false,
  height = 4.6,
  goldAccent = '#d4af37',
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: goldAccent, roughness: 0.3, metalness: 0.8 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  ctx.lampBulbMats.push(bulbMat);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.55, 8), poleMat);
  base.position.y = 0.275;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, height, 8), poleMat);
  pole.position.y = height * 0.5;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.22, 8), accentMat);
  collar.position.y = height - 0.1;
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), bulbMat);
  bulb.position.y = height + 0.16;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 6), poleMat);
  cap.position.y = height + 0.44;
  g.add(base, pole, collar, bulb, cap);

  if (addPointLight) {
    const light = new THREE.PointLight('#fde68a', 0, 20, 1.5);
    light.position.set(0, height + 0.15, 0);
    g.add(light);
    ctx.lampLights.push(light);
  }
  g.position.set(x, y, z);
  ctx.group.add(g);
  return g;
}

/**
 * Multi-tier circular water fountain with animated shimmering water & spray spire.
 */
export function buildMonumentalFountain(
  ctx: ZoneBuilderCtx,
  x: number,
  z: number,
  radius = 4.5,
): { group: THREE.Group; waterMat: THREE.MeshStandardMaterial; sprayMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#ddd6c7', roughness: 0.52, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.8 });
  const waterTex = makeWaterCausticsTex(ctx, 3, 3, '#0284c7');
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#38bdf8',
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  // Outer carved stone basin rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 10, 28), stoneMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.52;
  const basinBase = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.35, radius + 0.5, 0.55, 24), stoneMat);
  basinBase.position.y = 0.275;
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.18, 24), waterMat);
  waterDisc.rotation.x = -Math.PI * 0.5;
  waterDisc.position.y = 0.62;
  ctx.waterMeshes.push(waterDisc);

  // Pedestal + 2 tiers
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 2.4, 12), stoneMat);
  ped.position.y = 1.4;
  const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.25, 0.5, 16), stoneMat);
  bowl1.position.y = 1.95;
  const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.12, 0.42, 14), stoneMat);
  bowl2.position.y = 3.1;
  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
  spire.position.y = 3.85;

  const sprayMesh = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.22, 1.9, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  sprayMesh.position.y = 4.4;
  sprayMesh.rotation.x = Math.PI;

  g.add(basinBase, rim, waterDisc, ped, bowl1, bowl2, spire, sprayMesh);
  g.position.set(x, 0, z);
  ctx.group.add(g);
  ctx.colliders.push({
    minX: x - radius - 0.3,
    maxX: x + radius + 0.3,
    minZ: z - radius - 0.3,
    maxZ: z + radius + 0.3,
  });

  return { group: g, waterMat, sprayMesh };
}

/**
 * Wooden park/courtyard bench with wrought-iron legs.
 */
export function buildBench(x: number, z: number, yaw = 0, y = 0): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#9a5b32', roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.45, metalness: 0.7 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.56), woodMat);
  seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.08), woodMat);
  back.position.set(0, 0.82, -0.25);
  back.rotation.x = -0.15;
  for (const sx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.5), ironMat);
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
  }
  g.add(seat, back);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  return g;
}

/**
 * Detailed anime doorway portal arch with luminous sign & destination hotspot.
 */
export function addPortalArch(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  yaw: number,
  title: string,
  subtitle: string,
  targetZoneId: NexusZoneId,
  accentHex = '#f59e0b',
): void {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.36), frameMat);
  leftP.position.set(-1.55, 1.8, 0);
  const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.36), frameMat);
  rightP.position.set(1.55, 1.8, 0);
  const topB = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 0.45), frameMat);
  topB.position.set(0, 3.7, 0);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 0.5), trimMat);
  strip.position.set(0, 3.45, 0);

  const signTex = makeSignTex(ctx, title, subtitle, '#0b1020', accentHex, '#ffffff');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 0.82),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
  );
  signMesh.position.set(0, 4.35, 0.02);

  g.add(leftP, rightP, topB, strip, signMesh);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  ctx.group.add(g);

  ctx.hotspots.push({
    id: `portal_${targetZoneId}_${Math.round(x)}_${Math.round(y)}_${Math.round(z)}`,
    label: `Entrar: ${title}`,
    sublabel: subtitle,
    position: new THREE.Vector3(x, y, z),
    radius: 2.8,
    action: 'travel_zone',
    targetZoneId,
    accentHex,
  });
}

/**
 * Walkable 3D staircase builder (returns exact height ramp function for seamless climbing!).
 */
export function buildStaircaseRamp(
  ctx: ZoneBuilderCtx,
  xCenter: number,
  width: number,
  zStart: number,
  zEnd: number,
  yStart: number,
  yEnd: number,
  steps = 16,
  stepColor = '#cbd5e1',
  railColor = '#d4af37',
): (x: number, z: number) => number | null {
  const stepMat = new THREE.MeshStandardMaterial({ color: stepColor, roughness: 0.65 });
  const railMat = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.35, metalness: 0.72 });
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;

  for (let i = 0; i < steps; i++) {
    const sy = yStart + dy * (i + 0.5);
    const sz = zStart + dz * (i + 0.5);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(width, Math.abs(dy) + 0.16, Math.abs(dz) + 0.08),
      stepMat,
    );
    step.position.set(xCenter, sy, sz);
    step.receiveShadow = true;
    ctx.group.add(step);
  }

  // Handrails along both sides
  const totalZ = zEnd - zStart;
  const totalY = yEnd - yStart;
  const slopeLen = Math.hypot(totalZ, totalY);
  const slopeAngle = Math.atan2(totalY, Math.abs(totalZ)) * (totalZ >= 0 ? -1 : 1);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, slopeLen), railMat);
    rail.position.set(xCenter + side * (width * 0.5 - 0.08), (yStart + yEnd) * 0.5 + 0.95, (zStart + zEnd) * 0.5);
    rail.rotation.x = slopeAngle;
    ctx.group.add(rail);
  }

  const minX = xCenter - width * 0.55;
  const maxX = xCenter + width * 0.55;
  const minZ = Math.min(zStart, zEnd);
  const maxZ = Math.max(zStart, zEnd);

  return (x: number, z: number) => {
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      const frac = THREE.MathUtils.clamp((z - zStart) / (zEnd - zStart), 0, 1);
      return THREE.MathUtils.lerp(yStart, yEnd, frac);
    }
    return null;
  };
}

/**
 * Classroom digital chalkboard painter (reused across all classrooms!).
 */
export function paintDigitalChalkboard(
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

  ctx.fillStyle = '#0c2420';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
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

  ctx.fillStyle = '#08171c';
  ctx.fillRect(0, 0, w, 48);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ACADEMIA NEXUS · QUADRO DIGITAL', 20, 30);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(clockStr, w - 20, 30);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(slotTitle, 24, 96);
  ctx.fillStyle = isClass ? '#4ade80' : '#94a3b8';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(isClass ? `Em andamento · ${professor}` : 'Horário Livre — Explore os 3 Andares ou o Terraço', 24, 134);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 158, w - 44, 78);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '16px monospace';
  ctx.fillText('F = q(E + v × B)  |  Fluxo de Aura  |  Estabilidade Nível S', 36, 202);

  texture.needsUpdate = true;
}
