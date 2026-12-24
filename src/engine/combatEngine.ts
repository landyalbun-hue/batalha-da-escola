import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AIState,
  ArenaId,
  BattleHudSnapshot,
  CameraMode,
  CombatLogEntry,
  FloatingDamageEvent,
  GraphicsSettings,
  MatchSummary,
  PowerDefinition,
  PowerTechnique,
  ResolutionPreset,
  StudentRecord,
} from '../types/game';
import { getPowerById, getRankIndex, getUnlockedMartialMoves } from '../data/powersCatalog';
import { ArenaTextureSet, createArenaTextures, ps1ShaderUniforms } from './ps1Textures';
import { ArenaProp, buildArenaById, BuiltArena, spawnArenaRubbleFragment } from './arenaBuilder';
import {
  animateCharacterRig,
  AnimClip,
  ArticulatedCharacterRig,
  buildArticulatedCharacter,
} from './characterMesh';
import { getMalakorHumanComboStep } from './malakorRig';
import type { MistushiPactForm } from './mistushiRig';
import { NEXUS_ELEMENT_PALETTE, type NexusElementKey } from './nexusReworkRig';
import {
  absorbTarget,
  activateIntangibility,
  beginAttack,
  beginPossession,
  canDealDamage,
  canReceiveHit,
  createDimensionalPrison,
  createMaike,
  damageDimensionalPrison,
  endPossession,
  exportPersistentInventory,
  finishAttack,
  getEquipmentById,
  hasAbility,
  MAIKE_CONFIG,
  MaikeRuntimeState,
  materialize,
  updateTransformation,
  withdrawEquipment,
} from './maikeSystem';
import {
  animateVoidTitanSkeleton,
  buildVoidTitanRig,
  VoidTitanSkeleton,
} from './maikeRig';
import { BeastForm } from './transformationsMesh';
import {
  canLiftObject,
  CLARK_STUDENT_ID,
  ClarkRuntimeState,
  createClarkRuntimeState,
  damageGlasses,
  formatMassKg,
  getClarkStrengthFactor,
  getLiftingCapacity,
} from './clarkSystem';
import {
  getVxMoveElement,
  getVxProgressionBonuses,
  VX_ELEMENT_COLORS,
} from './vxSystem';
import {
  buildMalakorHudData,
  classifyMalakorDamageType,
  createMalakorRuntimeState,
  getMalakorBaseDefenseDivisor,
  getMalakorMaxHealableHp,
  getMalakorResistanceForType,
  getMalakorSpeedMultiplier,
  getMalakorStrengthMultiplier,
  MALAKOR_CONFIG,
  MALAKOR_DAMAGE_TYPE_LABELS,
  MalakorRuntimeState,
  registerMalakorIncomingHit,
  setMalakorExpression,
  tickMalakorState,
} from './malakorSystem';
import { FighterAI, FighterRuntimeView } from './fighterAI';
import { SummonedClone, SummonKind, VFXSystem } from './vfxSystem';
import {
  canKaijuMegaEvolve,
  getKaijuForm,
  getMegaMasteryFactor,
  KAIJU_FORMS,
  KAIJU_PALETTE,
  KaijuAnimClip,
  MEGA_FORM,
  MEGA_SEQUENCE_DURATION,
} from './kaijuMesh';
import { soundSynth } from './soundSynth';
import {
  getMaxIncandescentSpheres,
  getPedroLShieldReduction,
  PEDRO_L_CONFIG,
} from './pedroLSystem';
import { UltimateCinematicController } from './ultimates/UltimateCinematicController';
import { preloadMalakorModels } from './malakorGlbLoader';
import { MalakorTransformationStage } from './ultimates/MalakorTransformationStage';
import {
  getUltimateDefinition,
  getUltimateUnlockLevel,
  ULTIMATE_AI_RULES,
} from './ultimates/ultimateRegistry';
import {
  shouldUseUltimate,
  ultimateRules,
} from './ultimates/UltimateDamageController';
import {
  ULTIMATE_2_RULES,
  Ultimate2FighterState,
  Ultimate2System,
} from './ultimates/Ultimate2System';
import { getUltimate2DamageRatio } from './ultimates/ultimate2Registry';

const RESOLUTION_MAP: Record<ResolutionPreset, { w: number; h: number } | null> = {
  '320x180': { w: 320, h: 180 },
  '480x270': { w: 480, h: 270 },
  '640x360': { w: 640, h: 360 },
  '960x540': { w: 960, h: 540 },
  native: null,
};

interface ActiveMeleeHitbox {
  active: boolean;
  startTime: number;
  endTime: number;
  radius: number;
  damage: number;
  knockback: number;
  limb: 'rightHand' | 'rightFoot' | 'leftHand' | 'body';
  techniqueName: string;
  isHeavy: boolean;
  hasHit: boolean;
  colorHex: string;
  isUltimateInitiator?: boolean;
}

interface FighterActor {
  side: 1 | 2;
  student: StudentRecord;
  power: PowerDefinition;
  rig: ArticulatedCharacterRig;
  ai: FighterAI;

  position: THREE.Vector3;
  velocity: THREE.Vector3;
  facingYaw: number;
  airHeight: number;
  airVelY: number;

  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;

  clip: AnimClip;
  clipTime: number;
  actionLockTimer: number;
  stunTimer: number;
  knockdownTimer: number;
  dodgeInvulnTimer: number;
  shieldTimer: number;
  invisTimer: number;
  speedBuffTimer: number;
  slowDebuffTimer: number;
  blindDebuffTimer: number;
  armorBuffTimer: number;
  counterWindowTimer: number;

  isCharging: boolean;
  chargeTimer: number;
  pendingTech: PowerTechnique | null;
  pendingPropId: string | null;

  meleeHitbox: ActiveMeleeHitbox | null;
  techniqueCooldowns: Record<string, number>;

  kineticCharge: number;
  adaptationStacks: number;
  comboCount: number;
  comboResetTimer: number;
  aiState: AIState;
  aiThought: string;
  activeTechniqueLabel: string | null;
  activeTechniqueTimer: number;

  isKO: boolean;
  isSurrendered: boolean;

  damageDealt: number;
  powerHits: number;

  // Pedro L Magnetismo Lv. 1–100 state
  isLevitating: boolean;
  targetAltitude: number;
  lanceChargeProgress: number;
  metalShieldTimer: number;
  metalShieldHp: number;
  metalShieldMaxHp: number;
  orbitingMetals: THREE.Mesh[];
  pedroArmorTimer: number;
  pedroArmorSupreme: boolean;
  pedroArmorDamage: number;
  pedroSpheresTimer: number;
  pedroUrbanTimer: number;
  pedroPlanetaryTimer: number;
  pedroExhaustionTimer: number;
  pedroCutsceneType: null | 'incandescent_spike' | 'earthquake_iron_sphere';
  pedroCutsceneTimer: number;
  pedroCutsceneDamageDone: boolean;

  // Luke (Não Listado) spatial intangibility state
  intangibleTimer: number;

  // William Duarte (Armadura de Sombras) & Bill (Metamorfose Animal) state
  shadowArmorTimer: number;
  beastForm: BeastForm;
  beastFormTimer: number;
  beastTransformDelay: number;

  // Prof. Jack (Ilimitado), Lee (8 Portões), Malakor (Adaptação Evolutiva), Brutus (Hipertrofia)
  infinityTimer: number;
  gateStage: number;
  gateDrainAccum: number;
  malakorState: MalakorRuntimeState | null;
  muscleStage: number;
  frenzyTimer: number;

  // Clone / Illusion / Summon target focus state & Morkai Mega 1x/battle rule
  focusedCloneId: number | null;
  cloneTargetTimer: number;
  kaijuMegaUsed: boolean;

  // Mistushi — Vínculo Pactual state (4 daily shared charges, exclusive Demon/Angel pacts)
  mistushiPact: MistushiPactForm;
  mistushiCharges: number;
  mistushiTransformTimer: number;
  mistushiTransformDuration: number;
  mistushiTransformTarget: MistushiPactForm;
  mistushiFuryTimer: number;
  mistushiRegenTimer: number;
  mistushiSwitchCooldown: number;
  mistushiManualPact: boolean;

  // Maike — Domínio Dimensional & Titã do Vazio (Nhar'Zul)
  maikeState: MaikeRuntimeState | null;
  maikePrisonMesh?: THREE.Group;

  // Clark Kenny — Superforça & Independent 3D Sunglasses Physics
  clarkState: ClarkRuntimeState | null;
  clarkFloorRipsRemaining: number;

  // Nexus (Rework) — 5 Primordial Passives runtime state
  nexusLastElement: NexusElementKey;
  nexusResonanceStacks: number;
  nexusRegenUsed: number;
  nexusStepDustTimer: number;

  // 40-character real-time 3D Superattack runtime state (resets every battle)
  ultimateUsedThisMatch: boolean;
  ultimateCheckTimer: number;
  ultimateRetryCooldown: number;

  // Independent Ultimate 2 (Despertar de Emergência) runtime state (resets every battle)
  ultimate2: Ultimate2FighterState;

  // Optional debug wireframes
  hurtboxWire: THREE.Mesh;
  hitboxWire: THREE.Mesh;
}

export type FreeCamViewPreset = 'center' | 'panoramic' | 'aerial' | 'low_angle' | 'horizon';

export interface CombatEngineCallbacks {
  onHudUpdate: (snapshot: BattleHudSnapshot) => void;
  onMatchFinish: (summary: MatchSummary, winnerSide: 1 | 2 | 'draw') => void;
  onPactChargeChange?: (studentId: string, remaining: number) => void;
}

// Pre-allocated math helpers for zero GC in tick loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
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

export class CombatEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private orbitControls: OrbitControls;
  private isSoftwareGl: boolean;

  private textures: ArenaTextureSet;
  private arena: BuiltArena;
  private currentArenaId: ArenaId;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private waterRippleAccum = 0;
  private introDuration = 2.0;
  private crowdExcitement = 0.25;
  private vfx: VFXSystem;

  private fighters: [FighterActor, FighterActor] | null = null;
  private callbacks: CombatEngineCallbacks;

  private graphics: GraphicsSettings;
  private cameraMode: CameraMode = 'horizontal';
  private freeCamKeys = new Set<string>();
  private freeCamPadInput = { forward: 0, right: 0, up: 0 };
  private freeCamSpeed = 1.0;
  private freeCamFov = 54;
  private freeCamAutoOrbit = false;
  private freeCamGlide: {
    pos: THREE.Vector3;
    target: THREE.Vector3;
    remaining: number;
  } | null = null;
  private timeScale = 1.0;
  private paused = false;

  private phase: BattleHudSnapshot['phase'] = 'intro';
  private phaseTimer = 0;
  private matchTimer = 99;
  private matchElapsed = 0;
  private hitStopTimer = 0;
  private cameraShake = 0;
  private cinematicZoomTimer = 0;
  private cinematicTarget = new THREE.Vector3();
  private cinematicBanner: string | null = null;
  private cinematicBannerTimer = 0;
  private possessionCutscene: {
    fighterSide: 1 | 2;
    elapsed: number;
    duration: number;
    stageGroup: THREE.Group;
    riftGroup: THREE.Group;
    riftOuter: THREE.Mesh;
    riftInner: THREE.Mesh;
    riftEyesGroup: THREE.Group;
    riftShards: { mesh: THREE.Mesh; angle: number; radius: number; y: number; speed: number }[];
    spiritTitan: VoidTitanSkeleton;
    spiritTextures: THREE.Texture[];
    spotLight: THREE.PointLight;
    savedBgColor: THREE.Color | null;
    savedFogColor: THREE.Color | null;
    actorOrigin: THREE.Vector3;
    forwardDir: THREE.Vector3;
    rightDir: THREE.Vector3;
    actIndex: number;
    title: string;
    subtitle: string;
  } | null = null;
  private pedroUltimateCutscene: {
    fighterSide: 1 | 2;
    type: 'incandescent_spike' | 'earthquake_iron_sphere';
    elapsed: number;
    duration: number;
    stageGroup: THREE.Group;
    cracksGroup: THREE.Group;
    projectileMesh: THREE.Mesh;
    beamMesh: THREE.Mesh;
    impactSphere: THREE.Mesh;
    impactRing: THREE.Mesh;
    spotLight: THREE.PointLight;
    savedBgColor: THREE.Color | null;
    savedFogColor: THREE.Color | null;
    actorOrigin: THREE.Vector3;
    targetOrigin: THREE.Vector3;
    forwardDir: THREE.Vector3;
    rightDir: THREE.Vector3;
    actIndex: number;
    damageApplied: boolean;
    title: string;
    subtitle: string;
  } | null = null;
  private malakorCutscene: {
    fighterSide: 1 | 2;
    enemySide: 1 | 2;
    elapsed: number;
    duration: number;
    realmStage: MalakorTransformationStage;
    savedBackground: THREE.Color | THREE.Texture | null;
    savedFog: THREE.Fog | THREE.FogExp2 | null;
    savedArenaVisible: boolean;
    savedEnemyVisible: boolean;
    savedFov: number;
    actorOrigin: THREE.Vector3;
    forwardDir: THREE.Vector3;
    rightDir: THREE.Vector3;
    actIndex: number;
    title: string;
    subtitle: string;
    dialogue: string | null;
    bannerText: string | null;
  } | null = null;
  private ultimateController!: UltimateCinematicController;
  private emergencyAwakeningBanner: {
    side: 1 | 2;
    fighterName: string;
    title: string;
    colorHex: string;
    timer: number;
  } | null = null;
  private winnerSide: 1 | 2 | 'draw' | null = null;
  private finishReason: BattleHudSnapshot['finishReason'] = null;
  private matchFinishEmitted = false;

  private floatingDamages: FloatingDamageEvent[] = [];
  private combatLog: CombatLogEntry[] = [];
  private nextDamageId = 1;
  private nextLogId = 1;

  private frameId = 0;
  private lastNow = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private renderingSuspended = false;
  private resizeObserver: ResizeObserver | null = null;

  private camPosCurrent = new THREE.Vector3(0, 5.2, 11.2);
  private camLookCurrent = new THREE.Vector3(0, 1.3, 0);

  // Tournament Champion 3D Cutscene state
  private cutsceneRig: ArticulatedCharacterRig | null = null;
  private cutsceneStageGroup: THREE.Group | null = null;
  private cutscenePowerColor = '#fbbf24';
  private cutsceneStudentId: string | null = null;
  private cutsceneElapsed = 0;
  private cutsceneFireworkTimer = 0;

  constructor(
    container: HTMLElement,
    initialGraphics: GraphicsSettings,
    initialArenaId: ArenaId,
    callbacks: CombatEngineCallbacks,
  ) {
    this.container = container;
    this.graphics = { ...initialGraphics };
    this.currentArenaId = initialArenaId;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#101628');
    this.scene.fog = new THREE.FogExp2('#101628', 0.015);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 420);
    this.camera.position.copy(this.camPosCurrent);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Crisp PS1 look!
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    const dom = this.renderer.domElement;
    dom.className = 'w-full h-full block ps1-canvas';
    dom.style.width = '100%';
    dom.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(dom);

    dom.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    const isMobileDevice =
      typeof window !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        Math.min(window.innerWidth, window.innerHeight) <= 640);

    if (!isMobileDevice && !this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.hemiLight = new THREE.HemisphereLight('#8cb3d4', '#26201c', isMobileDevice ? 1.18 : 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffdfb0', 1.65);
    this.keyLight.position.set(8, 14, 7);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -15;
    this.keyLight.shadow.camera.right = 15;
    this.keyLight.shadow.camera.top = 13;
    this.keyLight.shadow.camera.bottom = -13;
    this.keyLight.shadow.bias = -0.0008;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#5ea3c8', 0.8);
    this.rimLight.position.set(-10, 8, -9);
    this.scene.add(this.rimLight);

    this.textures = createArenaTextures();
    this.arena = buildArenaById(this.currentArenaId, this.textures);
    this.applyArenaAtmosphere();
    this.scene.add(this.arena.group);

    this.vfx = new VFXSystem(this.scene);
    preloadMalakorModels();

    this.orbitControls = new OrbitControls(this.camera, dom);
    this.orbitControls.enableDamping = !this.isSoftwareGl;
    this.orbitControls.dampingFactor = 0.08;
    this.orbitControls.minPolarAngle = 0.04;
    this.orbitControls.maxPolarAngle = Math.PI * 0.94;
    this.orbitControls.minDistance = 1.5;
    this.orbitControls.maxDistance = 160;
    this.orbitControls.enablePan = true;
    this.orbitControls.screenSpacePanning = true;
    this.orbitControls.panSpeed = 1.3;
    this.orbitControls.rotateSpeed = 0.85;
    this.orbitControls.zoomSpeed = 1.35;
    this.orbitControls.autoRotate = false;
    this.orbitControls.autoRotateSpeed = 0.85;
    this.orbitControls.target.set(0, 1.3, 0);
    this.orbitControls.enabled = false;
    // Cancel active view glide if the user grabs the camera manually
    this.orbitControls.addEventListener('start', () => {
      this.freeCamGlide = null;
    });

    this.ultimateController = new UltimateCinematicController(this.scene, this.camera, {
      onApplyDamage: (attackerSide, defenderSide, exactDamage, def) => {
        if (!this.fighters) return;
        const attacker = this.fighters[attackerSide - 1];
        const defender = this.fighters[defenderSide - 1];
        if (!attacker || !defender || defender.isKO || defender.isSurrendered) return;
        // Exact Max-HP superattack damage: ZERO strength/level/rarity/crit/defense/shield multipliers!
        defender.hp = Math.max(0, defender.hp - exactDamage);
        attacker.damageDealt += Math.round(exactDamage);
        attacker.powerHits += 1;
        this.crowdExcitement = 1.0;
        if (defender.hp <= 0) {
          defender.isKO = true;
          defender.clip = 'ko';
          defender.clipTime = 0;
        }
        this.pushLog(attacker.student.name, `${def.title}!`, 'power');
      },
      onSfx: () => {
        // Audio cues & dramatic silence windows are orchestrated by UltimateAudioController
      },
      onTemporaryArenaCrater: (pos, radius, colorHex) => {
        this.vfx.spawnExplosion(pos.clone().setY(0.8), colorHex, '#ffffff', 2.4);
        this.arena.spawnImpactDecal?.(pos.x, pos.z, radius * 0.72, 'crater');
      },
      setOriginalArenaVisible: (visible: boolean) => {
        this.arena.group.visible = visible;
        this.keyLight.visible = visible;
        this.rimLight.visible = visible;
        this.hemiLight.visible = visible;
      },
      onComplete: () => {
        if (this.fighters) {
          this.fighters[0].ultimate2.ultimate2Active = false;
          this.fighters[1].ultimate2.ultimate2Active = false;
        }
        this.resetFightersPositionsAfterUltimate();
        this.camPosCurrent.copy(this.camera.position);
        this.emitHud();
      },
    });

    this.applyGraphicsSettings(this.graphics);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleFreeCamKeyDown);
    window.addEventListener('keyup', this.handleFreeCamKeyUp);
    window.addEventListener('blur', this.handleFreeCamBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.handleResize();

    if (!this.isSoftwareGl && !isMobileDevice) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastNow = performance.now();
    this.startLoop();
  }

  public isSoftwareWebGL(): boolean {
    return this.isSoftwareGl;
  }

  public setRenderingSuspended(suspended: boolean): void {
    if (this.renderingSuspended === suspended) return;
    this.renderingSuspended = suspended;
    if (!suspended) {
      this.lastNow = performance.now();
    }
  }

  private handleVisibilityChange = (): void => {
    if (!document.hidden) {
      this.lastNow = performance.now();
    }
  };

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    this.graphics = { ...settings };
    const quality = settings.quality || 'high';
    soundSynth.enabled = settings.soundEnabled;
    ps1ShaderUniforms.uJitterEnabled.value = settings.vertexJitter ? 1.0 : 0.0;

    // 4-tier graphics quality scaling (Baixo / Médio / Alto / Ultra), preserving software GL & mobile RAM guard
    const isMobileDevice =
      typeof window !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        Math.min(window.innerWidth, window.innerHeight) <= 640);
    const allowShadows = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.renderer.shadowMap.type =
      !isMobileDevice && (quality === 'high' || quality === 'ultra')
        ? THREE.PCFSoftShadowMap
        : THREE.BasicShadowMap;
    this.keyLight.castShadow = allowShadows;
    if (allowShadows) {
      const smSize = isMobileDevice
        ? 512
        : quality === 'ultra'
          ? 2048
          : quality === 'high'
            ? 1024
            : 512;
      if (this.keyLight.shadow.mapSize.width !== smSize) {
        this.keyLight.shadow.mapSize.set(smSize, smSize);
        if (this.keyLight.shadow.map) {
          this.keyLight.shadow.map.dispose();
          this.keyLight.shadow.map = null;
        }
      }
    }
    this.arena.applyQuality?.(quality);

    this.handleResize();
    if (this.fighters) {
      for (const f of this.fighters) {
        f.hurtboxWire.visible = settings.showHitboxes;
      }
    }
  }

  private handleFreeCamKeyDown = (e: KeyboardEvent): void => {
    if (this.cameraMode !== 'orbit') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'KeyQ' ||
      code === 'KeyE' ||
      code === 'KeyC' ||
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.freeCamKeys.add(code);
      this.freeCamGlide = null;
      if (code === 'Space' || code.startsWith('Arrow')) {
        e.preventDefault();
      }
    } else if (code === 'KeyR') {
      this.setFreeCamView('panoramic');
    } else if (code === 'KeyT') {
      this.setFreeCamAutoOrbit(!this.freeCamAutoOrbit);
    }
  };

  private handleFreeCamKeyUp = (e: KeyboardEvent): void => {
    this.freeCamKeys.delete(e.code);
  };

  private handleFreeCamBlur = (): void => {
    this.freeCamKeys.clear();
    this.freeCamPadInput.forward = 0;
    this.freeCamPadInput.right = 0;
    this.freeCamPadInput.up = 0;
  };

  public setCameraMode(mode: CameraMode): void {
    const wasOrbit = this.cameraMode === 'orbit';
    this.cameraMode = mode;
    const isOrbit = mode === 'orbit';
    this.orbitControls.enabled = isOrbit;
    this.freeCamKeys.clear();
    this.freeCamPadInput.forward = 0;
    this.freeCamPadInput.right = 0;
    this.freeCamPadInput.up = 0;
    this.freeCamGlide = null;

    if (isOrbit && !wasOrbit) {
      // Smoothly preserve current framing and widen FOV slightly for scenic map viewing
      this.orbitControls.target.copy(this.camLookCurrent);
      this.orbitControls.autoRotate = this.freeCamAutoOrbit;
      this.camera.fov = this.freeCamFov;
      this.camera.updateProjectionMatrix();
      this.orbitControls.update();
    } else if (!isOrbit && wasOrbit) {
      this.orbitControls.autoRotate = false;
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.camPosCurrent.copy(this.camera.position);
      this.camLookCurrent.copy(this.orbitControls.target);
    }
  }

  public setFreeCamAutoOrbit(enabled: boolean): void {
    this.freeCamAutoOrbit = enabled;
    if (this.cameraMode === 'orbit') {
      this.orbitControls.autoRotate = enabled;
    }
  }

  public setFreeCamFov(fov: number): void {
    this.freeCamFov = THREE.MathUtils.clamp(fov, 30, 82);
    if (this.cameraMode === 'orbit') {
      this.camera.fov = this.freeCamFov;
      this.camera.updateProjectionMatrix();
    }
  }

  public setFreeCamSpeed(speed: number): void {
    this.freeCamSpeed = THREE.MathUtils.clamp(speed, 0.4, 3.5);
  }

  public setFreeCamInput(patch: Partial<{ forward: number; right: number; up: number }>): void {
    if (patch.forward !== undefined) this.freeCamPadInput.forward = patch.forward;
    if (patch.right !== undefined) this.freeCamPadInput.right = patch.right;
    if (patch.up !== undefined) this.freeCamPadInput.up = patch.up;
    if (
      this.freeCamPadInput.forward !== 0 ||
      this.freeCamPadInput.right !== 0 ||
      this.freeCamPadInput.up !== 0
    ) {
      this.freeCamGlide = null;
    }
  }

  public setFreeCamView(preset: FreeCamViewPreset): void {
    if (this.cameraMode !== 'orbit') {
      this.setCameraMode('orbit');
    }
    const maxSpan = Math.max(
      Math.abs(this.arena.bounds.minX),
      Math.abs(this.arena.bounds.maxX),
      Math.abs(this.arena.bounds.minZ),
      Math.abs(this.arena.bounds.maxZ),
    );
    const pos = new THREE.Vector3();
    const target = new THREE.Vector3(0, 2.2, 0);

    if (preset === 'center') {
      pos.set(0, 5.2, maxSpan * 0.85 + 7);
      target.set(0, 1.8, 0);
    } else if (preset === 'panoramic') {
      // Elevated 3/4 wide showcase showing both the arena ring and the 360-degree 3D skyline/horizon
      pos.set(maxSpan * 1.45, 16.5, maxSpan * 1.75 + 10);
      target.set(0, 4.2, -maxSpan * 0.35);
    } else if (preset === 'aerial') {
      // High bird's-eye overview of the whole 3D map
      pos.set(0, Math.max(38, maxSpan * 2.4), maxSpan * 1.35 + 14);
      target.set(0, 0, -4);
    } else if (preset === 'low_angle') {
      // Dramatic ground-level upward look to admire skyscrapers, arches, waterfalls, or Titan Nhar'Zul!
      pos.set(-maxSpan * 0.52, 1.85, maxSpan * 0.68);
      target.set(0, 11.5, -maxSpan * 1.8);
    } else {
      // 'horizon': Far scenic vista pulling well outside the ring for full 360-degree backdrop scale
      const isIndoor = this.currentArenaId === 'industrial' || this.currentArenaId === 'campo_treinamento';
      if (isIndoor) {
        pos.set(maxSpan * 0.92, 11.2, maxSpan * 0.95);
        target.set(0, 6.2, -maxSpan * 0.65);
      } else {
        pos.set(-maxSpan * 2.1, 22, maxSpan * 2.4 + 18);
        target.set(0, 8.5, -maxSpan * 0.8);
      }
    }

    this.freeCamGlide = { pos, target, remaining: 1.05 };
  }

  private updateFreeCamera(dt: number): void {
    // 1. Smoothly glide toward selected viewpoint preset if active
    if (this.freeCamGlide) {
      const k = 6.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.freeCamGlide.pos.x, k, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.freeCamGlide.pos.y, k, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.freeCamGlide.pos.z, k, dt);
      this.orbitControls.target.x = THREE.MathUtils.damp(this.orbitControls.target.x, this.freeCamGlide.target.x, k, dt);
      this.orbitControls.target.y = THREE.MathUtils.damp(this.orbitControls.target.y, this.freeCamGlide.target.y, k, dt);
      this.orbitControls.target.z = THREE.MathUtils.damp(this.orbitControls.target.z, this.freeCamGlide.target.z, k, dt);
      this.freeCamGlide.remaining -= dt;
      if (
        this.freeCamGlide.remaining <= 0 ||
        (this.camera.position.distanceTo(this.freeCamGlide.pos) < 0.08 &&
          this.orbitControls.target.distanceTo(this.freeCamGlide.target) < 0.08)
      ) {
        this.freeCamGlide = null;
      }
    }

    // 2. Smooth WASD / Arrow / Q-E / On-Screen D-Pad free-fly movement
    let forwardInput = this.freeCamPadInput.forward;
    let rightInput = this.freeCamPadInput.right;
    let upInput = this.freeCamPadInput.up;

    if (this.freeCamKeys.has('KeyW') || this.freeCamKeys.has('ArrowUp')) forwardInput += 1;
    if (this.freeCamKeys.has('KeyS') || this.freeCamKeys.has('ArrowDown')) forwardInput -= 1;
    if (this.freeCamKeys.has('KeyD') || this.freeCamKeys.has('ArrowRight')) rightInput += 1;
    if (this.freeCamKeys.has('KeyA') || this.freeCamKeys.has('ArrowLeft')) rightInput -= 1;
    if (this.freeCamKeys.has('KeyE') || this.freeCamKeys.has('Space')) upInput += 1;
    if (this.freeCamKeys.has('KeyQ') || this.freeCamKeys.has('KeyC')) upInput -= 1;

    if (forwardInput !== 0 || rightInput !== 0 || upInput !== 0) {
      const turbo =
        this.freeCamKeys.has('ShiftLeft') || this.freeCamKeys.has('ShiftRight') ? 2.75 : 1.0;
      const moveDist = 20 * this.freeCamSpeed * turbo * dt;

      // Camera forward & right projected cleanly for intuitive flight
      this.camera.getWorldDirection(_vA);
      _vB.crossVectors(_vA, this.camera.up).normalize();
      _vC.set(0, 0, 0);
      if (forwardInput !== 0) _vC.addScaledVector(_vA, Math.sign(forwardInput) * moveDist);
      if (rightInput !== 0) _vC.addScaledVector(_vB, Math.sign(rightInput) * moveDist);
      if (upInput !== 0) _vC.y += Math.sign(upInput) * moveDist * 0.85;

      this.camera.position.add(_vC);
      this.orbitControls.target.add(_vC);
    }

    this.orbitControls.autoRotate = this.freeCamAutoOrbit;
    this.orbitControls.update();

    // 3. Smart arena floor & sky-dome bounds so you can explore freely without falling outside the sky dome
    const minY =
      this.currentArenaId === 'rooftop_academy'
        ? -26
        : this.currentArenaId === 'dimensao_vazio'
          ? -16
          : 0.45;
    if (this.camera.position.y < minY) {
      this.camera.position.y = minY;
    }
    if (this.camera.position.y > 145) {
      this.camera.position.y = 145;
    }
    const maxRadius = 215;
    const horizLen = Math.hypot(this.camera.position.x, this.camera.position.z);
    if (horizLen > maxRadius) {
      const sc = maxRadius / horizLen;
      this.camera.position.x *= sc;
      this.camera.position.z *= sc;
    }
  }

  public setTimeScale(scale: number): void {
    this.timeScale = scale;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public setArena(arenaId: ArenaId): void {
    this.currentArenaId = arenaId;
    this.resetArenaProps();
  }

  /**
   * Manually commands Mistushi to transform into Pacto Demoníaco or Pacto Angelical during battle.
   * Respects the 4 daily charges, never allows simultaneous pacts, and preserves HP %.
   */
  public commandMistushiPact(side: 1 | 2, targetPact: 'demon' | 'angel'): boolean {
    if (!this.fighters || (this.phase !== 'fighting' && this.phase !== 'intro')) return false;
    const f = this.fighters[side - 1];
    if (!f || f.power.id !== 'vinculo_pactual' || f.isKO || f.isSurrendered) return false;
    return this.triggerMistushiPact(f, targetPact, true);
  }

  public setMistushiManualMode(side: 1 | 2, manual: boolean): void {
    if (!this.fighters) return;
    const f = this.fighters[side - 1];
    if (!f || f.power.id !== 'vinculo_pactual') return;
    f.mistushiManualPact = manual;
    this.emitHud();
  }

  /**
   * Called ONLY when a new in-game day begins to restore Mistushi's 4 daily charges.
   */
  public restoreMistushiDailyCharges(): void {
    if (!this.fighters) return;
    for (const f of this.fighters) {
      if (f.power.id === 'vinculo_pactual') {
        f.mistushiCharges = 4;
        this.pushLog(
          f.student.name,
          'Novo dia iniciado! As 4 cargas espirituais do Vínculo Pactual foram restauradas!',
          'system',
        );
      }
    }
    this.emitHud();
  }

  /**
   * Manually triggers Maike's paused 3D Possessão Suprema cutscene (Nhar'Zul emerging from Void & possessing Maike) — strictly Level 100!
   */
  public commandMaikePossession(side: 1 | 2): boolean {
    if (!this.fighters || (this.phase !== 'fighting' && this.phase !== 'intro')) return false;
    if (this.possessionCutscene) return false;
    const f = this.fighters[side - 1];
    if (!f || !f.maikeState || f.isKO || f.isSurrendered) return false;
    return this.startMaikePossessionCutscene(f);
  }

  /**
   * Manually triggers Pedro L's paused 4-act 3D anime cutscene (Lv.60 Ponta Incandescente Suprema or Lv.80 Terremoto & Esfera de Ferro).
   */
  public commandTriggerUltimate(side: 1 | 2): boolean {
    if (!this.fighters || this.phase !== 'fighting') return false;
    if (
      this.ultimateController.isActive() ||
      this.possessionCutscene ||
      this.pedroUltimateCutscene ||
      this.malakorCutscene
    ) {
      return false;
    }
    const attacker = side === 1 ? this.fighters[0] : this.fighters[1];
    const defender = side === 1 ? this.fighters[1] : this.fighters[0];
    if (attacker.isKO || attacker.isSurrendered || defender.isKO || defender.isSurrendered) {
      return false;
    }
    if (attacker.student.ultimateEnabled === false) return false;
    if (attacker.ultimateUsedThisMatch) return false;
    const reqLevel = getUltimateUnlockLevel(attacker.student.id);
    if ((attacker.student.level || 1) < reqLevel) return false;
    if (this.paused) {
      this.setPaused(false);
    }
    return this.startSuperattackCutscene(attacker, defender);
  }

  /**
   * Independent manual activation for Ultimate 2 (Despertar de Emergência).
   * Available from Level 1 after losing 1 full health bar, 1x per battle, does NOT consume Ultimate 1 energy!
   */
  public commandTriggerUltimate2(side: 1 | 2): boolean {
    if (!this.fighters || this.phase !== 'fighting') return false;
    const attacker = side === 1 ? this.fighters[0] : this.fighters[1];
    const defender = side === 1 ? this.fighters[1] : this.fighters[0];
    const anyCinematic =
      this.ultimateController.isActive() ||
      Boolean(this.possessionCutscene) ||
      Boolean(this.pedroUltimateCutscene) ||
      Boolean(this.malakorCutscene);
    const malakorReadyForU2 =
      !attacker.malakorState ||
      (attacker.malakorState.form === 'TRANSFORMADO' && attacker.malakorState.firstBarDestroyed);
    const compatible =
      malakorReadyForU2 &&
      !attacker.maikeState?.isTransforming &&
      defender.maikeState?.trappedOpponent?.targetId !== attacker.student.id;

    if (
      !Ultimate2System.canActivate({
        state: attacker.ultimate2,
        attackerAlive: !attacker.isKO && !attacker.isSurrendered && attacker.hp > 0,
        defenderAlive: !defender.isKO && !defender.isSurrendered && defender.hp > 0,
        anyCinematicActive: anyCinematic,
        compatibleCombatState: compatible,
      })
    ) {
      return false;
    }

    if (this.paused) {
      this.setPaused(false);
    }
    return this.startUltimate2Cutscene(attacker, defender);
  }

  public commandPedroUltimate(
    side: 1 | 2,
    type: 'incandescent_spike' | 'earthquake_iron_sphere',
  ): boolean {
    if (!this.fighters || (this.phase !== 'fighting' && this.phase !== 'intro')) return false;
    if (this.possessionCutscene || this.pedroUltimateCutscene || this.malakorCutscene) return false;
    const f = this.fighters[side - 1];
    if (!f || f.power.id !== 'magnetismo' || f.isKO || f.isSurrendered) return false;
    const lv = f.student.level || 1;
    if (type === 'incandescent_spike') {
      if (lv < PEDRO_L_CONFIG.unlocks.incandescentSpike) return false;
      if (f.hp / Math.max(1, f.maxHp) > PEDRO_L_CONFIG.lowHpThreshold) return false;
      if (f.energy < 35) return false;
      f.energy = Math.max(0, f.energy - 35);
    } else {
      if (lv < PEDRO_L_CONFIG.unlocks.earthquakeIronSphere) return false;
      if (f.energy < 45) return false;
      f.energy = Math.max(0, f.energy - 45);
    }
    return this.startPedroUltimateCutscene(f, type);
  }

  /**
   * Allows skipping the active paused 3D cutscene (Maike's Possession, Pedro L's Ultimate, or Malakor's Reafirmação Suprema).
   */
  public skipMaikePossessionCutscene(): void {
    if (this.ultimateController.isActive()) {
      this.ultimateController.skip();
      return;
    }
    if (this.malakorCutscene) {
      this.finishMalakorCutscene();
      return;
    }
    if (this.pedroUltimateCutscene) {
      this.finishPedroUltimateCutscene();
      return;
    }
    if (!this.possessionCutscene) return;
    this.finishMaikePossessionCutscene();
  }

  private startMaikePossessionCutscene(f: FighterActor): boolean {
    if (!f.maikeState || this.possessionCutscene || this.malakorCutscene || this.ultimateController.isActive() || this.matchElapsed < 22) return false;
    const m = f.maikeState;
    m.baseMaxHp = f.maxHp;
    m.hp = f.hp;
    m.maxHp = f.maxHp;
    if (!beginPossession(m)) return false;

    this.clearBattlePowersForCutscene();
    this.resetFightersPositionsAfterUltimate();

    const actorOrigin = f.position.clone();
    actorOrigin.y = 0;
    const forwardDir = new THREE.Vector3(Math.sin(f.facingYaw), 0, Math.cos(f.facingYaw)).normalize();
    const rightDir = new THREE.Vector3(forwardDir.z, 0, -forwardDir.x).normalize();

    const stageGroup = new THREE.Group();
    stageGroup.name = 'NharZul_Possession_Cutscene_Stage';

    // Colossal Swirling Void Dimension Rift 4.6m behind Maike
    const riftGroup = new THREE.Group();
    const riftPos = actorOrigin.clone().addScaledVector(forwardDir, -4.6);
    riftGroup.position.set(riftPos.x, 2.75, riftPos.z);
    riftGroup.lookAt(actorOrigin.x, 2.75, actorOrigin.z);
    riftGroup.scale.setScalar(0.05);

    const voidCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.65, 22),
      new THREE.MeshBasicMaterial({ color: '#04010a', side: THREE.DoubleSide }),
    );
    const voidInnerGlow = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.75, 22),
      new THREE.MeshBasicMaterial({
        color: '#6b21a8',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    voidInnerGlow.position.z = 0.03;

    const riftOuter = new THREE.Mesh(
      new THREE.TorusGeometry(2.85, 0.24, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#a000ff', transparent: true, opacity: 0.94 }),
    );
    const riftInner = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.16, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#f080ff', transparent: true, opacity: 0.92 }),
    );
    riftInner.position.z = 0.06;

    // Two Giant Glowing Magenta Eyes peering out from the Void Dimension!
    const riftEyesGroup = new THREE.Group();
    riftEyesGroup.position.set(0, 0.35, 0.12);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#f080ff' });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.08), eyeMat);
    eyeL.position.set(-0.78, 0, 0);
    eyeL.rotation.z = -0.22;
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.08), eyeMat);
    eyeR.position.set(0.78, 0, 0);
    eyeR.rotation.z = 0.22;
    riftEyesGroup.add(eyeL, eyeR);

    // Floating dark obsidian void shards orbiting the dimensional rift
    const riftShards: { mesh: THREE.Mesh; angle: number; radius: number; y: number; speed: number }[] = [];
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#1b0d2e',
      emissive: '#a000ff',
      emissiveIntensity: 1.15,
      flatShading: true,
    });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const rad = 2.95 + (i % 3) * 0.45;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + (i % 2) * 0.16, 0), shardMat);
      shard.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.2);
      riftGroup.add(shard);
      riftShards.push({ mesh: shard, angle: ang, radius: rad, y: 0, speed: 1.4 + (i % 4) * 0.45 });
    }
    riftGroup.add(voidCore, voidInnerGlow, riftOuter, riftInner, riftEyesGroup);
    stageGroup.add(riftGroup);

    // Separate 5.00m Emerging Nhar'Zul Monster Rig that physically walks/lunges OUT of the Void Rift and plunges INTO Maike!
    const spiritTextures: THREE.Texture[] = [];
    const spiritTitan = buildVoidTitanRig(spiritTextures);
    spiritTitan.root.visible = false;
    spiritTitan.root.position.set(riftPos.x, 0, riftPos.z);
    spiritTitan.root.rotation.y = f.facingYaw;
    spiritTitan.fissureMat.emissiveIntensity = 3.4;
    spiritTitan.crystalMat.emissiveIntensity = 2.8;
    stageGroup.add(spiritTitan.root);

    // Dramatic Void Purple Spotlight illuminating the Rift & Maike
    const spotLight = new THREE.PointLight('#c026d3', 34, 24, 1.3);
    spotLight.position.set(
      actorOrigin.x - forwardDir.x * 1.8,
      4.5,
      actorOrigin.z - forwardDir.z * 1.8,
    );
    stageGroup.add(spotLight);

    // Temporarily plunge scene sky/fog into deep Void Purple atmosphere
    const savedBgColor = this.scene.background instanceof THREE.Color ? this.scene.background.clone() : null;
    const savedFogColor = this.scene.fog instanceof THREE.Fog ? this.scene.fog.color.clone() : null;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set('#080314');
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set('#080314');
    }

    this.scene.add(stageGroup);

    this.possessionCutscene = {
      fighterSide: f.side,
      elapsed: 0,
      duration: 6.2,
      stageGroup,
      riftGroup,
      riftOuter,
      riftInner,
      riftEyesGroup,
      riftShards,
      spiritTitan,
      spiritTextures,
      spotLight,
      savedBgColor,
      savedFogColor,
      actorOrigin,
      forwardDir,
      rightDir,
      actIndex: 0,
      title: "POSSESSÃO SUPREMA · NHAR'ZUL",
      subtitle: 'Uma fenda colossal da Dimensão do Vazio se rasga atrás de Maike...',
    };

    f.velocity.set(0, 0, 0);
    f.airHeight = 0;
    this.cameraShake = 0.4;
    this.vfx.spawnExplosion(riftPos.clone().setY(2.6), '#a000ff', '#e040ff', 2.8);
    soundSynth.playPowerCast('area');
    this.pushLog(
      f.student.name,
      "CUTSCENE · Nível 100: A fenda da Dimensão do Vazio se abriu — Nhar'Zul está emergindo para possuir Maike!",
      'power',
    );
    this.emitHud();
    return true;
  }

  private clearPossessionCutsceneVisuals(): void {
    const cs = this.possessionCutscene;
    if (!cs) return;
    if (cs.savedBgColor && this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(cs.savedBgColor);
    }
    if (cs.savedFogColor && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(cs.savedFogColor);
    }
    this.scene.remove(cs.stageGroup);
    cs.stageGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    for (const tex of cs.spiritTextures) tex.dispose();
    this.possessionCutscene = null;
  }

  private finishMaikePossessionCutscene(): void {
    const cs = this.possessionCutscene;
    if (!cs || !this.fighters) {
      this.clearPossessionCutsceneVisuals();
      return;
    }
    const f = this.fighters[cs.fighterSide - 1];
    const m = f?.maikeState;
    this.clearPossessionCutsceneVisuals();

    if (f && m) {
      const hpRatioBefore = f.maxHp > 0 ? f.hp / f.maxHp : 1;
      m.hp = f.hp;
      m.maxHp = f.maxHp;
      updateTransformation(m, 10000);
      // Apply non-stacking 10x HP boost cleanly preserving exact HP %!
      f.maxHp = m.maxHp;
      f.hp = Math.max(1, Math.round(f.maxHp * hpRatioBefore));
      m.hp = f.hp;
      f.clip = 'titan_roar';
      f.clipTime = 0;
      f.actionLockTimer = 0.55;
      this.cameraShake = 0.72;
      this.cinematicBanner = "TITÃ DO VAZIO · NHAR'ZUL (5,00 M · 10× VIDA)!";
      this.cinematicBannerTimer = 2.8;
      this.vfx.spawnExplosion(f.position.clone().setY(2.6), '#a000ff', '#f080ff', 4.2);
      this.spawnFloatingText(
        f.position.clone().setY(4.4),
        `10× VIDA (${Math.round(f.hp)}/${Math.round(f.maxHp)})!`,
        '#f080ff',
        true,
      );
      soundSynth.playPowerCast('area');
      this.pushLog(
        f.student.name,
        `POSSESSÃO CONCLUÍDA! Nhar'Zul (5,00 m) assumiu o corpo de Maike com 10× Vida (${Math.round(f.maxHp)} HP), 10× Força, 3× Resistência e 1,5× Velocidade!`,
        'power',
      );
    }
    this.emitHud();
  }

  private updatePossessionCutscene(rawDt: number): void {
    const cs = this.possessionCutscene;
    if (!cs || !this.fighters) return;
    const f = this.fighters[cs.fighterSide - 1];
    const m = f?.maikeState;
    if (!f || !m) {
      this.clearPossessionCutsceneVisuals();
      return;
    }

    cs.elapsed += rawDt;
    const t = cs.elapsed;
    const dur = cs.duration;
    const progress = THREE.MathUtils.clamp(t / dur, 0, 1);

    // Keep Void Rift spinning & obsidian shards orbiting throughout cutscene
    cs.riftOuter.rotation.z += rawDt * 4.4;
    cs.riftInner.rotation.z -= rawDt * 6.2;
    for (const s of cs.riftShards) {
      s.angle += rawDt * s.speed;
      s.mesh.position.set(
        Math.cos(s.angle) * s.radius,
        Math.sin(s.angle) * s.radius,
        0.25 + Math.sin(t * 4 + s.angle) * 0.25,
      );
      s.mesh.rotation.x += rawDt * 2.5;
      s.mesh.rotation.y += rawDt * 3.1;
    }

    const riftWorldPos = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, -4.6);

    // ACT 1 (0.00 -> 1.35s): Giant Void Rift tears open behind trembling Maike, glowing eyes appear!
    if (t < 1.35) {
      const a1 = t / 1.35;
      cs.title = "DIMENSÃO DO VAZIO · A FENDA SE ABRE";
      cs.subtitle = "Uma fenda dimensional colossal se abre atrás de Maike — os olhos de Nhar'Zul despertam no abismo!";
      cs.riftGroup.scale.setScalar(THREE.MathUtils.lerp(0.06, 1.15, Math.min(1, a1 * 1.25)));
      cs.riftEyesGroup.visible = a1 > 0.25;
      cs.riftEyesGroup.scale.setScalar(0.85 + Math.sin(t * 14) * 0.16);
      cs.spiritTitan.root.visible = false;
      m.transformProgress = a1 * 0.14;
      m.humanExpression = 'medo';

      // Camera frames Maike in foreground & giant swirling Void Rift opening behind him
      const camPos = cs.actorOrigin
        .clone()
        .addScaledVector(cs.forwardDir, 4.4)
        .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(1.4, 2.3, a1));
      camPos.y = THREE.MathUtils.lerp(1.45, 2.05, a1);
      const camLook = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, -1.6);
      camLook.y = 1.85;
      this.camera.position.lerp(camPos, 1 - Math.exp(-5.5 * rawDt));
      this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
      this.camera.lookAt(this.camLookCurrent);
    }
    // ACT 2 (1.35 -> 2.85s): 5.00m Monster Nhar'Zul physically steps & lunges OUT of the Void Rift!
    else if (t < 2.85) {
      const a2 = (t - 1.35) / 1.5;
      if (cs.actIndex < 1) {
        cs.actIndex = 1;
        this.cameraShake = 0.55;
        this.vfx.spawnExplosion(riftWorldPos.clone().setY(2.6), '#a000ff', '#f080ff', 3.4);
        soundSynth.playHit(true);
      }
      cs.title = "NHAR'ZUL EMERGE DO VAZIO";
      cs.subtitle = "O Titã ancestral atravessa a fenda dimensional e avança faminto sobre Maike!";
      cs.riftGroup.scale.setScalar(1.22 + Math.sin(t * 10) * 0.08);
      cs.riftEyesGroup.visible = false;
      cs.spiritTitan.root.visible = true;

      // Monster lunges out of the Void Rift from 4.6m behind -> 1.45m right behind Maike's back!
      const eased = 1 - Math.pow(1 - a2, 1.8);
      const distBehind = THREE.MathUtils.lerp(4.6, 1.45, eased);
      const spiritPos = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, -distBehind);
      cs.spiritTitan.root.position.set(spiritPos.x, 0, spiritPos.z);
      cs.spiritTitan.root.scale.setScalar(THREE.MathUtils.lerp(0.58, 1.04, eased));
      for (const mat of cs.spiritTitan.titanMaterials) {
        mat.transparent = false;
        mat.opacity = 1.0;
      }
      animateVoidTitanSkeleton(
        cs.spiritTitan,
        a2 < 0.65 ? 'run' : 'grab',
        t,
        t,
        rawDt,
        0,
        'sorriso_monstruoso',
        false,
      );
      // Outstretched clawed arms reaching hungrily toward Maike
      cs.spiritTitan.leftShoulder.rotation.x = -1.65;
      cs.spiritTitan.rightShoulder.rotation.x = -1.65;
      cs.spiritTitan.jaw.rotation.x = 0.58;

      m.transformProgress = THREE.MathUtils.lerp(0.14, 0.21, a2);
      m.humanExpression = 'medo';

      if (Math.random() < 0.55) {
        this.vfx.spawnTrailParticle(
          spiritPos.clone().setY(1.2 + Math.random() * 3.4),
          '#e040ff',
          0.95,
        );
      }

      // Dramatic low-angle side sweep showing towering 5m Nhar'Zul looming right over 1.75m Maike!
      const camPos = cs.actorOrigin
        .clone()
        .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(5.8, 4.9, a2))
        .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(2.2, 3.2, a2));
      camPos.y = THREE.MathUtils.lerp(1.35, 2.25, a2);
      const camLook = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, -1.5);
      camLook.y = 2.35;
      this.camera.position.lerp(camPos, 1 - Math.exp(-5.0 * rawDt));
      this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
      this.camera.lookAt(this.camLookCurrent);
    }
    // ACT 3 (2.85 -> 4.15s): Nhar'Zul plunges straight INTO Maike's body to possess him!
    else if (t < 4.15) {
      const a3 = (t - 2.85) / 1.3;
      if (cs.actIndex < 2) {
        cs.actIndex = 2;
        this.cameraShake = 0.68;
        this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(1.6), '#a000ff', '#f080ff', 3.0);
        soundSynth.playPowerCast('teleport');
      }
      cs.title = "POSSESSÃO DO CORPO";
      cs.subtitle = "Nhar'Zul invade o corpo de Maike! Seus olhos brilham em púrpura enquanto ele levita no vórtice!";
      cs.riftGroup.scale.setScalar(THREE.MathUtils.lerp(1.2, 0.75, a3));
      cs.spiritTitan.root.visible = a3 < 0.92;

      // Monster surges straight into Maike's chest/body, turning ethereal translucent violet energy as he merges!
      const mergeEase = Math.pow(a3, 1.35);
      const distBehind = THREE.MathUtils.lerp(1.45, 0.0, mergeEase);
      const spiritPos = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, -distBehind);
      cs.spiritTitan.root.position.set(spiritPos.x, mergeEase * 0.85, spiritPos.z);
      cs.spiritTitan.root.scale.setScalar(THREE.MathUtils.lerp(1.04, 0.28, mergeEase));
      const spiritAlpha = Math.max(0.05, 1.0 - mergeEase * 0.95);
      for (const mat of cs.spiritTitan.titanMaterials) {
        if (!mat.transparent) {
          mat.transparent = true;
          mat.needsUpdate = true;
        }
        mat.opacity = spiritAlpha;
      }
      animateVoidTitanSkeleton(cs.spiritTitan, 'grab', t, t, rawDt, 0, 'rugido', false);

      // Drive Maike's Stage 2 levitation + glowing possessed purple eyes!
      m.transformProgress = THREE.MathUtils.lerp(0.22, 0.45, a3);

      if (Math.random() < 0.78) {
        this.vfx.spawnTrailParticle(
          cs.actorOrigin.clone().add(
            new THREE.Vector3((Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 2.6, (Math.random() - 0.5) * 2.2),
          ),
          Math.random() > 0.35 ? '#f080ff' : '#a000ff',
          0.9,
        );
      }

      // Dramatic tight orbital close-up spinning around Maike as Nhar'Zul merges inside him!
      const orbitAng = f.facingYaw + a3 * Math.PI * 1.15;
      const camPos = new THREE.Vector3(
        cs.actorOrigin.x + Math.sin(orbitAng) * 3.85,
        THREE.MathUtils.lerp(1.85, 2.45, a3),
        cs.actorOrigin.z + Math.cos(orbitAng) * 3.85,
      );
      const camLook = cs.actorOrigin.clone();
      camLook.y = 1.85;
      this.camera.position.lerp(camPos, 1 - Math.exp(-6.5 * rawDt));
      this.camLookCurrent.lerp(camLook, 1 - Math.exp(-7.0 * rawDt));
      this.camera.lookAt(this.camLookCurrent);
    }
    // ACT 4 (4.15 -> 5.35s): Explosive transformation into the real 5.00m Titã do Vazio!
    else if (t < 5.35) {
      const a4 = (t - 4.15) / 1.2;
      if (cs.actIndex < 3) {
        cs.actIndex = 3;
        this.cameraShake = 0.85;
        this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(2.2), '#a000ff', '#f080ff', 4.4);
        soundSynth.playHit(true);
      }
      cs.title = "DESPERTAR DO TITÃ DO VAZIO (5,00 M)";
      cs.subtitle = "A armadura de obsidiana, cristais roxos e fissuras do Vazio explodem — o Titã cresce até 5 metros!";
      cs.spiritTitan.root.visible = false;
      cs.riftGroup.scale.setScalar(THREE.MathUtils.lerp(0.75, 0.25, a4));

      // Drive Maike's Stage 3 crouched-to-5.00m Titan emergence!
      m.transformProgress = THREE.MathUtils.lerp(0.46, 0.78, a4);

      if (Math.random() < 0.75) {
        this.vfx.spawnTrailParticle(
          cs.actorOrigin.clone().add(
            new THREE.Vector3((Math.random() - 0.5) * 3.2, 0.4 + Math.random() * 4.5, (Math.random() - 0.5) * 3.2),
          ),
          '#e040ff',
          1.1,
        );
      }

      // Heroic low-angle pullback revealing the full towering 5.00m colossus!
      const camPos = cs.actorOrigin
        .clone()
        .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(5.2, 9.6, a4))
        .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(1.6, 2.8, a4));
      camPos.y = THREE.MathUtils.lerp(1.5, 2.7, a4);
      const camLook = cs.actorOrigin.clone();
      camLook.y = THREE.MathUtils.lerp(2.0, 2.95, a4);
      this.camera.position.lerp(camPos, 1 - Math.exp(-5.5 * rawDt));
      this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
      this.camera.lookAt(this.camLookCurrent);
    }
    // ACT 5 (5.35 -> 6.20s): Colossal Rugido do Vazio + 10× VIDA unleashed!
    else {
      const a5 = Math.min(1, (t - 5.35) / 0.85);
      if (cs.actIndex < 4) {
        cs.actIndex = 4;
        this.cameraShake = 0.85;
        this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(3.0), '#e040ff', '#a000ff', 3.8);
        soundSynth.playPowerCast('area');
      }
      cs.title = "NHAR'ZUL LIBERTADO · 10× MAIS VIDA!";
      cs.subtitle = "RUGIDO DO VAZIO! Nhar'Zul assumiu o controle total com 10× Vida, 10× Força e 5,00 metros de altura!";
      cs.spiritTitan.root.visible = false;
      cs.riftGroup.visible = false;

      // Drive Stage 4 colossal Roar!
      m.transformProgress = THREE.MathUtils.lerp(0.78, 0.99, a5);

      const camPos = cs.actorOrigin
        .clone()
        .addScaledVector(cs.forwardDir, 10.2)
        .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(2.8, 1.2, a5));
      camPos.y = 3.1;
      const camLook = cs.actorOrigin.clone();
      camLook.y = 3.05;
      this.camera.position.lerp(camPos, 1 - Math.exp(-5.5 * rawDt));
      this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
      this.camera.lookAt(this.camLookCurrent);
    }

    // Apply subtle camera shake during dramatic impacts
    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.55;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.45);
    }

    // Animate ONLY Maike's rig during paused cutscene (opponent stays frozen in battle!)
    animateCharacterRig(
      f.rig,
      'idle',
      t,
      t,
      rawDt,
      0,
      1.0,
      0,
      1.0,
      false,
      0,
      false,
      false,
      'none',
      {
        maikeForm: m.form,
        maikeIntangible: false,
        maikeTransforming: true,
        maikeTransformProgress: m.transformProgress,
        maikeEquippedWeapon: null,
        maikePortalActive: false,
        maikePortalPurpose: 'titan',
        maikePresencePulse: 0,
        maikeHumanExpression: m.humanExpression,
        maikeTitanExpression: 'rugido',
      },
    );

    if (progress >= 1) {
      this.finishMaikePossessionCutscene();
    }
  }

  // ===========================================================================
  // MALAKOR — REAFIRMAÇÃO SUPREMA (15s PAUSED-COMBAT TRANSFORMATION CINEMATIC)
  // STRICT RULE: Triggers AUTOMATICALLY & ONCE per battle ONLY when 1st life bar
  // is completely destroyed (hp <= maxHp * 0.5 && hp > 0). Permanent until battle end.
  // ===========================================================================
  private tryTriggerMalakorReafirmacao(f: FighterActor): boolean {
    const m = f.malakorState;
    if (!m) return false;
    if (m.form !== 'HUMANO' || m.transformationUsed) return false;
    if (f.isKO || f.isSurrendered || f.hp <= 0) return false;
    if (f.hp > f.maxHp * 0.5) return false; // STRICT LOCK while 1st life bar > 0!
    if (
      this.malakorCutscene ||
      this.possessionCutscene ||
      this.pedroUltimateCutscene ||
      this.ultimateController.isActive()
    ) {
      return false;
    }

    m.firstBarDestroyed = true;
    m.transformationUsed = true;
    m.form = 'TRANSFORMANDO';
    m.transformProgress = 0;
    m.scarStage = 5;
    setMalakorExpression(m, 'dor', 3.0);

    this.clearBattlePowersForCutscene();
    f.velocity.set(0, 0, 0);
    f.airHeight = 0;
    f.airVelY = 0;
    f.stunTimer = 0;
    f.knockdownTimer = 0;
    f.actionLockTimer = 0;
    f.isCharging = false;
    f.pendingTech = null;
    f.meleeHitbox = null;

    const enemySide: 1 | 2 = f.side === 1 ? 2 : 1;
    const enemy = this.fighters ? this.fighters[enemySide - 1] : null;
    const actorOrigin = f.position.clone().setY(0);
    const toTarget = enemy
      ? enemy.position.clone().sub(actorOrigin).setY(0)
      : new THREE.Vector3(f.side === 1 ? 1 : -1, 0, 0);
    if (toTarget.lengthSq() < 0.01) toTarget.set(f.side === 1 ? 1 : -1, 0, 0);
    const forwardDir = toTarget.normalize();
    const rightDir = new THREE.Vector3(forwardDir.z, 0, -forwardDir.x).normalize();
    f.facingYaw = Math.atan2(forwardDir.x, forwardDir.z);
    f.rig.root.rotation.y = f.facingYaw;

    // Save current scene/arena/opponent state and swap temporarily into the dark supernatural realm
    const savedBackground = this.scene.background;
    const savedFog = this.scene.fog as THREE.Fog | THREE.FogExp2 | null;
    const savedArenaVisible = this.arena.group.visible;
    const savedEnemyVisible = enemy ? enemy.rig.root.visible : true;
    const savedFov = this.camera.fov;

    this.arena.group.visible = false;
    if (enemy) enemy.rig.root.visible = false;
    this.scene.background = new THREE.Color('#08020c');
    this.scene.fog = new THREE.FogExp2('#1c0622', 0.032);

    const realmStage = new MalakorTransformationStage(
      actorOrigin,
      forwardDir,
      this.graphics.quality === 'low' || this.isSoftwareGl,
    );
    this.scene.add(realmStage.group);

    this.malakorCutscene = {
      fighterSide: f.side,
      enemySide,
      elapsed: 0,
      duration: MALAKOR_CONFIG.cutsceneDurationSec,
      realmStage,
      savedBackground,
      savedFog,
      savedArenaVisible,
      savedEnemyVisible,
      savedFov,
      actorOrigin,
      forwardDir,
      rightDir,
      actIndex: 0,
      title: 'REAFIRMAÇÃO SUPREMA',
      subtitle: '',
      dialogue: null,
      bannerText: null,
    };

    soundSynth.playAwakening();
    this.cameraShake = 0.25;
    this.pushLog(
      f.student.name,
      'Primeira barra de vida destruída! Iniciando transformação: REAFIRMAÇÃO SUPREMA!',
      'power',
    );
    this.emitHud();
    return true;
  }

  private clearMalakorCutsceneVisuals(): void {
    const cs = this.malakorCutscene;
    if (!cs) return;
    this.scene.background = cs.savedBackground;
    this.scene.fog = cs.savedFog;
    this.arena.group.visible = cs.savedArenaVisible;
    this.camera.fov = cs.savedFov;
    this.camera.updateProjectionMatrix();

    if (this.fighters) {
      const f = this.fighters[cs.fighterSide - 1];
      const enemy = this.fighters[cs.enemySide - 1];
      f?.rig.malakorRig?.clearCinematicMode();
      if (enemy) enemy.rig.root.visible = cs.savedEnemyVisible;
    }

    this.scene.remove(cs.realmStage.group);
    cs.realmStage.dispose();
    this.malakorCutscene = null;
  }

  private finishMalakorCutscene(): void {
    const cs = this.malakorCutscene;
    if (!cs || !this.fighters) {
      this.clearMalakorCutsceneVisuals();
      return;
    }
    const f = this.fighters[cs.fighterSide - 1];
    const enemy = this.fighters[cs.enemySide - 1];
    this.clearMalakorCutsceneVisuals();

    if (f && f.malakorState) {
      f.malakorState.form = 'TRANSFORMADO';
      f.malakorState.transformProgress = 1;
      f.malakorState.scarStage = 5;
      setMalakorExpression(f.malakorState, 'sorriso_sombrio', 2.2);
      // NEVER restore the lost 1st life bar — strictly enforce hp <= maxHp * 0.5!
      f.hp = Math.min(f.maxHp * 0.5, Math.max(1, f.hp));
      // Unlock Ultimate 2 ('Extinção dos Despertos') silently without blocking center screen!
      if (!f.ultimate2.ultimate2Used) {
        f.ultimate2.ultimate2Unlocked = true;
      }
      f.clip = 'idle';
      f.clipTime = 0;
      f.actionLockTimer = 0.25;
      this.cameraShake = 0.45;
      this.vfx.spawnExplosion(f.position.clone().setY(1.8), '#dc2626', '#9333ea', 2.8);
      this.arena.spawnImpactDecal?.(f.position.x, f.position.z, 2.8, 'crater');

      // Safely push opponent slightly back inside arena bounds so transformed Malakor never clips into them
      if (enemy && !enemy.isKO) {
        const pushDir = enemy.position.clone().sub(f.position).setY(0);
        if (pushDir.lengthSq() < 0.01) pushDir.set(f.side === 1 ? 1 : -1, 0, 0);
        pushDir.normalize();
        enemy.position.addScaledVector(pushDir, 2.2);
        this.clampToArena(enemy.position);
        enemy.rig.root.position.set(enemy.position.x, 0, enemy.position.z);
      }

      this.pushLog(
        f.student.name,
        'MALAKOR — REAFIRMAÇÃO SUPREMA (3 m · 4 BRAÇOS)!',
        'power',
      );
    }
    this.emitHud();
  }

  private updateMalakorCutscene(rawDt: number): void {
    const cs = this.malakorCutscene;
    if (!cs || !this.fighters) return;
    const f = this.fighters[cs.fighterSide - 1];
    const m = f?.malakorState;
    if (!f || !m) {
      this.clearMalakorCutsceneVisuals();
      return;
    }

    cs.elapsed += rawDt;
    const t = cs.elapsed;
    const dur = cs.duration;
    const prog = THREE.MathUtils.clamp(t / dur, 0, 1);
    m.transformProgress = prog;

    const stageOut = cs.realmStage.update(t, dur, rawDt, f.rig.malakorRig);

    if (stageOut.stage !== cs.actIndex) {
      cs.actIndex = stageOut.stage;
      if (stageOut.stage === 1) {
        setMalakorExpression(m, 'serio', 3.0);
      } else if (stageOut.stage === 2) {
        setMalakorExpression(m, 'dor', 3.5);
        soundSynth.playPowerCast('buff');
      } else if (stageOut.stage === 3) {
        setMalakorExpression(m, 'furia', 4.0);
      } else if (stageOut.stage === 4) {
        setMalakorExpression(m, 'furia', 3.3);
      }
    }

    if (stageOut.triggerRuptureSfx) {
      soundSynth.playPowerCast('area');
      this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(1.6), '#dc2626', '#9333ea', 2.4);
    }
    if (stageOut.triggerRoarSfx) {
      soundSynth.playAwakening();
      this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(2.1), '#ef4444', '#a855f7', 3.4);
    }

    const desiredPos = new THREE.Vector3()
      .copy(cs.actorOrigin)
      .addScaledVector(cs.forwardDir, stageOut.cameraOffsetForward)
      .addScaledVector(cs.rightDir, stageOut.cameraOffsetRight);
    desiredPos.y = stageOut.cameraY;
    const desiredLook = new THREE.Vector3().copy(cs.actorOrigin);
    desiredLook.y = stageOut.lookY;

    this.camPosCurrent.lerp(desiredPos, Math.min(1, rawDt * 6.5));
    this.camLookCurrent.lerp(desiredLook, Math.min(1, rawDt * 7.5));
    this.camera.position.copy(this.camPosCurrent);

    const shake = Math.max(this.cameraShake, stageOut.cameraShake);
    if (shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y = Math.max(0.55, this.camera.position.y + (Math.random() - 0.5) * shake);
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.4);
    }
    this.camera.lookAt(this.camLookCurrent);

    this.animateSingleFighter(f, rawDt);

    if (t >= dur) {
      this.finishMalakorCutscene();
    }
  }

  // ===========================================================================
  // PEDRO L — FULL 4-ACT PAUSED-COMBAT 3D ANIME ULTIMATE CUTSCENES
  // 1. Ponta Incandescente Suprema (Nv. 60+ · HP ≤ 30% · 70% HP Máx.)
  // 2. Terremoto Eletromagnético & Esfera Gigante de Ferro (Nv. 80+)
  // ===========================================================================
  private startPedroUltimateCutscene(
    f: FighterActor,
    type: 'incandescent_spike' | 'earthquake_iron_sphere',
  ): boolean {
    if (!this.fighters || this.possessionCutscene || this.pedroUltimateCutscene || this.malakorCutscene || this.ultimateController.isActive()) return false;
    if (this.matchElapsed < 22) return false;
    const enemy = this.fighters[f.side === 1 ? 1 : 0];
    if (!enemy || enemy.isKO || enemy.isSurrendered) return false;

    this.clearBattlePowersForCutscene();
    this.resetFightersPositionsAfterUltimate();

    const actorOrigin = f.position.clone();
    actorOrigin.y = 0;
    const targetOrigin = enemy.position.clone();
    targetOrigin.y = 0;
    const toTarget = targetOrigin.clone().sub(actorOrigin);
    if (toTarget.lengthSq() < 0.01) toTarget.set(f.side === 1 ? 1 : -1, 0, 0);
    const forwardDir = toTarget.normalize();
    const rightDir = new THREE.Vector3(forwardDir.z, 0, -forwardDir.x).normalize();

    f.facingYaw = Math.atan2(forwardDir.x, forwardDir.z);
    f.rig.root.rotation.y = f.facingYaw;
    f.velocity.set(0, 0, 0);
    f.airHeight = 0;
    f.pedroCutsceneType = type;
    f.pedroCutsceneTimer = 0;
    f.pedroCutsceneDamageDone = false;

    const stageGroup = new THREE.Group();
    stageGroup.name = `PedroL_Cutscene_${type}`;

    // 8 radiating glowing ground fissure cracks under Pedro L (earthquake / heat surge)
    const cracksGroup = new THREE.Group();
    cracksGroup.position.copy(actorOrigin).setY(0.05);
    const crackColor = type === 'incandescent_spike' ? '#ff6a00' : '#00e5ff';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (i % 2) * 0.14;
      const len = 3.2 + (i % 3) * 1.4;
      const crack = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, len),
        new THREE.MeshBasicMaterial({
          color: crackColor,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = ang;
      crack.position.set(Math.sin(ang) * (len * 0.5), 0, Math.cos(ang) * (len * 0.5));
      cracksGroup.add(crack);
    }
    cracksGroup.scale.setScalar(0.01);
    stageGroup.add(cracksGroup);

    // Cutscene Launch Projectile (Blazing White-Hot Incandescent Lance OR Rugged Dark Iron Boulder)
    const projectileMesh =
      type === 'incandescent_spike'
        ? (() => {
            const g = new THREE.ConeGeometry(0.28, 2.5, 22);
            g.rotateX(Math.PI / 2);
            return new THREE.Mesh(
              g,
              new THREE.MeshStandardMaterial({
                color: '#fffbeb',
                emissive: '#ff6a00',
                emissiveIntensity: 3.4,
                metalness: 0.75,
                roughness: 0.16,
              }),
            );
          })()
        : new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.22, 1),
            new THREE.MeshStandardMaterial({
              color: '#2b313c',
              emissive: '#0c121e',
              emissiveIntensity: 0.14,
              metalness: 0.88,
              roughness: 0.34,
              flatShading: true,
            }),
          );
    projectileMesh.visible = false;
    stageGroup.add(projectileMesh);

    // High-energy Plasma Lance Trail Beam connecting Pedro -> Target during Act 3
    const beamGeo = new THREE.CylinderGeometry(
      type === 'incandescent_spike' ? 0.34 : 0.55,
      type === 'incandescent_spike' ? 0.14 : 0.35,
      1,
      14,
    );
    beamGeo.rotateX(Math.PI / 2);
    const beamMesh = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: type === 'incandescent_spike' ? '#ff9422' : '#38e8ff',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beamMesh.visible = false;
    stageGroup.add(beamMesh);

    // Colossal Impact Explosion Sphere + Ground Shockwave Ring at Target during Act 4
    const impactSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 24),
      new THREE.MeshBasicMaterial({
        color: type === 'incandescent_spike' ? '#ff7a00' : '#00d8ff',
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    impactSphere.position.copy(targetOrigin).setY(1.2);
    impactSphere.visible = false;
    stageGroup.add(impactSphere);

    const impactRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.35, 36),
      new THREE.MeshBasicMaterial({
        color: type === 'incandescent_spike' ? '#fffbeb' : '#67e8f9',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.position.copy(targetOrigin).setY(0.12);
    impactRing.visible = false;
    stageGroup.add(impactRing);

    // Dramatic Anime Spotlight on Pedro L
    const spotLight = new THREE.PointLight(
      type === 'incandescent_spike' ? '#ff7b00' : '#00d8ff',
      7.5,
      24,
    );
    spotLight.position.copy(actorOrigin).add(new THREE.Vector3(0, 2.8, 0)).addScaledVector(forwardDir, 1.6);
    stageGroup.add(spotLight);

    const savedBgColor = this.scene.background instanceof THREE.Color ? this.scene.background.clone() : null;
    const savedFogColor = this.scene.fog instanceof THREE.Fog ? this.scene.fog.color.clone() : null;
    const skyHex = type === 'incandescent_spike' ? '#160507' : '#030d1e';
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set(skyHex);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(skyHex);
    }

    this.scene.add(stageGroup);

    this.pedroUltimateCutscene = {
      fighterSide: f.side,
      type,
      elapsed: 0,
      duration: type === 'incandescent_spike' ? 5.4 : 5.6,
      stageGroup,
      cracksGroup,
      projectileMesh,
      beamMesh,
      impactSphere,
      impactRing,
      spotLight,
      savedBgColor,
      savedFogColor,
      actorOrigin,
      targetOrigin,
      forwardDir,
      rightDir,
      actIndex: 0,
      damageApplied: false,
      title:
        type === 'incandescent_spike'
          ? 'PONTA INCANDESCENTE SUPREMA · LIMITE CRÍTICO'
          : 'TERREMOTO ELETROMAGNÉTICO · RUPTURA DA ARENA',
      subtitle:
        type === 'incandescent_spike'
          ? 'Com menos de 30% de vida, Pedro L força o magnetismo ao extremo!'
          : 'Pedro L inverte o campo magnético do solo — a arena inteira treme e racha!',
    };

    this.cameraShake = 0.38;
    soundSynth.playPowerCast('area');
    this.pushLog(
      f.student.name,
      type === 'incandescent_spike'
        ? 'CUTSCENE · Nv.60+ (HP ≤ 30%): Pedro L ativou a PONTA INCANDESCENTE SUPREMA!'
        : 'CUTSCENE · Nv.80+: Pedro L iniciou o TERREMOTO ELETROMAGNÉTICO & ESFERA GIGANTE DE FERRO!',
      'power',
    );
    this.emitHud();
    return true;
  }

  private clearPedroUltimateCutsceneVisuals(): void {
    const cs = this.pedroUltimateCutscene;
    if (!cs) return;
    if (cs.savedBgColor && this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(cs.savedBgColor);
    }
    if (cs.savedFogColor && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(cs.savedFogColor);
    }
    this.scene.remove(cs.stageGroup);
    cs.stageGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    if (this.fighters) {
      const f = this.fighters[cs.fighterSide - 1];
      if (f) {
        f.pedroCutsceneType = null;
        f.pedroCutsceneTimer = 0;
        f.pedroCutsceneDamageDone = false;
        if (f.rig.pedroLRig) {
          f.rig.pedroLRig.state.cutsceneActive = false;
          f.rig.pedroLRig.state.cutsceneType = null;
          f.rig.pedroLRig.state.cutsceneTimer = 0;
          f.rig.pedroLRig.setExpression('serio');
        }
      }
    }
    this.pedroUltimateCutscene = null;
  }

  /**
   * Applies guaranteed, unblockable cinematic impact damage for Pedro L's 2 ultimate cutscenes.
   * Fires at Act 4 detonation (or immediately if skipped early) and is guarded by cs.damageApplied.
   */
  private applyPedroCutsceneImpactDamage(): void {
    const cs = this.pedroUltimateCutscene;
    if (!cs || cs.damageApplied || !this.fighters) return;
    cs.damageApplied = true;

    const f = this.fighters[cs.fighterSide - 1];
    const enemy = this.fighters[cs.fighterSide === 1 ? 1 : 0];
    if (!f || !enemy || enemy.isKO || enemy.isSurrendered) return;

    const lv = f.student.level || 1;
    const targetPos = enemy.position.clone().setY(enemy.airHeight + 1.15);
    const pushDir = enemy.position.clone().sub(f.position).setY(0);
    if (pushDir.lengthSq() < 0.01) pushDir.copy(cs.forwardDir);
    pushDir.normalize();

    // Cinematic ultimates break transient guard/dodge/counter states so damage ALWAYS lands cleanly!
    enemy.dodgeInvulnTimer = 0;
    enemy.counterWindowTimer = 0;
    enemy.shieldTimer = 0;
    if (enemy.clip === 'block') enemy.clip = 'hit';

    if (cs.type === 'incandescent_spike') {
      const impactDmg = Math.max(1, Math.round(enemy.maxHp * PEDRO_L_CONFIG.incandescentDamageRatio));
      enemy.hp = Math.max(0, enemy.hp - impactDmg);
      f.damageDealt += impactDmg;
      f.comboCount += 1;
      f.comboResetTimer = 2.8;

      enemy.velocity.addScaledVector(pushDir, 15.5);
      enemy.stunTimer = Math.max(enemy.stunTimer, 0.75);
      enemy.knockdownTimer = Math.max(enemy.knockdownTimer, 0.95);
      enemy.airVelY = Math.max(enemy.airVelY, 3.8);

      this.vfx.spawnExplosion(targetPos, '#fffbeb', '#ff6a00', 3.6);
      this.vfx.spawnImpactBurst(targetPos, '#ff7b00', true);
      this.arena.spawnImpactDecal?.(enemy.position.x, enemy.position.z, 2.4, 'scorch');
      this.arena.spawnDebrisBurst?.(enemy.position.x, 0.5, enemy.position.z, '#f97316', 10);
      this.spawnFloatingText(
        targetPos.clone().setY(2.15),
        `-${impactDmg}! (70% HP)`,
        '#fde047',
        true,
      );
      soundSynth.playHit(true);
      this.cameraShake = 0.85;
      this.crowdExcitement = 1.0;
      this.cinematicBanner = `PONTA INCANDESCENTE SUPREMA · -${impactDmg} HP!`;
      this.cinematicBannerTimer = 2.6;
      this.pushLog(
        f.student.name,
        `PONTA INCANDESCENTE SUPREMA perfurou ${enemy.student.name} causando 70% da vida máxima (${impactDmg} de dano)!`,
        'power',
      );
    } else {
      const sphereDmg = Math.max(
        1,
        Math.min(
          Math.round(enemy.maxHp * 0.55),
          Math.max(Math.round(enemy.maxHp * 0.45), Math.round(180 + lv * 2.2)),
        ),
      );
      enemy.hp = Math.max(0, enemy.hp - sphereDmg);
      f.damageDealt += sphereDmg;
      f.comboCount += 1;
      f.comboResetTimer = 2.8;

      enemy.velocity.addScaledVector(pushDir, 15.0);
      enemy.stunTimer = Math.max(enemy.stunTimer, 0.7);
      enemy.knockdownTimer = Math.max(enemy.knockdownTimer, 0.95);
      enemy.airVelY = Math.max(enemy.airVelY, 3.5);

      this.vfx.spawnExplosion(targetPos, '#00e5ff', '#cbd5e1', 3.8);
      this.vfx.spawnImpactBurst(targetPos, '#00d8ff', true);
      this.arena.spawnImpactDecal?.(enemy.position.x, enemy.position.z, 2.6, 'crater');
      this.arena.spawnDebrisBurst?.(enemy.position.x, 0.5, enemy.position.z, '#94a3b8', 12);
      this.spawnFloatingText(
        targetPos.clone().setY(2.15),
        `-${sphereDmg}!`,
        '#38e8ff',
        true,
      );
      soundSynth.playHit(true);
      this.cameraShake = 0.82;
      this.crowdExcitement = 1.0;
      this.cinematicBanner = `TERREMOTO & ESFERA DE FERRO · -${sphereDmg} HP!`;
      this.cinematicBannerTimer = 2.6;
      this.pushLog(
        f.student.name,
        `ESFERA GIGANTE DE FERRO esmagou ${enemy.student.name} após o terremoto eletromagnético (${sphereDmg} de dano)!`,
        'power',
      );
    }

    if (enemy.hp <= 0) {
      enemy.isKO = true;
      enemy.clip = 'ko';
      enemy.velocity.addScaledVector(pushDir, 6.5);
      enemy.airVelY = 3.8;
    } else {
      enemy.clip = 'knockdown';
      enemy.clipTime = 0;
    }

    this.emitHud();
  }

  private finishPedroUltimateCutscene(): void {
    const cs = this.pedroUltimateCutscene;
    if (!cs || !this.fighters) {
      this.clearPedroUltimateCutsceneVisuals();
      return;
    }
    if (!cs.damageApplied) {
      this.applyPedroCutsceneImpactDamage();
    }
    const f = this.fighters[cs.fighterSide - 1];
    this.clearPedroUltimateCutsceneVisuals();
    this.resetFightersPositionsAfterUltimate();

    if (f) {
      f.clip = 'cast';
      f.clipTime = 0;
      f.actionLockTimer = 0.45;
    }
    this.emitHud();
  }

  private updatePedroUltimateCutscene(rawDt: number): void {
    const cs = this.pedroUltimateCutscene;
    if (!cs || !this.fighters) return;
    const f = this.fighters[cs.fighterSide - 1];
    const enemy = this.fighters[cs.fighterSide === 1 ? 1 : 0];
    if (!f || !enemy) {
      this.clearPedroUltimateCutsceneVisuals();
      return;
    }

    cs.elapsed += rawDt;
    const t = cs.elapsed;
    const dur = cs.duration;
    const progress = THREE.MathUtils.clamp(t / dur, 0, 1);

    // Sync Pedro's Storm 3 rig state so liquid iron spike / giant iron sphere / 64 spiraling debris animate live!
    if (f.rig.pedroLRig) {
      const ps = f.rig.pedroLRig.state;
      ps.cutsceneActive = true;
      ps.cutsceneType = cs.type;
      // Map cutscene timeline cleanly into rig's internal spin/condensation curve
      ps.cutsceneTimer =
        cs.type === 'incandescent_spike'
          ? Math.max(0, (t - 0.85) * 1.05)
          : Math.max(0, Math.min(1.78, (t - 0.55) * 0.72));
    }

    const distToEnemy = cs.actorOrigin.distanceTo(cs.targetOrigin);

    if (cs.type === 'incandescent_spike') {
      // =======================================================================
      // CUTSCENE 1: PONTA INCANDESCENTE SUPREMA (Nv. 60+ · HP ≤ 30% · 70% HP)
      // =======================================================================
      if (t < 1.35) {
        // ACT 1: Tight Naruto Storm 3 Face Close-Up (shouting pure-black eyes!)
        const a1 = t / 1.35;
        cs.title = 'PONTA INCANDESCENTE SUPREMA · LIMITE CRÍTICO';
        cs.subtitle = 'Com HP abaixo de 30%, Pedro L concentra todo seu magnetismo em um único ponto!';
        cs.cracksGroup.scale.setScalar(THREE.MathUtils.lerp(0.15, 0.85, a1));
        cs.projectileMesh.visible = false;
        cs.beamMesh.visible = false;
        cs.impactSphere.visible = false;
        cs.impactRing.visible = false;

        if (Math.random() < 0.55) {
          this.vfx.spawnTrailParticle(
            cs.actorOrigin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4)),
            '#ff7a00',
            0.7,
          );
        }

        const camPos = cs.actorOrigin
          .clone()
          .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(1.75, 1.38, a1))
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(0.35, -0.22, a1));
        camPos.y = THREE.MathUtils.lerp(1.56, 1.64, a1);
        const camLook = cs.actorOrigin.clone().setY(1.58);
        this.camera.position.lerp(camPos, 1 - Math.exp(-7.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-8.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else if (t < 2.95) {
        // ACT 2: Orbital charge around Pedro's arm as liquid iron spins into blinding white-hot plasma!
        const a2 = (t - 1.35) / 1.6;
        if (cs.actIndex < 1) {
          cs.actIndex = 1;
          this.cameraShake = 0.36;
          soundSynth.playPowerCast('projectile');
        }
        cs.title = 'INDUÇÃO TÉRMICA EXTREMA · ROTAÇÃO SUPERSÔNICA';
        cs.subtitle = 'A ponta de ferro gira em velocidade supersônica até atingir incandescência branca!';
        cs.cracksGroup.scale.setScalar(0.95 + Math.sin(t * 24) * 0.08);
        cs.spotLight.intensity = 8.0 + a2 * 8.0;
        this.cameraShake = Math.max(this.cameraShake, 0.12 + a2 * 0.22);

        if (Math.random() < 0.75) {
          this.vfx.spawnTrailParticle(
            cs.actorOrigin.clone().addScaledVector(cs.forwardDir, 1.0).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.35 + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.9)),
            a2 > 0.55 ? '#fffbeb' : '#ff6a00',
            0.85,
          );
        }

        const orbitAng = a2 * Math.PI * 0.85 - 0.45;
        const camPos = cs.actorOrigin
          .clone()
          .addScaledVector(cs.forwardDir, Math.cos(orbitAng) * 2.85)
          .addScaledVector(cs.rightDir, Math.sin(orbitAng) * 2.85);
        camPos.y = THREE.MathUtils.lerp(1.42, 1.85, a2);
        const camLook = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, 0.75).setY(1.38);
        this.camera.position.lerp(camPos, 1 - Math.exp(-6.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-7.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else if (t < 4.15) {
        // ACT 3: Over-the-shoulder hypersonic incandescent spear launch straight across the arena!
        const a3 = (t - 2.95) / 1.2;
        if (cs.actIndex < 2) {
          cs.actIndex = 2;
          this.cameraShake = 0.58;
          this.vfx.spawnExplosion(cs.actorOrigin.clone().addScaledVector(cs.forwardDir, 1.1).setY(1.4), '#fffbeb', '#ff6a00', 2.2);
          soundSynth.playHit(true);
        }
        cs.title = 'DISPARO INCANDESCENTE · 70% DA VIDA MÁXIMA';
        cs.subtitle = 'Pedro L dispara a Ponta Incandescente Suprema rasgando o ar direto contra o adversário!';
        if (f.rig.pedroLRig) f.rig.pedroLRig.liquidIronGroup.visible = false;

        const spearT = Math.min(1, a3 * 1.15);
        const spearPos = cs.actorOrigin
          .clone()
          .lerp(cs.targetOrigin, spearT)
          .setY(THREE.MathUtils.lerp(1.42, 1.2, spearT));
        cs.projectileMesh.visible = true;
        cs.projectileMesh.position.copy(spearPos);
        cs.projectileMesh.lookAt(cs.targetOrigin.x, 1.2, cs.targetOrigin.z);
        cs.projectileMesh.rotation.z += rawDt * 38;

        const beamLen = Math.max(0.5, cs.actorOrigin.distanceTo(spearPos));
        cs.beamMesh.visible = true;
        cs.beamMesh.position.copy(cs.actorOrigin).lerp(spearPos, 0.5).setY(1.32);
        cs.beamMesh.lookAt(spearPos.x, 1.32, spearPos.z);
        cs.beamMesh.scale.set(1 + (1 - a3) * 0.5, 1 + (1 - a3) * 0.5, beamLen);

        const camPos = cs.actorOrigin
          .clone()
          .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(-2.2, distToEnemy * 0.45, a3))
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(2.2, 3.6, a3));
        camPos.y = THREE.MathUtils.lerp(1.85, 2.35, a3);
        const camLook = spearPos.clone().lerp(cs.targetOrigin.clone().setY(1.2), 0.5);
        this.camera.position.lerp(camPos, 1 - Math.exp(-7.0 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-8.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else {
        // ACT 4: Colossal thermal detonation engulfing the target!
        const a4 = Math.min(1, (t - 4.15) / 1.25);
        if (cs.actIndex < 3) {
          cs.actIndex = 3;
          this.cameraShake = 0.88;
          this.vfx.spawnExplosion(cs.targetOrigin.clone().setY(1.25), '#fffbeb', '#ff4d00', 4.0);
          soundSynth.playPowerCast('area');
          this.applyPedroCutsceneImpactDamage();
        }
        cs.title = 'DETONAÇÃO INCANDESCENTE · IMPACTO FATAL!';
        cs.subtitle = 'A ponta branca incandescente atravessa a guarda e consome 70% da vida máxima do alvo!';
        cs.projectileMesh.visible = false;
        cs.beamMesh.visible = a4 < 0.35;
        cs.impactSphere.visible = true;
        cs.impactSphere.scale.setScalar(THREE.MathUtils.lerp(0.6, 3.8, Math.pow(a4, 0.55)));
        (cs.impactSphere.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.92 * (1 - a4 * 0.72));
        cs.impactRing.visible = true;
        cs.impactRing.scale.setScalar(THREE.MathUtils.lerp(0.8, 5.4, a4));
        (cs.impactRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, 0.9 * (1 - a4));

        const camPos = cs.targetOrigin
          .clone()
          .addScaledVector(cs.forwardDir, -4.6)
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(4.4, 5.6, a4));
        camPos.y = THREE.MathUtils.lerp(2.3, 3.2, a4);
        const camLook = cs.targetOrigin.clone().setY(1.4);
        this.camera.position.lerp(camPos, 1 - Math.exp(-5.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      }
    } else {
      // =======================================================================
      // CUTSCENE 2: TERREMOTO ELETROMAGNÉTICO & ESFERA GIGANTE DE FERRO (Nv.80)
      // =======================================================================
      if (t < 1.45) {
        // ACT 1: Violent arena earthquake + glowing cyan ground fissures + Hero Close-Up!
        const a1 = t / 1.45;
        cs.title = 'TERREMOTO ELETROMAGNÉTICO · RUPTURA DA ARENA';
        cs.subtitle = 'Pedro L inverte o campo magnético do solo — fendas elétricas rasgam toda a arena!';
        cs.cracksGroup.scale.setScalar(THREE.MathUtils.lerp(0.08, 1.45, Math.pow(a1, 0.7)));
        cs.projectileMesh.visible = false;
        cs.beamMesh.visible = false;
        cs.impactSphere.visible = false;
        cs.impactRing.visible = false;
        this.cameraShake = Math.max(this.cameraShake, 0.44);

        if (Math.random() < 0.7) {
          this.vfx.spawnTrailParticle(
            cs.actorOrigin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4.2, 0.25, (Math.random() - 0.5) * 4.2)),
            '#00e5ff',
            0.85,
          );
        }

        const camPos = cs.actorOrigin
          .clone()
          .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(2.2, 3.1, a1))
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(-0.9, 1.1, a1));
        camPos.y = THREE.MathUtils.lerp(1.25, 1.05, a1);
        const camLook = cs.actorOrigin.clone().setY(1.38);
        this.camera.position.lerp(camPos, 1 - Math.exp(-6.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-7.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else if (t < 3.1) {
        // ACT 2: Low-to-high sky sweep as 64 debris fragments condense into the Giant Iron Sphere!
        const a2 = (t - 1.45) / 1.65;
        if (cs.actIndex < 1) {
          cs.actIndex = 1;
          this.cameraShake = 0.52;
          this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(2.8), '#00e5ff', '#94a3b8', 2.4);
          soundSynth.playPowerCast('area');
        }
        cs.title = 'CONDENSAÇÃO MAGNÉTICA · ESFERA GIGANTE DE FERRO';
        cs.subtitle = 'Dezenas de detritos arrancados da arena se fundem em uma esfera colossal acima de Pedro L!';
        cs.cracksGroup.scale.setScalar(1.45 + Math.sin(t * 16) * 0.08);
        this.cameraShake = Math.max(this.cameraShake, 0.22);

        const camPos = cs.actorOrigin
          .clone()
          .addScaledVector(cs.forwardDir, THREE.MathUtils.lerp(-2.8, -3.9, a2))
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(2.8, -2.6, a2));
        camPos.y = THREE.MathUtils.lerp(0.95, 1.85, a2);
        const camLook = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, 0.7).setY(THREE.MathUtils.lerp(1.8, 3.1, a2));
        this.camera.position.lerp(camPos, 1 - Math.exp(-5.8 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.2 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else if (t < 4.35) {
        // ACT 3: Pedro hurls the giant 1.45m iron sphere directly at the opponent!
        const a3 = (t - 3.1) / 1.25;
        if (cs.actIndex < 2) {
          cs.actIndex = 2;
          this.cameraShake = 0.6;
          this.vfx.spawnExplosion(cs.actorOrigin.clone().setY(3.1), '#00e5ff', '#ffffff', 2.4);
          soundSynth.playHit(true);
        }
        cs.title = 'ARREMESSO METEÓRICO · ESFERA DE FERRO';
        cs.subtitle = 'Pedro L impulsiona a esfera gigante de ferro em rota de colisão total!';
        if (f.rig.pedroLRig) f.rig.pedroLRig.giantIronSphereGroup.visible = false;

        const throwT = Math.min(1, Math.pow(a3, 0.92));
        const startPos = cs.actorOrigin.clone().addScaledVector(cs.forwardDir, 0.8).setY(3.25);
        const endPos = cs.targetOrigin.clone().setY(1.25);
        const spherePos = startPos.lerp(endPos, throwT);
        cs.projectileMesh.visible = true;
        cs.projectileMesh.position.copy(spherePos);
        cs.projectileMesh.rotation.y += rawDt * 9.5;
        cs.projectileMesh.rotation.x += rawDt * 6.5;

        const beamLen = Math.max(0.5, cs.actorOrigin.distanceTo(spherePos));
        cs.beamMesh.visible = true;
        cs.beamMesh.position.copy(cs.actorOrigin).setY(2.2).lerp(spherePos, 0.5);
        cs.beamMesh.lookAt(spherePos);
        cs.beamMesh.scale.set(0.85, 0.85, beamLen);

        const camPos = cs.actorOrigin
          .clone()
          .lerp(cs.targetOrigin, a3 * 0.65)
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(4.8, 5.8, a3));
        camPos.y = THREE.MathUtils.lerp(2.8, 2.2, a3);
        const camLook = spherePos.clone();
        this.camera.position.lerp(camPos, 1 - Math.exp(-6.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-7.5 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      } else {
        // ACT 4: Colossal crater impact & cyan shockwave!
        const a4 = Math.min(1, (t - 4.35) / 1.25);
        if (cs.actIndex < 3) {
          cs.actIndex = 3;
          this.cameraShake = 0.92;
          this.vfx.spawnExplosion(cs.targetOrigin.clone().setY(1.25), '#00e5ff', '#94a3b8', 4.4);
          soundSynth.playPowerCast('area');
          this.applyPedroCutsceneImpactDamage();
        }
        cs.title = 'IMPACTO COLOSSAL · CRATERA MAGNÉTICA!';
        cs.subtitle = 'A esfera gigante de ferro esmaga o solo gerando uma onda de choque eletromagnética!';
        cs.projectileMesh.visible = a4 < 0.25;
        cs.beamMesh.visible = false;
        cs.impactSphere.visible = false;
        cs.impactRing.visible = true;
        cs.impactRing.scale.setScalar(THREE.MathUtils.lerp(1.0, 6.2, a4));
        (cs.impactRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, 0.92 * (1 - a4));

        const camPos = cs.targetOrigin
          .clone()
          .addScaledVector(cs.forwardDir, -5.2)
          .addScaledVector(cs.rightDir, THREE.MathUtils.lerp(4.8, 6.0, a4));
        camPos.y = THREE.MathUtils.lerp(2.6, 3.6, a4);
        const camLook = cs.targetOrigin.clone().setY(1.4);
        this.camera.position.lerp(camPos, 1 - Math.exp(-5.5 * rawDt));
        this.camLookCurrent.lerp(camLook, 1 - Math.exp(-6.0 * rawDt));
        this.camera.lookAt(this.camLookCurrent);
      }
    }

    // Apply visceral camera shake during earthquake & impact acts
    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.58;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.46;
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.4);
    }

    // Animate ONLY Pedro L during his paused 3D cutscene!
    animateCharacterRig(
      f.rig,
      'cast',
      t,
      t,
      rawDt,
      0,
      1.0,
      0,
      1.0,
      false,
      cs.type === 'incandescent_spike' ? 1.0 : 0,
      false,
      false,
      'none',
    );

    // Once Act 4 detonates, visibly animate opponent recoil/knockdown/KO inside the explosion!
    if (cs.damageApplied) {
      enemy.clipTime += rawDt;
      animateCharacterRig(
        enemy.rig,
        enemy.isKO ? 'ko' : 'knockdown',
        t,
        enemy.clipTime,
        rawDt,
        enemy.airHeight,
        0,
        0,
        1.0,
        false,
        0,
        false,
        false,
        enemy.beastForm,
      );
    }

    if (progress >= 1) {
      this.finishPedroUltimateCutscene();
    }
  }

  /**
   * Manually toggles Maike's Kamui Intangibility in live battle (strictly Level 10+).
   */
  public commandMaikeIntangibility(side: 1 | 2): boolean {
    if (!this.fighters || this.phase !== 'fighting') return false;
    const f = this.fighters[side - 1];
    if (!f || !f.maikeState || f.isKO || f.isSurrendered) return false;
    if (f.maikeState.intangible) {
      materialize(f.maikeState);
      this.pushLog(f.student.name, 'Materializou-se completamente na arena.', 'defense');
      this.emitHud();
      return true;
    }
    if (activateIntangibility(f.maikeState, 2.8)) {
      this.vfx.spawnImpactBurst(f.position.clone().setY(1.2), '#e040ff', false);
      soundSynth.playDodge();
      this.pushLog(f.student.name, 'Ativou Intangibilidade Dimensional — ataques atravessam seu corpo!', 'defense');
      this.emitHud();
      return true;
    }
    return false;
  }

  public startMatch(student1: StudentRecord, student2: StudentRecord, arenaId?: ArenaId): void {
    if (arenaId) {
      this.currentArenaId = arenaId;
    }
    this.clearCutscene();
    this.clearFighters();
    this.vfx.clearAll();
    this.resetArenaProps();

    const f1 = this.createFighterActor(1, student1, new THREE.Vector3(-4.6, 0, 0.2), Math.PI / 2);
    const f2 = this.createFighterActor(2, student2, new THREE.Vector3(4.6, 0, -0.2), -Math.PI / 2);
    this.fighters = [f1, f2];

    this.phase = 'intro';
    this.introDuration = 2.05;
    this.phaseTimer = this.introDuration;
    this.matchTimer = 99;
    this.matchElapsed = 0;
    this.hitStopTimer = 0;
    this.cameraShake = 0;
    this.crowdExcitement = 0.45;
    this.cinematicZoomTimer = 0;
    this.cinematicBanner = 'PREPARAR COMBATE';
    this.winnerSide = null;
    this.finishReason = null;
    this.matchFinishEmitted = false;
    this.floatingDamages = [];
    this.combatLog = [];

    this.pushLog('Arena Nexus', `${student1.name} (Nv.${student1.level}) vs ${student2.name} (Nv.${student2.level})!`, 'system');

    // Malakor always begins every battle in Human form with 0% adaptation!
    for (const f of [f1, f2]) {
      if (f.malakorState) {
        this.pushLog(
          f.student.name,
          'Entrou na arena em Forma Humana (1,92 m · Adaptação Evolutiva 0%).',
          'system',
        );
      }
    }

    // Spawn Morkai's Kaiju companion beside him at match start (real level proportions, never auto-Mega!)
    for (const [morkai, opp] of [[f1, f2], [f2, f1]] as const) {
      if (morkai.power.id === 'vinculo_kaiju') {
        const form = getKaijuForm(morkai.student.level || 1);
        const mastery = getMegaMasteryFactor(morkai.student.level || 1);
        const sideOffset = morkai.side === 1 ? -1.45 : 1.45;
        const spawnPos = new THREE.Vector3(morkai.position.x + sideOffset * 0.45, 0, morkai.position.z + 1.35 * (morkai.side === 1 ? 1 : -1));
        this.clampToArena(spawnPos);
        const kaijuHp = Math.round(form.baseHp + morkai.student.attributes.dominioPoder * 1.25);
        const kaiju = this.vfx.spawnKaijuSummon({
          ownerSide: morkai.side,
          pos: spawnPos,
          stage: form.stage,
          maxHp: kaijuHp,
          duration: 35.0,
          label: form.name,
          masteryFactor: mastery,
        });
        kaiju.facingYaw = Math.atan2(opp.position.x - spawnPos.x, opp.position.z - spawnPos.z);
        this.pushLog(
          morkai.student.name,
          `Entrou na arena acompanhado por seu Kaiju — ${form.name} (${form.height.toFixed(2).replace('.', ',')}m)!`,
          'power',
        );
      }
    }

    // Mistushi — Vínculo Pactual (Rules 3 & 4): at combat start, if charges > 0, randomly pick Demon or Angel & consume 1 charge!
    for (const f of [f1, f2]) {
      if (f.power.id === 'vinculo_pactual') {
        if (f.mistushiCharges > 0) {
          const initialPact: 'demon' | 'angel' = Math.random() < 0.5 ? 'demon' : 'angel';
          this.triggerMistushiPact(f, initialPact, false, true);
        } else {
          f.mistushiPact = 'human';
          this.pushLog(
            f.student.name,
            'Sem cargas do Vínculo Pactual restantes hoje (0/4) — lutará em Forma Humana até um novo dia!',
            'system',
          );
        }
      }
    }
    this.emitHud();
  }

  public startChampionCutscene(champion: StudentRecord): void {
    this.clearFighters();
    this.clearCutscene();
    this.vfx.clearAll();
    this.currentArenaId = 'grand_tournament';
    this.resetArenaProps();

    const power = getPowerById(champion.powerId);
    this.cutscenePowerColor = power.colorHex;
    this.cutsceneElapsed = 0;
    this.cutsceneFireworkTimer = 0.25;
    this.phase = 'cutscene';
    this.paused = false;
    this.cinematicBanner = null;
    this.crowdExcitement = 1.0;

    // Build golden Champion Podium + Spotlight Beam + Floating Trophy Star
    const stageGroup = new THREE.Group();
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.95, 0.28, 16),
      new THREE.MeshStandardMaterial({ color: '#d99b26', roughness: 0.35, metalness: 0.7, flatShading: true }),
    );
    podium.position.y = 0.14;
    const podiumTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48, 1.52, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: '#8f1d28', roughness: 0.7, metalness: 0.2, flatShading: true }),
    );
    podiumTop.position.y = 0.285;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.35, 11.5, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fde68a',
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 5.9;
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: power.colorHex, transparent: true, opacity: 0.85 }),
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.34;
    haloRing.name = 'championHalo';

    // Golden floating cup / star trophy beside champion
    const trophyGroup = new THREE.Group();
    trophyGroup.name = 'championTrophy';
    trophyGroup.position.set(1.25, 1.35, 0.25);
    const cupMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#b45309',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.85,
      flatShading: true,
    });
    const cupBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.12, 8), cupMat);
    const cupStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 8), cupMat);
    cupStem.position.y = 0.18;
    const cupBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.34, 8), cupMat);
    cupBowl.position.y = 0.44;
    trophyGroup.add(cupBase, cupStem, cupBowl);

    const heroSpot = new THREE.PointLight('#fff0c2', 20, 14, 1.4);
    heroSpot.position.set(0, 4.4, 2.2);

    stageGroup.add(podium, podiumTop, beam, haloRing, trophyGroup, heroSpot);
    this.scene.add(stageGroup);
    this.cutsceneStageGroup = stageGroup;
    this.cutsceneStudentId = champion.id;

    // Build Champion 3D Rig standing proudly at center stage
    const rig = buildArticulatedCharacter(
      champion.visual,
      power.colorHex,
      this.textures.contactShadow,
      champion.id,
      champion.powerId,
      champion.skinId,
    );
    rig.root.position.set(0, 0.31, 0);
    rig.root.rotation.y = 0;
    this.scene.add(rig.root);
    this.cutsceneRig = rig;

    // Dramatic starting camera angle for heroic reveal
    this.camPosCurrent.set(0, 1.35, 7.6);
    this.camLookCurrent.set(0, 1.3, 0);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    this.vfx.spawnExplosion(new THREE.Vector3(0, 0.9, 0), '#fbbf24', power.colorHex, 1.35);
    this.vfx.spawnImpactBurst(new THREE.Vector3(0, 1.6, 0), power.colorHex, true);
    soundSynth.playChampionFanfare();
  }

  public triggerCutsceneCelebrationBurst(): void {
    if (this.phase !== 'cutscene') return;
    this.vfx.spawnExplosion(new THREE.Vector3(0, 1.0, 0), '#fbbf24', this.cutscenePowerColor, 1.6);
    this.vfx.spawnImpactBurst(new THREE.Vector3(0, 1.8, 0), '#fde047', true);
    this.vfx.spawnImpactBurst(new THREE.Vector3(-1.4, 2.2, 0.3), this.cutscenePowerColor, true);
    this.vfx.spawnImpactBurst(new THREE.Vector3(1.4, 2.2, 0.3), '#fbbf24', true);
    this.cameraShake = 0.22;
    this.crowdExcitement = 1.0;
    soundSynth.playWishGranted();
  }

  private clearCutscene(): void {
    this.clearPossessionCutsceneVisuals();
    this.clearPedroUltimateCutsceneVisuals();
    this.clearMalakorCutsceneVisuals();
    if (this.cutsceneRig) {
      this.scene.remove(this.cutsceneRig.root);
      this.cutsceneRig.dispose();
      this.cutsceneRig = null;
    }
    if (this.cutsceneStageGroup) {
      this.scene.remove(this.cutsceneStageGroup);
      this.cutsceneStageGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.cutsceneStageGroup = null;
    }
    this.cutsceneStudentId = null;
  }

  private applyArenaAtmosphere(): void {
    this.scene.background = new THREE.Color(this.arena.skyColorHex);
    const quality = this.graphics?.quality || 'high';
    const fogScale = quality === 'low' ? 0.42 : 0.58;
    this.scene.fog = new THREE.FogExp2(this.arena.skyColorHex, this.arena.fogDensity * fogScale);
    const lp = this.arena.lightingPreset;
    if (lp) {
      this.hemiLight.color.set(lp.hemiSky);
      this.hemiLight.groundColor.set(lp.hemiGround);
      this.hemiLight.intensity = lp.hemiIntensity;
      this.keyLight.color.set(lp.keyColor);
      this.keyLight.intensity = lp.keyIntensity;
      this.keyLight.position.set(lp.keyPos[0], lp.keyPos[1], lp.keyPos[2]);
      this.rimLight.color.set(lp.rimColor);
      this.rimLight.intensity = lp.rimIntensity;
      this.rimLight.position.set(lp.rimPos[0], lp.rimPos[1], lp.rimPos[2]);
      this.renderer.toneMappingExposure = lp.exposure;
    }
    this.arena.applyQuality?.(quality);
  }

  private resetArenaProps(): void {
    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = buildArenaById(this.currentArenaId, this.textures);
    this.applyArenaAtmosphere();
    this.scene.add(this.arena.group);
  }

  private createFighterActor(
    side: 1 | 2,
    student: StudentRecord,
    spawnPos: THREE.Vector3,
    yaw: number,
  ): FighterActor {
    const power = getPowerById(student.powerId);
    const rig = buildArticulatedCharacter(
      student.visual,
      power.colorHex,
      this.textures.contactShadow,
      student.id,
      student.powerId,
      student.skinId,
    );
    rig.root.position.copy(spawnPos);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);

    // Optional hitbox/hurtbox wireframes
    const hurtboxWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, rig.height, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: '#22c55e', wireframe: true }),
    );
    hurtboxWire.position.y = rig.height * 0.5;
    hurtboxWire.visible = this.graphics.showHitboxes;
    rig.root.add(hurtboxWire);

    const hitboxWire = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ef4444', wireframe: true }),
    );
    hitboxWire.visible = false;
    this.scene.add(hitboxWire);

    // Compute balanced stats from attributes + Level + Rank (NO rarity bonus!)
    const rankIdx = getRankIndex(student.rank);
    const charLevel = student.level || 1;
    const levelMult = 1 + (charLevel - 1) * 0.065;
    const rankMult = 1 + rankIdx * 0.14 + (student.rankLevel - 1) * 0.014;
    const singleBarHp = Math.round(
      (280 + student.attributes.durabilidade * 2.1 + student.attributes.resistencia * 1.4) * rankMult * levelMult,
    );
    const maxHp = singleBarHp * 2;
    const maxEnergy = Math.round(
      (90 + student.attributes.energia * 1.15) * (1 + rankIdx * 0.08 + (charLevel - 1) * 0.03),
    );
    const maxStamina = Math.round((90 + student.attributes.resistencia * 0.9) * (1 + (charLevel - 1) * 0.02));

    return {
      side,
      student,
      power,
      rig,
      ai: new FighterAI(),
      position: spawnPos.clone(),
      velocity: new THREE.Vector3(),
      facingYaw: yaw,
      airHeight: 0,
      airVelY: 0,
      hp: maxHp,
      maxHp,
      energy: maxEnergy,
      maxEnergy,
      stamina: maxStamina,
      maxStamina,
      clip: 'idle',
      clipTime: 0,
      actionLockTimer: 0,
      stunTimer: 0,
      knockdownTimer: 0,
      dodgeInvulnTimer: 0,
      shieldTimer: 0,
      invisTimer: 0,
      speedBuffTimer: 0,
      slowDebuffTimer: 0,
      blindDebuffTimer: 0,
      armorBuffTimer: 0,
      counterWindowTimer: 0,
      isCharging: false,
      chargeTimer: 0,
      pendingTech: null,
      pendingPropId: null,
      meleeHitbox: null,
      techniqueCooldowns: {},
      kineticCharge: 0,
      adaptationStacks: 0,
      comboCount: 0,
      comboResetTimer: 0,
      aiState: 'Observação',
      aiThought: 'Analisando a arena...',
      activeTechniqueLabel: null,
      activeTechniqueTimer: 0,
      isKO: false,
      isSurrendered: false,
      damageDealt: 0,
      powerHits: 0,
      isLevitating: false,
      targetAltitude: 0,
      lanceChargeProgress: 0,
      metalShieldTimer: 0,
      metalShieldHp: 0,
      metalShieldMaxHp: 120,
      orbitingMetals: [],
      pedroArmorTimer: 0,
      pedroArmorSupreme: false,
      pedroArmorDamage: 0,
      pedroSpheresTimer: 0,
      pedroUrbanTimer: 0,
      pedroPlanetaryTimer: 0,
      pedroExhaustionTimer: 0,
      pedroCutsceneType: null,
      pedroCutsceneTimer: 0,
      pedroCutsceneDamageDone: false,
      intangibleTimer: 0,
      shadowArmorTimer: 0,
      beastForm: 'none',
      beastFormTimer: 0,
      beastTransformDelay: 0,
      infinityTimer: 0,
      gateStage: 0,
      gateDrainAccum: 0,
      malakorState:
        student.id === 'vilao_mahoraga' || power.id === 'mahoraga_adaptacao'
          ? createMalakorRuntimeState(maxHp)
          : null,
      muscleStage: 0,
      frenzyTimer: 0,
      focusedCloneId: null,
      cloneTargetTimer: 0,
      kaijuMegaUsed: false,
      mistushiPact: 'human',
      mistushiCharges:
        power.id === 'vinculo_pactual'
          ? Math.max(0, Math.min(4, student.pactChargesRemaining ?? 4))
          : 0,
      mistushiTransformTimer: 0,
      mistushiTransformDuration: 0.9,
      mistushiTransformTarget: 'human',
      mistushiFuryTimer: 0,
      mistushiRegenTimer: 0,
      mistushiSwitchCooldown: 0,
      mistushiManualPact: false,
      maikeState:
        power.id === 'dominio_dimensional' || student.id === 'maike'
          ? createMaike(student.level || 1, {
              hp: maxHp,
              maxHp,
              energy: maxEnergy,
              baseStats: {
                strength: student.attributes.forcaFisica,
                defense: student.attributes.durabilidade,
                speed: student.attributes.velocidade,
              },
              storedInventory: student.maikeInventory,
            })
          : null,
      clarkState:
        student.id === CLARK_STUDENT_ID || power.id === 'superforca'
          ? createClarkRuntimeState()
          : null,
      clarkFloorRipsRemaining: 3,
      nexusLastElement: 'convergence',
      nexusResonanceStacks: 0,
      nexusRegenUsed: 0,
      nexusStepDustTimer: 0,
      ultimateUsedThisMatch: false,
      ultimateCheckTimer: 0,
      ultimateRetryCooldown: 0,
      ultimate2: Ultimate2System.createFighterState(student.id),
      hurtboxWire,
      hitboxWire,
    };
  }

  /**
   * Computes Mistushi's transformation duration & progression mastery bonus from Level 1..100.
   * Daily charge limit ALWAYS remains fixed at 4 at every level.
   */
  private getMistushiMastery(level: number): {
    transformDur: number;
    skillBonus: number;
    pactScaleBonus: number;
    energyDiscount: number;
    cdMult: number;
  } {
    const lv = Math.max(1, Math.min(100, level || 1));
    const transformDur = lv >= 50 ? 0.55 : lv >= 20 ? 0.72 : 0.9;
    const energyDiscount = lv >= 5 ? 0.9 : 1.0;
    const skillBonus = 1.0 + (lv >= 20 ? 0.1 : 0) + (lv >= 75 ? 0.1 : 0) + (lv >= 100 ? 0.1 : 0);
    const pactScaleBonus = (lv >= 35 ? 0.08 : 0) + (lv >= 80 ? 0.08 : 0) + (lv >= 100 ? 0.06 : 0);
    const cdMult = lv >= 75 ? 0.88 : 1.0;
    return { transformDur, skillBonus, pactScaleBonus, energyDiscount, cdMult };
  }

  /**
   * Executes a Vínculo Pactual transformation cleanly in real-time:
   * - Consumes 1 shared daily charge (Rules 1, 2, 4, 6)
   * - Mutually exclusive pacts (Rule 7)
   * - Preserves exact HP % (Rule 11: never alters hp/maxHp or restarts battle)
   */
  private triggerMistushiPact(
    f: FighterActor,
    targetPact: 'demon' | 'angel',
    isManual: boolean,
    isMatchStart = false,
  ): boolean {
    if (f.power.id !== 'vinculo_pactual') return false;
    if (f.mistushiCharges <= 0) return false;
    if (f.mistushiPact === targetPact && f.mistushiTransformTimer <= 0) return false;

    const { transformDur } = this.getMistushiMastery(f.student.level || 1);
    // Preserve HP percentage strictly (maxHp never changes; hp is untouched!)
    f.mistushiCharges = Math.max(0, f.mistushiCharges - 1);
    f.mistushiPact = targetPact;
    f.mistushiTransformTarget = targetPact;
    f.mistushiTransformDuration = transformDur;
    f.mistushiTransformTimer = transformDur;
    f.mistushiSwitchCooldown = 4.2;
    f.mistushiFuryTimer = 0;
    f.mistushiRegenTimer = 0;
    f.clip = 'cast';
    f.clipTime = 0;
    if (!isMatchStart) {
      f.actionLockTimer = Math.min(0.55, transformDur * 0.65);
    }

    if (targetPact === 'angel') {
      f.isLevitating = true;
      f.targetAltitude = 0.85;
      f.activeTechniqueLabel = 'Pacto Angelical';
      f.activeTechniqueTimer = 2.0;
      this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.1), '#fde047', '#ffffff', 1.45);
      this.spawnFloatingText(f.position.clone().setY(f.airHeight + 2.2), 'PACTO ANGELICAL!', '#facc15', true);
      soundSynth.playPowerCast('shield');
    } else {
      f.isLevitating = false;
      f.targetAltitude = 0;
      f.activeTechniqueLabel = 'Pacto Demoníaco';
      f.activeTechniqueTimer = 2.0;
      this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.1), '#ef4444', '#7f1d1d', 1.5);
      this.spawnFloatingText(f.position.clone().setY(f.airHeight + 2.2), 'PACTO DEMONÍACO!', '#ef4444', true);
      soundSynth.playPowerCast('melee');
    }

    const label = targetPact === 'demon' ? 'Pacto Demoníaco' : 'Pacto Angelical';
    const prefix = isMatchStart
      ? 'Sorteio inicial do Vínculo Pactual:'
      : isManual
        ? 'Comando manual ativado:'
        : 'Alternou o espírito para';
    this.pushLog(
      f.student.name,
      `${prefix} ${label}! (${f.mistushiCharges}/4 transformações restantes hoje)`,
      'power',
    );
    this.callbacks.onPactChargeChange?.(f.student.id, f.mistushiCharges);
    this.emitHud();
    return true;
  }

  private clearOrbitingMetals(f: FighterActor): void {
    for (const m of f.orbitingMetals) {
      this.scene.remove(m);
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
    f.orbitingMetals = [];
  }

  private clearFighters(): void {
    this.ultimateController.forceCancel();
    this.emergencyAwakeningBanner = null;
    if (!this.fighters) return;
    for (const f of this.fighters) {
      this.clearOrbitingMetals(f);
      if (f.maikePrisonMesh) {
        this.scene.remove(f.maikePrisonMesh);
        f.maikePrisonMesh = undefined;
      }
      this.scene.remove(f.rig.root);
      this.scene.remove(f.hitboxWire);
      f.hitboxWire.geometry.dispose();
      (f.hitboxWire.material as THREE.Material).dispose();
      f.rig.dispose();
    }
    this.fighters = null;
  }

  private handleResize = (): void => {
    // Use clientWidth/clientHeight (untransformed CSS layout size) instead of
    // getBoundingClientRect(), which swaps width & height under CSS rotate(90deg) and stretches 3D.
    const cw = Math.max(1, this.container.clientWidth || window.innerWidth);
    const ch = Math.max(1, this.container.clientHeight || window.innerHeight);

    const aspect = cw / ch;
    this.camera.aspect = aspect;
    this.camera.fov = aspect > 1.9 ? 40 : 44;
    this.camera.updateProjectionMatrix();

    const preset = RESOLUTION_MAP[this.graphics.resolution];
    if (preset) {
      // Scale internal resolution preserving exact container aspect ratio (square pixels, zero stretching).
      // On CPU/software WebGL, cap vertical height slightly to keep PC framerates smooth without altering aspect.
      const internalH = this.isSoftwareGl
        ? Math.min(preset.h, preset.h <= 270 ? 216 : 300)
        : preset.h;
      const internalW = Math.max(160, Math.round(internalH * aspect));
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(internalW, internalH, false);
      ps1ShaderUniforms.uSnapRes.value.set(Math.round(internalW * 0.45), Math.round(internalH * 0.55));
    } else if (this.isSoftwareGl) {
      const internalH = Math.min(ch, 320);
      const internalW = Math.max(160, Math.round(internalH * aspect));
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(internalW, internalH, false);
      ps1ShaderUniforms.uSnapRes.value.set(220, 140);
    } else {
      const isMobileDevice =
        typeof window !== 'undefined' &&
        (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
          Math.min(window.innerWidth, window.innerHeight) <= 640);
      this.renderer.setPixelRatio(isMobileDevice ? 1 : Math.min(window.devicePixelRatio, 1.5));
      this.renderer.setSize(cw, ch, false);
      ps1ShaderUniforms.uSnapRes.value.set(280, 180);
    }
  };

  private startLoop(): void {
    const afterDraw = (renderStartMs: number, cb: () => void) => {
      if (this.disposed) return;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        this.frameId = window.setTimeout(cb, 24);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          const elapsed = performance.now() - renderStartMs;
          const breath = elapsed < 18 ? 14 : elapsed < 40 ? 20 : 30;
          this.frameId = window.setTimeout(cb, breath);
        }
      };
      this.frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (this.disposed) return;

      // Suspend 3D CPU/GPU work when browser tab is hidden or a fullscreen modal covers the arena
      if (document.hidden || this.renderingSuspended) {
        this.lastNow = performance.now();
        this.frameId = window.setTimeout(tick, 180);
        return;
      }

      const now = performance.now();
      const rawDt = Math.min(0.085, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;

      this.stepSimulation(rawDt);
      const renderStart = performance.now();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(renderStart, tick);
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

  private stepSimulation(rawDt: number): void {
    if (this.phase === 'cutscene' && this.cutsceneRig) {
      this.cutsceneElapsed += rawDt;
      this.crowdExcitement = 1.0;
      this.arena.update(rawDt, this.cutsceneElapsed, 1.0);

      const isPedroChampion = this.cutsceneStudentId === 'pedro_azevedo';
      const isWilliamChampion = this.cutsceneStudentId === 'william_duarte';
      const champBeastForm: BeastForm = this.cutsceneStudentId === 'bill' ? 'trex' : 'none';
      const champAirHeight = isPedroChampion ? 0.52 + Math.sin(this.cutsceneElapsed * 3.0) * 0.12 : 0;

      animateCharacterRig(
        this.cutsceneRig,
        'victory',
        this.cutsceneElapsed,
        this.cutsceneElapsed,
        rawDt,
        champAirHeight,
        0.95,
        0,
        1.0,
        isPedroChampion,
        0,
        false,
        isWilliamChampion,
        champBeastForm,
      );

      if (this.cutsceneStageGroup) {
        const halo = this.cutsceneStageGroup.getObjectByName('championHalo');
        if (halo) {
          halo.rotation.z += rawDt * 1.6;
          const s = 1 + Math.sin(this.cutsceneElapsed * 4.0) * 0.06;
          halo.scale.set(s, s, 1);
        }
        const trophy = this.cutsceneStageGroup.getObjectByName('championTrophy');
        if (trophy) {
          trophy.rotation.y += rawDt * 1.8;
          trophy.position.y = 1.32 + Math.sin(this.cutsceneElapsed * 2.8) * 0.14;
        }
      }

      // Celebratory stadium fireworks bursts
      this.cutsceneFireworkTimer -= rawDt;
      if (this.cutsceneFireworkTimer <= 0) {
        this.cutsceneFireworkTimer = 1.15;
        const fxX = (Math.random() - 0.5) * 8.5;
        const fxY = 2.8 + Math.random() * 2.4;
        const fxZ = -3.2 - Math.random() * 2.5;
        const col = Math.random() > 0.45 ? '#fbbf24' : this.cutscenePowerColor;
        this.vfx.spawnExplosion(new THREE.Vector3(fxX, fxY, fxZ), col, '#fef08a', 0.9);
      }

      this.vfx.update(rawDt);

      // Smooth 3-stage heroic stadium camera: low push-in -> dramatic panoramic front-arc orbit
      const t = this.cutsceneElapsed;
      const desiredPos = _vB;
      const desiredLook = _vC;
      if (t < 2.2) {
        const p = Math.min(1, t / 2.2);
        const ease = 1 - Math.pow(1 - p, 3);
        desiredPos.set(Math.sin(ease * 0.45) * 1.4, 1.3 + ease * 0.7, 7.6 - ease * 3.1);
        desiredLook.set(0, 1.35 + ease * 0.15, 0);
      } else {
        const orbitT = t - 2.2;
        const sweepAngle = Math.sin(orbitT * 0.48) * 0.92;
        const radius = 4.65;
        desiredPos.set(
          Math.sin(sweepAngle) * radius,
          1.95 + Math.sin(orbitT * 0.7) * 0.25,
          Math.cos(sweepAngle) * radius,
        );
        desiredLook.set(0, 1.42, 0);
      }

      this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, desiredPos.x, 4.5, rawDt);
      this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, desiredPos.y, 4.5, rawDt);
      this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, desiredPos.z, 4.5, rawDt);
      this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, desiredLook.x, 6.0, rawDt);
      this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, desiredLook.y, 6.0, rawDt);
      this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, desiredLook.z, 6.0, rawDt);

      this.camera.position.copy(this.camPosCurrent);
      if (this.cameraShake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
        this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.8);
      }
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    if (!this.fighters) return;

    // Update arena animations (animated stadium crowd / beacons / ambient lamps)
    this.crowdExcitement = THREE.MathUtils.damp(this.crowdExcitement, 0.22, 1.4, rawDt);
    this.arena.update(rawDt, this.matchElapsed, this.crowdExcitement);

    if (this.paused) {
      if (this.cameraMode === 'orbit') this.updateFreeCamera(rawDt);
      return;
    }

    // Complete Combat Freeze while any 40-character Storm 3 Superattack, Pedro L, or Nhar'Zul Cutscene plays!
    if (this.ultimateController.isActive()) {
      this.ultimateController.update(rawDt);
      this.vfx.update(rawDt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.pedroUltimateCutscene) {
      this.updatePedroUltimateCutscene(rawDt);
      this.vfx.update(rawDt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.malakorCutscene) {
      this.updateMalakorCutscene(rawDt);
      this.vfx.update(rawDt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.possessionCutscene) {
      this.updatePossessionCutscene(rawDt);
      this.vfx.update(rawDt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      this.updateCamera(rawDt);
      return;
    }

    const cineSlow = this.cinematicZoomTimer > 0 ? 0.42 : 1.0;
    const dt = rawDt * this.timeScale * cineSlow;
    this.matchElapsed += dt;

    if (this.cinematicZoomTimer > 0) {
      this.cinematicZoomTimer -= rawDt;
      if (this.cinematicZoomTimer <= 0 && this.phase === 'fighting') {
        this.cinematicBanner = null;
      }
    }

    if (this.cinematicBannerTimer > 0) {
      this.cinematicBannerTimer -= rawDt;
      if (this.cinematicBannerTimer <= 0 && this.phase === 'fighting') {
        this.cinematicBanner = null;
      }
    }

    const [f1, f2] = this.fighters;

    if (this.phase === 'intro') {
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0.55) {
        this.cinematicBanner = 'COMBATE!';
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fighting';
        this.cinematicBanner = null;
      }
      this.vfx.update(dt);
      this.animateBothFighters(dt);
      this.updateCamera(rawDt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.phase === 'fighting') {
      if (!this.graphics.infiniteBattleTime) {
        this.matchTimer = Math.max(0, this.matchTimer - dt);
      }

      if (this.emergencyAwakeningBanner) {
        this.emergencyAwakeningBanner.timer -= rawDt;
        if (this.emergencyAwakeningBanner.timer <= 0) {
          this.emergencyAwakeningBanner = null;
        }
      }

      this.updateFighter(f1, f2, dt);
      this.updateFighter(f2, f1, dt);
      this.resolveFighterSeparation(f1, f2);
      this.updateArenaProps(dt, f1, f2);
      this.updateProjectilesAndAreas(dt, f1, f2);
      this.checkEmergencyAwakening(f1);
      this.checkEmergencyAwakening(f2);
      this.vfx.update(dt);

      // Check victory conditions
      if (f1.isKO || f2.isKO || f1.isSurrendered || f2.isSurrendered) {
        this.phase = 'ko';
        this.phaseTimer = 2.4;
        this.cinematicZoomTimer = 1.6;
        if (f1.isKO || f1.isSurrendered) {
          this.winnerSide = 2;
          this.finishReason = f1.isSurrendered ? 'Rendição' : 'Nocaute';
          this.cinematicTarget.copy(f1.position).setY(0.8);
          this.cinematicBanner = f1.isSurrendered ? 'RENDIÇÃO!' : 'NOCAUTE!';
        } else {
          this.winnerSide = 1;
          this.finishReason = f2.isSurrendered ? 'Rendição' : 'Nocaute';
          this.cinematicTarget.copy(f2.position).setY(0.8);
          this.cinematicBanner = f2.isSurrendered ? 'RENDIÇÃO!' : 'NOCAUTE!';
        }
        soundSynth.playKO();
        // Trigger Kaiju victory roar or KO collapse cleanly
        for (const c of this.vfx.clones) {
          if (!c.kaijuRig) continue;
          if (c.ownerSide === this.winnerSide) {
            c.life = Math.max(c.life, 10);
            this.vfx.setKaijuClip(c, 'victory', 4.0);
          } else {
            this.vfx.setKaijuClip(c, 'ko', 4.0);
          }
        }
        this.pushLog(
          'Arena Nexus',
          `${this.winnerSide === 1 ? f1.student.name : f2.student.name} vence por ${this.finishReason}!`,
          'system',
        );
      } else if (!this.graphics.infiniteBattleTime && this.matchTimer <= 0) {
        this.phase = 'ko';
        this.phaseTimer = 1.8;
        this.finishReason = 'Decisão por Tempo';
        const r1 = f1.hp / f1.maxHp;
        const r2 = f2.hp / f2.maxHp;
        this.winnerSide = Math.abs(r1 - r2) < 0.02 ? 'draw' : r1 > r2 ? 1 : 2;
        this.cinematicBanner = 'TEMPO ESGOTADO!';
        soundSynth.playKO();
      }
    } else if (this.phase === 'ko') {
      this.phaseTimer -= rawDt;
      this.vfx.update(dt);
      this.animateBothFighters(dt);
      if (this.phaseTimer <= 0 && !this.matchFinishEmitted) {
        this.phase = 'finished';
        this.matchFinishEmitted = true;
        this.emitMatchComplete();
      }
    } else {
      this.vfx.update(dt);
      this.animateBothFighters(dt);
    }

    this.updateCamera(rawDt);
    this.pruneFloatingDamages();
    this.emitHudThrottled(rawDt);
  }

  private emitMatchComplete(): void {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    const winnerId =
      this.winnerSide === 1 ? f1.student.id : this.winnerSide === 2 ? f2.student.id : null;
    const adaptedPowersUpdates: Record<string, Record<string, number>> = {};
    const pactChargesUpdates: Record<string, number> = {};
    const maikeInventoryUpdates: Record<string, string[]> = {};
    for (const f of [f1, f2]) {
      // Malakor always resets adaptation cleanly at the end of every battle (next battle starts Human at 0%)
      if (f.malakorState) {
        adaptedPowersUpdates[f.student.id] = {};
      }
      // Rule 9: Upon finishing combat, Mistushi returns cleanly to Human Form!
      if (f.power.id === 'vinculo_pactual') {
        f.mistushiPact = 'human';
        f.mistushiTransformTimer = 0;
        f.mistushiFuryTimer = 0;
        f.mistushiRegenTimer = 0;
        f.isLevitating = false;
        f.targetAltitude = 0;
        pactChargesUpdates[f.student.id] = f.mistushiCharges;
        this.callbacks.onPactChargeChange?.(f.student.id, f.mistushiCharges);
        this.pushLog(
          f.student.name,
          `Combate encerrado: retornou à Forma Humana (${f.mistushiCharges}/4 transformações restantes hoje).`,
          'system',
        );
      }
      // Maike: return cleanly to Human Form after Titan possession & persist dimensional inventory!
      if (f.maikeState) {
        if (f.maikeState.form === 'titan' || f.maikeState.isTransforming) {
          endPossession(f.maikeState);
          this.pushLog(
            f.student.name,
            "Combate encerrado: Nhar'Zul recuou para as profundezas da dimensão e Maike voltou à forma humana.",
            'system',
          );
        }
        f.maikeState.trappedOpponent = null;
        if (f.maikePrisonMesh) {
          this.scene.remove(f.maikePrisonMesh);
          f.maikePrisonMesh = undefined;
        }
        maikeInventoryUpdates[f.student.id] = exportPersistentInventory(f.maikeState);
      }
    }

    const summary: MatchSummary = {
      id: `match_${Date.now()}`,
      timestamp: Date.now(),
      arenaId: this.currentArenaId,
      p1Id: f1.student.id,
      p2Id: f2.student.id,
      winnerId,
      reason: this.finishReason || 'Decisão por Tempo',
      durationSec: Math.round(this.matchElapsed),
      p1DamageDealt: Math.round(f1.damageDealt),
      p2DamageDealt: Math.round(f2.damageDealt),
      p1PowerHits: f1.powerHits,
      p2PowerHits: f2.powerHits,
      adaptedPowersUpdates:
        Object.keys(adaptedPowersUpdates).length > 0 ? adaptedPowersUpdates : undefined,
      pactChargesUpdates:
        Object.keys(pactChargesUpdates).length > 0 ? pactChargesUpdates : undefined,
      maikeInventoryUpdates:
        Object.keys(maikeInventoryUpdates).length > 0 ? maikeInventoryUpdates : undefined,
    };
    this.callbacks.onMatchFinish(summary, this.winnerSide || 'draw');
    this.emitHud();
  }

  private makeRuntimeView(f: FighterActor, enemy: FighterActor): FighterRuntimeView {
    // Detect incoming projectile or close melee attack
    let incomingThreat = false;
    let incomingThreatDist = 99;
    if (enemy.meleeHitbox && enemy.meleeHitbox.active) {
      const d = f.position.distanceTo(enemy.position);
      if (d < 3.6) {
        incomingThreat = true;
        incomingThreatDist = d;
      }
    }
    for (const proj of this.vfx.projectiles) {
      if (proj.ownerSide === f.side) continue;
      const d = proj.position.distanceTo(f.position);
      if (d < 4.8) {
        incomingThreat = true;
        incomingThreatDist = Math.min(incomingThreatDist, d);
      }
    }

    return {
      side: f.side,
      student: f.student,
      power: f.power,
      position: f.position,
      hp: f.hp,
      maxHp: f.maxHp,
      energy: f.energy,
      maxEnergy: f.maxEnergy,
      stamina: f.stamina,
      maxStamina: f.maxStamina,
      isAttacking: f.actionLockTimer > 0 && (f.clip === 'punch' || f.clip === 'kick' || f.clip === 'heavy' || f.clip === 'cast'),
      isCharging: f.isCharging,
      isBlocking: f.clip === 'block',
      isDodging: f.dodgeInvulnTimer > 0,
      isStunned: f.stunTimer > 0,
      isKnockedDown: f.knockdownTimer > 0,
      isKO: f.isKO,
      isSurrendered: f.isSurrendered,
      techniqueCooldowns: f.techniqueCooldowns,
      kineticCharge: f.kineticCharge,
      adaptationStacks: f.adaptationStacks,
      incomingThreat,
      incomingThreatDist,
      orbitingMetalCount: f.orbitingMetals.length,
      hasMetalShield: f.metalShieldTimer > 0 && f.metalShieldHp > 0,
      hasShadowArmor: f.shadowArmorTimer > 0,
      activeBeastForm: f.beastForm,
      beastTransformDelay: f.beastTransformDelay,
      hasInfinity: f.infinityTimer > 0,
      gateStage: f.gateStage,
      malakorState: f.malakorState,
      muscleStage: f.muscleStage,
      hasActiveKaiju: this.vfx.clones.some((c) => c.ownerSide === f.side && Boolean(c.kaijuRig) && c.hp > 0),
      kaijuIsMega: this.vfx.clones.some(
        (c) =>
          c.ownerSide === f.side &&
          Boolean(c.kaijuRig) &&
          (Boolean(c.kaijuMega) || (c.kaijuMegaSequenceTimer ?? -1) >= 0) &&
          c.hp > 0,
      ),
      kaijuMegaUsed: f.kaijuMegaUsed,
      kaijuExhausted: this.vfx.clones.some(
        (c) => c.ownerSide === f.side && Boolean(c.kaijuRig) && (c.kaijuExhaustionTimer || 0) > 0 && c.hp > 0,
      ),
      mistushiPact: f.power.id === 'vinculo_pactual' ? f.mistushiPact : undefined,
      mistushiCharges: f.power.id === 'vinculo_pactual' ? f.mistushiCharges : undefined,
      mistushiManualPact: f.power.id === 'vinculo_pactual' ? f.mistushiManualPact : undefined,
      mistushiSwitchCooldown: f.power.id === 'vinculo_pactual' ? f.mistushiSwitchCooldown : undefined,
      mistushiFuryActive: f.mistushiFuryTimer > 0,
      mistushiRegenActive: f.mistushiRegenTimer > 0,
      maikeForm: f.maikeState?.form,
      maikeIntangible: f.maikeState?.intangible,
      maikeTransforming: f.maikeState?.isTransforming,
      maikeHasWeapon: Boolean(f.maikeState?.equippedItemId),
      maikeOpponentInVoid: Boolean(f.maikeState?.trappedOpponent),
      maikeHasPrison: Boolean(f.maikeState?.trappedOpponent?.prison && !f.maikeState.trappedOpponent.prison.destroyed),
      clarkMood: f.clarkState?.mood,
      clarkGlassesState: f.clarkState?.glassesState,
      clarkHasLiftableProp: Boolean(
        f.clarkState &&
          this.arena.props.some((p) =>
            canLiftObject(
              { level: f.student.level || 1 },
              {
                id: p.id,
                label: p.label,
                massKg: p.massKg,
                liftable: p.liftable,
                destroyed: p.destroyed,
                heldBy: p.heldBySide,
              },
            ),
          ),
      ),
      clarkHoldingProp: Boolean(f.clarkState?.heldPropId),
      clarkLiftingCapacityKg: f.clarkState ? getLiftingCapacity(f.student.level || 1) : undefined,
      matchElapsed: this.matchElapsed,
    };
  }

  private updateFighter(f: FighterActor, enemy: FighterActor, dt: number): void {
    // Decrement timers
    f.clipTime += dt;
    f.actionLockTimer = Math.max(0, f.actionLockTimer - dt);
    f.stunTimer = Math.max(0, f.stunTimer - dt);
    f.knockdownTimer = Math.max(0, f.knockdownTimer - dt);
    f.ultimateRetryCooldown = Math.max(0, f.ultimateRetryCooldown - dt);
    f.dodgeInvulnTimer = Math.max(0, f.dodgeInvulnTimer - dt);
    f.shieldTimer = Math.max(0, f.shieldTimer - dt);
    f.invisTimer = Math.max(0, f.invisTimer - dt);
    f.speedBuffTimer = Math.max(0, f.speedBuffTimer - dt);
    f.slowDebuffTimer = Math.max(0, f.slowDebuffTimer - dt);
    f.blindDebuffTimer = Math.max(0, f.blindDebuffTimer - dt);
    f.armorBuffTimer = Math.max(0, f.armorBuffTimer - dt);
    f.counterWindowTimer = Math.max(0, f.counterWindowTimer - dt);
    f.intangibleTimer = Math.max(0, f.intangibleTimer - dt);
    f.shadowArmorTimer = Math.max(0, f.shadowArmorTimer - dt);
    f.beastTransformDelay = Math.max(0, f.beastTransformDelay - dt);
    f.infinityTimer = Math.max(0, f.infinityTimer - dt);
    f.frenzyTimer = Math.max(0, f.frenzyTimer - dt);
    f.mistushiTransformTimer = Math.max(0, f.mistushiTransformTimer - dt);
    f.mistushiFuryTimer = Math.max(0, f.mistushiFuryTimer - dt);
    f.mistushiRegenTimer = Math.max(0, f.mistushiRegenTimer - dt);
    f.mistushiSwitchCooldown = Math.max(0, f.mistushiSwitchCooldown - dt);
    if (f.beastFormTimer > 0) {
      f.beastFormTimer = Math.max(0, f.beastFormTimer - dt);
      if (f.beastFormTimer <= 0 && f.beastForm !== 'none') {
        f.beastForm = 'none';
        f.beastTransformDelay = Math.max(f.beastTransformDelay, 8.5);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), '#22c55e', false);
      }
    }
    if (f.metalShieldTimer > 0) {
      f.metalShieldTimer = Math.max(0, f.metalShieldTimer - dt);
      if (f.metalShieldTimer <= 0) f.metalShieldHp = 0;
    }

    // Ambient spatial motes when Prof. Jack's Mugen Infinity is active
    if (f.infinityTimer > 0 && !f.isKO && Math.random() < 0.25) {
      this.vfx.spawnTrailParticle(
        new THREE.Vector3(
          f.position.x + (Math.random() - 0.5) * 1.15,
          f.airHeight + 0.5 + Math.random() * 1.3,
          f.position.z + (Math.random() - 0.5) * 1.15,
        ),
        Math.random() > 0.35 ? '#38bdf8' : '#a855f7',
        0.52,
      );
    }

    // Lee (8 Inner Gates): intense chakra steam & continuous HP drain that escalates per Gate!
    if (f.gateStage > 0 && !f.isKO && !f.isSurrendered) {
      const drainRates = [0, 0.006, 0.009, 0.013, 0.018, 0.024, 0.031, 0.04, 0.056];
      const drainPerSec = f.maxHp * (drainRates[Math.min(8, f.gateStage)] || 0.01);
      const stepDrain = drainPerSec * dt;
      f.hp = Math.max(0, f.hp - stepDrain);
      f.gateDrainAccum += stepDrain;

      if (f.gateDrainAccum >= Math.max(6, f.maxHp * 0.028)) {
        const shown = Math.round(f.gateDrainAccum);
        f.gateDrainAccum = 0;
        this.spawnFloatingText(
          f.position.clone().setY(1.9),
          `-${shown}`,
          f.gateStage >= 8 ? '#ef4444' : '#f87171',
          false,
        );
      }

      if (Math.random() < 0.16 + f.gateStage * 0.055) {
        const gateColor =
          f.gateStage >= 8
            ? Math.random() > 0.35
              ? '#ef4444'
              : '#f97316'
            : f.gateStage >= 6
            ? '#38bdf8'
            : '#22c55e';
        this.vfx.spawnTrailParticle(
          new THREE.Vector3(
            f.position.x + (Math.random() - 0.5) * 0.72,
            f.airHeight + 0.35 + Math.random() * 1.35,
            f.position.z + (Math.random() - 0.5) * 0.72,
          ),
          gateColor,
          0.5 + f.gateStage * 0.04,
        );
      }

      if (f.hp <= 0) {
        f.isKO = true;
        f.clip = 'ko';
        f.gateStage = 0;
        this.vfx.spawnExplosion(f.position.clone().setY(1.0), '#ef4444', '#f97316', 1.3);
        this.pushLog(
          f.student.name,
          'O corpo chegou ao limite dos Oito Portões Internos e entrou em colapso!',
          'system',
        );
      }
    }

    // Malakor — Adaptação Evolutiva tick & strict 1st-bar Reafirmação Suprema catch-all (covers Ultimates/DOTs!)
    if (f.malakorState) {
      const malakorAttacking = Boolean(f.meleeHitbox?.active) || f.clip === 'punch' || f.clip === 'heavy' || f.clip === 'cast';
      tickMalakorState(
        f.malakorState,
        dt,
        f.hp / Math.max(1, f.maxHp),
        malakorAttacking,
        f.isKO || f.isSurrendered,
      );
      // Ambient crimson/purple scar energy motes at higher adaptation stages or Transformed form
      if (!f.isKO && (f.malakorState.form === 'TRANSFORMADO' || f.malakorState.scarStage >= 4) && Math.random() < (f.malakorState.form === 'TRANSFORMADO' ? 0.24 : 0.12)) {
        const ySpan = f.malakorState.form === 'TRANSFORMADO' ? 2.6 : 1.5;
        this.vfx.spawnTrailParticle(
          new THREE.Vector3(
            f.position.x + (Math.random() - 0.5) * 0.95,
            f.airHeight + 0.4 + Math.random() * ySpan,
            f.position.z + (Math.random() - 0.5) * 0.95,
          ),
          Math.random() < 0.72 ? '#dc2626' : '#9333ea',
          f.malakorState.form === 'TRANSFORMADO' ? 0.62 : 0.42,
        );
      }
      // STRICT 1st-bar destruction trigger (only when 1st life bar hits 0 -> hp <= maxHp * 0.5 && hp > 0)
      if (
        this.phase === 'fighting' &&
        f.malakorState.form === 'HUMANO' &&
        !f.malakorState.transformationUsed &&
        !f.isKO &&
        !f.isSurrendered &&
        f.hp > 0 &&
        f.hp <= f.maxHp * 0.5
      ) {
        if (this.tryTriggerMalakorReafirmacao(f)) {
          return;
        }
      }
    }

    // Nexus Rework Passives: Regeneração Orgânica (capped balanced regen) + 850kg heavy step dust
    if (f.student.id === 'nexus' && !f.isKO && !f.isSurrendered) {
      const nx = f.rig.primordialRig?.nexusRework;
      // Passive 3: Regeneração Orgânica (left arm roots slowly restore minor HP up to 12% maxHp cap)
      const regenCap = f.maxHp * 0.12;
      if (f.hp > 0 && f.hp < f.maxHp * 0.86 && f.stunTimer <= 0 && f.nexusRegenUsed < regenCap) {
        const healStep = Math.min(f.maxHp * 0.011 * dt, regenCap - f.nexusRegenUsed);
        f.hp = Math.min(f.maxHp, f.hp + healStep);
        f.nexusRegenUsed += healStep;
        if (nx) nx.plantExpand = Math.max(nx.plantExpand, 0.25);
        if (Math.random() < 0.08) {
          const lh = new THREE.Vector3();
          f.rig.leftHand.getWorldPosition(lh);
          this.vfx.spawnTrailParticle(lh, '#22c55e', 0.45);
        }
      }
      // 850kg heavy authoritative steps kick up subtle dust/mineral impact
      if ((f.clip === 'walk' || f.clip === 'run') && f.airHeight <= 0.08) {
        f.nexusStepDustTimer -= dt;
        if (f.nexusStepDustTimer <= 0) {
          f.nexusStepDustTimer = f.clip === 'run' ? 0.26 : 0.48;
          this.vfx.spawnImpactBurst(f.position.clone().setY(0.08), '#a855f7', false);
          this.cameraShake = Math.max(this.cameraShake, f.clip === 'run' ? 0.06 : 0.03);
        }
      }
    }

    // Ambient shadow wisps while William wears Armadura de Sombras
    if (f.shadowArmorTimer > 0 && !f.isKO && Math.random() < 0.24) {
      this.vfx.spawnTrailParticle(
        new THREE.Vector3(
          f.position.x + (Math.random() - 0.5) * 0.75,
          f.airHeight + 0.5 + Math.random() * 1.15,
          f.position.z + (Math.random() - 0.5) * 0.75,
        ),
        Math.random() > 0.35 ? '#9333ea' : '#1e1b4b',
        0.58,
      );
    }

    // Ambient primal morph aura while Bill is transformed into a beast
    if (f.beastForm !== 'none' && !f.isKO && Math.random() < 0.2) {
      this.vfx.spawnTrailParticle(
        new THREE.Vector3(
          f.position.x + (Math.random() - 0.5) * 1.1,
          f.airHeight + 0.4 + Math.random() * 1.25,
          f.position.z + (Math.random() - 0.5) * 1.1,
        ),
        f.beastForm === 'trex' ? '#f59e0b' : '#22c55e',
        0.62,
      );
    }

    if (f.activeTechniqueTimer > 0) {
      f.activeTechniqueTimer -= dt;
      if (f.activeTechniqueTimer <= 0) f.activeTechniqueLabel = null;
    }

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    for (const k of Object.keys(f.techniqueCooldowns)) {
      if (f.techniqueCooldowns[k] > 0) {
        f.techniqueCooldowns[k] = Math.max(0, f.techniqueCooldowns[k] - dt);
      }
    }

    // Passive stamina & energy regeneration (Pedro recharges rapidly inside his aerial Escudo de Metal!)
    // Bill drains energy continuously while sustaining a giant animal transformation!
    const metalShieldActive = f.metalShieldTimer > 0 && f.metalShieldHp > 0;
    const isTransformedBeast = f.beastForm !== 'none';
    const sixEyesRegenBonus = f.power.id === 'ilimitado_seis_olhos' ? 1.55 : 1.0;
    const energyRegen = isTransformedBeast
      ? 0
      : ((3.8 + f.student.attributes.controleEnergetico * 0.055) *
          (f.aiState === 'Recuperação de energia' ? 2.6 : 1.0) *
          sixEyesRegenBonus +
        (metalShieldActive ? 11.5 : 0));
    f.energy = Math.min(f.maxEnergy, f.energy + energyRegen * dt);
    if (isTransformedBeast && !f.isKO) {
      const beastDrainPerSec =
        f.beastForm === 'trex'
          ? 12.5
          : f.beastForm === 'rhino'
          ? 8.5
          : f.beastForm === 'gorilla'
          ? 6.8
          : 4.5;
      f.energy = Math.max(0, f.energy - beastDrainPerSec * dt);
      if (f.energy <= 1) {
        f.beastForm = 'none';
        f.beastFormTimer = 0;
        f.beastTransformDelay = Math.max(f.beastTransformDelay, 9.5);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), '#94a3b8', false);
        this.pushLog(
          f.student.name,
          'Ficou sem energia para manter a metamorfose e retornou à forma humana!',
          'system',
        );
      }
    }
    f.stamina = Math.min(f.maxStamina, f.stamina + (10 + f.student.attributes.resistencia * 0.09) * dt);

    // Regeneration power subtle passive sustain
    if (f.power.id === 'regeneracao' && !f.isKO && f.energy > 12 && f.hp < f.maxHp) {
      const regenAmt = (2.4 + f.student.attributes.dominioPoder * 0.04) * dt;
      f.hp = Math.min(f.maxHp, f.hp + regenAmt);
      f.energy = Math.max(0, f.energy - regenAmt * 0.35);
    }

    // Mistushi — Pacto Angelical passive Regeneration (1% maxHp/s) + active Regeneração Divina HoT + Angelic Flight!
    if (f.power.id === 'vinculo_pactual' && !f.isKO && !f.isSurrendered) {
      if (f.mistushiPact === 'angel') {
        const mastery = this.getMistushiMastery(f.student.level || 1);
        // Passive 1% max HP per second (scaled slightly with mastery at high level)
        const basePassiveRate = 0.01 * (1 + mastery.pactScaleBonus * 0.5);
        const activeHoTRate = f.mistushiRegenTimer > 0 ? 0.022 * mastery.skillBonus : 0;
        const healStep = f.maxHp * (basePassiveRate + activeHoTRate) * dt;
        if (f.hp < f.maxHp) {
          f.hp = Math.min(f.maxHp, f.hp + healStep);
        }
        // Smooth angelic flight hovering (Asas Sagradas)
        const canFly = f.knockdownTimer <= 0 && f.stunTimer <= 0;
        if (canFly) {
          f.isLevitating = true;
          const desiredAlt =
            f.aiState === 'Recuo' || f.aiState === 'Esquiva' || f.aiState === 'Defesa'
              ? 1.55
              : f.aiState === 'Ataque especial'
                ? 1.25
                : 0.72;
          f.targetAltitude = desiredAlt;
          f.airHeight = THREE.MathUtils.damp(f.airHeight, f.targetAltitude, 4.5, dt);
          f.airVelY = 0;
          if (Math.random() < 0.14) {
            this.vfx.spawnTrailParticle(
              new THREE.Vector3(
                f.position.x + (Math.random() - 0.5) * 0.85,
                f.airHeight + 0.6 + Math.random() * 0.9,
                f.position.z + (Math.random() - 0.5) * 0.85,
              ),
              Math.random() > 0.35 ? '#fef08a' : '#ffffff',
              0.42,
            );
          }
        } else {
          f.isLevitating = false;
          f.targetAltitude = 0;
        }
      } else {
        // Demon or Human form remains grounded
        if (f.isLevitating) {
          f.isLevitating = false;
          f.targetAltitude = 0;
        }
        if (f.mistushiPact === 'demon' && Math.random() < (f.mistushiFuryTimer > 0 ? 0.32 : 0.16)) {
          this.vfx.spawnTrailParticle(
            new THREE.Vector3(
              f.position.x + (Math.random() - 0.5) * 0.85,
              f.airHeight + 0.35 + Math.random() * 1.25,
              f.position.z + (Math.random() - 0.5) * 0.85,
            ),
            Math.random() > 0.35 ? '#ef4444' : '#7f1d1d',
            f.mistushiFuryTimer > 0 ? 0.66 : 0.48,
          );
        }
      }
    }

    // Maike — Domínio Dimensional runtime tick (5s Titan transformation, intangibility, Lv.90 Presence, 3D Void Prison!)
    if (f.maikeState && !f.isKO && !f.isSurrendered) {
      const m = f.maikeState;
      m.hp = f.hp;
      m.maxHp = f.maxHp;
      if (m.form === 'human' && !m.isTransforming) {
        m.baseMaxHp = f.maxHp;
      }
      m.energy = f.energy;

      if (f.actionLockTimer <= 0 && m.isAttacking) {
        finishAttack(m);
      }

      if (m.portalTimer > 0) {
        m.portalTimer = Math.max(0, m.portalTimer - dt);
        if (m.portalTimer <= 0) m.portalPurpose = 'none';
      }

      if (m.intangible) {
        m.intangibleTimer = Math.max(0, m.intangibleTimer - dt);
        if (m.intangibleTimer <= 0) {
          materialize(m);
        } else if (Math.random() < 0.24) {
          this.vfx.spawnTrailParticle(
            new THREE.Vector3(
              f.position.x + (Math.random() - 0.5) * (m.form === 'titan' ? 2.4 : 0.9),
              f.airHeight + 0.5 + Math.random() * (m.form === 'titan' ? 3.8 : 1.2),
              f.position.z + (Math.random() - 0.5) * (m.form === 'titan' ? 2.4 : 0.9),
            ),
            Math.random() > 0.4 ? '#e040ff' : '#a000ff',
            m.form === 'titan' ? 0.9 : 0.48,
          );
        }
      }

      // 5-second 4-Stage Real-Time Cinematic Transformation (Lv.100 Possessão Suprema -> 5.00m Titã do Vazio + 10× VIDA!)
      if (m.isTransforming) {
        const prevForm = m.form;
        const prevProg = m.transformProgress;
        const hpRatioBefore = f.maxHp > 0 ? f.hp / f.maxHp : 1;
        f.velocity.multiplyScalar(0.72);
        f.actionLockTimer = Math.max(f.actionLockTimer, 0.25);
        updateTransformation(m, dt * 1000);
        const curProg = m.transformProgress;

        // Stage 2 (22%): Maike levitates & purple eyes ignite
        if (prevProg < 0.22 && curProg >= 0.22) {
          this.cinematicBanner = "NHAR'ZUL ESTÁ ASSUMINDO O CORPO DE MAIKE!";
          this.cinematicBannerTimer = 2.0;
          this.cameraShake = Math.max(this.cameraShake, 0.35);
          this.vfx.spawnExplosion(f.position.clone().setY(1.6), '#a000ff', '#e040ff', 2.0);
          soundSynth.playPowerCast('teleport');
        }
        // Stage 3 (46%): Explosive dimensional eruption — 5.00 m Titan bursts forth!
        if (prevProg < 0.46 && curProg >= 0.46) {
          this.cinematicBanner = 'EMERGÊNCIA DO TITÃ DO VAZIO (5,00 M)!';
          this.cinematicBannerTimer = 2.2;
          this.cameraShake = Math.max(this.cameraShake, 0.65);
          this.vfx.spawnExplosion(f.position.clone().setY(2.2), '#a000ff', '#f080ff', 3.6);
          soundSynth.playHit(true);
        }
        // Stage 4 (78%): Colossal Rugido do Vazio shockwave!
        if (prevProg < 0.78 && curProg >= 0.78) {
          this.cinematicBanner = "RUGIDO DO VAZIO · NHAR'ZUL!";
          this.cinematicBannerTimer = 1.8;
          this.cameraShake = Math.max(this.cameraShake, 0.75);
          this.vfx.spawnExplosion(f.position.clone().setY(2.9), '#e040ff', '#a000ff', 3.2);
          soundSynth.playPowerCast('area');
        }

        // Ambient vortex sparks & void lightning around transforming Maike
        if (Math.random() < 0.62) {
          this.vfx.spawnTrailParticle(
            new THREE.Vector3(
              f.position.x + (Math.random() - 0.5) * (1.8 + curProg * 2.2),
              0.3 + Math.random() * (1.8 + curProg * 3.6),
              f.position.z + (Math.random() - 0.5) * (1.8 + curProg * 2.2),
            ),
            Math.random() > 0.35 ? '#e040ff' : '#a000ff',
            0.72 + curProg * 0.45,
          );
        }

        if (prevForm === 'human' && m.form === 'titan') {
          // Apply 10x HP boost cleanly from baseMaxHp while preserving exact HP percentage!
          f.maxHp = m.maxHp;
          f.hp = m.hp;
          f.clip = 'titan_roar';
          f.clipTime = 0;
          f.actionLockTimer = 0.65;
          this.cameraShake = 0.75;
          this.cinematicBanner = "TITÃ DO VAZIO · NHAR'ZUL (5,00 M · 10× VIDA)!";
          this.cinematicBannerTimer = 3.0;
          this.vfx.spawnExplosion(f.position.clone().setY(2.6), '#a000ff', '#f080ff', 4.0);
          this.spawnFloatingText(
            f.position.clone().setY(4.4),
            `10× VIDA (${Math.round(f.hp)}/${Math.round(f.maxHp)})!`,
            '#f080ff',
            true,
          );
          soundSynth.playPowerCast('area');
          this.pushLog(
            f.student.name,
            `TRANSFORMAÇÃO CONCLUÍDA! Nhar'Zul (5,00 m) emergiu com 10× Vida (${Math.round(f.maxHp)} HP), 10× Força, 3× Resistência e 1,5× Velocidade!`,
            'power',
          );
        } else {
          // Keep HP percentage preserved while transforming
          f.hp = Math.max(1, f.maxHp * hpRatioBefore);
        }
      }

      // Lv.90 Presença do Titã (atmospheric eyes in rift, whispers, dimensional tremor — possession still locked below Lv.100!)
      if (hasAbility(m, 'titanPresence') && m.form === 'human' && !m.isTransforming) {
        m.presenceTimer += dt;
        m.presencePulse = Math.max(0, m.presencePulse - dt * 0.55);
        if (m.presenceTimer >= 8.5) {
          m.presenceTimer = 0;
          m.presencePulse = 1.0;
          this.cameraShake = Math.max(this.cameraShake, 0.16);
          const whispers = [
            "Presença de Nhar'Zul: olhos roxos brilham na fenda dimensional atrás de Maike...",
            "Sussurro do Vazio: 'Em breve eu despertarei...'",
            'Um tremor dimensional percorre a arena sob os pés de Maike!',
          ];
          this.pushLog(f.student.name, whispers[Math.floor(Math.random() * whispers.length)], 'system');
        }
      }

      // Dynamic expressive face mapping for Human Maike & Titan Nhar'Zul
      if (m.form === 'human') {
        const hpRatio = f.hp / f.maxHp;
        if (f.stunTimer > 0 || f.knockdownTimer > 0) m.humanExpression = 'dor';
        else if (hpRatio < 0.35) m.humanExpression = 'medo';
        else if (f.clip === 'stumble' || f.clip === 'scratch_head') m.humanExpression = 'vergonha';
        else if (f.aiState === 'Ataque especial' || f.aiState === 'Ataque básico') m.humanExpression = 'determinacao';
        else if (f.aiState === 'Recuo' || f.aiState === 'Defesa') m.humanExpression = 'nervoso';
        else m.humanExpression = 'timido';
      } else {
        if (f.stunTimer > 0) m.titanExpression = 'dano';
        else if (f.clip === 'titan_roar' || f.clip === 'titan_collapse') m.titanExpression = 'rugido';
        else if (f.aiState === 'Ataque especial' || f.aiState === 'Ataque básico') m.titanExpression = 'raiva';
        else m.titanExpression = 'dominante';
      }

      // Live 3D Destructible Dimensional Prison Cage visual tracking the trapped opponent!
      const activePrison = m.trappedOpponent?.prison;
      if (activePrison && !activePrison.destroyed && !enemy.isKO) {
        if (!f.maikePrisonMesh) {
          const cage = new THREE.Group();
          const barMat = new THREE.MeshBasicMaterial({
            color: '#e040ff',
            transparent: true,
            opacity: 0.78,
          });
          const ringMat = new THREE.MeshBasicMaterial({
            color: '#a000ff',
            transparent: true,
            opacity: 0.82,
          });
          const topRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 6, 18), ringMat);
          topRing.rotation.x = Math.PI / 2;
          topRing.position.y = 2.35;
          const botRing = topRing.clone();
          botRing.position.y = 0.12;
          cage.add(topRing, botRing);
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 5), barMat);
            bar.position.set(Math.cos(ang) * 1.15, 1.24, Math.sin(ang) * 1.15);
            cage.add(bar);
          }
          this.scene.add(cage);
          f.maikePrisonMesh = cage;
        }
        f.maikePrisonMesh.visible = true;
        f.maikePrisonMesh.position.set(enemy.position.x, enemy.airHeight, enemy.position.z);
        f.maikePrisonMesh.rotation.y += dt * 1.1;
        // Constrain trapped opponent speed inside the prison until they smash it open!
        enemy.velocity.multiplyScalar(0.55);
      } else if (f.maikePrisonMesh) {
        this.scene.remove(f.maikePrisonMesh);
        f.maikePrisonMesh = undefined;
      }
    }

    // Clark Kenny — Superforça runtime tick (3D sunglasses physics, safe recovery, held arena props, super-move phases & 13 expressions)
    if (f.clarkState) {
      const c = f.clarkState;
      const distEnemy = f.position.distanceTo(enemy.position);

      if (c.adjustGlassesTimer > 0) c.adjustGlassesTimer = Math.max(0, c.adjustGlassesTimer - dt);
      if (c.expressionTimer > 0) c.expressionTimer = Math.max(0, c.expressionTimer - dt);
      if (c.tauntTimer > 0) c.tauntTimer = Math.max(0, c.tauntTimer - dt);

      // Independent world-space dropped sunglasses 3D physics (gravity, spin, floor bounce, arena bounds)
      if (c.droppedGlassesActive) {
        const b = this.arena.bounds;
        c.droppedGlassesVel.y -= 14.5 * dt;
        c.droppedGlassesPos.addScaledVector(c.droppedGlassesVel, dt);
        if (c.droppedGlassesPos.y <= 0.045) {
          c.droppedGlassesPos.y = 0.045;
          if (Math.abs(c.droppedGlassesVel.y) > 0.85) {
            c.droppedGlassesVel.y *= -0.34;
          } else {
            c.droppedGlassesVel.y = 0;
          }
          c.droppedGlassesVel.x *= Math.max(0, 1 - 6.2 * dt);
          c.droppedGlassesVel.z *= Math.max(0, 1 - 6.2 * dt);
          c.droppedGlassesRotVel.multiplyScalar(Math.max(0, 1 - 7.5 * dt));
          c.droppedGlassesRot.x = THREE.MathUtils.damp(c.droppedGlassesRot.x, Math.PI * 0.48, 8, dt);
        }
        c.droppedGlassesPos.x = THREE.MathUtils.clamp(c.droppedGlassesPos.x, b.minX + 0.4, b.maxX - 0.4);
        c.droppedGlassesPos.z = THREE.MathUtils.clamp(c.droppedGlassesPos.z, b.minZ + 0.4, b.maxZ - 0.4);
        c.droppedGlassesRot.x += c.droppedGlassesRotVel.x * dt;
        c.droppedGlassesRot.y += c.droppedGlassesRotVel.y * dt;
        c.droppedGlassesRot.z += c.droppedGlassesRotVel.z * dt;
      }

      if (!f.isKO && !f.isSurrendered) {
        // Behavioral escalation to 'serious' against much stronger opponents or low HP (NO supernatural strength multiplier!)
        if (
          c.mood === 'relaxed' &&
          ((enemy.student.level || 1) >= (f.student.level || 1) + 15 || f.hp / f.maxHp < 0.42)
        ) {
          c.mood = 'serious';
          c.seriousTriggerReason = 'Adversário de alto nível';
          this.pushLog(f.student.name, 'Deixou as brincadeiras de lado e assumiu postura SÉRIA!', 'ai');
        }

        // Safely readjust misaligned glasses when opponent is far enough
        if (
          c.glassesState === 'misaligned' &&
          c.glassesAttached &&
          c.adjustGlassesTimer <= 0 &&
          distEnemy > 3.8 &&
          f.actionLockTimer <= 0 &&
          f.stunTimer <= 0
        ) {
          c.adjustGlassesTimer = 0.65;
          c.glassesState = 'intact';
          c.glassesIntegrity = Math.max(c.glassesIntegrity, 88);
        }

        // Safely pick up dropped (non-destroyed) glasses if Clark passes near them while safe
        if (
          c.glassesState === 'dropped' &&
          c.droppedGlassesActive &&
          c.glassesIntegrity > 0 &&
          distEnemy > 4.2 &&
          f.actionLockTimer <= 0 &&
          f.stunTimer <= 0 &&
          f.knockdownTimer <= 0 &&
          f.position.distanceTo(c.droppedGlassesPos) < 1.35
        ) {
          c.glassesAttached = true;
          c.droppedGlassesActive = false;
          c.glassesState = c.glassesIntegrity <= 55 ? 'cracked' : 'intact';
          c.adjustGlassesTimer = 0.58;
          this.spawnFloatingText(f.position.clone().setY(2.1), 'ÓCULOS RECUPERADOS!', '#facc15', false);
        }

        // Track overhead held arena prop
        if (c.heldPropId) {
          const prop = this.arena.props.find((p) => p.id === c.heldPropId);
          if (!prop || prop.destroyed || f.knockdownTimer > 0) {
            if (prop && !prop.destroyed) {
              prop.heldBySide = null;
              prop.movable = true;
              prop.velocity.set((Math.random() - 0.5) * 2.5, 1.5, (Math.random() - 0.5) * 2.5);
            }
            c.heldPropId = null;
            c.heldPropLabel = null;
            c.heldPropMassKg = 0;
            c.heldObject = null;
          } else {
            prop.position.set(f.position.x, f.airHeight + 2.15, f.position.z);
            prop.mesh.position.copy(prop.position);
            prop.mesh.rotation.set(0, f.facingYaw, 0);
            c.carryTimer += dt;
            // Automatically hurl the carried object after brief dramatic lift!
            if (c.carryTimer >= 0.42 && !f.isKO) {
              const aimDir = enemy.position.clone().sub(f.position).setY(0).normalize();
              if (aimDir.lengthSq() < 0.01) aimDir.set(Math.sin(f.facingYaw), 0, Math.cos(f.facingYaw));
              const throwSpeed = 18.5 + getClarkStrengthFactor(f.student.level || 1) * 3.8;
              prop.heldBySide = null;
              prop.movable = true;
              prop.thrownBySide = f.side;
              prop.velocity.copy(aimDir).multiplyScalar(throwSpeed);
              prop.velocity.y = 2.6 + Math.max(0, enemy.airHeight - f.airHeight) * 2.4;
              c.heldPropId = null;
              c.heldPropLabel = null;
              c.heldPropMassKg = 0;
              c.heldObject = null;
              c.carryTimer = 0;
              f.clip = 'heavy';
              f.clipTime = 0;
              this.vfx.spawnImpactBurst(f.position.clone().setY(2.0), '#d6d3d1', true);
              soundSynth.playHit(true);
            }
          }
        }

        // Multi-phase physical choreography for Ascensão Meteórica & Impacto Absoluto
        if (c.activeSuperMove) {
          c.superMoveTimer += dt;
          if (c.activeSuperMove === 'meteorUppercut') {
            if (c.meteorPhase === 0 && c.superMoveTimer >= 0.24) {
              c.meteorPhase = 1;
              f.airVelY = 10.6;
              const toE = enemy.position.clone().sub(f.position).setY(0);
              if (toE.lengthSq() > 0.05) {
                toE.normalize();
                f.velocity.copy(toE).multiplyScalar(9.4);
              }
              this.vfx.spawnImpactBurst(f.position.clone().setY(0.25), '#d6d3d1', true);
            } else if (c.meteorPhase === 1 && c.superMoveTimer >= 0.48) {
              c.meteorPhase = 2;
              f.airVelY = -18.5;
            } else if (c.meteorPhase === 2 && f.airHeight <= 0.12) {
              if (!c.superMoveHitDone) {
                c.superMoveHitDone = true;
                this.vfx.spawnExplosion(f.position.clone().setY(0.35), '#d6d3d1', '#78716c', 2.4);
                this.cameraShake = Math.max(this.cameraShake, 0.56);
                soundSynth.playHit(true);
                const dSlam = f.position.distanceTo(enemy.position);
                if (dSlam <= 4.4 && !enemy.isKO) {
                  const sDmg = (34 + f.student.attributes.forcaFisica * 0.45) * getClarkStrengthFactor(f.student.level || 1);
                  this.applyHit(f, enemy, enemy.position.clone().setY(0.9), sDmg, 11.0, 'Ascensão Meteórica', true, '#d6d3d1', 'none');
                }
              }
              c.activeSuperMove = null;
              c.meteorPhase = 0;
              c.superMoveTimer = 0;
            } else if (c.superMoveTimer > 1.65) {
              c.activeSuperMove = null;
              c.meteorPhase = 0;
            }
          } else if (c.activeSuperMove === 'absoluteImpact') {
            if (c.absolutePhase === 0 && c.superMoveTimer >= 0.42) {
              // Phase 2: Colossal physical super-leap (gravity-driven, NO flight!)
              c.absolutePhase = 1;
              f.airVelY = 14.8;
              const toE = enemy.position.clone().sub(f.position).setY(0);
              const leapDist = Math.min(8.5, toE.length());
              if (toE.lengthSq() > 0.05) {
                toE.normalize();
                f.velocity.copy(toE).multiplyScalar(Math.max(4.5, leapDist * 1.45));
              }
              this.vfx.spawnExplosion(f.position.clone().setY(0.25), '#e7e5e4', '#78716c', 2.2);
              this.cameraShake = Math.max(this.cameraShake, 0.32);
              soundSynth.playPowerCast('area');
            } else if (c.absolutePhase === 1 && c.superMoveTimer >= 0.88) {
              // Phase 3: Meteoric downward fist plunge!
              c.absolutePhase = 2;
              f.airVelY = -26.0;
              f.velocity.multiplyScalar(0.35);
            } else if (c.absolutePhase === 2 && f.airHeight <= 0.14) {
              if (!c.superMoveHitDone) {
                c.superMoveHitDone = true;
                this.cinematicBanner = 'IMPACTO ABSOLUTO!';
                this.cinematicBannerTimer = 1.6;
                this.vfx.spawnExplosion(f.position.clone().setY(0.3), '#e7e5e4', '#78716c', 4.2);
                this.vfx.spawnAreaField({
                  ownerSide: f.side,
                  techniqueName: 'Cratera do Impacto Absoluto',
                  position: f.position.clone(),
                  radius: 6.4,
                  damagePerTick: 16 * getClarkStrengthFactor(f.student.level || 1),
                  duration: 1.0,
                  colorHex: '#d6d3d1',
                  secondaryHex: '#57534e',
                  effectTag: 'none',
                });
                this.cameraShake = 0.85;
                soundSynth.playHit(true);
                // Spawn 2 liftable concrete rubble fragments from the crater!
                spawnArenaRubbleFragment(this.arena, f.position.x + 1.8, f.position.z + 1.1, 680, 'Destroço da Cratera');
                spawnArenaRubbleFragment(this.arena, f.position.x - 1.7, f.position.z - 1.2, 1150, 'Placa de Concreto');
                // Blast nearby props outward
                for (const prop of this.arena.props) {
                  if (prop.destroyed || prop.heldBySide !== null) continue;
                  const pd = prop.position.distanceTo(f.position);
                  if (pd < 6.8 && prop.movable) {
                    const out = prop.position.clone().sub(f.position).setY(0).normalize();
                    prop.velocity.copy(out).multiplyScalar(11.0);
                    prop.velocity.y = 4.6;
                  }
                }
                const dEnemy = f.position.distanceTo(enemy.position);
                if (dEnemy <= 6.8 && !enemy.isKO) {
                  const absDmg = (48 + f.student.attributes.forcaFisica * 0.62) * getClarkStrengthFactor(f.student.level || 1);
                  this.applyHit(f, enemy, enemy.position.clone().setY(1.0), absDmg, 14.5, 'Impacto Absoluto', true, '#e7e5e4', 'none');
                }
              }
              c.activeSuperMove = null;
              c.absolutePhase = 0;
              c.superMoveTimer = 0;
            } else if (c.superMoveTimer > 2.4) {
              c.activeSuperMove = null;
              c.absolutePhase = 0;
            }
          }
        }

        // Dynamic 13-expression controller
        if (c.expressionTimer <= 0) {
          if (f.clip === 'victory') {
            c.expression = 'victory';
          } else if (f.stunTimer > 0 || f.knockdownTimer > 0) {
            c.expression = 'pain';
          } else if (c.activeSuperMove === 'absoluteImpact' || c.heldPropId) {
            c.expression = 'focused';
          } else if (c.glassesState === 'destroyed') {
            c.expression = 'angry';
          } else if (c.glassesState === 'dropped' || c.mood === 'serious') {
            c.expression = f.actionLockTimer > 0 ? 'focused' : 'serious';
          } else {
            // Relaxed charismatic showman cycles naturally between signature expressions
            const phase = Math.floor(this.matchElapsed * 0.45) % 5;
            c.expression =
              phase === 0
                ? 'charming_smile'
                : phase === 1
                  ? 'confident'
                  : phase === 2
                    ? 'smirk'
                    : phase === 3
                      ? 'wink'
                      : 'laugh';
          }
        }
      } else {
        c.expression = f.isKO ? 'defeat' : c.expression;
        // Release held prop cleanly on KO
        if (c.heldPropId) {
          const prop = this.arena.props.find((p) => p.id === c.heldPropId);
          if (prop && !prop.destroyed) {
            prop.heldBySide = null;
            prop.movable = true;
            prop.velocity.set(0, 1.2, 0);
          }
          c.heldPropId = null;
          c.heldObject = null;
        }
      }
    }

    // Update orbiting metallic shards (Pedro Azevedo's Atração Magnética)
    if (f.orbitingMetals.length > 0) {
      if (f.isKO || f.isSurrendered || f.knockdownTimer > 0) {
        this.clearOrbitingMetals(f);
      } else {
        const count = f.orbitingMetals.length;
        const spinSpeed = metalShieldActive ? 5.6 : 3.6;
        const radius = metalShieldActive ? 1.24 : 1.48;
        for (let i = 0; i < count; i++) {
          const m = f.orbitingMetals[i];
          const ang = this.matchElapsed * spinSpeed + (i / count) * Math.PI * 2;
          const targetX = f.position.x + Math.cos(ang) * radius;
          const targetY = f.airHeight + 1.2 + Math.sin(ang * 2) * 0.22;
          const targetZ = f.position.z + Math.sin(ang) * radius;
          m.position.x = THREE.MathUtils.damp(m.position.x, targetX, 9, dt);
          m.position.y = THREE.MathUtils.damp(m.position.y, targetY, 9, dt);
          m.position.z = THREE.MathUtils.damp(m.position.z, targetZ, 9, dt);
          m.rotation.x += dt * 4.5;
          m.rotation.y += dt * 5.2;
        }
      }
    }

    // Pedro L Lv. 1–100 Magnetismo Systems (Flight, Shield, Armor, Spheres, Urban & Planetary Domain)
    const distToEnemyHoriz = Math.hypot(enemy.position.x - f.position.x, enemy.position.z - f.position.z);
    if (f.power.id === 'magnetismo') {
      const lv = f.student.level || 1;
      if (f.pedroArmorTimer > 0) f.pedroArmorTimer = Math.max(0, f.pedroArmorTimer - dt);
      if (f.pedroArmorTimer <= 0) {
        f.pedroArmorSupreme = false;
        f.pedroArmorDamage = Math.max(0, f.pedroArmorDamage - dt * 0.2);
      } else {
        // Magnetic armor slowly reconstructs minor damage over time
        f.pedroArmorDamage = Math.max(0, f.pedroArmorDamage - dt * 0.08);
      }
      f.pedroSpheresTimer = 0;
      if (f.pedroUrbanTimer > 0) f.pedroUrbanTimer = Math.max(0, f.pedroUrbanTimer - dt);
      if (f.pedroPlanetaryTimer > 0) f.pedroPlanetaryTimer = Math.max(0, f.pedroPlanetaryTimer - dt);
      if (f.pedroExhaustionTimer > 0) f.pedroExhaustionTimer = Math.max(0, f.pedroExhaustionTimer - dt);

      const canFlightUnlock = lv >= 15;
      const canLevitate =
        canFlightUnlock &&
        !f.isKO &&
        !f.isSurrendered &&
        f.knockdownTimer <= 0 &&
        f.stunTimer <= 0 &&
        f.pedroExhaustionTimer <= 0;
      const chargingLance =
        f.isCharging &&
        (f.pendingTech?.name === 'Ponta de Ferro Líquido' ||
          f.pendingTech?.name === 'Lança de Ferro Condensado');
      const recoveringInAir =
        canFlightUnlock &&
        (f.aiState === 'Recuperação de energia' || f.aiState === 'Preparação de técnica');

      if (!canLevitate) {
        f.isLevitating = false;
        f.targetAltitude = 0;
        if (f.isKO || f.isSurrendered || f.knockdownTimer > 0) {
          f.metalShieldTimer = 0;
          f.metalShieldHp = 0;
        }
      } else if (f.pedroCutsceneType === 'earthquake_iron_sphere') {
        f.isLevitating = false;
        f.targetAltitude = 0;
      } else if (f.pedroPlanetaryTimer > 0) {
        f.isLevitating = true;
        f.targetAltitude = 3.1;
      } else if (f.pedroUrbanTimer > 0) {
        f.isLevitating = true;
        f.targetAltitude = 2.75;
      } else if (chargingLance || metalShieldActive || recoveringInAir) {
        f.isLevitating = true;
        f.targetAltitude = chargingLance ? 2.45 : 2.25;
      } else if (
        !f.isLevitating &&
        f.energy > f.maxEnergy * 0.24 &&
        ((distToEnemyHoriz > 2.9 && f.aiState !== 'Ataque básico') || f.orbitingMetals.length > 0)
      ) {
        f.isLevitating = true;
        f.targetAltitude = 1.9 + Math.random() * 0.5;
      } else if (
        f.isLevitating &&
        !metalShieldActive &&
        (f.energy < f.maxEnergy * 0.1 || (distToEnemyHoriz < 2.35 && f.aiState === 'Ataque básico'))
      ) {
        f.isLevitating = false;
        f.targetAltitude = 0;
      }

      if (f.isLevitating) {
        // Official 4% max energy per second drain while flying freely
        if (!metalShieldActive && !recoveringInAir && f.pedroPlanetaryTimer <= 0 && !f.pedroCutsceneType) {
          f.energy = Math.max(
            0,
            f.energy - f.maxEnergy * PEDRO_L_CONFIG.flightEnergyDrainPctPerSec * dt,
          );
        }
        const bob = Math.sin(this.matchElapsed * 3.8 + f.side) * 0.14;
        f.airHeight = THREE.MathUtils.damp(f.airHeight, f.targetAltitude + bob, 5.6, dt);
        f.airVelY = 0;
        if (Math.random() < (metalShieldActive ? 0.45 : 0.28)) {
          this.vfx.spawnTrailParticle(
            new THREE.Vector3(
              f.position.x + (Math.random() - 0.5) * 0.65,
              Math.max(0.1, f.airHeight + (metalShieldActive ? 0.55 : -0.05)),
              f.position.z + (Math.random() - 0.5) * 0.65,
            ),
            '#00d8ff',
            metalShieldActive ? 0.58 : 0.48,
          );
        }
      }

      // Sync real-time 3D Naruto Storm 3 Pedro L rig state!
      if (f.rig.pedroLRig) {
        const ps = f.rig.pedroLRig.state;
        ps.level = lv;
        ps.isFlying = f.isLevitating;
        ps.shieldActive = metalShieldActive;
        ps.shieldIntegrity =
          f.metalShieldMaxHp > 0 ? THREE.MathUtils.clamp(f.metalShieldHp / f.metalShieldMaxHp, 0, 1) : 1;
        ps.liquidIronActive = f.lanceChargeProgress > 0.01;
        ps.liquidIronMorph = f.lanceChargeProgress;
        ps.armorActive = f.pedroArmorTimer > 0;
        ps.armorSupreme = f.pedroArmorSupreme;
        ps.armorDamage = f.pedroArmorDamage;
        ps.spheresActive = false;
        ps.sphereCount = 0;
        ps.sphereHeatStage = 0;
        ps.urbanDomainActive = f.pedroUrbanTimer > 0;
        ps.urbanDomainProgress =
          f.pedroUrbanTimer > 0 ? THREE.MathUtils.clamp(1 - f.pedroUrbanTimer / 4.5 + 0.35, 0.2, 1) : 0;
        ps.planetaryActive = f.pedroPlanetaryTimer > 0;
        ps.planetaryPhase =
          f.pedroPlanetaryTimer > 0
            ? THREE.MathUtils.clamp(1 - f.pedroPlanetaryTimer / 5.2, 0.05, 1)
            : 0;
        ps.exhaustionTimer = f.pedroExhaustionTimer;
        ps.cutsceneActive = f.pedroCutsceneType !== null;
        ps.cutsceneType = f.pedroCutsceneType;
        ps.cutsceneTimer = f.pedroCutsceneTimer;
      }
    }

    // Airborne gravity (skipped while actively levitating)
    if (!f.isLevitating && (f.airHeight > 0 || f.airVelY !== 0)) {
      f.airVelY -= 18 * dt;
      f.airHeight += f.airVelY * dt;
      if (f.airHeight <= 0) {
        f.airHeight = 0;
        f.airVelY = 0;
      }
    }

    // Knockdown or stun locks AI actions
    if (f.isKO) {
      f.isCharging = false;
      f.lanceChargeProgress = 0;
      f.pendingTech = null;
      f.shadowArmorTimer = 0;
      f.beastForm = 'none';
      f.beastFormTimer = 0;
      f.infinityTimer = 0;
      f.gateStage = 0;
      f.clip = 'ko';
      f.velocity.multiplyScalar(Math.max(0, 1 - 6 * dt));
      this.integratePosition(f, dt);
      this.animateSingleFighter(f, dt);
      return;
    }

    if (f.isSurrendered) {
      f.isCharging = false;
      f.lanceChargeProgress = 0;
      f.pendingTech = null;
      f.shadowArmorTimer = 0;
      f.beastForm = 'none';
      f.beastFormTimer = 0;
      f.infinityTimer = 0;
      f.gateStage = 0;
      f.clip = 'surrender';
      f.velocity.set(0, 0, 0);
      this.animateSingleFighter(f, dt);
      return;
    }

    if (f.knockdownTimer > 0) {
      f.isCharging = false;
      f.lanceChargeProgress = 0;
      f.pendingTech = null;
      f.clip = 'knockdown';
      f.velocity.multiplyScalar(Math.max(0, 1 - 5.5 * dt));
      this.integratePosition(f, dt);
      this.animateSingleFighter(f, dt);
      return;
    }

    if (f.stunTimer > 0) {
      f.isCharging = false;
      f.lanceChargeProgress = 0;
      f.pendingTech = null;
      f.clip = 'hit';
      f.velocity.multiplyScalar(Math.max(0, 1 - 6 * dt));
      this.integratePosition(f, dt);
      this.animateSingleFighter(f, dt);
      return;
    }

    // Check if enemy clones, illusions, or summons draw this fighter's focus!
    const targetClone = this.updateCloneAggro(f, enemy, dt);
    const activeTargetPos = targetClone ? targetClone.position : enemy.position;

    // Face active target (real opponent OR targeted clone/illusion/summon) smoothly
    const toEnemy = _vA.copy(activeTargetPos).sub(f.position);
    toEnemy.y = 0;
    const dist = toEnemy.length();
    if (dist > 0.05) {
      const desiredYaw = Math.atan2(toEnemy.x, toEnemy.z);
      let diff = desiredYaw - f.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      f.facingYaw += diff * Math.min(1, 10 * dt);
    }

    // Handle active charging (including Pedro's 1.8s Lança de Ferro Condensado!)
    if (f.isCharging) {
      f.chargeTimer -= dt;
      f.clip = 'charge';
      f.velocity.multiplyScalar(Math.max(0, 1 - 8 * dt));

      const isLance =
        f.pendingTech?.name === 'Ponta de Ferro Líquido' ||
        f.pendingTech?.name === 'Lança de Ferro Condensado';
      if (isLance) {
        f.lanceChargeProgress = THREE.MathUtils.clamp(1 - f.chargeTimer / 1.5, 0.05, 1.0);
        if (Math.random() < 0.72) {
          const handPos = new THREE.Vector3();
          f.rig.rightHand.getWorldPosition(handPos);
          this.vfx.spawnTrailParticle(
            handPos.add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.55,
                (Math.random() - 0.5) * 0.55,
                (Math.random() - 0.5) * 0.55,
              ),
            ),
            f.lanceChargeProgress > 0.55 ? '#ffc83b' : '#38e8ff',
            0.65 + f.lanceChargeProgress * 0.55,
          );
        }
      } else if (Math.random() < 0.45) {
        this.vfx.spawnTrailParticle(
          f.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, f.airHeight + 0.8 + Math.random() * 0.7, (Math.random() - 0.5) * 0.9)),
          f.power.colorHex,
          0.95,
        );
      }

      if (f.chargeTimer <= 0 && f.pendingTech) {
        f.isCharging = false;
        const tech = f.pendingTech;
        const propId = f.pendingPropId;
        f.pendingTech = null;
        f.pendingPropId = null;
        this.executePowerTechnique(f, enemy, tech, propId);
        f.lanceChargeProgress = 0;
      }
      this.integratePosition(f, dt);
      this.animateSingleFighter(f, dt);
      return;
    }

    // Update active melee hitbox collision!
    this.updateMeleeHitbox(f, enemy);

    // Tick the 3-second autonomous superattack check timer reliably during combat (capped so it triggers once when free)
    if (
      this.phase === 'fighting' &&
      this.matchElapsed >= ultimateRules.firstCheckAfter &&
      !f.ultimateUsedThisMatch &&
      f.ultimateRetryCooldown <= 0
    ) {
      f.ultimateCheckTimer = Math.min(ultimateRules.checkInterval, f.ultimateCheckTimer + dt);
    }

    if (f.actionLockTimer > 0) {
      const isUltRush = Boolean(f.meleeHitbox?.active && f.meleeHitbox?.isUltimateInitiator);
      f.velocity.multiplyScalar(Math.max(0, 1 - (isUltRush ? 1.15 : 5.5) * dt));
      this.integratePosition(f, dt);
      this.animateSingleFighter(f, dt);
      return;
    }

    // Autonomous Superattack AI Check (after 12s, every 3s, 8% chance, 1x per battle, Lv.70 Pedro L / Lv.5 others)
    if (
      this.phase === 'fighting' &&
      f.student.ultimateEnabled !== false &&
      !this.possessionCutscene &&
      !this.pedroUltimateCutscene &&
      !this.malakorCutscene &&
      !f.maikeState?.isTransforming &&
      enemy.maikeState?.trappedOpponent?.targetId !== f.student.id &&
      f.ultimateCheckTimer >= ultimateRules.checkInterval
    ) {
      f.ultimateCheckTimer = 0;
      const shouldFire = shouldUseUltimate(
        {
          id: f.student.id,
          level: f.student.level || 1,
          hp: f.hp,
          isStunned: f.stunTimer > 0 || f.knockdownTimer > 0,
          isAttacking: Boolean(f.meleeHitbox?.active) || f.actionLockTimer > 0,
          isDefeated: f.isKO || f.isSurrendered,
          ultimateUses: f.ultimateUsedThisMatch ? 1 : 0,
          ultimateCooldown: f.ultimateRetryCooldown,
          target: { hp: enemy.hp },
        },
        {
          cinematicActive: this.ultimateController.isActive(),
          elapsedTime: this.matchElapsed,
        },
      );
      if (shouldFire) {
        this.startUltimateInitiatorStrike(f, enemy);
        this.integratePosition(f, dt);
        this.animateSingleFighter(f, dt);
        return;
      }
    }

    // Autonomous Ultimate 2 (Despertar de Emergência) AI Check — completely independent from Ultimate 1!
    const malakorAllowsU2 =
      !f.malakorState ||
      (f.malakorState.form === 'TRANSFORMADO' && f.malakorState.firstBarDestroyed);
    if (this.phase === 'fighting' && f.ultimate2.ultimate2Unlocked && !f.ultimate2.ultimate2Used && malakorAllowsU2) {
      const anyCinematic =
        this.ultimateController.isActive() ||
        Boolean(this.possessionCutscene) ||
        Boolean(this.pedroUltimateCutscene) ||
        Boolean(this.malakorCutscene);
      const compatible =
        f.stunTimer <= 0 &&
        f.knockdownTimer <= 0 &&
        f.actionLockTimer <= 0 &&
        !f.meleeHitbox?.active &&
        !f.maikeState?.isTransforming &&
        enemy.maikeState?.trappedOpponent?.targetId !== f.student.id;
      const distToEnemy = f.position.distanceTo(enemy.position);

      if (
        Ultimate2System.evaluateAiTrigger(
          f.ultimate2,
          dt,
          distToEnemy,
          f.hp / Math.max(1, f.maxHp),
          !f.isKO && !f.isSurrendered && f.hp > 0,
          !enemy.isKO && !enemy.isSurrendered && enemy.hp > 0,
          anyCinematic,
          compatible,
        )
      ) {
        if (this.startUltimate2Cutscene(f, enemy)) {
          return;
        }
      }
    }

    // AI Decision step (aims at targeted clone/illusion/summon when engaged or deceived!)
    const enemyView = this.makeRuntimeView(enemy, f);
    if (targetClone) {
      enemyView.position = targetClone.position.clone();
    }
    const decision = f.ai.evaluate(
      dt,
      this.makeRuntimeView(f, enemy),
      enemyView,
      this.arena.props,
      this.arena.zones,
    );
    f.aiState = decision.state;
    f.aiThought = targetClone &&
      (decision.state === 'Ataque básico' ||
        decision.state === 'Ataque especial' ||
        decision.state === 'Aproximação' ||
        decision.state === 'Perseguição')
      ? targetClone.kind === 'illusion'
        ? 'Atacando ilusão inimiga!'
        : targetClone.kind === 'summon'
        ? 'Focando ataque na invocação!'
        : 'Enfrentando clone inimigo!'
      : decision.thought;

    const baseMoveSpeed =
      (3.0 + f.student.attributes.velocidade * 0.036 + (f.power.id === 'supervelocidade' ? 1.15 : 0)) *
      (f.speedBuffTimer > 0 ? 1.45 : 1.0) *
      (f.slowDebuffTimer > 0 ? 0.55 : 1.0) *
      (f.power.id === 'endurecimento_corporal' && f.armorBuffTimer > 0 ? 0.78 : 1.0) *
      (f.gateStage > 0 ? 1 + f.gateStage * 0.12 : 1.0) *
      (f.muscleStage > 0 ? Math.max(0.54, 1 - f.muscleStage * 0.11) : 1.0) *
      (f.malakorState ? getMalakorSpeedMultiplier(f.malakorState) : 1.0) *
      (f.power.id === 'frenesi_presas' ? (f.frenzyTimer > 0 ? 1.24 : 1.14) : 1.0) *
      // Mistushi non-stacking base speed multipliers: Demon +50% agility, Angel +25% flight speed!
      (f.power.id === 'vinculo_pactual'
        ? f.mistushiPact === 'demon'
          ? 1.5 * (f.mistushiFuryTimer > 0 ? 1.15 : 1.0)
          : f.mistushiPact === 'angel'
            ? 1.25
            : 1.0
        : 1.0) *
      // Maike non-stacking base speed multiplier: 1.5x in 5.00m Titã do Vazio form!
      (f.maikeState && f.maikeState.form === 'titan' ? MAIKE_CONFIG.titanMultipliers.speed : 1.0);

    const dirToEnemy = dist > 0.01 ? toEnemy.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);
    const sideDir = new THREE.Vector3(-dirToEnemy.z, 0, dirToEnemy.x).multiplyScalar(decision.strafeDir);

    switch (decision.state) {
      case 'Rendição': {
        f.isSurrendered = true;
        f.clip = 'surrender';
        f.velocity.set(0, 0, 0);
        break;
      }
      case 'Observação': {
        if (decision.moveTarget && f.position.distanceTo(decision.moveTarget) > 1.2) {
          const toZone = decision.moveTarget.clone().sub(f.position).setY(0).normalize();
          f.velocity.lerp(toZone.multiplyScalar(baseMoveSpeed * 0.65), Math.min(1, 7 * dt));
          f.clip = 'walk';
        } else {
          f.velocity.lerp(sideDir.multiplyScalar(baseMoveSpeed * 0.45), Math.min(1, 6 * dt));
          f.clip = decision.strafeDir > 0 ? 'strafe_r' : 'strafe_l';
        }
        break;
      }
      case 'Aproximação':
      case 'Perseguição': {
        const speedMult = decision.state === 'Perseguição' ? 1.18 : 0.92;
        const desiredVel = dirToEnemy
          .clone()
          .multiplyScalar(baseMoveSpeed * speedMult)
          .addScaledVector(sideDir, baseMoveSpeed * 0.25);
        f.velocity.lerp(desiredVel, Math.min(1, 8 * dt));
        f.clip = decision.state === 'Perseguição' || speedMult > 1.0 ? 'run' : 'walk';

        // Agile fighters occasionally vault/jump while closing gap
        if (f.airHeight === 0 && dist > 3.6 && dist < 5.6 && f.student.attributes.agilidade > 72 && Math.random() < 0.015) {
          f.airVelY = 6.2;
          f.clip = 'jump';
        }
        break;
      }
      case 'Recuo':
      case 'Fuga': {
        const mult = decision.state === 'Fuga' ? 1.15 : 0.78;
        const awayVel = dirToEnemy
          .clone()
          .multiplyScalar(-baseMoveSpeed * mult)
          .addScaledVector(sideDir, baseMoveSpeed * 0.45);
        f.velocity.lerp(awayVel, Math.min(1, 8 * dt));
        f.clip = decision.state === 'Fuga' ? 'run' : 'retreat';
        break;
      }
      case 'Busca de cobertura': {
        if (decision.moveTarget) {
          const toCov = decision.moveTarget.clone().sub(f.position).setY(0);
          if (toCov.length() > 0.5) {
            toCov.normalize();
            f.velocity.lerp(toCov.multiplyScalar(baseMoveSpeed * 0.95), Math.min(1, 8 * dt));
            f.clip = 'run';
          } else {
            f.velocity.multiplyScalar(0.8);
            f.clip = 'block';
          }
        }
        break;
      }
      case 'Recuperação de energia': {
        f.velocity.lerp(dirToEnemy.clone().multiplyScalar(-baseMoveSpeed * 0.35), Math.min(1, 6 * dt));
        f.clip = 'charge';
        if (f.power.id === 'magnetismo' && (f.student.level || 1) >= 15) {
          // Pedro L (Lv.15+) flies up and forms his 3D Magnetic Shield while safely recharging energy!
          f.isLevitating = true;
          f.targetAltitude = 2.3;
          if (f.metalShieldTimer <= 0.15) {
            f.metalShieldTimer = 2.0;
            f.metalShieldMaxHp = 110;
            f.metalShieldHp = Math.max(f.metalShieldHp, 95);
            f.activeTechniqueLabel = 'Escudo Magnético';
            f.activeTechniqueTimer = 1.6;
            this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.1), '#00d8ff', false);
          }
        }
        if (Math.random() < 0.26) {
          this.vfx.spawnTrailParticle(f.position.clone().setY(f.airHeight + 1.0), f.power.colorHex, 0.55);
        }
        break;
      }
      case 'Defesa': {
        f.velocity.multiplyScalar(Math.max(0, 1 - 9 * dt));
        f.clip = 'block';
        f.actionLockTimer = 0.25;
        break;
      }
      case 'Contra-ataque': {
        f.velocity.multiplyScalar(Math.max(0, 1 - 9 * dt));
        f.clip = 'block';
        f.counterWindowTimer = 0.55;
        f.actionLockTimer = 0.28;
        break;
      }
      case 'Esquiva': {
        const dodgeSpeed = baseMoveSpeed * 1.95;
        f.velocity.copy(sideDir).multiplyScalar(dodgeSpeed).addScaledVector(dirToEnemy, -1.2);
        f.dodgeInvulnTimer = 0.36;
        f.actionLockTimer = 0.34;
        f.stamina = Math.max(0, f.stamina - 14);
        f.clip = 'dodge';
        f.clipTime = 0;
        soundSynth.playDodge();
        this.vfx.spawnTrailParticle(f.position.clone().setY(f.airHeight + 0.95), '#e2e8f0', 0.9);
        break;
      }
      case 'Ataque básico': {
        this.startMeleeAttack(f, enemy, dist);
        break;
      }
      case 'Preparação de técnica': {
        if (decision.chosenTechnique) {
          const isLance =
            decision.chosenTechnique.name === 'Ponta de Ferro Líquido' ||
            decision.chosenTechnique.name === 'Lança de Ferro Condensado';
          f.isCharging = true;
          f.chargeTimer = isLance ? 1.5 : 0.45;
          f.lanceChargeProgress = isLance ? 0.05 : 0;
          f.pendingTech = decision.chosenTechnique;
          f.pendingPropId = decision.usePropId || null;
          f.clip = 'charge';
          f.clipTime = 0;
          f.activeTechniqueLabel = decision.chosenTechnique.name;
          f.activeTechniqueTimer = isLance ? 2.2 : 1.6;
          if (isLance && (f.student.level || 1) >= 15) {
            f.isLevitating = true;
            f.targetAltitude = 2.4;
            f.metalShieldTimer = 2.1;
            f.metalShieldMaxHp = 120;
            f.metalShieldHp = Math.max(f.metalShieldHp, 110);
            this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.15), '#00d8ff', true);
            this.pushLog(
              f.student.name,
              'Modelou ferro líquido em tempo real sob proteção do Escudo Magnético!',
              'power',
            );
          }
        }
        break;
      }
      case 'Ataque especial': {
        if (decision.chosenTechnique) {
          if (
            decision.chosenTechnique.name === 'Ponta de Ferro Líquido' ||
            decision.chosenTechnique.name === 'Lança de Ferro Condensado'
          ) {
            f.isCharging = true;
            f.chargeTimer = 1.5;
            f.lanceChargeProgress = 0.05;
            f.pendingTech = decision.chosenTechnique;
            f.pendingPropId = null;
            f.clip = 'charge';
            f.clipTime = 0;
            if ((f.student.level || 1) >= 15) {
              f.isLevitating = true;
              f.targetAltitude = 2.4;
              f.metalShieldTimer = 2.1;
              f.metalShieldMaxHp = 120;
              f.metalShieldHp = Math.max(f.metalShieldHp, 110);
            }
            f.activeTechniqueLabel = 'Ponta de Ferro Líquido';
            f.activeTechniqueTimer = 2.2;
            this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.15), '#00d8ff', true);
            this.pushLog(
              f.student.name,
              'Solidificou ferro líquido em uma Ponta Metálica em tempo real!',
              'power',
            );
          } else {
            this.executePowerTechnique(f, enemy, decision.chosenTechnique, decision.usePropId || null);
          }
        }
        break;
      }
      default: {
        f.velocity.multiplyScalar(0.85);
        f.clip = 'idle';
      }
    }

    this.integratePosition(f, dt);
    this.animateSingleFighter(f, dt);
  }

  private startMeleeAttack(f: FighterActor, enemy: FighterActor, dist: number): void {
    const unlockedMoves = getUnlockedMartialMoves(f.student.level || 1);
    // Filter grapple if too far, favor newly unlocked stronger moves at higher levels!
    const candidates = unlockedMoves.filter((m) => m.id !== 'grapple' || dist < 2.1);
    const pool = candidates.length > 0 ? candidates : unlockedMoves;

    // Strongly weight newly unlocked higher-level martial moves so leveled-up fighters showcase them!
    const highestMoveLevel = pool.reduce((acc, m) => Math.max(acc, m.unlockLevel), 1);
    const weights = pool.map((m) => {
      if (highestMoveLevel <= 1) return 1;
      if (m.unlockLevel <= 1) return 0.7;
      const base = Math.pow(m.unlockLevel, 1.85) * 3.2;
      return m.unlockLevel === highestMoveLevel ? base * 1.75 : base;
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let pick = Math.random() * totalWeight;
    let chosen = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        chosen = pool[i];
        break;
      }
    }

    const attrs = f.student.attributes;
    const levelMult = 1 + ((f.student.level || 1) - 1) * 0.055;
    const rankMult = 1 + getRankIndex(f.student.rank) * 0.13 + (f.student.rankLevel - 1) * 0.013;
    const kineticBonus = f.kineticCharge > 0 ? Math.min(30, f.kineticCharge * 0.65) : 0;

    let baseDmg =
      (14 + attrs.forcaFisica * 0.24 + attrs.experienciaCombate * 0.08) *
        rankMult *
        levelMult *
        chosen.damageMultiplier +
      kineticBonus;
    if (f.power.id === 'superforca') baseDmg *= 1.18;
    if (f.power.id === 'controle_densidade' && f.armorBuffTimer > 0) baseDmg *= 1.24;
    if (f.shadowArmorTimer > 0) baseDmg *= 1.28;
    if (f.beastForm === 'gorilla') baseDmg *= 1.26;
    else if (f.beastForm === 'panda') baseDmg *= 1.14;
    else if (f.beastForm === 'rhino') baseDmg *= 1.24;
    else if (f.beastForm === 'trex') baseDmg *= 1.42;
    if (f.gateStage > 0) baseDmg *= 1 + f.gateStage * 0.14;
    if (f.muscleStage > 0) baseDmg *= 1 + f.muscleStage * 0.22;
    let malakorHumanStepDef: ReturnType<typeof getMalakorHumanComboStep> | null = null;
    if (f.malakorState) {
      baseDmg *= getMalakorStrengthMultiplier(f.malakorState);
      if (f.malakorState.form === 'TRANSFORMADO') {
        f.malakorState.fourArmComboStep = (f.malakorState.fourArmComboStep + 1) % 4;
      } else if (f.malakorState.form === 'HUMANO') {
        f.malakorState.humanBoxingStep = (f.malakorState.humanBoxingStep + 1) % 8;
        malakorHumanStepDef = getMalakorHumanComboStep(f.malakorState.humanBoxingStep);
      }
    }
    // Maike MUST materialize before any physical attack (making him vulnerable to counter-attacks!)
    if (f.maikeState) {
      if (f.maikeState.isTransforming) return;
      beginAttack(f.maikeState);
      // Lv.1-9 clumsy/timid Maike occasionally stumbles right before a basic swing during the opening 15s!
      if (
        f.maikeState.form === 'human' &&
        (f.student.level || 1) < 10 &&
        this.matchElapsed < 15 &&
        Math.random() < 0.18
      ) {
        f.clip = 'stumble';
        f.clipTime = 0;
        f.actionLockTimer = 0.48;
        f.maikeState.humanExpression = 'vergonha';
        this.spawnFloatingText(f.position.clone().setY(1.9), 'TROPEÇOU!', '#86efac', false);
        this.pushLog(f.student.name, 'Tropeçou atrapalhado ao tentar atacar! ("D-desculpa!")', 'ai');
        return;
      }
    }

    // Mistushi Demon Pact: +60% base Force (non-stacking!) + Fúria Pactual temp buff
    if (f.power.id === 'vinculo_pactual' && f.mistushiPact === 'demon') {
      const mMastery = this.getMistushiMastery(f.student.level || 1);
      baseDmg *= (1.6 + mMastery.pactScaleBonus) * (f.mistushiFuryTimer > 0 ? 1.22 : 1.0);
    }
    // Maike: Equipped dimensional weapon bonus OR exact non-stacking Titã do Vazio colossal force!
    let maikeReachBonus = 0;
    if (f.maikeState) {
      if (f.maikeState.form === 'titan') {
        // Non-stacking colossal Titan strength (base * 10x scaled cleanly into combat HP scale)
        baseDmg *= 3.2;
        maikeReachBonus = 1.25;
      } else {
        const eq = getEquipmentById(f.maikeState.equippedItemId);
        if (eq) {
          baseDmg *= eq.attackBonus;
          maikeReachBonus = eq.rangeBonus * 0.55;
        }
      }
    }
    if (f.kineticCharge > 0) f.kineticCharge = 0;

    const isHeavy =
      malakorHumanStepDef !== null
        ? malakorHumanStepDef.ualClip === 'HEAVY_EXCLUSIVE'
        : chosen.clip === 'heavy' || chosen.clip === 'grab' || chosen.unlockLevel >= 5;
    const isKick = malakorHumanStepDef !== null ? false : chosen.clip === 'kick';

    f.clip =
      malakorHumanStepDef !== null
        ? malakorHumanStepDef.ualClip === 'HEAVY_EXCLUSIVE'
          ? 'heavy'
          : 'punch'
        : f.maikeState?.form === 'titan' && isHeavy
        ? 'titan_smash'
        : chosen.clip;
    f.clipTime = 0;
    const baseLock = isHeavy ? 0.54 : isKick ? 0.42 : 0.35;
    const gateLockMult = f.gateStage > 0 ? Math.max(0.54, 1 - f.gateStage * 0.055) : 1.0;
    const frenzyLockMult =
      f.power.id === 'frenesi_presas' ? (f.frenzyTimer > 0 ? 0.52 : 0.68) : 1.0;
    const demonLockMult =
      f.power.id === 'vinculo_pactual' && f.mistushiPact === 'demon' ? 0.74 : 1.0;
    const titanLockMult = f.maikeState?.form === 'titan' ? 0.82 : 1.0;
    const muscleLockAdd = f.muscleStage * 0.04;
    f.actionLockTimer = baseLock * gateLockMult * frenzyLockMult * demonLockMult * titanLockMult + muscleLockAdd;
    f.stamina = Math.max(0, f.stamina - chosen.staminaCost);

    const beastMoveName =
      f.maikeState?.form === 'titan'
        ? isHeavy
          ? 'Esmagamento do Titã'
          : 'Punho Colossal de Nhar\'Zul'
        : f.beastForm === 'gorilla'
        ? 'Pancada de Gorila'
        : f.beastForm === 'panda'
        ? 'Golpe de Panda'
        : f.beastForm === 'rhino'
        ? 'Chifrada de Rinoceronte'
        : f.beastForm === 'trex'
        ? 'Mordida de T-Rex'
        : f.malakorState?.form === 'TRANSFORMADO'
        ? 'Golpe dos Quatro Braços'
        : malakorHumanStepDef !== null
        ? malakorHumanStepDef.stepName
        : f.malakorState
        ? 'Punho Adaptativo'
        : f.muscleStage >= 2
        ? 'Golpe Colossal'
        : f.gateStage >= 6
        ? 'Rajada dos Oito Portões'
        : chosen.name;

    if (
      chosen.unlockLevel >= 2 ||
      f.beastForm !== 'none' ||
      f.malakorState?.form === 'TRANSFORMADO' ||
      f.muscleStage >= 2 ||
      f.gateStage >= 4 ||
      f.maikeState?.form === 'titan'
    ) {
      f.activeTechniqueLabel = beastMoveName;
      f.activeTechniqueTimer = 1.15;
    }

    if (chosen.clip === 'jump' && f.airHeight === 0) {
      f.airVelY = 5.5;
    }

    const fwd = new THREE.Vector3(Math.sin(f.facingYaw), 0, Math.cos(f.facingYaw));
    const lungeMult =
      (isHeavy ? 4.6 : 3.3) *
      (f.gateStage > 0 ? 1 + f.gateStage * 0.08 : 1.0) *
      (f.muscleStage > 0 ? Math.max(0.68, 1 - f.muscleStage * 0.07) : 1.0) *
      (f.maikeState?.form === 'titan' ? 1.35 : 1.0) *
      (f.malakorState?.form === 'TRANSFORMADO' ? 1.22 : 1.0);
    f.velocity.copy(fwd).multiplyScalar(lungeMult);

    const beastRadius =
      f.maikeState?.form === 'titan'
        ? 1.72
        : f.beastForm === 'trex'
        ? 1.38
        : f.beastForm === 'rhino'
        ? 1.18
        : f.beastForm === 'gorilla'
        ? 1.06
        : f.beastForm === 'panda'
        ? 0.98
        : f.malakorState?.form === 'TRANSFORMADO'
        ? 1.48
        : (isHeavy ? 0.68 : isKick ? 0.6 : 0.54) + f.muscleStage * 0.17 + maikeReachBonus;

    f.meleeHitbox = {
      active: true,
      startTime: malakorHumanStepDef ? malakorHumanStepDef.contactStartSec : isHeavy ? 0.18 : 0.1,
      endTime: malakorHumanStepDef ? malakorHumanStepDef.contactEndSec : isHeavy ? 0.42 : 0.28,
      radius: beastRadius,
      damage: baseDmg,
      knockback:
        chosen.knockback +
        (f.maikeState?.form === 'titan' ? 5.2 : 0) +
        (f.beastForm === 'trex' ? 3.5 : f.beastForm !== 'none' ? 1.8 : 0) +
        f.muscleStage * 2.1 +
        (f.malakorState?.form === 'TRANSFORMADO' ? 3.4 : 0) +
        f.gateStage * 0.55,
      limb:
        f.maikeState?.form === 'titan' ||
        f.beastForm !== 'none' ||
        f.malakorState?.form === 'TRANSFORMADO'
          ? 'body'
          : malakorHumanStepDef
          ? malakorHumanStepDef.ualClip === 'Punch_Jab'
            ? 'leftHand'
            : 'rightHand'
          : isKick
          ? 'rightFoot'
          : 'rightHand',
      techniqueName: beastMoveName,
      isHeavy: isHeavy || f.maikeState?.form === 'titan' || f.beastForm === 'trex' || f.beastForm === 'gorilla' || f.muscleStage >= 2 || f.malakorState?.form === 'TRANSFORMADO',
      hasHit: false,
      colorHex:
        f.maikeState?.form === 'titan'
          ? '#e040ff'
          : f.malakorState?.form === 'TRANSFORMADO'
          ? '#dc2626'
          : f.shadowArmorTimer > 0
          ? '#9333ea'
          : f.gateStage >= 8
          ? '#ef4444'
          : f.gateStage >= 6
          ? '#38bdf8'
          : f.power.colorHex,
    };

    enemy.ai.observeOpponentAction(enemy.student, enemy.power, 'melee', dist);
  }

  private executePowerTechnique(
    f: FighterActor,
    enemy: FighterActor,
    tech: PowerTechnique,
    propId: string | null,
  ): void {
    if (f.power.id === 'metamorfose_animal' && (f.beastForm !== 'none' || f.beastTransformDelay > 0)) {
      f.clip = 'idle';
      return;
    }

    const attrs = f.student.attributes;
    const envBonus = this.computeEnvironmentBonus(f);
    const energyEfficiency = 1 - attrs.controleEnergetico * 0.0028;
    const sixEyesCostMult = f.power.id === 'ilimitado_seis_olhos' ? 0.55 : 1.0;
    const actualCost =
      tech.energyCost * Math.max(0.6, energyEfficiency) * (envBonus < 1 ? 1.2 : 1.0) * sixEyesCostMult;

    if (f.energy < actualCost * 0.75) {
      f.clip = 'idle';
      return;
    }

    f.energy = Math.max(0, f.energy - actualCost);
    f.techniqueCooldowns[tech.name] = tech.cooldown;
    f.activeTechniqueLabel = tech.name;
    f.activeTechniqueTimer = 1.8;
    f.clip = tech.kind === 'melee' ? 'heavy' : tech.kind === 'dash' ? 'run' : 'cast';
    f.clipTime = 0;
    f.actionLockTimer = tech.kind === 'dash' ? 0.4 : 0.46;

    soundSynth.playPowerCast(tech.kind);
    this.pushLog(f.student.name, `Usou ${tech.name} (${f.power.name})!`, 'power');

    const levelMult = 1 + ((f.student.level || 1) - 1) * 0.055;
    const rankMult = 1 + getRankIndex(f.student.rank) * 0.14 + (f.student.rankLevel - 1) * 0.014;
    const masteryMult = 0.72 + attrs.dominioPoder * 0.0065 + attrs.criatividade * 0.002;
    const powerDamage = 19 * tech.damageMultiplier * rankMult * levelMult * masteryMult * envBonus;
    this.crowdExcitement = Math.min(1.0, this.crowdExcitement + 0.35);

    const activeTargetClone = this.getEnemyTargetClone(f);
    const effectiveTargetPos = activeTargetClone ? activeTargetClone.position : enemy.position;
    const effectiveTargetAirY = activeTargetClone ? 0 : enemy.airHeight;

    const toEnemy = effectiveTargetPos.clone().sub(f.position);
    toEnemy.y = 0;
    const dist = Math.max(0.01, toEnemy.length());
    const dir = toEnemy.divideScalar(dist);

    // Trigger dramatic cinematic camera zoom on high-tier moves (no screen-blocking text banner)
    if (tech.damageMultiplier >= 1.6 && this.cameraMode === 'cinematic') {
      this.cinematicZoomTimer = 0.7;
      this.cinematicTarget.copy(f.position).setY(1.2);
    }

    enemy.ai.observeOpponentAction(
      enemy.student,
      enemy.power,
      tech.kind === 'projectile' ? 'projectile' : tech.kind === 'area' ? 'area' : 'other',
      dist,
    );

    // =========================================================================
    // NEXUS REWORK — CONVERGÊNCIA DOS SEIS ELEMENTOS (18 GOLPES + 5 PASSIVAS)
    // =========================================================================
    if (f.student.id === 'nexus' && f.power.id === 'convergencia_primordial') {
      const moveElementMap: Record<string, Exclude<NexusElementKey, 'convergence'>> = {
        'Punho Tectônico': 'earth',
        'Erupção de Obsidiana': 'earth',
        'Fortaleza Continental': 'earth',
        'Lança do Núcleo Solar': 'fire',
        'Erupção Infernal': 'fire',
        'Garras da Combustão': 'fire',
        'Guilhotina Atmosférica': 'air',
        'Investida Supersônica': 'air',
        'Vórtice Esmagador': 'air',
        'Canhão Abissal': 'water',
        'Serpente das Profundezas': 'water',
        'Prisão Oceânica': 'water',
        'Punho do Trovão': 'lightning',
        'Lança Celestial': 'lightning',
        'Dragão Elétrico Primordial': 'lightning',
        'Raízes da Ruína': 'plant',
        'Floresta de Espinhos': 'plant',
        'Flor da Destruição': 'plant',
      };
      const elem = moveElementMap[tech.name] || 'earth';
      const pal = NEXUS_ELEMENT_PALETTE[elem];
      const nx = f.rig.primordialRig?.nexusRework;

      // Passive 1 (Convergência Elemental) & Passive 5 (Domínio da Natureza)
      if (nx) {
        nx.activeElement = elem;
        if (elem === 'earth') nx.earthExpand = 1.0;
        else if (elem === 'fire') nx.fireFlare = 1.0;
        else if (elem === 'plant') nx.plantExpand = 1.0;
        else if (elem === 'lightning') nx.lightningSurge = 1.0;
        else if (elem === 'water') nx.waterSheen = 1.0;
        else if (elem === 'air') nx.airFlow = 1.0;
      }

      // Passive 4 (Ressonância Elemental): chaining different elements builds resonance + energy + bonus dmg!
      if (f.nexusLastElement !== 'convergence' && f.nexusLastElement !== elem) {
        f.nexusResonanceStacks = Math.min(6, f.nexusResonanceStacks + 1);
        f.energy = Math.min(f.maxEnergy, f.energy + 6);
      } else {
        f.nexusResonanceStacks = Math.max(1, f.nexusResonanceStacks);
      }
      f.nexusLastElement = elem;
      const resonanceMult = 1 + f.nexusResonanceStacks * 0.03;
      // Elemental synergy: Lightning deals +16% conductivity bonus vs slowed/trapped targets!
      const conductivityMult = elem === 'lightning' && (enemy.slowDebuffTimer > 0 || enemy.stunTimer > 0) ? 1.16 : 1.0;
      const nxDmg = powerDamage * resonanceMult * conductivityMult;

      const rightHandPos = new THREE.Vector3();
      const leftHandPos = new THREE.Vector3();
      f.rig.rightHand.getWorldPosition(rightHandPos);
      f.rig.leftHand.getWorldPosition(leftHandPos);
      rightHandPos.y = Math.max(1.5, rightHandPos.y);
      leftHandPos.y = Math.max(1.5, leftHandPos.y);

      const targetCenter = new THREE.Vector3(
        effectiveTargetPos.x,
        effectiveTargetAirY + 1.25,
        effectiveTargetPos.z,
      );
      const aimedRight = targetCenter.clone().sub(rightHandPos).normalize();
      const aimedLeft = targetCenter.clone().sub(leftHandPos).normalize();

      soundSynth.playPrimordialElementSfx(
        elem === 'earth' ? 'gorath' : elem === 'fire' ? 'ignar' : elem === 'air' ? 'zephyros' : elem === 'water' ? 'thalass' : elem === 'lightning' ? 'raikron' : 'sylvar',
        'cast',
      );

      switch (tech.name) {
        // ---- TERRA (3) ----
        case 'Punho Tectônico': {
          f.clip = 'heavy';
          f.actionLockTimer = 0.42;
          f.velocity.copy(dir).multiplyScalar(9.5);
          f.meleeHitbox = {
            active: true,
            startTime: 0.07,
            endTime: 0.36,
            radius: 1.45,
            damage: nxDmg,
            knockback: 10.5,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: pal.primary,
          };
          this.vfx.spawnImpactBurst(rightHandPos, '#f59e0b', true);
          this.cameraShake = Math.max(this.cameraShake, 0.32);
          return;
        }
        case 'Erupção de Obsidiana': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 3.6,
            damagePerTick: nxDmg * 0.42,
            duration: 2.6,
            colorHex: '#272024',
            secondaryHex: '#ff5500',
            effectTag: 'slow',
          });
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(0.4), '#f59e0b', '#1c1917', 1.45);
          this.cameraShake = Math.max(this.cameraShake, 0.35);
          return;
        }
        case 'Fortaleza Continental': {
          f.clip = 'cast';
          f.shieldTimer = Math.max(f.shieldTimer, 4.4);
          f.armorBuffTimer = Math.max(f.armorBuffTimer, 5.5);
          this.vfx.spawnExplosion(f.position.clone().setY(1.8), '#d97706', '#78350f', 1.3);
          this.spawnFloatingText(f.position.clone().setY(3.8), 'FORTALEZA CONTINENTAL', '#fbbf24', true);
          return;
        }

        // ---- FOGO (3) ----
        case 'Lança do Núcleo Solar': {
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: rightHandPos,
            direction: aimedRight,
            speed: 28,
            radius: 0.72,
            damage: nxDmg,
            knockback: 8.2,
            colorHex: '#ff4500',
            secondaryHex: '#fef08a',
            maxLife: 1.9,
            shape: 'spear',
            spearLength: 3.1,
            effectTag: 'burn',
          });
          this.vfx.spawnImpactBurst(rightHandPos, '#ff6a00', true);
          return;
        }
        case 'Erupção Infernal': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 4.1,
            damagePerTick: nxDmg * 0.46,
            duration: 2.8,
            colorHex: '#ff4500',
            secondaryHex: '#fef08a',
            effectTag: 'burn',
          });
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(0.8), '#ff4500', '#fef08a', 1.75);
          this.cameraShake = Math.max(this.cameraShake, 0.38);
          return;
        }
        case 'Garras da Combustão': {
          f.clip = 'punch';
          f.actionLockTimer = 0.36;
          f.velocity.copy(dir).multiplyScalar(11.4);
          f.meleeHitbox = {
            active: true,
            startTime: 0.05,
            endTime: 0.32,
            radius: 1.38,
            damage: nxDmg,
            knockback: 7.5,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: '#ff5500',
          };
          this.vfx.spawnImpactBurst(rightHandPos, '#fb923c', true);
          return;
        }

        // ---- AR (3) ----
        case 'Guilhotina Atmosférica': {
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: rightHandPos,
            direction: aimedRight,
            speed: 31,
            radius: 0.85,
            damage: nxDmg,
            knockback: 7.0,
            colorHex: '#e0f2fe',
            secondaryHex: '#38bdf8',
            maxLife: 1.7,
            shape: 'wind_blade',
          });
          return;
        }
        case 'Investida Supersônica': {
          f.clip = 'run';
          f.actionLockTimer = 0.34;
          f.speedBuffTimer = Math.max(f.speedBuffTimer, 2.8);
          f.velocity.copy(dir).multiplyScalar(22.0);
          f.meleeHitbox = {
            active: true,
            startTime: 0.04,
            endTime: 0.33,
            radius: 1.5,
            damage: nxDmg,
            knockback: 8.8,
            limb: 'body',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: '#bae6fd',
          };
          this.vfx.spawnImpactBurst(f.position.clone().setY(1.6), '#7dd3fc', true);
          return;
        }
        case 'Vórtice Esmagador': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 3.9,
            damagePerTick: nxDmg * 0.44,
            duration: 2.7,
            colorHex: '#bae6fd',
            secondaryHex: '#38bdf8',
            effectTag: 'gravity',
          });
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(1.2), '#e0f2fe', '#0284c7', 1.45);
          return;
        }

        // ---- ÁGUA (3) ----
        case 'Canhão Abissal': {
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: rightHandPos,
            direction: aimedRight,
            speed: 27,
            radius: 0.8,
            damage: nxDmg,
            knockback: 9.2,
            colorHex: '#0284c7',
            secondaryHex: '#7dd3fc',
            maxLife: 1.9,
            shape: 'spear',
            spearLength: 3.4,
            effectTag: 'slow',
          });
          return;
        }
        case 'Serpente das Profundezas': {
          // TRUE 3D ABYSSAL SERPENT SUMMON (reptilian head, fangs, translucent scales & fins!)
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: leftHandPos.clone().addScaledVector(dir, 1.4),
            direction: aimedLeft,
            speed: 19.5,
            radius: 1.12,
            damage: nxDmg,
            knockback: 8.6,
            colorHex: '#0284c7',
            secondaryHex: '#38bdf8',
            maxLife: 2.8,
            isHoming: true,
            shape: 'abyss_serpent',
            effectTag: 'slow',
          });
          this.vfx.spawnImpactBurst(leftHandPos, '#38bdf8', true);
          return;
        }
        case 'Prisão Oceânica': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 3.4,
            damagePerTick: nxDmg * 0.36,
            duration: 3.0,
            colorHex: '#0369a1',
            secondaryHex: '#7dd3fc',
            effectTag: 'freeze',
          });
          if (dist < 12.5) {
            enemy.slowDebuffTimer = Math.max(enemy.slowDebuffTimer, 3.2);
            enemy.stunTimer = Math.max(enemy.stunTimer, 0.75);
          }
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(1.2), '#38bdf8', '#0c4a6e', 1.35);
          return;
        }

        // ---- RAIO (3) ----
        case 'Punho do Trovão': {
          f.clip = 'punch';
          f.actionLockTimer = 0.36;
          f.velocity.copy(dir).multiplyScalar(12.2);
          f.meleeHitbox = {
            active: true,
            startTime: 0.05,
            endTime: 0.31,
            radius: 1.42,
            damage: nxDmg,
            knockback: 8.2,
            limb: 'leftHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: '#c084fc',
          };
          this.vfx.spawnImpactBurst(leftHandPos, '#a855f7', true);
          return;
        }
        case 'Lança Celestial': {
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: leftHandPos,
            direction: aimedLeft,
            speed: 33,
            radius: 0.74,
            damage: nxDmg,
            knockback: 8.5,
            colorHex: '#a855f7',
            secondaryHex: '#ffffff',
            maxLife: 1.7,
            shape: 'spear',
            spearLength: 3.6,
            effectTag: 'shock',
          });
          this.vfx.spawnImpactBurst(leftHandPos, '#e9d5ff', true);
          return;
        }
        case 'Dragão Elétrico Primordial': {
          // TRUE 3D ORIENTAL PLASMA DRAGON SUMMON (horned head, jaw, whiskers, 4 clawed legs, scales!)
          f.clip = 'cast';
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: leftHandPos.clone().addScaledVector(dir, 1.6),
            direction: aimedLeft,
            speed: 21.5,
            radius: 1.24,
            damage: nxDmg,
            knockback: 10.2,
            colorHex: '#a855f7',
            secondaryHex: '#ffffff',
            maxLife: 2.9,
            isHoming: true,
            shape: 'plasma_dragon',
            effectTag: 'shock',
          });
          this.vfx.spawnExplosion(leftHandPos, '#a855f7', '#ffffff', 1.3);
          this.cameraShake = Math.max(this.cameraShake, 0.32);
          return;
        }

        // ---- PLANTA (3) ----
        case 'Raízes da Ruína': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 3.5,
            damagePerTick: nxDmg * 0.36,
            duration: 3.1,
            colorHex: '#15803d',
            secondaryHex: '#142614',
            effectTag: 'slow',
          });
          if (dist < 13.0) {
            enemy.slowDebuffTimer = Math.max(enemy.slowDebuffTimer, 3.0);
            enemy.stunTimer = Math.max(enemy.stunTimer, 0.85);
          }
          this.vfx.spawnImpactBurst(effectiveTargetPos.clone().setY(0.35), '#22c55e', true);
          return;
        }
        case 'Floresta de Espinhos': {
          f.clip = 'cast';
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 4.3,
            damagePerTick: nxDmg * 0.45,
            duration: 2.9,
            colorHex: '#166534',
            secondaryHex: '#4ade80',
            effectTag: 'slow',
          });
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(0.6), '#22c55e', '#142614', 1.55);
          return;
        }
        case 'Flor da Destruição': {
          f.clip = 'cast';
          if (f.rig.primordialRig) {
            f.rig.primordialRig.flowerOpenTarget = 1.0;
          }
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: effectiveTargetPos.clone(),
            radius: 4.4,
            damagePerTick: nxDmg * 0.48,
            duration: 2.8,
            colorHex: '#dc2626',
            secondaryHex: '#4ade80',
            effectTag: 'burn',
          });
          this.vfx.spawnExplosion(effectiveTargetPos.clone().setY(1.1), '#ef4444', '#22c55e', 1.8);
          this.cameraShake = Math.max(this.cameraShake, 0.36);
          return;
        }
        default:
          break;
      }
    }

    // =========================================================================
    // VX (JONATHAN) — CONTROLE DOS QUATRO ELEMENTOS (12 ATAQUES DISTINTOS)
    // =========================================================================
    if (f.power.id === 'controle_quatro_elementos') {
      const vxBonus = getVxProgressionBonuses(f.student.level || 1);
      const elem = getVxMoveElement(tech.name);
      const colors = VX_ELEMENT_COLORS[elem];
      const vxDmg = powerDamage * vxBonus.normalDamageBonus;

      // Apply VX's progression cooldown efficiency to normal elemental abilities
      f.techniqueCooldowns[tech.name] = Math.max(1.2, tech.cooldown * vxBonus.cooldownMultiplier);

      if (f.rig.vxRig) {
        f.rig.vxRig.activeElement = elem;
        f.rig.vxRig.activeMoveName = tech.name;
      }

      const handPos = new THREE.Vector3();
      f.rig.rightHand.getWorldPosition(handPos);
      handPos.y = Math.max(1.0, handPos.y);
      const targetCenter = new THREE.Vector3(
        effectiveTargetPos.x,
        effectiveTargetAirY + 1.05,
        effectiveTargetPos.z,
      );
      const aimedDir = targetCenter.clone().sub(handPos).normalize();

      switch (tech.name) {
        // ---- FOGO ----
        case 'Punho Incandescente': {
          f.clip = 'punch';
          f.actionLockTimer = 0.36;
          f.velocity.copy(dir).multiplyScalar(8.6);
          f.meleeHitbox = {
            active: true,
            startTime: 0.06,
            endTime: 0.32,
            radius: 0.92,
            damage: vxDmg,
            knockback: 7.4,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: colors.primary,
          };
          // Interrupt close opponent attack + ignite flame burst
          if (dist < 4.5 && enemy.actionLockTimer > 0) {
            enemy.actionLockTimer = Math.max(enemy.actionLockTimer, 0.45);
            enemy.stunTimer = Math.max(enemy.stunTimer, 0.35);
          }
          this.vfx.spawnExplosion(handPos.clone().addScaledVector(dir, 0.5), colors.primary, colors.secondary, 0.95);
          this.cameraShake = Math.max(this.cameraShake, 0.14);
          return;
        }
        case 'Dragão Carmesim': {
          f.clip = 'cast';
          f.actionLockTimer = 0.44;
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: handPos.clone().addScaledVector(aimedDir, 0.55),
            direction: aimedDir,
            speed: 15.8 + vxBonus.precisionBonus * 14,
            radius: 0.62,
            damage: vxDmg * 1.06,
            knockback: 8.6,
            colorHex: '#ff3d00',
            secondaryHex: '#ffd54f',
            maxLife: 2.0,
            isHoming: true,
            effectTag: 'burn',
            shape: 'orb',
          });
          this.vfx.spawnExplosion(handPos.clone(), '#ff521b', '#ffbd2e', 0.85);
          return;
        }
        case 'Inferno Circular': {
          f.clip = 'heavy';
          f.actionLockTimer = 0.48;
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: f.position.clone(),
            radius: 3.6 + vxBonus.rangeBonus * 0.35,
            damagePerTick: vxDmg * 0.55,
            duration: 1.9,
            colorHex: '#ff4500',
            secondaryHex: '#fbbf24',
            effectTag: 'burn',
          });
          this.vfx.spawnExplosion(f.position.clone().setY(0.8), '#ff521b', '#fde047', 1.5);
          if (dist < 4.8) {
            enemy.velocity.addScaledVector(dir, 10.5);
            enemy.stunTimer = Math.max(enemy.stunTimer, 0.45);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.22);
          return;
        }

        // ---- ÁGUA ----
        case 'Lâmina Aquática': {
          f.clip = 'cast';
          f.actionLockTimer = 0.32;
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: handPos.clone().addScaledVector(aimedDir, 0.45),
            direction: aimedDir,
            speed: 22.0,
            radius: 0.44,
            damage: vxDmg,
            knockback: 5.8,
            colorHex: '#0ea5e9',
            secondaryHex: '#bae6fd',
            maxLife: 1.5,
            effectTag: 'none',
            shape: 'spear',
            spearLength: 1.35,
          });
          return;
        }
        case 'Prisão Oceânica': {
          f.clip = 'charge';
          f.actionLockTimer = 0.45;
          const trapPos =
            dist <= tech.range + vxBonus.rangeBonus
              ? effectiveTargetPos.clone()
              : f.position.clone().addScaledVector(dir, tech.range * 0.85);
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: trapPos,
            radius: 2.35,
            damagePerTick: vxDmg * 0.35,
            duration: 2.6,
            colorHex: '#0284c7',
            secondaryHex: '#7dd3fc',
            effectTag: 'slow',
          });
          if (dist <= tech.range + vxBonus.rangeBonus && !activeTargetClone) {
            const enemyRes = (enemy.student.attributes.resistencia + enemy.student.attributes.durabilidade) * 0.5;
            const holdSec = Math.max(0.55, 1.55 * (1 - enemyRes * 0.0055));
            enemy.stunTimer = Math.max(enemy.stunTimer, holdSec);
            enemy.velocity.multiplyScalar(0.15);
            this.vfx.spawnExplosion(targetCenter, '#0284c7', '#e0f2fe', 1.15);
          }
          return;
        }
        case 'Tsunami Imperial': {
          f.clip = 'heavy';
          f.actionLockTimer = 0.54;
          const flatDir = dir.clone();
          flatDir.y = 0;
          flatDir.normalize();
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: f.position.clone().setY(0.85).addScaledVector(flatDir, 0.9),
            direction: flatDir,
            speed: 13.8,
            radius: 1.05,
            damage: vxDmg * 1.1,
            knockback: 12.2,
            colorHex: '#0369a1',
            secondaryHex: '#e0f2fe',
            maxLife: 1.9,
            effectTag: 'slow',
            shape: 'orb',
          });
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: f.position.clone().addScaledVector(flatDir, Math.min(dist, 5.5)),
            radius: 3.1,
            damagePerTick: vxDmg * 0.38,
            duration: 1.7,
            colorHex: '#0ea5e9',
            secondaryHex: '#f0f9ff',
            effectTag: 'slow',
          });
          this.cameraShake = Math.max(this.cameraShake, 0.24);
          return;
        }

        // ---- TERRA ----
        case 'Punho Titânico': {
          f.clip = 'heavy';
          f.actionLockTimer = 0.46;
          f.velocity.copy(dir).multiplyScalar(6.5);
          f.meleeHitbox = {
            active: true,
            startTime: 0.1,
            endTime: 0.38,
            radius: 0.98,
            damage: vxDmg * 1.12,
            knockback: 11.0,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: '#b45309',
          };
          this.vfx.spawnExplosion(handPos.clone().addScaledVector(dir, 0.4), '#92400e', '#d97706', 1.15);
          this.cameraShake = Math.max(this.cameraShake, 0.24);
          return;
        }
        case 'Espinhos Tectônicos': {
          f.clip = 'cast';
          f.actionLockTimer = 0.46;
          const lineDist = Math.min(tech.range + vxBonus.rangeBonus, Math.max(3.5, dist + 0.8));
          for (let step = 1; step <= 3; step++) {
            const p = f.position.clone().addScaledVector(dir, (lineDist * step) / 3);
            p.y = 0.35;
            this.vfx.spawnExplosion(p, '#78350f', '#d97706', 0.85 + step * 0.16);
          }
          const spikeTarget = f.position.clone().addScaledVector(dir, lineDist);
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: spikeTarget,
            radius: 2.3,
            damagePerTick: vxDmg * 0.62,
            duration: 1.5,
            colorHex: '#92400e',
            secondaryHex: '#f59e0b',
            effectTag: 'none',
          });
          if (dist <= lineDist + 1.4 && !activeTargetClone) {
            enemy.airVelY = Math.max(enemy.airVelY, 5.8);
            enemy.airHeight = Math.max(enemy.airHeight, 0.2);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.22);
          return;
        }
        case 'Fortaleza Sísmica': {
          f.clip = 'block';
          f.actionLockTimer = 0.42;
          f.shieldTimer = Math.max(f.shieldTimer, 2.6);
          f.armorBuffTimer = Math.max(f.armorBuffTimer, 2.6);
          if (f.rig.vxRig) {
            f.rig.vxRig.earthWallTimer = 2.6;
          }
          this.vfx.spawnExplosion(f.position.clone().addScaledVector(dir, 1.05).setY(0.9), '#78350f', '#b45309', 1.15);
          // Counter-launch rock shards toward the opponent
          for (let s = -1; s <= 1; s++) {
            const shardDir = aimedDir.clone();
            shardDir.x += s * 0.08;
            shardDir.normalize();
            this.vfx.spawnProjectile({
              ownerSide: f.side,
              techniqueName: tech.name,
              origin: f.position.clone().setY(1.15).addScaledVector(dir, 1.15),
              direction: shardDir,
              speed: 17.5,
              radius: 0.34,
              damage: vxDmg * 0.42,
              knockback: 5.2,
              colorHex: '#78350f',
              secondaryHex: '#d97706',
              maxLife: 1.4,
              effectTag: 'none',
              shape: 'shard',
            });
          }
          return;
        }

        // ---- AR ----
        case 'Corte Celestial': {
          f.clip = 'cast';
          f.actionLockTimer = 0.34;
          for (const offset of [-0.07, 0.07]) {
            const bladeDir = aimedDir.clone();
            bladeDir.x += offset;
            bladeDir.normalize();
            this.vfx.spawnProjectile({
              ownerSide: f.side,
              techniqueName: tech.name,
              origin: handPos.clone().addScaledVector(bladeDir, 0.45),
              direction: bladeDir,
              speed: 24.0,
              radius: 0.4,
              damage: vxDmg * 0.62,
              knockback: 5.0,
              colorHex: '#bae6fd',
              secondaryHex: '#ffffff',
              maxLife: 1.4,
              effectTag: 'none',
              shape: 'spear',
              spearLength: 1.45,
            });
          }
          return;
        }
        case 'Passo do Vendaval': {
          f.clip = 'dodge';
          f.actionLockTimer = 0.34;
          f.dodgeInvulnTimer = Math.max(f.dodgeInvulnTimer, 0.32);
          f.velocity.copy(dir).multiplyScalar(14.2);
          f.meleeHitbox = {
            active: true,
            startTime: 0.08,
            endTime: 0.34,
            radius: 0.88,
            damage: vxDmg,
            knockback: 6.4,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: false,
            hasHit: false,
            colorHex: '#e0f2fe',
          };
          this.vfx.spawnExplosion(f.position.clone().setY(0.9), '#bae6fd', '#ffffff', 0.9);
          return;
        }
        case 'Tornado Imperial': {
          f.clip = 'charge';
          f.actionLockTimer = 0.5;
          const vortexPos =
            dist <= tech.range + vxBonus.rangeBonus
              ? effectiveTargetPos.clone()
              : f.position.clone().addScaledVector(dir, tech.range * 0.85);
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: tech.name,
            position: vortexPos,
            radius: 3.3,
            damagePerTick: vxDmg * 0.56,
            duration: 2.3,
            colorHex: '#e0f2fe',
            secondaryHex: '#94a3b8',
            effectTag: 'pull',
          });
          this.vfx.spawnExplosion(vortexPos.clone().setY(1.3), '#bae6fd', '#cbd5e1', 1.45);
          if (dist <= tech.range + vxBonus.rangeBonus && !activeTargetClone) {
            enemy.airVelY = Math.max(enemy.airVelY, 6.4);
            enemy.airHeight = Math.max(enemy.airHeight, 0.35);
            enemy.stunTimer = Math.max(enemy.stunTimer, 0.65);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.2);
          return;
        }
      }
    }

    // =========================================================================
    // PEDRO AZEVEDO v2.0 — 6 GOLPES OFICIAIS DE MAGNETISMO
    // =========================================================================
    if (f.power.id === 'magnetismo') {
      const handPos = new THREE.Vector3();
      f.rig.rightHand.getWorldPosition(handPos);
      handPos.y = Math.max(0.95, handPos.y);
      const targetCenter = new THREE.Vector3(enemy.position.x, enemy.airHeight + 1.05, enemy.position.z);
      const dir3D = targetCenter.clone().sub(handPos).normalize();

      if (tech.name === 'Escudo Magnético' || tech.name === 'Escudo de Metal') {
        const lv = f.student.level || 1;
        f.isLevitating = lv >= 15;
        f.targetAltitude = lv >= 15 ? 2.35 : 0;
        f.metalShieldTimer = lv >= 20 ? 4.4 : 3.6;
        f.metalShieldMaxHp = lv >= 100 ? 220 : lv >= 20 ? 150 : 120;
        f.metalShieldHp = f.metalShieldMaxHp;
        f.shieldTimer = Math.max(f.shieldTimer, 3.0);
        f.energy = Math.min(f.maxEnergy, f.energy + 20);
        f.clip = 'charge';
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.15), '#00d8ff', '#94a3b8', 1.15);
        this.pushLog(
          f.student.name,
          'Ergueu o Escudo Magnético esférico reforçado por fragmentos metálicos!',
          'defense',
        );
        return;
      }

      if (tech.name === 'Armadura Magnética') {
        const lv = f.student.level || 1;
        f.pedroArmorTimer = 14.0;
        f.pedroArmorSupreme = lv >= 100;
        f.pedroArmorDamage = 0;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 14.0);
        f.clip = 'charge';
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.05), '#00d8ff', '#cbd5e1', 1.35);
        this.cameraShake = 0.24;
        this.pushLog(
          f.student.name,
          lv >= 100
            ? 'Revestiu o corpo com a ARMADURA MAGNÉTICA SUPREMA de ferro líquido!'
            : 'Revestiu o corpo dos pés aos ombros com a ARMADURA MAGNÉTICA!',
          'power',
        );
        return;
      }

      if (tech.name === 'Domínio Magnético Urbano') {
        f.pedroUrbanTimer = 4.5;
        f.isLevitating = true;
        f.targetAltitude = 2.8;
        f.clip = 'cast';
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.2), '#00d8ff', '#38bdf8', 2.0);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: tech.name,
          position: enemy.position.clone(),
          radius: 4.8,
          damagePerTick: powerDamage * 0.52,
          duration: 3.2,
          colorHex: '#00d8ff',
          secondaryHex: '#7dd3fc',
          effectTag: 'pull',
        });
        this.cameraShake = 0.44;
        if (this.cameraMode === 'cinematic') {
          this.cinematicZoomTimer = 1.6;
          this.cinematicTarget.copy(f.position).setY(f.airHeight + 1.3);
        }
        this.pushLog(
          f.student.name,
          'Ativou o DOMÍNIO MAGNÉTICO URBANO — veículos e estruturas metálicas levitam no horizonte!',
          'power',
        );
        return;
      }

      if (tech.name === 'Soberania Magnética Planetária') {
        f.pedroPlanetaryTimer = 5.2;
        f.pedroArmorTimer = Math.max(f.pedroArmorTimer, 14.0);
        f.pedroArmorSupreme = true;
        f.metalShieldTimer = Math.max(f.metalShieldTimer, 4.2);
        f.metalShieldMaxHp = 240;
        f.metalShieldHp = 240;
        f.isLevitating = true;
        f.targetAltitude = 3.1;
        f.clip = 'cast';
        // High energy cost & temporary post-ultimate exhaustion (never an invulnerable god!)
        f.pedroExhaustionTimer = 6.2;
        this.vfx.spawnExplosion(enemy.position.clone().setY(1.2), '#00e5ff', '#34d399', 2.6);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Tempestade Planetária',
          position: enemy.position.clone(),
          radius: 5.8,
          damagePerTick: powerDamage * 0.62,
          duration: 3.6,
          colorHex: '#00e5ff',
          secondaryHex: '#34d399',
          effectTag: 'pull',
        });
        this.cameraShake = 0.62;
        this.crowdExcitement = 1.0;
        if (this.cameraMode === 'cinematic') {
          this.cinematicZoomTimer = 2.4;
          this.cinematicTarget.copy(f.position).setY(f.airHeight + 1.5);
        }
        this.pushLog(
          f.student.name,
          'SOBERANIA MAGNÉTICA PLANETÁRIA! Auroras, magnetosfera e polos do planeta respondem a Pedro L!',
          'power',
        );
        return;
      }

      if (tech.name === 'Jab Magnético') {
        f.velocity.copy(dir).multiplyScalar(6.6);
        this.vfx.spawnImpactBurst(handPos, '#38e8ff', false);
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.34,
          radius: 0.82,
          damage: powerDamage,
          knockback: 6.4,
          limb: 'rightHand',
          techniqueName: tech.name,
          isHeavy: false,
          hasHit: false,
          colorHex: '#38e8ff',
        };
        return;
      }

      if (tech.name === 'Atração Magnética') {
        const needed = Math.max(0, 6 - f.orbitingMetals.length);
        const spawnCount = Math.min(needed, 4);
        for (let i = 0; i < spawnCount; i++) {
          const isBar = i % 2 === 0;
          const geo = isBar
            ? new THREE.BoxGeometry(0.11, 0.11, 0.56)
            : new THREE.OctahedronGeometry(0.18, 0);
          const mat = new THREE.MeshStandardMaterial({
            color: '#94a3b8',
            metalness: 0.85,
            roughness: 0.25,
            emissive: '#0e7490',
            emissiveIntensity: 0.55,
            flatShading: true,
          });
          const mesh = new THREE.Mesh(geo, mat);
          const ang = Math.random() * Math.PI * 2;
          mesh.position.set(
            f.position.x + Math.cos(ang) * 4.5,
            0.35 + Math.random() * 0.5,
            f.position.z + Math.sin(ang) * 4.5,
          );
          this.scene.add(mesh);
          f.orbitingMetals.push(mesh);
        }

        // Also pull nearby movable metal arena props toward Pedro!
        for (const p of this.arena.props) {
          if (!p.destroyed && p.movable && p.isMetal && p.position.distanceTo(f.position) < 9.0) {
            const pull = f.position.clone().sub(p.position).setY(0.35).normalize();
            p.velocity.addScaledVector(pull, 6.2);
          }
        }

        this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.25), '#38e8ff', true);
        this.pushLog(f.student.name, `Atraiu ${f.orbitingMetals.length} fragmentos metálicos para sua órbita!`, 'power');
        return;
      }

      if (tech.name === 'Repulsão Magnética') {
        const launchOrigins: THREE.Vector3[] = [];
        if (f.orbitingMetals.length > 0) {
          for (const m of f.orbitingMetals) {
            launchOrigins.push(m.position.clone());
          }
          this.clearOrbitingMetals(f);
        } else {
          // Summon 3 iron shards if none were orbiting yet
          for (let i = -1; i <= 1; i++) {
            const sideVec = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(i * 0.75);
            launchOrigins.push(handPos.clone().add(sideVec).add(new THREE.Vector3(0, 0.25, 0)));
          }
        }

        const perShardDmg = Math.max(10, powerDamage / Math.max(1.8, launchOrigins.length * 0.45));
        launchOrigins.forEach((orig, idx) => {
          const aimed = targetCenter.clone().sub(orig).normalize();
          aimed.x += (Math.random() - 0.5) * 0.08;
          aimed.z += (Math.random() - 0.5) * 0.08;
          aimed.normalize();
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: orig,
            direction: aimed,
            speed: 24 + idx * 1.1,
            radius: 0.34,
            damage: perShardDmg,
            knockback: 4.8,
            colorHex: '#38e8ff',
            secondaryHex: '#e2e8f0',
            maxLife: 1.5,
            shape: 'shard',
            effectTag: 'none',
          });
        });

        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.2), '#38e8ff', '#ffc83b', 0.9);
        this.pushLog(f.student.name, `Disparou rajada de ${launchOrigins.length} metais em alta velocidade!`, 'power');
        return;
      }

      if (tech.name === 'Projétil Metálico') {
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: tech.name,
          origin: handPos.clone().addScaledVector(dir3D, 0.45),
          direction: dir3D,
          speed: 31,
          radius: 0.36,
          damage: powerDamage,
          knockback: 6.2,
          colorHex: '#38e8ff',
          secondaryHex: '#ffffff',
          maxLife: 1.4,
          shape: 'spear',
          spearLength: 1.05,
          effectTag: 'none',
        });
        this.vfx.spawnImpactBurst(handPos, '#38e8ff', false);
        return;
      }

      if (tech.name === 'Impacto Eletromagnético') {
        const blastCenter =
          dist <= 4.5 ? enemy.position.clone() : f.position.clone().addScaledVector(dir, 3.6);
        this.vfx.spawnExplosion(blastCenter.clone().setY(0.9), '#38e8ff', '#ffc83b', 1.55);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: tech.name,
          position: blastCenter,
          radius: 3.1,
          damagePerTick: powerDamage * 0.48,
          duration: 1.9,
          colorHex: '#38e8ff',
          secondaryHex: '#ffc83b',
          effectTag: 'pull',
        });
        this.cameraShake = 0.32;
        return;
      }

      if (tech.name === 'Terremoto & Esfera de Ferro') {
        this.startPedroUltimateCutscene(f, 'earthquake_iron_sphere');
        return;
      }

      if (
        tech.name === 'Ponta Incandescente Suprema' ||
        tech.name === 'Ponta de Ferro Líquido' ||
        tech.name === 'Lança de Ferro Condensado'
      ) {
        const lv = f.student.level || 1;
        const isIncandescentFinisher =
          lv >= PEDRO_L_CONFIG.unlocks.incandescentSpike &&
          f.hp / Math.max(1, f.maxHp) <= PEDRO_L_CONFIG.lowHpThreshold;

        if (isIncandescentFinisher) {
          this.startPedroUltimateCutscene(f, 'incandescent_spike');
          return;
        }

        const lanceDamage = Math.min(Math.round(enemy.maxHp * 0.55), Math.round(powerDamage * 1.48));
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: tech.name,
          origin: handPos.clone().addScaledVector(dir3D, 0.65),
          direction: dir3D,
          speed: 38,
          radius: 0.42,
          damage: lanceDamage,
          knockback: 10.5,
          colorHex: '#00d8ff',
          secondaryHex: '#1b2230',
          maxLife: 1.5,
          shape: 'spear',
          spearLength: 1.85,
          effectTag: 'none',
        });
        this.vfx.spawnExplosion(handPos, '#00d8ff', '#cbd5e1', 1.25);
        this.cameraShake = 0.34;
        this.crowdExcitement = 0.9;
        if (this.cameraMode === 'cinematic') {
          this.cinematicZoomTimer = 0.85;
          this.cinematicTarget.copy(f.position).setY(f.airHeight + 1.2);
        }
        this.pushLog(
          f.student.name,
          'Lançou a PONTA DE FERRO LÍQUIDO solidificada em alta velocidade e recuperou o metal!',
          'power',
        );
        return;
      }
    }

    // =========================================================================
    // LUKE (NÃO LISTADO) — MANIPULAÇÃO ESPACIAL E DE DESEJOS (5 PODERES)
    // =========================================================================
    if (f.power.id === 'manipulacao_espacial_desejos') {
      const handPos = new THREE.Vector3();
      f.rig.rightHand.getWorldPosition(handPos);
      handPos.y = Math.max(1.0, handPos.y);
      const targetCenter = new THREE.Vector3(enemy.position.x, enemy.airHeight + 1.05, enemy.position.z);
      const dir3D = targetCenter.clone().sub(handPos).normalize();

      if (tech.name === 'Intangibilidade') {
        f.intangibleTimer = 2.8;
        f.invisTimer = Math.max(f.invisTimer, 2.8);
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 2.8);
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#e879f9', '#fef08a', 0.95);
        this.pushLog(f.student.name, 'Deslocou seu corpo para fora do plano físico (Intangibilidade)!', 'defense');
        return;
      }

      if (tech.name === 'Banimento') {
        // Open dimensional rift at enemy, banish across arena and slam from an overhead portal!
        const originEnemyPos = enemy.position.clone();
        this.vfx.spawnExplosion(originEnemyPos.clone().setY(1.1), '#a855f7', '#fef08a', 1.35);

        if (enemy.dodgeInvulnTimer <= 0 && enemy.intangibleTimer <= 0) {
          const banishDest = new THREE.Vector3(
            THREE.MathUtils.clamp(-originEnemyPos.x * 0.78 + (Math.random() - 0.5) * 3.0, this.arena.bounds.minX + 1.5, this.arena.bounds.maxX - 1.5),
            0,
            THREE.MathUtils.clamp(-originEnemyPos.z * 0.65 + (Math.random() - 0.5) * 2.4, this.arena.bounds.minZ + 1.2, this.arena.bounds.maxZ - 1.2),
          );
          enemy.position.copy(banishDest);
          enemy.airHeight = 3.5;
          enemy.airVelY = -5.5;
          enemy.rig.root.position.set(enemy.position.x, 0, enemy.position.z);
          this.vfx.spawnExplosion(banishDest.clone().setY(3.4), '#e879f9', '#38bdf8', 1.3);
        }

        this.applyHit(
          f,
          enemy,
          enemy.position.clone().setY(1.2),
          powerDamage,
          8.5,
          'Banimento',
          true,
          '#e879f9',
          'gravity',
        );
        this.cameraShake = 0.36;
        this.pushLog(f.student.name, 'Abriu uma fenda dimensional e baniu o adversário pelo espaço!', 'power');
        return;
      }

      if (tech.name === 'Distorção do Espaço') {
        // Warp Luke to a flanking spatial angle while crushing the opponent in a dimensional vortex!
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.15), '#e879f9', true);
        const sideWarp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.random() > 0.5 ? 3.8 : -3.8);
        const warpPos = enemy.position.clone().add(sideWarp).addScaledVector(dir, -2.2);
        this.clampToArena(warpPos);
        f.position.copy(warpPos);
        f.facingYaw = Math.atan2(enemy.position.x - f.position.x, enemy.position.z - f.position.z);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.15), '#fef08a', true);

        this.vfx.spawnExplosion(enemy.position.clone().setY(1.0), '#c026d3', '#fef08a', 1.55);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Distorção do Espaço',
          position: enemy.position.clone(),
          radius: 3.4,
          damagePerTick: powerDamage * 0.52,
          duration: 2.3,
          colorHex: '#e879f9',
          secondaryHex: '#fef08a',
          effectTag: 'pull',
        });
        this.cameraShake = 0.32;
        this.pushLog(f.student.name, 'Retorceu a geometria da arena com Distorção do Espaço!', 'power');
        return;
      }

      if (tech.name === 'Explosão Nuclear') {
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: 'Explosão Nuclear',
          origin: handPos.clone().addScaledVector(dir3D, 0.55),
          direction: dir3D,
          speed: 19.5,
          radius: 0.56,
          damage: powerDamage * 1.15,
          knockback: 13.5,
          colorHex: '#fef08a',
          secondaryHex: '#f97316',
          maxLife: 1.8,
          effectTag: 'none',
        });
        this.vfx.spawnExplosion(handPos, '#fef08a', '#f97316', 1.15);
        this.cameraShake = 0.28;
        this.crowdExcitement = 1.0;
        this.pushLog(f.student.name, 'Manifestou um desejo cataclísmico: Explosão Nuclear!', 'power');
        return;
      }

      if (tech.name === 'Distribuição Cerebral') {
        const headImpact = enemy.position.clone().setY(enemy.airHeight + 1.55);
        this.vfx.spawnExplosion(headImpact, '#e879f9', '#f43f5e', 1.15);
        this.vfx.spawnImpactBurst(headImpact, '#fef08a', true);
        if (enemy.dodgeInvulnTimer <= 0 && enemy.intangibleTimer <= 0) {
          enemy.blindDebuffTimer = Math.max(enemy.blindDebuffTimer, 3.6);
          enemy.slowDebuffTimer = Math.max(enemy.slowDebuffTimer, 3.6);
          enemy.energy = Math.max(0, enemy.energy - 28);
          enemy.stunTimer = Math.max(enemy.stunTimer, 1.0);
        }
        this.applyHit(
          f,
          enemy,
          headImpact,
          powerDamage,
          4.2,
          'Distribuição Cerebral',
          true,
          '#e879f9',
          'blind',
        );
        this.cameraShake = 0.26;
        this.pushLog(f.student.name, 'Dispersou ondas de Distribuição Cerebral na mente do oponente!', 'power');
        return;
      }
    }

    // =========================================================================
    // WILLIAM DUARTE — TRANSFORMAÇÃO: ARMADURA DE SOMBRAS
    // =========================================================================
    if (f.power.id === 'manipulacao_sombras' && tech.name === 'Armadura de Sombras') {
      f.shadowArmorTimer = 9.5;
      f.armorBuffTimer = Math.max(f.armorBuffTimer, 9.5);
      f.speedBuffTimer = Math.max(f.speedBuffTimer, 9.5);
      f.shieldTimer = Math.max(f.shieldTimer, 2.2);
      f.clip = 'charge';
      f.actionLockTimer = 0.42;
      this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#9333ea', '#1e1b4b', 1.45);
      this.vfx.spawnImpactBurst(f.position.clone().setY(1.4), '#c084fc', true);
      this.cameraShake = 0.28;
      if (dist <= 4.4 && !enemy.isKO) {
        this.applyHit(
          f,
          enemy,
          enemy.position.clone().setY(1.1),
          powerDamage * 0.72,
          7.6,
          'Onda da Armadura de Sombras',
          true,
          '#9333ea',
          'blind',
        );
      }
      this.pushLog(
        f.student.name,
        'Revestiu seu corpo com a Armadura de Sombras (ataque e defesa amplificados)!',
        'power',
      );
      return;
    }

    // =========================================================================
    // BILL — METAMORFOSE ANIMAL (GORILA, PANDA, RINOCERONTE E T-REX)
    // =========================================================================
    if (f.power.id === 'metamorfose_animal') {
      if (tech.name === 'Forma: Gorila') {
        f.beastForm = 'gorilla';
        f.beastFormTimer = 7.5;
        f.beastTransformDelay = 17.0;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 6.0);
        f.clip = 'heavy';
        f.actionLockTimer = 0.5;
        if (f.airHeight === 0) f.airVelY = 4.6;
        f.velocity.copy(dir).multiplyScalar(7.6);
        this.vfx.spawnExplosion(f.position.clone().setY(1.0), '#22c55e', '#9ca3af', 1.3);
        const slamCenter = dist <= 4.4 ? enemy.position.clone() : f.position.clone().addScaledVector(dir, 2.6);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Forma: Gorila',
          position: slamCenter,
          radius: 2.7,
          damagePerTick: powerDamage * 0.42,
          duration: 1.6,
          colorHex: '#22c55e',
          secondaryHex: '#9ca3af',
          effectTag: 'none',
        });
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.44,
          radius: 1.28,
          damage: powerDamage,
          knockback: 9.8,
          limb: 'body',
          techniqueName: 'Forma: Gorila',
          isHeavy: true,
          hasHit: false,
          colorHex: '#22c55e',
        };
        this.cameraShake = 0.34;
        this.pushLog(f.student.name, 'Sofreu metamorfose em GORILA e desferiu um impacto sísmico!', 'power');
        return;
      }

      if (tech.name === 'Forma: Panda') {
        f.beastForm = 'panda';
        f.beastFormTimer = 7.5;
        f.beastTransformDelay = 15.0;
        f.shieldTimer = Math.max(f.shieldTimer, 3.0);
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 7.5);
        const healAmt = Math.round(f.maxHp * 0.14);
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        f.stamina = Math.min(f.maxStamina, f.stamina + 28);
        this.spawnFloatingText(f.position.clone().setY(2.0), `+${healAmt}`, '#34d399', false);
        this.vfx.spawnExplosion(f.position.clone().setY(1.0), '#34d399', '#f8fafc', 1.25);
        f.clip = 'heavy';
        f.actionLockTimer = 0.46;
        f.velocity.copy(dir).multiplyScalar(5.8);
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.4,
          radius: 1.22,
          damage: powerDamage * 0.9,
          knockback: 10.6,
          limb: 'body',
          techniqueName: 'Forma: Panda',
          isHeavy: true,
          hasHit: false,
          colorHex: '#34d399',
        };
        this.pushLog(
          f.student.name,
          'Transformou-se em PANDA, recuperando vigor com guarda impenetrável!',
          'defense',
        );
        return;
      }

      if (tech.name === 'Forma: Rinoceronte') {
        f.beastForm = 'rhino';
        f.beastFormTimer = 7.5;
        f.beastTransformDelay = 19.5;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 7.5);
        f.dodgeInvulnTimer = Math.max(f.dodgeInvulnTimer, 0.38);
        f.clip = 'run';
        f.actionLockTimer = 0.48;
        f.velocity.copy(dir).multiplyScalar(14.5);
        this.vfx.spawnExplosion(f.position.clone().setY(0.95), '#94a3b8', '#f59e0b', 1.35);
        f.meleeHitbox = {
          active: true,
          startTime: 0.05,
          endTime: 0.45,
          radius: 1.4,
          damage: powerDamage * 1.12,
          knockback: 12.2,
          limb: 'body',
          techniqueName: 'Forma: Rinoceronte',
          isHeavy: true,
          hasHit: false,
          colorHex: '#f59e0b',
        };
        this.cameraShake = 0.36;
        this.pushLog(
          f.student.name,
          'Assumiu a forma de RINOCERONTE blindado em uma investida imparável!',
          'power',
        );
        return;
      }

      if (tech.name === 'Forma: T-Rex') {
        f.beastForm = 'trex';
        f.beastFormTimer = 8.5;
        f.beastTransformDelay = 24.5;
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 8.5);
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 8.5);
        f.clip = 'heavy';
        f.actionLockTimer = 0.54;
        f.velocity.copy(dir).multiplyScalar(8.5);
        this.vfx.spawnExplosion(f.position.clone().setY(1.4), '#22c55e', '#f59e0b', 1.85);
        this.vfx.spawnImpactBurst(f.position.clone().setY(2.0), '#fbbf24', true);
        if (dist <= 5.6 && !enemy.isKO && enemy.dodgeInvulnTimer <= 0 && enemy.intangibleTimer <= 0) {
          enemy.stunTimer = Math.max(enemy.stunTimer, 0.65);
        }
        const roarCenter = dist <= 5.2 ? enemy.position.clone() : f.position.clone().addScaledVector(dir, 3.0);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Rugido de T-Rex',
          position: roarCenter,
          radius: 3.4,
          damagePerTick: powerDamage * 0.45,
          duration: 1.9,
          colorHex: '#f59e0b',
          secondaryHex: '#22c55e',
          effectTag: 'slow',
        });
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.48,
          radius: 1.62,
          damage: powerDamage * 1.24,
          knockback: 13.2,
          limb: 'body',
          techniqueName: 'Forma: T-Rex',
          isHeavy: true,
          hasHit: false,
          colorHex: '#f59e0b',
        };
        this.cameraShake = 0.48;
        this.crowdExcitement = 1.0;
        this.pushLog(
          f.student.name,
          'Liberou a metamorfose suprema: T-REX pré-histórico abalou a arena!',
          'power',
        );
        return;
      }
    }

    // =========================================================================
    // PROF. JACK — ILIMITADO E SEIS OLHOS (MUGEN, AZUL, VERMELHO, VAZIO ROXO, DOMÍNIO)
    // =========================================================================
    if (f.power.id === 'ilimitado_seis_olhos') {
      const origin = f.position.clone().setY(f.airHeight + 1.35).addScaledVector(dir, 0.8);
      const targetPos = new THREE.Vector3(effectiveTargetPos.x, effectiveTargetAirY + 1.15, effectiveTargetPos.z);
      const dir3D = targetPos.clone().sub(origin).normalize();

      if (tech.name === 'Mugen: Infinito') {
        f.infinityTimer = 5.6;
        f.shieldTimer = Math.max(f.shieldTimer, 1.4);
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.1), '#38bdf8', '#a855f7', 1.15);
        this.spawnFloatingText(f.position.clone().setY(2.2), 'INFINITO', '#7dd3fc', true);
        this.pushLog(f.student.name, 'Ativou Mugen: Infinito — espaço infinito isola ataques!', 'defense');
        return;
      }

      if (tech.name === 'Lapso: Azul') {
        const bluePos = effectiveTargetPos.clone().setY(0.1);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Lapso: Azul',
          position: bluePos,
          radius: 3.6,
          damagePerTick: powerDamage * 0.56,
          duration: 2.8,
          colorHex: '#2563eb',
          secondaryHex: '#38bdf8',
          effectTag: 'pull',
        });
        this.vfx.spawnExplosion(bluePos.clone().setY(1.1), '#38bdf8', '#1d4ed8', 1.35);
        this.cameraShake = 0.25;
        this.pushLog(f.student.name, 'Lançou Lapso: Azul — vórtice atrativo puxando o adversário!', 'power');
        return;
      }

      if (tech.name === 'Reversão: Vermelho') {
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: 'Reversão: Vermelho',
          origin,
          direction: dir3D,
          speed: 19.5,
          radius: 0.42,
          damage: powerDamage * 1.15,
          knockback: 14.5,
          colorHex: '#ef4444',
          secondaryHex: '#fca5a5',
          maxLife: 1.5,
          effectTag: 'none',
          isHoming: false,
        });
        this.vfx.spawnImpactBurst(origin, '#ef4444', true);
        this.cameraShake = 0.28;
        this.pushLog(f.student.name, 'Disparou Reversão: Vermelho — onda espacial repulsiva!', 'power');
        return;
      }

      if (tech.name === 'Vazio Roxo') {
        this.vfx.spawnExplosion(origin, '#38bdf8', '#ef4444', 1.2);
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: 'Vazio Roxo',
          origin,
          direction: dir3D,
          speed: 16.5,
          radius: 0.85,
          damage: powerDamage * 1.35,
          knockback: 16.5,
          colorHex: '#9333ea',
          secondaryHex: '#e879f9',
          maxLife: 1.8,
          effectTag: 'none',
          isHoming: false,
        });
        this.cameraShake = 0.52;
        this.crowdExcitement = 1.0;
        soundSynth.playPowerCast('area');
        this.pushLog(f.student.name, 'Fundiu Azul e Vermelho: VAZIO ROXO atravessou a arena!', 'power');
        return;
      }

      if (tech.name === 'Vazio Ilimitado') {
        const domainPos = effectiveTargetPos.clone().setY(0.1);
        this.vfx.spawnExplosion(domainPos.clone().setY(1.4), '#f8fafc', '#38bdf8', 2.2);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Vazio Ilimitado',
          position: domainPos,
          radius: 5.0,
          damagePerTick: powerDamage * 0.52,
          duration: 3.4,
          colorHex: '#e0f2fe',
          secondaryHex: '#6366f1',
          effectTag: 'blind',
        });
        if (!activeTargetClone && !enemy.isKO && enemy.intangibleTimer <= 0) {
          const malakorSpatialRes = getMalakorResistanceForType(enemy.malakorState, 'espacial');
          if (malakorSpatialRes < 0.55) {
            enemy.stunTimer = Math.max(enemy.stunTimer, 1.85);
            enemy.blindDebuffTimer = Math.max(enemy.blindDebuffTimer, 3.0);
            this.spawnFloatingText(enemy.position.clone().setY(2.15), 'VAZIO ILIMITADO!', '#e0f2fe', true);
          }
        }
        this.cameraShake = 0.56;
        this.crowdExcitement = 1.0;
        this.pushLog(f.student.name, 'Expandiu Domínio: VAZIO ILIMITADO!', 'power');
        return;
      }
    }

    // =========================================================================
    // LEE — OITO PORTÕES INTERNOS (PROGRESSIVE GATES 1..8 + FULL HP RECOVERY ON GATE OPEN + HP DRAIN)
    // =========================================================================
    if (f.power.id === 'oito_portoes') {
      const gateNames = [
        '',
        '1º Portão: Abertura',
        '2º Portão: Cura',
        '3º Portão: Vida',
        '4º Portão: Dor',
        '5º Portão: Limite',
        '6º Portão: Visão',
        '7º Portão: Choque',
        '8º PORTÃO DA MORTE!',
      ];

      const openGateAndHealFull = (targetGate: number): boolean => {
        const clamped = Math.min(8, Math.max(1, targetGate));
        if (clamped <= f.gateStage) return false;
        f.gateStage = clamped;
        f.hp = f.maxHp;
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 5.5);
        this.spawnFloatingText(f.position.clone().setY(1.85), 'VIDA 100%!', '#4ade80', true);
        return true;
      };

      if (tech.name === 'Abrir Portão Interno') {
        const nextGate = Math.min(8, f.gateStage + 1);
        const openedNewGate = openGateAndHealFull(nextGate);
        const burstColor = nextGate >= 8 ? '#ef4444' : nextGate >= 6 ? '#38bdf8' : '#22c55e';
        const secColor = nextGate >= 8 ? '#f97316' : nextGate >= 6 ? '#e0f2fe' : '#86efac';
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), burstColor, secColor, 1.05 + nextGate * 0.12);
        this.spawnFloatingText(f.position.clone().setY(2.35), `${nextGate}º PORTÃO!`, burstColor, true);
        this.cameraShake = 0.22 + nextGate * 0.04;
        this.pushLog(
          f.student.name,
          openedNewGate
            ? `Liberou o ${gateNames[nextGate]} e recuperou TODA a vida (${Math.round(f.maxHp)} HP)!`
            : `Manteve o ${gateNames[nextGate]} em poder máximo!`,
          'power',
        );
        return;
      }

      if (tech.name === 'Lótus Primária') {
        const opened = openGateAndHealFull(1);
        f.clip = 'kick';
        f.actionLockTimer = 0.38;
        f.velocity.copy(dir).multiplyScalar(14.5 + f.gateStage * 1.1);
        f.airVelY = 4.2;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.0), f.gateStage >= 6 ? '#38bdf8' : '#22c55e', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.34,
          radius: 1.05,
          damage: powerDamage * (1 + f.gateStage * 0.14),
          knockback: 9.5 + f.gateStage * 0.7,
          limb: 'rightFoot',
          techniqueName: 'Lótus Primária',
          isHeavy: true,
          hasHit: false,
          colorHex: f.gateStage >= 8 ? '#ef4444' : f.gateStage >= 6 ? '#38bdf8' : '#22c55e',
        };
        this.pushLog(
          f.student.name,
          opened
            ? `Abriu o 1º Portão (Vida 100%) e disparou Lótus Primária!`
            : `Disparou Lótus Primária (${f.gateStage}º Portão)!`,
          'power',
        );
        return;
      }

      if (tech.name === 'Tigre Diurno') {
        const opened = openGateAndHealFull(7);
        const origin = f.position.clone().setY(1.25).addScaledVector(dir, 0.8);
        const targetPos = new THREE.Vector3(effectiveTargetPos.x, effectiveTargetAirY + 1.1, effectiveTargetPos.z);
        const dir3D = targetPos.clone().sub(origin).normalize();
        this.vfx.spawnExplosion(origin, '#38bdf8', '#f8fafc', 1.5);
        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: 'Tigre Diurno',
          origin,
          direction: dir3D,
          speed: 19.0,
          radius: 0.72,
          damage: powerDamage * 1.25,
          knockback: 14.0,
          colorHex: '#38bdf8',
          secondaryHex: '#f8fafc',
          maxLife: 1.5,
          effectTag: 'none',
          isHoming: false,
        });
        this.cameraShake = 0.42;
        this.pushLog(
          f.student.name,
          opened
            ? 'Abriu o 7º Portão: Choque (Vida 100%) e disparou TIGRE DIURNO (Hirudora)!'
            : '7º Portão: Choque! Disparou TIGRE DIURNO (Hirudora)!',
          'power',
        );
        return;
      }

      if (tech.name === 'Gai Noturno') {
        const opened = openGateAndHealFull(8);
        if (!opened) {
          f.hp = Math.max(1, f.hp - Math.round(f.maxHp * 0.08));
        }
        f.clip = 'kick';
        f.actionLockTimer = 0.44;
        f.velocity.copy(dir).multiplyScalar(21.5);
        f.airVelY = 4.6;
        this.vfx.spawnExplosion(f.position.clone().setY(1.2), '#ef4444', '#f97316', 1.9);
        this.spawnFloatingText(f.position.clone().setY(2.35), '8º PORTÃO: GAI NOTURNO!', '#ef4444', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.05,
          endTime: 0.4,
          radius: 1.45,
          damage: powerDamage * 1.55,
          knockback: 17.5,
          limb: 'body',
          techniqueName: 'Gai Noturno',
          isHeavy: true,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.cameraShake = 0.58;
        this.crowdExcitement = 1.0;
        this.pushLog(
          f.student.name,
          opened
            ? 'Abriu o 8º PORTÃO DA MORTE (Vida 100%)! Investida carmesim do GAI NOTURNO!'
            : '8º PORTÃO DA MORTE! Investida carmesim do GAI NOTURNO!',
          'power',
        );
        return;
      }
    }

    // =========================================================================
    // MALAKOR — ADAPTAÇÃO EVOLUTIVA (6 HABILIDADES HUMANAS + 6 TRANSFORMADAS)
    // Regra absoluta: NENHUMA habilidade dispara transformação prematura!
    // =========================================================================
    if (f.power.id === 'mahoraga_adaptacao' && f.malakorState) {
      const m = f.malakorState;
      const adaptScale = 1 + (m.generalAdaptation / 100) * 0.42;
      const strMult = getMalakorStrengthMultiplier(m);

      // ---------------- HUMAN FORM SKILLS (6) ----------------
      if (tech.name === 'Punho Evolutivo') {
        setMalakorExpression(m, 'serio', 1.1);
        f.clip = 'heavy';
        f.actionLockTimer = 0.44;
        f.velocity.copy(dir).multiplyScalar(10.4);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.25).addScaledVector(dir, 0.7), '#dc2626', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.36,
          radius: 1.15,
          damage: powerDamage * adaptScale * Math.min(1.4, strMult),
          knockback: 10.2,
          limb: 'rightHand',
          techniqueName: 'Punho Evolutivo',
          isHeavy: true,
          hasHit: false,
          colorHex: '#dc2626',
        };
        this.cameraShake = 0.28;
        this.pushLog(
          f.student.name,
          `Desferiu Punho Evolutivo (${Math.round(m.generalAdaptation)}% adaptação)!`,
          'power',
        );
        return;
      }

      if (tech.name === 'Lâminas de Energia') {
        setMalakorExpression(m, 'sorriso_arrogante', 1.2);
        m.energyBladesTimer = 1.65;
        f.clip = 'cast';
        f.actionLockTimer = 0.42;
        const originBase = f.position.clone().setY(1.32).addScaledVector(dir, 0.72);
        const sideRight = new THREE.Vector3(-dir.z, 0, dir.x);
        const spreads = [-0.14, 0, 0.14];
        for (let bi = 0; bi < spreads.length; bi++) {
          const sp = spreads[bi];
          const targetP = new THREE.Vector3(
            effectiveTargetPos.x + sideRight.x * sp * 5.2,
            effectiveTargetAirY + 1.1,
            effectiveTargetPos.z + sideRight.z * sp * 5.2,
          );
          const dir3D = targetP.clone().sub(originBase).normalize();
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: 'Lâminas de Energia',
            origin: originBase.clone().addScaledVector(sideRight, sp * 1.4),
            direction: dir3D,
            speed: 17.4,
            radius: 0.34,
            damage: powerDamage * 0.46 * adaptScale,
            knockback: 4.8,
            colorHex: bi === 1 ? '#dc2626' : '#9333ea',
            secondaryHex: '#f87171',
            maxLife: 1.35,
            effectTag: 'none',
            shape: 'spear',
            spearLength: 1.55,
          });
        }
        soundSynth.playPowerCast('projectile');
        this.pushLog(f.student.name, 'Lançou rajada cortante de Lâminas de Energia!', 'power');
        return;
      }

      if (tech.name === 'Absorção e Conversão') {
        setMalakorExpression(m, 'concentrado', 2.2);
        m.absorptionWindowTimer = 2.4;
        m.absorptionSupreme = false;
        f.clip = 'block';
        f.actionLockTimer = 0.32;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.15), '#9333ea', true);
        soundSynth.playPowerCast('buff');
        this.pushLog(f.student.name, 'Ativou postura de Absorção e Conversão!', 'defense');
        return;
      }

      if (tech.name === 'Evolução Corporal') {
        setMalakorExpression(m, 'confiante', 2.0);
        m.bodyEvolutionTimer = 7.5;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 5.5);
        f.clip = 'charge';
        f.actionLockTimer = 0.34;
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#dc2626', '#7e22ce', 1.15);
        soundSynth.playPowerCast('buff');
        this.pushLog(f.student.name, 'Intensificou sua biologia com Evolução Corporal!', 'power');
        return;
      }

      if (tech.name === 'Contra-Ataque Adaptativo') {
        setMalakorExpression(m, 'sorriso_sombrio', 1.8);
        m.counterWindowTimer = 1.6;
        f.clip = 'block';
        f.actionLockTimer = 0.28;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.2), '#dc2626', false);
        // If already in close range, also follow up immediately with an adaptive punishing strike!
        if (dist <= 3.1) {
          const repeatMult = 1 + Math.min(0.6, (m.consecutiveSameTypeHits - 1) * 0.16);
          f.clip = 'heavy';
          f.velocity.copy(dir).multiplyScalar(7.6);
          f.meleeHitbox = {
            active: true,
            startTime: 0.08,
            endTime: 0.34,
            radius: 1.25,
            damage: powerDamage * 1.12 * repeatMult,
            knockback: 11.4,
            limb: 'rightHand',
            techniqueName: 'Contra-Ataque Adaptativo',
            isHeavy: true,
            hasHit: false,
            colorHex: '#dc2626',
          };
        }
        this.pushLog(f.student.name, 'Assumiu leitura imediata: Contra-Ataque Adaptativo!', 'defense');
        return;
      }

      if (tech.name === 'Domínio Adaptativo') {
        setMalakorExpression(m, 'sorriso_arrogante', 2.4);
        m.domainTimer = 7.5;
        m.domainCenterX = f.position.x;
        m.domainCenterZ = f.position.z;
        m.domainRadius = 4.6;
        f.clip = 'cast';
        f.actionLockTimer = 0.42;
        this.vfx.spawnExplosion(f.position.clone().setY(0.4), '#9333ea', '#dc2626', 1.65);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Domínio Adaptativo',
          position: f.position.clone().setY(0.1),
          radius: 4.5,
          damagePerTick: powerDamage * 0.34,
          duration: 3.4,
          colorHex: '#7e22ce',
          secondaryHex: '#dc2626',
          effectTag: 'slow',
        });
        this.cameraShake = 0.32;
        soundSynth.playPowerCast('area');
        this.pushLog(f.student.name, 'Expandiu o Domínio Adaptativo sob o campo de batalha!', 'power');
        return;
      }

      // ---------------- TRANSFORMED FORM SKILLS (6) ----------------
      if (tech.name === 'Massacre dos Quatro Punhos') {
        setMalakorExpression(m, 'furia', 1.4);
        m.fourArmComboStep = (m.fourArmComboStep + 1) % 4;
        f.clip = 'heavy';
        f.actionLockTimer = 0.48;
        f.velocity.copy(dir).multiplyScalar(11.8);
        this.vfx.spawnExplosion(f.position.clone().setY(1.8).addScaledVector(dir, 1.0), '#dc2626', '#991b1b', 1.45);
        f.meleeHitbox = {
          active: true,
          startTime: 0.07,
          endTime: 0.42,
          radius: 1.75,
          damage: powerDamage * 1.24 * adaptScale,
          knockback: 14.5,
          limb: 'body',
          techniqueName: 'Massacre dos Quatro Punhos',
          isHeavy: true,
          hasHit: false,
          colorHex: '#dc2626',
        };
        this.cameraShake = 0.44;
        this.pushLog(f.student.name, 'Desencadeou o Massacre dos Quatro Punhos!', 'power');
        return;
      }

      if (tech.name === 'Execução Óssea') {
        setMalakorExpression(m, 'sorriso_sombrio', 1.6);
        m.boneBladeChargeTimer = 1.85;
        f.clip = 'heavy';
        f.actionLockTimer = 0.46;
        f.velocity.copy(dir).multiplyScalar(15.2);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.8).addScaledVector(dir, 1.15), '#f8fafc', true);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.9).addScaledVector(dir, 1.35), '#dc2626', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.4,
          radius: 1.85,
          damage: powerDamage * 1.32 * adaptScale,
          knockback: 15.2,
          limb: 'body',
          techniqueName: 'Execução Óssea',
          isHeavy: true,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.cameraShake = 0.48;
        this.pushLog(f.student.name, 'Avançou com Execução Óssea pelas 4 lâminas dos cotovelos!', 'power');
        return;
      }

      if (tech.name === 'Absorção Suprema') {
        setMalakorExpression(m, 'confiante', 2.2);
        m.absorptionWindowTimer = 2.8;
        m.absorptionSupreme = true;
        f.clip = 'block';
        f.actionLockTimer = 0.34;
        this.vfx.spawnExplosion(f.position.clone().setY(1.7), '#dc2626', '#7e22ce', 1.45);
        soundSynth.playPowerCast('buff');
        this.pushLog(f.student.name, 'Ativou Absorção Suprema! Energia carmesim em guarda!', 'defense');
        return;
      }

      if (tech.name === 'Regeneração Extrema') {
        // STRICT RULE: Healing NEVER restores the lost 1st life bar (capped at maxHp * 0.5)!
        const healCap = getMalakorMaxHealableHp(m, f.maxHp);
        const remainingRoom = Math.max(0, healCap - f.hp);
        const desiredHeal = f.maxHp * MALAKOR_CONFIG.regenCapPerCastPct;
        const actualHeal = Math.min(remainingRoom, desiredHeal);
        if (actualHeal > 1) {
          f.hp = Math.min(healCap, f.hp + actualHeal);
          m.totalHealingUsedTransformed += actualHeal;
        }
        m.regenGlowTimer = 2.6;
        setMalakorExpression(m, 'determinacao', 2.0);
        f.clip = 'charge';
        f.actionLockTimer = 0.42;
        this.vfx.spawnExplosion(f.position.clone().setY(1.8), '#dc2626', '#f87171', 1.35);
        soundSynth.playPowerCast('buff');
        this.pushLog(
          f.student.name,
          actualHeal > 1
            ? `Regeneração Extrema restaurou +${Math.round(actualHeal)} HP na segunda barra!`
            : 'Regeneração Extrema estabilizou os tecidos no limite da segunda barra!',
          'power',
        );
        return;
      }

      if (tech.name === 'Predador Adaptativo') {
        setMalakorExpression(m, 'sorriso_sombrio', 2.0);
        m.predatorTimer = 5.5;
        m.counterWindowTimer = 1.9;
        f.clip = 'heavy';
        f.actionLockTimer = 0.42;
        f.velocity.copy(dir).multiplyScalar(14.6);
        const repeatBoost = 1 + Math.min(0.65, (m.consecutiveSameTypeHits - 1) * 0.18);
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.38,
          radius: 1.72,
          damage: powerDamage * 1.28 * repeatBoost,
          knockback: 13.8,
          limb: 'body',
          techniqueName: 'Predador Adaptativo',
          isHeavy: true,
          hasHit: false,
          colorHex: '#dc2626',
        };
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.8), '#dc2626', true);
        this.cameraShake = 0.38;
        this.pushLog(f.student.name, 'Avanço brutal de Predador Adaptativo!', 'power');
        return;
      }

      if (tech.name === 'Cataclismo Carmesim') {
        setMalakorExpression(m, 'furia', 2.4);
        f.clip = 'cast';
        f.actionLockTimer = 0.56;
        const blastCenter =
          dist <= 6.2
            ? effectiveTargetPos.clone()
            : f.position.clone().addScaledVector(dir, 4.0);
        this.clampToArena(blastCenter);
        this.vfx.spawnExplosion(blastCenter.clone().setY(1.4), '#dc2626', '#7e22ce', 2.4);
        this.vfx.spawnExplosion(blastCenter.clone().setY(0.5), '#ef4444', '#18181b', 2.0);
        this.arena.spawnImpactDecal?.(blastCenter.x, blastCenter.z, 3.2, 'crater');
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Cataclismo Carmesim',
          position: blastCenter.clone().setY(0.1),
          radius: 4.9,
          damagePerTick: powerDamage * 0.72 * adaptScale,
          duration: 2.6,
          colorHex: '#dc2626',
          secondaryHex: '#7e22ce',
          effectTag: 'none',
        });
        this.cameraShake = 0.62;
        this.crowdExcitement = 1.0;
        soundSynth.playPowerCast('area');
        this.pushLog(f.student.name, 'Detonou CATACLISMO CARMESIM nos limites da arena!', 'power');
        return;
      }
    }

    // =========================================================================
    // BRUTUS — HIPERTROFIA COLOSSAL (CRESCE MÚSCULOS E TAMANHO 3D, +FORÇA/RES, -VELOCIDADE)
    // =========================================================================
    if (f.power.id === 'hipertrofia_colossal') {
      if (tech.name === 'Expansão Muscular') {
        const nextStage = Math.min(4, f.muscleStage + 1);
        f.muscleStage = nextStage;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 6.0);
        const bonusHeal = Math.round(f.maxHp * 0.06);
        f.hp = Math.min(f.maxHp, f.hp + bonusHeal);
        this.vfx.spawnExplosion(
          f.position.clone().setY(1.0 + nextStage * 0.2),
          nextStage >= 3 ? '#dc2626' : '#f97316',
          '#fbbf24',
          1.1 + nextStage * 0.22,
        );
        this.spawnFloatingText(
          f.position.clone().setY(2.2 + nextStage * 0.25),
          `MÚSCULOS Nv.${nextStage}!`,
          '#fb923c',
          true,
        );
        this.cameraShake = 0.26 + nextStage * 0.06;
        this.pushLog(
          f.student.name,
          `Expandiu os músculos para Estágio ${nextStage}/4! (+Força e +Resistência, porém mais lento!)`,
          'power',
        );
        return;
      }

      if (tech.name === 'Esmagamento Titânico') {
        f.clip = 'heavy';
        f.actionLockTimer = 0.56 + f.muscleStage * 0.05;
        f.velocity.copy(dir).multiplyScalar(Math.max(4.5, 7.6 - f.muscleStage * 0.65));
        f.meleeHitbox = {
          active: true,
          startTime: 0.14,
          endTime: 0.48,
          radius: 1.05 + f.muscleStage * 0.22,
          damage: powerDamage * (1.05 + f.muscleStage * 0.24),
          knockback: 10.5 + f.muscleStage * 2.4,
          limb: 'body',
          techniqueName: 'Esmagamento Titânico',
          isHeavy: true,
          hasHit: false,
          colorHex: '#f97316',
        };
        this.cameraShake = 0.32 + f.muscleStage * 0.05;
        this.pushLog(f.student.name, `Desferiu Esmagamento Titânico (Massa Estágio ${f.muscleStage})!`, 'power');
        return;
      }

      if (tech.name === 'Muralha de Músculos') {
        f.shieldTimer = 3.2;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 5.0);
        f.counterWindowTimer = 1.4;
        this.vfx.spawnExplosion(f.position.clone().setY(1.2), '#f97316', '#9a3412', 1.15);
        this.pushLog(f.student.name, 'Tensionou sua Muralha de Músculos para absorver impactos!', 'defense');
        return;
      }

      if (tech.name === 'Impacto Colossal') {
        const slamPos = dist <= 5.2 ? effectiveTargetPos.clone() : f.position.clone().addScaledVector(dir, 2.8);
        f.airVelY = 4.5;
        this.vfx.spawnExplosion(slamPos.clone().setY(0.9), '#f97316', '#dc2626', 1.6 + f.muscleStage * 0.22);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Impacto Colossal',
          position: slamPos,
          radius: 3.2 + f.muscleStage * 0.45,
          damagePerTick: powerDamage * (0.52 + f.muscleStage * 0.14),
          duration: 2.0,
          colorHex: '#f97316',
          secondaryHex: '#b91c1c',
          effectTag: 'slow',
        });
        this.cameraShake = 0.5 + f.muscleStage * 0.06;
        this.pushLog(f.student.name, 'Abalou o chão com um IMPACTO COLOSSAL!', 'power');
        return;
      }
    }

    // =========================================================================
    // ALICE MOURA — ILUSIONISMO EXPANDIDO (8 PODERES TEATRAIS E PRISMÁTICOS)
    // =========================================================================
    if (f.power.id === 'ilusionismo') {
      if (tech.name === 'Cartas Prismáticas') {
        const origin = f.position.clone().setY(1.28).addScaledVector(dir, 0.72);
        const targetPos = new THREE.Vector3(effectiveTargetPos.x, effectiveTargetAirY + 1.1, effectiveTargetPos.z);
        const baseDir = targetPos.clone().sub(origin).normalize();
        const angles = [-0.22, 0, 0.22];
        for (const a of angles) {
          const cardDir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).normalize();
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: 'Cartas Prismáticas',
            origin: origin.clone(),
            direction: cardDir,
            speed: 17.8,
            radius: 0.34,
            damage: powerDamage * 0.52,
            knockback: 4.2,
            colorHex: '#f472b6',
            secondaryHex: '#a855f7',
            maxLife: 1.5,
            effectTag: 'blind',
            shape: 'shard',
          });
        }
        this.vfx.spawnImpactBurst(origin, '#f472b6', false);
        this.pushLog(f.student.name, 'Disparou um leque de Cartas Prismáticas luminosas!', 'power');
        return;
      }

      if (tech.name === 'Espelho Fantasma') {
        f.shieldTimer = 2.9;
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 3.2);
        f.counterWindowTimer = 1.45;
        this.spawnPowerDecoys(f, enemy, tech, dir);
        this.vfx.spawnExplosion(f.position.clone().setY(1.2), '#f472b6', '#c084fc', 1.0);
        this.pushLog(f.student.name, 'Ergueu Espelho Fantasma e projetou uma miragem de contra-ataque!', 'defense');
        return;
      }

      if (tech.name === 'Troupe de Miragens') {
        this.spawnPowerDecoys(f, enemy, tech, dir);
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#f472b6', '#a855f7', 1.25);
        this.pushLog(f.student.name, 'Conjurou a Troupe de Miragens para cercar a arena!', 'power');
        return;
      }

      if (tech.name === 'Teatro de Marionetes') {
        const stagePos = dist <= 7.5 ? effectiveTargetPos.clone() : f.position.clone().addScaledVector(dir, 4.5);
        this.vfx.spawnExplosion(stagePos.clone().setY(1.1), '#ec4899', '#a855f7', 1.55);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Teatro de Marionetes',
          position: stagePos,
          radius: 3.6,
          damagePerTick: powerDamage * 0.48,
          duration: 2.8,
          colorHex: '#f472b6',
          secondaryHex: '#9333ea',
          effectTag: 'slow',
        });
        this.cameraShake = 0.28;
        this.pushLog(f.student.name, 'Abriu o Teatro de Marionetes prendendo a percepção inimiga!', 'power');
        return;
      }

      if (tech.name === 'Caleidoscópio Mental') {
        const center = dist <= 8.5 ? effectiveTargetPos.clone() : f.position.clone().addScaledVector(dir, 4.8);
        this.vfx.spawnExplosion(center.clone().setY(1.3), '#f472b6', '#6366f1', 1.85);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Caleidoscópio Mental',
          position: center,
          radius: 4.3,
          damagePerTick: powerDamage * 0.56,
          duration: 3.2,
          colorHex: '#f472b6',
          secondaryHex: '#a855f7',
          effectTag: 'blind',
        });
        this.spawnPowerDecoys(f, enemy, tech, dir);
        this.cameraShake = 0.36;
        this.pushLog(f.student.name, 'Desencadeou CALEIDOSCÓPIO MENTAL saturando todos os sentidos!', 'power');
        return;
      }
    }

    // =========================================================================
    // LUCIO JONATHAM — FRENESI DAS PRESAS (GOLPES HIPER RÁPIDOS + DENTES AFIADOS)
    // =========================================================================
    if (f.power.id === 'frenesi_presas') {
      const frenzyMult = f.frenzyTimer > 0 ? 1.24 : 1.0;

      if (tech.name === 'Rajada Maníaca') {
        f.clip = 'punch';
        f.actionLockTimer = f.frenzyTimer > 0 ? 0.22 : 0.28;
        f.velocity.copy(dir).multiplyScalar(14.0);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.15).addScaledVector(dir, 0.7), '#ef4444', false);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.25).addScaledVector(dir, 1.0), '#facc15', false);
        f.meleeHitbox = {
          active: true,
          startTime: 0.03,
          endTime: 0.24,
          radius: 0.92,
          damage: powerDamage * 1.08 * frenzyMult,
          knockback: 5.5,
          limb: 'rightHand',
          techniqueName: 'Rajada Maníaca',
          isHeavy: false,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.pushLog(f.student.name, 'Disparou uma Rajada Maníaca em velocidade insana!', 'power');
        return;
      }

      if (tech.name === 'Mordida Serra-Aço') {
        f.clip = 'heavy';
        f.actionLockTimer = f.frenzyTimer > 0 ? 0.28 : 0.36;
        f.velocity.copy(dir).multiplyScalar(16.5);
        f.airVelY = 3.4;
        const vigorHeal = Math.round(f.maxHp * 0.055);
        f.hp = Math.min(f.maxHp, f.hp + vigorHeal);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.3).addScaledVector(dir, 0.8), '#ffffff', true);
        this.spawnFloatingText(f.position.clone().setY(2.15), 'MORDIDA SERRA-AÇO!', '#facc15', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.05,
          endTime: 0.31,
          radius: 1.02,
          damage: powerDamage * 1.24 * frenzyMult,
          knockback: 9.2,
          limb: 'body',
          techniqueName: 'Mordida Serra-Aço',
          isHeavy: true,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.cameraShake = 0.28;
        this.pushLog(f.student.name, 'Saltou com os dentes hiper afiados: MORDIDA SERRA-AÇO!', 'power');
        return;
      }

      if (tech.name === 'Zigue-Zague Alucinado') {
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), '#facc15', false);
        const sideSign = Math.random() > 0.5 ? 1 : -1;
        const flank = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(1.4 * sideSign);
        const blinkPos = effectiveTargetPos.clone().add(flank).addScaledVector(dir, 0.6);
        this.clampToArena(blinkPos);
        f.position.copy(blinkPos);
        f.facingYaw = Math.atan2(effectiveTargetPos.x - f.position.x, effectiveTargetPos.z - f.position.z);
        f.dodgeInvulnTimer = 0.3;
        f.clip = 'kick';
        f.actionLockTimer = 0.25;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), '#ef4444', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.03,
          endTime: 0.24,
          radius: 0.96,
          damage: powerDamage * 1.12 * frenzyMult,
          knockback: 7.4,
          limb: 'rightFoot',
          techniqueName: 'Zigue-Zague Alucinado',
          isHeavy: false,
          hasHit: false,
          colorHex: '#facc15',
        };
        this.pushLog(f.student.name, 'Riu e cortou a arena num Zigue-Zague Alucinado!', 'power');
        return;
      }

      if (tech.name === 'Frenesi Sanguíneo') {
        f.frenzyTimer = 6.8;
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 6.8);
        this.vfx.spawnExplosion(f.position.clone().setY(1.15), '#ef4444', '#facc15', 1.35);
        this.spawnFloatingText(f.position.clone().setY(2.25), 'FRENESI MANÍACO!', '#ef4444', true);
        this.cameraShake = 0.26;
        this.pushLog(f.student.name, 'Perdeu o controle em FRENESI SANGUÍNEO (+Velocidade e golpes relâmpago)!', 'power');
        return;
      }

      if (tech.name === 'Tempestade de Presas') {
        f.frenzyTimer = Math.max(f.frenzyTimer, 4.2);
        const center = dist <= 4.6 ? effectiveTargetPos.clone() : f.position.clone().addScaledVector(dir, 2.4);
        f.velocity.copy(dir).multiplyScalar(14.5);
        this.vfx.spawnExplosion(center.clone().setY(1.1), '#ef4444', '#facc15', 1.65);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Tempestade de Presas',
          position: center,
          radius: 3.4,
          damagePerTick: powerDamage * 0.58 * frenzyMult,
          duration: 2.2,
          colorHex: '#ef4444',
          secondaryHex: '#facc15',
          effectTag: 'none',
        });
        this.cameraShake = 0.42;
        this.pushLog(f.student.name, 'Desencadeou TEMPESTADE DE PRESAS dilacerando tudo ao redor!', 'power');
        return;
      }
    }

    // =========================================================================
    // MORKAI — INVOCAÇÃO DE KAIJU (6 FORMAS EVOLUTIVAS + MEGA EVOLUÇÃO Nv.80)
    // =========================================================================
    if (f.power.id === 'vinculo_kaiju') {
      const form = getKaijuForm(f.student.level || 1);
      const stage = form.stage;
      const canMega = canKaijuMegaEvolve(f.student.level || 1);
      const mastery = getMegaMasteryFactor(f.student.level || 1);

      const ensureKaiju = (): SummonedClone => {
        const existing = this.vfx.clones.find(
          (c) => c.ownerSide === f.side && Boolean(c.kaijuRig) && c.hp > 0 && c.life > 0,
        );
        if (existing) {
          existing.life = Math.max(existing.life, 20.0);
          return existing;
        }
        const sideSign = Math.random() > 0.5 ? 1 : -1;
        const flank = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(1.55 * sideSign);
        const spawnPos = f.position.clone().add(flank).addScaledVector(dir, 1.45);
        this.clampToArena(spawnPos);
        const kaijuHp = Math.round(form.baseHp + f.student.attributes.dominioPoder * 1.25);
        const kaiju = this.vfx.spawnKaijuSummon({
          ownerSide: f.side,
          pos: spawnPos,
          stage,
          maxHp: kaijuHp,
          duration: 32.0,
          label: form.name,
          masteryFactor: mastery,
        });
        kaiju.facingYaw = Math.atan2(effectiveTargetPos.x - spawnPos.x, effectiveTargetPos.z - spawnPos.z);
        this.vfx.spawnExplosion(
          spawnPos.clone().setY(Math.max(0.35, form.height * 0.45)),
          KAIJU_PALETTE.electricity,
          KAIJU_PALETTE.orangeEnergy,
          0.95 + stage * 0.16,
        );
        soundSynth.playPowerCast('clone');
        if (!enemy.isKO) {
          enemy.focusedCloneId = kaiju.id;
          enemy.cloneTargetTimer = 3.8;
        }
        return kaiju;
      };

      // 1) Invocar Kaiju
      if (tech.name === 'Invocar Kaiju') {
        f.clip = 'summon_kaiju';
        f.clipTime = 0;
        f.actionLockTimer = 0.65;
        const kaiju = ensureKaiju();
        this.vfx.setKaijuClip(kaiju, 'summon', 0.62);
        const callout =
          stage === 0
            ? 'KAIJU INVOCADO (0,30m)!'
            : stage === 5
            ? '5ª EVOLUÇÃO: KAIJU (3,40m · 2×)!'
            : `${form.name.toUpperCase()} (${form.height.toFixed(2).replace('.', ',')}m)!`;
        this.spawnFloatingText(
          kaiju.position.clone().setY(Math.max(1.2, form.height + 0.4)),
          callout,
          KAIJU_PALETTE.electricity,
          true,
        );
        this.cameraShake = 0.2 + stage * 0.055;
        this.pushLog(
          f.student.name,
          `Invocou seu Kaiju — ${form.name} (${form.height.toFixed(2).replace('.', ',')}m) carregado de eletricidade roxa!`,
          'power',
        );
        return;
      }

      // 2) Ativar Mega Evolução (Nv.80+, 1x por combate, sequência 10 passos em tempo real, 30s + maestria)
      if (tech.name === 'Ativar Mega Evolução' && canMega && !f.kaijuMegaUsed) {
        f.kaijuMegaUsed = true;
        f.clip = 'mega_command';
        f.clipTime = 0;
        f.actionLockTimer = 1.1;
        const kaiju = ensureKaiju();
        const megaDurationSec = MEGA_FORM.duration / 1000 + mastery * 8.0; // 30s at Lv.80 -> 38s at Lv.100
        kaiju.kaijuMegaSequenceTimer = 0;
        kaiju.kaijuMegaShockDone = false;
        kaiju.kaijuMegaTimer = megaDurationSec;
        kaiju.life = Math.max(kaiju.life, megaDurationSec + MEGA_SEQUENCE_DURATION + 8.0);
        kaiju.label = 'Mega Kaiju (4,50m)';
        // +75% resistance reflected in HP reserve + damage reduction
        const megaBonusHp = Math.round(kaiju.maxHp * 0.75);
        kaiju.maxHp += megaBonusHp;
        kaiju.hp = Math.min(kaiju.maxHp, kaiju.hp + megaBonusHp);
        this.vfx.setKaijuClip(kaiju, 'mega_evolve', MEGA_SEQUENCE_DURATION);

        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Onda de Mega Evolução',
          position: kaiju.position.clone(),
          radius: 5.4,
          damagePerTick: powerDamage * 0.65,
          duration: 3.2,
          colorHex: KAIJU_PALETTE.electricity,
          secondaryHex: KAIJU_PALETTE.orangeEnergy,
          effectTag: 'shock',
        });
        this.spawnFloatingText(kaiju.position.clone().setY(4.6), 'MEGA EVOLUÇÃO! (4,50m)', KAIJU_PALETTE.electricity, true);
        this.cinematicBanner = 'MEGA EVOLUÇÃO KAIJU!';
        this.cinematicZoomTimer = 1.15;
        this.cinematicTarget.copy(kaiju.position).setY(2.2);
        this.cameraShake = 0.68;
        this.crowdExcitement = 1.0;
        soundSynth.playHit(true);
        this.pushLog(
          f.student.name,
          `Comandou a MEGA EVOLUÇÃO (4,50m)! Fissuras laranja pulsam, raios roxos atingem a arena e o Kaiju atinge força +100%, resistência +75% e velocidade +30%!`,
          'power',
        );
        return;
      }

      // All stage & Mega active techniques command the Kaiju directly!
      f.clip = 'command_attack';
      f.clipTime = 0;
      f.actionLockTimer = 0.45;
      const kaiju = ensureKaiju();
      const isMega = Boolean(kaiju.kaijuMega);
      const isExhausted = (kaiju.kaijuExhaustionTimer || 0) > 0;
      const atkMult = isMega ? MEGA_FORM.attackMultiplier : isExhausted ? 0.75 : 1.0;
      const kHeight = isMega ? MEGA_FORM.height : form.height;
      const mouthY = Math.max(0.28, kHeight * 0.78);

      // 3) Defensive / Buff / Absorption abilities
      if (tech.name === 'Barreira Elétrica') {
        this.vfx.setKaijuClip(kaiju, 'block', 0.85);
        f.shieldTimer = Math.max(f.shieldTimer, 3.8);
        kaiju.hp = Math.min(kaiju.maxHp, kaiju.hp + Math.round(kaiju.maxHp * 0.12));
        this.vfx.spawnImpactBurst(kaiju.position.clone().setY(kHeight * 0.5), KAIJU_PALETTE.electricity, true);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), KAIJU_PALETTE.purpleCrystal, false);
        this.spawnFloatingText(kaiju.position.clone().setY(kHeight + 0.35), 'BARREIRA ELÉTRICA!', KAIJU_PALETTE.electricity, false);
        this.pushLog(f.student.name, `${kaiju.label} ergueu uma Barreira Elétrica protegendo ambos!`, 'power');
        return;
      }

      if (tech.name === 'Absorção de Eletricidade') {
        this.vfx.setKaijuClip(kaiju, 'roar', 0.78);
        const healAmt = Math.round(f.maxHp * 0.14);
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        f.energy = Math.min(f.maxEnergy, f.energy + 34);
        kaiju.hp = Math.min(kaiju.maxHp, kaiju.hp + Math.round(kaiju.maxHp * 0.24));
        this.vfx.spawnExplosion(kaiju.position.clone().setY(kHeight * 0.55), KAIJU_PALETTE.orangeEnergy, KAIJU_PALETTE.electricity, 1.35);
        this.spawnFloatingText(f.position.clone().setY(1.9), `+${healAmt} HP · ENERGIA`, KAIJU_PALETTE.luminousCore, true);
        this.pushLog(f.student.name, `${kaiju.label} absorveu eletricidade ambiental para regenerar energia e vitalidade!`, 'power');
        return;
      }

      if (tech.name === 'Sobrecarga') {
        this.vfx.setKaijuClip(kaiju, 'roar', 0.72);
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 5.5);
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 5.0);
        kaiju.hp = Math.min(kaiju.maxHp, kaiju.hp + Math.round(kaiju.maxHp * 0.15));
        this.vfx.spawnExplosion(kaiju.position.clone().setY(kHeight * 0.52), KAIJU_PALETTE.orangeEnergy, KAIJU_PALETTE.electricity, 2.0);
        this.spawnFloatingText(kaiju.position.clone().setY(kHeight + 0.3), 'SOBRECARGA VOLTAICA!', KAIJU_PALETTE.orangeEnergy, true);
        this.cameraShake = 0.45;
        this.pushLog(f.student.name, `${kaiju.label} ativou SOBRECARGA — fissuras laranja no limite máximo!`, 'power');
        return;
      }

      // 4) Close-range melee, bite, claw, punch, tail & dash abilities
      const meleeClipMap: Record<string, KaijuAnimClip> = {
        'Mordida Elétrica': 'bite',
        'Arranhão Eletrificado': 'claw',
        'Garras Elétricas': 'claw',
        'Investida Rápida': 'run',
        'Chicote de Cauda': 'tail',
        'Impulso Elétrico': 'jump',
        'Punho Elétrico': 'punch',
        'Golpe do Trovão': 'punch',
        'Punho do Trovão': 'punch',
      };
      const meleeClip = meleeClipMap[tech.name];
      if (meleeClip) {
        const kDir = effectiveTargetPos.clone().sub(kaiju.position).setY(0);
        const kDist = kDir.length();
        if (kDist > 0.1) kDir.normalize();
        else kDir.copy(dir);
        kaiju.facingYaw = Math.atan2(kDir.x, kDir.z);
        const isDashMove = tech.kind === 'dash';
        const maxLunge = isDashMove ? 6.2 : 4.2;
        const lungeStep = Math.min(Math.max(0, kDist - (kaiju.radius + 0.75)), maxLunge);
        kaiju.position.addScaledVector(kDir, lungeStep);
        this.clampToArena(kaiju.position);
        this.vfx.setKaijuClip(kaiju, meleeClip, 0.58);
        kaiju.kaijuMoving = true;
        kaiju.kaijuRunning = isDashMove;

        const baseMelee = form.meleeDmg * (tech.damageMultiplier * 0.92) + powerDamage * 0.32;
        const slamDmg = baseMelee * atkMult;
        const postDist = kaiju.position.distanceTo(effectiveTargetPos);
        this.vfx.spawnImpactBurst(
          kaiju.position.clone().addScaledVector(kDir, kaiju.radius + 0.35).setY(Math.max(0.35, kHeight * 0.48)),
          isMega ? KAIJU_PALETTE.orangeEnergy : KAIJU_PALETTE.electricity,
          true,
        );
        if (activeTargetClone && activeTargetClone.hp > 0 && postDist <= kaiju.radius + activeTargetClone.radius + 1.85) {
          const ci = this.vfx.clones.findIndex((c) => c.id === activeTargetClone.id);
          if (ci >= 0) {
            this.damageCloneAt(f, enemy, ci, slamDmg, activeTargetClone.position.clone().setY(1.1), KAIJU_PALETTE.electricity);
          }
        } else if (postDist <= kaiju.radius + 2.35 && !enemy.isKO) {
          f.powerHits += 1;
          this.applyHit(
            f,
            enemy,
            enemy.position.clone().setY(1.1),
            slamDmg,
            (6.5 + stage * 0.85) * (isMega ? 1.45 : 1.0),
            tech.name,
            isMega || stage >= 3,
            KAIJU_PALETTE.electricity,
            tech.name === 'Punho do Trovão' || tech.name === 'Golpe do Trovão' ? 'shock' : 'none',
          );
        }
        this.cameraShake = isMega ? 0.52 : 0.16 + stage * 0.045;
        this.pushLog(f.student.name, `${kaiju.label} executou ${tech.name}!`, 'power');
        return;
      }

      // 5) Projectile & Breath abilities
      const isBreath = tech.name === 'Sopro Elétrico';
      const isProjectile =
        isBreath ||
        tech.name === 'Pequeno Choque' ||
        tech.name === 'Esfera Elétrica' ||
        tech.name === 'Rajada Elétrica' ||
        tech.name === 'Descarga Paralisante';

      if (isProjectile) {
        const origin = kaiju.position.clone().setY(mouthY);
        const shotDir = effectiveTargetPos.clone().setY(1.05).sub(origin).normalize();
        kaiju.facingYaw = Math.atan2(shotDir.x, shotDir.z);
        this.vfx.setKaijuClip(kaiju, isBreath ? 'breath' : 'shock_shot', isBreath ? 0.88 : 0.56);
        origin.addScaledVector(shotDir, kaiju.radius * 0.8);

        const bolts = isBreath ? 3 : tech.name === 'Rajada Elétrica' ? 2 : 1;
        for (let b = 0; b < bolts; b++) {
          const spread = bolts === 1 ? 0 : (b - (bolts - 1) / 2) * 0.085;
          const bDir = shotDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: origin.clone(),
            direction: bDir,
            speed: isBreath ? 19.0 : 16.0 + stage * 0.45,
            radius: isBreath ? 0.55 : 0.28 + stage * 0.045,
            damage: (form.lightningDmg * (tech.damageMultiplier * 0.78) + powerDamage * 0.26) * atkMult / (bolts === 3 ? 1.55 : bolts === 2 ? 1.25 : 1.0),
            knockback: isBreath ? 9.5 : 5.5 + stage * 0.65,
            colorHex: KAIJU_PALETTE.electricity,
            secondaryHex: KAIJU_PALETTE.orangeEnergy,
            maxLife: 1.85,
            effectTag: 'shock',
            shape: tech.name === 'Esfera Elétrica' ? 'orb' : 'spear',
            spearLength: isBreath ? 2.8 : 1.5 + stage * 0.22,
          });
        }
        this.vfx.spawnImpactBurst(origin, KAIJU_PALETTE.electricity, isBreath || isMega);
        this.cameraShake = isBreath ? 0.36 : 0.14 + stage * 0.03;
        this.pushLog(f.student.name, `${kaiju.label} disparou ${tech.name}!`, 'power');
        return;
      }

      // 6) Area / Storm / Seismic / Mega Cataclysm abilities
      const isUltimate = tech.name === 'Apocalipse Voltaico' || tech.name === 'Domínio da Tempestade';
      const areaClip: KaijuAnimClip =
        tech.name === 'Impacto Sísmico Eletrificado' ? 'punch' : isUltimate ? 'breath' : 'roar';
      this.vfx.setKaijuClip(kaiju, areaClip, isUltimate ? 1.05 : 0.75);
      const areaCenter =
        tech.name === 'Explosão Elétrica' ||
        tech.name === 'Impacto Sísmico Eletrificado' ||
        tech.name === 'Rugido Elétrico'
          ? kaiju.position.clone()
          : effectiveTargetPos.clone();
      const areaRadius = isUltimate ? 5.6 : tech.name === 'Campo Elétrico' ? 4.6 : 3.6 + stage * 0.2;
      this.vfx.spawnExplosion(
        areaCenter.clone().setY(Math.max(0.8, kHeight * 0.42)),
        KAIJU_PALETTE.electricity,
        KAIJU_PALETTE.orangeEnergy,
        isUltimate ? 2.4 : 1.45,
      );
      this.vfx.spawnAreaField({
        ownerSide: f.side,
        techniqueName: tech.name,
        position: areaCenter,
        radius: areaRadius,
        damagePerTick: (form.lightningDmg * (tech.damageMultiplier * 0.46) + powerDamage * 0.26) * atkMult,
        duration: isUltimate ? 3.8 : 3.0,
        colorHex: KAIJU_PALETTE.electricity,
        secondaryHex: KAIJU_PALETTE.orangeEnergy,
        effectTag: 'shock',
      });
      if (tech.name === 'Rugido Elétrico' && !enemy.isKO && kaiju.position.distanceTo(enemy.position) <= 6.2) {
        enemy.stunTimer = Math.max(enemy.stunTimer, 1.35);
      }
      this.cameraShake = isUltimate ? 0.62 : 0.34;
      this.crowdExcitement = Math.min(1.0, this.crowdExcitement + (isUltimate ? 0.45 : 0.2));
      this.pushLog(f.student.name, `${kaiju.label} desencadeou ${tech.name} com descargas voltaicas!`, 'power');
      return;
    }

    // =========================================================================
    // MISTUSHI — VÍNCULO PACTUAL (PACTO DEMONÍACO & PACTO ANGELICAL)
    // =========================================================================
    if (f.power.id === 'vinculo_pactual') {
      const mastery = this.getMistushiMastery(f.student.level || 1);
      f.techniqueCooldowns[tech.name] = tech.cooldown * mastery.cdMult;

      // Pact switches (consume 1 daily charge, mutually exclusive, preserve HP %)
      if (tech.name === 'Pacto Demoníaco') {
        this.triggerMistushiPact(f, 'demon', false);
        return;
      }
      if (tech.name === 'Pacto Angelical') {
        this.triggerMistushiPact(f, 'angel', false);
        return;
      }

      const demonForceMult =
        f.mistushiPact === 'demon'
          ? (1.6 + mastery.pactScaleBonus) * (f.mistushiFuryTimer > 0 ? 1.24 : 1.0)
          : 1.0;

      // --- DEMON PACT SKILLS ---
      if (tech.name === 'Punho Infernal' && f.mistushiPact === 'demon') {
        f.clip = 'heavy';
        f.clipTime = 0;
        f.actionLockTimer = 0.5;
        f.velocity.copy(dir).multiplyScalar(11.5);
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.36,
          radius: 1.35,
          damage: powerDamage * 0.88 * demonForceMult * mastery.skillBonus,
          knockback: 11.2,
          limb: 'rightHand',
          techniqueName: 'Punho Infernal',
          isHeavy: true,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.25).addScaledVector(dir, 0.7), '#ef4444', true);
        this.cameraShake = 0.34;
        soundSynth.playPowerCast('melee');
        this.pushLog(f.student.name, 'Desferiu PUNHO INFERNAL envolvido em fumaça rubra!', 'power');
        return;
      }

      if (tech.name === 'Garras do Abismo' && f.mistushiPact === 'demon') {
        f.clip = 'punch';
        f.clipTime = 0;
        f.actionLockTimer = 0.44;
        f.velocity.copy(dir).multiplyScalar(9.5);
        // Rapid multi-slash claw combo!
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.34,
          radius: 1.4,
          damage: powerDamage * 0.94 * demonForceMult * mastery.skillBonus,
          knockback: 7.2,
          limb: 'leftHand',
          techniqueName: 'Garras do Abismo',
          isHeavy: true,
          hasHit: false,
          colorHex: '#dc2626',
        };
        for (let i = 0; i < 3; i++) {
          const slashPos = f.position
            .clone()
            .setY(1.0 + i * 0.24)
            .addScaledVector(dir, 0.85 + i * 0.16);
          this.vfx.spawnImpactBurst(slashPos, i % 2 === 0 ? '#ff1e2d' : '#991b1b', i === 1);
          this.vfx.spawnTrailParticle(slashPos, '#ef4444', 0.9);
        }
        this.cameraShake = 0.28;
        soundSynth.playPowerCast('melee');
        this.pushLog(f.student.name, 'Rasgou o ar com GARRAS DO ABISMO em sequência veloz!', 'power');
        return;
      }

      if (tech.name === 'Investida Demoníaca' && f.mistushiPact === 'demon') {
        f.clip = 'run';
        f.clipTime = 0;
        f.actionLockTimer = 0.48;
        f.velocity.copy(dir).multiplyScalar(17.5);
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.38,
          radius: 1.38,
          damage: powerDamage * 0.86 * demonForceMult * mastery.skillBonus,
          knockback: 10.4,
          limb: 'body',
          techniqueName: 'Investida Demoníaca',
          isHeavy: true,
          hasHit: false,
          colorHex: '#ef4444',
        };
        this.vfx.spawnExplosion(f.position.clone().setY(1.0), '#ef4444', '#7f1d1d', 1.25);
        this.cameraShake = 0.3;
        soundSynth.playPowerCast('dash');
        this.pushLog(f.student.name, 'Avançou explosivamente com INVESTIDA DEMONÍACA!', 'power');
        return;
      }

      if (tech.name === 'Fúria Pactual' && f.mistushiPact === 'demon') {
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.42;
        f.mistushiFuryTimer = 7.0 + (f.student.level >= 75 ? 2.5 : 0);
        f.speedBuffTimer = Math.max(f.speedBuffTimer, 5.0);
        this.vfx.spawnExplosion(f.position.clone().setY(1.2), '#ff1e2d', '#450a0a', 1.6);
        this.spawnFloatingText(f.position.clone().setY(2.2), 'FÚRIA PACTUAL!', '#ff1e2d', true);
        this.cameraShake = 0.28;
        soundSynth.playPowerCast('buff');
        this.pushLog(f.student.name, 'Liberou FÚRIA PACTUAL amplificando força, velocidade e fumaça demoníaca!', 'power');
        return;
      }

      // --- ANGEL PACT SKILLS ---
      if (tech.name === 'Regeneração Divina' && f.mistushiPact === 'angel') {
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.48;
        f.mistushiRegenTimer = 6.5;
        const burstHeal = Math.round(f.maxHp * 0.08 * mastery.skillBonus);
        f.hp = Math.min(f.maxHp, f.hp + burstHeal);
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.15), '#fde047', '#4ade80', 1.35);
        this.spawnFloatingText(f.position.clone().setY(f.airHeight + 2.2), `+${burstHeal} REGEN DIVINA`, '#4ade80', true);
        soundSynth.playPowerCast('heal');
        this.pushLog(f.student.name, `Ativou REGENERAÇÃO DIVINA recuperando +${burstHeal} HP e cura contínua!`, 'power');
        return;
      }

      if (tech.name === 'Proteção Celestial' && f.mistushiPact === 'angel') {
        f.clip = 'block';
        f.clipTime = 0;
        f.actionLockTimer = 0.36;
        f.shieldTimer = Math.max(f.shieldTimer, 4.6 + (f.student.level >= 35 ? 1.2 : 0));
        f.armorBuffTimer = Math.max(f.armorBuffTimer, 5.2);
        this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.15), '#facc15', true);
        this.spawnFloatingText(f.position.clone().setY(f.airHeight + 2.15), 'PROTEÇÃO CELESTIAL!', '#fde047', true);
        soundSynth.playPowerCast('shield');
        this.pushLog(f.student.name, 'Ergueu PROTEÇÃO CELESTIAL reduzindo drasticamente o dano recebido!', 'power');
        return;
      }

      if (tech.name === 'Asas Sagradas' && f.mistushiPact === 'angel') {
        f.clip = 'dodge';
        f.clipTime = 0;
        f.actionLockTimer = 0.38;
        f.dodgeInvulnTimer = Math.max(f.dodgeInvulnTimer, 0.5);
        f.isLevitating = true;
        f.targetAltitude = 1.75;
        f.airHeight = Math.max(f.airHeight, 1.1);
        const lateral = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.random() > 0.5 ? 1 : -1);
        f.velocity.copy(dir).multiplyScalar(11.0).addScaledVector(lateral, 5.8);
        f.meleeHitbox = {
          active: true,
          startTime: 0.06,
          endTime: 0.32,
          radius: 1.25,
          damage: powerDamage * 0.78 * mastery.skillBonus,
          knockback: 7.4,
          limb: 'body',
          techniqueName: 'Asas Sagradas',
          isHeavy: false,
          hasHit: false,
          colorHex: '#facc15',
        };
        this.vfx.spawnImpactBurst(f.position.clone().setY(f.airHeight + 1.1), '#fef08a', false);
        soundSynth.playDodge();
        this.pushLog(f.student.name, 'Disparou em voo evasivo com ASAS SAGRADAS!', 'power');
        return;
      }

      if (tech.name === 'Pulso Divino' && f.mistushiPact === 'angel') {
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.52;
        this.vfx.spawnExplosion(f.position.clone().setY(f.airHeight + 1.1), '#facc15', '#ffffff', 2.0);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Pulso Divino',
          position: f.position.clone(),
          radius: 5.2,
          damagePerTick: powerDamage * 0.55 * mastery.skillBonus,
          duration: 1.8,
          colorHex: '#facc15',
          secondaryHex: '#ffffff',
          effectTag: 'blind',
        });
        // Immediate golden shockwave pushback on nearby opponent!
        const pushVec = enemy.position.clone().sub(f.position).setY(0);
        const pushDist = pushVec.length();
        if (!enemy.isKO && pushDist <= 5.8 && pushDist > 0.01) {
          enemy.velocity.addScaledVector(pushVec.normalize(), 13.5);
          this.applyHit(
            f,
            enemy,
            enemy.position.clone().setY(1.1),
            powerDamage * 0.72 * mastery.skillBonus,
            11.5,
            'Pulso Divino',
            true,
            '#facc15',
            'light',
          );
        }
        this.cameraShake = 0.36;
        soundSynth.playPowerCast('area');
        this.pushLog(f.student.name, 'Liberou PULSO DIVINO repelindo inimigos com onda dourada!', 'power');
        return;
      }
    }

    // ============================================================================
    // MAIKE — DOMÍNIO DIMENSIONAL (Strict Lv.10-100 + 5m Nhar'Zul Titan Skills!)
    // ============================================================================
    if (f.power.id === 'dominio_dimensional' && f.maikeState) {
      const m = f.maikeState;
      // Strict Level 1..9 rule: ZERO supernatural powers allowed before Lv.10!
      if ((f.student.level || 1) < MAIKE_CONFIG.awakeningLevel) {
        return;
      }
      if (m.isTransforming) return;

      const isTitan = m.form === 'titan';
      const titanDmgScale = isTitan ? 2.8 : 1.0;

      // 1. Intangibilidade Dimensional (Lv.10+) & Intangibilidade Titânica (Lv.100 Titan)
      if (tech.name === 'Intangibilidade Dimensional' || tech.name === 'Intangibilidade Titânica') {
        const dur = hasAbility(m, 'advancedDomain') || isTitan ? 2.9 : 2.1;
        if (activateIntangibility(m, dur)) {
          f.clip = 'dodge';
          f.clipTime = 0;
          f.actionLockTimer = 0.25;
          this.vfx.spawnImpactBurst(f.position.clone().setY(isTitan ? 2.4 : 1.2), '#e040ff', false);
          soundSynth.playDodge();
          this.pushLog(
            f.student.name,
            isTitan
              ? "Ativou INTANGIBILIDADE TITÂNICA — o corpo de 5m de Nhar'Zul deslocou-se para o Vazio!"
              : 'Ativou INTANGIBILIDADE DIMENSIONAL — ataques físicos atravessam sem colisão!',
            'defense',
          );
        }
        return;
      }

      // 2. Possessão Suprema: Nhar'Zul (Strictly Level 100 — Paused 3D Void-Emergence & Possession Cutscene!)
      if (tech.name === "Possessão Suprema: Nhar'Zul") {
        this.startMaikePossessionCutscene(f);
        return;
      }

      // ALL offensive/interactive techniques MUST materialize Maike first (true vulnerability rule!)
      beginAttack(m);

      // 3. Arsenal Dimensional (Lv.20+) — withdraws unique equipment from non-duplicating inventory
      if (tech.name === 'Arsenal Dimensional') {
        const drawn = withdrawEquipment(m);
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.42;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.2), '#a000ff', true);
        soundSynth.playPowerCast('buff');
        this.pushLog(
          f.student.name,
          drawn
            ? `Abriu portal roxo e sacou ${drawn.name} da Dimensão Particular (sem duplicação)!`
            : 'Consultou o Arsenal Dimensional.',
          'power',
        );
        return;
      }

      // 4. Absorção Dimensional (Lv.35+) — close contact vortex preserving exact opponent stats/HP!
      if (tech.name === 'Absorção Dimensional') {
        f.clip = 'grab';
        f.clipTime = 0;
        f.actionLockTimer = 0.56;
        const dToEnemy = f.position.distanceTo(enemy.position);
        this.vfx.spawnExplosion(enemy.position.clone().setY(1.2), '#a000ff', '#e040ff', 1.6);
        soundSynth.playPowerCast('area');
        if (dToEnemy <= 5.2 && !enemy.isKO) {
          absorbTarget(m, {
            targetId: enemy.student.id,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            energy: enemy.energy,
            attributes: { ...enemy.student.attributes },
          });
          this.spawnFloatingText(enemy.position.clone().setY(2.2), 'ABSORVIDO NO VAZIO!', '#e040ff', true);
          this.applyHit(
            f,
            enemy,
            enemy.position.clone().setY(1.2),
            powerDamage * 0.9,
            4.0,
            'Absorção Dimensional',
            true,
            '#a000ff',
            'pull',
          );
          this.pushLog(
            f.student.name,
            `Vórtice dimensional sugou ${enemy.student.name} para a Dimensão Particular (HP e atributos preservados)!`,
            'power',
          );
        } else {
          this.pushLog(f.student.name, 'Tentou Absorção Dimensional, mas o alvo escapou do vórtice!', 'power');
        }
        return;
      }

      // 5. Prisão Dimensional (Lv.50+) & Prisão do Abismo (Titan 5m) — destructible cage with real HP!
      if (tech.name === 'Prisão Dimensional' || tech.name === 'Prisão do Abismo') {
        const prison = createDimensionalPrison(
          m,
          enemy.student.id,
          tech.name === 'Prisão do Abismo' ? 'prisao_abismo' : undefined,
        );
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.5;
        this.vfx.spawnExplosion(enemy.position.clone().setY(1.2), '#a000ff', '#e040ff', isTitan ? 2.2 : 1.5);
        soundSynth.playPowerCast('area');
        this.spawnFloatingText(enemy.position.clone().setY(2.3), 'PRISÃO DIMENSIONAL!', '#e040ff', true);
        this.pushLog(
          f.student.name,
          `Ergueu ${tech.name} (${prison?.maxHp ?? 120} HP destrutível) contendo ${enemy.student.name}!`,
          'power',
        );
        return;
      }

      // 6. Portais Espaciais (Lv.65+) — short-range portal teleport + ambush strike!
      if (tech.name === 'Portais Espaciais') {
        m.portalTimer = 1.4;
        m.portalPurpose = 'teleport';
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#a000ff', '#e040ff', 1.3);
        const behind = enemy.position
          .clone()
          .add(new THREE.Vector3(-Math.sin(enemy.facingYaw) * 2.1, 0, -Math.cos(enemy.facingYaw) * 2.1));
        behind.x = THREE.MathUtils.clamp(behind.x, this.arena.bounds.minX + 1.0, this.arena.bounds.maxX - 1.0);
        behind.z = THREE.MathUtils.clamp(behind.z, this.arena.bounds.minZ + 1.0, this.arena.bounds.maxZ - 1.0);
        f.position.copy(behind);
        f.facingYaw = Math.atan2(enemy.position.x - f.position.x, enemy.position.z - f.position.z);
        this.vfx.spawnExplosion(f.position.clone().setY(1.1), '#e040ff', '#ffffff', 1.4);
        f.clip = 'heavy';
        f.clipTime = 0;
        f.actionLockTimer = 0.44;
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.34,
          radius: 1.45,
          damage: powerDamage * 1.15,
          knockback: 8.2,
          limb: 'rightHand',
          techniqueName: 'Portais Espaciais',
          isHeavy: true,
          hasHit: false,
          colorHex: '#e040ff',
        };
        soundSynth.playPowerCast('dash');
        this.pushLog(f.student.name, 'Atravessou um Portal Espacial surgindo nas costas do adversário!', 'power');
        return;
      }

      // 7. Ruptura do Domínio (Lv.80+) & Arsenal Colossal (Titan) — high-speed void projectiles
      if (tech.name === 'Ruptura do Domínio' || tech.name === 'Arsenal Colossal') {
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.46;
        const origin = f.position.clone().setY(isTitan ? 2.6 : 1.25);
        const dir = enemy.position.clone().sub(f.position).setY(0).normalize();
        const count = isTitan ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 0.16;
          const vDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.vfx.spawnProjectile({
            ownerSide: f.side,
            techniqueName: tech.name,
            origin: origin.clone(),
            direction: vDir,
            speed: isTitan ? 20 : 17.5,
            radius: isTitan ? 0.65 : 0.42,
            damage: powerDamage * (isTitan ? 0.88 : 0.72) * titanDmgScale * 0.5,
            knockback: isTitan ? 10 : 6.5,
            colorHex: '#e040ff',
            secondaryHex: '#a000ff',
            effectTag: 'pull',
            maxLife: 1.8,
          });
        }
        soundSynth.playPowerCast('projectile');
        this.pushLog(f.student.name, `Disparou ${tech.name} diretamente de fendas do Vazio!`, 'power');
        return;
      }

      // 8. Titan Exclusive Melee & Area Abilities (5.00m Nhar'Zul!)
      if (isTitan) {
        if (tech.name === 'Punho do Vazio' || tech.name === 'Garras da Ruptura' || tech.name === 'Agarrão Dimensional') {
          const fwd = enemy.position.clone().sub(f.position).setY(0).normalize();
          f.velocity.copy(fwd).multiplyScalar(tech.name === 'Garras da Ruptura' ? 12.5 : 9.5);
          f.clip = tech.name === 'Agarrão Dimensional' ? 'grab' : tech.name === 'Punho do Vazio' ? 'titan_smash' : 'heavy';
          f.clipTime = 0;
          f.actionLockTimer = 0.56;
          f.meleeHitbox = {
            active: true,
            startTime: 0.12,
            endTime: 0.44,
            radius: 2.15,
            damage: powerDamage * 1.12 * titanDmgScale * 0.52,
            knockback: 14.5,
            limb: 'body',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: '#e040ff',
          };
          this.cameraShake = 0.34;
          soundSynth.playPowerCast('melee');
          this.pushLog(f.student.name, `Nhar'Zul desferiu ${tech.name} com força titânica!`, 'power');
          return;
        }

        if (tech.name === 'Esmagamento Dimensional') {
          f.clip = 'titan_smash';
          f.clipTime = 0;
          f.actionLockTimer = 0.68;
          this.vfx.spawnExplosion(f.position.clone().setY(0.8), '#a000ff', '#e040ff', 3.2);
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: 'Esmagamento Dimensional',
            position: f.position.clone(),
            radius: 6.2,
            damagePerTick: powerDamage * 0.72,
            duration: 1.6,
            colorHex: '#a000ff',
            secondaryHex: '#e040ff',
            effectTag: 'gravity',
          });
          this.cameraShake = 0.58;
          soundSynth.playPowerCast('area');
          this.pushLog(f.student.name, "Nhar'Zul rachou o solo com ESMAGAMENTO DIMENSIONAL!", 'power');
          return;
        }

        if (tech.name === 'Rugido do Vazio') {
          f.clip = 'titan_roar';
          f.clipTime = 0;
          f.actionLockTimer = 0.65;
          this.vfx.spawnExplosion(f.position.clone().setY(3.4), '#e040ff', '#a000ff', 3.4);
          const push = enemy.position.clone().sub(f.position).setY(0);
          if (!enemy.isKO && push.length() <= 11.5 && push.lengthSq() > 0.01) {
            enemy.velocity.addScaledVector(push.normalize(), 15.5);
            this.applyHit(
              f,
              enemy,
              enemy.position.clone().setY(1.2),
              powerDamage * 1.05,
              13.5,
              'Rugido do Vazio',
              true,
              '#e040ff',
              'shock',
            );
          }
          this.cameraShake = 0.55;
          soundSynth.playPowerCast('area');
          this.pushLog(f.student.name, "Nhar'Zul soltou o RUGIDO DO VAZIO estremecendo toda a arena!", 'power');
          return;
        }

        if (tech.name === 'Colapso Dimensional') {
          f.clip = 'titan_collapse';
          f.clipTime = 0;
          f.actionLockTimer = 0.85;
          this.vfx.spawnExplosion(enemy.position.clone().setY(1.6), '#a000ff', '#f080ff', 3.8);
          this.vfx.spawnAreaField({
            ownerSide: f.side,
            techniqueName: 'Colapso Dimensional',
            position: enemy.position.clone(),
            radius: 6.8,
            damagePerTick: powerDamage * 0.92,
            duration: 2.2,
            colorHex: '#e040ff',
            secondaryHex: '#100b19',
            effectTag: 'pull',
          });
          this.cameraShake = 0.72;
          soundSynth.playPowerCast('area');
          this.pushLog(f.student.name, "Nhar'Zul desencadeou a suprema COLAPSO DIMENSIONAL!", 'power');
          return;
        }
      }
    }

    // Clark Kenny — Superforça (6 Exclusive Pure Physical Abilities: Lv.1, 5, 15, 30, 50, 80)
    if (f.power.id === 'superforca' && f.clarkState) {
      const c = f.clarkState;
      const clarkLv = f.student.level || 1;
      const liftCap = getLiftingCapacity(clarkLv);
      const strengthScale = getClarkStrengthFactor(clarkLv);

      if (tech.name === 'Punho Colossal') {
        f.clip = 'heavy';
        f.clipTime = 0;
        f.actionLockTimer = 0.48;
        c.expression = c.mood === 'serious' ? 'angry' : 'confident';
        c.expressionTimer = 0.65;
        f.velocity.copy(dir).multiplyScalar(9.5);
        this.vfx.spawnImpactBurst(f.position.clone().addScaledVector(dir, 1.2).setY(1.35), '#e7e5e4', true);
        f.meleeHitbox = {
          active: true,
          startTime: 0.08,
          endTime: 0.36,
          radius: 1.05,
          damage: powerDamage * (1.06 + (strengthScale - 1) * 0.25),
          knockback: 11.5,
          limb: 'rightHand',
          techniqueName: 'Punho Colossal',
          isHeavy: true,
          hasHit: false,
          colorHex: '#e7e5e4',
        };
        soundSynth.playHit(true);
        this.pushLog(f.student.name, 'Disparou o PUNHO COLOSSAL de força bruta!', 'power');
        return;
      }

      if (tech.name === 'Arsenal do Ambiente') {
        // If already carrying an object, hurl it immediately!
        if (c.heldPropId) {
          c.carryTimer = 1.0;
          f.clip = 'heavy';
          f.clipTime = 0;
          f.actionLockTimer = 0.45;
          return;
        }
        // Find nearest liftable intact prop within Clark's real lifting capacity (getLiftingCapacity(level))
        let chosenProp: ArenaProp | undefined = this.arena.props
          .filter((p) =>
            canLiftObject(
              { level: clarkLv },
              {
                id: p.id,
                label: p.label,
                massKg: p.massKg,
                liftable: p.liftable,
                destroyed: p.destroyed,
                heldBy: p.heldBySide,
              },
            ),
          )
          .sort((a, b) => a.position.distanceTo(f.position) - b.position.distanceTo(f.position))[0];

        // If no liftable prop is light enough yet, smash a nearby destructible structure to rip a concrete chunk!
        if (!chosenProp) {
          const heavyStruct = this.arena.props.find(
            (p) => !p.destroyed && p.destructibleStructure && p.position.distanceTo(f.position) < 6.5,
          );
          if (heavyStruct) {
            heavyStruct.hp -= 140;
            this.vfx.spawnExplosion(heavyStruct.position.clone().setY(1.2), '#d6d3d1', '#78716c', 1.6);
            if (heavyStruct.hp <= 0) {
              heavyStruct.destroyed = true;
              heavyStruct.mesh.visible = false;
            }
            const chunkMass = Math.min(liftCap, Math.max(220, Math.round(liftCap * 0.45)));
            chosenProp =
              spawnArenaRubbleFragment(
                this.arena,
                heavyStruct.position.x,
                heavyStruct.position.z,
                chunkMass,
                'Fragmento de Pilar',
              ) ?? undefined;
          } else if (f.clarkFloorRipsRemaining > 0) {
            // Finite fallback (max 3x per fight): rip a slab directly from the arena concrete floor!
            f.clarkFloorRipsRemaining -= 1;
            const slabMass = Math.min(liftCap, Math.max(300, Math.round(liftCap * 0.42)));
            chosenProp =
              spawnArenaRubbleFragment(
                this.arena,
                f.position.x + dir.x * 1.1,
                f.position.z + dir.z * 1.1,
                slabMass,
                'Placa de Concreto',
              ) ?? undefined;
          }
        }

        if (chosenProp) {
          chosenProp.heldBySide = f.side;
          chosenProp.movable = true;
          chosenProp.velocity.set(0, 0, 0);
          c.heldPropId = chosenProp.id;
          c.heldPropLabel = chosenProp.label;
          c.heldPropMassKg = chosenProp.massKg;
          c.heldObject = {
            id: chosenProp.id,
            label: chosenProp.label,
            massKg: chosenProp.massKg,
            liftable: true,
            destroyed: false,
            heldBy: f.side,
          };
          c.carryTimer = 0;
          c.expression = 'focused';
          c.expressionTimer = 0.9;
          f.clip = 'cast';
          f.clipTime = 0;
          f.actionLockTimer = 0.56;
          this.vfx.spawnImpactBurst(chosenProp.position.clone().setY(0.6), '#d6d3d1', false);
          this.spawnFloatingText(
            f.position.clone().setY(2.25),
            `ERGUEU ${chosenProp.label.toUpperCase()} (${formatMassKg(chosenProp.massKg)})!`,
            '#fde047',
            true,
          );
          this.pushLog(
            f.student.name,
            `Ergueu ${chosenProp.label} (${formatMassKg(chosenProp.massKg)}) com Arsenal do Ambiente!`,
            'power',
          );
          soundSynth.playPowerCast('area');
          return;
        }
      }

      if (tech.name === 'Ruptura Sísmica') {
        f.clip = 'heavy';
        f.clipTime = 0;
        f.actionLockTimer = 0.62;
        c.expression = c.mood === 'serious' ? 'angry' : 'focused';
        c.expressionTimer = 0.85;
        this.vfx.spawnExplosion(f.position.clone().setY(0.25), '#d6d3d1', '#78716c', 2.8);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: 'Ruptura Sísmica',
          position: f.position.clone(),
          radius: 5.8,
          damagePerTick: powerDamage * 0.58,
          duration: 0.9,
          colorHex: '#d6d3d1',
          secondaryHex: '#57534e',
          effectTag: 'none',
        });
        this.cameraShake = Math.max(this.cameraShake, 0.62);
        soundSynth.playHit(true);
        // Crack nearby destructible structures & shake props!
        for (const prop of this.arena.props) {
          if (prop.destroyed || prop.heldBySide !== null) continue;
          const pd = prop.position.distanceTo(f.position);
          if (pd < 6.0) {
            prop.hp -= 120;
            if (prop.movable) {
              const push = prop.position.clone().sub(f.position).setY(0).normalize();
              prop.velocity.copy(push).multiplyScalar(7.2);
              prop.velocity.y = 3.2;
            }
            if (prop.hp <= 0 && prop.destructibleStructure) {
              prop.destroyed = true;
              prop.mesh.visible = false;
              spawnArenaRubbleFragment(this.arena, prop.position.x, prop.position.z, 550, 'Escombro Sísmico');
            }
          }
        }
        if (dist <= 6.2 && !enemy.isKO && enemy.airHeight < 1.2) {
          this.applyHit(f, enemy, enemy.position.clone().setY(0.8), powerDamage * 0.95, 9.6, 'Ruptura Sísmica', true, '#d6d3d1', 'none');
          enemy.airVelY = Math.max(enemy.airVelY, 4.2);
        }
        this.pushLog(f.student.name, 'Socou o solo desencadeando RUPTURA SÍSMICA!', 'power');
        return;
      }

      if (tech.name === 'Ascensão Meteórica') {
        f.clip = 'heavy';
        f.clipTime = 0;
        f.actionLockTimer = 0.78;
        c.activeSuperMove = 'meteorUppercut';
        c.meteorPhase = 0;
        c.superMoveTimer = 0;
        c.superMoveHitDone = false;
        c.expression = 'focused';
        c.expressionTimer = 1.0;
        f.velocity.copy(dir).multiplyScalar(8.4);
        if (dist <= 3.6 && !enemy.isKO) {
          enemy.airVelY = 7.4;
          this.applyHit(f, enemy, enemy.position.clone().setY(1.2), powerDamage * 0.45, 3.2, 'Ascensão Meteórica (Gancho)', true, '#e7e5e4', 'none');
        }
        soundSynth.playHit(true);
        this.pushLog(f.student.name, 'Lançou ASCENSÃO METEÓRICA em salto físico extremo!', 'power');
        return;
      }

      if (tech.name === 'Impacto Supersônico') {
        f.clip = 'cast';
        f.clipTime = 0;
        f.actionLockTimer = 0.56;
        c.expression = c.mood === 'serious' ? 'serious' : 'confident';
        c.expressionTimer = 0.85;
        // Pure atmospheric pressure wave (white/silver shockwave, NO magic glow)
        this.vfx.spawnExplosion(f.position.clone().addScaledVector(dir, 1.4).setY(1.3), '#f5f5f4', '#a8a29e', 3.0);
        this.cameraShake = Math.max(this.cameraShake, 0.46);
        soundSynth.playPowerCast('area');

        // Deflect / shatter incoming enemy light projectiles!
        let deflectedCount = 0;
        for (let i = this.vfx.projectiles.length - 1; i >= 0; i--) {
          const proj = this.vfx.projectiles[i];
          if (proj.ownerSide !== f.side && proj.position.distanceTo(f.position) <= 8.8) {
            this.vfx.spawnImpactBurst(proj.position, '#f5f5f4', false);
            this.vfx.removeProjectileAt(i);
            deflectedCount += 1;
          }
        }
        if (deflectedCount > 0) {
          this.spawnFloatingText(f.position.clone().setY(2.2), 'PROJÉTEIS DESVIADOS!', '#e5e7eb', true);
        }

        // Push light props away with atmospheric wind blast
        for (const prop of this.arena.props) {
          if (prop.destroyed || prop.heldBySide !== null || !prop.movable) continue;
          if (prop.position.distanceTo(f.position) <= 8.5 && prop.massKg <= 1500) {
            const away = prop.position.clone().sub(f.position).setY(0).normalize();
            prop.velocity.copy(away).multiplyScalar(14.0);
            prop.velocity.y = 2.8;
            prop.thrownBySide = f.side;
          }
        }

        if (dist <= 9.6 && !enemy.isKO) {
          this.applyHit(f, enemy, enemy.position.clone().setY(1.2), powerDamage * 0.92, 13.5, 'Impacto Supersônico', true, '#f5f5f4', 'none');
        }
        this.pushLog(f.student.name, 'Bateu as palmas gerando IMPACTO SUPERSÔNICO atmosférico!', 'power');
        return;
      }

      if (tech.name === 'Impacto Absoluto') {
        f.clip = 'charge';
        f.clipTime = 0;
        f.actionLockTimer = 1.42;
        c.activeSuperMove = 'absoluteImpact';
        c.absolutePhase = 0;
        c.superMoveTimer = 0;
        c.superMoveHitDone = false;
        c.expression = 'focused';
        c.expressionTimer = 1.6;
        f.velocity.multiplyScalar(0.15);
        this.cinematicBanner = 'CLARK KENNY — PREPARANDO IMPACTO ABSOLUTO!';
        this.cinematicBannerTimer = 1.25;
        this.cameraShake = Math.max(this.cameraShake, 0.25);
        soundSynth.playPowerCast('area');
        this.pushLog(f.student.name, 'Agachou-se com foco total para o IMPACTO ABSOLUTO!', 'power');
        return;
      }
    }

    // Interactive Arena Prop throw (e.g. Magnetism hurling metal oil barrel!)
    if (propId) {
      const prop = this.arena.props.find((p) => p.id === propId && !p.destroyed && p.movable);
      if (prop) {
        const throwDir = enemy.position.clone().sub(prop.position).setY(0).normalize();
        prop.velocity.copy(throwDir).multiplyScalar(14.5);
        prop.velocity.y = 2.6;
        prop.thrownBySide = f.side;
        this.vfx.spawnImpactBurst(prop.position.clone().setY(0.8), f.power.colorHex, false);
        this.pushLog(f.student.name, `Arremessou objeto industrial com ${f.power.name}!`, 'power');
        return;
      }
    }

    const effectTag = inferPowerEffectTag(f.power.id);

    switch (tech.kind) {
      case 'heal': {
        const healAmt = (28 + attrs.dominioPoder * 0.55) * rankMult;
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        f.stamina = Math.min(f.maxStamina, f.stamina + 25);
        this.spawnFloatingText(f.position.clone().setY(2.0), `+${Math.round(healAmt)}`, '#34d399', false);
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), '#34d399', false);
        break;
      }
      case 'shield': {
        f.shieldTimer = 2.6;
        f.armorBuffTimer = 2.6;
        if (f.power.id === 'absorcao_cinetica') {
          f.counterWindowTimer = 1.6;
        }
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), f.power.colorHex, false);
        break;
      }
      case 'buff': {
        if (f.power.id === 'invisibilidade' || f.power.id === 'manipulacao_sombras') {
          f.invisTimer = 3.2;
        }
        if (f.power.id === 'adaptacao_biologica') {
          f.adaptationStacks = Math.min(5, f.adaptationStacks + 1);
        }
        if (f.power.id === 'telepatia') {
          f.ai.memory.patternScore = Math.min(100, f.ai.memory.patternScore + 28);
          f.ai.memory.discoveredWeakness = true;
        }
        f.speedBuffTimer = 3.2;
        f.armorBuffTimer = 2.8;
        this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), f.power.colorHex, false);
        break;
      }
      case 'clone': {
        this.spawnPowerDecoys(f, enemy, tech, dir);
        break;
      }
      case 'dash': {
        if (f.power.id === 'clonagem' || f.power.id === 'ilusionismo') {
          this.spawnPowerDecoys(f, enemy, tech, dir);
        }
        if (f.power.id === 'teletransporte' || f.power.id === 'manipulacao_sombras') {
          // Teleport behind/beside opponent within range!
          this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), f.power.colorHex, false);
          const blinkTarget = effectiveTargetPos.clone().addScaledVector(dir, 1.55);
          this.clampToArena(blinkTarget);
          f.position.copy(blinkTarget);
          this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), f.power.colorHex, false);
          f.facingYaw = Math.atan2(effectiveTargetPos.x - f.position.x, effectiveTargetPos.z - f.position.z);
        } else {
          f.velocity.copy(dir).multiplyScalar(12.5);
          f.dodgeInvulnTimer = 0.25;
        }
        if (tech.damageMultiplier >= 0.9) {
          f.meleeHitbox = {
            active: true,
            startTime: 0.06,
            endTime: 0.36,
            radius: 0.78,
            damage: powerDamage,
            knockback: 6.8,
            limb: 'rightHand',
            techniqueName: tech.name,
            isHeavy: true,
            hasHit: false,
            colorHex: f.power.colorHex,
          };
        }
        break;
      }
      case 'melee': {
        f.velocity.copy(dir).multiplyScalar(5.8);
        f.meleeHitbox = {
          active: true,
          startTime: 0.1,
          endTime: 0.38,
          radius: 0.85,
          damage: powerDamage,
          knockback: 8.2,
          limb: 'rightHand',
          techniqueName: tech.name,
          isHeavy: true,
          hasHit: false,
          colorHex: f.power.colorHex,
        };
        break;
      }
      case 'area':
      case 'debuff': {
        if (f.power.id === 'clonagem' && tech.name === 'Cerco Absoluto') {
          this.spawnPowerDecoys(f, enemy, tech, dir);
        }
        const targetPos =
          dist <= tech.range ? effectiveTargetPos.clone() : f.position.clone().addScaledVector(dir, tech.range * 0.8);
        this.vfx.spawnAreaField({
          ownerSide: f.side,
          techniqueName: tech.name,
          position: targetPos,
          radius: tech.kind === 'debuff' ? 2.4 : 2.8,
          damagePerTick: powerDamage * 0.42,
          duration: tech.kind === 'debuff' ? 3.2 : 2.1,
          colorHex: f.power.colorHex,
          secondaryHex: f.power.secondaryHex,
          effectTag,
        });
        break;
      }
      case 'projectile':
      default: {
        const handPos = new THREE.Vector3();
        f.rig.rightHand.getWorldPosition(handPos);
        handPos.y = Math.max(0.95, handPos.y);
        // Accuracy spread affected by blind debuff & precision attribute
        const spread = (f.blindDebuffTimer > 0 ? 0.28 : 0.08) * (1 - attrs.precisao * 0.006);
        const enemyTarget3D = new THREE.Vector3(
          effectiveTargetPos.x,
          effectiveTargetAirY + 1.05,
          effectiveTargetPos.z,
        );
        const aimedDir = enemyTarget3D.sub(handPos).normalize();
        aimedDir.x += (Math.random() - 0.5) * spread;
        aimedDir.z += (Math.random() - 0.5) * spread;
        aimedDir.normalize();

        this.vfx.spawnProjectile({
          ownerSide: f.side,
          techniqueName: tech.name,
          origin: handPos.addScaledVector(aimedDir, 0.45),
          direction: aimedDir,
          speed: f.power.id === 'manipulacao_luz' ? 22 : f.power.id === 'eletrocinese' ? 18 : 13.5,
          radius: 0.38,
          damage: powerDamage,
          knockback: 5.5,
          colorHex: f.power.colorHex,
          secondaryHex: f.power.secondaryHex,
          maxLife: 1.8,
          isHoming: f.power.id === 'manipulacao_probabilidades',
          effectTag,
        });
        break;
      }
    }
  }

  private computeEnvironmentBonus(f: FighterActor): number {
    let mult = 1.0;
    const tag = f.power.environmentBonus;
    for (const z of this.arena.zones) {
      if (f.position.distanceTo(z.position) <= z.radius + 1.0) {
        if (tag === 'water' && z.kind === 'water') mult += 0.2;
        if (tag === 'shadow' && z.kind === 'shadow') mult += 0.2;
        if (tag === 'shadow' && z.kind === 'light') mult -= 0.18; // Shadow weakness under bright light!
        if (tag === 'light' && z.kind === 'light') mult += 0.18;
        if (tag === 'plant' && z.kind === 'plant') mult += 0.2;
      }
    }
    if (tag === 'metal') {
      const nearMetal = this.arena.props.some((p) => !p.destroyed && p.isMetal && p.position.distanceTo(f.position) < 5.5);
      if (nearMetal) mult += 0.16;
    }
    return mult;
  }

  /**
   * REAL 3D HITBOX CHECK: Damage only triggers when the attacking fist/foot hitbox physically intersects
   * the opponent's 3D hurtbox!
   */
  private updateMeleeHitbox(attacker: FighterActor, defender: FighterActor): void {
    const hb = attacker.meleeHitbox;
    if (!hb || !hb.active) {
      attacker.hitboxWire.visible = false;
      return;
    }

    if (attacker.clipTime > hb.endTime || attacker.actionLockTimer <= 0) {
      if (hb.isUltimateInitiator && !hb.hasHit) {
        attacker.ultimateRetryCooldown = ULTIMATE_AI_RULES.missRetryCooldownSeconds;
      }
      hb.active = false;
      attacker.hitboxWire.visible = false;
      return;
    }

    if (attacker.clipTime < hb.startTime || hb.hasHit) {
      attacker.hitboxWire.visible = false;
      return;
    }

    // Compute world-space striking limb position
    const hitPos = _vB;
    if (hb.limb === 'body') {
      hitPos.set(
        attacker.position.x + Math.sin(attacker.facingYaw) * 0.72,
        attacker.airHeight + (attacker.beastForm === 'trex' ? 1.3 : 1.05),
        attacker.position.z + Math.cos(attacker.facingYaw) * 0.72,
      );
    } else if (hb.limb === 'rightFoot') {
      attacker.rig.rightFoot.getWorldPosition(hitPos);
      hitPos.x += Math.sin(attacker.facingYaw) * 0.22;
      hitPos.z += Math.cos(attacker.facingYaw) * 0.22;
    } else if (hb.limb === 'leftHand') {
      attacker.rig.leftHand.getWorldPosition(hitPos);
      hitPos.x += Math.sin(attacker.facingYaw) * 0.22;
      hitPos.z += Math.cos(attacker.facingYaw) * 0.22;
    } else {
      attacker.rig.rightHand.getWorldPosition(hitPos);
      hitPos.x += Math.sin(attacker.facingYaw) * 0.22;
      hitPos.z += Math.cos(attacker.facingYaw) * 0.22;
    }

    if (this.graphics.showHitboxes) {
      attacker.hitboxWire.visible = true;
      attacker.hitboxWire.position.copy(hitPos);
      attacker.hitboxWire.scale.setScalar(hb.radius / 0.42);
    }

    // Check collision against enemy Clones / Illusions / Summons!
    for (let ci = this.vfx.clones.length - 1; ci >= 0; ci--) {
      const clone = this.vfx.clones[ci];
      if (clone.ownerSide === attacker.side || clone.hp <= 0) continue;
      const dClone = Math.hypot(hitPos.x - clone.position.x, hitPos.z - clone.position.z);
      if (dClone <= hb.radius + clone.radius + 0.14 && hitPos.y <= 2.15) {
        hb.hasHit = true;
        attacker.hitboxWire.visible = false;
        if (hb.isUltimateInitiator) {
          attacker.ultimateRetryCooldown = ULTIMATE_AI_RULES.missRetryCooldownSeconds;
        }
        this.damageCloneAt(attacker, defender, ci, hb.damage, hitPos.clone(), hb.colorHex);
        return;
      }
    }

    // Defender hurtbox center & radius
    const hurtCenter = _vC.set(defender.position.x, defender.airHeight + defender.rig.height * 0.52, defender.position.z);
    const hurtRadius = 0.56;

    const dx = hitPos.x - hurtCenter.x;
    const dz = hitPos.z - hurtCenter.z;
    const horizDist = Math.hypot(dx, dz);
    const vertDist = Math.abs(hitPos.y - hurtCenter.y);

    if (horizDist <= hb.radius + hurtRadius && vertDist <= defender.rig.height * 0.62) {
      hb.hasHit = true;
      attacker.hitboxWire.visible = false;
      this.applyHit(
        attacker,
        defender,
        hitPos.clone(),
        hb.damage,
        hb.knockback,
        hb.techniqueName,
        hb.isHeavy,
        hb.colorHex,
        'none',
        Boolean(hb.isUltimateInitiator),
      );
    }
  }

  /**
   * Launches the committed Superattack Initiator rush.
   * Cutscene ONLY plays if this strike hits cleanly (not missed, blocked, dodged, countered, or intangible).
   */
  private startUltimateInitiatorStrike(f: FighterActor, enemy: FighterActor): void {
    const def = getUltimateDefinition(f.student.id);
    const toEnemy = _vA.subVectors(enemy.position, f.position).setY(0);
    const dist = toEnemy.length();
    if (dist > 0.01) {
      toEnemy.divideScalar(dist);
      f.facingYaw = Math.atan2(toEnemy.x, toEnemy.z);
    } else {
      toEnemy.set(Math.sin(f.facingYaw), 0, Math.cos(f.facingYaw));
    }

    // Dash forward toward opponent to connect the initiator blow
    const rushSpeed = Math.min(18, Math.max(9.5, dist * 2.9));
    f.velocity.set(toEnemy.x * rushSpeed, 0, toEnemy.z * rushSpeed);
    f.clip = 'heavy';
    f.clipTime = 0;
    f.actionLockTimer = 0.54;
    f.meleeHitbox = {
      active: true,
      startTime: 0.06,
      endTime: 0.46,
      radius: 1.05,
      damage: 12,
      knockback: 2.0,
      limb: 'body',
      techniqueName: def.title,
      isHeavy: true,
      hasHit: false,
      colorHex: def.primaryColor,
      isUltimateInitiator: true,
    };
    this.vfx.spawnImpactBurst(f.position.clone().setY(1.1), def.primaryColor, false);
    soundSynth.playUltimateCue('whoosh');
  }

  /**
   * Immediately clears all active in-battle powers (projectiles, area fields, clones/summons,
   * particles, slash bursts, orbiting metals, dimensional prisons, and lifted props) when a
   * superattack cutscene begins so the stage is clean.
   */
  private clearBattlePowersForCutscene(): void {
    this.vfx.clearAll();
    this.resetArenaProps();
    if (!this.fighters) return;
    for (const f of this.fighters) {
      this.clearOrbitingMetals(f);
      if (f.maikePrisonMesh) {
        this.scene.remove(f.maikePrisonMesh);
        f.maikePrisonMesh = undefined;
      }
      if (f.maikeState) {
        f.maikeState.trappedOpponent = null;
        f.maikeState.portalTimer = 0;
      }
      f.meleeHitbox = null;
      f.pendingTech = null;
      f.pendingPropId = null;
      f.focusedCloneId = null;
      f.isCharging = false;
      f.chargeTimer = 0;
      f.lanceChargeProgress = 0;
      f.activeTechniqueTimer = 0;
      f.activeTechniqueLabel = null;
      f.shieldTimer = 0;
      f.metalShieldTimer = 0;
      f.shadowArmorTimer = 0;
      f.invisTimer = 0;
      f.isLevitating = false;
      f.targetAltitude = 0;
      f.actionLockTimer = 0;
      f.stunTimer = 0;
      f.knockdownTimer = 0;
      f.velocity.set(0, 0, 0);
      f.airHeight = 0;
      f.airVelY = 0;
    }
  }

  /**
   * Resets both fighters cleanly to standard grounded opposing positions in the arena center
   * (zero lingering air height, velocity, or mid-air tilt).
   */
  private resetFightersPositionsAfterUltimate(): void {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    const span = Math.min(3.4, Math.max(2.6, Math.min(Math.abs(this.arena.bounds.maxX), Math.abs(this.arena.bounds.maxZ)) - 4.5));

    const resetOne = (f: FighterActor, x: number, yaw: number) => {
      f.position.set(x, 0, 0);
      f.velocity.set(0, 0, 0);
      f.airHeight = 0;
      f.airVelY = 0;
      f.isLevitating = false;
      f.targetAltitude = 0;
      f.facingYaw = yaw;
      f.meleeHitbox = null;
      f.actionLockTimer = 0;
      f.stunTimer = 0;
      f.knockdownTimer = 0;
      if (!f.isKO && !f.isSurrendered) {
        f.clip = 'idle';
        f.clipTime = 0;
      }
      f.rig.root.position.set(x, 0, 0);
      f.rig.root.rotation.set(0, yaw, 0);
      f.rig.pelvis.position.set(0, f.rig.basePelvisY, 0);
    };

    resetOne(f1, -span, Math.PI / 2);
    resetOne(f2, span, -Math.PI / 2);
  }

  private startSuperattackCutscene(attacker: FighterActor, defender: FighterActor): boolean {
    if (
      this.ultimateController.isActive() ||
      this.possessionCutscene ||
      this.pedroUltimateCutscene ||
      this.malakorCutscene
    ) {
      return false;
    }

    this.clearBattlePowersForCutscene();
    this.resetFightersPositionsAfterUltimate();

    const clarkBroken =
      attacker.clarkState !== null &&
      (attacker.clarkState.glassesState === 'dropped' ||
        attacker.clarkState.glassesState === 'destroyed');

    const started = this.ultimateController.start(
      {
        side: attacker.side,
        studentId: attacker.student.id,
        characterName: attacker.student.name,
        level: attacker.student.level || 1,
        maxHp: attacker.maxHp,
        hp: attacker.hp,
        rig: attacker.rig,
        pos: attacker.position,
        facing: attacker.facingYaw,
        powerId: attacker.power.id,
        clarkGlassesBroken: clarkBroken,
      },
      {
        side: defender.side,
        studentId: defender.student.id,
        characterName: defender.student.name,
        level: defender.student.level || 1,
        maxHp: defender.maxHp,
        hp: defender.hp,
        rig: defender.rig,
        pos: defender.position,
        facing: defender.facingYaw,
        powerId: defender.power.id,
      },
      this.currentArenaId,
      Math.min(Math.abs(this.arena.bounds.maxX), Math.abs(this.arena.bounds.maxZ)),
      this.graphics.quality ?? 'high',
    );

    if (started) {
      attacker.ultimateUsedThisMatch = true;
      this.emitHud();
    }
    return started;
  }

  private checkEmergencyAwakening(f: FighterActor): void {
    if (f.isKO || f.isSurrendered || f.hp <= 0) return;
    // Malakor unlocks Ultimate 2 ('Extinção dos Despertos') exclusively AFTER completing Reafirmação Suprema!
    if (f.malakorState && f.malakorState.form !== 'TRANSFORMADO') return;
    if (Ultimate2System.checkBarLossUnlock(f.ultimate2, f.hp, f.maxHp)) {
      const u2Def = Ultimate2System.getDefinition(f.student.id);
      if (f.malakorState) {
        // Keep Malakor's screen clean — never pop up giant "DESPERTAR DE EMERGÊNCIA / ULT II DESBLOQUEADA" banners!
        this.emitHud();
        return;
      }
      soundSynth.playAwakening();
      this.vfx.spawnExplosion(
        f.position.clone().setY(1.1),
        f.power.colorHex,
        '#ffffff',
        2.1,
      );
      this.emergencyAwakeningBanner = {
        side: f.side,
        fighterName: f.student.name,
        title: u2Def.title,
        colorHex: f.power.colorHex,
        timer: 2.9,
      };
      this.pushLog(
        f.student.name,
        `DESPERTAR DE EMERGÊNCIA! ${u2Def.title} pronto!`,
        'power',
      );
      this.emitHud();
    }
  }

  private startUltimate2Cutscene(attacker: FighterActor, defender: FighterActor): boolean {
    // STRICT RULE: Malakor's 2nd Superattack ('Extinção Carmesim') can ONLY execute in Transformed form!
    if (attacker.malakorState && attacker.malakorState.form !== 'TRANSFORMADO') {
      return false;
    }
    const anyCinematic =
      this.ultimateController.isActive() ||
      Boolean(this.possessionCutscene) ||
      Boolean(this.pedroUltimateCutscene) ||
      Boolean(this.malakorCutscene);
    if (
      !Ultimate2System.canActivate({
        state: attacker.ultimate2,
        attackerAlive: !attacker.isKO && !attacker.isSurrendered && attacker.hp > 0,
        defenderAlive: !defender.isKO && !defender.isSurrendered && defender.hp > 0,
        anyCinematicActive: anyCinematic,
        compatibleCombatState: true,
      })
    ) {
      return false;
    }

    this.clearBattlePowersForCutscene();
    this.resetFightersPositionsAfterUltimate();

    const u2Def = Ultimate2System.getDefinition(attacker.student.id);
    const clarkBroken =
      attacker.clarkState !== null &&
      (attacker.clarkState.glassesState === 'dropped' ||
        attacker.clarkState.glassesState === 'destroyed');

    const started = this.ultimateController.start(
      {
        side: attacker.side,
        studentId: attacker.student.id,
        characterName: attacker.student.name,
        level: attacker.student.level || 1,
        maxHp: attacker.maxHp,
        hp: attacker.hp,
        rig: attacker.rig,
        pos: attacker.position,
        facing: attacker.facingYaw,
        powerId: attacker.power.id,
        clarkGlassesBroken: clarkBroken,
      },
      {
        side: defender.side,
        studentId: defender.student.id,
        characterName: defender.student.name,
        level: defender.student.level || 1,
        maxHp: defender.maxHp,
        hp: defender.hp,
        rig: defender.rig,
        pos: defender.position,
        facing: defender.facingYaw,
        powerId: defender.power.id,
      },
      this.currentArenaId,
      Math.min(Math.abs(this.arena.bounds.maxX), Math.abs(this.arena.bounds.maxZ)),
      this.graphics.quality ?? 'high',
      {
        tier: 2,
        overrideDef: u2Def,
        fixedDamageRatio: getUltimate2DamageRatio(attacker.student.id),
      },
    );

    if (started) {
      attacker.ultimate2.ultimate2Used = true;
      attacker.ultimate2.ultimate2Active = true;
      attacker.ultimate2.ultimate2Unlocked = false;
      this.emergencyAwakeningBanner = null;
      this.emitHud();
    }
    return started;
  }

  private getEnemyTargetClone(f: FighterActor): SummonedClone | null {
    if (f.focusedCloneId === null) return null;
    const found = this.vfx.clones.find((c) => c.id === f.focusedCloneId && c.ownerSide !== f.side && c.hp > 0 && c.life > 0);
    if (!found) {
      f.focusedCloneId = null;
      return null;
    }
    return found;
  }

  private updateCloneAggro(f: FighterActor, enemy: FighterActor, dt: number): SummonedClone | null {
    f.cloneTargetTimer = Math.max(0, f.cloneTargetTimer - dt);
    const enemyClones = this.vfx.clones.filter((c) => c.ownerSide !== f.side && c.hp > 0 && c.life > 0);
    if (enemyClones.length === 0) {
      f.focusedCloneId = null;
      return null;
    }

    const current = this.getEnemyTargetClone(f);
    if (current && f.cloneTargetTimer > 0) {
      return current;
    }

    // Pick closest active enemy clone/illusion/summon
    let nearest = enemyClones[0];
    let nearestDist = f.position.distanceTo(nearest.position);
    for (let i = 1; i < enemyClones.length; i++) {
      const d = f.position.distanceTo(enemyClones[i].position);
      if (d < nearestDist) {
        nearest = enemyClones[i];
        nearestDist = d;
      }
    }

    const realDist = f.position.distanceTo(enemy.position);
    const shouldFocusDecoy =
      nearestDist <= realDist + 2.2 ||
      nearest.kind === 'clone' ||
      nearest.kind === 'summon' ||
      nearestDist <= 7.5;

    if (shouldFocusDecoy) {
      f.focusedCloneId = nearest.id;
      const intellectMitigation = Math.max(0, (f.student.attributes.inteligencia - 65) * 0.02);
      f.cloneTargetTimer =
        nearest.kind === 'illusion'
          ? Math.max(1.4, 2.8 - intellectMitigation)
          : 3.4 + Math.random() * 1.4;
      return nearest;
    }

    f.focusedCloneId = null;
    return null;
  }

  private spawnPowerDecoys(f: FighterActor, enemy: FighterActor, tech: PowerTechnique, dir: THREE.Vector3): void {
    const existingOwn = this.vfx.clones.filter((c) => c.ownerSide === f.side).length;
    if (existingOwn >= 3) return;

    const isIllusion =
      f.power.id === 'ilusionismo' || /ilus|miragem|imagem falsa/i.test(tech.name);
    const isSummon =
      !isIllusion &&
      f.power.id !== 'clonagem' &&
      (f.power.archetype === 'summon_clone' || /guardi|enxame|construto|invoc/i.test(tech.name));

    const kind: SummonKind = isIllusion ? 'illusion' : isSummon ? 'summon' : 'clone';
    const hp = kind === 'illusion' ? 24 : kind === 'summon' ? 62 : 44;
    const duration = kind === 'illusion' ? 7.2 : kind === 'summon' ? 8.2 : 7.4;
    const count =
      tech.name === 'Cerco Absoluto' || tech.name === 'Troupe de Miragens'
        ? Math.min(2, 3 - existingOwn)
        : 1;

    let firstSpawned: SummonedClone | null = null;
    for (let i = 0; i < count; i++) {
      const sideSign = i % 2 === 0 ? (Math.random() > 0.5 ? 1 : -1) : -1;
      const offset = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(1.65 * sideSign);
      const spawnPos = f.position.clone().add(offset).addScaledVector(dir, 0.9);
      this.clampToArena(spawnPos);
      const decoy = this.vfx.spawnCloneDecoy(
        f.side,
        spawnPos,
        f.power.colorHex,
        duration,
        kind,
        hp,
        kind === 'illusion' ? 'Ilusão' : kind === 'summon' ? 'Invocação' : 'Clone',
      );
      decoy.facingYaw = Math.atan2(enemy.position.x - spawnPos.x, enemy.position.z - spawnPos.z);
      if (!firstSpawned) firstSpawned = decoy;
    }

    // Immediately lure the opponent to target the freshly created clone/illusion/summon!
    if (firstSpawned && !enemy.isKO) {
      enemy.focusedCloneId = firstSpawned.id;
      enemy.cloneTargetTimer = kind === 'illusion' ? 2.6 : 3.6;
    }
  }

  private damageCloneAt(
    attacker: FighterActor,
    owner: FighterActor,
    cloneIdx: number,
    dmg: number,
    impactPos: THREE.Vector3,
    colorHex: string,
  ): void {
    const clone = this.vfx.clones[cloneIdx];
    if (!clone) return;
    let effectiveDmg = dmg;
    if (clone.kaijuRig) {
      if ((clone.kaijuMegaSequenceTimer ?? -1) >= 0) {
        effectiveDmg *= 0.4; // Super armor during 10-step Mega transformation
      } else if (clone.kaijuMega) {
        effectiveDmg /= MEGA_FORM.defenseMultiplier; // +75% resistance in Mega Evolution
      } else if ((clone.kaijuExhaustionTimer || 0) > 0) {
        effectiveDmg *= 1.15; // Temporary post-Mega exhaustion vulnerability
      }
    }
    clone.hp -= Math.max(1, effectiveDmg);
    clone.hitFlashTimer = 0.14;
    soundSynth.playHit(clone.hp <= 0);
    this.vfx.spawnImpactBurst(impactPos, colorHex, clone.hp <= 0);

    if (clone.hp <= 0) {
      const tag = clone.kaijuRig
        ? 'KAIJU DERROTADO!'
        : clone.kind === 'illusion'
        ? 'ILUSÃO!'
        : clone.kind === 'summon'
        ? 'INVOCAÇÃO QUEBRADA!'
        : 'CLONE DESTRUÍDO!';
      const popY = clone.kaijuRig
        ? (clone.kaijuMega ? MEGA_FORM.height * 0.72 : Math.max(1.1, KAIJU_FORMS[clone.kaijuStage || 0].height + 0.3))
        : 1.8;
      this.spawnFloatingText(
        clone.position.clone().setY(popY),
        tag,
        clone.kaijuRig ? KAIJU_PALETTE.electricity : '#c4b5fd',
        true,
      );
      const logMsg = clone.kaijuRig
        ? `Derrotou o ${clone.label} de ${owner.student.name}!`
        : clone.kind === 'illusion'
        ? `Atacou e desfez a ilusão de ${owner.student.name}!`
        : clone.kind === 'summon'
        ? `Destruiu a invocação de ${owner.student.name}!`
        : `Destruiu o clone de ${owner.student.name}!`;
      this.pushLog(attacker.student.name, logMsg, 'attack');
      if (attacker.focusedCloneId === clone.id) {
        attacker.focusedCloneId = null;
        attacker.cloneTargetTimer = 0;
      }
      this.vfx.removeCloneAt(cloneIdx, clone.colorHex);
    } else {
      const pushDir = clone.position.clone().sub(attacker.position).setY(0).normalize();
      if (pushDir.lengthSq() > 0.01) {
        const pushAmt = clone.kaijuRig
          ? clone.kaijuMega
            ? 0.08
            : Math.max(0.14, 0.45 - (clone.kaijuStage || 0) * 0.06)
          : 0.55;
        clone.position.addScaledVector(pushDir, pushAmt);
        this.clampToArena(clone.position);
      }
      const dmgY = clone.kaijuRig
        ? Math.max(0.85, (clone.kaijuMega ? MEGA_FORM.height * 0.6 : KAIJU_FORMS[clone.kaijuStage || 0].height * 0.85))
        : 1.65;
      this.spawnFloatingText(
        clone.position.clone().setY(dmgY),
        `${Math.round(effectiveDmg)}`,
        clone.kaijuRig ? KAIJU_PALETTE.orangeEnergy : '#93c5fd',
        false,
      );
    }
  }

  private updateProjectilesAndAreas(dt: number, f1: FighterActor, f2: FighterActor): void {
    // Projectiles
    for (let i = this.vfx.projectiles.length - 1; i >= 0; i--) {
      const p = this.vfx.projectiles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.vfx.removeProjectileAt(i);
        continue;
      }

      const attacker = p.ownerSide === 1 ? f1 : f2;
      const target = p.ownerSide === 1 ? f2 : f1;

      if (p.isHoming && !target.isKO) {
        const focusedClone = this.getEnemyTargetClone(attacker);
        const homePos = focusedClone ? focusedClone.position : target.position;
        const toT = homePos.clone().setY(1.1).sub(p.position).normalize();
        const spd = p.velocity.length();
        p.velocity.lerp(toT.multiplyScalar(spd), Math.min(1, 3.2 * dt));
      }

      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);
      p.mesh.rotation.z += dt * 10;

      if (Math.random() < 0.45) {
        this.vfx.spawnTrailParticle(p.position, p.colorHex, 0.55);
      }

      // Arena wall collision
      const b = this.arena.bounds;
      if (p.position.x < b.minX - 1 || p.position.x > b.maxX + 1 || p.position.z < b.minZ - 1 || p.position.z > b.maxZ + 1) {
        this.vfx.spawnImpactBurst(p.position, p.colorHex, false);
        this.vfx.removeProjectileAt(i);
        continue;
      }

      // Arena prop collision!
      let hitProp = false;
      for (const prop of this.arena.props) {
        if (prop.destroyed) continue;
        const dProp = Math.hypot(p.position.x - prop.position.x, p.position.z - prop.position.z);
        if (dProp <= p.radius + prop.radius && p.position.y <= prop.height + 0.35) {
          prop.hp -= p.damage;
          if (prop.movable) {
            prop.velocity.addScaledVector(p.velocity.clone().normalize(), 4.5);
          }
          if (prop.hp <= 0) {
            prop.destroyed = true;
            prop.mesh.visible = false;
            this.vfx.spawnExplosion(prop.position.clone().setY(0.7), '#fb923c', '#78716c', 1.2);
            soundSynth.playHit(true);
          } else {
            this.vfx.spawnImpactBurst(p.position, p.colorHex, false);
          }
          hitProp = true;
          break;
        }
      }
      if (hitProp) {
        this.vfx.removeProjectileAt(i);
        continue;
      }

      // Enemy Clone / Illusion / Summon intersection!
      let hitClone = false;
      for (let ci = this.vfx.clones.length - 1; ci >= 0; ci--) {
        const clone = this.vfx.clones[ci];
        if (clone.ownerSide === p.ownerSide || clone.hp <= 0) continue;
        const dClone = Math.hypot(p.position.x - clone.position.x, p.position.z - clone.position.z);
        if (dClone <= p.radius + clone.radius + 0.08) {
          this.damageCloneAt(attacker, target, ci, p.damage, p.position.clone(), p.colorHex);
          this.vfx.spawnExplosion(p.position, p.colorHex, attacker.power.secondaryHex, 0.75);
          hitClone = true;
          break;
        }
      }
      if (hitClone) {
        this.vfx.removeProjectileAt(i);
        continue;
      }

      // Fighter hurtbox intersection!
      const dTarget = Math.hypot(p.position.x - target.position.x, p.position.z - target.position.z);

      // Prof. Jack's Mugen Infinity stops incoming projectiles in mid-air before they can touch him!
      if (target.infinityTimer > 0 && dTarget <= p.radius + 1.45 && !target.isKO) {
        const attackerMalakorBypass =
          getMalakorResistanceForType(attacker.malakorState, 'espacial') >= 0.55;
        if (!attackerMalakorBypass) {
          this.vfx.spawnImpactBurst(p.position.clone(), '#38bdf8', false);
          this.spawnFloatingText(target.position.clone().setY(2.05), 'INFINITO!', '#7dd3fc', false);
          soundSynth.playBlock();
          this.vfx.removeProjectileAt(i);
          continue;
        }
      }

      const malakorRadiusBonus = target.malakorState?.form === 'TRANSFORMADO' ? 0.28 : 0;
      if (dTarget <= p.radius + 0.58 + target.muscleStage * 0.12 + malakorRadiusBonus && !target.isKO) {
        attacker.powerHits += 1;
        this.applyHit(
          attacker,
          target,
          p.position.clone(),
          p.damage,
          p.knockback,
          p.techniqueName,
          p.damage > 26,
          p.colorHex,
          p.effectTag,
        );
        if (p.techniqueName === 'Explosão Nuclear') {
          // Massive multi-ring nuclear detonation shockwave + thermal crater field!
          this.vfx.spawnExplosion(p.position, '#ffffff', '#fef08a', 2.4);
          this.vfx.spawnExplosion(p.position.clone().add(new THREE.Vector3(0, 1.1, 0)), '#f97316', '#ef4444', 1.95);
          this.vfx.spawnAreaField({
            ownerSide: attacker.side,
            techniqueName: 'Explosão Nuclear',
            position: p.position.clone(),
            radius: 3.6,
            damagePerTick: 12,
            duration: 1.8,
            colorHex: '#f97316',
            secondaryHex: '#fef08a',
            effectTag: 'none',
          });
          this.cameraShake = 0.65;
          this.crowdExcitement = 1.0;
          soundSynth.playHit(true);
        } else {
          this.vfx.spawnExplosion(p.position, p.colorHex, attacker.power.secondaryHex, 0.85);
        }
        this.vfx.removeProjectileAt(i);
      }
    }

    // Area control fields
    for (const field of this.vfx.areaFields) {
      field.tickTimer -= dt;
      if (field.tickTimer <= 0) {
        field.tickTimer = 0.55;
        const attacker = field.ownerSide === 1 ? f1 : f2;
        const target = field.ownerSide === 1 ? f2 : f1;
        const d = Math.hypot(field.position.x - target.position.x, field.position.z - target.position.z);
        if (d <= field.radius + 0.45 && !target.isKO) {
          attacker.powerHits += 1;
          this.applyHit(
            attacker,
            target,
            target.position.clone().setY(1.0),
            field.damagePerTick,
            field.effectTag === 'pull' ? -4.5 : 3.2,
            field.techniqueName,
            !field.hitInstantDone && field.damagePerTick > 16,
            attacker.power.colorHex,
            field.effectTag,
          );
          field.hitInstantDone = true;
        }
        // Area fields also damage enemy clones/illusions/summons inside the blast!
        for (let ci = this.vfx.clones.length - 1; ci >= 0; ci--) {
          const clone = this.vfx.clones[ci];
          if (clone.ownerSide === field.ownerSide || clone.hp <= 0) continue;
          const dc = Math.hypot(field.position.x - clone.position.x, field.position.z - clone.position.z);
          if (dc <= field.radius + clone.radius) {
            this.damageCloneAt(attacker, target, ci, field.damagePerTick, clone.position.clone().setY(1.0), attacker.power.colorHex);
          }
        }
      }
    }

    // Active clones, illusions & summons:
    // 1) If enemy clones, illusions or summons exist, duel EACH OTHER directly!
    // 2) Otherwise chase, face, and harass the opposing fighter.
    for (let ci = this.vfx.clones.length - 1; ci >= 0; ci--) {
      const clone = this.vfx.clones[ci];
      if (!clone || clone.hp <= 0 || clone.life <= 0) continue;

      const attacker = clone.ownerSide === 1 ? f1 : f2;
      const target = clone.ownerSide === 1 ? f2 : f1;

      // Search for nearest opposing clone, illusion, or summon to duel!
      let rivalIdx = -1;
      let bestRivalDist = Infinity;
      for (let oi = 0; oi < this.vfx.clones.length; oi++) {
        const other = this.vfx.clones[oi];
        if (!other || other.ownerSide === clone.ownerSide || other.hp <= 0 || other.life <= 0) continue;
        const dr = Math.hypot(other.position.x - clone.position.x, other.position.z - clone.position.z);
        if (dr < bestRivalDist) {
          bestRivalDist = dr;
          rivalIdx = oi;
        }
      }

      // Pause Kaiju autonomous movement during the 10-step real-time Mega transformation!
      if (clone.kaijuRig && (clone.kaijuMegaSequenceTimer ?? -1) >= 0) {
        continue;
      }

      if (rivalIdx !== -1) {
        const rival = this.vfx.clones[rivalIdx];
        const toRival = rival.position.clone().sub(clone.position).setY(0);
        const dR = toRival.length();
        if (dR > 0.05) {
          clone.facingYaw = Math.atan2(toRival.x, toRival.z);
        }
        const isKaiju = Boolean(clone.kaijuRig);
        const kStage = clone.kaijuStage || 0;
        const kForm = KAIJU_FORMS[kStage];
        const kMega = Boolean(clone.kaijuMega);
        const kExhausted = (clone.kaijuExhaustionTimer || 0) > 0;
        const kHeight = kMega ? MEGA_FORM.height : kForm.height;
        const kAtkMult = kMega ? MEGA_FORM.attackMultiplier : kExhausted ? 0.75 : 1.0;
        const kSpdMult = kMega ? MEGA_FORM.speedMultiplier : kExhausted ? 0.65 : 1.0;
        const duelReach = isKaiju ? clone.radius + rival.radius + 0.72 : 1.32;
        const moveSpd = isKaiju
          ? (4.7 + (5 - kStage) * 0.14) * kSpdMult
          : clone.kind === 'illusion'
          ? 5.2
          : clone.kind === 'summon'
          ? 4.8
          : 4.9;

        if (isKaiju && dR > duelReach + 1.8 && dR < 11.5 && (clone.kaijuLightningCooldown || 0) <= 0) {
          clone.kaijuLightningCooldown = kMega ? 2.0 : 3.1;
          this.vfx.setKaijuClip(clone, 'shock_shot', 0.5);
          const mouthY = Math.max(0.28, kHeight * 0.78);
          const origin = clone.position.clone().setY(mouthY);
          const boltDir = rival.position.clone().setY(1.0).sub(origin).normalize();
          this.vfx.spawnProjectile({
            ownerSide: clone.ownerSide,
            techniqueName: kMega ? 'Mega Raio Kaiju' : 'Rajada Elétrica',
            origin: origin.addScaledVector(boltDir, clone.radius * 0.75),
            direction: boltDir,
            speed: 16.8,
            radius: kMega ? 0.54 : 0.34,
            damage: kForm.lightningDmg * kAtkMult,
            knockback: 5.5,
            colorHex: KAIJU_PALETTE.electricity,
            secondaryHex: KAIJU_PALETTE.orangeEnergy,
            maxLife: 1.5,
            effectTag: 'shock',
            shape: 'spear',
            spearLength: kMega ? 2.3 : 1.65,
          });
        } else if (dR > duelReach) {
          clone.position.addScaledVector(toRival.normalize(), moveSpd * dt);
          this.clampToArena(clone.position);
          if (isKaiju) {
            clone.kaijuMoving = true;
            clone.kaijuRunning = dR > duelReach + 2.4;
          }
        } else if (clone.attackCooldown <= 0) {
          clone.attackCooldown = isKaiju ? (kMega ? 0.8 : 1.0) : clone.kind === 'illusion' ? 0.95 : 1.05;
          if (isKaiju) {
            const duelClips: KaijuAnimClip[] = ['bite', 'claw', 'punch', 'tail'];
            this.vfx.setKaijuClip(clone, duelClips[Math.floor(Math.random() * duelClips.length)], 0.5);
          }
          const duelDmg = isKaiju
            ? kForm.meleeDmg * kAtkMult
            : clone.kind === 'summon'
            ? 20
            : clone.kind === 'clone'
            ? 16
            : 13;
          const clashPos = rival.position.clone().lerp(clone.position, 0.35).setY(isKaiju ? Math.max(0.45, kHeight * 0.45) : 1.1);
          if (dR > 0.05) {
            rival.position.addScaledVector(toRival.normalize(), isKaiju ? 0.65 : 0.42);
            this.clampToArena(rival.position);
          }
          this.damageCloneAt(attacker, target, rivalIdx, duelDmg, clashPos, isKaiju ? KAIJU_PALETTE.electricity : clone.colorHex);
          this.vfx.spawnImpactBurst(clashPos, clone.colorHex, isKaiju);
          if (ci >= this.vfx.clones.length) continue;
        }
        continue;
      }

      // No rival summons/clones/illusions — engage opposing main fighter!
      const toT = target.position.clone().sub(clone.position).setY(0);
      const d = toT.length();
      if (d > 0.05) {
        clone.facingYaw = Math.atan2(toT.x, toT.z);
      }

      if (clone.kaijuRig) {
        const kStage = clone.kaijuStage || 0;
        const kForm = KAIJU_FORMS[kStage];
        const kMega = Boolean(clone.kaijuMega);
        const kExhausted = (clone.kaijuExhaustionTimer || 0) > 0;
        const kHeight = kMega ? MEGA_FORM.height : kForm.height;
        const kAtkMult = kMega ? MEGA_FORM.attackMultiplier : kExhausted ? 0.75 : 1.0;
        const kSpdMult = kMega ? MEGA_FORM.speedMultiplier : kExhausted ? 0.65 : 1.0;
        const meleeReach = 1.2 + clone.radius * 0.85;
        const kMoveSpd = (4.65 + (5 - kStage) * 0.14) * kSpdMult;

        // Kaiju uses BOTH melee bite/claw/punch/tail strikes AND electric lightning autonomously!
        if (d >= meleeReach + 1.6 && d <= 12.5 && (clone.kaijuLightningCooldown || 0) <= 0 && !target.isKO) {
          clone.kaijuLightningCooldown = kMega ? 1.95 : 3.15;
          const useBreath = kMega || kStage >= 5;
          this.vfx.setKaijuClip(clone, useBreath ? 'breath' : 'shock_shot', useBreath ? 0.68 : 0.5);
          const mouthY = Math.max(0.28, kHeight * 0.78);
          const origin = clone.position.clone().setY(mouthY);
          const boltDir = target.position.clone().setY(1.05).sub(origin).normalize();
          this.vfx.spawnProjectile({
            ownerSide: clone.ownerSide,
            techniqueName: kMega ? 'Descarga Voltaica Mega' : useBreath ? 'Sopro Elétrico' : 'Choque do Kaiju',
            origin: origin.addScaledVector(boltDir, clone.radius * 0.78),
            direction: boltDir,
            speed: kMega ? 18.5 : 15.8,
            radius: kMega ? 0.54 : 0.3 + kStage * 0.04,
            damage: kForm.lightningDmg * 0.85 * kAtkMult,
            knockback: kMega ? 8.8 : 5.0 + kStage * 0.55,
            colorHex: KAIJU_PALETTE.electricity,
            secondaryHex: KAIJU_PALETTE.orangeEnergy,
            maxLife: 1.65,
            effectTag: 'shock',
            shape: 'spear',
            spearLength: kMega ? 2.4 : 1.4 + kStage * 0.16,
          });
          this.vfx.spawnImpactBurst(origin, KAIJU_PALETTE.electricity, false);
        } else if (d > meleeReach) {
          clone.position.addScaledVector(toT.normalize(), kMoveSpd * dt);
          this.clampToArena(clone.position);
          clone.kaijuMoving = true;
          clone.kaijuRunning = d > meleeReach + 2.6;
        } else if (clone.attackCooldown <= 0 && !target.isKO) {
          clone.attackCooldown = kMega ? 0.88 : 1.18;
          const strikePool: { clip: KaijuAnimClip; label: string }[] = kMega
            ? [
                { clip: 'punch', label: 'Punho do Trovão' },
                { clip: 'claw', label: 'Garras Voltaicas Mega' },
                { clip: 'tail', label: 'Cauda Mega Trovão' },
              ]
            : kStage >= 3
            ? [
                { clip: 'punch', label: 'Punho Elétrico' },
                { clip: 'tail', label: 'Chicote de Cauda' },
                { clip: 'claw', label: 'Garras Elétricas' },
              ]
            : [
                { clip: 'bite', label: 'Mordida Elétrica' },
                { clip: 'claw', label: 'Arranhão Eletrificado' },
              ];
          const chosenStrike = strikePool[Math.floor(Math.random() * strikePool.length)];
          this.vfx.setKaijuClip(clone, chosenStrike.clip, 0.52);
          const meleeDmg = kForm.meleeDmg * 0.88 * kAtkMult;
          this.applyHit(
            attacker,
            target,
            target.position.clone().setY(1.1),
            meleeDmg,
            kMega ? 9.2 : 4.2 + kStage * 0.65,
            chosenStrike.label,
            kMega || kStage >= 3,
            KAIJU_PALETTE.electricity,
            kMega || kStage >= 3 ? 'shock' : 'none',
          );
          if (kMega || kStage >= 4) {
            this.cameraShake = Math.max(this.cameraShake, kMega ? 0.32 : 0.16);
          }
        }
        continue;
      }

      if (d > 1.55) {
        clone.position.addScaledVector(toT.normalize(), (clone.kind === 'illusion' ? 4.6 : 4.2) * dt);
        this.clampToArena(clone.position);
      } else if (clone.attackCooldown <= 0 && !target.isKO) {
        clone.attackCooldown = 1.45;
        if (clone.kind === 'illusion') {
          // Illusions feint visually to bait attacks and disorient the target
          this.vfx.spawnImpactBurst(target.position.clone().setY(1.2), clone.colorHex, false);
        } else {
          this.applyHit(
            attacker,
            target,
            target.position.clone().setY(1.1),
            clone.kind === 'summon' ? 13 : 10,
            2.4,
            clone.kind === 'summon' ? 'Ataque de Invocação' : 'Ataque de Clone',
            false,
            attacker.power.colorHex,
            'none',
          );
        }
      }
    }
  }

  private applyHit(
    attacker: FighterActor,
    defender: FighterActor,
    impactPos: THREE.Vector3,
    rawDamage: number,
    knockback: number,
    techniqueName: string,
    isHeavy: boolean,
    colorHex: string,
    effectTag: string,
    isUltimateInitiator = false,
  ): void {
    if (defender.isKO || defender.isSurrendered) return;

    const failUltimateInitiator = () => {
      if (isUltimateInitiator) {
        attacker.ultimateRetryCooldown = ULTIMATE_AI_RULES.missRetryCooldownSeconds;
      }
    };

    // 0. Maike strict attack rule: cannot deal damage while intangible or mid-transformation!
    if (attacker.maikeState && !canDealDamage(attacker.maikeState)) {
      failUltimateInitiator();
      return;
    }

    // 0.5 If the attacker is currently trapped inside defender's Dimensional Prison, their attacks strike & break the prison!
    if (
      defender.maikeState?.trappedOpponent?.targetId === attacker.student.id &&
      defender.maikeState.trappedOpponent.prison &&
      !defender.maikeState.trappedOpponent.prison.destroyed
    ) {
      failUltimateInitiator();
      const broken = damageDimensionalPrison(defender.maikeState, rawDamage);
      this.vfx.spawnImpactBurst(attacker.position.clone().setY(1.2), '#e040ff', true);
      soundSynth.playBlock();
      if (broken) {
        this.vfx.spawnExplosion(attacker.position.clone().setY(1.2), '#e040ff', '#ffffff', 1.8);
        this.spawnFloatingText(attacker.position.clone().setY(2.2), 'PRISÃO QUEBRADA!', '#34d399', true);
        this.pushLog(attacker.student.name, 'Destruiu a Prisão Dimensional e escapou de volta para a arena!', 'attack');
      } else {
        const rem = Math.round(defender.maikeState.trappedOpponent?.prison?.hp ?? 0);
        this.spawnFloatingText(attacker.position.clone().setY(2.0), `PRISÃO ${rem} HP`, '#e040ff', false);
      }
      return;
    }

    // 1. Maike Kamui-style TRUE COLLISION INTANGIBILITY & Uninterruptible 5s Transformation Barrier
    if (defender.maikeState) {
      if (defender.maikeState.isTransforming) {
        failUltimateInitiator();
        this.vfx.spawnImpactBurst(impactPos, '#a000ff', false);
        this.spawnFloatingText(
          impactPos.clone().setY(2.4),
          'POSSESSÃO EM CURSO!',
          '#f080ff',
          false,
        );
        soundSynth.playDodge();
        return;
      }
      const attackerInVoid = defender.maikeState.trappedOpponent?.targetId === attacker.student.id;
      const attackDimension = attackerInVoid ? 'void' : 'arena';
      if (!canReceiveHit(defender.maikeState, attackDimension, 'torso')) {
        failUltimateInitiator();
        this.vfx.spawnImpactBurst(impactPos, '#e040ff', false);
        this.spawnFloatingText(
          impactPos.clone().setY(defender.maikeState.form === 'titan' ? 3.4 : 1.9),
          'INTANGÍVEL · ATRAVESSOU!',
          '#e040ff',
          false,
        );
        soundSynth.playDodge();
        return;
      }
    }

    // 1b. Legacy Intangibility, Mugen Infinity & Dodge invulnerability check
    if (defender.intangibleTimer > 0) {
      failUltimateInitiator();
      this.vfx.spawnImpactBurst(impactPos, '#e879f9', false);
      soundSynth.playDodge();
      return;
    }

    // Prof. Jack's Mugen Infinity halts incoming attacks unless Malakor has adapted to Spatial power (>= 55%)!
    if (defender.infinityTimer > 0) {
      const attackerMalakorBypass =
        getMalakorResistanceForType(attacker.malakorState, 'espacial') >= 0.55;
      if (!attackerMalakorBypass) {
        failUltimateInitiator();
        this.vfx.spawnImpactBurst(impactPos, '#38bdf8', false);
        this.spawnFloatingText(impactPos.clone().setY(1.9), 'MUGEN: INFINITO', '#7dd3fc', false);
        soundSynth.playBlock();
        // Gently repel close melee attacker while Infinity is up
        const repel = attacker.position.clone().sub(defender.position).setY(0);
        if (repel.lengthSq() > 0.01) {
          attacker.velocity.addScaledVector(repel.normalize(), 4.5);
        }
        // Studying spatial distortion advances ONLY Malakor's 'espacial' adaptation!
        if (attacker.malakorState) {
          registerMalakorIncomingHit(attacker.malakorState, {
            damageType: 'espacial',
            effectiveDamage: Math.max(8, attacker.maxHp * 0.03),
            maxHp: attacker.maxHp,
            newHp: attacker.hp,
            matchTime: this.matchElapsed,
            isHeavy: false,
            bonusMultiplier: 0.7,
          });
        }
        return;
      }
    }

    const probDodge =
      defender.power.id === 'manipulacao_probabilidades' && defender.speedBuffTimer > 0 && Math.random() < 0.35;
    if (defender.dodgeInvulnTimer > 0 || probDodge) {
      failUltimateInitiator();
      this.spawnFloatingText(impactPos.clone().setY(1.75), 'ESQUIVA', '#38bdf8', false);
      soundSynth.playDodge();
      return;
    }

    // 2. Counter-attack window check (including Malakor's Adaptive Counter / Predador Adaptativo!)
    if (defender.malakorState && defender.malakorState.counterWindowTimer > 0 && !isUltimateInitiator) {
      const m = defender.malakorState;
      m.counterWindowTimer = 0;
      setMalakorExpression(m, 'sorriso_sombrio', 1.4);
      const dmgType = classifyMalakorDamageType({
        techniqueName,
        attackerPowerId: attacker.power.id,
        attackerPowerName: attacker.power.name,
        isPowerHit: effectTag !== 'melee' && effectTag !== 'physical',
        effectTag,
      });
      registerMalakorIncomingHit(m, {
        damageType: dmgType,
        effectiveDamage: rawDamage * 0.5,
        maxHp: defender.maxHp,
        newHp: defender.hp,
        matchTime: this.matchElapsed,
        isHeavy,
        bonusMultiplier: 1.4,
      });
      soundSynth.playBlock();
      this.vfx.spawnExplosion(impactPos, '#dc2626', '#7e22ce', 1.25);
      this.startMeleeAttack(defender, attacker, defender.position.distanceTo(attacker.position));
      this.pushLog(
        defender.student.name,
        `Contra-Ataque Adaptativo leu ${techniqueName} (${MALAKOR_DAMAGE_TYPE_LABELS[dmgType]})!`,
        'defense',
      );
      return;
    }

    if (defender.counterWindowTimer > 0) {
      failUltimateInitiator();
      defender.counterWindowTimer = 0;
      if (defender.power.id === 'absorcao_cinetica') {
        defender.kineticCharge = Math.min(50, defender.kineticCharge + rawDamage * 0.9);
      }
      this.spawnFloatingText(impactPos.clone().setY(1.85), 'CONTRA-ATAQUE!', '#facc15', true);
      soundSynth.playBlock();
      this.vfx.spawnImpactBurst(impactPos, '#facc15', true);
      this.startMeleeAttack(defender, attacker, defender.position.distanceTo(attacker.position));
      this.pushLog(defender.student.name, `Aparou ${techniqueName} e contra-atacou!`, 'defense');
      return;
    }

    // 2.2 Superattack Initiator Hit Confirmation:
    // If defender is actively blocking/shielded -> initiator is blocked (cutscene does NOT trigger!).
    // Otherwise -> clean confirmed hit immediately launches the 3D Storm 3 Superattack cutscene!
    if (isUltimateInitiator) {
      const blockedByGuard =
        defender.clip === 'block' ||
        defender.shieldTimer > 0 ||
        (defender.metalShieldTimer > 0 && defender.metalShieldHp > 0);
      if (blockedByGuard) {
        failUltimateInitiator();
        soundSynth.playBlock();
        this.vfx.spawnImpactBurst(impactPos, '#94a3b8', false);
        return;
      }
      if (this.startSuperattackCutscene(attacker, defender)) {
        return;
      }
      failUltimateInitiator();
      return;
    }

    // 2.5 Pedro L's 3D Magnetic Shield (70% physical / 40% energy reduction, impact ripple & breakable — NEVER invulnerable!)
    let shieldPassThroughDmg = rawDamage;
    if (defender.metalShieldTimer > 0 && defender.metalShieldHp > 0) {
      const isEnergyHit = effectTag !== '' && effectTag !== 'melee' && effectTag !== 'physical';
      const reduction = getPedroLShieldReduction(
        defender.student.level || 1,
        isEnergyHit,
        defender.pedroPlanetaryTimer > 0,
      );
      const absorbed = Math.min(defender.metalShieldHp, rawDamage * reduction);
      defender.metalShieldHp = Math.max(0, defender.metalShieldHp - absorbed);
      shieldPassThroughDmg = Math.max(2, rawDamage - absorbed);
      if (defender.rig.pedroLRig) {
        defender.rig.pedroLRig.state.shieldImpactRipple = 1.0;
      }
      soundSynth.playBlock();
      this.vfx.spawnImpactBurst(impactPos, '#00d8ff', true);
      if (defender.metalShieldHp <= 0) {
        defender.metalShieldTimer = 0;
        this.vfx.spawnExplosion(defender.position.clone().setY(defender.airHeight + 1.1), '#94a3b8', '#00d8ff', 1.15);
        this.pushLog(attacker.student.name, `Quebrou o Escudo Magnético de ${defender.student.name}!`, 'attack');
      } else {
        this.pushLog(
          defender.student.name,
          `Escudo Magnético absorveu ${Math.round(reduction * 100)}% de ${techniqueName}!`,
          'defense',
        );
      }
    }

    // 3. Block / Shield reduction
    const isCondensedLance =
      techniqueName === 'Lança de Ferro Condensado' ||
      techniqueName === 'Ponta de Ferro Líquido' ||
      techniqueName === 'Ponta Incandescente Suprema';
    const isBlocking = defender.clip === 'block' || defender.shieldTimer > 0;
    let dmg = shieldPassThroughDmg;
    let malakorAdaptBonus = 1.0;
    const incomingMalakorType = defender.malakorState
      ? classifyMalakorDamageType({
          techniqueName,
          attackerPowerId: attacker.power.id,
          attackerPowerName: attacker.power.name,
          isPowerHit: effectTag !== 'melee' && effectTag !== 'physical',
          effectTag,
        })
      : null;
    const malakorTypeRes =
      defender.malakorState && incomingMalakorType
        ? getMalakorResistanceForType(defender.malakorState, incomingMalakorType)
        : 0;

    // Malakor Absorption & Conversion / Absorção Suprema active defensive posture!
    if (defender.malakorState && defender.malakorState.absorptionWindowTimer > 0 && !isCondensedLance) {
      const m = defender.malakorState;
      const isSupreme = m.absorptionSupreme;
      dmg *= isSupreme ? 0.35 : 0.45;
      defender.energy = Math.min(defender.maxEnergy, defender.energy + (isSupreme ? 24 : 18));
      m.absorbedBuffTimer = 6.0;
      m.absorbedAttackMult = isSupreme ? 1.32 : 1.24;
      malakorAdaptBonus = 1.75;
      m.absorptionWindowTimer = Math.max(0, m.absorptionWindowTimer - 1.1);
      setMalakorExpression(m, 'sorriso_arrogante', 1.2);
      this.vfx.spawnExplosion(impactPos, '#dc2626', '#9333ea', isSupreme ? 1.45 : 1.05);
      if (isSupreme && defender.position.distanceTo(attacker.position) < 4.5) {
        const pushBack = attacker.position.clone().sub(defender.position).setY(0).normalize();
        if (pushBack.lengthSq() > 0.01) {
          attacker.velocity.addScaledVector(pushBack, 8.5);
        }
        attacker.hp = Math.max(1, attacker.hp - Math.round(rawDamage * 0.25));
      }
      this.pushLog(
        defender.student.name,
        isSupreme
          ? `Absorção Suprema converteu ${techniqueName} em energia e pulso carmesim!`
          : `Absorção e Conversão reduziu e assimilou ${techniqueName}!`,
        'defense',
      );
    }

    if (!isCondensedLance) {
      if (attacker.shadowArmorTimer > 0) dmg *= 1.18;
      if (attacker.pedroArmorTimer > 0) dmg *= attacker.pedroArmorSupreme ? 1.32 : 1.2;
      if (attacker.gateStage > 0) dmg *= 1 + attacker.gateStage * 0.08;
      if (attacker.malakorState && attacker.malakorState.absorbedBuffTimer > 0) {
        dmg *= attacker.malakorState.absorbedAttackMult;
      }

      const durMitigation = 1 - defender.student.attributes.durabilidade * 0.0032;
      dmg *= Math.max(0.55, durMitigation);

      if (defender.armorBuffTimer > 0) dmg *= 0.76;
      if (defender.pedroArmorTimer > 0) {
        dmg *= defender.pedroArmorSupreme ? 0.62 : 0.72;
        defender.pedroArmorDamage = Math.min(1, defender.pedroArmorDamage + 0.16);
      }
      if (defender.shadowArmorTimer > 0) dmg *= 0.68;
      if (defender.beastForm === 'panda' || defender.beastForm === 'rhino') dmg *= 0.72;
      else if (defender.beastForm === 'gorilla' || defender.beastForm === 'trex') dmg *= 0.84;
      if (defender.muscleStage > 0) dmg *= Math.max(0.48, 1 - defender.muscleStage * 0.13);
      if (defender.adaptationStacks > 0) dmg *= Math.max(0.55, 1 - defender.adaptationStacks * 0.09);

      // Mistushi Angelic Pact: +60% Resistance (non-stacking: incoming dmg / 1.60)!
      if (defender.power.id === 'vinculo_pactual' && defender.mistushiPact === 'angel') {
        const aMastery = this.getMistushiMastery(defender.student.level || 1);
        dmg /= 1.6 + aMastery.pactScaleBonus;
      }

      // Maike: Non-stacking 3x Resistance in 5.00m Titã do Vazio form OR equipped shield defense bonus!
      if (defender.maikeState) {
        if (defender.maikeState.form === 'titan') {
          dmg /= MAIKE_CONFIG.titanMultipliers.defense;
        } else {
          const eq = getEquipmentById(defender.maikeState.equippedItemId);
          if (eq && eq.defenseBonus > 1.0) {
            dmg /= eq.defenseBonus;
          }
        }
      }

      // Malakor Independent Damage-Type Resistance + Base Defense Evolution (60% cap Human / 90% cap Transformed)
      if (defender.malakorState) {
        dmg /= getMalakorBaseDefenseDivisor(defender.malakorState);
        if (malakorTypeRes > 0) {
          dmg *= 1 - malakorTypeRes;
        }
      }

      // Nexus Passive 2 (Armadura Primordial): bone-obsidian plates reduce damage & flash fracture sparks
      if (defender.student.id === 'nexus') {
        dmg *= 0.86;
        if (defender.rig.primordialRig?.nexusRework) {
          defender.rig.primordialRig.nexusRework.armorCrackFlash = 1.0;
        }
        if (isHeavy) {
          this.vfx.spawnImpactBurst(impactPos, '#c084fc', false);
        }
      }
    }

    if (isBlocking) {
      const guardRatio = defender.shieldTimer > 0 ? 0.24 : 0.38;
      dmg *= guardRatio;
      const blockedDmg = Math.max(1, Math.round(dmg));
      defender.hp = Math.max(1, defender.hp - blockedDmg);
      if (defender.power.id === 'absorcao_cinetica') {
        defender.kineticCharge = Math.min(50, defender.kineticCharge + rawDamage * 0.55);
        defender.energy = Math.min(defender.maxEnergy, defender.energy + 8);
      }
      if (defender.malakorState && incomingMalakorType) {
        const res = registerMalakorIncomingHit(defender.malakorState, {
          damageType: incomingMalakorType,
          effectiveDamage: blockedDmg,
          maxHp: defender.maxHp,
          newHp: defender.hp,
          matchTime: this.matchElapsed,
          isHeavy,
          bonusMultiplier: 0.65 * malakorAdaptBonus,
        });
        if (res.shouldTransformNow) {
          this.tryTriggerMalakorReafirmacao(defender);
        }
      }
      soundSynth.playBlock();
      this.vfx.spawnImpactBurst(impactPos, '#38bdf8', false);
      this.spawnFloatingText(impactPos.clone().setY(1.7), `BLOQ ${blockedDmg}`, '#93c5fd', false);
    } else {
      // Critical hit calculation (Condensed Lance already delivers exact 80% max HP!)
      const critChance =
        0.07 +
        attacker.student.attributes.precisao * 0.0014 +
        (attacker.ai.memory.discoveredWeakness ? 0.1 : 0) +
        (attacker.power.id === 'manipulacao_probabilidades' ? 0.12 : 0);
      const isCrit = isCondensedLance || Math.random() < critChance;
      if (isCrit && !isCondensedLance) dmg *= 1.45;

      const finalDmg = Math.max(2, Math.round(dmg));
      defender.hp = Math.max(0, defender.hp - finalDmg);
      attacker.damageDealt += finalDmg;
      attacker.comboCount += 1;
      attacker.comboResetTimer = 2.6;

      // Apply elemental / status debuffs (resisted when Malakor has adapted to this specific damage type!)
      const appliedDebuff =
        effectTag === 'freeze' || effectTag === 'slow' || effectTag === 'gravity' || effectTag === 'blind';
      if (malakorTypeRes < 0.45) {
        if (effectTag === 'freeze' || effectTag === 'slow' || effectTag === 'gravity') {
          defender.slowDebuffTimer = 2.6;
        } else if (effectTag === 'blind') {
          defender.blindDebuffTimer = 2.8;
        }
      }

      // Apply physical knockback (heavier muscle mass & Transformed/Adapted Malakor resist being thrown!)
      const pushDir = defender.position.clone().sub(attacker.position).setY(0).normalize();
      if (pushDir.lengthSq() < 0.01) pushDir.set(1, 0, 0);
      const kbResist =
        (defender.muscleStage > 0 ? Math.max(0.35, 1 - defender.muscleStage * 0.15) : 1.0) *
        (defender.malakorState?.form === 'TRANSFORMADO' ? 0.52 : malakorTypeRes >= 0.45 ? 0.68 : 1.0);
      defender.velocity.addScaledVector(pushDir, knockback * kbResist);

      const resistsStun =
        defender.muscleStage >= 4 ||
        (defender.malakorState?.form === 'TRANSFORMADO' && malakorTypeRes >= 0.55) ||
        malakorTypeRes >= 0.72;
      if (isHeavy || isCrit) {
        this.crowdExcitement = Math.min(1.0, this.crowdExcitement + 0.55);
        if (!resistsStun) {
          defender.stunTimer = 0.42;
          if (isHeavy && Math.random() < 0.38) {
            defender.knockdownTimer = 0.85;
            defender.airVelY = 3.2;
          }
        }
        this.hitStopTimer = 0.055;
        this.cameraShake = isCrit ? 0.42 : 0.28;
        if (isCrit && this.cameraMode === 'cinematic') {
          this.cinematicZoomTimer = 0.45;
          this.cinematicTarget.copy(impactPos);
        }
      } else {
        this.crowdExcitement = Math.min(1.0, this.crowdExcitement + 0.2);
        if (!resistsStun) {
          defender.stunTimer = 0.2;
        }
        this.cameraShake = 0.12;
      }

      // Malakor Adaptive Evolution registration & STRICT 1st-bar Reafirmação Suprema trigger!
      if (defender.malakorState && incomingMalakorType && !defender.isKO) {
        const res = registerMalakorIncomingHit(defender.malakorState, {
          damageType: incomingMalakorType,
          effectiveDamage: finalDmg,
          maxHp: defender.maxHp,
          newHp: defender.hp,
          matchTime: this.matchElapsed,
          isHeavy: isHeavy || isCrit,
          appliedDebuff,
          bonusMultiplier: malakorAdaptBonus,
        });
        if (res.stageIncreased) {
          this.vfx.spawnImpactBurst(defender.position.clone().setY(1.4), '#dc2626', true);
          this.pushLog(
            defender.student.name,
            `Cicatrizes atingiram Estágio ${res.newStage}/5! Resistência a ${MALAKOR_DAMAGE_TYPE_LABELS[res.damageType]}: ${res.newTypeResistancePct}%`,
            'power',
          );
        }
        if (res.shouldTransformNow) {
          this.tryTriggerMalakorReafirmacao(defender);
        }
      }

      soundSynth.playHit(isHeavy || isCrit);
      this.vfx.spawnImpactBurst(impactPos, colorHex, isHeavy || isCrit);

      // Progressive Arena Destruction & Elemental Power ↔ Environment Reactions
      const atkPid = attacker.power.id;
      const atkEnv = attacker.power.environmentBonus;
      if (isHeavy || isCrit || finalDmg >= 34) {
        const kaijuScale = attacker.power.id === 'vinculo_kaiju' ? 1.55 : attacker.clarkState ? 1.35 : 1.0;
        const decalRad = THREE.MathUtils.clamp((0.85 + finalDmg / 65) * kaijuScale, 0.85, 2.8);
        if (atkEnv === 'heat' || effectTag === 'burn' || atkPid.includes('fogo') || atkPid.includes('piro') || atkPid.includes('lava')) {
          this.arena.spawnImpactDecal?.(defender.position.x, defender.position.z, decalRad, 'scorch');
          // Ignite nearby flammable wooden crates / benches / planters!
          for (const prop of this.arena.props) {
            if (!prop.destroyed && prop.flammable && prop.position.distanceTo(defender.position) < 4.2) {
              prop.burningTimer = Math.max(prop.burningTimer || 0, 4.5);
            }
          }
        } else if (atkEnv === 'cold' || effectTag === 'freeze' || atkPid.includes('gelo') || atkPid.includes('crio')) {
          this.arena.spawnImpactDecal?.(defender.position.x, defender.position.z, decalRad * 1.15, 'ice');
        } else if (atkPid === 'dominio_dimensional' || atkPid.includes('vazio')) {
          this.arena.spawnImpactDecal?.(defender.position.x, defender.position.z, decalRad, 'void_rift');
        } else if (atkPid.includes('espaco') || atkPid.includes('teleporte') || atkPid.includes('gravidade')) {
          this.arena.spawnImpactDecal?.(defender.position.x, defender.position.z, decalRad, 'spatial_warp');
        } else {
          this.arena.spawnImpactDecal?.(defender.position.x, defender.position.z, decalRad, 'crater');
        }
        this.arena.spawnDebrisBurst?.(
          defender.position.x,
          0.45,
          defender.position.z,
          atkEnv === 'cold' ? '#bae6fd' : '#78716c',
          isCrit ? 8 : 5,
        );
      }

      this.spawnFloatingText(
        impactPos.clone().setY(1.65),
        isCrit ? `${finalDmg}!` : `${finalDmg}`,
        isCrit ? '#fde047' : '#fb923c',
        isCrit,
      );

      // Clark Kenny: Independent 3D Sunglasses Damage Physics on unblocked head impacts!
      // Losing or shattering glasses switches Clark's mood/AI to 'serious' ONLY (zero supernatural strength buff!).
      if (defender.clarkState && defender.clarkState.glassesAttached && defender.hp > 0) {
        const isHeadImpact = impactPos.y >= 1.32 || isHeavy || isCrit || Math.random() < 0.44;
        if (isHeadImpact) {
          const prevState = defender.clarkState.glassesState;
          const impactScore = Math.min(
            100,
            Math.round((finalDmg / Math.max(1, defender.maxHp)) * 210 + (isHeavy ? 22 : 0) + (isCrit ? 28 : 0)),
          );
          const nextState = damageGlasses(defender.clarkState, {
            bodyPart: 'head',
            impact: impactScore,
            blocked: false,
            evaded: false,
          });
          if (nextState && nextState !== prevState) {
            if (nextState === 'misaligned') {
              defender.clarkState.expression = 'surprise';
              defender.clarkState.expressionTimer = 0.85;
              this.spawnFloatingText(defender.position.clone().setY(2.25), 'ÓCULOS TORTOS!', '#fde047', false);
            } else if (nextState === 'cracked') {
              defender.clarkState.expression = 'annoyed';
              defender.clarkState.expressionTimer = 0.95;
              this.spawnFloatingText(defender.position.clone().setY(2.25), 'LENTES RACHADAS!', '#fb923c', true);
            } else if (nextState === 'dropped') {
              defender.clarkState.droppedGlassesActive = true;
              defender.clarkState.droppedGlassesPos.set(defender.position.x, defender.airHeight + 1.72, defender.position.z);
              defender.clarkState.droppedGlassesVel.set(
                pushDir.x * 4.4 + (Math.random() - 0.5) * 2.0,
                3.4,
                pushDir.z * 4.4 + (Math.random() - 0.5) * 2.0,
              );
              defender.clarkState.droppedGlassesRot.set(0, defender.facingYaw, 0.2);
              defender.clarkState.droppedGlassesRotVel.set(8.5, 6.2, 9.4);
              defender.clarkState.seriousTriggerReason = 'Óculos derrubados';
              defender.clarkState.expression = 'serious';
              defender.clarkState.expressionTimer = 1.6;
              this.spawnFloatingText(defender.position.clone().setY(2.3), 'ÓCULOS DERRUBADOS!', '#ef4444', true);
              this.pushLog(
                defender.student.name,
                'Os óculos escuros de Clark foram derrubados! O sorriso sumiu — ele agora luta SÉRIO!',
                'ai',
              );
            } else if (nextState === 'destroyed') {
              defender.clarkState.droppedGlassesActive = false;
              defender.clarkState.shatterTriggered = true;
              defender.clarkState.seriousTriggerReason = 'Óculos destruídos';
              defender.clarkState.expression = 'angry';
              defender.clarkState.expressionTimer = 2.0;
              this.spawnFloatingText(defender.position.clone().setY(2.35), 'ÓCULOS ESTILHAÇADOS!', '#dc2626', true);
              this.pushLog(
                defender.student.name,
                'Os óculos de Clark foram ESTILHAÇADOS! Expressão séria e foco máximo em combate!',
                'ai',
              );
            }
          }
        }
      }

      if (defender.hp <= 0) {
        this.crowdExcitement = 1.0;
        defender.isKO = true;
        defender.clip = 'ko';
        defender.velocity.addScaledVector(pushDir, 6.5);
        defender.airVelY = 3.6;
      }
      return;
    }

    // Apply chip damage when blocking
    const chip = Math.max(1, Math.round(dmg));
    defender.hp = Math.max(1, defender.hp - chip);
    attacker.damageDealt += chip;
  }

  private updateArenaProps(dt: number, f1: FighterActor, f2: FighterActor): void {
    const b = this.arena.bounds;

    // Water-zone reactive movement ripples beneath fighters wading through water!
    this.waterRippleAccum -= dt;
    if (this.waterRippleAccum <= 0) {
      this.waterRippleAccum = 0.28;
      for (const f of [f1, f2]) {
        if (f.airHeight > 0.25) continue;
        const speedSq = f.velocity.x * f.velocity.x + f.velocity.z * f.velocity.z;
        if (speedSq < 0.35) continue;
        for (const z of this.arena.zones) {
          if (z.kind !== 'water') continue;
          if (Math.hypot(f.position.x - z.position.x, f.position.z - z.position.z) <= z.radius) {
            this.arena.spawnWaterRipple?.(f.position.x, f.position.z);
            break;
          }
        }
      }
    }

    for (const prop of this.arena.props) {
      if (prop.destroyed) continue;

      // Burning flammable props (ignited by Dante / fire powers) take damage over time & burst into scorched debris
      if (prop.burningTimer && prop.burningTimer > 0) {
        prop.burningTimer = Math.max(0, prop.burningTimer - dt);
        prop.hp -= dt * 24;
        if (Math.random() < dt * 4.5) {
          this.vfx.spawnImpactBurst(prop.position.clone().setY(prop.height * 0.65), '#f97316', false);
        }
        if (prop.hp <= 0) {
          prop.destroyed = true;
          prop.mesh.visible = false;
          this.vfx.spawnExplosion(prop.position.clone().setY(0.75), '#fb923c', '#fde047', 1.2);
          this.arena.spawnImpactDecal?.(prop.position.x, prop.position.z, 1.15, 'scorch');
          this.arena.spawnDebrisBurst?.(prop.position.x, 0.5, prop.position.z, '#44403c', 7);
          continue;
        }
      }

      if (!prop.movable || prop.heldBySide !== null) continue;
      if (prop.velocity.lengthSq() < 0.002 && prop.position.y <= 0.01) continue;

      prop.velocity.y -= 15 * dt;
      prop.position.addScaledVector(prop.velocity, dt);
      if (prop.position.y < 0) {
        prop.position.y = 0;
        prop.velocity.y = 0;
        prop.velocity.x *= Math.max(0, 1 - 5.5 * dt);
        prop.velocity.z *= Math.max(0, 1 - 5.5 * dt);
      }

      // Clamp to arena walls
      if (prop.position.x < b.minX) {
        prop.position.x = b.minX;
        prop.velocity.x *= -0.4;
      } else if (prop.position.x > b.maxX) {
        prop.position.x = b.maxX;
        prop.velocity.x *= -0.4;
      }
      if (prop.position.z < b.minZ) {
        prop.position.z = b.minZ;
        prop.velocity.z *= -0.4;
      } else if (prop.position.z > b.maxZ) {
        prop.position.z = b.maxZ;
        prop.velocity.z *= -0.4;
      }

      prop.mesh.position.copy(prop.position);
      if (prop.velocity.lengthSq() > 1) {
        prop.mesh.rotation.x += prop.velocity.z * dt * 0.8;
        prop.mesh.rotation.z -= prop.velocity.x * dt * 0.8;
      } else {
        prop.mesh.rotation.x = THREE.MathUtils.damp(prop.mesh.rotation.x, 0, 8, dt);
        prop.mesh.rotation.z = THREE.MathUtils.damp(prop.mesh.rotation.z, 0, 8, dt);
        prop.thrownBySide = null;
      }

      // Thrown prop hitting enemy fighter! Damage scales naturally with prop massKg!
      if (prop.thrownBySide && prop.velocity.length() > 4.2) {
        const attacker = prop.thrownBySide === 1 ? f1 : f2;
        const target = prop.thrownBySide === 1 ? f2 : f1;
        const d = Math.hypot(prop.position.x - target.position.x, prop.position.z - target.position.z);
        if (d < prop.radius + 0.68 && !target.isKO) {
          const massBonus = Math.min(34, Math.log10(Math.max(100, prop.massKg)) * 9.5);
          const propDmg = Math.round(24 + massBonus);
          this.applyHit(
            attacker,
            target,
            prop.position.clone().setY(1.05),
            propDmg,
            8.2 + Math.min(4.5, massBonus * 0.14),
            `Arremesso: ${prop.label} (${formatMassKg(prop.massKg)})`,
            true,
            '#d6d3d1',
            'none',
          );
          prop.destroyed = true;
          prop.mesh.visible = false;
          this.vfx.spawnExplosion(prop.position.clone().setY(0.85), '#d6d3d1', '#78716c', 1.45);
          this.arena.spawnImpactDecal?.(prop.position.x, prop.position.z, 1.3, 'crater');
          this.arena.spawnDebrisBurst?.(prop.position.x, 0.7, prop.position.z, prop.isMetal ? '#64748b' : '#78716c', 8);
          if (prop.destructibleStructure) {
            spawnArenaRubbleFragment(this.arena, prop.position.x + 0.8, prop.position.z, 480, 'Escombro de Concreto');
          }
          prop.thrownBySide = null;
        }
      }
    }
  }

  private integratePosition(f: FighterActor, dt: number): void {
    f.position.addScaledVector(f.velocity, dt);
    this.clampToArena(f.position);

    // Push out of arena props
    for (const prop of this.arena.props) {
      if (prop.destroyed || prop.heldBySide !== null) continue;
      const dx = f.position.x - prop.position.x;
      const dz = f.position.z - prop.position.z;
      const minDist = prop.radius + 0.48;
      const d = Math.hypot(dx, dz);
      if (d < minDist && d > 0.001) {
        const overlap = minDist - d;
        f.position.x += (dx / d) * overlap;
        f.position.z += (dz / d) * overlap;
      }
    }

    f.rig.root.position.set(f.position.x, 0, f.position.z);
    f.rig.root.rotation.y = f.facingYaw;
  }

  private clampToArena(pos: THREE.Vector3): void {
    const b = this.arena.bounds;
    pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
  }

  private resolveFighterSeparation(f1: FighterActor, f2: FighterActor): void {
    if (f1.isKO || f2.isKO) return;
    const dx = f2.position.x - f1.position.x;
    const dz = f2.position.z - f1.position.z;
    const d = Math.hypot(dx, dz);
    const malakorSepAdd =
      (f1.malakorState?.form === 'TRANSFORMADO' ? 0.38 : 0) +
      (f2.malakorState?.form === 'TRANSFORMADO' ? 0.38 : 0);
    const minSep = 0.96 + malakorSepAdd;
    if (d < minSep && d > 0.001) {
      const push = (minSep - d) * 0.5;
      const nx = dx / d;
      const nz = dz / d;
      f1.position.x -= nx * push;
      f1.position.z -= nz * push;
      f2.position.x += nx * push;
      f2.position.z += nz * push;
      f1.rig.root.position.set(f1.position.x, 0, f1.position.z);
      f2.rig.root.position.set(f2.position.x, 0, f2.position.z);
    }
  }

  private animateBothFighters(dt: number): void {
    if (!this.fighters) return;
    this.animateSingleFighter(this.fighters[0], dt);
    this.animateSingleFighter(this.fighters[1], dt);
  }

  private animateSingleFighter(f: FighterActor, dt: number): void {
    const aura =
      f.isCharging || f.lanceChargeProgress > 0
        ? 1.0
        : f.isLevitating ||
          f.shadowArmorTimer > 0 ||
          f.beastForm !== 'none' ||
          f.infinityTimer > 0 ||
          f.gateStage > 0 ||
          f.malakorState?.form === 'TRANSFORMADO' ||
          f.muscleStage > 0 ||
          f.frenzyTimer > 0
        ? 0.82
        : f.ultimate2.ultimate2Unlocked && !f.ultimate2.ultimate2Used
        ? 0.78
        : f.activeTechniqueTimer > 0
        ? 0.72
        : f.speedBuffTimer > 0
        ? 0.45
        : 0;
    const shield = f.shieldTimer > 0 ? 1.0 : f.armorBuffTimer > 0 ? 0.45 : 0;
    const alpha = f.invisTimer > 0 ? 0.22 : 1.0;
    const metalShieldActive = f.metalShieldTimer > 0 && f.metalShieldHp > 0;

    animateCharacterRig(
      f.rig,
      f.clip,
      f.clipTime,
      this.matchElapsed + f.side * 1.7,
      dt,
      f.airHeight,
      aura,
      shield,
      alpha,
      f.isLevitating,
      f.lanceChargeProgress,
      metalShieldActive,
      f.shadowArmorTimer > 0,
      f.beastForm,
      {
        infinityActive: f.infinityTimer > 0,
        gateStage: f.gateStage,
        malakorForm: f.malakorState?.form,
        malakorHpRatio: f.hp / Math.max(1, f.maxHp),
        malakorScarStage: f.malakorState?.scarStage,
        malakorGeneralAdaptation: f.malakorState?.generalAdaptation,
        malakorExpression: f.malakorState?.expression,
        malakorTransformProgress: f.malakorState?.transformProgress,
        malakorDomainActive: Boolean(f.malakorState && f.malakorState.domainTimer > 0),
        malakorBodyEvolutionActive: Boolean(f.malakorState && f.malakorState.bodyEvolutionTimer > 0),
        malakorPredatorActive: Boolean(f.malakorState && f.malakorState.predatorTimer > 0),
        malakorRegenGlowActive: Boolean(f.malakorState && f.malakorState.regenGlowTimer > 0),
        malakorShowEnergyBlades: Boolean(f.malakorState && f.malakorState.energyBladesTimer > 0),
        malakorBoneBladeCharge: f.malakorState && f.malakorState.boneBladeChargeTimer > 0 ? 1 : 0,
        malakorFourArmComboStep: f.malakorState?.fourArmComboStep,
        malakorHumanBoxingStep: f.malakorState?.humanBoxingStep,
        muscleStage: f.muscleStage,
        frenzyActive: f.frenzyTimer > 0,
        mistushiPact: f.mistushiPact,
        mistushiTransformProgress:
          f.mistushiTransformTimer > 0 && f.mistushiTransformDuration > 0
            ? 1 - f.mistushiTransformTimer / f.mistushiTransformDuration
            : 0,
        mistushiTransformTarget: f.mistushiTransformTarget,
        mistushiFuryActive: f.mistushiFuryTimer > 0,
        mistushiRegenActive: f.mistushiRegenTimer > 0,
        maikeForm: f.maikeState?.form,
        maikeIntangible: f.maikeState?.intangible,
        maikeTransforming: f.maikeState?.isTransforming,
        maikeTransformProgress: f.maikeState?.transformProgress,
        maikeEquippedWeapon: getEquipmentById(f.maikeState?.equippedItemId)?.kind ?? null,
        maikePortalActive: Boolean(f.maikeState && f.maikeState.portalTimer > 0),
        maikePortalPurpose: f.maikeState?.portalPurpose,
        maikePresencePulse: f.maikeState?.presencePulse,
        maikeHumanExpression: f.maikeState?.humanExpression,
        maikeTitanExpression: f.maikeState?.titanExpression,
        clarkMood: f.clarkState?.mood,
        clarkGlassesState: f.clarkState?.glassesState,
        clarkGlassesAttached: f.clarkState?.glassesAttached,
        clarkExpression: f.clarkState?.expression,
        clarkAdjustGlassesTimer: f.clarkState?.adjustGlassesTimer,
        clarkHoldingObject: Boolean(f.clarkState?.heldPropId),
        clarkHoldingTwoHands: Boolean(f.clarkState && f.clarkState.heldPropMassKg >= 500),
        clarkDroppedGlassesActive: f.clarkState?.droppedGlassesActive,
        clarkDroppedGlassesPos: f.clarkState?.droppedGlassesPos,
        clarkDroppedGlassesRot: f.clarkState?.droppedGlassesRot,
        clarkTriggerShatter: f.clarkState?.shatterTriggered,
        clarkActiveSuperMove: f.clarkState?.activeSuperMove,
        clarkSuperMoveTimer: f.clarkState?.superMoveTimer,
      },
    );
    if (f.clarkState?.shatterTriggered) {
      f.clarkState.shatterTriggered = false;
    }
  }

  private updateCamera(dt: number): void {
    if (!this.fighters) return;
    if (this.cameraMode === 'orbit') {
      this.updateFreeCamera(dt);
      return;
    }

    const [f1, f2] = this.fighters;
    const mid = _vA.copy(f1.position).add(f2.position).multiplyScalar(0.5);
    const dist = f1.position.distanceTo(f2.position);
    const hasFiveMeterTitan =
      f1.maikeState?.form === 'titan' ||
      f2.maikeState?.form === 'titan' ||
      Boolean(f1.maikeState?.isTransforming) ||
      Boolean(f2.maikeState?.isTransforming);
    const hasTransformedMalakor =
      f1.malakorState?.form === 'TRANSFORMADO' || f2.malakorState?.form === 'TRANSFORMADO';
    const titanDistAdd = hasFiveMeterTitan ? 4.4 : hasTransformedMalakor ? 2.1 : 0;
    const titanYAdd = hasFiveMeterTitan ? 1.55 : hasTransformedMalakor ? 0.68 : 0;
    const titanLookY = hasFiveMeterTitan ? 2.35 : hasTransformedMalakor ? 1.72 : 1.25;

    let desiredPos = _vB;
    let desiredLook = _vC;

    const transformingMaike = f1.maikeState?.isTransforming
      ? f1
      : f2.maikeState?.isTransforming
      ? f2
      : null;

    if (this.phase === 'intro' && this.introDuration > 0) {
      // Cinematic Arena Showcase Pan before gliding smoothly into combat framing!
      const prog = THREE.MathUtils.clamp(1 - this.phaseTimer / this.introDuration, 0, 1);
      const ease = 1 - Math.pow(1 - prog, 3);
      const sweepAngle = THREE.MathUtils.lerp(-0.55, 0, ease);
      const sweepRadius = THREE.MathUtils.lerp(14.5, 11.2, ease);
      const sweepHeight = THREE.MathUtils.lerp(5.8, 2.75, ease);
      desiredPos.set(
        mid.x + Math.sin(sweepAngle) * sweepRadius,
        sweepHeight,
        mid.z + Math.cos(sweepAngle) * sweepRadius,
      );
      desiredLook.set(mid.x, THREE.MathUtils.lerp(2.4, 1.35, ease), mid.z - THREE.MathUtils.lerp(2.2, 0.2, ease));
    } else if (transformingMaike && transformingMaike.maikeState) {
      // Dramatic dynamic camera showcase during the 5-second Possessão Suprema transformation!
      const prog = transformingMaike.maikeState.transformProgress;
      const orbitDist = THREE.MathUtils.lerp(4.2, 9.6, prog);
      const orbitHeight = THREE.MathUtils.lerp(1.75, 3.6, prog);
      const lookHeight = THREE.MathUtils.lerp(1.45, 2.75, prog);
      const orbitAngle = transformingMaike.facingYaw + Math.sin(prog * Math.PI * 1.45) * 0.9;
      desiredLook.set(transformingMaike.position.x, lookHeight, transformingMaike.position.z);
      desiredPos.set(
        transformingMaike.position.x + Math.sin(orbitAngle) * orbitDist,
        orbitHeight,
        transformingMaike.position.z + Math.cos(orbitAngle) * orbitDist,
      );
    } else if (this.cinematicZoomTimer > 0) {
      desiredLook.copy(this.cinematicTarget);
      const orbitAng = this.matchElapsed * 1.3;
      desiredPos.set(
        this.cinematicTarget.x + Math.sin(orbitAng) * (4.4 + titanDistAdd * 0.5),
        2.3 + titanYAdd,
        this.cinematicTarget.z + Math.cos(orbitAng) * (4.4 + titanDistAdd * 0.5),
      );
    } else if (this.cameraMode === 'follow_p1') {
      const back = new THREE.Vector3(-Math.sin(f1.facingYaw), 0, -Math.cos(f1.facingYaw));
      desiredPos.copy(f1.position).addScaledVector(back, 4.8 + titanDistAdd * 0.6).setY(2.6 + titanYAdd);
      desiredLook.copy(f2.position).lerp(f1.position, 0.35).setY(titanLookY);
    } else if (this.cameraMode === 'follow_p2') {
      const back = new THREE.Vector3(-Math.sin(f2.facingYaw), 0, -Math.cos(f2.facingYaw));
      desiredPos.copy(f2.position).addScaledVector(back, 4.8 + titanDistAdd * 0.6).setY(2.6 + titanYAdd);
      desiredLook.copy(f1.position).lerp(f2.position, 0.35).setY(titanLookY);
    } else if (this.cameraMode === 'horizontal') {
      // Classic PS1 Horizontal Side-View Fighting Camera (scales smoothly for 5.00m Titã do Vazio & huge attacks!)
      const hugeScale = this.vfx.areaFields.length > 0 ? 1.5 : 0;
      const camDist = THREE.MathUtils.clamp(dist * 0.92 + 6.4 + titanDistAdd + hugeScale, 7.6, 19.6);
      desiredPos.set(
        THREE.MathUtils.clamp(mid.x * 0.88, -9.2, 9.2),
        THREE.MathUtils.clamp(2.35 + dist * 0.09 + titanYAdd + hugeScale * 0.35, 2.35, 6.2),
        THREE.MathUtils.clamp(mid.z + camDist, 7.2, 19.0),
      );
      desiredLook.set(mid.x, titanLookY, mid.z - 0.3);
    } else {
      // Dynamic PS1 third-person / cinematic camera
      const hugeScale = this.vfx.areaFields.length > 0 ? 1.6 : 0;
      const camDist = THREE.MathUtils.clamp(dist * 0.85 + 5.6 + titanDistAdd + hugeScale, 6.8, 18.8);
      const sway = this.cameraMode === 'cinematic' ? Math.sin(this.matchElapsed * 0.45) * 2.4 : 0;
      desiredPos.set(
        THREE.MathUtils.clamp(mid.x * 0.72 + sway, -9.5, 9.5),
        THREE.MathUtils.clamp(3.0 + dist * 0.14 + titanYAdd + hugeScale * 0.35, 3.0, 7.0),
        THREE.MathUtils.clamp(mid.z + camDist, 5.5, 17.5),
      );
      desiredLook.set(mid.x, titanLookY, mid.z);
    }

    // Clamp camera away from floor and tight wall clipping
    desiredPos.y = Math.max(1.05, desiredPos.y);
    desiredPos.x = THREE.MathUtils.clamp(desiredPos.x, this.arena.bounds.minX - 6.5, this.arena.bounds.maxX + 6.5);
    desiredPos.z = THREE.MathUtils.clamp(desiredPos.z, this.arena.bounds.minZ - 3.5, this.arena.bounds.maxZ + 14.0);

    this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, desiredPos.x, 5.5, dt);
    this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, desiredPos.y, 5.5, dt);
    this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, desiredPos.z, 5.5, dt);

    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, desiredLook.x, 7.0, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, desiredLook.y, 7.0, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, desiredLook.z, 7.0, dt);

    this.camera.position.copy(this.camPosCurrent);
    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y = Math.max(0.85, this.camera.position.y + (Math.random() - 0.5) * this.cameraShake);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.9);
    }
    this.camera.lookAt(this.camLookCurrent);
  }

  private spawnFloatingText(_worldPos: THREE.Vector3, _text: string, _color: string, _isCrit: boolean): void {
    // Floating damage numbers and mid-fight callouts disabled for a clean anime combat viewport
    return;
  }

  private pruneFloatingDamages(): void {
    const now = performance.now();
    this.floatingDamages = this.floatingDamages.filter((d) => now - d.createdAt < 950);
  }

  private pushLog(actor: string, message: string, tone: CombatLogEntry['tone']): void {
    this.combatLog.unshift({
      id: this.nextLogId++,
      time: Math.max(0, Math.round(this.matchElapsed)),
      actor,
      message,
      tone,
    });
    if (this.combatLog.length > 14) {
      this.combatLog.pop();
    }
  }

  private emitHudThrottled(rawDt: number): void {
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    if (!this.fighters) return;
    const [f1, f2] = this.fighters;
    const toSnap = (f: FighterActor) => ({
      studentId: f.student.id,
      name: f.student.name,
      powerName: f.power.name,
      rarity: f.power.rarity,
      level: f.student.level || 1,
      wins: f.student.wins,
      rank: f.student.rank,
      rankLevel: f.student.rankLevel,
      hp: Math.round(f.hp),
      maxHp: f.maxHp,
      energy: Math.round(f.energy),
      maxEnergy: f.maxEnergy,
      stamina: Math.round(f.stamina),
      maxStamina: f.maxStamina,
      aiState: f.aiState,
      aiThought: f.aiThought,
      activeTechnique: f.activeTechniqueLabel,
      comboCount: f.comboCount,
      discoveredWeakness: f.ai.memory.discoveredWeakness,
      patternMastery: Math.round(f.ai.memory.patternScore),
      colorHex:
        f.power.id === 'vinculo_pactual'
          ? f.mistushiPact === 'angel'
            ? '#facc15'
            : f.mistushiPact === 'demon'
              ? '#ef4444'
              : '#a855f7'
          : f.power.colorHex,
      mistushiPact: f.power.id === 'vinculo_pactual' ? f.mistushiPact : undefined,
      mistushiCharges: f.power.id === 'vinculo_pactual' ? f.mistushiCharges : undefined,
      mistushiMaxCharges: f.power.id === 'vinculo_pactual' ? 4 : undefined,
      mistushiManualPact: f.power.id === 'vinculo_pactual' ? f.mistushiManualPact : undefined,
      mistushiTransforming: f.power.id === 'vinculo_pactual' ? f.mistushiTransformTimer > 0 : undefined,
      maikeForm: f.maikeState ? f.maikeState.form : undefined,
      maikeIntangible: f.maikeState ? f.maikeState.intangible : undefined,
      maikeDimension: f.maikeState ? f.maikeState.dimension : undefined,
      maikeTransforming: f.maikeState ? f.maikeState.isTransforming : undefined,
      maikeTransformProgress: f.maikeState ? f.maikeState.transformProgress : undefined,
      maikeEquippedItem: f.maikeState ? getEquipmentById(f.maikeState.equippedItemId)?.name ?? null : undefined,
      maikeStoredCount: f.maikeState ? f.maikeState.inventory.length : undefined,
      maikeOpponentInVoid: f.maikeState ? Boolean(f.maikeState.trappedOpponent) : undefined,
      maikePrisonHp: f.maikeState?.trappedOpponent?.prison ? Math.round(f.maikeState.trappedOpponent.prison.hp) : undefined,
      maikePrisonMaxHp: f.maikeState?.trappedOpponent?.prison ? Math.round(f.maikeState.trappedOpponent.prison.maxHp) : undefined,
      clarkMood: f.clarkState ? f.clarkState.mood : undefined,
      clarkGlassesState: f.clarkState ? f.clarkState.glassesState : undefined,
      clarkGlassesIntegrity: f.clarkState ? Math.round(f.clarkState.glassesIntegrity) : undefined,
      clarkHeldObjectName: f.clarkState ? f.clarkState.heldPropLabel : undefined,
      clarkHeldObjectKg: f.clarkState ? f.clarkState.heldPropMassKg : undefined,
      clarkLiftingCapacityKg: f.clarkState ? getLiftingCapacity(f.student.level || 1) : undefined,
      malakor: f.malakorState
        ? buildMalakorHudData(
            f.malakorState,
            f.techniqueCooldowns,
            f.energy,
            f.ultimate2.ultimate2Used,
          )
        : undefined,
      ultimateUsed: f.ultimateUsedThisMatch,
      ultimate2Unlocked: f.malakorState
        ? f.malakorState.form === 'TRANSFORMADO' && f.ultimate2.ultimate2Unlocked
        : f.ultimate2.ultimate2Unlocked,
      ultimate2Used: f.ultimate2.ultimate2Used,
      ultimate2Active: f.ultimate2.ultimate2Active,
      ultimate2Title: Ultimate2System.getDefinition(f.student.id).title,
      ultimate2Duration: f.ultimate2.ultimate2Duration,
    });

    this.callbacks.onHudUpdate({
      phase: this.phase,
      timerSeconds: Math.ceil(this.matchTimer),
      p1: toSnap(f1),
      p2: toSnap(f2),
      winnerSide: this.winnerSide,
      finishReason: this.finishReason,
      cinematicBanner: this.cinematicBanner,
      emergencyAwakening: this.emergencyAwakeningBanner
        ? {
            side: this.emergencyAwakeningBanner.side,
            fighterName: this.emergencyAwakeningBanner.fighterName,
            title: this.emergencyAwakeningBanner.title,
            colorHex: this.emergencyAwakeningBanner.colorHex,
          }
        : null,
      possessionCutscene: this.malakorCutscene
        ? {
            title: this.malakorCutscene.title,
            subtitle: this.malakorCutscene.subtitle,
            progress: THREE.MathUtils.clamp(
              this.malakorCutscene.elapsed / this.malakorCutscene.duration,
              0,
              1,
            ),
            theme: 'crimson',
            dialogue: this.malakorCutscene.dialogue,
            bannerText: this.malakorCutscene.bannerText,
          }
        : this.pedroUltimateCutscene
          ? {
              title: this.pedroUltimateCutscene.title,
              subtitle: this.pedroUltimateCutscene.subtitle,
              progress: THREE.MathUtils.clamp(
                this.pedroUltimateCutscene.elapsed / this.pedroUltimateCutscene.duration,
                0,
                1,
              ),
              theme: this.pedroUltimateCutscene.type === 'incandescent_spike' ? 'fire' : 'cyan',
            }
          : this.possessionCutscene
            ? {
                title: this.possessionCutscene.title,
                subtitle: this.possessionCutscene.subtitle,
                progress: THREE.MathUtils.clamp(
                  this.possessionCutscene.elapsed / this.possessionCutscene.duration,
                  0,
                  1,
                ),
                theme: 'purple',
              }
            : null,
      ultimateCutscene: this.ultimateController.getHudState(),
      floatingDamages: [...this.floatingDamages],
      recentLog: [...this.combatLog.slice(0, 6)],
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleFreeCamKeyDown);
    window.removeEventListener('keyup', this.handleFreeCamKeyUp);
    window.removeEventListener('blur', this.handleFreeCamBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.clearCutscene();
    this.clearFighters();
    this.vfx.dispose();
    this.arena.dispose();
    this.textures.dispose();
    this.orbitControls.dispose();
    try {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    } catch {
      // ignore context loss errors
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function inferPowerEffectTag(
  powerId: string,
): 'burn' | 'freeze' | 'shock' | 'slow' | 'blind' | 'pull' | 'gravity' | 'none' {
  if (powerId === 'pirocinese') return 'burn';
  if (powerId === 'criocinese') return 'freeze';
  if (powerId === 'eletrocinese') return 'shock';
  if (powerId === 'manipulacao_gravitacional') return 'gravity';
  if (powerId === 'manipulacao_temporal' || powerId === 'manipulacao_vegetal') return 'slow';
  if (powerId === 'manipulacao_poeira' || powerId === 'manipulacao_luz' || powerId === 'manipulacao_sonora') return 'blind';
  if (powerId === 'magnetismo') return 'pull';
  return 'none';
}
