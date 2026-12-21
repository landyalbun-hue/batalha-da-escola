import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../types/game';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import type { PrimordialDemonRigHandle } from './primordialDemonsRig';
import { PRIMORDIAL_DEMONS_META } from './primordialDemonsData';

export type NexusElementKey = 'earth' | 'fire' | 'air' | 'water' | 'lightning' | 'plant' | 'convergence';

export const NEXUS_ELEMENT_PALETTE: Record<
  NexusElementKey,
  { primary: string; secondary: string; emissive: string; label: string; index: number }
> = {
  earth: { primary: '#d97706', secondary: '#78350f', emissive: '#f59e0b', label: 'Terra', index: 0 },
  fire: { primary: '#ff4500', secondary: '#b91c1c', emissive: '#fb923c', label: 'Fogo', index: 1 },
  air: { primary: '#e0f2fe', secondary: '#38bdf8', emissive: '#bae6fd', label: 'Ar', index: 2 },
  water: { primary: '#0284c7', secondary: '#0c4a6e', emissive: '#38bdf8', label: 'Água', index: 3 },
  lightning: { primary: '#a855f7', secondary: '#6d28d9', emissive: '#c084fc', label: 'Raio', index: 4 },
  plant: { primary: '#22c55e', secondary: '#14532d', emissive: '#4ade80', label: 'Planta', index: 5 },
  convergence: { primary: '#c084fc', secondary: '#f59e0b', emissive: '#e9d5ff', label: 'Convergência', index: 6 },
};

export interface NexusReworkState {
  activeElement: NexusElementKey;
  armorOpenAmount: number; // 0..1 (used in U2 opening armor plates)
  armorCrackFlash: number; // 0..1 (Armadura Primordial impact feedback)
  earthExpand: number; // 0..1 (right arm mineral plates expand)
  fireFlare: number; // 0..1 (right arm magma intensity)
  plantExpand: number; // 0..1 (left arm roots/flower expand)
  lightningSurge: number; // 0..1 (left arm violet arcs surge)
  waterSheen: number; // 0..1 (legs aquatic glow)
  airFlow: number; // 0..1 (legs wind ribbons)
  coreLayers: THREE.Object3D[];
  coreCenterMat: THREE.MeshStandardMaterial;
  chestPlatesLeft: THREE.Object3D[];
  chestPlatesRight: THREE.Object3D[];
  rightArmorPlates: THREE.Object3D[];
  rightMagmaMat: THREE.MeshStandardMaterial;
  leftRootNodes: THREE.Object3D[];
  leftCrystalMat: THREE.MeshStandardMaterial;
  leftLightningArcs: THREE.Line[];
  legWaterMats: THREE.MeshStandardMaterial[];
  legWindRibbons: THREE.Mesh[];
  rightFingers: THREE.Group[];
  leftFingers: THREE.Group[];
  manifestationGroups: THREE.Group[];
  manifestationEmissives: THREE.MeshStandardMaterial[];
  tassetShards: THREE.Mesh[];
  maneSpikes: THREE.Mesh[];
  hornEmissiveMat: THREE.MeshStandardMaterial;
}

const _tmpColor = new THREE.Color();

// ============================================================================
// PROCEDURAL PBR TEXTURE GENERATORS (MULTI-REGION HIGH-DETAIL MATERIALS)
// ============================================================================

function getTexResolution(quality: GraphicsQualityPreset): number {
  if (quality === 'cinematic' || quality === 'ultra') return 512;
  if (quality === 'high') return 384;
  return 256;
}

function createBoneCeramicTextures(size: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  // Matte bone-ceramic base with subtle lavender-ivory mineral tone
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#f3eef8');
  grad.addColorStop(0.5, '#e2dce8');
  grad.addColorStop(1, '#cfc7d8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#787878';
  rctx.fillRect(0, 0, size, size);

  // Subtle mineral pitting & battle wear streaks
  for (let i = 0; i < 160; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 137) % size);
    const w = 3 + (i % 12);
    const h = 2 + (i % 7);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(30,24,42,0.14)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#707070';
    bctx.fillRect(x, y, w, h);
  }

  // Sharp angular micro-cracks & structural plate seams
  ctx.strokeStyle = '#1a1524';
  bctx.strokeStyle = '#242424';
  rctx.strokeStyle = '#d8d8d8';
  for (let i = 0; i < 20; i++) {
    const lw = i % 4 === 0 ? 2.6 : 1.3;
    ctx.lineWidth = lw;
    bctx.lineWidth = lw * 1.3;
    rctx.lineWidth = lw * 1.4;
    let x = ((i * 59) % size);
    let y = ((i * 41) % size);
    ctx.beginPath();
    bctx.beginPath();
    rctx.beginPath();
    ctx.moveTo(x, y);
    bctx.moveTo(x, y);
    rctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (((i + s) % 2 === 0 ? 1 : -1) * (size * 0.08));
      y += size * 0.09;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
      rctx.lineTo(x, y);
    }
    ctx.stroke();
    bctx.stroke();
    rctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

function createObsidianMagmaTextures(size: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const e = document.createElement('canvas');
  e.width = size;
  e.height = size;
  const ectx = e.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#110d14';
  ctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#b0b0b0';
  bctx.fillRect(0, 0, size, size);

  // Faceted basalt/obsidian mineral plates
  for (let i = 0; i < 140; i++) {
    const x = (i * 67) % size;
    const y = (i * 97) % size;
    const w = 10 + (i % 24);
    const h = 8 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? '#1b1520' : '#0b080e';
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = i % 2 === 0 ? '#d0d0d0' : '#858585';
    bctx.fillRect(x, y, w, h);
  }

  // Jagged incandescent magma fissures
  for (let i = 0; i < 16; i++) {
    let x = (i * 43) % size;
    let y = 0;
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 8; s++) {
      x += Math.sin(i * 1.9 + s * 1.6) * (size * 0.09);
      y += size / 7;
      pts.push([x, y]);
    }
    const drawPath = (target: CanvasRenderingContext2D, color: string, width: number, blur = 0) => {
      target.save();
      target.strokeStyle = color;
      target.lineWidth = width;
      target.shadowColor = color;
      target.shadowBlur = blur;
      target.beginPath();
      target.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) target.lineTo(pts[p][0], pts[p][1]);
      target.stroke();
      target.restore();
    };
    drawPath(ctx, '#ff4500', size * 0.016, 4);
    drawPath(ctx, '#fef08a', size * 0.005, 0);
    drawPath(ectx, '#ff4500', size * 0.022, 10);
    drawPath(ectx, '#ffaa00', size * 0.011, 4);
    drawPath(ectx, '#ffffff', size * 0.004, 0);
    drawPath(bctx, '#181818', size * 0.02, 0);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap, bumpMap };
}

