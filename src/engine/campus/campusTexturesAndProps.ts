import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';
import type { NexusZoneId } from '../../data/nexusWorldCatalog';
import type { StudentAttributes } from '../../types/game';
import type { NexusKaijuCompanion } from '../world/nexusKaijuCompanion';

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
  | 'sit_bench'
  | 'kaiju_interact'
  | 'locked_door';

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
  kaijuCompanion?: NexusKaijuCompanion;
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

/**
 * Deterministic lightweight PRNG so every 512x512 procedural PBR texture looks organic and never flickers.
 */
function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCanvasTex(
  ctx: ZoneBuilderCtx,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  smooth = true,
  isData = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  draw(c, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  ctx.textures.push(tex);
  return tex;
}

/**
 * High-resolution 512x512 architectural travertine & cut-stone plaza texture with bevels, mineral grain, and subtle gold trim.
 */
export function makeStonePlazaTex(
  ctx: ZoneBuilderCtx,
  rx = 14,
  ry = 14,
  base = '#d4cdc0',
  grout = '#8f8675',
): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(4109);
      c.fillStyle = grout;
      c.fillRect(0, 0, w, h);

      const tile = 64;
      for (let row = 0; row < h / tile; row++) {
        const offset = (row % 2) * (tile * 0.5);
        for (let col = -1; col <= w / tile; col++) {
          const x = col * tile + offset;
          const y = row * tile;
          const shade = (rand() - 0.5) * 18;
          c.fillStyle = base;
          c.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Subtle natural travertine tint variation
          c.fillStyle = shade > 0 ? `rgba(255,250,240,${(shade / 95).toFixed(3)})` : `rgba(60,52,40,${(-shade / 95).toFixed(3)})`;
          c.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Top-left sunlit bevel & bottom-right shadow bevel
          c.fillStyle = 'rgba(255,255,255,0.22)';
          c.fillRect(x + 2, y + 2, tile - 4, 2.5);
          c.fillRect(x + 2, y + 2, 2.5, tile - 4);
          c.fillStyle = 'rgba(30,25,18,0.18)';
          c.fillRect(x + 2, y + tile - 4.5, tile - 4, 2.5);
          c.fillRect(x + tile - 4.5, y + 2, 2.5, tile - 4);
        }
      }

      // Fine granite/mineral speckles and weathered micro-cracks
      for (let i = 0; i < 1600; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const sz = 1 + rand() * 2.2;
        c.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(48,42,34,0.12)';
        c.fillRect(px, py, sz, sz);
      }

      // Ornate subtle double gold & slate border inlay per tile block
      c.strokeStyle = 'rgba(212, 175, 55, 0.30)';
      c.lineWidth = 3;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.strokeStyle = 'rgba(100, 90, 75, 0.25)';
      c.lineWidth = 1.5;
      c.strokeRect(12, 12, w - 24, h - 24);
    },
    rx,
    ry,
  );
}

/**
 * Paired 512x512 bump map for stone paving and architectural masonry.
 */
export function makeStoneBumpTex(ctx: ZoneBuilderCtx, rx = 14, ry = 14): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(8821);
      c.fillStyle = '#383838';
      c.fillRect(0, 0, w, h);
      const tile = 64;
      for (let row = 0; row < h / tile; row++) {
        const offset = (row % 2) * (tile * 0.5);
        for (let col = -1; col <= w / tile; col++) {
          const x = col * tile + offset;
          const y = row * tile;
          const v = 185 + Math.floor((rand() - 0.5) * 32);
          c.fillStyle = `rgb(${v},${v},${v})`;
          c.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        }
      }
      for (let i = 0; i < 1200; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const v = i % 2 === 0 ? 220 : 120;
        c.fillStyle = `rgba(${v},${v},${v},0.25)`;
        c.fillRect(px, py, 2, 2);
      }
    },
    rx,
    ry,
    true,
    true,
  );
}

/**
 * High-resolution 512x512 multi-tone meadow grass with organic turf patches, directional blades, clover & sakura petals.
 */
export function makeGrassTex(ctx: ZoneBuilderCtx, rx = 18, ry = 18, base = '#4a8c44'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(7231);
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);

      // Soft organic sunlit & shaded meadow patches
      for (let i = 0; i < 42; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const rad = 28 + rand() * 68;
        const g = c.createRadialGradient(px, py, 4, px, py, rad);
        if (i % 3 === 0) {
          g.addColorStop(0, 'rgba(132, 198, 92, 0.24)');
        } else if (i % 3 === 1) {
          g.addColorStop(0, 'rgba(34, 82, 38, 0.22)');
        } else {
          g.addColorStop(0, 'rgba(104, 152, 68, 0.18)');
        }
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(px, py, rad, 0, Math.PI * 2);
        c.fill();
      }

      // 2400 crisp painted grass blades
      const bladeColors = ['#346b32', '#437e3c', '#5ca34d', '#74bc5b', '#8cd069'];
      for (let i = 0; i < 2400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 5 + rand() * 10;
        const lean = (rand() - 0.5) * 4;
        c.strokeStyle = bladeColors[i % bladeColors.length];
        c.lineWidth = 1.2 + rand() * 1.1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + lean, y - len);
        c.stroke();
      }

      // Delicate clover & wildflower / sakura petal accents
      for (let i = 0; i < 55; i++) {
        const x = rand() * w;
        const y = rand() * h;
        c.fillStyle = i % 3 === 0 ? '#fbcfe8' : i % 3 === 1 ? '#fef08a' : '#e0f2fe';
        c.beginPath();
        c.arc(x, y, 1.8 + rand() * 1.6, 0, Math.PI * 2);
        c.fill();
      }
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 varnished hardwood floor with plank hue shifts, flowing wood grain, and beveled seams.
 */
