import * as THREE from 'three';
import type { AnimClip, ArticulatedCharacterRig } from './characterMesh';
import {
  createPedroLRuntimeState,
  getMaxIncandescentSpheres,
  PEDRO_L_CONFIG,
  PedroLExpression,
  PedroLRuntimeState,
} from './pedroLSystem';
import {
  createNexusEmblemTexture,
  createPedroLFaceTexture,
  createPedroLHairTexture,
  createPedroLJacketTexture,
  createPlanetaryEarthTexture,
  createStorm3GradientMap,
} from './pedroLTextures';

export interface ArticulatedFingerRig {
  base: THREE.Group;
  tip: THREE.Group;
}

export interface ArticulatedHand5Rig {
  group: THREE.Group;
  thumb: ArticulatedFingerRig;
  index: ArticulatedFingerRig;
  middle: ArticulatedFingerRig;
  ring: ArticulatedFingerRig;
  pinky: ArticulatedFingerRig;
}

export interface PedroLArmorSection {
  group: THREE.Group;
  stageStart: number;
  stageEnd: number;
  baseScale: THREE.Vector3;
}

export interface PedroLSpecialRig {
  state: PedroLRuntimeState;
  faceMat: THREE.MeshToonMaterial;
  faceTextures: Record<PedroLExpression, THREE.CanvasTexture>;
  hairGroup: THREE.Group;
  jacketTails: THREE.Group;
  leftHand5: ArticulatedHand5Rig;
  rightHand5: ArticulatedHand5Rig;
  vsHandShards: THREE.Group;
  /** Lv. 15 Liquid Iron -> Solid Spike real-time morph mesh */
  liquidIronGroup: THREE.Group;
  liquidIronMesh: THREE.Mesh;
  liquidIronCoreRing: THREE.Mesh;
  /** Lv. 15 Magnetic Shield (translucent barrier + orbiting shards + cracks) */
  magneticShieldGroup: THREE.Group;
  shieldDomeMesh: THREE.Mesh;
  shieldWireMesh: THREE.Mesh;
  shieldShardsGroup: THREE.Group;
  /** Lv. 40 Magnetic Armor & Lv. 100 Supreme Armor (mounted on character skeleton) */
  armorSections: PedroLArmorSection[];
  armorArmSpikeL: THREE.Mesh;
  armorArmSpikeR: THREE.Mesh;
  armorSupremeHalos: THREE.Group;
  armorVeinMaterials: THREE.MeshBasicMaterial[];
  armorPlateMaterials: THREE.MeshStandardMaterial[];
  /** Lv. 50-100 Incandescent Magnetic Spheres (InstancedMesh up to 100) */
  spheresGroup: THREE.Group;
  spheresInstanced: THREE.InstancedMesh;
  spheresRingsInstanced: THREE.InstancedMesh;
  /** Lv. 85 Urban Magnetic Domain (levitating stylized cars, beams & rings) */
  urbanDomainGroup: THREE.Group;
  urbanDebrisInstanced: THREE.InstancedMesh;
  urbanWaveRings: THREE.Mesh[];
  /** Lv. 80 Earthquake Electromagnetic Giant Iron Sphere Cutscene FX */
  giantIronSphereGroup: THREE.Group;
  giantIronSphereMesh: THREE.Mesh;
  earthquakeDebrisInstanced: THREE.InstancedMesh;
  /** Lv. 100 Planetary Magnetic Sovereignty (3D Planet + Magnetosphere + Auroras) */
  planetaryGroup: THREE.Group;
  planetGlobe: THREE.Mesh;
  magnetosphereGroup: THREE.Group;
  auroraGroup: THREE.Group;
  /** Helper to change expression cleanly while guaranteeing black eyes */
  setExpression: (expr: PedroLExpression) => void;
}

// Reusable scratch math objects (zero GC per frame)
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _colorGray = new THREE.Color('#7b8794');
const _colorRed = new THREE.Color('#dc2626');
const _colorOrange = new THREE.Color('#f97316');
const _colorWhiteHot = new THREE.Color('#fffbeb');
const _colorCyan = new THREE.Color('#00d8ff');

/**
 * Creates a Naruto Storm 3 style inverted-hull black anime ink outline material.
 * Extrudes vertices slightly along smooth normals on BackSide faces.
 */
