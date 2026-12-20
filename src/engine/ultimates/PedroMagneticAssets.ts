import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';

export interface PedroCinematicHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
  pedroThermalDistortAlpha: number;
  pedroMagneticPulseAlpha: number;
}

export interface PedroCinematicCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

export interface PedroMetalTextureSuite {
  polishedSteelAlbedo: THREE.CanvasTexture;
  polishedSteelNormal: THREE.CanvasTexture;
  rustedMetalAlbedo: THREE.CanvasTexture;
  rustedMetalNormal: THREE.CanvasTexture;
  rustedMetalRoughness: THREE.CanvasTexture;
  industrialRockAlbedo: THREE.CanvasTexture;
  industrialRockNormal: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  stormSkyTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export interface LiquidIronVialRig {
  root: THREE.Group;
  glassGroup: THREE.Group;
  capGroup: THREE.Group;
  liquidInner: THREE.Mesh;
  liquidMat: THREE.MeshPhysicalMaterial;
  setFill: (fill01: number, wobbleTime: number, wobbleAmp: number) => void;
  dispose: () => void;
}

export interface MorphingIronSpikeRig {
  root: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  heatGlowHalo: THREE.Mesh;
  heatHaloMat: THREE.MeshBasicMaterial;
  /** Smoothly morphs vertex geometry continuously from liquid ferrofluid (0) to 80cm helical iron spike (1). */
  updateMorph: (morph01: number, time: number, heat01: number) => void;
  dispose: () => void;
}

export interface ColossalMetalSphereRig {
  root: THREE.Group;
  coreGroup: THREE.Group;
  orbitRingGroup: THREE.Group;
  sparkLight: THREE.PointLight;
  setCompaction: (compaction01: number, time: number) => void;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function buildNormalMapFromCanvas(heightCanvas: HTMLCanvasElement, strength: number): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;
  const img = octx.createImageData(w, h);
  const dst = img.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-craft procedural PBR textures (Albedo, Normal, Roughness) scaled across
 * the 4 graphics presets ('low' | 'medium' | 'high' | 'ultra').
 */
export function createPedroMetalTextureSuite(quality: GraphicsQualityPreset): PedroMetalTextureSuite {
  const mainRes = quality === 'ultra' ? 1024 : quality === 'high' ? 768 : quality === 'medium' ? 512 : 256;
  const envRes = quality === 'ultra' ? 1024 : quality === 'high' ? 512 : 256;

  // 1. Brushed / Polished Steel with fine directional scratches & machining lines
  const pAlb = document.createElement('canvas');
  pAlb.width = mainRes;
  pAlb.height = mainRes;
  const pCtx = pAlb.getContext('2d')!;
  const pHgt = document.createElement('canvas');
  pHgt.width = mainRes;
  pHgt.height = mainRes;
  const pHCtx = pHgt.getContext('2d')!;

  const pGrad = pCtx.createLinearGradient(0, 0, mainRes, mainRes);
  pGrad.addColorStop(0, '#c8d4e0');
  pGrad.addColorStop(0.5, '#dde6ef');
  pGrad.addColorStop(1, '#9fb0c2');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, mainRes, mainRes);
  pHCtx.fillStyle = '#808080';
  pHCtx.fillRect(0, 0, mainRes, mainRes);

  const brushLines = Math.round(mainRes * 0.55);
  for (let i = 0; i < brushLines; i++) {
    const y = hash2(i, 1.9) * mainRes;
    const bright = i % 2 === 0;
    pCtx.strokeStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(50,65,80,0.16)';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(0, y);
    pCtx.lineTo(mainRes, y + (hash2(i, 4.3) - 0.5) * 4);
    pCtx.stroke();

    pHCtx.strokeStyle = bright ? '#989898' : '#646464';
    pHCtx.beginPath();
    pHCtx.moveTo(0, y);
    pHCtx.lineTo(mainRes, y);
    pHCtx.stroke();
  }

  const polishedSteelAlbedo = new THREE.CanvasTexture(pAlb);
  polishedSteelAlbedo.wrapS = THREE.RepeatWrapping;
  polishedSteelAlbedo.wrapT = THREE.RepeatWrapping;
  polishedSteelAlbedo.colorSpace = THREE.SRGBColorSpace;
  const polishedSteelNormal = buildNormalMapFromCanvas(pHgt, 1.4);

  // 2. Industrial Oxidized / Rusted / Scratched Structural Steel + Roughness Map
  const rAlb = document.createElement('canvas');
  rAlb.width = mainRes;
  rAlb.height = mainRes;
  const rCtx = rAlb.getContext('2d')!;
  const rHgt = document.createElement('canvas');
  rHgt.width = mainRes;
  rHgt.height = mainRes;
  const rHCtx = rHgt.getContext('2d')!;
  const rRgh = document.createElement('canvas');
  rRgh.width = mainRes;
  rRgh.height = mainRes;
  const rRCtx = rRgh.getContext('2d')!;

  rCtx.fillStyle = '#475461';
  rCtx.fillRect(0, 0, mainRes, mainRes);
  rHCtx.fillStyle = '#7c7c7c';
  rHCtx.fillRect(0, 0, mainRes, mainRes);
  rRCtx.fillStyle = '#666666'; // ~0.40 base industrial steel roughness
  rRCtx.fillRect(0, 0, mainRes, mainRes);

  // Panel weld seams & rivets
  const panelStep = mainRes / 4;
  rCtx.strokeStyle = 'rgba(18, 22, 28, 0.72)';
  rCtx.lineWidth = Math.max(2, mainRes * 0.004);
  rHCtx.strokeStyle = '#202020';
  rHCtx.lineWidth = Math.max(2, mainRes * 0.005);
  for (let i = 1; i < 4; i++) {
    const p = i * panelStep;
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(mainRes, p);
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, mainRes);
    rCtx.stroke();

