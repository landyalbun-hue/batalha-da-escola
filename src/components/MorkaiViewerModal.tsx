import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles, X, Zap, ZapOff } from 'lucide-react';
import { animateCharacterRig, AnimClip, ArticulatedCharacterRig } from '../engine/characterMesh';
import { buildMorkaiRig } from '../engine/morkaiRig';
import {
  animateKaijuRig,
  buildKaijuRig,
  KAIJU_FORMS,
  KAIJU_PALETTE,
  KaijuAnimClip,
  KaijuRig,
  MEGA_FORM,
  MEGA_SEQUENCE_DURATION,
} from '../engine/kaijuMesh';
import { VFXSystem } from '../engine/vfxSystem';
import { soundSynth } from '../engine/soundSynth';

interface MorkaiViewerModalProps {
  morkaiLevel: number;
  onClose: () => void;
}

type ViewMode = 'side_by_side' | 'morkai' | 'kaiju';

const MORKAI_ANIMS: { clip: AnimClip; label: string }[] = [
  { clip: 'idle', label: 'Repouso' },
  { clip: 'walk', label: 'Caminhada' },
  { clip: 'run', label: 'Corrida' },
  { clip: 'dodge', label: 'Esquiva' },
  { clip: 'block', label: 'Defesa' },
  { clip: 'punch', label: 'Soco' },
  { clip: 'kick', label: 'Chute' },
  { clip: 'summon_kaiju', label: 'Invocação' },
  { clip: 'command_attack', label: 'Comando' },
  { clip: 'mega_command', label: 'Mega Comando' },
  { clip: 'victory', label: 'Vitória' },
  { clip: 'ko', label: 'Derrota' },
];

const KAIJU_ANIMS: { clip: KaijuAnimClip; label: string }[] = [
  { clip: 'idle', label: 'Idle' },
  { clip: 'walk', label: 'Caminhada' },
  { clip: 'run', label: 'Corrida' },
  { clip: 'jump', label: 'Salto' },
  { clip: 'dodge', label: 'Esquiva' },
  { clip: 'bite', label: 'Mordida' },
  { clip: 'claw', label: 'Garras' },
  { clip: 'punch', label: 'Soco' },
  { clip: 'tail', label: 'Cauda' },
  { clip: 'shock_shot', label: 'Disparo' },
  { clip: 'breath', label: 'Sopro' },
  { clip: 'block', label: 'Defesa' },
  { clip: 'hit', label: 'Dano' },
  { clip: 'roar', label: 'Rugido' },
  { clip: 'victory', label: 'Vitória' },
  { clip: 'ko', label: 'Derrota' },
  { clip: 'summon', label: 'Invocação' },
  { clip: 'despawn', label: 'Desmat.' },
  { clip: 'mega_evolve', label: 'Mega Seq.' },
];

const ABILITY_TO_CLIP: Record<string, { clip: KaijuAnimClip; vfx: 'burst' | 'bolt' | 'area' }> = {
  'Mordida Elétrica': { clip: 'bite', vfx: 'burst' },
  'Pequeno Choque': { clip: 'shock_shot', vfx: 'bolt' },
  'Arranhão Eletrificado': { clip: 'claw', vfx: 'burst' },
  'Garras Elétricas': { clip: 'claw', vfx: 'burst' },
  'Esfera Elétrica': { clip: 'shock_shot', vfx: 'bolt' },
  'Investida Rápida': { clip: 'run', vfx: 'burst' },
  'Rajada Elétrica': { clip: 'shock_shot', vfx: 'bolt' },
  'Chicote de Cauda': { clip: 'tail', vfx: 'burst' },
  'Impulso Elétrico': { clip: 'jump', vfx: 'burst' },
  'Punho Elétrico': { clip: 'punch', vfx: 'burst' },
  'Barreira Elétrica': { clip: 'block', vfx: 'area' },
  'Descarga Paralisante': { clip: 'shock_shot', vfx: 'bolt' },
  'Explosão Elétrica': { clip: 'roar', vfx: 'area' },
  'Impacto Sísmico Eletrificado': { clip: 'punch', vfx: 'area' },
  'Absorção de Eletricidade': { clip: 'roar', vfx: 'area' },
  'Sopro Elétrico': { clip: 'breath', vfx: 'bolt' },
  'Tempestade de Raios': { clip: 'roar', vfx: 'area' },
  'Golpe do Trovão': { clip: 'punch', vfx: 'burst' },
  'Campo Elétrico': { clip: 'roar', vfx: 'area' },
  'Punho do Trovão': { clip: 'punch', vfx: 'area' },
  'Sobrecarga': { clip: 'roar', vfx: 'area' },
  'Rugido Elétrico': { clip: 'roar', vfx: 'area' },
  'Domínio da Tempestade': { clip: 'breath', vfx: 'area' },
  'Apocalipse Voltaico': { clip: 'breath', vfx: 'area' },
};