function createDarkRootBarkTextures(size: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#121712';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  // Intertwined fibrous root strands
  for (let i = 0; i < 48; i++) {
    const x0 = (i / 48) * size;
    ctx.strokeStyle = i % 5 === 0 ? '#2b471e' : i % 3 === 0 ? '#1e271a' : '#090d09';
    ctx.lineWidth = 2.2 + (i % 3);
    bctx.strokeStyle = i % 2 === 0 ? '#c8c8c8' : '#303030';
    bctx.lineWidth = 2.6;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x0, 0);
    bctx.moveTo(x0, 0);
    for (let y = 0; y <= size; y += size / 8) {
      const ox = Math.sin(y * 0.04 + i * 0.9) * (size * 0.04);
      ctx.lineTo(x0 + ox, y);
      bctx.lineTo(x0 + ox, y);
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function createAquaticScaleTextures(size: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#081b2e';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const step = Math.max(12, Math.floor(size / 14));
  for (let row = 0; row < size / step + 2; row++) {
    for (let col = 0; col < size / step + 2; col++) {
      const sx = col * step + (row % 2) * (step * 0.5);
      const sy = row * step;
      ctx.fillStyle = (row + col) % 3 === 0 ? '#0c4a6e' : '#092b47';
      ctx.beginPath();
      ctx.moveTo(sx, sy - step * 0.6);
      ctx.lineTo(sx + step * 0.52, sy);
      ctx.lineTo(sx, sy + step * 0.65);
      ctx.lineTo(sx - step * 0.52, sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      bctx.fillStyle = '#c0c0c0';
      bctx.beginPath();
      bctx.moveTo(sx, sy - step * 0.5);
      bctx.lineTo(sx + step * 0.45, sy);
      bctx.lineTo(sx, sy + step * 0.55);
      bctx.lineTo(sx - step * 0.45, sy);
      bctx.closePath();
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(6,4,14,0.82)');
  g.addColorStop(0.65, 'rgba(20,10,36,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ============================================================================
// ANGULAR / FACETED SCULPTED GEOMETRY BUILDERS (NO ROUNDED PRIMITIVES!)
// ============================================================================

/** Builds a beveled sharp-edged angular armor plate (diamond, blade, or chevron) */
function createAngularPlateGeo(
  points: [number, number][],
  depth: number,
  bevelSize = 0.012,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a razor-edged faceted blade/spike using a tapered 4-sided diamond prism */
function createFacetedSpike(
  width: number,
  height: number,
  depth: number,
  mat: THREE.Material,
  tiltZ = 0,
): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const midY = height * 0.28;
  // 6 vertices: base tip, 4 mid diamond corners, sharp apex
  const verts = new Float32Array([
    0, 0, 0,
    -hw, midY, 0,
    0, midY, hd,
    hw, midY, 0,
    0, midY, -hd,
    tiltZ, height, 0,
  ]);
  const indices = [
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1,
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/** Builds an irregular grooved obsidian horn with faceted cross-section & curved spine */
function createGroovedHorn(
  baseR: number,
  length: number,
  curveX: number,
  curveZ: number,
  mat: THREE.Material,
  segments = 11,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const kink = Math.sin(t * Math.PI * 2.5) * baseR * 0.28;
    pts.push(
      new THREE.Vector3(
        Math.pow(t, 1.2) * curveX + kink,
        t * length,
        Math.pow(t, 1.45) * curveZ,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, segments * 2, baseR, 5, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / Math.max(0.01, length), 0, 1);
    const ridge = 1 + Math.sin(t * 28) * 0.14;
    const taper = Math.pow(1 - t, 0.92) * ridge;
    const pt = curve.getPoint(t);
    pos.setX(i, pt.x + (pos.getX(i) - pt.x) * taper);
    pos.setZ(i, pt.z + (pos.getZ(i) - pt.z) * taper);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/** Builds an articulated 5-finger clawed demonic hand with angular armored palm */
function createArticulatedClawHand(
  scale: number,
  palmMat: THREE.Material,
  armorMat: THREE.Material,
  clawMat: THREE.Material,
  isLeft: boolean,
): { group: THREE.Group; fingers: THREE.Group[] } {
  const group = new THREE.Group();
  const sideSign = isLeft ? 1 : -1;

  // Angular faceted palm core
  const palmGeo = createAngularPlateGeo(
    [
      [-0.08 * scale, 0.08 * scale],
      [0.08 * scale, 0.08 * scale],
      [0.105 * scale, -0.04 * scale],
      [0.065 * scale, -0.11 * scale],
      [-0.065 * scale, -0.11 * scale],
      [-0.105 * scale, -0.04 * scale],
    ],
    0.072 * scale,
    0.012 * scale,
  );
  const palm = new THREE.Mesh(palmGeo, palmMat);
  palm.castShadow = true;
  group.add(palm);

  // Dorsal bone/obsidian knuckle crest
  const knuckle = createFacetedSpike(0.18 * scale, 0.16 * scale, 0.07 * scale, armorMat);
  knuckle.rotation.x = Math.PI + 0.25;
  knuckle.position.set(0, 0.06 * scale, -0.042 * scale);
  group.add(knuckle);

  const fingers: THREE.Group[] = [];
  // 4 articulated fingers (2 phalanges + razor claw)
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    const xOff = (-0.072 + i * 0.048) * scale;
    const lenMul = i === 1 || i === 2 ? 1.15 : 0.92;
    pivot.position.set(xOff, -0.1 * scale, 0.015 * scale);
    pivot.rotation.x = 0.22 + i * 0.04;

    const phalange = createFacetedSpike(0.036 * scale, 0.11 * scale * lenMul, 0.034 * scale, palmMat);
    phalange.rotation.x = Math.PI;
    pivot.add(phalange);

    const clawPivot = new THREE.Group();
    clawPivot.position.set(0, -0.105 * scale * lenMul, 0.01 * scale);
    clawPivot.rotation.x = 0.36;
    const claw = createFacetedSpike(0.032 * scale, 0.155 * scale * lenMul, 0.032 * scale, clawMat);
    claw.rotation.x = Math.PI;
    clawPivot.add(claw);
    pivot.add(clawPivot);

    group.add(pivot);
    fingers.push(pivot);
  }

  // Opposable articulated thumb with curved blade claw
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(sideSign * -0.095 * scale, -0.03 * scale, 0.04 * scale);
  thumbPivot.rotation.set(0.32, sideSign * 0.5, sideSign * 0.58);
  const thumbClaw = createFacetedSpike(0.042 * scale, 0.175 * scale, 0.04 * scale, clawMat);
  thumbClaw.rotation.x = Math.PI;
  thumbPivot.add(thumbClaw);
  group.add(thumbPivot);
  fingers.push(thumbPivot);

  return { group, fingers };
}

/** Builds Nexus's shoulder angular crimson demon flower (left arm — Sylvar legacy, sharp petals) */
function createAngularCrimsonFlower(scale: number): {
  group: THREE.Group;
  petals: THREE.Group[];
} {
  const group = new THREE.Group();
  const petals: THREE.Group[] = [];

  const petalMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#7f1d1d',
    emissiveIntensity: 0.55,
    roughness: 0.36,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const innerPetalMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#b91c1c',
    emissiveIntensity: 0.78,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#15803d',
    emissive: '#052e16',
    emissiveIntensity: 0.35,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  // 5 serrated angular leaves underneath
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = createFacetedSpike(0.14 * scale, 0.32 * scale, 0.025 * scale, leafMat);
    leaf.rotation.set(1.15, a, 0);
    leaf.position.set(Math.cos(a) * 0.08 * scale, -0.02 * scale, Math.sin(a) * 0.08 * scale);
    group.add(leaf);
  }

  // Glowing multifaceted stamen crystal
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.065 * scale, 0), coreMat);
  core.position.y = 0.06 * scale;
  group.add(core);

  // Outer ring (7 sharp angular crimson petals) + inner ring (5 petals)
  const ringConfigs = [
    { count: 7, radius: 0.055 * scale, w: 0.13 * scale, h: 0.26 * scale, mat: petalMat, tilt: 0.65 },
    { count: 5, radius: 0.032 * scale, w: 0.095 * scale, h: 0.2 * scale, mat: innerPetalMat, tilt: 0.35 },
  ];
  for (const cfg of ringConfigs) {
    for (let i = 0; i < cfg.count; i++) {
      const a = (i / cfg.count) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * cfg.radius, 0.03 * scale, Math.sin(a) * cfg.radius);
      pivot.rotation.y = -a + Math.PI / 2;

      const petalGeo = createAngularPlateGeo(
        [
          [0, 0],
          [-cfg.w * 0.55, cfg.h * 0.45],
          [0, cfg.h],
          [cfg.w * 0.55, cfg.h * 0.45],
        ],
        0.014 * scale,
        0.005 * scale,
      );
      const petalMesh = new THREE.Mesh(petalGeo, cfg.mat);
      petalMesh.position.y = cfg.h * 0.48;
      petalMesh.rotation.x = -cfg.tilt;
      pivot.add(petalMesh);
      group.add(pivot);
      petals.push(pivot);
    }
  }

  return { group, petals };
}

/**
 * Builds ONE of Nexus's 6 sculpted elemental manifestations (NO smooth colored spheres!).
 * Order: 0=Earth, 1=Fire, 2=Air, 3=Water, 4=Lightning, 5=Plant
 */
function createSculptedElementalManifestation(
  element: Exclude<NexusElementKey, 'convergence'>,
  hScale: number,
): { group: THREE.Group; emissiveMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const pal = NEXUS_ELEMENT_PALETTE[element];
  const s = 0.23 * hScale;

  const emissiveMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    emissive: pal.emissive,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.35,
    flatShading: true,
  });

  if (element === 'earth') {
    // Irregular crystalline core + orbiting angular rock shards
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.62, 0), emissiveMat);
    group.add(core);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#3f2e21',
      emissive: '#b45309',
      emissiveIntensity: 0.55,
      roughness: 0.85,
      flatShading: true,
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(s * (0.28 + (i % 3) * 0.08), 0), rockMat);
      shard.scale.set(1.2, 0.75, 1.45);
      shard.position.set(Math.cos(a) * s * 0.92, Math.sin(a * 2) * s * 0.45, Math.sin(a) * s * 0.85);
      shard.rotation.set(i * 0.7, a, i * 0.4);
      group.add(shard);
    }
  } else if (element === 'fire') {
    // Turbulent fractured magma core + erupting angular flame horns
    const magmaCore = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.58, 0), emissiveMat);
    group.add(magmaCore);
    const flameMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#ff4500',
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const horn = createFacetedSpike(s * 0.34, s * 1.05, s * 0.24, flameMat, s * 0.14);
      horn.position.set(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.36, (i % 2 === 0 ? 1 : -1) * s * 0.22);
      horn.rotation.set(Math.sin(a) * 0.7, a, -a - Math.PI * 0.35);
      group.add(horn);
    }
  } else if (element === 'air') {
    // Spiraling atmospheric vortex with translucent wind blades & orbital ribbons
    const windMat = new THREE.MeshStandardMaterial({
      color: '#f0f9ff',
      emissive: '#38bdf8',
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15,
      side: THREE.DoubleSide,
    });
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.34, 0), emissiveMat);
    group.add(eye);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(s * (0.58 + i * 0.22), s * 0.065, 5, 18, Math.PI * 1.55), windMat);
      ring.rotation.set(i * 0.9, i * 1.2, i * 0.7);
      group.add(ring);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const blade = createFacetedSpike(s * 0.22, s * 0.95, s * 0.06, windMat);
      blade.position.set(Math.cos(a) * s * 0.68, Math.sin(a) * s * 0.68, 0);
      blade.rotation.z = a + Math.PI * 0.18;
      group.add(blade);
    }
  } else if (element === 'water') {
    // Surging abyssal liquid mass with cresting angular wave rings & crystal drops
    const waterCore = new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.56, 0), emissiveMat);
    group.add(waterCore);
    const waveMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.84,
      roughness: 0.08,
      metalness: 0.35,
    });
    for (let i = 0; i < 3; i++) {
      const crest = new THREE.Mesh(new THREE.TorusGeometry(s * (0.72 + i * 0.16), s * 0.11, 5, 16, Math.PI * 1.35), waveMat);
      crest.rotation.set(Math.PI * 0.35 + i * 0.7, i * 1.1, i * 0.6);
      group.add(crest);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const drop = createFacetedSpike(s * 0.24, s * 0.65, s * 0.24, waveMat);
      drop.position.set(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.65, Math.cos(a * 2) * s * 0.3);
      drop.rotation.z = a;
      group.add(drop);
    }
  } else if (element === 'lightning') {
    // Faceted violet plasma crystal surrounded by 4 jagged branching 3D lightning arcs
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.58, 0), emissiveMat);
    crystal.scale.set(0.8, 1.35, 0.8);
    group.add(crystal);
    const boltMat = new THREE.LineBasicMaterial({ color: '#f3e8ff' });
    for (let b = 0; b < 4; b++) {
      const pts: THREE.Vector3[] = [];
      const baseA = (b / 4) * Math.PI * 2;
      for (let k = 0; k < 7; k++) {
        const u = k / 6;
        const ang = baseA + u * Math.PI * 1.4;
        const r = s * (0.55 + ((k % 2 === 0 ? 1 : -1) * 0.28) + u * 0.35);
        pts.push(new THREE.Vector3(Math.cos(ang) * r, (u - 0.5) * s * 1.5, Math.sin(ang) * r));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat);
      group.add(line);
    }
  } else {
    // Plant — organic root/thorn/angular leaf & glowing seed core
    const seedCore = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.5, 0), emissiveMat);
    group.add(seedCore);
    const rootMat = new THREE.MeshStandardMaterial({ color: '#142614', roughness: 0.78 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#16a34a',
      emissiveIntensity: 1.05,
      roughness: 0.38,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = createFacetedSpike(s * 0.34, s * 0.92, s * 0.08, leafMat);
      leaf.position.set(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, (i % 2 === 0 ? 1 : -1) * s * 0.2);
      leaf.rotation.set(0.5, a, -a);
      group.add(leaf);

      const thorn = createFacetedSpike(s * 0.14, s * 0.58, s * 0.14, rootMat);
      thorn.position.set(Math.cos(a + 0.5) * s * 0.65, Math.sin(a + 0.5) * s * 0.55, 0);
      thorn.rotation.z = a + 0.5;
      group.add(thorn);
    }
  }

  return { group, emissiveMat };
}

// ============================================================================
// MAIN BUILDER — NEXUS, O DEMÔNIO DA CONVERGÊNCIA (4,20m · ANGULAR REWORK)
// ============================================================================