    rHCtx.beginPath();
    rHCtx.moveTo(0, p);
    rHCtx.lineTo(mainRes, p);
    rHCtx.moveTo(p, 0);
    rHCtx.lineTo(p, mainRes);
    rHCtx.stroke();
  }

  // Oxidized rust patches & scorch grime (rougher than bare steel!)
  for (let i = 0; i < 70; i++) {
    const cx = hash2(i, 2.7) * mainRes;
    const cy = hash2(i, 8.1) * mainRes;
    const rad = (0.04 + hash2(i, 5.4) * 0.12) * mainRes;
    const isRust = i % 3 !== 0;
    const g = rCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, isRust ? 'rgba(128, 62, 32, 0.65)' : 'rgba(25, 30, 36, 0.55)');
    g.addColorStop(1, 'rgba(71, 84, 97, 0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();

    // Rust is matte (higher roughness = brighter in roughnessMap)
    const rg = rRCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    rg.addColorStop(0, isRust ? 'rgba(235, 235, 235, 0.85)' : 'rgba(180, 180, 180, 0.6)');
    rg.addColorStop(1, 'rgba(102, 102, 102, 0)');
    rRCtx.fillStyle = rg;
    rRCtx.beginPath();
    rRCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rRCtx.fill();

    const hg = rHCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    hg.addColorStop(0, 'rgba(170, 170, 170, 0.45)');
    hg.addColorStop(1, 'rgba(124, 124, 124, 0)');
    rHCtx.fillStyle = hg;
    rHCtx.beginPath();
    rHCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rHCtx.fill();
  }

  // Bright metallic scratches cutting through rust & paint
  for (let i = 0; i < 45; i++) {
    const x0 = hash2(i * 3, 1.1) * mainRes;
    const y0 = hash2(i * 3, 6.2) * mainRes;
    const ang = hash2(i * 3, 9.4) * Math.PI * 2;
    const len = (0.04 + hash2(i * 3, 3.8) * 0.13) * mainRes;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;

    rCtx.strokeStyle = 'rgba(215, 226, 238, 0.55)';
    rCtx.lineWidth = Math.max(1, mainRes * 0.0022);
    rCtx.beginPath();
    rCtx.moveTo(x0, y0);
    rCtx.lineTo(x1, y1);
    rCtx.stroke();

    rRCtx.strokeStyle = '#202020'; // Bare shiny metal scratch
    rRCtx.beginPath();
    rRCtx.moveTo(x0, y0);
    rRCtx.lineTo(x1, y1);
    rRCtx.stroke();
  }

  const rustedMetalAlbedo = new THREE.CanvasTexture(rAlb);
  rustedMetalAlbedo.wrapS = THREE.RepeatWrapping;
  rustedMetalAlbedo.wrapT = THREE.RepeatWrapping;
  rustedMetalAlbedo.colorSpace = THREE.SRGBColorSpace;
  const rustedMetalNormal = buildNormalMapFromCanvas(rHgt, 2.3);
  const rustedMetalRoughness = new THREE.CanvasTexture(rRgh);
  rustedMetalRoughness.wrapS = THREE.RepeatWrapping;
  rustedMetalRoughness.wrapT = THREE.RepeatWrapping;
  rustedMetalRoughness.colorSpace = THREE.NoColorSpace;

  // 3. Dark Rocky Wasteland Texture + Normal Map
  const rkAlb = document.createElement('canvas');
  rkAlb.width = envRes;
  rkAlb.height = envRes;
  const rkCtx = rkAlb.getContext('2d')!;
  const rkHgt = document.createElement('canvas');
  rkHgt.width = envRes;
  rkHgt.height = envRes;
  const rkHCtx = rkHgt.getContext('2d')!;

  rkCtx.fillStyle = '#2a2e35';
  rkCtx.fillRect(0, 0, envRes, envRes);
  rkHCtx.fillStyle = '#707070';
  rkHCtx.fillRect(0, 0, envRes, envRes);

