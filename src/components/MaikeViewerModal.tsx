import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  Ghost,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { animateCharacterRig, AnimClip, ArticulatedCharacterRig } from '../engine/characterMesh';
import {
  animateVoidTitanSkeleton,
  buildMaikeRig,
  buildVoidDimensionSceneGroup,
  buildVoidTitanRig,
  VoidDimensionParts,
  VoidTitanSkeleton,
} from '../engine/maikeRig';
import {
  activateIntangibility,
  absorbTarget,
  beginAttack,
  beginPossession,
  canReceiveHit,
  createDimensionalPrison,
  createMaike,
  damageDimensionalPrison,
  DEFAULT_MAIKE_INVENTORY_IDS,
  endPossession,
  finishAttack,
  getEffectiveStats,
  getEquipmentById,
  getPersonality,
  hasAbility,
  MAIKE_CONFIG,
  MAIKE_EQUIPMENT_CATALOG,
  MAIKE_PROGRESSION_LADDER,
  MAIKE_TITAN_SKILLS,
  MaikeHumanExpression,
  MaikeRuntimeState,
  MaikeTitanExpression,
  materialize,
  releasePrisoner,
  storeEquipment,
  updateTransformation,
  withdrawEquipment,
} from '../engine/maikeSystem';
import { VFXSystem } from '../engine/vfxSystem';
import { soundSynth } from '../engine/soundSynth';

interface MaikeViewerModalProps {
  maikeLevel: number;
  initialInventory?: string[];
  onClose: () => void;
}

type ViewerMode = 'human' | 'titan' | 'compare';
type CameraPreset = 'body' | 'face' | 'scale';
type ControlTab = 'powers' | 'animations' | 'expressions' | 'inventory' | 'progression';

const HUMAN_ANIMS: { clip: AnimClip; label: string }[] = [
  { clip: 'idle', label: 'Repouso Tímido' },
  { clip: 'walk', label: 'Caminhada' },
  { clip: 'run', label: 'Corrida' },
  { clip: 'stumble', label: 'Tropeço' },
  { clip: 'scratch_head', label: 'Coçar Cabeça' },
  { clip: 'punch', label: 'Soco' },
  { clip: 'kick', label: 'Chute' },
  { clip: 'dodge', label: 'Esquiva' },
  { clip: 'block', label: 'Defesa' },
  { clip: 'cast', label: 'Abrir Portal' },
  { clip: 'hit', label: 'Dano' },
  { clip: 'victory', label: 'Vitória Tímida' },
];

const TITAN_ANIMS: { clip: AnimClip; label: string }[] = [
  { clip: 'idle', label: 'Repouso Titã' },
  { clip: 'walk', label: 'Passada Pesada' },
  { clip: 'run', label: 'Investida' },
  { clip: 'punch', label: 'Soco Colossal' },
  { clip: 'titan_smash', label: 'Esmagamento' },
  { clip: 'grab', label: 'Agarrão' },
  { clip: 'titan_roar', label: 'Rugido do Vazio' },
  { clip: 'titan_collapse', label: 'Colapso' },
  { clip: 'victory', label: 'Domínio' },
];

const HUMAN_EXPRESSIONS: { id: MaikeHumanExpression; label: string }[] = [
  { id: 'timido', label: 'Tímido' },
  { id: 'vergonha', label: 'Vergonha' },
  { id: 'medo', label: 'Medo' },
  { id: 'nervoso', label: 'Nervoso' },
  { id: 'surpresa', label: 'Surpresa' },
  { id: 'determinacao', label: 'Determinação' },
  { id: 'dor', label: 'Dor' },
  { id: 'felicidade', label: 'Felicidade' },
];

const TITAN_EXPRESSIONS: { id: MaikeTitanExpression; label: string }[] = [
  { id: 'ameacador', label: 'Ameaçador' },
  { id: 'raiva', label: 'Raiva' },
  { id: 'rugido', label: 'Rugido' },
  { id: 'sorriso_monstruoso', label: 'Sorriso Monstruoso' },
  { id: 'dominante', label: 'Dominante' },
  { id: 'dano', label: 'Dano' },
];

const LEVEL_CHIPS = [1, 9, 10, 20, 35, 50, 65, 80, 90, 100];

function getTransformStepBanner(progress: number): string {
  const step = Math.min(20, Math.max(1, Math.floor(progress * 20) + 1));
  if (progress < 0.2) return `Passo ${step}/20 · Fenda da Dimensão do Vazio se abre atrás de Maike`;
  if (progress < 0.42) return `Passo ${step}/20 · Nhar'Zul emerge da outra dimensão e avança sobre Maike!`;
  if (progress < 0.58) return `Passo ${step}/20 · O monstro mergulha e possui o corpo de Maike! Olhos brilham em roxo!`;
  if (progress < 0.82) return `Passo ${step}/20 · Titã do Vazio explode para 5,00 m com armadura de obsidiana e cristais!`;
  if (progress < 0.96) return `Passo ${step}/20 · Nhar'Zul solta o Rugido do Vazio!`;
  return `Passo 20/20 · TITÃ DO VAZIO (5,00 m) — 10× Vida · 10× Força · 3× Resistência · 1,5× Velocidade`;
}

interface TestProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  checkedHit: boolean;
  life: number;
}

