import * as THREE from 'three';
import { StudentRecord } from '../../types/game';

export type ChibiDirection8 = 'S' | 'SE' | 'E' | 'NE' | 'N' | 'NW' | 'W' | 'SW';
export type ChibiAnimState = 'idle' | 'idle_extra' | 'walk' | 'run';

interface AtlasSpec {
  cols: number;
  rows: number;
  animations: Record<ChibiAnimState, Partial<Record<ChibiDirection8, [number, number][]>>>;
}

const VX_ATLAS_URL = '/assets/story/characters/vx/sprites/vx_chibi_atlas.png';

const VX_ATLAS_SPEC: AtlasSpec = {
  cols: 8,
  rows: 7,
  animations: {
    idle: {
      S: [[0, 0]],
      SE: [[1, 0]],
      E: [[2, 0]],
      NE: [[2, 0]],
      N: [[3, 0]],
      NW: [[4, 0]],
      W: [[4, 0]],
      SW: [[5, 0]],
    },
    idle_extra: {
      S: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [4, 1], [2, 1]],
      SE: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [4, 1], [2, 1]],
      SW: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [4, 1], [2, 1]],
    },
    walk: {
      S: [[0, 4], [1, 4], [2, 4], [3, 4]],
      SE: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]],
      E: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]],
      NE: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]],
      N: [[4, 4], [5, 4], [6, 4], [7, 4]],
      NW: [[0, 5], [1, 5], [2, 5], [3, 5]],
      W: [[0, 5], [1, 5], [2, 5], [3, 5]],
      SW: [[0, 5], [1, 5], [2, 5], [3, 5]],
    },
    run: {
      S: [[0, 4], [1, 4], [2, 4], [3, 4]],
      SE: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]],
      E: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]],
      NE: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]],
      N: [[4, 4], [5, 4], [6, 4], [7, 4]],
      NW: [[4, 5], [5, 5], [6, 5], [7, 5]],
      W: [[4, 5], [5, 5], [6, 5], [7, 5]],
      SW: [[4, 5], [5, 5], [6, 5], [7, 5]],
    },
  },
};

const PROCEDURAL_ATLAS_SPEC: AtlasSpec = {
  cols: 4,
  rows: 4,
  animations: {
    idle: {
      S: [[0, 0]],
      SE: [[0, 0]],
      SW: [[0, 0]],
      N: [[0, 1]],
      NE: [[0, 1]],
      NW: [[0, 1]],
      W: [[0, 2]],
      E: [[0, 3]],
    },
    idle_extra: {
      S: [[0, 0], [2, 0], [0, 0]],
    },
    walk: {
      S: [[0, 0], [1, 0], [2, 0], [3, 0]],
      SE: [[0, 3], [1, 3], [2, 3], [3, 3]],
      E: [[0, 3], [1, 3], [2, 3], [3, 3]],
      NE: [[0, 3], [1, 3], [2, 3], [3, 3]],
      N: [[0, 1], [1, 1], [2, 1], [3, 1]],
      NW: [[0, 2], [1, 2], [2, 2], [3, 2]],
      W: [[0, 2], [1, 2], [2, 2], [3, 2]],
      SW: [[0, 2], [1, 2], [2, 2], [3, 2]],
    },
    run: {
      S: [[1, 0], [3, 0]],
      SE: [[1, 3], [3, 3]],
      E: [[1, 3], [3, 3]],
      NE: [[1, 3], [3, 3]],
      N: [[1, 1], [3, 1]],
      NW: [[1, 2], [3, 2]],
      W: [[1, 2], [3, 2]],
      SW: [[1, 2], [3, 2]],
    },
  },
};

// --- Shared texture caches (minimizes GPU memory & draw overhead on Android) ---
let cachedVxTexture: THREE.Texture | null = null;
let cachedShadowTexture: THREE.CanvasTexture | null = null;
const proceduralTextureCache = new Map<string, THREE.CanvasTexture>();