export function buildNexusReworkRig(
  quality: GraphicsQualityPreset,
  powerColorHex?: string,
): ArticulatedCharacterRig {
  const meta = PRIMORDIAL_DEMONS_META.nexus;
  const hScale = meta.heightMeters / 1.85; // 4.20m exact canonical stature!
  const texSize = getTexResolution(quality);

  const texturesToDispose: THREE.Texture[] = [];
  const boneTex = createBoneCeramicTextures(texSize);
  const magmaTex = createObsidianMagmaTextures(texSize);
  const rootTex = createDarkRootBarkTextures(texSize);
  const scaleTex = createAquaticScaleTextures(texSize);
  const contactShadowTex = createContactShadowTexture();
  texturesToDispose.push(
    boneTex.map,
    boneTex.bumpMap,
    boneTex.roughnessMap,
    magmaTex.map,
    magmaTex.emissiveMap,
    magmaTex.bumpMap,
    rootTex.map,
    rootTex.bumpMap,
    scaleTex.map,
    scaleTex.bumpMap,
    contactShadowTex,
  );

  // Multi-region PBR materials (varied roughness & metalness >= 0.25 contrast!)
  const bonePlateMat = new THREE.MeshStandardMaterial({
    map: boneTex.map,
    bumpMap: boneTex.bumpMap,
    bumpScale: 0.028,
    roughnessMap: boneTex.roughnessMap,
    color: '#ede7f6',
    roughness: 0.46,
    metalness: 0.16,
    flatShading: true,
  });

  const darkUnderMat = new THREE.MeshStandardMaterial({
    color: '#110d17',
    roughness: 0.72,
    metalness: 0.28,
    flatShading: true,
  });

  const obsidianHornMat = new THREE.MeshStandardMaterial({
    map: magmaTex.map,
    emissiveMap: magmaTex.emissiveMap,
    bumpMap: magmaTex.bumpMap,
    bumpScale: 0.03,
    color: '#1c1518',
    emissive: '#ff6a00',
    emissiveIntensity: 1.15,
    roughness: 0.34,
    metalness: 0.45,
    flatShading: true,
  });

  const rightMagmaMat = new THREE.MeshStandardMaterial({
    map: magmaTex.map,
    emissiveMap: magmaTex.emissiveMap,
    bumpMap: magmaTex.bumpMap,
    bumpScale: 0.036,
    color: '#1b1416',
    emissive: '#ff4d00',
    emissiveIntensity: 1.55,
    roughness: 0.56,
    metalness: 0.32,
    flatShading: true,
  });

  const rightMineralArmorMat = new THREE.MeshStandardMaterial({
    map: boneTex.map,
    bumpMap: boneTex.bumpMap,
    bumpScale: 0.03,
    color: '#2c2529',
    emissive: '#ea580c',
    emissiveIntensity: 0.24,
    roughness: 0.78,
    metalness: 0.22,
    flatShading: true,
  });

  const leftRootMat = new THREE.MeshStandardMaterial({
    map: rootTex.map,
    bumpMap: rootTex.bumpMap,
    bumpScale: 0.04,
    color: '#171f14',
    emissive: '#14532d',
    emissiveIntensity: 0.3,
    roughness: 0.84,
    metalness: 0.08,
    flatShading: true,
  });

  const leftCrystalMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#9333ea',
    emissiveIntensity: 1.75,
    roughness: 0.14,
    metalness: 0.42,
    flatShading: true,
  });

  const aquaticScaleMat = new THREE.MeshStandardMaterial({
    map: scaleTex.map,
    bumpMap: scaleTex.bumpMap,
    bumpScale: 0.028,
    color: '#0c3554',
    emissive: '#0284c7',
    emissiveIntensity: 0.65,
    roughness: 0.16,
    metalness: 0.42,
    flatShading: true,
  });

  const aquaticGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.35,
    flatShading: true,
  });

  const violetEnergyMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#a855f7',
    emissiveIntensity: 1.9,
    roughness: 0.12,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const maneMat = new THREE.MeshStandardMaterial({
    color: '#dcd3ec',
    emissive: '#6d28d9',
    emissiveIntensity: 0.48,
    roughness: 0.42,
    metalness: 0.18,
    flatShading: true,
  });

  const coreCenterMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#a855f7',
    emissiveIntensity: 2.6,
    roughness: 0.08,
    metalness: 0.3,
    flatShading: true,
  });

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    bonePlateMat,
    darkUnderMat,
    rightMagmaMat,
    leftRootMat,
    aquaticScaleMat,
  ];
  const bodyEmissiveMats: THREE.MeshStandardMaterial[] = [
    obsidianHornMat,
    rightMagmaMat,
    leftCrystalMat,
    aquaticGlowMat,
    violetEnergyMat,
    coreCenterMat,
  ];

  // Articulated rig root hierarchy
  const root = new THREE.Group();
  const basePelvisY = 0.96 * hScale;
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  // ============================================================================
  // PELVIS & GLOWING VIOLET ENERGY TASSET SHARDS
  // ============================================================================
  const pelvisCoreGeo = createAngularPlateGeo(
    [
      [-0.24 * hScale, 0.12 * hScale],
      [0.24 * hScale, 0.12 * hScale],
      [0.16 * hScale, -0.14 * hScale],
      [0, -0.22 * hScale],
      [-0.16 * hScale, -0.14 * hScale],
    ],
    0.26 * hScale,
    0.02 * hScale,
  );
  const pelvisMesh = new THREE.Mesh(pelvisCoreGeo, darkUnderMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Sharp layered white bone hip skirt plates (left & right tassets)
  for (const s of [-1, 1]) {
    const hipArmor = createFacetedSpike(0.24 * hScale, 0.56 * hScale, 0.14 * hScale, bonePlateMat, s * 0.09 * hScale);
    hipArmor.position.set(s * 0.24 * hScale, 0.06 * hScale, 0.06 * hScale);
    hipArmor.rotation.set(0.18, s * 0.25, Math.PI + s * 0.28);
    pelvis.add(hipArmor);

    const sideSpike = createFacetedSpike(0.16 * hScale, 0.42 * hScale, 0.1 * hScale, bonePlateMat);
    sideSpike.position.set(s * 0.29 * hScale, 0.04 * hScale, -0.06 * hScale);
    sideSpike.rotation.set(-0.2, 0, Math.PI + s * 0.42);
    pelvis.add(sideSpike);
  }

  // Lower abdominal diamond crystal core (matching concept art!)
  const lowerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.115 * hScale, 0), coreCenterMat);
  lowerCrystal.scale.set(0.85, 1.38, 0.58);
  lowerCrystal.position.set(0, 0.04 * hScale, 0.16 * hScale);
  pelvis.add(lowerCrystal);

  // Glowing jagged violet energy tasset shards descending between legs (matching concept art!)
  const tassetShards: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const shard = createFacetedSpike(
      (0.14 - i * 0.015) * hScale,
      (0.82 - i * 0.11) * hScale,
      0.04 * hScale,
      violetEnergyMat,
      (i % 2 === 0 ? 1 : -1) * 0.05 * hScale,
    );
    shard.rotation.x = Math.PI - 0.08;
    shard.position.set((i - 1.5) * 0.055 * hScale, -0.04 * hScale, 0.03 * hScale - Math.abs(i - 1.5) * 0.04 * hScale);
    pelvis.add(shard);
    tassetShards.push(shard);
  }

  // ============================================================================
  // TORSO, 8-PACK SEGMENTED ABDOMEN, EXTERNAL SPINE & 6-LAYER HEXAGONAL CORE
  // ============================================================================
  const torso = new THREE.Group();
  torso.position.y = 0.12 * hScale;
  pelvis.add(torso);

  // Broad V-shaped obsidian inner ribcage structure
  const chestCoreGeo = createAngularPlateGeo(
    [
      [-0.36 * hScale, 0.68 * hScale],
      [0.36 * hScale, 0.68 * hScale],
      [0.24 * hScale, 0.2 * hScale],
      [0.18 * hScale, 0],
      [-0.18 * hScale, 0],
      [-0.24 * hScale, 0.2 * hScale],
    ],
    0.32 * hScale,
    0.024 * hScale,
  );
  const chestCore = new THREE.Mesh(chestCoreGeo, darkUnderMat);
  chestCore.position.y = 0.35 * hScale;
  chestCore.castShadow = true;
  torso.add(chestCore);

  // Segmented 8-pack angular white bone plates separated by dark obsidian grooves
  for (let row = 0; row < 4; row++) {
    const y = (0.06 + row * 0.088) * hScale;
    const widthScale = 0.85 + row * 0.08;
    for (const s of [-1, 1]) {
      const abGeo = createAngularPlateGeo(
        [
          [0, 0.034 * hScale],
          [s * 0.11 * hScale * widthScale, 0.052 * hScale],
          [s * 0.135 * hScale * widthScale, -0.015 * hScale],
          [s * 0.02 * hScale, -0.034 * hScale],
        ],
        0.042 * hScale,
        0.008 * hScale,
      );
      const abPlate = new THREE.Mesh(abGeo, bonePlateMat);
      abPlate.position.set(s * 0.075 * hScale * widthScale, y, 0.175 * hScale);
      abPlate.rotation.y = s * -0.18;
      torso.add(abPlate);
    }
  }

  // Overlapping sharp angular white chest armor plates (split L/R so they can PARTIALLY OPEN in U2!)
  const chestPlatesLeft: THREE.Object3D[] = [];
  const chestPlatesRight: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const plateGroup = new THREE.Group();
    plateGroup.position.set(s * 0.21 * hScale, 0.5 * hScale, 0.16 * hScale);

    const mainPecGeo = createAngularPlateGeo(
      [
        [0, 0.15 * hScale],
        [s * 0.26 * hScale, 0.22 * hScale],
        [s * 0.22 * hScale, -0.08 * hScale],
        [s * 0.04 * hScale, -0.14 * hScale],
        [-s * 0.08 * hScale, -0.02 * hScale],
      ],
      0.065 * hScale,
      0.014 * hScale,
    );
    const mainPec = new THREE.Mesh(mainPecGeo, bonePlateMat);
    mainPec.rotation.y = s * -0.26;
    mainPec.castShadow = true;
    plateGroup.add(mainPec);

    // Upper clavicle collar blade projecting aggressively outward/upward
    const collarBlade = createFacetedSpike(0.14 * hScale, 0.34 * hScale, 0.07 * hScale, bonePlateMat, s * 0.08 * hScale);
    collarBlade.position.set(s * 0.08 * hScale, 0.15 * hScale, 0.02 * hScale);
    collarBlade.rotation.set(-0.22, 0, s * -0.82);
    plateGroup.add(collarBlade);

    torso.add(plateGroup);
    if (s > 0) chestPlatesLeft.push(plateGroup);
    else chestPlatesRight.push(plateGroup);
  }

  // 6-LAYERED HEXAGONAL ENERGY CHEST CORE (signature centerpiece!)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.49 * hScale, 0.215 * hScale);
  torso.add(coreGroup);

  const coreLayers: THREE.Object3D[] = [];
  // Layer 1: Dark obsidian hexagonal socket frame
  const hexFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.155 * hScale, 0.175 * hScale, 0.05 * hScale, 6), darkUnderMat);
  hexFrame.rotation.x = Math.PI / 2;
  coreGroup.add(hexFrame);

  // Layer 2: Outer rotating hexagonal crystal ring
  const outerHexRing = new THREE.Mesh(new THREE.TorusGeometry(0.135 * hScale, 0.016 * hScale, 4, 6), violetEnergyMat);
  outerHexRing.position.z = 0.022 * hScale;
  coreGroup.add(outerHexRing);
  coreLayers.push(outerHexRing);

  // Layer 3: 6 triangular elemental crystal shards pointing inward (one per element!)
  const sixCoreShardGroup = new THREE.Group();
  sixCoreShardGroup.position.z = 0.028 * hScale;
  const elemKeys: Exclude<NexusElementKey, 'convergence'>[] = ['earth', 'fire', 'air', 'water', 'lightning', 'plant'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const shardMat = new THREE.MeshStandardMaterial({
      color: NEXUS_ELEMENT_PALETTE[elemKeys[i]].primary,
      emissive: NEXUS_ELEMENT_PALETTE[elemKeys[i]].emissive,
      emissiveIntensity: 1.8,
      roughness: 0.12,
      flatShading: true,
    });
    bodyEmissiveMats.push(shardMat);
    const shard = createFacetedSpike(0.042 * hScale, 0.095 * hScale, 0.03 * hScale, shardMat);
    shard.position.set(Math.cos(a) * 0.115 * hScale, Math.sin(a) * 0.115 * hScale, 0);
    shard.rotation.z = a + Math.PI / 2;
    sixCoreShardGroup.add(shard);
  }
  coreGroup.add(sixCoreShardGroup);
  coreLayers.push(sixCoreShardGroup);

  // Layer 4: Counter-rotating inner geometric energy triangle
  const innerTri = new THREE.Mesh(new THREE.TorusGeometry(0.088 * hScale, 0.011 * hScale, 3, 3), coreCenterMat);
  innerTri.position.z = 0.036 * hScale;
  coreGroup.add(innerTri);
  coreLayers.push(innerTri);

  // Layer 5: Inverted geometric triangle (Star of Convergence)
  const innerTri2 = new THREE.Mesh(new THREE.TorusGeometry(0.088 * hScale, 0.011 * hScale, 3, 3), violetEnergyMat);
  innerTri2.rotation.z = Math.PI;
  innerTri2.position.z = 0.04 * hScale;
  coreGroup.add(innerTri2);
  coreLayers.push(innerTri2);

  // Layer 6: Blazing multifaceted central diamond crystal
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.072 * hScale, 0), coreCenterMat);
  centerGem.scale.set(0.9, 1.25, 0.72);
  centerGem.position.z = 0.048 * hScale;
  coreGroup.add(centerGem);
  coreLayers.push(centerGem);

  // External black dorsal spine plates + sharp white vertebral spines along Nexus's back
  for (let v = 0; v < 7; v++) {
    const vy = (0.08 + v * 0.095) * hScale;
    const plate = createFacetedSpike(0.14 * hScale, 0.15 * hScale, 0.08 * hScale, darkUnderMat);
    plate.position.set(0, vy, -0.175 * hScale);
    plate.rotation.x = -Math.PI * 0.56;
    torso.add(plate);

    const whiteSpine = createFacetedSpike(0.068 * hScale, (0.24 + (v === 5 ? 0.09 : 0)) * hScale, 0.055 * hScale, bonePlateMat);
    whiteSpine.position.set(0, vy + 0.02 * hScale, -0.2 * hScale);
    whiteSpine.rotation.x = -Math.PI * 0.62;
    torso.add(whiteSpine);
  }

  // ============================================================================
  // BACK HALO: 6 SCULPTED ELEMENTAL MANIFESTATIONS (NO SMOOTH SPHERES!)
  // ============================================================================
  const nexusSpheres: THREE.Group[] = [];
  const manifestationEmissives: THREE.MeshStandardMaterial[] = [];
  for (const el of elemKeys) {
    const built = createSculptedElementalManifestation(el, hScale);
    torso.add(built.group);
    nexusSpheres.push(built.group);
    manifestationEmissives.push(built.emissiveMat);
    bodyEmissiveMats.push(built.emissiveMat);
  }

  // ============================================================================
  // NECK, ANGULAR SCULPTED HEAD, 6 GROOVED HORNS, VIOLET-WHITE MANE & TEETH
  // ============================================================================
  const neck = new THREE.Group();
  neck.position.set(0, 0.7 * hScale, 0.02 * hScale);
  torso.add(neck);

  const neckGeo = createAngularPlateGeo(
    [
      [-0.11 * hScale, 0.15 * hScale],
      [0.11 * hScale, 0.15 * hScale],
      [0.15 * hScale, -0.05 * hScale],
      [-0.15 * hScale, -0.05 * hScale],
    ],
    0.16 * hScale,
    0.014 * hScale,
  );
  const neckMesh = new THREE.Mesh(neckGeo, darkUnderMat);
  neckMesh.position.y = 0.05 * hScale;
  neck.add(neckMesh);

  // Tendon bone-plates on sides of neck
  for (const s of [-1, 1]) {
    const tendon = createFacetedSpike(0.065 * hScale, 0.2 * hScale, 0.045 * hScale, bonePlateMat);
    tendon.position.set(s * 0.09 * hScale, -0.02 * hScale, 0.04 * hScale);
    tendon.rotation.z = s * -0.18;
    neck.add(tendon);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.16 * hScale, 0.03 * hScale);
  neck.add(head);

  // Dark inner skull core (gives deep black facial crevices between bone plates!)
  const skullInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.145 * hScale, 1), darkUnderMat);
  skullInner.scale.set(0.95, 1.15, 1.05);
  skullInner.position.set(0, 0.11 * hScale, 0.01 * hScale);
  head.add(skullInner);

  // Sharp bone forehead armor mask + fierce angled brow ridges
  const foreheadGeo = createAngularPlateGeo(
    [
      [0, 0.14 * hScale],
      [-0.13 * hScale, 0.04 * hScale],
      [-0.11 * hScale, -0.07 * hScale],
      [0, -0.03 * hScale],
      [0.11 * hScale, -0.07 * hScale],
      [0.13 * hScale, 0.04 * hScale],
    ],
    0.08 * hScale,
    0.012 * hScale,
  );
  const forehead = new THREE.Mesh(foreheadGeo, bonePlateMat);
  forehead.position.set(0, 0.17 * hScale, 0.125 * hScale);
  forehead.rotation.x = -0.18;
  head.add(forehead);

  // Prominent faceted cheekbones & angular nasal bridge
  const noseBridge = createFacetedSpike(0.055 * hScale, 0.11 * hScale, 0.06 * hScale, bonePlateMat);
  noseBridge.position.set(0, 0.07 * hScale, 0.165 * hScale);
  noseBridge.rotation.x = -0.25;
  head.add(noseBridge);

  for (const s of [-1, 1]) {
    const cheekGeo = createAngularPlateGeo(
      [
        [0, 0.06 * hScale],
        [s * 0.11 * hScale, 0.03 * hScale],
        [s * 0.09 * hScale, -0.075 * hScale],
        [s * 0.01 * hScale, -0.05 * hScale],
      ],
      0.055 * hScale,
      0.01 * hScale,
    );
    const cheek = new THREE.Mesh(cheekGeo, bonePlateMat);
    cheek.position.set(s * 0.068 * hScale, 0.065 * hScale, 0.128 * hScale);
    cheek.rotation.y = s * -0.42;
    head.add(cheek);
  }

  // Articulated wide angular jaw + pointed chin + 10 individually modeled razor teeth
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.03 * hScale, 0.045 * hScale);
  head.add(jaw);

  const lowerJawGeo = createAngularPlateGeo(
    [
      [-0.105 * hScale, 0.035 * hScale],
      [0.105 * hScale, 0.035 * hScale],
      [0.075 * hScale, -0.055 * hScale],
      [0, -0.095 * hScale],
      [-0.075 * hScale, -0.055 * hScale],
    ],
    0.11 * hScale,
    0.01 * hScale,
  );
  const lowerJawMesh = new THREE.Mesh(lowerJawGeo, bonePlateMat);
  lowerJawMesh.position.set(0, -0.032 * hScale, 0.088 * hScale);
  jaw.add(lowerJawMesh);

  const toothMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.12 });
  for (let t = -2; t <= 2; t++) {
    const fangH = (Math.abs(t) === 1 ? 0.048 : 0.036) * hScale;
    const upperTooth = createFacetedSpike(0.018 * hScale, fangH, 0.016 * hScale, toothMat);
    upperTooth.rotation.x = Math.PI;
    upperTooth.position.set(t * 0.026 * hScale, 0.045 * hScale, 0.165 * hScale - Math.abs(t) * 0.008 * hScale);
    head.add(upperTooth);

    const lowerTooth = createFacetedSpike(0.016 * hScale, fangH * 0.88, 0.015 * hScale, toothMat);
    lowerTooth.position.set(t * 0.024 * hScale, -0.004 * hScale, 0.122 * hScale - Math.abs(t) * 0.007 * hScale);
    jaw.add(lowerTooth);
  }

  // Glowing golden-orange eyes with violet energy outer rims (matching concept art!)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#ff8c00',
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });
  bodyEmissiveMats.push(eyeMat);
  const eyeMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    // Violet outer energy rim
    const rim = createFacetedSpike(0.068 * hScale, 0.034 * hScale, 0.022 * hScale, violetEnergyMat);
    rim.position.set(s * 0.062 * hScale, 0.116 * hScale, 0.156 * hScale);
    rim.rotation.z = s * -0.26;
    head.add(rim);

    // Sharp glowing golden eye diamond
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.025 * hScale, 0), eyeMat);
    eye.scale.set(1.55, 0.56, 0.65);
    eye.position.set(s * 0.058 * hScale, 0.116 * hScale, 0.165 * hScale);
    eye.rotation.z = s * -0.26;
    head.add(eye);
    eyeMeshes.push(eye);
  }

  // Overlapping triangular cranial crest spikes
  const centerCrest = createFacetedSpike(0.1 * hScale, 0.34 * hScale, 0.08 * hScale, bonePlateMat);
  centerCrest.position.set(0, 0.21 * hScale, 0.04 * hScale);
  centerCrest.rotation.x = -0.22;
  head.add(centerCrest);

  // 6 IRREGULAR GROOVED OBSIDIAN-MAGMA HORNS
  // Pair 1: 2 towering upper outward-curved obsidian-magma horns
  // Pair 2: 2 lateral horns sweeping back fiercely
  // Pair 3: 2 smaller sharp horns near jaw/temples
  for (const s of [-1, 1]) {
    const hUpper = createGroovedHorn(0.042 * hScale, 0.54 * hScale, s * 0.26 * hScale, -0.1 * hScale, obsidianHornMat, 10);
    hUpper.position.set(s * 0.072 * hScale, 0.21 * hScale, 0.02 * hScale);
    head.add(hUpper);

    const hLateral = createGroovedHorn(0.032 * hScale, 0.44 * hScale, s * 0.36 * hScale, -0.22 * hScale, obsidianHornMat, 9);
    hLateral.position.set(s * 0.11 * hScale, 0.16 * hScale, -0.02 * hScale);
    hLateral.rotation.z = s * -0.32;
    head.add(hLateral);

    const hJaw = createGroovedHorn(0.02 * hScale, 0.24 * hScale, s * 0.22 * hScale, -0.08 * hScale, obsidianHornMat, 6);
    hJaw.position.set(s * 0.125 * hScale, 0.055 * hScale, 0.01 * hScale);
    hJaw.rotation.z = s * -0.78;
    head.add(hJaw);
  }

  // Spiked violet-white demonic mane flaring behind head & neck (matching concept art!)
  const maneSpikes: THREE.Mesh[] = [];
  for (let m = 0; m < 12; m++) {
    const side = m < 6 ? -1 : 1;
    const tier = m % 6;
    const len = (0.34 + (tier < 3 ? tier * 0.09 : (5 - tier) * 0.08)) * hScale;
    const spike = createFacetedSpike(0.095 * hScale, len, 0.05 * hScale, maneMat, side * 0.06 * hScale);
    spike.position.set(
      side * (0.09 + tier * 0.028) * hScale,
      (0.24 - tier * 0.065) * hScale,
      (-0.08 - (tier % 2) * 0.04) * hScale,
    );
    spike.rotation.set(-0.35 - tier * 0.06, side * 0.35, side * (-0.82 - tier * 0.16));
    head.add(spike);
    maneSpikes.push(spike);
  }

  // ============================================================================
  // RIGHT ARM — EARTH & FIRE (OBSIDIAN-MAGMA PLATES, SHOULDER SPIKES, FOREARM BLADES)
  // ============================================================================
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.42 * hScale, 0.56 * hScale, 0);
  torso.add(rightShoulder);

  const rightArmorPlates: THREE.Object3D[] = [];
  // Towering sharp triangular white/obsidian shoulder blades projecting upward & outward
  for (let k = 0; k < 3; k++) {
    const spBlade = createFacetedSpike(
      (0.18 - k * 0.02) * hScale,
      (0.56 - k * 0.07) * hScale,
      0.09 * hScale,
      k === 1 ? bonePlateMat : rightMineralArmorMat,
      -0.08 * hScale,
    );
    spBlade.position.set((-0.05 - k * 0.06) * hScale, (0.08 - k * 0.04) * hScale, (0.06 - k * 0.07) * hScale);
    spBlade.rotation.set((k - 1) * 0.25, 0, 0.65 + k * 0.28);
    rightShoulder.add(spBlade);
    rightArmorPlates.push(spBlade);
  }

  // Angular obsidian-magma upper arm
  const rightUpperGeo = createAngularPlateGeo(
    [
      [-0.12 * hScale, 0.2 * hScale],
      [0.12 * hScale, 0.2 * hScale],
      [0.1 * hScale, -0.2 * hScale],
      [-0.1 * hScale, -0.2 * hScale],
    ],
    0.2 * hScale,
    0.02 * hScale,
  );
  const rightUpper = new THREE.Mesh(rightUpperGeo, rightMagmaMat);
  rightUpper.position.y = -0.2 * hScale;
  rightUpper.castShadow = true;
  rightShoulder.add(rightUpper);

  // Expanding mineral arm guard on upper arm
  const upperMineralGuard = createFacetedSpike(0.16 * hScale, 0.34 * hScale, 0.08 * hScale, rightMineralArmorMat);
  upperMineralGuard.position.set(-0.11 * hScale, -0.18 * hScale, 0.02 * hScale);
  upperMineralGuard.rotation.z = 0.25;
  rightShoulder.add(upperMineralGuard);
  rightArmorPlates.push(upperMineralGuard);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.4 * hScale, 0);
  rightShoulder.add(rightElbow);

  // Angular magma-veined forearm + razor mineral forearm blades
  const rightForearmGeo = createAngularPlateGeo(
    [
      [-0.115 * hScale, 0.19 * hScale],
      [0.115 * hScale, 0.19 * hScale],
      [0.09 * hScale, -0.19 * hScale],
      [-0.09 * hScale, -0.19 * hScale],
    ],
    0.19 * hScale,
    0.018 * hScale,
  );
  const rightForearm = new THREE.Mesh(rightForearmGeo, rightMagmaMat);
  rightForearm.position.y = -0.19 * hScale;
  rightForearm.castShadow = true;
  rightElbow.add(rightForearm);

  for (let b = 0; b < 2; b++) {
    const blade = createFacetedSpike(0.13 * hScale, (0.44 - b * 0.1) * hScale, 0.07 * hScale, b === 0 ? bonePlateMat : rightMineralArmorMat);
    blade.position.set(-0.115 * hScale, (-0.12 - b * 0.1) * hScale, (-0.04 + b * 0.06) * hScale);
    blade.rotation.set(-0.2, 0, 0.36 + b * 0.16);
    rightElbow.add(blade);
    rightArmorPlates.push(blade);
  }

  const rightClawMat = new THREE.MeshStandardMaterial({
    color: '#1c1210',
    emissive: '#ff5500',
    emissiveIntensity: 1.65,
    roughness: 0.25,
    metalness: 0.4,
  });
  bodyEmissiveMats.push(rightClawMat);
  const rightHandBuilt = createArticulatedClawHand(hScale * 1.15, rightMagmaMat, bonePlateMat, rightClawMat, false);
  rightHandBuilt.group.position.set(0, -0.4 * hScale, 0);
  rightElbow.add(rightHandBuilt.group);

  // ============================================================================
  // LEFT ARM — PLANT & LIGHTNING (TWISTED ROOTS, CRIMSON DEMON FLOWER, VIOLET CRYSTALS & ARCS)
  // ============================================================================
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.42 * hScale, 0.56 * hScale, 0);
  torso.add(leftShoulder);

  const leftRootNodes: THREE.Object3D[] = [];
  // Asymmetric bone + dark root pauldron spikes
  for (let k = 0; k < 2; k++) {
    const sp = createFacetedSpike(0.16 * hScale, (0.48 - k * 0.08) * hScale, 0.08 * hScale, k === 0 ? bonePlateMat : leftRootMat, 0.06 * hScale);
    sp.position.set((0.06 + k * 0.06) * hScale, (0.08 - k * 0.05) * hScale, -0.04 * hScale);
    sp.rotation.z = -0.7 - k * 0.3;
    leftShoulder.add(sp);
  }

  // Angular dark twisted-root upper arm
  const leftUpper = new THREE.Mesh(rightUpperGeo.clone(), leftRootMat);
  leftUpper.position.y = -0.2 * hScale;
  leftUpper.castShadow = true;
  leftShoulder.add(leftUpper);

  // Spiraling organic vines & green thorns wrapping upper arm
  const vineLeafMat = new THREE.MeshStandardMaterial({
    color: '#22c55e',
    emissive: '#15803d',
    emissiveIntensity: 0.55,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  for (let v = 0; v < 4; v++) {
    const a = v * 1.55;
    const rootStrand = createGroovedHorn(0.03 * hScale, 0.32 * hScale, Math.cos(a) * 0.1 * hScale, Math.sin(a) * 0.1 * hScale, leftRootMat, 5);
    rootStrand.position.set(Math.cos(a) * 0.09 * hScale, -0.05 - v * 0.08 * hScale, Math.sin(a) * 0.09 * hScale);
    rootStrand.rotation.x = Math.PI;
    leftShoulder.add(rootStrand);
    leftRootNodes.push(rootStrand);

    const leaf = createFacetedSpike(0.08 * hScale, 0.18 * hScale, 0.02 * hScale, vineLeafMat);
    leaf.position.set(0.11 * hScale, (-0.12 - v * 0.07) * hScale, (v % 2 === 0 ? 0.08 : -0.06) * hScale);
    leaf.rotation.z = -1.1;
    leftShoulder.add(leaf);
    leftRootNodes.push(leaf);
  }

  // ICONIC ANGULAR CRIMSON DEMON FLOWER integrated on Nexus's left shoulder/upper arm (concept art!)
  const crimsonFlower = createAngularCrimsonFlower(hScale * 0.92);
  crimsonFlower.group.position.set(0.11 * hScale, -0.22 * hScale, 0.11 * hScale);
  crimsonFlower.group.rotation.set(0.75, 0.3, -0.55);
  leftShoulder.add(crimsonFlower.group);
  leftRootNodes.push(crimsonFlower.group);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.4 * hScale, 0);
  leftShoulder.add(leftElbow);

  const leftForearm = new THREE.Mesh(rightForearmGeo.clone(), leftRootMat);
  leftForearm.position.y = -0.19 * hScale;
  leftForearm.castShadow = true;
  leftElbow.add(leftForearm);

  // Violet lightning crystal clusters & vegetable thorns protruding from left forearm
  for (let c = 0; c < 3; c++) {
    const crystal = createFacetedSpike(0.06 * hScale, (0.24 - c * 0.03) * hScale, 0.055 * hScale, leftCrystalMat);
    crystal.position.set(0.105 * hScale, (-0.08 - c * 0.1) * hScale, (0.05 - c * 0.04) * hScale);
    crystal.rotation.set(0.15, 0, -0.68 - c * 0.12);
    leftElbow.add(crystal);
  }

  // Branching 3D violet lightning arcs along Nexus's left arm
  const leftLightningArcs: THREE.Line[] = [];
  const arcLineMat = new THREE.LineBasicMaterial({ color: '#e9d5ff' });
  for (let a = 0; a < 3; a++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 7; k++) {
      pts.push(new THREE.Vector3(0.1 * hScale, (-k * 0.065) * hScale, 0.08 * hScale));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), arcLineMat);
    leftElbow.add(line);
    leftLightningArcs.push(line);
  }

  const leftClawMat = new THREE.MeshStandardMaterial({
    color: '#0f1f14',
    emissive: '#4ade80',
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.35,
  });
  bodyEmissiveMats.push(leftClawMat);
  const leftHandBuilt = createArticulatedClawHand(hScale * 1.15, leftRootMat, leftCrystalMat, leftClawMat, true);
  leftHandBuilt.group.position.set(0, -0.4 * hScale, 0);
  leftElbow.add(leftHandBuilt.group);

  // ============================================================================
  // LEGS — WATER & AIR (AQUATIC CRYSTAL CALVES, ANGULAR BONE GREAVES, AERO FINS & CLAWED FEET)
  // ============================================================================
  const legWaterMats: THREE.MeshStandardMaterial[] = [aquaticScaleMat, aquaticGlowMat];
  const legWindRibbons: THREE.Mesh[] = [];
  const windRibbonMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const buildReworkLeg = (isLeft: boolean) => {
    const s = isLeft ? 1 : -1;
    const hip = new THREE.Group();
    hip.position.set(s * 0.2 * hScale, -0.06 * hScale, 0);
    pelvis.add(hip);

    // Muscular dark-scaled angular thigh core + overlapping white bone thigh blades
    const thighGeo = createAngularPlateGeo(
      [
        [-0.14 * hScale, 0.24 * hScale],
        [0.14 * hScale, 0.24 * hScale],
        [0.105 * hScale, -0.24 * hScale],
        [-0.105 * hScale, -0.24 * hScale],
      ],
      0.22 * hScale,
      0.02 * hScale,
    );
    const thigh = new THREE.Mesh(thighGeo, darkUnderMat);
    thigh.position.y = -0.24 * hScale;
    thigh.castShadow = true;
    hip.add(thigh);

    const thighArmor = createFacetedSpike(0.22 * hScale, 0.44 * hScale, 0.1 * hScale, bonePlateMat, s * 0.05 * hScale);
    thighArmor.position.set(s * 0.08 * hScale, -0.18 * hScale, 0.1 * hScale);
    thighArmor.rotation.x = Math.PI - 0.08;
    hip.add(thighArmor);

    const knee = new THREE.Group();
    knee.position.set(0, -0.48 * hScale, 0);
    hip.add(knee);

    // Triangular sharp bone kneepad
    const kneeGuard = createFacetedSpike(0.18 * hScale, 0.28 * hScale, 0.11 * hScale, bonePlateMat);
    kneeGuard.position.set(0, 0.02 * hScale, 0.125 * hScale);
    kneeGuard.rotation.x = 0.28;
    knee.add(kneeGuard);

    // Wet aquatic crystal-scale calf core (glowing cyan-blue like concept art!)
    const calfGeo = createAngularPlateGeo(
      [
        [-0.11 * hScale, 0.24 * hScale],
        [0.11 * hScale, 0.24 * hScale],
        [0.085 * hScale, -0.24 * hScale],
        [-0.085 * hScale, -0.24 * hScale],
      ],
      0.2 * hScale,
      0.018 * hScale,
    );
    const calf = new THREE.Mesh(calfGeo, isLeft ? aquaticScaleMat : aquaticGlowMat);
    calf.position.y = -0.24 * hScale;
    calf.castShadow = true;
    knee.add(calf);

    // Sharp white layered shin greaves with lateral aerodynamic fins
    const shinPlate = createFacetedSpike(0.2 * hScale, 0.48 * hScale, 0.11 * hScale, bonePlateMat);
    shinPlate.position.set(0, -0.44 * hScale, 0.095 * hScale);
    knee.add(shinPlate);

    for (let f = 0; f < 2; f++) {
      const aeroFin = createFacetedSpike(0.14 * hScale, (0.42 - f * 0.08) * hScale, 0.05 * hScale, bonePlateMat, s * 0.07 * hScale);
      aeroFin.position.set(s * 0.115 * hScale, (-0.06 - f * 0.14) * hScale, -0.04 * hScale);
      aeroFin.rotation.set(-0.35, 0, Math.PI + s * 0.35);
      knee.add(aeroFin);
    }

    // Dynamic translucent wind ribbon wrapping each shin (intensifies during fast Air movement)
    const windRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.19 * hScale, 0.018 * hScale, 4, 16, Math.PI * 1.4), windRibbonMat);
    windRibbon.position.set(0, -0.24 * hScale, 0);
    windRibbon.rotation.x = Math.PI * 0.38;
    knee.add(windRibbon);
    legWindRibbons.push(windRibbon);

    // Jagged multi-clawed armored demonic foot (grounded at y = 0)
    const foot = new THREE.Group();
    foot.position.set(0, -0.46 * hScale, 0.04 * hScale);
    const footMain = createFacetedSpike(0.22 * hScale, 0.34 * hScale, 0.13 * hScale, bonePlateMat);
    footMain.rotation.x = Math.PI * 0.5;
    footMain.position.set(0, 0.06 * hScale, -0.06 * hScale);
    foot.add(footMain);

    for (let toe = -1; toe <= 1; toe++) {
      const toeClaw = createFacetedSpike(0.055 * hScale, 0.19 * hScale, 0.055 * hScale, darkUnderMat);
      toeClaw.rotation.x = Math.PI * 0.52;
      toeClaw.position.set(toe * 0.07 * hScale, 0.035 * hScale, 0.14 * hScale);
      foot.add(toeClaw);
    }
    knee.add(foot);

    return { hip, knee, foot };
  };

  const leftLeg = buildReworkLeg(true);
  const rightLeg = buildReworkLeg(false);

  // ============================================================================
  // GROUND AURA RING, CONVERGENCE SHIELD & CONTACT SHADOW
  // ============================================================================
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62 * hScale, 1.02 * hScale, 6), // Hexagonal demonic aura!
    new THREE.MeshBasicMaterial({
      color: powerColorHex || '#a855f7',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.25 * hScale, 1),
    new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shieldDome.visible = false;
  root.add(shieldDome);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95 * hScale, 1.95 * hScale),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const nexusRework: NexusReworkState = {
    activeElement: 'convergence',
    armorOpenAmount: 0,
    armorCrackFlash: 0,
    earthExpand: 0,
    fireFlare: 0,
    plantExpand: 0,
    lightningSurge: 0,
    waterSheen: 0,
    airFlow: 0,
    coreLayers,
    coreCenterMat,
    chestPlatesLeft,
    chestPlatesRight,
    rightArmorPlates,
    rightMagmaMat,
    leftRootNodes,
    leftCrystalMat,
    leftLightningArcs,
    legWaterMats,
    legWindRibbons,
    rightFingers: rightHandBuilt.fingers,
    leftFingers: leftHandBuilt.fingers,
    manifestationGroups: nexusSpheres,
    manifestationEmissives,
    tassetShards,
    maneSpikes,
    hornEmissiveMat: obsidianHornMat,
  };

  const primordialRig: PrimordialDemonRigHandle = {
    demonId: 'nexus',
    jaw,
    eyeMeshes,
    orbitNodes: [],
    auraMeshes: coreLayers.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh),
    flameMeshes: [],
    electricArcs: leftLightningArcs,
    sylvarPetals: crimsonFlower.petals,
    nexusSpheres,
    flowerOpenTarget: 0.25,
    flowerOpenCurrent: 0.25,
    bodyEmissiveMats,
    nexusRework,
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    texturesToDispose.forEach((t) => t.dispose());
  };

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftShoulder,
    leftElbow,
    leftHand: leftHandBuilt.group,
    rightShoulder,
    rightElbow,
    rightHand: rightHandBuilt.group,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    auraRing,
    shieldDome,
    contactShadow,
    primordialRig,
    bodyMaterials,
    basePelvisY,
    height: meta.heightMeters,
    stance: 'poised',
    texturesToDispose,
    dispose,
  };
}