export function makeWoodFloorTex(ctx: ZoneBuilderCtx, rx = 8, ry = 8, warm = '#a77443'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(5193);
      c.fillStyle = warm;
      c.fillRect(0, 0, w, h);

      const plankH = 32;
      for (let row = 0; row < h / plankH; row++) {
        const y = row * plankH;
        const off = (row % 3) * 86;
        for (let x = -128 + off; x < w + 128; x += 172) {
          const pw = 172;
          const tint = (rand() - 0.5) * 26;
          c.fillStyle = warm;
          c.fillRect(x, y, pw, plankH);
          c.fillStyle = tint > 0 ? `rgba(255,232,198,${(tint / 120).toFixed(3)})` : `rgba(45,22,8,${(-tint / 110).toFixed(3)})`;
          c.fillRect(x, y, pw, plankH);

          // Flowing wood fiber grain lines
          c.strokeStyle = 'rgba(54, 28, 10, 0.16)';
          c.lineWidth = 1;
          for (let g = 3; g < plankH - 2; g += 3.5) {
            c.beginPath();
            c.moveTo(x + 2, y + g);
            c.bezierCurveTo(
              x + pw * 0.33,
              y + g + (rand() - 0.5) * 3.5,
              x + pw * 0.66,
              y + g + (rand() - 0.5) * 3.5,
              x + pw - 2,
              y + g,
            );
            c.stroke();
          }

          // Occasional wood knot
          if (rand() < 0.25) {
            const kx = x + 28 + rand() * (pw - 56);
            const ky = y + 8 + rand() * (plankH - 16);
            c.fillStyle = 'rgba(56, 30, 12, 0.35)';
            c.beginPath();
            c.ellipse(kx, ky, 7, 3, 0, 0, Math.PI * 2);
            c.fill();
          }

          // Top satin sheen & bevel seam
          c.fillStyle = 'rgba(255,244,225,0.14)';
          c.fillRect(x, y + 1, pw, 2);
          c.fillStyle = 'rgba(36, 18, 7, 0.55)';
          c.fillRect(x, y + plankH - 1.5, pw, 1.5);
          c.fillRect(x, y, 1.8, plankH);
        }
      }
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 brushed sci-fi metallic floor panels with rivets, recessed seams, and energy conduits.
 */
export function makeTechFloorTex(
  ctx: ZoneBuilderCtx,
  rx = 10,
  ry = 10,
  bg = '#1e293b',
  line = '#38bdf8',
): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(9001);
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Subtle brushed metallic micro-streaks
      for (let i = 0; i < 420; i++) {
        const y = rand() * h;
        c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        c.fillRect(0, y, w, 1.5);
      }

      // Panel tiles with beveled inner plates & corner bolts
      const step = 128;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          c.strokeStyle = 'rgba(148,163,184,0.34)';
          c.lineWidth = 2.5;
          c.strokeRect(x + 2, y + 2, step - 4, step - 4);
          c.fillStyle = 'rgba(255,255,255,0.03)';
          c.fillRect(x + 8, y + 8, step - 16, step - 16);

          // Corner rivets
          c.fillStyle = 'rgba(203,213,225,0.45)';
          for (const bx of [x + 12, x + step - 12]) {
            for (const by of [y + 12, y + step - 12]) {
              c.beginPath();
              c.arc(bx, by, 2.4, 0, Math.PI * 2);
              c.fill();
            }
          }
        }
      }

      // Glowing energy conduit trace
      c.strokeStyle = line;
      c.globalAlpha = 0.48;
      c.lineWidth = 4;
      c.strokeRect(14, 14, w - 28, h - 28);
      c.beginPath();
      c.moveTo(0, h * 0.5);
      c.lineTo(w, h * 0.5);
      c.moveTo(w * 0.5, 0);
      c.lineTo(w * 0.5, h);
      c.stroke();
      c.globalAlpha = 1;
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 luminous water caustics texture with layered ripple cells and sunlit highlights.
 */
export function makeWaterCausticsTex(ctx: ZoneBuilderCtx, rx = 5, ry = 5, deep = '#0284c7'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(3344);
      const gradBg = c.createLinearGradient(0, 0, w, h);
      gradBg.addColorStop(0, deep);
      gradBg.addColorStop(0.5, '#0ea5e9');
      gradBg.addColorStop(1, deep);
      c.fillStyle = gradBg;
      c.fillRect(0, 0, w, h);

      // Layered caustic glow webs
      for (let i = 0; i < 85; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 24 + rand() * 58;
        const grad = c.createRadialGradient(x, y, r * 0.2, x, y, r);
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.08)');
        grad.addColorStop(0.75, 'rgba(186, 230, 253, 0.34)');
        grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.42)');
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

