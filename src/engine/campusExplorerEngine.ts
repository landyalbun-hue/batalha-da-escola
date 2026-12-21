import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { StudentRecord } from '../types/game';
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
  ChibiActor,
  ChibiDirection8,
  resolveChibiDirection8,
} from './campus/chibiSpriteSystem';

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
  chibi: ChibiActor;
  position: THREE.Vector3;
  basePosition: THREE.Vector3;
  yaw: number;
  dir8: ChibiDirection8;
  isSeated: boolean;
  wanderSeed: number;
  waypointIdx: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

// Fixed Yu-Gi-Oh! GX Tag Force isometric camera constants (45° azimuth, 40° elevation)
const ISO_AZIMUTH = Math.PI * 0.25;
const ISO_PITCH = (40 * Math.PI) / 180;
const ISO_DIST = 48;
const ISO_OFFSET_X = Math.cos(ISO_PITCH) * Math.sin(ISO_AZIMUTH) * ISO_DIST;
const ISO_OFFSET_Y = Math.sin(ISO_PITCH) * ISO_DIST;
const ISO_OFFSET_Z = Math.cos(ISO_PITCH) * Math.cos(ISO_AZIMUTH) * ISO_DIST;

// Isometric screen-space basis vectors on the XZ ground plane
// Camera sits at (+X, +Y, +Z) looking toward (-X, -Y, -Z):
// Screen Right = (+cos 45, 0, -sin 45)
// Screen Up (forward into screen) = (-sin 45, 0, -cos 45)
const ISO_RIGHT_X = Math.cos(ISO_AZIMUTH);
const ISO_RIGHT_Z = -Math.sin(ISO_AZIMUTH);
const ISO_FWD_X = -Math.sin(ISO_AZIMUTH);
const ISO_FWD_Z = -Math.cos(ISO_AZIMUTH);

// Reusable math objects (zero per-frame GC pressure)
const _v1 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _rainDummy = new THREE.Object3D();
const _tempBox = new THREE.Box3();
const _tempSize = new THREE.Vector3();

function getDefaultOrthoHalfHeight(zoneId: NexusZoneId): number {
  switch (zoneId) {
    case 'dormitorio_alfa':
    case 'dormitorio_omega':
    case 'enfermaria':
    case 'diretoria':
    case 'laboratorio_poderes':
    case 'subsolo_secreto':
      return 6.2;
    case 'biblioteca':
    case 'refeitorio':
    case 'academia_musculacao':
    case 'edificio_academico':
      return 7.6;
    case 'floresta_treinamento':
    case 'cidade_nexus':
    case 'coliseu_nexus':
    case 'complexo_esportivo':
      return 9.6;
    default:
      return 8.4;
  }
}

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