export const MaikeViewerModal: React.FC<MaikeViewerModalProps> = ({
  maikeLevel,
  initialInventory,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<ViewerMode>('human');
  const [level, setLevel] = useState<number>(Math.max(1, Math.min(100, maikeLevel)));
  const [inVoidDimension, setInVoidDimension] = useState<boolean>(false);
  const [portalOpen, setPortalOpen] = useState<boolean>(false);
  const [animClip, setAnimClip] = useState<AnimClip>('idle');
  const [humanExpr, setHumanExpr] = useState<MaikeHumanExpression>('timido');
  const [titanExpr, setTitanExpr] = useState<MaikeTitanExpression>('ameacador');
  const [panelTab, setPanelTab] = useState<ControlTab>('powers');
  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [transformBanner, setTransformBanner] = useState<string | null>(null);
  const [uiTick, setUiTick] = useState<number>(0);

  // Live Maike simulation state inside Viewer (uses real maikeSystem rules!)
  const maikeStateRef = useRef<MaikeRuntimeState>(
    createMaike(Math.max(1, Math.min(100, maikeLevel)), {
      hp: 840,
      maxHp: 1000,
      baseStats: { strength: 22, defense: 18, speed: 20 },
      storedInventory: initialInventory && initialInventory.length > 0 ? initialInventory : DEFAULT_MAIKE_INVENTORY_IDS,
    }),
  );

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef({
    viewMode: 'human' as ViewerMode,
    inVoidDimension: false,
    portalOpen: false,
    animClip: 'idle' as AnimClip,
    animTime: 0,
    humanExpr: 'timido' as MaikeHumanExpression,
    titanExpr: 'ameacador' as MaikeTitanExpression,
    cameraPresetRequested: 'body' as CameraPreset | null,
    spawnAttackTest: false,
    spawnPrisonHitVfx: false,
    spawnPrisonBreakVfx: false,
    spawnTitanSkillVfx: null as string | null,
    attackTestCooldown: 0,
    hitFlashTimer: 0,
  });

  viewerRef.current.viewMode = viewMode;
  viewerRef.current.inVoidDimension = inVoidDimension;
  viewerRef.current.portalOpen = portalOpen;
  viewerRef.current.humanExpr = humanExpr;
  viewerRef.current.titanExpr = titanExpr;

  const showNotice = (msg: string, ms = 2400) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? null : cur));
    }, ms);
  };

  const syncUi = () => setUiTick((t) => t + 1);

  const handleSetLevel = (nextLvl: number) => {
    const clamped = Math.max(1, Math.min(100, Math.floor(nextLvl)));
    setLevel(clamped);
    const ms = maikeStateRef.current;
    ms.level = clamped;
    if (clamped < 10) {
      materialize(ms);
      setPortalOpen(false);
      setInVoidDimension(false);
    }
    if (clamped < 20 && ms.equippedItemId) {
      storeEquipment(ms);
    }
    if (clamped < 100 && (ms.form === 'titan' || ms.isTransforming)) {
      endPossession(ms);
      setTransformBanner(null);
      if (viewMode === 'titan') setViewMode('human');
    }
    syncUi();
  };

  const handleViewMode = (nextMode: ViewerMode) => {
    setViewMode(nextMode);
    const ms = maikeStateRef.current;
    if (nextMode === 'titan') {
      if (ms.level < 100) {
        ms.level = 100;
        setLevel(100);
      }
      ms.isTransforming = false;
      ms.transformProgress = 1;
      ms.form = 'titan';
      ms.maxHp = Math.round(ms.baseMaxHp * MAIKE_CONFIG.titanMultipliers.hp);
      ms.hp = Math.round(ms.maxHp * 0.84);
      setTransformBanner(null);
      setAnimClip('idle');
      viewerRef.current.animClip = 'idle';
      viewerRef.current.animTime = 0;
    } else if (nextMode === 'human') {
      if (ms.form === 'titan' || ms.isTransforming) {
        endPossession(ms);
        setTransformBanner(null);
      }
      setAnimClip('idle');
      viewerRef.current.animClip = 'idle';
      viewerRef.current.animTime = 0;
    } else {
      // Compare mode shows Human Maike (1.75m) beside standalone 5.00m Titã do Vazio
      if (ms.form === 'titan' || ms.isTransforming) {
        endPossession(ms);
        setTransformBanner(null);
      }
    }
    viewerRef.current.cameraPresetRequested = nextMode === 'compare' ? 'scale' : 'body';
    syncUi();
  };

  const handleTriggerAnim = (clip: AnimClip) => {
    setAnimClip(clip);
    viewerRef.current.animClip = clip;
    viewerRef.current.animTime = 0;
  };

  const handleToggleIntangibility = () => {
    const ms = maikeStateRef.current;
    if (!hasAbility(ms, 'intangibility')) {
      showNotice('Bloqueado: Maike só desperta Intangibilidade no Nível 10!');
      return;
    }
    if (ms.intangible) {
      materialize(ms);
      showNotice('Materializado · Maike agora pode atacar e sofrer golpes.');
    } else {
      finishAttack(ms);
      const ok = activateIntangibility(ms, 999);
      if (ok) {
        soundSynth.playPowerCast('teleport');
        showNotice('Intangível · Corpo enviado à dimensão paralela (colisão desativada).');
      }
    }
    syncUi();
  };

  const handleTestIncomingAttack = () => {
    viewerRef.current.spawnAttackTest = true;
    soundSynth.playPowerCast('projectile');
  };

  const handleTestAttackMaterialize = () => {
    const ms = maikeStateRef.current;
    const wasIntangible = ms.intangible;
    beginAttack(ms);
    handleTriggerAnim(ms.form === 'titan' ? 'titan_smash' : 'punch');
    soundSynth.playHit(ms.form === 'titan');
    showNotice(
      wasIntangible
        ? 'Ataque iniciado · Maike MATERIALIZOU automaticamente (vulnerável durante o golpe)!'
        : 'Ataque físico executado em estado tangível.',
    );
    window.setTimeout(() => {
      finishAttack(ms);
      syncUi();
    }, 600);
    syncUi();
  };

  const handleTogglePortal = () => {
    const ms = maikeStateRef.current;
    if (!hasAbility(ms, 'intangibility')) {
      showNotice('Bloqueado: Portais e Dimensão Particular despertam no Nível 10+.');
      return;
    }
    const next = !portalOpen;
    setPortalOpen(next);
    ms.portalPurpose = next ? (ms.level >= 90 ? 'absorb' : 'teleport') : 'none';
    if (next) {
      soundSynth.playPowerCast('teleport');
      handleTriggerAnim('cast');
      showNotice('Portal Espacial aberto atrás de Maike!');
    }
    syncUi();
  };

  const handleToggleDimension = () => {
    const ms = maikeStateRef.current;
    if (!hasAbility(ms, 'intangibility')) {
      showNotice('Bloqueado: Dimensão Particular desperta no Nível 10+.');
      return;
    }
    const next = !inVoidDimension;
    setInVoidDimension(next);
    ms.dimension = next ? 'void' : 'arena';
    soundSynth.playPowerCast('teleport');
    showNotice(
      next
        ? 'Dentro da Dimensão Particular (Vazio de Nhar\'Zul) · Monólitos e entidade adormecida!'
        : 'Retornou à Arena da Academia Nexus.',
    );
    syncUi();
  };

  const handleWithdrawItem = (itemId: string) => {
    const ms = maikeStateRef.current;
    if (!hasAbility(ms, 'arsenal')) {
      showNotice('Bloqueado: Arsenal Dimensional desbloqueia no Nível 20.');
      return;
    }
    const item = withdrawEquipment(ms, itemId);
    if (item) {
      setPortalOpen(true);
      ms.portalPurpose = 'arsenal';
      soundSynth.playPowerCast('buff');
      showNotice(`Retirado sem duplicação: ${item.name} (removido do armazenamento).`);
      window.setTimeout(() => setPortalOpen(false), 1100);
      syncUi();
    }
  };

  const handleStoreItem = () => {
    const ms = maikeStateRef.current;
    if (!ms.equippedItemId) return;
    const prev = getEquipmentById(ms.equippedItemId);
    if (storeEquipment(ms)) {
      soundSynth.playPowerCast('teleport');
      showNotice(`${prev?.name ?? 'Equipamento'} devolvido ao inventário dimensional.`);
      syncUi();
    }
  };

  const handleAbsorbAndPrison = () => {
    const ms = maikeStateRef.current;
    if (!hasAbility(ms, 'absorption')) {
      showNotice('Bloqueado: Absorção Dimensional desbloqueia no Nível 35 (Prisão no Nv.50).');
      return;
    }
    absorbTarget(ms, {
      targetId: 'dummy_alvo',
      hp: 680,
      maxHp: 1000,
      energy: 75,
      attributes: { strength: 18, defense: 16, speed: 17 },
    });
    if (hasAbility(ms, 'prison')) {
      const prison = createDimensionalPrison(ms, 'dummy_alvo', 'cela');
      showNotice(
        `Alvo absorvido (HP/Energia intactos) e preso na Prisão Destrutível (${prison?.maxHp ?? 105} HP)!`,
      );
    } else {
      showNotice('Alvo absorvido para a Dimensão Particular (HP 680/1000 preservado)!');
    }
    setPortalOpen(true);
    ms.portalPurpose = 'absorb';
    soundSynth.playPowerCast('area');
    syncUi();
  };

  const handleDamagePrison = () => {
    const ms = maikeStateRef.current;
    const prison = ms.trappedOpponent?.prison;
    if (!prison || prison.destroyed) {
      showNotice('Nenhuma prisão ativa. Use "Absorver & Prender Alvo" primeiro.');
      return;
    }
    const broke = damageDimensionalPrison(ms, 45);
    soundSynth.playHit(broke);
    if (broke) {
      viewerRef.current.spawnPrisonBreakVfx = true;
      showNotice('PRISÃO DESTRUÍDA! O adversário quebrou a jaula e escapou!');
    } else {
      viewerRef.current.spawnPrisonHitVfx = true;
      const rem = ms.trappedOpponent?.prison;
      showNotice(
        `Prisão atingida (-45 HP) · Restante: ${Math.round(rem?.hp ?? 0)}/${Math.round(rem?.maxHp ?? 0)} HP.`,
      );
    }
    syncUi();
  };

  const handleReleasePrisoner = () => {
    const ms = maikeStateRef.current;
    if (!ms.trappedOpponent) return;
    const snap = releasePrisoner(ms);
    soundSynth.playPowerCast('teleport');
    showNotice(
      `Alvo de Treino liberado com HP ${snap?.preservedHp ?? 680}/${snap?.preservedMaxHp ?? 1000} intactos!`,
    );
    syncUi();
  };

  const handlePlay5sTransformation = () => {
    const ms = maikeStateRef.current;
    if (ms.level < 100) {
      showNotice('Possessão Suprema só é desbloqueada no Nível 100! (Clique em Nv.100 primeiro)');
      return;
    }
    if (ms.form === 'titan') {
      endPossession(ms);
    }
    setViewMode('human');
    const started = beginPossession(ms);
    if (started) {
      soundSynth.playHit(true);
      setTransformBanner(getTransformStepBanner(0));
      viewerRef.current.cameraPresetRequested = 'scale';
      syncUi();
    }
  };

  const handleTriggerTitanSkill = (skillName: string, clip: AnimClip) => {
    const ms = maikeStateRef.current;
    if (ms.form !== 'titan') {
      handleViewMode('titan');
    }
    handleTriggerAnim(clip);
    viewerRef.current.spawnTitanSkillVfx = skillName;
    soundSynth.playPowerCast('area');
    showNotice(`Nhar'Zul: ${skillName}!`);
  };

  useEffect(() => {
    const container = canvasWrapRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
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
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0a16');
    scene.fog = new THREE.Fog('#0c0a16', 20, 48);

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.08, 95);
    camera.position.set(0.35, 1.55, 4.1);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'default' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const dom = renderer.domElement;
    dom.className = 'w-full h-full block ps1-canvas';
    dom.style.width = '100%';
    dom.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(dom);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const controls = new OrbitControls(camera, dom);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.72;
    controls.maxDistance = 18.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 1.0, 0);

    // Dynamic PS1 Studio Lighting
    const hemi = new THREE.HemisphereLight('#d8b4fe', '#161026', 1.25);
    const key = new THREE.DirectionalLight('#fff5e6', 1.85);
    key.position.set(4.5, 8.2, 6.2);
    const rimPurple = new THREE.DirectionalLight('#a000ff', 1.25);
    rimPurple.position.set(-5.5, 5.2, -4.5);
    const rimGreen = new THREE.DirectionalLight('#22c55e', 0.45);
    rimGreen.position.set(4.2, 2.5, -4.2);
    scene.add(hemi, key, rimPurple, rimGreen);

    // Studio showcase pedestal (shown when outside Void Dimension)
    const studioGroup = new THREE.Group();
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.55, 0.24, 12),
      new THREE.MeshStandardMaterial({
        color: '#141122',
        roughness: 0.72,
        metalness: 0.32,
        flatShading: true,
      }),
    );
    platform.position.y = -0.12;
    const platformRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.24, 0.045, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#a000ff', transparent: true, opacity: 0.78 }),
    );
    platformRim.rotation.x = Math.PI / 2;
    platformRim.position.y = 0.01;
    const grid = new THREE.GridHelper(18, 18, '#6b21a8', '#1b142c');
    grid.position.y = -0.23;
    studioGroup.add(platform, platformRim, grid);
    scene.add(studioGroup);

    // Height Reference Ruler behind models (exact 1.75m green line & 5.00m magenta line!)
    const rulerGroup = new THREE.Group();
    rulerGroup.position.set(0, 0, -2.75);
    const rulerPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 5.3, 0.05),
      new THREE.MeshBasicMaterial({ color: '#3b255a', transparent: true, opacity: 0.6 }),
    );
    rulerPost.position.set(-3.4, 2.65, 0);
    rulerGroup.add(rulerPost);
    for (const mark of [
      { h: 1.75, color: '#22c55e' },
      { h: 3.0, color: '#7c3aed' },
      { h: 5.0, color: '#e040ff' },
    ]) {
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.025, 0.025),
        new THREE.MeshBasicMaterial({ color: mark.color, transparent: true, opacity: 0.45 }),
      );
      tick.position.set(0, mark.h, 0);
      rulerGroup.add(tick);
    }
    scene.add(rulerGroup);

    // Full 3D Void Pocket Dimension Backdrop (toggled live via "Entrar na Dimensão Particular")
    const voidDimension: VoidDimensionParts = buildVoidDimensionSceneGroup(false);
    voidDimension.group.visible = false;
    scene.add(voidDimension.group);

    // Contact shadow texture
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 64;
    cCanvas.height = 64;
    const cCtx = cCanvas.getContext('2d')!;
    const grad = cCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.72)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 64, 64);
    const contactShadowTex = new THREE.CanvasTexture(cCanvas);
    contactShadowTex.colorSpace = THREE.SRGBColorSpace;

    // Main Maike articulated 3D rig (Human 1.75m + embedded 5.00m Titan for transformation)
    const maikeRig: ArticulatedCharacterRig = buildMaikeRig('#a000ff', contactShadowTex);
    scene.add(maikeRig.root);

    // Standalone 5.00m Titã do Vazio rig for side-by-side Height Comparison (1.75m vs 5.00m)
    // AND reused during Cutscene Transformation to physically emerge from the Void Rift behind Maike and possess him!
    const extraTextures: THREE.Texture[] = [];
    const compareTitan: VoidTitanSkeleton = buildVoidTitanRig(extraTextures);
    compareTitan.root.visible = false;
    compareTitan.root.position.set(1.55, 0, -0.2);
    scene.add(compareTitan.root);

    // Interactive Training Dummy + Destructible Purple Dimensional Prison Cage (for Absorb/Prison test)
    const prisonDemoGroup = new THREE.Group();
    prisonDemoGroup.position.set(2.35, 0, 0.6);
    prisonDemoGroup.visible = false;

    const dummyMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.7,
      flatShading: true,
    });
    const dummyBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.28), dummyMat);
    dummyBody.position.y = 0.95;
    const dummyHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), dummyMat);
    dummyHead.position.y = 1.54;
    const dummyLegs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.24), dummyMat);
    dummyLegs.position.y = 0.31;
    prisonDemoGroup.add(dummyBody, dummyHead, dummyLegs);

    const cageGroup = new THREE.Group();
    const cageRingMat = new THREE.MeshBasicMaterial({
      color: '#a000ff',
      transparent: true,
      opacity: 0.88,
    });
    const cageBarMat = new THREE.MeshBasicMaterial({
      color: '#e040ff',
      transparent: true,
      opacity: 0.85,
    });
    const cageBot = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 6, 16), cageRingMat);
    cageBot.rotation.x = Math.PI / 2;
    cageBot.position.y = 0.08;
    const cageTop = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 6, 16), cageRingMat);
    cageTop.rotation.x = Math.PI / 2;
    cageTop.position.y = 2.15;
    cageGroup.add(cageBot, cageTop);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.08, 6), cageBarMat);
      bar.position.set(Math.cos(a) * 0.9, 1.12, Math.sin(a) * 0.9);
      cageGroup.add(bar);
    }
    prisonDemoGroup.add(cageGroup);
    scene.add(prisonDemoGroup);

    const vfx = new VFXSystem(scene);
    const testProjectiles: TestProjectile[] = [];
    const projGeo = new THREE.OctahedronGeometry(0.24, 0);
    const projMat = new THREE.MeshBasicMaterial({ color: '#f97316' });

    const handleResize = () => {
      const w = Math.max(180, container.clientWidth || window.innerWidth);
      const h = Math.max(180, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (isSoftwareGl) {
        const internalH = Math.min(h, 360);
        const internalW = Math.round(internalH * (w / h));
        renderer.setPixelRatio(1);
        renderer.setSize(internalW, internalH, false);
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.setSize(w, h, false);
      }
    };
    handleResize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let lastTransformStep = '';

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 26);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 18);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const applyCameraPreset = (preset: CameraPreset) => {
      const ms = maikeStateRef.current;
      const st = viewerRef.current;
      const isTitan = st.viewMode === 'titan' || ms.form === 'titan' || ms.isTransforming;

      if (preset === 'face') {
        if (st.viewMode === 'compare') {
          controls.target.set(-1.35, 1.54, 0.25);
          camera.position.set(-1.15, 1.58, 1.48);
        } else if (isTitan) {
          controls.target.set(0, 4.38, 0.15);
          camera.position.set(0.35, 4.45, 2.35);
        } else {
          controls.target.set(0, 1.54, 0.08);
          camera.position.set(0.18, 1.58, 1.18);
        }
      } else if (preset === 'scale' || st.viewMode === 'compare') {
        controls.target.set(0.1, 2.35, 0);
        camera.position.set(0.55, 2.75, 10.6);
      } else if (isTitan) {
        controls.target.set(0, 2.5, 0);
        camera.position.set(0.95, 2.95, 9.8);
      } else {
        controls.target.set(0, 0.96, 0);
        camera.position.set(0.35, 1.38, 3.85);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const st = viewerRef.current;
      const ms = maikeStateRef.current;
      st.animTime += dt;
      if (st.hitFlashTimer > 0) st.hitFlashTimer = Math.max(0, st.hitFlashTimer - dt);

      // Advance 5-second real-time Titan transformation when active
      if (ms.isTransforming) {
        const prevProg = ms.transformProgress;
        updateTransformation(ms, dt * 1000);
        const curProg = ms.transformProgress;
        const stepMsg = getTransformStepBanner(curProg);
        if (stepMsg !== lastTransformStep) {
          lastTransformStep = stepMsg;
          setTransformBanner(stepMsg);
        }
        if (prevProg < 0.22 && curProg >= 0.22) {
          vfx.spawnExplosion(new THREE.Vector3(0, 1.5, 0), '#a000ff', '#e040ff', 1.8);
          soundSynth.playPowerCast('teleport');
        }
        if (prevProg < 0.46 && curProg >= 0.46) {
          vfx.spawnExplosion(new THREE.Vector3(0, 2.2, 0), '#a000ff', '#f080ff', 3.1);
          soundSynth.playHit(true);
        }
        if (prevProg < 0.78 && curProg >= 0.78) {
          vfx.spawnExplosion(new THREE.Vector3(0, 2.8, 0), '#e040ff', '#a000ff', 2.8);
          soundSynth.playPowerCast('area');
        }
        if (Math.random() < 0.36) {
          vfx.spawnImpactBurst(
            new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.5 + curProg * 3.1, (Math.random() - 0.5) * 2.4),
            '#a000ff',
            false,
          );
        }
        if (!ms.isTransforming && ms.form === 'titan') {
          vfx.spawnExplosion(new THREE.Vector3(0, 2.6, 0), '#a000ff', '#f080ff', 3.4);
          soundSynth.playHit(true);
          setViewMode('titan');
          setAnimClip('titan_roar');
          st.animClip = 'titan_roar';
          st.animTime = 0;
          setTransformBanner(getTransformStepBanner(1));
          syncUi();
          window.setTimeout(() => setTransformBanner(null), 2800);
        }
      }

      // Toggle Studio vs Void Dimension backdrop
      studioGroup.visible = !st.inVoidDimension;
      voidDimension.group.visible = st.inVoidDimension;
      if (st.inVoidDimension) {
        scene.background = new THREE.Color('#07030e');
        if (scene.fog instanceof THREE.Fog) scene.fog.color.set('#07030e');
        voidDimension.update(dt, elapsed);
      } else {
        scene.background = new THREE.Color('#0c0a16');
        if (scene.fog instanceof THREE.Fog) scene.fog.color.set('#0c0a16');
      }

      // Position rigs for Human / Titan / Compare (1.75m vs 5.00m) / Emerging Spirit Monster during Cutscene!
      const isCompare = st.viewMode === 'compare' && !ms.isTransforming;
      if (ms.isTransforming) {
        const p = ms.transformProgress;
        maikeRig.root.position.x = THREE.MathUtils.damp(maikeRig.root.position.x, 0, 8, dt);
        maikeRig.root.position.z = THREE.MathUtils.damp(maikeRig.root.position.z, 0, 8, dt);
        // Monster physically emerges from Void Portal behind Maike (p 0.14..0.46) and dives INTO his body!
        if (p >= 0.14 && p < 0.47) {
          compareTitan.root.visible = true;
          const phase = (p - 0.14) / 0.33; // 0 -> 1
          const emerging = Math.min(1, phase / 0.58);
          const merging = Math.max(0, (phase - 0.58) / 0.42);
          const zPos = phase < 0.58 ? THREE.MathUtils.lerp(-4.2, -1.25, emerging) : THREE.MathUtils.lerp(-1.25, 0.0, merging);
          const yPos = merging * 0.85;
          const sc = phase < 0.58 ? THREE.MathUtils.lerp(0.55, 1.0, emerging) : THREE.MathUtils.lerp(1.0, 0.28, merging);
          compareTitan.root.position.set(0, yPos, zPos);
          compareTitan.root.scale.setScalar(sc);
          const alpha = Math.max(0.08, 1.0 - merging * 0.92);
          for (const mat of compareTitan.titanMaterials) {
            if (merging > 0.02 && !mat.transparent) {
              mat.transparent = true;
              mat.needsUpdate = true;
            }
            mat.opacity = merging > 0.02 ? alpha : 1.0;
          }
          animateVoidTitanSkeleton(
            compareTitan,
            phase < 0.58 ? 'run' : 'grab',
            st.animTime,
            elapsed,
            dt,
            0,
            phase < 0.58 ? 'sorriso_monstruoso' : 'rugido',
            false,
          );
          compareTitan.leftShoulder.rotation.x = -1.6;
          compareTitan.rightShoulder.rotation.x = -1.6;
        } else {
          compareTitan.root.visible = false;
        }
      } else {
        compareTitan.root.visible = isCompare;
        compareTitan.root.scale.setScalar(1);
        compareTitan.root.position.y = 0;
        for (const mat of compareTitan.titanMaterials) {
          if (mat.transparent) {
            mat.transparent = false;
            mat.needsUpdate = true;
          }
          mat.opacity = 1.0;
        }
        if (isCompare) {
          maikeRig.root.position.x = THREE.MathUtils.damp(maikeRig.root.position.x, -1.35, 8, dt);
          maikeRig.root.position.z = THREE.MathUtils.damp(maikeRig.root.position.z, 0.25, 8, dt);
          compareTitan.root.position.x = THREE.MathUtils.damp(compareTitan.root.position.x, 1.45, 8, dt);
          compareTitan.root.position.z = THREE.MathUtils.damp(compareTitan.root.position.z, -0.15, 8, dt);
        } else {
          maikeRig.root.position.x = THREE.MathUtils.damp(maikeRig.root.position.x, 0, 8, dt);
          maikeRig.root.position.z = THREE.MathUtils.damp(maikeRig.root.position.z, 0, 8, dt);
        }
      }

      // Camera preset handling
      if (st.cameraPresetRequested) {
        applyCameraPreset(st.cameraPresetRequested);
        st.cameraPresetRequested = null;
      }

      // Spawn incoming test projectile (verifies REAL Kamui collision intangibility visually!)
      if (st.spawnAttackTest) {
        st.spawnAttackTest = false;
        const targetY = ms.form === 'titan' ? 2.4 : 1.1;
        const projMesh = new THREE.Mesh(projGeo, projMat);
        const startPos = new THREE.Vector3(maikeRig.root.position.x - 4.8, targetY, 0.15);
        projMesh.position.copy(startPos);
        scene.add(projMesh);
        testProjectiles.push({
          mesh: projMesh,
          pos: startPos,
          vel: new THREE.Vector3(8.5, 0, 0),
          checkedHit: false,
          life: 0,
        });
      }

      // Update incoming test projectiles
      for (let i = testProjectiles.length - 1; i >= 0; i--) {
        const tp = testProjectiles[i];
        tp.life += dt;
        tp.pos.addScaledVector(tp.vel, dt);
        tp.mesh.position.copy(tp.pos);
        tp.mesh.rotation.y += dt * 9;
        tp.mesh.rotation.x += dt * 7;

        const distToMaike = Math.abs(tp.pos.x - maikeRig.root.position.x);
        if (!tp.checkedHit && distToMaike < 0.35) {
          tp.checkedHit = true;
          const hitConnects = canReceiveHit(ms, 'arena', 'torso');
          if (!hitConnects) {
            // TRUE INTANGIBILITY: projectile passes straight through with purple phase ripple!
            vfx.spawnImpactBurst(tp.pos.clone(), '#e040ff', false);
            soundSynth.playPowerCast('teleport');
            showNotice('INTANGÍVEL · O ataque ATRAVESSOU o corpo de Maike com 0 de dano e 0 colisão!');
          } else {
            // TANGIBLE HIT: stops projectile & plays impact burst!
            vfx.spawnExplosion(tp.pos.clone(), '#f97316', '#ef4444', 1.1);
            soundSynth.playHit(false);
            st.hitFlashTimer = 0.28;
            st.animClip = 'hit';
            st.animTime = 0;
            setAnimClip('hit');
            showNotice('TANGÍVEL · Ataque colidiu com Maike! (Ative Intangibilidade para atravessar)');
            scene.remove(tp.mesh);
            testProjectiles.splice(i, 1);
            continue;
          }
        }

        if (tp.life > 1.35) {
          scene.remove(tp.mesh);
          testProjectiles.splice(i, 1);
        }
      }

      // Prison demo visibility + hit/break VFX
      const trapped = ms.trappedOpponent;
      prisonDemoGroup.visible = Boolean(trapped);
      if (trapped) {
        const activePrison = trapped.prison && !trapped.prison.destroyed ? trapped.prison : null;
        cageGroup.visible = Boolean(activePrison);
        if (activePrison) {
          cageGroup.rotation.y += dt * 1.1;
          const hpRatio = activePrison.maxHp > 0 ? activePrison.hp / activePrison.maxHp : 0;
          cageBarMat.opacity = 0.4 + hpRatio * 0.55;
        }
      }
      if (st.spawnPrisonHitVfx) {
        st.spawnPrisonHitVfx = false;
        vfx.spawnImpactBurst(prisonDemoGroup.position.clone().setY(1.2), '#e040ff', true);
      }
      if (st.spawnPrisonBreakVfx) {
        st.spawnPrisonBreakVfx = false;
        vfx.spawnExplosion(prisonDemoGroup.position.clone().setY(1.2), '#a000ff', '#f080ff', 1.9);
      }
      if (st.spawnTitanSkillVfx) {
        st.spawnTitanSkillVfx = null;
        vfx.spawnExplosion(maikeRig.root.position.clone().setY(2.2), '#a000ff', '#e040ff', 2.4);
      }

      // Animate Main Maike Rig (Human 1.75m or 5.00m Titan + Intangibility + Weapons + Portal + 5s Transformation)
      const equippedObj = getEquipmentById(ms.equippedItemId);
      const presenceGlow = ms.level >= 90 && ms.form === 'human' && !ms.isTransforming ? 0.35 : 0;
      animateCharacterRig(
        maikeRig,
        st.animClip,
        st.animTime,
        elapsed,
        dt,
        0,
        ms.intangible ? 0.85 : ms.form === 'titan' ? 1.0 : 0.2,
        0,
        1.0,
        false,
        0,
        false,
        false,
        'none',
        {
          maikeForm: ms.form,
          maikeIntangible: ms.intangible,
          maikeTransforming: ms.isTransforming,
          maikeTransformProgress: ms.transformProgress,
          maikeEquippedWeapon: equippedObj?.kind ?? null,
          maikePortalActive: st.portalOpen || ms.isTransforming,
          maikePortalPurpose: ms.portalPurpose,
          maikePresencePulse: presenceGlow,
          maikeHumanExpression: st.humanExpr,
          maikeTitanExpression: st.titanExpr,
        },
      );

      // Animate standalone 5.00m Titan in Height Comparison mode
      if (isCompare) {
        animateVoidTitanSkeleton(
          compareTitan,
          'idle',
          st.animTime,
          elapsed,
          dt,
          0,
          st.titanExpr,
          false,
        );
      }

      vfx.update(dt);
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 16);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      controls.dispose();
      vfx.dispose();
      maikeRig.dispose();
      for (const tex of extraTextures) tex.dispose();
      projGeo.dispose();
      projMat.dispose();
      contactShadowTex.dispose();
      renderer.dispose();
    };
  }, []);

  const ms = maikeStateRef.current;
  const effStats = getEffectiveStats(ms);
  const personality = getPersonality(ms);
  const equippedItem = getEquipmentById(ms.equippedItemId);
  const isTitanActive = ms.form === 'titan';
  const heightMeters = isTitanActive ? MAIKE_CONFIG.titanHeight : MAIKE_CONFIG.humanHeight;

  // Consume uiTick cleanly to guarantee re-render updates from ref state
  void uiTick;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0a0814] text-slate-100">
      {/* Top Studio Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-purple-900/70 bg-[#110c1e] px-3 py-2 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-display text-sm font-bold tracking-wide text-purple-200 sm:text-base">
              Visualizador 3D & Arena de Testes — Maike & Titã do Vazio (Nhar&apos;Zul)
            </h2>
            <span className="border border-fuchsia-500/70 bg-fuchsia-950/60 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-fuchsia-200">
              ??? · Nv.{level}
            </span>
          </div>
          <p className="hidden text-[11px] text-slate-400 sm:block">
            Arraste 360° · Scroll para zoom · Humano 1,75 m vs Titã do Vazio 5,00 m · Colisão de Intangibilidade real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* View Mode Switcher */}
          <div className="flex border border-purple-800/80 bg-[#161028]">
            {([
              { id: 'human', label: 'Humano (1,75 m)' },
              { id: 'titan', label: 'Titã (5,00 m)' },
              { id: 'compare', label: 'Comparar 1,75 vs 5,00 m' },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => handleViewMode(m.id)}
                className={`px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === m.id
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-300 hover:bg-purple-950/60 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Camera Zoom Presets */}
          <button
            onClick={() => {
              viewerRef.current.cameraPresetRequested = 'face';
            }}
            className="flex items-center gap-1 border border-emerald-600/70 bg-emerald-950/40 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5" />
            Rosto
          </button>

          <button
            onClick={() => {
              viewerRef.current.cameraPresetRequested = viewMode === 'compare' ? 'scale' : 'body';
            }}
            title="Centralizar câmera"
            className="flex items-center gap-1 border border-slate-700 bg-[#161224] px-2 py-1 text-xs text-slate-200 hover:border-purple-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onClose}
            className="flex items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-500 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            Fechar
          </button>
        </div>
      </div>

      {/* Main 3D Viewport */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={canvasWrapRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Live Telemetry Overlay */}
        <div className="pointer-events-none absolute top-3 left-3 max-w-xs border border-purple-700/70 bg-[#100b1d]/92 px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display font-bold text-purple-200">
              {viewMode === 'compare'
                ? 'Escala Real: 1,75 m vs 5,00 m'
                : isTitanActive
                ? 'Titã do Vazio — Nhar\'Zul'
                : 'Maike — Forma Humana'}
            </span>
            <span className="font-mono-num text-[11px] font-bold text-emerald-300">
              {heightMeters.toFixed(2).replace('.', ',')} m
            </span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-purple-900/60 pt-1.5 font-mono-num text-[10px]">
            <div className="col-span-2">
              <span className="text-slate-400">VIDA:</span>{' '}
              <span className="font-bold text-rose-300">
                {Math.round(ms.hp)} / {Math.round(ms.maxHp)} HP {isTitanActive ? '(10×)' : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-400">FOR:</span>{' '}
              <span className="font-bold text-fuchsia-300">{Math.round(effStats.strength)}</span>
            </div>
            <div>
              <span className="text-slate-400">RES / VEL:</span>{' '}
              <span className="font-bold text-emerald-300">
                {Math.round(effStats.defense)} / {Math.round(effStats.speed)}
              </span>
            </div>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span
              className={`border px-1.5 py-0.5 font-bold ${
                ms.intangible
                  ? 'border-fuchsia-400 bg-fuchsia-950/70 text-fuchsia-200'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300'
              }`}
            >
              {ms.intangible ? 'INTANGÍVEL (0 colisão)' : 'TANGÍVEL'}
            </span>
            <span className="border border-purple-800/70 bg-purple-950/50 px-1.5 py-0.5 text-purple-200">
              {personality.confidence >= 90 ? 'IA: Nhar\'Zul Dominante' : 'IA: Tímido & Atrapalhado'}
            </span>
            {equippedItem && (
              <span className="border border-emerald-700/70 bg-emerald-950/50 px-1.5 py-0.5 text-emerald-200">
                Arma: {equippedItem.name}
              </span>
            )}
          </div>
          {ms.trappedOpponent && (
            <div className="mt-1.5 border-t border-purple-900/60 pt-1 text-[10px] text-amber-200">
              Absorvido: Alvo de Treino ({Math.round(ms.trappedOpponent.preservedHp)}/
              {ms.trappedOpponent.preservedMaxHp} HP) ·{' '}
              {ms.trappedOpponent.prison && !ms.trappedOpponent.prison.destroyed
                ? `Prisão ${Math.round(ms.trappedOpponent.prison.hp)}/${ms.trappedOpponent.prison.maxHp} HP`
                : 'Sem jaula ativa'}
            </div>
          )}
        </div>

        {/* Right Top Level Quick Bar */}
        <div className="absolute top-3 right-3 hidden border border-purple-800/70 bg-[#100b1d]/92 px-3 py-2 text-xs md:block">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-slate-300">Nível de Maike</span>
            <span className="font-mono-num font-bold text-fuchsia-300">Nv. {level} / 100</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={level}
            onChange={(e) => handleSetLevel(Number(e.target.value))}
            className="mt-1.5 w-44 accent-purple-500"
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {LEVEL_CHIPS.map((lvl) => (
              <button
                key={lvl}
                onClick={() => handleSetLevel(lvl)}
                className={`border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                  level === lvl
                    ? 'border-fuchsia-400 bg-purple-700 text-white'
                    : 'border-slate-800 bg-[#181229] text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* 5-Second Real-Time Transformation Sequence Banner */}
        {transformBanner && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-4">
            <div className="border border-fuchsia-400 bg-[#160828]/95 px-4 py-2 text-center shadow-2xl">
              <div className="font-display text-[11px] font-bold tracking-widest text-fuchsia-300 uppercase">
                Possessão Suprema — Transformação em Tempo Real (5s)
              </div>
              <div className="mt-0.5 text-xs font-semibold text-white">{transformBanner}</div>
            </div>
          </div>
        )}

        {/* Live Action Feedback Callout */}
        {statusBanner && !transformBanner && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
            <div className="border border-purple-400/90 bg-[#140c24]/95 px-4 py-1.5 text-center text-xs font-semibold text-purple-100 shadow-lg">
              {statusBanner}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Studio Panel */}
      <div className="shrink-0 border-t border-purple-900/70 bg-[#110c1e]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-950/90 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {([
              { id: 'powers', label: 'Testes & Poderes' },
              { id: 'animations', label: isTitanActive ? 'Animações Titã' : 'Animações Humano' },
              { id: 'expressions', label: isTitanActive ? 'Expressões Titã (6)' : 'Expressões Humano (8)' },
              { id: 'inventory', label: `Arsenal (${ms.inventory.length})` },
              { id: 'progression', label: 'Progressão Nv.1–100' },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setPanelTab(t.id);
                  setPanelCollapsed(false);
                }}
                className={`border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  panelTab === t.id && !panelCollapsed
                    ? 'border-purple-400 bg-purple-600/25 text-purple-100'
                    : 'border-slate-800 bg-[#171128] text-slate-400 hover:text-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePlay5sTransformation}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white transition-opacity whitespace-nowrap ${
                level >= 100
                  ? 'bg-gradient-to-r from-purple-700 to-fuchsia-600 hover:opacity-90'
                  : 'border border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              {level >= 100 ? <Sparkles className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Cutscene Possessão (Nhar&apos;Zul)
            </button>

            <button
              onClick={() => setPanelCollapsed((v) => !v)}
              className="flex items-center gap-1 border border-slate-700 bg-[#171226] px-2 py-1 text-xs text-slate-300 hover:text-white"
            >
              {panelCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {panelCollapsed ? 'Abrir' : 'Recolher'}
            </button>
          </div>
        </div>

        {!panelCollapsed && (
          <div className="max-h-40 overflow-y-auto px-3 py-2.5 sm:px-5">
            {panelTab === 'powers' && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={handleToggleIntangibility}
                    className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold ${
                      ms.intangible
                        ? 'border-fuchsia-400 bg-fuchsia-700/35 text-fuchsia-100'
                        : 'border-purple-800/80 bg-[#19112c] text-purple-200 hover:border-purple-400'
                    }`}
                  >
                    <Ghost className="h-3.5 w-3.5" />
                    {ms.intangible ? 'Desativar Intangibilidade' : 'Ativar Intangibilidade (Nv.10)'}
                  </button>

                  <button
                    onClick={handleTestIncomingAttack}
                    className="flex items-center gap-1.5 border border-orange-500/80 bg-orange-950/40 px-2.5 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-900/50"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Testar Ataque Atravessando
                  </button>

                  <button
                    onClick={handleTestAttackMaterialize}
                    className="flex items-center gap-1.5 border border-amber-500/80 bg-amber-950/40 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/50"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Atacar (Materializa)
                  </button>

                  <button
                    onClick={handleTogglePortal}
                    className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold ${
                      portalOpen
                        ? 'border-purple-400 bg-purple-700/40 text-white'
                        : 'border-purple-800/80 bg-[#19112c] text-purple-200 hover:border-purple-400'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {portalOpen ? 'Fechar Portal' : 'Abrir Portal Dimensional'}
                  </button>

                  <button
                    onClick={handleToggleDimension}
                    className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold ${
                      inVoidDimension
                        ? 'border-emerald-400 bg-emerald-800/35 text-emerald-100'
                        : 'border-purple-800/80 bg-[#19112c] text-purple-200 hover:border-emerald-400'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5" />
                    {inVoidDimension ? 'Sair da Dimensão Particular' : 'Entrar na Dimensão Particular'}
                  </button>

                  <button
                    onClick={handleAbsorbAndPrison}
                    className="flex items-center gap-1.5 border border-violet-600/80 bg-violet-950/40 px-2.5 py-1.5 text-xs font-semibold text-violet-200 hover:border-violet-400"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Absorver & Prender Alvo (Nv.35/50)
                  </button>

                  {ms.trappedOpponent?.prison && !ms.trappedOpponent.prison.destroyed && (
                    <button
                      onClick={handleDamagePrison}
                      className="border border-rose-500/80 bg-rose-950/50 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-900/60"
                    >
                      Atacar Prisão (-45 HP)
                    </button>
                  )}

                  {ms.trappedOpponent && (
                    <button
                      onClick={handleReleasePrisoner}
                      className="border border-slate-600 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-400"
                    >
                      Liberar Alvo
                    </button>
                  )}
                </div>

                {isTitanActive && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-purple-900/60 pt-2">
                    <span className="text-[11px] font-bold text-fuchsia-300">Golpes Nhar&apos;Zul:</span>
                    {MAIKE_TITAN_SKILLS.map((sk) => (
                      <button
                        key={sk.name}
                        onClick={() =>
                          handleTriggerTitanSkill(
                            sk.name,
                            sk.name === 'Rugido do Vazio'
                              ? 'titan_roar'
                              : sk.name === 'Esmagamento Dimensional' || sk.name === 'Colapso Dimensional'
                              ? 'titan_smash'
                              : sk.name === 'Agarrão Dimensional'
                              ? 'grab'
                              : 'punch',
                          )
                        }
                        className="border border-fuchsia-700/70 bg-fuchsia-950/40 px-2 py-1 text-[11px] font-semibold text-fuchsia-100 hover:border-fuchsia-400"
                      >
                        {sk.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {panelTab === 'animations' && (
              <div className="flex flex-wrap gap-1.5">
                {(isTitanActive ? TITAN_ANIMS : HUMAN_ANIMS).map((a) => (
                  <button
                    key={a.clip}
                    onClick={() => handleTriggerAnim(a.clip)}
                    className={`border px-2.5 py-1 text-xs font-medium transition-colors ${
                      animClip === a.clip
                        ? 'border-fuchsia-400 bg-purple-800/70 text-white'
                        : 'border-slate-800 bg-[#171128] text-slate-300 hover:border-purple-500'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            {panelTab === 'expressions' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(isTitanActive ? TITAN_EXPRESSIONS : HUMAN_EXPRESSIONS).map((ex) => {
                  const active = isTitanActive ? titanExpr === ex.id : humanExpr === ex.id;
                  return (
                    <button
                      key={ex.id}
                      onClick={() => {
                        if (isTitanActive) setTitanExpr(ex.id as MaikeTitanExpression);
                        else setHumanExpr(ex.id as MaikeHumanExpression);
                        viewerRef.current.cameraPresetRequested = 'face';
                      }}
                      className={`border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-emerald-400 bg-emerald-900/40 text-white'
                          : 'border-slate-800 bg-[#171128] text-slate-300 hover:border-purple-400'
                      }`}
                    >
                      {ex.label}
                    </button>
                  );
                })}
              </div>
            )}

            {panelTab === 'inventory' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">
                    Arsenal Dimensional Persistente (zero duplicação · retirar remove do depósito)
                  </span>
                  {equippedItem && (
                    <button
                      onClick={handleStoreItem}
                      className="border border-emerald-500/80 bg-emerald-950/50 px-2.5 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"
                    >
                      Guardar {equippedItem.name} no Vazio
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                  {MAIKE_EQUIPMENT_CATALOG.map((item) => {
                    const isEquipped = ms.equippedItemId === item.id;
                    const inStorage = ms.inventory.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => (isEquipped ? handleStoreItem() : handleWithdrawItem(item.id))}
                        disabled={!inStorage && !isEquipped}
                        className={`border px-2.5 py-1.5 text-left text-xs transition-colors ${
                          isEquipped
                            ? 'border-emerald-400 bg-emerald-950/60 text-white'
                            : inStorage
                            ? 'border-purple-800/80 bg-[#18112b] text-purple-100 hover:border-fuchsia-400'
                            : 'border-slate-800 bg-slate-950/60 text-slate-500'
                        }`}
                      >
                        <div className="font-bold">{item.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {isEquipped ? 'Equipado (em mãos)' : inStorage ? 'No Vazio (1 un.)' : 'Indisponível'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {panelTab === 'progression' && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                {MAIKE_PROGRESSION_LADDER.map((m) => {
                  const unlocked = level >= m.level;
                  return (
                    <button
                      key={m.level}
                      onClick={() => handleSetLevel(m.level)}
                      className={`border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        unlocked
                          ? 'border-purple-500/80 bg-purple-950/45 text-purple-100'
                          : 'border-slate-800 bg-[#141022] text-slate-500 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono-num text-[11px] font-bold">
                        <span className={unlocked ? 'text-fuchsia-300' : 'text-slate-500'}>Nv.{m.level}</span>
                        <span>{unlocked ? 'ATIVO' : 'BLOQ.'}</span>
                      </div>
                      <div className="mt-0.5 truncate font-semibold">{m.title}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
