import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../types/game';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import type { PrimordialDemonId } from './primordialDemonsData';
import { PRIMORDIAL_DEMONS_META } from './primordialDemonsData';
import {
  animateNexusReworkRig,
  buildNexusReworkRig,
  type NexusReworkState,
} from './nexusReworkRig';

export interface PrimordialDemonRigHandle {
  demonId: PrimordialDemonId;
  jaw: THREE.Group;
  eyeMeshes: THREE.Mesh[];
  orbitNodes: THREE.Object3D[];
  auraMeshes: THREE.Mesh[];
  flameMeshes: THREE.Mesh[];
  electricArcs: THREE.Line[];
  sylvarPetals: THREE.Group[];
  nexusSpheres: THREE.Group[];
  flowerOpenTarget: number;
  flowerOpenCurrent: number;
  bodyEmissiveMats: THREE.MeshStandardMaterial[];
  nexusRework?: NexusReworkState;
}

// ============================================================================
// PROCEDURAL PBR CANVAS TEXTURES FOR DEMON SKIN, ROCK, MAGMA, WOOD & SCALES
// ============================================================================

function createDemonSkinTexture(demonId: PrimordialDemonId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (demonId === 'gorath') {
    ctx.fillStyle = '#4e4139';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (i * 47) % 256;
      const y = (i * 89) % 256;
      const r = 4 + (i % 14);
      ctx.fillStyle = i % 3 === 0 ? '#68584d' : i % 3 === 1 ? '#362c26' : '#594b42';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#1f1916';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      let x = (i * 37) % 256;
      let y = (i * 53) % 256;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += ((i + s) % 2 === 0 ? 1 : -1) * 18;
        y += 14;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (demonId === 'ignar') {
    ctx.fillStyle = '#1a1517';
    ctx.fillRect(0, 0, 256, 256);
    // Obsidian grain + glowing lava veins
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#272023' : '#110d0f';
      ctx.fillRect((i * 53) % 256, (i * 71) % 256, 12, 8);
    }
    ctx.strokeStyle = '#ff5500';
    ctx.shadowColor = '#ff3300';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let x = (i * 43) % 256;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += Math.sin(i + s * 1.3) * 18;
        y += 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (demonId === 'zephyros') {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#dbeafe');
    g.addColorStop(0.5, '#94a3b8');
    g.addColorStop(1, '#334155');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 10);
      ctx.bezierCurveTo(85, i * 10 - 16, 170, i * 10 + 16, 256, i * 10);
      ctx.stroke();
    }
  } else if (demonId === 'thalass') {
    ctx.fillStyle = '#0f2c3c';
    ctx.fillRect(0, 0, 256, 256);
    // Wet abyssal fish/reptile scale mosaic
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 16; col++) {
        const sx = col * 16 + (row % 2) * 8;
        const sy = row * 16;
        ctx.fillStyle = (row + col) % 3 === 0 ? '#1c4d66' : '#123649';
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  } else if (demonId === 'raikron') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 256, 256);
    // Dark conductive tribal bands + violet electric filaments
    ctx.fillStyle = '#18181b';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(0, i * 32, 256, 10);
    }
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 26);
      ctx.lineTo(64, i * 26 + 10);
      ctx.lineTo(128, i * 26 - 8);
      ctx.lineTo(192, i * 26 + 12);
      ctx.lineTo(256, i * 26);
      ctx.stroke();
    }
  } else if (demonId === 'sylvar') {
    // Pale bone-white bark with iconic organic dark-black muscular stripes (Hanami reference!)
    ctx.fillStyle = '#edeae2';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d6d1c4';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6.5, 0);
      ctx.lineTo(i * 6.5 + Math.sin(i) * 4, 256);
      ctx.stroke();
    }
    ctx.fillStyle = '#141312';
    for (let i = 0; i < 7; i++) {
      const y = 18 + i * 34;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(128, y + (i % 2 === 0 ? 18 : -16), 256, y + 4);
      ctx.lineTo(256, y + 14);
      ctx.quadraticCurveTo(128, y + (i % 2 === 0 ? 28 : -4), 0, y + 11);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Nexus — obsidian mineral armor veined with prismatic 6-element filaments
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#d97706', '#ea580c', '#38bdf8', '#0284c7', '#a855f7', '#22c55e'];
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = cols[i % cols.length];
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let x = (i * 23) % 256;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += Math.cos(i + s * 1.4) * 24;
        y += 44;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSculptedHorn(
  baseRadius: number,
  length: number,
  curveX: number,
  curveZ: number,
  mat: THREE.Material,
  segments = 10,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(
      new THREE.Vector3(
        Math.sin(t * Math.PI * 0.85) * curveX * t,
        t * length,
        curveZ * t * t,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, segments * 2, baseRadius, 7, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / Math.max(0.01, length), 0, 1);
    const taper = Math.pow(1 - t, 0.88);
    const pt = curve.getPoint(t);
    pos.setX(i, pt.x + (pos.getX(i) - pt.x) * taper);
    pos.setZ(i, pt.z + (pos.getZ(i) - pt.z) * taper);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function createClawedHand(
  scale: number,
  palmMat: THREE.Material,
  clawMat: THREE.Material,
  isLeft: boolean,
): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.11 * scale, 1),
    palmMat,
  );
  palm.scale.set(1.0, 1.15, 0.72);
  palm.castShadow = true;
  hand.add(palm);

  const sideSign = isLeft ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set((-0.075 + i * 0.05) * scale, -0.09 * scale, 0.02 * scale);
    const seg = new THREE.Mesh(new THREE.ConeGeometry(0.024 * scale, 0.14 * scale, 6), clawMat);
    seg.rotation.x = Math.PI + 0.38;
    seg.position.y = -0.05 * scale;
    f.add(seg);
    hand.add(f);
  }
  // Opposable clawed thumb
  const thumb = new THREE.Mesh(new THREE.ConeGeometry(0.026 * scale, 0.12 * scale, 6), clawMat);
  thumb.position.set(sideSign * -0.095 * scale, -0.03 * scale, 0.05 * scale);
  thumb.rotation.set(Math.PI * 0.85, 0, sideSign * 0.65);
  hand.add(thumb);

  return hand;
}

