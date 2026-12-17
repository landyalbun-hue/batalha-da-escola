import * as THREE from 'three';

export const ps1ShaderUniforms = {
  uJitterEnabled: { value: 1.0 },
  uSnapRes: { value: new THREE.Vector2(220, 150) },
};

/**
 * Injects optional PS1 fixed-point vertex snapping (GTE jitter) into standard Three.js materials
 * while preserving full lighting, fog, and shadows.
 */
export function applyPS1Material<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJitterEnabled = ps1ShaderUniforms.uJitterEnabled;
    shader.uniforms.uSnapRes = ps1ShaderUniforms.uSnapRes;

    shader.vertexShader =
      `uniform float uJitterEnabled;\nuniform vec2 uSnapRes;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if (uJitterEnabled > 0.5 && gl_Position.w > 0.001) {
        vec2 ndc = gl_Position.xy / gl_Position.w;
        vec2 snapped = floor(ndc * uSnapRes + 0.5) / uSnapRes;
        gl_Position.xy = snapped * gl_Position.w;
      }
      `,
    );
  };
  material.customProgramCacheKey = () => 'ps1_vertex_snap_v1';
  return material;
}

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface ArenaTextureSet {
  concreteFloor: THREE.CanvasTexture;
  corrugatedWall: THREE.CanvasTexture;
  stainedBrick: THREE.CanvasTexture;
  rustBarrel: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  waterPool: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glassWindow: THREE.CanvasTexture;
  tournamentFloor: THREE.CanvasTexture;
  rooftopFloor: THREE.CanvasTexture;
  ruinsStone: THREE.CanvasTexture;
  bleacherConcrete: THREE.CanvasTexture;
  dispose: () => void;
}