function createStorm3OutlineMaterial(thickness = 0.0085, color = 0x070a12): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineThickness = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uOutlineThickness;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ntransformed += normalize(objectNormal) * uOutlineThickness;`,
      );
  };
  return mat;
}

function addWithOutline(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineMat: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  const outline = new THREE.Mesh(geo, outlineMat);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a smooth anime sculpted head geometry (jawline, cheekbones, defined chin).
 */
function createAnimeHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.118, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slightly elongate skull vertically & taper lower jaw to a crisp anime chin
    y *= 1.12;
    if (y < 0) {
      const t = Math.min(1, -y / 0.132);
      const jawTaper = 1 - t * 0.42;
      x *= jawTaper;
      if (z > 0) {
        z *= 1 - t * 0.14;
      } else {
        z *= 1 - t * 0.3;
      }
      // Subtle defined anime chin point
      if (z > 0.03 && t > 0.55) {
        y -= (t - 0.55) * 0.025;
        z += (t - 0.55) * 0.014;
      }
    } else {
      // Slight cranium depth
      z *= 1.04;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth curved 3D anime hair lock geometry (tapered ribbon spike with volume).
 */
function createHairLockGeometry(
  length: number,
  width: number,
  thickness: number,
  curveBack: number,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(width * 0.5, length, 7, 6);
  // Shift pivot to base of lock (y = 0 -> tip at y = length)
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / length));
    // Flatten slightly into blade-like anime lock + graceful curve
    z *= thickness / Math.max(0.001, width);
    z += Math.sin(t * Math.PI * 0.85) * curveBack * t;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Pedro L's signature 3D Sasuke-inspired blue-black layered spiky hair (26 locks).
 */
function buildPedroLHair(
  hairMat: THREE.Material,
  outlineMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PedroL_Hair';

  // Sculpted smooth cranium cap
  const capGeo = new THREE.SphereGeometry(0.128, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const cap = addWithOutline(g, capGeo, hairMat, outlineMat, true);
  cap.position.set(0, 0.02, -0.012);
  cap.scale.set(1.03, 1.06, 1.09);

  // Back-swept voluminous Sasuke-style spiky crown & rear spikes (14 locks)
  const backSpikes: Array<[number, number, number, number, number, number, number, number, number]> = [
    // [x, y, z, rx, ry, rz, len, width, curve]
    [0, 0.11, -0.06, -1.25, 0, 0, 0.24, 0.088, 0.045],
    [-0.06, 0.105, -0.055, -1.18, -0.32, 0.28, 0.23, 0.082, 0.04],
    [0.06, 0.105, -0.055, -1.18, 0.32, -0.28, 0.23, 0.082, 0.04],
    [-0.10, 0.07, -0.04, -1.12, -0.62, 0.56, 0.21, 0.076, 0.038],
    [0.10, 0.07, -0.04, -1.12, 0.62, -0.56, 0.21, 0.076, 0.038],
    [0, 0.04, -0.10, -1.62, 0, 0, 0.24, 0.095, 0.035],
    [-0.075, 0.035, -0.09, -1.55, -0.45, 0.42, 0.22, 0.082, 0.035],
    [0.075, 0.035, -0.09, -1.55, 0.45, -0.42, 0.22, 0.082, 0.035],
    [-0.05, -0.02, -0.10, -2.05, -0.25, 0.22, 0.18, 0.074, 0.025],
    [0.05, -0.02, -0.10, -2.05, 0.25, -0.22, 0.18, 0.074, 0.025],
    [0, -0.03, -0.105, -2.28, 0, 0, 0.17, 0.08, 0.02],
    [-0.115, 0.02, -0.02, -0.82, -0.95, 0.85, 0.18, 0.066, 0.03],
    [0.115, 0.02, -0.02, -0.82, 0.95, -0.85, 0.18, 0.066, 0.03],
    [0, 0.135, -0.01, -0.82, 0, 0.08, 0.19, 0.075, 0.035],
  ];

  for (const [x, y, z, rx, ry, rz, len, w, curve] of backSpikes) {
    const lockGeo = createHairLockGeometry(len, w, w * 0.42, curve);
    const lock = addWithOutline(g, lockGeo, hairMat, outlineMat, true);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
  }

  // Irregular anime bangs & side face-framing locks (12 locks matching reference sheet!)
  const frontLocks: Array<[number, number, number, number, number, number, number, number, number]> = [
    // Center irregular sharp bangs over forehead/nose bridge
    [-0.015, 0.105, 0.088, 2.72, -0.08, 0.12, 0.145, 0.052, 0.024],
    [0.032, 0.108, 0.086, 2.66, 0.12, -0.14, 0.138, 0.048, 0.022],
    [-0.056, 0.102, 0.078, 2.74, -0.22, 0.24, 0.152, 0.052, 0.025],
    [0.068, 0.098, 0.074, 2.76, 0.24, -0.26, 0.148, 0.05, 0.024],
    // Long side-framing cheek locks (iconic Sasuke/Pedro L silhouette)
    [-0.102, 0.075, 0.052, 2.86, -0.35, 0.18, 0.215, 0.058, 0.018],
    [0.102, 0.075, 0.052, 2.86, 0.35, -0.18, 0.215, 0.058, 0.018],
    [-0.116, 0.055, 0.02, 2.78, -0.52, 0.28, 0.195, 0.056, 0.022],
    [0.116, 0.055, 0.02, 2.78, 0.52, -0.28, 0.195, 0.056, 0.022],
    // Upper flared side tufts
    [-0.09, 0.115, 0.01, -0.35, -0.6, 0.92, 0.165, 0.062, 0.028],
    [0.09, 0.115, 0.01, -0.35, 0.6, -0.92, 0.165, 0.062, 0.028],
    [-0.042, 0.128, 0.035, -0.28, -0.18, 0.42, 0.15, 0.058, 0.022],
    [0.042, 0.128, 0.035, -0.28, 0.18, -0.42, 0.15, 0.058, 0.022],
  ];

  for (const [x, y, z, rx, ry, rz, len, w, curve] of frontLocks) {
    const lockGeo = createHairLockGeometry(len, w, w * 0.38, curve);
    const lock = addWithOutline(g, lockGeo, hairMat, outlineMat, false);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
  }

  return g;
}

/**
 * Builds a complete 5-finger articulated hand with black fingerless tactical glove & knuckle armor.
 */
function buildArticulated5FingerHand(
  side: -1 | 1,
  skinMat: THREE.Material,
  gloveMat: THREE.Material,
  accentMat: THREE.Material,
  outlineMat: THREE.Material,
): ArticulatedHand5Rig {
  const group = new THREE.Group();
  group.name = side === 1 ? 'PedroL_RightHand' : 'PedroL_LeftHand';

  // Palm wearing black tactical fingerless glove
  const palmGeo = new THREE.BoxGeometry(0.068, 0.078, 0.032, 2, 2, 2);
  const palm = addWithOutline(group, palmGeo, gloveMat, outlineMat, true);
  palm.position.set(0, -0.038, 0.004);

  // Knuckle guard + cyan conductor line
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.018, 0.036), gloveMat);
  knuckle.position.set(0, -0.068, 0.008);
  const cyanStrip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.008, 0.038), accentMat);
  cyanStrip.position.set(0, -0.022, 0.006);
  const wristStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.026, 12), gloveMat);
  wristStrap.position.set(0, 0.006, 0.002);
  group.add(knuckle, cyanStrip, wristStrap);

  const buildFinger = (
    name: string,
    x: number,
    y: number,
    z: number,
    segLen: number,
    rad: number,
    isThumb = false,
  ): ArticulatedFingerRig => {
    const base = new THREE.Group();
    base.name = name;
    base.position.set(x, y, z);

    // Proximal phalanx (half-covered by fingerless glove)
    const proxGlove = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 1.08, rad * 1.02, segLen * 0.45, 7),
      gloveMat,
    );
    proxGlove.position.y = -segLen * 0.22;
    const proxSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad * 0.94, segLen * 0.65, 7),
      skinMat,
    );
    proxSkin.position.y = -segLen * 0.65;
    base.add(proxGlove, proxSkin);

    const tip = new THREE.Group();
    tip.position.set(0, -segLen, 0);
    const distal = new THREE.Mesh(
      new THREE.CapsuleGeometry(rad * 0.86, segLen * 0.55, 4, 7),
      skinMat,
    );
    distal.position.y = -segLen * 0.42;
    tip.add(distal);
    base.add(tip);

    if (isThumb) {
      base.rotation.z = side * -0.58;
      base.rotation.x = 0.24;
    }

    group.add(base);
    return { base, tip };
  };

  const thumb = buildFinger('Thumb', side * -0.034, -0.036, 0.016, 0.026, 0.0095, true);
  const index = buildFinger('Index', side * -0.023, -0.076, 0.008, 0.031, 0.0078);
  const middle = buildFinger('Middle', side * -0.007, -0.078, 0.008, 0.035, 0.008);
  const ring = buildFinger('Ring', side * 0.009, -0.076, 0.006, 0.032, 0.0076);
  const pinky = buildFinger('Pinky', side * 0.024, -0.073, 0.004, 0.026, 0.0068);

  return { group, thumb, index, middle, ring, pinky };
}

/**
 * Sets natural finger curl (0 = open magnetic control palm, 1 = tight boxing fist).
 */
function setHand5Curl(hand: ArticulatedHand5Rig, curl: number, spread = 0, dt = 0.016): void {
  const k = 1 - Math.exp(-16 * dt);
  const baseTarget = curl * 1.38;
  const tipTarget = curl * 1.48;
  const fingers = [hand.index, hand.middle, hand.ring, hand.pinky];
  fingers.forEach((f, idx) => {
    f.base.rotation.x += (baseTarget - f.base.rotation.x) * k;
    f.tip.rotation.x += (tipTarget - f.tip.rotation.x) * k;
    const sp = (idx - 1.5) * spread * 0.14;
    f.base.rotation.z += (sp - f.base.rotation.z) * k;
  });
  hand.thumb.base.rotation.x += ((0.22 + curl * 0.72) - hand.thumb.base.rotation.x) * k;
  hand.thumb.tip.rotation.x += ((curl * 0.95) - hand.thumb.tip.rotation.x) * k;
}

/**
 * Builds the real-time morphing Liquid Iron -> Solid Metallic Spike mesh (Lv. 15).
 * Morph Target 0: Elongated twisting stream.
 * Morph Target 1: Razor-sharp solidified metallic spike/lance.
 */
function buildLiquidIronMorphMesh(): {
  group: THREE.Group;
  mesh: THREE.Mesh;
  coreRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = 'liquid_iron_spike';

  // Base geometry: undulating sphere (liquid ferrofluid droplet)
  const geo = new THREE.SphereGeometry(0.18, 20, 16);
  const pos = geo.attributes.position;
  const count = pos.count;

  const elongatePos = new Float32Array(count * 3);
  const spikePos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 0.001;
    const ny = y / r; // -1..1 along axis
    const ang = Math.atan2(y, x);
    const nz = z / r; // -1..1 forward/back

    // Target 0 (elongating liquid stream along +Z)
    const swirl = Math.sin(nz * 4.5 + ang * 2.0) * 0.035;
    elongatePos[i * 3] = x * 0.68 + swirl;
    elongatePos[i * 3 + 1] = y * 0.68 + Math.cos(nz * 4.0) * 0.025;
    elongatePos[i * 3 + 2] = z * 2.45 + 0.18;

    // Target 1 (solidified razor-sharp faceted iron spike pointing +Z)
    const tipProgress = (nz + 1) * 0.5; // 0 = rear hilt, 1 = needle tip
    const radiusScale =
      tipProgress < 0.25
        ? 0.42 + tipProgress * 1.9
        : Math.max(0.015, (1 - tipProgress) * 1.22);
    // 4-fluted metallic blade cross section
    const flute = 1 + Math.cos(ang * 4) * 0.18;
    spikePos[i * 3] = x * radiusScale * flute * 0.72;
    spikePos[i * 3 + 1] = y * radiusScale * flute * 0.72;
    spikePos[i * 3 + 2] = (tipProgress - 0.18) * 1.48 + ny * 0.01;
  }

  geo.morphAttributes.position = [
    new THREE.BufferAttribute(elongatePos, 3),
    new THREE.BufferAttribute(spikePos, 3),
  ];

  const mat = new THREE.MeshStandardMaterial({
    color: '#1b2230',
    metalness: 0.92,
    roughness: 0.18,
    emissive: '#00a8e8',
    emissiveIntensity: 0.35,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.morphTargetInfluences = [0, 0];
  mesh.castShadow = true;
  group.add(mesh);

  const coreRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.014, 8, 28),
    new THREE.MeshBasicMaterial({
      color: '#38e8ff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(coreRing);

  group.visible = false;
  return { group, mesh, coreRing };
}

/**
 * Builds the Lv. 15 Magnetic Shield (translucent cyan sphere + hex grid + 12 orbiting metal fragments).
 */
function buildMagneticShieldMesh(): {
  group: THREE.Group;
  domeMesh: THREE.Mesh;
  wireMesh: THREE.Mesh;
  shardsGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'magnetic_shield';

  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 24, 18),
    new THREE.MeshBasicMaterial({
      color: '#00c8ff',
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const wireMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.2, 2),
    new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      wireframe: true,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const shardsGroup = new THREE.Group();
  const shardMat = new THREE.MeshStandardMaterial({
    color: '#2d3748',
    metalness: 0.88,
    roughness: 0.22,
    emissive: '#0284c7',
    emissiveIntensity: 0.35,
  });

  for (let i = 0; i < 12; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 12);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const r = 1.24;
    const shard = new THREE.Mesh(
      i % 2 === 0
        ? new THREE.OctahedronGeometry(0.11, 0)
        : new THREE.BoxGeometry(0.18, 0.05, 0.26),
      shardMat,
    );
    shard.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) * 0.85,
      r * Math.sin(phi) * Math.sin(theta),
    );
    shard.lookAt(0, 0, 0);
    shardsGroup.add(shard);
  }

  domeMesh.visible = false;
  wireMesh.visible = false;
  group.add(domeMesh, wireMesh, shardsGroup);
  group.visible = false;
  return { group, domeMesh, wireMesh, shardsGroup };
}

/**
 * Builds the Lv. 100 Planetary Magnetic Sovereignty 3D Planet + Magnetosphere + Auroras.
 */
function buildPlanetarySovereigntyGroup(
  earthTex: THREE.Texture,
): {
  group: THREE.Group;
  planetGlobe: THREE.Mesh;
  magnetosphereGroup: THREE.Group;
  auroraGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'planetary_magnetic_field';

  const planetGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 32, 24),
    new THREE.MeshBasicMaterial({
      map: earthTex,
      transparent: true,
      opacity: 0.9,
    }),
  );
  planetGlobe.position.set(0, 2.2, -4.6);

  // Glowing planet atmosphere rim
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 28, 20),
    new THREE.MeshBasicMaterial({
      color: '#38e8ff',
      transparent: true,
      opacity: 0.22,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  planetGlobe.add(atmo);

  const magnetosphereGroup = new THREE.Group();
  magnetosphereGroup.position.copy(planetGlobe.position);

  const fieldMat = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 12 giant magnetic dipole field lines curving from North Pole to South Pole!
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const reach = i % 2 === 0 ? 4.3 : 3.4;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 24; s++) {
      const u = (s / 24) * Math.PI; // 0 = north pole, PI = south pole
      const rDipole = 2.3 + Math.sin(u) * Math.sin(u) * reach;
      const y = Math.cos(u) * rDipole * 0.72;
      const radial = Math.sin(u) * rDipole;
      pts.push(new THREE.Vector3(Math.cos(angle) * radial, y, Math.sin(angle) * radial));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.028, 5, false), fieldMat);
    magnetosphereGroup.add(tube);
  }

  // Shimmering cyan-emerald magnetic auroras arching across the sky
  const auroraGroup = new THREE.Group();
  const auroraColors = ['#00e5ff', '#34d399', '#38bdf8', '#22d3ee'];
  for (let i = 0; i < 4; i++) {
    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(4.8 + i * 1.15, 0.14, 6, 44, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({
        color: auroraColors[i],
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ribbon.position.set(0, 3.8 + i * 0.55, -2.2);
    ribbon.rotation.set(Math.PI * 0.42, (i - 1.5) * 0.25, 0.18 * (i % 2 === 0 ? 1 : -1));
    auroraGroup.add(ribbon);
  }

  group.add(planetGlobe, magnetosphereGroup, auroraGroup);
  group.visible = false;
  return { group, planetGlobe, magnetosphereGroup, auroraGroup };
}

/**
 * Builds the complete Naruto Storm 3 style 3D model of PEDRO L (1.83m, 78kg, Magnetismo).
 * Smooth cel-shaded anime anatomy, inverted-hull black outlines, 5-finger articulated hands,
 * 8 pure-black-eye facial expressions, Lv.15 Flight/Shield/Morphing Liquid Iron Spike,
 * Lv.40/100 Articulated Magnetic Armor, Lv.50-100 Incandescent Spheres (up to 100 instanced),
 * Lv.85 Urban Magnetic Domain, and Lv.100 Planetary Magnetic Sovereignty.
 */
export function buildPedroLRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'PedroL_Root';

  const gradientMap = createStorm3GradientMap();
  const jacketTex = createPedroLJacketTexture();
  const emblemTex = createNexusEmblemTexture();
  const hairTex = createPedroLHairTexture();
  const earthTex = createPlanetaryEarthTexture();

  const expressionKeys: PedroLExpression[] = [
    'neutro',
    'serio',
    'focado',
    'irritado',
    'gritando',
    'surpreso',
    'determinado',
    'confiante',
    'fechado',
  ];
  const faceTextures = {} as Record<PedroLExpression, THREE.CanvasTexture>;
  for (const key of expressionKeys) {
    faceTextures[key] = createPedroLFaceTexture(key);
  }

  const texturesToDispose: THREE.Texture[] = [
    gradientMap,
    jacketTex,
    emblemTex,
    hairTex,
    earthTex,
    ...Object.values(faceTextures),
  ];

  // Naruto Storm 3 Cel-Shaded Toon Materials
  const outlineMat = createStorm3OutlineMaterial(0.0078, 0x070a12);
  const thinOutlineMat = createStorm3OutlineMaterial(0.0046, 0x070a12);

  const skinMat = new THREE.MeshToonMaterial({
    color: '#efc198',
    gradientMap,
  });
  const faceMat = new THREE.MeshToonMaterial({
    map: faceTextures.serio,
    gradientMap,
  });
  const hairMat = new THREE.MeshToonMaterial({
    map: hairTex,
    color: '#1b2440',
    gradientMap,
  });
  const jacketMat = new THREE.MeshToonMaterial({
    map: jacketTex,
    color: '#ffffff',
    gradientMap,
  });
  const jacketSolidMat = new THREE.MeshToonMaterial({
    color: '#162142',
    gradientMap,
  });
  const shirtBlackMat = new THREE.MeshToonMaterial({
    color: '#10131b',
    gradientMap,
  });
  const shirtWhiteHemMat = new THREE.MeshToonMaterial({
    color: '#d8e0ec',
    gradientMap,
  });
  const pantsMat = new THREE.MeshToonMaterial({
    color: '#111830',
    gradientMap,
  });
  const gloveMat = new THREE.MeshToonMaterial({
    color: '#141720',
    gradientMap,
  });
  const bootMat = new THREE.MeshToonMaterial({
    color: '#121622',
    gradientMap,
  });
  const bootSoleMat = new THREE.MeshToonMaterial({
    color: '#e2e8f0',
    gradientMap,
  });
  const strapWhiteMat = new THREE.MeshToonMaterial({
    color: '#d4dce8',
    gradientMap,
  });
  const cyanTrimMat = new THREE.MeshBasicMaterial({
    color: '#00d8ff',
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: '#f5b82e',
    metalness: 0.78,
    roughness: 0.24,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.22,
  });
  const emblemMat = new THREE.MeshBasicMaterial({
    map: emblemTex,
    transparent: true,
  });

  // Metallic Magnetic Armor materials (Lv.40 & Lv.100)
  const armorPlateMat = new THREE.MeshStandardMaterial({
    color: '#121620',
    metalness: 0.9,
    roughness: 0.22,
    emissive: '#071b2e',
    emissiveIntensity: 0.25,
  });
  const armorSilverEdgeMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.94,
    roughness: 0.16,
  });
  const armorVeinMat = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
  });

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    goldAccentMat,
    silverMetalMat,
    armorPlateMat,
    armorSilverEdgeMat,
  ];
  const armorSections: PedroLArmorSection[] = [];

  const registerArmorSection = (
    parent: THREE.Object3D,
    name: string,
    stageStart: number,
    stageEnd: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    g.visible = false;
    parent.add(g);
    armorSections.push({
      group: g,
      stageStart,
      stageEnd,
      baseScale: new THREE.Vector3(1, 1, 1),
    });
    return g;
  };

  // =========================================================================
  // SKELETON HIERARCHY — 1.83m ATHLETIC ANIME PROPORTIONS (7.5 HEADS)
  // =========================================================================
  const basePelvisY = 0.98;
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  // Pelvis / Tactical Belt & Metallic Buckle
  const hipMesh = addWithOutline(
    pelvis,
    new THREE.CylinderGeometry(0.148, 0.142, 0.17, 16),
    pantsMat,
    outlineMat,
  );
  hipMesh.scale.set(1.12, 1, 0.78);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.048, 18), gloveMat);
  belt.scale.set(1.13, 1, 0.8);
  belt.position.y = 0.06;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.046, 0.025), silverMetalMat);
  buckle.position.set(0, 0.06, 0.125);
  // White undershirt peek along waist (seen clearly on reference turnaround!)
  const whiteHem = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.156, 0.038, 18), shirtWhiteHemMat);
  whiteHem.scale.set(1.1, 1, 0.78);
  whiteHem.position.y = 0.095;
  pelvis.add(belt, buckle, whiteHem);

  // TORSO
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.09, 0);
  pelvis.add(torso);

  // Sculpted athletic V-taper torso using LatheGeometry
  const torsoProfile = [
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.145, 0.12),
    new THREE.Vector2(0.175, 0.28),
    new THREE.Vector2(0.192, 0.42),
    new THREE.Vector2(0.155, 0.50),
    new THREE.Vector2(0.075, 0.53),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 20);
  const torsoMesh = addWithOutline(torso, torsoGeo, jacketMat, outlineMat);
  torsoMesh.scale.set(1.06, 1, 0.68);

  // Black inner undershirt chest panel (center front)
  const innerChest = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.44, 0.04), shirtBlackMat);
  innerChest.position.set(0, 0.28, 0.112);
  torso.add(innerChest);

  // Cyan vertical zipper trims along front lapels
  const cyanStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.46, 0.022), cyanTrimMat);
  cyanStripeL.position.set(-0.048, 0.27, 0.126);
  const cyanStripeR = cyanStripeL.clone();
  cyanStripeR.position.x = 0.048;
  torso.add(cyanStripeL, cyanStripeR);

  // Raised high tactical collar (open front V with luminous cyan upper edge!)
  const collarGeo = new THREE.CylinderGeometry(0.122, 0.112, 0.13, 18, 1, true, Math.PI * 0.26, Math.PI * 1.48);
  const collarMat = new THREE.MeshToonMaterial({
    color: '#131d38',
    gradientMap,
    side: THREE.DoubleSide,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.535, -0.005);
  const collarRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.121, 0.0075, 6, 20, Math.PI * 1.46),
    cyanTrimMat,
  );
  collarRim.rotation.x = Math.PI / 2;
  collarRim.rotation.z = -Math.PI * 0.24;
  collarRim.position.set(0, 0.598, -0.005);
  torso.add(collar, collarRim);

  // Golden Academia Nexus Chest Emblem on Left Chest (front-right in viewer's view = +X)
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.046, 20), emblemMat);
  badge.position.set(0.112, 0.37, 0.132);
  badge.rotation.y = 0.26;
  torso.add(badge);

  // Dynamic Jacket Hem Panels (react to flight & sprint)
  const jacketTails = new THREE.Group();
  jacketTails.position.set(0, 0.05, 0);
  const backHem = addWithOutline(
    jacketTails,
    new THREE.BoxGeometry(0.32, 0.12, 0.036),
    jacketSolidMat,
    thinOutlineMat,
  );
  backHem.position.set(0, -0.04, -0.105);
  const sideHemL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.18), jacketSolidMat);
  sideHemL.position.set(-0.165, -0.04, -0.01);
  const sideHemR = sideHemL.clone();
  sideHemR.position.x = 0.165;
  jacketTails.add(sideHemL, sideHemR);
  torso.add(jacketTails);

  // LV. 40 MAGNETIC ARMOR — TORSO CHESTPLATE (stage 0.44..0.70)
  const armorTorso = registerArmorSection(torso, 'MagneticArmor_Torso', 0.44, 0.7);
  const chestPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.162, 0.42, 8),
    armorPlateMat,
  );
  chestPlate.scale.set(1.06, 1, 0.74);
  chestPlate.position.set(0, 0.30, 0.004);
  const pecL = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.14, 0.065), armorPlateMat);
  pecL.position.set(-0.088, 0.37, 0.135);
  pecL.rotation.y = -0.18;
  const pecR = pecL.clone();
  pecR.position.x = 0.088;
  pecR.rotation.y = 0.18;
  const chestCoreVein = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.32, 0.02), armorVeinMat);
  chestCoreVein.position.set(0, 0.30, 0.166);
  const chestVeinL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.02), armorVeinMat);
  chestVeinL.position.set(-0.085, 0.32, 0.165);
  chestVeinL.rotation.z = 0.25;
  const chestVeinR = chestVeinL.clone();
  chestVeinR.position.x = 0.085;
  chestVeinR.rotation.z = -0.25;
  const armorEmblem = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), emblemMat);
  armorEmblem.position.set(0, 0.38, 0.174);
  const backSpine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.055), armorSilverEdgeMat);
  backSpine.position.set(0, 0.30, -0.155);
  armorTorso.add(chestPlate, pecL, pecR, chestCoreVein, chestVeinL, chestVeinR, armorEmblem, backSpine);

  // LV. 100 SUPREME ARMOR HALOS (behind shoulders when Lv.100 armor is active)
  const armorSupremeHalos = new THREE.Group();
  armorSupremeHalos.name = 'SupremeMagneticArmor_Halos';
  armorSupremeHalos.position.set(0, 0.44, -0.18);
  const haloOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.018, 8, 36),
    armorVeinMat,
  );
  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.012, 8, 28),
    goldAccentMat,
  );
  armorSupremeHalos.add(haloOuter, haloInner);
  armorSupremeHalos.visible = false;
  torso.add(armorSupremeHalos);

  // =========================================================================
  // NECK & SCULPTED ANIME HEAD (FACE UNCOVERED EVEN WITH ARMOR, BLACK EYES ALWAYS!)
  // =========================================================================
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.52, 0);
  torso.add(neck);

  const neckMesh = addWithOutline(
    neck,
    new THREE.CylinderGeometry(0.052, 0.062, 0.105, 14),
    skinMat,
    thinOutlineMat,
  );
  neckMesh.position.y = 0.048;

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.165, 0.008);
  neck.add(head);

  const headGeo = createAnimeHeadGeometry();
  addWithOutline(head, headGeo, skinMat, thinOutlineMat, true);

  // Sculpted Anime Ears
  const earGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.45, 1.35, 0.85);
  earL.position.set(-0.112, -0.006, -0.012);
  const earR = earL.clone();
  earR.position.x = 0.112;
  head.add(earL, earR);

  // Curved Front Face Expression Shell (conforms tightly to front face for crisp 2D anime features!)
  const faceShellGeo = new THREE.SphereGeometry(
    0.1205,
    24,
    18,
    -Math.PI * 0.28 + Math.PI * 0.5,
    Math.PI * 0.56,
    Math.PI * 0.24,
    Math.PI * 0.58,
  );
  const fPos = faceShellGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    let x = fPos.getX(i);
    let y = fPos.getY(i);
    let z = fPos.getZ(i);
    y *= 1.12;
    if (y < 0) {
      const t = Math.min(1, -y / 0.132);
      x *= 1 - t * 0.42;
      z *= 1 - t * 0.14;
      if (z > 0.03 && t > 0.55) {
        y -= (t - 0.55) * 0.025;
        z += (t - 0.55) * 0.014;
      }
    } else {
      z *= 1.04;
    }
    // Tiny outward bias so it never z-fights with head base
    fPos.setXYZ(i, x * 1.008, y * 1.005, z * 1.012);
  }
  faceShellGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(faceShellGeo, faceMat);
  faceMesh.name = 'PedroL_Face';
  head.add(faceMesh);

  // 3D Layered Sasuke-inspired Blue-Black Hair
  const hairGroup = buildPedroLHair(hairMat, thinOutlineMat);
  head.add(hairGroup);

  // =========================================================================
  // ARMS & 5-FINGER ARTICULATED HANDS
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === 1 ? 'RightShoulder' : 'LeftShoulder';
    shoulder.position.set(side * 0.225, 0.46, 0);
    torso.add(shoulder);

    // Shoulder jacket cap + cyan shoulder stripe
    const deltoid = addWithOutline(
      shoulder,
      new THREE.SphereGeometry(0.072, 14, 12),
      jacketSolidMat,
      outlineMat,
    );
    deltoid.scale.set(0.95, 1.08, 0.96);

    const upperArm = addWithOutline(
      shoulder,
      new THREE.CylinderGeometry(0.062, 0.054, 0.27, 14),
      jacketSolidMat,
      outlineMat,
    );
    upperArm.position.y = -0.145;

    // Cyan vertical stripe along outer sleeve (reference turnaround!)
    const sleeveStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.24, 0.026),
      cyanTrimMat,
    );
    sleeveStripe.position.set(side * 0.058, -0.14, 0);
    shoulder.add(sleeveStripe);

    // LV. 40 ARMOR PAULDRON (stage 0.72..0.92)
    const pauldron = registerArmorSection(
      shoulder,
      side === 1 ? 'MagneticArmor_PauldronR' : 'MagneticArmor_PauldronL',
      0.72,
      0.92,
    );
    const padMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorPlateMat,
    );
    padMain.position.set(side * 0.015, 0.02, 0);
    padMain.rotation.z = side * -0.42;
    const padRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.14), armorVeinMat);
    padRim.position.set(side * 0.04, 0.01, 0);
    padRim.rotation.z = side * -0.45;
    pauldron.add(padMain, padRim);

    const elbow = new THREE.Group();
    elbow.name = side === 1 ? 'RightElbow' : 'LeftElbow';
    elbow.position.set(0, -0.275, 0);
    shoulder.add(elbow);

    // Rolled tactical sleeve forearm + cyan band
    const forearm = addWithOutline(
      elbow,
      new THREE.CylinderGeometry(0.052, 0.042, 0.245, 14),
      jacketSolidMat,
      outlineMat,
    );
    forearm.position.y = -0.122;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.045, 0.032, 14), cyanTrimMat);
    cuff.position.y = -0.215;
    elbow.add(cuff);

    // LV. 40 ARMOR BRACER + EXTENDABLE ARM SPIKE (stage 0.68..0.90)
    const bracer = registerArmorSection(
      elbow,
      side === 1 ? 'MagneticArmor_BracerR' : 'MagneticArmor_BracerL',
      0.68,
      0.9,
    );
    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.054, 0.23, 8),
      armorPlateMat,
    );
    guard.position.y = -0.12;
    const bracerVein = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.2, 0.02), armorVeinMat);
    bracerVein.position.set(side * 0.06, -0.12, 0.015);
    const armSpike = new THREE.Mesh(
      new THREE.ConeGeometry(0.034, 0.42, 5),
      armorSilverEdgeMat,
    );
    armSpike.position.set(side * 0.068, -0.24, 0.08);
    armSpike.rotation.x = Math.PI * 0.88;
    armSpike.visible = false;
    bracer.add(guard, bracerVein, armSpike);

    // 5-Finger Articulated Hand
    const hand5 = buildArticulated5FingerHand(side, skinMat, gloveMat, cyanTrimMat, thinOutlineMat);
    hand5.group.position.set(0, -0.252, 0);
    elbow.add(hand5.group);

    return { shoulder, elbow, hand5, armSpike };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Orbiting Metallic Shards around Pedro L's Right Hand (VS Screen & Active Magnetismo)
  const vsHandShards = new THREE.Group();
  vsHandShards.name = 'PedroL_HandShards';
  const handShardMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.9,
    roughness: 0.2,
    emissive: '#00a8e8',
    emissiveIntensity: 0.45,
  });
  for (let i = 0; i < 7; i++) {
    const sh = new THREE.Mesh(
      i % 2 === 0 ? new THREE.OctahedronGeometry(0.026, 0) : new THREE.BoxGeometry(0.048, 0.014, 0.022),
      handShardMat,
    );
    const a = (i / 7) * Math.PI * 2;
    sh.position.set(Math.cos(a) * 0.16, -0.05 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.16);
    vsHandShards.add(sh);
  }
  vsHandShards.visible = false;
  rightArm.hand5.group.add(vsHandShards);

  // =========================================================================
  // LEGS, CARGO POCKETS, WHITE RIGHT-THIGH STRAPS & COMBAT BOOTS
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.name = side === 1 ? 'RightHip' : 'LeftHip';
    hip.position.set(side * 0.105, -0.06, 0);
    pelvis.add(hip);

    // Sculpted Tactical Cargo Thigh
    const thigh = addWithOutline(
      hip,
      new THREE.CylinderGeometry(0.088, 0.072, 0.44, 16),
      pantsMat,
      outlineMat,
    );
    thigh.position.y = -0.22;

    // 3D Side Cargo Pocket + Golden Snap Stud (reference sheet!)
    const pocket = addWithOutline(
      hip,
      new THREE.BoxGeometry(0.036, 0.145, 0.11),
      pantsMat,
      thinOutlineMat,
    );
    pocket.position.set(side * 0.085, -0.22, 0.005);
    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.114), jacketSolidMat);
    pocketFlap.position.set(side * 0.086, -0.16, 0.005);
    const snapStud = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 8), goldAccentMat);
    snapStud.rotation.z = Math.PI / 2;
    snapStud.position.set(side * 0.108, -0.165, 0.005);
    hip.add(pocketFlap, snapStud);

    // Double White Utility Straps on Right Thigh (side === 1 in world -> matches reference turnaround!)
    if (side === -1) {
      // Viewer's left = Pedro's right thigh in +Z facing
      const strap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.022, 16), strapWhiteMat);
      strap1.position.y = -0.15;
      const strap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.08, 0.022, 16), strapWhiteMat);
      strap2.position.y = -0.205;
      hip.add(strap1, strap2);
    }

    // LV. 40 ARMOR THIGH PLATES (stage 0.28..0.46)
    const thighArmor = registerArmorSection(
      hip,
      side === 1 ? 'MagneticArmor_ThighR' : 'MagneticArmor_ThighL',
      0.28,
      0.46,
    );
    const tPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.084, 0.34, 8), armorPlateMat);
    tPlate.position.y = -0.21;
    const tVein = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.30, 0.018), armorVeinMat);
    tVein.position.set(side * 0.092, -0.21, 0.02);
    thighArmor.add(tPlate, tVein);

    const knee = new THREE.Group();
    knee.name = side === 1 ? 'RightKnee' : 'LeftKnee';
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    // Knee pad + Calf + Tall Combat Boot
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), pantsMat);
    kneeCap.position.set(0, 0, 0.012);
    knee.add(kneeCap);

    const shinPants = addWithOutline(
      knee,
      new THREE.CylinderGeometry(0.072, 0.056, 0.21, 14),
      pantsMat,
      outlineMat,
    );
    shinPants.position.y = -0.105;

    // Combat Boot Shaft with Cyan Trim & Straps
    const bootShaft = addWithOutline(
      knee,
      new THREE.CylinderGeometry(0.062, 0.056, 0.24, 14),
      bootMat,
      outlineMat,
    );
    bootShaft.position.y = -0.32;
    const bootCyanBand = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.018, 14), cyanTrimMat);
    bootCyanBand.position.y = -0.23;
    const bootStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.024, 14), gloveMat);
    bootStrap.position.y = -0.36;
    knee.add(bootCyanBand, bootStrap);

    // Foot + Thick White Sculpted Combat Sole + Cyan Side Accent
    const foot = new THREE.Group();
    foot.name = side === 1 ? 'RightFoot' : 'LeftFoot';
    foot.position.set(0, -0.45, 0.035);
    knee.add(foot);

    const bootUpper = addWithOutline(
      foot,
      new THREE.BoxGeometry(0.098, 0.062, 0.215),
      bootMat,
      thinOutlineMat,
    );
    bootUpper.position.set(0, -0.008, 0.015);
    const whiteSole = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.028, 0.228), bootSoleMat);
    whiteSole.position.set(0, -0.048, 0.016);
    const bootAccent = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.014, 0.065), cyanTrimMat);
    bootAccent.position.set(0, -0.012, -0.01);
    foot.add(whiteSole, bootAccent);

    // LV. 40 ARMOR BOOT & GREAVE (stage 0.0..0.30 — ferrofluid rises from the feet first!)
    const greaveArmor = registerArmorSection(
      knee,
      side === 1 ? 'MagneticArmor_GreaveR' : 'MagneticArmor_GreaveL',
      0.0,
      0.3,
    );
    const shinGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.36, 8), armorPlateMat);
    shinGuard.position.y = -0.22;
    const kneeArmor = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), armorSilverEdgeMat);
    kneeArmor.position.set(0, -0.02, 0.065);
    const shinVein = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.32, 0.018), armorVeinMat);
    shinVein.position.set(0, -0.22, 0.075);
    greaveArmor.add(shinGuard, kneeArmor, shinVein);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // COMBAT AURA, CONTACT SHADOW & ALL LEVEL 15–100 MAGNETIC 3D SYSTEMS
  // =========================================================================
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.72, 28),
    new THREE.MeshBasicMaterial({
      color: powerColorHex || PEDRO_L_CONFIG.powerColor,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshBasicMaterial({
      color: '#38e8ff',
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.05;
  root.add(shieldDome);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.25),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Lv. 15 Magnetic Flight Rings
  const flightAura = new THREE.Group();
  flightAura.name = 'magnetic_flight_aura';
  const flightRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.022, 8, 32),
    new THREE.MeshBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flightRingOuter.rotation.x = Math.PI / 2;
  const flightRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.018, 8, 24),
    new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flightRingInner.rotation.x = Math.PI / 2;
  flightRingInner.position.y = 0.14;
  flightAura.add(flightRingOuter, flightRingInner);
  flightAura.visible = false;
  root.add(flightAura);

  // Lv. 15 Liquid Iron -> Solid Spike (Morph Targets)
  const liquidIron = buildLiquidIronMorphMesh();
  root.add(liquidIron.group);

  // Lv. 15 Magnetic Shield
  const magShield = buildMagneticShieldMesh();
  root.add(magShield.group);

  // Lv. 50–100 Incandescent Magnetic Spheres (InstancedMesh up to 100 spheres!)
  const spheresGroup = new THREE.Group();
  spheresGroup.name = 'incandescent_sphere';
  const sphereGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const sphereMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const spheresInstanced = new THREE.InstancedMesh(sphereGeo, sphereMat, 100);
  spheresInstanced.count = 0;
  spheresInstanced.frustumCulled = false;

  const ringGeo = new THREE.TorusGeometry(0.155, 0.012, 6, 18);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spheresRingsInstanced = new THREE.InstancedMesh(ringGeo, ringMat, 100);
  spheresRingsInstanced.count = 0;
  spheresRingsInstanced.frustumCulled = false;
  spheresGroup.add(spheresInstanced, spheresRingsInstanced);
  spheresGroup.visible = false;
  root.add(spheresGroup);

  // Lv. 85 Urban Magnetic Domain (optimized levitating urban metal debris & shockwave rings)
  const urbanDomainGroup = new THREE.Group();
  urbanDomainGroup.name = 'urban_magnetic_domain';
  const urbanDebrisInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.28, 1.05),
    new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.85,
      roughness: 0.34,
      emissive: '#0b1220',
      emissiveIntensity: 0.12,
    }),
    36,
  );
  urbanDebrisInstanced.frustumCulled = false;
  urbanDomainGroup.add(urbanDebrisInstanced);
  const urbanWaveRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const wr = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.45, 36),
      new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    wr.rotation.x = -Math.PI / 2;
    wr.position.y = 0.08 + i * 0.05;
    urbanDomainGroup.add(wr);
    urbanWaveRings.push(wr);
  }
  urbanDomainGroup.visible = false;
  root.add(urbanDomainGroup);

  // Lv. 80 Earthquake Electromagnetic Giant Iron Boulder + Spiraling Debris Pool
  const giantIronSphereGroup = new THREE.Group();
  giantIronSphereGroup.name = 'pedro_l_earthquake_iron_sphere';
  const giantIronSphereMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.08, 1),
    new THREE.MeshStandardMaterial({
      color: 0x2b313c,
      emissive: 0x0b1018,
      emissiveIntensity: 0.14,
      metalness: 0.88,
      roughness: 0.34,
      flatShading: true,
    }),
  );
  giantIronSphereMesh.visible = false;
  giantIronSphereGroup.add(giantIronSphereMesh);

  const earthquakeDebrisInstanced = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({
      color: 0x3a414e,
      emissive: 0x0c111b,
      emissiveIntensity: 0.12,
      metalness: 0.84,
      roughness: 0.38,
      flatShading: true,
    }),
    64,
  );
  earthquakeDebrisInstanced.count = 0;
  earthquakeDebrisInstanced.frustumCulled = false;
  giantIronSphereGroup.add(earthquakeDebrisInstanced);
  giantIronSphereGroup.visible = false;
  root.add(giantIronSphereGroup);

  // Lv. 100 Planetary Magnetic Sovereignty
  const planetary = buildPlanetarySovereigntyGroup(earthTex);
  root.add(planetary.group);

  const state = createPedroLRuntimeState(1);

  const setExpression = (expr: PedroLExpression) => {
    if (state.expression === expr && faceMat.map === faceTextures[expr]) return;
    state.expression = expr;
    faceMat.map = faceTextures[expr];
    faceMat.needsUpdate = true;
  };

  const pedroLRig: PedroLSpecialRig = {
    state,
    faceMat,
    faceTextures,
    hairGroup,
    jacketTails,
    leftHand5: leftArm.hand5,
    rightHand5: rightArm.hand5,
    vsHandShards,
    liquidIronGroup: liquidIron.group,
    liquidIronMesh: liquidIron.mesh,
    liquidIronCoreRing: liquidIron.coreRing,
    magneticShieldGroup: magShield.group,
    shieldDomeMesh: magShield.domeMesh,
    shieldWireMesh: magShield.wireMesh,
    shieldShardsGroup: magShield.shardsGroup,
    armorSections,
    armorArmSpikeL: leftArm.armSpike,
    armorArmSpikeR: rightArm.armSpike,
    armorSupremeHalos,
    armorVeinMaterials: [armorVeinMat],
    armorPlateMaterials: [armorPlateMat, armorSilverEdgeMat],
    spheresGroup,
    spheresInstanced,
    spheresRingsInstanced,
    urbanDomainGroup,
    urbanDebrisInstanced,
    urbanWaveRings,
    giantIronSphereGroup,
    giantIronSphereMesh,
    earthquakeDebrisInstanced,
    planetaryGroup: planetary.group,
    planetGlobe: planetary.planetGlobe,
    magnetosphereGroup: planetary.magnetosphereGroup,
    auroraGroup: planetary.auroraGroup,
    setExpression,
  };

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  };

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand5.group,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand5.group,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    auraRing,
    shieldDome,
    contactShadow,
    flightAura,
    flightRingOuter,
    flightRingInner,
    liquidMetalDrop: liquidIron.mesh,
    metalShield: magShield.group,
    pedroLRig,
    bodyMaterials,
    basePelvisY,
    height: PEDRO_L_CONFIG.heightMeters,
    stance: 'boxer',
    texturesToDispose,
    dispose,
  };
}

/**
 * Updates all Naruto Storm 3 animations, hair/cloth secondary motion, 5-finger articulation,
 * facial expressions (keeping eyes strictly BLACK), and Lv.15–100 3D magnetic VFX on Pedro L.
 */
export function animatePedroLSpecialRig(
  rig: ArticulatedCharacterRig,
  clip: AnimClip,
  elapsed: number,
  dt: number,
  airHeight: number,
  isLevitating: boolean,
  lanceCharge: number,
  metalShieldActive: boolean,
): void {
  const p = rig.pedroLRig;
  if (!p) return;
  const st = p.state;

  // 1. Secondary Hair & Jacket Tail Fluid Physics (reacts to breathing, flight, punches)
  const windFreq = isLevitating || st.isFlying ? 9.5 : clip === 'run' ? 8.2 : 2.8;
  const windAmp = isLevitating || st.isFlying ? 0.075 : clip === 'run' ? 0.055 : 0.014;
  p.hairGroup.rotation.x = Math.sin(elapsed * windFreq) * windAmp - (isLevitating ? 0.06 : 0);
  p.hairGroup.rotation.z = Math.cos(elapsed * windFreq * 0.72) * windAmp * 0.65;
  p.jacketTails.rotation.x =
    (isLevitating || st.isFlying ? 0.24 : clip === 'run' ? 0.18 : 0.03) +
    Math.sin(elapsed * windFreq * 1.1) * windAmp * 1.6;

  // 2. Five-Finger Articulation (Boxing Fist vs Open Magnetic Palm vs VS Confirm Clench)
  const isFist =
    clip === 'punch' ||
    clip === 'heavy' ||
    clip === 'block' ||
    clip === 'victory' ||
    st.vsConfirmed;
  const isCasting =
    clip === 'cast' ||
    clip === 'charge' ||
    st.liquidIronActive ||
    st.spheresActive ||
    st.urbanDomainActive ||
    st.planetaryActive;

  const targetCurlL = isFist ? 0.96 : isCasting ? 0.22 : 0.68;
  const targetCurlR = st.vsConfirmed ? 1.0 : isCasting ? 0.15 : isFist ? 0.98 : 0.65;
  setHand5Curl(p.leftHand5, targetCurlL, isCasting ? 0.7 : 0.1, dt);
  setHand5Curl(p.rightHand5, targetCurlR, isCasting ? 0.85 : 0.1, dt);

  // 3. Automatic Battle Facial Expressions (Eyes ALWAYS PURE BLACK!)
  if (st.cutsceneActive && st.cutsceneType === 'incandescent_spike') {
    p.setExpression('gritando');
  } else if (st.cutsceneActive && st.cutsceneType === 'earthquake_iron_sphere') {
    p.setExpression('determinado');
  } else if (st.planetaryActive && st.planetaryPhase < 0.72) {
    // Steps 1-8 of Lv.100 Planetary Cinematic: eyes calmly closed
    p.setExpression('fechado');
  } else if (st.planetaryActive) {
    // Step 9-10: Pedro snaps open his PURE BLACK EYES!
    p.setExpression('determinado');
  } else if (clip === 'hit' || clip === 'knockdown') {
    p.setExpression('surpreso');
  } else if (clip === 'heavy' || clip === 'cast' || lanceCharge > 0.3) {
    p.setExpression('irritado');
  } else if (clip === 'punch' || clip === 'kick' || clip === 'charge' || st.armorActive) {
    p.setExpression('determinado');
  } else if (clip === 'victory') {
    p.setExpression('confiante');
  } else if (isLevitating || st.isFlying || st.shieldActive || metalShieldActive) {
    p.setExpression('focado');
  }

  // 4. Orbiting Metallic Hand Shards (VS preview & active magnetism)
  if (p.vsHandShards.visible) {
    const children = p.vsHandShards.children;
    const orbitR = st.vsConfirmed ? 0.055 : 0.155;
    const speed = st.vsConfirmed ? 7.5 : 2.6;
    for (let i = 0; i < children.length; i++) {
      const a = elapsed * speed + (i / children.length) * Math.PI * 2;
      const sh = children[i];
      sh.position.x = THREE.MathUtils.damp(sh.position.x, Math.cos(a) * orbitR, 10, dt);
      sh.position.y = THREE.MathUtils.damp(
        sh.position.y,
        -0.06 + Math.sin(a * 1.8 + i) * (st.vsConfirmed ? 0.025 : 0.065),
        10,
        dt,
      );
      sh.position.z = THREE.MathUtils.damp(sh.position.z, Math.sin(a) * orbitR, 10, dt);
      sh.rotation.x += dt * 3.2;
      sh.rotation.y += dt * 4.1;
    }
  }

  // 5. Lv. 15 Liquid Iron -> Solid Metallic Spike + Lv. 60 Incandescent Finisher Cutscene!
  const isIncandescentCutscene = st.cutsceneActive && st.cutsceneType === 'incandescent_spike';
  const effectiveMorph = isIncandescentCutscene ? 1.0 : Math.max(st.liquidIronMorph, lanceCharge);
  const showLiquidIron = isIncandescentCutscene || st.liquidIronActive || lanceCharge > 0.01;
  p.liquidIronGroup.visible = showLiquidIron;
  if (showLiquidIron) {
    const influences = p.liquidIronMesh.morphTargetInfluences!;
    const mat = p.liquidIronMesh.material as THREE.MeshStandardMaterial;

    if (isIncandescentCutscene) {
      const t = st.cutsceneTimer;
      const heat = Math.min(1, t / 2.2);
      const thrustZ = t > 2.15 ? 1.0 + (t - 2.15) * 10.5 : 1.0;
      p.liquidIronGroup.position.set(0.08, 1.4 + airHeight, thrustZ);
      influences[0] = 0;
      influences[1] = 1;
      // High-speed accelerating spin + blazing incandescent thermal glow!
      p.liquidIronMesh.rotation.z += dt * (18 + t * 24);
      const pulse = 1.18 + heat * 0.34 + Math.sin(t * 48) * 0.04;
      p.liquidIronMesh.scale.set(pulse, pulse, 1.25 + heat * 0.25);
      mat.roughness = 0.16;
      mat.emissive.setRGB(1.0, heat * 0.65, heat * 0.35);
      mat.emissiveIntensity = 1.0 + heat * 3.5;

      p.liquidIronCoreRing.rotation.z -= dt * (14 + t * 18);
      const ringMat = p.liquidIronCoreRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setRGB(1.0, 0.45 + heat * 0.5, 0.15 + heat * 0.65);
      const rs = 1.15 + heat * 0.75;
      p.liquidIronCoreRing.scale.set(rs, rs, rs);

      // Dramatic battle-cry thrust stance on right arm
      rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -1.48, 12, dt);
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.18, 12, dt);
    } else {
      p.liquidIronGroup.position.set(0.32, 1.38 + airHeight, 0.66);
      // 0..0.45: liquid blob -> elongating spinning stream; 0.45..1.0: solidifying into sharp spike
      const elongateW = effectiveMorph < 0.5 ? effectiveMorph * 2 : Math.max(0, (1 - effectiveMorph) * 2);
      const spikeW = Math.max(0, (effectiveMorph - 0.35) / 0.65);
      influences[0] = elongateW;
      influences[1] = spikeW;

      // Spin rapidly while transforming, lock crisp orientation once solidified
      p.liquidIronMesh.rotation.z += dt * (effectiveMorph < 0.85 ? 11.0 : 2.2);
      const wobble = (1 - spikeW) * Math.sin(elapsed * 16) * 0.12;
      p.liquidIronMesh.scale.set(1 + wobble, 1 - wobble, 1);

      mat.roughness = THREE.MathUtils.lerp(0.14, 0.24, spikeW);
      mat.emissive.setHex(spikeW > 0.85 ? 0x00e5ff : 0x0284c7);
      mat.emissiveIntensity = 0.25 + spikeW * 0.75;

      const ringMat = p.liquidIronCoreRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(0x00d8ff);
      p.liquidIronCoreRing.rotation.z -= dt * 6.5;
      const rs = 0.75 + spikeW * 0.55;
      p.liquidIronCoreRing.scale.set(rs, rs, rs);
    }
  }

  // 6. Lv. 15 Magnetic Shield (orbiting metallic shards only — no giant blue bubble around Pedro!)
  const shieldOn = st.shieldActive || metalShieldActive;
  st.shieldFormation = THREE.MathUtils.damp(st.shieldFormation, shieldOn ? 1 : 0, 10, dt);
  st.shieldImpactRipple = Math.max(0, st.shieldImpactRipple - dt * 2.8);
  const shieldVisible = st.shieldFormation > 0.04;
  rig.shieldDome.visible = false;
  p.shieldDomeMesh.visible = false;
  p.shieldWireMesh.visible = false;
  p.magneticShieldGroup.visible = shieldVisible;
  if (shieldVisible) {
    p.magneticShieldGroup.position.y = airHeight + 1.04;
    const ripplePulse = 1 + Math.sin(elapsed * 32) * st.shieldImpactRipple * 0.07;
    const s = st.shieldFormation * ripplePulse;
    p.magneticShieldGroup.scale.set(s, s, s);
    p.shieldShardsGroup.rotation.y += dt * (2.8 + st.shieldImpactRipple * 4.5);
    p.shieldShardsGroup.rotation.x = Math.sin(elapsed * 1.4) * 0.16;
  }

  // 7. Lv. 40 Magnetic Armor & Lv. 100 Supreme Armor (Bottom-up ferrofluid climb!)
  const targetArmor = st.armorActive ? 1 : 0;
  st.armorTransformProgress = THREE.MathUtils.damp(st.armorTransformProgress, targetArmor, 3.8, dt);
  const prog = st.armorTransformProgress;

  for (let i = 0; i < p.armorSections.length; i++) {
    const sec = p.armorSections[i];
    const localT = THREE.MathUtils.clamp(
      (prog - sec.stageStart) / Math.max(0.01, sec.stageEnd - sec.stageStart),
      0,
      1,
    );
    // Visual battle damage: lightly flicker outer sections when heavily damaged
    const damagedHide =
      st.armorDamage > 0.65 && i % 3 === 0 && Math.sin(elapsed * 22 + i) > 0.65;
    sec.group.visible = localT > 0.02 && !damagedHide;
    if (sec.group.visible) {
      // Smooth elastic solidification from feet upward
      const s = 0.55 + localT * 0.45;
      sec.group.scale.set(s, localT, s);
    }
  }

  const showArmSpikes = st.armorActive && prog > 0.85 && (clip === 'punch' || clip === 'heavy' || st.liquidIronActive);
  p.armorArmSpikeL.visible = showArmSpikes;
  p.armorArmSpikeR.visible = showArmSpikes;
  p.armorSupremeHalos.visible = st.armorActive && st.armorSupreme && prog > 0.82;
  if (p.armorSupremeHalos.visible) {
    p.armorSupremeHalos.rotation.z += dt * 1.4;
  }

  const veinPulse = 0.72 + Math.sin(elapsed * 6.5) * 0.28;
  p.armorVeinMaterials.forEach((m) => {
    m.color.copy(st.armorSupreme ? _colorCyan : _colorCyan).multiplyScalar(veinPulse);
  });

  // 8. Orbiting Incandescent Spheres disabled per user design
  p.spheresGroup.visible = false;
  p.spheresInstanced.count = 0;
  p.spheresRingsInstanced.count = 0;

  // 9. Lv. 85 Urban Magnetic Domain (city-scale floating vehicles, girders & pulsing rings)
  p.urbanDomainGroup.visible = st.urbanDomainActive;
  if (st.urbanDomainActive) {
    const progU = Math.max(0.2, st.urbanDomainProgress);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + elapsed * 0.32;
      const dist = 3.2 + (i % 6) * 1.45;
      const lift = (0.8 + (i % 5) * 0.95) * progU + Math.sin(elapsed * 2.1 + i) * 0.3;
      _dummy.position.set(Math.cos(a) * dist, lift, Math.sin(a) * dist);
      _dummy.rotation.set(elapsed * 0.6 + i, a + elapsed * 0.4, Math.sin(elapsed + i) * 0.4);
      const isCar = i % 3 === 0;
      _dummy.scale.set(isCar ? 1.45 : 0.45, isCar ? 1.15 : 0.38, isCar ? 1.5 : 2.3);
      _dummy.updateMatrix();
      p.urbanDebrisInstanced.setMatrixAt(i, _dummy.matrix);
    }
    p.urbanDebrisInstanced.instanceMatrix.needsUpdate = true;

    p.urbanWaveRings.forEach((ring, idx) => {
      const phase = ((elapsed * 0.85 + idx * 0.33) % 1);
      const scale = 0.8 + phase * 7.5;
      ring.scale.set(scale, scale, 1);
      const rm = ring.material as THREE.MeshBasicMaterial;
      rm.opacity = (1 - phase) * 0.62;
    });
  }

  // 9.5 Lv. 80 Earthquake Electromagnetic Giant Iron Sphere Cutscene!
  const isEarthquakeCutscene = st.cutsceneActive && st.cutsceneType === 'earthquake_iron_sphere';
  p.giantIronSphereGroup.visible = isEarthquakeCutscene;
  p.giantIronSphereMesh.visible = isEarthquakeCutscene;
  if (isEarthquakeCutscene) {
    const t = st.cutsceneTimer;
    // Arena earthquake tremor during debris extraction phase (t < 1.4s)
    const quakeShake = t < 1.4 ? Math.sin(t * 45) * 0.08 : 0;
    rig.pelvis.position.x = quakeShake * 0.65;

    // Raise hands upward to condense the giant iron sphere
    rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -2.55, 10, dt);
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -2.55, 10, dt);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.35, 10, dt);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.35, 10, dt);

    const sphereY = Math.min(3.2, 1.5 + t * 1.1) + airHeight;
    const sphereZ = t > 1.8 ? 1.0 + (t - 1.8) * 14.0 : 0.8;
    const growScale = THREE.MathUtils.clamp(0.35 + t * 0.55, 0.35, 1.05);
    p.giantIronSphereMesh.position.set(0, sphereY, sphereZ);
    p.giantIronSphereMesh.scale.setScalar(growScale);
    p.giantIronSphereMesh.rotation.y += dt * 7.0;
    p.giantIronSphereMesh.rotation.x += dt * 3.5;

    const maxDebris = 64;
    const activeCount = t > 1.95 ? 0 : Math.min(maxDebris, Math.max(1, Math.floor(t * 36)));
    p.earthquakeDebrisInstanced.count = activeCount;
    for (let i = 0; i < activeCount; i++) {
      const angle = (i / Math.max(1, activeCount)) * Math.PI * 2 + t * 3.0;
      const radius = Math.max(0.2, 2.6 - t * 1.4);
      _dummy.position.set(
        Math.cos(angle) * radius,
        0.3 + Math.sin(t * 4 + i) * 0.5 + t * 0.9,
        0.8 + Math.sin(angle) * radius,
      );
      _dummy.rotation.set(t * 4 + i, t * 5 + i, i);
      _dummy.scale.setScalar(0.7 + (i % 3) * 0.25);
      _dummy.updateMatrix();
      p.earthquakeDebrisInstanced.setMatrixAt(i, _dummy.matrix);
    }
    p.earthquakeDebrisInstanced.instanceMatrix.needsUpdate = true;
  } else {
    p.earthquakeDebrisInstanced.count = 0;
  }

  // 10. Giant blue planetary globe disabled per user design (never render blue globe behind/around Pedro)
  p.planetaryGroup.visible = false;
}
