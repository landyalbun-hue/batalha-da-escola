import * as THREE from 'three';
import { ArenaId, GraphicsQualityPreset } from '../types/game';

export interface ArenaLightingPreset {
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  exposure: number;
}

export type AmbientParticleKind =
  | 'sakura_petals'
  | 'embers'
  | 'sparks'
  | 'fireflies'
  | 'ash'
  | 'wind_motes'
  | 'void_orbs'
  | 'energy_sparks'
  | 'steam_puffs'
  | 'falling_leaves'
  | 'stadium_dust'
  | 'cave_spores';

export type ImpactDecalKind = 'crater' | 'scorch' | 'ice' | 'water_ripple' | 'spatial_warp' | 'void_rift';

export const ARENA_LIGHTING_PRESETS: Record<ArenaId, ArenaLightingPreset> = {
  grand_tournament: {
    hemiSky: '#f5b67c',
    hemiGround: '#3d2838',
    hemiIntensity: 1.05,
    keyColor: '#ffcf86',
    keyIntensity: 1.85,
    keyPos: [12, 16, 8],
    rimColor: '#a78bfa',
    rimIntensity: 0.95,
    rimPos: [-12, 10, -11],
    exposure: 1.18,
  },
  industrial: {
    hemiSky: '#6ea8d8',
    hemiGround: '#1a2028',
    hemiIntensity: 0.85,
    keyColor: '#9dd6ff',
    keyIntensity: 1.55,
    keyPos: [11, 14, -6],
    rimColor: '#fb923c',
    rimIntensity: 0.85,
    rimPos: [-11, 7, 8],
    exposure: 1.12,
  },
  rooftop_academy: {
    hemiSky: '#ffb067',
    hemiGround: '#43273b',
    hemiIntensity: 1.1,
    keyColor: '#ff9642',
    keyIntensity: 2.05,
    keyPos: [15, 7.5, -13],
    rimColor: '#7dd3fc',
    rimIntensity: 0.78,
    rimPos: [-10, 9, 10],
    exposure: 1.2,
  },
  subterranean_ruins: {
    hemiSky: '#4fe3cf',
    hemiGround: '#0e2324',
    hemiIntensity: 0.9,
    keyColor: '#7ff5e6',
    keyIntensity: 1.5,
    keyPos: [2, 18, -4],
    rimColor: '#22d3ee',
    rimIntensity: 1.05,
    rimPos: [-10, 5, 8],
    exposure: 1.14,
  },
  cidade_clandestina: {
    hemiSky: '#8c3b8e',
    hemiGround: '#161124',
    hemiIntensity: 0.78,
    keyColor: '#f472b6',
    keyIntensity: 1.35,
    keyPos: [-9, 10, -7],
    rimColor: '#38bdf8',
    rimIntensity: 1.25,
    rimPos: [11, 8, 9],
    exposure: 1.16,
  },
  campus_externo: {
    hemiSky: '#8fd3ff',
    hemiGround: '#3e5e38',
    hemiIntensity: 1.15,
    keyColor: '#fff2cc',
    keyIntensity: 1.95,
    keyPos: [12, 18, 9],
    rimColor: '#93c5fd',
    rimIntensity: 0.7,
    rimPos: [-12, 9, -8],
    exposure: 1.18,
  },
  cidade_metropole: {
    hemiSky: '#9ad8ff',
    hemiGround: '#333b48',
    hemiIntensity: 1.12,
    keyColor: '#fff5dc',
    keyIntensity: 1.9,
    keyPos: [14, 18, 10],
    rimColor: '#7dd3fc',
    rimIntensity: 0.75,
    rimPos: [-11, 10, -9],
    exposure: 1.16,
  },
  cidade_destruida: {
    hemiSky: '#f97316',
    hemiGround: '#241510',
    hemiIntensity: 0.95,
    keyColor: '#ff8a3d',
    keyIntensity: 1.85,
    keyPos: [11, 12, -10],
    rimColor: '#fbbf24',
    rimIntensity: 0.95,
    rimPos: [-10, 6, 8],
    exposure: 1.16,
  },
  super_torneio: {
    hemiSky: '#7ea8ff',
    hemiGround: '#211c3d',
    hemiIntensity: 1.05,
    keyColor: '#fde68a',
    keyIntensity: 1.9,
    keyPos: [10, 18, 8],
    rimColor: '#38bdf8',
    rimIntensity: 1.15,
    rimPos: [-12, 11, -10],
    exposure: 1.22,
  },
  campo_treinamento: {
    hemiSky: '#b6dcff',
    hemiGround: '#202b3d',
    hemiIntensity: 1.1,
    keyColor: '#e0f2fe',
    keyIntensity: 1.75,
    keyPos: [8, 16, 7],
    rimColor: '#38bdf8',
    rimIntensity: 0.85,
    rimPos: [-10, 9, -8],
    exposure: 1.15,
  },
  patio_escola: {
    hemiSky: '#d8b4fe',
    hemiGround: '#4a3d52',
    hemiIntensity: 1.15,
    keyColor: '#ffe9d6',
    keyIntensity: 1.92,
    keyPos: [12, 17, 9],
    rimColor: '#f472b6',
    rimIntensity: 0.82,
    rimPos: [-11, 9, -8],
    exposure: 1.18,
  },
  vulcao_ilha: {
    hemiSky: '#ff7033',
    hemiGround: '#401107',
    hemiIntensity: 1.02,
    keyColor: '#ff7b29',
    keyIntensity: 2.05,
    keyPos: [0, 11, -16],
    rimColor: '#fde047',
    rimIntensity: 1.05,
    rimPos: [-11, 6, 9],
    exposure: 1.2,
  },
  floresta_ilha: {
    hemiSky: '#b2f09a',
    hemiGround: '#1c3b20',
    hemiIntensity: 1.08,
    keyColor: '#fff1a8',
    keyIntensity: 1.85,
    keyPos: [10, 17, -6],
    rimColor: '#4ade80',
    rimIntensity: 0.78,
    rimPos: [-10, 7, 9],
    exposure: 1.15,
  },
  dimensao_vazio: {
    hemiSky: '#a855f7',
    hemiGround: '#12061e',
    hemiIntensity: 0.92,
    keyColor: '#e879f9',
    keyIntensity: 1.55,
    keyPos: [0, 14, -14],
    rimColor: '#7c3aed',
    rimIntensity: 1.3,
    rimPos: [-12, 8, 10],
    exposure: 1.2,
  },
};

