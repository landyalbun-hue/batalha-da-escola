import * as THREE from 'three';
import { ArenaId, GraphicsQualityPreset } from '../types/game';
import { applyPS1Material } from './ps1Textures';

export type FacadeVariant =
  | 'modern_day'
  | 'modern_glass'
  | 'night_apt'
  | 'sunset_city'
  | 'ruined'
  | 'anime_shop'
  | 'industrial_wall'
  | 'tech_panel'
  | 'stone_ruin';

export interface ArenaWorldController {
  nearLayer: THREE.Group;
  midLayer: THREE.Group;
  farLayer: THREE.Group;
  update: (dt: number, elapsed: number, excitement: number) => void;
  setQuality: (quality: GraphicsQualityPreset) => void;
  dispose: () => void;
}

// Deterministic pseudo-random helper so every arena looks crafted & stable across reloads
function seededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates crisp, painterly anime architectural facade textures on offscreen canvases.
 */
export function createArchitecturalTexture(variant: FacadeVariant, seed = 17): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRng(seed);

  if (variant === 'modern_day' || variant === 'modern_glass') {
    const isGlass = variant === 'modern_glass';
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isGlass) {
      grad.addColorStop(0, '#4ea3d4');
      grad.addColorStop(0.5, '#2b6cb0');
      grad.addColorStop(1, '#1e3a5f');
    } else {
      grad.addColorStop(0, '#dde6f0');
      grad.addColorStop(0.6, '#c2d0de');
      grad.addColorStop(1, '#9eb0c4');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle anime diagonal sky sheen across glass facades
    ctx.fillStyle = isGlass ? 'rgba(224,242,254,0.22)' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 90);
    ctx.lineTo(256, 20);
    ctx.lineTo(256, 120);
    ctx.lineTo(0, 195);
    ctx.closePath();
    ctx.fill();

    // Horizontal architectural floor slabs & window mullions
    const rows = 12;
    const cols = 6;
    const rowH = 512 / rows;
    const colW = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      // Floor concrete spandrel band
      ctx.fillStyle = isGlass ? '#1e293b' : '#7b8fa6';
      ctx.fillRect(0, y, 256, 7);
      ctx.fillStyle = isGlass ? 'rgba(148,163,184,0.35)' : 'rgba(255,255,255,0.45)';
      ctx.fillRect(0, y + 7, 256, 2);

      for (let col = 0; col < cols; col++) {
        const x = col * colW + 5;
        const w = colW - 10;
        const h = rowH - 14;
        const lit = rand() > 0.72;
        if (isGlass) {
          ctx.fillStyle = lit ? '#bae6fd' : rand() > 0.5 ? '#38bdf8' : '#1d4ed8';
        } else {
          ctx.fillStyle = lit ? '#e0f2fe' : rand() > 0.45 ? '#334155' : '#475569';
        }
        ctx.fillRect(x, y + 10, w, h);
        // Specular diagonal reflection streak inside each pane
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 2, y + 12, Math.max(3, w * 0.25), h - 4);
        // Window frame shadow
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y + 10, w, h);
      }
    }
    // Colorful anime architectural accent trim (DB Sparking Zero style)
    const accentColors = ['#f97316', '#0ea5e9', '#10b981', '#eab308'];
    const accent = accentColors[Math.floor(rand() * accentColors.length)];
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 248, 256, 10);
  } else if (variant === 'sunset_city') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#4c2c52');
    grad.addColorStop(0.55, '#332240');
    grad.addColorStop(1, '#1d182e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    const rows = 14;
    const cols = 6;
    const rowH = 512 / rows;
    const colW = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.fillStyle = '#221830';
      ctx.fillRect(0, y, 256, 5);
      for (let col = 0; col < cols; col++) {
        const x = col * colW + 4;
        const w = colW - 8;
        const h = rowH - 10;
        const roll = rand();
        if (roll > 0.65) {
          ctx.fillStyle = '#fdba74'; // warm sunset reflection
        } else if (roll > 0.42) {
          ctx.fillStyle = '#f59e0b'; // interior amber light
        } else if (roll > 0.22) {
          ctx.fillStyle = '#7c3aed';
        } else {
          ctx.fillStyle = '#1e1b4b';
        }
        ctx.fillRect(x, y + 6, w, h);
        ctx.fillStyle = 'rgba(255,237,213,0.22)';
        ctx.fillRect(x + 1, y + 7, w, 3);
      }
    }
  } else if (variant === 'night_apt') {
    ctx.fillStyle = '#141928';
    ctx.fillRect(0, 0, 256, 512);

    // Textured masonry mortar lines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 512; y += 16) {
      ctx.fillRect(0, y, 256, 2);
    }

    const rows = 10;
    const cols = 5;
    const rowH = 512 / rows;
    const colW = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      // Balcony concrete ledge
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, y + rowH - 10, 256, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, y + rowH - 11, 256, 2);

      for (let col = 0; col < cols; col++) {
        const x = col * colW + 7;
        const w = colW - 14;
        const h = rowH - 20;
        const roll = rand();
        if (roll > 0.68) {
          ctx.fillStyle = '#fde68a'; // warm lit apartment
        } else if (roll > 0.56) {
          ctx.fillStyle = '#fb923c'; // cozy orange room
        } else if (roll > 0.48) {
          ctx.fillStyle = '#67e8f9'; // TV/neon cyan room
        } else if (roll > 0.42) {
          ctx.fillStyle = '#f472b6'; // pink neon reflection
        } else {
          ctx.fillStyle = '#0f172a';
        }
        ctx.fillRect(x, y + 6, w, h);
        // Window mullion cross
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x + w * 0.5 - 1, y + 6, 2, h);
        ctx.fillRect(x, y + 6 + h * 0.5, w, 2);
      }
    }
    // Neon signage stripe near bottom
    const signColor = rand() > 0.5 ? '#ec4899' : '#22d3ee';
    ctx.fillStyle = '#090d16';
    ctx.fillRect(10, 445, 236, 42);
    ctx.strokeStyle = signColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 449, 228, 34);
    ctx.fillStyle = signColor;
    ctx.fillRect(28, 462, 110, 8);
    ctx.fillRect(156, 462, 68, 8);
  } else if (variant === 'anime_shop') {
    // Colorful urban storefront & mid-rise apartments (Naruto Storm / anime street feel)
    ctx.fillStyle = '#e5dccb';
    ctx.fillRect(0, 0, 256, 512);

    // Upper apartments
    for (let r = 0; r < 6; r++) {
      const y = 14 + r * 58;
      ctx.fillStyle = '#9e8f7c';
      ctx.fillRect(0, y + 46, 256, 7);
      for (let col = 0; col < 4; col++) {
        const x = 14 + col * 60;
        ctx.fillStyle = rand() > 0.5 ? '#38bdf8' : '#1e3a5f';
        ctx.fillRect(x, y, 42, 38);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 3, y + 3, 12, 30);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 42, 38);
      }
    }
    // Lower storefront awning + warm display window
    const awningColor = rand() > 0.5 ? '#dc2626' : '#0284c7';
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? awningColor : '#f8fafc';
      ctx.fillRect(i * 32, 372, 32, 26);
    }
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(16, 404, 152, 92);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(182, 404, 58, 98);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 404, 152, 92);
  } else if (variant === 'ruined') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#474340');
    grad.addColorStop(0.5, '#3b3735');
    grad.addColorStop(1, '#262321');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Scorch marks & weathered concrete streaks
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `rgba(15,12,10,${0.18 + rand() * 0.25})`;
      ctx.fillRect(rand() * 220, rand() * 480, 18 + rand() * 45, 30 + rand() * 90);
    }
    const rows = 10;
    const cols = 5;
    const rowH = 512 / rows;
    const colW = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.fillStyle = '#292524';
      ctx.fillRect(0, y, 256, 6);
      for (let col = 0; col < cols; col++) {
        const x = col * colW + 6;
        const w = colW - 12;
        const h = rowH - 14;
        const state = rand();
        if (state > 0.88) {
          ctx.fillStyle = '#ea580c'; // glowing interior fire!
        } else if (state > 0.25) {
          ctx.fillStyle = '#110f0e'; // dark shattered window
        } else {
          ctx.fillStyle = '#57534e'; // broken concrete wall
        }
        ctx.fillRect(x, y + 8, w, h);
      }
    }
    // Cracks
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      let cx = rand() * 256;
      let cy = rand() * 420;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (rand() - 0.5) * 44;
        cy += 18 + rand() * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (variant === 'industrial_wall') {
    ctx.fillStyle = '#24303e';
    ctx.fillRect(0, 0, 256, 512);
    // Corrugated vertical steel ribbing
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = x % 24 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, 0, 6, 512);
    }
    // Glowing multi-pane bluish factory windows in upper half
    for (let row = 0; row < 3; row++) {
      const y = 32 + row * 72;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(18, y, 220, 52);
      ctx.fillStyle = 'rgba(224,242,254,0.65)';
      ctx.fillRect(22, y + 4, 212, 16);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.strokeRect(18, y, 220, 52);
      for (let mx = 54; mx < 230; mx += 36) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(mx, y, 4, 52);
      }
    }
    // Yellow/black industrial hazard stripe near floor
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 464, 256, 22);
    ctx.fillStyle = '#111827';
    for (let sx = -20; sx < 280; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, 464);
      ctx.lineTo(sx + 14, 464);
      ctx.lineTo(sx + 2, 486);
      ctx.lineTo(sx - 12, 486);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 'tech_panel') {
    ctx.fillStyle = '#dbe4ef';
    ctx.fillRect(0, 0, 256, 512);
    // Clean Nexus Academy armored architectural panels
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      ctx.strokeRect(4, y + 4, 248, 56);
    }
    // Glowing cyan diagnostic bands
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22, 138, 212, 118);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 138, 212, 118);
    // Tactical hologram bars
    ctx.fillStyle = '#38bdf8';
    for (let i = 0; i < 6; i++) {
      const h = 24 + Math.floor(rand() * 58);
      ctx.fillRect(38 + i * 30, 244 - h, 18, h);
    }
    // Gold Nexus accent strip
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 320, 256, 12);
  } else {
    // 'stone_ruin'
    ctx.fillStyle = '#5a6258';
    ctx.fillRect(0, 0, 256, 512);
    for (let r = 0; r < 16; r++) {
      const y = r * 32;
      const offset = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const x = col * 64 + offset;
        const shade = 75 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${shade},${shade + 6},${shade - 2})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
    // Moss patches on top & cracks
    for (let m = 0; m < 18; m++) {
      ctx.fillStyle = `rgba(74, 148, 72, ${0.28 + rand() * 0.36})`;
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 512, 12 + rand() * 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds a continuous 360-degree vertex-displaced sculpted mountain ridge ring with
 * atmospheric perspective vertex shading (ZERO simple cones!).
 */
export function createSculptedMountainRing(options: {
  radius: number;
  baseY?: number;
  minHeight: number;
  maxHeight: number;
  segments?: number;
  radialTiers?: number;
  thickness?: number;
  baseColor: string;
  midColor: string;
  peakColor: string;
  seed?: number;
  volcanic?: boolean;
}): THREE.Mesh {
  const {
    radius,
    baseY = -2.5,
    minHeight,
    maxHeight,
    segments = 96,
    radialTiers = 4,
    thickness = 22,
    baseColor,
    midColor,
    peakColor,
    seed = 42,
    volcanic = false,
  } = options;

  const rings = radialTiers + 1;
  const cols = segments + 1;
  const vertCount = rings * cols;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const cBase = new THREE.Color(baseColor);
  const cMid = new THREE.Color(midColor);
  const cPeak = new THREE.Color(peakColor);
  const tmpColor = new THREE.Color();

  const phase1 = (seed % 19) * 0.37;
  const phase2 = (seed % 31) * 0.71;

  // Height profile along the 360° ridge
  const ridgeProfile = (theta: number): number => {
    const n1 = Math.sin(theta * 3 + phase1) * 0.5 + 0.5;
    const n2 = Math.sin(theta * 7 - phase2) * 0.5 + 0.5;
    const n3 = Math.cos(theta * 13 + phase1 * 1.9) * 0.5 + 0.5;
    const n4 = Math.sin(theta * 23 - phase2 * 0.7) * 0.5 + 0.5;
    let combined = n1 * 0.42 + n2 * 0.28 + n3 * 0.19 + n4 * 0.11;
    if (volcanic) {
      // Sharper jagged volcanic crags & caldera rim notches
      combined = Math.pow(combined, 1.35);
    }
    return minHeight + combined * (maxHeight - minHeight);
  };

  for (let r = 0; r < rings; r++) {
    const t = r / radialTiers; // 0 = inner foot, 0.55 = ridge crest, 1.0 = outer back slope
    const ridgeFactor = t <= 0.55 ? t / 0.55 : 1 - (t - 0.55) / 0.45;
    const radOffset = (t - 0.35) * thickness;

    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const theta = (c / segments) * Math.PI * 2;
      const peakH = ridgeProfile(theta);

      // Add sculpted buttress sub-ridges on inner slope so mountains look faceted & three-dimensional
      const cragJitter =
        t > 0.05 && t < 0.95
          ? (Math.sin(theta * 17 + r * 2.1 + phase1) * 0.12 +
              Math.cos(theta * 29 - r * 1.4) * 0.06) *
            peakH
          : 0;
      const radialCrag = Math.sin(theta * 11 + r * 1.3) * (thickness * 0.12) * ridgeFactor;
      const curR = radius + radOffset + radialCrag;

      const h = Math.max(0, peakH * Math.pow(Math.max(0, ridgeFactor), 0.85) + cragJitter);
      const y = baseY + h;

      positions[idx * 3] = Math.cos(theta) * curR;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = Math.sin(theta) * curR;

      const hNorm = THREE.MathUtils.clamp(h / Math.max(1, maxHeight), 0, 1);
      if (hNorm < 0.52) {
        tmpColor.copy(cBase).lerp(cMid, hNorm / 0.52);
      } else {
        tmpColor.copy(cMid).lerp(cPeak, (hNorm - 0.52) / 0.48);
      }
      colors[idx * 3] = tmpColor.r;
      colors[idx * 3 + 1] = tmpColor.g;
      colors[idx * 3 + 2] = tmpColor.b;
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // Face inward toward the arena center
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  return mesh;
}

export interface AnimeSkyscraperOptions {
  width: number;
  depth: number;
  height: number;
  facadeTex: THREE.Texture;
  accentColor?: string;
  trimColor?: string;
  roofStyle?: 'antenna' | 'dome' | 'water_tower' | 'stepped' | 'helipad';
  hasStorefront?: boolean;
  nightGlow?: boolean;
  neonColor?: string;
}

/**
 * Multi-part anime skyscraper inspired by Dragon Ball Sparking Zero & Naruto Storm:
 * stepped podium, textured window tower, cornice ledges, setback upper crown, and rooftop architecture.
 */
export function buildAnimeSkyscraper(opts: AnimeSkyscraperOptions): THREE.Group {
  const {
    width,
    depth,
    height,
    facadeTex,
    accentColor = '#38bdf8',
    trimColor = '#cbd5e1',
    roofStyle = 'stepped',
    hasStorefront = false,
    nightGlow = false,
    neonColor,
  } = opts;

  const bldg = new THREE.Group();

  const facadeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.72,
      metalness: 0.14,
      emissive: nightGlow ? '#1e293b' : '#000000',
      emissiveMap: nightGlow ? facadeTex : null,
      emissiveIntensity: nightGlow ? 0.52 : 0,
      flatShading: false,
    }),
  );
  const trimMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.78, metalness: 0.18, flatShading: true }),
  );
  const accentMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: nightGlow ? accentColor : '#000000',
      emissiveIntensity: nightGlow ? 0.45 : 0,
      roughness: 0.55,
      flatShading: true,
    }),
  );

  // 1. Podium base (wider architectural ground floor)
  const podiumH = Math.min(4.2, height * 0.18);
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.08, podiumH, depth * 1.08),
    trimMat,
  );
  podium.position.y = podiumH * 0.5;
  bldg.add(podium);

  // Storefront awning + glowing display bay if street-level
  if (hasStorefront) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.14, 0.42, depth * 0.34),
      accentMat,
    );
    awning.position.set(0, podiumH * 0.78, depth * 0.54);
    awning.rotation.x = 0.22;
    bldg.add(awning);

    const shopGlass = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.86, podiumH * 0.62, 0.16),
      new THREE.MeshStandardMaterial({
        color: nightGlow ? '#fef3c7' : '#e0f2fe',
        emissive: nightGlow ? '#f59e0b' : '#38bdf8',
        emissiveIntensity: nightGlow ? 0.65 : 0.18,
        roughness: 0.25,
      }),
    );
    shopGlass.position.set(0, podiumH * 0.38, depth * 0.55);
    bldg.add(shopGlass);
  }

  // 2. Main textured tower shaft
  const shaftH = height * 0.68;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, shaftH, depth), facadeMat);
  shaft.position.y = podiumH + shaftH * 0.5;
  bldg.add(shaft);

  // Architectural cornice / balcony bands breaking up vertical monotony
  const bandCount = Math.max(2, Math.floor(shaftH / 8));
  for (let i = 1; i <= bandCount; i++) {
    const bandY = podiumH + (shaftH * i) / (bandCount + 0.25);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.07, 0.55, depth * 1.07),
      i === bandCount ? accentMat : trimMat,
    );
    band.position.y = bandY;
    bldg.add(band);
  }

  // 3. Upper architectural setback tier
  const topY = podiumH + shaftH;
  const upperH = Math.max(2.6, height * 0.18);
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.76, upperH, depth * 0.76),
    facadeMat,
  );
  upper.position.y = topY + upperH * 0.5;
  bldg.add(upper);

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.82, 0.65, depth * 0.82),
    trimMat,
  );
  parapet.position.y = topY + upperH + 0.2;
  bldg.add(parapet);

  const roofTopY = topY + upperH + 0.5;

  // 4. Rooftop signature detail (DB Sparking Zero domes, antennas, water towers, HVACs)
  if (roofStyle === 'dome') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(width, depth) * 0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      accentMat,
    );
    dome.position.y = roofTopY;
    bldg.add(dome);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(width, depth) * 0.34, 0.18, 6, 16),
      trimMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = roofTopY + 0.12;
    bldg.add(ring);
  } else if (roofStyle === 'water_tower') {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.16, width * 0.16, 2.2, 8),
      trimMat,
    );
    tank.position.set(width * 0.18, roofTopY + 2.0, depth * 0.12);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(width * 0.19, 0.9, 8), accentMat);
    cap.position.set(width * 0.18, roofTopY + 3.5, depth * 0.12);
    const legs = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.12, width * 0.18, 1.1, 4),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }),
    );
    legs.position.set(width * 0.18, roofTopY + 0.55, depth * 0.12);
    bldg.add(legs, tank, cap);
  } else if (roofStyle === 'antenna') {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.22, 6.2, 6),
      trimMat,
    );
    spire.position.y = roofTopY + 3.1;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    );
    beacon.position.y = roofTopY + 6.3;
    bldg.add(spire, beacon);
  } else if (roofStyle === 'helipad') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(width, depth) * 0.32, Math.min(width, depth) * 0.34, 0.35, 12),
      trimMat,
    );
    pad.position.y = roofTopY + 0.18;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.min(width, depth) * 0.22, Math.min(width, depth) * 0.28, 14),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = roofTopY + 0.37;
    bldg.add(pad, ring);
  } else {
    // Stepped HVAC mechanical penthouse
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.42, 1.5, depth * 0.36),
      trimMat,
    );
    hvac.position.set(-width * 0.12, roofTopY + 0.75, 0);
    bldg.add(hvac);
  }

  // Optional glowing vertical neon sign board on urban/night buildings
  if (neonColor) {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, Math.min(8, shaftH * 0.45), 1.6),
      new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
    );
    board.position.set(width * 0.5 + 0.55, podiumH + shaftH * 0.48, depth * 0.28);
    bldg.add(board);
  }

  return bldg;
}

