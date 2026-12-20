import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Eye, Sparkles, X, Zap, ZapOff } from 'lucide-react';
import type { GraphicsQualityPreset } from '../types/game';
import { RaijinDragonModel, RaijinModelStats } from '../engine/ultimates/RaijinDragonModel';

interface RaijinDragonViewerModalProps {
  onClose: () => void;
}

type DragonCamPreset = 'full' | 'front' | 'side' | 'back' | 'top' | 'head';
type DragonAnimMode = 'flight' | 'roar' | 'dive' | 'forming' | 'dissolving' | 'idle';
type JawOverrideMode = 'auto' | 'closed' | 'open';

const _headWorld = new THREE.Vector3();
const _headForward = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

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

export const RaijinDragonViewerModal: React.FC<RaijinDragonViewerModalProps> = ({ onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dragonRef = useRef<RaijinDragonModel | null>(null);
  const camGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const camGoalLookRef = useRef<THREE.Vector3 | null>(null);

  const [quality, setQuality] = useState<GraphicsQualityPreset>('high');
  const [animMode, setAnimMode] = useState<DragonAnimMode>('flight');
  const [jawMode, setJawMode] = useState<JawOverrideMode>('auto');
  const [electricOn, setElectricOn] = useState<boolean>(true);
  const [camPreset, setCamPreset] = useState<DragonCamPreset>('full');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [stats, setStats] = useState<RaijinModelStats>({
    triangleCount: 0,
    boneCount: 134,
    textureSize: 1024,
  });

  const liveRef = useRef({
    animMode,
    jawMode,
    electricOn,
    cycleTimer: 0,
  });
  liveRef.current.animMode = animMode;
  liveRef.current.jawMode = jawMode;
  liveRef.current.electricOn = electricOn;

  const applyCameraPreset = (preset: DragonCamPreset) => {
    setCamPreset(preset);
    const dragon = dragonRef.current;
    if (dragon) {
      dragon.getHeadWorldPosition(_headWorld);
      dragon.getHeadWorldForward(_headForward);
    } else {
      _headWorld.set(0, 6, 74);
      _headForward.set(0, 0, 1);
    }

    switch (preset) {
      case 'head':
        camGoalPosRef.current = _headWorld
          .clone()
          .addScaledVector(_headForward, 24)
          .add(new THREE.Vector3(10, 4, 0));
        camGoalLookRef.current = _headWorld.clone().addScaledVector(_headForward, 4);
        break;
      case 'front':
        camGoalPosRef.current = new THREE.Vector3(0, 16, 148);
        camGoalLookRef.current = new THREE.Vector3(0, 4, 48);
        break;
      case 'side':
        camGoalPosRef.current = new THREE.Vector3(165, 18, -12);
        camGoalLookRef.current = new THREE.Vector3(0, 4, -10);
        break;
      case 'back':
        camGoalPosRef.current = new THREE.Vector3(18, 26, -182);
        camGoalLookRef.current = new THREE.Vector3(0, 4, -22);
        break;
      case 'top':
        camGoalPosRef.current = new THREE.Vector3(0, 215, 22);
        camGoalLookRef.current = new THREE.Vector3(0, 0, -12);
        break;
      case 'full':
      default:
        camGoalPosRef.current = new THREE.Vector3(115, 42, 118);
        camGoalLookRef.current = new THREE.Vector3(0, 4, -6);
        break;
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050b16);
    scene.fog = new THREE.FogExp2(0x060e1f, 0.0014);

    // Studio Environment Reflection for Metallic Scales, Claws, Horns & Glossy Corneas
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 1600);
    camera.position.set(115, 42, 118);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 12;
    controls.maxDistance = 420;
    controls.target.set(0, 4, -6);
    controls.update();

    const onControlStart = () => {
      camGoalPosRef.current = null;
      camGoalLookRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Balanced 3-Point Studio + Storm Inspection Lighting Rig
    const hemi = new THREE.HemisphereLight(0xa9c4d9, 0x081c35, 1.05);
    const keyLight = new THREE.DirectionalLight(0xe8faff, 1.85);
    keyLight.position.set(85, 140, 120);
    const rimLight = new THREE.DirectionalLight(0x147cff, 1.45);
    rimLight.position.set(-110, 75, -135);
    const fillLight = new THREE.DirectionalLight(0x65d9ff, 0.72);
    fillLight.position.set(-60, -35, 95);
    scene.add(hemi, keyLight, rimLight, fillLight);

    // Subtle spatial scale reference grid (200m dragon length verification!)
    const grid = new THREE.GridHelper(260, 26, 0x147cff, 0x0f2544);
    grid.position.y = -46;
    scene.add(grid);

    // Instantiate Raijin Dragon Model
    const dragon = new RaijinDragonModel(quality);
    dragon.setElectricEffectsEnabled(liveRef.current.electricOn);
    scene.add(dragon.root);
    dragonRef.current = dragon;
    setStats(dragon.getStats());

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      liveRef.current.cycleTimer += dt;

      const mode = liveRef.current.animMode;
      const jMode = liveRef.current.jawMode;

      // Sync electric toggle live
      dragon.setElectricEffectsEnabled(liveRef.current.electricOn);

      // Compute mode-driven animation parameters
      const cycle = (liveRef.current.cycleTimer % 5.0) / 5.0;
      const formP = mode === 'forming' ? Math.min(1, cycle * 1.25) : 1.0;
      const dissP = mode === 'dissolving' ? Math.min(1, cycle * 1.15) : 0.0;

      const autoJaw =
        mode === 'roar'
          ? 0.55 + Math.sin(elapsed * 4.5) * 0.45
          : mode === 'dive'
            ? 0.88
            : mode === 'flight'
              ? 0.12 + Math.sin(elapsed * 2.2) * 0.06
              : 0.04;
      const jawOpen = jMode === 'open' ? 1.0 : jMode === 'closed' ? 0.0 : autoJaw;

      dragon.poseStandaloneSerpentine({
        time: elapsed,
        mode,
        jawOpen,
        eyelidOpen: mode === 'forming' ? Math.min(1, cycle * 3.5) : 1.0,
        pupilConstriction: mode === 'roar' || mode === 'dive' ? 0.92 : 0.48,
        eyeGlow: mode === 'roar' || mode === 'dive' ? 2.1 : 1.35,
        throatCharge: jMode === 'open' || mode === 'roar' || mode === 'dive' ? 0.92 : 0.12,
        formationProgress: formP,
        dissolutionProgress: dissP,
        electricIntensity: mode === 'roar' || mode === 'dive' ? 1.4 : 1.0,
        targetWorldPos: camera.position,
        attackPosture: mode === 'dive' ? 1.0 : 0.0,
      });

      dragon.applyAnimation({
        time: elapsed,
        mode,
        jawOpen,
        eyelidOpen: mode === 'forming' ? Math.min(1, cycle * 3.5) : 1.0,
        pupilConstriction: mode === 'roar' || mode === 'dive' ? 0.92 : 0.48,
        eyeGlow: mode === 'roar' || mode === 'dive' ? 2.1 : 1.35,
        throatCharge: jMode === 'open' || mode === 'roar' || mode === 'dive' ? 0.92 : 0.12,
        formationProgress: formP,
        dissolutionProgress: dissP,
        electricIntensity: mode === 'roar' || mode === 'dive' ? 1.4 : 1.0,
        targetWorldPos: camera.position,
        attackPosture: mode === 'dive' ? 1.0 : 0.0,
      });

      // Smooth damped camera preset transitions
      if (camGoalPosRef.current && camGoalLookRef.current) {
        const k = 1 - Math.exp(-7 * dt);
        _targetPos.copy(camGoalPosRef.current);
        _targetLook.copy(camGoalLookRef.current);
        camera.position.lerp(_targetPos, k);
        controls.target.lerp(_targetLook, k);
        if (camera.position.distanceTo(_targetPos) < 0.25 && controls.target.distanceTo(_targetLook) < 0.25) {
          camGoalPosRef.current = null;
          camGoalLookRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      dragon.dispose();
      dragonRef.current = null;
      envRT.dispose();
      renderer.dispose();
    };
  }, [quality]);

  const cameraButtons: Array<{ id: DragonCamPreset; label: string }> = [
    { id: 'full', label: 'Corpo Completo' },
    { id: 'head', label: 'Close Cabeça' },
    { id: 'front', label: 'Frontal' },
    { id: 'side', label: 'Lateral' },
    { id: 'back', label: 'Traseira' },
    { id: 'top', label: 'Superior' },
  ];

  const animButtons: Array<{ id: DragonAnimMode; label: string }> = [
    { id: 'flight', label: 'Voo' },
    { id: 'roar', label: 'Rugido' },
    { id: 'dive', label: 'Mergulho' },
    { id: 'forming', label: 'Formação' },
    { id: 'dissolving', label: 'Dissolução' },
    { id: 'idle', label: 'Neutro' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#050b16] text-slate-100 select-none">
      {/* Dedicated Unobstructed 100% Full-Screen 3D Viewport */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal Top-Left Identity & Technical Spec Badge */}
      <div className="pointer-events-none fixed top-3 left-3 z-20 border border-sky-400/50 bg-[#071122]/90 px-3.5 py-2 shadow-xl">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-sky-400" />
          <span className="font-display text-xs font-black tracking-wider text-white uppercase sm:text-sm">
            Raijin — Dragão Celestial do Trovão
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-semibold text-sky-200/90">
          <span>200 m (Cauda 60 m)</span>
          <span>•</span>
          <span>{stats.boneCount} Ossos</span>
          <span>•</span>
          <span>{stats.triangleCount.toLocaleString('pt-BR')} Triângulos</span>
          <span>•</span>
          <span>PBR {stats.textureSize}px</span>
        </div>
      </div>

      {/* Top-Right Clean Close Button */}
      <button
        onClick={onClose}
        className="fixed top-3 right-3 z-20 flex items-center gap-1.5 border border-slate-600 bg-[#0b1528]/95 px-3 py-1.5 text-xs font-bold text-slate-100 hover:border-sky-400 hover:text-white"
      >
        <X className="h-4 w-4" />
        Fechar
      </button>

      {/* Collapsible Unified Bottom Control Dock (Zero Viewport Occlusion, No backdrop-filter!) */}
      <div className="fixed bottom-4 left-1/2 z-20 flex w-[min(940px,95vw)] -translate-x-1/2 flex-col items-center">
        <button
          onClick={() => setDockCollapsed((v) => !v)}
          className="flex items-center gap-1.5 border border-b-0 border-sky-500/60 bg-[#081326]/95 px-3.5 py-1 text-[11px] font-bold tracking-wide text-sky-200 uppercase hover:text-white"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {dockCollapsed ? 'Mostrar Controles de Validação' : 'Ocultar Controles'}
        </button>

        {!dockCollapsed && (
          <div className="w-full border border-sky-500/60 bg-[#071122]/95 p-3 shadow-2xl">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {/* 1. Camera Views */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                  <Camera className="h-3 w-3" />
                  Câmera de Inspeção
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {cameraButtons.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => applyCameraPreset(b.id)}
                      className={`border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                        camPreset === b.id
                          ? 'border-sky-300 bg-sky-500/30 text-white'
                          : 'border-slate-700 bg-[#0c1a30] text-slate-300 hover:border-sky-400'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Animation Modes */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                  <Sparkles className="h-3 w-3" />
                  Animações
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {animButtons.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        liveRef.current.cycleTimer = 0;
                        setAnimMode(a.id);
                      }}
                      className={`border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                        animMode === a.id
                          ? 'border-sky-300 bg-sky-500/30 text-white'
                          : 'border-slate-700 bg-[#0c1a30] text-slate-300 hover:border-sky-400'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Jaw & Electric VFX Toggle */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                  <Eye className="h-3 w-3" />
                  Mandíbula &amp; Efeitos
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'closed', label: 'Fechada' },
                      { id: 'open', label: 'Aberta 80°' },
                      { id: 'auto', label: 'Auto' },
                    ] as const
                  ).map((j) => (
                    <button
                      key={j.id}
                      onClick={() => setJawMode(j.id)}
                      className={`border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                        jawMode === j.id
                          ? 'border-amber-300 bg-amber-500/25 text-white'
                          : 'border-slate-700 bg-[#0c1a30] text-slate-300 hover:border-sky-400'
                      }`}
                    >
                      {j.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setElectricOn((v) => !v)}
                  className={`flex w-full items-center justify-center gap-1.5 border px-2 py-1 text-[10px] font-extrabold uppercase transition-colors ${
                    electricOn
                      ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100'
                      : 'border-amber-400 bg-amber-950/70 text-amber-200'
                  }`}
                >
                  {electricOn ? <Zap className="h-3 w-3" /> : <ZapOff className="h-3 w-3" />}
                  {electricOn ? 'Efeitos Elétricos: ATIVADOS' : 'Efeitos Elétricos: DESATIVADOS (Anatomia Pura)'}
                </button>
              </div>

              {/* 4. Quality Preset */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                  Qualidade Gráfica
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'low', label: 'Baixo' },
                      { id: 'medium', label: 'Médio' },
                      { id: 'high', label: 'Alto' },
                      { id: 'ultra', label: 'Ultra' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      onClick={() => setQuality(q.id)}
                      className={`border px-2 py-1 text-[10px] font-bold transition-colors ${
                        quality === q.id
                          ? 'border-sky-300 bg-sky-500/35 text-white'
                          : 'border-slate-700 bg-[#0c1a30] text-slate-300 hover:border-sky-400'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