/**
 * High-resolution 512x512 architectural wall plaster with masonry bands, subtle grain, and wainscoting.
 */
export function makeWallPlasterTex(
  ctx: ZoneBuilderCtx,
  rx = 4,
  ry = 2,
  base = '#ece7dc',
  trim = '#c8beab',
): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(6123);
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);

      // Subtle architectural stucco grain
      for (let i = 0; i < 1800; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(90,82,70,0.08)';
        c.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
      }

      // Horizontal ashlar shadow seams
      c.strokeStyle = 'rgba(115, 105, 92, 0.22)';
      c.lineWidth = 2;
      for (let y = 64; y < h; y += 64) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }

      // Lower wainscoting molding band
      c.fillStyle = trim;
      c.fillRect(0, h - 110, w, 110);
      c.fillStyle = 'rgba(255,255,255,0.32)';
      c.fillRect(0, h - 110, w, 6);
      c.fillStyle = 'rgba(40,34,26,0.24)';
      c.fillRect(0, h - 104, w, 4);
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 natural granite / cliff mountain texture with rock strata, fractures, and moss crevices.
 */
export function makeRockMountainTex(
  ctx: ZoneBuilderCtx,
  rx = 3,
  ry = 3,
  base = '#6b7280',
  moss = '#3f6212',
): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(1999);
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);

      // Geological stratified stone bands
      for (let y = 0; y < h; y += 22) {
        const shade = (rand() - 0.5) * 40;
        c.fillStyle = shade > 0 ? `rgba(220,225,230,${(shade / 150).toFixed(3)})` : `rgba(18,22,28,${(-shade / 110).toFixed(3)})`;
        c.fillRect(0, y, w, 18 + rand() * 14);
      }

      // Chiseled angular cliff facets & cracks
      for (let i = 0; i < 160; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const bw = 20 + rand() * 64;
        const bh = 14 + rand() * 44;
        c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(15,20,28,0.16)';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + bw, y + bh * 0.25);
        c.lineTo(x + bw * 0.7, y + bh);
        c.lineTo(x - bw * 0.2, y + bh * 0.8);
        c.closePath();
        c.fill();
      }

      // Deep dark fissures
      c.strokeStyle = 'rgba(12, 16, 22, 0.45)';
      c.lineWidth = 2;
      for (let i = 0; i < 38; i++) {
        let cx = rand() * w;
        let cy = rand() * h;
        c.beginPath();
        c.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += (rand() - 0.5) * 48;
          cy += 12 + rand() * 28;
          c.lineTo(cx, cy);
        }
        c.stroke();
      }

      // Lichen & moss streaks in upper crevices
      for (let i = 0; i < 35; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const r = 10 + rand() * 26;
        const g = c.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, moss);
        g.addColorStop(1, 'rgba(63,98,18,0)');
        c.globalAlpha = 0.42;
        c.fillStyle = g;
        c.beginPath();
        c.arc(px, py, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 striated tree bark texture.
 */
export function makeBarkTex(ctx: ZoneBuilderCtx, rx = 2, ry = 3, base = '#5a3d2b'): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(4412);
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) {
        c.fillStyle = x % 12 === 0 ? 'rgba(28,16,8,0.34)' : 'rgba(215,175,135,0.12)';
        c.fillRect(x, 0, 3 + rand() * 3, h);
      }
      for (let i = 0; i < 180; i++) {
        const x = rand() * w;
        const y = rand() * h;
        c.strokeStyle = i % 2 === 0 ? 'rgba(24,14,8,0.45)' : 'rgba(180,140,100,0.16)';
        c.lineWidth = 1.5 + rand() * 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rand() - 0.5) * 10, y + 32 + rand() * 75);
        c.stroke();
      }
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 urban city asphalt texture with realistic aggregate grain & road markings.
 */
export function makeAsphaltRoadTex(ctx: ZoneBuilderCtx, rx = 1, ry = 6): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(7702);
      c.fillStyle = '#333b48';
      c.fillRect(0, 0, w, h);

      for (let i = 0; i < 3200; i++) {
        const v = 42 + Math.floor(rand() * 44);
        c.fillStyle = `rgba(${v},${v + 4},${v + 10},0.48)`;
        c.fillRect(rand() * w, rand() * h, 2, 2);
      }

      // Outer curb shoulder lines
      c.fillStyle = 'rgba(248,250,252,0.82)';
      c.fillRect(22, 0, 10, h);
      c.fillRect(w - 32, 0, 10, h);

      // Center dashed yellow divider
      c.fillStyle = '#facc15';
      for (let y = 20; y < h; y += 96) {
        c.fillRect(w * 0.5 - 6, y, 12, 52);
      }
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 granular terracotta athletics track texture with lane striping.
 */
export function makeAthleticsTrackTex(ctx: ZoneBuilderCtx, rx = 4, ry = 4): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(6022);
      c.fillStyle = '#b4442b';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(245,140,105,0.20)' : 'rgba(95,28,16,0.25)';
        c.fillRect(rand() * w, rand() * h, 2, 2);
      }
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (let y = 64; y < h; y += 84) {
        c.fillRect(0, y, w, 4);
      }
    },
    rx,
    ry,
  );
}