/**
 * Partially collapsed ruined skyscraper with broken upper slabs, exposed steel girders, and ember glow.
 */
export function buildRuinedSkyscraper(opts: {
  width: number;
  depth: number;
  height: number;
  ruinTex: THREE.Texture;
  seed?: number;
  burning?: boolean;
}): THREE.Group {
  const { width, depth, height, ruinTex, seed = 9, burning = false } = opts;
  const rand = seededRng(seed);
  const g = new THREE.Group();

  const wallMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: ruinTex,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#44403c',
      roughness: 0.72,
      metalness: 0.55,
      flatShading: true,
    }),
  );
  const slabMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#57534e',
      roughness: 0.95,
      flatShading: true,
    }),
  );

  // Intact lower ruined core
  const lowerH = height * 0.58;
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, depth), wallMat);
  base.position.y = lowerH * 0.5;
  g.add(base);

  // Jagged fractured upper left & right wall shards
  const leftShardH = height * (0.28 + rand() * 0.22);
  const leftShard = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.42, leftShardH, depth * 0.78),
    wallMat,
  );
  leftShard.position.set(-width * 0.26, lowerH + leftShardH * 0.45, -depth * 0.06);
  leftShard.rotation.z = 0.04;
  g.add(leftShard);

  const rightShardH = height * (0.14 + rand() * 0.2);
  const rightShard = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.34, rightShardH, depth * 0.52),
    wallMat,
  );
  rightShard.position.set(width * 0.28, lowerH + rightShardH * 0.42, depth * 0.14);
  rightShard.rotation.z = -0.06;
  g.add(rightShard);

  // Tilted broken concrete floor slab hanging out
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.55, depth * 0.72), slabMat);
  slab.position.set(width * 0.08, lowerH + 1.4, depth * 0.12);
  slab.rotation.set(0.24, 0.08, -0.32);
  g.add(slab);

  // Exposed structural steel I-beams & rebar sticking skyward
  for (let i = 0; i < 6; i++) {
    const bx = (rand() - 0.5) * width * 0.82;
    const bz = (rand() - 0.5) * depth * 0.82;
    const bh = 3.2 + rand() * 5.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, bh, 0.26), steelMat);
    beam.position.set(bx, lowerH + bh * 0.45, bz);
    beam.rotation.set((rand() - 0.5) * 0.35, 0, (rand() - 0.5) * 0.35);
    g.add(beam);
  }

  // Rubble mound at building base
  const rubble = new THREE.Mesh(
    new THREE.DodecahedronGeometry(width * 0.38, 0),
    slabMat,
  );
  rubble.scale.set(1.4, 0.52, 1.2);
  rubble.position.set(0, width * 0.14, depth * 0.46);
  g.add(rubble);

  // Distant interior glow if burning
  if (burning) {
    const fireGlow = new THREE.Mesh(
      new THREE.DodecahedronGeometry(width * 0.26, 0),
      new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.85,
      }),
    );
    fireGlow.position.set(width * 0.08, lowerH * 0.88, depth * 0.25);
    fireGlow.userData.flickerFire = true;
    g.add(fireGlow);
  }

  return g;
}