// ============================================================================
// PER-FRAME PROCEDURAL ANIMATION FOR REWORKED NEXUS
// ============================================================================

export function animateNexusReworkRig(
  handle: PrimordialDemonRigHandle,
  clip: AnimClip,
  elapsed: number,
  dt: number,
): void {
  const nx = handle.nexusRework;
  if (!nx) return;

  const isAttack =
    clip === 'cast' ||
    clip === 'heavy' ||
    clip === 'charge' ||
    clip === 'punch' ||
    clip === 'kick' ||
    clip === 'titan_roar';
  const isFastMove = clip === 'run' || clip === 'dodge' || clip === 'jump';
  const isHit = clip === 'hit' || clip === 'knockdown';

  // Smoothly decay transient combat elemental flares
  const damp = Math.min(1, dt * 4.5);
  nx.armorCrackFlash = Math.max(0, nx.armorCrackFlash - dt * 2.2);
  nx.earthExpand = Math.max(0, nx.earthExpand - dt * 0.85);
  nx.fireFlare = Math.max(0, nx.fireFlare - dt * 0.85);
  nx.plantExpand = Math.max(0, nx.plantExpand - dt * 0.85);
  nx.lightningSurge = Math.max(0, nx.lightningSurge - dt * 0.85);
  nx.waterSheen = Math.max(0, nx.waterSheen - dt * 0.85);
  nx.airFlow = Math.max(isFastMove ? 0.85 : 0, nx.airFlow - dt * 1.1);

  // Cold, superior jaw control (subtle breath — does NOT constantly scream unless roaring/heavy hit!)
  const targetJaw =
    clip === 'titan_roar'
      ? 0.34 + Math.sin(elapsed * 14) * 0.06
      : isHit
        ? 0.22
        : isAttack
          ? 0.11 + Math.sin(elapsed * 8) * 0.03
          : 0.02 + Math.max(0, Math.sin(elapsed * 1.9)) * 0.025;
  handle.jaw.rotation.x += (targetJaw - handle.jaw.rotation.x) * Math.min(1, dt * 9);

  // Articulated 5-finger curling (confident open claws on idle; clenched fist/casting curl on attack)
  const rightCurl = isAttack ? 0.65 : 0.16 + Math.sin(elapsed * 2.1) * 0.06;
  const leftCurl = isAttack ? 0.55 : 0.18 + Math.cos(elapsed * 2.0) * 0.06;
  for (let i = 0; i < nx.rightFingers.length; i++) {
    nx.rightFingers[i].rotation.x += (rightCurl - nx.rightFingers[i].rotation.x) * damp;
  }
  for (let i = 0; i < nx.leftFingers.length; i++) {
    nx.leftFingers[i].rotation.x += (leftCurl - nx.leftFingers[i].rotation.x) * damp;
  }

  // 6-Layered Hexagonal Chest Core rotation & active-element color shift (Domínio da Natureza!)
  const pal = NEXUS_ELEMENT_PALETTE[nx.activeElement];
  _tmpColor.set(pal.emissive);
  nx.coreCenterMat.emissive.lerp(_tmpColor, Math.min(1, dt * 6));
  nx.coreCenterMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 5.2) * 0.55 + (isAttack ? 1.1 : 0) + nx.armorOpenAmount * 1.8;

  for (let i = 0; i < nx.coreLayers.length; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const speed = (0.75 + i * 0.42) * (isAttack ? 2.6 : 1.0) * (1 + nx.armorOpenAmount * 2.2);
    nx.coreLayers[i].rotation.z += dt * speed * dir;
  }

  // Chest armor plates partially open during U2 / high convergence energy
  for (const p of nx.chestPlatesLeft) {
    const base = 0.21 * (4.2 / 1.85);
    p.position.x = base + nx.armorOpenAmount * 0.22;
    p.rotation.y = -nx.armorOpenAmount * 0.34;
  }
  for (const p of nx.chestPlatesRight) {
    const base = -0.21 * (4.2 / 1.85);
    p.position.x = base - nx.armorOpenAmount * 0.22;
    p.rotation.y = nx.armorOpenAmount * 0.34;
  }

  // Right arm mineral expansion (Earth) & magma fissure pulse (Fire)
  const mineralScale = 1 + nx.earthExpand * 0.36;
  for (const pl of nx.rightArmorPlates) {
    pl.scale.setScalar(mineralScale);
  }
  nx.rightMagmaMat.emissiveIntensity =
    1.35 + Math.sin(elapsed * 6.5) * 0.3 + nx.fireFlare * 2.2 + nx.armorCrackFlash * 1.4;

  // Left arm root/flower expansion (Plant) & violet crystal/arc surge (Lightning)
  const rootScale = 1 + nx.plantExpand * 0.34;
  for (const rn of nx.leftRootNodes) {
    rn.scale.setScalar(rootScale);
  }
  nx.leftCrystalMat.emissiveIntensity = 1.6 + Math.sin(elapsed * 8.0) * 0.35 + nx.lightningSurge * 2.4;

  // Crimson shoulder flower subtle breathing / blooming during Plant attacks
  const desiredFlower = Math.max(handle.flowerOpenTarget, nx.plantExpand * 0.95, isAttack ? 0.55 : 0.22);
  handle.flowerOpenCurrent += (desiredFlower - handle.flowerOpenCurrent) * Math.min(1, dt * 4.5);
  for (let i = 0; i < handle.sylvarPetals.length; i++) {
    const petalMesh = handle.sylvarPetals[i].children[0];
    if (petalMesh) {
      petalMesh.rotation.x = THREE.MathUtils.lerp(-0.22, -1.05, handle.flowerOpenCurrent);
    }
  }

  // Crackling 3D branching lightning arcs along left forearm
  const hScale = 4.2 / 1.85;
  const arcAmp = (0.045 + nx.lightningSurge * 0.14 + (isAttack ? 0.04 : 0)) * hScale;
  for (let i = 0; i < nx.leftLightningArcs.length; i++) {
    const line = nx.leftLightningArcs[i];
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const u = k / (pos.count - 1);
      const jitterX = Math.sin(elapsed * 52 + k * 9 + i * 17) * arcAmp;
      const jitterZ = Math.cos(elapsed * 48 + k * 11 + i * 13) * arcAmp;
      pos.setXYZ(k, (0.09 + Math.cos(i * 2.1 + u * 4) * 0.045) * hScale + jitterX, -u * 0.42 * hScale, Math.sin(i * 2.1 + u * 4) * 0.09 * hScale + jitterZ);
    }
    pos.needsUpdate = true;
  }

  // Legs aquatic sheen (Water) & wind ribbons (Air)
  nx.legWaterMats[1].emissiveIntensity = 1.7 + Math.sin(elapsed * 4.4) * 0.3 + nx.waterSheen * 1.8;
  for (let i = 0; i < nx.legWindRibbons.length; i++) {
    const wr = nx.legWindRibbons[i];
    wr.rotation.z += dt * (2.5 + nx.airFlow * 10);
    (wr.material as THREE.MeshBasicMaterial).opacity = 0.18 + nx.airFlow * 0.65;
  }

  // Flowing violet energy tasset shards & subtle mane pulse
  for (let i = 0; i < nx.tassetShards.length; i++) {
    nx.tassetShards[i].rotation.x = Math.PI - 0.08 + Math.sin(elapsed * 3.4 + i * 0.9) * 0.12;
  }
  nx.hornEmissiveMat.emissiveIntensity = 1.05 + nx.armorOpenAmount * 1.6 + nx.fireFlare * 0.9;

  // 6 SCULPTED ELEMENTAL MANIFESTATIONS IN SOVEREIGN HALO BEHIND SHOULDERS
  // Concept art arc: Fire (UL), Water (ML), Earth (LL), Air (UR), Lightning (MR), Plant (LR)
  const haloSlots: [number, number, number][] = [
    [-1.42, 0.42, -0.58], // 0: Earth (lower-left)
    [-1.08, 1.38, -0.54], // 1: Fire (upper-left)
    [1.08, 1.38, -0.54],  // 2: Air (upper-right)
    [-1.56, 0.92, -0.56], // 3: Water (mid-left)
    [1.56, 0.92, -0.56],  // 4: Lightning (mid-right)
    [1.42, 0.42, -0.58],  // 5: Plant (lower-right)
  ];
  const activeIdx = pal.index;
  for (let i = 0; i < nx.manifestationGroups.length; i++) {
    const mg = nx.manifestationGroups[i];
    const slot = haloSlots[i] || [0, 1, -0.5];
    const isDom = activeIdx === i || activeIdx === 6;
    const hover = Math.sin(elapsed * (2.1 + i * 0.25) + i * 1.1) * 0.14;
    const sway = Math.cos(elapsed * 1.4 + i) * 0.08;
    const zPull = isDom && activeIdx !== 6 ? 0.32 : 0;

    mg.position.set(
      slot[0] * hScale * 0.56 + sway,
      slot[1] * hScale * 0.68 + hover,
      slot[2] * hScale * 0.58 + zPull,
    );
    const targetScale = isDom && activeIdx !== 6 ? 1.32 : activeIdx === 6 ? 1.12 : 0.96;
    mg.scale.setScalar(mg.scale.x + (targetScale - mg.scale.x) * damp);
    mg.rotation.y += dt * (isDom ? 2.8 : 1.15);
    mg.rotation.x += dt * (isDom ? 1.4 : 0.55);

    if (nx.manifestationEmissives[i]) {
      nx.manifestationEmissives[i].emissiveIntensity = isDom ? 2.45 : 1.25;
    }
  }
}

