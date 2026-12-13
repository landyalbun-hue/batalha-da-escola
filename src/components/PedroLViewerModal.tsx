import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  Globe,
  Magnet,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { animateCharacterRig, AnimClip, ArticulatedCharacterRig } from '../engine/characterMesh';
import { buildPedroLRig } from '../engine/pedroLRig';
import { createContactShadowTexture } from '../engine/pedroLTextures';
import {
  getMaxIncandescentSpheres,
  getUnlockedPedroLMilestones,
  PEDRO_L_CONFIG,
  PEDRO_L_EXPRESSION_LABELS,
  PedroLExpression,
  SphereAttackMode,
} from '../engine/pedroLSystem';

interface PedroLViewerModalProps {
  initialLevel: number;
  onClose: () => void;
}

type StudioTab = 'powers' | 'expressions' | 'animations' | 'progression';
type CameraPreset = 'full' | 'face' | 'side' | 'back' | 'planetary';

const COMBAT_CLIPS: Array<{ clip: AnimClip; label: string }> = [
  { clip: 'idle', label: 'Idle / Boxe' },
  { clip: 'run', label: 'Corrida' },
  { clip: 'punch', label: 'Soco / Jab' },
  { clip: 'heavy', label: 'Uppercut / Gancho' },
  { clip: 'kick', label: 'Chute' },
  { clip: 'block', label: 'Bloqueio' },
  { clip: 'dodge', label: 'Esquiva' },
  { clip: 'charge', label: 'Concentração' },
  { clip: 'cast', label: 'Disparo Magnético' },
  { clip: 'victory', label: 'Vitória' },
];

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