/**
 * Multi-branch curved organic anime tree with buttress roots & stylized canopy clouds (NO cone trees!).
 */
export function buildOrganicAnimeTree(
  style: 'gnarled_ancient' | 'sakura' | 'lush_oak' | 'layered_cypress',
  scale = 1.0,
  seed = 11,
): THREE.Group {
  const rand = seededRng(seed);
  const tree = new THREE.Group();

  const barkColor =
    style === 'sakura'
      ? '#4b2d26'
      : style === 'gnarled_ancient'
        ? '#3f2e21'
        : '#543825';
  const barkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: barkColor, roughness: 0.94, flatShading: true }),
  );

  let leafDarkHex = '#1f5f35';
  let leafMidHex = '#2e8b4e';
  let leafLightHex = '#5ec468';
  let leafEmissive = '#000000';
  let emissiveInt = 0;

  if (style === 'sakura') {
    leafDarkHex = '#db2777';
    leafMidHex = '#f472b6';
    leafLightHex = '#fbcfe8';
    leafEmissive = '#9d174d';
    emissiveInt = 0.14;
  } else if (style === 'gnarled_ancient') {
    leafDarkHex = '#184e38';
    leafMidHex = '#257d54';
    leafLightHex = '#6ee7b7';
    leafEmissive = '#065f46';
    emissiveInt = 0.12;
  } else if (style === 'layered_cypress') {
    leafDarkHex = '#17493a';
    leafMidHex = '#246c52';
    leafLightHex = '#3c966b';
  }

  const matDark = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: leafDarkHex, roughness: 0.88, flatShading: true }),
  );
  const matMid = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: leafMidHex,
      emissive: leafEmissive,
      emissiveIntensity: emissiveInt * 0.6,
      roughness: 0.84,
      flatShading: true,
    }),
  );
  const matLight = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: leafLightHex,
      emissive: leafEmissive,
      emissiveIntensity: emissiveInt,
      roughness: 0.78,
      flatShading: true,
    }),
  );

  // Flared organic roots
  const rootCount = style === 'gnarled_ancient' ? 5 : 3;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + rand() * 0.4;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.34, 1.8, 5),
      barkMat,
    );
    root.position.set(Math.cos(a) * 0.55, 0.42, Math.sin(a) * 0.55);
    root.rotation.set(Math.sin(a) * 0.68, 0, -Math.cos(a) * 0.68);
    tree.add(root);
  }

  // Curved 2-segment trunk
  const lowerH = style === 'gnarled_ancient' ? 3.4 : 2.6;
  const trunk1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.64, lowerH, 7),
    barkMat,
  );
  trunk1.position.y = lowerH * 0.5;
  trunk1.rotation.z = (rand() - 0.5) * 0.16;
  tree.add(trunk1);

  const upperH = style === 'layered_cypress' ? 3.8 : 2.4;
  const trunk2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.38, upperH, 7),
    barkMat,
  );
  trunk2.position.set(-Math.sin(trunk1.rotation.z) * lowerH * 0.55, lowerH + upperH * 0.42, 0.08);
  trunk2.rotation.z = -trunk1.rotation.z * 0.75 + (rand() - 0.5) * 0.14;
  tree.add(trunk2);

  // Spreading fork branches + asymmetrical sculpted foliage clouds
  const canopyGroup = new THREE.Group();
  canopyGroup.userData.swayCanopy = true;
  canopyGroup.userData.swayPhase = rand() * Math.PI * 2;
  tree.add(canopyGroup);

  const branchCount = style === 'layered_cypress' ? 4 : 5;
  const crownBaseY = lowerH + upperH * 0.65;
  for (let b = 0; b < branchCount; b++) {
    const a = (b / branchCount) * Math.PI * 2 + rand() * 0.35;
    const bLen = (style === 'gnarled_ancient' ? 3.2 : 2.2) + rand() * 0.9;
    const bY = crownBaseY - 0.8 + (b % 3) * 0.65;

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.19, bLen, 5), barkMat);
    branch.position.set(Math.cos(a) * bLen * 0.38, bY + 0.35, Math.sin(a) * bLen * 0.38);
    branch.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
    tree.add(branch);

    const puffR = (style === 'gnarled_ancient' ? 2.1 : 1.55) + rand() * 0.65;
    const puffMat = b % 3 === 0 ? matLight : b % 3 === 1 ? matMid : matDark;
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(puffR, 1), puffMat);
    puff.scale.set(1.22, style === 'layered_cypress' ? 0.62 : 0.78, 1.15);
    puff.position.set(Math.cos(a) * bLen * 0.76, bY + 1.05, Math.sin(a) * bLen * 0.76);
    canopyGroup.add(puff);
  }

  // Crown apex cluster
  const apex = new THREE.Mesh(
    new THREE.DodecahedronGeometry(style === 'gnarled_ancient' ? 2.6 : 1.95, 1),
    matLight,
  );
  apex.scale.set(1.18, 0.82, 1.12);
  apex.position.set(0, crownBaseY + 1.55, 0);
  canopyGroup.add(apex);

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Weathered mossy stone ruin archway with carved keystone, hanging vines & optional guardian statue.
 */
export function buildAncientRuinArch(opts: {
  stoneTex: THREE.Texture;
  scale?: number;
  withStatue?: boolean;
  mossColor?: string;
}): THREE.Group {
  const { stoneTex, scale = 1.0, withStatue = false, mossColor = '#3f8f4d' } = opts;
  const g = new THREE.Group();

  const stoneMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94, flatShading: true }),
  );
  const mossMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: mossColor, roughness: 0.92, flatShading: true }),
  );

  // Two carved stone piers
  for (const side of [-1, 1]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 2.1), stoneMat);
    plinth.position.set(side * 3.1, 0.5, 0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.5), stoneMat);
    pier.position.set(side * 3.1, 4.1, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 1.9), stoneMat);
    cap.position.set(side * 3.1, 7.35, 0);
    g.add(plinth, pier, cap);
  }

  // Segmented arch voussoirs curving overhead
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const angle = Math.PI * (1 - t);
    const ax = Math.cos(angle) * 3.1;
    const ay = 7.4 + Math.sin(angle) * 2.85;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(i === 3 ? 1.5 : 1.25, i === 3 ? 1.55 : 1.15, 1.65),
      stoneMat,
    );
    block.position.set(ax, ay, 0);
    block.rotation.z = angle - Math.PI / 2;
    g.add(block);
  }

  // Overgrown moss pillows & hanging ivy strips
  const mossPositions: [number, number, number, number][] = [
    [-2.4, 8.6, 0.3, 0.95],
    [0.2, 10.4, 0.2, 1.2],
    [2.5, 8.4, -0.2, 0.9],
    [-3.1, 5.1, 0.75, 0.65],
  ];
  for (const [mx, my, mz, mr] of mossPositions) {
    const mp = new THREE.Mesh(new THREE.DodecahedronGeometry(mr, 0), mossMat);
    mp.scale.set(1.3, 0.55, 0.9);
    mp.position.set(mx, my, mz);
    g.add(mp);
  }
  for (let v = 0; v < 5; v++) {
    const vine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.03, 2.2 + (v % 3) * 0.9, 4),
      mossMat,
    );
    vine.position.set(-2.0 + v * 1.0, 8.2 - (v % 2) * 0.5, 0.78);
    g.add(vine);
  }

  // Optional weathered ancient knight guardian statue standing beneath the arch
  if (withStatue) {
    const statue = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 2.0), stoneMat);
    ped.position.y = 0.7;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 2.3, 6), stoneMat);
    torso.position.y = 2.55;
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 0.85), stoneMat);
    shoulders.position.y = 3.55;
    const helm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
    helm.position.y = 4.35;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.14), stoneMat);
    blade.position.set(0, 2.4, 0.62);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 0.2), stoneMat);
    hilt.position.set(0, 3.5, 0.62);
    statue.add(ped, torso, shoulders, helm, blade, hilt);
    g.add(statue);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Industrial machinery bay: steel truss pillars, catwalk deck + safety railings, stairs, pipes, turbine silo.
 */
