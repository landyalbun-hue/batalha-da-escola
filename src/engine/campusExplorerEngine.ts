import * as THREE from 'three';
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
  isExcludedFromSchoolCampus,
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
  ArticulatedCharacterRig,
  buildArticulatedCharacter,
} from './characterMesh';
import {
  MaxFpsOption,
  NexusFpsMonitor,
  NexusGraphicsSettings,
  getPresetSettings,
  loadNexusGraphicsSettings,
  saveNexusGraphicsSettings,
} from './world/nexusGraphicsConfig';
import { NexusGraphicsPipeline } from './world/nexusGraphicsPipeline';
import {
  RuntimePreviewSpawn,
  WorldAssetCategory,
  WorldAssetLibrary,
} from './world/worldAssetLibrary';
import {
  ExplorationAnimState,
  applyExplorationPose,
} from './world/explorationAnimator';
import {
  WorldInteractableObject,
  WorldInteractionController,
  buildZoneInteractables,
} from './world/worldInteractionSystem';
import {
  WorldCameraMode,
  WorldCameraSystem,
} from './world/worldCameraSystem';
import {
  NexusWorldPhysics,
  PhysicsCapsule,
} from './world/nexusWorldPhysics';
import { NexusSeatRegistry } from './world/nexusSeatSystem';
import { NexusDistantHorizon3D } from './world/nexusDistantHorizon3D';
import { NexusWildlifeSystem } from './world/nexusWildlifeSystem';
import type { KaijuInteractionAction } from './world/nexusKaijuCompanion';

export type CampusViewMode = 'island_map' | 'explore';
export type { MaxFpsOption, NexusGraphicsSettings, WorldCameraMode, WorldInteractableObject, RuntimePreviewSpawn, KaijuInteractionAction };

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
  kind: 'npc' | 'hotspot' | 'object';
  x: number;
  y: number;
  visible: boolean;
  isNearest: boolean;
  accentHex?: string;
}

export interface NearbyInteraction {
  kind: 'npc' | 'hotspot' | 'object';
  id: string;
  label: string;
  sublabel: string;
  studentId?: string;
  hotspot?: ZoneHotspot;
  hotspotAction?: ZoneHotspot['action'];
  interactable?: WorldInteractableObject;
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
  cameraMode: WorldCameraMode;
  zoneId: NexusZoneId;
  floorLabel: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  playerAnimState: ExplorationAnimState;
  isPlayerInteracting: boolean;
  isCarryingKaiju: boolean;
  kaijuStateLabel?: string;
  currentFps: number;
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
  seatHeight?: number;
  wanderSeed: number;
  waypointIdx: number;
  clipTime: number;
  animState: ExplorationAnimState;
  lodAcc: number;
  stuckTimer: number;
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
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _skyCol = new THREE.Color();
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
  private ambientLight: THREE.AmbientLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerLantern: THREE.PointLight;
  private baseSunIntensity = 1.0;
  private sunOffset = new THREE.Vector3(28, 42, 22);
  private contactShadowTex: THREE.CanvasTexture;
  private ambientAudio = new CampusAmbientAudio();

  // Nexus World 2.0 Core Subsystems
  private graphicsSettings: NexusGraphicsSettings;
  private graphicsPipeline: NexusGraphicsPipeline;
  private fpsMonitor = new NexusFpsMonitor();
  private assetLibrary: WorldAssetLibrary;
  private cameraSystem = new WorldCameraSystem();
  private interactionController = new WorldInteractionController();
  private worldPhysics = new NexusWorldPhysics();
  private seatRegistry = new NexusSeatRegistry();
  private zoneInteractables: WorldInteractableObject[] = [];
  private previewSpawns: RuntimePreviewSpawn[] = [];
  private onObjectConsequence?: (obj: WorldInteractableObject) => void;
  private onAutoGraphicsPreset?: (next: NexusGraphicsSettings) => void;

  // Procedural atmospheric sky dome, real 3D LOD distant horizon & living wildlife (ZERO static 2D PNG walls!)
  private skyCanvas: HTMLCanvasElement;
  private skyTexture: THREE.CanvasTexture;
  private skyDome: THREE.Mesh;
  private lastSkyKey = '';
  private distantHorizon3D: NexusDistantHorizon3D;
  private wildlifeSystem = new NexusWildlifeSystem();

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
    updateDynamic?: (t: number, dt: number, period: DayPeriod) => void;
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
  private playerAnimState: ExplorationAnimState = 'IdleRelaxed';
  private lastTurnRate = 0;
  private isRunningInput = false;
  private interactAnimTimer = 0;
  private manualEmoteState: ExplorationAnimState | null = null;
  private manualEmoteTimer = 0;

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

