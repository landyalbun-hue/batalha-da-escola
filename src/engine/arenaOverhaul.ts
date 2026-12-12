import * as THREE from 'three';
import { ArenaId, GraphicsQualityPreset } from '../types/game';
import { applyPS1Material } from './ps1Textures';
import {
  AmbientParticleController,
  AmbientParticleKind,
  ARENA_LIGHTING_PRESETS,
  ArenaDestructionLayer,
  createAmbientParticleSystem,
  createAnimeSkyDome,
  createGodRayShafts,
  GodRayShaft,
} from './arenaAtmosphere';
import type { BuiltArena } from './arenaBuilder';
import { buildArena3LayerWorld } from './arenaWorldBuilder';

function createNexusCrestTexture(
  bgHex: string,
  borderHex: string,
  letterHex: string,
  symbol = 'N',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (bgHex !== 'transparent') {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = letterHex;
  ctx.font = '900 132px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeonFistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c0618';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#f472b6';
  ctx.shadowColor = '#ec4899';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  // Stylized glowing fist icon
  ctx.fillStyle = '#fbcfe8';
  ctx.strokeStyle = '#ec4899';
  ctx.lineWidth = 7;
  // Knuckles (4 fingers)
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(62 + i * 34, 62, 28, 52, 10);
    ctx.stroke();
  }
  // Thumb across palm
  ctx.beginPath();
  ctx.roundRect(74, 114, 88, 28, 10);
  ctx.stroke();
  // Palm & wrist
  ctx.beginPath();
  ctx.roundRect(68, 122, 120, 62, 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(92, 184, 72, 34, 8);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBullseyeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const rings: [number, string][] = [
    [60, '#f8fafc'],
    [48, '#ef4444'],
    [35, '#f8fafc'],
    [22, '#ef4444'],
    [10, '#facc15'],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSakuraTree(scale = 1.0): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#4a2e25', roughness: 0.92, flatShading: true }),
  );
  const blossomDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.85, flatShading: true }),
  );
  const blossomLight = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#fbcfe8',
      emissive: '#be185d',
      emissiveIntensity: 0.14,
      roughness: 0.82,
      flatShading: true,
    }),
  );

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 4.2, 7), trunkMat);
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  tree.add(trunk);

  const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.4, 6), trunkMat);
  branchL.position.set(-0.9, 3.6, 0.2);
  branchL.rotation.z = 0.65;
  const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.4, 6), trunkMat);
  branchR.position.set(0.95, 3.8, -0.2);
  branchR.rotation.z = -0.62;
  tree.add(branchL, branchR);

  const puffs: [number, number, number, number, boolean][] = [
    [0, 5.2, 0, 2.2, true],
    [-1.7, 4.5, 0.5, 1.65, false],
    [1.7, 4.7, -0.4, 1.75, true],
    [-0.8, 4.8, -1.3, 1.45, false],
    [0.9, 4.4, 1.25, 1.5, true],
  ];
  for (const [px, py, pz, pr, light] of puffs) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 0), light ? blossomLight : blossomDark);
    puff.scale.set(1.18, 0.78, 1.12);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    tree.add(puff);
  }
  tree.scale.setScalar(scale);
  return tree;
}

const ARENA_PARTICLE_KIND: Record<ArenaId, { kind: AmbientParticleKind; count: number }> = {
  grand_tournament: { kind: 'stadium_dust', count: 52 },
  industrial: { kind: 'steam_puffs', count: 44 },
  rooftop_academy: { kind: 'wind_motes', count: 54 },
  subterranean_ruins: { kind: 'cave_spores', count: 60 },
  cidade_clandestina: { kind: 'sparks', count: 48 },
  campus_externo: { kind: 'falling_leaves', count: 46 },
  cidade_metropole: { kind: 'wind_motes', count: 40 },
  cidade_destruida: { kind: 'ash', count: 64 },
  super_torneio: { kind: 'energy_sparks', count: 68 },
  campo_treinamento: { kind: 'sparks', count: 42 },
  patio_escola: { kind: 'sakura_petals', count: 72 },
  vulcao_ilha: { kind: 'embers', count: 76 },
  floresta_ilha: { kind: 'fireflies', count: 68 },
  dimensao_vazio: { kind: 'void_orbs', count: 66 },
};