export function buildIndustrialMachineryBay(opts: {
  wallTex: THREE.Texture;
  width?: number;
  accentColor?: string;
}): THREE.Group {
  const { wallTex, width = 26, accentColor = '#38bdf8' } = opts;
  const g = new THREE.Group();

  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.62, metalness: 0.55, flatShading: true }),
  );
  const railMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55, metalness: 0.35, flatShading: true }),
  );
  const pipeMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5, metalness: 0.65, flatShading: true }),
  );
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });

  // Back textured steel wall with glowing factory windows
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(width, 20, 0.8),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: wallTex,
        emissive: '#1e3a5f',
        emissiveMap: wallTex,
        emissiveIntensity: 0.42,
        roughness: 0.78,
      }),
    ),
  );
  wall.position.set(0, 10, -2.5);
  g.add(wall);

  // Steel H-columns
  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 20, 0.95), steelMat);
    col.position.set(i * (width * 0.22), 10, -1.7);
    g.add(col);
  }

  // Elevated catwalk deck + handrails
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.35, 3.0), steelMat);
  deck.position.set(0, 7.6, -0.4);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.14, 0.14), railMat);
  topRail.position.set(0, 8.95, 1.05);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.1, 0.1), railMat);
  midRail.position.set(0, 8.35, 1.05);
  g.add(deck, topRail, midRail);

  for (let p = -5; p <= 5; p++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.12), railMat);
    post.position.set(p * (width * 0.09), 8.3, 1.05);
    g.add(post);
  }

  // Angled industrial staircase descending from catwalk
  const stairLen = 9.4;
  const stair = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, stairLen), steelMat);
  stair.position.set(width * 0.32, 3.8, 2.2);
  stair.rotation.x = 0.84;
  g.add(stair);

  // Horizontal clustered overhead pipe runs + red valve wheels
  const valveMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5, metalness: 0.4 });
  for (let k = 0; k < 3; k++) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32 - k * 0.05, 0.32 - k * 0.05, width * 0.96, 8),
      pipeMat,
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 12.6 + k * 0.85, -1.1);
    g.add(pipe);
  }
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.09, 6, 12), valveMat);
  valve.position.set(-width * 0.18, 12.6, -0.65);
  g.add(valve);

  // Giant cylindrical pressure turbine/silo machine under the catwalk
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 6.8, 12), pipeMat);
  silo.position.set(-width * 0.26, 3.4, 0.2);
  const siloCore = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.22, 0.65, 12), glowMat);
  siloCore.position.set(-width * 0.26, 4.2, 0.2);
  g.add(silo, siloCore);

  return g;
}

/**
 * Instanced 360° distant urban skyline (2 draw calls total: tower shafts + roof crowns)
 * with atmospheric perspective color desaturation.
 */
export function createInstancedCitySkyline360(
  parent: THREE.Group,
  opts: {
    innerRadius: number;
    outerRadius: number;
    count: number;
    baseY: number;
    minH: number;
    maxH: number;
    facadeTex: THREE.Texture;
    tintColor: string;
    emissiveColor?: string;
    emissiveIntensity?: number;
    seed?: number;
  },
): { shafts: THREE.InstancedMesh; crowns: THREE.InstancedMesh; maxCount: number } {
  const {
    innerRadius,
    outerRadius,
    count,
    baseY,
    minH,
    maxH,
    facadeTex,
    tintColor,
    emissiveColor = '#000000',
    emissiveIntensity = 0,
    seed = 77,
  } = opts;
  const rand = seededRng(seed);

  const shaftGeo = new THREE.BoxGeometry(1, 1, 1);
  const crownGeo = new THREE.BoxGeometry(0.72, 0.18, 0.72);

  const shaftMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: tintColor,
      emissive: emissiveColor,
      emissiveMap: emissiveIntensity > 0 ? facadeTex : null,
      emissiveIntensity,
      roughness: 0.82,
      metalness: 0.12,
    }),
  );
  const crownMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: tintColor,
      roughness: 0.85,
      flatShading: true,
    }),
  );

  const shafts = new THREE.InstancedMesh(shaftGeo, shaftMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const baseC = new THREE.Color(tintColor);

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const distT = Math.pow(rand(), 0.85);
    const radius = innerRadius + distT * (outerRadius - innerRadius);
    const w = 6.5 + rand() * 9.5;
    const d = 6.5 + rand() * 9.5;
    const h = minH + rand() * (maxH - minH) * (0.75 + distT * 0.45);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    dummy.position.set(x, baseY + h * 0.5, z);
    dummy.rotation.set(0, -angle + (rand() - 0.5) * 0.4, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    shafts.setMatrixAt(i, dummy.matrix);

    // Rooftop setback crown
    dummy.position.set(x, baseY + h + h * 0.08, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    // Atmospheric perspective variation per instance
    c.copy(baseC).offsetHSL((rand() - 0.5) * 0.04, -distT * 0.12, (rand() - 0.5) * 0.1);
    shafts.setColorAt(i, c);
    crowns.setColorAt(i, c);
  }
  shafts.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (shafts.instanceColor) shafts.instanceColor.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  parent.add(shafts, crowns);
  return { shafts, crowns, maxCount: count };
}

/**
 * Instanced 360° lush organic forest canopy ring (NO cone trees!).
 */
export function createInstancedForestRing360(
  parent: THREE.Group,
  opts: {
    innerRadius: number;
    outerRadius: number;
    count: number;
    baseY?: number;
    leafColorA: string;
    leafColorB: string;
    trunkColor?: string;
    scaleRange?: [number, number];
    seed?: number;
  },
): { trunks: THREE.InstancedMesh; canopies: THREE.InstancedMesh; maxCount: number } {
  const {
    innerRadius,
    outerRadius,
    count,
    baseY = 0,
    leafColorA,
    leafColorB,
    trunkColor = '#4a3222',
    scaleRange = [0.9, 1.9],
    seed = 51,
  } = opts;
  const rand = seededRng(seed);

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 5.2, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(3.2, 1);

  const trunkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.94, flatShading: true }),
  );
  const canopyMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true }),
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  const dummy = new THREE.Object3D();
  const cA = new THREE.Color(leafColorA);
  const cB = new THREE.Color(leafColorB);
  const tmpC = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const radius = innerRadius + rand() * (outerRadius - innerRadius);
    const sc = scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    dummy.position.set(x, baseY + 2.5 * sc, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, baseY + 5.8 * sc, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * (1.1 + rand() * 0.25), sc * (0.72 + rand() * 0.2), sc * (1.1 + rand() * 0.25));
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);

    tmpC.copy(cA).lerp(cB, rand());
    canopies.setColorAt(i, tmpC);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;

  parent.add(trunks, canopies);
  return { trunks, canopies, maxCount: count };
}

/**
 * Layered sculpted anime cloud ring circling 360° at high altitude.
 */
export function createCloudRing360(
  parent: THREE.Group,
  opts: {
    radius: number;
    y: number;
    count?: number;
    color: string;
    emissive?: string;
    opacity?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    radius,
    y,
    count = 16,
    color,
    emissive = '#000000',
    opacity = 0.88,
    seed = 29,
  } = opts;
  const rand = seededRng(seed);
  const ring = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: emissive !== '#000000' ? 0.35 : 0,
    roughness: 0.95,
    flatShading: true,
    transparent: opacity < 0.99,
    opacity,
  });

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.15;
    const r = radius + (rand() - 0.5) * 18;
    const cloud = new THREE.Group();
    cloud.position.set(Math.cos(angle) * r, y + (rand() - 0.5) * 8, Math.sin(angle) * r);
    cloud.rotation.y = -angle;

    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const sz = 4.2 + rand() * 4.5;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 1), mat);
      puff.scale.set(1.65, 0.52, 0.95);
      puff.position.set((p - (puffs - 1) * 0.5) * 5.2, (rand() - 0.5) * 1.4, (rand() - 0.5) * 2.2);
      cloud.add(puff);
    }
    ring.add(cloud);
  }

  parent.add(ring);
  return ring;
}

/**
 * Builds the bespoke 3-layer 360° background architecture (Near / Mid / Far) for every
 * one of the 14 arenas, preserving combat bounds & mechanics 100%.
 */
