import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, Pause, Play, RotateCcw, SkipForward, Sparkles, X } from 'lucide-react';
import type { GraphicsQualityPreset } from '../types/game';
import {
  PRIMORDIAL_DEMONS_META,
  SIX_DEMON_IDS,
  type PrimordialDemonId,
} from '../engine/primordialDemonsData';
import {
  animatePrimordialDemonRig,
  buildPrimordialDemonRig,
} from '../engine/primordialDemonsRig';
import type { ArticulatedCharacterRig } from '../engine/characterMesh';
import { soundSynth } from '../engine/soundSynth';
import {
  clamp01,
  createAtmosphericSkyTexture,
  createProceduralRockTextures,
  getElementalQualityBudget,
  smoothstep,
} from '../engine/ultimates/ElementalCinematicShared';

export interface NexusFusionCinematicModalProps {
  open: boolean;
  initialQuality?: GraphicsQualityPreset;
  onClose: () => void;
  onFinished?: () => void;
  onFightNexus?: () => void;
}

const TOTAL_DURATION = 45.0;

const QUALITY_LABELS: Array<{ value: GraphicsQualityPreset; label: string }> = [
  { value: 'low', label: 'Baixo' },
  { value: 'medium', label: 'Médio' },
  { value: 'high', label: 'Alto' },
  { value: 'ultra', label: 'Ultra' },
  { value: 'cinematic', label: 'Cinematográfica' },
];

const PLATFORM_COLORS: Record<Exclude<PrimordialDemonId, 'nexus'>, string> = {
  gorath: '#b45309',
  ignar: '#ea580c',
  zephyros: '#38bdf8',
  thalass: '#0284c7',
  raikron: '#9333ea',
  sylvar: '#16a34a',
};

interface PhaseCaption {
  start: number;
  end: number;
  phaseLabel: string;
  subtitle?: string;
}

const FUSION_CAPTIONS: PhaseCaption[] = [
  {
    start: 0.4,
    end: 5.0,
    phaseLabel: 'CÂMARA SUBTERRÂNEA DA CONVERGÊNCIA',
    subtitle: 'Os Seis Demônios Primordiais atendem ao chamado ancestral.',
  },
  {
    start: 5.2,
    end: 10.0,
    phaseLabel: 'NÚCLEO DA SINGULARIDADE',
    subtitle: 'Um núcleo negro absoluto desperta no centro do selo ritual.',
  },
  {
    start: 10.2,
    end: 15.0,
    phaseLabel: 'CONEXÃO DOS SEIS ELEMENTOS',
    subtitle: 'Terra, Fogo, Ar, Água, Raio e Planta convergem em um único ponto.',
  },
  {
    start: 15.2,
    end: 20.0,
    phaseLabel: 'DISSOLUÇÃO PRIMORDIAL',
    subtitle: 'Seis existências se desfazem em energia pura rumo ao núcleo.',
  },
  {
    start: 20.2,
    end: 25.0,
    phaseLabel: 'ESTRUTURA DE 4,20 METROS',
    subtitle: 'A ossatura titânica de uma nova entidade começa a se condensar.',
  },
  {
    start: 25.2,
    end: 30.0,
    phaseLabel: 'FORJA ELEMENTAL',
    subtitle: 'Fibras vivas e veios dos seis elementos entrelaçam-se em carne.',
  },
  {
    start: 30.2,
    end: 35.0,
    phaseLabel: 'COROAÇÃO DOS SEIS CHIFRES',
    subtitle: 'Armadura mineral, seis chifres e braços assimétricos se solidificam.',
  },
  {
    start: 35.2,
    end: 39.8,
    phaseLabel: 'DESPERTAR ABSOLUTO',
    subtitle: 'As seis esferas elementais acendem. Os olhos de Nexus se abrem.',
  },
  {
    start: 40.0,
    end: 45.0,
    phaseLabel: 'NASCIMENTO DE NEXUS',
    subtitle: '"A natureza não possui misericórdia."',
  },
];

function createShadowDiscTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function createRitualSealTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 198, 0, Math.PI * 2);
  ctx.stroke();

  // Hexagram connecting all 6 elemental platforms
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
  ctx.lineWidth = 3.5;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * 2 + pass) * (Math.PI / 3);
      const x = Math.cos(a) * 195;
      const y = Math.sin(a) * 195;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 6 elemental spokes
  const colors = ['#d97706', '#ef4444', '#38bdf8', '#0284c7', '#a855f7', '#22c55e'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 230, Math.sin(a) * 230);
    ctx.stroke();

    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 198, Math.sin(a) * 198, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 4.20m Nexus anatomical skeleton silhouette (Stage 20-25s)
 */
function buildNexusSkeleton420(): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#e7e5e4',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.25,
    transparent: true,
    opacity: 0,
  });

  // Spine vertebrae
  for (let i = 0; i < 10; i++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 8), mat);
    v.position.set(0, 1.85 + i * 0.18, -0.08);
    group.add(v);
  }
  // Ribcage arches
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.46 - i * 0.03, 0.045, 6, 16, Math.PI * 1.45),
      mat,
    );
    rib.position.set(0, 3.25 - i * 0.21, 0.04);
    rib.rotation.x = Math.PI * 0.5;
    rib.rotation.z = -Math.PI * 0.22;
    group.add(rib);
  }
  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.34, 10), mat);
  pelvis.position.set(0, 1.72, 0);
  group.add(pelvis);

  // Skull
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), mat);
  skull.scale.set(0.88, 1.15, 0.96);
  skull.position.set(0, 3.85, 0.04);
  group.add(skull);

  // Legs (left & right femurs + tibias)
  for (const side of [-1, 1]) {
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.9, 8), mat);
    femur.position.set(side * 0.34, 1.24, 0);
    group.add(femur);
    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 8), mat);
    tibia.position.set(side * 0.36, 0.44, 0);
    group.add(tibia);
    // Arms
    const humerus = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.88, 8), mat);
    humerus.position.set(side * 0.82, 2.95, 0);
    humerus.rotation.z = side * 0.24;
    group.add(humerus);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.84, 8), mat);
    forearm.position.set(side * 0.98, 2.15, 0.12);
    forearm.rotation.z = side * 0.12;
    group.add(forearm);
  }

  return { group, mat };
}

/**
 * Builds the 4.20m glowing muscular weave shell (Stage 25-30s)
 */
function buildNexusMuscleShell420(): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#7c2d12',
    emissive: '#ef4444',
    emissiveIntensity: 0.9,
    roughness: 0.42,
    metalness: 0.2,
    transparent: true,
    opacity: 0,
    wireframe: false,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 1.12, 8, 14), mat);
  torso.scale.set(1.18, 1.0, 0.78);
  torso.position.set(0, 2.75, 0);
  group.add(torso);

  for (const side of [-1, 1]) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), mat);
    delt.position.set(side * 0.76, 3.35, 0);
    group.add(delt);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.25, 6, 10), mat);
    arm.position.set(side * 0.94, 2.52, 0.06);
    arm.rotation.z = side * 0.14;
    group.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.35, 6, 10), mat);
    leg.position.set(side * 0.36, 0.94, 0);
    group.add(leg);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), mat);
  head.scale.set(0.92, 1.15, 0.98);
  head.position.set(0, 3.88, 0.04);
  group.add(head);

  return { group, mat };
}