// ============================================================================
// TRUE 3D COMBAT SUMMONS FOR NEXUS NORMAL MOVES (ZERO PRIMITIVE LINES!)
// 1. Serpente das Profundezas (Water Move #11)
// 2. Dragão Elétrico Primordial (Lightning Move #15)
// ============================================================================

/**
 * Builds a true 3D Abyssal Sea Serpent for Nexus's Water move "Serpente das Profundezas":
 * sculpted reptilian head, articulated jaw with fangs, glowing eyes, translucent scales & fins.
 */
export function buildNexusAbyssSerpent3D(scale = 1.0): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#0369a1',
    emissive: '#0284c7',
    emissiveIntensity: 1.15,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.9,
    flatShading: true,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#38bdf8',
    emissiveIntensity: 1.8,
    transparent: true,
    opacity: 0.78,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const fangMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });

  // Reptilian sculpted head facing +Z
  const head = new THREE.Group();
  head.position.z = 0.55 * scale;
  const snout = new THREE.Mesh(
    createAngularPlateGeo(
      [
        [-0.3 * scale, 0.16 * scale],
        [0.3 * scale, 0.16 * scale],
        [0.2 * scale, -0.1 * scale],
        [-0.2 * scale, -0.1 * scale],
      ],
      0.85 * scale,
      0.03 * scale,
    ),
    bodyMat,
  );
  head.add(snout);

  const lowerJaw = new THREE.Mesh(
    createAngularPlateGeo(
      [
        [-0.24 * scale, 0.08 * scale],
        [0.24 * scale, 0.08 * scale],
        [0.14 * scale, -0.07 * scale],
        [-0.14 * scale, -0.07 * scale],
      ],
      0.72 * scale,
      0.02 * scale,
    ),
    bodyMat,
  );
  lowerJaw.position.set(0, -0.15 * scale, -0.04 * scale);
  lowerJaw.rotation.x = 0.28;
  head.add(lowerJaw);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 * scale, 0), eyeMat);
    eye.position.set(s * 0.24 * scale, 0.08 * scale, 0.12 * scale);
    head.add(eye);

    const cheekFin = createFacetedSpike(0.18 * scale, 0.55 * scale, 0.04 * scale, finMat);
    cheekFin.position.set(s * 0.28 * scale, 0.04 * scale, -0.18 * scale);
    cheekFin.rotation.set(-Math.PI * 0.48, 0, s * -0.55);
    head.add(cheekFin);

    for (let f = 0; f < 3; f++) {
      const fang = createFacetedSpike(0.045 * scale, 0.14 * scale, 0.04 * scale, fangMat);
      fang.rotation.x = Math.PI;
      fang.position.set(s * 0.17 * scale, -0.08 * scale, (0.28 - f * 0.18) * scale);
      head.add(fang);
    }
  }
  group.add(head);

  // 10 sinuous scaled body segments trailing behind -Z with dorsal fins
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const r = (1 - u * 0.65) * 0.34 * scale;
    const seg = new THREE.Group();
    seg.position.set(Math.sin(i * 0.72) * 0.22 * scale, Math.cos(i * 0.55) * 0.08 * scale, -i * 0.44 * scale);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(r, 1), bodyMat);
    core.scale.set(0.92, 0.98, 1.55);
    seg.add(core);

    const dorsal = createFacetedSpike(r * 0.55, r * 1.75, r * 0.18, finMat);
    dorsal.position.set(0, r * 0.88, 0);
    dorsal.rotation.x = -0.55;
    seg.add(dorsal);

    group.add(seg);
  }

  return group;
}

