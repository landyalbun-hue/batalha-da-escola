import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowLeft,
  Bone,
  Camera,
  Flame,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import {
  animateMalakorDualRig,
  animateMalakorHumanStoryMode,
  animateMalakorMonsterShowcase,
  buildMalakorDualRig,
  MALAKOR_HUMAN_COMBO_SEQUENCE,
  type MalakorDualRig,
  type MalakorStoryProceduralOverlay,
  type MonsterFourArmAnimId,
} from '../engine/malakorRig';
import { preloadMalakorModels } from '../engine/malakorGlbLoader';
import { nexusAnimationLibrary } from '../engine/animation/nexusAnimationLibrary';
import { MalakorTransformationStage } from '../engine/ultimates/MalakorTransformationStage';
import type { MalakorExpression } from '../engine/malakorSystem';
import type { AnimClip } from '../engine/characterMesh';

interface AnimationLabModalProps {
  onClose: () => void;
}

type LabFormMode = 'human' | 'monster';
type LabCategoryTab = 'story_ual1' | 'story_pending' | 'combat_human' | 'extra_ual1' | 'monster_4arm';
type LabCameraPreset = 'full' | 'face' | 'side' | 'back' | 'hands';

interface LabAnimItem {
  id: string;
  label: string;
  tab: LabCategoryTab;
  form: LabFormMode;
  badge: string;
  notes: string;
  ualClipName?: string;
  proceduralOverlay?: MalakorStoryProceduralOverlay;
  combatClip?: AnimClip;
  humanBoxingStep?: number;
  monsterAnimId?: MonsterFourArmAnimId;
  durationSec: number;
}