function buildSylvarShoulderFlower(
  petalMat: THREE.Material,
  coreMat: THREE.Material,
  leafMat: THREE.Material,
): { group: THREE.Group; petals: THREE.Group[] } {
  const group = new THREE.Group();
  // Green calyx leaves
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 5), leafMat);
    leaf.scale.set(1.0, 1.0, 0.3);
    leaf.position.set(Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 1.1, a, -Math.cos(a) * 1.1);
    group.add(leaf);
  }

  // Bioluminescent pollen heart
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), coreMat);
  core.position.y = 0.11;
  group.add(core);

  // 8 individually articulated curved crimson petals (closed bud at rest, bloom wide open on cast/U2!)
  const petals: THREE.Group[] = [];
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.15, 0.18, 0.08, 0.42);
  petalShape.quadraticCurveTo(0, 0.49, -0.08, 0.42);
  petalShape.quadraticCurveTo(-0.15, 0.18, 0, 0);
  const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = a;
    pivot.position.set(Math.cos(a) * 0.06, 0.04, Math.sin(a) * 0.06);

    const mesh = new THREE.Mesh(petalGeo, petalMat);
    mesh.position.set(0, 0, -0.01);
    mesh.rotation.x = 0.28; // Closed inward bud default
    mesh.castShadow = true;
    pivot.add(mesh);
    group.add(pivot);
    petals.push(pivot);
  }

  return { group, petals };
}

/**
 * Builds one of the 7 sculpted 3D Primordial Demon character rigs (Gorath, Ignar, Zephyros,
 * Thalass, Raikron, Sylvar, or Nexus) with monstrous musculature, elemental horns, claws,
 * articulated jaw, and live elemental effects.
 */