/**
 * Builds a true 3D Oriental Plasma Dragon for Nexus's Lightning move "Dragão Elétrico Primordial":
 * horned dragon head, articulated jaw, glowing eyes, whiskers, 4 clawed eastern limbs, scales & crackling dorsal crest.
 */
export function buildNexusPrimordialPlasmaDragon3D(scale = 1.0): THREE.Group {
  const group = new THREE.Group();
  const dragonMat = new THREE.MeshStandardMaterial({
    color: '#7c3aed',
    emissive: '#a855f7',
    emissiveIntensity: 1.75,
    roughness: 0.16,
    metalness: 0.42,
    flatShading: true,
  });
  const whiteArcMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e9d5ff',
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });

  // Oriental Dragon Head facing +Z
  const head = new THREE.Group();
  head.position.z = 0.65 * scale;
  const skull = new THREE.Mesh(
    createAngularPlateGeo(
      [
        [-0.32 * scale, 0.18 * scale],
        [0.32 * scale, 0.18 * scale],
        [0.24 * scale, -0.1 * scale],
        [-0.24 * scale, -0.1 * scale],
      ],
      0.92 * scale,
      0.03 * scale,
    ),
    dragonMat,
  );
  head.add(skull);

  const jaw = new THREE.Mesh(
    createAngularPlateGeo(
      [
        [-0.24 * scale, 0.07 * scale],
        [0.24 * scale, 0.07 * scale],
        [0.15 * scale, -0.07 * scale],
        [-0.15 * scale, -0.07 * scale],
      ],
      0.78 * scale,
      0.02 * scale,
    ),
    dragonMat,
  );
  jaw.position.set(0, -0.18 * scale, -0.05 * scale);
  jaw.rotation.x = 0.34;
  head.add(jaw);

  for (const s of [-1, 1]) {
    // Branched lightning horns
    const horn = createGroovedHorn(0.065 * scale, 0.92 * scale, s * 0.32 * scale, -0.58 * scale, whiteArcMat, 6);
    horn.position.set(s * 0.18 * scale, 0.16 * scale, -0.08 * scale);
    head.add(horn);

    // Glowing pure-white dragon eyes
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.075 * scale, 0), whiteArcMat);
    eye.position.set(s * 0.26 * scale, 0.09 * scale, 0.18 * scale);
    head.add(eye);

    // Electric whiskers
    const whisker = createGroovedHorn(0.024 * scale, 0.95 * scale, s * 0.45 * scale, -0.4 * scale, whiteArcMat, 5);
    whisker.position.set(s * 0.22 * scale, -0.02 * scale, 0.38 * scale);
    whisker.rotation.z = s * -1.35;
    head.add(whisker);
  }
  group.add(head);

  // 12 serpentine dragon segments + 4 clawed oriental legs (at segments 2 and 7)
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const r = (1 - u * 0.62) * 0.36 * scale;
    const seg = new THREE.Group();
    seg.position.set(Math.sin(i * 0.68) * 0.28 * scale, Math.cos(i * 0.58) * 0.14 * scale, -i * 0.46 * scale);

    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), dragonMat);
    body.scale.set(0.95, 0.95, 1.5);
    seg.add(body);

    const spine = createFacetedSpike(r * 0.48, r * 1.9, r * 0.22, whiteArcMat);
    spine.position.set(0, r * 0.95, 0);
    spine.rotation.x = -0.48;
    seg.add(spine);

    if (i === 2 || i === 7) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * r * 0.85, -r * 0.35, 0);
        const limb = createFacetedSpike(0.14 * scale, 0.62 * scale, 0.12 * scale, dragonMat);
        limb.rotation.set(0.35, 0, Math.PI + s * 0.35);
        leg.add(limb);
        for (let c = -1; c <= 1; c++) {
          const claw = createFacetedSpike(0.045 * scale, 0.22 * scale, 0.045 * scale, whiteArcMat);
          claw.position.set(s * 0.22 * scale + c * 0.08 * scale, -0.58 * scale, 0.18 * scale);
          claw.rotation.x = Math.PI * 0.62;
          leg.add(claw);
        }
        seg.add(leg);
      }
    }

    group.add(seg);
  }

  return group;
}

