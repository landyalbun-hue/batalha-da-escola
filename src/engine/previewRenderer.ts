import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { animateCharacterRig, ArticulatedCharacterRig, buildArticulatedCharacter } from './characterMesh';

/**
 * Dedicated low-poly 3D turntable preview renderer for the Student Dossier / Roster.
 * Ensures every student is displayed as a real 3D model (never a 2D image substitute).
 */
export class StudentPreviewRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rig: ArticulatedCharacterRig | null = null;
  private contactShadowTex: THREE.CanvasTexture;
  private frameId = 0;
  private elapsed = 0;
  private lastNow = 0;
  private disposed = false;
  private isSoftwareGl: boolean;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = (() => {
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

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#10161e');

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    this.camera.position.set(0, 1.38, 3.65);
    this.camera.lookAt(0, 0.95, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    const dom = this.renderer.domElement;
    dom.className = 'w-full h-full block ps1-canvas';
    dom.style.width = '100%';
    dom.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(dom);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#9ec5e8', '#1e242b', 1.1);
    const key = new THREE.DirectionalLight('#ffecd2', 1.5);
    key.position.set(2.5, 4, 3);
    const rim = new THREE.DirectionalLight('#38bdf8', 0.9);
    rim.position.set(-2.5, 3, -2.5);
    this.scene.add(hemi, key, rim);

    // Pedestal disc
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.7, metalness: 0.4, flatShading: true }),
    );
    pedestal.position.y = -0.06;
    this.scene.add(pedestal);

    // Contact shadow texture
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.65)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.contactShadowTex = new THREE.CanvasTexture(canvas);
    this.contactShadowTex.colorSpace = THREE.SRGBColorSpace;

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
    this.lastNow = performance.now();
    this.loop();
  }

  public setStudent(student: StudentRecord): void {
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig.dispose();
      this.rig = null;
    }
    const power = getPowerById(student.powerId);
    this.rig = buildArticulatedCharacter(student.visual, power.colorHex, this.contactShadowTex, student.id);
    this.scene.add(this.rig.root);
  }

  public resize(): void {
    const w = Math.max(120, this.container.clientWidth || 220);
    const h = Math.max(120, this.container.clientHeight || 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Low-res PS1 turntable look with exact aspect ratio
    const internalH = 220;
    const internalW = Math.round(internalH * (w / h));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(internalW, internalH, false);
  }

  private loop(): void {
    const afterDraw = (cb: () => void) => {
      if (this.disposed) return;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        this.frameId = window.setTimeout(cb, 32);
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
          this.frameId = window.setTimeout(cb, 24);
        }
      };
      this.frameId = window.setTimeout(poll, 4);
    };

    const step = () => {
      if (this.disposed) return;
      if (document.hidden) {
        this.lastNow = performance.now();
        this.frameId = window.setTimeout(step, 200);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.08, (now - this.lastNow) / 1000);
      this.lastNow = now;
      this.elapsed += dt;

      if (this.rig) {
        this.rig.root.rotation.y += dt * 0.72;
        animateCharacterRig(this.rig, 'idle', this.elapsed, this.elapsed, dt, 0, 0.38, 0, 1.0);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(step);
      } else {
        this.frameId = requestAnimationFrame(step);
      }
    };

    if (this.isSoftwareGl) this.frameId = window.setTimeout(step, 16);
    else this.frameId = requestAnimationFrame(step);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig.dispose();
    }
    this.contactShadowTex.dispose();
    this.renderer.dispose();
  }
}