interface SkyThemeConfig {
  zenith: string;
  mid: string;
  horizon: string;
  ground: string;
  sunColor?: string;
  sunX?: number;
  sunY?: number;
  sunRadius?: number;
  clouds?: 'warm' | 'day' | 'storm' | 'apocalypse' | 'none';
  stars?: boolean;
  nebula?: boolean;
}

const SKY_THEMES: Record<ArenaId, SkyThemeConfig> = {
  grand_tournament: {
    zenith: '#1e1948',
    mid: '#6b2f6c',
    horizon: '#f59e4b',
    ground: '#2b1b2d',
    sunColor: '#ffd27d',
    sunX: 0.72,
    sunY: 0.44,
    sunRadius: 46,
    clouds: 'warm',
    stars: true,
  },
  industrial: {
    zenith: '#08121f',
    mid: '#122842',
    horizon: '#284d6e',
    ground: '#0b1018',
    clouds: 'none',
  },
  rooftop_academy: {
    zenith: '#2a1c52',
    mid: '#a83c55',
    horizon: '#ff9436',
    ground: '#2b1828',
    sunColor: '#fff2b2',
    sunX: 0.52,
    sunY: 0.48,
    sunRadius: 58,
    clouds: 'warm',
  },
  subterranean_ruins: {
    zenith: '#05151a',
    mid: '#0b2b33',
    horizon: '#14474f',
    ground: '#040c0f',
    clouds: 'none',
  },
  cidade_clandestina: {
    zenith: '#070616',
    mid: '#1b1138',
    horizon: '#4a1b54',
    ground: '#0a0714',
    clouds: 'storm',
    stars: true,
  },
  campus_externo: {
    zenith: '#1f70d6',
    mid: '#5fb6ff',
    horizon: '#d8f1ff',
    ground: '#3a5936',
    sunColor: '#fffbe0',
    sunX: 0.74,
    sunY: 0.28,
    sunRadius: 40,
    clouds: 'day',
  },
  cidade_metropole: {
    zenith: '#1c63c9',
    mid: '#5daef7',
    horizon: '#d8eeff',
    ground: '#313a47',
    sunColor: '#fff9db',
    sunX: 0.78,
    sunY: 0.25,
    sunRadius: 36,
    clouds: 'day',
  },
  cidade_destruida: {
    zenith: '#2b100b',
    mid: '#7d2911',
    horizon: '#f57c2a',
    ground: '#1f100b',
    sunColor: '#ffb74d',
    sunX: 0.62,
    sunY: 0.45,
    sunRadius: 54,
    clouds: 'apocalypse',
  },
  super_torneio: {
    zenith: '#05081d',
    mid: '#141d4d',
    horizon: '#3c3178',
    ground: '#0b0e26',
    clouds: 'storm',
    stars: true,
    nebula: true,
  },
  campo_treinamento: {
    zenith: '#0d1b30',
    mid: '#1b3556',
    horizon: '#355c82',
    ground: '#101824',
    clouds: 'none',
  },
  patio_escola: {
    zenith: '#2876d8',
    mid: '#78bfff',
    horizon: '#f9dcf5',
    ground: '#4a3d52',
    sunColor: '#fff8de',
    sunX: 0.7,
    sunY: 0.28,
    sunRadius: 42,
    clouds: 'day',
  },
  vulcao_ilha: {
    zenith: '#1d090a',
    mid: '#69190d',
    horizon: '#ff5d14',
    ground: '#210906',
    clouds: 'apocalypse',
  },
  floresta_ilha: {
    zenith: '#1f6e5c',
    mid: '#54b07e',
    horizon: '#d8f5bc',
    ground: '#15311c',
    sunColor: '#fff7ba',
    sunX: 0.65,
    sunY: 0.27,
    sunRadius: 46,
    clouds: 'day',
  },
  dimensao_vazio: {
    zenith: '#05020c',
    mid: '#230847',
    horizon: '#62149c',
    ground: '#070210',
    stars: true,
    nebula: true,
    clouds: 'none',
  },
};

