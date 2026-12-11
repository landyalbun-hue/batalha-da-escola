import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import {
  CampusLocationId,
  DayPeriod,
  ExplorableZoneId,
  formatClock,
  getDayPeriod,
  ISLAND_LOCATIONS,
  StudentMapPlacement,
} from '../data/campusSchedule';
import {
  animateCharacterRig,
  ArticulatedCharacterRig,
  buildArticulatedCharacter,
} from './characterMesh';
import {
  buildExplorableZone,
  buildIslandOverviewScene,
  BuiltCampusZone,
  paintClassroomChalkboard,
  ZoneHotspot,
} from './campusSceneBuilder';

export type CampusViewMode = 'island_map' | 'explore';

export interface ProjectedIslandPin {
  locationId: CampusLocationId;
  x: number; // 0..1 normalized viewport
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
  hotspotAction?: ZoneHotspot['action'];
}

export interface CampusFrameSnapshot {
  viewMode: CampusViewMode;
  zoneId: ExplorableZoneId;
  islandPins: ProjectedIslandPin[];
  entityTags: ProjectedEntityTag[];
  nearest: NearbyInteraction | null;
}

interface ActiveNpcActor {
  student: StudentRecord;
  activity: string;
  rig: ArticulatedCharacterRig;
  position: THREE.Vector3;
  basePosition: THREE.Vector3;
  yaw: number;
  isSeated: boolean;
  wanderSeed: number;
}