export function buildPrimordialDemonRig(
  demonId: PrimordialDemonId,
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
  quality: GraphicsQualityPreset = 'high',
): ArticulatedCharacterRig {
  // Dispatch reworked angular Nexus 4.20m model exclusively (other 6 demons untouched)
  if ((demonId as string) === 'nexus') {
    return buildNexusReworkRig(quality, powerColorHex);
  }
  const meta = PRIMORDIAL_DEMONS_META[demonId];
  const root = new THREE.Group();
  const hScale = meta.heightMeters / 1.85; // True monumental visual scale (2.65m .. 4.20m!)
  const bulk =
    demonId === 'nexus'
      ? 1.38
      : demonId === 'gorath'
        ? 1.44
        : demonId === 'zephyros'
          ? 0.92
          : demonId === 'raikron'
            ? 1.08
            : 1.24;

  const skinTex = createDemonSkinTexture(demonId);
  const texturesToDispose: THREE.Texture[] = [skinTex];
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];
  const bodyEmissiveMats: THREE.MeshStandardMaterial[] = [];

  const mainSkinMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    color:
      demonId === 'sylvar'
        ? '#f3efe6'
        : demonId === 'raikron'
          ? '#f1f5f9'
          : demonId === 'zephyros'
            ? '#e2e8f0'
            : '#ffffff',
    roughness:
      demonId === 'thalass'
        ? 0.18
        : demonId === 'gorath'
          ? 0.88
          : demonId === 'ignar'
            ? 0.62
            : 0.56,
    metalness:
      demonId === 'thalass'
        ? 0.28
        : demonId === 'nexus'
          ? 0.35
          : demonId === 'ignar'
            ? 0.22
            : 0.08,
    emissive:
      demonId === 'ignar'
        ? new THREE.Color('#ff3d00')
        : demonId === 'nexus'
          ? new THREE.Color('#3b0764')
          : new THREE.Color('#000000'),
    emissiveIntensity: demonId === 'ignar' ? 0.38 : demonId === 'nexus' ? 0.28 : 0,
  });
  bodyMaterials.push(mainSkinMat);
  if (demonId === 'ignar' || demonId === 'nexus') bodyEmissiveMats.push(mainSkinMat);

  const armorMat = new THREE.MeshStandardMaterial({
    color:
      demonId === 'gorath'
        ? '#3f342d'
        : demonId === 'ignar'
          ? '#161113'
          : demonId === 'zephyros'
            ? '#38bdf8'
            : demonId === 'thalass'
              ? '#0b2533'
              : demonId === 'raikron'
                ? '#18181b'
                : demonId === 'sylvar'
                  ? '#1a1512'
                  : '#18181b',
    roughness: demonId === 'thalass' ? 0.16 : 0.45,
    metalness: demonId === 'nexus' || demonId === 'raikron' ? 0.45 : 0.2,
  });
  bodyMaterials.push(armorMat);

  const rootWoodMat = new THREE.MeshStandardMaterial({
    color: '#181411',
    roughness: 0.88,
    metalness: 0.05,
  });
  bodyMaterials.push(rootWoodMat);

  const glowColor = new THREE.Color(meta.accentHex);
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.1,
  });
  bodyMaterials.push(glowMat);
  bodyEmissiveMats.push(glowMat);

  const clawMat = new THREE.MeshStandardMaterial({
    color: demonId === 'sylvar' ? '#291e16' : demonId === 'ignar' ? '#ff6a00' : '#0f172a',
    emissive: demonId === 'ignar' ? new THREE.Color('#ff4500') : new THREE.Color('#000000'),
    emissiveIntensity: demonId === 'ignar' ? 0.7 : 0,
    roughness: 0.3,
    metalness: 0.35,
  });
  bodyMaterials.push(clawMat);

  const basePelvisY = 0.96 * hScale;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  // Pelvis / waist core
  const waist = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.18 * hScale * bulk, 1),
    armorMat,
  );
  waist.scale.set(1.15, 0.85, 0.9);
  waist.castShadow = true;
  pelvis.add(waist);

  // Sylvar iconic dark-gray waist sash cloth (from reference art)
  if (demonId === 'sylvar') {
    const sashMat = new THREE.MeshStandardMaterial({ color: '#c4bfb6', roughness: 0.85 });
    bodyMaterials.push(sashMat);
    const sash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2 * hScale * bulk, 0.24 * hScale * bulk, 0.24 * hScale, 10),
      sashMat,
    );
    sash.position.y = -0.04 * hScale;
    pelvis.add(sash);
  }

  // Torso (broad V-tapered monstrous chest & abs)
  const torso = new THREE.Group();
  torso.position.set(0, 0.14 * hScale, 0);
  pelvis.add(torso);

  const absMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * hScale * bulk, 0.16 * hScale * bulk, 0.32 * hScale, 10),
    mainSkinMat,
  );
  absMesh.position.y = 0.15 * hScale;
  absMesh.scale.set(1.15, 1, 0.85);
  absMesh.castShadow = true;
  torso.add(absMesh);

  const chestMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28 * hScale * bulk, 1),
    mainSkinMat,
  );
  chestMesh.position.set(0, 0.42 * hScale, 0.02 * hScale);
  chestMesh.scale.set(1.38, 1.05, 0.88);
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Sculpted pectoral ridges
  for (const s of [-1, 1]) {
    const pec = new THREE.Mesh(
      new THREE.SphereGeometry(0.14 * hScale * bulk, 10, 8),
      mainSkinMat,
    );
    pec.position.set(s * 0.15 * hScale * bulk, 0.44 * hScale, 0.14 * hScale * bulk);
    pec.scale.set(1.15, 0.85, 0.65);
    pec.castShadow = true;
    torso.add(pec);
  }

  // Back dorsal spikes / mineral ridges / fins
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(
      new THREE.ConeGeometry((0.065 - i * 0.008) * hScale * bulk, (0.24 - i * 0.025) * hScale, 5),
      demonId === 'ignar' ? glowMat : armorMat,
    );
    sp.position.set(0, (0.56 - i * 0.12) * hScale, -0.22 * hScale * bulk);
    sp.rotation.x = -Math.PI * 0.42;
    torso.add(sp);
  }

  // Elemental torso signature features
  const auraMeshes: THREE.Mesh[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const orbitNodes: THREE.Object3D[] = [];
  const electricArcs: THREE.Line[] = [];
  const sylvarPetals: THREE.Group[] = [];
  const nexusSpheres: THREE.Group[] = [];

  if (demonId === 'gorath') {
    // Glowing mineral core nodes + rugged rock shoulder pauldrons
    for (const s of [-1, 1]) {
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.075 * hScale, 0), glowMat);
      node.position.set(s * 0.15 * hScale * bulk, 0.43 * hScale, 0.22 * hScale * bulk);
      torso.add(node);
    }
  } else if (demonId === 'ignar') {
    // Blazing volcanic chest fissure + dorsal flame plumes
    const fissure = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11 * hScale * bulk, 0),
      glowMat,
    );
    fissure.scale.set(0.45, 2.2, 0.35);
    fissure.position.set(0, 0.4 * hScale, 0.23 * hScale * bulk);
    torso.add(fissure);

    const flameMat = new THREE.MeshBasicMaterial({
      color: '#ff6a00',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09 * hScale, 0.42 * hScale, 6), flameMat);
      const a = (i / 8) * Math.PI * 2;
      fl.position.set(
        Math.cos(a) * 0.3 * hScale * bulk,
        0.58 * hScale + (i % 2) * 0.08 * hScale,
        Math.sin(a) * 0.18 * hScale * bulk - 0.06 * hScale,
      );
      torso.add(fl);
      flameMeshes.push(fl);
    }
  } else if (demonId === 'zephyros') {
    // Swirling wind ribbons around torso
    const windMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry((0.46 + i * 0.14) * hScale, 0.022 * hScale, 6, 28),
        windMat,
      );
      ring.position.y = (0.28 + i * 0.2) * hScale;
      ring.rotation.x = Math.PI * 0.45 + (i - 1) * 0.25;
      torso.add(ring);
      auraMeshes.push(ring);
    }
  } else if (demonId === 'thalass') {
    // Translucent hydro-membrane wings behind shoulders (faithful to reference art!)
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0369a1',
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
    });
    for (const s of [-1, 1]) {
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(s * 0.55 * hScale, 0.58 * hScale, s * 0.92 * hScale, 0.78 * hScale);
      wingShape.quadraticCurveTo(s * 0.78 * hScale, 0.12 * hScale, s * 0.56 * hScale, -0.35 * hScale);
      wingShape.quadraticCurveTo(s * 0.25 * hScale, -0.15 * hScale, 0, -0.22 * hScale);
      wingShape.closePath();
      const wingMesh = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), wingMat);
      wingMesh.position.set(s * 0.16 * hScale, 0.48 * hScale, -0.2 * hScale * bulk);
      wingMesh.rotation.y = s * -0.45;
      torso.add(wingMesh);
      auraMeshes.push(wingMesh);
    }
  } else if (demonId === 'raikron') {
    // Crackling plasma arcs between shoulders & horns
    const arcMat = new THREE.LineBasicMaterial({ color: '#e879f9' });
    for (let i = 0; i < 6; i++) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        pts.push(new THREE.Vector3(0, 0.4 * hScale, 0));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), arcMat);
      torso.add(line);
      electricArcs.push(line);
    }
  } else if (demonId === 'nexus') {
    // Hexagonal Convergence Reactor Core in chest
    const reactor = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14 * hScale, 1),
      glowMat,
    );
    reactor.position.set(0, 0.44 * hScale, 0.25 * hScale * bulk);
    torso.add(reactor);
    auraMeshes.push(reactor);

    // 6 Distinct Orbiting Elemental Spheres hovering behind Nexus's shoulders!
    const sphereSpecs: { color: string; emissive: string; angle: number }[] = [
      { color: '#78350f', emissive: '#d97706', angle: -Math.PI * 0.82 }, // Terra
      { color: '#ea580c', emissive: '#fbbf24', angle: -Math.PI * 0.56 }, // Fogo
      { color: '#7dd3fc', emissive: '#e0f2fe', angle: -Math.PI * 0.30 }, // Ar
      { color: '#0284c7', emissive: '#38bdf8', angle: -Math.PI * 0.04 }, // Água
      { color: '#9333ea', emissive: '#e879f9', angle: Math.PI * 0.22 }, // Raio
      { color: '#16a34a', emissive: '#ef4444', angle: Math.PI * 0.48 }, // Planta
    ];
    for (let i = 0; i < sphereSpecs.length; i++) {
      const sp = sphereSpecs[i];
      const spGroup = new THREE.Group();
      const sMat = new THREE.MeshStandardMaterial({
        color: sp.color,
        emissive: sp.emissive,
        emissiveIntensity: 1.25,
        roughness: 0.25,
        metalness: 0.2,
      });
      const orb = new THREE.Mesh(
        i === 0
          ? new THREE.DodecahedronGeometry(0.14 * hScale, 0)
          : new THREE.IcosahedronGeometry(0.135 * hScale, 2),
        sMat,
      );
      spGroup.add(orb);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.19 * hScale, 0.016 * hScale, 6, 20),
        new THREE.MeshBasicMaterial({
          color: sp.emissive,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.rotation.x = Math.PI * 0.45;
      spGroup.add(halo);

      const ringR = 0.82 * hScale;
      spGroup.position.set(
        Math.cos(sp.angle - Math.PI * 0.16) * ringR,
        0.64 * hScale + Math.sin(sp.angle - Math.PI * 0.16) * ringR * 0.58,
        -0.36 * hScale,
      );
      torso.add(spGroup);
      nexusSpheres.push(spGroup);
    }
  }

  // Neck & Monstrous Sculpted Head with Articulated Jaw
  const neck = new THREE.Group();
  neck.position.set(0, 0.62 * hScale, 0.02 * hScale);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * hScale * bulk, 0.15 * hScale * bulk, 0.16 * hScale, 8),
    mainSkinMat,
  );
  neckMesh.position.y = 0.06 * hScale;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.16 * hScale, 0.02 * hScale);
  neck.add(head);

  const skull = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.165 * hScale, 1),
    mainSkinMat,
  );
  skull.scale.set(0.95, 1.12, 1.05);
  skull.position.y = 0.1 * hScale;
  skull.castShadow = true;
  head.add(skull);

  // Brow ridge
  const brow = new THREE.Mesh(
    new THREE.BoxGeometry(0.24 * hScale, 0.055 * hScale, 0.12 * hScale),
    armorMat,
  );
  brow.position.set(0, 0.14 * hScale, 0.11 * hScale);
  head.add(brow);

  // Articulated lower jaw with sharp teeth
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.04 * hScale, 0.04 * hScale);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.17 * hScale, 0.08 * hScale, 0.16 * hScale),
    mainSkinMat,
  );
  jawMesh.position.set(0, -0.03 * hScale, 0.06 * hScale);
  jaw.add(jawMesh);

  const toothMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
  for (let t = -2; t <= 2; t++) {
    const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.013 * hScale, 0.042 * hScale, 4), toothMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(t * 0.03 * hScale, 0.042 * hScale, 0.155 * hScale);
    head.add(upperFang);

    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.012 * hScale, 0.036 * hScale, 4), toothMat);
    lowerFang.position.set(t * 0.028 * hScale, 0.012 * hScale, 0.125 * hScale);
    jaw.add(lowerFang);
  }

  // Glowing Demon Eyes
  const eyeColorMap: Record<PrimordialDemonId, string> = {
    gorath: '#fbbf24',
    ignar: '#ff5500',
    zephyros: '#7dd3fc',
    thalass: '#ff5c28',
    raikron: '#e879f9',
    sylvar: '#22c55e',
    nexus: '#fef08a',
  };
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColorMap[demonId],
    emissive: eyeColorMap[demonId],
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  bodyEmissiveMats.push(eyeMat);
  const eyeMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03 * hScale, 8, 6), eyeMat);
    eye.scale.set(1.3, 0.65, 0.8);
    eye.position.set(s * 0.062 * hScale, 0.115 * hScale, 0.145 * hScale);
    head.add(eye);
    eyeMeshes.push(eye);
  }

  // Character-Specific Horns / Branches
  if (demonId === 'gorath') {
    for (const s of [-1, 1]) {
      const h1 = createSculptedHorn(0.048 * hScale, 0.42 * hScale, s * 0.22 * hScale, -0.1 * hScale, armorMat);
      h1.position.set(s * 0.09 * hScale, 0.18 * hScale, 0);
      head.add(h1);
      const h2 = createSculptedHorn(0.034 * hScale, 0.28 * hScale, s * 0.3 * hScale, -0.05 * hScale, armorMat);
      h2.position.set(s * 0.12 * hScale, 0.12 * hScale, -0.02 * hScale);
      head.add(h2);
    }
    const centerCrest = createSculptedHorn(0.045 * hScale, 0.34 * hScale, 0, -0.06 * hScale, armorMat);
    centerCrest.position.set(0, 0.2 * hScale, 0.02 * hScale);
    head.add(centerCrest);
  } else if (demonId === 'ignar') {
    for (const s of [-1, 1]) {
      const h1 = createSculptedHorn(0.046 * hScale, 0.46 * hScale, s * 0.36 * hScale, -0.12 * hScale, armorMat);
      h1.position.set(s * 0.09 * hScale, 0.18 * hScale, 0);
      head.add(h1);
    }
  } else if (demonId === 'zephyros') {
    const windHornMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#0284c7', emissiveIntensity: 0.45, roughness: 0.2 });
    for (const s of [-1, 1]) {
      const h1 = createSculptedHorn(0.032 * hScale, 0.42 * hScale, s * 0.28 * hScale, -0.28 * hScale, windHornMat);
      h1.position.set(s * 0.08 * hScale, 0.18 * hScale, -0.02 * hScale);
      head.add(h1);
    }
  } else if (demonId === 'thalass') {
    for (const s of [-1, 1]) {
      const h1 = createSculptedHorn(0.042 * hScale, 0.48 * hScale, s * 0.34 * hScale, -0.16 * hScale, armorMat);
      h1.position.set(s * 0.09 * hScale, 0.17 * hScale, 0);
      head.add(h1);
      // Finned ears
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045 * hScale, 0.2 * hScale, 4), armorMat);
      ear.position.set(s * 0.16 * hScale, 0.12 * hScale, 0);
      ear.rotation.z = s * -1.15;
      head.add(ear);
    }
  } else if (demonId === 'raikron') {
    const boltMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#a855f7', emissiveIntensity: 1.1, roughness: 0.2 });
    for (const s of [-1, 1]) {
      const h1 = createSculptedHorn(0.036 * hScale, 0.44 * hScale, s * 0.32 * hScale, -0.1 * hScale, boltMat);
      h1.position.set(s * 0.085 * hScale, 0.18 * hScale, 0.01 * hScale);
      head.add(h1);
    }
  } else if (demonId === 'sylvar') {
    // Organic wood branches sprouting right out of Sylvar's eye sockets (Hanami reference!)
    for (const s of [-1, 1]) {
      const b1 = createSculptedHorn(0.028 * hScale, 0.38 * hScale, s * 0.12 * hScale, 0.04 * hScale, rootWoodMat);
      b1.position.set(s * 0.065 * hScale, 0.12 * hScale, 0.11 * hScale);
      head.add(b1);
      const twig = createSculptedHorn(0.014 * hScale, 0.18 * hScale, s * 0.16 * hScale, 0.02 * hScale, rootWoodMat);
      twig.position.set(s * 0.095 * hScale, 0.26 * hScale, 0.12 * hScale);
      head.add(twig);
    }
  } else if (demonId === 'nexus') {
    // SIX distinct elemental horns forming Nexus's absolute crown!
    const sixHornColors = ['#d97706', '#ff4500', '#38bdf8', '#0284c7', '#a855f7', '#22c55e'];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const tier = i < 3 ? i : i - 3;
      const hMat = new THREE.MeshStandardMaterial({
        color: '#18181b',
        emissive: sixHornColors[i],
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.4,
      });
      const horn = createSculptedHorn(
        (0.04 - tier * 0.006) * hScale,
        (0.56 - tier * 0.08) * hScale,
        s * (0.2 + tier * 0.16) * hScale,
        (-0.08 - tier * 0.08) * hScale,
        hMat,
      );
      horn.position.set(s * (0.065 + tier * 0.042) * hScale, (0.2 - tier * 0.03) * hScale, -tier * 0.03 * hScale);
      head.add(horn);
    }
  }

  // Arms (Left & Right) — Symmetrical or Asymmetrical per Demon!
  const buildArm = (isLeft: boolean) => {
    const s = isLeft ? 1 : -1;
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.34 * hScale * bulk, 0.52 * hScale, 0);
    torso.add(shoulder);

    // Sylvar's left arm is 100% twisted black roots + Iconic Red Flower on left shoulder!
    const useRootMat = demonId === 'sylvar' && isLeft;
    const useFireRightArm = demonId === 'nexus' && !isLeft;
    const usePlantPlasmaLeftArm = demonId === 'nexus' && isLeft;
    const armMat = useRootMat
      ? rootWoodMat
      : useFireRightArm
        ? new THREE.MeshStandardMaterial({
            color: '#2b1b17',
            emissive: '#ff4500',
            emissiveIntensity: 0.65,
            roughness: 0.55,
          })
        : usePlantPlasmaLeftArm
          ? new THREE.MeshStandardMaterial({
              color: '#18241e',
              emissive: '#a855f7',
              emissiveIntensity: 0.55,
              roughness: 0.4,
            })
          : mainSkinMat;

    // Massive deltoid / shoulder armor
    const deltoid = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.145 * hScale * bulk, 1),
      demonId === 'gorath' || demonId === 'ignar' ? armorMat : armMat,
    );
    deltoid.scale.set(1.15, 1.05, 1.05);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Sylvar iconic RED FLOWER mounted on LEFT shoulder!
    if (demonId === 'sylvar' && isLeft) {
      const petalMat = new THREE.MeshStandardMaterial({
        color: '#b91c1c',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.35,
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#22c55e',
        emissiveIntensity: 1.4,
      });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.6, side: THREE.DoubleSide });
      const flower = buildSylvarShoulderFlower(petalMat, coreMat, leafMat);
      flower.group.scale.setScalar(hScale * 0.92);
      flower.group.position.set(0.06 * hScale, 0.13 * hScale, 0.03 * hScale);
      flower.group.rotation.z = -0.35;
      shoulder.add(flower.group);
      sylvarPetals.push(...flower.petals);
    }

    // Upper arm
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105 * hScale * bulk, 0.092 * hScale * bulk, 0.34 * hScale, 8),
      armMat,
    );
    upperArm.position.y = -0.19 * hScale;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.36 * hScale, 0);
    shoulder.add(elbow);

    // Forearm
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098 * hScale * bulk, 0.08 * hScale * bulk, 0.34 * hScale, 8),
      demonId === 'gorath' ? armorMat : armMat,
    );
    forearm.position.y = -0.17 * hScale;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Forearm elemental attachments
    if (demonId === 'gorath') {
      // Orbiting floating stones around Gorath's forearms!
      const orbitPivot = new THREE.Group();
      orbitPivot.position.y = -0.17 * hScale;
      for (let k = 0; k < 3; k++) {
        const stone = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.065 * hScale, 0),
          armorMat,
        );
        const a = (k / 3) * Math.PI * 2;
        stone.position.set(Math.cos(a) * 0.2 * hScale * bulk, (k - 1) * 0.06 * hScale, Math.sin(a) * 0.2 * hScale * bulk);
        orbitPivot.add(stone);
      }
      elbow.add(orbitPivot);
      orbitNodes.push(orbitPivot);
    } else if (demonId === 'zephyros') {
      // Sculpted aerodynamic wind blade on forearm
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.055 * hScale, 0.42 * hScale, 4),
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#38bdf8',
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.85,
        }),
      );
      blade.scale.set(0.35, 1, 1.1);
      blade.position.set(s * 0.1 * hScale, -0.22 * hScale, 0.04 * hScale);
      blade.rotation.x = Math.PI;
      elbow.add(blade);
    } else if (demonId === 'thalass') {
      // Forearm hydro-fins
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06 * hScale, 0.28 * hScale, 4), armorMat);
      fin.scale.set(0.25, 1, 1.3);
      fin.position.set(s * 0.1 * hScale, -0.16 * hScale, -0.04 * hScale);
      fin.rotation.x = -0.5;
      elbow.add(fin);
    }

    const hand = createClawedHand(hScale * Math.min(1.3, bulk), armMat, clawMat, isLeft);
    hand.position.set(0, -0.36 * hScale, 0);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(true);
  const rightArm = buildArm(false);

  // Legs (Left & Right)
  const buildLeg = (isLeft: boolean) => {
    const s = isLeft ? 1 : -1;
    const hip = new THREE.Group();
    hip.position.set(s * 0.16 * hScale * bulk, -0.06 * hScale, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 * hScale * bulk, 0.105 * hScale * bulk, 0.44 * hScale, 8),
      mainSkinMat,
    );
    thigh.position.y = -0.22 * hScale;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44 * hScale, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.108 * hScale * bulk, 0.088 * hScale * bulk, 0.44 * hScale, 8),
      demonId === 'gorath' || demonId === 'nexus' ? armorMat : mainSkinMat,
    );
    shin.position.y = -0.22 * hScale;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.44 * hScale, 0.04 * hScale);
    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16 * hScale * bulk, 0.085 * hScale, 0.28 * hScale * bulk),
      armorMat,
    );
    footMesh.position.y = 0.04 * hScale;
    footMesh.castShadow = true;
    foot.add(footMesh);
    knee.add(foot);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(true);
  const rightLeg = buildLeg(false);

  // Ground Aura Ring, Shield Dome & Contact Shadow
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55 * hScale, 0.92 * hScale, 28),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || meta.primaryHex,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15 * hScale, 2),
    new THREE.MeshBasicMaterial({
      color: meta.accentHex,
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
    new THREE.PlaneGeometry(1.65 * hScale, 1.65 * hScale),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const primordialRig: PrimordialDemonRigHandle = {
    demonId,
    jaw,
    eyeMeshes,
    orbitNodes,
    auraMeshes,
    flameMeshes,
    electricArcs,
    sylvarPetals,
    nexusSpheres,
    flowerOpenTarget: 0,
    flowerOpenCurrent: 0,
    bodyEmissiveMats,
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
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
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
    stance: demonId === 'zephyros' || demonId === 'raikron' ? 'agile' : demonId === 'gorath' || demonId === 'ignar' ? 'brawler' : 'poised',
    texturesToDispose,
    dispose,
  };
}

/**
 * Per-frame procedural animation for Primordial Demon anatomical details:
 * orbiting forearm stones, blazing flames, swirling wind ribbons, crackling electric arcs,
 * Sylvar's opening/closing crimson flower petals, Nexus's 6 orbiting elemental spheres, and roaring jaws.
 */
export function animatePrimordialDemonRig(
  handle: PrimordialDemonRigHandle,
  clip: AnimClip,
  elapsed: number,
  dt: number,
): void {
  if (handle.nexusRework) {
    animateNexusReworkRig(handle, clip, elapsed, dt);
    return;
  }
  const isFierce =
    clip === 'cast' ||
    clip === 'heavy' ||
    clip === 'charge' ||
    clip === 'punch' ||
    clip === 'titan_roar';

  // Articulated jaw breathing / roar
  const targetJaw = isFierce
    ? 0.42 + Math.sin(elapsed * 16) * 0.12
    : 0.06 + Math.max(0, Math.sin(elapsed * 2.4)) * 0.05;
  handle.jaw.rotation.x += (targetJaw - handle.jaw.rotation.x) * Math.min(1, dt * 10);

  // Gorath floating forearm stones
  for (let i = 0; i < handle.orbitNodes.length; i++) {
    handle.orbitNodes[i].rotation.y += dt * (i % 2 === 0 ? 2.4 : -2.4);
  }

  // Ignar reactive flames
  for (let i = 0; i < handle.flameMeshes.length; i++) {
    const fl = handle.flameMeshes[i];
    const pulse = 0.85 + Math.sin(elapsed * 12 + i * 1.4) * 0.35 + (isFierce ? 0.4 : 0);
    fl.scale.set(1, pulse, 1);
  }

  // Zephyros wind currents / Thalass wings / Nexus core
  for (let i = 0; i < handle.auraMeshes.length; i++) {
    const am = handle.auraMeshes[i];
    if (handle.demonId === 'zephyros') {
      am.rotation.z += dt * (2.6 + i * 0.9);
    } else if (handle.demonId === 'thalass') {
      const s = i === 0 ? -1 : 1;
      am.rotation.y = s * (-0.42 + Math.sin(elapsed * 3.1) * 0.14);
    } else {
      am.rotation.y += dt * 1.8;
      am.rotation.x += dt * 1.2;
    }
  }

  // Raikron crackling plasma arcs
  if (handle.electricArcs.length > 0) {
    for (let i = 0; i < handle.electricArcs.length; i++) {
      const line = handle.electricArcs[i];
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      const spread = isFierce ? 0.95 : 0.62;
      const baseAngle = (i / handle.electricArcs.length) * Math.PI * 2 + elapsed * 3.5;
      for (let k = 0; k < pos.count; k++) {
        const t = k / (pos.count - 1);
        const jitter = (Math.sin(elapsed * 45 + k * 7 + i * 13) * 0.12);
        pos.setXYZ(
          k,
          Math.cos(baseAngle + t * 1.4) * spread * (0.4 + t * 0.6) + jitter,
          0.3 + t * 0.95 + jitter * 0.6,
          Math.sin(baseAngle + t * 1.4) * spread * 0.45 + jitter,
        );
      }
      pos.needsUpdate = true;
    }
  }

  // Sylvar iconic shoulder crimson flower — opens petal-by-petal on cast/ultimate!
  if (handle.sylvarPetals.length > 0) {
    const desired = Math.max(handle.flowerOpenTarget, isFierce ? 0.85 : 0.04);
    handle.flowerOpenCurrent += (desired - handle.flowerOpenCurrent) * Math.min(1, dt * 4.5);
    for (let i = 0; i < handle.sylvarPetals.length; i++) {
      const pivot = handle.sylvarPetals[i];
      const petalMesh = pivot.children[0];
      if (petalMesh) {
        // 0.28 rad = tightly closed crimson bud; -0.88 rad = fully bloomed apocalypse flower!
        petalMesh.rotation.x = THREE.MathUtils.lerp(0.28, -0.88, handle.flowerOpenCurrent);
      }
    }
  }

  // Nexus 6 floating elemental spheres orbiting harmonically behind his shoulders!
  if (handle.nexusSpheres.length > 0) {
    const n = handle.nexusSpheres.length;
    for (let i = 0; i < n; i++) {
      const sp = handle.nexusSpheres[i];
      const angle = elapsed * (isFierce ? 1.55 : 0.65) + (i / n) * Math.PI * 2;
      const rX = 1.65;
      const rY = 1.05;
      sp.position.set(
        Math.cos(angle) * rX,
        1.55 + Math.sin(angle) * rY,
        -0.75 + Math.cos(angle * 2) * 0.18,
      );
      sp.rotation.y += dt * (1.8 + i * 0.25);
      sp.rotation.x += dt * 0.9;
    }
  }
}

// ============================================================================
// COLOSSAL SCULPTED 3D CREATURES FOR SUPERATTACKS (ZERO SIMPLE PRIMITIVES!)
// 1. 70m Fire Dragon (Ignar U1)
// 2. 120m Abyssal Marine Leviathan (Thalass U1)
// 3. 90m Oriental Celestial Plasma Dragon (Raikron U2)
// ============================================================================

export interface SculptedColossusHandle {
  group: THREE.Group;
  segments: THREE.Group[];
  head: THREE.Group;
  jaw: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  flippers?: THREE.Group[];
  tailFin?: THREE.Group;
  update: (t: number, wingBeatAmp?: number, jawOpen?: number) => void;
  dispose: () => void;
}

/**
 * 70m Winged Volcanic Fire Dragon (Ignar U1 — Dragão do Inferno Primordial):
 * Sculpted obsidian/magma scales, horned head with articulated jaw & fangs, 4 clawed legs,
 * 2 massive articulated membrane wings, and whip-like magma tail.
 */
export function buildPrimordialFireDragon70m(quality: GraphicsQualityPreset): SculptedColossusHandle {
  const group = new THREE.Group();
  const segCount = quality === 'low' ? 14 : quality === 'medium' ? 18 : 24;
  const skinTex = createDemonSkinTexture('ignar');
  const scaleMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    color: '#2b1815',
    emissive: '#ff3d00',
    emissiveIntensity: 0.72,
    roughness: 0.45,
    metalness: 0.25,
  });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: '#ff6a00',
    emissive: '#ffaa00',
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const wingMembraneMat = new THREE.MeshStandardMaterial({
    color: '#9a1b07',
    emissive: '#ff4500',
    emissiveIntensity: 0.85,
    roughness: 0.35,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const segments: THREE.Group[] = [];
  for (let i = 0; i < segCount; i++) {
    const u = i / (segCount - 1);
    const radius = Math.sin(Math.pow(u, 0.72) * Math.PI) * 3.4 + (1 - u) * 0.9 + 0.45;
    const seg = new THREE.Group();
    seg.position.set(0, 0, -i * (70 / segCount));

    const bodyPart = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius, quality === 'low' ? 0 : 1),
      scaleMat,
    );
    bodyPart.scale.set(1.0, 0.92, 1.55);
    seg.add(bodyPart);

    // Dorsal volcanic spines
    const spine = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.32, radius * 1.35, 5),
      i % 2 === 0 ? magmaMat : scaleMat,
    );
    spine.position.set(0, radius * 0.98, 0);
    spine.rotation.x = -0.32;
    seg.add(spine);

    // 4 Muscular Clawed Legs (at shoulders u~0.24 and hips u~0.58)
    if (i === Math.floor(segCount * 0.24) || i === Math.floor(segCount * 0.58)) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * radius * 0.92, -radius * 0.45, 0);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 4.6, 7), scaleMat);
        thigh.position.set(s * 0.6, -2.0, 0.4);
        thigh.rotation.z = s * 0.3;
        leg.add(thigh);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.5, 4.2, 7), scaleMat);
        shin.position.set(s * 1.1, -5.2, 1.1);
        leg.add(shin);
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.6, 5), magmaMat);
          claw.position.set(s * 1.1 + c * 0.5, -7.2, 1.8);
          claw.rotation.x = Math.PI * 0.65;
          leg.add(claw);
        }
        seg.add(leg);
      }
    }

    group.add(seg);
    segments.push(seg);
  }

  // Sculpted Horned Dragon Skull & Articulated Jaw
  const head = new THREE.Group();
  head.position.set(0, 0.6, 2.2);
  segments[0].add(head);

  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), scaleMat);
  cranium.scale.set(0.95, 0.82, 1.45);
  head.add(cranium);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.35, 3.9), scaleMat);
  snout.position.set(0, 0.15, 2.8);
  head.add(snout);

  for (const s of [-1, 1]) {
    const horn = createSculptedHorn(0.45, 5.4, s * 1.6, -3.4, scaleMat, 8);
    horn.position.set(s * 1.1, 1.3, -0.5);
    head.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), magmaMat);
    eye.position.set(s * 1.25, 0.55, 1.6);
    head.add(eye);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.45, 0.8);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 3.7), scaleMat);
  jawMesh.position.set(0, -0.25, 1.9);
  jaw.add(jawMesh);
  const throatGlow = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), magmaMat);
  throatGlow.position.set(0, 0.1, 1.4);
  jaw.add(throatGlow);

  // 2 Gigantic Articulated Volcanic Wings (wingspan ~58m!)
  const buildWing = (isLeft: boolean) => {
    const s = isLeft ? 1 : -1;
    const wg = new THREE.Group();
    wg.position.set(s * 2.4, 1.8, 0);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 24, 7), scaleMat);
    bone.rotation.z = s * -1.18;
    bone.position.set(s * 11, 5.2, -1.5);
    wg.add(bone);

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(s * 14, 11, s * 28, 7.5);
    shape.quadraticCurveTo(s * 22, -4, s * 16, -9);
    shape.quadraticCurveTo(s * 9, -6, 0, -10);
    shape.closePath();
    const membrane = new THREE.Mesh(new THREE.ShapeGeometry(shape), wingMembraneMat);
    membrane.rotation.x = -Math.PI * 0.45;
    membrane.position.set(0, 1.0, -1.5);
    wg.add(membrane);
    return wg;
  };
  const anchorSeg = segments[Math.floor(segCount * 0.25)];
  const leftWing = buildWing(true);
  const rightWing = buildWing(false);
  anchorSeg.add(leftWing);
  anchorSeg.add(rightWing);

  const update = (t: number, wingBeatAmp = 0.65, jawOpen = 0.35) => {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const wave = Math.sin(t * 2.6 - i * 0.36);
      seg.position.x = wave * (0.8 + i * 0.18);
      seg.position.y = Math.cos(t * 2.1 - i * 0.28) * (0.45 + i * 0.08);
      seg.rotation.y = Math.cos(t * 2.6 - i * 0.36) * 0.14;
    }
    const flap = Math.sin(t * 3.8) * wingBeatAmp;
    leftWing.rotation.z = flap;
    rightWing.rotation.z = -flap;
    jaw.rotation.x = jawOpen + Math.sin(t * 8) * 0.06;
  };

  const dispose = () => {
    group.traverse((o) => {
      if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else if (m) m.dispose();
    });
    skinTex.dispose();
  };

  return { group, segments, head, jaw, leftWing, rightWing, update, dispose };
}