export class CampusExplorerEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private isoCamera: THREE.OrthographicCamera;
  private overviewCamera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerLantern: THREE.PointLight;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private ambientAudio = new CampusAmbientAudio();

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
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

  // Playable 2.5D chibi protagonist
  private protagonistStudent: StudentRecord;
  private playerChibi: ChibiActor | null = null;
  private playerPos = new THREE.Vector3();
  private playerVelY = 0;
  private playerGrounded = true;
  private playerYaw = Math.PI;
  private playerDir8: ChibiDirection8 = 'S';
  private playerMoveSpeed = 0;
  private isRunningInput = false;
  private interactAnimTimer = 0;

  // Footstep dust puffs (lightweight pool)
  private dustPool: DustPuff[] = [];
  private dustGeo: THREE.CircleGeometry;
  private dustMat: THREE.MeshBasicMaterial;

  // NPCs in active zone
  private npcs: ActiveNpcActor[] = [];
  private activeNpcRosterKey = '';
  private latestPlacements: ExpandedStudentPlacement[] = [];

  // Weather & Graphics state
  private weather: WeatherCondition = 'limpo';
  private graphicsPreset: CampusGraphicsPreset = 'alto';
  private rainMesh: THREE.InstancedMesh;
  private rainSeeds: { x: number; y: number; z: number; sp: number }[] = [];
  private lightningFlash = 0;

  // Camera & Input State
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, z: 0, sprint: false };
  private orthoHalfHeight = 8.4;
  private smoothedCamFocus = new THREE.Vector3();
  private camInitialized = false;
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
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#78c0f0');
    this.scene.fog = new THREE.Fog('#93c5fd', 60, 230);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // Orthographic 2.5D Isometric Camera (Tag Force PSP style!)
    this.isoCamera = new THREE.OrthographicCamera(
      -this.orthoHalfHeight * aspect,
      this.orthoHalfHeight * aspect,
      this.orthoHalfHeight,
      -this.orthoHalfHeight,
      -80,
      260,
    );
    this.isoCamera.position.set(ISO_OFFSET_X, ISO_OFFSET_Y, ISO_OFFSET_Z);
    this.isoCamera.lookAt(0, 0, 0);

    // Perspective camera used only for the optional 3D aerial island overview
    this.overviewCamera = new THREE.PerspectiveCamera(44, aspect, 0.5, 280);
    this.overviewCamera.position.set(0, 23.5, 34);

    // Crisp stylized anime-campus hemisphere + sun lights
    this.hemiLight = new THREE.HemisphereLight('#e0f4ff', '#6b8563', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff8e6', 1.72);
    this.sunLight.position.set(28, 44, 22);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Subtle visibility glow around player during night forest / secret basement
    this.playerLantern = new THREE.PointLight('#ffe8b8', 0, 18, 1.5);
    this.scene.add(this.playerLantern);

    // Lightweight running dust puffs
    this.dustGeo = new THREE.CircleGeometry(0.22, 8);
    this.dustGeo.rotateX(-Math.PI / 2);
    this.dustMat = new THREE.MeshBasicMaterial({
      color: '#f1f5f9',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    // Weather Rain InstancedMesh (single draw call!)
    const rainCount = 280;
    const rainGeo = new THREE.BoxGeometry(0.035, 0.95, 0.035);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainSeeds.push({
        x: ((i * 37) % 40) - 20,
        y: (i * 19) % 24,
        z: ((i * 53) % 40) - 20,
        sp: 22 + (i % 6) * 3.5,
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
    this.boundPointerDown = (e) => {
      this.dragging = true;
      this.pointerDragDist = 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    this.boundPointerMove = (e) => {
      if (!this.dragging) return;
      const rawDx = e.clientX - this.lastPointerX;
      const rawDy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerDragDist += Math.hypot(rawDx, rawDy);
      const dx = this.isLandscapeForced ? rawDy : rawDx;

      // In isometric 2.5D mode, camera angle stays FIXED (Tag Force style!) — only allow overview orbit
      if (this.viewMode === 'island_map') {
        this.islandYaw -= dx * 0.0055;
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
      this.adjustCameraDistance(e.deltaY > 0 ? 0.65 : -0.65);
    };
    this.boundResize = () => this.resize();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: true });

    // Start in Pátio Central 2.5D Isometric Exploration
    this.loadSceneForState('explore', 'patio_central');

    this.lastNow = performance.now();
    this.lastRenderNow = this.lastNow;
    this.loop(this.lastNow);
  }

  private getActiveCamera(): THREE.Camera {
    return this.viewMode === 'island_map' ? this.overviewCamera : this.isoCamera;
  }

  private updateIsoProjection(): void {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    const aspect = w / h;
    this.isoCamera.left = -this.orthoHalfHeight * aspect;
    this.isoCamera.right = this.orthoHalfHeight * aspect;
    this.isoCamera.top = this.orthoHalfHeight;
    this.isoCamera.bottom = -this.orthoHalfHeight;
    this.isoCamera.updateProjectionMatrix();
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
    this.playerDir8 = resolveChibiDirection8(
      Math.sin(snap.yaw),
      Math.cos(snap.yaw),
      ISO_RIGHT_X,
      ISO_RIGHT_Z,
      ISO_FWD_X,
      ISO_FWD_Z,
      'S',
    );
    this.camInitialized = false;
  }

  public triggerJump(): void {
    if (this.viewMode !== 'explore' || this.dialogueFreeze) return;
    if (this.playerGrounded) {
      this.playerVelY = 6.8;
      this.playerGrounded = false;
    }
  }

  public triggerInteractAnimation(): void {
    this.interactAnimTimer = 0.35;
  }

  public adjustCameraDistance(delta: number): void {
    this.orthoHalfHeight = THREE.MathUtils.clamp(this.orthoHalfHeight + delta, 4.8, 13.5);
    this.updateIsoProjection();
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
    this.overviewCamera.far = cfg.viewDistance + 60;
    this.overviewCamera.updateProjectionMatrix();
    this.applyLightingForTime();
  }

  public setProtagonist(student: StudentRecord): void {
    if (this.protagonistStudent.id === student.id && this.protagonistStudent.name === student.name) return;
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
    this.overviewCamera.aspect = w / h;
    this.overviewCamera.updateProjectionMatrix();
    this.updateIsoProjection();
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
    if (this.playerChibi) {
      this.scene.remove(this.playerChibi.root);
      this.playerChibi.dispose();
      this.playerChibi = null;
    }
    for (const npc of this.npcs) {
      this.scene.remove(npc.chibi.root);
      npc.chibi.dispose();
    }
    this.npcs = [];
    this.activeNpcRosterKey = '';
  }

  /**
   * Automatic Yu-Gi-Oh! GX Tag Force indoor isometric cutaway:
   * Since the isometric camera looks from (+X, +Y, +Z) toward (-X, -Y, -Z),
   * ceilings and front-facing (+Z and +X) perimeter walls are automatically hidden
   * so interior rooms become crisp, unobstructed 2.5D dioramas while keeping back walls,
   * chalkboards, posters, shelves, and windows 100% visible!
   */
  private applyIndoorIsometricCutaway(zone: BuiltCampusZone, isIndoor: boolean): void {
    if (!isIndoor) return;
    zone.group.updateMatrixWorld(true);
    const b = zone.bounds;

    zone.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData?.keepVisibleInIso) return;
      _tempBox.setFromObject(obj);
      if (_tempBox.isEmpty()) return;
      _tempBox.getSize(_tempSize);

      // 1. Hide ceiling slabs (wide thin horizontal planes well above character heads)
      const isCeiling =
        _tempBox.min.y >= 3.4 &&
        _tempSize.y <= 1.6 &&
        (_tempSize.x >= 5.5 || _tempSize.z >= 5.5);
      if (isCeiling) {
        obj.visible = false;
        return;
      }

      // 2. Hide South (+Z) perimeter wall blocking camera sightline
      const isSouthWall =
        _tempBox.min.z >= b.maxZ - 1.2 &&
        _tempSize.y >= 2.2 &&
        _tempSize.z <= 2.4 &&
        _tempSize.x >= 4.0;
      if (isSouthWall) {
        obj.visible = false;
        return;
      }

      // 3. Hide East (+X) perimeter wall blocking camera sightline
      const isEastWall =
        _tempBox.min.x >= b.maxX - 1.2 &&
        _tempSize.y >= 2.2 &&
        _tempSize.x <= 2.4 &&
        _tempSize.z >= 4.0;
      if (isEastWall) {
        obj.visible = false;
      }
    });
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
      this.ambientAudio.startOrUpdate('campus_breeze', this.weather);
    } else {
      const built = buildNexusZone(zoneId);
      this.builtZone = built;
      const zoneMeta = getNexusZone(zoneId);
      this.applyIndoorIsometricCutaway(built, zoneMeta.isIndoor);
      this.scene.add(built.group);

      this.orthoHalfHeight = getDefaultOrthoHalfHeight(zoneId);
      this.updateIsoProjection();

      this.playerPos.copy(built.spawnPos);
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerYaw = built.spawnYaw;
      this.playerDir8 = 'S';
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

  private spawnProtagonist(): void {
    if (this.playerChibi) {
      this.scene.remove(this.playerChibi.root);
      this.playerChibi.dispose();
      this.playerChibi = null;
    }
    const actor = new ChibiActor(this.protagonistStudent, true);
    actor.root.position.copy(this.playerPos);
    actor.faceIsometricCamera(this.isoCamera);
    this.scene.add(actor.root);
    this.playerChibi = actor;
  }

  private syncNpcsInZone(force: boolean): void {
    if (!this.builtZone || this.viewMode !== 'explore') return;

    const maxAllowed = GRAPHICS_PRESET_CONFIG[this.graphicsPreset].maxNpcs;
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
      this.scene.remove(npc.chibi.root);
      npc.chibi.dispose();
    }
    this.npcs = [];

    const zone = this.builtZone;
    let seatCursor = 0;
    let standCursor = 0;

    for (let i = 0; i < here.length; i++) {
      const p = here[i];
      const chibi = new ChibiActor(p.student, false);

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

      const dir8 = resolveChibiDirection8(
        Math.sin(yaw),
        Math.cos(yaw),
        ISO_RIGHT_X,
        ISO_RIGHT_Z,
        ISO_FWD_X,
        ISO_FWD_Z,
        'S',
      );
      chibi.root.position.copy(pos);
      chibi.faceIsometricCamera(this.isoCamera);
      this.scene.add(chibi.root);

      this.npcs.push({
        student: p.student,
        activity: p.activity,
        behavior: p.behavior,
        chibi,
        position: pos.clone(),
        basePosition: pos.clone(),
        yaw,
        dir8,
        isSeated: seated,
        wanderSeed: i * 1.9 + 0.7,
        waypointIdx: i % Math.max(1, zone.patrolWaypoints?.length || 1),
      });
    }
  }

  private applyLightingForTime(): void {
    const period: DayPeriod = getDayPeriod(this.totalMinutes);
    const zoneMeta = getNexusZone(this.activeZoneId);
    const isIndoor = this.viewMode === 'explore' && zoneMeta.isIndoor;
    const isForest = this.viewMode === 'explore' && this.activeZoneId === 'floresta_treinamento';
    const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];

    let skyHex = '#7cc6f7';
    let fogHex = '#a6d8fa';
    let sunHex = '#fff6e0';
    let sunInt = 1.72;
    let hemiSky = '#e2f4ff';
    let hemiGnd = '#67845e';
    let hemiInt = 1.04;
    let lampInt = 0.0;
    let winEmissive = 0.28;
    let lanternInt = 0.0;

    if (period === 'manha') {
      skyHex = '#f7b284';
      fogHex = '#f8c6a0';
      sunHex = '#ffd6a6';
      sunInt = 1.48;
      hemiSky = '#ffe6cc';
      hemiGnd = '#635c6b';
      hemiInt = 0.94;
      lampInt = 0.45;
      winEmissive = 0.38;
    } else if (period === 'entardecer') {
      skyHex = '#e3835a';
      fogHex = '#ea9b73';
      sunHex = '#ffb26b';
      sunInt = 1.52;
      hemiSky = '#ffc28f';
      hemiGnd = '#54455c';
      hemiInt = 0.9;
      lampInt = 1.1;
      winEmissive = 0.62;
    } else if (period === 'noite') {
      skyHex = isForest ? '#060c18' : '#0c1630';
      fogHex = isForest ? '#081020' : '#122042';
      sunHex = '#96b9ff';
      sunInt = isForest ? 0.36 : 0.72;
      hemiSky = isForest ? '#162848' : '#2b4478';
      hemiGnd = '#0f172a';
      hemiInt = isForest ? 0.36 : 0.62;
      lampInt = 1.75;
      winEmissive = 0.95;
      lanternInt = isForest ? 2.1 : 0.65;
    }

    let fogNear = Math.min(54, presetCfg.viewDistance * 0.28);
    let fogFar = presetCfg.viewDistance;

    if (isForest && period === 'noite') {
      fogNear = 18;
      fogFar = 58;
    }

    if (!isIndoor) {
      if (this.weather === 'nublado') {
        skyHex = period === 'noite' ? '#0b1324' : '#8598ad';
        fogHex = period === 'noite' ? '#131d33' : '#9eb0c4';
        sunInt *= 0.72;
      } else if (this.weather === 'chuva') {
        skyHex = period === 'noite' ? '#080e1c' : '#5f738c';
        fogHex = period === 'noite' ? '#0e172a' : '#70859e';
        sunInt *= 0.56;
        lampInt = Math.max(lampInt, 0.98);
        fogNear = 24;
        fogFar = Math.min(fogFar, 130);
      } else if (this.weather === 'tempestade') {
        skyHex = '#151f33';
        fogHex = '#1e293b';
        sunInt *= 0.4;
        lampInt = Math.max(lampInt, 1.45);
        fogNear = 18;
        fogFar = Math.min(fogFar, 105);
      } else if (this.weather === 'neblina') {
        skyHex = period === 'noite' ? '#182236' : '#cbd5e1';
        fogHex = period === 'noite' ? '#1e293b' : '#cbd5e1';
        sunInt *= 0.64;
        fogNear = 14;
        fogFar = Math.min(fogFar, 78);
      }
    }

    if (this.viewMode === 'explore' && this.activeZoneId === 'subsolo_secreto') {
      skyHex = '#070a12';
      fogHex = '#0a101a';
      sunInt = 0.48;
      hemiInt = 0.58;
      lanternInt = 1.9;
      fogNear = 16;
      fogFar = 64;
    } else if (isIndoor) {
      // Tag Force bright interior clarity with cozy dark backdrop around cutaway room
      skyHex = '#0f172a';
      fogHex = '#0f172a';
      fogNear = 85;
      fogFar = 190;
      sunInt = Math.max(sunInt, 1.35);
      hemiInt = Math.max(hemiInt, 1.08);
      lampInt = Math.max(lampInt, 1.0);
    }

    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt + this.lightningFlash * 2.2;
    this.hemiLight.color.set(hemiSky);
    this.hemiLight.groundColor.set(hemiGnd);
    this.hemiLight.intensity = hemiInt;
    this.playerLantern.intensity = lanternInt;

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
      _proj.set(z.islandAnchor[0], z.islandAnchor[1], z.islandAnchor[2]).project(this.overviewCamera);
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
        if (dx * dx + dz * dz < 0.62 * 0.62) {
          return true;
        }
      }
    }
    return false;
  }

  private spawnDustPuff(x: number, y: number, z: number): void {
    if (this.dustPool.length > 14) return;
    const mesh = new THREE.Mesh(this.dustGeo, this.dustMat.clone());
    mesh.position.set(x + (Math.random() - 0.5) * 0.25, y + 0.05, z + (Math.random() - 0.5) * 0.25);
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    this.dustPool.push({
      mesh,
      life: 0,
      maxLife: 0.34,
      vx: (Math.random() - 0.5) * 0.6,
      vy: 0.45 + Math.random() * 0.25,
      vz: (Math.random() - 0.5) * 0.6,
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
      p.mesh.scale.setScalar(1 + t * 1.4);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t);
    }
  }

  private updatePlayer(dt: number): void {
    if (!this.builtZone || !this.playerChibi) return;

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

      // Fixed isometric camera-aligned 8-direction world movement!
      // ix > 0 -> screen Right; iz < 0 -> screen Up (forward into screen)
      const worldX = nx * ISO_RIGHT_X + -nz * ISO_FWD_X;
      const worldZ = nx * ISO_RIGHT_Z + -nz * ISO_FWD_Z;

      const targetSpeed = sprint ? 8.8 : 4.6;
      this.playerMoveSpeed = THREE.MathUtils.lerp(this.playerMoveSpeed, targetSpeed, Math.min(1, dt * 14));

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

      // Axis-separated sliding collision against props, walls, and NPCs
      if (!this.collidesAt(nextX, this.playerPos.y, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      if (!this.collidesAt(this.playerPos.x, this.playerPos.y, nextZ)) {
        this.playerPos.z = nextZ;
      }

      this.playerYaw = Math.atan2(worldX, worldZ);
      this.playerDir8 = resolveChibiDirection8(
        worldX,
        worldZ,
        ISO_RIGHT_X,
        ISO_RIGHT_Z,
        ISO_FWD_X,
        ISO_FWD_Z,
        this.playerDir8,
      );
    } else {
      // Crisp stop — zero ground skating!
      this.playerMoveSpeed = THREE.MathUtils.lerp(this.playerMoveSpeed, 0, Math.min(1, dt * 22));
      if (this.playerMoveSpeed < 0.12) this.playerMoveSpeed = 0;
    }

    // Floor height, stairs, bridges & optional jump
    const groundY = this.builtZone.getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (!this.playerGrounded) {
      this.playerVelY -= 20.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVelY = 0;
        this.playerGrounded = true;
      }
    } else {
      this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, groundY, Math.min(1, dt * 18));
    }

    this.playerChibi.root.position.copy(this.playerPos);
    this.playerLantern.position.set(this.playerPos.x, this.playerPos.y + 2.1, this.playerPos.z);

    const { emitDust } = this.playerChibi.update(
      dt,
      this.playerMoveSpeed,
      this.isRunningInput,
      false,
      this.playerDir8,
      this.isoCamera,
    );
    if (emitDust && this.playerGrounded) {
      this.spawnDustPuff(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    }
  }

  private updateNpcs(dt: number): void {
    if (!this.builtZone) return;
    const waypoints = this.builtZone.patrolWaypoints || [];

    for (const npc of this.npcs) {
      if (npc.isSeated) {
        npc.chibi.root.position.copy(npc.position);
        npc.chibi.update(dt, 0, false, true, npc.dir8, this.isoCamera);
        continue;
      }

      let movedSpeed = 0;
      let running = false;

      if ((npc.behavior === 'jog' || npc.behavior === 'stroll') && waypoints.length >= 2) {
        const target = waypoints[npc.waypointIdx % waypoints.length];
        _v1.subVectors(target, npc.position);
        _v1.y = 0;
        const dist = _v1.length();
        const distPlayer = npc.position.distanceTo(this.playerPos);

        if (dist < 1.6) {
          npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
        } else if (distPlayer > 1.85) {
          const spd = npc.behavior === 'jog' ? 4.2 : 1.75;
          _v1.normalize();
          const nx = npc.position.x + _v1.x * spd * dt;
          const nz = npc.position.z + _v1.z * spd * dt;
          if (!this.collidesAt(nx, npc.position.y, nz, true)) {
            npc.position.x = nx;
            npc.position.z = nz;
            npc.position.y = this.builtZone.getFloorHeightAt(nx, nz, npc.position.y);
            movedSpeed = spd;
            running = npc.behavior === 'jog';
            npc.yaw = Math.atan2(_v1.x, _v1.z);
            npc.dir8 = resolveChibiDirection8(
              _v1.x,
              _v1.z,
              ISO_RIGHT_X,
              ISO_RIGHT_Z,
              ISO_FWD_X,
              ISO_FWD_Z,
              npc.dir8,
            );
          } else {
            npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
          }
        }
      } else {
        // Turn gently toward player when player stands close by
        const distPlayer = npc.position.distanceTo(this.playerPos);
        if (distPlayer < 4.0) {
          const dx = this.playerPos.x - npc.position.x;
          const dz = this.playerPos.z - npc.position.z;
          npc.dir8 = resolveChibiDirection8(
            dx,
            dz,
            ISO_RIGHT_X,
            ISO_RIGHT_Z,
            ISO_FWD_X,
            ISO_FWD_Z,
            npc.dir8,
          );
        }
      }

      npc.chibi.root.position.copy(npc.position);
      npc.chibi.update(dt, movedSpeed, running, false, npc.dir8, this.isoCamera);
    }
  }

  private updateCamera(dt: number): void {
    if (this.viewMode === 'island_map') {
      const r = 34;
      const camX = this.islandFocusPos.x + Math.sin(this.islandYaw) * r;
      const camZ = this.islandFocusPos.z + Math.cos(this.islandYaw) * r;
      _camGoal.set(camX, 23.5, camZ);
      this.overviewCamera.position.lerp(_camGoal, Math.min(1, dt * 6));
      this.overviewCamera.lookAt(this.islandFocusPos);
      return;
    }

    // Desired focus on player torso height, gently clamped to zone bounds for cozy Tag Force framing
    let fx = this.playerPos.x;
    const fy = this.playerPos.y + 0.9;
    let fz = this.playerPos.z;

    if (this.builtZone) {
      const b = this.builtZone.bounds;
      const spanX = b.maxX - b.minX;
      const spanZ = b.maxZ - b.minZ;
      if (spanX > 14) {
        const marginX = Math.min(4.5, spanX * 0.16);
        fx = THREE.MathUtils.clamp(fx, b.minX + marginX, b.maxX - marginX);
      } else {
        fx = (b.minX + b.maxX) * 0.5 + (fx - (b.minX + b.maxX) * 0.5) * 0.55;
      }
      if (spanZ > 14) {
        const marginZ = Math.min(4.5, spanZ * 0.16);
        fz = THREE.MathUtils.clamp(fz, b.minZ + marginZ, b.maxZ - marginZ);
      } else {
        fz = (b.minZ + b.maxZ) * 0.5 + (fz - (b.minZ + b.maxZ) * 0.5) * 0.55;
      }
    }

    if (!this.camInitialized) {
      this.smoothedCamFocus.set(fx, fy, fz);
      this.camInitialized = true;
    } else {
      this.smoothedCamFocus.x = THREE.MathUtils.damp(this.smoothedCamFocus.x, fx, 8.5, dt);
      this.smoothedCamFocus.y = THREE.MathUtils.damp(this.smoothedCamFocus.y, fy, 8.5, dt);
      this.smoothedCamFocus.z = THREE.MathUtils.damp(this.smoothedCamFocus.z, fz, 8.5, dt);
    }

    _camTarget.copy(this.smoothedCamFocus);
    this.isoCamera.position.set(
      _camTarget.x + ISO_OFFSET_X,
      _camTarget.y + ISO_OFFSET_Y,
      _camTarget.z + ISO_OFFSET_Z,
    );
    this.isoCamera.lookAt(_camTarget);
  }

  private updateWeatherParticles(dt: number): void {
    if (this.weather === 'tempestade') {
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
        this.sunLight.intensity = 0.6 + this.lightningFlash * 2.5;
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
    const tilt = this.weather === 'tempestade' ? 0.24 : 0.08;

    for (let i = 0; i < activeCount; i++) {
      const r = this.rainSeeds[i];
      r.y -= r.sp * dt;
      if (r.y < 0) r.y = 22 + (i % 4);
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
    const activeCam = this.getActiveCamera();

    if (this.viewMode === 'island_map') {
      for (const z of NEXUS_ZONES) {
        _proj.set(z.islandAnchor[0], z.islandAnchor[1] + 1.1, z.islandAnchor[2]).project(activeCam);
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
          accentHex: '#38bdf8',
        });
        const dist = npc.position.distanceTo(this.playerPos);
        if (dist < 3.4 && dist < nearestDist) {
          nearestDist = dist;
          nearest = {
            kind: 'npc',
            id: npc.student.id,
            label: `Conversar com ${npc.student.name}`,
            sublabel: npc.activity,
            studentId: npc.student.id,
          };
        }
        if (dist < 24) {
          _proj.set(npc.position.x, npc.position.y + 2.15, npc.position.z).project(activeCam);
          if (_proj.z >= -1 && _proj.z <= 1 && _proj.x >= -1.05 && _proj.x <= 1.05 && _proj.y >= -1.05 && _proj.y <= 1.05) {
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
          accentHex: hs.accentHex || '#f59e0b',
          targetZoneId: hs.targetZoneId,
        });
        const dist = hs.position.distanceTo(this.playerPos);
        if (dist <= hs.radius && dist < nearestDist) {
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
        if (dist < 28) {
          _proj.set(hs.position.x, hs.position.y + 2.25, hs.position.z).project(activeCam);
          if (_proj.z >= -1 && _proj.z <= 1 && _proj.x >= -1.05 && _proj.x <= 1.05 && _proj.y >= -1.05 && _proj.y <= 1.05) {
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

  private loop = (now: number): void => {
    if (this.disposed) return;

    // Respect selectable 30/60 FPS cap on Android
    const minFrameMs = this.maxFps === 30 ? 31 : 0;
    if (minFrameMs > 0 && now - this.lastRenderNow < minFrameMs) {
      this.frameId = requestAnimationFrame(this.loop);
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

    this.updateWeatherParticles(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.getActiveCamera());

    this.uiEmitAcc += dt;
    if (this.uiEmitAcc >= 0.08) {
      this.uiEmitAcc = 0;
      this.emitSnapshot();
    }

    if (this.isSoftwareGl) {
      setTimeout(() => {
        if (!this.disposed) this.frameId = requestAnimationFrame(this.loop);
      }, 16);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);

    this.clearActiveWorld();
    this.ambientAudio.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
  }
}
