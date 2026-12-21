import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { DayPeriod, formatClock, getDayPeriod } from '../data/campusSchedule';
import {
  CampusGraphicsPreset,
  ExpandedStudentPlacement,
  GRAPHICS_PRESET_CONFIG,
  NEXUS_ZONES,
  NexusZoneId,
  WeatherCondition,
  getNexusZone,
} from '../data/nexusWorldCatalog';
import { buildIslandOverviewScene } from './campusSceneBuilder';
import {
  BuiltCampusZone,
  ZoneHotspot,
  paintDigitalChalkboard,
} from './campus/campusTexturesAndProps';
import { buildNexusZone } from './campus/zonesIndex';
import { CampusAmbientAudio } from './campus/campusAmbientAudio';
import {
  AnimClip,
  ArticulatedCharacterRig,
  animateCharacterRig,
  buildArticulatedCharacter,
} from './characterMesh';

export type CampusViewMode = 'island_map' | 'explore';
export type MaxFpsOption = 30 | 60;

export interface ProjectedIslandPin {
  zoneId: NexusZoneId;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedEntityTag {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'npc' | 'hotspot';
  x: number;
  y: number;
  visible: boolean;
  isNearest: boolean;
  accentHex?: string;
}

export interface NearbyInteraction {
  kind: 'npc' | 'hotspot';
  id: string;
  label: string;
  sublabel: string;
  studentId?: string;
  hotspot?: ZoneHotspot;
  hotspotAction?: ZoneHotspot['action'];
}

export interface MinimapBlip {
  id: string;
  label: string;
  x: number;
  z: number;
  kind: 'npc' | 'portal' | 'activity';
  accentHex?: string;
  targetZoneId?: NexusZoneId;
}

export interface CampusFrameSnapshot {
  viewMode: CampusViewMode;
  zoneId: NexusZoneId;
  floorLabel: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  islandPins: ProjectedIslandPin[];
  entityTags: ProjectedEntityTag[];
  minimapBlips: MinimapBlip[];
  nearest: NearbyInteraction | null;
}

export interface SavedExplorationSnapshot {
  zoneId: NexusZoneId;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface ActiveNpcActor {
  student: StudentRecord;
  activity: string;
  behavior: ExpandedStudentPlacement['behavior'];
  rig: ArticulatedCharacterRig;
  position: THREE.Vector3;
  basePosition: THREE.Vector3;
  yaw: number;
  isSeated: boolean;
  wanderSeed: number;
  waypointIdx: number;
  clipTime: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

// Reusable math objects (zero per-frame GC allocations)
const _v1 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _rainDummy = new THREE.Object3D();
const _moteDummy = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
  grad.addColorStop(0, 'rgba(6, 10, 20, 0.52)');
  grad.addColorStop(0.55, 'rgba(6, 10, 20, 0.28)');
  grad.addColorStop(1, 'rgba(6, 10, 20, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintSkyDomeCanvas(
  canvas: HTMLCanvasElement,
  zenith: string,
  mid: string,
  horizon: string,
  ground: string,
  showStars: boolean,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.38, mid);
  grad.addColorStop(0.54, horizon);
  grad.addColorStop(0.68, ground);
  grad.addColorStop(1.0, ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (showStars) {
    // Deterministic crisp night stars in upper hemisphere
    for (let i = 0; i < 160; i++) {
      const sx = ((i * 197 + 31) % w);
      const sy = ((i * 89 + 17) % Math.floor(h * 0.44));
      const r = (i % 4 === 0) ? 1.5 : 0.85;
      const alpha = 0.35 + ((i * 41) % 65) / 100;
      ctx.fillStyle = `rgba(235, 245, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft painted anime cloud wisps near upper horizon
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < 14; i++) {
      const cx = ((i * 97 + 40) % w);
      const cy = h * (0.32 + (i % 4) * 0.045);
      const rx = 38 + (i % 3) * 26;
      const ry = 8 + (i % 3) * 4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function normalizeAngleDelta(a: number): number {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class CampusExplorerEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerLantern: THREE.PointLight;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private contactShadowTex: THREE.CanvasTexture;
  private ambientAudio = new CampusAmbientAudio();

  // Procedural atmospheric sky dome
  private skyCanvas: HTMLCanvasElement;
  private skyTexture: THREE.CanvasTexture;
  private skyDome: THREE.Mesh;
  private lastSkyKey = '';

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastNow = 0;
  private lastRenderNow = 0;
  private maxFps: MaxFpsOption = 60;
  private elapsed = 0;
  private uiEmitAcc = 0;

  private viewMode: CampusViewMode = 'explore';
  private activeZoneId: NexusZoneId = 'patio_central';
  private builtZone: BuiltCampusZone | null = null;
  private islandOverviewGroup: {
    group: THREE.Group;
    waterMeshes: THREE.Mesh[];
    lampLights: THREE.PointLight[];
    lampBulbMats: THREE.MeshStandardMaterial[];
    windowGlowMats: THREE.MeshStandardMaterial[];
    dispose: () => void;
  } | null = null;

  // Full 3D Articulated Playable Protagonist
  private protagonistStudent: StudentRecord;
  private playerRig: ArticulatedCharacterRig | null = null;
  private playerPos = new THREE.Vector3();
  private playerVelY = 0;
  private playerGrounded = true;
  private playerYaw = Math.PI;
  private playerMoveSpeed = 0;
  private playerClipTime = 0;
  private isRunningInput = false;
  private interactAnimTimer = 0;

  // Footstep dust puffs
  private dustPool: DustPuff[] = [];
  private dustGeo: THREE.CircleGeometry;
  private dustMat: THREE.MeshBasicMaterial;
  private dustCooldown = 0;

  // Atmospheric sunlit motes / night fireflies (single InstancedMesh draw call)
  private moteMesh: THREE.InstancedMesh;
  private moteMat: THREE.MeshBasicMaterial;
  private moteSeeds: { ox: number; oy: number; oz: number; phase: number; sp: number }[] = [];

  // Full 3D Articulated NPCs in active zone
  private npcs: ActiveNpcActor[] = [];
  private activeNpcRosterKey = '';
  private latestPlacements: ExpandedStudentPlacement[] = [];

  // Weather & Graphics state
  private weather: WeatherCondition = 'limpo';
  private graphicsPreset: CampusGraphicsPreset = 'alto';
  private rainMesh: THREE.InstancedMesh;
  private rainSeeds: { x: number; y: number; z: number; sp: number }[] = [];
  private lightningFlash = 0;

  // Cinematic Third-Person Perspective Camera & Input State
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, z: 0, sprint: false };
  private camYaw = 0.0;
  private camPitch = 0.34;
  private camDistance = 6.8;
  private targetCamDistance = 6.8;
  private smoothedFocus = new THREE.Vector3();
  private smoothedCamPos = new THREE.Vector3();
  private camInitialized = false;
  private currentFov = 48;

  private islandYaw = 0.36;
  private islandFocusPos = new THREE.Vector3(0, 2.5, 0.5);
  private dragging = false;
  private pointerDragDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dialogueFreeze = false;
  private isLandscapeForced = false;

  // Pending restore position when returning from 3D combat
  private pendingRestorePos: SavedExplorationSnapshot | null = null;

  // Time-of-day & schedule state
  private totalMinutes = 8 * 60 + 15;
  private slotTitle = '1ª Aula: Física dos Poderes';
  private slotProfessor = 'Prof. Jack';
  private isClassActive = true;

  private onSnapshot: (snap: CampusFrameSnapshot) => void;
  private onTriggerInteract: () => void;
  private onTapIslandZone?: (zoneId: NexusZoneId) => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundResize: () => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    protagonistStudent: StudentRecord,
    onSnapshot: (snap: CampusFrameSnapshot) => void,
    onTriggerInteract: () => void,
    onTapIslandZone?: (zoneId: NexusZoneId) => void,
  ) {
    this.container = container;
    this.protagonistStudent = protagonistStudent;
    this.onSnapshot = onSnapshot;
    this.onTriggerInteract = onTriggerInteract;
    this.onTapIslandZone = onTapIslandZone;
    this.isSoftwareGl = detectSoftwareWebGL();
    if (this.isSoftwareGl) {
      this.graphicsPreset = 'medio';
    }

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    const aspect = w / h;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7ec4f4');
    this.scene.fog = new THREE.FogExp2('#9ad1f7', 0.0085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    this.contactShadowTex = createContactShadowTexture();

    // Procedural Sky Dome (always centered on camera)
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 512;
    this.skyCanvas.height = 256;
    paintSkyDomeCanvas(this.skyCanvas, '#2972c4', '#6ab7ef', '#cfe8fa', '#7898b0', false);
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(210, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTexture,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // Cinematic Third-Person Perspective Camera
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 280);
    this.camera.position.set(0, 4.2, 8.5);

    // Three-Point Balanced Atmospheric Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#dff3ff', '#5d6b57', 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff4de', 1.65);
    this.sunLight.position.set(32, 48, 24);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Soft opposite cool rim light for crisp 3D character separation
    this.rimLight = new THREE.DirectionalLight('#9ec5ff', 0.42);
    this.rimLight.position.set(-24, 16, -22);
    this.scene.add(this.rimLight);

    // Warm player aura lantern for dark forest / secret basement
    this.playerLantern = new THREE.PointLight('#ffe5b0', 0, 18, 1.5);
    this.scene.add(this.playerLantern);

    // Ambient floating motes / fireflies
    const moteCount = 64;
    const moteGeo = new THREE.SphereGeometry(0.055, 6, 6);
    this.moteMat = new THREE.MeshBasicMaterial({
      color: '#fff3c4',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.moteMesh = new THREE.InstancedMesh(moteGeo, this.moteMat, moteCount);
    this.moteMesh.frustumCulled = false;
    for (let i = 0; i < moteCount; i++) {
      this.moteSeeds.push({
        ox: (((i * 43) % 32) - 16),
        oy: 0.7 + ((i * 17) % 60) / 10,
        oz: (((i * 61) % 32) - 16),
        phase: i * 0.73,
        sp: 0.45 + (i % 5) * 0.16,
      });
    }
    this.scene.add(this.moteMesh);

    // Running dust puffs
    this.dustGeo = new THREE.CircleGeometry(0.22, 8);
    this.dustGeo.rotateX(-Math.PI / 2);
    this.dustMat = new THREE.MeshBasicMaterial({
      color: '#f1f5f9',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    // Rain InstancedMesh
    const rainCount = 260;
    const rainGeo = new THREE.BoxGeometry(0.03, 0.9, 0.03);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainSeeds.push({
        x: ((i * 37) % 36) - 18,
        y: (i * 19) % 22,
        z: ((i * 53) % 36) - 18,
        sp: 21 + (i % 6) * 3.2,
      });
    }
    this.scene.add(this.rainMesh);

    this.applyGraphicsPreset(this.graphicsPreset);

    // Event bindings
    this.boundKeyDown = (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (k === ' ' && this.viewMode === 'explore' && !this.dialogueFreeze) {
        e.preventDefault();
        this.triggerJump();
      }
      if ((k === 'e' || k === 'enter') && this.viewMode === 'explore' && !this.dialogueFreeze) {
        this.triggerInteractAnimation();
        this.onTriggerInteract();
      }
    };
    this.boundKeyUp = (e) => {
      this.keys[e.key.toLowerCase()] = false;
    };

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.boundContextRestored = () => {
      this.contextLost = false;
      this.resize();
    };
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.boundPointerDown = (e) => {
      this.dragging = true;
      this.pointerDragDist = 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    this.boundPointerMove = (e) => {
      if (!this.dragging || this.dialogueFreeze) return;
      const rawDx = e.clientX - this.lastPointerX;
      const rawDy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerDragDist += Math.hypot(rawDx, rawDy);
      const dx = this.isLandscapeForced ? rawDy : rawDx;
      const dy = this.isLandscapeForced ? -rawDx : rawDy;

      if (this.viewMode === 'island_map') {
        this.islandYaw -= dx * 0.0055;
      } else {
        this.camYaw -= dx * 0.0062;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, 0.14, 0.72);
      }
    };
    this.boundPointerUp = (e) => {
      const wasTap = this.dragging && this.pointerDragDist < 12;
      this.dragging = false;
      if (wasTap && this.viewMode === 'island_map' && this.onTapIslandZone) {
        this.handleIslandTap(e.clientX, e.clientY);
      }
    };
    this.boundWheel = (e) => {
      if (this.viewMode !== 'explore') return;
      this.adjustCameraDistance(e.deltaY > 0 ? 0.7 : -0.7);
    };
    this.boundResize = () => this.resize();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: true });

    // Start cleanly in Pátio Central 3D Third-Person Exploration
    this.loadSceneForState('explore', 'patio_central');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastNow = performance.now();
    this.lastRenderNow = this.lastNow;
    this.scheduleNextFrame();
  }

  public setLandscapeForced(forced: boolean): void {
    this.isLandscapeForced = forced;
  }

  public setDialogueFreeze(frozen: boolean): void {
    this.dialogueFreeze = frozen;
    if (frozen) {
      this.touchMove.x = 0;
      this.touchMove.z = 0;
      this.touchMove.sprint = false;
    }
  }

  public setTouchMoveVector(x: number, z: number, sprint: boolean): void {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.z = THREE.MathUtils.clamp(z, -1, 1);
    this.touchMove.sprint = sprint;
  }

  public setMaxFps(fps: MaxFpsOption): void {
    this.maxFps = fps;
  }

  public resetCameraBehindPlayer(): void {
    this.camYaw = this.playerYaw + Math.PI;
    this.camPitch = 0.32;
  }

  public getExplorationSnapshot(): SavedExplorationSnapshot {
    return {
      zoneId: this.activeZoneId,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
    };
  }

  public queueRestorePosition(snap: SavedExplorationSnapshot | null): void {
    this.pendingRestorePos = snap;
    if (snap && this.viewMode === 'explore' && this.activeZoneId === snap.zoneId && this.builtZone) {
      this.applyRestorePosition(snap);
      this.pendingRestorePos = null;
    }
  }

  private applyRestorePosition(snap: SavedExplorationSnapshot): void {
    if (!this.builtZone) return;
    const x = THREE.MathUtils.clamp(snap.x, this.builtZone.bounds.minX, this.builtZone.bounds.maxX);
    const z = THREE.MathUtils.clamp(snap.z, this.builtZone.bounds.minZ, this.builtZone.bounds.maxZ);
    const y = this.builtZone.getFloorHeightAt(x, z, snap.y);
    this.playerPos.set(x, y, z);
    this.playerYaw = snap.yaw;
    this.camYaw = snap.yaw + Math.PI;
    this.camInitialized = false;
  }

  public triggerJump(): void {
    if (this.viewMode !== 'explore' || this.dialogueFreeze) return;
    if (this.playerGrounded) {
      this.playerVelY = 7.4;
      this.playerGrounded = false;
    }
  }

  public triggerInteractAnimation(): void {
    this.interactAnimTimer = 0.42;
  }

  public adjustCameraDistance(delta: number): void {
    this.targetCamDistance = THREE.MathUtils.clamp(this.targetCamDistance + delta, 4.2, 11.5);
  }

  public setWeather(weather: WeatherCondition): void {
    if (this.weather === weather) return;
    this.weather = weather;
    const zoneMeta = getNexusZone(this.activeZoneId);
    this.ambientAudio.startOrUpdate(zoneMeta.ambientTrack, weather);
    this.applyLightingForTime();
  }

  public setGraphicsPreset(preset: CampusGraphicsPreset): void {
    this.graphicsPreset = preset;
    this.applyGraphicsPreset(preset);
    if (this.viewMode === 'explore') {
      this.syncNpcsInZone(true);
    }
  }

  public setAmbientAudioEnabled(enabled: boolean): void {
    this.ambientAudio.setEnabled(enabled);
  }

  private applyGraphicsPreset(preset: CampusGraphicsPreset): void {
    const cfg = GRAPHICS_PRESET_CONFIG[preset];
    const cap = this.isSoftwareGl ? Math.min(cfg.pixelRatioCap, 1.0) : cfg.pixelRatioCap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.shadowMap.enabled = cfg.shadows && !this.isSoftwareGl;
    this.sunLight.castShadow = cfg.shadows && !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.camera.far = Math.max(220, cfg.viewDistance + 80);
    this.camera.updateProjectionMatrix();
    this.applyLightingForTime();
  }

  public setProtagonist(student: StudentRecord): void {
    if (
      this.protagonistStudent.id === student.id &&
      this.protagonistStudent.name === student.name
    ) {
      return;
    }
    this.protagonistStudent = student;
    if (this.viewMode === 'explore') {
      this.spawnProtagonist();
    }
  }

  public setViewAndZone(mode: CampusViewMode, zoneId: NexusZoneId): void {
    if (this.viewMode === mode && (mode === 'island_map' || this.activeZoneId === zoneId)) {
      return;
    }
    this.loadSceneForState(mode, zoneId);
  }

  public focusIslandZone(zoneId: NexusZoneId): void {
    const meta = getNexusZone(zoneId);
    this.islandFocusPos.set(meta.islandAnchor[0] * 0.4, 2.5, meta.islandAnchor[2] * 0.4);
  }

  public updateWorldClock(
    totalMinutes: number,
    slotTitle: string,
    slotProfessor: string,
    isClassActive: boolean,
    placements: ExpandedStudentPlacement[],
  ): void {
    this.totalMinutes = totalMinutes;
    this.slotTitle = slotTitle;
    this.slotProfessor = slotProfessor;
    this.isClassActive = isClassActive;
    this.latestPlacements = placements;

    if (this.viewMode === 'explore') {
      this.syncNpcsInZone(false);
    }
    this.applyLightingForTime();
    if (this.builtZone?.chalkboardCanvas) {
      paintDigitalChalkboard(
        this.builtZone.chalkboardCanvas,
        formatClock(totalMinutes),
        slotTitle,
        slotProfessor,
        isClassActive,
      );
    }
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private clearDust(): void {
    for (const puff of this.dustPool) {
      this.scene.remove(puff.mesh);
      (puff.mesh.material as THREE.Material).dispose();
    }
    this.dustPool = [];
  }

  private clearActiveWorld(): void {
    this.clearDust();
    if (this.builtZone) {
      this.scene.remove(this.builtZone.group);
      this.builtZone.dispose();
      this.builtZone = null;
    }
    if (this.islandOverviewGroup) {
      this.scene.remove(this.islandOverviewGroup.group);
      this.islandOverviewGroup.dispose();
      this.islandOverviewGroup = null;
    }
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig.dispose();
      this.playerRig = null;
    }
    for (const npc of this.npcs) {
      this.scene.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.npcs = [];
    this.activeNpcRosterKey = '';
  }

  private loadSceneForState(mode: CampusViewMode, zoneId: NexusZoneId): void {
    this.clearActiveWorld();
    this.viewMode = mode;
    this.activeZoneId = zoneId;

    if (mode === 'island_map') {
      const ov = buildIslandOverviewScene();
      this.islandOverviewGroup = {
        group: ov.group,
        waterMeshes: ov.waterMeshes,
        lampLights: ov.lampLights,
        lampBulbMats: ov.lampBulbMats,
        windowGlowMats: ov.windowGlowMats,
        dispose: ov.dispose,
      };
      this.scene.add(ov.group);
      this.skyDome.visible = true;
      this.moteMesh.visible = false;
      this.ambientAudio.startOrUpdate('campus_breeze', this.weather);
    } else {
      const built = buildNexusZone(zoneId);
      this.builtZone = built;
      const zoneMeta = getNexusZone(zoneId);
      this.scene.add(built.group);

      this.targetCamDistance = zoneMeta.isIndoor ? 4.9 : 6.8;
      this.camDistance = this.targetCamDistance;
      this.camPitch = zoneMeta.isIndoor ? 0.24 : 0.34;
      this.skyDome.visible = !zoneMeta.isIndoor;
      this.moteMesh.visible = !zoneMeta.isIndoor || zoneId === 'subsolo_secreto';

      this.playerPos.copy(built.spawnPos);
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerYaw = built.spawnYaw;
      this.camYaw = built.spawnYaw + Math.PI;
      this.camInitialized = false;

      if (this.pendingRestorePos && this.pendingRestorePos.zoneId === zoneId) {
        this.applyRestorePosition(this.pendingRestorePos);
        this.pendingRestorePos = null;
      }

      this.spawnProtagonist();
      this.syncNpcsInZone(true);
      this.ambientAudio.startOrUpdate(zoneMeta.ambientTrack, this.weather);

      if (built.chalkboardCanvas) {
        paintDigitalChalkboard(
          built.chalkboardCanvas,
          formatClock(this.totalMinutes),
          this.slotTitle,
          this.slotProfessor,
          this.isClassActive,
        );
      }
    }

    this.applyLightingForTime();
    this.updateCamera(1);
    this.emitSnapshot();
  }

  private buildCampusRig(student: StudentRecord): ArticulatedCharacterRig {
    const power = getPowerById(student.powerId);
    const rig = buildArticulatedCharacter(
      student.visual,
      power.colorHex,
      this.contactShadowTex,
      student.id,
      student.powerId,
    );
    // Keep aura/combat shields off during peaceful campus exploration
    rig.auraRing.visible = false;
    rig.shieldDome.visible = false;
    return rig;
  }

  private spawnProtagonist(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig.dispose();
      this.playerRig = null;
    }
    const rig = this.buildCampusRig(this.protagonistStudent);
    rig.root.position.copy(this.playerPos);
    rig.root.rotation.y = this.playerYaw;
    this.scene.add(rig.root);
    this.playerRig = rig;
  }

  private syncNpcsInZone(force: boolean): void {
    if (!this.builtZone || this.viewMode !== 'explore') return;

    const maxAllowed = Math.min(12, GRAPHICS_PRESET_CONFIG[this.graphicsPreset].maxNpcs);
    const here = this.latestPlacements
      .filter((p) => p.zoneId === this.activeZoneId && p.student.id !== this.protagonistStudent.id)
      .slice(0, maxAllowed);

    const rosterKey = here.map((p) => `${p.student.id}:${p.isSeated ? 1 : 0}:${p.behavior}`).join('|');
    if (!force && rosterKey === this.activeNpcRosterKey) {
      for (const npc of this.npcs) {
        const match = here.find((p) => p.student.id === npc.student.id);
        if (match) npc.activity = match.activity;
      }
      return;
    }
    this.activeNpcRosterKey = rosterKey;

    for (const npc of this.npcs) {
      this.scene.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.npcs = [];

    const zone = this.builtZone;
    let seatCursor = 0;
    let standCursor = 0;

    for (let i = 0; i < here.length; i++) {
      const p = here[i];
      const rig = this.buildCampusRig(p.student);

      let pos: THREE.Vector3;
      let yaw = 0;
      let seated = false;

      if (p.isSeated && seatCursor < zone.seatSpots.length) {
        const s = zone.seatSpots[seatCursor++];
        pos = new THREE.Vector3(s.x, s.y, s.z);
        yaw = s.yaw;
        seated = true;
      } else if (standCursor < zone.standingSpots.length) {
        const st = zone.standingSpots[standCursor++];
        pos = new THREE.Vector3(st.x, st.y, st.z);
        yaw = st.yaw;
      } else {
        const a = (i / Math.max(1, here.length)) * Math.PI * 2;
        const rx = Math.min(9, (zone.bounds.maxX - zone.bounds.minX) * 0.22);
        const rz = Math.min(9, (zone.bounds.maxZ - zone.bounds.minZ) * 0.22);
        const cx = (zone.bounds.minX + zone.bounds.maxX) * 0.5;
        const cz = (zone.bounds.minZ + zone.bounds.maxZ) * 0.5;
        const gy = zone.getFloorHeightAt(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz, 0);
        pos = new THREE.Vector3(cx + Math.cos(a) * rx, gy, cz + Math.sin(a) * rz);
        yaw = -a;
      }

      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);

      this.npcs.push({
        student: p.student,
        activity: p.activity,
        behavior: p.behavior,
        rig,
        position: pos.clone(),
        basePosition: pos.clone(),
        yaw,
        isSeated: seated,
        wanderSeed: i * 1.9 + 0.7,
        waypointIdx: i % Math.max(1, zone.patrolWaypoints?.length || 1),
        clipTime: i * 0.65,
      });
    }
  }

  private applyLightingForTime(): void {
    const period: DayPeriod = getDayPeriod(this.totalMinutes);
    const zoneMeta = getNexusZone(this.activeZoneId);
    const isIndoor = this.viewMode === 'explore' && zoneMeta.isIndoor;
    const isForest = this.viewMode === 'explore' && this.activeZoneId === 'floresta_treinamento';

    let zenith = '#2466ba';
    let midSky = '#64b2ec';
    let horizon = '#cde7fa';
    let groundSky = '#7fa1b8';
    let fogHex = '#b8dcf5';
    let fogDensity = 0.0052;
    let sunHex = '#fff4df';
    let sunInt = 1.65;
    let rimHex = '#9ec5ff';
    let rimInt = 0.42;
    let hemiSky = '#dff2ff';
    let hemiGnd = '#5d6b57';
    let hemiInt = 0.95;
    let lampInt = 0.0;
    let winEmissive = 0.25;
    let lanternInt = 0.0;
    let showStars = false;
    let moteColor = '#fff6d1';
    let moteOpacity = 0.52;

    if (period === 'manha') {
      zenith = '#355c9c';
      midSky = '#d48d7e';
      horizon = '#ffd3a5';
      groundSky = '#9c7f7c';
      fogHex = '#f2c7a4';
      fogDensity = 0.0062;
      sunHex = '#ffd6a1';
      sunInt = 1.5;
      rimHex = '#b8d0ff';
      hemiSky = '#ffe6cf';
      hemiGnd = '#5e5666';
      hemiInt = 0.9;
      lampInt = 0.4;
      winEmissive = 0.36;
      moteColor = '#ffe4b3';
    } else if (period === 'entardecer') {
      zenith = '#232859';
      midSky = '#a85362';
      horizon = '#f5a36c';
      groundSky = '#694454';
      fogHex = '#d98c6c';
      fogDensity = 0.007;
      sunHex = '#ffab66';
      sunInt = 1.58;
      rimHex = '#a88bff';
      rimInt = 0.52;
      hemiSky = '#ffb88c';
      hemiGnd = '#4a3d54';
      hemiInt = 0.86;
      lampInt = 1.15;
      winEmissive = 0.68;
      moteColor = '#ffb978';
      moteOpacity = 0.68;
    } else if (period === 'noite') {
      zenith = '#050914';
      midSky = '#0d1833';
      horizon = '#18294d';
      groundSky = '#0a101f';
      fogHex = isForest ? '#070e1c' : '#101d38';
      fogDensity = isForest ? 0.019 : 0.0095;
      sunHex = '#8db4ff';
      sunInt = isForest ? 0.42 : 0.78;
      rimHex = '#5f87d6';
      rimInt = 0.46;
      hemiSky = isForest ? '#192c4d' : '#2c4678';
      hemiGnd = '#0e1628';
      hemiInt = isForest ? 0.4 : 0.62;
      lampInt = 1.85;
      winEmissive = 0.98;
      lanternInt = isForest ? 2.2 : 0.7;
      showStars = true;
      moteColor = '#93e5ff';
      moteOpacity = 0.78;
    }

    if (!isIndoor) {
      if (this.weather === 'nublado') {
        zenith = period === 'noite' ? '#090f1d' : '#5e7085';
        midSky = period === 'noite' ? '#131d33' : '#8598ad';
        horizon = period === 'noite' ? '#1e2c45' : '#b2c2d4';
        fogHex = horizon;
        fogDensity = 0.0082;
        sunInt *= 0.7;
      } else if (this.weather === 'chuva') {
        zenith = period === 'noite' ? '#060b14' : '#3d4f63';
        midSky = period === 'noite' ? '#0f1829' : '#5e728a';
        horizon = period === 'noite' ? '#162238' : '#7d92ab';
        fogHex = horizon;
        fogDensity = 0.012;
        sunInt *= 0.55;
        lampInt = Math.max(lampInt, 1.05);
      } else if (this.weather === 'tempestade') {
        zenith = '#0c1220';
        midSky = '#192438';
        horizon = '#27354d';
        fogHex = '#222f45';
        fogDensity = 0.015;
        sunInt *= 0.42;
        lampInt = Math.max(lampInt, 1.5);
      } else if (this.weather === 'neblina') {
        zenith = period === 'noite' ? '#151f33' : '#a8b8c9';
        midSky = period === 'noite' ? '#1d2940' : '#c6d2de';
        horizon = period === 'noite' ? '#24324d' : '#dce4ed';
        fogHex = horizon;
        fogDensity = 0.022;
        sunInt *= 0.62;
      }
    }

    if (this.viewMode === 'explore' && this.activeZoneId === 'subsolo_secreto') {
      fogHex = '#080d16';
      fogDensity = 0.018;
      sunInt = 0.55;
      hemiInt = 0.62;
      lanternInt = 2.0;
      moteColor = '#a78bfa';
      moteOpacity = 0.72;
    } else if (isIndoor) {
      fogHex = '#101726';
      fogDensity = 0.0065;
      sunInt = Math.max(sunInt, 1.25);
      hemiInt = Math.max(hemiInt, 1.05);
      lampInt = Math.max(lampInt, 1.05);
    }

    const skyKey = `${zenith}|${midSky}|${horizon}|${groundSky}|${showStars}`;
    if (skyKey !== this.lastSkyKey) {
      this.lastSkyKey = skyKey;
      paintSkyDomeCanvas(this.skyCanvas, zenith, midSky, horizon, groundSky, showStars);
      this.skyTexture.needsUpdate = true;
    }

    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt + this.lightningFlash * 2.2;
    this.rimLight.color.set(rimHex);
    this.rimLight.intensity = rimInt;
    this.hemiLight.color.set(hemiSky);
    this.hemiLight.groundColor.set(hemiGnd);
    this.hemiLight.intensity = hemiInt;
    this.playerLantern.intensity = lanternInt;
    this.moteMat.color.set(moteColor);
    this.moteMat.opacity = moteOpacity;

    const lights = this.builtZone?.lampLights || this.islandOverviewGroup?.lampLights || [];
    for (const l of lights) l.intensity = lampInt;
    const bulbs = this.builtZone?.lampBulbMats || this.islandOverviewGroup?.lampBulbMats || [];
    for (const m of bulbs) m.emissiveIntensity = Math.max(0.28, lampInt);
    const wins = this.builtZone?.windowGlowMats || this.islandOverviewGroup?.windowGlowMats || [];
    for (const w of wins) w.emissiveIntensity = winEmissive;

    const showRain = !isIndoor && (this.weather === 'chuva' || this.weather === 'tempestade');
    this.rainMesh.visible = showRain;
  }

  private handleIslandTap(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (clientY - rect.top) / Math.max(rect.height, 1);
    let bestZone: NexusZoneId | null = null;
    let bestDist = 0.085;
    for (const z of NEXUS_ZONES) {
      _proj.set(z.islandAnchor[0], z.islandAnchor[1], z.islandAnchor[2]).project(this.camera);
      if (_proj.z > 1) continue;
      const sx = (_proj.x + 1) * 0.5;
      const sy = (1 - _proj.y) * 0.5;
      const d = Math.hypot(sx - nx, sy - ny);
      if (d < bestDist) {
        bestDist = d;
        bestZone = z.id;
      }
    }
    if (bestZone && this.onTapIslandZone) {
      this.onTapIslandZone(bestZone);
    }
  }

  private collidesAt(x: number, y: number, z: number, ignoreNpcs = false): boolean {
    if (!this.builtZone) return false;
    const pad = 0.42;
    for (const c of this.builtZone.colliders) {
      if (c.minY !== undefined && y < c.minY) continue;
      if (c.maxY !== undefined && y > c.maxY) continue;
      if (x + pad > c.minX && x - pad < c.maxX && z + pad > c.minZ && z - pad < c.maxZ) {
        return true;
      }
    }
    if (!ignoreNpcs) {
      for (const npc of this.npcs) {
        if (Math.abs(npc.position.y - y) > 1.4) continue;
        const dx = x - npc.position.x;
        const dz = z - npc.position.z;
        if (dx * dx + dz * dz < 0.65 * 0.65) {
          return true;
        }
      }
    }
    return false;
  }

  private spawnDustPuff(x: number, y: number, z: number): void {
    if (this.dustPool.length > 14) return;
    const mesh = new THREE.Mesh(this.dustGeo, this.dustMat.clone());
    mesh.position.set(x + (Math.random() - 0.5) * 0.24, y + 0.04, z + (Math.random() - 0.5) * 0.24);
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    this.dustPool.push({
      mesh,
      life: 0,
      maxLife: 0.34,
      vx: (Math.random() - 0.5) * 0.55,
      vy: 0.42 + Math.random() * 0.22,
      vz: (Math.random() - 0.5) * 0.55,
    });
  }

  private updateDust(dt: number): void {
    for (let i = this.dustPool.length - 1; i >= 0; i--) {
      const p = this.dustPool[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.dustPool.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(1 + t * 1.45);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.38 * (1 - t);
    }
  }

  private updatePlayer(dt: number): void {
    if (!this.builtZone || !this.playerRig) return;

    if (this.interactAnimTimer > 0) {
      this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    }

    let ix = this.touchMove.x;
    let iz = this.touchMove.z;
    let sprint = this.touchMove.sprint;

    if (!this.dialogueFreeze) {
      if (this.keys['w'] || this.keys['arrowup']) iz -= 1;
      if (this.keys['s'] || this.keys['arrowdown']) iz += 1;
      if (this.keys['a'] || this.keys['arrowleft']) ix -= 1;
      if (this.keys['d'] || this.keys['arrowright']) ix += 1;
      if (this.keys['shift']) sprint = true;
      // Optional Q/E-free camera keyboard orbit with J/L
      if (this.keys['q']) this.camYaw += 1.65 * dt;
    } else {
      ix = 0;
      iz = 0;
      sprint = false;
    }

    this.isRunningInput = sprint;
    const mag = Math.hypot(ix, iz);

    if (mag > 0.08) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);

      // Camera-relative ground movement
      // Camera looks from (+sin(camYaw), +, +cos(camYaw)) toward focus:
      // forward = (-sin(camYaw), -cos(camYaw)), right = (cos(camYaw), -sin(camYaw))
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const worldX = nx * rightX + -nz * fwdX;
      const worldZ = nx * rightZ + -nz * fwdZ;

      const targetSpeed = sprint ? 8.9 : 4.7;
      this.playerMoveSpeed = THREE.MathUtils.damp(this.playerMoveSpeed, targetSpeed, 12, dt);

      const nextX = THREE.MathUtils.clamp(
        this.playerPos.x + worldX * this.playerMoveSpeed * dt,
        this.builtZone.bounds.minX,
        this.builtZone.bounds.maxX,
      );
      const nextZ = THREE.MathUtils.clamp(
        this.playerPos.z + worldZ * this.playerMoveSpeed * dt,
        this.builtZone.bounds.minZ,
        this.builtZone.bounds.maxZ,
      );

      if (!this.collidesAt(nextX, this.playerPos.y, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      if (!this.collidesAt(this.playerPos.x, this.playerPos.y, nextZ)) {
        this.playerPos.z = nextZ;
      }

      const desiredYaw = Math.atan2(worldX, worldZ);
      const deltaYaw = normalizeAngleDelta(desiredYaw - this.playerYaw);
      this.playerYaw += deltaYaw * Math.min(1, dt * 13);

      if (sprint && this.playerGrounded) {
        this.dustCooldown += dt;
        if (this.dustCooldown > 0.16) {
          this.dustCooldown = 0;
          this.spawnDustPuff(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        }
      }
    } else {
      this.playerMoveSpeed = THREE.MathUtils.damp(this.playerMoveSpeed, 0, 18, dt);
      if (this.playerMoveSpeed < 0.08) this.playerMoveSpeed = 0;
    }

    // Floor height & jump physics
    const groundY = this.builtZone.getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (!this.playerGrounded) {
      this.playerVelY -= 21.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVelY = 0;
        this.playerGrounded = true;
      }
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 18, dt);
    }

    const airHeight = Math.max(0, this.playerPos.y - groundY);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerLantern.position.set(this.playerPos.x, this.playerPos.y + 2.2, this.playerPos.z);

    // Keep shadow frustum anchored near player for razor-sharp shadows
    this.sunLight.position.set(this.playerPos.x + 28, this.playerPos.y + 44, this.playerPos.z + 20);
    this.sunLight.target.position.copy(this.playerPos);

    let clip: AnimClip = 'idle';
    if (!this.playerGrounded) {
      clip = 'jump';
    } else if (this.playerMoveSpeed > 5.8) {
      clip = 'run';
    } else if (this.playerMoveSpeed > 0.35) {
      clip = 'walk';
    }
    this.playerClipTime += dt * (clip === 'run' ? 1.35 : 1.0);

    animateCharacterRig(
      this.playerRig,
      clip,
      this.playerClipTime,
      this.elapsed,
      dt,
      airHeight,
      0,
      0,
      1,
    );
  }

  private updateNpcs(dt: number): void {
    if (!this.builtZone) return;
    const waypoints = this.builtZone.patrolWaypoints || [];

    for (const npc of this.npcs) {
      npc.clipTime += dt;

      if (npc.isSeated) {
        npc.rig.root.position.set(npc.position.x, npc.position.y - 0.14, npc.position.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateCharacterRig(npc.rig, 'idle', npc.clipTime, this.elapsed + npc.wanderSeed, dt, 0, 0, 0, 1);
        // Natural seated hip & knee bend
        npc.rig.leftHip.rotation.x = -1.35;
        npc.rig.rightHip.rotation.x = -1.35;
        npc.rig.leftKnee.rotation.x = 1.35;
        npc.rig.rightKnee.rotation.x = 1.35;
        continue;
      }

      let clip: AnimClip = 'idle';

      if ((npc.behavior === 'jog' || npc.behavior === 'stroll') && waypoints.length >= 2) {
        const target = waypoints[npc.waypointIdx % waypoints.length];
        _v1.subVectors(target, npc.position);
        _v1.y = 0;
        const dist = _v1.length();
        const distPlayer = npc.position.distanceTo(this.playerPos);

        if (dist < 1.6) {
          npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
        } else if (distPlayer > 2.0) {
          const spd = npc.behavior === 'jog' ? 4.1 : 1.7;
          _v1.normalize();
          const nx = npc.position.x + _v1.x * spd * dt;
          const nz = npc.position.z + _v1.z * spd * dt;
          if (!this.collidesAt(nx, npc.position.y, nz, true)) {
            npc.position.x = nx;
            npc.position.z = nz;
            npc.position.y = this.builtZone.getFloorHeightAt(nx, nz, npc.position.y);
            clip = npc.behavior === 'jog' ? 'run' : 'walk';
            const desiredYaw = Math.atan2(_v1.x, _v1.z);
            npc.yaw += normalizeAngleDelta(desiredYaw - npc.yaw) * Math.min(1, dt * 8);
          } else {
            npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
          }
        }
      } else {
        const distPlayer = npc.position.distanceTo(this.playerPos);
        if (distPlayer < 4.5) {
          const desiredYaw = Math.atan2(
            this.playerPos.x - npc.position.x,
            this.playerPos.z - npc.position.z,
          );
          npc.yaw += normalizeAngleDelta(desiredYaw - npc.yaw) * Math.min(1, dt * 6);
        }
      }

      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.yaw;
      animateCharacterRig(npc.rig, clip, npc.clipTime, this.elapsed + npc.wanderSeed, dt, 0, 0, 0, 1);
    }
  }

  private updateCamera(dt: number): void {
    if (this.viewMode === 'island_map') {
      const r = 34;
      const camX = this.islandFocusPos.x + Math.sin(this.islandYaw) * r;
      const camZ = this.islandFocusPos.z + Math.cos(this.islandYaw) * r;
      _camGoal.set(camX, 23.5, camZ);
      this.camera.position.lerp(_camGoal, Math.min(1, dt * 6));
      this.camera.lookAt(this.islandFocusPos);
      this.skyDome.position.copy(this.camera.position);
      return;
    }

    this.camDistance = THREE.MathUtils.damp(this.camDistance, this.targetCamDistance, 8, dt);

    // Subtle dynamic sprint FOV widening for kinetic feel
    const targetFov = this.isRunningInput && this.playerMoveSpeed > 5.5 ? 53.5 : 48;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const focusY = this.playerPos.y + 1.48;
    _camTarget.set(this.playerPos.x, focusY, this.playerPos.z);

    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;
    let desiredX = _camTarget.x + Math.sin(this.camYaw) * horizDist;
    let desiredY = _camTarget.y + vertDist;
    let desiredZ = _camTarget.z + Math.cos(this.camYaw) * horizDist;

    // Gentle indoor boundary & ceiling clamping so camera stays inside room cleanly
    const zoneMeta = getNexusZone(this.activeZoneId);
    if (zoneMeta.isIndoor && this.builtZone) {
      const b = this.builtZone.bounds;
      desiredX = THREE.MathUtils.clamp(desiredX, b.minX + 0.6, b.maxX - 0.6);
      desiredZ = THREE.MathUtils.clamp(desiredZ, b.minZ + 0.6, b.maxZ - 0.6);
      desiredY = Math.min(desiredY, this.playerPos.y + 3.4);
    }

    _camGoal.set(desiredX, Math.max(this.playerPos.y + 0.9, desiredY), desiredZ);

    if (!this.camInitialized) {
      this.smoothedFocus.copy(_camTarget);
      this.smoothedCamPos.copy(_camGoal);
      this.camInitialized = true;
    } else {
      this.smoothedFocus.x = THREE.MathUtils.damp(this.smoothedFocus.x, _camTarget.x, 10, dt);
      this.smoothedFocus.y = THREE.MathUtils.damp(this.smoothedFocus.y, _camTarget.y, 10, dt);
      this.smoothedFocus.z = THREE.MathUtils.damp(this.smoothedFocus.z, _camTarget.z, 10, dt);

      this.smoothedCamPos.x = THREE.MathUtils.damp(this.smoothedCamPos.x, _camGoal.x, 9, dt);
      this.smoothedCamPos.y = THREE.MathUtils.damp(this.smoothedCamPos.y, _camGoal.y, 9, dt);
      this.smoothedCamPos.z = THREE.MathUtils.damp(this.smoothedCamPos.z, _camGoal.z, 9, dt);
    }

    this.camera.position.copy(this.smoothedCamPos);
    this.camera.lookAt(this.smoothedFocus);
    this.skyDome.position.copy(this.camera.position);
  }

  private updateAtmosphereParticles(dt: number): void {
    // Floating ambient sunlit motes / fireflies
    if (this.moteMesh.visible && this.viewMode === 'explore') {
      const px = this.playerPos.x;
      const py = this.playerPos.y;
      const pz = this.playerPos.z;
      for (let i = 0; i < this.moteSeeds.length; i++) {
        const m = this.moteSeeds[i];
        const t = this.elapsed * m.sp + m.phase;
        _moteDummy.position.set(
          px + m.ox + Math.sin(t) * 1.1,
          py + m.oy + Math.cos(t * 0.8) * 0.45,
          pz + m.oz + Math.cos(t * 0.7) * 1.1,
        );
        const s = 0.7 + 0.4 * Math.sin(t * 1.9);
        _moteDummy.scale.setScalar(s);
        _moteDummy.updateMatrix();
        this.moteMesh.setMatrixAt(i, _moteDummy.matrix);
      }
      this.moteMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.weather === 'tempestade') {
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
        this.sunLight.intensity = 0.65 + this.lightningFlash * 2.5;
      } else if (Math.random() < dt * 0.14) {
        this.lightningFlash = 1.0;
      }
    } else if (this.lightningFlash > 0) {
      this.lightningFlash = 0;
    }

    if (!this.rainMesh.visible) return;
    const factor = GRAPHICS_PRESET_CONFIG[this.graphicsPreset].particleFactor;
    const activeCount = Math.min(this.rainSeeds.length, Math.max(60, Math.floor(this.rainSeeds.length * factor)));
    this.rainMesh.count = activeCount;
    const cx = this.viewMode === 'explore' ? this.playerPos.x : 0;
    const cy = this.viewMode === 'explore' ? this.playerPos.y : 2;
    const cz = this.viewMode === 'explore' ? this.playerPos.z : 0;
    const tilt = this.weather === 'tempestade' ? 0.22 : 0.07;

    for (let i = 0; i < activeCount; i++) {
      const r = this.rainSeeds[i];
      r.y -= r.sp * dt;
      if (r.y < 0) r.y = 20 + (i % 4);
      _rainDummy.position.set(cx + r.x, cy + r.y, cz + r.z);
      _rainDummy.rotation.set(0, 0, tilt);
      _rainDummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _rainDummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  private emitSnapshot(): void {
    const islandPins: ProjectedIslandPin[] = [];
    const entityTags: ProjectedEntityTag[] = [];
    const minimapBlips: MinimapBlip[] = [];
    let nearest: NearbyInteraction | null = null;
    let nearestDist = Infinity;

    if (this.viewMode === 'island_map') {
      for (const z of NEXUS_ZONES) {
        _proj.set(z.islandAnchor[0], z.islandAnchor[1] + 1.1, z.islandAnchor[2]).project(this.camera);
        const visible = _proj.z >= -1 && _proj.z <= 1;
        islandPins.push({
          zoneId: z.id,
          x: (_proj.x + 1) * 0.5,
          y: (1 - _proj.y) * 0.5,
          visible,
        });
      }
    } else if (this.builtZone) {
      for (const npc of this.npcs) {
        minimapBlips.push({
          id: npc.student.id,
          label: npc.student.name,
          x: npc.position.x,
          z: npc.position.z,
          kind: 'npc',
          accentHex: '#7dd3fc',
        });
        const dist = npc.position.distanceTo(this.playerPos);
        if (dist < 3.6 && dist < nearestDist) {
          nearestDist = dist;
          nearest = {
            kind: 'npc',
            id: npc.student.id,
            label: `Conversar com ${npc.student.name}`,
            sublabel: npc.activity,
            studentId: npc.student.id,
          };
        }
        // Only show floating labels within comfortable conversational proximity to keep 3D world clean
        if (dist < 14) {
          _proj.set(npc.position.x, npc.position.y + npc.rig.height + 0.42, npc.position.z).project(this.camera);
          if (_proj.z >= -1 && _proj.z <= 1 && _proj.x >= -0.95 && _proj.x <= 0.95 && _proj.y >= -0.95 && _proj.y <= 0.95) {
            entityTags.push({
              id: npc.student.id,
              label: npc.student.name,
              sublabel: npc.activity,
              kind: 'npc',
              x: (_proj.x + 1) * 0.5,
              y: (1 - _proj.y) * 0.5,
              visible: true,
              isNearest: false,
            });
          }
        }
      }

      for (const hs of this.builtZone.hotspots) {
        minimapBlips.push({
          id: hs.id,
          label: hs.label,
          x: hs.position.x,
          z: hs.position.z,
          kind: hs.action === 'travel_zone' ? 'portal' : 'activity',
          accentHex: hs.accentHex || '#e5b85c',
          targetZoneId: hs.targetZoneId,
        });
        const dist = hs.position.distanceTo(this.playerPos);
        if (dist <= hs.radius + 0.3 && dist < nearestDist) {
          nearestDist = dist;
          nearest = {
            kind: 'hotspot',
            id: hs.id,
            label: hs.label,
            sublabel: hs.sublabel,
            hotspot: hs,
            hotspotAction: hs.action,
          };
        }
        if (dist < 16) {
          _proj.set(hs.position.x, hs.position.y + 2.1, hs.position.z).project(this.camera);
          if (_proj.z >= -1 && _proj.z <= 1 && _proj.x >= -0.95 && _proj.x <= 0.95 && _proj.y >= -0.95 && _proj.y <= 0.95) {
            entityTags.push({
              id: hs.id,
              label: hs.label,
              sublabel: hs.sublabel,
              kind: 'hotspot',
              x: (_proj.x + 1) * 0.5,
              y: (1 - _proj.y) * 0.5,
              visible: true,
              isNearest: false,
              accentHex: hs.accentHex,
            });
          }
        }
      }

      if (nearest) {
        for (const t of entityTags) {
          if (t.id === nearest.id) t.isNearest = true;
        }
      }
    }

    const floorLabel =
      this.viewMode === 'explore' && this.builtZone?.getFloorLabelAt
        ? this.builtZone.getFloorLabelAt(this.playerPos.x, this.playerPos.y, this.playerPos.z)
        : getNexusZone(this.activeZoneId).shortName;

    this.onSnapshot({
      viewMode: this.viewMode,
      zoneId: this.activeZoneId,
      floorLabel,
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      bounds: this.builtZone?.bounds || { minX: -40, maxX: 40, minZ: -40, maxZ: 40 },
      islandPins,
      entityTags,
      minimapBlips,
      nearest,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 65);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 65);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private tick(now: number): void {
    if (this.disposed) return;
    if (this.contextLost) {
      this.frameId = window.setTimeout(() => this.tick(performance.now()), 200);
      return;
    }

    const minFrameMs = this.maxFps === 30 ? 31 : 0;
    if (minFrameMs > 0 && now - this.lastRenderNow < minFrameMs) {
      this.frameId = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    this.lastRenderNow = now;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.elapsed += dt;

    if (this.viewMode === 'explore') {
      this.updatePlayer(dt);
      this.updateNpcs(dt);
      this.updateDust(dt);
      const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];
      this.builtZone?.updateDynamic?.(
        this.elapsed,
        dt,
        getDayPeriod(this.totalMinutes),
        this.playerPos,
        presetCfg.particleFactor,
        presetCfg.forestSectorRadius,
      );
    }

    this.updateAtmosphereParticles(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.uiEmitAcc += dt;
    if (this.uiEmitAcc >= 0.08) {
      this.uiEmitAcc = 0;
      this.emitSnapshot();
    }

    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('wheel', this.boundWheel);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.clearActiveWorld();
    this.ambientAudio.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.moteMesh.geometry.dispose();
    this.moteMat.dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.skyTexture.dispose();
    this.contactShadowTex.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
  }
}