export function createArenaTextures(): ArenaTextureSet {
  const concreteFloor = makePixelTexture(
    128,
    128,
    (ctx, w, h) => {
      const rand = seededRand(101);
      ctx.fillStyle = '#3b4248';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 420; i++) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const sz = 2 + Math.floor(rand() * 10);
        const v = 46 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 8})`;
        ctx.fillRect(x, y, sz, sz);
      }

      for (let i = 0; i < 18; i++) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const r = 6 + Math.floor(rand() * 14);
        ctx.fillStyle = 'rgba(18, 22, 26, 0.35)';
        ctx.fillRect(x - r / 2, y - r / 2, r, r * 0.7);
      }

      ctx.fillStyle = 'rgba(16, 20, 24, 0.55)';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillRect(0, 64, w, 1);
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(64, 0, 1, h);
    },
    6,
    5,
  );

  const corrugatedWall = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const rand = seededRand(202);
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = '#2c2b2c';
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = '#474340';
        ctx.fillRect(x + 2, 0, 1, h);
        ctx.fillStyle = '#1c1d20';
        ctx.fillRect(x + 3, 0, 1, h);
      }
      for (let i = 0; i < 90; i++) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 45, 32, 0.28)' : 'rgba(12, 14, 18, 0.35)';
        ctx.fillRect(x, y, 2, 4 + Math.floor(rand() * 10));
      }
      ctx.fillStyle = '#17191d';
      ctx.fillRect(0, 30, w, 3);
    },
    8,
    3,
  );

  const stainedBrick = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const rand = seededRand(303);
      ctx.fillStyle = '#363a3e';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        const offset = (y / 8) % 2 === 0 ? 0 : 8;
        for (let x = -8; x < w; x += 16) {
          const shade = 44 + Math.floor(rand() * 34);
          ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
          ctx.fillRect(x + offset + 1, y + 1, 14, 6);
        }
      }
      for (let i = 0; i < 65; i++) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const s = 3 + Math.floor(rand() * 8);
        ctx.fillStyle = rand() > 0.4 ? 'rgba(15, 18, 22, 0.45)' : 'rgba(110, 118, 122, 0.2)';
        ctx.fillRect(x, y, s, s);
      }
    },
    5,
    2,
  );

  const rustBarrel = makePixelTexture(32, 32, (ctx, w, h) => {
    const rand = seededRand(404);
    ctx.fillStyle = '#5c2d1f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3b1e16';
    ctx.fillRect(0, 9, w, 2);
    ctx.fillRect(0, 21, w, 2);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(0, 13, w, 6);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(25,15,12,0.45)' : 'rgba(180,95,40,0.35)';
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  const crateWood = makePixelTexture(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#5a432d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2d2015';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    ctx.beginPath();
    ctx.moveTo(3, 3);
    ctx.lineTo(w - 3, h - 3);
    ctx.moveTo(w - 3, 3);
    ctx.lineTo(3, h - 3);
    ctx.stroke();
    ctx.fillStyle = '#3d3f44';
    ctx.fillRect(0, 0, 5, 5);
    ctx.fillRect(w - 5, 0, 5, 5);
    ctx.fillRect(0, h - 5, 5, 5);
    ctx.fillRect(w - 5, h - 5, 5, 5);
  });

  const hazardStripe = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#c28b16';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#181a1e';
      for (let i = -32; i < 64; i += 12) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 6, 0);
        ctx.lineTo(i - 10, h);
        ctx.lineTo(i - 16, h);
        ctx.closePath();
        ctx.fill();
      }
    },
    10,
    1,
  );

  const waterPool = makePixelTexture(64, 64, (ctx, w, h) => {
    const rand = seededRand(505);
    ctx.fillStyle = '#143242';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(8, 22, 32, 0.4)';
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 6, 2);
    }
  });

  const glassWindow = makePixelTexture(
    64,
    32,
    (ctx, w, h) => {
      const rand = seededRand(606);
      ctx.fillStyle = '#32484e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 175, 185, 0.18)' : 'rgba(20, 32, 36, 0.35)';
        ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 4, 6);
      }
      ctx.strokeStyle = '#141a1d';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w, h);
      ctx.fillStyle = '#141a1d';
      ctx.fillRect(w / 2 - 1, 0, 3, h);
    },
    3,
    1,
  );

  // Classic PS1 martial tournament tile slab texture (stone + subtle golden trim grid)
  const tournamentFloor = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const rand = seededRand(707);
      ctx.fillStyle = '#8b7d6b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        for (let x = 0; x < w; x += 16) {
          const v = 122 + Math.floor(rand() * 26);
          ctx.fillStyle = `rgb(${v}, ${v - 8}, ${v - 18})`;
          ctx.fillRect(x + 1, y + 1, 14, 14);
        }
      }
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,245,220,0.12)' : 'rgba(40,30,20,0.18)';
        ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 3, 2);
      }
    },
    8,
    6,
  );

  // Rooftop high-tech concrete pad texture
  const rooftopFloor = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const rand = seededRand(808);
      ctx.fillStyle = '#4a5260';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        const v = 64 + Math.floor(rand() * 26);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 12})`;
        ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 4, 4);
      }
      ctx.strokeStyle = '#2d3440';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.fillStyle = '#363f4e';
      ctx.fillRect(0, 31, w, 2);
      ctx.fillRect(31, 0, 2, h);
    },
    7,
    5,
  );

  // Ancient mossy subterranean stone tiles
  const ruinsStone = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const rand = seededRand(909);
      ctx.fillStyle = '#2d3a3c';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        const shift = (y / 16) % 2 === 0 ? 0 : 8;
        for (let x = -8; x < w; x += 16) {
          const v = 42 + Math.floor(rand() * 24);
          ctx.fillStyle = `rgb(${v}, ${v + 11}, ${v + 12})`;
          ctx.fillRect(x + shift + 1, y + 1, 14, 14);
        }
      }
      // Moss patches
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(38, 92, 56, 0.35)';
        ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 4, 3);
      }
    },
    7,
    5,
  );

  // Stadium concrete bleachers texture
  const bleacherConcrete = makePixelTexture(
    64,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#27303d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1b222c';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(0, y, w, 2);
      }
      ctx.fillStyle = '#3a4658';
      for (let x = 0; x < w; x += 16) {
        ctx.fillRect(x, 0, 1, h);
      }
    },
    8,
    2,
  );

  const contactShadow = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.32)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  })();

  return {
    concreteFloor,
    corrugatedWall,
    stainedBrick,
    rustBarrel,
    crateWood,
    hazardStripe,
    waterPool,
    contactShadow,
    glassWindow,
    tournamentFloor,
    rooftopFloor,
    ruinsStone,
    bleacherConcrete,
    dispose: () => {
      concreteFloor.dispose();
      corrugatedWall.dispose();
      stainedBrick.dispose();
      rustBarrel.dispose();
      crateWood.dispose();
      hazardStripe.dispose();
      waterPool.dispose();
      contactShadow.dispose();
      glassWindow.dispose();
      tournamentFloor.dispose();
      rooftopFloor.dispose();
      ruinsStone.dispose();
      bleacherConcrete.dispose();
    },
  };
}