/**
 * High-resolution 512x512 polished veined marble texture for grand halls, Diretoria, and Enfermaria.
 */
export function makeMarbleTileTex(
  ctx: ZoneBuilderCtx,
  rx = 8,
  ry = 8,
  base = '#f1eee8',
  vein = '#b8b2a6',
): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      const rand = seededRand(3091);
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);

      // Delicate diagonal marble veins
      c.strokeStyle = vein;
      for (let i = 0; i < 26; i++) {
        c.globalAlpha = 0.16 + rand() * 0.18;
        c.lineWidth = 1 + rand() * 2.5;
        let x = rand() * w;
        let y = rand() * h;
        c.beginPath();
        c.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += 22 + rand() * 44;
          y += (rand() - 0.35) * 40;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.globalAlpha = 1;

      // Crisp 128px marble slab seams
      c.strokeStyle = 'rgba(130, 124, 114, 0.35)';
      c.lineWidth = 2;
      for (let p = 0; p <= w; p += 128) {
        c.beginPath();
        c.moveTo(p, 0);
        c.lineTo(p, h);
        c.stroke();
        c.beginPath();
        c.moveTo(0, p);
        c.lineTo(w, p);
        c.stroke();
      }
    },
    rx,
    ry,
  );
}

export function makeCrestTex(ctx: ZoneBuilderCtx): THREE.CanvasTexture {
  return createCanvasTex(ctx, 512, 512, (c, w, h) => {
    const grad = c.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, w * 0.55);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#0b1224');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 16;
    c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = '#1e3a8a';
    c.beginPath();
    c.moveTo(w / 2, 54);
    c.lineTo(w - 76, 124);
    c.lineTo(w - 92, 348);
    c.lineTo(w / 2, h - 52);
    c.lineTo(92, 348);
    c.lineTo(76, 124);
    c.closePath();
    c.fill();
    c.strokeStyle = '#fcd34d';
    c.lineWidth = 12;
    c.stroke();
    c.fillStyle = '#fef3c7';
    c.font = 'bold 210px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('N', w / 2, h / 2 + 16);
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
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#070b16');
    c.fillStyle = g;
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

/**
 * High-resolution 512x512 richly bound mahogany library bookshelf texture.
 */
export function makeBookshelfTex(ctx: ZoneBuilderCtx): THREE.CanvasTexture {
  return createCanvasTex(
    ctx,
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#2d180d';
      c.fillRect(0, 0, w, h);
      const colors = [
        '#991b1b',
        '#1e3a8a',
        '#166534',
        '#92400e',
        '#581c87',
        '#0f766e',
        '#b45309',
        '#334155',
        '#7c2d12',
        '#1e40af',
      ];
      for (let row = 0; row < 5; row++) {
        const sy = row * 100 + 10;
        // Deep interior shelf shadow
        const sg = c.createLinearGradient(0, sy, 0, sy + 82);
        sg.addColorStop(0, 'rgba(0,0,0,0.55)');
        sg.addColorStop(0.28, 'rgba(0,0,0,0.08)');
        sg.addColorStop(1, 'rgba(0,0,0,0.32)');
        c.fillStyle = sg;
        c.fillRect(0, sy, w, 82);

        // Beveled oak shelf plank
        c.fillStyle = '#6c4226';
        c.fillRect(0, sy + 80, w, 12);
        c.fillStyle = '#9a653f';
        c.fillRect(0, sy + 80, w, 3);

        let x = 10;
        let idx = row * 13;
        while (x < w - 22) {
          const bw = 16 + ((idx * 7) % 18);
          const bh = 54 + ((idx * 11) % 24);
          const by = sy + 80 - bh;
          c.fillStyle = colors[idx % colors.length];
          c.fillRect(x, by, bw - 2, bh);
          // Spine highlight & shadow edge
          c.fillStyle = 'rgba(255,255,255,0.18)';
          c.fillRect(x + 1, by, 2.5, bh);
          c.fillStyle = 'rgba(0,0,0,0.34)';
          c.fillRect(x + bw - 4, by, 2, bh);
          // Gold embossed bands
          c.fillStyle = 'rgba(253, 224, 71, 0.72)';
          c.fillRect(x + 2, by + 9, bw - 6, 3);
          c.fillRect(x + 2, by + bh - 12, bw - 6, 2.5);
          x += bw;
          idx++;
        }
      }
    },
    1,
    1,
  );
}

// ============================================================================
// COLLIDER & INVISIBLE MAP BOUNDARY WALL HELPERS
// ============================================================================

export function addBoxCollider(
  ctx: ZoneBuilderCtx,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  minY?: number,
  maxY?: number,
): void {
  const box: WalkColliderBox = {
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  };
  if (minY !== undefined) box.minY = minY;
  if (maxY !== undefined) box.maxY = maxY;
  ctx.colliders.push(box);
}

export function addRotatedBoxCollider(
  ctx: ZoneBuilderCtx,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw = 0,
  minY?: number,
  maxY?: number,
): void {
  const c = Math.abs(Math.cos(yaw));
  const s = Math.abs(Math.sin(yaw));
  const extX = halfW * c + halfD * s;
  const extZ = halfW * s + halfD * c;
  addBoxCollider(ctx, cx, cz, extX, extZ, minY, maxY);
}

/**
 * Creates 4 impenetrable invisible perimeter boundary walls around any Story Mode map
 * (both physical WalkColliderBox barriers and invisible wall volumes in the 3D scene).
 */
export function buildInvisibleMapBoundaryWalls(
  ctx: ZoneBuilderCtx,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  wallHeight = 16,
): void {
  const thickness = 3.0;
  const widthX = bounds.maxX - bounds.minX + thickness * 2;
  const depthZ = bounds.maxZ - bounds.minZ + thickness * 2;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;

  // 4 solid WalkColliderBox perimeter walls
  ctx.colliders.push(
    {
      minX: bounds.minX - thickness,
      maxX: bounds.maxX + thickness,
      minZ: bounds.minZ - thickness,
      maxZ: bounds.minZ,
    },
    {
      minX: bounds.minX - thickness,
      maxX: bounds.maxX + thickness,
      minZ: bounds.maxZ,
      maxZ: bounds.maxZ + thickness,
    },
    {
      minX: bounds.minX - thickness,
      maxX: bounds.minX,
      minZ: bounds.minZ - thickness,
      maxZ: bounds.maxZ + thickness,
    },
    {
      minX: bounds.maxX,
      maxX: bounds.maxX + thickness,
      minZ: bounds.minZ - thickness,
      maxZ: bounds.maxZ + thickness,
    },
  );

  // Explicit invisible 3D wall meshes tagged for scene inspection/raycast boundary
  const invisibleMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const wallSpecs: Array<[number, number, number, number, number]> = [
    [cx, wallHeight * 0.5, bounds.minZ - thickness * 0.5, widthX, thickness],
    [cx, wallHeight * 0.5, bounds.maxZ + thickness * 0.5, widthX, thickness],
    [bounds.minX - thickness * 0.5, wallHeight * 0.5, cz, thickness, depthZ],
    [bounds.maxX + thickness * 0.5, wallHeight * 0.5, cz, thickness, depthZ],
  ];
  for (const [wx, wy, wz, sw, sd] of wallSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(sw, wallHeight, sd), invisibleMat);
    wall.position.set(wx, wy, wz);
    wall.visible = false;
    wall.userData.isInvisibleBoundary = true;
    ctx.group.add(wall);
  }
}

