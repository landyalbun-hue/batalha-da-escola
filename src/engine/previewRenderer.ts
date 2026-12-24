import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { animateCharacterRig, ArticulatedCharacterRig, buildArticulatedCharacter } from './characterMesh';
import { preloadMalakorModels } from './malakorGlbLoader';
import { BeastForm } from './transformationsMesh';
import {
  animateKaijuRig,
  buildKaijuRig,
  canKaijuMegaEvolve,
  getKaijuForm,
  KAIJU_FORMS,
  KaijuRig,
  MEGA_FORM,
} from './kaijuMesh';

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
  private kaijuRig: KaijuRig | null = null;
  private turntableGroup: THREE.Group;
  private currentStudentId: string | null = null;
  private currentPowerId: string | null = null;
  private currentStudentLevel = 1;
  private previewTimer = 0;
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
    this.turntableGroup = new THREE.Group();
    this.scene.add(this.turntableGroup);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);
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
      this.turntableGroup.remove(this.rig.root);
      this.rig.dispose();
      this.rig = null;
    }
    if (this.kaijuRig) {
      this.turntableGroup.remove(this.kaijuRig.root);
      this.kaijuRig.dispose();
      this.kaijuRig = null;
    }
    this.currentStudentId = student.id;
    this.currentPowerId = student.powerId;
    this.currentStudentLevel = student.level || 1;
    this.previewTimer = 0;
    this.turntableGroup.rotation.y = 0;
    const power = getPowerById(student.powerId);
    if (student.id === 'vilao_mahoraga' || student.powerId === 'mahoraga_adaptacao') {
      preloadMalakorModels();
    }
    this.rig = buildArticulatedCharacter(
      student.visual,
      power.colorHex,
      this.contactShadowTex,
      student.id,
      student.powerId,
    );

    const isKaijuTamer = student.id === 'morkai' || student.powerId === 'vinculo_kaiju';
    if (isKaijuTamer) {
      const form = getKaijuForm(this.currentStudentLevel);
      const sep = Math.max(0.55, Math.min(1.45, 0.42 + form.radius * 0.65));
      this.rig.root.position.set(-sep, 0, 0.2);
      this.kaijuRig = buildKaijuRig(form.stage, false);
      this.kaijuRig.root.position.set(sep * 0.92, 0, -0.1);
      this.turntableGroup.add(this.kaijuRig.root);
    }

    this.turntableGroup.add(this.rig.root);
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
      this.previewTimer += dt;

      if (this.rig) {
        this.turntableGroup.rotation.y += dt * 0.68;
        const showShadowArmor =
          (this.currentStudentId === 'william_duarte' || this.currentPowerId === 'manipulacao_sombras') &&
          this.previewTimer % 7.5 >= 2.2;

        let previewBeast: BeastForm = 'none';
        if (this.currentStudentId === 'bill' || this.currentPowerId === 'metamorfose_animal') {
          const cycle: BeastForm[] = ['none', 'gorilla', 'panda', 'rhino', 'trex'];
          previewBeast = cycle[Math.floor(this.previewTimer / 2.6) % cycle.length];
        }

        const showInfinity =
          (this.currentStudentId === 'prof_jack' || this.currentPowerId === 'ilimitado_seis_olhos') &&
          this.previewTimer % 6.0 >= 1.4;

        let previewGateStage = 0;
        if (this.currentStudentId === 'lee_oito_portoes' || this.currentPowerId === 'oito_portoes') {
          const gateCycle = [0, 2, 5, 7, 8];
          previewGateStage = gateCycle[Math.floor(this.previewTimer / 2.2) % gateCycle.length];
        }

        const isMalakorPreview =
          this.currentStudentId === 'vilao_mahoraga' || this.currentPowerId === 'mahoraga_adaptacao';
        const malakorPreviewScarStage = (isMalakorPreview
          ? ((Math.floor(this.previewTimer / 2.2) % 5) + 1)
          : 1) as 1 | 2 | 3 | 4 | 5;
        const malakorPreviewExpr =
          malakorPreviewScarStage >= 5
            ? ('sorriso_sombrio' as const)
            : malakorPreviewScarStage >= 3
              ? ('sorriso_arrogante' as const)
              : ('confiante' as const);

        let previewMuscleStage = 0;
        if (this.currentStudentId === 'brutus_colosso' || this.currentPowerId === 'hipertrofia_colossal') {
          previewMuscleStage = Math.floor(this.previewTimer / 1.8) % 5;
        }

        const showLucioFrenzy =
          (this.currentStudentId === 'lucio_jonatham' || this.currentPowerId === 'frenesi_presas') &&
          this.previewTimer % 5.0 >= 1.5;

        let previewMistushiPact: 'human' | 'demon' | 'angel' = 'human';
        if (this.currentStudentId === 'mistushi' || this.currentPowerId === 'vinculo_pactual') {
          const pactCycle: ('human' | 'demon' | 'angel')[] = ['human', 'demon', 'angel'];
          previewMistushiPact = pactCycle[Math.floor(this.previewTimer / 3.0) % pactCycle.length];
        }

        const isMaikePreview =
          this.currentStudentId === 'maike' || this.currentPowerId === 'dominio_dimensional';
        const previewMaikeForm: 'human' | 'titan' =
          isMaikePreview && this.currentStudentLevel >= 100 && this.previewTimer % 8.4 >= 3.6
            ? 'titan'
            : 'human';
        const previewMaikeIntangible =
          isMaikePreview &&
          this.currentStudentLevel >= 10 &&
          previewMaikeForm === 'human' &&
          this.previewTimer % 5.2 >= 3.0;
        const previewMaikeWeapon =
          isMaikePreview && this.currentStudentLevel >= 20 && previewMaikeForm === 'human'
            ? ('sword' as const)
            : null;
        const previewMaikePresence =
          isMaikePreview && this.currentStudentLevel >= 90 && previewMaikeForm === 'human' ? 0.5 : 0;

        let kaijuPreviewHeight = 0;
        if (this.kaijuRig) {
          const form = getKaijuForm(this.currentStudentLevel);
          const showMega = canKaijuMegaEvolve(this.currentStudentLevel) && this.previewTimer % 7.2 >= 2.6;
          kaijuPreviewHeight = showMega ? MEGA_FORM.height : KAIJU_FORMS[form.stage].height;
          const isRoaring = this.previewTimer % 4.8 >= 3.5;
          animateKaijuRig(this.kaijuRig, {
            stage: form.stage,
            isMega: showMega,
            clip: isRoaring ? 'roar' : 'idle',
            clipTime: this.previewTimer % 4.8,
            elapsed: this.elapsed,
            dt,
            hitFlash: false,
            electricityEnabled: true,
          });
        }

        const targetZ =
          previewMaikeForm === 'titan'
            ? 9.6
            : kaijuPreviewHeight > 0
            ? Math.max(4.1, 2.75 + kaijuPreviewHeight * 1.48)
            : previewBeast === 'trex'
            ? 5.6
            : previewMuscleStage >= 3
            ? 5.2
            : previewBeast === 'rhino'
            ? 4.9
            : previewBeast !== 'none' || previewMuscleStage >= 1
            ? 4.35
            : previewMistushiPact === 'angel'
            ? 4.3
            : previewMistushiPact === 'demon'
            ? 3.85
            : isMalakorPreview
            ? 3.85
            : 3.65;
        const targetY =
          previewMaikeForm === 'titan'
            ? 3.1
            : kaijuPreviewHeight > 0
            ? Math.max(1.38, 0.85 + kaijuPreviewHeight * 0.48)
            : previewBeast === 'trex'
            ? 1.95
            : previewMuscleStage >= 3
            ? 1.78
            : 1.38;
        const lookY =
          previewMaikeForm === 'titan'
            ? 2.45
            : kaijuPreviewHeight > 0
            ? Math.max(0.95, Math.max(1.7, kaijuPreviewHeight) * 0.5)
            : previewBeast === 'trex'
            ? 1.25
            : 0.98;
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 5, dt);
        this.camera.lookAt(0, lookY, 0);

        animateCharacterRig(
          this.rig,
          'idle',
          this.elapsed,
          this.elapsed,
          dt,
          previewMistushiPact === 'angel' ? 0.24 : 0,
          showShadowArmor ||
            previewBeast !== 'none' ||
            showInfinity ||
            previewGateStage > 0 ||
            (isMalakorPreview && malakorPreviewScarStage >= 4) ||
            showLucioFrenzy ||
            previewMistushiPact !== 'human' ||
            previewMaikeForm === 'titan' ||
            previewMaikeIntangible ||
            Boolean(this.kaijuRig)
            ? 0.78
            : 0.38,
          0,
          1.0,
          previewMistushiPact === 'angel',
          0,
          false,
          showShadowArmor,
          previewBeast,
          {
            infinityActive: showInfinity,
            gateStage: previewGateStage,
            malakorForm: isMalakorPreview ? 'HUMANO' : undefined,
            malakorHpRatio: isMalakorPreview ? Math.max(0.25, 1 - (malakorPreviewScarStage - 1) * 0.18) : undefined,
            malakorScarStage: isMalakorPreview ? malakorPreviewScarStage : undefined,
            malakorGeneralAdaptation: isMalakorPreview ? (malakorPreviewScarStage - 1) * 25 : undefined,
            malakorExpression: isMalakorPreview ? malakorPreviewExpr : undefined,
            malakorTransformProgress: 0,
            malakorDomainActive: isMalakorPreview && malakorPreviewScarStage >= 4,
            malakorShowEnergyBlades: isMalakorPreview && malakorPreviewScarStage === 5,
            muscleStage: previewMuscleStage,
            frenzyActive: showLucioFrenzy,
            mistushiPact: previewMistushiPact,
            mistushiTransformProgress: 0,
            mistushiTransformTarget: previewMistushiPact,
            mistushiFuryActive: previewMistushiPact === 'demon',
            mistushiRegenActive: previewMistushiPact === 'angel',
            maikeForm: previewMaikeForm,
            maikeIntangible: previewMaikeIntangible,
            maikeTransforming: false,
            maikeTransformProgress: 0,
            maikeEquippedWeapon: previewMaikeWeapon,
            maikePortalActive: previewMaikePresence > 0,
            maikePortalPurpose: previewMaikePresence > 0 ? 'absorb' : 'none',
            maikePresencePulse: previewMaikePresence,
            maikeHumanExpression: 'timido',
            maikeTitanExpression: 'ameacador',
          },
        );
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
      this.turntableGroup.remove(this.rig.root);
      this.rig.dispose();
    }
    if (this.kaijuRig) {
      this.turntableGroup.remove(this.kaijuRig.root);
      this.kaijuRig.dispose();
    }
    this.contactShadowTex.dispose();
    this.renderer.dispose();
  }
}
