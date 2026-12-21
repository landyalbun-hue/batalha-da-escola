import type { VnExpression } from '../story/storyTypes';
import {
  isPrimordialDemonId,
  PRIMORDIAL_DEMONS_META,
  type PrimordialDemonId,
} from '../engine/primordialDemonsData';

const demonPortraitCache = new Map<string, string>();

const MAX_PORTRAIT_CACHE = 80;

function cachePortrait(key: string, dataUrl: string): string {
  if (demonPortraitCache.size >= MAX_PORTRAIT_CACHE) {
    const oldest = demonPortraitCache.keys().next().value;
    if (oldest) demonPortraitCache.delete(oldest);
  }
  demonPortraitCache.set(key, dataUrl);
  return dataUrl;
}

type ExpressionMood = {
  browTilt: number; // + angry/fierce, - surprised/calm
  eyeOpen: number; // 0.55..1.25
  eyeGlow: number; // 0.6..1.8
  jawOpen: number; // 0..1
  smirk: number; // -1..1
  woundAlpha: number;
  auraBoost: number;
};

function getExpressionMood(expr: VnExpression): ExpressionMood {
  switch (expr) {
    case 'irritado':
      return { browTilt: 0.72, eyeOpen: 0.85, eyeGlow: 1.35, jawOpen: 0.42, smirk: -0.35, woundAlpha: 0, auraBoost: 1.25 };
    case 'ameacador':
      return { browTilt: 0.9, eyeOpen: 0.72, eyeGlow: 1.65, jawOpen: 0.28, smirk: 0.48, woundAlpha: 0, auraBoost: 1.45 };
    case 'confiante':
      return { browTilt: 0.25, eyeOpen: 0.88, eyeGlow: 1.15, jawOpen: 0.16, smirk: 0.85, woundAlpha: 0, auraBoost: 1.15 };
    case 'furioso':
      return { browTilt: 1.0, eyeOpen: 1.1, eyeGlow: 1.9, jawOpen: 0.95, smirk: -0.6, woundAlpha: 0.15, auraBoost: 1.75 };
    case 'surpreso':
      return { browTilt: -0.6, eyeOpen: 1.28, eyeGlow: 1.25, jawOpen: 0.5, smirk: 0, woundAlpha: 0, auraBoost: 1.1 };
    case 'ferido':
      return { browTilt: 0.55, eyeOpen: 0.62, eyeGlow: 0.8, jawOpen: 0.48, smirk: -0.45, woundAlpha: 0.92, auraBoost: 0.85 };
    case 'determinado':
      return { browTilt: 0.62, eyeOpen: 0.9, eyeGlow: 1.5, jawOpen: 0.12, smirk: 0.12, woundAlpha: 0, auraBoost: 1.35 };
    default:
      return { browTilt: 0.35, eyeOpen: 0.9, eyeGlow: 1.1, jawOpen: 0.14, smirk: 0.08, woundAlpha: 0, auraBoost: 1.0 };
  }
}

function drawHorn(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string | CanvasGradient,
  stroke: string,
  lineW = 2.2,
) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineW;
  ctx.stroke();
}

function drawTeethRow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  count: number,
  dir: 1 | -1,
  color: string,
) {
  ctx.fillStyle = color;
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const x0 = cx - w / 2 + i * step;
    const xMid = x0 + step * 0.5;
    const x1 = x0 + step;
    const fangScale = i === 1 || i === count - 2 ? 1.35 : 0.95;
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y);
    ctx.lineTo(xMid, y + dir * h * fangScale);
    ctx.lineTo(x1 - 1, y);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Generates high-detail 384x384 procedural anime/dark-fantasy portraits for all 7 Primordial Demons,
 * dynamically adapting facial expression, eyes, jaw, scars/wounds, and elemental aura across all 8 VN moods.
 */