function getMegaStepText(seqTime: number): string {
  if (seqTime < 0.35) return '1/10 · Morkai realiza gesto de comando';
  if (seqTime < 0.65) return '2/10 · O Kaiju interrompe seus movimentos';
  if (seqTime < 0.95) return '3/10 · Fissuras laranja começam a pulsar';
  if (seqTime < 1.25) return '4/10 · Raios roxos atingem o chão ao redor';
  if (seqTime < 1.65) return '5/10 · O corpo cresce de 3,40m para 4,50m';
  if (seqTime < 2.0) return '6/10 · Placas de armadura se expandem';
  if (seqTime < 2.3) return '7/10 · Chifres curvados e espinhos cristalinos crescem';
  if (seqTime < 2.65) return '8/10 · Onda de energia elétrica se espalha pela arena';
  if (seqTime < 3.05) return '9/10 · O Mega Kaiju ruge e assume postura de combate';
  return '10/10 · Mega Evolução completa (+100% Força · +75% Resist. · +30% Vel.)';
}

export const MorkaiViewerModal: React.FC<MorkaiViewerModalProps> = ({ morkaiLevel, onClose }) => {
  const initialStage =
    [...KAIJU_FORMS].reverse().find((f) => morkaiLevel >= f.level)?.stage ?? 0;

  const [viewMode, setViewMode] = useState<ViewMode>('side_by_side');
  const [selectedStage, setSelectedStage] = useState<number>(initialStage);
  const [isMega, setIsMega] = useState<boolean>(false);
  const [electricityOn, setElectricityOn] = useState<boolean>(true);
  const [morkaiClip, setMorkaiClip] = useState<AnimClip>('idle');
  const [kaijuClip, setKaijuClip] = useState<KaijuAnimClip>('idle');
  const [panelTab, setPanelTab] = useState<'stages' | 'abilities' | 'kaiju_anim' | 'morkai_anim'>('stages');
  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(false);
  const [megaSeqStatus, setMegaSeqStatus] = useState<string | null>(null);
  const [activeAbilityBanner, setActiveAbilityBanner] = useState<string | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    viewMode,
    selectedStage,
    isMega,
    electricityOn,
    morkaiClip,
    morkaiClipTime: 0,
    kaijuClip,
    kaijuClipTime: 0,
    megaSeqTime: -1,
    megaShockSpawned: false,
    resetCameraRequested: false,
    pendingVfx: null as { kind: 'burst' | 'bolt' | 'area'; name: string } | null,
  });

  stateRef.current.viewMode = viewMode;
  stateRef.current.selectedStage = selectedStage;
  stateRef.current.isMega = isMega;
  stateRef.current.electricityOn = electricityOn;

  const currentForm = KAIJU_FORMS[selectedStage];
  const activeHeightMeters = isMega ? MEGA_FORM.height : currentForm.height;
  const activeAbilities: readonly string[] = isMega ? MEGA_FORM.abilities : currentForm.abilities;

  const triggerMorkaiAnim = (clip: AnimClip) => {
    setMorkaiClip(clip);
    stateRef.current.morkaiClip = clip;
    stateRef.current.morkaiClipTime = 0;
  };

  const triggerKaijuAnim = (clip: KaijuAnimClip) => {
    setKaijuClip(clip);
    stateRef.current.kaijuClip = clip;
    stateRef.current.kaijuClipTime = 0;
    if (clip === 'mega_evolve') {
      triggerMegaSequence();
    }
  };

  const triggerAbilityPreview = (abilityName: string) => {
    const map = ABILITY_TO_CLIP[abilityName] || { clip: 'shock_shot' as KaijuAnimClip, vfx: 'bolt' as const };
    triggerMorkaiAnim('command_attack');
    setKaijuClip(map.clip);
    stateRef.current.kaijuClip = map.clip;
    stateRef.current.kaijuClipTime = 0;
    stateRef.current.pendingVfx = { kind: map.vfx, name: abilityName };
    setActiveAbilityBanner(abilityName);
    soundSynth.playPowerCast(map.vfx === 'area' ? 'area' : 'projectile');
    window.setTimeout(() => {
      setActiveAbilityBanner((cur) => (cur === abilityName ? null : cur));
    }, 1800);
  };

  const triggerMegaSequence = () => {
    setSelectedStage(5);
    setIsMega(false);
    setElectricityOn(true);
    setViewMode((cur) => (cur === 'morkai' ? 'side_by_side' : cur));
    setMorkaiClip('mega_command');
    setKaijuClip('mega_evolve');
    stateRef.current.selectedStage = 5;
    stateRef.current.isMega = false;
    stateRef.current.electricityOn = true;
    stateRef.current.morkaiClip = 'mega_command';
    stateRef.current.morkaiClipTime = 0;
    stateRef.current.kaijuClip = 'mega_evolve';
    stateRef.current.kaijuClipTime = 0;
    stateRef.current.megaSeqTime = 0;
    stateRef.current.megaShockSpawned = false;
    setMegaSeqStatus(getMegaStepText(0));
    soundSynth.playHit(true);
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
    scene.background = new THREE.Color('#0c0a14');
    scene.fog = new THREE.Fog('#0c0a14', 18, 42);

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 80);
    camera.position.set(0.4, 2.2, 6.2);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'default' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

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
    controls.minDistance = 1.4;
    controls.maxDistance = 14.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 1.15, 0);

    // Dynamic PS1 Studio Lighting
    const hemi = new THREE.HemisphereLight('#c4b5fd', '#1a1426', 1.15);
    const key = new THREE.DirectionalLight('#fff2dc', 1.75);
    key.position.set(4.5, 7.5, 5.5);
    const rimPurple = new THREE.DirectionalLight('#a855f7', 1.15);
    rimPurple.position.set(-5, 4.5, -4);
    const rimOrange = new THREE.DirectionalLight('#ff7800', 0.65);
    rimOrange.position.set(3.5, 2.2, -4.5);
    scene.add(hemi, key, rimPurple, rimOrange);

    // Hexagonal Nexus Showcase Platform + subtle grid
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.15, 0.22, 12),
      new THREE.MeshStandardMaterial({
        color: '#171225',
        roughness: 0.72,
        metalness: 0.35,
        flatShading: true,
      }),
    );
    platform.position.y = -0.11;
    const platformRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.82, 0.045, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#9400ff', transparent: true, opacity: 0.7 }),
    );
    platformRim.rotation.x = Math.PI / 2;
    platformRim.position.y = 0.01;
    const grid = new THREE.GridHelper(16, 16, '#4c1d95', '#1d1630');
    grid.position.y = -0.21;
    scene.add(platform, platformRim, grid);

    // Subtle Height Reference Ruler Pillar behind models (0.30m, 1.70m, 3.40m, 4.50m marks)
    const rulerGroup = new THREE.Group();
    rulerGroup.position.set(0, 0, -2.55);
    const rulerPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 4.7, 0.04),
      new THREE.MeshBasicMaterial({ color: '#3b2b5c', transparent: true, opacity: 0.55 }),
    );
    rulerPost.position.set(-3.2, 2.35, 0);
    rulerGroup.add(rulerPost);
    for (const mark of [
      { h: 0.3, color: '#94a3b8' },
      { h: 1.7, color: '#a855f7' },
      { h: 3.4, color: '#ff7800' },
      { h: 4.5, color: '#d54aff' },
    ]) {
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.02, 0.02),
        new THREE.MeshBasicMaterial({ color: mark.color, transparent: true, opacity: 0.38 }),
      );
      tick.position.set(0, mark.h, 0);
      rulerGroup.add(tick);
    }
    scene.add(rulerGroup);

    // Contact shadow texture for Morkai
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

    const morkaiRig: ArticulatedCharacterRig = buildMorkaiRig(KAIJU_PALETTE.purpleCrystal, contactShadowTex);
    const kaijuRig: KaijuRig = buildKaijuRig(stateRef.current.selectedStage, stateRef.current.isMega);
    scene.add(morkaiRig.root, kaijuRig.root);

    const vfx = new VFXSystem(scene);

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
    let lastFramedKey = '';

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

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const st = stateRef.current;
      st.morkaiClipTime += dt;
      st.kaijuClipTime += dt;

      // Advance live 10-step Mega Evolution sequence
      if (st.megaSeqTime >= 0) {
        st.megaSeqTime += dt;
        const stepLabel = getMegaStepText(st.megaSeqTime);
        setMegaSeqStatus(stepLabel);

        // Ground lightning strikes during step 4
        if (st.megaSeqTime > 0.78 && st.megaSeqTime < 2.25 && Math.random() < 0.32) {
          const ang = Math.random() * Math.PI * 2;
          const r = 1.6 + Math.random() * 1.4;
          vfx.spawnImpactBurst(
            new THREE.Vector3(kaijuRig.root.position.x + Math.cos(ang) * r, 0.2, kaijuRig.root.position.z + Math.sin(ang) * r),
            KAIJU_PALETTE.electricity,
            false,
          );
        }

        // Electric shockwave spreads across arena on step 8
        if (st.megaSeqTime >= 2.28 && !st.megaShockSpawned) {
          st.megaShockSpawned = true;
          vfx.spawnExplosion(
            kaijuRig.root.position.clone().setY(2.2),
            KAIJU_PALETTE.electricity,
            KAIJU_PALETTE.orangeEnergy,
            2.4,
          );
        }

        if (st.megaSeqTime >= MEGA_SEQUENCE_DURATION) {
          st.megaSeqTime = -1;
          st.isMega = true;
          st.kaijuClip = 'roar';
          st.kaijuClipTime = 0;
          st.morkaiClip = 'idle';
          setIsMega(true);
          setKaijuClip('roar');
          setMorkaiClip('idle');
          window.setTimeout(() => setMegaSeqStatus(null), 1600);
        }
      }

      // Position & visibility by view mode (exact real meter proportions!)
      const showMorkai = st.viewMode === 'side_by_side' || st.viewMode === 'morkai';
      const showKaiju = st.viewMode === 'side_by_side' || st.viewMode === 'kaiju';
      morkaiRig.root.visible = showMorkai;
      kaijuRig.root.visible = showKaiju;

      const curH = st.megaSeqTime >= 0
        ? THREE.MathUtils.lerp(KAIJU_FORMS[st.selectedStage].height, MEGA_FORM.height, THREE.MathUtils.clamp((st.megaSeqTime - 1.15) / 1.05, 0, 1))
        : st.isMega
        ? MEGA_FORM.height
        : KAIJU_FORMS[st.selectedStage].height;
      const curR = st.isMega || st.megaSeqTime >= 1.5 ? MEGA_FORM.radius : KAIJU_FORMS[st.selectedStage].radius;

      if (st.viewMode === 'side_by_side') {
        const gap = Math.max(0.75, 0.52 + curR * 0.72);
        morkaiRig.root.position.x = THREE.MathUtils.damp(morkaiRig.root.position.x, -gap, 7, dt);
        morkaiRig.root.position.z = THREE.MathUtils.damp(morkaiRig.root.position.z, 0.25, 7, dt);
        kaijuRig.root.position.x = THREE.MathUtils.damp(kaijuRig.root.position.x, gap * 0.9, 7, dt);
        kaijuRig.root.position.z = THREE.MathUtils.damp(kaijuRig.root.position.z, -0.1, 7, dt);
      } else {
        morkaiRig.root.position.x = THREE.MathUtils.damp(morkaiRig.root.position.x, 0, 7, dt);
        morkaiRig.root.position.z = THREE.MathUtils.damp(morkaiRig.root.position.z, 0, 7, dt);
        kaijuRig.root.position.x = THREE.MathUtils.damp(kaijuRig.root.position.x, 0, 7, dt);
        kaijuRig.root.position.z = THREE.MathUtils.damp(kaijuRig.root.position.z, 0, 7, dt);
      }

      // Smoothly re-frame camera target & distance when mode or evolution form changes (or Reset pressed)
      const frameKey = `${st.viewMode}_${st.selectedStage}_${st.isMega ? 1 : 0}`;
      if (frameKey !== lastFramedKey || st.resetCameraRequested) {
        lastFramedKey = frameKey;
        st.resetCameraRequested = false;
        const focusH =
          st.viewMode === 'morkai'
            ? 1.7
            : st.viewMode === 'kaiju'
            ? Math.max(0.45, curH)
            : Math.max(1.7, curH);
        const dist =
          st.viewMode === 'morkai'
            ? 3.7
            : st.viewMode === 'kaiju'
            ? Math.max(1.85, focusH * 1.95 + 1.1)
            : Math.max(4.1, focusH * 1.85 + 1.65);
        controls.target.set(0, focusH * 0.5, 0);
        camera.position.set(dist * 0.22, focusH * 0.62 + 0.5, dist);
      }

      // Trigger ability preview VFX burst/bolt/area if queued
      if (st.pendingVfx) {
        const req = st.pendingVfx;
        st.pendingVfx = null;
        const kPos = kaijuRig.root.position.clone();
        if (req.kind === 'burst') {
          vfx.spawnImpactBurst(kPos.clone().setY(Math.max(0.35, curH * 0.55)).add(new THREE.Vector3(0, 0, curR + 0.35)), KAIJU_PALETTE.electricity, true);
        } else if (req.kind === 'bolt') {
          const origin = kPos.clone().setY(Math.max(0.28, curH * 0.78)).add(new THREE.Vector3(0, 0, curR * 0.8));
          vfx.spawnProjectile({
            ownerSide: 1,
            techniqueName: req.name,
            origin,
            direction: new THREE.Vector3(0, -0.06, 1),
            speed: 14,
            radius: 0.35,
            damage: 10,
            knockback: 2,
            colorHex: KAIJU_PALETTE.electricity,
            secondaryHex: KAIJU_PALETTE.orangeEnergy,
            maxLife: 0.85,
            effectTag: 'shock',
            shape: 'spear',
            spearLength: 2.0,
          });
          vfx.spawnImpactBurst(origin, KAIJU_PALETTE.orangeEnergy, false);
        } else {
          vfx.spawnExplosion(kPos.clone().setY(Math.max(0.5, curH * 0.45)), KAIJU_PALETTE.electricity, KAIJU_PALETTE.orangeEnergy, 1.8);
          vfx.spawnAreaField({
            ownerSide: 1,
            techniqueName: req.name,
            position: kPos.clone(),
            radius: Math.max(2.0, curR * 2.4),
            damagePerTick: 0,
            duration: 1.8,
            colorHex: KAIJU_PALETTE.electricity,
            secondaryHex: KAIJU_PALETTE.orangeEnergy,
            effectTag: 'shock',
          });
        }
      }

      // Animate Morkai
      animateCharacterRig(
        morkaiRig,
        st.morkaiClip,
        st.morkaiClipTime,
        elapsed,
        dt,
        0,
        st.morkaiClip === 'mega_command' || st.morkaiClip === 'summon_kaiju' ? 0.95 : 0.35,
        0,
        1.0,
      );

      // Animate Kaiju (all 19 clips + dynamic geometry/fissures/crystals/electricity + Mega sequence)
      animateKaijuRig(kaijuRig, {
        stage: st.selectedStage,
        isMega: st.isMega,
        clip: st.kaijuClip,
        clipTime: st.kaijuClipTime,
        elapsed,
        dt,
        hitFlash: st.kaijuClip === 'hit' && st.kaijuClipTime < 0.25,
        electricityEnabled: st.electricityOn,
        megaSequenceTime: st.megaSeqTime,
      });

      // Advance VFX projectiles & particles cleanly inside viewer
      for (let i = vfx.projectiles.length - 1; i >= 0; i--) {
        const p = vfx.projectiles[i];
        p.life += dt;
        p.position.addScaledVector(p.velocity, dt);
        p.mesh.position.copy(p.position);
        if (p.life >= p.maxLife) vfx.removeProjectileAt(i);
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
      morkaiRig.dispose();
      kaijuRig.dispose();
      contactShadowTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0b0912] text-slate-100">
      {/* Top Studio Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-purple-900/60 bg-[#100c1b] px-3 py-2 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold tracking-wide text-purple-200 sm:text-base">
              Visualizador 3D 360° — Morkai & Kaiju Elétrico
            </h2>
            <p className="hidden text-[11px] text-slate-400 sm:block">
              Arraste para girar 360° · Scroll/Pinça para zoom · Proporção real: Morkai 1,70m vs Kaiju{' '}
              {activeHeightMeters.toFixed(2).replace('.', ',')}m
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* View Mode Switcher */}
          <div className="flex border border-purple-800/70 bg-[#161026]">
            {([
              { id: 'morkai', label: 'Morkai (1,70m)' },
              { id: 'kaiju', label: 'Kaiju' },
              { id: 'side_by_side', label: 'Lado a Lado' },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id)}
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

          <button
            onClick={() => setElectricityOn((v) => !v)}
            className={`flex items-center gap-1 border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              electricityOn
                ? 'border-fuchsia-500/80 bg-fuchsia-600/20 text-fuchsia-200'
                : 'border-slate-700 bg-[#151221] text-slate-400'
            }`}
          >
            {electricityOn ? <Zap className="h-3.5 w-3.5 text-fuchsia-300" /> : <ZapOff className="h-3.5 w-3.5" />}
            Eletricidade
          </button>

          <button
            onClick={() => {
              stateRef.current.resetCameraRequested = true;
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

        {/* Live Telemetry Overlay Badge (Height Scale + Current Form) */}
        <div className="pointer-events-none absolute top-3 left-3 border border-purple-700/70 bg-[#100c1b]/90 px-3 py-2 text-xs">
          <div className="font-display font-bold text-purple-200">
            {isMega ? 'MEGA EVOLUÇÃO (Nv.80+)' : `${currentForm.name} (Nv.${currentForm.level}+)`}
          </div>
          <div className="mt-0.5 font-mono-num text-[11px] text-amber-300">
            Altura Kaiju: {activeHeightMeters.toFixed(2).replace('.', ',')}m · Morkai: 1,70m (
            {(activeHeightMeters / 1.7).toFixed(2).replace('.', ',')}×)
          </div>
          {isMega && (
            <div className="mt-1 text-[10px] font-semibold text-orange-300">
              Força +100% · Resistência +75% · Velocidade +30% · 30s (1×/combate)
            </div>
          )}
        </div>

        {/* Live Mega Evolution 10-Step Sequence Banner */}
        {megaSeqStatus && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-4">
            <div className="border border-fuchsia-400 bg-[#140a24]/95 px-4 py-2 text-center shadow-xl">
              <div className="font-display text-xs font-bold tracking-widest text-fuchsia-300 uppercase">
                Sequência de Mega Evolução em Tempo Real
              </div>
              <div className="mt-0.5 text-xs font-semibold text-orange-300">{megaSeqStatus}</div>
            </div>
          </div>
        )}

        {/* Active Ability Preview Callout */}
        {activeAbilityBanner && !megaSeqStatus && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-4">
            <div className="border border-amber-400/80 bg-[#140e22]/95 px-4 py-1.5 font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
              Habilidade: {activeAbilityBanner}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Studio Panel */}
      <div className="shrink-0 border-t border-purple-900/70 bg-[#100c1b]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-950/80 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {([
              { id: 'stages', label: 'Formas & Mega (7)' },
              { id: 'abilities', label: `Habilidades (${activeAbilities.length})` },
              { id: 'kaiju_anim', label: 'Animações Kaiju (19)' },
              { id: 'morkai_anim', label: 'Animações Morkai (12)' },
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
                    : 'border-slate-800 bg-[#151024] text-slate-400 hover:text-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={triggerMegaSequence}
              className="flex items-center gap-1.5 bg-gradient-to-r from-purple-600 to-orange-500 px-3 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Testar Mega Evolução (10 Passos)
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
          <div className="max-h-36 overflow-y-auto px-3 py-2.5 sm:px-5">
            {panelTab === 'stages' && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                {KAIJU_FORMS.map((f) => {
                  const active = !isMega && selectedStage === f.stage;
                  return (
                    <button
                      key={f.stage}
                      onClick={() => {
                        stateRef.current.megaSeqTime = -1;
                        setMegaSeqStatus(null);
                        setSelectedStage(f.stage);
                        setIsMega(false);
                        triggerKaijuAnim('summon');
                      }}
                      className={`border px-2.5 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'border-orange-400 bg-purple-900/50 text-white'
                          : 'border-slate-800 bg-[#161126] text-slate-300 hover:border-purple-500/70'
                      }`}
                    >
                      <div className="font-bold text-purple-200">{f.name}</div>
                      <div className="font-mono-num text-[11px] text-orange-300">
                        Nv.{f.level} · {f.height.toFixed(2).replace('.', ',')}m
                      </div>
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    stateRef.current.megaSeqTime = -1;
                    setMegaSeqStatus(null);
                    setSelectedStage(5);
                    setIsMega(true);
                    triggerKaijuAnim('roar');
                  }}
                  className={`border px-2.5 py-2 text-left text-xs transition-colors ${
                    isMega
                      ? 'border-fuchsia-400 bg-fuchsia-950/70 text-white'
                      : 'border-purple-800/70 bg-[#1c1030] text-fuchsia-200 hover:border-fuchsia-400'
                  }`}
                >
                  <div className="font-bold text-fuchsia-300">Mega Evolução</div>
                  <div className="font-mono-num text-[11px] text-orange-300">Nv.80 · 4,50m</div>
                </button>
              </div>
            )}

            {panelTab === 'abilities' && (
              <div className="flex flex-wrap gap-2">
                {activeAbilities.map((ab) => (
                  <button
                    key={ab}
                    onClick={() => triggerAbilityPreview(ab)}
                    className="border border-purple-700/80 bg-[#1a1230] px-3 py-1.5 text-xs font-semibold text-purple-100 transition-colors hover:border-orange-400 hover:bg-purple-900/60"
                  >
                    {ab}
                  </button>
                ))}
              </div>
            )}

            {panelTab === 'kaiju_anim' && (
              <div className="flex flex-wrap gap-1.5">
                {KAIJU_ANIMS.map((a) => (
                  <button
                    key={a.clip}
                    onClick={() => triggerKaijuAnim(a.clip)}
                    className={`border px-2.5 py-1 text-xs font-medium transition-colors ${
                      kaijuClip === a.clip
                        ? 'border-orange-400 bg-purple-800/70 text-white'
                        : 'border-slate-800 bg-[#161126] text-slate-300 hover:border-purple-500'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            {panelTab === 'morkai_anim' && (
              <div className="flex flex-wrap gap-1.5">
                {MORKAI_ANIMS.map((a) => (
                  <button
                    key={a.clip}
                    onClick={() => triggerMorkaiAnim(a.clip)}
                    className={`border px-2.5 py-1 text-xs font-medium transition-colors ${
                      morkaiClip === a.clip
                        ? 'border-amber-400 bg-purple-800/70 text-white'
                        : 'border-slate-800 bg-[#161126] text-slate-300 hover:border-purple-500'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
