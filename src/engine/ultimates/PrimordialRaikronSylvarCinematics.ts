import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  animatePrimordialDemonRig,
  buildPrimordialPlasmaDragon90m,
  type SculptedColossusHandle,
} from '../primordialDemonsRig';
import { soundSynth } from '../soundSynth';
import {
  clamp01,
  createAtmosphericSkyTexture,
  createProceduralRockTextures,
  ElementalCinematicCallbacks,
  ElementalCinematicHudEffects,
  getElementalQualityBudget,
  hash1,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';

const _vCam = new THREE.Vector3();
const _vLook = new THREE.Vector3();

function makeDefaultHudEffects(color: string): ElementalCinematicHudEffects {
  return {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0.25,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: color,
    chromaticGhostAlpha: 0,
  };
}

function updateLightningLine(
  line: THREE.Line,
  a: THREE.Vector3,
  b: THREE.Vector3,
  jitter: number,
  seed: number,
): void {
  const pos = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const t = i / (pos.count - 1);
    const x = THREE.MathUtils.lerp(a.x, b.x, t);
    const y = THREE.MathUtils.lerp(a.y, b.y, t);
    const z = THREE.MathUtils.lerp(a.z, b.z, t);
    const amp = Math.sin(t * Math.PI) * jitter;
    pos.setXYZ(
      i,
      x + (Math.sin(seed * 17 + i * 9) * amp),
      y + (Math.cos(seed * 23 + i * 7) * amp * 0.6),
      z + (Math.sin(seed * 31 + i * 11) * amp),
    );
  }
  pos.needsUpdate = true;
}