function getVxAtlasTexture(): THREE.Texture {
  if (cachedVxTexture) return cachedVxTexture;
  const loader = new THREE.TextureLoader();
  const tex = loader.load(VX_ATLAS_URL);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedVxTexture = tex;
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTexture) return cachedShadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(48, 48, 8, 48, 48, 44);
  grad.addColorStop(0, 'rgba(8, 12, 22, 0.56)');
  grad.addColorStop(0.55, 'rgba(8, 12, 22, 0.34)');
  grad.addColorStop(1, 'rgba(8, 12, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  cachedShadowTexture = tex;
  return tex;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Generates an individualized Yu-Gi-Oh! GX Tag Force style 4x4 chibi sprite atlas
 * for any non-VX student based on their exact visual attributes (hair, eyes, skin,
 * uniform/jacket, glasses, gender silhouette, aura accent).
 * Never reuses VX's sprite so every student looks distinct on campus.
 */
function getStudentProceduralChibiTexture(student: StudentRecord): THREE.CanvasTexture {
  const cacheKey = `${student.id}_${student.visual?.hairHex || ''}_${student.visual?.primaryHex || ''}`;
  const existing = proceduralTextureCache.get(cacheKey);
  if (existing) return existing;

  const CELL = 160;
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 4;
  canvas.height = CELL * 4;
  const ctx = canvas.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const vis = student.visual;
  const hair = vis?.hairHex || '#262b38';
  const hairDark = shadeHex(hair, 0.62);
  const hairLight = shadeHex(hair, 1.32);
  const skin = vis?.skinHex || '#f2c6a0';
  const skinShadow = shadeHex(skin, 0.85);
  const eyes = vis?.eyeHex || '#2f7df4';
  const isDemon =
    student.role === 'Vilão' &&
    /malakor|nexus|pyro|aero|terra|aqua|volt|sylvar/i.test(student.name);
  const jacket = vis?.primaryHex || (isDemon ? '#1f1629' : '#f4f6fb');
  const jacketTrim = vis?.accentHex || '#eab308';
  const pants = vis?.secondaryHex || '#222634';
  const isFemale = vis?.genderFrame === 'feminine';
  const hasGlasses = vis?.accessory === 'glasses' || vis?.accessory === 'sunglasses';
  const hairStyle = vis?.hairStyle || (isFemale ? 'long_straight' : 'spiky');
  const outline = '#18141e';

  // Rows: 0=S (front), 1=N (back), 2=W (left), 3=E (right)
  // Cols: 0=idle, 1=stepA, 2=idle/blink, 3=stepB
  const dirs: Array<'S' | 'N' | 'W' | 'E'> = ['S', 'N', 'W', 'E'];

  for (let row = 0; row < 4; row++) {
    const dir = dirs[row];
    for (let col = 0; col < 4; col++) {
      const cx = col * CELL + CELL * 0.5;
      const baseY = row * CELL + CELL - 12;
      const stepPhase = col === 1 ? -1 : col === 3 ? 1 : 0;
      const bobY = stepPhase !== 0 ? -4 : (col === 2 ? -1.5 : 0);
      const isBlink = dir === 'S' && col === 2;

      ctx.save();
      ctx.translate(cx, baseY + bobY);

      const side = dir === 'W' ? -1 : dir === 'E' ? 1 : 0;
      const isBack = dir === 'N';

      // --- Back hair layer (for long / shoulder_wave / twin_buns / ponytail) ---
      if (
        isFemale &&
        (hairStyle === 'long_straight' ||
          hairStyle === 'shoulder_wave' ||
          hairStyle === 'twin_buns' ||
          hairStyle === 'ponytail')
      ) {
        ctx.fillStyle = hairDark;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-27, -96, 54, 58, 16);
        ctx.fill();
        ctx.stroke();
      }

      // --- Legs & Boots ---
      const drawBoot = (bx: number, by: number, w: number, h: number) => {
        ctx.fillStyle = pants;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.roundRect(bx - w / 2, by - h, w, h, 5);
        ctx.fill();
        ctx.stroke();
        // Shoe sole highlight
        ctx.fillStyle = '#141720';
        ctx.beginPath();
        ctx.roundRect(bx - w / 2 - 1, by - 9, w + 2, 9, 4);
        ctx.fill();
        ctx.stroke();
      };

      if (side === 0) {
        const lLift = stepPhase < 0 ? -5 : 0;
        const rLift = stepPhase > 0 ? -5 : 0;
        drawBoot(-10, lLift, 14, 24);
        drawBoot(10, rLift, 14, 24);
      } else {
        const stride = stepPhase * 9;
        drawBoot(-stride * 0.8, stepPhase < 0 ? -3 : 0, 14, 23);
        drawBoot(stride * 0.8, stepPhase > 0 ? -3 : 0, 14, 23);
      }

      // --- Torso / Academy Uniform / Jacket ---
      const torsoW = side === 0 ? 38 : 28;
      const torsoH = 34;
      const torsoTop = -55;

      // Skirt for female students
      if (isFemale && !isDemon) {
        ctx.fillStyle = pants;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(-torsoW * 0.48, -28);
        ctx.lineTo(torsoW * 0.48, -28);
        ctx.lineTo(torsoW * 0.62, -14);
        ctx.lineTo(-torsoW * 0.62, -14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Main jacket body
      ctx.fillStyle = jacket;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-torsoW / 2, torsoTop, torsoW, torsoH, 9);
      ctx.fill();
      ctx.stroke();

      // Inner shirt / tie / golden trim
      if (!isBack && side === 0) {
        ctx.fillStyle = '#1a1d28';
        ctx.beginPath();
        ctx.moveTo(-7, torsoTop + 2);
        ctx.lineTo(7, torsoTop + 2);
        ctx.lineTo(5, torsoTop + torsoH - 2);
        ctx.lineTo(-5, torsoTop + torsoH - 2);
        ctx.closePath();
        ctx.fill();

        // Trim accent stripes
        ctx.strokeStyle = jacketTrim;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7, torsoTop + 3);
        ctx.lineTo(-7, torsoTop + torsoH - 3);
        ctx.moveTo(7, torsoTop + 3);
        ctx.lineTo(7, torsoTop + torsoH - 3);
        ctx.stroke();
      } else {
        // Trim band on back/side
        ctx.fillStyle = jacketTrim;
        ctx.fillRect(-torsoW / 2 + 3, torsoTop + torsoH - 7, torsoW - 6, 4);
      }

      // --- Arms ---
      const armSwing = stepPhase * 5;
      ctx.fillStyle = jacket;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.6;
      if (side === 0) {
        ctx.beginPath();
        ctx.roundRect(-torsoW / 2 - 9, torsoTop + 3 + armSwing * 0.5, 11, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(torsoW / 2 - 2, torsoTop + 3 - armSwing * 0.5, 11, 24, 5);
        ctx.fill();
        ctx.stroke();
        // Hands
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(-torsoW / 2 - 3.5, torsoTop + 27 + armSwing * 0.5, 4.5, 0, Math.PI * 2);
        ctx.arc(torsoW / 2 + 3.5, torsoTop + 27 - armSwing * 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(-6 + armSwing, torsoTop + 4, 12, 23, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(armSwing, torsoTop + 27, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // --- Chibi Head (classic Tag Force oversized anime head!) ---
      const headY = -86;
      const headR = 31;

      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(side * 2, headY + 4, headR * (side === 0 ? 1 : 0.94), headR * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle chin shadow
      if (!isBack) {
        ctx.fillStyle = skinShadow;
        ctx.beginPath();
        ctx.ellipse(side * 2, headY + 25, 13, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // --- Eyes & Mouth (when facing front or side) ---
      if (!isBack) {
        const drawEye = (ex: number, ey: number, ew: number, eh: number) => {
          if (isBlink) {
            ctx.strokeStyle = outline;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(ex - ew * 0.7, ey + 1);
            ctx.quadraticCurveTo(ex, ey + 4, ex + ew * 0.7, ey + 1);
            ctx.stroke();
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = eyes;
          ctx.beginPath();
          ctx.ellipse(ex + side * 1.2, ey + 0.5, ew * 0.72, eh * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#11141d';
          ctx.beginPath();
          ctx.arc(ex + side * 1.4, ey + 1, ew * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - ew * 0.25, ey - eh * 0.28, 2.2, 0, Math.PI * 2);
          ctx.fill();
          // Upper lash
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(ex, ey, ew, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        };

        if (side === 0) {
          drawEye(-11.5, headY + 7, 6.2, 7.6);
          drawEye(11.5, headY + 7, 6.2, 7.6);
          // Glasses if applicable
          if (hasGlasses) {
            ctx.strokeStyle = '#252a38';
            ctx.lineWidth = 2.2;
            ctx.strokeRect(-19, headY + 1, 15, 11);
            ctx.strokeRect(4, headY + 1, 15, 11);
            ctx.beginPath();
            ctx.moveTo(-4, headY + 6);
            ctx.lineTo(4, headY + 6);
            ctx.stroke();
          }
          // Subtle anime mouth
          ctx.strokeStyle = '#5c382c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4, headY + 21);
          ctx.quadraticCurveTo(0, headY + 23.5, 4, headY + 21);
          ctx.stroke();
        } else {
          drawEye(side * 15, headY + 7, 5.2, 7.2);
          if (hasGlasses) {
            ctx.strokeStyle = '#252a38';
            ctx.lineWidth = 2.2;
            ctx.strokeRect(side * 15 - 6, headY + 1, 12, 11);
          }
        }
      }

      // --- Hair Dome & Silhouette ---
      ctx.fillStyle = hair;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4;

      if (isBack) {
        // Full back hair coverage
        ctx.beginPath();
        ctx.arc(0, headY - 1, headR + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Spiky crown tips
        ctx.beginPath();
        ctx.moveTo(-26, headY - 18);
        ctx.lineTo(-34, headY - 34);
        ctx.lineTo(-14, headY - 29);
        ctx.lineTo(0, headY - 42);
        ctx.lineTo(14, headY - 29);
        ctx.lineTo(34, headY - 34);
        ctx.lineTo(26, headY - 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Top & side hair cap
        ctx.beginPath();
        ctx.arc(0, headY - 5, headR + 3, Math.PI * 0.92, Math.PI * 2.08);
        // Bangs across forehead
        if (side === 0) {
          ctx.lineTo(30, headY + 8);
          ctx.lineTo(21, headY - 2);
          ctx.lineTo(14, headY + 6);
          ctx.lineTo(5, headY - 4);
          ctx.lineTo(-2, headY + 7);
          ctx.lineTo(-11, headY - 4);
          ctx.lineTo(-19, headY + 5);
          ctx.lineTo(-30, headY + 8);
        } else {
          ctx.lineTo(side * 24, headY + 2);
          ctx.lineTo(side * 12, headY - 2);
          ctx.lineTo(-side * 8, headY + 10);
          ctx.lineTo(-side * 29, headY + 12);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Spiky / voluminous anime crown accents
        if (hairStyle === 'spiky' || hairStyle === 'messy' || hairStyle === 'short_clean' || isDemon) {
          ctx.beginPath();
          ctx.moveTo(-24, headY - 20);
          ctx.lineTo(-35, headY - 35);
          ctx.lineTo(-12, headY - 28);
          ctx.lineTo(2, headY - 44);
          ctx.lineTo(15, headY - 29);
          ctx.lineTo(34, headY - 34);
          ctx.lineTo(24, headY - 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Anime hair highlight streak
        ctx.fillStyle = hairLight;
        ctx.beginPath();
        ctx.ellipse(-8 + side * 4, headY - 20, 12, 4.5, -0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Demon horns if demon faction
      if (isDemon) {
        ctx.fillStyle = jacketTrim;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, headY - 26);
        ctx.lineTo(-28, headY - 48);
        ctx.lineTo(-8, headY - 30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(18, headY - 26);
        ctx.lineTo(28, headY - 48);
        ctx.lineTo(8, headY - 30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  proceduralTextureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Compute 8-direction label from world movement/facing vector projected into
 * isometric screen space (camRight, camForwardXZ).
 * Ensures Left/Right/Up/Down inputs map naturally to authentic sprite directions
 * WITHOUT ever mirroring the texture horizontally.
 */
export function resolveChibiDirection8(
  dirX: number,
  dirZ: number,
  camRightX: number,
  camRightZ: number,
  camForwardX: number,
  camForwardZ: number,
  fallback: ChibiDirection8 = 'S'
): ChibiDirection8 {
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.001) return fallback;
  const nx = dirX / len;
  const nz = dirZ / len;
  // Screen X: + right, - left; Screen Y: + up (away from camera), - down (towards camera)
  const sx = nx * camRightX + nz * camRightZ;
  const sy = nx * camForwardX + nz * camForwardZ;
  const angle = Math.atan2(sy, sx); // 0 = E, PI/2 = N, PI = W, -PI/2 = S
  const deg = (angle * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return 'E';
  if (deg >= 22.5 && deg < 67.5) return 'NE';
  if (deg >= 67.5 && deg < 112.5) return 'N';
  if (deg >= 112.5 && deg < 157.5) return 'NW';
  if (deg >= 157.5 || deg < -157.5) return 'W';
  if (deg >= -157.5 && deg < -112.5) return 'SW';
  if (deg >= -112.5 && deg < -67.5) return 'S';
  return 'SE';
}

export class ChibiActor {
  public readonly root: THREE.Group;
  public readonly spriteMesh: THREE.Mesh;
  public readonly shadowMesh: THREE.Mesh;
  public readonly isVx: boolean;
  private readonly spec: AtlasSpec;
  private readonly spriteGeo: THREE.PlaneGeometry;
  private readonly spriteMat: THREE.MeshBasicMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;

  public direction: ChibiDirection8 = 'S';
  public animState: ChibiAnimState = 'idle';
  private animTimer = 0;
  private idleHoldTimer = 0;
  private currentCol = -1;
  private currentRow = -1;
  private readonly baseScale: number;
  private dustTimer = 0;

  constructor(student: StudentRecord, isPlayer = false) {
    this.isVx = student.id === 'vx';
    this.spec = this.isVx ? VX_ATLAS_SPEC : PROCEDURAL_ATLAS_SPEC;
    this.root = new THREE.Group();

    const heightScale = student.visual?.height ? THREE.MathUtils.clamp(student.visual.height / 1.74, 0.92, 1.08) : 1.0;
    this.baseScale = (isPlayer ? 1.88 : 1.78) * heightScale;

    const tex = this.isVx ? getVxAtlasTexture() : getStudentProceduralChibiTexture(student);

    // Bottom-center anchored quad so feet always sit at local y = 0
    this.spriteGeo = new THREE.PlaneGeometry(this.baseScale, this.baseScale);
    this.spriteGeo.translate(0, this.baseScale * 0.48, 0);

    // Opaque alphaTest ensures accurate 3D Z-buffer depth sorting behind props/walls/trees/NPCs!
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: tex,
      alphaTest: 0.42,
      transparent: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.spriteMesh = new THREE.Mesh(this.spriteGeo, this.spriteMat);
    this.spriteMesh.renderOrder = 2;
    this.root.add(this.spriteMesh);

    // Soft circular contact shadow grounded directly on terrain
    const shadowGeo = new THREE.PlaneGeometry(this.baseScale * 0.62, this.baseScale * 0.44);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadowMesh.position.y = 0.035;
    this.shadowMesh.renderOrder = 1;
    this.root.add(this.shadowMesh);

    this.applyFrame(0, 0);
  }

  private applyFrame(col: number, row: number): void {
    if (col === this.currentCol && row === this.currentRow) return;
    this.currentCol = col;
    this.currentRow = row;

    const { cols, rows } = this.spec;
    // Slight 0.002 inset prevents adjacent cell bleeding under linear filtering
    const padU = 0.002;
    const padV = 0.002;
    const u0 = col / cols + padU;
    const u1 = (col + 1) / cols - padU;
    // PNG row 0 is top of image -> v = 1 in Three.js UV coordinates
    const v1 = 1 - row / rows - padV;
    const v0 = 1 - (row + 1) / rows + padV;

    const uv = this.spriteGeo.attributes.uv as THREE.BufferAttribute;
    uv.setXY(0, u0, v1);
    uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
  }

  /**
   * Aligns the upright 2.5D chibi sprite plane toward the orthographic isometric camera
   * without tilting it flat, preserving crisp Tag Force silhouette proportions.
   */
  public faceIsometricCamera(camera: THREE.Camera): void {
    this.spriteMesh.quaternion.copy(camera.quaternion);
  }

  public update(
    dt: number,
    speed: number,
    isRunning: boolean,
    isSeated: boolean,
    dir: ChibiDirection8,
    camera: THREE.Camera
  ): { emitDust: boolean } {
    this.direction = dir;
    let emitDust = false;

    const moving = speed > 0.14 && !isSeated;
    if (moving) {
      this.idleHoldTimer = 0;
      this.animState = isRunning && speed > 3.6 ? 'run' : 'walk';
      const fps = this.animState === 'run'
        ? (this.isVx ? 13 : 10)
        : (this.isVx ? 10 : 7.5);
      this.animTimer += dt * fps * THREE.MathUtils.clamp(speed / (isRunning ? 7.2 : 4.2), 0.7, 1.35);

      if (this.animState === 'run') {
        this.dustTimer += dt;
        if (this.dustTimer > 0.16) {
          this.dustTimer = 0;
          emitDust = true;
        }
      } else {
        this.dustTimer = 0;
      }
    } else {
      this.dustTimer = 0;
      this.idleHoldTimer += dt;
      const canExtra = (dir === 'S' || dir === 'SE' || dir === 'SW') && !isSeated;
      if (canExtra && this.idleHoldTimer > 3.8) {
        this.animState = 'idle_extra';
        this.animTimer += dt * 2.4;
        if (this.animTimer >= 8) {
          this.animTimer = 0;
          this.idleHoldTimer = 0.8;
        }
      } else {
        this.animState = 'idle';
        this.animTimer += dt * 2.2;
      }
    }

    // Subtle seated lower offset so chibi sits cleanly on benches/chairs
    this.spriteMesh.position.y = isSeated ? -0.18 : 0;

    // Select frame list for current state & direction
    const stateMap = this.spec.animations[this.animState];
    const frames =
      stateMap[dir] ||
      stateMap.S ||
      this.spec.animations.idle[dir] ||
      this.spec.animations.idle.S ||
      [[0, 0]];

    const frameIdx = Math.floor(this.animTimer) % frames.length;
    const [col, row] = frames[frameIdx];
    this.applyFrame(col, row);

    this.faceIsometricCamera(camera);

    return { emitDust };
  }

  public dispose(): void {
    this.spriteGeo.dispose();
    this.spriteMat.dispose();
    this.shadowMesh.geometry.dispose();
    this.shadowMat.dispose();
  }
}