export const PedroLViewerModal: React.FC<PedroLViewerModalProps> = ({
  initialLevel,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<ArticulatedCharacterRig | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const camTargetPosRef = useRef<THREE.Vector3 | null>(null);
  const camTargetLookRef = useRef<THREE.Vector3 | null>(null);

  const [level, setLevel] = useState<number>(Math.max(1, Math.min(100, initialLevel || 15)));
  const [activeTab, setActiveTab] = useState<StudioTab>('powers');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [expression, setExpression] = useState<PedroLExpression>('serio');
  const [animClip, setAnimClip] = useState<AnimClip>('idle');
  const [isFlying, setIsFlying] = useState<boolean>(false);
  const [shieldActive, setShieldActive] = useState<boolean>(false);
  const [liquidIronActive, setLiquidIronActive] = useState<boolean>(false);
  const [liquidIronMorph, setLiquidIronMorph] = useState<number>(0.85);
  const [armorActive, setArmorActive] = useState<boolean>(false);
  const [armorDamage, setArmorDamage] = useState<number>(0);
  const [spheresActive, setSpheresActive] = useState<boolean>(false);
  const [sphereHeat, setSphereHeat] = useState<number>(0.85);
  const [sphereMode, setSphereMode] = useState<SphereAttackMode>('orbital');
  const [urbanActive, setUrbanActive] = useState<boolean>(false);
  const [planetaryActive, setPlanetaryActive] = useState<boolean>(false);
  const [vsConfirmPose, setVsConfirmPose] = useState<boolean>(false);
  const [cutsceneType, setCutsceneType] = useState<null | 'incandescent_spike' | 'earthquake_iron_sphere'>(null);
  const [cutsceneHud, setCutsceneHud] = useState<{
    title: string;
    subtitle: string;
    progress: number;
    theme: 'fire' | 'cyan';
  } | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const liveRef = useRef({
    level,
    expression,
    animClip,
    isFlying,
    shieldActive,
    liquidIronActive,
    liquidIronMorph,
    armorActive,
    armorDamage,
    spheresActive,
    sphereHeat,
    sphereMode,
    urbanActive,
    planetaryActive,
    vsConfirmPose,
    planetaryElapsed: 0,
    cutsceneType: null as null | 'incandescent_spike' | 'earthquake_iron_sphere',
    cutsceneTimer: 0,
  });

  liveRef.current.level = level;
  liveRef.current.expression = expression;
  liveRef.current.animClip = animClip;
  liveRef.current.isFlying = isFlying;
  liveRef.current.shieldActive = shieldActive;
  liveRef.current.liquidIronActive = liquidIronActive;
  liveRef.current.liquidIronMorph = liquidIronMorph;
  liveRef.current.armorActive = armorActive;
  liveRef.current.armorDamage = armorDamage;
  liveRef.current.spheresActive = spheresActive;
  liveRef.current.sphereHeat = sphereHeat;
  liveRef.current.sphereMode = sphereMode;
  liveRef.current.urbanActive = urbanActive;
  liveRef.current.planetaryActive = planetaryActive;
  liveRef.current.vsConfirmPose = vsConfirmPose;
  liveRef.current.cutsceneType = cutsceneType;

  const unlockedMilestones = useMemo(() => getUnlockedPedroLMilestones(level), [level]);
  const maxSpheres = useMemo(() => getMaxIncandescentSpheres(level), [level]);

  const moveCameraTo = (preset: CameraPreset) => {
    switch (preset) {
      case 'face':
        camTargetPosRef.current = new THREE.Vector3(0.08, 1.66, 0.92);
        camTargetLookRef.current = new THREE.Vector3(0, 1.62, 0);
        break;
      case 'side':
        camTargetPosRef.current = new THREE.Vector3(2.9, 1.18, 0.35);
        camTargetLookRef.current = new THREE.Vector3(0, 1.0, 0);
        break;
      case 'back':
        camTargetPosRef.current = new THREE.Vector3(0, 1.25, -3.1);
        camTargetLookRef.current = new THREE.Vector3(0, 1.0, 0);
        break;
      case 'planetary':
        camTargetPosRef.current = new THREE.Vector3(0.6, 2.75, 7.6);
        camTargetLookRef.current = new THREE.Vector3(0, 1.9, -1.2);
        break;
      default:
        camTargetPosRef.current = new THREE.Vector3(0.45, 1.32, 3.45);
        camTargetLookRef.current = new THREE.Vector3(0, 0.98, 0);
        break;
    }
  };

  const handleTriggerPlanetary = () => {
    const next = !planetaryActive;
    setPlanetaryActive(next);
    if (next) {
      setLevel(100);
      setIsFlying(true);
      setArmorActive(true);
      setShieldActive(true);
      setUrbanActive(false);
      liveRef.current.planetaryElapsed = 0;
      moveCameraTo('planetary');
    } else {
      moveCameraTo('full');
    }
  };

  const handleTriggerUrban = () => {
    const next = !urbanActive;
    setUrbanActive(next);
    if (next) {
      if (level < 85) setLevel(85);
      setIsFlying(true);
      setPlanetaryActive(false);
      setCutsceneType(null);
      moveCameraTo('planetary');
    } else {
      moveCameraTo('full');
    }
  };

  const handleTriggerCutscene = (type: 'incandescent_spike' | 'earthquake_iron_sphere') => {
    if (cutsceneType === type) {
      setCutsceneType(null);
      setCutsceneHud(null);
      liveRef.current.cutsceneTimer = 0;
      moveCameraTo('full');
      return;
    }
    if (type === 'incandescent_spike' && level < 60) setLevel(60);
    if (type === 'earthquake_iron_sphere' && level < 80) setLevel(80);
    setPlanetaryActive(false);
    setUrbanActive(false);
    setIsFlying(false);
    setExpression(type === 'incandescent_spike' ? 'gritando' : 'determinado');
    liveRef.current.cutsceneTimer = 0;
    setCutsceneType(type);
    setCutsceneHud({
      title:
        type === 'incandescent_spike'
          ? 'PONTA INCANDESCENTE SUPREMA · LIMITE CRÍTICO'
          : 'TERREMOTO ELETROMAGNÉTICO · RUPTURA DA ARENA',
      subtitle:
        type === 'incandescent_spike'
          ? 'Com HP ≤ 30%, Pedro L concentra todo o magnetismo em um giro supersônico!'
          : 'Pedro L inverte o campo magnético do solo — fendas elétricas rasgam a arena!',
      progress: 0,
      theme: type === 'incandescent_spike' ? 'fire' : 'cyan',
    });
  };

  const handleStopCutscene = () => {
    liveRef.current.cutsceneTimer = 0;
    liveRef.current.cutsceneType = null;
    setCutsceneType(null);
    setCutsceneHud(null);
    setExpression('serio');
    moveCameraTo('full');
  };

  const handleShieldHitTest = () => {
    if (!shieldActive) setShieldActive(true);
    if (rigRef.current?.pedroLRig) {
      rigRef.current.pedroLRig.state.shieldImpactRipple = 1.0;
      rigRef.current.pedroLRig.state.shieldIntegrity = Math.max(
        0.2,
        rigRef.current.pedroLRig.state.shieldIntegrity - 0.18,
      );
    }
  };

  const handleExportGlb = () => {
    if (!rigRef.current) return;
    setExportStatus('Gerando pedro_l.glb...');
    try {
      const exporter = new GLTFExporter();
      exporter.parse(
        rigRef.current.root,
        (result) => {
          const blob =
            result instanceof ArrayBuffer
              ? new Blob([result], { type: 'model/gltf-binary' })
              : new Blob([JSON.stringify(result)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = result instanceof ArrayBuffer ? 'pedro_l.glb' : 'pedro_l.gltf';
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          setExportStatus('pedro_l.glb exportado!');
          window.setTimeout(() => setExportStatus(null), 2600);
        },
        () => {
          setExportStatus('Erro ao exportar GLB.');
          window.setTimeout(() => setExportStatus(null), 2600);
        },
        { binary: true },
      );
    } catch {
      setExportStatus('Exportação indisponível neste navegador.');
      window.setTimeout(() => setExportStatus(null), 2600);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090e1c');
    scene.fog = new THREE.FogExp2('#090e1c', 0.042);

    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.08, 90);
    camera.position.set(0.45, 1.32, 3.45);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(dom);

    // Studio environment reflections for metallic armor, Nexus emblem & liquid iron
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point Naruto Storm 3 Anime Lighting Rig
    const hemi = new THREE.HemisphereLight('#a8d8ff', '#161c2e', 1.1);
    const keyLight = new THREE.DirectionalLight('#fff0d8', 1.75);
    keyLight.position.set(3.5, 6.2, 4.5);
    keyLight.castShadow = !isSoft;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    const rimLight = new THREE.DirectionalLight('#00d8ff', 1.35);
    rimLight.position.set(-4.0, 3.4, -4.0);
    scene.add(hemi, keyLight, rimLight);

    // Stylized Academia Nexus studio stage floor
    const stageFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.1, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: '#10182b', metalness: 0.45, roughness: 0.55 }),
    );
    stageFloor.position.y = -0.07;
    stageFloor.receiveShadow = true;
    const stageRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.22, 48),
      new THREE.MeshBasicMaterial({
        color: '#00d8ff',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    stageRing.rotation.x = -Math.PI / 2;
    stageRing.position.y = 0.008;
    const grid = new THREE.GridHelper(22, 22, '#0ea5e9', '#172542');
    grid.position.y = -0.004;
    scene.add(stageFloor, stageRing, grid);

    // Build Pedro L Storm 3 3D Rig
    const shadowTex = createContactShadowTexture();
    const rig = buildPedroLRig('#00d8ff', shadowTex);
    rigRef.current = rig;
    if (rig.pedroLRig) {
      rig.pedroLRig.vsHandShards.visible = true;
    }
    scene.add(rig.root);

    // Dedicated 3D Cutscene Stage FX inside Studio (Cracked Ground Fissures + Impact Flash + Spotlight)
    const cutsceneStage = new THREE.Group();
    const cracksGroup = new THREE.Group();
    cracksGroup.position.y = 0.02;
    const crackMats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (i % 2) * 0.14;
      const len = 3.0 + (i % 3) * 1.25;
      const cMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      crackMats.push(cMat);
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.15, len), cMat);
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = ang;
      crack.position.set(Math.sin(ang) * (len * 0.5), 0, Math.cos(ang) * (len * 0.5));
      cracksGroup.add(crack);
    }
    const impactFlash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 22, 22),
      new THREE.MeshBasicMaterial({
        color: '#ff7a00',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    impactFlash.position.set(0, 1.3, 5.2);
    impactFlash.visible = false;
    const cutsceneSpot = new THREE.PointLight('#ff7b00', 0, 18);
    cutsceneSpot.position.set(0.6, 2.4, 2.2);
    cutsceneStage.add(cracksGroup, impactFlash, cutsceneSpot);
    cutsceneStage.visible = false;
    scene.add(cutsceneStage);
    let lastHudSync = 0;

    const controls = new OrbitControls(camera, dom);
    controls.enableDamping = !isSoft;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.98, 0);
    controls.minDistance = 0.65;
    controls.maxDistance = 14.0;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.addEventListener('start', () => {
      camTargetPosRef.current = null;
      camTargetLookRef.current = null;
    });
    controlsRef.current = controls;

    const handleResize = () => {
      const w = Math.max(160, container.clientWidth);
      const h = Math.max(160, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let elapsed = 0;
    let airHeight = 0;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 65);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const cur = liveRef.current;

      // Smooth damped camera preset transitions
      if (camTargetPosRef.current && camTargetLookRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPosRef.current.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPosRef.current.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPosRef.current.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camTargetLookRef.current.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camTargetLookRef.current.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camTargetLookRef.current.z, 5.5, dt);
        if (camera.position.distanceTo(camTargetPosRef.current) < 0.04) {
          camTargetPosRef.current = null;
          camTargetLookRef.current = null;
        }
      }

      const targetAir = cur.planetaryActive
        ? 1.35 + Math.sin(elapsed * 2.4) * 0.1
        : cur.urbanActive
          ? 1.15 + Math.sin(elapsed * 2.6) * 0.1
          : cur.isFlying
            ? 0.92 + Math.sin(elapsed * 3.1) * 0.11
            : 0;
      airHeight = THREE.MathUtils.damp(airHeight, targetAir, 5.5, dt);

      // Darken sky during Lv.100 Planetary Sovereignty or 4-Act Cutscenes!
      const skyHex =
        cur.cutsceneType === 'incandescent_spike'
          ? '#160507'
          : cur.cutsceneType === 'earthquake_iron_sphere'
            ? '#030d1e'
            : cur.planetaryActive
              ? '#030612'
              : '#090e1c';
      scene.background = new THREE.Color(skyHex);

      // Advance active 4-Act Directed-Camera Pedro L Cutscene (5.4s Incandescent / 5.6s Earthquake Sphere)
      cutsceneStage.visible = cur.cutsceneType !== null;
      if (cur.cutsceneType) {
        cur.cutsceneTimer += dt;
        const t = cur.cutsceneTimer;
        const limit = cur.cutsceneType === 'incandescent_spike' ? 5.4 : 5.6;
        const prog = THREE.MathUtils.clamp(t / limit, 0, 1);

        let title = '';
        let subtitle = '';
        const isInc = cur.cutsceneType === 'incandescent_spike';
        crackMats.forEach((m) => m.color.set(isInc ? '#ff6a00' : '#00e5ff'));
        cutsceneSpot.color.set(isInc ? '#ff7b00' : '#00d8ff');
        cutsceneSpot.intensity = 6.5;

        if (isInc) {
          if (t < 1.35) {
            // ACT 1: Tight Naruto Storm 3 Close-Up on Pedro L's pure-black shouting eyes!
            const a1 = t / 1.35;
            title = 'PONTA INCANDESCENTE SUPREMA · LIMITE CRÍTICO';
            subtitle = 'Com menos de 30% de vida, Pedro L força o magnetismo ao extremo!';
            cracksGroup.scale.setScalar(THREE.MathUtils.lerp(0.15, 0.85, a1));
            impactFlash.visible = false;
            camera.position.lerp(new THREE.Vector3(THREE.MathUtils.lerp(0.28, -0.16, a1), THREE.MathUtils.lerp(1.56, 1.63, a1), THREE.MathUtils.lerp(1.42, 1.05, a1)), 1 - Math.exp(-7 * dt));
            controls.target.lerp(new THREE.Vector3(0, 1.58, 0), 1 - Math.exp(-8 * dt));
          } else if (t < 3.0) {
            // ACT 2: Orbital charge around Pedro's extended arm as spike glows white-hot!
            const a2 = (t - 1.35) / 1.65;
            title = 'INDUÇÃO TÉRMICA EXTREMA · ROTAÇÃO SUPERSÔNICA';
            subtitle = 'A ponta de ferro gira em velocidade supersônica até atingir incandescência branca!';
            cracksGroup.scale.setScalar(0.95 + Math.sin(t * 24) * 0.08);
            impactFlash.visible = false;
            const ang = a2 * Math.PI * 0.88 - 0.35;
            camera.position.lerp(new THREE.Vector3(Math.sin(ang) * 2.55, THREE.MathUtils.lerp(1.4, 1.75, a2), Math.cos(ang) * 2.55), 1 - Math.exp(-6.5 * dt));
            controls.target.lerp(new THREE.Vector3(0.08, 1.38, 0.65), 1 - Math.exp(-7 * dt));
            camera.position.x += (Math.random() - 0.5) * 0.04;
            camera.position.y += (Math.random() - 0.5) * 0.03;
          } else if (t < 4.2) {
            // ACT 3: Over-the-shoulder hypersonic launch shot!
            const a3 = (t - 3.0) / 1.2;
            title = 'DISPARO INCANDESCENTE · 70% DA VIDA MÁXIMA';
            subtitle = 'A Ponta Incandescente Suprema rasga o ar em linha reta contra o adversário!';
            impactFlash.visible = false;
            camera.position.lerp(new THREE.Vector3(THREE.MathUtils.lerp(1.85, 2.9, a3), THREE.MathUtils.lerp(1.75, 2.0, a3), THREE.MathUtils.lerp(-1.85, 1.6, a3)), 1 - Math.exp(-6.5 * dt));
            controls.target.lerp(new THREE.Vector3(0, 1.35, THREE.MathUtils.lerp(1.4, 4.8, a3)), 1 - Math.exp(-7.5 * dt));
          } else {
            // ACT 4: Blazing white-orange detonation climax!
            const a4 = Math.min(1, (t - 4.2) / 1.2);
            title = 'DETONAÇÃO INCANDESCENTE · 70% DO HP MÁXIMO!';
            subtitle = 'Explosão térmica devastadora — 70% da vida máxima do alvo consumida!';
            impactFlash.visible = true;
            (impactFlash.material as THREE.MeshBasicMaterial).color.set('#ff7a00');
            (impactFlash.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.9 * (1 - a4 * 0.72));
            impactFlash.scale.setScalar(THREE.MathUtils.lerp(0.6, 3.6, Math.pow(a4, 0.55)));
            camera.position.lerp(new THREE.Vector3(3.8, 2.35, 1.2), 1 - Math.exp(-5.5 * dt));
            controls.target.lerp(new THREE.Vector3(0, 1.35, 4.5), 1 - Math.exp(-6 * dt));
            camera.position.x += (Math.random() - 0.5) * (1 - a4) * 0.28;
            camera.position.y += (Math.random() - 0.5) * (1 - a4) * 0.22;
          }
        } else {
          if (t < 1.45) {
            // ACT 1: Earthquake ground fissure rupture + low-angle hero close-up!
            const a1 = t / 1.45;
            title = 'TERREMOTO ELETROMAGNÉTICO · RUPTURA DA ARENA';
            subtitle = 'Pedro L inverte o campo magnético do solo — fendas elétricas rasgam toda a arena!';
            cracksGroup.scale.setScalar(THREE.MathUtils.lerp(0.08, 1.4, Math.pow(a1, 0.7)));
            impactFlash.visible = false;
            camera.position.lerp(new THREE.Vector3(THREE.MathUtils.lerp(-0.8, 0.95, a1), THREE.MathUtils.lerp(1.18, 1.0, a1), THREE.MathUtils.lerp(2.0, 2.75, a1)), 1 - Math.exp(-6.5 * dt));
            controls.target.lerp(new THREE.Vector3(0, 1.38, 0), 1 - Math.exp(-7 * dt));
            camera.position.x += Math.sin(t * 58) * 0.08;
            camera.position.y += Math.cos(t * 48) * 0.06;
          } else if (t < 3.15) {
            // ACT 2: Sweeping low-to-high shot as 64 debris chunks condense into Giant Iron Sphere!
            const a2 = (t - 1.45) / 1.7;
            title = 'CONDENSAÇÃO MAGNÉTICA · ESFERA GIGANTE DE FERRO';
            subtitle = 'Dezenas de detritos metálicos sobem em espiral formando uma esfera colossal acima de Pedro L!';
            cracksGroup.scale.setScalar(1.4 + Math.sin(t * 18) * 0.08);
            impactFlash.visible = false;
            camera.position.lerp(new THREE.Vector3(THREE.MathUtils.lerp(2.6, -2.5, a2), THREE.MathUtils.lerp(1.05, 1.85, a2), THREE.MathUtils.lerp(-2.5, -3.5, a2)), 1 - Math.exp(-5.8 * dt));
            controls.target.lerp(new THREE.Vector3(0, THREE.MathUtils.lerp(1.85, 3.0, a2), 0.7), 1 - Math.exp(-6.5 * dt));
            camera.position.x += (Math.random() - 0.5) * 0.05;
          } else if (t < 4.4) {
            // ACT 3: Side-action hero launch shot!
            const a3 = (t - 3.15) / 1.25;
            title = 'ARREMESSO METEÓRICO · ESFERA DE FERRO';
            subtitle = 'Pedro L impulsiona a esfera gigante de ferro em rota de colisão total!';
            impactFlash.visible = false;
            camera.position.lerp(new THREE.Vector3(4.5, THREE.MathUtils.lerp(2.5, 2.1, a3), THREE.MathUtils.lerp(0.6, 3.6, a3)), 1 - Math.exp(-6 * dt));
            controls.target.lerp(new THREE.Vector3(0, THREE.MathUtils.lerp(2.7, 1.5, a3), THREE.MathUtils.lerp(1.4, 5.4, a3)), 1 - Math.exp(-7 * dt));
          } else {
            // ACT 4: Crater shockwave impact climax!
            const a4 = Math.min(1, (t - 4.4) / 1.2);
            title = 'IMPACTO COLOSSAL · CRATERA MAGNÉTICA!';
            subtitle = 'A esfera gigante de ferro esmaga o solo gerando uma onda de choque eletromagnética!';
            impactFlash.visible = true;
            (impactFlash.material as THREE.MeshBasicMaterial).color.set('#00e5ff');
            (impactFlash.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.88 * (1 - a4 * 0.72));
            impactFlash.scale.setScalar(THREE.MathUtils.lerp(0.8, 4.1, Math.pow(a4, 0.55)));
            camera.position.lerp(new THREE.Vector3(4.4, 2.8, 1.2), 1 - Math.exp(-5.5 * dt));
            controls.target.lerp(new THREE.Vector3(0, 1.4, 5.0), 1 - Math.exp(-6 * dt));
            camera.position.x += (Math.random() - 0.5) * (1 - a4) * 0.3;
            camera.position.y += (Math.random() - 0.5) * (1 - a4) * 0.24;
          }
        }

        if (elapsed - lastHudSync > 0.08 || prog >= 0.99) {
          lastHudSync = elapsed;
          setCutsceneHud({
            title,
            subtitle,
            progress: prog,
            theme: isInc ? 'fire' : 'cyan',
          });
        }

        if (t >= limit) {
          cur.cutsceneTimer = 0;
          cur.cutsceneType = null;
          setCutsceneType(null);
          setCutsceneHud(null);
          setExpression('serio');
          moveCameraTo('full');
        }
      }

      if (rig.pedroLRig) {
        const st = rig.pedroLRig.state;
        st.level = cur.level;
        st.isFlying = cur.isFlying || cur.urbanActive || cur.planetaryActive;
        st.shieldActive = cur.shieldActive;
        st.liquidIronActive = cur.liquidIronActive;
        st.liquidIronMorph = cur.liquidIronMorph;
        st.armorActive = cur.armorActive;
        st.armorSupreme = cur.armorActive && cur.level >= 100;
        st.armorDamage = cur.armorDamage;
        st.spheresActive = false;
        st.sphereCount = 0;
        st.sphereHeatStage = 0;
        st.urbanDomainActive = cur.urbanActive;
        st.urbanDomainProgress = cur.urbanActive ? 1 : 0;
        st.planetaryActive = cur.planetaryActive;
        st.cutsceneActive = cur.cutsceneType !== null;
        st.cutsceneType = cur.cutsceneType;
        st.cutsceneTimer =
          cur.cutsceneType === 'incandescent_spike'
            ? Math.max(0, (cur.cutsceneTimer - 0.85) * 0.82)
            : cur.cutsceneType === 'earthquake_iron_sphere'
              ? Math.max(0, (cur.cutsceneTimer - 0.55) * 0.58)
              : 0;
        if (cur.planetaryActive) {
          cur.planetaryElapsed += dt;
          st.planetaryPhase = Math.min(1, cur.planetaryElapsed / 3.8);
        } else {
          st.planetaryPhase = 0;
        }
        st.vsConfirmed = cur.vsConfirmPose;
        rig.pedroLRig.vsHandShards.visible = !cur.liquidIronActive && !cur.cutsceneType;
        rig.pedroLRig.setExpression(
          cur.cutsceneType === 'incandescent_spike'
            ? 'gritando'
            : cur.cutsceneType === 'earthquake_iron_sphere'
              ? 'determinado'
              : cur.planetaryActive && st.planetaryPhase < 0.68
                ? 'fechado'
                : cur.expression,
        );
      }

      animateCharacterRig(
        rig,
        cur.cutsceneType ? 'cast' : cur.vsConfirmPose ? 'block' : cur.animClip,
        elapsed,
        elapsed,
        dt,
        airHeight,
        cur.isFlying || cur.armorActive || cur.planetaryActive || Boolean(cur.cutsceneType) ? 0.72 : 0.2,
        0,
        1,
        cur.isFlying || cur.urbanActive || cur.planetaryActive,
        cur.liquidIronActive ? cur.liquidIronMorph : 0,
        cur.shieldActive,
        false,
        'none',
      );

      // Keep user-selected expression intact when not overridden by planetary or special cutscene
      if (
        rig.pedroLRig &&
        !cur.cutsceneType &&
        !(cur.planetaryActive && rig.pedroLRig.state.planetaryPhase < 0.68)
      ) {
        rig.pedroLRig.setExpression(cur.expression);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoft) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      controls.dispose();
      rig.dispose();
      shadowTex.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  return (
    <div className="safe-area-pad fixed inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-[#060914] text-slate-100 select-none">
      {/* 100% Unobstructed 3D Storm 3 Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* FULL-SCREEN 4-ACT CINEMA LETTERBOX OVERLAY WHEN PLAYING A PEDRO L CUTSCENE */}
      {cutsceneHud && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
          <div
            className={`pointer-events-auto flex h-12 items-center justify-between border-b bg-black px-4 sm:h-14 sm:px-6 ${
              cutsceneHud.theme === 'fire' ? 'border-orange-500/80' : 'border-cyan-400/80'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`border px-2 py-0.5 font-mono-num text-[10px] font-bold tracking-widest uppercase ${
                  cutsceneHud.theme === 'fire'
                    ? 'border-orange-400/90 bg-red-950/80 text-amber-300'
                    : 'border-cyan-400/90 bg-cyan-950/80 text-cyan-200'
                }`}
              >
                CUTSCENE · MODO CINEMA
              </span>
              <span
                className={`font-display text-xs font-bold tracking-wider sm:text-sm ${
                  cutsceneHud.theme === 'fire' ? 'text-amber-200' : 'text-cyan-200'
                }`}
              >
                {cutsceneHud.title}
              </span>
            </div>
            <button
              type="button"
              onClick={handleStopCutscene}
              className="border border-white/30 bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            >
              Pular Cutscene
            </button>
          </div>

          <div
            className={`flex flex-col items-center justify-center border-t bg-black px-4 py-3 text-center sm:py-4 ${
              cutsceneHud.theme === 'fire' ? 'border-orange-500/80' : 'border-cyan-400/80'
            }`}
          >
            <div className="max-w-3xl font-display text-sm font-bold tracking-wide text-white sm:text-lg">
              {cutsceneHud.subtitle}
            </div>
            <div
              className={`mt-2 h-1.5 w-full max-w-md overflow-hidden ${
                cutsceneHud.theme === 'fire' ? 'bg-red-950' : 'bg-cyan-950'
              }`}
            >
              <div
                className={`h-full bg-gradient-to-r ${
                  cutsceneHud.theme === 'fire'
                    ? 'from-red-600 via-orange-400 to-yellow-200'
                    : 'from-sky-500 via-cyan-300 to-white'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, cutsceneHud.progress * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Character Spec Header + Top-Right Close/Export */}
      {!cutsceneHud && (
      <header className="pointer-events-none relative z-10 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto border border-sky-400/50 bg-[#070d1c]/88 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-2">
            <Magnet className="h-4 w-4 text-sky-400" />
            <h2 className="font-display text-sm font-black tracking-wider text-white uppercase sm:text-base">
              {PEDRO_L_CONFIG.name} · 3D Storm 3
            </h2>
            <span className="font-mono-num text-[11px] font-bold text-sky-300">
              Nv.{level}/100
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-300 sm:text-[11px]">
            1,83 m · 78 kg · 20 anos · Olhos Pretos · Magnetismo (Nv.1–100)
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportGlb}
            className="flex items-center gap-1.5 border border-sky-400/60 bg-[#0b1830]/90 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500 hover:text-slate-950 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportStatus || 'Exportar .GLB'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 border border-white/25 bg-[#0e1526]/90 px-2.5 py-1.5 text-xs font-bold text-slate-100 hover:border-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span>Fechar</span>
          </button>
        </div>
      </header>
      )}

      {/* Collapsible Unified Bottom Control Dock (Zero Mid-Screen Occlusion!) */}
      {!cutsceneHud && (
      <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex flex-col items-center px-2 sm:bottom-3">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1 flex items-center gap-1 border border-sky-400/45 bg-[#0a1326]/92 px-3 py-1 text-[10px] font-bold text-sky-200 uppercase tracking-wider hover:border-amber-400"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'Mostrar Controles 3D' : 'Ocultar Controles'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[940px] border border-sky-500/40 bg-[#080f1f]/94 p-2.5 shadow-2xl">
            {/* Top Row: Tabs + Camera Presets + Level Slider */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-1">
                {([
                  ['powers', 'Poderes (Nv.1–100)'],
                  ['expressions', 'Expressões (9)'],
                  ['animations', 'Animações'],
                  ['progression', 'Tabela Nv.1–100'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      activeTab === id
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Camera Presets */}
              <div className="flex items-center gap-1">
                <Camera className="h-3.5 w-3.5 text-slate-400" />
                {([
                  ['full', 'Corpo'],
                  ['face', 'Rosto'],
                  ['side', 'Perfil'],
                  ['back', 'Costas'],
                  ['planetary', 'Escala'],
                ] as const).map(([preset, lbl]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => moveCameraTo(preset)}
                    className="border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Level Slider Row */}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-mono-num font-bold text-sky-300">Nível {level}</span>
              <input
                type="range"
                min={1}
                max={100}
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
                className="h-1.5 min-w-[120px] flex-1 accent-sky-400"
              />
              {[1, 15, 40, 50, 85, 100].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevel(lv)}
                  className={`font-mono-num border px-1.5 py-0.5 text-[10px] font-bold ${
                    level === lv
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:border-sky-400'
                  }`}
                >
                  Nv.{lv}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'powers' && (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isFlying && level < 15) setLevel(15);
                      setIsFlying((v) => !v);
                    }}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      isFlying ? 'border-sky-300 bg-sky-500 text-slate-950' : 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                    }`}
                  >
                    <Wind className="h-3.5 w-3.5" /> Voo (Nv.15)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!shieldActive && level < 15) setLevel(15);
                      setShieldActive((v) => !v);
                    }}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      shieldActive ? 'border-cyan-300 bg-cyan-400 text-slate-950' : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" /> Escudo (Nv.15)
                  </button>

                  {shieldActive && (
                    <button
                      type="button"
                      onClick={handleShieldHitTest}
                      className="border border-amber-400/60 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-400 hover:text-slate-950"
                    >
                      Testar Impacto
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!liquidIronActive && level < 15) setLevel(15);
                      setLiquidIronActive((v) => !v);
                    }}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      liquidIronActive ? 'border-slate-200 bg-slate-200 text-slate-950' : 'border-slate-500/50 bg-slate-500/15 text-slate-200'
                    }`}
                  >
                    <Swords className="h-3.5 w-3.5" /> Ferro Líquido (Nv.15)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!armorActive && level < 40) setLevel(40);
                      setArmorActive((v) => !v);
                    }}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      armorActive ? 'border-amber-300 bg-amber-400 text-slate-950' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Armadura {level >= 100 ? 'Suprema' : '(Nv.40)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerCutscene('incandescent_spike')}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      cutsceneType === 'incandescent_spike'
                        ? 'border-rose-300 bg-rose-500 text-white'
                        : 'border-rose-500/55 bg-rose-500/15 text-rose-200'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" /> Ponta Incandescente (Nv.60 · 70% HP)
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerCutscene('earthquake_iron_sphere')}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      cutsceneType === 'earthquake_iron_sphere'
                        ? 'border-cyan-200 bg-cyan-400 text-slate-950'
                        : 'border-cyan-500/55 bg-cyan-500/15 text-cyan-200'
                    }`}
                  >
                    <Magnet className="h-3.5 w-3.5" /> Terremoto &amp; Esfera (Nv.80)
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerUrban}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      urbanActive ? 'border-sky-300 bg-sky-400 text-slate-950' : 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" /> Domínio Urbano (Nv.85)
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerPlanetary}
                    className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold ${
                      planetaryActive ? 'border-emerald-300 bg-emerald-400 text-slate-950' : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" /> Soberania Planetária (Nv.100)
                  </button>
                </div>

                {/* Live Sub-Sliders for Liquid Iron Morph, Armor Damage & Incandescent Sphere Heat */}
                <div className="flex flex-wrap items-center gap-4 text-[10px] text-slate-300">
                  {liquidIronActive && (
                    <label className="flex items-center gap-1.5">
                      <span>Morph Ferro → Ponta ({Math.round(liquidIronMorph * 100)}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={liquidIronMorph}
                        onChange={(e) => setLiquidIronMorph(Number(e.target.value))}
                        className="w-24 accent-sky-400"
                      />
                    </label>
                  )}
                  {armorActive && (
                    <label className="flex items-center gap-1.5">
                      <span>Dano Armadura ({Math.round(armorDamage * 100)}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={armorDamage}
                        onChange={(e) => setArmorDamage(Number(e.target.value))}
                        className="w-24 accent-amber-400"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'expressions' && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {(Object.keys(PEDRO_L_EXPRESSION_LABELS) as PedroLExpression[]).map((expr) => (
                  <button
                    key={expr}
                    type="button"
                    onClick={() => {
                      setExpression(expr);
                      moveCameraTo('face');
                    }}
                    className={`border px-2.5 py-1 text-[11px] font-bold ${
                      expression === expr
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {PEDRO_L_EXPRESSION_LABELS[expr]}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'animations' && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {COMBAT_CLIPS.map((item) => (
                  <button
                    key={item.clip}
                    type="button"
                    onClick={() => {
                      setVsConfirmPose(false);
                      setAnimClip(item.clip);
                    }}
                    className={`border px-2.5 py-1 text-[11px] font-bold ${
                      !vsConfirmPose && animClip === item.clip
                        ? 'border-sky-300 bg-sky-400 text-slate-950'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setVsConfirmPose((v) => !v)}
                  className={`border px-2.5 py-1 text-[11px] font-bold ${
                    vsConfirmPose
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  Confirmação VS (Punho Fechado)
                </button>
              </div>
            )}

            {activeTab === 'progression' && (
              <div className="mt-2 grid max-h-28 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
                {unlockedMilestones.map((m) => (
                  <div
                    key={m.level}
                    className="border border-sky-500/30 bg-[#0d182d] px-2 py-1 text-[10px]"
                  >
                    <div className="font-mono-num font-bold text-sky-300">
                      Nv.{m.level} · {m.title}
                    </div>
                    <div className="line-clamp-1 text-slate-300">{m.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