export function getPrimordialDemonPortraitDataUrl(
  demonId: string,
  expression: VnExpression = 'neutro',
): string {
  if (!isPrimordialDemonId(demonId)) return '';
  const key = `${demonId}__${expression}`;
  const existing = demonPortraitCache.get(key);
  if (existing) return existing;

  if (typeof document === 'undefined') return '';
  const W = 384;
  const H = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const meta = PRIMORDIAL_DEMONS_META[demonId];
  const mood = getExpressionMood(expression);

  // 1. Atmospheric Elemental Background
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 18, W * 0.5, H * 0.5, W * 0.72);
  if (demonId === 'gorath') {
    bg.addColorStop(0, '#5c341d');
    bg.addColorStop(0.55, '#251a15');
    bg.addColorStop(1, '#0c0908');
  } else if (demonId === 'ignar') {
    bg.addColorStop(0, '#c2410c');
    bg.addColorStop(0.45, '#431407');
    bg.addColorStop(1, '#090606');
  } else if (demonId === 'zephyros') {
    bg.addColorStop(0, '#0c4a6e');
    bg.addColorStop(0.5, '#1e293b');
    bg.addColorStop(1, '#090d16');
  } else if (demonId === 'thalass') {
    bg.addColorStop(0, '#0369a1');
    bg.addColorStop(0.52, '#082f49');
    bg.addColorStop(1, '#030c14');
  } else if (demonId === 'raikron') {
    bg.addColorStop(0, '#581c87');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#06050d');
  } else if (demonId === 'sylvar') {
    bg.addColorStop(0, '#365314');
    bg.addColorStop(0.52, '#1a2e1a');
    bg.addColorStop(1, '#090d09');
  } else {
    // Nexus
    bg.addColorStop(0, '#581c87');
    bg.addColorStop(0.36, '#3b0764');
    bg.addColorStop(0.7, '#111827');
    bg.addColorStop(1, '#030712');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Elemental ambient rays / clouds
  ctx.save();
  ctx.globalAlpha = 0.28 * mood.auraBoost;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? meta.accentHex : meta.primaryHex;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.48);
    ctx.lineTo(W * 0.5 + Math.cos(a) * 230, H * 0.48 + Math.sin(a) * 230);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Back Elemental Silhouettes (Wings, Spheres, Flames, Branches)
  if (demonId === 'thalass') {
    // Abyssal water-membrane fins/wings behind shoulders (reference art)
    ctx.save();
    for (const s of [-1, 1]) {
      const wg = ctx.createLinearGradient(W * 0.5 + s * 40, 120, W * 0.5 + s * 185, 290);
      wg.addColorStop(0, 'rgba(125, 211, 252, 0.85)');
      wg.addColorStop(0.5, 'rgba(14, 116, 144, 0.72)');
      wg.addColorStop(1, 'rgba(8, 47, 73, 0.45)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + s * 42, 235);
      ctx.quadraticCurveTo(W * 0.5 + s * 135, 115, W * 0.5 + s * 186, 48);
      ctx.quadraticCurveTo(W * 0.5 + s * 182, 185, W * 0.5 + s * 172, 310);
      ctx.quadraticCurveTo(W * 0.5 + s * 112, 265, W * 0.5 + s * 46, 305);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  } else if (demonId === 'ignar') {
    // Blazing volcanic flame crown & smoke behind Ignar
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const fx = 65 + (i / 15) * 254;
      const fh = 85 + Math.sin(i * 1.4) * 55 + mood.auraBoost * 24;
      const fg = ctx.createLinearGradient(fx, 330, fx, 330 - fh);
      fg.addColorStop(0, '#ff4500');
      fg.addColorStop(0.55, '#fb923c');
      fg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(fx - 24, 340);
      ctx.quadraticCurveTo(fx - 8, 340 - fh * 0.65, fx, 340 - fh);
      ctx.quadraticCurveTo(fx + 10, 340 - fh * 0.6, fx + 24, 340);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (demonId === 'zephyros') {
    // Swirling wind currents behind shoulders
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 3.2 - i * 0.25;
      ctx.beginPath();
      ctx.arc(W * 0.5, 200, 95 + i * 14, -Math.PI * 0.85 + i * 0.2, Math.PI * 0.15 + i * 0.18);
      ctx.stroke();
    }
    ctx.restore();
  } else if (demonId === 'nexus') {
    // Six distinct floating elemental spheres behind Nexus's shoulders!
    const sphereDefs: { angle: number; color: string; core: string; r: number }[] = [
      { angle: -Math.PI * 0.84, color: '#92400e', core: '#f59e0b', r: 17 }, // Terra
      { angle: -Math.PI * 0.67, color: '#ea580c', core: '#fef08a', r: 18 }, // Fogo
      { angle: -Math.PI * 0.50, color: '#38bdf8', core: '#e0f2fe', r: 16 }, // Ar
      { angle: -Math.PI * 0.33, color: '#0284c7', core: '#7dd3fc', r: 17 }, // Água
      { angle: -Math.PI * 0.16, color: '#9333ea', core: '#e9d5ff', r: 18 }, // Raio
      { angle: Math.PI * 0.02, color: '#16a34a', core: '#86efac', r: 17 }, // Planta
    ];
    for (const sp of sphereDefs) {
      const sx = W * 0.5 + Math.cos(sp.angle) * 146;
      const sy = 218 + Math.sin(sp.angle) * 136;
      const sg = ctx.createRadialGradient(sx - 3, sy - 3, 2, sx, sy, sp.r * 1.45);
      sg.addColorStop(0, sp.core);
      sg.addColorStop(0.55, sp.color);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = sp.core;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 3. Massive Muscular Torso & Shoulders
  const bodyColors: Record<PrimordialDemonId, { main: string; dark: string; hi: string; crack: string }> = {
    gorath: { main: '#57483f', dark: '#29211d', hi: '#8c7a6b', crack: '#f59e0b' },
    ignar: { main: '#262124', dark: '#0e0b0d', hi: '#4a3d42', crack: '#ff5500' },
    zephyros: { main: '#cbd5e1', dark: '#334155', hi: '#f1f5f9', crack: '#38bdf8' },
    thalass: { main: '#1e4255', dark: '#0a1e2b', hi: '#4c88a1', crack: '#38bdf8' },
    raikron: { main: '#e2e8f0', dark: '#1e1b2e', hi: '#ffffff', crack: '#a855f7' },
    sylvar: { main: '#ece8df', dark: '#9e9788', hi: '#ffffff', crack: '#111111' },
    nexus: { main: '#27272a', dark: '#09090b', hi: '#52525b', crack: '#f59e0b' },
  };
  const pal = bodyColors[demonId];

  const torsoGrad = ctx.createLinearGradient(W * 0.5, 190, W * 0.5, H);
  torsoGrad.addColorStop(0, pal.hi);
  torsoGrad.addColorStop(0.45, pal.main);
  torsoGrad.addColorStop(1, pal.dark);

  // Broad monstrous shoulders & trapezius
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(42, H);
  ctx.quadraticCurveTo(46, 250, 128, 224);
  ctx.lineTo(156, 198);
  ctx.lineTo(228, 198);
  ctx.lineTo(256, 224);
  ctx.quadraticCurveTo(338, 250, 342, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#070709';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pectoral & muscular definition
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(116, 286);
  ctx.quadraticCurveTo(158, 304, 190, 286);
  ctx.quadraticCurveTo(226, 304, 268, 286);
  ctx.moveTo(192, 232);
  ctx.lineTo(192, 370);
  ctx.stroke();

  // Character-specific Torso Anatomy
  if (demonId === 'sylvar') {
    // Dark organic wood-muscle striping across pale bone-wood body (Hanami-inspired reference)
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 4.5;
    const stripes: [number, number, number, number][] = [
      [112, 248, 166, 256], [108, 268, 162, 274], [218, 256, 272, 248],
      [222, 274, 276, 268], [134, 315, 180, 322], [204, 322, 250, 315],
      [148, 348, 184, 355], [200, 355, 236, 348],
    ];
    for (const [x1, y1, x2, y2] of stripes) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, y1 + 8, x2, y2);
      ctx.stroke();
    }

    // Left arm completely made of dark twisted roots (right side of portrait = character's left shoulder)
    ctx.fillStyle = '#141210';
    ctx.beginPath();
    ctx.moveTo(246, 232);
    ctx.quadraticCurveTo(324, 248, 344, H);
    ctx.lineTo(278, H);
    ctx.quadraticCurveTo(272, 294, 240, 268);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3f2e21';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Iconic RED FLOWER closed/blooming on Sylvar's left shoulder!
    const bloom = expression === 'furioso' || expression === 'ameacador' ? 1.18 : 1.0;
    ctx.save();
    ctx.translate(278, 224);
    // Green base leaves
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(-22, 24, 26, 10, -0.35, 0, Math.PI * 2);
    ctx.ellipse(26, 24, 26, 10, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Layered crimson petals
    const flGrad = ctx.createRadialGradient(-8, -8, 6, 0, 0, 44 * bloom);
    flGrad.addColorStop(0, '#ef4444');
    flGrad.addColorStop(0.65, '#991b1b');
    flGrad.addColorStop(1, '#450a0a');
    ctx.fillStyle = flGrad;
    ctx.beginPath();
    ctx.moveTo(-36 * bloom, 18);
    ctx.quadraticCurveTo(-40 * bloom, -22 * bloom, -4, -40 * bloom);
    ctx.quadraticCurveTo(38 * bloom, -22 * bloom, 36 * bloom, 18);
    ctx.quadraticCurveTo(0, 32, -36 * bloom, 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1f0707';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Petal rib lines
    ctx.strokeStyle = '#2b0606';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-26, 14);
    ctx.quadraticCurveTo(-8, -12, 8, -32);
    ctx.moveTo(-18, 22);
    ctx.quadraticCurveTo(10, 2, 28, -8);
    ctx.stroke();
    ctx.restore();
  } else if (demonId === 'ignar') {
    // Glowing volcanic magma fissure down Ignar's chest!
    ctx.save();
    ctx.shadowColor = '#ff5500';
    ctx.shadowBlur = 22 * mood.auraBoost;
    ctx.strokeStyle = '#ff6a00';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(192, 222);
    ctx.lineTo(185, 254);
    ctx.lineTo(199, 282);
    ctx.lineTo(190, 322);
    ctx.lineTo(196, 368);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Shoulder obsidian spikes
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [192 + s * 84, 240],
        [192 + s * 138, 178],
        [192 + s * 118, 260],
      ], '#1b1719', '#ff6a00', 2);
    }
    ctx.restore();
  } else if (demonId === 'gorath') {
    // Layered armored mineral plates & glowing golden-orange tectonic cores
    ctx.save();
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [192 + s * 66, 226],
        [192 + s * 140, 206],
        [192 + s * 150, 270],
        [192 + s * 78, 286],
      ], '#443831', '#1c1613', 3);
      // Glowing core nodes on chest
      const cg = ctx.createRadialGradient(192 + s * 44, 268, 2, 192 + s * 44, 268, 16);
      cg.addColorStop(0, '#fef08a');
      cg.addColorStop(0.5, '#f97316');
      cg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(192 + s * 44, 268, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (demonId === 'raikron') {
    // Black conductive lines & glowing electric arcs across white-muscular chest
    ctx.save();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(192 + s * 22, 232);
      ctx.lineTo(192 + s * 86, 268);
      ctx.lineTo(192 + s * 124, 336);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c084fc';
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(118, 266);
    ctx.lineTo(148, 284);
    ctx.lineTo(166, 262);
    ctx.lineTo(192, 294);
    ctx.lineTo(222, 266);
    ctx.lineTo(256, 292);
    ctx.stroke();
    ctx.restore();
  } else if (demonId === 'nexus') {
    // Asymmetrical elemental shoulders + glowing 6-element convergence core in chest
    ctx.save();
    // Left volcanic/rock shoulder plate, right crystal/plant/plasma armor
    drawHorn(ctx, [[82, 240], [148, 212], [156, 280], [64, 296]], '#3f2e26', '#f97316', 2.4);
    drawHorn(ctx, [[302, 240], [236, 212], [228, 280], [320, 296]], '#1e1b4b', '#38bdf8', 2.4);
    // Chest convergence reactor
    const core = ctx.createRadialGradient(192, 276, 4, 192, 276, 36);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, '#f59e0b');
    core.addColorStop(0.7, '#9333ea');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(192, 276, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Muscular Neck
  ctx.fillStyle = pal.dark;
  ctx.fillRect(160, 174, 64, 48);
  ctx.fillStyle = pal.main;
  ctx.fillRect(168, 174, 48, 44);

  // 5. Monstrous Head & Horns
  const cx = W * 0.5;
  const cy = 146;

  // Horns per demon (sculpted multi-point silhouettes)
  if (demonId === 'gorath') {
    // Jagged tectonic crown horns (matching obsidian rock colossus reference)
    for (const s of [-1, 1]) {
      drawHorn(ctx, [[cx + s * 22, 102], [cx + s * 72, 26], [cx + s * 62, 104], [cx + s * 36, 124]], '#473c36', '#16110e', 2.5);
      drawHorn(ctx, [[cx + s * 46, 118], [cx + s * 108, 62], [cx + s * 84, 132]], '#382f2a', '#16110e', 2.2);
    }
    drawHorn(ctx, [[cx - 18, 98], [cx, 32], [cx + 18, 98]], '#52453e', '#16110e', 2.4);
  } else if (demonId === 'ignar') {
    // Curved volcanic bull-demon obsidian horns with molten tips
    for (const s of [-1, 1]) {
      const hg = ctx.createLinearGradient(cx + s * 25, 110, cx + s * 86, 22);
      hg.addColorStop(0, '#181416');
      hg.addColorStop(0.7, '#2d1c19');
      hg.addColorStop(1, '#ff5500');
      drawHorn(ctx, [
        [cx + s * 22, 104],
        [cx + s * 66, 84],
        [cx + s * 92, 26],
        [cx + s * 56, 60],
        [cx + s * 36, 118],
      ], hg, '#090708', 2.5);
    }
  } else if (demonId === 'zephyros') {
    // Swept aerodynamic silver-blue wind horns
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [cx + s * 20, 102],
        [cx + s * 88, 34],
        [cx + s * 66, 86],
        [cx + s * 36, 116],
      ], '#bae6fd', '#0c4a6e', 2.2);
      drawHorn(ctx, [
        [cx + s * 32, 118],
        [cx + s * 98, 96],
        [cx + s * 48, 130],
      ], '#e0f2fe', '#0284c7', 1.8);
    }
  } else if (demonId === 'thalass') {
    // Massive curving abyssal sea-demon horns + finned pointed ears (reference art)
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [cx + s * 20, 102],
        [cx + s * 76, 82],
        [cx + s * 96, 18],
        [cx + s * 64, 58],
        [cx + s * 36, 116],
      ], '#0f2837', '#7dd3fc', 2.2);
      // Finned ears
      drawHorn(ctx, [
        [cx + s * 46, 136],
        [cx + s * 96, 118],
        [cx + s * 54, 156],
      ], '#163b4d', '#38bdf8', 1.8);
    }
  } else if (demonId === 'raikron') {
    // Lightning-bolt conductive horns crackling with violet/cyan arcs
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [cx + s * 20, 100],
        [cx + s * 56, 68],
        [cx + s * 42, 62],
        [cx + s * 86, 18],
        [cx + s * 62, 82],
        [cx + s * 36, 114],
      ], '#e2e8f0', '#9333ea', 2.4);
    }
  } else if (demonId === 'sylvar') {
    // Organic wood branches sprouting right above & from the eye sockets (Hanami reference!)
    for (const s of [-1, 1]) {
      drawHorn(ctx, [
        [cx + s * 14, 132],
        [cx + s * 28, 92],
        [cx + s * 36, 38],
        [cx + s * 22, 68],
        [cx + s * 16, 46],
        [cx + s * 14, 88],
        [cx + s * 6, 126],
      ], '#3b2b1d', '#140f0a', 2.2);
    }
  } else if (demonId === 'nexus') {
    // SIX distinct elemental horns forming Nexus's sovereign crown!
    const sixHornColors = ['#92400e', '#ea580c', '#38bdf8', '#0284c7', '#a855f7', '#16a34a'];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const idx = i < 3 ? i : i - 3;
      const baseX = cx + s * (16 + idx * 14);
      const baseY = 102 + idx * 10;
      const tipX = cx + s * (38 + idx * 36);
      const tipY = 20 + idx * 24;
      drawHorn(
        ctx,
        [
          [baseX, baseY],
          [tipX, tipY],
          [baseX + s * 14, baseY + 18],
        ],
        '#18181b',
        sixHornColors[i],
        2.6,
      );
    }
  }

  // Head sculpted skull silhouette
  const headGrad = ctx.createRadialGradient(cx, cy - 16, 8, cx, cy, 68);
  headGrad.addColorStop(0, pal.hi);
  headGrad.addColorStop(0.65, pal.main);
  headGrad.addColorStop(1, pal.dark);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 62);
  ctx.quadraticCurveTo(cx + 52, cy - 54, cx + 48, cy + 2);
  ctx.lineTo(cx + 32, cy + 44);
  ctx.lineTo(cx, cy + 56 + mood.jawOpen * 10);
  ctx.lineTo(cx - 32, cy + 44);
  ctx.lineTo(cx - 48, cy + 2);
  ctx.quadraticCurveTo(cx - 52, cy - 54, cx, cy - 62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Facial markings / cracks
  if (demonId === 'sylvar') {
    // Black bark stripes along jaw & cheeks
    ctx.fillStyle = '#111111';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 42, cy - 12);
      ctx.lineTo(cx + s * 22, cy - 4);
      ctx.lineTo(cx + s * 40, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + s * 28, cy + 32);
      ctx.lineTo(cx + s * 14, cy + 52);
      ctx.lineTo(cx + s * 6, cy + 38);
      ctx.closePath();
      ctx.fill();
    }
  } else if (demonId === 'ignar' || demonId === 'gorath' || demonId === 'nexus') {
    ctx.strokeStyle = pal.crack;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 56);
    ctx.lineTo(cx - 5, cy - 28);
    ctx.lineTo(cx + 4, cy - 8);
    ctx.stroke();
  }

  // 6. Eyes (Expressive + Glowing Elemental Irises; Sylvar has deep shadowed branch sockets with subtle emerald glow)
  const eyeColorMap: Record<PrimordialDemonId, string> = {
    gorath: '#fbbf24',
    ignar: '#ff5500',
    zephyros: '#7dd3fc',
    thalass: '#ff5c28',
    raikron: '#e879f9',
    sylvar: '#22c55e',
    nexus: '#fef08a',
  };
  const eyeColor = eyeColorMap[demonId];

  for (const s of [-1, 1]) {
    const ex = cx + s * 20;
    const ey = cy - 8;
    const ew = 15;
    const eh = 7.5 * mood.eyeOpen;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(s * (-0.22 * mood.browTilt));

    // Socket
    ctx.fillStyle = '#070709';
    ctx.beginPath();
    ctx.ellipse(0, 0, ew + 2, eh + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eye
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = 14 * mood.eyeGlow;
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.moveTo(-ew, 0);
    ctx.quadraticCurveTo(0, -eh, ew, 0);
    ctx.quadraticCurveTo(0, eh, -ew, 0);
    ctx.closePath();
    ctx.fill();

    // Hot white pupil core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.2, eh * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Monstrous Jaw & Sharp Teeth (expressive open/smirk/snarl)
  const mouthY = cy + 25;
  const mouthW = 38 + mood.jawOpen * 12;
  const mouthH = 7 + mood.jawOpen * 20;
  ctx.save();
  ctx.fillStyle = '#080507';
  ctx.beginPath();
  ctx.moveTo(cx - mouthW * 0.5, mouthY - mood.smirk * 4);
  ctx.quadraticCurveTo(cx, mouthY - 6, cx + mouthW * 0.5, mouthY - mood.smirk * 4);
  ctx.quadraticCurveTo(cx, mouthY + mouthH, cx - mouthW * 0.5, mouthY - mood.smirk * 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2;
  ctx.stroke();

  const toothColor = demonId === 'ignar' ? '#fed7aa' : demonId === 'sylvar' ? '#f5f0e6' : '#f8fafc';
  drawTeethRow(ctx, cx, mouthY - 3, mouthW * 0.88, 5 + mood.jawOpen * 4, 7, 1, toothColor);
  if (mood.jawOpen > 0.25) {
    drawTeethRow(ctx, cx, mouthY + mouthH - 4, mouthW * 0.74, 4 + mood.jawOpen * 3.5, 6, -1, toothColor);
  }
  ctx.restore();

  // 8. Battle-Wound Cracks / Sparks for 'ferido' expression
  if (mood.woundAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = mood.woundAlpha;
    ctx.strokeStyle = demonId === 'sylvar' ? '#14532d' : meta.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 26);
    ctx.lineTo(cx - 12, cy + 4);
    ctx.lineTo(cx - 24, cy + 28);
    ctx.moveTo(cx + 18, cy + 88);
    ctx.lineTo(cx + 56, cy + 122);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Atmospheric Foreground Particles & Cinematic Vignette
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const px = ((i * 73 + demonId.length * 41) % (W - 24)) + 12;
    const py = ((i * 119 + expression.length * 29) % (H - 24)) + 12;
    const r = 1.4 + (i % 4) * 0.9;
    ctx.fillStyle = i % 2 === 0 ? meta.accentHex : meta.primaryHex;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.28, W * 0.5, H * 0.5, W * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Subtle bottom elemental rim glow
  const rim = ctx.createLinearGradient(0, H - 56, 0, H);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, `${meta.primaryHex}66`);
  ctx.fillStyle = rim;
  ctx.fillRect(0, H - 56, W, 56);

  return cachePortrait(key, canvas.toDataURL('image/png'));
}