/**
 * Enhances any built 3D arena with:
 * - Panoramic painted anime sky dome (Naruto Storm / Budokai Tenkaichi atmosphere)
 * - Volumetric god-ray light shafts
 * - Signature reference-image 3D landmarks & animated props
 * - Pooled ambient environmental particle system
 * - Persistent battle destruction & elemental decal layer
 * - 4-tier graphics quality scaling
 */
export function enhanceBuiltArena(arena: BuiltArena): BuiltArena {
  const { id, group, bounds } = arena;
  const overhaulGroup = new THREE.Group();
  overhaulGroup.name = `Overhaul_${id}`;
  group.add(overhaulGroup);

  const extraTextures: THREE.Texture[] = [];
  let godRays: GodRayShaft[] = [];
  const animatedHooks: ((dt: number, elapsed: number, excitement: number) => void)[] = [];

  // 1. Panoramic Painted Anime Sky Dome (wide 260 radius so 360-degree distant mountains & skylines never clip)
  const skyDome = createAnimeSkyDome(id, 260);
  overhaulGroup.add(skyDome);

  // 1b. Bespoke 3-Layer 360-Degree Architectural & Nature World Scenery (Near / Mid / Far)
  const world3Layer = buildArena3LayerWorld(id, overhaulGroup, bounds);

  // 2. Ambient Environmental Particle System
  const pCfg = ARENA_PARTICLE_KIND[id];
  const ambientParticles: AmbientParticleController = createAmbientParticleSystem(
    overhaulGroup,
    pCfg.kind,
    bounds,
    pCfg.count,
  );

  // 3. Persistent Battle Destruction & Elemental Decal Layer
  const destruction = new ArenaDestructionLayer();
  group.add(destruction.group);

  // 4. Per-Arena Signature 3D Visual Overhaul Landmarks
  if (id === 'grand_tournament') {
    const nCrestTex = createNexusCrestTexture('transparent', '#f59e0b', '#fbbf24', 'N');
    extraTextures.push(nCrestTex);
    const centerCrest = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: nCrestTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    );
    centerCrest.rotation.x = -Math.PI / 2;
    centerCrest.position.y = 0.024;
    overhaulGroup.add(centerCrest);

    // Purple & Gold hanging N banners flanking the monumental stadium portal
    const bannerTex = createNexusCrestTexture('#4c1d95', '#f59e0b', '#fde047', 'N');
    extraTextures.push(bannerTex);
    const banners: THREE.Mesh[] = [];
    for (const bx of [-12.2, -5.6, 5.6, 12.2]) {
      const b = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 5.2),
        new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide }),
      );
      b.position.set(bx, 7.6, -17.6);
      overhaulGroup.add(b);
      banners.push(b);
    }

    // Twin Fighter Entrance Tunnels at the base of the back stands
    const tunnelMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.95 });
    const stoneTrimMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78, flatShading: true }),
    );
    for (const tx of [-7.8, 7.8]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 0.9), stoneTrimMat);
      arch.position.set(tx, 1.8, -10.35);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.7, 1.0), tunnelMat);
      hole.position.set(tx, 1.35, -10.3);
      overhaulGroup.add(arch, hole);
    }

    godRays = createGodRayShafts(overhaulGroup, [
      { x: -13, y: 8.5, z: -12, topR: 1.0, botR: 3.8, height: 18, rotZ: -0.35, color: '#fde68a', opacity: 0.085 },
      { x: 13, y: 8.5, z: -12, topR: 1.0, botR: 3.8, height: 18, rotZ: 0.35, color: '#fde68a', opacity: 0.085 },
    ]);
    animatedHooks.push((_dt, elapsed) => {
      banners.forEach((b, i) => {
        b.rotation.x = Math.sin(elapsed * 2.4 + i) * 0.07;
      });
    });
  } else if (id === 'industrial') {
    const steelMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#273447', roughness: 0.55, metalness: 0.72, flatShading: true }),
    );
    // Overhead steel roof trusses & hanging chains
    const chains: THREE.Mesh[] = [];
    for (let tx = -9; tx <= 9; tx += 6) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 18), steelMat);
      truss.position.set(tx, 10.6, -1);
      overhaulGroup.add(truss);

      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 5), steelMat);
      chain.position.set(tx, 8.2, -5.8);
      overhaulGroup.add(chain);
      chains.push(chain);
    }
    // Glowing blue high industrial factory skylight windows + volumetric blue god-rays
    const winMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
    for (const wx of [-8.5, -2.5, 3.5, 9.0]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), winMat);
      win.position.set(wx, 8.4, -10.8);
      overhaulGroup.add(win);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: -6.5, y: 4.8, z: -7.5, topR: 1.1, botR: 3.2, height: 11.5, rotX: 0.42, rotZ: -0.18, color: '#38bdf8', opacity: 0.11 },
      { x: 3.8, y: 4.8, z: -7.5, topR: 1.1, botR: 3.4, height: 11.5, rotX: 0.42, rotZ: 0.14, color: '#38bdf8', opacity: 0.11 },
    ]);
    // Reflective puddle mirror decal
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 14),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        roughness: 0.08,
        metalness: 0.85,
        transparent: true,
        opacity: 0.36,
      }),
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(3.2, 0.022, 1.8);
    overhaulGroup.add(puddle);

    animatedHooks.push((_dt, elapsed) => {
      chains.forEach((c, i) => {
        c.rotation.z = Math.sin(elapsed * 1.4 + i * 1.1) * 0.08;
      });
    });
  } else if (id === 'rooftop_academy') {
    // Bold golden helipad 'H' inside the existing ring
    const hMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.4), hMat);
    hL.rotation.x = -Math.PI / 2;
    hL.position.set(-1.1, 0.032, 0);
    const hR = hL.clone();
    hR.position.x = 1.1;
    const hBar = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.52), hMat);
    hBar.rotation.x = -Math.PI / 2;
    hBar.position.set(0, 0.032, 0);
    overhaulGroup.add(hL, hR, hBar);

    // Fluttering Sunset Windsocks / Rooftop Flags
    const flags: THREE.Mesh[] = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.4 });
    const flagMat = new THREE.MeshBasicMaterial({ color: '#fb923c', side: THREE.DoubleSide });
    for (const fx of [-8.8, 8.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), poleMat);
      pole.position.set(fx, 2.1, -7.9);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.72), flagMat);
      flag.position.set(fx + 0.78, 3.7, -7.9);
      overhaulGroup.add(pole, flag);
      flags.push(flag);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: 6.5, y: 5.2, z: -9.5, topR: 1.4, botR: 4.8, height: 15, rotX: 0.55, rotZ: 0.35, color: '#fb923c', opacity: 0.09 },
    ]);
    animatedHooks.push((_dt, elapsed) => {
      flags.forEach((f, i) => {
        f.rotation.y = Math.sin(elapsed * 5.2 + i) * 0.28;
      });
    });
  } else if (id === 'subterranean_ruins') {
    // Vaulted ruin side arches + broken mossy guardian pedestals + luminous crystal clusters + overhead skylight god-ray!
    const stoneMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#314247', roughness: 0.92, flatShading: true }),
    );
    const mossMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1f6f4a', roughness: 0.94, flatShading: true }),
    );
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#5eead4',
      emissive: '#06b6d4',
      emissiveIntensity: 1.15,
      roughness: 0.18,
      flatShading: true,
    });
    for (const side of [-1, 1] as const) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.6, 1.5), stoneMat);
      col.position.set(side * 12.2, 3.8, -5.5);
      const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), mossMat);
      mossCap.scale.set(1.2, 0.55, 1.2);
      mossCap.position.set(side * 12.2, 7.6, -5.5);
      overhaulGroup.add(col, mossCap);

      // Glowing turquoise crystal cluster flanking the cavern edges
      for (let k = 0; k < 3; k++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.62 - k * 0.12, 0), crystalMat);
        shard.scale.set(0.65, 2.1, 0.65);
        shard.position.set(side * (11.2 + k * 0.7), 1.1 + k * 0.25, -2.5 + k * 2.8);
        shard.rotation.z = side * (0.25 - k * 0.12);
        overhaulGroup.add(shard);
      }
    }
    // Hanging glowing moss vines from the cavern vault
    for (let vx = -8; vx <= 8; vx += 3.2) {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 3.6 + (Math.abs(vx) % 2), 5), mossMat);
      vine.position.set(vx, 9.6, -9.8);
      overhaulGroup.add(vine);
    }
    // Iconic overhead skylight volumetric turquoise god-ray shaft from reference card!
    godRays = createGodRayShafts(overhaulGroup, [
      { x: 0, y: 6.4, z: -2.2, topR: 1.6, botR: 4.9, height: 14.5, rotX: 0.18, color: '#67e8f9', opacity: 0.15 },
      { x: -1.8, y: 6.0, z: -3.2, topR: 0.8, botR: 2.5, height: 13.5, rotX: 0.22, rotZ: -0.15, color: '#a5f3fc', opacity: 0.1 },
    ]);
  } else if (id === 'cidade_clandestina') {
    // Iconic Glowing Pink Neon Fist Sign above the back chain-link cage!
    const fistTex = createNeonFistTexture();
    extraTextures.push(fistTex);
    const fistSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: fistTex, transparent: true }),
    );
    fistSign.position.set(0, 6.2, -9.2);
    overhaulGroup.add(fistSign);

    // Volumetric headlight cones from the 2 parked street-racer cars + wet neon puddle reflections
    godRays = createGodRayShafts(overhaulGroup, [
      { x: -6.8, y: 0.85, z: -7.5, topR: 0.35, botR: 2.1, height: 5.5, rotX: Math.PI / 2 - 0.12, rotZ: -0.22, color: '#fef08a', opacity: 0.14 },
      { x: 6.8, y: 0.85, z: -7.5, topR: 0.35, botR: 2.1, height: 5.5, rotX: Math.PI / 2 - 0.12, rotZ: 0.22, color: '#fef08a', opacity: 0.14 },
    ]);
    const neonReflect = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 4.8),
      new THREE.MeshBasicMaterial({
        color: '#ec4899',
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    neonReflect.rotation.x = -Math.PI / 2;
    neonReflect.position.set(0, 0.022, -1.8);
    overhaulGroup.add(neonReflect);

    animatedHooks.push((_dt, elapsed) => {
      const pulse = 0.94 + Math.sin(elapsed * 6.5) * 0.06;
      fistSign.scale.setScalar(pulse);
      (neonReflect.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(elapsed * 4.2) * 0.05;
    });
  } else if (id === 'campus_externo') {
    const nCrestTex = createNexusCrestTexture('#4c1d95', '#f59e0b', '#fde047', 'N');
    extraTextures.push(nCrestTex);
    for (const bx of [-7.5, 7.5]) {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 3.4),
        new THREE.MeshBasicMaterial({ map: nCrestTex, side: THREE.DoubleSide }),
      );
      banner.position.set(bx, 4.4, -13.2);
      overhaulGroup.add(banner);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: 5.5, y: 7.5, z: -8.0, topR: 1.8, botR: 5.4, height: 17, rotZ: 0.32, color: '#fef3c7', opacity: 0.075 },
    ]);
  } else if (id === 'cidade_metropole') {
    // Glowing Amber middle lens on traffic lights (full red -> yellow -> green cycle!) + Parked City Bus!
    const yellowLights: THREE.Mesh[] = [];
    for (const sx of [-12.2, 12.2]) {
      const yl = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.26, 0.12),
        new THREE.MeshBasicMaterial({ color: '#facc15' }),
      );
      yl.position.set(sx + (sx < 0 ? 1.7 : -1.7), 5.15, -8.55);
      overhaulGroup.add(yl);
      yellowLights.push(yl);
    }
    // Parked City Bus on the far back avenue
    const bus = new THREE.Group();
    const busBody = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 2.6, 2.3),
      applyPS1Material(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45, metalness: 0.35, flatShading: true })),
    );
    busBody.position.y = 1.65;
    const busGlass = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.95, 2.38),
      new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15, metalness: 0.7 }),
    );
    busGlass.position.y = 2.15;
    bus.add(busBody, busGlass);
    bus.position.set(-13.8, 0, -11.4);
    overhaulGroup.add(bus);

    animatedHooks.push((_dt, elapsed) => {
      const phase = elapsed % 9;
      const isYellow = phase >= 3.8 && phase < 5.0;
      yellowLights.forEach((y) => {
        y.visible = isYellow;
      });
    });
  } else if (id === 'cidade_destruida') {
    // Rising dark smoke plumes & apocalyptic orange volumetric haze shafts
    const smokePuffs: THREE.Mesh[] = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: '#1c1917', transparent: true, opacity: 0.36 });
    const puffGeo = new THREE.DodecahedronGeometry(1.35, 0);
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(puffGeo, smokeMat);
      s.position.set(-10 + (i % 5) * 5, 2.5 + (i % 3) * 2.8, -10 - (i % 2) * 3);
      overhaulGroup.add(s);
      smokePuffs.push(s);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: 6, y: 6.5, z: -10, topR: 1.8, botR: 5.5, height: 16, rotZ: 0.38, color: '#fb923c', opacity: 0.11 },
      { x: -7, y: 6.5, z: -11, topR: 1.5, botR: 4.5, height: 15, rotZ: -0.25, color: '#f97316', opacity: 0.09 },
    ]);
    animatedHooks.push((dt, elapsed) => {
      smokePuffs.forEach((s, i) => {
        s.position.y += dt * (1.2 + (i % 3) * 0.4);
        s.rotation.y += dt * 0.5;
        if (s.position.y > 14) s.position.y = 2.0;
        const sc = 0.8 + Math.sin(elapsed + i) * 0.22;
        s.scale.setScalar(sc);
      });
    });
  } else if (id === 'super_torneio') {
    // Central Celestial Golden Plasma Pillar + Floating Counter-Rotating Holographic Rings + Energy Barriers!
    const plasmaMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const centralBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 26, 16, 1, true), plasmaMat);
    centralBeam.position.set(0, 13, 0);
    overhaulGroup.add(centralBeam);

    const holoRingA = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 0.18, 6, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 }),
    );
    holoRingA.rotation.x = Math.PI / 2;
    holoRingA.position.y = 11.2;
    const holoRingB = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.22, 6, 32),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.85 }),
    );
    holoRingB.rotation.x = Math.PI / 2;
    holoRingB.position.y = 12.6;
    overhaulGroup.add(holoRingA, holoRingB);

    // Subtle transparent energy barrier perimeter posts
    const barrierMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const backBarrier = new THREE.Mesh(new THREE.PlaneGeometry(24.2, 1.35), barrierMat);
    backBarrier.position.set(0, 0.68, -7.85);
    overhaulGroup.add(backBarrier);

    animatedHooks.push((dt, elapsed, excitement) => {
      holoRingA.rotation.z += dt * (0.45 + excitement * 0.9);
      holoRingB.rotation.z -= dt * (0.65 + excitement * 1.1);
      plasmaMat.opacity = 0.08 + excitement * 0.14 + Math.sin(elapsed * 4.5) * 0.03;
      centralBeam.scale.set(1 + excitement * 0.18, 1, 1 + excitement * 0.18);
    });
  } else if (id === 'campo_treinamento') {
    // Tactical Center 'N' Court Emblem + Shooting Bullseye Targets + Training Combat Dummies!
    const courtCrestTex = createNexusCrestTexture('transparent', '#38bdf8', '#e0f2fe', 'N');
    const bullseyeTex = createBullseyeTexture();
    extraTextures.push(courtCrestTex, bullseyeTex);

    const floorEmblem = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: courtCrestTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    );
    floorEmblem.rotation.x = -Math.PI / 2;
    floorEmblem.position.y = 0.025;
    overhaulGroup.add(floorEmblem);

    // Shooting Bullseye Targets along rear tactical wall
    const standMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.4 });
    const targetMat = new THREE.MeshBasicMaterial({ map: bullseyeTex, side: THREE.DoubleSide });
    for (const tx of [-7.8, -4.6, 4.6, 7.8]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.85, 6), standMat);
      stand.position.set(tx, 0.92, -8.2);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.68, 16), targetMat);
      disc.position.set(tx, 1.85, -8.12);
      overhaulGroup.add(stand, disc);
    }

    // 2 Combat Training Dummies at outer gym corners
    const dummyMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75, flatShading: true }));
    const padMat = applyPS1Material(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6, flatShading: true }));
    for (const dx of [-10.2, 10.2]) {
      const dGroup = new THREE.Group();
      dGroup.position.set(dx, 0, -6.2);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.35, 8), standMat);
      base.position.y = 0.175;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.25, 8), padMat);
      torso.position.y = 1.05;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), dummyMat);
      head.position.y = 1.88;
      dGroup.add(base, torso, head);
      overhaulGroup.add(dGroup);
    }

    godRays = createGodRayShafts(overhaulGroup, [
      { x: -5.5, y: 6.5, z: -4.5, topR: 1.2, botR: 3.4, height: 13, color: '#bae6fd', opacity: 0.075 },
      { x: 5.5, y: 6.5, z: -4.5, topR: 1.2, botR: 3.4, height: 13, color: '#bae6fd', opacity: 0.075 },
    ]);
  } else if (id === 'patio_escola') {
    // Signature Pink Sakura Cherry Blossom Trees framing the sunny school courtyard!
    const sakuraTrees: THREE.Group[] = [];
    const sakuraCoords: [number, number, number][] = [
      [-14.6, -7.8, 1.2],
      [14.6, -7.8, 1.2],
      [-14.8, 1.8, 1.12],
      [14.8, 1.8, 1.12],
      [-11.8, -13.2, 1.08],
      [11.8, -13.2, 1.08],
    ];
    for (const [sx, sz, sc] of sakuraCoords) {
      const st = createSakuraTree(sc);
      st.position.set(sx, 0, sz);
      overhaulGroup.add(st);
      sakuraTrees.push(st);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: 6, y: 8.0, z: -9.5, topR: 2.0, botR: 5.8, height: 18, rotZ: 0.34, color: '#ffe4e6', opacity: 0.075 },
    ]);
    animatedHooks.push((_dt, elapsed) => {
      sakuraTrees.forEach((t, i) => {
        t.rotation.z = Math.sin(elapsed * 1.3 + i * 1.2) * 0.025;
      });
    });
  } else if (id === 'vulcao_ilha') {
    // Glowing animated basalt floor fissures + Towering Erupting Volcano Peak + Volcanic Crystal Clusters!
    const lavaCrackMat = new THREE.MeshBasicMaterial({
      color: '#ff6a00',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const fissureCoords: [number, number, number, number][] = [
      [-6.5, -3.5, 4.2, 0.35],
      [6.2, -3.8, 4.5, -0.45],
      [-5.2, 4.2, 3.8, -0.3],
      [5.5, 4.0, 4.0, 0.5],
    ];
    for (const [fx, fz, len, rot] of fissureCoords) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.24), lavaCrackMat);
      f.rotation.x = -Math.PI / 2;
      f.rotation.z = rot;
      f.position.set(fx, 0.025, fz);
      overhaulGroup.add(f);
    }
    // Distant monumental erupting volcano cone in the background matching reference image!
    const peakMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#261412', roughness: 0.95, flatShading: true }),
    );
    const volcanoPeak = new THREE.Mesh(new THREE.ConeGeometry(24, 28, 9), peakMat);
    volcanoPeak.position.set(0, 10, -48);
    const calderaGlow = new THREE.Mesh(
      new THREE.ConeGeometry(6.8, 7.2, 8),
      new THREE.MeshBasicMaterial({ color: '#ff5500', transparent: true, opacity: 0.82 }),
    );
    calderaGlow.position.set(0, 23.2, -48);
    overhaulGroup.add(volcanoPeak, calderaGlow);

    animatedHooks.push((_dt, elapsed) => {
      lavaCrackMat.opacity = 0.62 + Math.sin(elapsed * 3.8) * 0.22;
      calderaGlow.scale.setScalar(0.95 + Math.sin(elapsed * 5.4) * 0.12);
    });
  } else if (id === 'floresta_ilha') {
    // Glowing Bioluminescent Forest Mushrooms + Golden Canopy Sunbeam God-Rays!
    const capMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 1.0,
      roughness: 0.35,
      flatShading: true,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#d9f99d', roughness: 0.8 });
    const mushCoords: [number, number][] = [
      [-9.8, -5.8],
      [-8.8, 5.2],
      [9.4, -5.6],
      [8.6, 5.4],
      [-11.2, 0.4],
      [11.2, -0.8],
    ];
    for (const [mx, mz] of mushCoords) {
      const mg = new THREE.Group();
      mg.position.set(mx, 0, mz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.48, 6), stemMat);
      stem.position.y = 0.24;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 7), capMat);
      cap.position.y = 0.56;
      mg.add(stem, cap);
      overhaulGroup.add(mg);
    }
    godRays = createGodRayShafts(overhaulGroup, [
      { x: -3.8, y: 7.4, z: -4.2, topR: 1.1, botR: 3.4, height: 16, rotZ: -0.32, color: '#fef08a', opacity: 0.12 },
      { x: 2.6, y: 7.6, z: -3.5, topR: 1.4, botR: 4.1, height: 16.5, rotZ: -0.28, color: '#fde68a', opacity: 0.13 },
      { x: 7.2, y: 7.2, z: -5.2, topR: 0.9, botR: 2.8, height: 15.5, rotZ: -0.34, color: '#fef08a', opacity: 0.1 },
    ]);
  } else if (id === 'dimensao_vazio') {
    // Colossal Hanging Dimensional Chains + Fractured Obsidian Cracks + Monumental Glowing Eyes of Sleeping Nhar'Zul!
    const chainMat = new THREE.MeshStandardMaterial({ color: '#2e1065', metalness: 0.78, roughness: 0.35 });
    const chainSpecs: [number, number, number, number, number][] = [
      [-15, 7.5, -12, 0.35, 0.42],
      [15, 7.5, -12, -0.35, -0.42],
      [-13, 3.2, 6, 0.25, 0.55],
      [13, 3.2, 6, -0.25, -0.55],
    ];
    for (const [cx, cy, cz, rx, rz] of chainSpecs) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 22, 6), chainMat);
      chain.position.set(cx, cy, cz);
      chain.rotation.set(rx, 0, rz);
      overhaulGroup.add(chain);
    }

    // Colossal Abyssal Silhouette of Sleeping Nhar'Zul towering MASSIVELY behind the whole combat island!
    const abyssGroup = new THREE.Group();
    abyssGroup.position.set(0, 10, -48);
    const silhouetteMat = new THREE.MeshBasicMaterial({ color: '#140624', transparent: true, opacity: 0.9 });
    const brow = new THREE.Mesh(new THREE.DodecahedronGeometry(16, 0), silhouetteMat);
    brow.scale.set(1.85, 0.95, 0.6);
    const leftEye = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.55),
      new THREE.MeshBasicMaterial({ color: '#f5d0fe', side: THREE.DoubleSide }),
    );
    leftEye.position.set(-5.8, 1.2, 9.5);
    leftEye.rotation.z = -0.22;
    const rightEye = leftEye.clone();
    rightEye.position.x = 5.8;
    rightEye.rotation.z = 0.22;
    abyssGroup.add(brow, leftEye, rightEye);
    overhaulGroup.add(abyssGroup);

    // Occasional crackling purple void lightning pillar
    const boltMat = new THREE.MeshBasicMaterial({
      color: '#e879f9',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 22, 5), boltMat);
    bolt.position.set(-14, 10, -14);
    overhaulGroup.add(bolt);

    animatedHooks.push((_dt, elapsed, excitement) => {
      const eyeGlow = 0.92 + Math.sin(elapsed * 1.6) * 0.1 + excitement * 0.16;
      leftEye.scale.set(eyeGlow, 0.85 + excitement * 0.35, 1);
      rightEye.scale.set(eyeGlow, 0.85 + excitement * 0.35, 1);
      abyssGroup.position.y = 10 + Math.sin(elapsed * 0.7) * 0.8;
      const flash = Math.sin(elapsed * 7.3) * Math.sin(elapsed * 13.1);
      boltMat.opacity = flash > 0.84 ? 0.85 : 0;
      if (flash > 0.84) {
        bolt.position.x = Math.sin(elapsed * 19) * 16;
      }
    });
  }

  const origUpdate = arena.update;
  const origDispose = arena.dispose;

  arena.lightingPreset = ARENA_LIGHTING_PRESETS[id];
  arena.destruction = destruction;
  arena.spawnWaterRipple = (x, z) => destruction.spawnDecal(x, z, 0.75, 'water_ripple');
  arena.spawnImpactDecal = (x, z, radius, kind) => destruction.spawnDecal(x, z, radius, kind);
  arena.spawnDebrisBurst = (x, y, z, colorHex, count = 6) => destruction.spawnDebrisBurst(x, y, z, colorHex, count);
  arena.applyQuality = (quality: GraphicsQualityPreset) => {
    ambientParticles.setQuality(quality);
    world3Layer.setQuality(quality);
    const showRays = quality !== 'low';
    godRays.forEach((r) => {
      r.mesh.visible = showRays;
    });
  };

  arena.update = (dt, elapsed, crowdExcitement) => {
    origUpdate(dt, elapsed, crowdExcitement);
    ambientParticles.update(dt, elapsed);
    world3Layer.update(dt, elapsed, crowdExcitement);
    destruction.update(dt);
    skyDome.rotation.y = elapsed * 0.004;
    for (let i = 0; i < godRays.length; i++) {
      const r = godRays[i];
      if (!r.mesh.visible) continue;
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = r.baseOpacity * (0.85 + Math.sin(elapsed * 1.4 + r.phase) * 0.15);
    }
    for (let i = 0; i < animatedHooks.length; i++) {
      animatedHooks[i](dt, elapsed, crowdExcitement);
    }
  };

  arena.dispose = () => {
    ambientParticles.dispose();
    world3Layer.dispose();
    destruction.dispose();
    extraTextures.forEach((t) => t.dispose());
    origDispose();
  };

  return arena;
}