// ============================================================================
// UPGRADED HIGH-CRAFT COMPOSITE 3D PROPS (WITH OPTIONAL AUTOMATIC COLLISION)
// ============================================================================

/**
 * Reusable high-craft anime 3D architectural column with tiered plinth, fluted shaft & gilded capital.
 */
export function buildClassicalColumn(height: number, radius = 0.48, color = '#ece7dc', gold = '#d4af37'): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#dcd5c7', roughness: 0.58, metalness: 0.06 });
  const goldMat = new THREE.MeshStandardMaterial({ color: gold, roughness: 0.28, metalness: 0.82 });

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.9, 0.32, radius * 2.9), trimMat);
  basePlinth.position.y = 0.16;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.5, 0.36, radius * 2.5), stoneMat);
  plinth.position.y = 0.48;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.02, 0.055, 6, 14), goldMat);
  baseRing.rotation.x = Math.PI * 0.5;
  baseRing.position.y = 0.68;

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius, height - 1.25, 14), stoneMat);
  shaft.position.y = height * 0.5 + 0.06;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.065, 6, 14), goldMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = height - 0.62;
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.6, 0.28, radius * 2.6), trimMat);
  abacus.position.y = height - 0.44;
  const capital = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.95, 0.3, radius * 2.95), stoneMat);
  capital.position.y = height - 0.15;

  g.add(basePlinth, plinth, baseRing, shaft, ring, abacus, capital);
  return g;
}

/**
 * Detailed multi-part anime cherry-blossom or emerald tree with flared roots, textured bark,
 * angled limbs, and 7 layered foliage canopies.
 * Pass `ctx` + `(x, y, z)` to automatically place it AND register solid trunk collision!
 */