/**
 * Generates an authentic low-res PS1 pixelated face texture for a character head.
 */
export function createFaceTexture(
  skinHex: string,
  hairHex: string,
  accentHex: string,
  genderFrame: 'masculine' | 'feminine',
  eyeHex?: string,
): THREE.CanvasTexture {
  return makePixelTexture(32, 32, (ctx, w, h) => {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle PS1 shading around cheeks & chin
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, 26, w, 6);
    ctx.fillRect(0, 0, 3, h);
    ctx.fillRect(w - 3, 0, 3, h);

    // Forehead hair fringe
    ctx.fillStyle = hairHex;
    ctx.fillRect(0, 0, w, 5);
    ctx.fillRect(2, 5, 5, 2);
    ctx.fillRect(w - 7, 5, 5, 2);

    // Eyebrows
    ctx.fillStyle = hairHex;
    ctx.fillRect(6, 11, 7, 2);
    ctx.fillRect(19, 11, 7, 2);

    // Eyes (white sclera + custom/dark iris + subtle glint)
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(7, 14, 6, 3);
    ctx.fillRect(19, 14, 6, 3);

    ctx.fillStyle = eyeHex || '#111827';
    ctx.fillRect(9, 14, 3, 3);
    ctx.fillRect(20, 14, 3, 3);

    ctx.fillStyle = eyeHex ? '#ffffff' : accentHex;
    ctx.fillRect(10, 15, 1, 1);
    ctx.fillRect(21, 15, 1, 1);

    // Nose shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(15, 17, 2, 4);

    // Mouth
    ctx.fillStyle = genderFrame === 'feminine' ? '#a25656' : '#6e4238';
    ctx.fillRect(12, 23, 8, 2);
  });
}

/**
 * Generates low-res pixelated fabric texture for outfits.
 */
export function createClothTexture(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  style: string,
): THREE.CanvasTexture {
  return makePixelTexture(32, 32, (ctx, w, h) => {
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, w, h);

    // Dithered PS1 pixel weave
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = 0; y < h; y += 2) {
      for (let x = (y % 4 === 0 ? 0 : 1); x < w; x += 2) {
        ctx.fillRect(x, y, 1, 1);
      }
    }

    if (style === 'blazer') {
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(13, 0, 6, 18);
      ctx.fillStyle = accentHex;
      ctx.fillRect(15, 2, 2, 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(11, 0, 2, 12);
      ctx.fillRect(19, 0, 2, 12);
    } else if (style === 'martial_gi') {
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(0, 24, w, 5);
      ctx.fillStyle = accentHex;
      ctx.fillRect(12, 0, 3, 14);
      ctx.fillRect(17, 0, 3, 14);
    } else if (style === 'tracksuit') {
      ctx.fillStyle = accentHex;
      ctx.fillRect(2, 0, 3, h);
      ctx.fillRect(w - 5, 0, 3, h);
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(15, 0, 2, h);
    } else if (style === 'combat_vest') {
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(4, 4, 24, 9);
      ctx.fillRect(4, 15, 24, 8);
      ctx.fillStyle = accentHex;
      ctx.fillRect(14, 5, 4, 3);
    } else {
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(0, 25, w, 4);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 24, w, 1);
      ctx.fillRect(14, 0, 4, 24);
    }
  });
}