const HUMAN_LAB_ITEMS: readonly LabAnimItem[] = [
  // Modo História (16 UAL1 verificadas)
  { id: 'ual:Idle_Loop', label: 'Repouso Natural', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Postura relaxada fora de combate', ualClipName: 'Idle_Loop', durationSec: 4.13 },
  { id: 'ual:Idle_Talking_Loop', label: 'Conversar em Pé', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Diálogo natural no campus', ualClipName: 'Idle_Talking_Loop', durationSec: 12.17 },
  { id: 'ual:Walk_Formal_Loop', label: 'Caminhada Elegante (Professor)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Caminhada formal padrão de Professor Malakor', ualClipName: 'Walk_Formal_Loop', durationSec: 1.07 },
  { id: 'ual:Walk_Loop', label: 'Caminhada Normal', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Caminhada casual natural', ualClipName: 'Walk_Loop', durationSec: 1.1 },
  { id: 'ual:Jog_Fwd_Loop', label: 'Corrida Leve (Jog)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Trote leve sem deslizamento', ualClipName: 'Jog_Fwd_Loop', durationSec: 0.77 },
  { id: 'ual:Sprint_Loop', label: 'Corrida Rápida (Sprint)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Corrida em velocidade máxima', ualClipName: 'Sprint_Loop', durationSec: 0.67 },
  { id: 'ual:Sitting_Enter', label: 'Sentar (Entrada)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Transição suave para cadeira/banco', ualClipName: 'Sitting_Enter', durationSec: 0.87 },
  { id: 'ual:Sitting_Idle_Loop', label: 'Sentado (Repouso)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Permanecer sentado com postura natural', ualClipName: 'Sitting_Idle_Loop', durationSec: 4.13 },
  { id: 'ual:Sitting_Talking_Loop', label: 'Conversar Sentado', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Diálogo sentado em sala/refeitório', ualClipName: 'Sitting_Talking_Loop', durationSec: 12.17 },
  { id: 'ual:Sitting_Exit', label: 'Levantar (Saída)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Levantar da cadeira naturalmente', ualClipName: 'Sitting_Exit', durationSec: 1.2 },
  { id: 'ual:Interact', label: 'Interagir com Objeto', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Abrir portas, acionar painéis e terminais', ualClipName: 'Interact', durationSec: 0.73 },
  { id: 'ual:PickUp_Table', label: 'Pegar Objeto na Mesa', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Pegar itens ou documentos sobre mesa', ualClipName: 'PickUp_Table', durationSec: 1.33 },
  { id: 'ual:Fixing_Kneeling', label: 'Ajoelhar (Base Transformação)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Base estrutural ajoelhada (pernas usadas na transformação)', ualClipName: 'Fixing_Kneeling', durationSec: 4.13 },
  { id: 'ual:Jump_Start', label: 'Iniciar Salto', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Impulso inicial de salto', ualClipName: 'Jump_Start', durationSec: 0.4 },
  { id: 'ual:Jump_Loop', label: 'No Ar (Salto)', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Sustentação aérea', ualClipName: 'Jump_Loop', durationSec: 0.73 },
  { id: 'ual:Jump_Land', label: 'Aterrissar', tab: 'story_ual1', form: 'human', badge: 'UAL1', notes: 'Amortecimento ao tocar o chão', ualClipName: 'Jump_Land', durationSec: 0.4 },

  // 7 Atividades Pendentes do Modo História (Ausentes no UAL1 -> Procedurais Dedicadas)
  { id: 'pending:Study', label: 'Estudar na Mesa', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — camada procedural sobre Sitting_Idle_Loop', ualClipName: 'Sitting_Idle_Loop', proceduralOverlay: 'study', durationSec: 4.0 },
  { id: 'pending:ReadBook', label: 'Ler Livro', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — postura dedicada segurando livro', ualClipName: 'Idle_Loop', proceduralOverlay: 'read_book', durationSec: 4.0 },
  { id: 'pending:Sleep', label: 'Dormir / Descansar', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — olhos fechados e respiração lenta', ualClipName: 'Sitting_Idle_Loop', proceduralOverlay: 'sleep', durationSec: 4.0 },
  { id: 'pending:Eat', label: 'Comer / Beber', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — ciclo natural de alimentação sentado', ualClipName: 'Sitting_Idle_Loop', proceduralOverlay: 'eat', durationSec: 3.6 },
  { id: 'pending:UsePhone', label: 'Usar Celular', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — postura olhando para o telefone', ualClipName: 'Idle_Loop', proceduralOverlay: 'phone', durationSec: 4.0 },
  { id: 'pending:TeachClass', label: 'Ministrar Aula', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — gestos docentes sobre Idle_Talking_Loop', ualClipName: 'Idle_Talking_Loop', proceduralOverlay: 'teach', durationSec: 6.0 },
  { id: 'pending:ClimbStairs', label: 'Subir Escadas', tab: 'story_pending', form: 'human', badge: 'Procedural', notes: 'Ausente em UAL1_Standard.glb — inclinação e cadência sobre Walk_Loop', ualClipName: 'Walk_Loop', proceduralOverlay: 'stairs', durationSec: 1.5 },

  // Combate VS Humano (UAL1 + Boxe Técnico Exclusivo)
  { id: 'vs:guard', label: 'Guarda Técnica de Boxe', tab: 'combat_human', form: 'human', badge: 'VS Boxe', notes: 'Postura de luta fechada com punhos cerrados', combatClip: 'idle', durationSec: 2.0 },
  { id: 'vs:Punch_Jab', label: 'Soco Jab Esquerdo (UAL1)', tab: 'combat_human', form: 'human', badge: 'UAL1 VS', notes: 'Soco rápido esquerdo retargetado + punhos cerrados', combatClip: 'punch', humanBoxingStep: 0, durationSec: 0.45 },
  { id: 'vs:Punch_Cross', label: 'Soco Direto Direito (UAL1)', tab: 'combat_human', form: 'human', badge: 'UAL1 VS', notes: 'Direto potente direito retargetado + punhos cerrados', combatClip: 'punch', humanBoxingStep: 1, durationSec: 0.5 },
  { id: 'vs:Heavy_Exclusive', label: 'Golpe Pesado Adaptativo', tab: 'combat_human', form: 'human', badge: 'Exclusivo', notes: 'Finalizador pesado exclusivo do Combo 3', combatClip: 'heavy', humanBoxingStep: 7, durationSec: 0.56 },
  { id: 'vs:Hit_Chest', label: 'Impacto no Peito (UAL1)', tab: 'combat_human', form: 'human', badge: 'UAL1 VS', notes: 'Reação corporal ao receber golpe médio', combatClip: 'hit', durationSec: 0.52 },
  { id: 'vs:Hit_Head', label: 'Impacto na Cabeça (UAL1)', tab: 'combat_human', form: 'human', badge: 'UAL1 VS', notes: 'Reação de cabeça ao receber golpe forte', combatClip: 'hit', humanBoxingStep: 1, durationSec: 0.6 },
  { id: 'vs:Roll', label: 'Esquiva / Rolamento (UAL1)', tab: 'combat_human', form: 'human', badge: 'UAL1 VS', notes: 'Rolamento ágil de esquiva em combate', combatClip: 'dodge', durationSec: 0.75 },

  // Extras reais da biblioteca UAL1
  { id: 'ual:Crouch_Idle_Loop', label: 'Agachado (Repouso)', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Crouch_Idle_Loop', durationSec: 2.1 },
  { id: 'ual:Crouch_Fwd_Loop', label: 'Andar Agachado', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Crouch_Fwd_Loop', durationSec: 1.07 },
  { id: 'ual:Push_Loop', label: 'Empurrar Objeto', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Push_Loop', durationSec: 1.5 },
  { id: 'ual:Death01', label: 'Queda / Derrota', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Death01', durationSec: 2.4 },
  { id: 'ual:Spell_Simple_Idle_Loop', label: 'Canalizar Energia', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Spell_Simple_Idle_Loop', durationSec: 1.6 },
  { id: 'ual:Spell_Simple_Shoot', label: 'Disparo de Energia', tab: 'extra_ual1', form: 'human', badge: 'UAL1 Extra', notes: 'Clipe real adicional presente em UAL1_Standard.glb', ualClipName: 'Spell_Simple_Shoot', durationSec: 0.8 },
];

const MONSTER_LAB_ITEMS: readonly LabAnimItem[] = [
  { id: 'm:idle', label: 'Postura Predatória 4 Braços', tab: 'monster_4arm', form: 'monster', badge: '4 Braços', notes: 'Superiores prontos para golpear, inferiores em guarda/agarrão', monsterAnimId: 'monster_idle', durationSec: 3.0 },
  { id: 'm:sprint', label: 'Corrida Monstruosa', tab: 'monster_4arm', form: 'monster', badge: '4 Braços', notes: 'Corrida agressiva com os 4 braços bombeando independentes', monsterAnimId: 'monster_sprint', durationSec: 1.2 },
  { id: 'm:punch_bl', label: 'Soco Braço Superior Esquerdo', tab: 'monster_4arm', form: 'monster', badge: 'back.L', notes: 'Golpe independente em upper.back.L + fore.back.L', monsterAnimId: 'monster_punch_bl', durationSec: 0.48 },
  { id: 'm:punch_br', label: 'Soco Braço Superior Direito', tab: 'monster_4arm', form: 'monster', badge: 'back.R', notes: 'Golpe independente em upper.back.R + fore.back.R', monsterAnimId: 'monster_punch_br', durationSec: 0.48 },
  { id: 'm:punch_fl', label: 'Soco Braço Inferior Esquerdo', tab: 'monster_4arm', form: 'monster', badge: 'front.L', notes: 'Golpe independente em upper.front.L + fore.front.L', monsterAnimId: 'monster_punch_fl', durationSec: 0.48 },
  { id: 'm:punch_fr', label: 'Soco Braço Inferior Direito', tab: 'monster_4arm', form: 'monster', badge: 'front.R', notes: 'Golpe independente em upper.front.R + fore.front.R', monsterAnimId: 'monster_punch_fr', durationSec: 0.48 },
  { id: 'm:quad_combo', label: 'Combo 4 Punhos (SE→SD→IE→ID)', tab: 'monster_4arm', form: 'monster', badge: 'Combo 4x', notes: 'Sequência contínua alternando todos os 4 braços sem clipping', monsterAnimId: 'monster_quad_combo', durationSec: 1.68 },
  { id: 'm:grab_leg', label: 'Agarrar Perna e Bater no Chão', tab: 'monster_4arm', form: 'monster', badge: 'Ultimate II', notes: 'Arremesso brutal alternando esquerda e direita', monsterAnimId: 'monster_grab_leg', durationSec: 2.2 },
  { id: 'm:grab_head', label: 'Agarrar Cabeça', tab: 'monster_4arm', form: 'monster', badge: 'Ultimate II', notes: 'Ergue o adversário pela cabeça na altura dos olhos', monsterAnimId: 'monster_grab_head', durationSec: 2.0 },
  { id: 'm:lift', label: 'Erguer Adversário (4 Braços)', tab: 'monster_4arm', form: 'monster', badge: '4 Braços', notes: 'Braços superiores erguem acima da cabeça enquanto inferiores estabilizam', monsterAnimId: 'monster_lift', durationSec: 2.4 },
  { id: 'm:throw', label: 'Arremessar Adversário', tab: 'monster_4arm', form: 'monster', badge: 'Ultimate II', notes: 'Torção de tronco e arremesso devastador à distância', monsterAnimId: 'monster_throw', durationSec: 2.1 },
  { id: 'm:kneel', label: 'Ajoelhar Pesado (Fumaça Boca)', tab: 'monster_4arm', form: 'monster', badge: 'Fumaça', notes: 'Joelho no chão, cabeça baixa e fumaça quente saindo da boca', monsterAnimId: 'monster_kneel', durationSec: 4.0 },
  { id: 'm:rise_slow', label: 'Levantar Lentamente', tab: 'monster_4arm', form: 'monster', badge: 'Fumaça', notes: 'Levanta o olhar ameaçador e ergue-se até 3,05m', monsterAnimId: 'monster_rise_slow', durationSec: 3.8 },
  { id: 'm:roar', label: 'Rugido Monstruoso', tab: 'monster_4arm', form: 'monster', badge: 'Fumaça', notes: 'Rugido real do GLB com mandíbula aberta e fumaça carmesim', monsterAnimId: 'monster_roar', durationSec: 2.2 },
  { id: 'm:pant_smoke', label: 'Respiração Ofegante + Fumaça', tab: 'monster_4arm', form: 'monster', badge: 'Fumaça', notes: 'Peito e ombros ofegantes com fumaça exalada diretamente do osso da boca', monsterAnimId: 'monster_pant_smoke', durationSec: 3.2 },
];

const EXPRESSIONS: { id: MalakorExpression; label: string }[] = [
  { id: 'neutro', label: 'Neutro' },
  { id: 'serio', label: 'Sério' },
  { id: 'confiante', label: 'Confiante' },
  { id: 'sorriso_arrogante', label: 'Sorriso Frio' },
  { id: 'irritado', label: 'Irritado' },
  { id: 'furia', label: 'Fúria' },
  { id: 'dor', label: 'Dor' },
  { id: 'surpreso', label: 'Surpreso' },
  { id: 'concentrado', label: 'Pensativo' },
  { id: 'sorriso_sombrio', label: 'Sorriso Sombrio' },
  { id: 'desprezo', label: 'Desprezo' },
  { id: 'determinacao', label: 'Esforço / Grito' },
];

interface MouthSmokePuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  active: boolean;
}

export const AnimationLabModal: React.FC<AnimationLabModalProps> = ({ onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [formMode, setFormMode] = useState<LabFormMode>('human');
  const [activeTab, setActiveTab] = useState<LabCategoryTab>('story_ual1');
  const [selectedItemId, setSelectedItemId] = useState<string>('ual:Walk_Formal_Loop');
  const [playing, setPlaying] = useState<boolean>(true);
  const [looping, setLooping] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1.0);
  const [expression, setExpression] = useState<MalakorExpression>('serio');
  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [retargetEnabled, setRetargetEnabled] = useState<boolean>(() =>
    nexusAnimationLibrary.isRetargetingEnabled(),
  );
  const [cameraPreset, setCameraPreset] = useState<LabCameraPreset>('full');
  const [comboPreview, setComboPreview] = useState<null | 1 | 2 | 3>(null);
  const [transformPreview, setTransformPreview] = useState<boolean>(false);
  const [transformTimeDisplay, setTransformTimeDisplay] = useState<number>(0);
  const [libraryStatus, setLibraryStatus] = useState<string>('Carregando UAL1_Standard.glb...');
  const [mappedBonesCount, setMappedBonesCount] = useState<number>(51);
  const [clipCount, setClipCount] = useState<number>(0);

  // Live mutable state ref for RAF loop (avoids re-creating WebGL context on UI clicks)
  const stateRef = useRef({
    formMode,
    selectedItemId,
    playing,
    looping,
    speed,
    expression,
    showSkeleton,
    comboPreview,
    transformPreview,
    restartNonce: 0,
    cameraPreset,
    cameraApplyNonce: 0,
  });

  stateRef.current.formMode = formMode;
  stateRef.current.selectedItemId = selectedItemId;
  stateRef.current.playing = playing;
  stateRef.current.looping = looping;
  stateRef.current.speed = speed;
  stateRef.current.expression = expression;
  stateRef.current.showSkeleton = showSkeleton;
  stateRef.current.comboPreview = comboPreview;
  stateRef.current.transformPreview = transformPreview;
  stateRef.current.cameraPreset = cameraPreset;

  const allItems = useMemo(() => [...HUMAN_LAB_ITEMS, ...MONSTER_LAB_ITEMS], []);
  const itemMap = useMemo(() => {
    const m = new Map<string, LabAnimItem>();
    for (const it of allItems) m.set(it.id, it);
    return m;
  }, [allItems]);

  const visibleItems = useMemo(() => {
    if (formMode === 'monster') return MONSTER_LAB_ITEMS;
    return HUMAN_LAB_ITEMS.filter((it) => it.tab === activeTab);
  }, [formMode, activeTab]);

  const selectedItem = itemMap.get(selectedItemId) ?? HUMAN_LAB_ITEMS[0];

  const handleSelectForm = (nextForm: LabFormMode) => {
    setTransformPreview(false);
    setComboPreview(null);
    setFormMode(nextForm);
    if (nextForm === 'monster') {
      setActiveTab('monster_4arm');
      setSelectedItemId('m:idle');
      setExpression('furia');
    } else {
      setActiveTab('story_ual1');
      setSelectedItemId('ual:Walk_Formal_Loop');
      setExpression('serio');
    }
    stateRef.current.restartNonce += 1;
    stateRef.current.cameraApplyNonce += 1;
  };

  const handleSelectItem = (item: LabAnimItem) => {
    setTransformPreview(false);
    setComboPreview(null);
    setSelectedItemId(item.id);
    setPlaying(true);
    stateRef.current.restartNonce += 1;
  };

  const handleTriggerCombo = (comboNum: 1 | 2 | 3) => {
    setTransformPreview(false);
    setFormMode('human');
    setActiveTab('combat_human');
    setComboPreview(comboNum);
    setPlaying(true);
    stateRef.current.restartNonce += 1;
  };

  const handleToggleTransformPreview = () => {
    const next = !transformPreview;
    setComboPreview(null);
    setTransformPreview(next);
    setPlaying(true);
    setTransformTimeDisplay(0);
    stateRef.current.restartNonce += 1;
    if (!next) {
      stateRef.current.cameraApplyNonce += 1;
    }
  };

  const handleToggleRetarget = () => {
    const next = !retargetEnabled;
    nexusAnimationLibrary.setRetargetingEnabled(next);
    setRetargetEnabled(next);
    stateRef.current.restartNonce += 1;
  };

  const handleRestart = () => {
    setPlaying(true);
    stateRef.current.restartNonce += 1;
  };

  const handleApplyCameraPreset = (preset: LabCameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.cameraApplyNonce += 1;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0d16');
    scene.fog = new THREE.FogExp2('#0a0d16', 0.028);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140,
    );
    camera.position.set(0.6, 1.55, 4.1);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const glCtx = renderer.getContext();
    const dbgInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glRendererStr = dbgInfo ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(glRendererStr);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.0 : 1.75));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.15, 0);
    controls.minDistance = 0.75;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.495;

    // Clean studio lights
    const hemi = new THREE.HemisphereLight('#c7d2fe', '#1f1630', 0.85);
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.85);
    keyLight.position.set(3.8, 6.2, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -1;
    }
    const rimPurple = new THREE.DirectionalLight('#a855f7', 1.1);
    rimPurple.position.set(-4.2, 3.6, -4.0);
    const rimCrimson = new THREE.PointLight('#ef4444', 3.0, 12, 1.4);
    rimCrimson.position.set(2.4, 2.0, -2.5);
    scene.add(hemi, keyLight, rimPurple, rimCrimson);

    // Studio floor & reference scale grid
    const studioGroup = new THREE.Group();
    const floorGeo = new THREE.CircleGeometry(9, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111626',
      roughness: 0.78,
      metalness: 0.14,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;

    const grid = new THREE.GridHelper(12, 24, '#3b4a6b', '#1b2438');
    grid.position.y = 0.004;

    const ringGeo = new THREE.RingGeometry(1.18, 1.24, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.008;

    studioGroup.add(floorMesh, grid, ringMesh);
    scene.add(studioGroup);

    // Mouth smoke particle pool for 4-arm Transformed Malakor
    const smokeGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#52131c',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const smokePool: MouthSmokePuff[] = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(smokeGeo, smokeMat.clone());
      m.visible = false;
      scene.add(m);
      smokePool.push({
        mesh: m,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 0.85,
        active: false,
      });
    }
    let smokeEmitCooldown = 0;
    const _mouthPos = new THREE.Vector3();
    const _mouthFwd = new THREE.Vector3();

    // Build real dual Malakor rig (same human.glb + Malakor-Android.glb + Nexus Animation System 2.0)
    const actorRoot = new THREE.Group();
    const dual: MalakorDualRig = buildMalakorDualRig(actorRoot, []);
    scene.add(actorRoot);

    // Load UAL1 & Malakor GLBs
    preloadMalakorModels();
    nexusAnimationLibrary
      .loadOnce()
      .then((lib) => {
        if (disposed) return;
        setClipCount(lib.availableClipNames.length);
        setLibraryStatus(`UAL1_Standard.glb carregado (${lib.availableClipNames.length} clipes reais)`);
      })
      .catch((err) => {
        if (disposed) return;
        setLibraryStatus(`Falha ao carregar UAL1: ${err instanceof Error ? err.message : String(err)}`);
      });

    // Dynamic SkeletonHelper management
    let activeSkeletonHelper: THREE.SkeletonHelper | null = null;
    let skeletonHelperTarget: THREE.Object3D | null = null;

    const syncSkeletonHelper = (wantVisible: boolean, isMonsterVisible: boolean) => {
      const desiredTarget = isMonsterVisible
        ? dual.monsterGlb?.scene ?? null
        : dual.humanGlb?.scene ?? null;

      if (!wantVisible || !desiredTarget) {
        if (activeSkeletonHelper) {
          scene.remove(activeSkeletonHelper);
          activeSkeletonHelper.dispose();
          activeSkeletonHelper = null;
          skeletonHelperTarget = null;
        }
        return;
      }

      if (skeletonHelperTarget !== desiredTarget) {
        if (activeSkeletonHelper) {
          scene.remove(activeSkeletonHelper);
          activeSkeletonHelper.dispose();
        }
        activeSkeletonHelper = new THREE.SkeletonHelper(desiredTarget);
        const mat = activeSkeletonHelper.material as THREE.LineBasicMaterial;
        mat.color.set(isMonsterVisible ? '#f43f5e' : '#38bdf8');
        mat.depthTest = false;
        activeSkeletonHelper.renderOrder = 10;
        scene.add(activeSkeletonHelper);
        skeletonHelperTarget = desiredTarget;
      }
    };

    // Transformation stage on demand
    let transformStage: MalakorTransformationStage | null = null;
    let transformElapsed = 0;

    const ensureTransformStage = (active: boolean) => {
      if (active && !transformStage) {
        transformStage = new MalakorTransformationStage(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, 1),
          isSoftwareGl,
        );
        scene.add(transformStage.group);
        studioGroup.visible = false;
        scene.background = new THREE.Color('#09030c');
        scene.fog = new THREE.FogExp2('#16051c', 0.026);
        transformElapsed = 0;
      } else if (!active && transformStage) {
        scene.remove(transformStage.group);
        transformStage.dispose();
        transformStage = null;
        dual.clearCinematicMode();
        studioGroup.visible = true;
        scene.background = new THREE.Color('#0a0d16');
        scene.fog = new THREE.FogExp2('#0a0d16', 0.028);
      }
    };

    const applyCameraPreset = (preset: LabCameraPreset, isMonster: boolean) => {
      const h = isMonster ? 3.05 : 2.12;
      if (preset === 'face') {
        camera.position.set(0.18, h * 0.87, isMonster ? 1.65 : 1.08);
        controls.target.set(0, h * 0.85, 0);
      } else if (preset === 'side') {
        camera.position.set(isMonster ? 4.6 : 3.4, h * 0.54, 0.35);
        controls.target.set(0, h * 0.5, 0);
      } else if (preset === 'back') {
        camera.position.set(0.35, h * 0.58, isMonster ? -4.8 : -3.6);
        controls.target.set(0, h * 0.5, 0);
      } else if (preset === 'hands') {
        camera.position.set(0.95, h * 0.62, isMonster ? 2.4 : 1.75);
        controls.target.set(0, h * 0.58, 0.28);
      } else {
        camera.position.set(0.75, h * 0.62, isMonster ? 5.6 : 4.1);
        controls.target.set(0, h * 0.52, 0);
      }
      controls.update();
    };

    let lastRestartNonce = -1;
    let lastCamNonce = -1;
    let animTime = 0;
    let elapsed = 0;
    let diagSynced = false;
    let lastTimeUiPush = 0;
    let rafId = 0;
    let prevNow = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;

      const st = stateRef.current;
      const dt = st.playing ? rawDt * st.speed : 0;

      if (lastRestartNonce !== st.restartNonce) {
        lastRestartNonce = st.restartNonce;
        animTime = 0;
        transformElapsed = 0;
        dual.currentHumanActionName = '';
        dual.currentHumanActionRef = null;
        dual.currentMonsterActionName = '';
        dual.clearCinematicMode();
      }

      if (lastCamNonce !== st.cameraApplyNonce) {
        lastCamNonce = st.cameraApplyNonce;
        applyCameraPreset(st.cameraPreset, st.formMode === 'monster');
      }

      elapsed += rawDt;
      animTime += dt;

      if (!diagSynced && dual.humanGlb) {
        const d = nexusAnimationLibrary.getDiagnostics('malakor_human');
        if (d) {
          setMappedBonesCount(d.mappedBonesCount);
          diagSynced = true;
        }
      }

      let emitSmoke = false;
      let smokeStrength = 0;

      ensureTransformStage(st.transformPreview);

      if (st.transformPreview && transformStage) {
        const dur = 15.0;
        if (st.playing) {
          transformElapsed += dt;
          if (transformElapsed > dur) {
            transformElapsed = st.looping ? 0 : dur;
          }
        }
        const stageOut = transformStage.update(transformElapsed, dur, Math.max(0.001, dt), dual);
        const prog = THREE.MathUtils.clamp(transformElapsed / dur, 0, 1);

        animateMalakorDualRig(
          dual,
          {
            form: prog < 0.72 ? 'TRANSFORMANDO' : 'TRANSFORMADO',
            scarStage: 5,
            generalAdaptation: 100,
            hpRatio: 0.48,
            expression: prog < 0.45 ? 'dor' : 'furia',
            transformProgress: prog,
            domainActive: false,
            bodyEvolutionActive: false,
            predatorActive: false,
            regenGlowActive: false,
            showEnergyBlades: false,
            boneBladeCharge: 0,
            fourArmComboStep: 0,
          },
          'idle',
          transformElapsed,
          elapsed,
          Math.max(0.0001, dt),
          0,
        );

        // Gently orbit/frame transformation camera unless user is dragging
        camera.position.lerp(
          new THREE.Vector3(stageOut.cameraOffsetRight, stageOut.cameraY, stageOut.cameraOffsetForward),
          0.06,
        );
        controls.target.lerp(new THREE.Vector3(0, stageOut.lookY, 0), 0.08);

        if (now - lastTimeUiPush > 120) {
          lastTimeUiPush = now;
          setTransformTimeDisplay(transformElapsed);
        }
      } else if (st.comboPreview !== null) {
        // Play Combo 1 (0..1), Combo 2 (2..4), or Combo 3 (5..7) in clean sequence!
        const indices =
          st.comboPreview === 1 ? [0, 1] : st.comboPreview === 2 ? [2, 3, 4] : [5, 6, 7];
        const stepDur = 0.56;
        const totalDur = indices.length * stepDur + 0.35;
        const localCycle = st.looping ? animTime % totalDur : Math.min(animTime, totalDur - 0.01);
        const idxSlot = Math.floor(localCycle / stepDur);
        const isPauseTail = idxSlot >= indices.length;
        const activeComboStep = indices[Math.min(indices.length - 1, idxSlot)];
        const stepDef = MALAKOR_HUMAN_COMBO_SEQUENCE[activeComboStep];
        const stepClipTime = localCycle - idxSlot * stepDur;

        animateMalakorDualRig(
          dual,
          {
            form: 'HUMANO',
            scarStage: 3,
            generalAdaptation: 55,
            hpRatio: 0.72,
            expression: 'determinacao',
            transformProgress: 0,
            domainActive: false,
            bodyEvolutionActive: false,
            predatorActive: false,
            regenGlowActive: false,
            showEnergyBlades: false,
            boneBladeCharge: 0,
            fourArmComboStep: 0,
            humanBoxingStep: activeComboStep,
          },
          isPauseTail ? 'idle' : stepDef.ualClip === 'HEAVY_EXCLUSIVE' ? 'heavy' : 'punch',
          isPauseTail ? 0 : stepClipTime,
          elapsed,
          Math.max(0.0001, dt),
          0,
        );
      } else {
        const curItem = itemMap.get(st.selectedItemId);
        if (curItem && curItem.form === 'monster' && curItem.monsterAnimId) {
          const cycleT = st.looping
            ? animTime
            : Math.min(animTime, Math.max(0.1, curItem.durationSec));
          const res = animateMalakorMonsterShowcase(
            dual,
            curItem.monsterAnimId,
            cycleT,
            elapsed,
            Math.max(0.0001, dt),
            st.expression,
          );
          emitSmoke = res.emitMouthSmoke && st.playing;
          smokeStrength = res.smokeIntensity;
        } else if (curItem && curItem.tab === 'combat_human' && curItem.combatClip) {
          const dur = Math.max(0.35, curItem.durationSec);
          const cycleT = st.looping ? animTime % (dur + 0.25) : Math.min(animTime, dur);
          const inTail = curItem.combatClip !== 'idle' && cycleT > dur;
          animateMalakorDualRig(
            dual,
            {
              form: 'HUMANO',
              scarStage: 2,
              generalAdaptation: 35,
              hpRatio: 0.78,
              expression: st.expression,
              transformProgress: 0,
              domainActive: false,
              bodyEvolutionActive: false,
              predatorActive: false,
              regenGlowActive: false,
              showEnergyBlades: false,
              boneBladeCharge: 0,
              fourArmComboStep: 0,
              humanBoxingStep: curItem.humanBoxingStep ?? 0,
            },
            inTail ? 'idle' : curItem.combatClip,
            inTail ? 0 : cycleT,
            elapsed,
            Math.max(0.0001, dt),
            0,
          );
        } else {
          // Story Mode UAL1 verified clips + 7 dedicated procedural Story activities
          const ualName = curItem?.ualClipName ?? 'Idle_Loop';
          animateMalakorHumanStoryMode(dual, {
            state: 'IdleRelaxed',
            stateTime: animTime,
            dt: Math.max(0.0001, dt),
            expression: st.expression,
            overrideUalClip: ualName,
            overrideProceduralOverlay: curItem?.proceduralOverlay ?? null,
          });
        }
      }

      // Emit volumetric mouth smoke directly from Monster Malakor's real jaw/mouth bone!
      if (emitSmoke && dual.transformed.root.visible) {
        smokeEmitCooldown -= rawDt;
        if (smokeEmitCooldown <= 0) {
          smokeEmitCooldown = 0.06 / Math.max(0.35, smokeStrength);
          const puff = smokePool.find((p) => !p.active);
          if (puff && dual.getMouthWorldPosition(_mouthPos) && dual.getMouthWorldForward(_mouthFwd)) {
            puff.active = true;
            puff.age = 0;
            puff.maxAge = 0.72 + Math.random() * 0.35;
            puff.mesh.visible = true;
            puff.mesh.position.copy(_mouthPos);
            puff.mesh.scale.setScalar(0.55);
            puff.vel
              .copy(_mouthFwd)
              .multiplyScalar(0.75 + Math.random() * 0.55)
              .add(new THREE.Vector3((Math.random() - 0.5) * 0.28, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.28));
          }
        }
      }

      for (const puff of smokePool) {
        if (!puff.active) continue;
        puff.age += rawDt;
        const p = puff.age / puff.maxAge;
        if (p >= 1) {
          puff.active = false;
          puff.mesh.visible = false;
          continue;
        }
        puff.mesh.position.addScaledVector(puff.vel, rawDt);
        puff.vel.y += 0.35 * rawDt;
        puff.mesh.scale.setScalar(0.55 + p * 1.9);
        (puff.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.52;
      }

      syncSkeletonHelper(st.showSkeleton, dual.transformed.root.visible);

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      ensureTransformStage(false);
      if (activeSkeletonHelper) {
        scene.remove(activeSkeletonHelper);
        activeSkeletonHelper.dispose();
      }
      controls.dispose();
      dual.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      for (const p of smokePool) {
        (p.mesh.material as THREE.Material).dispose();
      }
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [itemMap]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#060911] text-slate-100">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b101d] px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center border border-purple-400/70 bg-purple-900/60 text-purple-200">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-black tracking-wider text-white uppercase sm:text-base">
              Laboratório de Animações 3D — Nexus Animation System 2.0
            </h2>
            <p className="text-[11px] text-slate-400">
              {libraryStatus} · {mappedBonesCount} ossos mapeados · 0 trilhas de escala
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Safety Fallback Toggle */}
          <button
            onClick={handleToggleRetarget}
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              retargetEnabled
                ? 'border-emerald-500/80 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
                : 'border-amber-500/80 bg-amber-950/60 text-amber-200 hover:bg-amber-900/70'
            }`}
            title="Alternar entre Retargeting 2.0 (UAL1) e fallback seguro para animações originais do GLB"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {retargetEnabled ? 'Retargeting 2.0: ATIVO' : 'Fallback: Originais GLB'}
          </button>

          <button
            onClick={onClose}
            className="flex items-center gap-1.5 border border-slate-700 bg-[#141d2e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left/Center 3D Viewport */}
        <div className="relative flex min-h-[42vh] flex-1 flex-col bg-[#080c15]">
          <div ref={mountRef} className="h-full w-full flex-1 cursor-grab active:cursor-grabbing" />

          {/* Top-Left Camera & Skeleton Controls (Opaque dark surfaces — zero backdrop-blur over WebGL) */}
          <div className="pointer-events-auto absolute top-3 left-3 flex flex-wrap gap-1.5">
            {(
              [
                ['full', 'Corpo Inteiro'],
                ['face', 'Close Rosto'],
                ['side', 'Lateral'],
                ['back', 'Costas'],
                ['hands', 'Mãos / Punhos'],
              ] as [LabCameraPreset, string][]
            ).map(([preset, label]) => (
              <button
                key={preset}
                onClick={() => handleApplyCameraPreset(preset)}
                className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  cameraPreset === preset && !transformPreview
                    ? 'border-sky-400 bg-[#0d2240] text-sky-200'
                    : 'border-slate-700 bg-[#0c1220] text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <Camera className="h-3 w-3" />
                {label}
              </button>
            ))}

            <button
              onClick={() => setShowSkeleton((v) => !v)}
              className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors ${
                showSkeleton
                  ? 'border-cyan-400 bg-[#092738] text-cyan-200'
                  : 'border-slate-700 bg-[#0c1220] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <Bone className="h-3 w-3" />
              Esqueleto {showSkeleton ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Bottom Playback Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0b101d] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPlaying((p) => !p)}
                className="flex items-center gap-1 border border-sky-500/80 bg-sky-900/50 px-2.5 py-1 text-xs font-bold text-white hover:bg-sky-800/70"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pausar' : 'Reproduzir'}
              </button>

              <button
                onClick={handleRestart}
                className="flex items-center gap-1 border border-slate-700 bg-[#141d2e] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>

              <button
                onClick={() => setLooping((l) => !l)}
                className={`flex items-center gap-1 border px-2.5 py-1 text-xs font-semibold ${
                  looping
                    ? 'border-purple-400/80 bg-purple-950/60 text-purple-200'
                    : 'border-slate-700 bg-[#141d2e] text-slate-400'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                Loop {looping ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Velocidade:</span>
              <input
                type="range"
                min={0.25}
                max={2.0}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className="w-24 accent-purple-500 sm:w-32"
              />
              <span className="w-10 text-right font-mono font-bold text-purple-200">
                {speed.toFixed(2)}x
              </span>
            </div>

            <div className="text-[11px] text-slate-300">
              {transformPreview ? (
                <span className="font-semibold text-red-300">
                  Transformação Lua Vermelha · {transformTimeDisplay.toFixed(1)}s / 15.0s
                </span>
              ) : comboPreview !== null ? (
                <span className="font-semibold text-amber-300">
                  Testando Combo {comboPreview} (Malakor Humano VS)
                </span>
              ) : (
                <span>
                  <strong className="text-white">{selectedItem.label}</strong> · {selectedItem.notes}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Control Drawer */}
        <div className="flex w-full flex-col border-t border-slate-800 bg-[#0d1320] lg:w-[370px] lg:border-t-0 lg:border-l">
          {/* 1. Model Switcher */}
          <div className="border-b border-slate-800 p-3">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Modelo 3D Ativo (ID: vilao_mahoraga)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => handleSelectForm('human')}
                className={`flex items-center justify-center gap-1.5 border px-2 py-2 text-xs font-bold transition-colors ${
                  formMode === 'human' && !transformPreview
                    ? 'border-purple-400 bg-purple-950/70 text-white'
                    : 'border-slate-700 bg-[#131b2c] text-slate-300 hover:border-slate-500'
                }`}
              >
                <User className="h-3.5 w-3.5 text-purple-300" />
                Malakor Humano
              </button>
              <button
                onClick={() => handleSelectForm('monster')}
                className={`flex items-center justify-center gap-1.5 border px-2 py-2 text-xs font-bold transition-colors ${
                  formMode === 'monster' && !transformPreview
                    ? 'border-red-500 bg-red-950/70 text-white'
                    : 'border-slate-700 bg-[#131b2c] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Flame className="h-3.5 w-3.5 text-red-400" />
                4 Braços (Monstro)
              </button>
            </div>
          </div>

          {/* 2. Quick Combo & Full Transformation Testers */}
          <div className="border-b border-slate-800 p-3">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Testes Rápidos de Combos &amp; Transformação
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([1, 2, 3] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => handleTriggerCombo(c)}
                  className={`flex items-center justify-center gap-1 border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    comboPreview === c
                      ? 'border-amber-400 bg-amber-950/70 text-amber-200'
                      : 'border-slate-700 bg-[#141d2e] text-slate-200 hover:border-amber-400/70'
                  }`}
                >
                  <Swords className="h-3 w-3 text-amber-300" />
                  Combo {c}
                </button>
              ))}
            </div>

            <button
              onClick={handleToggleTransformPreview}
              className={`mt-2 flex w-full items-center justify-center gap-1.5 border px-3 py-2 text-xs font-extrabold transition-colors ${
                transformPreview
                  ? 'border-red-400 bg-red-800 text-white'
                  : 'border-red-500/80 bg-gradient-to-r from-[#2b0912] via-[#270e2e] to-[#2b0912] text-red-200 hover:border-red-400 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {transformPreview
                ? 'Encerrar Preview da Transformação'
                : 'Testar Transformação Completa (Lua Vermelha · 15s)'}
            </button>
          </div>

          {/* 3. Category Filter Tabs (only compatible tabs for selected form!) */}
          {formMode === 'human' && (
            <div className="grid grid-cols-2 gap-1 border-b border-slate-800 p-2 sm:grid-cols-4 lg:grid-cols-2">
              {(
                [
                  ['story_ual1', 'História UAL1 (16)'],
                  ['story_pending', 'Pendentes (7)'],
                  ['combat_human', 'Combate VS (7)'],
                  ['extra_ual1', 'Extras UAL1 (6)'],
                ] as [LabCategoryTab, string][]
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  onClick={() => setActiveTab(tabId)}
                  className={`border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    activeTab === tabId
                      ? 'border-sky-400 bg-[#0e233d] text-sky-200'
                      : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* 4. Scrollable Animation List */}
          <div className="min-h-[160px] flex-1 overflow-y-auto p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <span>
                {formMode === 'monster'
                  ? 'Suite Exclusiva 4 Braços (Sem UAL1 2 Braços)'
                  : `Animações Compatíveis (${visibleItems.length})`}
              </span>
              {clipCount > 0 && <span className="text-sky-400">{clipCount} no GLB</span>}
            </div>
            <div className="space-y-1">
              {visibleItems.map((item) => {
                const isSelected = !transformPreview && comboPreview === null && selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectItem(item)}
                    className={`flex w-full items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-purple-400 bg-purple-950/60 text-white'
                        : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-600 hover:bg-[#172033]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{item.label}</div>
                      <div className="truncate text-[10px] text-slate-400">{item.notes}</div>
                    </div>
                    <span
                      className={`shrink-0 border px-1.5 py-0.5 text-[10px] font-bold ${
                        item.badge.includes('Procedural')
                          ? 'border-amber-500/60 bg-amber-950/60 text-amber-300'
                          : item.form === 'monster'
                          ? 'border-red-500/60 bg-red-950/60 text-red-300'
                          : 'border-sky-500/60 bg-sky-950/60 text-sky-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Facial Expressions Inspector (12 Real Morph Targets) */}
          <div className="border-t border-slate-800 p-2.5">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Expressões Faciais ({formMode === 'human' ? '12 Morph Targets Reais' : 'Mandíbula & Sobrancelhas'})
            </div>
            <div className="grid grid-cols-3 gap-1">
              {EXPRESSIONS.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => setExpression(ex.id)}
                  className={`border px-1.5 py-1 text-[10px] font-semibold transition-colors ${
                    expression === ex.id
                      ? 'border-rose-400 bg-rose-950/70 text-rose-200'
                      : 'border-slate-800 bg-[#111827] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