  for (let i = 0; i < 160; i++) {
    const cx = hash2(i, 4.1) * envRes;
    const cy = hash2(i, 7.9) * envRes;
    const r = (0.025 + hash2(i, 2.3) * 0.095) * envRes;
    const shade = Math.floor(28 + hash2(i, 9.7) * 48);
    rkCtx.fillStyle = `rgba(${shade}, ${shade + 3}, ${shade + 7}, 0.55)`;
    rkCtx.beginPath();
    rkCtx.ellipse(cx, cy, r, r * (0.55 + hash2(i, 6.6) * 0.6), hash2(i, 1.2) * Math.PI, 0, Math.PI * 2);
    rkCtx.fill();

    const hv = Math.floor(40 + hash2(i, 9.7) * 180);
    rkHCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.6)`;
    rkHCtx.beginPath();
    rkHCtx.ellipse(cx, cy, r, r * 0.7, hash2(i, 1.2) * Math.PI, 0, Math.PI * 2);
    rkHCtx.fill();
  }
  // Sharp jagged rock fracture lines
  rkCtx.strokeStyle = 'rgba(10, 12, 16, 0.72)';
  rkHCtx.strokeStyle = '#141414';
  for (let i = 0; i < 28; i++) {
    let x = hash2(i, 3.1) * envRes;
    let y = hash2(i, 5.2) * envRes;
    rkCtx.beginPath();
    rkHCtx.beginPath();
    rkCtx.moveTo(x, y);
    rkHCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2(i * 7 + s, 2.2) - 0.5) * envRes * 0.16;
      y += (hash2(i * 7 + s, 8.8) - 0.5) * envRes * 0.16;
      rkCtx.lineTo(x, y);
      rkHCtx.lineTo(x, y);
    }
    rkCtx.lineWidth = Math.max(1.2, envRes * 0.003);
    rkHCtx.lineWidth = Math.max(1.5, envRes * 0.004);
    rkCtx.stroke();
    rkHCtx.stroke();
  }

  const industrialRockAlbedo = new THREE.CanvasTexture(rkAlb);
  industrialRockAlbedo.wrapS = THREE.RepeatWrapping;
  industrialRockAlbedo.wrapT = THREE.RepeatWrapping;
  industrialRockAlbedo.repeat.set(16, 16);
  industrialRockAlbedo.colorSpace = THREE.SRGBColorSpace;
  const industrialRockNormal = buildNormalMapFromCanvas(rkHgt, 2.8);
  industrialRockNormal.repeat.set(16, 16);

  // 4. Industrial City Cracked Asphalt Street Texture + Normal Map
  const asAlb = document.createElement('canvas');
  asAlb.width = envRes;
  asAlb.height = envRes;
  const asCtx = asAlb.getContext('2d')!;
  const asHgt = document.createElement('canvas');
  asHgt.width = envRes;
  asHgt.height = envRes;
  const asHCtx = asHgt.getContext('2d')!;

  asCtx.fillStyle = '#23272e';
  asCtx.fillRect(0, 0, envRes, envRes);
  asHCtx.fillStyle = '#787878';
  asHCtx.fillRect(0, 0, envRes, envRes);

  // Aggregate grit + oil stains + faded yellow/white urban road markings
  for (let i = 0; i < 240; i++) {
    const cx = hash2(i, 3.3) * envRes;
    const cy = hash2(i, 9.1) * envRes;
    const r = (0.008 + hash2(i, 1.5) * 0.03) * envRes;
    const v = 25 + Math.floor(hash2(i, 4.9) * 32);
    asCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
    asCtx.fillRect(cx, cy, r, r);
    const hv = 65 + Math.floor(hash2(i, 4.9) * 90);
    asHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    asHCtx.fillRect(cx, cy, r, r);
  }
  asCtx.fillStyle = 'rgba(202, 166, 62, 0.42)';
  asCtx.fillRect(envRes * 0.485, 0, envRes * 0.012, envRes);
  asCtx.fillRect(envRes * 0.505, 0, envRes * 0.012, envRes);
  asCtx.fillStyle = 'rgba(205, 212, 220, 0.32)';
  asCtx.fillRect(envRes * 0.08, 0, envRes * 0.015, envRes);
  asCtx.fillRect(envRes * 0.905, 0, envRes * 0.015, envRes);

  const asphaltAlbedo = new THREE.CanvasTexture(asAlb);
  asphaltAlbedo.wrapS = THREE.RepeatWrapping;
  asphaltAlbedo.wrapT = THREE.RepeatWrapping;
  asphaltAlbedo.repeat.set(10, 10);
  asphaltAlbedo.colorSpace = THREE.SRGBColorSpace;
  const asphaltNormal = buildNormalMapFromCanvas(asHgt, 1.9);
  asphaltNormal.repeat.set(10, 10);

  // 5. Brooding Overcast Metallic-Storm Sky Dome
  const skyCan = document.createElement('canvas');
  skyCan.width = 512;
  skyCan.height = 512;
  const sCtx = skyCan.getContext('2d')!;
  const sGrad = sCtx.createLinearGradient(0, 0, 0, 512);
  sGrad.addColorStop(0.0, '#0b1019');
  sGrad.addColorStop(0.28, '#1b2432');
  sGrad.addColorStop(0.54, '#334050');
  sGrad.addColorStop(0.72, '#475569');
  sGrad.addColorStop(1.0, '#12161d');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 65; i++) {
    const cx = (i * 71) % 512;
    const cy = 50 + ((i * 43) % 245);
    const rx = 50 + (i % 5) * 26;
    const ry = 14 + (i % 4) * 9;
    const cg = sCtx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, i % 3 === 0 ? 'rgba(148, 163, 184, 0.34)' : 'rgba(15, 23, 36, 0.56)');
    cg.addColorStop(1, 'rgba(20, 28, 38, 0)');
    sCtx.fillStyle = cg;
    sCtx.beginPath();
    sCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    sCtx.fill();
  }
  const stormSkyTexture = new THREE.CanvasTexture(skyCan);
  stormSkyTexture.colorSpace = THREE.SRGBColorSpace;

  const allTex = [
    polishedSteelAlbedo,
    polishedSteelNormal,
    rustedMetalAlbedo,
    rustedMetalNormal,
    rustedMetalRoughness,
    industrialRockAlbedo,
    industrialRockNormal,
    asphaltAlbedo,
    asphaltNormal,
    stormSkyTexture,
  ];

  return {
    polishedSteelAlbedo,
    polishedSteelNormal,
    rustedMetalAlbedo,
    rustedMetalNormal,
    rustedMetalRoughness,
    industrialRockAlbedo,
    industrialRockNormal,
    asphaltAlbedo,
    asphaltNormal,
    stormSkyTexture,
    dispose: () => {
      for (const t of allTex) t.dispose();
    },
  };
}

/**
 * Builds the detailed 18cm (0.18m) glass vial holding shimmering liquid silver iron
 * with detachable knurled metallic screw-cap & animated internal liquid metal column.
 */
export function buildLiquidIronVial(
  quality: GraphicsQualityPreset,
  textures: PedroMetalTextureSuite,
): LiquidIronVialRig {
  const root = new THREE.Group();
  const glassGroup = new THREE.Group();
  const capGroup = new THREE.Group();
  root.add(glassGroup, capGroup);

  const geoms: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geoms.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const radialSegs = quality === 'ultra' ? 48 : quality === 'high' ? 36 : quality === 'medium' ? 24 : 16;

  // 18cm (0.18m) sculpted borosilicate laboratory vial silhouette via LatheGeometry (y = -0.09 .. +0.09)
  const glassProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.024, -0.09),
    new THREE.Vector2(0.028, -0.084),
    new THREE.Vector2(0.029, -0.072),
    new THREE.Vector2(0.029, 0.036),
    new THREE.Vector2(0.026, 0.05),
    new THREE.Vector2(0.017, 0.062),
    new THREE.Vector2(0.017, 0.078),
    new THREE.Vector2(0.02, 0.081),
    new THREE.Vector2(0.02, 0.086),
    new THREE.Vector2(0.014, 0.086),
    new THREE.Vector2(0.014, 0.062),
    new THREE.Vector2(0.024, 0.044),
    new THREE.Vector2(0.024, -0.074),
    new THREE.Vector2(0.0, -0.078),
  ];
  const glassGeom = trackG(new THREE.LatheGeometry(glassProfile, radialSegs));
  const glassMat = trackM(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff4ff,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassMesh = new THREE.Mesh(glassGeom, glassMat);
  glassMesh.renderOrder = 4;
  glassGroup.add(glassMesh);

  // Subtle metallic tactical collar rings & measurement graduation bands around glass exterior
  const bandMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: textures.polishedSteelAlbedo,
      metalness: 0.88,
      roughness: 0.25,
    }),
  );
  const baseCollar = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.0295, 0.0022, 8, radialSegs)), bandMat);
  baseCollar.rotation.x = Math.PI / 2;
  baseCollar.position.y = -0.076;
  const shoulderCollar = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.0278, 0.0018, 8, radialSegs)), bandMat);
  shoulderCollar.rotation.x = Math.PI / 2;
  shoulderCollar.position.y = 0.042;
  glassGroup.add(baseCollar, shoulderCollar);

  // Subtle etched measurement ticks along the glass barrel
  const tickGeom = trackG(new THREE.TorusGeometry(0.0293, 0.00055, 4, 24, Math.PI * 0.35));
  const tickMat = trackM(new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 }));
  for (let i = 0; i < 5; i++) {
    const tick = new THREE.Mesh(tickGeom, tickMat);
    tick.rotation.x = Math.PI / 2;
    tick.position.y = -0.05 + i * 0.02;
    glassGroup.add(tick);
  }

  // Detachable knurled metallic screw-cap sitting cleanly at y = +0.086
  capGroup.position.set(0, 0.086, 0);
  const capMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: textures.polishedSteelAlbedo,
      normalMap: textures.polishedSteelNormal,
      metalness: 0.94,
      roughness: 0.2,
    }),
  );
  const capBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0215, 0.022, 0.024, radialSegs)), capMat);
  capBody.position.y = 0.004;
  const capTop = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.019, 0.0215, 0.005, radialSegs)), capMat);
  capTop.position.y = 0.0185;
  capGroup.add(capBody, capTop);

  // Knurled grip ribs around the cap
  const ribCount = quality === 'low' ? 10 : 18;
  const ribGeom = trackG(new THREE.BoxGeometry(0.0022, 0.018, 0.0022));
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeom, capMat);
    rib.position.set(Math.cos(a) * 0.0218, 0.004, Math.sin(a) * 0.0218);
    rib.rotation.y = -a;
    capGroup.add(rib);
  }

  // Shimmering internal silver liquid iron volume (deforms & sloshes when magnetically excited!)
  const liqGeom = trackG(new THREE.CylinderGeometry(0.0228, 0.0228, 0.105, Math.min(32, radialSegs), 10));
  const liquidMat = trackM(
    new THREE.MeshPhysicalMaterial({
      color: 0xdce6f0,
      map: textures.polishedSteelAlbedo,
      normalMap: textures.polishedSteelNormal,
      metalness: 0.96,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.12,
    }),
  );
  const liquidInner = new THREE.Mesh(liqGeom, liquidMat);
  liquidInner.position.y = -0.024;
  glassGroup.add(liquidInner);

  const origY = new Float32Array(liqGeom.attributes.position.count);
  const origX = new Float32Array(liqGeom.attributes.position.count);
  const origZ = new Float32Array(liqGeom.attributes.position.count);
  const posAttr = liqGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    origX[i] = posAttr.getX(i);
    origY[i] = posAttr.getY(i);
    origZ[i] = posAttr.getZ(i);
  }

  return {
    root,
    glassGroup,
    capGroup,
    liquidInner,
    liquidMat,
    setFill: (fill01: number, wobbleTime: number, wobbleAmp: number) => {
      const f = clamp01(fill01);
      liquidInner.visible = f > 0.015;
      if (!liquidInner.visible) return;
      liquidInner.scale.y = Math.max(0.05, f);
      liquidInner.position.y = -0.076 + 0.0525 * f;

      for (let i = 0; i < posAttr.count; i++) {
        const y = origY[i];
        const x = origX[i];
        const z = origZ[i];
        const topMask = clamp01((y + 0.0525) / 0.105);
        const ripple =
          wobbleAmp *
          topMask *
          (Math.sin(wobbleTime * 11 + x * 120) * 0.008 + Math.cos(wobbleTime * 9 - z * 110) * 0.006);
        const radialPulse = 1 + wobbleAmp * 0.06 * Math.sin(wobbleTime * 14 + y * 55) * topMask;
        posAttr.setXYZ(i, x * radialPulse, y + ripple, z * radialPulse);
      }
      posAttr.needsUpdate = true;
      liqGeom.computeVertexNormals();
    },
    dispose: () => {
      for (const g of geoms) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * High-poly procedural vertex-morphing 3D mesh that continuously transforms from
 * churning magnetically levitated silver liquid iron (morph = 0) into the razor-sharp
 * 80cm conical iron spike with wider base and deeply carved helical rifling grooves (morph = 1),
 * plus 6-stage progressive magnetic induction heating (silver -> dark steel -> red tip -> red -> orange -> yellow core!).
 */
export function buildMorphingLiquidIronSpike(
  quality: GraphicsQualityPreset,
  textures: PedroMetalTextureSuite,
): MorphingIronSpikeRig {
  const root = new THREE.Group();

  // Ultra: ~32k tris | High: ~20k tris | Medium: ~9k tris | Low: ~3.5k tris
  const uSegs = quality === 'ultra' ? 128 : quality === 'high' ? 96 : quality === 'medium' ? 64 : 36;
  const vSegs = quality === 'ultra' ? 124 : quality === 'high' ? 96 : quality === 'medium' ? 64 : 40;

  const cols = uSegs + 1;
  const vertCount = (vSegs + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= vSegs; i++) {
    const v = i / vSegs; // 0 (rear base) .. 1 (razor front tip)
    for (let j = 0; j <= uSegs; j++) {
      const u = j / uSegs;
      const idx = i * cols + j;
      uvs[idx * 2] = u * 2;
      uvs[idx * 2 + 1] = v * 2;
      colors[idx * 3] = 0.85;
      colors[idx * 3 + 1] = 0.89;
      colors[idx * 3 + 2] = 0.94;
    }
  }

  for (let i = 0; i < vSegs; i++) {
    for (let j = 0; j < uSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures.polishedSteelAlbedo,
    normalMap: textures.polishedSteelNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const mesh = new THREE.Mesh(geom, material);
  root.add(mesh);

  // Subtle incandescent thermal aura cone that blooms around the spike at high heat!
  const haloGeom = new THREE.ConeGeometry(0.14, 0.94, 24, 1, true);
  haloGeom.rotateX(Math.PI / 2);
  const heatHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff7a18,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const heatGlowHalo = new THREE.Mesh(haloGeom, heatHaloMat);
  heatGlowHalo.position.z = 0.03;
  root.add(heatGlowHalo);

  // Scratch colors for zero-GC heat gradient interpolation
  const cSilver = new THREE.Color('#dce6f0');
  const cDarkIron = new THREE.Color('#343c48');
  const cCrimson = new THREE.Color('#dc2626');
  const cOrange = new THREE.Color('#ff6a00');
  const cYellowHot = new THREE.Color('#fff494');
  const cTmp = new THREE.Color();

  const updateMorph = (morph01: number, time: number, heat01: number): void => {
    const m = clamp01(morph01);
    const h = clamp01(heat01);
    const posAttr = geom.attributes.position as THREE.BufferAttribute;
    const colAttr = geom.attributes.color as THREE.BufferAttribute;

    // Length morphs smoothly from ~0.26m swirling ferrofluid blob -> exact 0.80m horizontal iron spike (+Z = tip)!
    const totalLen = THREE.MathUtils.lerp(0.26, 0.8, m);
    const fluidAmp = (1 - m) * 0.032;

    for (let i = 0; i <= vSegs; i++) {
      const v = i / vSegs; // 0 = rear base, 1 = needle tip
      const z = (v - 0.45) * totalLen;

      // Liquid blob radius (organic undulating spheroid)
      const blobSin = Math.sin(v * Math.PI);
      const rBlob = 0.13 * Math.pow(Math.max(0.0001, blobSin), 0.72);

      // 80cm Solid Iron Spike profile: sculpted wider base collar -> sleek conical body -> razor needle tip!
      let rSpike = 0;
      if (v < 0.06) {
        rSpike = 0.068 * Math.pow(v / 0.06, 0.55);
      } else if (v < 0.16) {
        // Sculpted wider magnetic base shoulder with subtle chamfer step
        const b = (v - 0.06) / 0.1;
        rSpike = THREE.MathUtils.lerp(0.068, 0.074, Math.sin(b * Math.PI * 0.65));
      } else {
        const s = (v - 0.16) / 0.84;
        rSpike = 0.074 * Math.pow(1 - s, 1.12);
      }

      const rBase = THREE.MathUtils.lerp(rBlob, rSpike, m);

      // Compute vertex color along spike length for 6-stage progressive magnetic induction heating!
      // Extremities (tip & grooves) glow crimson FIRST before the whole body turns orange and yellow-hot!
      const localHeat = clamp01(h * 1.18 + (v * 0.28 - 0.14) * clamp01(h * 2.5));
      if (localHeat < 0.22) {
        cTmp.copy(cSilver).lerp(cDarkIron, localHeat / 0.22);
      } else if (localHeat < 0.46) {
        cTmp.copy(cDarkIron).lerp(cCrimson, (localHeat - 0.22) / 0.24);
      } else if (localHeat < 0.76) {
        cTmp.copy(cCrimson).lerp(cOrange, (localHeat - 0.46) / 0.3);
      } else {
        cTmp.copy(cOrange).lerp(cYellowHot, (localHeat - 0.76) / 0.24);
      }

      for (let j = 0; j <= uSegs; j++) {
        const u = j / uSegs;
        const theta = u * Math.PI * 2;

        // Liquid magnetic ferrofluid spikes & surface-tension waves when morph < 1
        const liquidWave =
          fluidAmp *
          blobSin *
          (Math.sin(theta * 3 + v * 9 - time * 7.5) * 0.6 +
            Math.cos(theta * 5 - v * 13 + time * 9.2) * 0.4);

        // Deeply carved 6-flute HELICAL RIFLING GROOVES spiraling along the spike shaft (visible in close-up!)
        const grooveMask = m * Math.sin(clamp01((v - 0.08) / 0.88) * Math.PI);
        const helixPhase = theta * 6.0 + v * 26.0;
        const grooveDepth = Math.pow(0.5 + 0.5 * Math.sin(helixPhase), 2.0) * 0.0085 * grooveMask;
        // Subtle hexagonal machined facet bevel near base
        const baseBevel = v < 0.18 ? Math.cos(theta * 6.0) * 0.003 * m : 0;

        const r = Math.max(0.0004, rBase + liquidWave - grooveDepth + baseBevel);
        const idx = i * cols + j;
        posAttr.setXYZ(idx, Math.cos(theta) * r, Math.sin(theta) * r, z);

        // Helical groove valleys glow slightly hotter during induction heating!
        const grooveBoost = grooveDepth * 32 * h;
        colAttr.setXYZ(
          idx,
          Math.min(1, cTmp.r + grooveBoost * 0.35),
          Math.min(1, cTmp.g + grooveBoost * 0.28),
          Math.min(1, cTmp.b + grooveBoost * 0.12),
        );
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geom.computeVertexNormals();

    // Update material emissive incandescence & thermal halo
    if (h < 0.25) {
      material.emissive.setRGB(0, 0, 0);
      material.emissiveIntensity = 0;
      material.roughness = THREE.MathUtils.lerp(0.11, 0.24, h / 0.25);
    } else if (h < 0.55) {
      const k = (h - 0.25) / 0.3;
      material.emissive.set('#dc2626');
      material.emissiveIntensity = k * 0.95;
      material.roughness = 0.22;
    } else if (h < 0.82) {
      const k = (h - 0.55) / 0.27;
      material.emissive.set('#ff6a00');
      material.emissiveIntensity = 0.95 + k * 1.15;
      material.roughness = 0.18;
    } else {
      const k = (h - 0.82) / 0.18;
      material.emissive.set('#ffe46b');
      material.emissiveIntensity = 2.1 + k * 1.3;
      material.roughness = 0.12;
    }

    heatHaloMat.opacity = clamp01((h - 0.45) / 0.55) * 0.42;
    heatHaloMat.color.set(h > 0.82 ? 0xffe46b : 0xff6a00);
    heatGlowHalo.scale.setScalar(0.95 + Math.sin(time * 36) * 0.05);
  };

  // Initialize liquid state
  updateMorph(0, 0, 0);

  return {
    root,
    mesh,
    material,
    heatGlowHalo,
    heatHaloMat,
    updateMorph,
    dispose: () => {
      geom.dispose();
      haloGeom.dispose();
      material.dispose();
      heatHaloMat.dispose();
    },
  };
}

/**
 * Builds a recognizable composite 3D abandoned sedan car (~4.4m long) — NEVER a plain box!
 * Used in both the industrial city streets AND crushed visibly across the 80m Colossal Sphere.
 */
export function buildDetailedCarGeometryGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  glassMat: THREE.Material,
  geomsTracker: THREE.BufferGeometry[],
): THREE.Group {
  const car = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geomsTracker.push(g);
    return g;
  };

  // Sculpted extruded sedan side profile (authentic hood, sloped windshield, roof, trunk & wheel arches!)
  const profile = new THREE.Shape();
  profile.moveTo(-2.15, 0.32);
  profile.lineTo(-2.15, 0.84);
  profile.lineTo(-1.35, 0.96); // long hood
  profile.lineTo(-0.68, 1.48); // front windshield slope
  profile.lineTo(0.75, 1.48); // cabin roof
  profile.lineTo(1.38, 1.0); // rear window slope
  profile.lineTo(2.12, 0.92); // trunk deck
  profile.lineTo(2.15, 0.34);
  profile.lineTo(-2.15, 0.32);
  const bodyGeom = track(
    new THREE.ExtrudeGeometry(profile, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 2,
    }),
  );
  bodyGeom.translate(0, 0, -0.86);
  const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
  car.add(bodyMesh);

  // Dark cabin windshield & side windows band
  const winGeom = track(new THREE.BoxGeometry(1.92, 0.44, 1.78));
  const winMesh = new THREE.Mesh(winGeom, glassMat);
  winMesh.position.set(0.05, 1.2, 0);
  car.add(winMesh);

  // Front & rear steel bumpers
  const bumperGeom = track(new THREE.BoxGeometry(0.2, 0.24, 1.88));
  const fBump = new THREE.Mesh(bumperGeom, darkMat);
  fBump.position.set(-2.16, 0.44, 0);
  const rBump = new THREE.Mesh(bumperGeom, darkMat);
  rBump.position.set(2.16, 0.44, 0);
  car.add(fBump, rBump);

  // 4 Wheels with steel rims
  const wheelGeom = track(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12));
  wheelGeom.rotateX(Math.PI / 2);
  for (const wx of [-1.3, 1.32]) {
    for (const wz of [-0.9, 0.9]) {
      const w = new THREE.Mesh(wheelGeom, darkMat);
      w.position.set(wx, 0.36, wz);
      car.add(w);
    }
  }

  return car;
}

/**
 * Builds a true flanged structural Steel I-Beam geometry (H/I-section cross section!).
 */
export function buildSteelIBeamGeometry(length: number, width: number, height: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const flange = height * 0.16;
  const web = width * 0.14;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, -hh + flange);
  s.lineTo(web, -hh + flange);
  s.lineTo(web, hh - flange);
  s.lineTo(hw, hh - flange);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.lineTo(-hw, hh - flange);
  s.lineTo(-web, hh - flange);
  s.lineTo(-web, -hh + flange);
  s.lineTo(-hw, -hh + flange);
  s.closePath();
  const geom = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
  geom.translate(0, 0, -length * 0.5);
  return geom;
}

/**
 * Builds a twisted jagged scrap metal sheet geometry for realistic metallic storms & sphere crust.
 */
export function buildTwistedPlateGeometry(w: number, h: number): THREE.BufferGeometry {
  const geom = new THREE.BoxGeometry(w, 0.08, h, 4, 1, 4);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const twist = Math.sin(x * 1.4) * Math.cos(z * 1.2) * 0.28 + (x * z) * 0.12;
    pos.setXYZ(i, x, y + twist, z);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the 80-METER DIAMETER (radius 40m) Colossal Compressed Metal Sphere for Pedro Ultimate 2
 * ("Colapso Magnético").
 *
 * NEVER a smooth sphere: composed of a craggy deformed iron armature shell encrusted with
 * hundreds of recognizable 3D crushed cars, interlocking steel I-beams, shipping containers,
 * bent industrial pipes, twisted scrap plates, rebar clusters, and orbiting metallic rings,
 * with live inward compaction animation!
 */
export function buildColossalCompressedMetalSphere(
  quality: GraphicsQualityPreset,
  textures: PedroMetalTextureSuite,
): ColossalMetalSphereRig {
  const root = new THREE.Group();
  const coreGroup = new THREE.Group();
  const orbitRingGroup = new THREE.Group();
  root.add(coreGroup, orbitRingGroup);

  const geoms: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geoms.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials with realistic metallic roughness & rust/paint variety (NO uniform smooth grey!)
  const rustedMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xaab4be,
      map: textures.rustedMetalAlbedo,
      normalMap: textures.rustedMetalNormal,
      roughnessMap: textures.rustedMetalRoughness,
      metalness: 0.78,
      roughness: 0.65,
    }),
  );
  const steelBeamMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x8b98a8,
      map: textures.polishedSteelAlbedo,
      normalMap: textures.polishedSteelNormal,
      metalness: 0.88,
      roughness: 0.34,
    }),
  );
  const darkScrapMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x2c343f,
      normalMap: textures.rustedMetalNormal,
      metalness: 0.82,
      roughness: 0.5,
    }),
  );
  const carPaintMats = [0x8f2d2d, 0x2d4e73, 0x5c6855, 0x9aa3ad, 0x9a6e2d].map((hex) =>
    trackM(
      new THREE.MeshStandardMaterial({
        color: hex,
        normalMap: textures.rustedMetalNormal,
        metalness: 0.62,
        roughness: 0.42,
      }),
    ),
  );
  const carGlassMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.4 }),
  );

  // 1. Craggy, jagged, compacted dark-iron inner core (radius ~36.5m so encrusted objects bring total diameter to 80m!)
  const coreDetail = quality === 'ultra' ? 5 : quality === 'high' ? 4 : quality === 'medium' ? 3 : 2;
  const coreGeom = trackG(new THREE.IcosahedronGeometry(36.2, coreDetail));
  const cPos = coreGeom.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const n1 = Math.sin(vx * 0.24) * Math.cos(vy * 0.22) * Math.sin(vz * 0.25);
    const n2 = Math.cos(vx * 0.6 + vy * 0.55) * 0.5;
    const disp = 1 + n1 * 0.12 + n2 * 0.055;
    cPos.setXYZ(i, vx * disp, vy * disp, vz * disp);
  }
  coreGeom.computeVertexNormals();
  const coreMesh = new THREE.Mesh(coreGeom, rustedMat);
  coreGroup.add(coreMesh);

  // 2. Recognizable Crushed 3D Cars embedded visibly across the 80-meter sphere surface!
  const carCount = quality === 'ultra' ? 44 : quality === 'high' ? 30 : quality === 'medium' ? 18 : 10;
  interface CompactionEntry {
    obj: THREE.Object3D;
    dir: THREE.Vector3;
    baseDist: number;
    spinAxis: THREE.Vector3;
  }
  const animatedParts: CompactionEntry[] = [];

  for (let i = 0; i < carCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / carCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    );
    const car = buildDetailedCarGeometryGroup(carPaintMats[i % carPaintMats.length], darkScrapMat, carGlassMat, geoms);
    // Scale crushed cars noticeably (2.2x) so they read clearly on an 80m colossal sphere from cinematic distance!
    car.scale.set(2.2, 1.85 + (i % 3) * 0.18, 2.1);
    car.position.copy(dir).multiplyScalar(38.0);
    car.lookAt(dir.clone().multiplyScalar(80));
    car.rotateZ((hash2(i, 3.1) - 0.5) * 2.4);
    car.rotateX((hash2(i, 7.2) - 0.5) * 1.1);
    coreGroup.add(car);
    animatedParts.push({
      obj: car,
      dir,
      baseDist: 38.0,
      spinAxis: new THREE.Vector3(hash2(i, 1) - 0.5, hash2(i, 2) - 0.5, hash2(i, 3) - 0.5).normalize(),
    });
  }

  // 3. GPU-Instanced Interlacing Steel I-Beams, Twisted Plates, Shipping Containers, Pipes & Rebar!
  const beamCount = quality === 'ultra' ? 280 : quality === 'high' ? 190 : quality === 'medium' ? 110 : 60;
  const plateCount = quality === 'ultra' ? 360 : quality === 'high' ? 240 : quality === 'medium' ? 140 : 75;
  const containerCount = quality === 'ultra' ? 56 : quality === 'high' ? 38 : quality === 'medium' ? 22 : 12;
  const pipeCount = quality === 'ultra' ? 180 : quality === 'high' ? 120 : quality === 'medium' ? 70 : 40;

  const beamGeom = trackG(buildSteelIBeamGeometry(16, 1.5, 1.8));
  const plateGeom = trackG(buildTwistedPlateGeometry(9.5, 7.2));
  const containerGeom = trackG(new THREE.BoxGeometry(11.5, 4.6, 4.8));
  const pipeGeom = trackG(new THREE.CylinderGeometry(0.65, 0.65, 14, 8));

  const beamInst = new THREE.InstancedMesh(beamGeom, steelBeamMat, beamCount);
  const plateInst = new THREE.InstancedMesh(plateGeom, rustedMat, plateCount);
  const containerInst = new THREE.InstancedMesh(containerGeom, rustedMat, containerCount);
  const pipeInst = new THREE.InstancedMesh(pipeGeom, darkScrapMat, pipeCount);
  beamInst.frustumCulled = false;
  plateInst.frustumCulled = false;
  containerInst.frustumCulled = false;
  pipeInst.frustumCulled = false;

  const populateShell = (
    inst: THREE.InstancedMesh,
    count: number,
    radiusMin: number,
    radiusMax: number,
    seedOff: number,
    tintPalette?: number[],
  ) => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + seedOff);
      const r = THREE.MathUtils.lerp(radiusMin, radiusMax, hash2(i, seedOff));
      dummy.position.set(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r,
        Math.sin(phi) * Math.sin(theta) * r,
      );
      dummy.rotation.set(
        hash2(i, seedOff + 1) * Math.PI * 2,
        hash2(i, seedOff + 2) * Math.PI * 2,
        hash2(i, seedOff + 3) * Math.PI * 2,
      );
      const s = 0.72 + hash2(i, seedOff + 4) * 0.75;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (tintPalette) {
        col.setHex(tintPalette[i % tintPalette.length]);
        inst.setColorAt(i, col);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    coreGroup.add(inst);
  };

  populateShell(beamInst, beamCount, 35.5, 41.8, 11, [0x9aa6b4, 0x6d7885, 0x875842]);
  populateShell(plateInst, plateCount, 36.2, 40.5, 29, [0x7e8a97, 0x6c4c3a, 0x4d5866, 0x9aa3ad]);
  populateShell(containerInst, containerCount, 35.8, 39.2, 47, [0x8c3a2b, 0x2f5375, 0x4b634b, 0x8a6d32]);
  populateShell(pipeInst, pipeCount, 36.5, 42.4, 71);

  // 4. Orbiting Metallic Shards & Welding-Spark Ring Surrounding the 80-Meter Sphere!
  const orbCount = quality === 'ultra' ? 220 : quality === 'high' ? 140 : quality === 'medium' ? 85 : 45;
  const orbGeom = trackG(buildTwistedPlateGeometry(2.4, 1.5));
  const orbInst = new THREE.InstancedMesh(orbGeom, steelBeamMat, orbCount);
  orbInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < orbCount; i++) {
    const ang = (i / orbCount) * Math.PI * 2;
    const bandR = 45 + hash2(i, 99) * 20;
    const elev = (hash2(i, 105) - 0.5) * 34;
    dummy.position.set(Math.cos(ang) * bandR, elev, Math.sin(ang) * bandR);
    dummy.rotation.set(ang, i * 0.7, i * 1.1);
    dummy.scale.setScalar(0.65 + hash2(i, 111) * 1.4);
    dummy.updateMatrix();
    orbInst.setMatrixAt(i, dummy.matrix);
  }
  orbInst.instanceMatrix.needsUpdate = true;
  orbitRingGroup.add(orbInst);

  // Grinding metallic compression sparks light
  const sparkLight = new THREE.PointLight(0xbae6fd, 0, 140);
  root.add(sparkLight);

  return {
    root,
    coreGroup,
    orbitRingGroup,
    sparkLight,
    setCompaction: (compaction01: number, time: number) => {
      const c = clamp01(compaction01);
      // Scale grows cleanly from swirling proto-cluster -> tight 80-meter compacted iron planetoid!
      const radiusFactor = THREE.MathUtils.lerp(1.48, 1.0, Math.pow(c, 0.75));
      coreGroup.scale.setScalar(THREE.MathUtils.lerp(0.32, 1.0, Math.pow(c, 0.62)));
      coreGroup.rotation.y = time * THREE.MathUtils.lerp(1.25, 0.35, c);
      coreGroup.rotation.x = Math.sin(time * 0.8) * 0.14;

      // Crush outer recognizable cars tighter inward as magnetic pressure peaks!
      for (let i = 0; i < animatedParts.length; i++) {
        const entry = animatedParts[i];
        const jit = (1 - c) * Math.sin(time * 18 + i * 2.1) * 1.8;
        entry.obj.position.copy(entry.dir).multiplyScalar(entry.baseDist * radiusFactor + jit);
      }

      orbitRingGroup.rotation.y = -time * 1.45;
      orbitRingGroup.rotation.z = Math.sin(time * 0.6) * 0.28;
      orbitRingGroup.scale.setScalar(THREE.MathUtils.lerp(1.55, 1.0, c));
      sparkLight.intensity = c > 0.2 ? (1.2 + Math.abs(Math.sin(time * 34)) * 2.5) * c : 0;
    },
    dispose: () => {
      for (const g of geoms) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