export function buildAnimeTree(
  isCherry = true,
  scale = 1.0,
  barkTex?: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: isCherry ? '#5f3f30' : '#563c27',
    map: barkTex,
    roughness: 0.92,
  });
  const leafColor1 = isCherry ? '#f9a8d4' : '#2f7c37';
  const leafColor2 = isCherry ? '#fbcfe8' : '#4fa347';
  const leafColor3 = isCherry ? '#f472b6' : '#235e29';
  const leafColor4 = isCherry ? '#fce7f3' : '#6cc059';

  // Flared root buttresses
  const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.68 * scale, 0.7 * scale, 8), trunkMat);
  rootBase.position.y = 0.35 * scale;
  rootBase.castShadow = true;
  g.add(rootBase);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.44 * scale, 3.2 * scale, 9), trunkMat);
  trunk.position.y = 1.75 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 3 angled main boughs for organic silhouette
  const boughAngles = [0.2, 2.35, 4.35];
  for (let i = 0; i < boughAngles.length; i++) {
    const a = boughAngles[i];
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.19 * scale, 1.95 * scale, 7), trunkMat);
    branch.position.set(Math.cos(a) * 0.62 * scale, 3.15 * scale, Math.sin(a) * 0.62 * scale);
    branch.rotation.z = -Math.cos(a) * 0.62;
    branch.rotation.x = Math.sin(a) * 0.62;
    branch.castShadow = true;
    g.add(branch);
  }

  const puffs = [
    { pos: [0, 4.55, 0], r: 1.82, c: leafColor1, sy: 0.82 },
    { pos: [-1.35, 3.8, 0.55], r: 1.4, c: leafColor2, sy: 0.78 },
    { pos: [1.38, 3.85, -0.45], r: 1.44, c: leafColor2, sy: 0.8 },
    { pos: [0.35, 3.95, 1.25], r: 1.28, c: leafColor3, sy: 0.76 },
    { pos: [-0.52, 3.92, -1.2], r: 1.32, c: leafColor3, sy: 0.78 },
    { pos: [0.22, 5.2, -0.18], r: 1.18, c: leafColor4, sy: 0.74 },
    { pos: [-0.9, 4.45, -0.75], r: 1.05, c: leafColor4, sy: 0.75 },
  ];
  for (const p of puffs) {
    const mat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.84, flatShading: true });
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r * scale, 1), mat);
    crown.position.set(p.pos[0] * scale, p.pos[1] * scale, p.pos[2] * scale);
    crown.scale.set(1.16, p.sy, 1.12);
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
  }

  return g;
}

/**
 * Places an upgraded multi-part anime tree AND adds a solid trunk WalkColliderBox so players cannot walk through it.
 */
export function placeAnimeTreeWithCollider(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  isCherry = true,
  scale = 1.0,
  barkTex?: THREE.Texture,
  parentGroup?: THREE.Object3D,
  minY?: number,
  maxY?: number,
): THREE.Group {
  const tree = buildAnimeTree(isCherry, scale, barkTex);
  tree.position.set(x, y, z);
  (parentGroup ?? ctx.group).add(tree);
  const r = Math.max(0.58, 0.56 * scale);
  addBoxCollider(ctx, x, z, r, r, minY, maxY);
  return tree;
}

/**
 * Builds a multi-stone mossy granite boulder formation AND registers a solid collider.
 */
export function buildBoulderRock(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  radius = 1.5,
  scaleY = 0.78,
  rockTex?: THREE.Texture,
  parentGroup?: THREE.Object3D,
  minY?: number,
  maxY?: number,
): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#808892',
    map: rockTex,
    roughness: 0.92,
    flatShading: true,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: '#5f6772',
    map: rockTex,
    roughness: 0.95,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.9, flatShading: true });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 1), rockMat);
  mainRock.scale.set(1.12, scaleY, 0.96);
  mainRock.position.y = radius * scaleY * 0.55;
  mainRock.rotation.set(0.18, (x * 0.37 + z * 0.19) % Math.PI, 0.12);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  g.add(mainRock);

  const sub1 = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.56, 0), darkRockMat);
  sub1.position.set(radius * 0.62, radius * scaleY * 0.32, radius * 0.38);
  sub1.scale.set(1.05, 0.72, 0.9);
  sub1.castShadow = true;
  g.add(sub1);

  const sub2 = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.44, 0), darkRockMat);
  sub2.position.set(-radius * 0.58, radius * scaleY * 0.25, -radius * 0.36);
  sub2.scale.set(0.95, 0.68, 1.05);
  sub2.castShadow = true;
  g.add(sub2);

  const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.58, 0), mossMat);
  mossCap.position.set(-radius * 0.08, radius * scaleY * 0.92, radius * 0.05);
  mossCap.scale.set(1.1, 0.24, 0.95);
  g.add(mossCap);

  g.position.set(x, y, z);
  (parentGroup ?? ctx.group).add(g);

  const colR = radius * 1.02;
  addBoxCollider(ctx, x, z, colR, colR * 0.94, minY, maxY);
  return g;
}

/**
 * Builds a multi-ridge rocky mountain peak with flanking crags and optional summit snow/moss cap,
 * registering solid base collision so players cannot walk through mountains.
 */