  // Input & Camera State
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, z: 0, sprint: false };
  private currentFov = 48;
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
    this.graphicsSettings = loadNexusGraphicsSettings(this.isSoftwareGl ? 'baixo' : 'medio');
    if (this.isSoftwareGl) {
      this.graphicsSettings.bloom = false;
      this.graphicsSettings.ambientOcclusion = 'desligado';
      this.graphicsSettings.shadowQuality = 'desligada';
    }
    this.graphicsPreset = this.graphicsSettings.preset;
    this.maxFps = this.graphicsSettings.maxFps;

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    const aspect = w / h;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.graphicsSettings.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure =
      this.graphicsSettings.exposure * this.graphicsSettings.brightness;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6db4e8');
    // No global white fog: localized atmospheric fog is applied only in specific zones/weather
    this.scene.fog = null;

    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 480);
    this.camera.position.set(0, 4.2, 8.5);

    this.graphicsPipeline = new NexusGraphicsPipeline(
      this.renderer,
      this.scene,
      this.camera,
      this.isSoftwareGl,
      this.graphicsSettings,
    );
    this.graphicsPipeline.setSize(w, h);
    this.assetLibrary = new WorldAssetLibrary(this.renderer);

    this.contactShadowTex = createContactShadowTexture();

    // Procedural Sky Dome (always centered on camera)
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 512;
    this.skyCanvas.height = 256;
    paintSkyDomeCanvas(this.skyCanvas, '#2972c4', '#6ab7ef', '#cfe8fa', '#7898b0', false);
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(245, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTexture,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // Genuine 3D LOD Distant Horizon (ocean, 3D mountain range, hills, distant city skyline, forest, 3D clouds)
    this.distantHorizon3D = new NexusDistantHorizon3D();
    this.scene.add(this.distantHorizon3D.group);
    this.scene.add(this.wildlifeSystem.group);

    // Calibrated Natural Anime Lighting Rig (Ambient 0.35, Hemisphere 0.45, Directional 1.0)
    this.ambientLight = new THREE.AmbientLight('#ffffff', 0.35);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#cfeaff', '#4f664b', 0.45);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5e4', 1.0);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle opposite cool rim light purely for crisp 3D character separation
    this.rimLight = new THREE.DirectionalLight('#9bc4f7', 0.16);
    this.rimLight.position.set(-24, 16, -22);
    this.scene.add(this.rimLight);

    // Warm player aura lantern for dark forest / secret basement
    this.playerLantern = new THREE.PointLight('#ffe5b0', 0, 16, 1.6);
    this.scene.add(this.playerLantern);

    // Ambient floating motes / fireflies
    const moteCount = 64;
    const moteGeo = new THREE.SphereGeometry(0.055, 6, 6);
    this.moteMat = new THREE.MeshBasicMaterial({
      color: '#fff3c4',
      transparent: true,
      opacity: 0.36,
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

    this.applyGraphicsSettings(this.graphicsSettings);

    // Event bindings
    this.boundKeyDown = (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (k === ' ' && this.viewMode === 'explore' && !this.dialogueFreeze) {
        e.preventDefault();
        if (this.interactionController.active) {
          this.interactionController.requestStandUp();
        } else {
          this.triggerJump();
        }
      }
      if ((k === 'e' || k === 'enter') && this.viewMode === 'explore' && !this.dialogueFreeze) {
        this.triggerInteractAnimation();
        this.onTriggerInteract();
      }
      if (k === 'c' && this.viewMode === 'explore' && !this.dialogueFreeze) {
        this.cycleExploreCameraMode();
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
      this.cameraSystem.orbitDrag(dx, dy);
    };
    this.boundPointerUp = (e) => {
      const wasTap = this.dragging && this.pointerDragDist < 12;
      this.dragging = false;
      if (wasTap && this.viewMode === 'island_map' && this.onTapIslandZone) {
        this.handleIslandTap(e.clientX, e.clientY);
      }
    };
    this.boundWheel = (e) => {
      this.cameraSystem.adjustZoom(e.deltaY > 0 ? 1.0 : -1.0);
    };
    this.boundResize = () => this.resize();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: true });

    // Start cleanly in Pátio Central 3D Exploration (Isometric Tag Force view by default)
    this.loadSceneForState('explore', 'patio_central');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastNow = performance.now();
    this.lastRenderNow = this.lastNow;
    this.scheduleNextFrame();
  }

  public setObjectConsequenceHandler(fn: (obj: WorldInteractableObject) => void): void {
    this.onObjectConsequence = fn;
  }

  public setAutoGraphicsPresetHandler(fn: (next: NexusGraphicsSettings) => void): void {
    this.onAutoGraphicsPreset = fn;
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
    this.graphicsSettings = { ...this.graphicsSettings, maxFps: fps };
    saveNexusGraphicsSettings(this.graphicsSettings);
  }

  public setCameraMode(mode: WorldCameraMode): void {
    if (mode === 'vista_aerea') {
      this.cameraSystem.setMode('vista_aerea', this.playerYaw);
      if (this.viewMode !== 'island_map') {
        this.pendingRestorePos = this.getExplorationSnapshot();
        this.loadSceneForState('island_map', this.activeZoneId);
      }
    } else {
      this.cameraSystem.setMode(mode, this.playerYaw);
      if (this.viewMode === 'island_map') {
        this.loadSceneForState('explore', this.activeZoneId);
      }
    }
    this.emitSnapshot();
  }

  public cycleExploreCameraMode(): WorldCameraMode {
    const next = this.cameraSystem.cycleExploreCamera(this.playerYaw);
    if (this.viewMode === 'island_map') {
      this.loadSceneForState('explore', this.activeZoneId);
    }
    this.emitSnapshot();
    return next;
  }

  public getCameraMode(): WorldCameraMode {
    return this.cameraSystem.mode;
  }

  public resetCameraBehindPlayer(): void {
    this.cameraSystem.resetBehindPlayer(this.playerYaw);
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
    const b = this.builtZone.bounds;
    const pad = 0.48;
    const x = THREE.MathUtils.clamp(snap.x, b.minX + pad, b.maxX - pad);
    const z = THREE.MathUtils.clamp(snap.z, b.minZ + pad, b.maxZ - pad);
    const y = this.builtZone.getFloorHeightAt(x, z, snap.y);
    if (this.collidesAt(x, y, z, true)) {
      this.playerPos.copy(this.builtZone.spawnPos);
    } else {
      this.playerPos.set(x, y, z);
    }
    this.playerYaw = snap.yaw;
    this.cameraSystem.resetBehindPlayer(snap.yaw);
    this.cameraSystem.snapToImmediate();
  }

  public triggerJump(): void {
    if (this.viewMode !== 'explore' || this.dialogueFreeze) return;
    if (this.interactionController.active) {
      this.interactionController.requestStandUp();
      return;
    }
    if (this.playerGrounded) {
      this.playerVelY = 7.4;
      this.playerGrounded = false;
    }
  }

  public triggerInteractAnimation(state: ExplorationAnimState = 'Interact', duration = 0.55): void {
    this.interactAnimTimer = duration;
    this.manualEmoteState = state;
    this.manualEmoteTimer = duration;
  }

  public triggerObjectInteraction(obj: WorldInteractableObject): void {
    if (this.viewMode !== 'explore') return;
    this.interactionController.startInteraction(obj);
    this.emitSnapshot();
  }

  public standUpFromInteraction(): void {
    this.interactionController.requestStandUp();
    this.emitSnapshot();
  }

  public adjustCameraDistance(delta: number): void {
    this.cameraSystem.adjustZoom(delta);
  }

  public setWeather(weather: WeatherCondition): void {
    if (this.weather === weather) return;
    this.weather = weather;
    const zoneMeta = getNexusZone(this.activeZoneId);
    this.ambientAudio.startOrUpdate(zoneMeta.ambientTrack, weather);
    this.applyLightingForTime();
  }

  public setGraphicsPreset(preset: CampusGraphicsPreset): void {
    const next = getPresetSettings(preset);
    next.autoAdjust = this.graphicsSettings.autoAdjust;
    this.applyGraphicsSettings(next);
  }

  public setGraphicsSettings(settings: NexusGraphicsSettings): void {
    this.applyGraphicsSettings(settings);
  }

  public getGraphicsSettings(): NexusGraphicsSettings {
    return { ...this.graphicsSettings };
  }

  public getCurrentFps(): number {
    return this.fpsMonitor.currentFps;
  }

  public setAmbientAudioEnabled(enabled: boolean): void {
    this.ambientAudio.setEnabled(enabled);
  }

  private applyGraphicsSettings(next: NexusGraphicsSettings): void {
    this.graphicsSettings = { ...next };
    if (this.isSoftwareGl) {
      this.graphicsSettings.bloom = false;
      this.graphicsSettings.ambientOcclusion = 'desligado';
      this.graphicsSettings.shadowQuality = 'desligada';
    }
    this.graphicsPreset = this.graphicsSettings.preset;
    this.maxFps = this.graphicsSettings.maxFps;
    saveNexusGraphicsSettings(this.graphicsSettings);

    this.graphicsPipeline.applySettings(this.graphicsSettings, this.sunLight);
    if (this.islandOverviewGroup?.group.userData.__setVegetationDensity) {
      (this.islandOverviewGroup.group.userData.__setVegetationDensity as (d: number) => void)(
        this.graphicsSettings.vegetationDensity,
      );
    }
    this.applyLightingForTime();
    if (this.viewMode === 'explore') {
      this.syncNpcsInZone(true);
    }
  }

  /**
   * Local Preview Asset Importer (Nexus World 2.0):
   * Parses a user-selected .glb/.gltf file, inspects real geometry/bones/animations,
   * and spawns it in front of the player inside the active zone with an AABB collider.
   */
  public async importLocalPreviewAsset(
    file: File,
    category: WorldAssetCategory = 'furniture',
  ): Promise<RuntimePreviewSpawn> {
    const loaded = await this.assetLibrary.importLocalModelFile(file, category);
    const spawnPos = new THREE.Vector3();
    if (this.viewMode === 'explore' && this.builtZone) {
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      const sx = THREE.MathUtils.clamp(
        this.playerPos.x + fwdX * 2.6,
        this.builtZone.bounds.minX + 1.2,
        this.builtZone.bounds.maxX - 1.2,
      );
      const sz = THREE.MathUtils.clamp(
        this.playerPos.z + fwdZ * 2.6,
        this.builtZone.bounds.minZ + 1.2,
        this.builtZone.bounds.maxZ - 1.2,
      );
      const sy = this.builtZone.getFloorHeightAt(sx, sz, this.playerPos.y);
      spawnPos.set(sx, sy, sz);
    } else {
      spawnPos.set(0, 3.6, 0);
    }

    const holder = new THREE.Group();
    holder.name = `PreviewSpawn_${loaded.entry.id}`;
    holder.position.copy(spawnPos);
    holder.rotation.y = this.playerYaw + Math.PI;
    holder.add(loaded.scene);
    this.graphicsPipeline.upgradeZoneVisuals(holder, []);
    this.scene.add(holder);

    const spawn: RuntimePreviewSpawn = {
      spawnId: `spawn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      entry: loaded.entry,
      object: holder,
      zoneId: this.activeZoneId,
      position: spawnPos.clone(),
      yaw: holder.rotation.y,
    };
    this.previewSpawns.push(spawn);
    return spawn;
  }

  public getPreviewSpawns(): RuntimePreviewSpawn[] {
    return [...this.previewSpawns];
  }

  public removePreviewSpawn(spawnId: string): void {
    const idx = this.previewSpawns.findIndex((s) => s.spawnId === spawnId);
    if (idx < 0) return;
    const sp = this.previewSpawns[idx];
    this.scene.remove(sp.object);
    this.assetLibrary.disposeObject3D(sp.object);
    this.previewSpawns.splice(idx, 1);
  }

  public clearPreviewSpawns(): void {
    for (const sp of this.previewSpawns) {
      this.scene.remove(sp.object);
      this.assetLibrary.disposeObject3D(sp.object);
    }
    this.previewSpawns = [];
  }

  public getAssetLibraryStats(): { registered: number; cachedModels: number; cachedTextures: number } {
    return this.assetLibrary.getCacheStats();
  }

  public interactWithKaiju(action: KaijuInteractionAction): string | null {
    const kaiju = this.builtZone?.kaijuCompanion;
    if (!kaiju) return null;
    const msg = kaiju.performInteraction(action, this.playerPos, this.playerYaw);
    this.emitSnapshot();
    return msg;
  }

  public isCarryingKaiju(): boolean {
    return Boolean(this.builtZone?.kaijuCompanion?.isBeingCarried());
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
    if (mode === 'island_map') {
      this.cameraSystem.setMode('vista_aerea', this.playerYaw);
    } else if (this.cameraSystem.mode === 'vista_aerea') {
      this.cameraSystem.setMode(this.cameraSystem.lastExploreMode, this.playerYaw);
    }
    this.loadSceneForState(mode, zoneId);
  }

  public focusIslandZone(zoneId: NexusZoneId): void {
    const meta = getNexusZone(zoneId);
    this.cameraSystem.focusIslandAnchor(
      meta.islandAnchor[0] * 0.45,
      meta.islandAnchor[1],
      meta.islandAnchor[2] * 0.45,
    );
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
    this.graphicsPipeline.setSize(w, h);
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
    this.interactionController.cancelImmediately();
    this.zoneInteractables = [];
    this.clearPreviewSpawns();
    if (this.builtZone) {
      this.assetLibrary.unloadRegion(this.activeZoneId);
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
    this.worldPhysics.bindZone(null);
    this.seatRegistry.clear();
    this.interactionController.bindSeatRegistry(null);
    this.wildlifeSystem.clear();
  }

  private loadSceneForState(mode: CampusViewMode, zoneId: NexusZoneId): void {
    this.clearActiveWorld();
    this.viewMode = mode;
    this.activeZoneId = zoneId;

    if (mode === 'island_map') {
      const ov = buildIslandOverviewScene();
      this.graphicsPipeline.upgradeZoneVisuals(ov.group, ov.waterMeshes);
      if (ov.group.userData.__setVegetationDensity) {
        (ov.group.userData.__setVegetationDensity as (d: number) => void)(
          this.graphicsSettings.vegetationDensity,
        );
      }
      this.islandOverviewGroup = {
        group: ov.group,
        waterMeshes: ov.waterMeshes,
        lampLights: ov.lampLights,
        lampBulbMats: ov.lampBulbMats,
        windowGlowMats: ov.windowGlowMats,
        updateDynamic: ov.updateDynamic,
        dispose: ov.dispose,
      };
      this.scene.add(ov.group);
      this.skyDome.visible = true;
      this.distantHorizon3D.group.visible = true;
      this.moteMesh.visible = false;
      this.cameraSystem.setMode('vista_aerea', this.playerYaw);
      this.cameraSystem.snapToImmediate();
      this.ambientAudio.startOrUpdate('campus_breeze', this.weather);
    } else {
      const built = buildNexusZone(zoneId);
      this.graphicsPipeline.upgradeZoneVisuals(built.group, built.waterMeshes);
      this.builtZone = built;
      const zoneMeta = getNexusZone(zoneId);
      this.scene.add(built.group);

      // Bind Nexus World Physics 3.0 & Universal Seat Registry (zero floating on seats/stairs!)
      this.worldPhysics.bindZone(built);
      this.seatRegistry.buildFromZone(built);
      this.interactionController.bindSeatRegistry(this.seatRegistry);

      // Build aligned interactive objects (chairs, beds, desks, computers, benches, fridges, doors, stairs, sports, vending)
      this.zoneInteractables = buildZoneInteractables(zoneId, built, this.seatRegistry);

      // Bind Living Wildlife System (birds, butterflies, dragonflies, fireflies, falling leaves, pond fish, urban pets)
      const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];
      this.wildlifeSystem.bindZone(
        zoneId,
        built,
        presetCfg.particleFactor * this.graphicsSettings.vegetationDensity,
      );

      const showHorizon = zoneId !== 'subsolo_secreto';
      this.skyDome.visible = showHorizon;
      this.distantHorizon3D.group.visible = showHorizon;
      this.moteMesh.visible = !zoneMeta.isIndoor || zoneId === 'subsolo_secreto';

      this.playerPos.copy(built.spawnPos);
      this.playerPos.y = this.worldPhysics.sampleGround(
        built.spawnPos.x,
        built.spawnPos.z,
        built.spawnPos.y,
      ).groundY;
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerYaw = built.spawnYaw;
      if (this.cameraSystem.mode === 'vista_aerea') {
        this.cameraSystem.setMode(this.cameraSystem.lastExploreMode, built.spawnYaw);
      }
      this.cameraSystem.resetBehindPlayer(built.spawnYaw);
      this.cameraSystem.snapToImmediate();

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
    // Immediately apply natural relaxed standing pose so no character ever spawns in combat guard
    applyExplorationPose(rig, { state: 'IdleRelaxed', stateTime: 0, dt: 0.05 });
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

  private resolveNpcRoutineAnim(
    activity: string,
    behavior: ExpandedStudentPlacement['behavior'],
    isSeated: boolean,
  ): ExplorationAnimState {
    const low = activity.toLowerCase();
    if (isSeated) {
      if (low.includes('estud') || low.includes('aula') || low.includes('anot')) return 'Study';
      if (low.includes('almoç') || low.includes('jantar') || low.includes('lanche') || low.includes('comendo')) return 'Eat';
      if (low.includes('comput') || low.includes('pesquis')) return 'UseComputer';
      return 'Sitting';
    }
    if (low.includes('treino') || low.includes('exerc') || low.includes('muscul') || low.includes('sparring')) return 'Train';
    if (low.includes('lendo') || low.includes('livro') || low.includes('biblioteca')) return 'ReadBook';
    if (low.includes('estud') || low.includes('pesquis')) return 'Study';
    if (low.includes('convers') || low.includes('social') || low.includes('amig')) return 'Talk';
    if (low.includes('beb') || low.includes('café') || low.includes('refeit')) return 'Drink';
    if (low.includes('celul') || low.includes('mensag') || low.includes('loja') || low.includes('compras')) return 'UsePhone';
    if (behavior === 'jog') return 'Run';
    if (behavior === 'stroll') return 'Walk';
    return 'IdleRelaxed';
  }

  private syncNpcsInZone(force: boolean): void {
    if (!this.builtZone || this.viewMode !== 'explore') return;

    const maxAllowed = Math.max(4, Math.min(20, this.graphicsSettings.maxVisibleNpcs));
    const here = this.latestPlacements
      .filter(
        (p) =>
          p.zoneId === this.activeZoneId &&
          p.student.id !== this.protagonistStudent.id &&
          !isExcludedFromSchoolCampus(p.student),
      )
      .slice(0, maxAllowed);

    const rosterKey = here.map((p) => `${p.student.id}:${p.isSeated ? 1 : 0}:${p.behavior}`).join('|');
    if (!force && rosterKey === this.activeNpcRosterKey) {
      for (const npc of this.npcs) {
        const match = here.find((p) => p.student.id === npc.student.id);
        if (match) {
          npc.activity = match.activity;
          npc.animState = this.resolveNpcRoutineAnim(match.activity, match.behavior, npc.isSeated);
        }
      }
      return;
    }
    this.activeNpcRosterKey = rosterKey;

    for (const npc of this.npcs) {
      this.seatRegistry.releaseOccupant(npc.student.id);
      this.scene.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.npcs = [];

    const zone = this.builtZone;
    let standCursor = 0;

    for (let i = 0; i < here.length; i++) {
      const p = here[i];
      const rig = this.buildCampusRig(p.student);

      let pos: THREE.Vector3;
      let yaw = 0;
      let seated = false;
      let seatHeight: number | undefined;

      const claimedSeat = p.isSeated ? this.seatRegistry.claimFreeSeat(p.student.id) : null;
      if (claimedSeat) {
        // Anchor NPC root directly on `floorY` (NEVER cushion Y!) so thighs sit flush on chair and feet on floor
        pos = claimedSeat.seatRootPosition.clone();
        yaw = claimedSeat.orientation;
        seated = true;
        seatHeight = claimedSeat.seatHeight;
      } else if (standCursor < zone.standingSpots.length) {
        const st = zone.standingSpots[standCursor++];
        const groundY = this.worldPhysics.sampleGround(st.x, st.z, st.y).groundY;
        pos = new THREE.Vector3(st.x, groundY, st.z);
        yaw = st.yaw;
      } else {
        const a = (i / Math.max(1, here.length)) * Math.PI * 2;
        const rx = Math.min(9, (zone.bounds.maxX - zone.bounds.minX) * 0.22);
        const rz = Math.min(9, (zone.bounds.maxZ - zone.bounds.minZ) * 0.22);
        const cx = (zone.bounds.minX + zone.bounds.maxX) * 0.5;
        const cz = (zone.bounds.minZ + zone.bounds.maxZ) * 0.5;
        const gx = cx + Math.cos(a) * rx;
        const gz = cz + Math.sin(a) * rz;
        const gy = this.worldPhysics.sampleGround(gx, gz, 0).groundY;
        pos = new THREE.Vector3(gx, gy, gz);
        yaw = -a;
      }

      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);

      const initialAnim = this.resolveNpcRoutineAnim(p.activity, p.behavior, seated);

      this.npcs.push({
        student: p.student,
        activity: p.activity,
        behavior: p.behavior,
        rig,
        position: pos.clone(),
        basePosition: pos.clone(),
        yaw,
        isSeated: seated,
        seatHeight,
        wanderSeed: i * 1.9 + 0.7,
        waypointIdx: i % Math.max(1, zone.patrolWaypoints?.length || 1),
        clipTime: i * 0.65,
        animState: initialAnim,
        lodAcc: 0,
        stuckTimer: 0,
      });
    }
  }

  private applyLightingForTime(): void {
    const period: DayPeriod = getDayPeriod(this.totalMinutes);
    const zoneMeta = getNexusZone(this.activeZoneId);
    const isIndoor = this.viewMode === 'explore' && zoneMeta.isIndoor;
    const isForest = this.viewMode === 'explore' && this.activeZoneId === 'floresta_treinamento';
    const isBasement = this.viewMode === 'explore' && this.activeZoneId === 'subsolo_secreto';

    // Baseline Day (Tag Force vibrant natural daylight: Ambient 0.35, Hemi 0.45, Sun 1.0)
    let zenith = '#1f5eb0';
    let midSky = '#529ee0';
    let horizon = '#b4daf5';
    let groundSky = '#6485a1';
    let bgHex = '#6db4e8';
    let ambientHex = '#ffffff';
    let ambientInt = 0.35;
    let sunHex = '#fff5e4';
    let sunInt = 1.0;
    let rimHex = '#9bc4f7';
    let rimInt = 0.16;
    let hemiSky = '#cfeaff';
    let hemiGnd = '#4f664b';
    let hemiInt = 0.45;
    let lampInt = 0.0;
    let winEmissive = 0.12;
    let lanternInt = 0.0;
    let showStars = false;
    let moteColor = '#fff6d1';
    let moteOpacity = 0.32;
    this.sunOffset.set(28, 42, 22);

    if (period === 'manha') {
      zenith = '#2d5391';
      midSky = '#c48374';
      horizon = '#f2c295';
      groundSky = '#8a6f6c';
      bgHex = '#d9b08e';
      ambientHex = '#fff2e2';
      ambientInt = 0.32;
      sunHex = '#ffd49e';
      sunInt = 0.94;
      rimHex = '#b0c9f5';
      rimInt = 0.18;
      hemiSky = '#ffe0c2';
      hemiGnd = '#544e5c';
      hemiInt = 0.44;
      lampInt = 0.14;
      winEmissive = 0.22;
      moteColor = '#ffe4b3';
      moteOpacity = 0.36;
      this.sunOffset.set(38, 26, 16);
    } else if (period === 'entardecer') {
      zenith = '#1d2452';
      midSky = '#9c4c5d';
      horizon = '#e89460';
      groundSky = '#5d3b4a';
      bgHex = '#c2795c';
      ambientHex = '#ffd9c2';
      ambientInt = 0.30;
      sunHex = '#ff9c59';
      sunInt = 0.92;
      rimHex = '#9c84f5';
      rimInt = 0.22;
      hemiSky = '#ffae82';
      hemiGnd = '#45394f';
      hemiInt = 0.42;
      lampInt = 0.68;
      winEmissive = 0.55;
      moteColor = '#ffb978';
      moteOpacity = 0.44;
      this.sunOffset.set(-38, 20, 18);
    } else if (period === 'noite') {
      zenith = '#050914';
      midSky = '#0d1833';
      horizon = '#18294d';
      groundSky = '#0a101f';
      bgHex = isForest ? '#070e1c' : '#101d38';
      ambientHex = '#5d7ec2';
      ambientInt = isForest ? 0.12 : 0.16;
      sunHex = '#7ea8f5';
      sunInt = isForest ? 0.28 : 0.40;
      rimHex = '#5b82cf';
      rimInt = 0.18;
      hemiSky = isForest ? '#142545' : '#223d70';
      hemiGnd = '#0a1020';
      hemiInt = isForest ? 0.20 : 0.26;
      lampInt = 1.2;
      winEmissive = 0.86;
      lanternInt = isForest ? 1.35 : 0.45;
      showStars = true;
      moteColor = '#93e5ff';
      moteOpacity = 0.52;
      this.sunOffset.set(-22, 38, -18);
    }

    if (!isIndoor) {
      if (this.weather === 'nublado') {
        zenith = period === 'noite' ? '#090f1d' : '#53657a';
        midSky = period === 'noite' ? '#131d33' : '#76899e';
        horizon = period === 'noite' ? '#1e2c45' : '#9eb0c4';
        bgHex = horizon;
        sunInt *= 0.72;
        ambientInt *= 1.05;
      } else if (this.weather === 'chuva') {
        zenith = period === 'noite' ? '#060b14' : '#354659';
        midSky = period === 'noite' ? '#0f1829' : '#52657a';
        horizon = period === 'noite' ? '#162238' : '#6f849c';
        bgHex = horizon;
        sunInt *= 0.58;
        lampInt = Math.max(lampInt, 0.78);
      } else if (this.weather === 'tempestade') {
        zenith = '#0b111f';
        midSky = '#162134';
        horizon = '#223047';
        bgHex = '#192336';
        sunInt *= 0.46;
        lampInt = Math.max(lampInt, 1.05);
      } else if (this.weather === 'neblina') {
        zenith = period === 'noite' ? '#151f33' : '#8da0b5';
        midSky = period === 'noite' ? '#1d2940' : '#a9b9ca';
        horizon = period === 'noite' ? '#24324d' : '#becbd9';
        bgHex = horizon;
        sunInt *= 0.72;
      }
    }

    if (isBasement) {
      bgHex = '#080d16';
      ambientHex = '#9bb0d4';
      ambientInt = 0.22;
      hemiSky = '#2a3a5c';
      hemiGnd = '#101521';
      hemiInt = 0.28;
      sunHex = '#a8c2f0';
      sunInt = 0.30;
      rimInt = 0.16;
      lampInt = 0.85;
      lanternInt = 1.45;
      moteColor = '#a78bfa';
      moteOpacity = 0.46;
    } else if (isIndoor) {
      // Natural interior illumination: soft warm ceiling lamps + gentle window light, zero whiteout
      bgHex = '#101726';
      ambientHex = '#fff8ee';
      ambientInt = 0.34;
      hemiSky = '#fff2dd';
      hemiGnd = '#544c44';
      hemiInt = 0.36;
      sunHex = period === 'noite' ? '#9cb8eb' : '#fff2dc';
      sunInt = period === 'noite' ? 0.26 : 0.44;
      rimHex = '#b8d2f8';
      rimInt = 0.14;
      lampInt = period === 'noite' ? 0.86 : 0.62;
      winEmissive = period === 'noite' ? 0.72 : 0.16;
    }

    // Scale PMREM reflection brightness so night & dark interiors stay richly shaded
    const envTimeScale = isBasement
      ? 0.18
      : isIndoor
      ? 0.45
      : period === 'noite'
      ? 0.20
      : period === 'entardecer'
      ? 0.72
      : 1.0;
    this.graphicsPipeline.setEnvironmentTimeScale(envTimeScale);

    const skyKey = `${zenith}|${midSky}|${horizon}|${groundSky}|${showStars}`;
    if (skyKey !== this.lastSkyKey) {
      this.lastSkyKey = skyKey;
      paintSkyDomeCanvas(this.skyCanvas, zenith, midSky, horizon, groundSky, showStars);
      this.skyTexture.needsUpdate = true;
    }

    this.scene.background = new THREE.Color(bgHex);

    // Localized atmospheric fog ONLY in appropriate environments when fogEnabled is active
    // Never apply global white fog to the Island Overview, City, Academy Courtyard, or Classrooms/Dorms
    if (!this.graphicsSettings.fogEnabled) {
      this.scene.fog = null;
    } else if (isBasement) {
      this.scene.fog = new THREE.Fog('#080d16', 18, 76);
    } else if (isForest) {
      const forestFog = period === 'noite' ? '#081220' : period === 'entardecer' ? '#4a383a' : '#2f4b3e';
      this.scene.fog = new THREE.Fog(forestFog, 26, 128);
    } else if (!isIndoor && this.weather === 'neblina') {
      const mistFog = period === 'noite' ? '#1c283d' : '#9eb0c4';
      this.scene.fog = new THREE.Fog(mistFog, 36, 160);
    } else if (!isIndoor && this.weather === 'tempestade') {
      this.scene.fog = new THREE.Fog('#192336', 44, 185);
    } else {
      this.scene.fog = null;
    }

    this.baseSunIntensity = sunInt;
    this.ambientLight.color.set(ambientHex);
    this.ambientLight.intensity = ambientInt;
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt + this.lightningFlash * 1.4;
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
    for (const m of bulbs) {
      m.emissiveIntensity = lampInt > 0.05 ? Math.min(1.22, 0.35 + lampInt * 0.72) : 0.14;
    }
    const wins = this.builtZone?.windowGlowMats || this.islandOverviewGroup?.windowGlowMats || [];
    for (const w of wins) w.emissiveIntensity = winEmissive;

    const showRain = !isIndoor && (this.weather === 'chuva' || this.weather === 'tempestade');
    this.rainMesh.visible = showRain;

    this.distantHorizon3D.update(
      this.elapsed,
      period,
      this.weather,
      this.viewMode === 'island_map' ? 'island_map' : this.activeZoneId,
      this.camera.position.x,
      this.viewMode === 'island_map' ? 0 : this.playerPos.y,
      this.camera.position.z,
    );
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
    return this.worldPhysics.collidesAt(x, y, z, 0.42, ignoreNpcs);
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
    if (this.manualEmoteTimer > 0) {
      this.manualEmoteTimer = Math.max(0, this.manualEmoteTimer - dt);
      if (this.manualEmoteTimer <= 0) this.manualEmoteState = null;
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
      if (this.keys['q']) this.cameraSystem.orbitDrag(-150 * dt, 0);
    } else {
      ix = 0;
      iz = 0;
      sprint = false;
    }

    const mag = Math.hypot(ix, iz);
    const hasMoveInput = mag > 0.14;
    const prevY = this.playerPos.y;

    // Feed current NPC capsules into NexusWorldPhysics for smooth anti-clipping collision
    const npcCapsules: PhysicsCapsule[] = [];
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      npcCapsules.push({
        id: n.student.id,
        x: n.position.x,
        y: n.position.y,
        z: n.position.z,
        radius: 0.34,
        height: n.rig.height,
      });
    }
    this.worldPhysics.setDynamicCapsules(npcCapsules);

    // 1) Interactive Object Alignment & Animation Sequence (Chairs, Beds, Desks, Computers, Benches, Fridges, Doors, Stairs, Sports, Vending)
    let overrideAnim: ExplorationAnimState | null = null;
    let overrideTime = 0;
    let overrideSeatHeight: number | undefined;
    let airHeight = 0;
    let stairDir: 'up' | 'down' | 'none' = 'none';

    if (this.interactionController.active) {
      const yawRef = { value: this.playerYaw };
      const res = this.interactionController.update(
        dt,
        this.playerPos,
        yawRef,
        hasMoveInput,
        (obj) => {
          this.onObjectConsequence?.(obj);
        },
      );
      this.playerYaw = yawRef.value;
      overrideAnim = res.animState;
      overrideTime = res.animTime;
      overrideSeatHeight = res.seatHeight;
      this.playerMoveSpeed = 0;
      this.isRunningInput = false;
      this.playerGrounded = true;
      this.playerVelY = 0;
    } else {
      let desiredDeltaX = 0;
      let desiredDeltaZ = 0;
      if (mag > 0.08) {
        this.isRunningInput = sprint;
        const nx = ix / Math.max(1, mag);
        const nz = iz / Math.max(1, mag);

        const basisYaw = this.cameraSystem.getMovementBasisYaw();
        const fwdX = -Math.sin(basisYaw);
        const fwdZ = -Math.cos(basisYaw);
        const rightX = Math.cos(basisYaw);
        const rightZ = -Math.sin(basisYaw);

        const worldX = nx * rightX + -nz * fwdX;
        const worldZ = nx * rightZ + -nz * fwdZ;

        const targetSpeed = sprint ? 8.8 : 4.6;
        this.playerMoveSpeed = THREE.MathUtils.damp(this.playerMoveSpeed, targetSpeed, 12, dt);

        desiredDeltaX = worldX * this.playerMoveSpeed * dt;
        desiredDeltaZ = worldZ * this.playerMoveSpeed * dt;

        const desiredYaw = Math.atan2(worldX, worldZ);
        const deltaYaw = normalizeAngleDelta(desiredYaw - this.playerYaw);
        this.lastTurnRate = deltaYaw;
        this.playerYaw += deltaYaw * Math.min(1, dt * 13);

        if (sprint && this.playerGrounded) {
          this.dustCooldown += dt;
          if (this.dustCooldown > 0.16) {
            this.dustCooldown = 0;
            this.spawnDustPuff(this.playerPos.x, this.playerPos.y, this.playerPos.z);
          }
        }
      } else {
        this.isRunningInput = false;
        this.lastTurnRate = 0;
        this.playerMoveSpeed = THREE.MathUtils.damp(this.playerMoveSpeed, 0, 18, dt);
        if (this.playerMoveSpeed < 0.08) this.playerMoveSpeed = 0;
      }

      // Resolve movement, wall sliding, capsule depenetration, gravity, and smooth stair climbing
      const phys = this.worldPhysics.stepCharacter({
        currentPos: this.playerPos,
        desiredDeltaX,
        desiredDeltaZ,
        velY: this.playerVelY,
        grounded: this.playerGrounded,
        dt,
        radius: 0.42,
        selfId: 'player',
      });
      this.playerPos.copy(phys.position);
      this.playerVelY = phys.velY;
      this.playerGrounded = phys.grounded;
      airHeight = phys.airHeight;
      stairDir = phys.stairDirection;
    }

    const dyRate = (this.playerPos.y - prevY) / Math.max(0.001, dt);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerLantern.position.set(this.playerPos.x, this.playerPos.y + 2.2, this.playerPos.z);

    // Keep shadow frustum anchored near player for razor-sharp shadows
    this.sunLight.position.set(this.playerPos.x + 28, this.playerPos.y + 44, this.playerPos.z + 20);
    this.sunLight.target.position.copy(this.playerPos);

    // Subtle natural head-look toward nearest NPC within 5m or turn direction
    let headLookYaw = THREE.MathUtils.clamp(this.lastTurnRate * 0.45, -0.45, 0.45);
    if (this.playerMoveSpeed < 0.5 && !overrideAnim) {
      let bestNpcDist = 5.2;
      for (const npc of this.npcs) {
        const d = npc.position.distanceTo(this.playerPos);
        if (d < bestNpcDist) {
          bestNpcDist = d;
          const toNpc = Math.atan2(npc.position.x - this.playerPos.x, npc.position.z - this.playerPos.z);
          const rel = normalizeAngleDelta(toNpc - this.playerYaw);
          if (Math.abs(rel) < 1.15) headLookYaw = THREE.MathUtils.clamp(rel * 0.65, -0.52, 0.52);
        }
      }
    }

    // Select ExplorationAnimState (100% separate from VS combat!)
    let nextState: ExplorationAnimState = 'IdleRelaxed';
    if (overrideAnim) {
      nextState = overrideAnim;
      this.playerClipTime = overrideTime;
    } else if (this.dialogueFreeze) {
      nextState = 'Talk';
      this.playerClipTime += dt;
    } else if (this.manualEmoteState && this.manualEmoteTimer > 0) {
      nextState = this.manualEmoteState;
      this.playerClipTime += dt;
    } else if (
      this.playerMoveSpeed > 0.3 &&
      this.playerGrounded &&
      (stairDir !== 'none' || Math.abs(dyRate) > 0.45)
    ) {
      nextState = (stairDir === 'up' || dyRate > 0) ? 'ClimbStairs' : 'DescendStairs';
      this.playerClipTime += dt;
    } else if (this.playerMoveSpeed > 7.4) {
      nextState = 'Sprint';
      this.playerClipTime += dt * 1.18;
    } else if (this.playerMoveSpeed > 5.0) {
      nextState = 'Run';
      this.playerClipTime += dt * 1.1;
    } else if (this.playerMoveSpeed > 0.3) {
      nextState = 'Walk';
      this.playerClipTime += dt;
    } else if (Math.abs(this.lastTurnRate) > 0.4) {
      nextState = this.lastTurnRate > 0 ? 'TurnLeft' : 'TurnRight';
      this.playerClipTime += dt;
    } else {
      nextState = 'IdleRelaxed';
      this.playerClipTime += dt;
    }

    this.playerAnimState = nextState;

    applyExplorationPose(this.playerRig, {
      state: nextState,
      stateTime: this.playerClipTime,
      headLookYaw,
      moveSpeedRatio: Math.min(1, this.playerMoveSpeed / 4.6),
      verticalOffset: airHeight > 0.02 ? Math.min(0.25, airHeight * 0.12) : 0,
      seatHeight: overrideSeatHeight,
      carryingPet: Boolean(this.builtZone?.kaijuCompanion?.isBeingCarried()),
      dt,
    });
  }

  private updateNpcs(dt: number): void {
    if (!this.builtZone) return;
    const waypoints = this.builtZone.patrolWaypoints || [];
    const maxRenderDist = Math.max(42, this.graphicsSettings.viewDistance * 0.65);

    for (let idx = 0; idx < this.npcs.length; idx++) {
      const npc = this.npcs[idx];
      const distPlayer = npc.position.distanceTo(this.playerPos);

      // Distance-based LOD & simulation throttling for Android performance
      if (distPlayer > maxRenderDist) {
        npc.rig.root.visible = false;
        continue;
      }
      npc.rig.root.visible = true;

      const isMidDist = distPlayer > 24;
      npc.lodAcc += dt;
      if (isMidDist && npc.lodAcc < 0.065) {
        continue;
      }
      const stepDt = isMidDist ? npc.lodAcc : dt;
      npc.lodAcc = 0;
      npc.clipTime += stepDt;

      if (npc.isSeated) {
        npc.rig.root.position.set(npc.position.x, npc.position.y, npc.position.z);
        npc.rig.root.rotation.y = npc.yaw;
        const seatedAnim: ExplorationAnimState =
          npc.animState === 'Study' || npc.animState === 'Eat' || npc.animState === 'UseComputer'
            ? npc.animState
            : 'Sitting';
        applyExplorationPose(npc.rig, {
          state: seatedAnim,
          stateTime: npc.clipTime + npc.wanderSeed,
          seatHeight: npc.seatHeight,
          dt: stepDt,
        });
        continue;
      }

      let currentAnim: ExplorationAnimState = npc.animState;

      if ((npc.behavior === 'jog' || npc.behavior === 'stroll') && waypoints.length >= 2) {
        const target = waypoints[npc.waypointIdx % waypoints.length];
        _v1.subVectors(target, npc.position);
        _v1.y = 0;
        const dist = _v1.length();

        if (dist < 1.65) {
          npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
          npc.stuckTimer = 0;
        } else if (distPlayer > 1.9) {
          const spd = npc.behavior === 'jog' ? 3.8 : 1.65;
          _v1.normalize();

          // NPC-to-NPC separation steering so characters never overlap/clip through each other
          _v2.set(0, 0, 0);
          for (let j = 0; j < this.npcs.length; j++) {
            if (j === idx) continue;
            const other = this.npcs[j];
            if (Math.abs(other.position.y - npc.position.y) > 1.2) continue;
            const sx = npc.position.x - other.position.x;
            const sz = npc.position.z - other.position.z;
            const dSq = sx * sx + sz * sz;
            if (dSq > 0.001 && dSq < 1.35 * 1.35) {
              const inv = (1.35 - Math.sqrt(dSq)) / Math.sqrt(dSq);
              _v2.x += sx * inv * 0.85;
              _v2.z += sz * inv * 0.85;
            }
          }
          _v1.x += _v2.x;
          _v1.z += _v2.z;
          const steerLen = Math.hypot(_v1.x, _v1.z);
          if (steerLen > 0.001) {
            _v1.x /= steerLen;
            _v1.z /= steerLen;
          }

          // Try forward, then +/- 45 deg obstacle detour before advancing waypoint
          let moved = false;
          const angles = [0, 0.72, -0.72];
          for (const aOff of angles) {
            const cosA = Math.cos(aOff);
            const sinA = Math.sin(aOff);
            const dx = _v1.x * cosA - _v1.z * sinA;
            const dz = _v1.x * sinA + _v1.z * cosA;
            const nx = npc.position.x + dx * spd * stepDt;
            const nz = npc.position.z + dz * spd * stepDt;
            if (!this.worldPhysics.collidesAt(nx, npc.position.y, nz, 0.36, true, npc.student.id)) {
              const prevNpcY = npc.position.y;
              const sampled = this.worldPhysics.sampleGround(nx, nz, npc.position.y);
              npc.position.x = nx;
              npc.position.z = nz;
              npc.position.y = THREE.MathUtils.damp(npc.position.y, sampled.groundY, 18, stepDt);
              const npcDy = (npc.position.y - prevNpcY) / Math.max(0.001, stepDt);
              if (sampled.onStairs && Math.abs(npcDy) > 0.25) {
                currentAnim = npcDy > 0 ? 'ClimbStairs' : 'DescendStairs';
              } else {
                currentAnim = npc.behavior === 'jog' ? 'Run' : 'Walk';
              }
              const desiredYaw = Math.atan2(dx, dz);
              npc.yaw += normalizeAngleDelta(desiredYaw - npc.yaw) * Math.min(1, stepDt * 8);
              npc.stuckTimer = 0;
              moved = true;
              break;
            }
          }
          if (!moved) {
            npc.stuckTimer += stepDt;
            currentAnim = 'IdleRelaxed';
            if (npc.stuckTimer > 0.9) {
              npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
              npc.stuckTimer = 0;
            }
          }
        } else {
          // Player is very close: politely pause and greet/face player
          currentAnim = distPlayer < 2.2 ? 'Greet' : 'IdleRelaxed';
          const desiredYaw = Math.atan2(
            this.playerPos.x - npc.position.x,
            this.playerPos.z - npc.position.z,
          );
          npc.yaw += normalizeAngleDelta(desiredYaw - npc.yaw) * Math.min(1, stepDt * 6);
        }
      } else {
        if (distPlayer < 4.5) {
          const desiredYaw = Math.atan2(
            this.playerPos.x - npc.position.x,
            this.playerPos.z - npc.position.z,
          );
          npc.yaw += normalizeAngleDelta(desiredYaw - npc.yaw) * Math.min(1, stepDt * 6);
          if (distPlayer < 2.4 && currentAnim === 'IdleRelaxed') {
            currentAnim = 'Talk';
          }
        }
      }

      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.yaw;

      const lookYaw =
        distPlayer < 6
          ? THREE.MathUtils.clamp(
              normalizeAngleDelta(
                Math.atan2(this.playerPos.x - npc.position.x, this.playerPos.z - npc.position.z) - npc.yaw,
              ) * 0.55,
              -0.5,
              0.5,
            )
          : 0;

      applyExplorationPose(npc.rig, {
        state: currentAnim,
        stateTime: npc.clipTime + npc.wanderSeed,
        headLookYaw: lookYaw,
        dt: stepDt,
      });
    }
  }

  private updateCamera(dt: number): void {
    const zoneMeta = getNexusZone(this.activeZoneId);

    // Subtle dynamic sprint FOV widening for kinetic feel
    const targetFov =
      this.viewMode === 'explore' && this.isRunningInput && this.playerMoveSpeed > 5.5 ? 53.0 : 48.0;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const spec =
      this.viewMode === 'explore' && this.builtZone
        ? {
            bounds: this.builtZone.bounds,
            cameraClamp: this.builtZone.cameraClamp,
            colliders: this.builtZone.colliders,
            isIndoor: zoneMeta.isIndoor,
          }
        : null;

    this.cameraSystem.update(this.camera, dt, this.playerPos, spec);

    this.skyDome.position.copy(this.camera.position);
    this.distantHorizon3D.update(
      this.elapsed,
      getDayPeriod(this.totalMinutes),
      this.weather,
      this.viewMode === 'island_map' ? 'island_map' : this.activeZoneId,
      this.camera.position.x,
      this.viewMode === 'island_map' ? 0 : this.playerPos.y,
      this.camera.position.z,
    );

    // Keep directional sun shadow frustum centered around the active player or island center
    if (this.viewMode === 'explore') {
      this.sunLight.target.position.copy(this.playerPos);
      this.sunLight.position.copy(this.playerPos).add(this.sunOffset);
    } else {
      this.sunLight.target.position.set(0, 0, 0);
      this.sunLight.position.copy(this.sunOffset);
    }
    this.sunLight.target.updateMatrixWorld();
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
        this.sunLight.intensity = this.baseSunIntensity + this.lightningFlash * 1.4;
      } else if (Math.random() < dt * 0.14) {
        this.lightningFlash = 1.0;
      }
    } else if (this.lightningFlash > 0) {
      this.lightningFlash = 0;
      this.sunLight.intensity = this.baseSunIntensity;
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

      // Interactive 3D World Objects (Chairs, Benches, Beds, Desks, Computers, Fridges, Vending, Stairs)
      for (const obj of this.zoneInteractables) {
        // Avoid duplicating portals/hotspots that already sit at the exact same spot
        if (obj.kind === 'door') continue;
        // Skip seats currently occupied by another NPC (never sit on top of another student!)
        if (obj.seatId) {
          const seat = this.seatRegistry.getSeatById(obj.seatId);
          if (seat && seat.occupied && seat.occupantId !== 'player') continue;
        }
        const dist = obj.position.distanceTo(this.playerPos);
        if (dist <= obj.interactDistance && dist < nearestDist) {
          nearestDist = dist;
          const isSittingHere =
            this.interactionController.active?.object.id === obj.id &&
            this.interactionController.active.phase === 'performing';
          nearest = {
            kind: 'object',
            id: obj.id,
            label: isSittingHere ? 'Levantar' : obj.label,
            sublabel: isSittingHere ? 'Sair da posição sentada' : obj.sublabel,
            interactable: obj,
          };
        }
        if (dist < 7.5 && (obj.kind === 'fridge' || obj.kind === 'computer' || obj.kind === 'vending_machine' || obj.kind === 'stairs')) {
          _proj.set(obj.position.x, obj.position.y + 1.65, obj.position.z).project(this.camera);
          if (_proj.z >= -1 && _proj.z <= 1 && _proj.x >= -0.95 && _proj.x <= 0.95 && _proj.y >= -0.95 && _proj.y <= 0.95) {
            entityTags.push({
              id: obj.id,
              label: obj.label,
              sublabel: obj.sublabel,
              kind: 'object',
              x: (_proj.x + 1) * 0.5,
              y: (1 - _proj.y) * 0.5,
              visible: true,
              isNearest: false,
              accentHex: obj.accentHex,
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
      cameraMode: this.cameraSystem.mode,
      zoneId: this.activeZoneId,
      floorLabel,
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      playerAnimState: this.playerAnimState,
      isPlayerInteracting: this.interactionController.active !== null,
      isCarryingKaiju: Boolean(this.builtZone?.kaijuCompanion?.isBeingCarried()),
      kaijuStateLabel: this.builtZone?.kaijuCompanion?.getStateLabelPt(),
      currentFps: this.fpsMonitor.currentFps,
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

    const minFrameMs =
      this.maxFps === 30 ? 31 : this.maxFps === 60 ? 15.2 : this.maxFps === 90 ? 10.2 : 0;
    if (minFrameMs > 0 && now - this.lastRenderNow < minFrameMs) {
      this.frameId = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    this.lastRenderNow = now;

    const rawDt = (now - this.lastNow) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.lastNow = now;
    this.elapsed += dt;
    this.fpsMonitor.pushFrameDelta(rawDt);

    // Optional automatic graphics preset tuning
    const autoPreset = this.fpsMonitor.evaluateAutoAdjust(now, this.graphicsSettings, this.isSoftwareGl);
    if (autoPreset && autoPreset !== this.graphicsSettings.preset) {
      const next = getPresetSettings(autoPreset);
      next.autoAdjust = true;
      this.applyGraphicsSettings(next);
      this.onAutoGraphicsPreset?.(next);
    }

    const period = getDayPeriod(this.totalMinutes);
    if (this.viewMode === 'explore') {
      this.updatePlayer(dt);
      this.updateNpcs(dt);
      this.updateDust(dt);
      this.wildlifeSystem.update(this.elapsed, dt, period, this.weather, this.playerPos);
      if (this.builtZone?.kaijuCompanion) {
        const kaiju = this.builtZone.kaijuCompanion;
        kaiju.update(this.elapsed, dt, this.playerPos, this.playerYaw);
        const kHs = this.builtZone.hotspots.find((h) => h.action === 'kaiju_interact');
        if (kHs) {
          kHs.position.set(kaiju.position.x, kaiju.position.y, kaiju.position.z);
          kHs.sublabel = kaiju.isBeingCarried()
            ? 'No seu colo · Interagir ou colocar no chão'
            : kaiju.getStateLabelPt();
        }
      }
      const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];
      this.builtZone?.updateDynamic?.(
        this.elapsed,
        dt,
        period,
        this.playerPos,
        presetCfg.particleFactor * this.graphicsSettings.vegetationDensity,
        presetCfg.forestSectorRadius,
      );
    } else {
      this.islandOverviewGroup?.updateDynamic?.(this.elapsed, dt, period);
    }

    this.updateAtmosphereParticles(dt);
    this.updateCamera(dt);

    // Update Nexus Graphics 2.0 shared uniforms (wind sway, animated water, sun direction, sky tint)
    const windStrength =
      this.weather === 'tempestade'
        ? 2.2
        : this.weather === 'chuva'
        ? 1.5
        : this.weather === 'nublado'
        ? 1.15
        : 0.85;
    _sunDir.copy(this.sunLight.position).sub(this.sunLight.target.position).normalize();
    _skyCol.copy(this.hemiLight.color);
    this.graphicsPipeline.updateFrameUniforms(this.elapsed, windStrength, _sunDir, _skyCol);
    this.graphicsPipeline.render();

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
    this.assetLibrary.dispose();
    this.graphicsPipeline.dispose();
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
    this.distantHorizon3D.dispose();
    this.wildlifeSystem.dispose();
    this.contactShadowTex.dispose();
    this.renderer.dispose();
  }
}
