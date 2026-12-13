import * as THREE from 'three';
import { PedroLExpression } from './pedroLSystem';

/**
 * Naruto Storm 3 3-step sharp cel-shading gradient map (light / mid / deep shadow)
 */
export function createStorm3GradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([
    108, 114, 134, 255, // Cool crisp anime shadow band
    194, 198, 208, 255, // Mid cel-shaded tone
    255, 255, 255, 255, // Clean sunlit band
  ]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hand-painted Naruto Storm 3 style anime face texture for Pedro L.
 * IMPORTANT: Iris ALWAYS stays natural pure black across every expression and level (1..100).
 */
export function createPedroLFaceTexture(expression: PedroLExpression): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm light-tan skin base matching reference sheet
  const skinGrad = ctx.createLinearGradient(0, 0, 0, size);
  skinGrad.addColorStop(0, '#efc198');
  skinGrad.addColorStop(0.68, '#eab78c');
  skinGrad.addColorStop(1, '#dfa477');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle Storm 3 cheek/jaw cel shadow contour
  ctx.fillStyle = 'rgba(176, 110, 74, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.quadraticCurveTo(size * 0.5, size * 0.94, size, size * 0.72);
  ctx.lineTo(size, size);
  ctx.lineTo(0, size);
  ctx.closePath();
  ctx.fill();

  // Subtle anime temple shadows
  ctx.fillStyle = 'rgba(160, 98, 66, 0.16)';
  ctx.fillRect(0, 0, size * 0.14, size);
  ctx.fillRect(size * 0.86, 0, size * 0.14, size);

  // Forehead hair-bang cast shadow
  ctx.fillStyle = 'rgba(128, 76, 52, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size * 0.22);
  ctx.lineTo(size * 0.74, size * 0.14);
  ctx.lineTo(size * 0.52, size * 0.26);
  ctx.lineTo(size * 0.31, size * 0.15);
  ctx.lineTo(0, size * 0.23);
  ctx.closePath();
  ctx.fill();

  const eyeY = size * 0.48;
  const leftEyeX = size * 0.34;
  const rightEyeX = size * 0.66;
  const eyeW = size * 0.115;
  const eyeH =
    expression === 'surpreso'
      ? size * 0.064
      : expression === 'focado' || expression === 'irritado'
        ? size * 0.044
        : size * 0.052;

  // Draw eyes (PURE BLACK natural iris — NEVER glowing!)
  const drawEye = (cx: number, isRight: boolean) => {
    const dir = isRight ? 1 : -1;

    if (expression === 'fechado') {
      // Calm closed-eyes line for Lv.100 Planetary Sovereignty startup
      ctx.strokeStyle = '#0d1018';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeW * 0.78, eyeY);
      ctx.quadraticCurveTo(cx, eyeY + 10, cx + eyeW * 0.78, eyeY - 2);
      ctx.stroke();
      return;
    }

    // Sclera (clean off-white with subtle top lid shadow)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - dir * eyeW * 0.74, eyeY + 3);
    ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.05, cx + dir * eyeW * 0.84, eyeY - 5);
    ctx.lineTo(cx + dir * eyeW * 0.72, eyeY + eyeH * 0.62);
    ctx.quadraticCurveTo(cx, eyeY + eyeH * 0.74, cx - dir * eyeW * 0.68, eyeY + eyeH * 0.42);
    ctx.closePath();
    ctx.fillStyle = '#f6f8fc';
    ctx.fill();
    ctx.clip();

    // Subtle upper sclera shadow
    ctx.fillStyle = 'rgba(130, 145, 168, 0.35)';
    ctx.fillRect(cx - eyeW, eyeY - eyeH, eyeW * 2, eyeH * 0.42);

    // Pure natural BLACK iris (strictly black, never cyan/glowing)
    const irisR = expression === 'surpreso' ? size * 0.031 : size * 0.039;
    const irisY = eyeY + (expression === 'focado' ? 1 : 2);
    ctx.fillStyle = '#0c0e14';
    ctx.beginPath();
    ctx.arc(cx - dir * 3, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Deeper charcoal pupil core (natural black depth)
    ctx.fillStyle = '#040508';
    ctx.beginPath();
    ctx.arc(cx - dir * 3, irisY + 1, irisR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Tiny natural anime specular dot (white light reflection, NOT eye glow)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - dir * 3 - irisR * 0.34, irisY - irisR * 0.32, irisR * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Thick sharp Storm 3 upper eyelash line
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - dir * eyeW * 0.78, eyeY + 4);
    ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.12, cx + dir * eyeW * 0.88, eyeY - 7);
    ctx.stroke();

    // Thin lower lid line
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - dir * eyeW * 0.52, eyeY + eyeH * 0.55);
    ctx.quadraticCurveTo(cx, eyeY + eyeH * 0.75, cx + dir * eyeW * 0.65, eyeY + eyeH * 0.56);
    ctx.stroke();

    // Upper eyelid crease
    ctx.strokeStyle = 'rgba(92, 52, 32, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - dir * eyeW * 0.58, eyeY - eyeH * 0.88);
    ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.48, cx + dir * eyeW * 0.72, eyeY - eyeH * 1.05);
    ctx.stroke();
  };

  drawEye(leftEyeX, false);
  drawEye(rightEyeX, true);

  // Expressive sharp anime eyebrows
  const drawBrow = (cx: number, isRight: boolean) => {
    const dir = isRight ? 1 : -1;
    let innerOffset = -4;
    let outerOffset = -18;
    if (expression === 'gritando') {
      innerOffset = 12;
      outerOffset = -28;
    } else if (expression === 'irritado' || expression === 'determinado') {
      innerOffset = 8;
      outerOffset = -24;
    } else if (expression === 'focado' || expression === 'serio') {
      innerOffset = 2;
      outerOffset = -20;
    } else if (expression === 'surpreso') {
      innerOffset = -20;
      outerOffset = -28;
    } else if (expression === 'confiante') {
      innerOffset = -2;
      outerOffset = isRight ? -26 : -16;
    }

    ctx.strokeStyle = '#0d111d';
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - dir * eyeW * 0.84, eyeY - 30 + innerOffset);
    ctx.quadraticCurveTo(cx, eyeY - 40 + (innerOffset + outerOffset) * 0.4, cx + dir * eyeW * 0.92, eyeY - 32 + outerOffset);
    ctx.stroke();
  };

  drawBrow(leftEyeX, false);
  drawBrow(rightEyeX, true);

  // Crisp Naruto Storm 3 nose shadow & bridge
  ctx.fillStyle = 'rgba(148, 88, 56, 0.52)';
  ctx.beginPath();
  ctx.moveTo(size * 0.495, size * 0.51);
  ctx.lineTo(size * 0.478, size * 0.625);
  ctx.lineTo(size * 0.506, size * 0.635);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#47281a';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.496, size * 0.56);
  ctx.lineTo(size * 0.484, size * 0.624);
  ctx.lineTo(size * 0.512, size * 0.632);
  ctx.stroke();

  // Anime mouth expressions matching the 7 reference portraits
  const mouthY = size * 0.745;
  ctx.strokeStyle = '#381e14';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';

  if (expression === 'gritando') {
    // Fierce wide-open Storm 3 battle cry mouth (used during Ponta Incandescente Suprema!)
    ctx.fillStyle = '#4c101b';
    ctx.beginPath();
    ctx.moveTo(size * 0.395, mouthY - 12);
    ctx.quadraticCurveTo(size * 0.5, mouthY - 24, size * 0.605, mouthY - 12);
    ctx.quadraticCurveTo(size * 0.59, mouthY + 46, size * 0.5, mouthY + 48);
    ctx.quadraticCurveTo(size * 0.41, mouthY + 46, size * 0.395, mouthY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Upper & lower teeth rows
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(size * 0.418, mouthY - 12, size * 0.164, 12);
    ctx.fillRect(size * 0.432, mouthY + 34, size * 0.136, 9);
    // Tongue
    ctx.fillStyle = '#be3e52';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 26, size * 0.056, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'irritado') {
    // Open shouting mouth with crisp white teeth & dark mouth interior
    ctx.fillStyle = '#5a1620';
    ctx.beginPath();
    ctx.moveTo(size * 0.415, mouthY - 8);
    ctx.quadraticCurveTo(size * 0.5, mouthY - 18, size * 0.585, mouthY - 8);
    ctx.quadraticCurveTo(size * 0.575, mouthY + 34, size * 0.5, mouthY + 36);
    ctx.quadraticCurveTo(size * 0.425, mouthY + 34, size * 0.415, mouthY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Upper teeth
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(size * 0.43, mouthY - 8, size * 0.14, 11);
    // Tongue hint
    ctx.fillStyle = '#b94a58';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 24, size * 0.045, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'surpreso') {
    ctx.fillStyle = '#5a1620';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, mouthY + 8, size * 0.048, size * 0.042, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'determinado') {
    // Gritted determined teeth
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(size * 0.425, mouthY - 6, size * 0.15, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(size * 0.43, mouthY + 5);
    ctx.lineTo(size * 0.57, mouthY + 5);
    ctx.stroke();
  } else if (expression === 'confiante') {
    // Contained confident side-smirk
    ctx.beginPath();
    ctx.moveTo(size * 0.425, mouthY + 3);
    ctx.quadraticCurveTo(size * 0.51, mouthY + 6, size * 0.59, mouthY - 9);
    ctx.stroke();
  } else if (expression === 'serio' || expression === 'focado') {
    // Stern composed line
    ctx.beginPath();
    ctx.moveTo(size * 0.43, mouthY + 3);
    ctx.quadraticCurveTo(size * 0.5, mouthY - 1, size * 0.57, mouthY + 3);
    ctx.stroke();
  } else {
    // Neutro / fechado
    ctx.beginPath();
    ctx.moveTo(size * 0.435, mouthY);
    ctx.quadraticCurveTo(size * 0.5, mouthY + 4, size * 0.565, mouthY);
    ctx.stroke();
  }

  // Subtle lower lip shadow
  ctx.fillStyle = 'rgba(138, 82, 54, 0.38)';
  ctx.beginPath();
  ctx.ellipse(
    size * 0.5,
    mouthY + (expression === 'gritando' ? 54 : expression === 'irritado' ? 44 : 18),
    18,
    4.5,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hand-painted tactical navy jacket texture with cyan trims, seams, folds, and golden Academia Nexus emblem.
 */
export function createPedroLJacketTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep navy tactical cloth
  ctx.fillStyle = '#141e3b';
  ctx.fillRect(0, 0, size, size);

  // Subtle cel-shaded fold bands
  const foldGrad = ctx.createLinearGradient(0, 0, size, size);
  foldGrad.addColorStop(0, 'rgba(38, 56, 102, 0.35)');
  foldGrad.addColorStop(0.5, 'rgba(12, 18, 36, 0.05)');
  foldGrad.addColorStop(1, 'rgba(7, 11, 24, 0.45)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, size, size);

  // Dark stitching / tactical panel seams
  ctx.strokeStyle = '#090e1f';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  // Horizontal chest & back yoke seam
  ctx.strokeStyle = '#0c1328';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.28);
  ctx.lineTo(size, size * 0.28);
  ctx.stroke();

  // Cyan luminous tactical piping lines (front zipper borders)
  ctx.fillStyle = '#00d0ff';
  ctx.fillRect(size * 0.46, 0, 10, size);
  ctx.fillRect(size * 0.54 - 10, 0, 10, size);

  // Black undershirt strip down center front
  ctx.fillStyle = '#0f121a';
  ctx.fillRect(size * 0.478, 0, size * 0.044, size);

  // Subtle diagonal fabric wrinkle lines (Storm 3 inked line art)
  ctx.strokeStyle = 'rgba(7, 10, 20, 0.72)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = size * (0.45 + i * 0.075);
    ctx.beginPath();
    ctx.moveTo(size * 0.14, y);
    ctx.quadraticCurveTo(size * 0.28, y + 12, size * 0.38, y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.86, y);
    ctx.quadraticCurveTo(size * 0.72, y + 12, size * 0.62, y - 4);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Golden Academia Nexus crest texture ("N" + laurel wreath) for left chest & magnetic armor chestplate.
 */
export function createNexusEmblemTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Dark navy shield backing
  ctx.fillStyle = '#0b1224';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 102, 0, Math.PI * 2);
  ctx.fill();

  // Golden laurel ring
  const goldGrad = ctx.createLinearGradient(30, 20, 220, 230);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#f59e0b');
  goldGrad.addColorStop(1, '#b45309');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 96, 0.25 * Math.PI, 2.25 * Math.PI);
  ctx.stroke();

  // Laurel leaf ticks
  ctx.fillStyle = '#fbbf24';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = size / 2 + Math.cos(a) * 96;
    const y = size / 2 + Math.sin(a) * 96;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bold serif "N"
  ctx.fillStyle = goldGrad;
  ctx.font = '900 124px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', size / 2, size / 2 + 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Painted blue-black anime hair texture with subtle Storm 3 angled cyan-indigo specular band.
 */
export function createPedroLHairTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#121a30');
  base.addColorStop(0.45, '#0c1222');
  base.addColorStop(1, '#080b14');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle blue anime hair highlight band
  ctx.fillStyle = 'rgba(56, 138, 224, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.28);
  ctx.lineTo(size, size * 0.22);
  ctx.lineTo(size, size * 0.34);
  ctx.lineTo(0, size * 0.4);
  ctx.closePath();
  ctx.fill();

  // Vertical hair strand ink lines
  ctx.strokeStyle = 'rgba(4, 6, 12, 0.72)';
  ctx.lineWidth = 2.5;
  for (let x = 8; x < size; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + ((x % 28) - 14) * 0.3, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Painted Earth continents + glowing polar magnetic latitude grid for Lv.100 Planetary Sovereignty.
 */
export function createPlanetaryEarthTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean navy-cobalt
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0c4a6e');
  bg.addColorStop(0.5, '#082f49');
  bg.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Stylized glowing continents
  ctx.fillStyle = '#0ea5e9';
  const blobs = [
    [95, 92, 54, 34],
    [130, 165, 34, 48],
    [255, 86, 62, 36],
    [275, 148, 44, 48],
    [365, 96, 72, 42],
    [420, 178, 36, 24],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cyan magnetic latitude / longitude energy lattice
  ctx.strokeStyle = 'rgba(56, 232, 255, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 32; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Glowing North & South magnetic poles
  const north = ctx.createLinearGradient(0, 0, 0, 42);
  north.addColorStop(0, 'rgba(103, 232, 249, 0.95)');
  north.addColorStop(1, 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, w, 42);

  const south = ctx.createLinearGradient(0, h - 42, 0, h);
  south.addColorStop(0, 'rgba(103, 232, 249, 0)');
  south.addColorStop(1, 'rgba(103, 232, 249, 0.95)');
  ctx.fillStyle = south;
  ctx.fillRect(0, h - 42, w, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial ground contact shadow texture for Pedro L 3D preview & Studio scenes.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

