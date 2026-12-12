import * as THREE from 'three';
import { PowerArchetype, StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { animateCharacterRig, ArticulatedCharacterRig, buildArticulatedCharacter } from './characterMesh';
import { animateKaijuRig, buildKaijuRig, KaijuRig } from './kaijuMesh';

export type ShowcaseLayoutMode = 'mode_select' | 'versus';

interface CharacterVfxAttachment {
  group: THREE.Group;
  update: (elapsed: number, selectElapsed: number, dt: number) => void;
  dispose: () => void;
}

interface ShowcaseSlot {
  studentId: string;
  powerId: string;
  archetype: PowerArchetype;
  container: THREE.Group;
  rig: ArticulatedCharacterRig;
  kaijuRig: KaijuRig | null;
  vfx: CharacterVfxAttachment;
  targetPos: THREE.Vector3;
  entryOffsetX: number;
  baseYaw: number;
  selectElapsed: number;
  locked: boolean;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

/**
 * Builds signature per-character & per-power 3D selection VFX that animate around
 * the fighter when highlighted or confirmed in Mode Select / VS Select.
 */
function buildCharacterSelectionVfx(
  student: StudentRecord,
  powerColorHex: string,
  archetype: PowerArchetype,
): CharacterVfxAttachment {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(powerColorHex || '#38bdf8');
  const animatedNodes: Array<{
    mesh: THREE.Object3D;
    kind: string;
    phase: number;
    radius: number;
    baseY: number;
    speed: number;
  }> = [];

  // Ground energy aura ring common to all awakened fighters
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: baseColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  group.add(auraRing);
  animatedNodes.push({ mesh: auraRing, kind: 'aura_ring', phase: 0, radius: 0, baseY: 0.03, speed: 1.6 });

  const id = student.id;
  const pid = student.powerId;

  // 1. PEDRO: Electric blue magnetic metal shards levitating around his hand!
  if (id === 'pedro_azevedo' || pid === 'magnetismo') {
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#0284c7',
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.25,
      flatShading: true,
    });
    for (let i = 0; i < 8; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.065 + (i % 3) * 0.02, 0), metalMat);
      group.add(shard);
      animatedNodes.push({
        mesh: shard,
        kind: 'magnetic_hand_orbit',
        phase: (i / 8) * Math.PI * 2,
        radius: 0.24 + (i % 3) * 0.08,
        baseY: 1.15 + (i % 2) * 0.14,
        speed: 2.8 + (i % 3) * 0.5,
      });
    }
    const magRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.016, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }),
    );
    magRing.position.set(0.42, 1.18, 0.26);
    group.add(magRing);
    animatedNodes.push({ mesh: magRing, kind: 'spin_ring', phase: 0, radius: 0, baseY: 1.18, speed: 3.4 });
  }
  // 2. WILLIAM: Swirling dark purple shadows billowing behind his body!
  else if (id === 'william_duarte' || pid === 'manipulacao_sombras') {
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#6b21a8',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const darkCoreMat = new THREE.MeshStandardMaterial({
      color: '#1e1033',
      emissive: '#7e22ce',
      emissiveIntensity: 0.7,
      roughness: 0.6,
      flatShading: true,
    });
    for (let i = 0; i < 7; i++) {
      const wisp = new THREE.Mesh(
        new THREE.ConeGeometry(0.14 + (i % 2) * 0.06, 0.95 + (i % 3) * 0.35, 5),
        i % 2 === 0 ? shadowMat : darkCoreMat,
      );
      group.add(wisp);
      animatedNodes.push({
        mesh: wisp,
        kind: 'shadow_tendril',
        phase: (i / 7) * Math.PI * 2,
        radius: 0.45 + (i % 2) * 0.16,
        baseY: 0.55 + (i % 3) * 0.36,
        speed: 1.9 + (i % 3) * 0.35,
      });
    }
  }
  // 3. CLARK KENNY: Crimson-gold super-strength shockwave rings & heroic power motes!
  else if (id === 'arthur_montenegro') {
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 2; i++) {
      const shock = new THREE.Mesh(new THREE.TorusGeometry(0.58 + i * 0.22, 0.024, 6, 24), shockMat);
      shock.rotation.x = Math.PI / 2;
      shock.position.y = 0.08 + i * 0.14;
      group.add(shock);
      animatedNodes.push({ mesh: shock, kind: 'pulse_shock', phase: i * 1.4, radius: 0, baseY: 0.08 + i * 0.14, speed: 2.2 });
    }
  }
  // 4. LUKE: Purple spatial distortion rings & floating warped shards orbiting his body!
  else if (id === 'luke' || pid === 'manipulacao_espacial') {
    const warpMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64 + i * 0.16, 0.02, 6, 28), warpMat);
      ring.position.y = 1.05;
      ring.rotation.set(0.45 + i * 0.65, i * 0.9, 0.35 * i);
      group.add(ring);
      animatedNodes.push({ mesh: ring, kind: 'spatial_ring', phase: i * 1.1, radius: 0, baseY: 1.05, speed: 1.8 + i * 0.55 });
    }
    const cubeMat = new THREE.MeshStandardMaterial({
      color: '#e9d5ff',
      emissive: '#9333ea',
      emissiveIntensity: 0.95,
      flatShading: true,
    });
    for (let c = 0; c < 6; c++) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), cubeMat);
      group.add(shard);
      animatedNodes.push({
        mesh: shard,
        kind: 'body_orbit',
        phase: (c / 6) * Math.PI * 2,
        radius: 0.72,
        baseY: 0.7 + (c % 3) * 0.35,
        speed: 1.7 + (c % 2) * 0.5,
      });
    }
  }
  // 5. DANTE: Crackling flames around BOTH hands!
  else if (id === 'dante_ferreira' || pid === 'pirocinese') {
    const flameOuter = new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameCore = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.095 - k * 0.015, 0.32 + k * 0.06, 5), k === 0 ? flameCore : flameOuter);
        fl.position.set(side * 0.42, 1.05 + k * 0.06, 0.25);
        group.add(fl);
        animatedNodes.push({
          mesh: fl,
          kind: 'hand_flame',
          phase: k * 1.8 + (side > 0 ? 0 : 2.1),
          radius: side * 0.42,
          baseY: 1.06 + k * 0.05,
          speed: 7.5 + k * 1.4,
        });
      }
    }
  }
  // 6. HELENA: Shimmering ice crystals emerging around her feet!
  else if (id === 'helena_vasconcelos' || pid === 'criocinese') {
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.08 + (i % 2) * 0.035, 0.42 + (i % 3) * 0.16, 5), iceMat);
      spire.position.set(Math.cos(ang) * 0.62, 0.18, Math.sin(ang) * 0.62);
      spire.rotation.set(Math.sin(ang) * 0.28, ang, -Math.cos(ang) * 0.28);
      group.add(spire);
      animatedNodes.push({
        mesh: spire,
        kind: 'ice_spire',
        phase: i * 0.45,
        radius: 0.62,
        baseY: 0.18,
        speed: 2.0,
      });
    }
  }
  // 7. MAIKE: Glowing dimensional portal opening right behind him!
  else if (id === 'maike' || pid === 'dominio_dimensional') {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 1.15, -0.58);
    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.065, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
    );
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.035, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }),
    );
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 22),
      new THREE.MeshBasicMaterial({ color: '#090314', transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
    );
    portalGroup.add(outer, inner, core);
    group.add(portalGroup);
    animatedNodes.push({ mesh: portalGroup, kind: 'portal_spin', phase: 0, radius: 0, baseY: 1.15, speed: 1.8 });
  }
  // 8. ALL OTHER 33 CHARACTERS: Bespoke power-archetype & color-matched 3D aura VFX!
  else {
    const orbMat = new THREE.MeshBasicMaterial({
      color: baseColor,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const count = archetype === 'defensive_shield' ? 3 : 6;
    for (let i = 0; i < count; i++) {
      let geo: THREE.BufferGeometry;
      if (archetype === 'defensive_shield' || archetype === 'time_prob') {
        geo = new THREE.TorusGeometry(0.56 + i * 0.1, 0.018, 6, archetype === 'defensive_shield' ? 6 : 24);
      } else if (archetype === 'terrain_prop' || archetype === 'melee_enhance') {
        geo = new THREE.DodecahedronGeometry(0.075, 0);
      } else {
        geo = new THREE.OctahedronGeometry(0.07, 0);
      }
      const mesh = new THREE.Mesh(geo, orbMat);
      group.add(mesh);
      animatedNodes.push({
        mesh,
        kind: archetype === 'defensive_shield' || archetype === 'time_prob' ? 'spatial_ring' : 'body_orbit',
        phase: (i / count) * Math.PI * 2,
        radius: 0.65 + (i % 2) * 0.14,
        baseY: 0.68 + (i % 3) * 0.34,
        speed: 1.85 + (i % 3) * 0.35,
      });
    }
  }

  const update = (elapsed: number, selectElapsed: number, _dt: number) => {
    const introPop = THREE.MathUtils.clamp(selectElapsed / 0.42, 0, 1);
    const ease = 1 - Math.pow(1 - introPop, 3);

    for (const item of animatedNodes) {
      const m = item.mesh;
      if (item.kind === 'aura_ring') {
        const sc = ease * (1.0 + Math.sin(elapsed * 3.1) * 0.07);
        m.scale.setScalar(Math.max(0.01, sc));
        m.rotation.z = elapsed * 0.9;
      } else if (item.kind === 'magnetic_hand_orbit') {
        const a = elapsed * item.speed + item.phase;
        m.position.set(
          0.42 + Math.cos(a) * item.radius * ease,
          item.baseY + Math.sin(a * 1.4) * 0.12,
          0.26 + Math.sin(a) * item.radius * ease,
        );
        m.rotation.set(a, a * 1.3, 0);
        m.scale.setScalar(ease);
      } else if (item.kind === 'spin_ring') {
        m.rotation.x = elapsed * 2.2;
        m.rotation.y = elapsed * 3.1;
        m.scale.setScalar(ease);
      } else if (item.kind === 'shadow_tendril') {
        const a = elapsed * item.speed + item.phase;
        m.position.set(
          Math.cos(a * 0.7) * item.radius,
          item.baseY + Math.sin(a) * 0.18,
          -0.36 + Math.sin(a * 0.6) * 0.18,
        );
        m.rotation.z = Math.sin(a) * 0.32;
        m.scale.set(ease, ease * (0.85 + Math.sin(a * 1.6) * 0.25), ease);
      } else if (item.kind === 'pulse_shock') {
        const cyc = (elapsed * 0.85 + item.phase) % 1;
        m.scale.setScalar(0.65 + cyc * 0.95);
        m.position.y = item.baseY + cyc * 0.45;
      } else if (item.kind === 'spatial_ring') {
        m.rotation.x += 0.018 * item.speed;
        m.rotation.y += 0.024 * item.speed;
        m.position.y = item.baseY + Math.sin(elapsed * 2.1 + item.phase) * 0.08;
        m.scale.setScalar(ease);
      } else if (item.kind === 'hand_flame') {
        const flick = 0.85 + Math.sin(elapsed * item.speed + item.phase) * 0.35;
        m.scale.set(ease * 0.9, ease * flick, ease * 0.9);
        m.position.y = item.baseY + Math.sin(elapsed * 6 + item.phase) * 0.03;
      } else if (item.kind === 'ice_spire') {
        const pop = THREE.MathUtils.clamp((selectElapsed - item.phase * 0.05) / 0.3, 0, 1);
        m.scale.set(pop, pop * (0.95 + Math.sin(elapsed * 2.4 + item.phase) * 0.08), pop);
      } else if (item.kind === 'portal_spin') {
        m.rotation.z = elapsed * item.speed;
        m.scale.setScalar(ease * (0.96 + Math.sin(elapsed * 2.6) * 0.05));
      } else if (item.kind === 'body_orbit') {
        const a = elapsed * item.speed + item.phase;
        m.position.set(
          Math.cos(a) * item.radius * ease,
          item.baseY + Math.sin(a * 1.5) * 0.14,
          Math.sin(a) * item.radius * ease,
        );
        m.rotation.set(a, a * 0.7, 0);
        m.scale.setScalar(ease);
      }
    }
  };

  return {
    group,
    update,
    dispose: () => disposeObjectTree(group),
  };
}

/**
 * Builds a gleaming 3D Golden Nexus Tournament Trophy for the Tournament Mode showcase.
 */
function buildGoldenTrophyProp(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#b45309',
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.22,
    flatShading: true,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#1e1b4b',
    metalness: 0.4,
    roughness: 0.5,
    flatShading: true,
  });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 8), baseMat);
  ped.position.y = 0.11;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.44, 8), goldMat);
  stem.position.y = 0.42;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.16, 0.58, 10), goldMat);
  cup.position.y = 0.9;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.038, 6, 16), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.18;

  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 12, Math.PI), goldMat);
    handle.position.set(side * 0.36, 0.92, 0);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(handle);
  }
  g.add(ped, stem, cup, rim);
  return g;
}