function createPaintedSkyTexture(arenaId: ArenaId): THREE.CanvasTexture {
  const cfg = SKY_THEMES[arenaId];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, cfg.zenith);
  grad.addColorStop(0.36, cfg.mid);
  grad.addColorStop(0.54, cfg.horizon);
  grad.addColorStop(0.68, cfg.ground);
  grad.addColorStop(1, cfg.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Deterministic pseudo-random helper so every arena sky looks intentional & painted
  let seed = arenaId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 17) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  if (cfg.nebula) {
    for (let i = 0; i < 16; i++) {
      const nx = rnd() * 512;
      const ny = 18 + rnd() * 115;
      const nr = 32 + rnd() * 68;
      const ng = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
      const col =
        arenaId === 'dimensao_vazio'
          ? i % 2 === 0
            ? 'rgba(192, 64, 255, 0.32)'
            : 'rgba(110, 28, 220, 0.28)'
          : i % 2 === 0
            ? 'rgba(56, 189, 248, 0.22)'
            : 'rgba(250, 204, 21, 0.16)';
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (cfg.stars) {
    for (let i = 0; i < 130; i++) {
      const sx = rnd() * 512;
      const sy = rnd() * 110;
      const r = rnd() > 0.85 ? 1.8 : 1.0;
      ctx.fillStyle = `rgba(255,255,255,${(0.35 + rnd() * 0.65).toFixed(2)})`;
      ctx.fillRect(sx, sy, r, r);
    }
  }

  if (cfg.sunColor && cfg.sunX !== undefined && cfg.sunY !== undefined && cfg.sunRadius) {
    const cx = cfg.sunX * 512;
    const cy = cfg.sunY * 256;
    const glow = ctx.createRadialGradient(cx, cy, cfg.sunRadius * 0.12, cx, cy, cfg.sunRadius * 2.2);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.28, cfg.sunColor);
    glow.addColorStop(0.6, `${cfg.sunColor}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, cfg.sunRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (cfg.clouds && cfg.clouds !== 'none') {
    const cloudCount = cfg.clouds === 'apocalypse' ? 28 : 22;
    for (let i = 0; i < cloudCount; i++) {
      const cx = rnd() * 512;
      const cy = 42 + rnd() * 82;
      const cw = 36 + rnd() * 76;
      const ch = 8 + rnd() * 16;
      ctx.fillStyle =
        cfg.clouds === 'day'
          ? 'rgba(255,255,255,0.68)'
          : cfg.clouds === 'warm'
            ? i % 2 === 0
              ? 'rgba(255,196,120,0.45)'
              : 'rgba(180,82,115,0.38)'
            : cfg.clouds === 'apocalypse'
              ? i % 2 === 0
                ? 'rgba(65,24,18,0.58)'
                : 'rgba(245,120,40,0.36)'
              : 'rgba(92,66,140,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.fill();
      if (cfg.clouds === 'day' || cfg.clouds === 'warm') {
        ctx.fillStyle = cfg.clouds === 'day' ? 'rgba(255,255,255,0.85)' : 'rgba(255,226,168,0.52)';
        ctx.beginPath();
        ctx.ellipse(cx - cw * 0.22, cy - ch * 0.25, cw * 0.55, ch * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Horizon atmospheric glow band
  const band = ctx.createLinearGradient(0, 114, 0, 152);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.5, `${cfg.horizon}55`);
  band.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 114, 512, 38);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createAnimeSkyDome(arenaId: ArenaId, radius = 92): THREE.Mesh {
  const tex = createPaintedSkyTexture(arenaId);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  dome.name = `AnimeSkyDome_${arenaId}`;
  return dome;
}

export interface GodRayShaft {
  mesh: THREE.Mesh;
  baseOpacity: number;
  phase: number;
}

export function createGodRayShafts(
  group: THREE.Group,
  configs: {
    x: number;
    y: number;
    z: number;
    topR: number;
    botR: number;
    height: number;
    rotX?: number;
    rotZ?: number;
    color: string;
    opacity: number;
  }[],
): GodRayShaft[] {
  const shafts: GodRayShaft[] = [];
  configs.forEach((c, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: c.color,
      transparent: true,
      opacity: c.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(c.topR, c.botR, c.height, 10, 1, true), mat);
    mesh.position.set(c.x, c.y, c.z);
    if (c.rotX) mesh.rotation.x = c.rotX;
    if (c.rotZ) mesh.rotation.z = c.rotZ;
    group.add(mesh);
    shafts.push({ mesh, baseOpacity: c.opacity, phase: idx * 1.35 });
  });
  return shafts;
}

export interface AmbientParticleController {
  mesh: THREE.InstancedMesh;
  update: (dt: number, elapsed: number) => void;
  setQuality: (quality: GraphicsQualityPreset) => void;
  dispose: () => void;
}

export function createAmbientParticleSystem(
  group: THREE.Group,
  kind: AmbientParticleKind,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  baseCount = 56,
): AmbientParticleController {
  const count = Math.max(16, baseCount);
  let geom: THREE.BufferGeometry;
  let color = '#ffffff';
  let opacity = 0.8;
  let additive = false;

  switch (kind) {
    case 'sakura_petals':
      geom = new THREE.PlaneGeometry(0.22, 0.14);
      color = '#f9a8d4';
      opacity = 0.92;
      break;
    case 'falling_leaves':
      geom = new THREE.PlaneGeometry(0.24, 0.15);
      color = '#86efac';
      opacity = 0.88;
      break;
    case 'embers':
      geom = new THREE.OctahedronGeometry(0.085, 0);
      color = '#ff7b29';
      opacity = 0.95;
      additive = true;
      break;
    case 'sparks':
      geom = new THREE.BoxGeometry(0.05, 0.18, 0.05);
      color = '#7dd3fc';
      opacity = 0.9;
      additive = true;
      break;
    case 'fireflies':
      geom = new THREE.OctahedronGeometry(0.09, 0);
      color = '#d9f99d';
      opacity = 0.95;
      additive = true;
      break;
    case 'ash':
      geom = new THREE.PlaneGeometry(0.18, 0.14);
      color = '#d6d3d1';
      opacity = 0.65;
      break;
    case 'void_orbs':
      geom = new THREE.OctahedronGeometry(0.12, 0);
      color = '#e040ff';
      opacity = 0.9;
      additive = true;
      break;
    case 'energy_sparks':
      geom = new THREE.OctahedronGeometry(0.1, 0);
      color = '#fde047';
      opacity = 0.9;
      additive = true;
      break;
    case 'steam_puffs':
      geom = new THREE.DodecahedronGeometry(0.28, 0);
      color = '#cbd5e1';
      opacity = 0.34;
      break;
    case 'cave_spores':
      geom = new THREE.OctahedronGeometry(0.085, 0);
      color = '#5eead4';
      opacity = 0.85;
      additive = true;
      break;
    case 'stadium_dust':
      geom = new THREE.OctahedronGeometry(0.075, 0);
      color = '#fde68a';
      opacity = 0.62;
      additive = true;
      break;
    default: // wind_motes
      geom = new THREE.PlaneGeometry(0.2, 0.06);
      color = '#fed7aa';
      opacity = 0.62;
      break;
  }

  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

  const mesh = new THREE.InstancedMesh(geom, mat, count);
  mesh.frustumCulled = false;
  group.add(mesh);

  const spanX = bounds.maxX - bounds.minX + 10;
  const spanZ = bounds.maxZ - bounds.minZ + 10;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;

  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const pz = new Float32Array(count);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const scale = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    px[i] = cx + (Math.random() - 0.5) * spanX;
    py[i] = 0.5 + Math.random() * 8.5;
    pz[i] = cz + (Math.random() - 0.5) * spanZ;
    phase[i] = Math.random() * Math.PI * 2;
    speed[i] = 0.65 + Math.random() * 1.15;
    scale[i] = 0.65 + Math.random() * 0.9;
  }

  const dummy = new THREE.Object3D();
  let activeCount = count;

  const setQuality = (quality: GraphicsQualityPreset) => {
    const mult = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : quality === 'high' ? 0.85 : 1.0;
    activeCount = Math.max(8, Math.round(count * mult));
    mesh.count = activeCount;
  };

  const update = (dt: number, elapsed: number) => {
    const falling = kind === 'sakura_petals' || kind === 'falling_leaves' || kind === 'ash';
    const rising =
      kind === 'embers' ||
      kind === 'void_orbs' ||
      kind === 'energy_sparks' ||
      kind === 'steam_puffs' ||
      kind === 'sparks';

    for (let i = 0; i < activeCount; i++) {
      const s = speed[i];
      const ph = phase[i];
      if (falling) {
        py[i] -= dt * (0.95 + s * 0.65);
        px[i] += Math.sin(elapsed * 1.4 + ph) * dt * 0.95 + dt * 0.45;
        pz[i] += Math.cos(elapsed * 1.1 + ph) * dt * 0.5;
        if (py[i] < 0.1) {
          py[i] = 7.5 + Math.random() * 2.5;
          px[i] = cx + (Math.random() - 0.5) * spanX;
          pz[i] = cz + (Math.random() - 0.5) * spanZ;
        }
      } else if (rising) {
        py[i] += dt * (kind === 'steam_puffs' ? 1.4 + s * 0.8 : 1.15 + s * 1.1);
        px[i] += Math.sin(elapsed * 2.0 + ph) * dt * 0.55;
        if (py[i] > 9.5) {
          py[i] = 0.25 + Math.random() * 0.8;
          px[i] = cx + (Math.random() - 0.5) * spanX;
          pz[i] = cz + (Math.random() - 0.5) * spanZ;
        }
      } else {
        // fireflies / wind_motes / cave_spores / stadium_dust
        px[i] += (kind === 'wind_motes' ? 2.6 * s : Math.sin(elapsed * 1.3 + ph) * 0.8) * dt;
        py[i] += Math.cos(elapsed * 1.5 + ph) * 0.35 * dt;
        pz[i] += Math.sin(elapsed * 0.9 + ph * 1.3) * 0.55 * dt;
        if (px[i] > cx + spanX * 0.55) px[i] = cx - spanX * 0.55;
        if (py[i] < 0.4) py[i] = 0.6;
        if (py[i] > 8.5) py[i] = 8.2;
      }

      dummy.position.set(px[i], py[i], pz[i]);
      if (falling) {
        dummy.rotation.set(elapsed * 2.1 + ph, elapsed * 1.6 + ph, Math.sin(elapsed * 2 + ph) * 0.8);
      } else {
        dummy.rotation.set(0, elapsed * 1.2 + ph, 0);
      }
      const pulse =
        kind === 'fireflies' || kind === 'cave_spores'
          ? 0.55 + Math.abs(Math.sin(elapsed * 3.1 + ph)) * 0.85
          : 1.0;
      dummy.scale.setScalar(scale[i] * pulse);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    geom.dispose();
    mat.dispose();
  };

  return { mesh, update, setQuality, dispose };
}

interface PooledDecal {
  mesh: THREE.Mesh;
  kind: ImpactDecalKind;
  life: number;
  maxLife: number;
  baseScale: number;
  persistent: boolean;
}

interface PooledDebris {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

function createDecalTexture(kind: ImpactDecalKind): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const cx = 64;
  const cy = 64;

  if (kind === 'crater') {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
    g.addColorStop(0, 'rgba(18, 16, 15, 0.92)');
    g.addColorStop(0.55, 'rgba(42, 36, 32, 0.72)');
    g.addColorStop(0.85, 'rgba(90, 82, 74, 0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 10, 9, 0.9)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      ctx.lineTo(cx + Math.cos(a + 0.08) * 36, cy + Math.sin(a + 0.08) * 36);
      ctx.lineTo(cx + Math.cos(a - 0.06) * 56, cy + Math.sin(a - 0.06) * 56);
      ctx.stroke();
    }
  } else if (kind === 'scorch') {
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 56);
    g.addColorStop(0, 'rgba(255, 115, 25, 0.75)');
    g.addColorStop(0.32, 'rgba(35, 14, 8, 0.88)');
    g.addColorStop(0.75, 'rgba(20, 15, 13, 0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ice') {
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 58);
    g.addColorStop(0, 'rgba(224, 248, 255, 0.88)');
    g.addColorStop(0.55, 'rgba(125, 211, 252, 0.65)');
    g.addColorStop(0.85, 'rgba(56, 189, 248, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
      ctx.stroke();
    }
  } else if (kind === 'water_ripple') {
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'spatial_warp') {
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48);
    g.addColorStop(0, 'rgba(191, 219, 254, 0.55)');
    g.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // void_rift
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 54);
    g.addColorStop(0, 'rgba(10, 2, 18, 0.95)');
    g.addColorStop(0.55, 'rgba(168, 85, 247, 0.72)');
    g.addColorStop(0.85, 'rgba(224, 64, 255, 0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ArenaDestructionLayer {
  public readonly group = new THREE.Group();
  private readonly decals: PooledDecal[] = [];
  private readonly debris: PooledDebris[] = [];
  private readonly decalTextures: Partial<Record<ImpactDecalKind, THREE.CanvasTexture>> = {};
  private readonly planeGeom = new THREE.PlaneGeometry(1, 1);
  private readonly debrisGeom = new THREE.DodecahedronGeometry(0.16, 0);
  private readonly maxDecals = 26;
  private readonly maxDebris = 28;

  constructor() {
    this.group.name = 'ArenaDestructionLayer';
  }

  private getTexture(kind: ImpactDecalKind): THREE.CanvasTexture {
    if (!this.decalTextures[kind]) {
      this.decalTextures[kind] = createDecalTexture(kind);
    }
    return this.decalTextures[kind]!;
  }

  public spawnDecal(x: number, z: number, radius: number, kind: ImpactDecalKind): void {
    const tex = this.getTexture(kind);
    const persistent = kind === 'crater' || kind === 'scorch' || kind === 'ice';
    const maxLife =
      kind === 'water_ripple' ? 0.85 : kind === 'spatial_warp' ? 1.2 : kind === 'void_rift' ? 4.5 : 42;

    if (this.decals.length >= this.maxDecals) {
      const oldest = this.decals.shift()!;
      this.group.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: kind === 'water_ripple' ? 0.85 : 0.88,
      depthWrite: false,
      blending:
        kind === 'water_ripple' || kind === 'spatial_warp' || kind === 'void_rift'
          ? THREE.AdditiveBlending
          : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(this.planeGeom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, 0.025 + this.decals.length * 0.0012, z);
    const s = Math.max(0.5, radius * 2.1);
    mesh.scale.set(kind === 'water_ripple' ? s * 0.35 : s, kind === 'water_ripple' ? s * 0.35 : s, 1);
    this.group.add(mesh);
    this.decals.push({ mesh, kind, life: maxLife, maxLife, baseScale: s, persistent });
  }

  public spawnDebrisBurst(x: number, y: number, z: number, colorHex: string, count = 6): void {
    const n = Math.min(count, 10);
    for (let i = 0; i < n; i++) {
      if (this.debris.length >= this.maxDebris) {
        const old = this.debris.shift()!;
        this.group.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.85,
        metalness: 0.15,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(this.debrisGeom, mat);
      mesh.position.set(x + (Math.random() - 0.5) * 0.45, Math.max(0.2, y), z + (Math.random() - 0.5) * 0.45);
      mesh.scale.setScalar(0.55 + Math.random() * 0.95);
      this.group.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.2;
      this.debris.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 3.2 + Math.random() * 4.5, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
        life: 1.45 + Math.random() * 0.65,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      const t = 1 - Math.max(0, d.life) / d.maxLife;
      if (d.kind === 'water_ripple' || d.kind === 'spatial_warp') {
        const s = d.baseScale * (0.32 + t * 1.15);
        d.mesh.scale.set(s, s, 1);
        mat.opacity = Math.max(0, (1 - t) * 0.85);
      } else if (d.kind === 'void_rift') {
        d.mesh.rotation.z += dt * 1.6;
        mat.opacity = Math.max(0, (1 - t * 0.85) * 0.88);
      } else if (d.life < 4) {
        mat.opacity = Math.max(0, (d.life / 4) * 0.85);
      }
      if (d.life <= 0) {
        this.group.remove(d.mesh);
        mat.dispose();
        this.decals.splice(i, 1);
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const b = this.debris[i];
      b.life -= dt;
      b.vel.y -= 15.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.rotVel.x * dt;
      b.mesh.rotation.y += b.rotVel.y * dt;
      b.mesh.rotation.z += b.rotVel.z * dt;
      if (b.mesh.position.y < 0.08) {
        b.mesh.position.y = 0.08;
        b.vel.y *= -0.35;
        b.vel.x *= 0.65;
        b.vel.z *= 0.65;
      }
      if (b.life < 0.35) {
        b.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 3));
      }
      if (b.life <= 0) {
        this.group.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.debris.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const d of this.decals) {
      this.group.remove(d.mesh);
      (d.mesh.material as THREE.Material).dispose();
    }
    this.decals.length = 0;
    for (const b of this.debris) {
      this.group.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.debris.length = 0;
    Object.values(this.decalTextures).forEach((t) => t?.dispose());
    this.planeGeom.dispose();
    this.debrisGeom.dispose();
  }
}