/**
 * 120m Prehistoric Abyssal Marine Leviathan (Thalass U1 — Leviatã Abissal):
 * Elongated bone-plated head, wide fang-lined jaws, glowing deep-sea eyes, layered gills,
 * 4 hydrodynamic flippers, undulating 120m body, and tall vertical caudal tail fin.
 */
export function buildPrimordialAbyssLeviathan120m(quality: GraphicsQualityPreset): SculptedColossusHandle {
  const group = new THREE.Group();
  const segCount = quality === 'low' ? 18 : quality === 'medium' ? 24 : 30;
  const skinTex = createDemonSkinTexture('thalass');
  const skinMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    color: '#113a4d',
    roughness: 0.16,
    metalness: 0.32,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.48,
    metalness: 0.15,
  });
  const bioGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const segments: THREE.Group[] = [];
  const flippers: THREE.Group[] = [];
  for (let i = 0; i < segCount; i++) {
    const u = i / (segCount - 1);
    const r = Math.sin(Math.pow(u, 0.65) * Math.PI) * 5.2 + (1 - u) * 1.4 + 0.6;
    const seg = new THREE.Group();
    seg.position.set(0, 0, -i * (120 / segCount));

    const body = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, quality === 'low' ? 1 : 2),
      skinMat,
    );
    body.scale.set(0.95, 1.05, 1.45);
    seg.add(body);

    // Bioluminescent dorsal keel fin + bone plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, r * 0.35, r * 1.3), boneMat);
    plate.position.set(0, r * 0.92, 0);
    seg.add(plate);

    const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(r * 0.22, r * 1.5, 4), bioGlowMat);
    dorsalFin.scale.set(0.3, 1, 1.8);
    dorsalFin.position.set(0, r * 1.35, -0.4);
    dorsalFin.rotation.x = -0.35;
    seg.add(dorsalFin);

    // 4 Giant Hydrodynamic Flippers (front pair & rear pair)
    if (i === Math.floor(segCount * 0.2) || i === Math.floor(segCount * 0.52)) {
      const fScale = i < segCount * 0.35 ? 1.0 : 0.72;
      for (const s of [-1, 1]) {
        const flip = new THREE.Group();
        flip.position.set(s * r * 0.9, -r * 0.35, 0);
        const fMesh = new THREE.Mesh(new THREE.ConeGeometry(2.6 * fScale, 15.5 * fScale, 5), skinMat);
        fMesh.scale.set(1.2, 1, 0.25);
        fMesh.rotation.z = s * -1.35;
        fMesh.position.set(s * 7.2 * fScale, -1.6 * fScale, -1.5);
        flip.add(fMesh);
        seg.add(flip);
        flippers.push(flip);
      }
    }

    group.add(seg);
    segments.push(seg);
  }

  // Huge vertical aquatic tail fin at final segment
  const tailFin = new THREE.Group();
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(5.5, 18, 4), bioGlowMat);
  tailMesh.scale.set(0.18, 1.25, 1.15);
  tailMesh.rotation.x = -Math.PI * 0.5;
  tailMesh.position.set(0, 0, -8);
  tailFin.add(tailMesh);
  segments[segments.length - 1].add(tailFin);

  // Elongated Bone-Plated Prehistoric Head & Wide Fang Jaw
  const head = new THREE.Group();
  head.position.set(0, 0.5, 3.8);
  segments[0].add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 11.5), skinMat);
  skull.position.set(0, 0.6, 4.2);
  head.add(skull);

  const armorCrown = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 10.2), boneMat);
  armorCrown.position.set(0, 2.2, 3.6);
  head.add(armorCrown);

  // Layered gills
  for (let g = 0; g < 3; g++) {
    for (const s of [-1, 1]) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.35), bioGlowMat);
      gill.position.set(s * 2.8, 0.2, -1.2 - g * 1.1);
      head.add(gill);
    }
  }
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), bioGlowMat);
    eye.position.set(s * 2.55, 1.0, 4.6);
    head.add(eye);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.7, 0.6);
  head.add(jaw);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 10.6), skinMat);
  lowerJaw.position.set(0, -0.6, 4.8);
  jaw.add(lowerJaw);

  const fangMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });
  for (let f = 0; f < 6; f++) {
    for (const s of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.35, 5), fangMat);
      fang.position.set(s * 2.1, -0.9, 1.8 + f * 1.45);
      fang.rotation.x = Math.PI;
      head.add(fang);
    }
  }

  const update = (t: number, swimAmp = 1.0, jawOpen = 0.28) => {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const phase = t * 2.4 - i * 0.34;
      seg.position.x = Math.sin(phase) * (1.2 + i * 0.28) * swimAmp;
      seg.position.y = Math.cos(phase * 0.7) * (0.4 + i * 0.06);
      seg.rotation.y = Math.cos(phase) * 0.16;
    }
    for (let f = 0; f < flippers.length; f++) {
      const s = f % 2 === 0 ? 1 : -1;
      flippers[f].rotation.z = s * Math.sin(t * 2.8 + f) * 0.35;
    }
    jaw.rotation.x = jawOpen + Math.sin(t * 4.5) * 0.08;
  };

  const dispose = () => {
    group.traverse((o) => {
      if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else if (m) m.dispose();
    });
    skinTex.dispose();
  };

  return { group, segments, head, jaw, flippers, tailFin, update, dispose };
}