export function buildMountainPeak(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  baseRadius = 28,
  height = 55,
  rockTex?: THREE.Texture,
  snowCap = true,
  parentGroup?: THREE.Object3D,
): THREE.Group {
  const g = new THREE.Group();
  const cliffMat = new THREE.MeshStandardMaterial({
    color: '#6b7584',
    map: rockTex,
    roughness: 0.94,
    flatShading: true,
  });
  const flankMat = new THREE.MeshStandardMaterial({
    color: '#545f6e',
    map: rockTex,
    roughness: 0.96,
    flatShading: true,
  });
  const grassSlopeMat = new THREE.MeshStandardMaterial({ color: '#3b6e3c', roughness: 0.92, flatShading: true });

  const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(baseRadius, height, 8), cliffMat);
  mainPeak.position.y = height * 0.5;
  mainPeak.rotation.y = (x * 0.07 + z * 0.05) % Math.PI;
  mainPeak.castShadow = true;
  mainPeak.receiveShadow = true;
  g.add(mainPeak);

  // Flanking jagged sub-peaks for organic silhouette
  const flank1 = new THREE.Mesh(new THREE.ConeGeometry(baseRadius * 0.66, height * 0.68, 7), flankMat);
  flank1.position.set(baseRadius * 0.45, height * 0.34, baseRadius * 0.25);
  flank1.rotation.y = 0.8;
  g.add(flank1);

  const flank2 = new THREE.Mesh(new THREE.ConeGeometry(baseRadius * 0.58, height * 0.58, 7), flankMat);
  flank2.position.set(-baseRadius * 0.48, height * 0.29, -baseRadius * 0.22);
  flank2.rotation.y = 2.1;
  g.add(flank2);

  // Verdant foothill skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(baseRadius * 0.72, baseRadius * 1.08, height * 0.22, 9), grassSlopeMat);
  skirt.position.y = height * 0.11;
  g.add(skirt);

  if (snowCap) {
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(baseRadius * 0.34, height * 0.32, 8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78, flatShading: true }),
    );
    cap.position.y = height * 0.85;
    cap.rotation.y = mainPeak.rotation.y;
    g.add(cap);
  }

  g.position.set(x, y, z);
  (parentGroup ?? ctx.group).add(g);

  // Solid base collision
  const colR = baseRadius * 0.78;
  addBoxCollider(ctx, x, z, colR, colR);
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
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.75 });
  const accentMat = new THREE.MeshStandardMaterial({ color: goldAccent, roughness: 0.28, metalness: 0.82 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  ctx.lampBulbMats.push(bulbMat);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.45, 8), poleMat);
  plinth.position.y = 0.225;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 10), accentMat);
  baseRing.rotation.x = Math.PI * 0.5;
  baseRing.position.y = 0.48;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, height, 8), poleMat);
  pole.position.y = height * 0.5;
  pole.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.13, 0.24, 8), accentMat);
  collar.position.y = height - 0.1;
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), bulbMat);
  bulb.position.y = height + 0.18;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 6), poleMat);
  cap.position.y = height + 0.46;
  g.add(plinth, baseRing, pole, collar, bulb, cap);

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
 * Multi-tier circular water fountain with carved stonework, gilded crest & shimmering water.
 */
export function buildMonumentalFountain(
  ctx: ZoneBuilderCtx,
  x: number,
  z: number,
  radius = 4.5,
): { group: THREE.Group; waterMat: THREE.MeshStandardMaterial; sprayMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneTex = makeStonePlazaTex(ctx, 4, 2, '#ded8ca', '#9e9584');
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: '#e5dfd2', roughness: 0.48, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.28, metalness: 0.84 });
  const waterTex = makeWaterCausticsTex(ctx, 3, 3, '#0284c7');
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#38bdf8',
    roughness: 0.12,
    metalness: 0.28,
    transparent: true,
    opacity: 0.9,
  });

  // Outer carved stone basin rim + stepped skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.52, radius + 0.72, 0.26, 28), stoneMat);
  skirt.position.y = 0.13;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 12, 32), stoneMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.58;
  const basinBase = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.35, radius + 0.5, 0.58, 28), stoneMat);
  basinBase.position.y = 0.32;
  basinBase.castShadow = true;
  basinBase.receiveShadow = true;
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.18, 28), waterMat);
  waterDisc.rotation.x = -Math.PI * 0.5;
  waterDisc.position.y = 0.68;
  ctx.waterMeshes.push(waterDisc);

  // Pedestal + 2 carved bowls + gilded finial
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 1.05, 2.5, 14), stoneMat);
  ped.position.y = 1.45;
  const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.25, 0.52, 18), stoneMat);
  bowl1.position.y = 1.98;
  const goldBand = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.48, 0.05, 6, 20), goldMat);
  goldBand.rotation.x = Math.PI * 0.5;
  goldBand.position.y = 2.2;
  const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.12, 0.42, 16), stoneMat);
  bowl2.position.y = 3.15;
  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), goldMat);
  spire.position.y = 3.9;

  const sprayMesh = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.22, 1.9, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  sprayMesh.position.y = 4.45;
  sprayMesh.rotation.x = Math.PI;

  g.add(skirt, basinBase, rim, waterDisc, ped, bowl1, goldBand, bowl2, spire, sprayMesh);
  g.position.set(x, 0, z);
  ctx.group.add(g);
  ctx.colliders.push({
    minX: x - radius - 0.45,
    maxX: x + radius + 0.45,
    minZ: z - radius - 0.45,
    maxZ: z + radius + 0.45,
  });

  return { group: g, waterMat, sprayMesh };
}

/**
 * Upgraded slatted hardwood park/courtyard bench with scrolled wrought-iron legs & armrests.
 * Pass `ctx` to automatically add a yaw-aware solid WalkColliderBox!
 */
