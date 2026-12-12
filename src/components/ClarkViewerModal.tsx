import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Camera,
  Dumbbell,
  Eye,
  Flame,
  Glasses,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { applyPS1Material } from '../engine/ps1Textures';
import { animateClarkRig, buildClarkKennyRig } from '../engine/clarkRig';
import {
  CLARK_CONFIG,
  CLARK_EXPRESSION_LABELS,
  CLARK_GLASSES_LABELS,
  CLARK_LIFT_MILESTONES,
  ClarkAbilityId,
  ClarkExpression,
  ClarkGlassesState,
  ClarkMood,
  createClarkRuntimeState,
  damageGlasses,
  formatMassKg,
  formatMassLongPt,
  getClarkAbilities,
  getClarkNextAbility,
  getLiftingCapacity,
} from '../engine/clarkSystem';
import type { AnimClip, ArticulatedCharacterRig } from '../engine/characterMesh';

interface ClarkViewerModalProps {
  clarkLevel: number;
  onClose: () => void;
}

type CameraPreset = 'full' | 'face' | 'side';

function buildMilestonePropMesh(milestoneIndex: number): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.45, metalness: 0.72, flatShading: true }),
  );
  const concrete = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.92, metalness: 0.06, flatShading: true }),
  );
  const steel = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.78, flatShading: true }),
  );

  if (milestoneIndex === 0) {
    // 500 kg Heavy Barbell
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 6), steel);
    bar.rotation.z = Math.PI / 2;
    const wL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 8), darkMetal);
    wL.rotation.z = Math.PI / 2;
    wL.position.x = -0.62;
    const wR = wL.clone();
    wR.position.x = 0.62;
    g.add(bar, wL, wR);
  } else if (milestoneIndex === 1) {
    // 1 Ton Giant Boulder
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), concrete);
    rock.scale.set(1.25, 0.9, 1.05);
    g.add(rock);
  } else if (milestoneIndex === 2) {
    // 2 Tons Steel I-Beam
    const web = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.32, 0.12), steel);
    const topF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.36), steel);
    topF.position.y = 0.16;
    const botF = topF.clone();
    botF.position.y = -0.16;
    g.add(web, topF, botF);
  } else if (milestoneIndex === 3) {
    // 5 Tons Concrete Slab with Rebar
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.56, 0.85), concrete);
    g.add(slab);
    for (let i = -2; i <= 2; i++) {
      const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 4), darkMetal);
      rebar.position.set(i * 0.32, 0.38, 0);
      g.add(rebar);
    }
  } else if (milestoneIndex === 4) {
    // 15 Tons City Bus (miniaturized low-poly showcase scale)
    const busWhite = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6, flatShading: true }),
    );
    const busRed = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.6, flatShading: true }),
    );
    const glass = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.72), busWhite);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.17, 0.14, 0.74), busRed);
    stripe.position.y = -0.08;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 0.74), glass);
    win.position.y = 0.12;
    g.add(body, stripe, win);
    [-0.65, 0.65].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.76, 8), darkMetal);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, -0.34, 0);
      g.add(wheel);
    });
  } else if (milestoneIndex === 5) {
    // 50 Tons Armored Tank
    const olive = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#85754e', roughness: 0.78, flatShading: true }),
    );
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.42, 0.96), olive);
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 1.06), darkMetal);
    tracks.position.y = -0.22;
    const turret = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.68), olive);
    turret.position.set(-0.08, 0.34, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.32, 6), olive);
    barrel.rotation.z = -Math.PI / 2 + 0.14;
    barrel.position.set(0.82, 0.42, 0);
    g.add(hull, tracks, turret, barrel);
  } else if (milestoneIndex === 6) {
    // 200 Tons Red Nexus Cargo Container
    const contMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.72, metalness: 0.35, flatShading: true }),
    );
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.75 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.92), contMat);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.95), goldMat);
    g.add(box, emblem);
  } else if (milestoneIndex === 7) {
    // 500 Tons Concrete Viaduct Section
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.34, 0.95), concrete);
    deck.position.y = 0.28;
    const pilL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.62), concrete);
    pilL.position.set(-0.68, -0.18, 0);
    const pilR = pilL.clone();
    pilR.position.x = 0.68;
    g.add(deck, pilL, pilR);
  } else {
    // 1,000 Tons Giant Yellow Excavator (Lv. 100!)
    const catYellow = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.48, metalness: 0.28, flatShading: true }),
    );
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 1.04), darkMetal);
    tracks.position.y = -0.26;
    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.56, 0.88), catYellow);
    cabBody.position.set(-0.18, 0.16, 0);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.22), catYellow);
    boom.position.set(0.68, 0.54, 0);
    boom.rotation.z = 0.52;
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.2), catYellow);
    stick.position.set(1.18, 0.36, 0);
    stick.rotation.z = -1.15;
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.44), darkMetal);
    bucket.position.set(1.25, -0.08, 0);
    g.add(tracks, cabBody, boom, stick, bucket);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export const ClarkViewerModal: React.FC<ClarkViewerModalProps> = ({ clarkLevel, onClose }) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const [level, setLevel] = useState<number>(Math.max(1, Math.min(100, clarkLevel || 1)));
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [mood, setMood] = useState<ClarkMood>('relaxed');
  const [glassesState, setGlassesState] = useState<ClarkGlassesState>('intact');
  const [glassesAttached, setGlassesAttached] = useState<boolean>(true);
  const [glassesIntegrity, setGlassesIntegrity] = useState<number>(100);
  const [expression, setExpression] = useState<ClarkExpression>('charming_smile');
  const [selectedMilestoneIdx, setSelectedMilestoneIdx] = useState<number>(0);
  const [holdingProp, setHoldingProp] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Arraste em 360° para inspecionar o modelo 3D de Clark Kenny (1,90 m · 98 kg).',
  );

  // Shared mutable state read by Three.js animation loop
  const simRef = useRef({
    runtime: createClarkRuntimeState(),
    clip: 'idle' as AnimClip,
    clipTime: 0,
    airHeight: 0,
    airVelY: 0,
    cameraPreset: 'full' as CameraPreset,
    cameraDirty: false,
    cameraShake: 0,
    shockwaveTimer: 0,
    shockwaveScale: 1,
    craterTimer: 0,
    propAction: 'none' as 'none' | 'held' | 'thrown' | 'broken',
    propMilestoneIdx: 0,
    propPos: new THREE.Vector3(0, 2.32, 0),
    propVel: new THREE.Vector3(),
    propRebuildFlag: false,
  });

  // Keep simRef synced with UI state
  useEffect(() => {
    simRef.current.runtime.mood = mood;
    simRef.current.runtime.glassesState = glassesState;
    simRef.current.runtime.glassesAttached = glassesAttached;
    simRef.current.runtime.glassesIntegrity = glassesIntegrity;
    simRef.current.runtime.expression = expression;
  }, [mood, glassesState, glassesAttached, glassesIntegrity, expression]);

  useEffect(() => {
    simRef.current.cameraPreset = cameraPreset;
    simRef.current.cameraDirty = true;
  }, [cameraPreset]);

  const capacityKg = useMemo(() => getLiftingCapacity(level), [level]);
  const unlockedAbilities = useMemo(() => getClarkAbilities(level), [level]);
  const nextAbility = useMemo(() => getClarkNextAbility(level), [level]);
  const selectedMilestone = CLARK_LIFT_MILESTONES[selectedMilestoneIdx] || CLARK_LIFT_MILESTONES[0];
  const canLiftSelected = level >= 5 ? selectedMilestone.massKg <= capacityKg : selectedMilestone.massKg <= capacityKg;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#110d14');
    scene.fog = new THREE.FogExp2('#110d14', 0.042);

    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 60);
    camera.position.set(0.35, 1.65, 4.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.05, 0);
    controls.minDistance = 0.72;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Dramatic Academia Nexus Crimson/Gold Stadium Studio Lighting
    const hemi = new THREE.HemisphereLight('#fff4e6', '#2a1826', 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.0);
    keyLight.position.set(3.5, 6.2, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#ef4444', 1.1);
    rimLight.position.set(-4.0, 3.2, -3.5);
    scene.add(rimLight);
    const goldAccent = new THREE.PointLight('#f59e0b', 1.4, 12);
    goldAccent.position.set(2.4, 2.2, -2.2);
    scene.add(goldAccent);

    // Arena Pedestal Floor
    const floorGroup = new THREE.Group();
    const baseMat = applyPS1Material(
      new THREE.MeshStandardMaterial({ color: '#1f1c24', roughness: 0.88, metalness: 0.15, flatShading: true }),
    );
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#C51B2D',
      roughness: 0.55,
      metalness: 0.35,
      flatShading: true,
    });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.65, 0.24, 24), baseMat);
    pedestal.position.y = -0.12;
    pedestal.receiveShadow = true;
    const crimsonRing = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.075, 6, 32), ringMat);
    crimsonRing.rotation.x = Math.PI / 2;
    crimsonRing.position.y = 0.01;
    floorGroup.add(pedestal, crimsonRing);
    scene.add(floorGroup);

    // Shockwave & Crater Physical VFX Meshes (pure grey/white dust & stone — zero magic!)
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#e7e5e4',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.95, 24), shockMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = 0.04;
    shockRing.visible = false;
    scene.add(shockRing);

    const craterGroup = new THREE.Group();
    craterGroup.visible = false;
    const craterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.95, 0.05, 16),
      new THREE.MeshBasicMaterial({ color: '#1c1917', transparent: true, opacity: 0.86 }),
    );
    craterDisc.position.y = 0.025;
    craterGroup.add(craterDisc);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const crack = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.03, 1.35),
        new THREE.MeshBasicMaterial({ color: '#0c0a09' }),
      );
      crack.position.set(Math.cos(ang) * 1.15, 0.03, Math.sin(ang) * 1.15);
      crack.rotation.y = -ang + Math.PI / 2;
      craterGroup.add(crack);
    }
    scene.add(craterGroup);

    // Build Clark Kenny 1.90m PS1 Low-Poly Rig
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const rig: ArticulatedCharacterRig = buildClarkKennyRig('#C51B2D', shadowTex);
    scene.add(rig.root);

    // Dynamic Lifted Demo Prop container
    let demoPropGroup: THREE.Group | null = null;
    const rebuildDemoProp = (idx: number) => {
      if (demoPropGroup) {
        scene.remove(demoPropGroup);
        demoPropGroup.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
            else o.material.dispose();
          }
        });
      }
      demoPropGroup = buildMilestonePropMesh(idx);
      demoPropGroup.visible = false;
      scene.add(demoPropGroup);
    };
    rebuildDemoProp(0);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const s = simRef.current;
      const rt = s.runtime;
      s.clipTime += dt;

      // Apply camera presets smoothly
      if (s.cameraDirty) {
        s.cameraDirty = false;
        if (s.cameraPreset === 'face') {
          camera.position.set(0.18, 1.72, 1.24);
          controls.target.set(0, 1.66, 0);
        } else if (s.cameraPreset === 'side') {
          camera.position.set(3.45, 1.35, 0.65);
          controls.target.set(0, 1.02, 0);
        } else {
          camera.position.set(0.35, 1.65, 4.15);
          controls.target.set(0, 1.05, 0);
        }
      }

      if (rt.adjustGlassesTimer > 0) rt.adjustGlassesTimer = Math.max(0, rt.adjustGlassesTimer - dt);

      // Jump / Slam gravity physics in test studio
      if (s.airHeight > 0 || s.airVelY !== 0) {
        s.airVelY -= 22 * dt;
        s.airHeight += s.airVelY * dt;
        if (s.airHeight <= 0) {
          s.airHeight = 0;
          if (s.airVelY < -8) {
            s.shockwaveTimer = 0.72;
            s.craterTimer = 3.2;
            s.cameraShake = 0.45;
          }
          s.airVelY = 0;
        }
      }

      // Active super move choreography timer
      if (rt.activeSuperMove) {
        rt.superMoveTimer += dt;
        if (rt.activeSuperMove === 'meteorUppercut') {
          if (rt.meteorPhase === 0 && rt.superMoveTimer >= 0.22) {
            rt.meteorPhase = 1;
            s.airVelY = 9.5;
          } else if (rt.meteorPhase === 1 && rt.superMoveTimer >= 0.52) {
            rt.meteorPhase = 2;
            s.airVelY = -18.0;
          } else if (rt.superMoveTimer >= 1.15) {
            rt.activeSuperMove = null;
            rt.meteorPhase = 0;
            s.clip = 'idle';
          }
        } else if (rt.activeSuperMove === 'absoluteImpact') {
          if (rt.absolutePhase === 0 && rt.superMoveTimer >= 0.4) {
            rt.absolutePhase = 1;
            s.airVelY = 12.8;
            s.shockwaveTimer = 0.5;
          } else if (rt.absolutePhase === 1 && rt.superMoveTimer >= 0.85) {
            rt.absolutePhase = 2;
            s.airVelY = -24.0;
          } else if (rt.superMoveTimer >= 1.65) {
            rt.activeSuperMove = null;
            rt.absolutePhase = 0;
            s.clip = 'idle';
          }
        } else if (rt.superMoveTimer >= 0.85) {
          rt.activeSuperMove = null;
          s.clip = 'idle';
        }
      } else if (s.clip !== 'idle' && s.clip !== 'victory' && s.clipTime > 0.78) {
        s.clip = 'idle';
      }

      // World-space dropped 3D sunglasses physics
      if (rt.droppedGlassesActive) {
        rt.droppedGlassesVel.y -= 14.5 * dt;
        rt.droppedGlassesPos.addScaledVector(rt.droppedGlassesVel, dt);
        if (rt.droppedGlassesPos.y <= 0.045) {
          rt.droppedGlassesPos.y = 0.045;
          if (Math.abs(rt.droppedGlassesVel.y) > 0.8) rt.droppedGlassesVel.y *= -0.35;
          else rt.droppedGlassesVel.y = 0;
          rt.droppedGlassesVel.x *= Math.max(0, 1 - 6.0 * dt);
          rt.droppedGlassesVel.z *= Math.max(0, 1 - 6.0 * dt);
          rt.droppedGlassesRotVel.multiplyScalar(Math.max(0, 1 - 7.0 * dt));
          rt.droppedGlassesRot.x = THREE.MathUtils.damp(rt.droppedGlassesRot.x, Math.PI * 0.48, 8, dt);
        }
        rt.droppedGlassesRot.x += rt.droppedGlassesRotVel.x * dt;
        rt.droppedGlassesRot.y += rt.droppedGlassesRotVel.y * dt;
        rt.droppedGlassesRot.z += rt.droppedGlassesRotVel.z * dt;
      }

      // Demo weighted prop animation (held overhead, thrown with gravity, or shattered)
      if (s.propRebuildFlag) {
        s.propRebuildFlag = false;
        rebuildDemoProp(s.propMilestoneIdx);
      }
      if (demoPropGroup) {
        if (s.propAction === 'held') {
          demoPropGroup.visible = true;
          demoPropGroup.position.set(0, s.airHeight + 2.38 + Math.sin(elapsed * 3.2) * 0.03, 0.05);
          demoPropGroup.rotation.set(0, Math.sin(elapsed * 0.9) * 0.14, 0);
        } else if (s.propAction === 'thrown') {
          demoPropGroup.visible = true;
          s.propVel.y -= 15.0 * dt;
          s.propPos.addScaledVector(s.propVel, dt);
          demoPropGroup.position.copy(s.propPos);
          demoPropGroup.rotation.x += dt * 4.5;
          demoPropGroup.rotation.z += dt * 2.8;
          if (s.propPos.y <= 0.35) {
            s.propPos.y = 0.35;
            s.propVel.set(0, 0, 0);
            s.shockwaveTimer = 0.55;
            s.cameraShake = 0.28;
            s.propAction = 'none';
            demoPropGroup.visible = false;
          }
        } else {
          demoPropGroup.visible = false;
        }
      }

      // Animate Clark Kenny Rig
      if (rig.clarkRig) {
        animateClarkRig(
          rig,
          rig.clarkRig,
          {
            mood: rt.mood,
            glassesState: rt.glassesState,
            glassesAttached: rt.glassesAttached,
            expression: rt.expression,
            adjustGlassesTimer: rt.adjustGlassesTimer,
            holdingObject: s.propAction === 'held',
            holdingTwoHands: true,
            droppedGlassesActive: rt.droppedGlassesActive,
            droppedGlassesPos: rt.droppedGlassesPos,
            droppedGlassesRot: rt.droppedGlassesRot,
            triggerShatter: rt.shatterTriggered,
            activeSuperMove: rt.activeSuperMove,
            superMoveTimer: rt.superMoveTimer,
          },
          s.clip,
          s.clipTime,
          elapsed,
          dt,
          s.airHeight,
        );
        if (rt.shatterTriggered) rt.shatterTriggered = false;
      }

      // Shockwave & Crater VFX update
      if (s.shockwaveTimer > 0) {
        s.shockwaveTimer = Math.max(0, s.shockwaveTimer - dt);
        const prog = 1 - s.shockwaveTimer / 0.72;
        shockRing.visible = true;
        const sc = 0.6 + prog * 4.2;
        shockRing.scale.set(sc, sc, 1);
        shockMat.opacity = (1 - prog) * 0.72;
      } else {
        shockRing.visible = false;
      }

      if (s.craterTimer > 0) {
        s.craterTimer = Math.max(0, s.craterTimer - dt);
        craterGroup.visible = true;
      } else {
        craterGroup.visible = false;
      }

      controls.update();
      if (s.cameraShake > 0.01) {
        camera.position.x += (Math.random() - 0.5) * s.cameraShake * 0.4;
        camera.position.y += (Math.random() - 0.5) * s.cameraShake * 0.4;
        s.cameraShake = Math.max(0, s.cameraShake - dt * 1.8);
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      rig.dispose();
      shadowTex.dispose();
      if (demoPropGroup) {
        demoPropGroup.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
            else o.material.dispose();
          }
        });
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const restoreGlasses = () => {
    const rt = simRef.current.runtime;
    rt.glassesState = 'intact';
    rt.glassesIntegrity = 100;
    rt.glassesAttached = true;
    rt.droppedGlassesActive = false;
    rt.shatterTriggered = false;
    rt.adjustGlassesTimer = 0.68;
    setGlassesState('intact');
    setGlassesIntegrity(100);
    setGlassesAttached(true);
    setMood('relaxed');
    setExpression('charming_smile');
    setStatusMessage('Óculos restaurados! Clark ajusta a armação com um sorriso confiante.');
  };

  const toggleGlassesEquipped = () => {
    if (glassesAttached) {
      simRef.current.runtime.glassesAttached = false;
      simRef.current.runtime.droppedGlassesActive = false;
      setGlassesAttached(false);
      setStatusMessage('Óculos removidos — inspecione os olhos verdes e expressões faciais em detalhes.');
    } else {
      restoreGlasses();
    }
  };

  const simulateHeadHit = (kind: 'misaligned' | 'cracked' | 'dropped' | 'destroyed') => {
    const rt = simRef.current.runtime;
    if (!rt.glassesAttached) {
      rt.glassesAttached = true;
      rt.glassesIntegrity = 100;
      rt.glassesState = 'intact';
    }
    const impact = kind === 'misaligned' ? 22 : kind === 'cracked' ? 50 : kind === 'dropped' ? 55 : 100;
    if (kind === 'cracked') {
      // Drop integrity to 48 without triggering instant drop (>=45 impact drops immediately)
      rt.glassesIntegrity = 72;
      damageGlasses(rt, { bodyPart: 'head', impact: 28 });
    } else {
      damageGlasses(rt, { bodyPart: 'head', impact });
    }

    simRef.current.clip = 'hit';
    simRef.current.clipTime = 0;
    simRef.current.cameraShake = kind === 'destroyed' ? 0.36 : 0.18;

    if (rt.glassesState === 'dropped') {
      rt.droppedGlassesActive = true;
      rt.droppedGlassesPos.set(0, 1.72, 0.16);
      rt.droppedGlassesVel.set(1.45, 2.8, 1.85);
      rt.droppedGlassesRot.set(0.2, 0.4, 0.3);
      rt.droppedGlassesRotVel.set(9.5, 6.2, 8.8);
      setMood('serious');
      setExpression('serious');
      setStatusMessage('Óculos DERRUBADOS com física 3D! O sorriso sumiu e Clark mudou para postura SÉRIA (sem bônus mágico de força).');
    } else if (rt.glassesState === 'destroyed') {
      rt.droppedGlassesActive = false;
      rt.shatterTriggered = true;
      setMood('serious');
      setExpression('angry');
      setStatusMessage('Óculos ESTILHAÇADOS em fragmentos 3D! Clark assumiu postura SÉRIA e foco total em combate.');
    } else if (rt.glassesState === 'cracked') {
      setExpression('annoyed');
      setStatusMessage('Golpe médio na cabeça: lentes dos óculos RACHADAS e armação levemente torta.');
    } else {
      setExpression('surprise');
      setStatusMessage('Golpe leve: óculos DESALINHADOS no rosto (Clark pode reajustá-los quando seguro).');
    }

    setGlassesState(rt.glassesState);
    setGlassesAttached(rt.glassesAttached);
    setGlassesIntegrity(rt.glassesIntegrity);
  };

  const handleSelectMilestone = (idx: number) => {
    setSelectedMilestoneIdx(idx);
    simRef.current.propMilestoneIdx = idx;
    simRef.current.propRebuildFlag = true;
    const item = CLARK_LIFT_MILESTONES[idx];
    if (holdingProp) {
      if (item.massKg > capacityKg) {
        setHoldingProp(false);
        simRef.current.propAction = 'none';
        setStatusMessage(`Nível ${level} (${formatMassLongPt(capacityKg)}) não consegue erguer ${item.label} (${formatMassLongPt(item.massKg)})!`);
      } else {
        setStatusMessage(`Trocou objeto erguido para ${item.label} (${formatMassLongPt(item.massKg)}).`);
      }
    }
  };

  const handleLiftProp = () => {
    const item = selectedMilestone;
    if (item.massKg > capacityKg) {
      setStatusMessage(
        `Pesado demais! ${item.label} pesa ${formatMassLongPt(item.massKg)}, mas no Nv.${level} Clark levanta até ${formatMassLongPt(capacityKg)}.`,
      );
      setExpression('annoyed');
      return;
    }
    simRef.current.propMilestoneIdx = selectedMilestoneIdx;
    simRef.current.propRebuildFlag = true;
    simRef.current.propAction = 'held';
    setHoldingProp(true);
    setExpression('focused');
    setStatusMessage(`Clark ergueu ${item.label} (${formatMassLongPt(item.massKg)}) acima da cabeça!`);
  };

  const handleThrowProp = () => {
    if (!holdingProp) {
      setStatusMessage('Primeiro erga um objeto compatível com seu nível para arremessá-lo.');
      return;
    }
    simRef.current.propAction = 'thrown';
    simRef.current.propPos.set(0, 2.35, 0.25);
    simRef.current.propVel.set(0, 2.8, 12.5);
    simRef.current.clip = 'heavy';
    simRef.current.clipTime = 0;
    setHoldingProp(false);
    setExpression('confident');
    setStatusMessage(`Arremessou ${selectedMilestone.label} (${formatMassKg(selectedMilestone.massKg)}) com força física pura!`);
  };

  const handleBreakProp = () => {
    simRef.current.propAction = 'none';
    simRef.current.clip = 'heavy';
    simRef.current.clipTime = 0;
    simRef.current.shockwaveTimer = 0.62;
    simRef.current.cameraShake = 0.35;
    setHoldingProp(false);
    setExpression('smirk');
    setStatusMessage(`Destruiu ${selectedMilestone.label} em fragmentos físicos!`);
  };

  const triggerAbilityTest = (abilityId: ClarkAbilityId, name: string, reqLevel: number) => {
    if (level < reqLevel) {
      setStatusMessage(`${name} desbloqueia no Nível ${reqLevel}. Ajuste o slider de nível acima para testar!`);
      return;
    }
    const s = simRef.current;
    const rt = s.runtime;
    rt.activeSuperMove = abilityId;
    rt.superMoveTimer = 0;
    rt.meteorPhase = 0;
    rt.absolutePhase = 0;

    if (abilityId === 'colossalPunch') {
      s.clip = 'heavy';
      s.clipTime = 0;
      s.shockwaveTimer = 0.58;
      s.cameraShake = 0.34;
      setExpression(mood === 'serious' ? 'angry' : 'confident');
      setStatusMessage('Punho Colossal: soco frontal devastador de impacto físico puro!');
    } else if (abilityId === 'environmentArsenal') {
      handleLiftProp();
    } else if (abilityId === 'seismicRupture') {
      s.clip = 'heavy';
      s.clipTime = 0;
      s.shockwaveTimer = 0.72;
      s.craterTimer = 2.8;
      s.cameraShake = 0.48;
      setExpression('focused');
      setStatusMessage('Ruptura Sísmica: soco no solo gerando onda sísmica circular e rachaduras!');
    } else if (abilityId === 'meteorUppercut') {
      s.clip = 'heavy';
      s.clipTime = 0;
      setExpression('focused');
      setStatusMessage('Ascensão Meteórica: uppercut ascendente + supersalto gravitacional + esmagamento!');
    } else if (abilityId === 'supersonicImpact') {
      s.clip = 'cast';
      s.clipTime = 0;
      s.shockwaveTimer = 0.68;
      s.cameraShake = 0.36;
      setExpression('confident');
      setStatusMessage('Impacto Supersônico: palma supersônica de pressão atmosférica pura!');
    } else if (abilityId === 'absoluteImpact') {
      s.clip = 'charge';
      s.clipTime = 0;
      setMood('serious');
      setExpression('focused');
      setStatusMessage('Impacto Absoluto (Nv.80): agachamento sério, supersalto colossal e cratera devastadora!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-4">
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden border-2 border-[#C51B2D] bg-[#0e0c13] text-slate-100 shadow-2xl">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#790D19] bg-gradient-to-r from-[#240a10] via-[#17111a] to-[#1a1314] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center border border-amber-400/80 bg-[#C51B2D] font-display text-sm font-black text-white">
              CK
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold tracking-wider text-white uppercase sm:text-base">
                Clark Kenny — Estúdio 3D &amp; Laboratório de Superforça
              </h2>
              <p className="text-[11px] text-amber-200/90">
                1,90 m · 98 kg · Capacidade Atual (Nv.{level}):{' '}
                <span className="font-mono-num font-bold text-amber-300">{formatMassLongPt(capacityKg)}</span> ·
                Física Pura (sem voo/magia)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex items-center gap-1 border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-red-400 hover:text-white"
          >
            <X className="h-4 w-4" />
            Fechar
          </button>
        </div>

        {/* Main Split Layout */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left 3D Viewport */}
          <div className="relative flex min-h-[300px] flex-col border-b border-slate-800 bg-[#110d14] lg:col-span-7 lg:border-r lg:border-b-0">
            <div ref={mountRef} className="h-full min-h-[300px] w-full cursor-grab active:cursor-grabbing" />

            {/* Camera Controls Overlay */}
            <div className="pointer-events-auto absolute top-3 left-3 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'full', label: 'Corpo Inteiro' },
                  { id: 'face', label: 'Zoom no Rosto' },
                  { id: 'side', label: 'Perfil' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setCameraPreset(preset.id)}
                  className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    cameraPreset === preset.id
                      ? 'border-amber-400 bg-[#C51B2D] text-white'
                      : 'border-slate-700 bg-[#14111a]/90 text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <Camera className="h-3 w-3" />
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Live Badges Top Right */}
            <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1 text-[11px]">
              <span
                className={`border px-2 py-0.5 font-bold uppercase ${
                  mood === 'serious'
                    ? 'border-red-400 bg-red-950/90 text-red-200'
                    : 'border-amber-400 bg-amber-950/85 text-amber-200'
                }`}
              >
                Postura: {mood === 'serious' ? 'Séria (Foco Total)' : 'Descontraída'}
              </span>
              <span className="border border-slate-600 bg-[#14111a]/90 px-2 py-0.5 text-slate-200">
                Óculos: <strong className="text-amber-300">{CLARK_GLASSES_LABELS[glassesState]}</strong> ({glassesIntegrity}%)
              </span>
            </div>

            {/* Status Toast Bottom */}
            <div className="border-t border-slate-800 bg-[#141019] px-3 py-2 text-xs text-amber-100">
              {statusMessage}
            </div>
          </div>

          {/* Right Controls Scroll Panel */}
          <div className="flex flex-col gap-3 overflow-y-auto bg-[#120f17] p-3.5 lg:col-span-5">
            {/* 1. Level & Lifting Capacity Progression */}
            <div className="border border-[#790D19] bg-[#1a1116] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
                  <Dumbbell className="h-3.5 w-3.5" />
                  Progressão da Superforça (Nv. {level})
                </span>
                <span className="font-mono-num text-xs font-extrabold text-white">
                  {formatMassLongPt(capacityKg)}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
                className="mt-2 w-full accent-[#C51B2D]"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {CLARK_CONFIG.liftingProgression.map(([lv, kg]) => (
                  <button
                    key={lv}
                    onClick={() => setLevel(lv)}
                    className={`border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                      level === lv
                        ? 'border-amber-400 bg-[#C51B2D] text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/60'
                    }`}
                  >
                    Nv.{lv} ({formatMassKg(kg)})
                  </button>
                ))}
              </div>
              {nextAbility && (
                <p className="mt-1.5 text-[10px] text-slate-400">
                  Próxima habilidade: <strong className="text-amber-300">{nextAbility.name}</strong> (Nv.{nextAbility.level})
                </p>
              )}
            </div>

            {/* 2. Independent 3D Sunglasses Physics & Mood */}
            <div className="border border-slate-700 bg-[#171420] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-100 uppercase">
                  <Glasses className="h-3.5 w-3.5 text-amber-400" />
                  Óculos 3D &amp; Comportamento
                </span>
                <button
                  onClick={restoreGlasses}
                  className="flex items-center gap-1 border border-emerald-600/70 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-900/70"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restaurar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  onClick={toggleGlassesEquipped}
                  className="border border-slate-600 bg-slate-900 px-2 py-1 font-semibold text-slate-200 hover:border-amber-400"
                >
                  {glassesAttached ? 'Tirar Óculos' : 'Colocar Óculos'}
                </button>
                <button
                  onClick={() => {
                    const nextMood: ClarkMood = mood === 'relaxed' ? 'serious' : 'relaxed';
                    setMood(nextMood);
                    setExpression(nextMood === 'serious' ? 'serious' : 'charming_smile');
                    setStatusMessage(
                      nextMood === 'serious'
                        ? 'Postura Séria ativada: sem provocações, foco tático total (força física idêntica).'
                        : 'Postura Descontraída ativada: sorriso carismático e estilo confiante!',
                    );
                  }}
                  className={`border px-2 py-1 font-bold ${
                    mood === 'serious'
                      ? 'border-red-400 bg-red-950/75 text-red-200'
                      : 'border-amber-500/70 bg-amber-950/45 text-amber-200'
                  }`}
                >
                  Alternar: {mood === 'serious' ? 'Ficar Descontraído' : 'Ficar Sério'}
                </button>
                <button
                  onClick={() => simulateHeadHit('misaligned')}
                  className="border border-amber-700/70 bg-amber-950/40 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-900/50"
                >
                  Golpe Leve (Desalinhar)
                </button>
                <button
                  onClick={() => simulateHeadHit('cracked')}
                  className="border border-orange-700/70 bg-orange-950/40 px-2 py-1 font-semibold text-orange-200 hover:bg-orange-900/50"
                >
                  Golpe Médio (Rachar)
                </button>
                <button
                  onClick={() => simulateHeadHit('dropped')}
                  className="flex items-center justify-center gap-1 border border-red-600/80 bg-red-950/55 px-2 py-1 font-bold text-red-200 hover:bg-red-900/60"
                >
                  <ShieldAlert className="h-3 w-3" />
                  Derrubar (Física 3D)
                </button>
                <button
                  onClick={() => simulateHeadHit('destroyed')}
                  className="flex items-center justify-center gap-1 border border-red-500 bg-[#991b1b] px-2 py-1 font-bold text-white hover:bg-[#C51B2D]"
                >
                  <Flame className="h-3 w-3" />
                  Estilhaçar (Fragmentos)
                </button>
              </div>
            </div>

            {/* 3. Weighted Objects Lifting / Throwing / Breaking Lab */}
            <div className="border border-slate-700 bg-[#171420] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-100 uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Teste de Objetos (500 kg → 1.000 t)
                </span>
                <span className={`text-[10px] font-bold ${canLiftSelected ? 'text-emerald-300' : 'text-red-400'}`}>
                  {canLiftSelected ? 'Compatível' : 'Pesado demais'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {CLARK_LIFT_MILESTONES.map((item, idx) => {
                  const ok = item.massKg <= capacityKg;
                  return (
                    <button
                      key={item.level}
                      onClick={() => handleSelectMilestone(idx)}
                      className={`border px-1.5 py-1 text-left text-[10px] transition-colors ${
                        selectedMilestoneIdx === idx
                          ? 'border-amber-400 bg-[#C51B2D]/85 text-white'
                          : ok
                          ? 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                          : 'border-slate-800 bg-slate-950/80 text-slate-500'
                      }`}
                    >
                      <div className="truncate font-bold">{item.label}</div>
                      <div className="font-mono-num text-[9px] opacity-90">{formatMassKg(item.massKg)}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  onClick={handleLiftProp}
                  className="border border-amber-500/80 bg-amber-950/60 px-2 py-1 font-bold text-amber-100 hover:bg-amber-800/60"
                >
                  Levantar
                </button>
                <button
                  onClick={handleThrowProp}
                  className="border border-red-500/80 bg-red-950/60 px-2 py-1 font-bold text-red-100 hover:bg-red-800/60"
                >
                  Arremessar
                </button>
                <button
                  onClick={handleBreakProp}
                  className="border border-slate-600 bg-slate-900 px-2 py-1 font-bold text-slate-200 hover:border-slate-400"
                >
                  Quebrar
                </button>
              </div>
            </div>

            {/* 4. Test All 6 Exclusive Physical Abilities */}
            <div className="border border-slate-700 bg-[#171420] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-100 uppercase">
                  <Zap className="h-3.5 w-3.5 text-red-400" />
                  Habilidades de Superforça ({unlockedAbilities.length}/6)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CLARK_CONFIG.abilities.map((ab) => {
                  const unlocked = level >= ab.level;
                  return (
                    <button
                      key={ab.id}
                      onClick={() => triggerAbilityTest(ab.id, ab.name, ab.level)}
                      className={`border px-2 py-1.5 text-left transition-colors ${
                        unlocked
                          ? 'border-red-500/70 bg-[#271117] text-white hover:border-amber-400 hover:bg-[#3a151f]'
                          : 'border-slate-800 bg-slate-950 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="truncate">{ab.name}</span>
                        <span className="font-mono-num text-[9px] text-amber-300">Nv.{ab.level}</span>
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[9px] text-slate-400">{ab.summary}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. 13 Facial Expressions */}
            <div className="border border-slate-700 bg-[#171420] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-100 uppercase">
                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                13 Expressões Faciais (Olhos Verdes)
              </div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(CLARK_EXPRESSION_LABELS) as ClarkExpression[]).map((expr) => (
                  <button
                    key={expr}
                    onClick={() => {
                      setExpression(expr);
                      setStatusMessage(`Expressão facial: ${CLARK_EXPRESSION_LABELS[expr]}`);
                    }}
                    className={`border px-2 py-0.5 text-[10px] font-semibold ${
                      expression === expr
                        ? 'border-emerald-400 bg-emerald-950/75 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {CLARK_EXPRESSION_LABELS[expr]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