// Reusable math objects (zero GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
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

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastNow = 0;
  private elapsed = 0;
  private uiEmitAcc = 0;

  private viewMode: CampusViewMode = 'island_map';
  private activeZoneId: ExplorableZoneId = 'sala_aula';
  private builtZone: BuiltCampusZone | null = null;

  // Pedro Azevedo (playable 3rd-person character)
  private pedroStudent: StudentRecord;
  private pedroRig: ArticulatedCharacterRig | null = null;
  private pedroPos = new THREE.Vector3();
  private pedroYaw = Math.PI;
  private pedroMoveSpeed = 0;
  private pedroClip: 'idle' | 'walk' | 'run' = 'idle';
  private pedroClipTime = 0;

  // NPCs currently spawned in the active explorable zone
  private npcs: ActiveNpcActor[] = [];
  private activeNpcRosterKey = '';
  private latestPlacements: StudentMapPlacement[] = [];

  // Camera & Input State
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, z: 0, sprint: false };
  private cameraYaw = 0;
  private cameraPitch = 0.42;
  private islandYaw = 0.36;
  private islandFocusPos = new THREE.Vector3(-1.2, 2.5, 0.5);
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

  // Time-of-day state
  private totalMinutes = 8 * 60 + 15;
  private slotTitle = '1ª Aula: Física dos Poderes';
  private slotProfessor = 'Prof. Jack';
  private isClassActive = true;

  private onSnapshot: (snap: CampusFrameSnapshot) => void;
  private onTriggerInteract: () => void;
  private onTapIslandLocation?: (locId: CampusLocationId) => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundResize: () => void;

  constructor(
    container: HTMLElement,
    pedroStudent: StudentRecord,
    initialMode: CampusViewMode,
    initialZone: ExplorableZoneId,
    callbacks: {
      onSnapshot: (snap: CampusFrameSnapshot) => void;
      onTriggerInteract: () => void;
      onTapIslandLocation?: (locId: CampusLocationId) => void;
    },
  ) {
    this.container = container;
    this.pedroStudent = pedroStudent;
    this.viewMode = initialMode;
    this.activeZoneId = initialZone;
    this.onSnapshot = callbacks.onSnapshot;
    this.onTriggerInteract = callbacks.onTriggerInteract;
    this.onTapIslandLocation = callbacks.onTapIslandLocation;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6ec6f5');
    this.scene.fog = new THREE.Fog('#6ec6f5', 34, 130);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 260);
    this.renderer.setSize(w, h, false);

    this.hemiLight = new THREE.HemisphereLight('#c8e6ff', '#4b5563', 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e0', 1.45);
    this.sunLight.position.set(18, 28, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.camera.left = -24;
    this.sunLight.shadow.camera.right = 24;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -24;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.contactShadowTex = createContactShadowTexture();

    // Bind input events
    this.boundKeyDown = (e: KeyboardEvent) => {
      if (this.dialogueFreeze) return;
      this.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
        if (this.viewMode === 'explore') {
          this.onTriggerInteract();
        }
      }
    };
    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };
    this.boundPointerDown = (e: PointerEvent) => {
      this.dragging = true;
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.pointerDragDist = 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    this.boundPointerMove = (e: PointerEvent) => {
      if (!this.dragging) return;
      const physDx = e.clientX - this.lastPointerX;
      const physDy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerDragDist += Math.hypot(physDx, physDy);
      const dx = this.isLandscapeForced ? physDy : physDx;
      const dy = this.isLandscapeForced ? -physDx : physDy;
      if (this.viewMode === 'island_map') {
        this.islandYaw -= dx * 0.0065;
      } else {
        this.cameraYaw -= dx * 0.0075;
        this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0045, 0.2, 0.92);
      }
    };
    this.boundPointerUp = (e: PointerEvent) => {
      const wasDrag = this.dragging;
      this.dragging = false;
      if (wasDrag && this.viewMode === 'island_map' && this.pointerDragDist < 12) {
        this.handleIslandCanvasTap(e.clientX, e.clientY);
      }
    };
    this.boundResize = () => this.handleResize();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('resize', this.boundResize);

    this.rebuildActiveScene();
    this.applyLightingForTime();

    this.lastNow = performance.now();
    this.startLoop();
  }

  public setLandscapeForced(forced: boolean): void {
    this.isLandscapeForced = forced;
  }

  public setDialogueFreeze(frozen: boolean): void {
    this.dialogueFreeze = frozen;
    if (frozen) {
      this.keys = {};
      this.touchMove.x = 0;
      this.touchMove.z = 0;
      this.touchMove.sprint = false;
    }
  }

  public setTouchMoveVector(dx: number, dz: number, sprint = false): void {
    this.touchMove.x = THREE.MathUtils.clamp(dx, -1, 1);
    this.touchMove.z = THREE.MathUtils.clamp(dz, -1, 1);
    this.touchMove.sprint = sprint;
  }

  private handleIslandCanvasTap(clientX: number, clientY: number): void {
    if (!this.builtZone || !this.onTapIslandLocation) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    let nx = 0;
    let ny = 0;
    if (this.isLandscapeForced) {
      const lx = clientY - rect.top;
      const ly = rect.right - clientX;
      nx = (lx / Math.max(1, rect.height)) * 2 - 1;
      ny = -(ly / Math.max(1, rect.width)) * 2 + 1;
    } else {
      nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ny = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    }
    this.ndcPointer.set(nx, ny);
    this.raycaster.setFromCamera(this.ndcPointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.builtZone.group.children, true);
    if (hits.length === 0) return;
    const pt = hits[0].point;

    let bestLoc: CampusLocationId | null = null;
    let bestDist = 7.2;
    for (const loc of ISLAND_LOCATIONS) {
      const d = Math.hypot(pt.x - loc.islandAnchor[0], pt.z - loc.islandAnchor[2]);
      if (d < bestDist) {
        bestDist = d;
        bestLoc = loc.id;
      }
    }
    if (bestLoc) {
      this.onTapIslandLocation(bestLoc);
    }
  }

  public rotateCameraBy(deltaYaw: number): void {
    if (this.viewMode === 'island_map') {
      this.islandYaw += deltaYaw;
    } else {
      this.cameraYaw += deltaYaw;
    }
  }

  public focusIslandLocation(locId: CampusLocationId): void {
    const loc = ISLAND_LOCATIONS.find((l) => l.id === locId);
    if (!loc) return;
    this.islandFocusPos.set(loc.islandAnchor[0] * 0.42, 2.5, loc.islandAnchor[2] * 0.42);
  }

  public setModeAndZone(mode: CampusViewMode, zoneId: ExplorableZoneId): void {
    const changed = this.viewMode !== mode || this.activeZoneId !== zoneId;
    this.viewMode = mode;
    this.activeZoneId = zoneId;
    if (changed) {
      this.rebuildActiveScene();
      this.applyLightingForTime();
      this.emitSnapshot();
    }
  }

  public syncWorldState(
    totalMinutes: number,
    slotTitle: string,
    slotProfessor: string,
    isClassActive: boolean,
    placements: StudentMapPlacement[],
  ): void {
    this.totalMinutes = totalMinutes;
    this.slotTitle = slotTitle;
    this.slotProfessor = slotProfessor;
    this.isClassActive = isClassActive;
    this.latestPlacements = placements;

    this.applyLightingForTime();

    if (this.builtZone?.chalkboardCanvas) {
      paintClassroomChalkboard(
        this.builtZone.chalkboardCanvas,
        formatClock(totalMinutes),
        slotTitle,
        slotProfessor,
        isClassActive,
      );
    }

    if (this.viewMode === 'explore') {
      this.syncNpcsForCurrentZone();
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private clearActiveScene(): void {
    if (this.pedroRig) {
      this.scene.remove(this.pedroRig.root);
      this.pedroRig.dispose();
      this.pedroRig = null;
    }
    for (const npc of this.npcs) {
      this.scene.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.npcs = [];
    this.activeNpcRosterKey = '';

    if (this.builtZone) {
      this.scene.remove(this.builtZone.group);
      this.builtZone.dispose();
      this.builtZone = null;
    }
  }

  private rebuildActiveScene(): void {
    this.clearActiveScene();

    if (this.viewMode === 'island_map') {
      this.builtZone = buildIslandOverviewScene();
      this.scene.add(this.builtZone.group);
      this.camera.position.set(16, 22, 30);
      this.camera.lookAt(0, 2.6, 0);
      return;
    }

    // Explorable 3D Zone with Pedro Azevedo!
    this.builtZone = buildExplorableZone(this.activeZoneId);
    this.scene.add(this.builtZone.group);

    this.pedroPos.copy(this.builtZone.spawnPos);
    this.pedroPos.y = this.builtZone.getFloorHeightAt(this.pedroPos.x, this.pedroPos.z);
    this.pedroYaw = this.builtZone.spawnYaw;
    this.cameraYaw = this.activeZoneId === 'sala_aula' ? 0.14 : 0;
    this.cameraPitch = this.activeZoneId === 'sala_aula' ? 0.36 : 0.42;

    const pedroPower = getPowerById(this.pedroStudent.powerId);
    this.pedroRig = buildArticulatedCharacter(
      this.pedroStudent.visual,
      pedroPower.colorHex,
      this.contactShadowTex,
      this.pedroStudent.id,
      this.pedroStudent.powerId,
    );
    this.pedroRig.auraRing.visible = false;
    this.pedroRig.root.position.copy(this.pedroPos);
    this.pedroRig.root.rotation.y = this.pedroYaw;
    this.scene.add(this.pedroRig.root);

    if (this.builtZone.chalkboardCanvas) {
      paintClassroomChalkboard(
        this.builtZone.chalkboardCanvas,
        formatClock(this.totalMinutes),
        this.slotTitle,
        this.slotProfessor,
        this.isClassActive,
      );
    }

    this.syncNpcsForCurrentZone();

    // Snap camera immediately behind Pedro on zone entry
    const camDist = this.activeZoneId === 'dormitorio_alfa' ? 5.6 : 7.4;
    this.camera.position.set(
      this.pedroPos.x + Math.sin(this.cameraYaw) * camDist,
      this.pedroPos.y + 3.4,
      this.pedroPos.z + Math.cos(this.cameraYaw) * camDist,
    );
    this.camera.lookAt(this.pedroPos.x, this.pedroPos.y + 1.3, this.pedroPos.z);
  }

  private syncNpcsForCurrentZone(): void {
    if (!this.builtZone || this.viewMode !== 'explore') return;

    const inZone = this.latestPlacements
      .filter((p) => p.locationId === this.activeZoneId)
      .slice(0, this.activeZoneId === 'sala_aula' ? 14 : 10);

    const nextKey = `${this.activeZoneId}|${this.isClassActive}|${inZone
      .map((p) => `${p.student.id}:${p.isSeatedInClass ? 1 : 0}`)
      .join(',')}`;
    if (nextKey === this.activeNpcRosterKey) return;
    this.activeNpcRosterKey = nextKey;

    // Dispose previous NPC rigs cleanly
    for (const npc of this.npcs) {
      this.scene.remove(npc.rig.root);
      npc.rig.dispose();
    }
    this.npcs = [];

    let seatIdx = 0;
    let standIdx = 0;
    const seats = this.builtZone.seatSpots;
    const stands = this.builtZone.standingSpots;

    inZone.forEach((placement, idx) => {
      const s = placement.student;
      const pw = getPowerById(s.powerId);
      const rig = buildArticulatedCharacter(
        s.visual,
        pw.colorHex,
        this.contactShadowTex,
        s.id,
        s.powerId,
      );
      rig.auraRing.visible = false;

      let px = 0;
      let py = 0;
      let pz = 0;
      let yaw = 0;
      let seated = false;

      if (
        (s.role === 'Professor' || s.id === 'prof_jack') &&
        this.builtZone!.professorSpot
      ) {
        const sp = this.builtZone!.professorSpot;
        px = sp.x;
        py = sp.y;
        pz = sp.z;
        yaw = sp.yaw;
      } else if (placement.isSeatedInClass && seatIdx < seats.length) {
        const seat = seats[seatIdx++];
        px = seat.x;
        py = seat.y;
        pz = seat.z;
        yaw = seat.yaw;
        seated = true;
      } else if (standIdx < stands.length) {
        const st = stands[standIdx++];
        px = st.x;
        py = st.y;
        pz = st.z;
        yaw = st.yaw;
      } else {
        const ang = (idx / Math.max(1, inZone.length)) * Math.PI * 2;
        px = Math.cos(ang) * 4.2;
        pz = Math.sin(ang) * 3.4;
        py = this.builtZone!.getFloorHeightAt(px, pz);
        yaw = -ang;
      }

      const pos = new THREE.Vector3(px, py, pz);
      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);

      this.npcs.push({
        student: s,
        activity: placement.activity,
        rig,
        position: pos,
        basePosition: pos.clone(),
        yaw,
        isSeated: seated,
        wanderSeed: idx * 1.93 + 0.7,
      });
    });
  }

  private applyLightingForTime(): void {
    const period: DayPeriod = getDayPeriod(this.totalMinutes);
    const isIndoor =
      this.viewMode === 'explore' &&
      (this.activeZoneId === 'sala_aula' || this.activeZoneId === 'dormitorio_alfa');

    let skyHex = '#68c2f4';
    let sunHex = '#fff7e6';
    let sunIntensity = 1.45;
    let hemiSky = '#d0ebff';
    let hemiGround = '#4b5563';
    let hemiInt = 0.95;
    let windowEmissive = '#7dd3fc';
    let windowIntensity = 0.65;
    let lampIntensity = 0;

    if (period === 'manha') {
      skyHex = '#6ec6f5';
      sunHex = '#fff5dc';
      sunIntensity = 1.45;
      hemiSky = '#d8f0ff';
      hemiInt = 0.96;
      windowEmissive = '#bae6fd';
      windowIntensity = isIndoor ? 1.05 : 0.22;
      lampIntensity = isIndoor ? 1.1 : 0;
    } else if (period === 'tarde') {
      skyHex = '#4fb3ee';
      sunHex = '#ffffff';
      sunIntensity = 1.6;
      hemiSky = '#e0f2fe';
      hemiInt = 1.0;
      windowEmissive = '#e0f2fe';
      windowIntensity = isIndoor ? 1.15 : 0.18;
      lampIntensity = isIndoor ? 0.9 : 0;
    } else if (period === 'entardecer') {
      // Iconic Yu-Gi-Oh! GX Tag Force golden-amber sunset!
      skyHex = '#e27d46';
      sunHex = '#ff9d52';
      sunIntensity = 1.35;
      hemiSky = '#fdba74';
      hemiGround = '#4c2d3b';
      hemiInt = 0.86;
      windowEmissive = '#fb923c';
      windowIntensity = isIndoor ? 1.25 : 1.05;
      lampIntensity = isIndoor ? 2.6 : 4.2;
    } else {
      // Starry island night with warm lit windows & lamps
      skyHex = '#0d172b';
      sunHex = '#93c5fd';
      sunIntensity = 0.55;
      hemiSky = '#1e3a5f';
      hemiGround = '#0f172a';
      hemiInt = 0.62;
      windowEmissive = isIndoor ? '#1e3a5f' : '#fbbf24';
      windowIntensity = isIndoor ? 0.45 : 1.45;
      lampIntensity = isIndoor ? 3.4 : 6.2;
    }

    const bgColor = isIndoor ? '#121826' : skyHex;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set(bgColor);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(bgColor);
      this.scene.fog.near = isIndoor ? 28 : 34;
      this.scene.fog.far = isIndoor ? 95 : 135;
    }

    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.color.set(hemiSky);
    this.hemiLight.groundColor.set(hemiGround);
    this.hemiLight.intensity = hemiInt;

    if (this.builtZone) {
      for (const wm of this.builtZone.windowGlowMats) {
        wm.emissive.set(windowEmissive);
        wm.emissiveIntensity = windowIntensity;
      }
      for (const ll of this.builtZone.lampLights) {
        ll.intensity = lampIntensity;
      }
      for (const bm of this.builtZone.lampBulbMats) {
        bm.emissiveIntensity = lampIntensity > 0.5 ? 1.55 : 0.35;
      }
    }
  }

  private resolveCollisions(nx: number, nz: number): { x: number; z: number } {
    if (!this.builtZone) return { x: nx, z: nz };
    let x = THREE.MathUtils.clamp(nx, this.builtZone.bounds.minX, this.builtZone.bounds.maxX);
    let z = THREE.MathUtils.clamp(nz, this.builtZone.bounds.minZ, this.builtZone.bounds.maxZ);
    const pad = 0.38;

    for (const c of this.builtZone.colliders) {
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) {
        const dLeft = Math.abs(x - (c.minX - pad));
        const dRight = Math.abs(c.maxX + pad - x);
        const dFront = Math.abs(z - (c.minZ - pad));
        const dBack = Math.abs(c.maxZ + pad - z);
        const minD = Math.min(dLeft, dRight, dFront, dBack);
        if (minD === dLeft) x = c.minX - pad;
        else if (minD === dRight) x = c.maxX + pad;
        else if (minD === dFront) z = c.minZ - pad;
        else z = c.maxZ + pad;
      }
    }
    return { x, z };
  }

  private updateExplorePedro(dt: number): void {
    if (!this.builtZone || !this.pedroRig) return;

    // Q / E or mouse drag rotates camera smoothly
    if (!this.dialogueFreeze) {
      if (this.keys['KeyQ']) this.cameraYaw += dt * 1.9;
      if (this.keys['KeyR']) this.cameraYaw -= dt * 1.9;
    }

    let inX = this.touchMove.x;
    let inZ = this.touchMove.z;
    if (!this.dialogueFreeze) {
      if (this.keys['KeyW'] || this.keys['ArrowUp']) inZ -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) inZ += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) inX -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) inX += 1;
    }

    const mag = Math.hypot(inX, inZ);
    const sprinting = Boolean(
      this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchMove.sprint,
    );

    if (mag > 0.08) {
      const clampedMag = Math.min(1, mag);
      const nx = inX / mag;
      const nz = inZ / mag;
      // Camera-relative horizontal movement
      const sinY = Math.sin(this.cameraYaw);
      const cosY = Math.cos(this.cameraYaw);
      const moveX = nx * cosY + nz * sinY;
      const moveZ = -nx * sinY + nz * cosY;

      const baseSpeed = sprinting ? 6.6 : 4.3;
      const speed = baseSpeed * Math.max(0.45, clampedMag);
      const targetX = this.pedroPos.x + moveX * speed * dt;
      const targetZ = this.pedroPos.z + moveZ * speed * dt;
      const resolved = this.resolveCollisions(targetX, targetZ);
      this.pedroPos.x = resolved.x;
      this.pedroPos.z = resolved.z;

      const desiredYaw = Math.atan2(moveX, moveZ);
      let diff = desiredYaw - this.pedroYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pedroYaw += diff * Math.min(1, dt * 12);

      this.pedroMoveSpeed = speed;
      this.pedroClip = sprinting ? 'run' : 'walk';
    } else {
      this.pedroMoveSpeed = 0;
      this.pedroClip = 'idle';
    }

    const floorY = this.builtZone.getFloorHeightAt(this.pedroPos.x, this.pedroPos.z);
    this.pedroPos.y = THREE.MathUtils.damp(this.pedroPos.y, floorY, 14, dt);

    this.pedroRig.root.position.copy(this.pedroPos);
    this.pedroRig.root.rotation.y = this.pedroYaw;

    this.pedroClipTime += dt;
    animateCharacterRig(
      this.pedroRig,
      this.pedroClip,
      this.pedroClipTime,
      this.elapsed,
      dt,
      0,
      0,
      0,
      1,
    );

    // Smooth 3rd-person Tag Force follow camera
    const camDist = this.activeZoneId === 'dormitorio_alfa' ? 5.2 : 7.2;
    const camHeight = 1.9 + Math.sin(this.cameraPitch) * camDist;
    const horizDist = Math.cos(this.cameraPitch) * camDist;
    _camGoal.set(
      this.pedroPos.x + Math.sin(this.cameraYaw) * horizDist,
      this.pedroPos.y + camHeight,
      this.pedroPos.z + Math.cos(this.cameraYaw) * horizDist,
    );
    // Keep camera inside classroom/dorm walls cleanly
    if (this.activeZoneId === 'sala_aula') {
      _camGoal.x = THREE.MathUtils.clamp(_camGoal.x, -9.8, 9.8);
      _camGoal.z = THREE.MathUtils.clamp(_camGoal.z, -8.5, 8.2);
      _camGoal.y = THREE.MathUtils.clamp(_camGoal.y, 1.8, 6.0);
    } else if (this.activeZoneId === 'dormitorio_alfa') {
      _camGoal.x = THREE.MathUtils.clamp(_camGoal.x, -5.4, 5.4);
      _camGoal.z = THREE.MathUtils.clamp(_camGoal.z, -4.4, 5.4);
      _camGoal.y = THREE.MathUtils.clamp(_camGoal.y, 1.5, 4.0);
    }

    const dampK = 1 - Math.exp(-8.5 * dt);
    this.camera.position.lerp(_camGoal, dampK);
    _camTarget.set(this.pedroPos.x, this.pedroPos.y + 1.35, this.pedroPos.z);
    this.camera.lookAt(_camTarget);
  }

  private updateNpcs(dt: number): void {
    for (const npc of this.npcs) {
      if (npc.isSeated) {
        // Animate gentle seated breathing & listening in the Tag Force classroom!
        animateCharacterRig(npc.rig, 'idle', this.elapsed + npc.wanderSeed, this.elapsed, dt, 0, 0, 0, 1);
        // Apply seated posture cleanly
        npc.rig.pelvis.position.y = npc.rig.basePelvisY - 0.34;
        npc.rig.leftHip.rotation.x = -1.35;
        npc.rig.rightHip.rotation.x = -1.35;
        npc.rig.leftKnee.rotation.x = 1.35;
        npc.rig.rightKnee.rotation.x = 1.35;
        npc.rig.leftShoulder.rotation.x = -0.58;
        npc.rig.rightShoulder.rotation.x = -0.58;
        npc.rig.head.rotation.y = Math.sin(this.elapsed * 0.7 + npc.wanderSeed) * 0.14;
      } else {
        // Gentle idle + subtle turn toward Pedro when he walks close!
        const distToPedro = npc.position.distanceTo(this.pedroPos);
        if (distToPedro < 3.4) {
          const toPedroYaw = Math.atan2(
            this.pedroPos.x - npc.position.x,
            this.pedroPos.z - npc.position.z,
          );
          let diff = toPedroYaw - npc.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npc.yaw += diff * Math.min(1, dt * 6);
        }
        npc.rig.root.rotation.y = npc.yaw;
        animateCharacterRig(npc.rig, 'idle', this.elapsed + npc.wanderSeed, this.elapsed, dt, 0, 0, 0, 1);
      }
    }
  }

  private updateIslandCamera(dt: number): void {
    const radius = 31.0;
    const elev = 23.5;
    _camGoal.set(
      this.islandFocusPos.x + Math.sin(this.islandYaw) * radius,
      elev,
      this.islandFocusPos.z + Math.cos(this.islandYaw) * radius,
    );
    const damp = 1 - Math.exp(-5.0 * dt);
    this.camera.position.lerp(_camGoal, damp);
    _camTarget.lerp(this.islandFocusPos, damp);
    this.camera.lookAt(_camTarget);
  }

  private projectToScreen(worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    _proj.copy(worldPos).project(this.camera);
    const visible = _proj.z >= -1 && _proj.z <= 1 && _proj.x >= -1.05 && _proj.x <= 1.05 && _proj.y >= -1.05 && _proj.y <= 1.05;
    return {
      x: (_proj.x + 1) * 0.5,
      y: (1 - _proj.y) * 0.5,
      visible,
    };
  }

  private computeNearestInteraction(): NearbyInteraction | null {
    if (this.viewMode !== 'explore' || !this.builtZone) return null;

    let bestDist = Infinity;
    let nearest: NearbyInteraction | null = null;

    for (const npc of this.npcs) {
      const d = this.pedroPos.distanceTo(npc.position);
      if (d < 2.65 && d < bestDist) {
        bestDist = d;
        nearest = {
          kind: 'npc',
          id: npc.student.id,
          label: `Conversar com ${npc.student.name}`,
          sublabel: npc.activity,
          studentId: npc.student.id,
        };
      }
    }

    for (const hs of this.builtZone.hotspots) {
      const d = this.pedroPos.distanceTo(hs.position);
      if (d < hs.radius && d < bestDist) {
        bestDist = d;
        nearest = {
          kind: 'hotspot',
          id: hs.id,
          label: hs.label,
          sublabel: hs.sublabel,
          hotspotAction: hs.action,
        };
      }
    }

    return nearest;
  }

  private emitSnapshot(): void {
    const islandPins: ProjectedIslandPin[] = [];
    const entityTags: ProjectedEntityTag[] = [];
    let nearest: NearbyInteraction | null = null;

    if (this.viewMode === 'island_map') {
      for (const loc of ISLAND_LOCATIONS) {
        _v1.set(loc.islandAnchor[0], loc.islandAnchor[1] + 1.2, loc.islandAnchor[2]);
        const p = this.projectToScreen(_v1);
        islandPins.push({
          locationId: loc.id,
          x: p.x,
          y: p.y,
          visible: p.visible,
        });
      }
    } else if (this.builtZone) {
      nearest = this.computeNearestInteraction();
      for (const npc of this.npcs) {
        const d = this.pedroPos.distanceTo(npc.position);
        if (d > 14) continue;
        _v2.set(
          npc.position.x,
          npc.position.y + (npc.isSeated ? 1.55 : 2.05),
          npc.position.z,
        );
        const p = this.projectToScreen(_v2);
        if (p.visible) {
          entityTags.push({
            id: npc.student.id,
            label: npc.student.name.split(' ')[0],
            sublabel: npc.student.role === 'Professor' ? 'Prof.' : undefined,
            kind: 'npc',
            x: p.x,
            y: p.y,
            visible: true,
            isNearest: nearest?.kind === 'npc' && nearest.id === npc.student.id,
          });
        }
      }
      for (const hs of this.builtZone.hotspots) {
        _v2.set(hs.position.x, hs.position.y + 1.75, hs.position.z);
        const p = this.projectToScreen(_v2);
        if (p.visible) {
          entityTags.push({
            id: hs.id,
            label: hs.label,
            kind: 'hotspot',
            x: p.x,
            y: p.y,
            visible: true,
            isNearest: nearest?.kind === 'hotspot' && nearest.id === hs.id,
            accentHex: '#f59e0b',
          });
        }
      }
    }

    this.onSnapshot({
      viewMode: this.viewMode,
      zoneId: this.activeZoneId,
      islandPins,
      entityTags,
      nearest,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.06, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.elapsed += rawDt;

      const period = getDayPeriod(this.totalMinutes);
      this.builtZone?.updateDynamic?.(this.elapsed, rawDt, period);

      if (this.viewMode === 'island_map') {
        this.updateIslandCamera(rawDt);
      } else {
        this.updateExplorePedro(rawDt);
        this.updateNpcs(rawDt);
      }

      this.renderer.render(this.scene, this.camera);

      this.uiEmitAcc += rawDt;
      if (this.uiEmitAcc >= 0.06) {
        this.uiEmitAcc = 0;
        this.emitSnapshot();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('resize', this.boundResize);

    this.clearActiveScene();
    this.contactShadowTex.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