/**
 * 90m Sculpted Oriental Celestial Plasma Dragon (Raikron U2 — Dragão Celestial de Plasma):
 * Serpentine 90m electric body, blue/violet plasma scales, 2 branched lightning horns,
 * flowing electric whiskers, pure-white glowing eyes, 4 clawed eastern legs & crackling dorsal crest.
 */
export function buildPrimordialPlasmaDragon90m(quality: GraphicsQualityPreset): SculptedColossusHandle {
  const group = new THREE.Group();
  const segCount = quality === 'low' ? 18 : quality === 'medium' ? 24 : 32;
  const skinTex = createDemonSkinTexture('raikron');
  const plasmaBodyMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    color: '#6366f1',
    emissive: '#9333ea',
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.45,
  });
  const whiteCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#38bdf8',
    emissiveIntensity: 2.4,
    roughness: 0.1,
  });

  const segments: THREE.Group[] = [];
  for (let i = 0; i < segCount; i++) {
    const u = i / (segCount - 1);
    const r = (1 - u * 0.68) * 2.6 + Math.sin(u * Math.PI) * 0.85;
    const seg = new THREE.Group();
    seg.position.set(0, 0, -i * (90 / segCount));

    const body = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, quality === 'low' ? 1 : 2),
      plasmaBodyMat,
    );
    body.scale.set(0.95, 0.95, 1.55);
    seg.add(body);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, r * 1.8, 4), whiteCoreMat);
    crest.position.set(0, r * 1.1, 0);
    crest.rotation.x = -0.5;
    seg.add(crest);

    // 4 Oriental Dragon Clawed Limbs
    if (i === Math.floor(segCount * 0.22) || i === Math.floor(segCount * 0.62)) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * r * 0.9, -r * 0.4, 0);
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 4.8, 6), plasmaBodyMat);
        limb.position.set(s * 0.9, -2.1, 0.6);
        limb.rotation.z = s * 0.42;
        leg.add(limb);
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.5, 4), whiteCoreMat);
          claw.position.set(s * 1.8 + c * 0.45, -4.4, 1.2);
          claw.rotation.x = Math.PI * 0.6;
          leg.add(claw);
        }
        seg.add(leg);
      }
    }

    group.add(seg);
    segments.push(seg);
  }

  // Sculpted Eastern Dragon Head + Whiskers + Branched Lightning Horns
  const head = new THREE.Group();
  head.position.set(0, 0.4, 2.4);
  segments[0].add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 4.8), plasmaBodyMat);
  snout.position.set(0, 0.3, 2.2);
  head.add(snout);

  for (const s of [-1, 1]) {
    // Branched lightning horns
    const horn = createSculptedHorn(0.32, 5.2, s * 1.5, -2.6, whiteCoreMat, 8);
    horn.position.set(s * 0.95, 1.2, -0.2);
    head.add(horn);
    const branch = createSculptedHorn(0.18, 2.4, s * 1.4, -1.2, whiteCoreMat, 5);
    branch.position.set(s * 1.55, 3.0, -1.2);
    head.add(branch);

    // Pure-white electric glowing eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), whiteCoreMat);
    eye.position.set(s * 1.35, 0.75, 1.8);
    head.add(eye);

    // Flowing electric whiskers
    const whisker = createSculptedHorn(0.12, 6.2, s * 2.8, -1.4, whiteCoreMat, 8);
    whisker.position.set(s * 1.2, 0.1, 3.8);
    whisker.rotation.z = s * -1.45;
    head.add(whisker);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.45, 0.8);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 4.2), plasmaBodyMat);
  jawMesh.position.set(0, -0.2, 2.0);
  jaw.add(jawMesh);

  const update = (t: number, coilAmp = 1.0, jawOpen = 0.35) => {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const phase = t * 3.8 - i * 0.34;
      seg.position.x = Math.sin(phase) * (2.2 + i * 0.16) * coilAmp;
      seg.position.y = Math.cos(phase * 0.85) * (1.4 + i * 0.1) * coilAmp;
      seg.rotation.y = Math.cos(phase) * 0.22;
    }
    jaw.rotation.x = jawOpen + Math.sin(t * 10) * 0.08;
  };

  const dispose = () => {
    group.traverse((o) => {
      if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else if (m) m.dispose();
    });
    skinTex.dispose();
  };

  return { group, segments, head, jaw, update, dispose };
}