// ============================================================================
// 9. RAIKRON U1 — DEUS DA TEMPESTADE (32s · 45% · Cidade da Tempestade Eterna)
// ============================================================================
export class RaikronDeusTempestadeCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#a855f7');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly bolts: THREE.Line[] = [];
  private readonly impactPillar: THREE.Mesh;
  private readonly shockRing: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private comboStep = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#050410'], [0.55, '#1e1b4b'], [1, '#581c87']], '#38bdf8', 0.28);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#0e0b24', 0.0052);
    scene.add(this.root);

    // Wet rain-slick abandoned night avenue
    const roadMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.18, metalness: 0.55 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), roadMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(roadMat, floor.geometry);

    // Abandoned storm skyscrapers (including hero skyscraper at Z = -28 for Raikron's vertical wall-run!)
    const bldgMat = new THREE.MeshStandardMaterial({
      color: '#1e1b2e',
      emissive: '#312e81',
      emissiveIntensity: 0.25,
      roughness: 0.42,
      metalness: 0.4,
    });
    this.disposables.push(bldgMat);

    const heroTower = new THREE.Mesh(new THREE.BoxGeometry(16, 86, 16), bldgMat);
    heroTower.position.set(0, 43, -28);
    this.root.add(heroTower);
    this.disposables.push(heroTower.geometry);

    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const w = 10 + (i % 3) * 4;
      const h = 38 + (i % 5) * 16;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldgMat);
      b.position.set(side * (24 + (i % 3) * 14), h * 0.5, -55 + i * 8);
      this.root.add(b);
      this.disposables.push(b.geometry);
    }

    const hemi = new THREE.HemisphereLight('#c084fc', '#090915', 1.25);
    const key = new THREE.DirectionalLight('#e0f2fe', 2.2);
    key.position.set(18, 52, 24);
    this.root.add(hemi, key);

    // Crackling plasma bolts
    for (let i = 0; i < 10; i++) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 12; k++) pts.push(new THREE.Vector3());
      const mat = new THREE.LineBasicMaterial({ color: i % 2 === 0 ? '#e879f9' : '#38bdf8' });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      this.root.add(line);
      this.bolts.push(line);
      this.disposables.push(line.geometry, mat);
    }

    const pilGeo = new THREE.CylinderGeometry(5.5, 9.5, 110, 20, 1, true);
    const pilMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.impactPillar = new THREE.Mesh(pilGeo, pilMat);
    this.impactPillar.position.set(0, 55, -4);
    this.root.add(this.impactPillar);

    const ringGeo = new THREE.RingGeometry(2, 7.5, 48);
    const ringMat = pilMat.clone();
    this.shockRing = new THREE.Mesh(ringGeo, ringMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.shockRing.position.set(0, 0.3, -4);
    this.root.add(this.shockRing);
    this.disposables.push(pilGeo, pilMat, ringGeo, ringMat);

    soundSynth.playPrimordialRoar('raikron', 1.2);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // Phase 1 (0-5s): Storm awakening; Phase 2 (5-13s): Ultra-fast lightning combo blitz around defender;
    // Phase 3 (13-19.5s): Vertical sprint UP the 86m skyscraper wall! Phase 4 (19.5-22.8s): Celestial thunder dive slam!
    if (t < 5) {
      this.attacker.root.position.set(0, 0, 10);
      this.attacker.root.rotation.set(0, Math.PI, 0);
      this.defender.root.position.set(0, 0, -4);
      this.defender.root.rotation.set(0, 0, 0);
    } else if (t < 13) {
      const step = Math.floor((t - 5) * 2.6);
      if (step > this.comboStep && step <= 14) {
        this.comboStep = step;
        soundSynth.playPrimordialElementSfx('raikron', 'cast');
      }
      const ang = t * 15;
      this.attacker.root.position.set(Math.cos(ang) * 4.5, 1 + Math.abs(Math.sin(ang)) * 3.5, -4 + Math.sin(ang) * 4.5);
      this.attacker.root.lookAt(0, 1.8, -4);
      this.defender.root.position.set(Math.sin(t * 25) * 0.4, 1.2 + Math.sin(t * 9) * 0.6, -4);
    } else if (t < 19.5) {
      // Vertical skyscraper wall-run!
      const p = (t - 13) / 6.5;
      this.attacker.root.position.set(0, p * 74, -19.2);
      this.attacker.root.rotation.set(-Math.PI * 0.45, 0, 0);
      this.defender.root.position.set(0, 0, -4);
    } else if (t < 22.8) {
      // Supersonic thunder dive from 74m straight onto defender!
      const diveP = smoothstep(19.5, 22.8, t);
      this.attacker.root.position.set(0, THREE.MathUtils.lerp(74, 1.5, Math.pow(diveP, 2.0)), THREE.MathUtils.lerp(-19, -4, diveP));
      this.attacker.root.rotation.set(Math.PI * 0.35, 0, 0);
      this.defender.root.position.set(0, 0, -4);
    } else {
      this.attacker.root.position.set(0, 0, 6);
      this.attacker.root.rotation.set(0, Math.PI, 0);
      this.defender.root.position.set(0, 0, -4);
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    // Update sky-to-ground lightning bolts
    for (let i = 0; i < this.bolts.length; i++) {
      const a = new THREE.Vector3(Math.cos(i * 1.3 + t) * 28, 72, Math.sin(i * 1.7 + t) * 28 - 4);
      const b = i < 4
        ? this.attacker.root.position.clone().add(new THREE.Vector3(0, 1.5, 0))
        : new THREE.Vector3(Math.cos(i * 2.1) * 18, 0, Math.sin(i * 2.1) * 18 - 4);
      updateLightningLine(this.bolts[i], a, b, 2.2, Math.floor(t * 24) + i);
    }

    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('raikron', 'impact');
      soundSynth.playPrimordialRoar('raikron', 1.4);
      this.callbacks.onImpactApplyDamage();
    }

    const burstP = smoothstep(22.6, 28, t);
    (this.impactPillar.material as THREE.MeshBasicMaterial).opacity = burstP > 0 ? Math.sin(burstP * Math.PI) * 0.85 : 0;
    this.impactPillar.scale.set(1 + burstP * 2.4, 1, 1 + burstP * 2.4);
    this.shockRing.scale.setScalar(1 + burstP * 28);
    (this.shockRing.material as THREE.MeshBasicMaterial).opacity = burstP > 0 ? (1 - burstP) * 0.92 : 0;

    const shake = t >= 22.6 && t < 25.5 ? (1 - (t - 22.6) / 2.9) * 1.55 : t >= 5 && t < 13 ? 0.25 : 0;
    if (t < 5) {
      _vCam.set(4.5, 2.6, 17);
      _vLook.set(0, 2.2, 10);
    } else if (t < 13) {
      const a = t * 1.4;
      _vCam.set(Math.cos(a) * 14, 5.5, -4 + Math.sin(a) * 14);
      _vLook.set(0, 2.2, -4);
    } else if (t < 19.5) {
      _vCam.set(14, this.attacker.root.position.y * 0.85 + 6, 8);
      _vLook.copy(this.attacker.root.position);
    } else if (t < 24.5) {
      _vCam.set(22, 12, 18);
      _vLook.set(0, 3, -4);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(20, 6.2, p), THREE.MathUtils.lerp(12, 2.6, p), THREE.MathUtils.lerp(22, 14, p));
      _vLook.set(0, 2.2, THREE.MathUtils.lerp(-4, 6, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 19.5 && t < 24.5 ? 64 : 50;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.7 ? (1 - (t - 22.8) / 0.9) * 0.95 : 0;
    this.hudEffects.speedLinesAlpha = (t >= 5 && t < 13) || (t >= 19.5 && t < 23.4) ? 0.82 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26 ? 0.46 : 0.14;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 10. RAIKRON U2 — DRAGÃO CELESTIAL DE PLASMA (32s · 55% · Montanhas do Trovão)
// ============================================================================
export class RaikronDragaoPlasmaCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#c084fc');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly plasmaDragon: SculptedColossusHandle;
  private readonly plasmaDome: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private dragonRoarDone = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#090418'], [0.55, '#2e1065'], [1, '#6366f1']], '#e0f2fe', 0.28);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#170b33', 0.0044);
    scene.add(this.root);

    const rockTex = createProceduralRockTextures(budget.texSub, { base: '#1e1b2e', vein: '#a855f7', strata: '#141122', crack: '#0c0a17' });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex.map, roughness: 0.8 });
    this.disposables.push(rockMat);

    // Montanhas do Trovão Celestial peaks & plateau
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(32, 42, 4, 24), rockMat);
    floor.position.y = -2;
    this.root.add(floor);
    this.disposables.push(floor.geometry);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(18, 55 + (i % 3) * 16, 10), rockMat);
      peak.position.set(Math.cos(a) * 68, 16, Math.sin(a) * 68);
      this.root.add(peak);
      this.disposables.push(peak.geometry);
    }

    const hemi = new THREE.HemisphereLight('#e879f9', '#0c081c', 1.3);
    const key = new THREE.DirectionalLight('#e0f2fe', 2.4);
    key.position.set(20, 50, 28);
    this.root.add(hemi, key);

    // 90m Sculpted Oriental Celestial Plasma Dragon!
    this.plasmaDragon = buildPrimordialPlasmaDragon90m(quality);
    this.plasmaDragon.group.position.set(0, 60, -50);
    this.root.add(this.plasmaDragon.group);

    const domeGeo = new THREE.SphereGeometry(1, 24, 16);
    const domeMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.plasmaDome = new THREE.Mesh(domeGeo, domeMat);
    this.plasmaDome.position.set(0, 2, -6);
    this.root.add(this.plasmaDome);
    this.disposables.push(domeGeo, domeMat);

    soundSynth.playPrimordialRoar('raikron', 1.3);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -6);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 90m Plasma Dragon descends from storm clouds, coils through the peaks, then strikes directly onto defender!
    if (t < 15) {
      const p = smoothstep(3.5, 15, t);
      const a = p * Math.PI * 2.1;
      this.plasmaDragon.group.position.set(Math.sin(a) * 36, THREE.MathUtils.lerp(66, 26, p), Math.cos(a) * 32 - 12);
      this.plasmaDragon.group.lookAt(0, 12, -6);
    } else if (t < 22.8) {
      const strikeP = smoothstep(16.5, 22.8, t);
      this.plasmaDragon.group.position.set(
        Math.sin(t * 3) * 4 * (1 - strikeP),
        THREE.MathUtils.lerp(30, 3.5, Math.pow(strikeP, 2.0)),
        THREE.MathUtils.lerp(-24, -6, strikeP),
      );
      this.plasmaDragon.group.lookAt(0, 1.0, -6);
    } else {
      const riseP = smoothstep(23.5, 31, t);
      this.plasmaDragon.group.position.set(0, 4 + riseP * 58, -6 - riseP * 32);
      this.plasmaDragon.group.lookAt(0, 68, -40);
    }
    this.plasmaDragon.update(t, 1.15, t > 16 && t < 24 ? 0.62 : 0.25);

    if (t >= 11 && !this.dragonRoarDone) {
      this.dragonRoarDone = true;
      soundSynth.playPrimordialRoar('raikron', 1.45);
    }

    // 22.8s CLIMAX PLASMA DETONATION -> exact 55% Max HP once
    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('raikron', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.8) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    const burstP = smoothstep(22.6, 28.5, t);
    this.plasmaDome.scale.setScalar(1 + burstP * 44);
    (this.plasmaDome.material as THREE.MeshBasicMaterial).opacity = burstP > 0 ? Math.sin(burstP * Math.PI) * 0.78 : 0;

    const shake = t >= 22.6 && t < 26 ? (1 - (t - 22.6) / 3.4) * 1.65 : 0;
    if (t < 6) {
      _vCam.set(4.5, 2.6, 19);
      _vLook.set(0, 2.3, 12);
    } else if (t < 18) {
      const p = (t - 6) / 12;
      _vCam.set(Math.sin(p * 1.6) * 32, 16 + p * 12, 42);
      _vLook.copy(this.plasmaDragon.group.position).multiplyScalar(0.6);
    } else if (t < 24.5) {
      _vCam.set(24, 14, 18);
      _vLook.set(0, 4, -6);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(24, 6.2, p), THREE.MathUtils.lerp(16, 2.8, p), THREE.MathUtils.lerp(26, 19, p));
      _vLook.set(0, 2.4, THREE.MathUtils.lerp(-6, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.4 && t < 24.8 ? 66 : 50;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.8 ? (1 - (t - 22.8) / 1.0) * 0.96 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18 && t < 23.5 ? 0.78 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26.5 ? 0.48 : 0.14;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.plasmaDragon.dispose();
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 11. SYLVAR U1 — FLORESTA DA CONDENAÇÃO (32s · 40% · Floresta Primordial Proibida)
// ============================================================================
export class SylvarFlorestaCondenacaoCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#16a34a');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly growingTrees: THREE.Group[] = [];
  private readonly bindingRoots: THREE.Mesh[] = [];
  private readonly collapsingTrunks: THREE.Mesh[] = [];
  private readonly giantFlower: THREE.Group;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#05150c'], [0.55, '#14361d'], [1, '#226b35']], '#86efac', 0.25);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#0c2414', 0.006);
    scene.add(this.root);

    const mossMat = new THREE.MeshStandardMaterial({ color: '#1a381d', roughness: 0.92 });
    const barkMat = new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', emissive: '#14532d', emissiveIntensity: 0.35, roughness: 0.72 });
    const redBloomMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#991b1b', emissiveIntensity: 0.85, side: THREE.DoubleSide });
    this.disposables.push(mossMat, barkMat, leafMat, redBloomMat);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mossMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(floor.geometry);

    const hemi = new THREE.HemisphereLight('#86efac', '#0d1f11', 1.25);
    const sun = new THREE.DirectionalLight('#dcfce7', 2.1);
    sun.position.set(18, 45, 25);
    this.root.add(hemi, sun);

    // Progressively growing gnarled primordial trees!
    const treeCount = quality === 'low' ? 16 : 28;
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2;
      const r = 14 + (i % 4) * 9;
      const tg = new THREE.Group();
      tg.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 4);
      const h = 14 + hash1(i * 19) * 18;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, h, 8), barkMat);
      trunk.position.y = h * 0.5;
      tg.add(trunk);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5 + (i % 3) * 1.4, 1), leafMat);
      canopy.position.y = h;
      tg.add(canopy);
      tg.scale.set(1, 0.01, 1);
      this.root.add(tg);
      this.growingTrees.push(tg);
      this.disposables.push(trunk.geometry, canopy.geometry);
    }

    // Binding roots constricting the opponent
    for (let i = 0; i < 8; i++) {
      const curvePts: THREE.Vector3[] = [];
      const baseA = (i / 8) * Math.PI * 2;
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const spiralA = baseA + u * Math.PI * 2.2;
        const rad = THREE.MathUtils.lerp(5.2, 0.65, u);
        curvePts.push(new THREE.Vector3(Math.cos(spiralA) * rad, u * 3.8, Math.sin(spiralA) * rad - 4));
      }
      const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 18, 0.24, 6, false);
      const rootMesh = new THREE.Mesh(rGeo, barkMat);
      rootMesh.scale.setScalar(0.01);
      this.root.add(rootMesh);
      this.bindingRoots.push(rootMesh);
      this.disposables.push(rGeo);
    }

    // 4 Colossal timber trunks slamming inward onto the trapped opponent
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 26, 9), barkMat);
      tr.position.set(Math.cos(a) * 14, 13, Math.sin(a) * 14 - 4);
      this.root.add(tr);
      this.collapsingTrunks.push(tr);
      this.disposables.push(tr.geometry);
    }

    // Giant blooming primordial flower emerging at climax
    this.giantFlower = new THREE.Group();
    this.giantFlower.position.set(0, 0.5, -4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 5), redBloomMat);
      p.scale.set(1, 1, 0.25);
      p.position.set(Math.cos(a) * 3.2, 2.6, Math.sin(a) * 3.2);
      p.rotation.set(Math.sin(a) * 0.9, a, -Math.cos(a) * 0.9);
      this.giantFlower.add(p);
      this.disposables.push(p.geometry);
    }
    this.giantFlower.scale.setScalar(0.01);
    this.root.add(this.giantFlower);

    soundSynth.playPrimordialRoar('sylvar', 1.2);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -4);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      this.attacker.primordialRig.flowerOpenTarget = smoothstep(6, 18, t);
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 3-13s: Forbidden forest erupts progressively around the battlefield!
    for (let i = 0; i < this.growingTrees.length; i++) {
      const start = 2.5 + (i / this.growingTrees.length) * 6.5;
      const grow = smoothstep(start, start + 4.5, t);
      this.growingTrees[i].scale.set(1, Math.max(0.01, grow), 1);
    }

    // 9-16s: Roots wrap and immobilize defender
    const bindP = smoothstep(9, 15.5, t);
    for (const r of this.bindingRoots) r.scale.setScalar(Math.max(0.01, bindP));

    // 16.5-22.4s: 4 colossal trunks collapse inward onto the opponent + crimson flower blooms!
    const slamP = smoothstep(16.5, 22.4, t);
    for (let i = 0; i < this.collapsingTrunks.length; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const tr = this.collapsingTrunks[i];
      tr.position.set(Math.cos(a) * THREE.MathUtils.lerp(16, 4.5, slamP), THREE.MathUtils.lerp(13, 4.5, slamP), Math.sin(a) * THREE.MathUtils.lerp(16, 4.5, slamP) - 4);
      tr.rotation.z = Math.cos(a) * slamP * 1.15;
      tr.rotation.x = -Math.sin(a) * slamP * 1.15;
    }

    const bloomP = smoothstep(21.5, 26.5, t);
    this.giantFlower.scale.setScalar(Math.max(0.01, bloomP * 1.65));
    this.giantFlower.rotation.y += dt * 0.5;

    if (t >= 22.4 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('sylvar', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.4) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.48;
    }

    const shake = t >= 22.2 && t < 25.0 ? (1 - (t - 22.2) / 2.8) * 1.3 : 0;
    if (t < 6) {
      _vCam.set(4.5, 2.6, 18);
      _vLook.set(0, 2.3, 12);
    } else if (t < 17) {
      const p = (t - 6) / 11;
      _vCam.set(Math.sin(p * 1.8) * 20, 7 + p * 12, 24 + p * 8);
      _vLook.set(0, 4, -4);
    } else if (t < 24.5) {
      _vCam.set(16, 10, 14);
      _vLook.set(0, 3, -4);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(18, 6.2, p), THREE.MathUtils.lerp(12, 2.8, p), THREE.MathUtils.lerp(22, 18, p));
      _vLook.set(0, 2.3, THREE.MathUtils.lerp(-4, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22 && t < 24.5 ? 60 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.4 && t < 23.2 ? (1 - (t - 22.4) / 0.8) * 0.88 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18 && t < 23 ? 0.62 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26 ? 0.38 : 0.1;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    if (this.attacker.primordialRig) this.attacker.primordialRig.flowerOpenTarget = 0;
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 12. SYLVAR U2 — FLOR DO APOCALIPSE (32s · 50% · Jardim da Extinção)
// ============================================================================
export class SylvarFlorApocalipseCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#dc2626');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly beamMesh: THREE.Mesh;
  private readonly beamHalo: THREE.Mesh;
  private readonly sporeOrbs: THREE.InstancedMesh;
  private readonly impactBurst: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private readonly dummy = new THREE.Object3D();
  private readonly sporeCount: number;
  private impactDone = false;
  private beamRoarDone = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly attacker: ArticulatedCharacterRig,
    private readonly defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    private readonly callbacks: ElementalCinematicCallbacks,
  ) {
    const budget = getElementalQualityBudget(quality);
    this.sporeCount = Math.min(240, Math.floor(budget.debrisCount * 0.45));
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#0d0408'], [0.55, '#2a0c18'], [1, '#14532d']], '#4ade80', 0.25);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#141f16', 0.0052);
    scene.add(this.root);

    const gardenMat = new THREE.MeshStandardMaterial({ color: '#1b3822', roughness: 0.88 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), gardenMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(gardenMat, floor.geometry);

    // Overgrown crimson-veined sanctuary monoliths
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#2b2421', emissive: '#166534', emissiveIntensity: 0.28, roughness: 0.85 });
    this.disposables.push(pillarMat);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 22 + (i % 3) * 8, 8), pillarMat);
      pil.position.set(Math.cos(a) * 32, 11, Math.sin(a) * 32 - 4);
      this.root.add(pil);
      this.disposables.push(pil.geometry);
    }

    const hemi = new THREE.HemisphereLight('#86efac', '#1a0a10', 1.3);
    const key = new THREE.DirectionalLight('#fef08a', 2.2);
    key.position.set(16, 40, 24);
    this.root.add(hemi, key);

    // Bioluminescent pollen/nature beam emitted from Sylvar's opened shoulder crimson flower!
    const beamGeo = new THREE.CylinderGeometry(1.8, 3.6, 26, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.rotation.x = Math.PI / 2;
    this.beamMesh.position.set(0.8, 2.8, 0);
    this.root.add(this.beamMesh);

    const haloGeo = new THREE.CylinderGeometry(3.2, 5.8, 26, 16, 1, true);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.beamHalo = new THREE.Mesh(haloGeo, haloMat);
    this.beamHalo.rotation.x = Math.PI / 2;
    this.beamHalo.position.set(0.8, 2.8, 0);
    this.root.add(this.beamHalo);
    this.disposables.push(beamGeo, beamMat, haloGeo, haloMat);

    // Bioluminescent spores converging into the shoulder flower
    const sGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const sMat = new THREE.MeshBasicMaterial({ color: '#86efac' });
    this.sporeOrbs = new THREE.InstancedMesh(sGeo, sMat, this.sporeCount);
    this.root.add(this.sporeOrbs);
    this.disposables.push(sGeo, sMat);

    const bGeo = new THREE.SphereGeometry(1, 24, 16);
    const bMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.impactBurst = new THREE.Mesh(bGeo, bMat);
    this.impactBurst.position.set(0, 2, -6);
    this.root.add(this.impactBurst);
    this.disposables.push(bGeo, bMat);

    soundSynth.playPrimordialRoar('sylvar', 1.25);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -6);
    this.defender.root.rotation.set(0, 0, 0);

    // 4-16s: Sylvar's iconic crimson shoulder flower slowly blooms wide open petal-by-petal!
    const bloomP = smoothstep(4, 15.5, t);
    if (this.attacker.primordialRig) {
      this.attacker.primordialRig.flowerOpenTarget = bloomP;
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 15 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // Bioluminescent forest energy streams into the open shoulder flower!
    const gatherP = smoothstep(6, 17.5, t);
    for (let i = 0; i < this.sporeCount; i++) {
      const a = hash1(i * 19) * Math.PI * 2 + t * 0.9;
      const dist = THREE.MathUtils.lerp(28, 1.2, gatherP) + (i % 5) * 1.4;
      const y = THREE.MathUtils.lerp(1 + hash1(i * 29) * 12, 2.9, gatherP);
      this.dummy.position.set(Math.cos(a) * dist, y, 12 + Math.sin(a) * dist);
      this.dummy.scale.setScalar(0.6 + hash1(i * 37) * 1.2);
      this.dummy.updateMatrix();
      this.sporeOrbs.setMatrixAt(i, this.dummy.matrix);
    }
    this.sporeOrbs.instanceMatrix.needsUpdate = true;

    // 18.5-24.5s: Cataclysmic bioluminescent nature beam fires from Sylvar's crimson shoulder flower!
    const beamVis = smoothstep(18.5, 19.6, t) * (1 - smoothstep(24.0, 25.4, t));
    this.beamMesh.position.set(0.6, 2.8, 3);
    this.beamHalo.position.set(0.6, 2.8, 3);
    this.beamMesh.scale.set(0.5 + beamVis * 1.2, 1, 0.5 + beamVis * 1.2);
    this.beamHalo.scale.set(0.6 + beamVis * 1.4, 1, 0.6 + beamVis * 1.4);
    (this.beamMesh.material as THREE.MeshBasicMaterial).opacity = beamVis * 0.88;
    (this.beamHalo.material as THREE.MeshBasicMaterial).opacity = beamVis * 0.55;

    if (t >= 18.5 && !this.beamRoarDone) {
      this.beamRoarDone = true;
      soundSynth.playPrimordialRoar('sylvar', 1.45);
    }

    // 22.4s CLIMAX IMPACT -> exact 50% Max HP once
    if (t >= 22.4 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('sylvar', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.4) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    const burstP = smoothstep(22.2, 28, t);
    this.impactBurst.scale.setScalar(1 + burstP * 38);
    (this.impactBurst.material as THREE.MeshBasicMaterial).opacity = burstP > 0 ? Math.sin(burstP * Math.PI) * 0.72 : 0;

    // Camera focuses closely on Sylvar's blooming red shoulder flower during 4-16s, then tracks the beam!
    const shake = t >= 19 && t < 25 ? (t >= 22.2 ? 1.45 : 0.35) : 0;
    if (t < 15.5) {
      const p = clamp01(t / 15.5);
      _vCam.set(THREE.MathUtils.lerp(4.2, -2.6, p), 2.9, THREE.MathUtils.lerp(16.5, 14.8, p));
      _vLook.set(-0.6, 2.7, 12);
    } else if (t < 24.5) {
      _vCam.set(16, 8, 8);
      _vLook.set(0, 2.5, -2);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(20, 6.2, p), THREE.MathUtils.lerp(12, 2.8, p), THREE.MathUtils.lerp(22, 18.5, p));
      _vLook.set(0, 2.4, THREE.MathUtils.lerp(-6, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 19 && t < 24.5 ? 62 : 44;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.4 && t < 23.4 ? (1 - (t - 22.4) / 1.0) * 0.94 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18.5 && t < 23.5 ? 0.76 : 0;
    this.hudEffects.radialTintAlpha = t >= 19 && t < 26 ? 0.44 : 0.12;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    if (this.attacker.primordialRig) this.attacker.primordialRig.flowerOpenTarget = 0;
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}
