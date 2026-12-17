import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterVisualProfile } from '../types/game';
import {
  animateCharacterRig,
  AnimClip,
  ArticulatedCharacterRig,
  buildArticulatedCharacter,
} from '../engine/characterMesh';
import { CUSTOM_HERO_ID } from '../data/customCharacterSystem';

export type CreatorPreviewPose = 'idle' | 'punch' | 'cast';

interface CustomCharacterPreview3DProps {
  visual: CharacterVisualProfile;
  powerId: string;
  powerColorHex: string;
  pose: CreatorPreviewPose;
  autoRotate: boolean;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function disposeObject3D(obj: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  obj.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        for (const value of Object.values(m)) {
          if (value && value instanceof THREE.Texture && !disposedTex.has(value)) {
            disposedTex.add(value);
            value.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

export const CustomCharacterPreview3D: React.FC<CustomCharacterPreview3DProps> = ({
  visual,
  powerId,
  powerColorHex,
  pose,
  autoRotate,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<ArticulatedCharacterRig | null>(null);
  const rigHolderRef = useRef<THREE.Group | null>(null);
  const contactShadowRef = useRef<THREE.Texture | null>(null);
  const auraLightRef = useRef<THREE.PointLight | null>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const poseRef = useRef<CreatorPreviewPose>(pose);
  poseRef.current = pose;
  const autoRotateRef = useRef<boolean>(autoRotate);
  autoRotateRef.current = autoRotate;
  const yawRef = useRef<number>(0.28);
  const dragStateRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const poseClockRef = useRef<number>(0);

  useEffect(() => {
    poseClockRef.current = 0;
  }, [pose]);

  // Initialize studio Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl = (probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl')) as
      | WebGL2RenderingContext
      | WebGLRenderingContext
      | null;
    const debugExt = probeGl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt
      ? String(probeGl?.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|Software|llvmpipe/i.test(rendererStr);

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: isSoftwareGl ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 1.38, 3.65);
    camera.lookAt(0, 1.02, 0);

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight('#f8f4e8', '#141926', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.2);
    keyLight.position.set(2.8, 4.4, 3.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#8ab8ff', 1.25);
    rimLight.position.set(-3.2, 2.8, -2.6);
    scene.add(rimLight);

    const auraLight = new THREE.PointLight('#d4af37', 1.1, 5.2);
    auraLight.position.set(0, 0.85, 1.2);
    scene.add(auraLight);
    auraLightRef.current = auraLight;

    // Gold-trimmed dark studio pedestal
    const pedestalGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.14, 36);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#10131c',
      roughness: 0.42,
      metalness: 0.65,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.07;
    baseMesh.receiveShadow = !isSoftwareGl;
    pedestalGroup.add(baseMesh);

    const trimGeo = new THREE.TorusGeometry(0.96, 0.018, 10, 48);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      emissive: '#6e5210',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.9,
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.rotation.x = Math.PI / 2;
    trimMesh.position.y = 0.004;
    pedestalGroup.add(trimMesh);

    const powerRingGeo = new THREE.TorusGeometry(0.76, 0.012, 8, 40);
    const powerRingMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      emissive: '#d4af37',
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.7,
    });
    ringMatRef.current = powerRingMat;
    const powerRing = new THREE.Mesh(powerRingGeo, powerRingMat);
    powerRing.rotation.x = Math.PI / 2;
    powerRing.position.y = 0.008;
    pedestalGroup.add(powerRing);

    scene.add(pedestalGroup);

    const rigHolder = new THREE.Group();
    scene.add(rigHolder);
    rigHolderRef.current = rigHolder;

    const shadowTex = createContactShadowTexture();
    contactShadowRef.current = shadowTex;

    // Pointer drag-to-rotate controls
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragStateRef.current = { active: true, lastX: e.clientX };
      dom.style.cursor = 'grabbing';
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.active) return;
      const dx = e.clientX - dragStateRef.current.lastX;
      dragStateRef.current.lastX = e.clientX;
      yawRef.current += dx * 0.011;
    };
    const onPointerUp = (e: PointerEvent) => {
      dragStateRef.current.active = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(180, container.clientWidth);
      const nextH = Math.max(220, container.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH, false);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      if (isSoftwareGl) {
        timeoutId = window.setTimeout(() => {
          rafId = requestAnimationFrame(cb);
        }, 32);
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      poseClockRef.current += dt;

      if (!contextLost) {
        if (autoRotateRef.current && !dragStateRef.current.active) {
          yawRef.current += dt * 0.42;
        }
        if (rigHolderRef.current) {
          rigHolderRef.current.rotation.y = yawRef.current;
        }
        if (rigRef.current) {
          const activePose = poseRef.current;
          const clip: AnimClip = activePose;
          const cycleLen = activePose === 'punch' ? 0.65 : activePose === 'cast' ? 1.15 : 2.0;
          const clipT = poseClockRef.current % cycleLen;
          const auraAmt = activePose === 'cast' ? 0.92 : 0.24 + Math.sin(elapsed * 2.4) * 0.08;
          animateCharacterRig(
            rigRef.current,
            clip,
            clipT,
            elapsed,
            dt,
            0,
            auraAmt,
            0,
            1,
            false,
            activePose === 'cast' ? 0.55 : 0,
            false,
            false,
            'none',
          );
        }
        powerRing.rotation.z = elapsed * 0.55;
        renderer.render(scene, camera);
      }
      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      if (rigRef.current) {
        rigHolder.remove(rigRef.current.root);
        disposeObject3D(rigRef.current.root);
        rigRef.current = null;
      }
      disposeObject3D(pedestalGroup);
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Rebuild character rig whenever visual profile or power changes
  useEffect(() => {
    const holder = rigHolderRef.current;
    const shadowTex = contactShadowRef.current;
    if (!holder || !shadowTex) return;

    if (rigRef.current) {
      holder.remove(rigRef.current.root);
      disposeObject3D(rigRef.current.root);
      rigRef.current = null;
    }

    const rig = buildArticulatedCharacter(
      visual,
      powerColorHex,
      shadowTex,
      CUSTOM_HERO_ID,
      powerId,
    );
    holder.add(rig.root);
    rigRef.current = rig;

    if (auraLightRef.current) {
      auraLightRef.current.color.set(powerColorHex);
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.set(powerColorHex);
      ringMatRef.current.emissive.set(powerColorHex);
    }
  }, [visual, powerId, powerColorHex]);

  return (
    <div
      ref={mountRef}
      className="relative h-full w-full overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, rgba(212,175,55,0.14) 0%, rgba(16,20,32,0.88) 48%, rgba(6,7,12,0.98) 100%)',
      }}
    />
  );
};