export const NexusFusionCinematicModal: React.FC<NexusFusionCinematicModalProps> = ({
  open,
  initialQuality = 'high',
  onClose,
  onFinished,
  onFightNexus,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [quality, setQuality] = useState<GraphicsQualityPreset>(initialQuality);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);

  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const elapsedRef = useRef(0);
  const finishedFiredRef = useRef(false);

  useEffect(() => {
    setQuality(initialQuality);
  }, [initialQuality]);

  useEffect(() => {
    if (!open) return;
    const container = mountRef.current;
    if (!container) return;

    elapsedRef.current = 0;
    setElapsed(0);
    finishedFiredRef.current = false;

    const budget = getElementalQualityBudget(quality);
    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    const maxDpr = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = createAtmosphericSkyTexture(
      budget.texSub,
      Math.max(128, Math.round(budget.texSub * 0.5)),
      [
        [0, '#05020a'],
        [0.45, '#1b0b2e'],
        [0.82, '#451a03'],
        [1, '#0c4a6e'],
      ],
      '#38bdf8',
      0.22,
      64,
    );
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#0c0618', 0.016);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 220);
    camera.position.set(0, 7.5, 24);

    // Lighting — underground ceremonial chamber + dynamic convergence core light
    const hemi = new THREE.HemisphereLight('#c084fc', '#1c1917', 0.95);
    const keyLight = new THREE.DirectionalLight('#fef08a', 1.85);
    keyLight.position.set(16, 32, 18);
    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.35);
    rimLight.position.set(-20, 14, -18);
    const coreLight = new THREE.PointLight('#f59e0b', 0.5, 48, 1.5);
    coreLight.position.set(0, 3.2, 0);
    scene.add(hemi, keyLight, rimLight, coreLight);

    const rockTex = createProceduralRockTextures(budget.texSub, {
      base: '#27232c',
      vein: '#f59e0b',
      strata: '#1a1622',
      crack: '#0c0a12',
    });
    const shadowTex = createShadowDiscTexture();
    const sealTex = createRitualSealTexture();

    // Underground cavern floor
    const floorMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.35,
      roughnessMap: rockTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.22,
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(34, 38, 2, 48), floorMat);
    floor.position.y = -1;
    scene.add(floor);

    // Ritual hexagram seal on the floor
    const sealMat = new THREE.MeshBasicMaterial({
      map: sealTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sealMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), sealMat);
    sealMesh.rotation.x = -Math.PI / 2;
    sealMesh.position.y = 0.04;
    scene.add(sealMesh);

    // Cavern perimeter obsidian monolith pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#181320',
      roughness: 0.65,
      metalness: 0.35,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const h = 16 + (i % 3) * 4;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, h, 7), pillarMat);
      pillar.position.set(Math.cos(a) * 24, h * 0.5 - 1, Math.sin(a) * 24);
      scene.add(pillar);
    }

    // 6 Elemental Ritual Platforms + 6 REAL 3D Demon Rigs + 6 Elemental Beams
    const platformRadius = 11.2;
    const demonRigs: ArticulatedCharacterRig[] = [];
    const demonStartPos: THREE.Vector3[] = [];
    const beams: THREE.Mesh[] = [];
    const platformGlowMats: THREE.MeshStandardMaterial[] = [];

    for (let i = 0; i < SIX_DEMON_IDS.length; i++) {
      const demonId = SIX_DEMON_IDS[i];
      const meta = PRIMORDIAL_DEMONS_META[demonId];
      const angle = (i / 6) * Math.PI * 2;
      const px = Math.cos(angle) * platformRadius;
      const pz = Math.sin(angle) * platformRadius;
      const col = PLATFORM_COLORS[demonId];

      // Platform plinth
      const platMat = new THREE.MeshStandardMaterial({
        color: '#1f1b26',
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        metalness: 0.4,
      });
      platformGlowMats.push(platMat);
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.75, 0.85, 16), platMat);
      plat.position.set(px, 0.42, pz);
      scene.add(plat);

      const ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.08, 8, 28), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 0.86, pz);
      scene.add(ring);

      // Real 3D Demon Rig
      const rig = buildPrimordialDemonRig(demonId, meta.primaryHex, shadowTex);
      rig.root.position.set(px, 14.0, pz);
      rig.root.lookAt(0, 1.8, 0);
      scene.add(rig.root);
      demonRigs.push(rig);
      demonStartPos.push(new THREE.Vector3(px, 0.85, pz));

      // Elemental energy beam connecting platform -> central core (0, 3.2, 0)
      const beamMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, platformRadius, 12, 1, true), beamMat);
      const startV = new THREE.Vector3(px, 2.5, pz);
      const endV = new THREE.Vector3(0, 3.2, 0);
      const midV = startV.clone().add(endV).multiplyScalar(0.5);
      beam.position.copy(midV);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        endV.clone().sub(startV).normalize(),
      );
      scene.add(beam);
      beams.push(beam);
    }

    // Central Black Gravity Singularity Core (Stage 5-25s)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 3.2, 0);
    const blackCoreMat = new THREE.MeshStandardMaterial({
      color: '#030108',
      emissive: '#3b0764',
      emissiveIntensity: 0.7,
      roughness: 0.1,
      metalness: 0.9,
    });
    const blackCore = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 20), blackCoreMat);
    const coreHaloMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    const coreHalo = new THREE.Mesh(new THREE.SphereGeometry(1.38, 20, 16), coreHaloMat);
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 36), shockRingMat);
    shockRing.rotation.x = -Math.PI / 2;
    coreGroup.add(blackCore, coreHalo, shockRing);
    coreGroup.scale.setScalar(0.001);
    scene.add(coreGroup);

    // Dissolution Swirling Particle Streams (Stage 15-26s)
    const particleCount = quality === 'low' ? 240 : quality === 'medium' ? 420 : quality === 'cinematic' ? 960 : 660;
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    const pMeta: Array<{ demonIdx: number; angle: number; speed: number; radiusOffset: number; heightOffset: number }> = [];
    const colorObjs = SIX_DEMON_IDS.map((id) => new THREE.Color(PLATFORM_COLORS[id]));
    for (let i = 0; i < particleCount; i++) {
      const demonIdx = i % 6;
      const baseAngle = (demonIdx / 6) * Math.PI * 2;
      pMeta.push({
        demonIdx,
        angle: baseAngle + (Math.random() - 0.5) * 0.45,
        speed: 0.7 + Math.random() * 1.15,
        radiusOffset: (Math.random() - 0.5) * 1.6,
        heightOffset: Math.random() * 3.4,
      });
      pPositions[i * 3] = Math.cos(baseAngle) * platformRadius;
      pPositions[i * 3 + 1] = 2.0;
      pPositions[i * 3 + 2] = Math.sin(baseAngle) * platformRadius;
      const c = colorObjs[demonIdx];
      pColors[i * 3] = c.r;
      pColors[i * 3 + 1] = c.g;
      pColors[i * 3 + 2] = c.b;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const particleMat = new THREE.PointsMaterial({
      size: quality === 'low' ? 0.24 : 0.32,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particleCloud = new THREE.Points(particleGeo, particleMat);
    scene.add(particleCloud);

    // Stage 20-25s: Nexus Skeleton (4.20m)
    const skeleton = buildNexusSkeleton420();
    skeleton.group.visible = false;
    scene.add(skeleton.group);

    // Stage 25-30s: Nexus Muscle Shell (4.20m)
    const muscles = buildNexusMuscleShell420();
    muscles.group.visible = false;
    scene.add(muscles.group);

    // Stage 30-45s: TRUE Sculpted 4.20m NEXUS Rig!
    const nexusRig = buildPrimordialDemonRig('nexus', PRIMORDIAL_DEMONS_META.nexus.primaryHex, shadowTex);
    nexusRig.root.position.set(0, 0, 0);
    nexusRig.root.rotation.set(0, 0, 0);
    nexusRig.root.visible = false;
    scene.add(nexusRig.root);

    // Triggered audio cue milestones
    const firedCues = new Set<string>();
    const triggerCue = (key: string, fn: () => void) => {
      if (firedCues.has(key)) return;
      firedCues.add(key);
      fn();
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(240, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!pausedRef.current && elapsedRef.current < TOTAL_DURATION) {
        elapsedRef.current = Math.min(TOTAL_DURATION, elapsedRef.current + rawDt);
      }

      const t = elapsedRef.current;
      uiSyncAccum += rawDt;
      if (uiSyncAccum >= 0.08 || t >= TOTAL_DURATION) {
        uiSyncAccum = 0;
        setElapsed(t);
      }

      if (t >= TOTAL_DURATION && !finishedFiredRef.current) {
        finishedFiredRef.current = true;
        onFinished?.();
      }

      // Rotate floor ritual seal continuously
      sealMesh.rotation.z = t * (t < 15 ? 0.14 : t < 30 ? 0.65 : 0.22);

      // ── STAGE 1 (0-5s): 6 Demons arrive on their platforms ──
      if (t >= 0.3) triggerCue('arrive_1', () => soundSynth.playPrimordialRoar('gorath', 0.9));
      if (t >= 2.4) triggerCue('arrive_2', () => soundSynth.playPrimordialRoar('ignar', 0.95));

      for (let i = 0; i < 6; i++) {
        const rig = demonRigs[i];
        const basePos = demonStartPos[i];
        const arrivalT = clamp01((t - i * 0.55) / 1.45);
        const dropY = THREE.MathUtils.lerp(13.5, basePos.y, 1 - Math.pow(1 - arrivalT, 3));

        if (t < 15.0) {
          rig.root.visible = arrivalT > 0.02;
          rig.root.position.set(basePos.x, dropY, basePos.z);
          rig.root.scale.setScalar(1.0);
          rig.root.lookAt(0, 1.8, 0);
          if (rig.primordialRig) {
            animatePrimordialDemonRig(rig.primordialRig, t > 10 ? 'cast' : 'idle', t, rawDt);
          }
        } else if (t < 20.4) {
          // Stage 4 (15-20s): Rise & dissolve toward the black core
          const dp = clamp01((t - 15.0) / 5.0);
          const swirlAngle = (i / 6) * Math.PI * 2 + dp * Math.PI * 2.4;
          const rad = THREE.MathUtils.lerp(platformRadius, 0.6, smoothstep(0, 1, dp));
          rig.root.visible = dp < 0.96;
          rig.root.position.set(
            Math.cos(swirlAngle) * rad,
            THREE.MathUtils.lerp(basePos.y, 3.3, dp) + Math.sin(dp * Math.PI) * 1.8,
            Math.sin(swirlAngle) * rad,
          );
          rig.root.scale.setScalar(Math.max(0.02, 1 - dp * 0.98));
          rig.root.rotation.y += rawDt * (3.5 + dp * 8);
          if (rig.primordialRig) {
            animatePrimordialDemonRig(rig.primordialRig, 'charge', t, rawDt);
          }
        } else {
          rig.root.visible = false;
        }
      }

      // ── STAGE 2 (5-10s): Central Black Gravity Core condenses ──
      if (t >= 5.2) triggerCue('core_born', () => soundSynth.playPrimordialElementSfx('nexus', 'convergence'));
      if (t >= 5.0 && t < 31.2) {
        const grow = smoothstep(5.0, 9.8, t);
        const shrinkOut = 1 - smoothstep(29.8, 31.2, t);
        const pulse = 1 + Math.sin(t * 7.5) * 0.12;
        const s = Math.max(0.001, (0.35 + grow * 2.1) * pulse * shrinkOut);
        coreGroup.visible = true;
        coreGroup.scale.setScalar(s);
        coreGroup.rotation.y = t * 1.8;
        coreGroup.rotation.x = t * 0.9;
        coreHaloMat.opacity = clamp01(grow * 0.72 * shrinkOut);

        const waveCycle = (t * 0.85) % 1;
        shockRing.scale.setScalar(1 + waveCycle * 6.5);
        shockRingMat.opacity = (1 - waveCycle) * 0.65 * grow * shrinkOut;
        coreLight.intensity = 1.5 + grow * 5.2 * shrinkOut;
      } else {
        coreGroup.visible = false;
        coreLight.intensity = t >= 31.2 ? 3.8 : 0.6;
      }

      // ── STAGE 3 (10-15s): 6 Elemental Beams fire into the core ──
      if (t >= 10.2) triggerCue('beams_fire', () => soundSynth.playPrimordialElementSfx('raikron', 'impact'));
      const beamAlpha =
        t < 10.0
          ? 0
          : t < 18.5
            ? smoothstep(10.0, 11.4, t) * (0.72 + Math.sin(t * 18) * 0.15)
            : (1 - smoothstep(18.5, 20.5, t)) * 0.75;
      for (let i = 0; i < beams.length; i++) {
        const bm = beams[i].material as THREE.MeshBasicMaterial;
        bm.opacity = clamp01(beamAlpha);
        beams[i].scale.set(1 + Math.sin(t * 14 + i) * 0.25, 1, 1 + Math.sin(t * 14 + i) * 0.25);
        platformGlowMats[i].emissiveIntensity = t >= 10 && t < 20 ? 1.8 : 0.45;
      }

      // ── STAGE 4 (15-26s): Swirling Elemental Particle Convergence ──
      if (t >= 15.2) triggerCue('dissolve_sfx', () => soundSynth.playPrimordialElementSfx('zephyros', 'cast'));
      if (t >= 14.5 && t < 31.5) {
        const pFadeIn = smoothstep(14.5, 16.2, t);
        const pFadeOut = 1 - smoothstep(29.5, 31.5, t);
        particleMat.opacity = clamp01(pFadeIn * pFadeOut * 0.92);
        const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const pull = smoothstep(15.0, 21.0, t);
        for (let i = 0; i < particleCount; i++) {
          const m = pMeta[i];
          const a = m.angle + t * m.speed * (0.8 + pull * 1.9);
          const r = THREE.MathUtils.lerp(platformRadius + m.radiusOffset, 0.9 + (i % 7) * 0.28, pull);
          const y = THREE.MathUtils.lerp(1.2 + m.heightOffset, 2.4 + Math.sin(t * 3 + i) * 1.9, pull);
          arr[i * 3] = Math.cos(a) * r;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = Math.sin(a) * r;
        }
        posAttr.needsUpdate = true;
      } else {
        particleMat.opacity = 0;
      }

      // ── STAGE 5 (20-25s): Nexus 4.20m Skeleton Condenses ──
      if (t >= 20.2) triggerCue('skeleton_cue', () => soundSynth.playPrimordialElementSfx('gorath', 'impact'));
      if (t >= 20.0 && t < 30.8) {
        skeleton.group.visible = true;
        const skIn = smoothstep(20.0, 24.4, t);
        const skOut = 1 - smoothstep(29.4, 30.8, t);
        skeleton.mat.opacity = clamp01(skIn * skOut * 0.94);
        skeleton.group.scale.setScalar(0.68 + skIn * 0.32);
        skeleton.group.position.y = (1 - skIn) * 0.8;
      } else {
        skeleton.group.visible = false;
      }

      // ── STAGE 6 (25-30s): Muscular Elemental Weave Forms ──
      if (t >= 25.2) triggerCue('muscle_cue', () => soundSynth.playPrimordialElementSfx('ignar', 'cast'));
      if (t >= 25.0 && t < 31.4) {
        muscles.group.visible = true;
        const mIn = smoothstep(25.0, 29.2, t);
        const mOut = 1 - smoothstep(30.2, 31.4, t);
        muscles.mat.opacity = clamp01(mIn * mOut * 0.88);
        muscles.mat.emissiveIntensity = 0.7 + Math.sin(t * 10) * 0.35;
      } else {
        muscles.group.visible = false;
      }

      // ── STAGE 7 (30-35s) & STAGE 8 (35-40s) & STAGE 9 (40-45s): NEXUS EMERGES! ──
      if (t >= 30.4) triggerCue('armor_burst', () => soundSynth.playPrimordialElementSfx('nexus', 'impact'));
      if (t >= 35.6) triggerCue('nexus_roar', () => soundSynth.playPrimordialRoar('nexus', 1.55));
      if (t >= 40.0) triggerCue('title_drop', () => soundSynth.playPrimordialElementSfx('nexus', 'convergence'));

      if (t >= 30.0) {
        nexusRig.root.visible = true;
        const appear = smoothstep(30.0, 32.8, t);
        nexusRig.root.scale.setScalar(0.82 + appear * 0.18);
        nexusRig.root.position.set(0, 0, 0);
        nexusRig.root.rotation.set(0, 0, 0);

        const prim = nexusRig.primordialRig;
        if (prim) {
          // Ignite each of the 6 orbiting elemental spheres progressively between 35s and 38.2s
          const sphereIgnite = smoothstep(35.0, 38.2, t);
          for (let sIdx = 0; sIdx < prim.nexusSpheres.length; sIdx++) {
            const threshold = sIdx / 6;
            const localLit = clamp01((sphereIgnite - threshold) * 4.2);
            prim.nexusSpheres[sIdx].scale.setScalar(Math.max(0.01, localLit));
          }
          // Eyes open bright at 36.2s
          const eyeGlow = smoothstep(36.0, 37.2, t);
          for (const em of prim.eyeMeshes) {
            const mat = em.material as THREE.MeshStandardMaterial;
            if (mat && 'emissiveIntensity' in mat) {
              mat.emissiveIntensity = 0.15 + eyeGlow * 2.8;
            }
          }
          animatePrimordialDemonRig(
            prim,
            t >= 35.5 && t < 39.2 ? 'titan_roar' : 'idle',
            t,
            rawDt,
          );
        }
      } else {
        nexusRig.root.visible = false;
      }

      // ── CINEMATIC CAMERA CHOREOGRAPHY (0s -> 45s) ──
      let shake = 0;
      if (t < 5.0) {
        // Sweeping establishing orbit of underground ritual arena as 6 demons land
        const a = -Math.PI * 0.4 + (t / 5.0) * 1.15;
        camPos.set(Math.cos(a) * 23, 8.8 - (t / 5.0) * 1.8, Math.sin(a) * 23);
        camLook.set(0, 2.2, 0);
        shake = t > 0.8 && t < 4.5 ? 0.16 : 0;
      } else if (t < 10.0) {
        // Push in toward the forming black gravity core
        const p = (t - 5.0) / 5.0;
        const a = 0.75 + p * 0.7;
        camPos.set(Math.cos(a) * THREE.MathUtils.lerp(22, 13.5, p), THREE.MathUtils.lerp(7.0, 4.4, p), Math.sin(a) * THREE.MathUtils.lerp(22, 13.5, p));
        camLook.set(0, 3.2, 0);
        shake = 0.14 * p;
      } else if (t < 15.0) {
        // High dramatic angle showcasing all 6 elemental beams locking into center
        const p = (t - 10.0) / 5.0;
        const a = 1.45 + p * 1.3;
        camPos.set(Math.cos(a) * 19.5, 11.5 - p * 2.5, Math.sin(a) * 19.5);
        camLook.set(0, 3.0, 0);
        shake = 0.24;
      } else if (t < 20.0) {
        // Dynamic tight vortex orbit as the 6 demons dissolve into swirling energy
        const p = (t - 15.0) / 5.0;
        const a = 2.75 + p * 2.2;
        camPos.set(Math.cos(a) * THREE.MathUtils.lerp(18, 11, p), 5.6 + Math.sin(p * Math.PI) * 2.5, Math.sin(a) * THREE.MathUtils.lerp(18, 11, p));
        camLook.set(0, 3.2, 0);
        shake = 0.34;
      } else if (t < 30.0) {
        // Close anatomical reveal of 4.20m skeleton -> elemental musculature
        const p = (t - 20.0) / 10.0;
        const a = -0.7 + p * 1.4;
        camPos.set(Math.sin(a) * 7.8, 2.2 + p * 1.4, Math.cos(a) * 7.8);
        camLook.set(0, 2.5, 0);
        shake = 0.18;
      } else if (t < 35.0) {
        // Armor & 6 horns solidify — heroic low-angle orbit
        const p = (t - 30.0) / 5.0;
        const a = 0.7 - p * 0.7;
        camPos.set(Math.sin(a) * THREE.MathUtils.lerp(8.2, 7.2, p), 2.4 + p * 0.9, Math.cos(a) * THREE.MathUtils.lerp(8.2, 7.2, p));
        camLook.set(0, 2.7, 0);
        shake = t < 31.4 ? 0.5 : 0.12;
      } else if (t < 40.0) {
        // 6 spheres ignite & eyes open — dramatic face zoom + roar shake
        const p = (t - 35.0) / 5.0;
        camPos.set(Math.sin(p * 0.4) * 1.2, THREE.MathUtils.lerp(3.5, 4.15, p), THREE.MathUtils.lerp(6.8, 5.1, p));
        camLook.set(0, THREE.MathUtils.lerp(3.2, 3.85, p), 0);
        shake = t >= 35.8 && t < 38.6 ? 0.38 : 0.08;
      } else {
        // 40-45s: Official slow FOOT-TO-FACE vertical camera tilt showcasing 4.20m scale!
        const p = smoothstep(40.0, 44.5, t);
        camPos.set(0, THREE.MathUtils.lerp(0.65, 3.95, p), THREE.MathUtils.lerp(6.4, 8.6, p));
        camLook.set(0, THREE.MathUtils.lerp(0.95, 3.35, p), 0);
        shake = 0.02;
      }

      camera.position.set(
        camPos.x + (Math.random() - 0.5) * shake,
        camPos.y + (Math.random() - 0.5) * shake,
        camPos.z,
      );
      camera.lookAt(camLook);
      camera.fov = t >= 30 && t < 32 ? 58 : t >= 40 ? 44 : 48;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m.dispose();
        }
      });
      skyTex.dispose();
      rockTex.map.dispose();
      rockTex.bumpMap.dispose();
      rockTex.roughnessMap.dispose();
      shadowTex.dispose();
      sealTex.dispose();
      renderer.dispose();
    };
  }, [open, quality, replayNonce, onFinished]);

  if (!open) return null;

  const activeCaption = FUSION_CAPTIONS.find((c) => elapsed >= c.start && elapsed <= c.end);
  const showTitleCard = elapsed >= 40.0;
  const flashAlpha =
    (elapsed >= 30.0 && elapsed < 31.2 ? 1 - (elapsed - 30.0) / 1.2 : 0) +
    (elapsed >= 35.6 && elapsed < 36.4 ? (1 - (elapsed - 35.6) / 0.8) * 0.45 : 0);
  const progressPct = Math.min(100, (elapsed / TOTAL_DURATION) * 100);

  return (
    <div className="fixed inset-0 z-[120] bg-black flex flex-col overflow-hidden select-none">
      {/* 3D WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Impact White-Gold Flash Overlay */}
      {flashAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 bg-amber-100"
          style={{ opacity: Math.min(0.92, flashAlpha) }}
        />
      )}

      {/* Cinematic Letterbox Bars */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-14 bg-gradient-to-b from-black/95 via-black/70 to-transparent" />
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-36 bg-gradient-to-t from-black/95 via-black/75 to-transparent" />

      {/* Top Controls Bar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold tracking-wider uppercase">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            Cinemática Especial · 45s
          </span>
          <span className="text-xs font-semibold text-zinc-200 tracking-wide">
            Nascimento de Nexus
          </span>
          <span className="text-xs font-mono text-amber-300/90">
            {elapsed.toFixed(1)}s / {TOTAL_DURATION.toFixed(0)}s
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-zinc-950/90 border border-zinc-700/80 rounded-lg p-1">
            {QUALITY_LABELS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setQuality(opt.value)}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  quality === opt.value
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-700 text-zinc-100 hover:bg-zinc-800 text-xs font-semibold"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Continuar' : 'Pausar'}
          </button>

          <button
            type="button"
            onClick={() => {
              setPaused(false);
              setReplayNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-700 text-zinc-100 hover:bg-zinc-800 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Repetir
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 text-white text-xs font-bold"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Pular
            <X className="w-3.5 h-3.5 ml-0.5" />
          </button>
        </div>
      </div>

      {/* Official Title Card (40s - 45s) */}
      {showTitleCard && (
        <div className="pointer-events-none relative z-20 flex-1 flex flex-col items-center justify-end pb-14 px-6 text-center animate-fade-in">
          <div className="max-w-2xl px-8 py-5 rounded-xl bg-black/80 border border-amber-400/60 shadow-[0_0_50px_rgba(245,158,11,0.35)]">
            <div className="text-xs font-bold tracking-[0.35em] text-red-400 uppercase mb-1">
              AMEAÇA DE CLASSE ABSOLUTA
            </div>
            <h1 className="text-4xl sm:text-6xl font-black tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-400 to-orange-600 drop-shadow-[0_4px_20px_rgba(245,158,11,0.55)]">
              NEXUS
            </h1>
            <div className="mt-1 text-sm sm:text-base font-extrabold tracking-[0.26em] text-amber-200 uppercase">
              O DEMÔNIO DA CONVERGÊNCIA
            </div>
            <p className="mt-3 text-base sm:text-lg italic font-semibold text-zinc-100">
              “A natureza não possui misericórdia.”
            </p>
          </div>
        </div>
      )}

      {/* Bottom Subtitle + Action Controls + Progress Bar */}
      <div className="relative z-20 mt-auto px-6 pb-5 flex flex-col items-center gap-3">
        {!showTitleCard && activeCaption && (
          <div className="max-w-2xl text-center px-5 py-2.5 rounded-lg bg-black/80 border border-amber-500/30">
            <div className="text-[10px] font-extrabold tracking-[0.28em] text-amber-400 uppercase">
              {activeCaption.phaseLabel}
            </div>
            {activeCaption.subtitle && (
              <p className="mt-0.5 text-sm sm:text-base font-medium text-zinc-100">
                {activeCaption.subtitle}
              </p>
            )}
          </div>
        )}

        {elapsed >= TOTAL_DURATION - 0.2 && (
          <div className="flex items-center gap-3">
            {onFightNexus && (
              <button
                type="button"
                onClick={onFightNexus}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-black font-black text-sm shadow-lg"
              >
                <Sparkles className="w-4 h-4" />
                Enfrentar Nexus (Chefe Absoluto)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-600 hover:bg-zinc-800 text-white font-bold text-sm"
            >
              Continuar
            </button>
          </div>
        )}

        <div className="w-full max-w-3xl h-1.5 rounded-full bg-zinc-800/90 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-purple-500 transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
