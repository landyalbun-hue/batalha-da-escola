import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { animateCharacterRig, ArticulatedCharacterRig } from '../../engine/characterMesh';
import { buildPedroLRig } from '../../engine/pedroLRig';
import { createContactShadowTexture } from '../../engine/pedroLTextures';

interface VsPedroLPreview3DProps {
  confirmed: boolean;
  level: number;
  side: 'A' | 'B';
}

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

/**
 * Full-body real 3D Naruto Storm 3 preview of Pedro L inside the VS Character Select screen.
 * Shows breathing, subtle hair motion, black eyes, orbiting metallic hand shards,
 * and snaps into a clenched-fist boxing combat stance when confirmed!
 */
export const VsPedroLPreview3D: React.FC<VsPedroLPreview3DProps> = ({
  confirmed,
  level,
  side,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const confirmedRef = useRef(confirmed);
  confirmedRef.current = confirmed;
  const levelRef = useRef(level);
  levelRef.current = level;
  const sideRef = useRef(side);
  sideRef.current = side;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = detectSoftwareGl();
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, 0.72, 0.1, 30);
    camera.position.set(0, 1.18, 3.05);
    camera.lookAt(0, 0.96, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio, 1.5));

    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(dom);

    // 3-point Naruto Storm 3 portrait lighting
    const hemi = new THREE.HemisphereLight('#bfe4ff', '#161b2c', 1.15);
    const key = new THREE.DirectionalLight('#fff2de', 1.75);
    key.position.set(2.4, 3.8, 3.4);
    const rim = new THREE.DirectionalLight('#00d8ff', 1.35);
    rim.position.set(-2.6, 2.2, -2.5);
    scene.add(hemi, key, rim);

    const shadowTex = createContactShadowTexture();
    const rig: ArticulatedCharacterRig = buildPedroLRig('#00d8ff', shadowTex);
    rig.root.position.set(0, 0, 0);
    if (rig.pedroLRig) {
      rig.pedroLRig.vsHandShards.visible = true;
      rig.pedroLRig.setExpression('serio');
    }
    scene.add(rig.root);

    const syncSize = () => {
      const w = Math.max(80, container.clientWidth);
      const h = Math.max(110, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let elapsed = 0;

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
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const isConf = confirmedRef.current;
      const targetYaw = (sideRef.current === 'A' ? 0.24 : -0.24) + Math.sin(elapsed * 0.7) * 0.08;
      rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 6, dt);

      if (rig.pedroLRig) {
        rig.pedroLRig.state.level = levelRef.current;
        rig.pedroLRig.state.vsConfirmed = isConf;
        rig.pedroLRig.vsHandShards.visible = true;
        rig.pedroLRig.setExpression(isConf ? 'determinado' : 'serio');
      }

      animateCharacterRig(
        rig,
        isConf ? 'block' : 'idle',
        elapsed,
        elapsed,
        dt,
        0,
        isConf ? 0.8 : 0.25,
        0,
        1,
        false,
        0,
        false,
        false,
        'none',
      );

      // On VS confirm: raise right arm slightly forward with clenched magnetic fist!
      if (isConf) {
        rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -1.05, 10, dt);
        rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.65, 10, dt);
      }

      renderer.render(scene, camera);
      if (isSoft) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      rig.dispose();
      shadowTex.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-label="Modelo 3D de Pedro L"
      className="pointer-events-none h-full w-full"
    />
  );
};