export function buildBench(
  x: number,
  z: number,
  yaw = 0,
  y = 0,
  ctx?: ZoneBuilderCtx,
  minY?: number,
  maxY?: number,
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#9c5c33', roughness: 0.68 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#7c4422', roughness: 0.74 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.76 });

  // 3 sculpted wooden seat slats
  for (const dz of [-0.17, 0, 0.17]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.065, 0.14), woodMat);
    slat.position.set(0, 0.48, dz);
    slat.castShadow = true;
    g.add(slat);
  }
  // 2 curved backrest slats
  for (const dy of [0.72, 0.92]) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.06), woodDarkMat);
    backSlat.position.set(0, dy, -0.25 - (dy - 0.72) * 0.18);
    backSlat.rotation.x = -0.16;
    backSlat.castShadow = true;
    g.add(backSlat);
  }
  // Cast-iron legs, backrest struts & armrests
  for (const sx of [-0.88, 0.88]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), ironMat);
    legF.position.set(sx, 0.24, 0.2);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.08), ironMat);
    legB.position.set(sx, 0.48, -0.24);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.48), ironMat);
    arm.position.set(sx, 0.66, -0.02);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.44), ironMat);
    strut.position.set(sx, 0.22, 0);
    g.add(legF, legB, arm, strut);
  }

  g.position.set(x, y, z);
  g.rotation.y = yaw;

  if (ctx) {
    addRotatedBoxCollider(ctx, x, z, 1.08, 0.34, yaw, minY, maxY);
  }
  return g;
}

/**
 * High-detail wooden chair with 4 legs, cushioned seat & slatted backrest + automatic solid collider.
 */
export function buildChairWithCollider(
  ctx: ZoneBuilderCtx,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  seatColor = '#9a653c',
  frameColor = '#334155',
  minY?: number,
  maxY?: number,
): THREE.Group {
  const g = new THREE.Group();
  const seatMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.68 });
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.42, metalness: 0.55 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.48), seatMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.06), seatMat);
  back.position.set(0, 0.72, -0.22);
  back.castShadow = true;
  g.add(seat, back);

  for (const lx of [-0.2, 0.2]) {
    for (const lz of [-0.19, 0.19]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 6), frameMat);
      leg.position.set(lx, 0.23, lz);
      g.add(leg);
    }
  }

  g.position.set(x, y, z);
  g.rotation.y = yaw;
  ctx.group.add(g);
  addRotatedBoxCollider(ctx, x, z, 0.28, 0.28, yaw, minY, maxY);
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
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.5,
    roughness: 0.28,
  });

  const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.6, 0.38), frameMat);
  leftP.position.set(-1.55, 1.8, 0);
  const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.6, 0.38), frameMat);
  rightP.position.set(1.55, 1.8, 0);
  const topB = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.46, 0.46), frameMat);
  topB.position.set(0, 3.7, 0);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.1, 0.52), trimMat);
  strip.position.set(0, 3.45, 0);

  const signTex = makeSignTex(ctx, title, subtitle, '#0b1020', accentHex, '#ffffff');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.35, 0.84),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
  );
  signMesh.position.set(0, 4.38, 0.02);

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
  const stepTex = makeStonePlazaTex(ctx, 2, 1, stepColor, '#8c8a85');
  const stepMat = new THREE.MeshStandardMaterial({ map: stepTex, color: stepColor, roughness: 0.6 });
  const railMat = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.32, metalness: 0.78 });
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;

  for (let i = 0; i < steps; i++) {
    const sy = yStart + dy * (i + 0.5) - 0.04;
    const sz = zStart + dz * (i + 0.5);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(width, Math.abs(dy) + 0.08, Math.abs(dz) + 0.08),
      stepMat,
    );
    step.position.set(xCenter, sy, sz);
    step.receiveShadow = true;
    ctx.group.add(step);
  }

  // Handrails along both sides + solid height-scoped handrail colliders (prevents walking off stairs sideways!)
  const totalZ = zEnd - zStart;
  const totalY = yEnd - yStart;
  const slopeLen = Math.hypot(totalZ, totalY);
  const slopeAngle = Math.atan2(totalY, Math.abs(totalZ)) * (totalZ >= 0 ? -1 : 1);
  const minZ = Math.min(zStart, zEnd);
  const maxZ = Math.max(zStart, zEnd);
  const minY = Math.min(yStart, yEnd);
  const maxY = Math.max(yStart, yEnd);

  for (const side of [-1, 1]) {
    const railX = xCenter + side * (width * 0.5 - 0.08);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, slopeLen), railMat);
    rail.position.set(railX, (yStart + yEnd) * 0.5 + 0.95, (zStart + zEnd) * 0.5);
    rail.rotation.x = slopeAngle;
    ctx.group.add(rail);

    // Side safety rail collider along the stair span (scoped to stair vertical envelope so other floors remain open)
    ctx.colliders.push({
      minX: railX - 0.16,
      maxX: railX + 0.16,
      minZ: minZ + 0.35,
      maxZ: maxZ - 0.35,
      minY: minY + 0.25,
      maxY: maxY - 0.25,
    });
  }

  // Invisible smooth collision ramp plane for NexusWorldPhysics downward raycasting (zero step jitter!)
  const rampGeo = new THREE.PlaneGeometry(width, slopeLen);
  const rampMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const rampMesh = new THREE.Mesh(rampGeo, rampMat);
  rampMesh.position.set(xCenter, (yStart + yEnd) * 0.5, (zStart + zEnd) * 0.5);
  rampMesh.rotation.x = -Math.PI * 0.5 + slopeAngle;
  rampMesh.userData.nexusWalkableStair = true;
  ctx.group.add(rampMesh);

  const minX = xCenter - width * 0.52;
  const maxX = xCenter + width * 0.52;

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