export function buildArena3LayerWorld(
  id: ArenaId,
  parentGroup: THREE.Group,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
): ArenaWorldController {
  const worldRoot = new THREE.Group();
  worldRoot.name = `World3Layer_${id}`;
  const nearLayer = new THREE.Group();
  nearLayer.name = `NearLayer_${id}`;
  const midLayer = new THREE.Group();
  midLayer.name = `MidLayer_${id}`;
  const farLayer = new THREE.Group();
  farLayer.name = `FarLayer_${id}`;
  worldRoot.add(nearLayer, midLayer, farLayer);
  parentGroup.add(worldRoot);

  const ownedTextures: THREE.Texture[] = [];
  const registerTex = (v: FacadeVariant, seed: number): THREE.CanvasTexture => {
    const t = createArchitecturalTexture(v, seed);
    ownedTextures.push(t);
    return t;
  };

  const instancedScalers: Array<{ mesh: THREE.InstancedMesh; maxCount: number }> = [];
  const cloudRings: Array<{ group: THREE.Group; speed: number }> = [];
  const flowingStrips: Array<{ mesh: THREE.Mesh; baseY: number; speed: number; phase: number }> = [];
  const floatingObjects: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; rotY: number }> = [];
  const sweepingBeams: Array<{ obj: THREE.Object3D; baseZ: number; amp: number; speed: number; phase: number }> = [];
  const swayNodes: THREE.Object3D[] = [];
  const fireNodes: THREE.Object3D[] = [];

  const maxSpan = Math.max(
    Math.abs(bounds.minX),
    Math.abs(bounds.maxX),
    Math.abs(bounds.minZ),
    Math.abs(bounds.maxZ),
  );

  // =========================================================================
  // 1. GRAND TOURNAMENT — Colossal 360° stadium rim, banners, jumbotrons, twilight mountains
  // =========================================================================
  if (id === 'grand_tournament') {
    const wallMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#3b4559', roughness: 0.82, flatShading: true }),
    );
    const goldMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45, metalness: 0.45, flatShading: true }),
    );
    const bannerMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const screenMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

    // Mid layer: soaring outer coliseum arched upper rim & grand jumbotron billboards 360°
    const arches = 24;
    const outerR = Math.max(36, maxSpan + 17);
    for (let i = 0; i < arches; i++) {
      const a = (i / arches) * Math.PI * 2;
      const x = Math.cos(a) * outerR;
      const z = Math.sin(a) * outerR;

      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 17, 3.0), wallMat);
      pier.position.set(x, 12.5, z);
      pier.rotation.y = -a;
      midLayer.add(pier);

      // Crown lintel connecting arches
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, (Math.PI * 2 * outerR) / arches + 0.6), wallMat);
      lintel.position.set(x, 21.4, z);
      lintel.rotation.y = -a;
      midLayer.add(lintel);

      // Fluttering Nexus championship banners every other bay
      if (i % 2 === 0) {
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 7.2), bannerMat);
        banner.position.set(Math.cos(a) * (outerR - 1.9), 15.5, Math.sin(a) * (outerR - 1.9));
        banner.rotation.y = -a - Math.PI / 2;
        banner.userData.swayPhase = i * 0.7;
        swayNodes.push(banner);
        midLayer.add(banner);
      }

      // 4 colossal lattice floodlight towers & elevated jumbotron scoreboards
      if (i % 6 === 0) {
        const towerG = new THREE.Group();
        towerG.position.set(Math.cos(a) * (outerR + 3.5), 14, Math.sin(a) * (outerR + 3.5));
        towerG.rotation.y = -a;
        const mast = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 1.6), wallMat);
        mast.position.y = 11;
        const lightBank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.8, 8.8), goldMat);
        lightBank.position.set(-1.1, 21.8, 0);
        const lamps = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 3.0, 8.0),
          new THREE.MeshBasicMaterial({ color: '#fef9c3' }),
        );
        lamps.position.set(-1.85, 21.8, 0);
        towerG.add(mast, lightBank, lamps);
        midLayer.add(towerG);
      } else if (i % 6 === 3) {
        const jumbo = new THREE.Group();
        jumbo.position.set(Math.cos(a) * (outerR - 0.5), 24.5, Math.sin(a) * (outerR - 0.5));
        jumbo.rotation.y = -a;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.2, 12.6), wallMat);
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.1, 11.4), screenMat);
        scr.position.x = -0.6;
        jumbo.add(frame, scr);
        midLayer.add(jumbo);
      }
    }

    // Far layer: 360° sculpted twilight mountain range & warm sunset clouds
    farLayer.add(
      createSculptedMountainRing({
        radius: 105,
        baseY: -4,
        minHeight: 16,
        maxHeight: 46,
        baseColor: '#2d2645',
        midColor: '#563963',
        peakColor: '#c06c59',
        seed: 101,
      }),
    );
    farLayer.add(
      createSculptedMountainRing({
        radius: 145,
        baseY: -4,
        minHeight: 28,
        maxHeight: 68,
        baseColor: '#3a2d54',
        midColor: '#6d476c',
        peakColor: '#f59e0b',
        seed: 109,
      }),
    );
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 95,
        y: 44,
        count: 14,
        color: '#fda4af',
        emissive: '#9a3412',
        opacity: 0.82,
        seed: 12,
      }),
      speed: 0.008,
    });
  }

  // =========================================================================
  // 2. INDUSTRIAL — Steel trusses, catwalks, stairs, clustered pipes, giant machinery, blue skylights
  // =========================================================================
  else if (id === 'industrial') {
    const indTex = registerTex('industrial_wall', 22);
    const bayRadius = Math.max(25, maxSpan + 6.5);

    // 4 richly detailed industrial machinery bays wrapping the entire interior hall
    const bayConfigs: Array<[number, number, number]> = [
      [0, -bayRadius, 0],
      [0, bayRadius, Math.PI],
      [-bayRadius, 0, Math.PI / 2],
      [bayRadius, 0, -Math.PI / 2],
    ];
    for (const [bx, bz, rotY] of bayConfigs) {
      const bay = buildIndustrialMachineryBay({
        wallTex: indTex,
        width: bayRadius * 2.05,
        accentColor: '#38bdf8',
      });
      bay.position.set(bx, 0, bz);
      bay.rotation.y = rotY;
      midLayer.add(bay);
    }

    // Overhead pitched steel roof trusses & glowing cyan industrial skylight strips
    const trussMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.68, metalness: 0.5, flatShading: true }),
    );
    const skylightMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
    for (let z = -bayRadius + 4; z <= bayRadius - 4; z += 11) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(bayRadius * 2.05, 0.9, 0.7), trussMat);
      beam.position.set(0, 19.6, z);
      const skylight = new THREE.Mesh(new THREE.BoxGeometry(bayRadius * 1.4, 0.35, 1.8), skylightMat);
      skylight.position.set(0, 20.3, z + 4.5);
      farLayer.add(beam, skylight);
    }
  }

  // =========================================================================
  // 3. ROOFTOP ACADEMY — Vertigo high-altitude 360° sunset city below, ocean, coastal peaks, clouds
  // =========================================================================
  else if (id === 'rooftop_academy') {
    const sunsetTex = registerTex('sunset_city', 31);
    const glassTex = registerTex('modern_glass', 37);

    // Near/Mid layer: detailed multi-tier neighboring skyscrapers rising from far below (y = -32!)
    const nearTowers: Array<[number, number, number, number, number, 'antenna' | 'dome' | 'water_tower' | 'helipad']> = [
      [-34, -36, 13, 12, 46, 'antenna'],
      [36, -34, 14, 13, 52, 'helipad'],
      [-40, 12, 12, 12, 40, 'water_tower'],
      [42, 18, 13, 14, 44, 'dome'],
      [0, -48, 16, 14, 58, 'antenna'],
      [-26, 40, 12, 11, 36, 'water_tower'],
      [28, 42, 14, 12, 42, 'helipad'],
    ];
    for (let i = 0; i < nearTowers.length; i++) {
      const [tx, tz, w, d, h, roofStyle] = nearTowers[i];
      const tower = buildAnimeSkyscraper({
        width: w,
        depth: d,
        height: h,
        facadeTex: i % 2 === 0 ? sunsetTex : glassTex,
        accentColor: i % 2 === 0 ? '#f97316' : '#38bdf8',
        trimColor: '#475569',
        roofStyle,
        nightGlow: true,
      });
      tower.position.set(tx, -30, tz);
      midLayer.add(tower);
    }

    // Far layer: sprawling 360° instanced sunset city far below the rooftop (true sense of altitude!)
    const city = createInstancedCitySkyline360(farLayer, {
      innerRadius: 48,
      outerRadius: 122,
      count: 110,
      baseY: -36,
      minH: 14,
      maxH: 48,
      facadeTex: sunsetTex,
      tintColor: '#9b7da8',
      emissiveColor: '#7c2d12',
      emissiveIntensity: 0.35,
      seed: 303,
    });
    instancedScalers.push(
      { mesh: city.shafts, maxCount: city.maxCount },
      { mesh: city.crowns, maxCount: city.maxCount },
    );

    // Shimmering sunset ocean sheet extending beyond the city
    const ocean = new THREE.Mesh(
      new THREE.RingGeometry(118, 225, 48),
      new THREE.MeshStandardMaterial({
        color: '#c2593f',
        emissive: '#7c2d12',
        emissiveIntensity: 0.32,
        roughness: 0.28,
        metalness: 0.55,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -34;
    farLayer.add(ocean);

    // Distant sculpted coastal mountain chain
    farLayer.add(
      createSculptedMountainRing({
        radius: 155,
        baseY: -35,
        minHeight: 24,
        maxHeight: 62,
        baseColor: '#4b2d52',
        midColor: '#8c445c',
        peakColor: '#fb923c',
        seed: 311,
      }),
    );

    // Two layers of golden sunset clouds — one BELOW the rooftop and one high above for dizzying height!
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 78,
        y: -14,
        count: 14,
        color: '#fed7aa',
        emissive: '#c2410c',
        opacity: 0.65,
        seed: 31,
      }),
      speed: 0.011,
    });
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 112,
        y: 34,
        count: 16,
        color: '#fde68a',
        emissive: '#ea580c',
        opacity: 0.78,
        seed: 39,
      }),
      speed: -0.007,
    });
  }

  // =========================================================================
  // 4. SUBTERRANEAN RUINS — Vaulted 360° cavern walls, waterfalls, crystal clusters, ancient colonnade
  // =========================================================================
  else if (id === 'subterranean_ruins') {
    const stoneTex = registerTex('stone_ruin', 44);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#5eead4',
      emissive: '#14b8a6',
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.25,
      flatShading: true,
    });
    const waterMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    });

    // Mid layer: monumental ancient ruin arches & glowing turquoise crystal clusters encircling the chasm
    const archCount = 8;
    const midR = Math.max(29, maxSpan + 11);
    for (let i = 0; i < archCount; i++) {
      const a = (i / archCount) * Math.PI * 2;
      const arch = buildAncientRuinArch({
        stoneTex,
        scale: 1.15,
        withStatue: i === 2 || i === 6,
        mossColor: '#1f6e5c',
      });
      arch.position.set(Math.cos(a) * midR, -1.2, Math.sin(a) * midR);
      arch.rotation.y = -a + Math.PI / 2;
      midLayer.add(arch);

      // Towering cascading cavern waterfalls between arches
      if (i % 2 === 1) {
        const wa = a + Math.PI / archCount;
        const fall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 36), waterMat);
        fall.position.set(Math.cos(wa) * (midR + 10), 14, Math.sin(wa) * (midR + 10));
        fall.rotation.y = -wa - Math.PI / 2;
        flowingStrips.push({ mesh: fall, baseY: 14, speed: 2.2, phase: i });
        midLayer.add(fall);
      }

      // Giant glowing turquoise crystal spires
      for (let c = 0; c < 3; c++) {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.9 + c * 0.35, 5.5 + c * 2.4, 5),
          crystalMat,
        );
        spire.position.set(
          Math.cos(a + 0.16) * (midR - 3.5) + (c - 1) * 1.4,
          1.8 + c * 0.6,
          Math.sin(a + 0.16) * (midR - 3.5),
        );
        spire.rotation.set((c - 1) * 0.22, c, (c - 1) * 0.18);
        nearLayer.add(spire);
      }
    }

    // Far layer: sculpted 360° jagged cavern rock walls + hanging stalactite ceiling ring
    farLayer.add(
      createSculptedMountainRing({
        radius: 64,
        baseY: -8,
        minHeight: 36,
        maxHeight: 58,
        thickness: 16,
        baseColor: '#162129',
        midColor: '#223640',
        peakColor: '#134e4a',
        seed: 404,
        volcanic: true,
      }),
    );

    const stalactiteMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.92, flatShading: true }),
    );
    for (let s = 0; s < 24; s++) {
      const a = (s / 24) * Math.PI * 2;
      const r = 24 + (s % 3) * 11;
      const stal = new THREE.Mesh(new THREE.ConeGeometry(1.6 + (s % 2) * 0.9, 8 + (s % 4) * 2.8, 5), stalactiteMat);
      stal.rotation.x = Math.PI;
      stal.position.set(Math.cos(a) * r, 34, Math.sin(a) * r);
      farLayer.add(stal);
    }
  }

  // =========================================================================
  // 5. CIDADE CLANDESTINA — Dense nocturnal cyberpunk/urban city, glowing apartments, neon signs
  // =========================================================================
  else if (id === 'cidade_clandestina') {
    const nightTex = registerTex('night_apt', 55);
    const neonPalette = ['#ec4899', '#22d3ee', '#a855f7', '#f59e0b', '#fb7185'];

    // Mid layer: detailed multi-story apartment blocks tightly enclosing the wet night streets 360°
    const blockCount = 14;
    const midR = Math.max(30, maxSpan + 11);
    for (let i = 0; i < blockCount; i++) {
      const a = (i / blockCount) * Math.PI * 2;
      const h = 18 + (i % 4) * 7.5;
      const bldg = buildAnimeSkyscraper({
        width: 10.5 + (i % 3) * 2.2,
        depth: 10,
        height: h,
        facadeTex: nightTex,
        accentColor: neonPalette[i % neonPalette.length],
        trimColor: '#1f2937',
        roofStyle: i % 2 === 0 ? 'water_tower' : 'antenna',
        hasStorefront: true,
        nightGlow: true,
        neonColor: neonPalette[(i + 2) % neonPalette.length],
      });
      bldg.position.set(Math.cos(a) * midR, 0, Math.sin(a) * midR);
      bldg.rotation.y = -a + Math.PI / 2;
      midLayer.add(bldg);
    }

    // Far layer: sprawling nocturnal outer metropolis skyline
    const farCity = createInstancedCitySkyline360(farLayer, {
      innerRadius: 48,
      outerRadius: 112,
      count: 96,
      baseY: -1,
      minH: 22,
      maxH: 64,
      facadeTex: nightTex,
      tintColor: '#6b7aa1',
      emissiveColor: '#312e81',
      emissiveIntensity: 0.45,
      seed: 505,
    });
    instancedScalers.push(
      { mesh: farCity.shafts, maxCount: farCity.maxCount },
      { mesh: farCity.crowns, maxCount: farCity.maxCount },
    );
  }

  // =========================================================================
  // 6. CAMPUS EXTERNO — Academy gardens, curved trees, ornamental paths, sculpted island mountains
  // =========================================================================
  else if (id === 'campus_externo') {
    const stoneMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.85, flatShading: true }),
    );
    const flowerColors = ['#f472b6', '#fbbf24', '#60a5fa', '#fb7185'];

    // Near layer: manicured stone flowerbeds & organic oak/sakura trees framing the courtyard
    const treeRingR = Math.max(28, maxSpan + 9);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.14;
      // Leave clear sightline right in front of the main Academy entrance at -Z
      if (Math.sin(a) < -0.78 && Math.abs(Math.cos(a)) < 0.48) continue;
      const tree = buildOrganicAnimeTree(i % 3 === 0 ? 'sakura' : 'lush_oak', 1.15 + (i % 3) * 0.22, 60 + i);
      tree.position.set(Math.cos(a) * treeRingR, 0, Math.sin(a) * treeRingR);
      midLayer.add(tree);

      // Decorative trimmed flower planter at tree base
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.55, 8), stoneMat);
      planter.position.set(Math.cos(a) * (treeRingR - 2.6), 0.27, Math.sin(a) * (treeRingR - 2.6));
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.5, 0),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.85, flatShading: true }),
      );
      bloom.scale.set(1.3, 0.45, 1.3);
      bloom.position.set(planter.position.x, 0.72, planter.position.z);
      nearLayer.add(planter, bloom);
    }

    // Far layer: lush instanced island woodland + sculpted 360° green/blue island mountains + bright clouds
    const woods = createInstancedForestRing360(farLayer, {
      innerRadius: 46,
      outerRadius: 94,
      count: 108,
      leafColorA: '#2d7a47',
      leafColorB: '#58b368',
      scaleRange: [1.0, 1.85],
      seed: 606,
    });
    instancedScalers.push(
      { mesh: woods.trunks, maxCount: woods.maxCount },
      { mesh: woods.canopies, maxCount: woods.maxCount },
    );

    farLayer.add(
      createSculptedMountainRing({
        radius: 122,
        baseY: -3,
        minHeight: 16,
        maxHeight: 48,
        baseColor: '#366b52',
        midColor: '#568582',
        peakColor: '#cbd5e1',
        seed: 612,
      }),
    );
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 102,
        y: 48,
        count: 14,
        color: '#ffffff',
        opacity: 0.9,
        seed: 61,
      }),
      speed: 0.009,
    });
  }

  // =========================================================================
  // 7. AVENIDA CENTRAL (CIDADE METRÓPOLE) — DB Sparking Zero / Naruto Storm sunlit 360° metropolis
  // =========================================================================
  else if (id === 'cidade_metropole') {
    const dayTex = registerTex('modern_day', 71);
    const glassTex = registerTex('modern_glass', 73);
    const shopTex = registerTex('anime_shop', 79);

    const accents = ['#f97316', '#0ea5e9', '#10b981', '#eab308', '#ec4899'];
    const roofStyles: Array<'dome' | 'antenna' | 'helipad' | 'stepped' | 'water_tower'> = [
      'dome',
      'stepped',
      'antenna',
      'helipad',
      'water_tower',
    ];

    // Mid layer: architecturally rich colorful anime towers & storefronts framing the avenue 360°
    const midCount = 16;
    const midR = Math.max(33, maxSpan + 12);
    for (let i = 0; i < midCount; i++) {
      const a = (i / midCount) * Math.PI * 2;
      const isShop = i % 3 === 0;
      const bldg = buildAnimeSkyscraper({
        width: 11 + (i % 3) * 2.5,
        depth: 11,
        height: isShop ? 18 + (i % 2) * 6 : 26 + (i % 4) * 9,
        facadeTex: isShop ? shopTex : i % 2 === 0 ? dayTex : glassTex,
        accentColor: accents[i % accents.length],
        trimColor: '#e2e8f0',
        roofStyle: roofStyles[i % roofStyles.length],
        hasStorefront: true,
        nightGlow: false,
      });
      bldg.position.set(Math.cos(a) * midR, 0, Math.sin(a) * midR);
      bldg.rotation.y = -a + Math.PI / 2;
      midLayer.add(bldg);
    }

    // Iconic DB Sparking Zero spherical observation sky-towers rising above the skyline
    const obsMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55, metalness: 0.25, flatShading: true }),
    );
    const obsBandMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.4, metalness: 0.3, flatShading: true }),
    );
    for (const [ox, oz, oh] of [
      [-52, -48, 46],
      [56, -42, 52],
      [44, 54, 42],
    ]) {
      const spire = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, oh, 10), obsMat);
      shaft.position.y = oh * 0.5;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(5.6, 12, 10), obsMat);
      orb.position.y = oh;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 5.85, 1.8, 12), obsBandMat);
      band.position.y = oh;
      spire.add(shaft, orb, band);
      spire.position.set(ox, 0, oz);
      midLayer.add(spire);
    }

    // Far layer: extensive sunlit outer metropolis stretching to the 360° horizon
    const outerMetro = createInstancedCitySkyline360(farLayer, {
      innerRadius: 54,
      outerRadius: 128,
      count: 120,
      baseY: -1,
      minH: 20,
      maxH: 66,
      facadeTex: glassTex,
      tintColor: '#b7cde0',
      seed: 707,
    });
    instancedScalers.push(
      { mesh: outerMetro.shafts, maxCount: outerMetro.maxCount },
      { mesh: outerMetro.crowns, maxCount: outerMetro.maxCount },
    );

    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 105,
        y: 56,
        count: 16,
        color: '#ffffff',
        opacity: 0.92,
        seed: 75,
      }),
      speed: 0.01,
    });
  }

  // =========================================================================
  // 8. CIDADE DESTRUÍDA — Collapsed towers, exposed rebar, broken highway, burning smoke horizon
  // =========================================================================
  else if (id === 'cidade_destruida') {
    const ruinTex = registerTex('ruined', 82);

    // Mid layer: detailed collapsed skyscrapers with broken concrete slabs & glowing interior fires
    const ruinCount = 12;
    const midR = Math.max(30, maxSpan + 11);
    for (let i = 0; i < ruinCount; i++) {
      const a = (i / ruinCount) * Math.PI * 2;
      const ruined = buildRuinedSkyscraper({
        width: 11 + (i % 3) * 2.4,
        depth: 10,
        height: 20 + (i % 4) * 8,
        ruinTex,
        seed: 800 + i * 7,
        burning: i % 3 === 0,
      });
      ruined.position.set(Math.cos(a) * midR, 0, Math.sin(a) * midR);
      ruined.rotation.y = -a + Math.PI / 2;
      ruined.traverse((child) => {
        if (child.userData.flickerFire) fireNodes.push(child);
      });
      midLayer.add(ruined);
    }

    // Broken collapsed highway overpass curving dramatically along the northern background
    const roadMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#3f3b38', roughness: 0.95, flatShading: true }),
    );
    const overpass = new THREE.Group();
    const deckA = new THREE.Mesh(new THREE.BoxGeometry(26, 1.1, 7.5), roadMat);
    deckA.position.set(-16, 10.5, -midR - 8);
    deckA.rotation.z = -0.14;
    const deckB = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 7.5), roadMat);
    deckB.position.set(17, 9.2, -midR - 8);
    deckB.rotation.z = 0.24;
    const pillarA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, 2.6), roadMat);
    pillarA.position.set(-22, 6, -midR - 8);
    const pillarB = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10, 2.6), roadMat);
    pillarB.position.set(22, 5, -midR - 8);
    overpass.add(deckA, deckB, pillarA, pillarB);
    midLayer.add(overpass);

    // Far layer: apocalyptic ruined skyline + rising crimson-lit smoke columns
    const farRuins = createInstancedCitySkyline360(farLayer, {
      innerRadius: 52,
      outerRadius: 118,
      count: 92,
      baseY: -2,
      minH: 14,
      maxH: 52,
      facadeTex: ruinTex,
      tintColor: '#695751',
      emissiveColor: '#7c2d12',
      emissiveIntensity: 0.22,
      seed: 808,
    });
    instancedScalers.push(
      { mesh: farRuins.shafts, maxCount: farRuins.maxCount },
      { mesh: farRuins.crowns, maxCount: farRuins.maxCount },
    );

    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#292220',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + 0.3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 2.4, 52, 7, 1, true), smokeMat);
      col.position.set(Math.cos(a) * 62, 24, Math.sin(a) * 62);
      col.rotation.z = 0.14;
      farLayer.add(col);
    }
  }

  // =========================================================================
  // 9. SUPER TORNEIO — Celestial mega-coliseum 360°, soaring glowing arches, plasma towers, lasers
  // =========================================================================
  else if (id === 'super_torneio') {
    const colMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.55, metalness: 0.45, flatShading: true }),
    );
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#d97706',
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.75,
    });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#06b6d4',
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });

    // Mid layer: 16 monumental curved futuristic coliseum ribs soaring skyward
    const ribCount = 16;
    const outerR = Math.max(44, maxSpan + 22);
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2;
      const rib = new THREE.Group();
      rib.position.set(Math.cos(a) * outerR, 0, Math.sin(a) * outerR);
      rib.rotation.y = -a;

      const lower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 28, 3.6), colMat);
      lower.position.y = 14;
      lower.rotation.z = -0.18;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 20, 3.0), colMat);
      upper.position.set(-4.5, 34, 0);
      upper.rotation.z = 0.32;
      const energyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 26, 0.9), i % 2 === 0 ? cyanMat : goldMat);
      energyTrim.position.set(-1.6, 15, 0);
      energyTrim.rotation.z = -0.18;
      rib.add(lower, upper, energyTrim);
      midLayer.add(rib);

      // Sweeping concert/coliseum plasma sky beams every 2nd rib
      if (i % 2 === 0) {
        const beam = new THREE.Mesh(
          new THREE.ConeGeometry(3.2, 58, 8, 1, true),
          new THREE.MeshBasicMaterial({
            color: i % 4 === 0 ? '#38bdf8' : '#facc15',
            transparent: true,
            opacity: 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        beam.position.set(Math.cos(a) * (outerR - 2), 36, Math.sin(a) * (outerR - 2));
        beam.rotation.x = Math.PI;
        beam.rotation.z = 0.25;
        sweepingBeams.push({ obj: beam, baseZ: 0.25, amp: 0.32, speed: 0.8 + (i % 3) * 0.25, phase: i });
        farLayer.add(beam);
      }
    }

    // Far layer: gigantic glowing celestial halo rings orbiting overhead
    for (let r = 0; r < 2; r++) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(outerR + 8 + r * 14, 0.85, 8, 48),
        r === 0 ? cyanMat : goldMat,
      );
      halo.rotation.x = Math.PI / 2 + (r === 0 ? 0.08 : -0.1);
      halo.position.y = 38 + r * 12;
      floatingObjects.push({ obj: halo, baseY: halo.position.y, amp: 1.2, speed: 0.6, rotY: r === 0 ? 0.12 : -0.09 });
      farLayer.add(halo);
    }
  }

  // =========================================================================
  // 10. CAMPO DE TREINAMENTO — High-tech Nexus complex, 2nd-floor observation rooms, holographic panels
  // =========================================================================
  else if (id === 'campo_treinamento') {
    const techTex = registerTex('tech_panel', 91);
    const wallR = Math.max(24, maxSpan + 5.5);

    const frameMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.45, flatShading: true }),
    );
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#0284c7',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.42,
      roughness: 0.15,
      metalness: 0.2,
    });
    const panelMat = applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: techTex,
        emissive: '#0369a1',
        emissiveMap: techTex,
        emissiveIntensity: 0.25,
        roughness: 0.62,
      }),
    );

    // 4 enclosing high-tech architectural gallery walls with 2nd-floor glass observation decks
    const sides: Array<[number, number, number]> = [
      [0, -wallR, 0],
      [0, wallR, Math.PI],
      [-wallR, 0, Math.PI / 2],
      [wallR, 0, -Math.PI / 2],
    ];
    for (const [sx, sz, rotY] of sides) {
      const sideG = new THREE.Group();
      sideG.position.set(sx, 0, sz);
      sideG.rotation.y = rotY;

      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(wallR * 2.04, 7.2, 0.8), panelMat);
      lowerWall.position.y = 3.6;
      // 2nd-floor recessed observation corridor + luminous glass window wall
      const obsFloor = new THREE.Mesh(new THREE.BoxGeometry(wallR * 2.04, 0.65, 3.6), frameMat);
      obsFloor.position.set(0, 7.4, -1.2);
      const obsGlass = new THREE.Mesh(new THREE.BoxGeometry(wallR * 1.88, 5.2, 0.2), glassMat);
      obsGlass.position.set(0, 10.2, 0.2);
      const obsBackWall = new THREE.Mesh(new THREE.BoxGeometry(wallR * 2.04, 6.0, 0.6), panelMat);
      obsBackWall.position.set(0, 10.4, -2.8);
      // Tall glowing blue upper architectural skylight windows
      const upperWindow = new THREE.Mesh(
        new THREE.BoxGeometry(wallR * 1.72, 3.6, 0.25),
        new THREE.MeshBasicMaterial({ color: '#e0f2fe' }),
      );
      upperWindow.position.set(0, 15.6, -0.4);
      sideG.add(lowerWall, obsFloor, obsGlass, obsBackWall, upperWindow);

      // Steel structural columns & high-tech power-testing pods
      for (let c = -2; c <= 2; c++) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 18.5, 1.3), frameMat);
        col.position.set(c * (wallR * 0.42), 9.25, 0.35);
        sideG.add(col);
      }
      midLayer.add(sideG);
    }

    // Arched ceiling ribs spanning across the training dome
    for (let z = -wallR + 5; z <= wallR - 5; z += 10) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(wallR * 2.05, 1.0, 0.9), frameMat);
      arch.position.set(0, 18.4, z);
      farLayer.add(arch);
    }
  }

  // =========================================================================
  // 11. PÁTIO DA ESCOLA — Sakura groves, floral terraces, campus houses, sculpted island mountains
  // =========================================================================
  else if (id === 'patio_escola') {
    const stoneMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.85, flatShading: true }),
    );
    const roofMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65, flatShading: true }),
    );
    const wallMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8, flatShading: true }),
    );

    // Mid layer: lush multi-branch sakura cherry blossom grove + side campus pavilions
    const ringR = Math.max(29, maxSpan + 10);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.12;
      // Preserve grand unobstructed view of the main Nexus Academy facade at -Z
      if (Math.sin(a) < -0.68 && Math.abs(Math.cos(a)) < 0.56) continue;
      const sakura = buildOrganicAnimeTree(i % 4 === 0 ? 'lush_oak' : 'sakura', 1.2 + (i % 3) * 0.25, 110 + i);
      sakura.position.set(Math.cos(a) * ringR, 0, Math.sin(a) * ringR);
      midLayer.add(sakura);
    }

    // Two elegant campus dorm pavilions flanking the far courtyard wings
    for (const side of [-1, 1]) {
      const dorm = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 8.5, 10), wallMat);
      body.position.y = 4.25;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(10.6, 4.2, 4), roofMat);
      roof.position.y = 10.6;
      roof.rotation.y = Math.PI / 4;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.7, 10.6), stoneMat);
      trim.position.y = 8.4;
      dorm.add(body, trim, roof);
      dorm.position.set(side * (ringR + 14), 0, -14);
      dorm.rotation.y = side * -0.35;
      midLayer.add(dorm);
    }

    // Far layer: surrounding sakura & emerald island tree belt + sculpted mountains + sunny clouds
    const grove = createInstancedForestRing360(farLayer, {
      innerRadius: 48,
      outerRadius: 96,
      count: 112,
      leafColorA: '#3f9154',
      leafColorB: '#f472b6',
      scaleRange: [1.0, 1.9],
      seed: 1111,
    });
    instancedScalers.push(
      { mesh: grove.trunks, maxCount: grove.maxCount },
      { mesh: grove.canopies, maxCount: grove.maxCount },
    );
    farLayer.add(
      createSculptedMountainRing({
        radius: 125,
        baseY: -3,
        minHeight: 18,
        maxHeight: 50,
        baseColor: '#3b7359',
        midColor: '#5c8a96',
        peakColor: '#e2e8f0',
        seed: 1122,
      }),
    );
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 100,
        y: 46,
        count: 16,
        color: '#fff1f2',
        opacity: 0.9,
        seed: 113,
      }),
      speed: 0.008,
    });
  }

  // =========================================================================
  // 12. VULCÃO DA ILHA — Sculpted jagged volcanic caldera 360°, lava rivers, magma waterfalls
  // =========================================================================
  else if (id === 'vulcao_ilha') {
    const obsidianMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.88, metalness: 0.18, flatShading: true }),
    );
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#ea580c',
      emissiveIntensity: 1.55,
      roughness: 0.25,
    });

    // Mid layer: faceted hexagonal obsidian rock columns & cascading molten magma waterfalls
    const midR = Math.max(30, maxSpan + 11);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const h = 11 + (i % 4) * 5.2;
      const basalt = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, h, 6), obsidianMat);
      basalt.position.set(Math.cos(a) * midR, h * 0.42 - 1, Math.sin(a) * midR);
      basalt.rotation.z = ((i % 2) * 2 - 1) * 0.12;
      midLayer.add(basalt);

      // Glowing magma waterfall pouring down every 4th volcanic cliff
      if (i % 4 === 0) {
        const magmaFall = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26), lavaMat);
        magmaFall.position.set(Math.cos(a + 0.18) * (midR + 12), 11, Math.sin(a + 0.18) * (midR + 12));
        magmaFall.rotation.y = -(a + 0.18) - Math.PI / 2;
        flowingStrips.push({ mesh: magmaFall, baseY: 11, speed: 1.5, phase: i });
        midLayer.add(magmaFall);
      }
    }

    // Glowing molten lava moat ring circling the outer caldera basin
    const lavaRiver = new THREE.Mesh(new THREE.RingGeometry(midR + 2, midR + 26, 48), lavaMat);
    lavaRiver.rotation.x = -Math.PI / 2;
    lavaRiver.position.y = -2.2;
    farLayer.add(lavaRiver);

    // Far layer: dual sculpted jagged 360° volcanic caldera mountain ranges (ZERO plain cones!)
    farLayer.add(
      createSculptedMountainRing({
        radius: 74,
        baseY: -4,
        minHeight: 20,
        maxHeight: 54,
        thickness: 22,
        baseColor: '#1c1514',
        midColor: '#3b1d17',
        peakColor: '#ea580c',
        seed: 1201,
        volcanic: true,
      }),
    );
    farLayer.add(
      createSculptedMountainRing({
        radius: 126,
        baseY: -6,
        minHeight: 34,
        maxHeight: 82,
        thickness: 30,
        baseColor: '#261412',
        midColor: '#5c1f16',
        peakColor: '#fb923c',
        seed: 1209,
        volcanic: true,
      }),
    );
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 92,
        y: 50,
        count: 14,
        color: '#443532',
        emissive: '#9a3412',
        opacity: 0.78,
        seed: 122,
      }),
      speed: 0.012,
    });
  }

  // =========================================================================
  // 13. FLORESTA DA ILHA — Enchanted gnarled trees, mossy ruin arches + knight statue, cascading waterfall
  // =========================================================================
  else if (id === 'floresta_ilha') {
    const stoneTex = registerTex('stone_ruin', 131);

    // Near/Mid layer: ancient gnarled giant trees + mossy stone ruin arches + weathered guardian knight statue
    const ringR = Math.max(26, maxSpan + 8.5);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const giantTree = buildOrganicAnimeTree(
        i % 3 === 0 ? 'gnarled_ancient' : i % 3 === 1 ? 'lush_oak' : 'layered_cypress',
        1.45 + (i % 3) * 0.35,
        130 + i,
      );
      giantTree.position.set(Math.cos(a) * ringR, 0, Math.sin(a) * ringR);
      giantTree.traverse((child) => {
        if (child.userData.swayCanopy) swayNodes.push(child);
      });
      midLayer.add(giantTree);
    }

    // Iconic mossy stone ruin arch + ancient knight guardian statue overlooking the clearing (from reference!)
    const heroRuin = buildAncientRuinArch({
      stoneTex,
      scale: 1.35,
      withStatue: true,
      mossColor: '#3a8c47',
    });
    heroRuin.position.set(-18, -0.2, -ringR - 4);
    heroRuin.rotation.y = 0.42;
    midLayer.add(heroRuin);

    // Secondary overgrown ruin archway on the eastern flank
    const eastRuin = buildAncientRuinArch({
      stoneTex,
      scale: 1.05,
      withStatue: false,
      mossColor: '#4da356',
    });
    eastRuin.position.set(ringR + 4, -0.2, -10);
    eastRuin.rotation.y = -1.15;
    midLayer.add(eastRuin);

    // Glowing fantasy waterfall cascading beneath a mossy natural cliff arch (from waterfall reference!)
    const cliffMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, flatShading: true }),
    );
    const fallCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 1), cliffMat);
    fallCliff.scale.set(1.5, 1.35, 0.85);
    fallCliff.position.set(18, 9, -ringR - 14);
    const waterfallMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 22),
      new THREE.MeshBasicMaterial({
        color: '#99f6e4',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
    );
    waterfallMesh.position.set(18, 10, -ringR - 6.5);
    waterfallMesh.rotation.y = -0.35;
    flowingStrips.push({ mesh: waterfallMesh, baseY: 10, speed: 2.5, phase: 1.3 });

    const pondGlow = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 20),
      new THREE.MeshStandardMaterial({
        color: '#2dd4bf',
        emissive: '#0d9488',
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.3,
      }),
    );
    pondGlow.rotation.x = -Math.PI / 2;
    pondGlow.position.set(18, 0.06, -ringR - 3);
    midLayer.add(fallCliff, waterfallMesh, pondGlow);

    // Blooming glowing wildflower & mushroom clusters in the near perimeter
    const flowerPalette = ['#facc15', '#f472b6', '#38bdf8', '#fde047'];
    for (let f = 0; f < 22; f++) {
      const fa = (f / 22) * Math.PI * 2;
      const fr = maxSpan + 2.2 + (f % 3) * 2.4;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.45 + (f % 2) * 0.25, 0),
        new THREE.MeshStandardMaterial({
          color: flowerPalette[f % flowerPalette.length],
          emissive: flowerPalette[f % flowerPalette.length],
          emissiveIntensity: 0.38,
          flatShading: true,
        }),
      );
      fl.position.set(Math.cos(fa) * fr, 0.35, Math.sin(fa) * fr);
      nearLayer.add(fl);
    }

    // Far layer: dense 360° instanced emerald forest canopy + misty enchanted peaks + sunlit clouds
    const deepForest = createInstancedForestRing360(farLayer, {
      innerRadius: 42,
      outerRadius: 102,
      count: 132,
      leafColorA: '#165b36',
      leafColorB: '#4ade80',
      scaleRange: [1.15, 2.3],
      seed: 1313,
    });
    instancedScalers.push(
      { mesh: deepForest.trunks, maxCount: deepForest.maxCount },
      { mesh: deepForest.canopies, maxCount: deepForest.maxCount },
    );
    farLayer.add(
      createSculptedMountainRing({
        radius: 128,
        baseY: -4,
        minHeight: 20,
        maxHeight: 58,
        baseColor: '#1e4d40',
        midColor: '#36756b',
        peakColor: '#bae6fd',
        seed: 1337,
      }),
    );
    cloudRings.push({
      group: createCloudRing360(farLayer, {
        radius: 106,
        y: 52,
        count: 14,
        color: '#ecfdf5',
        opacity: 0.85,
        seed: 137,
      }),
      speed: 0.008,
    });
  }

  // =========================================================================
  // 14. DIMENSÃO DO VAZIO — Cosmic devourer maw / Titan Nhar'Zul, energy tendrils, floating ruined islands
  // =========================================================================
  else if (id === 'dimensao_vazio') {
    const stoneTex = registerTex('stone_ruin', 141);
    const obsidianMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1b1429', roughness: 0.82, metalness: 0.25, flatShading: true }),
    );
    const runeGlowMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#22d3ee',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const tendrilMat = new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Mid layer: 6 sculpted floating obsidian islands crowned with crumbling gothic temple ruins
    const islandSpecs: Array<[number, number, number, number]> = [
      [-32, 4, -26, 1.05],
      [34, 6, -24, 1.15],
      [-40, -2, 16, 0.9],
      [38, 2, 22, 0.95],
      [-16, 12, -46, 0.85],
      [22, 14, -48, 0.9],
    ];
    for (let i = 0; i < islandSpecs.length; i++) {
      const [ix, iy, iz, sc] = islandSpecs[i];
      const island = new THREE.Group();
      const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.4, 2.2, 8), obsidianMat);
      const spireBottom = new THREE.Mesh(new THREE.ConeGeometry(5.4, 11.5, 7), obsidianMat);
      spireBottom.rotation.x = Math.PI;
      spireBottom.position.y = -6.8;
      island.add(topSlab, spireBottom);

      // Crumbling stone ruin arch perched atop each floating island (matches reference!)
      const arch = buildAncientRuinArch({
        stoneTex,
        scale: 0.62,
        withStatue: false,
        mossColor: '#164e63',
      });
      arch.position.y = 1.0;
      island.add(arch);

      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), runeGlowMat);
      beacon.position.set(0, 4.2, 0);
      island.add(beacon);

      island.position.set(ix, iy, iz);
      island.scale.setScalar(sc);
      floatingObjects.push({
        obj: island,
        baseY: iy,
        amp: 1.4 + (i % 3) * 0.4,
        speed: 0.55 + i * 0.08,
        rotY: (i % 2 === 0 ? 1 : -1) * 0.04,
      });
      midLayer.add(island);

      // Swirling cosmic energy tendril streaming from each island into the colossal void maw!
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ix, iy + 4.5, iz),
        new THREE.Vector3(ix * 0.55, iy + 14, iz - 18),
        new THREE.Vector3(ix * 0.18, 24, -62),
        new THREE.Vector3(0, 26, -82),
      ]);
      const tendril = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 1.05, 6, false), tendrilMat);
      farLayer.add(tendril);
    }

    // Far layer: Colossal Void Devourer / Titan Nhar'Zul Maw looming in the deep cosmic abyss (from reference!)
    const titan = new THREE.Group();
    titan.position.set(0, 26, -86);
    const mawOuter = new THREE.Mesh(
      new THREE.TorusGeometry(24, 5.2, 10, 24),
      applyPS1Material(
        new THREE.MeshStandardMaterial({
          color: '#1e1033',
          emissive: '#4c1d95',
          emissiveIntensity: 0.55,
          roughness: 0.78,
          flatShading: true,
        }),
      ),
    );
    const abyssHole = new THREE.Mesh(
      new THREE.CircleGeometry(21, 24),
      new THREE.MeshBasicMaterial({ color: '#030108' }),
    );
    abyssHole.position.z = -1.2;
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(28.5, 1.4, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
      }),
    );
    titan.add(mawOuter, abyssHole, auraRing);

    // Ring of jagged crystalline cosmic fangs pointing inward around the maw
    const fangMat = applyPS1Material(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.35,
        flatShading: true,
      }),
    );
    for (let f = 0; f < 16; f++) {
      const a = (f / 16) * Math.PI * 2;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(1.8, 7.2 + (f % 2) * 2.5, 5), fangMat);
      fang.position.set(Math.cos(a) * 20.5, Math.sin(a) * 20.5, 2.2);
      fang.rotation.z = a + Math.PI / 2;
      titan.add(fang);
    }
    floatingObjects.push({ obj: titan, baseY: 26, amp: 2.0, speed: 0.35, rotY: 0 });
    farLayer.add(titan);

    // Instanced 360° asteroid & dimensional debris belt (1 draw call!)
    const asteroidCount = 96;
    const asteroidGeo = new THREE.DodecahedronGeometry(1.8, 0);
    const asteroids = new THREE.InstancedMesh(asteroidGeo, obsidianMat, asteroidCount);
    const dummy = new THREE.Object3D();
    const rand = seededRng(1414);
    for (let i = 0; i < asteroidCount; i++) {
      const a = (i / asteroidCount) * Math.PI * 2 + rand() * 0.2;
      const r = 34 + rand() * 75;
      const y = -12 + rand() * 64;
      const s = 0.5 + rand() * 2.2;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(s * 1.3, s * 0.7, s);
      dummy.updateMatrix();
      asteroids.setMatrixAt(i, dummy.matrix);
    }
    asteroids.instanceMatrix.needsUpdate = true;
    farLayer.add(asteroids);
    instancedScalers.push({ mesh: asteroids, maxCount: asteroidCount });
  }

  // Quality scaling (respects GraphicsQualityPreset cleanly)
  const setQuality = (quality: GraphicsQualityPreset) => {
    const ratio =
      quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : quality === 'high' ? 0.88 : 1.0;
    for (const item of instancedScalers) {
      item.mesh.count = Math.max(8, Math.floor(item.maxCount * ratio));
    }
    // Keep near + mid layers always visible; slightly trim decorative cloud rings on low
    for (const cr of cloudRings) {
      cr.group.visible = quality !== 'low';
    }
  };

  // Smooth zero-allocation frame animation
  const update = (dt: number, elapsed: number, excitement: number) => {
    for (const cr of cloudRings) {
      cr.group.rotation.y += cr.speed * dt;
    }
    for (const strip of flowingStrips) {
      strip.mesh.position.y = strip.baseY + Math.sin(elapsed * strip.speed + strip.phase) * 0.45;
      const mat = strip.mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
      if ('opacity' in mat && mat.transparent) {
        mat.opacity = 0.62 + Math.sin(elapsed * 4.2 + strip.phase) * 0.14;
      }
    }
    for (const fl of floatingObjects) {
      fl.obj.position.y = fl.baseY + Math.sin(elapsed * fl.speed) * fl.amp;
      if (fl.rotY !== 0) fl.obj.rotation.y += fl.rotY * dt;
    }
    for (const sb of sweepingBeams) {
      sb.obj.rotation.z = sb.baseZ + Math.sin(elapsed * (sb.speed + excitement * 0.5) + sb.phase) * sb.amp;
    }
    for (const node of swayNodes) {
      const phase = (node.userData.swayPhase as number) || 0;
      node.rotation.z = Math.sin(elapsed * 1.45 + phase) * 0.045;
    }
    for (const fire of fireNodes) {
      const s = 0.88 + Math.sin(elapsed * 11 + fire.id) * 0.18;
      fire.scale.setScalar(s);
    }
  };

  const dispose = () => {
    ownedTextures.forEach((t) => t.dispose());
  };

  return {
    nearLayer,
    midLayer,
    farLayer,
    update,
    setQuality,
    dispose,
  };
}
