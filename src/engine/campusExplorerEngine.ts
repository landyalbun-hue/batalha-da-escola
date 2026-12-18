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
import {
  animateCharacterRig,
  ArticulatedCharacterRig,
  buildArticulatedCharacter,
} from './characterMesh';
import { buildIslandOverviewScene } from './campusSceneBuilder';
import {
  BuiltCampusZone,
  ZoneHotspot,
  paintDigitalChalkboard,
} from './campus/campusTexturesAndProps';
import { buildNexusZone } from './campus/zonesIndex';
import { CampusAmbientAudio } from './campus/campusAmbientAudio';

export type CampusViewMode = 'island_map' | 'explore';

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
}

// Reusable math objects (zero per-frame allocations)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _rainDummy = new THREE.Object3D();

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.56)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private contactShadowTex: THREE.CanvasTexture;
  private ambientAudio = new CampusAmbientAudio();

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastNow = 0;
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

  // Playable 3rd-person protagonist
  private pedroStudent: StudentRecord;
  private pedroRig: ArticulatedCharacterRig | null = null;
  private pedroPos = new THREE.Vector3();
  private pedroVelY = 0;
  private pedroGrounded = true;
  private pedroYaw = Math.PI;
  private pedroMoveSpeed = 0;
  private pedroClip: 'idle' | 'walk' | 'run' | 'punch' | 'jump' = 'idle';
  private pedroClipTime = 0;
  private interactAnimTimer = 0;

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
  private cameraYaw = 0;
  private cameraPitch = 0.4;
  private cameraDistance = 6.8;
  private islandYaw = 0.36;
  private islandFocusPos = new THREE.Vector3(0, 2.5, 0.5);
  private dragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerDragDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dialogueFreeze = false;
  private isLandscapeForced = false;
  private raycaster = new THREE.Raycaster();
  private ndcPointer = new THREE.Vector2();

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
    pedroStudent: StudentRecord,
    onSnapshot: (snap: CampusFrameSnapshot) => void,
    onTriggerInteract: () => void,
    onTapIslandZone?: (zoneId: NexusZoneId) => void,
  ) {
    this.container = container;
    this.pedroStudent = pedroStudent;
    this.onSnapshot = onSnapshot;
    this.onTriggerInteract = onTriggerInteract;
    this.onTapIslandZone = onTapIslandZone;
    this.isSoftwareGl = detectSoftwareWebGL();
    if (this.isSoftwareGl) {
      this.graphicsPreset = 'medio';
    }

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#78c0f0');
    this.scene.fog = new THREE.Fog('#93c5fd', 55, 240);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.25, 280);
    this.camera.position.set(0, 6, 12);

    this.hemiLight = new THREE.HemisphereLight('#d8f0ff', '#5c7a56', 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e0', 1.65);
    this.sunLight.position.set(28, 42, 24);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    this.contactShadowTex = createContactShadowTexture();

    // Weather Rain InstancedMesh (lightweight, single draw call!)
    const rainCount = 320;
    const rainGeo = new THREE.BoxGeometry(0.035, 0.95, 0.035);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainSeeds.push({
        x: ((i * 37) % 44) - 22,
        y: (i * 19) % 24,
        z: ((i * 53) % 44) - 22,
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
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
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
      const dy = this.isLandscapeForced ? -rawDx : rawDy;

      if (this.viewMode === 'island_map') {
        this.islandYaw -= dx * 0.0055;
      } else if (!this.dialogueFreeze) {
        this.cameraYaw -= dx * 0.0055;
        this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0042, 0.14, 1.08);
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

    // Start in Pátio Central 3D
    this.loadSceneForState('explore', 'patio_central');

    this.lastNow = performance.now();
    this.loop(this.lastNow);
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

  public triggerJump(): void {
    if (this.viewMode !== 'explore' || this.dialogueFreeze) return;
    if (this.pedroGrounded) {
      this.pedroVelY = 7.4;
      this.pedroGrounded = false;
    }
  }

  public triggerInteractAnimation(): void {
    this.interactAnimTimer = 0.45;
  }

  public adjustCameraDistance(delta: number): void {
    this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + delta, 3.8, 12.5);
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
    this.camera.far = cfg.viewDistance + 60;
    this.camera.updateProjectionMatrix();
    this.applyLightingForTime();
  }

  public setProtagonist(student: StudentRecord): void {
    if (this.pedroStudent.id === student.id && this.pedroStudent.name === student.name) return;
    this.pedroStudent = student;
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

  private clearActiveWorld(): void {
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
    if (this.pedroRig) {
      this.scene.remove(this.pedroRig.root);
      this.pedroRig = null;
    }
    for (const npc of this.npcs) {
      this.scene.remove(npc.rig.root);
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
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.ambientAudio.startOrUpdate('campus_breeze', this.weather);
    } else {
      const built = buildNexusZone(zoneId);
      this.builtZone = built;
      this.scene.add(built.group);
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();

      this.pedroPos.copy(built.spawnPos);
      this.pedroVelY = 0;
      this.pedroGrounded = true;
      this.pedroYaw = built.spawnYaw;
      this.cameraYaw = built.spawnYaw + Math.PI;
      this.cameraPitch = 0.36;

      this.spawnProtagonist();
      this.syncNpcsInZone(true);

      const zoneMeta = getNexusZone(zoneId);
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
    this.emitSnapshot();
  }

  private createContactShadow(): THREE.Mesh {
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    );
    disc.rotation.x = -Math.PI * 0.5;
    disc.position.y = 0.03;
    return disc;
  }

  private spawnProtagonist(): void {
    if (this.pedroRig) {
      this.scene.remove(this.pedroRig.root);
      this.pedroRig = null;
    }
    const power = getPowerById(this.pedroStudent.powerId);
    const rig = buildArticulatedCharacter(
      this.pedroStudent.visual,
      power.colorHex,
      this.contactShadowTex,
      this.pedroStudent.id,
      this.pedroStudent.powerId,
      this.pedroStudent.skinId,
    );
    rig.root.scale.setScalar(1.0);
    rig.root.position.copy(this.pedroPos);
    rig.root.rotation.y = this.pedroYaw;
    this.scene.add(rig.root);
    this.pedroRig = rig;
  }

  private syncNpcsInZone(force: boolean): void {
    if (!this.builtZone || this.viewMode !== 'explore') return;

    const maxAllowed = GRAPHICS_PRESET_CONFIG[this.graphicsPreset].maxNpcs;
    const here = this.latestPlacements
      .filter((p) => p.zoneId === this.activeZoneId && p.student.id !== this.pedroStudent.id)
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
    }
    this.npcs = [];

    const zone = this.builtZone;
    let seatCursor = 0;
    let standCursor = 0;

    for (let i = 0; i < here.length; i++) {
      const p = here[i];
      const power = getPowerById(p.student.powerId);
      const rig = buildArticulatedCharacter(
        p.student.visual,
        power.colorHex,
        this.contactShadowTex,
        p.student.id,
        p.student.powerId,
        p.student.skinId,
      );
      rig.root.scale.setScalar(0.98);

      let pos: THREE.Vector3;
      let yaw = 0;
      let seated = false;

      if (p.isSeated && seatCursor < zone.seatSpots.length) {
        const s = zone.seatSpots[seatCursor++];
        pos = new THREE.Vector3(s.x, s.y - 0.32, s.z);
        yaw = s.yaw;
        seated = true;
      } else if (standCursor < zone.standingSpots.length) {
        const st = zone.standingSpots[standCursor++];
        pos = new THREE.Vector3(st.x, st.y, st.z);
        yaw = st.yaw;
      } else {
        const a = (i / Math.max(1, here.length)) * Math.PI * 2;
        const rx = Math.min(10, (zone.bounds.maxX - zone.bounds.minX) * 0.22);
        const rz = Math.min(10, (zone.bounds.maxZ - zone.bounds.minZ) * 0.22);
        const cx = (zone.bounds.minX + zone.bounds.maxX) * 0.5;
        const cz = (zone.bounds.minZ + zone.bounds.maxZ) * 0.5;
        pos = new THREE.Vector3(cx + Math.cos(a) * rx, 0, cz + Math.sin(a) * rz);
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
      });
    }
  }

  private applyLightingForTime(): void {
    const period: DayPeriod = getDayPeriod(this.totalMinutes);
    const zoneMeta = getNexusZone(this.activeZoneId);
    const isIndoor = this.viewMode === 'explore' && zoneMeta.isIndoor;
    const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];

    let skyHex = '#7cc2f2';
    let fogHex = '#9fd3f7';
    let sunHex = '#fff5df';
    let sunInt = 1.65;
    let hemiSky = '#daf0ff';
    let hemiGnd = '#5d7a55';
    let hemiInt = 0.95;
    let lampInt = 0.0;
    let winEmissive = 0.24;

    if (period === 'manha') {
      skyHex = '#f5a87a';
      fogHex = '#f7be95';
      sunHex = '#ffd09c';
      sunInt = 1.35;
      hemiSky = '#ffe0bf';
      hemiGnd = '#5b5263';
      hemiInt = 0.85;
      lampInt = 0.45;
      winEmissive = 0.38;
    } else if (period === 'entardecer') {
      skyHex = '#df7b54';
      fogHex = '#e6946b';
      sunHex = '#ffaa63';
      sunInt = 1.45;
      hemiSky = '#ffba84';
      hemiGnd = '#4a3d52';
      hemiInt = 0.85;
      lampInt = 1.05;
      winEmissive = 0.58;
    } else if (period === 'noite') {
      skyHex = '#0a1228';
      fogHex = '#101a38';
      sunHex = '#8fb4ff';
      sunInt = 0.65;
      hemiSky = '#243a68';
      hemiGnd = '#111827';
      hemiInt = 0.55;
      lampInt = 1.65;
      winEmissive = 0.95;
    }

    // Weather atmospheric modulation (outdoors & island map)
    let fogNear = Math.min(48, presetCfg.viewDistance * 0.26);
    let fogFar = presetCfg.viewDistance;

    if (!isIndoor) {
      if (this.weather === 'nublado') {
        skyHex = period === 'noite' ? '#0b1324' : '#7b8fa6';
        fogHex = period === 'noite' ? '#131d33' : '#94a3b8';
        sunInt *= 0.68;
      } else if (this.weather === 'chuva') {
        skyHex = period === 'noite' ? '#080e1c' : '#556982';
        fogHex = period === 'noite' ? '#0e172a' : '#64748b';
        sunInt *= 0.52;
        lampInt = Math.max(lampInt, 0.95);
        fogNear = 24;
        fogFar = Math.min(fogFar, 130);
      } else if (this.weather === 'tempestade') {
        skyHex = '#151f33';
        fogHex = '#1e293b';
        sunInt *= 0.36;
        lampInt = Math.max(lampInt, 1.45);
        fogNear = 18;
        fogFar = Math.min(fogFar, 105);
      } else if (this.weather === 'neblina') {
        skyHex = period === 'noite' ? '#182236' : '#cbd5e1';
        fogHex = period === 'noite' ? '#1e293b' : '#cbd5e1';
        sunInt *= 0.62;
        fogNear = 12;
        fogFar = Math.min(fogFar, 72);
      }
    }

    // Special dark/underground indoor atmosphere
    if (this.viewMode === 'explore' && this.activeZoneId === 'subsolo_secreto') {
      skyHex = '#070a12';
      fogHex = '#0a101a';
      sunInt = 0.35;
      hemiInt = 0.42;
      fogNear = 10;
      fogFar = 46;
    } else if (isIndoor) {
      hemiInt = Math.max(hemiInt, 0.92);
      lampInt = Math.max(lampInt, 0.92);
    }

    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt + this.lightningFlash * 2.2;
    this.hemiLight.color.set(hemiSky);
    this.hemiLight.groundColor.set(hemiGnd);
    this.hemiLight.intensity = hemiInt;

    const lights = this.builtZone?.lampLights || this.islandOverviewGroup?.lampLights || [];
    for (const l of lights) l.intensity = lampInt;
    const bulbs = this.builtZone?.lampBulbMats || this.islandOverviewGroup?.lampBulbMats || [];
    for (const m of bulbs) m.emissiveIntensity = Math.max(0.28, lampInt);
    const wins = this.builtZone?.windowGlowMats || this.islandOverviewGroup?.windowGlowMats || [];
    for (const w of wins) w.emissiveIntensity = winEmissive;

    // Show rain streaks only outdoors during rain/storm
    const showRain = !isIndoor && (this.weather === 'chuva' || this.weather === 'tempestade');
    this.rainMesh.visible = showRain;
  }

  private handleIslandTap(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (clientY - rect.top) / Math.max(rect.height, 1);
    this.ndcPointer.set(nx * 2 - 1, -(ny * 2 - 1));
    this.raycaster.setFromCamera(this.ndcPointer, this.camera);

    // Find closest projected NexusZone pin on the aerial island overview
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

  private collidesAt(x: number, y: number, z: number): boolean {
    if (!this.builtZone) return false;
    const pad = 0.42;
    for (const c of this.builtZone.colliders) {
      if (c.minY !== undefined && y < c.minY) continue;
      if (c.maxY !== undefined && y > c.maxY) continue;
      if (x + pad > c.minX && x - pad < c.maxX && z + pad > c.minZ && z - pad < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updatePlayer(dt: number): void {
    if (!this.builtZone || !this.pedroRig) return;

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

    const mag = Math.hypot(ix, iz);
    if (mag > 0.08) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);

      // Camera-relative world movement vector
      const sinY = Math.sin(this.cameraYaw);
      const cosY = Math.cos(this.cameraYaw);
      const worldX = nx * cosY + nz * sinY;
      const worldZ = -nx * sinY + nz * cosY;

      const targetSpeed = sprint ? 10.2 : mag > 0.72 ? 6.6 : 4.0;
      this.pedroMoveSpeed = THREE.MathUtils.lerp(this.pedroMoveSpeed, targetSpeed, Math.min(1, dt * 11));

      const nextX = THREE.MathUtils.clamp(
        this.pedroPos.x + worldX * this.pedroMoveSpeed * dt,
        this.builtZone.bounds.minX,
        this.builtZone.bounds.maxX,
      );
      const nextZ = THREE.MathUtils.clamp(
        this.pedroPos.z + worldZ * this.pedroMoveSpeed * dt,
        this.builtZone.bounds.minZ,
        this.builtZone.bounds.maxZ,
      );

      // Axis-separated sliding collision so the player glides smoothly past walls/furniture!
      if (!this.collidesAt(nextX, this.pedroPos.y, this.pedroPos.z)) {
        this.pedroPos.x = nextX;
      }
      if (!this.collidesAt(this.pedroPos.x, this.pedroPos.y, nextZ)) {
        this.pedroPos.z = nextZ;
      }

      const targetYaw = Math.atan2(worldX, worldZ);
      let diff = targetYaw - this.pedroYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pedroYaw += diff * Math.min(1, dt * 12);
    } else {
      this.pedroMoveSpeed = THREE.MathUtils.lerp(this.pedroMoveSpeed, 0, Math.min(1, dt * 14));
    }

    // Floor height & vertical jump / stair climbing physics
    const groundY = this.builtZone.getFloorHeightAt(this.pedroPos.x, this.pedroPos.z, this.pedroPos.y);
    if (!this.pedroGrounded) {
      this.pedroVelY -= 20.5 * dt;
      this.pedroPos.y += this.pedroVelY * dt;
      if (this.pedroPos.y <= groundY) {
        this.pedroPos.y = groundY;
        this.pedroVelY = 0;
        this.pedroGrounded = true;
      }
    } else {
      // Smooth stair climb/descend interpolation
      this.pedroPos.y = THREE.MathUtils.lerp(this.pedroPos.y, groundY, Math.min(1, dt * 16));
    }

    this.pedroRig.root.position.copy(this.pedroPos);
    this.pedroRig.root.rotation.y = this.pedroYaw;

    // Select animation clip
    const airHeight = Math.max(0, this.pedroPos.y - groundY);
    if (this.interactAnimTimer > 0) {
      this.pedroClip = 'punch';
    } else if (!this.pedroGrounded && airHeight > 0.15) {
      this.pedroClip = 'jump';
    } else if (this.pedroMoveSpeed > 5.8) {
      this.pedroClip = 'run';
    } else if (this.pedroMoveSpeed > 0.35) {
      this.pedroClip = 'walk';
    } else {
      this.pedroClip = 'idle';
    }
    this.pedroClipTime += dt * (this.pedroClip === 'run' ? 1.35 : 1.0);
    animateCharacterRig(this.pedroRig, this.pedroClip, this.pedroClipTime, this.elapsed, dt, airHeight, 0, 0, 1);
  }

  private updateNpcs(dt: number): void {
    if (!this.builtZone) return;
    const waypoints = this.builtZone.patrolWaypoints || [];

    for (const npc of this.npcs) {
      if (npc.isSeated) {
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        animateCharacterRig(npc.rig, 'idle', this.elapsed + npc.wanderSeed, this.elapsed, dt, 0, 0, 0, 1);
        continue;
      }

      // Autonomous jogging/strolling along zone patrol waypoints with simple player avoidance!
      if ((npc.behavior === 'jog' || npc.behavior === 'stroll') && waypoints.length >= 2) {
        const target = waypoints[npc.waypointIdx % waypoints.length];
        _v1.subVectors(target, npc.position);
        _v1.y = 0;
        const dist = _v1.length();
        const distPlayer = npc.position.distanceTo(this.pedroPos);

        if (dist < 1.6) {
          npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
        } else if (distPlayer > 1.75) {
          const spd = npc.behavior === 'jog' ? 4.4 : 1.85;
          _v1.normalize();
          const nx = npc.position.x + _v1.x * spd * dt;
          const nz = npc.position.z + _v1.z * spd * dt;
          if (!this.collidesAt(nx, npc.position.y, nz)) {
            npc.position.x = nx;
            npc.position.z = nz;
            npc.position.y = this.builtZone.getFloorHeightAt(nx, nz, npc.position.y);
          } else {
            npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
          }
          npc.yaw = Math.atan2(_v1.x, _v1.z);
          npc.rig.root.position.copy(npc.position);
          npc.rig.root.rotation.y = npc.yaw;
          animateCharacterRig(
            npc.rig,
            npc.behavior === 'jog' ? 'run' : 'walk',
            this.elapsed * (npc.behavior === 'jog' ? 1.25 : 0.9) + npc.wanderSeed,
            this.elapsed,
            dt,
            0,
            0,
            0,
            1,
          );
          continue;
        }
      }

      // Training / Sparring / Idle expressive loop
      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.yaw + Math.sin(this.elapsed * 0.45 + npc.wanderSeed) * 0.16;
      const clip = npc.behavior === 'train' || npc.behavior === 'spar' ? 'punch' : 'idle';
      animateCharacterRig(
        npc.rig,
        clip,
        this.elapsed * (clip === 'punch' ? 0.72 : 1.0) + npc.wanderSeed,
        this.elapsed,
        dt,
        0,
        0,
        0,
        1,
      );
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
      return;
    }

    _camTarget.set(this.pedroPos.x, this.pedroPos.y + 1.55, this.pedroPos.z);
    const dist = this.cameraDistance;
    const hDist = Math.cos(this.cameraPitch) * dist;
    const vDist = Math.sin(this.cameraPitch) * dist + 0.55;

    _camGoal.set(
      _camTarget.x + Math.sin(this.cameraYaw) * hDist,
      _camTarget.y + vDist,
      _camTarget.z + Math.cos(this.cameraYaw) * hDist,
    );

    // Prevent camera from clipping through indoor walls & ceilings
    if (this.builtZone?.cameraClamp) {
      const cl = this.builtZone.cameraClamp;
      _camGoal.x = THREE.MathUtils.clamp(_camGoal.x, cl.minX, cl.maxX);
      _camGoal.z = THREE.MathUtils.clamp(_camGoal.z, cl.minZ, cl.maxZ);
      _camGoal.y = THREE.MathUtils.clamp(_camGoal.y, cl.minY, cl.maxY);
    } else {
      _camGoal.y = Math.max(0.9, _camGoal.y);
    }

    this.camera.position.lerp(_camGoal, Math.min(1, dt * 11));
    this.camera.lookAt(_camTarget);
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
    const cx = this.viewMode === 'explore' ? this.pedroPos.x : 0;
    const cy = this.viewMode === 'explore' ? this.pedroPos.y : 2;
    const cz = this.viewMode === 'explore' ? this.pedroPos.z : 0;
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
      // NPCs -> nearest check + screen tags + minimap blips
      for (const npc of this.npcs) {
        minimapBlips.push({
          id: npc.student.id,
          label: npc.student.name,
          x: npc.position.x,
          z: npc.position.z,
          kind: 'npc',
          accentHex: '#38bdf8',
        });
        const dist = npc.position.distanceTo(this.pedroPos);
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
        if (dist < 22) {
          _proj.set(npc.position.x, npc.position.y + 2.25, npc.position.z).project(this.camera);
          if (_proj.z >= -1 && _proj.z <= 1) {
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

      // Hotspots -> nearest check + screen tags + minimap blips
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
        const dist = hs.position.distanceTo(this.pedroPos);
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
          _proj.set(hs.position.x, hs.position.y + 2.35, hs.position.z).project(this.camera);
          if (_proj.z >= -1 && _proj.z <= 1) {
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
        ? this.builtZone.getFloorLabelAt(this.pedroPos.x, this.pedroPos.y, this.pedroPos.z)
        : getNexusZone(this.activeZoneId).shortName;

    this.onSnapshot({
      viewMode: this.viewMode,
      zoneId: this.activeZoneId,
      floorLabel,
      playerX: this.pedroPos.x,
      playerY: this.pedroPos.y,
      playerZ: this.pedroPos.z,
      playerYaw: this.pedroYaw,
      bounds: this.builtZone?.bounds || { minX: -40, maxX: 40, minZ: -40, maxZ: 40 },
      islandPins,
      entityTags,
      minimapBlips,
      nearest,
    });
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.elapsed += dt;

    if (this.viewMode === 'explore') {
      this.updatePlayer(dt);
      this.updateNpcs(dt);
      const presetCfg = GRAPHICS_PRESET_CONFIG[this.graphicsPreset];
      this.builtZone?.updateDynamic?.(
        this.elapsed,
        dt,
        getDayPeriod(this.totalMinutes),
        this.pedroPos,
        presetCfg.particleFactor,
        presetCfg.forestSectorRadius,
      );
    }

    this.updateWeatherParticles(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.uiEmitAcc += dt;
    if (this.uiEmitAcc >= 0.08) {
      this.uiEmitAcc = 0;
      this.emitSnapshot();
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
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.contactShadowTex.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
  }
}