/**
 * Transparent-background Three.js 3D Character Showcase Stage for both Mode Select
 * and Naruto Storm 3-style VS Character Select.
 * Loads ONLY the 1-2 highlighted characters (never all 40!) and pauses cleanly when hidden.
 */
export class MenuShowcaseRenderer {
  private container: HTMLElement;
  private layout: ShowcaseLayoutMode;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private stageRoot: THREE.Group;
  private trophyProp: THREE.Group | null = null;
  private slots: [ShowcaseSlot | null, ShowcaseSlot | null] = [null, null];
  private contactShadowTex: THREE.CanvasTexture;
  private frameId = 0;
  private elapsed = 0;
  private lastNow = 0;
  private disposed = false;
  private paused = false;
  private isSoftwareGl = false;
  private resizeObserver: ResizeObserver | null = null;
  private pointerX = 0;
  private pointerY = 0;
  private cameraZoomPulse = 0;
  private keyLight: THREE.DirectionalLight;
  private rimLightLeft: THREE.DirectionalLight;
  private rimLightRight: THREE.DirectionalLight;

  constructor(container: HTMLElement, layout: ShowcaseLayoutMode) {
    this.container = container;
    this.layout = layout;

    this.scene = new THREE.Scene();
    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 40);
    if (layout === 'versus') {
      this.camera.position.set(0, 1.32, 4.45);
      this.camera.lookAt(0, 1.15, 0);
    } else {
      this.camera.position.set(0, 1.32, 4.55);
      this.camera.lookAt(0.25, 1.05, 0);
    }