// ============================================================================
// 80-METER MULTI-STRUCTURED ELEMENTAL SPEAR (NEXUS U2 — GÊNESE DA EXTINÇÃO)
// ============================================================================

export interface PrimordialSpear80mHandle {
  group: THREE.Group;
  windRings: THREE.Mesh[];
  waterRibbons: THREE.Mesh[];
  lightningLines: THREE.Line[];
  coreRings: THREE.Mesh[];
  magmaMat: THREE.MeshStandardMaterial;
  crystalTipMat: THREE.MeshStandardMaterial;
  update: (t: number, intensity?: number) => void;
  dispose: () => void;
}

/**
 * Builds the colossal 80-meter multi-structured animated Elemental Spear for Nexus U2 (Gênese da Extinção):
 * Obsidian mineral core shaft, multifaceted crystal spearhead, incandescent magma fissures,
 * intertwined roots & crimson blossoms, spiraling water currents, atmospheric wind vortices,
 * violet lightning arcs, and a blazing golden convergence core.
 * Oriented along +Y from y = -40 (pommel) to y = +40 (razor spear tip).
 */
export function buildNexusPrimordialSpear80m(quality: GraphicsQualityPreset): PrimordialSpear80mHandle {
  const group = new THREE.Group();
  const texSize = getTexResolution(quality);
  const magmaTex = createObsidianMagmaTextures(texSize);
  const rootTex = createDarkRootBarkTextures(texSize);

  const obsidianMat = new THREE.MeshStandardMaterial({
    map: magmaTex.map,
    emissiveMap: magmaTex.emissiveMap,
    bumpMap: magmaTex.bumpMap,
    bumpScale: 0.15,
    color: '#18141c',
    emissive: '#ff5500',
    emissiveIntensity: 1.6,
    roughness: 0.36,
    metalness: 0.58,
    flatShading: true,
  });

  const boneGuardMat = new THREE.MeshStandardMaterial({
    color: '#ece6f5',
    roughness: 0.38,
    metalness: 0.25,
    flatShading: true,
  });

  const crystalTipMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#c084fc',
    emissiveIntensity: 2.1,
    roughness: 0.1,
    metalness: 0.45,
    flatShading: true,
  });

  const rootMat = new THREE.MeshStandardMaterial({
    map: rootTex.map,
    color: '#1b2618',
    emissive: '#15803d',
    emissiveIntensity: 0.5,
    roughness: 0.78,
  });

  const windMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const waterMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 1.8,
    transparent: true,
    opacity: 0.78,
    roughness: 0.08,
  });

  const goldCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#f59e0b',
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });

  // 1. Obsidian hexagonal mineral shaft (56m main shaft from y=-38 to y=+18)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 56, 6), obsidianMat);
  shaft.position.y = -10;
  group.add(shaft);

  // Mineral armor collar rings along the 56m shaft
  for (let i = 0; i < 6; i++) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.55, 2.2, 6), boneGuardMat);
    collar.position.y = -32 + i * 9.2;
    group.add(collar);
  }

  // Pommel crystal counterweight at y=-39
  const pommel = createFacetedSpike(3.4, 9.5, 3.4, crystalTipMat);
  pommel.rotation.x = Math.PI;
  pommel.position.y = -36;
  group.add(pommel);

  // 2. Sculpted Golden Convergence Core Chamber + Winged Crossguard at y = +18
  const coreSphere = new THREE.Mesh(new THREE.OctahedronGeometry(3.4, 1), goldCoreMat);
  coreSphere.position.y = 18.5;
  group.add(coreSphere);

  const coreRings: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6 + r * 1.1, 0.28, 6, 12), r === 1 ? crystalTipMat : goldCoreMat);
    ring.position.y = 18.5;
    ring.rotation.set(r * 0.9, r * 1.1, 0);
    group.add(ring);
    coreRings.push(ring);
  }

  // Swept winged obsidian-bone crossguard blades
  for (const s of [-1, 1]) {
    const wing = createFacetedSpike(3.2, 13.5, 1.4, boneGuardMat, s * 2.4);
    wing.position.set(s * 2.4, 16.8, 0);
    wing.rotation.z = s * -0.58;
    group.add(wing);
  }

  // 3. Colossal 22-meter Multifaceted Elemental Crystal Spearhead (y = +19 to y = +41)
  const tipMain = createFacetedSpike(6.2, 22.5, 4.2, crystalTipMat);
  tipMain.position.y = 18.5;
  group.add(tipMain);

  for (const s of [-1, 1]) {
    const sideBlade = createFacetedSpike(2.6, 15.0, 1.8, obsidianMat, s * 1.2);
    sideBlade.position.set(s * 2.1, 19.5, 0);
    sideBlade.rotation.z = s * -0.14;
    group.add(sideBlade);
  }

  // 4. Intertwined Dark Primordial Roots spiraling up the lower 48m of the shaft
  for (let r = 0; r < 3; r++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      const ang = r * ((Math.PI * 2) / 3) + u * Math.PI * 5;
      const rad = 1.65 + Math.sin(u * Math.PI) * 0.8;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, -34 + u * 50, Math.sin(ang) * rad));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.34, 5, false), rootMat);
    group.add(rootMesh);
  }

  // 5. Spiraling Water Current Ribbons & Atmospheric Wind Vortices
  const waterRibbons: THREE.Mesh[] = [];
  for (let w = 0; w < 2; w++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 18; k++) {
      const u = k / 18;
      const ang = w * Math.PI + u * Math.PI * 6;
      const rad = 2.8 + (1 - u) * 1.2;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, -26 + u * 62, Math.sin(ang) * rad));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.38, 5, false), waterMat);
    group.add(ribbon);
    waterRibbons.push(ribbon);
  }

  const windRings: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const wr = new THREE.Mesh(new THREE.TorusGeometry(3.4 + (i % 3) * 1.4, 0.16, 4, 20, Math.PI * 1.5), windMat);
    wr.position.y = -22 + i * 11;
    wr.rotation.x = Math.PI / 2;
    group.add(wr);
    windRings.push(wr);
  }

  // 6. Crackling 3D Violet Lightning Arcs coiling from core to spear tip
  const lightningLines: THREE.Line[] = [];
  const lMat = new THREE.LineBasicMaterial({ color: '#e9d5ff' });
  for (let b = 0; b < 5; b++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 14; k++) {
      pts.push(new THREE.Vector3(0, -16 + k * 4.2, 0));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lMat);
    group.add(line);
    lightningLines.push(line);
  }

  const update = (t: number, intensity = 1.0) => {
    obsidianMat.emissiveIntensity = (1.35 + Math.sin(t * 7) * 0.4) * intensity;
    crystalTipMat.emissiveIntensity = (1.9 + Math.cos(t * 9) * 0.5) * intensity;
    for (let i = 0; i < coreRings.length; i++) {
      coreRings[i].rotation.z += 0.05 * (i % 2 === 0 ? 1 : -1) * intensity;
      coreRings[i].rotation.x += 0.035 * intensity;
    }
    for (let i = 0; i < windRings.length; i++) {
      windRings[i].rotation.z = t * (4.5 + i * 0.6) * (i % 2 === 0 ? 1 : -1);
    }
    for (let i = 0; i < waterRibbons.length; i++) {
      waterRibbons[i].rotation.y = t * (2.4 + i * 0.6);
    }
    for (let b = 0; b < lightningLines.length; b++) {
      const pos = lightningLines[b].geometry.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const u = k / (pos.count - 1);
        const ang = b * 1.25 + t * 8 + u * 10;
        const rad = (2.6 + Math.sin(t * 35 + k * 5 + b * 9) * 1.4) * (1 - u * 0.45);
        pos.setXYZ(k, Math.cos(ang) * rad, -16 + u * 56, Math.sin(ang) * rad);
      }
      pos.needsUpdate = true;
    }
  };

  const dispose = () => {
    group.traverse((o) => {
      if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else if (m) m.dispose();
    });
    magmaTex.map.dispose();
    magmaTex.emissiveMap.dispose();
    magmaTex.bumpMap.dispose();
    rootTex.map.dispose();
    rootTex.bumpMap.dispose();
  };

  return {
    group,
    windRings,
    waterRibbons,
    lightningLines,
    coreRings,
    magmaMat: obsidianMat,
    crystalTipMat,
    update,
    dispose,
  };
}