    // Contact shadow radial texture (always created safely)
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    this.contactShadowTex = new THREE.CanvasTexture(canvas);
    this.contactShadowTex.colorSpace = THREE.SRGBColorSpace;

    // Bright anime cel-style three-point lighting (no heavy PMREM cube FBOs)
    const ambient = new THREE.AmbientLight('#dce8ff', 0.85);
    const hemi = new THREE.HemisphereLight('#d6ebff', '#1e1b2e', 1.35);
    this.keyLight = new THREE.DirectionalLight('#fff3df', 1.85);
    this.keyLight.position.set(2.8, 5.2, 4.4);
    this.rimLightLeft = new THREE.DirectionalLight('#00bfff', 1.55);
    this.rimLightLeft.position.set(-4.5, 3.2, -2.0);
    this.rimLightRight = new THREE.DirectionalLight('#ff1744', 1.55);
    this.rimLightRight.position.set(4.5, 3.2, -2.0);
    this.scene.add(ambient, hemi, this.keyLight, this.rimLightLeft, this.rimLightRight);

    const isMobileGpu =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 960 || (navigator.maxTouchPoints ?? 0) > 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !isMobileGpu,
        alpha: true,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: isMobileGpu ? 'low-power' : 'default',
        failIfMajorPerformanceCaveat: false,
      });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.2;

      // Detect software GL using the ALREADY-created context (no wasted probe context!)
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        this.isSoftwareGl = false;
      }

      const dom = this.renderer.domElement;
      dom.className = 'w-full h-full block pointer-events-none';
      dom.style.width = '100%';
      dom.style.height = '100%';
      this.container.innerHTML = '';
      this.container.appendChild(dom);

      dom.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.paused = true;
      });
      dom.addEventListener('webglcontextrestored', () => {
        this.paused = false;
        this.lastNow = performance.now();
      });

      this.resize();
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.container);
      }

      this.lastNow = performance.now();
      this.loop();
    } catch {
      // Graceful fallback: keep static PNG backdrop & UI running if WebGL is unavailable
      this.renderer = null;
    }
  }

  public setPointerParallax(nx: number, ny: number): void {
    this.pointerX = THREE.MathUtils.clamp(nx, -1, 1);
    this.pointerY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (!p) this.lastNow = performance.now();
  }

  public setLightingColors(leftHex: string, rightHex: string): void {
    this.rimLightLeft.color.set(leftHex);
    this.rimLightRight.color.set(rightHex);
  }

  public setTrophyVisible(visible: boolean): void {
    if (visible && !this.trophyProp) {
      this.trophyProp = buildGoldenTrophyProp();
      this.trophyProp.position.set(1.02, 0.08, 0.35);
      this.trophyProp.scale.setScalar(0.88);
      this.stageRoot.add(this.trophyProp);
    } else if (!visible && this.trophyProp) {
      this.stageRoot.remove(this.trophyProp);
      disposeObjectTree(this.trophyProp);
      this.trophyProp = null;
    }
  }

  public setSlotLocked(slotIndex: 0 | 1, locked: boolean): void {
    const slot = this.slots[slotIndex];
    if (slot) {
      slot.locked = locked;
      if (locked) {
        slot.selectElapsed = 0;
        this.cameraZoomPulse = 0.28;
      }
    }
  }

  /**
   * Updates one of the two 3D showcase fighter slots (0 = left/primary, 1 = right/secondary).
   * Reuses the existing character rig if the same student is already mounted.
   */
  public setSlotCharacter(
    slotIndex: 0 | 1,
    student: StudentRecord | null,
    opts: {
      pos: [number, number, number];
      yaw: number;
      entryOffsetX: number;
      scale?: number;
      showShoulderKaiju?: boolean;
      locked?: boolean;
    },
  ): void {
    if (!this.renderer || this.disposed) return;

    const existing = this.slots[slotIndex];
    if (!student) {
      if (existing) {
        this.disposeSlot(slotIndex);
      }
      return;
    }

    // If same fighter + power already displayed, only update position/yaw/lock cleanly
    if (existing && existing.studentId === student.id && existing.powerId === student.powerId) {
      existing.targetPos.set(opts.pos[0], opts.pos[1], opts.pos[2]);
      existing.baseYaw = opts.yaw;
      existing.locked = Boolean(opts.locked);
      if (opts.scale) existing.container.scale.setScalar(opts.scale);
      return;
    }

    if (existing) {
      this.disposeSlot(slotIndex);
    }

    try {
      const power = getPowerById(student.powerId);
      const container = new THREE.Group();
      const rig = buildArticulatedCharacter(
        student.visual,
        power.colorHex,
        this.contactShadowTex,
        student.id,
        student.powerId,
      );
      container.add(rig.root);

      // Morkai: perch baby Kaiju near his shoulder so it turns its head and reacts!
      let kaijuRig: KaijuRig | null = null;
      if (student.id === 'morkai' || student.powerId === 'vinculo_kaiju' || opts.showShoulderKaiju) {
        kaijuRig = buildKaijuRig(0, false);
        kaijuRig.root.scale.setScalar(0.42);
        kaijuRig.root.position.set(slotIndex === 0 ? -0.44 : 0.44, 1.32, 0.08);
        container.add(kaijuRig.root);
      }

      const vfx = buildCharacterSelectionVfx(student, power.colorHex, power.archetype);
      container.add(vfx.group);

      if (opts.scale) {
        container.scale.setScalar(opts.scale);
      }

      container.position.set(opts.pos[0] + opts.entryOffsetX, opts.pos[1], opts.pos[2]);
      container.rotation.y = opts.yaw;
      this.stageRoot.add(container);

      this.slots[slotIndex] = {
        studentId: student.id,
        powerId: student.powerId,
        archetype: power.archetype,
        container,
        rig,
        kaijuRig,
        vfx,
        targetPos: new THREE.Vector3(opts.pos[0], opts.pos[1], opts.pos[2]),
        entryOffsetX: opts.entryOffsetX,
        baseYaw: opts.yaw,
        selectElapsed: 0,
        locked: Boolean(opts.locked),
      };

      // Trigger subtle cinematic camera push-in on character switch
      this.cameraZoomPulse = 0.22;
    } catch {
      // Never crash the menu if a single character rig fails to build
    }
  }

  private disposeSlot(slotIndex: 0 | 1): void {
    const s = this.slots[slotIndex];
    if (!s) return;
    this.stageRoot.remove(s.container);
    try {
      s.rig.dispose();
      s.kaijuRig?.dispose();
      s.vfx.dispose();
    } catch {
      // ignore disposal errors
    }
    this.slots[slotIndex] = null;
  }

  public resize(): void {
    if (!this.renderer || this.disposed) return;
    const w = Math.max(240, this.container.clientWidth || 640);
    const h = Math.max(160, this.container.clientHeight || 360);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const isMobileGpu =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 960 || (navigator.maxTouchPoints ?? 0) > 0);
    const dpr = this.isSoftwareGl
      ? 0.65
      : isMobileGpu
        ? 1
        : Math.min(window.devicePixelRatio || 1, 1.25);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
  }

  private loop(): void {
    const step = () => {
      if (this.disposed) return;
      if (document.hidden || this.paused) {
        this.lastNow = performance.now();
        this.frameId = window.setTimeout(step, 180);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.elapsed += dt;

      // Gentle continuous camera breathing + subtle pointer parallax + selection push-in
      this.cameraZoomPulse = THREE.MathUtils.damp(this.cameraZoomPulse, 0, 3.8, dt);
      const breathZ = Math.sin(this.elapsed * 0.65) * 0.12;
      const breathX = Math.sin(this.elapsed * 0.42) * 0.09;
      const baseCamZ = this.layout === 'versus' ? 4.45 : 4.55;
      const baseCamY = this.layout === 'versus' ? 1.32 : 1.32;

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        breathX + this.pointerX * 0.24,
        3.5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        baseCamY - this.pointerY * 0.14 + Math.sin(this.elapsed * 0.8) * 0.04,
        3.5,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        baseCamZ + breathZ - this.cameraZoomPulse,
        4.2,
        dt,
      );
      this.camera.lookAt(
        this.layout === 'versus' ? 0 : 0.22,
        this.layout === 'versus' ? 1.12 : 1.05,
        0,
      );

      // Animate golden trophy if shown (Torneio mode)
      if (this.trophyProp) {
        this.trophyProp.rotation.y += dt * 0.85;
        this.trophyProp.position.y = 0.1 + Math.sin(this.elapsed * 2.1) * 0.05;
      }

      // Animate the 1–2 active 3D characters
      for (let i = 0; i < 2; i++) {
        const slot = this.slots[i];
        if (!slot) continue;
        slot.selectElapsed += dt;

        // Lateral slide-in ease (450ms)
        const slideT = THREE.MathUtils.clamp(slot.selectElapsed / 0.45, 0, 1);
        const ease = 1 - Math.pow(1 - slideT, 3);
        const curX = slot.targetPos.x + slot.entryOffsetX * (1 - ease);
        slot.container.position.set(curX, slot.targetPos.y, slot.targetPos.z);

        // Subtle continuous living sway
        slot.container.rotation.y =
          slot.baseYaw + Math.sin(this.elapsed * 0.9 + i * 2.1) * 0.08 + this.pointerX * 0.1;

        // Play characteristic entrance pose (first 0.9s) then breathing battle stance
        const inIntroPose = slot.selectElapsed < 0.95;
        const animClip =
          slot.studentId === 'arthur_montenegro'
            ? inIntroPose
              ? 'victory'
              : 'idle'
            : inIntroPose
              ? 'cast'
              : 'idle';

        const isWilliam = slot.studentId === 'william_duarte' || slot.powerId === 'manipulacao_sombras';
        const isJack = slot.studentId === 'prof_jack' || slot.powerId === 'ilimitado_seis_olhos';
        const isMaike = slot.studentId === 'maike' || slot.powerId === 'dominio_dimensional';

        animateCharacterRig(
          slot.rig,
          animClip,
          slot.selectElapsed,
          this.elapsed + i * 1.3,
          dt,
          0,
          slot.locked ? 0.92 : inIntroPose ? 0.8 : 0.48,
          0,
          1.0,
          false,
          0,
          false,
          isWilliam && (inIntroPose || slot.locked),
          'none',
          {
            infinityActive: isJack,
            maikePortalActive: isMaike,
            maikePortalPurpose: isMaike ? 'absorb' : 'none',
            maikePresencePulse: isMaike ? 0.65 : 0,
            clarkGlassesState: 'intact',
          },
        );

        // Clark Kenny characteristic sunglasses-adjust / confident crossed-arm pose tweak
        if (slot.studentId === 'arthur_montenegro' && slot.selectElapsed < 1.35) {
          const t = Math.sin(Math.min(1, slot.selectElapsed / 1.1) * Math.PI);
          slot.rig.rightShoulder.rotation.x = -1.25 * t;
          slot.rig.rightShoulder.rotation.z = -0.28 * t;
          slot.rig.rightElbow.rotation.x = -1.15 * t;
          slot.rig.leftShoulder.rotation.x = -0.68 * t;
          slot.rig.leftShoulder.rotation.z = 0.48 * t;
          slot.rig.leftElbow.rotation.x = -0.85 * t;
        }

        // Morkai's baby Kaiju turns head & reacts excitedly on selection!
        if (slot.kaijuRig) {
          animateKaijuRig(slot.kaijuRig, {
            stage: 0,
            isMega: false,
            clip: slot.selectElapsed < 1.2 || slot.locked ? 'roar' : 'idle',
            clipTime: slot.selectElapsed,
            elapsed: this.elapsed,
            dt,
            hitFlash: false,
            electricityEnabled: true,
          });
          slot.kaijuRig.root.rotation.y =
            Math.sin(this.elapsed * 2.4) * 0.35 + (slot.selectElapsed < 0.9 ? 0.25 : 0);
          slot.kaijuRig.root.position.y = 1.32 + Math.sin(this.elapsed * 3.5) * 0.04;
        }

        slot.vfx.update(this.elapsed, slot.selectElapsed, dt);
      }

      try {
        this.renderer?.render(this.scene, this.camera);
      } catch {
        this.paused = true;
      }

      if (this.isSoftwareGl) {
        this.frameId = window.setTimeout(step, 38);
      } else {
        this.frameId = requestAnimationFrame(step);
      }
    };

    if (this.isSoftwareGl) this.frameId = window.setTimeout(step, 16);
    else this.frameId = requestAnimationFrame(step);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.disposeSlot(0);
    this.disposeSlot(1);
    if (this.trophyProp) {
      disposeObjectTree(this.trophyProp);
      this.trophyProp = null;
    }
    this.contactShadowTex.dispose();
    if (this.renderer) {
      try {
        this.renderer.dispose();
        this.renderer.forceContextLoss();
      } catch {
        // ignore context loss errors
      }
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }
  }
}
