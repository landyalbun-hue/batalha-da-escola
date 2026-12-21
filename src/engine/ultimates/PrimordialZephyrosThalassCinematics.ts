import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  animatePrimordialDemonRig,
  buildPrimordialAbyssLeviathan120m,
  type SculptedColossusHandle,
} from '../primordialDemonsRig';
import { soundSynth } from '../soundSynth';
import {
  clamp01,
  createAtmosphericSkyTexture,
  createProceduralRockTextures,
  createSculptedRockGeometry,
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

function buildTornadoFunnel(height: number, topR: number, botR: number, color: string): THREE.Group {
  const g = new THREE.Group();
  for (let layer = 0; layer < 3; layer++) {
    const geo = new THREE.CylinderGeometry(
      topR * (0.7 + layer * 0.2),
      botR * (0.7 + layer * 0.2),
      height,
      20,
      10,
      true,
    );
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const twist = (y / height) * Math.PI * 3.5;
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setX(i, x * Math.cos(twist) - z * Math.sin(twist) + Math.sin(y * 0.12) * 1.4);
      pos.setZ(i, x * Math.sin(twist) + z * Math.cos(twist));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28 - layer * 0.06,
      side: THREE.DoubleSide,
      wireframe: layer === 2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height * 0.5;
    g.add(mesh);
  }
  return g;
}

// ============================================================================
// 5. ZEPHYROS U1 — PRISÃO DOS MIL TORNADOS (32s · 35% · Planície das Tempestades)
// ============================================================================
export class ZephyrosPrisaoTornadosCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#38bdf8');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly sixTornadoes: THREE.Group[] = [];
  private readonly superTornado: THREE.Group;
  private readonly slashRings: THREE.Mesh[] = [];
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private slashCueCount = 0;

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

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#0b1622'], [0.55, '#1e3a5f'], [1, '#64748b']], '#bae6fd', 0.28);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#172536', 0.0045);
    scene.add(this.root);

    const plainTex = createProceduralRockTextures(budget.texSub, { base: '#334155', vein: '#38bdf8', strata: '#273449', crack: '#1e293b' });
    this.disposables.push(plainTex.map, plainTex.bumpMap, plainTex.roughnessMap);
    const plainMat = new THREE.MeshStandardMaterial({ map: plainTex.map, roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), plainMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(plainMat, floor.geometry);

    const hemi = new THREE.HemisphereLight('#bae6fd', '#1e293b', 1.3);
    const dir = new THREE.DirectionalLight('#e0f2fe', 2.2);
    dir.position.set(25, 45, 30);
    this.root.add(hemi, dir);

    // 6 Orbiting Tornadoes that fuse into the 200m Super Cyclone!
    for (let i = 0; i < 6; i++) {
      const tn = buildTornadoFunnel(65, 11, 2.2, '#bae6fd');
      this.root.add(tn);
      this.sixTornadoes.push(tn);
    }

    // 200m Colossal Fused Super Cyclone
    this.superTornado = buildTornadoFunnel(180, 44, 14, '#7dd3fc');
    this.superTornado.scale.setScalar(0.01);
    this.root.add(this.superTornado);

    // High-speed translucent wind slash arcs inside the cyclone
    for (let i = 0; i < 16; i++) {
      const sGeo = new THREE.TorusGeometry(4.5 + (i % 4) * 1.4, 0.14, 4, 24, Math.PI * 0.65);
      const sMat = new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(sGeo, sMat);
      this.root.add(m);
      this.slashRings.push(m);
      this.disposables.push(sGeo, sMat);
    }

    soundSynth.playPrimordialRoar('zephyros', 1.15);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 25 ? 'cast' : 'idle', t, dt);
    }

    // 0-12s: 6 tornadoes spiral inward around defender and fuse into the 200m super-storm!
    const convergeP = smoothstep(3.5, 12.2, t);
    const superP = smoothstep(11.5, 15.0, t) * (1 - smoothstep(26.5, 30.5, t));

    for (let i = 0; i < this.sixTornadoes.length; i++) {
      const tn = this.sixTornadoes[i];
      const a = t * (1.2 + convergeP * 2.4) + (i / 6) * Math.PI * 2;
      const r = THREE.MathUtils.lerp(42, 0.5, convergeP);
      tn.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 4);
      tn.rotation.y += dt * 6.5;
      const vis = 1 - smoothstep(12.2, 13.8, t);
      tn.scale.setScalar(Math.max(0.001, vis));
    }

    this.superTornado.position.set(0, 0, -4);
    this.superTornado.scale.setScalar(Math.max(0.001, superP));
    this.superTornado.rotation.y += dt * 4.2;

    // 14-23s: Defender lifted inside eye of the storm while Zephyros dashes at supersonic speeds slashing from every angle!
    const liftY = smoothstep(11, 15, t) * 18 * (1 - smoothstep(23.2, 25.5, t));
    this.defender.root.position.set(Math.sin(t * 7) * 0.8 * (liftY > 1 ? 1 : 0), liftY, -4);
    this.defender.root.rotation.set(liftY > 2 ? t * 2.2 : 0, t * 3.1, 0);

    if (t >= 14.5 && t < 23.0) {
      const dashIdx = Math.floor((t - 14.5) * 3.2);
      if (dashIdx > this.slashCueCount && dashIdx <= 10) {
        this.slashCueCount = dashIdx;
        soundSynth.playPrimordialElementSfx('zephyros', 'cast');
      }
      const ang = t * 14.0;
      this.attacker.root.position.set(Math.cos(ang) * 7.5, liftY + Math.sin(ang * 1.5) * 3.2, -4 + Math.sin(ang) * 7.5);
      this.attacker.root.lookAt(0, liftY, -4);
    } else {
      this.attacker.root.position.set(0, t < 14.5 ? 2.5 : 0, 12);
      this.attacker.root.rotation.set(0, Math.PI, 0);
    }

    // Wind slash VFX
    const slashAlpha = t >= 14.5 && t < 23.5 ? 0.82 : 0;
    for (let i = 0; i < this.slashRings.length; i++) {
      const sr = this.slashRings[i];
      sr.position.set(0, liftY + ((i % 5) - 2) * 1.4, -4);
      sr.rotation.set(i * 0.8 + t * 8, i * 1.3 - t * 6, i * 0.5);
      (sr.material as THREE.MeshBasicMaterial).opacity = slashAlpha * (0.4 + 0.6 * Math.abs(Math.sin(t * 14 + i)));
    }

    // 22.8s Final vertical vacuum slice -> exact 35% Max HP once
    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('zephyros', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 25.5) {
      this.defender.root.position.set(0, 0, -4);
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.48;
    }

    const shake = t >= 22.6 && t < 25.0 ? 1.1 : t >= 14.5 && t < 22.6 ? 0.25 : 0;
    if (t < 6) {
      _vCam.set(4.5, 3.6, 18);
      _vLook.set(0, 3.4, 12);
    } else if (t < 14.5) {
      const p = (t - 6) / 8.5;
      _vCam.set(Math.sin(p * 1.8) * 32, 16 + p * 18, 46 + p * 14);
      _vLook.set(0, 14, -4);
    } else if (t < 24.5) {
      const a = (t - 14.5) * 1.1;
      _vCam.set(Math.cos(a) * 15, liftY + 2.5, -4 + Math.sin(a) * 15);
      _vLook.set(0, liftY, -4);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(18, 6.2, p), THREE.MathUtils.lerp(14, 2.5, p), THREE.MathUtils.lerp(24, 19, p));
      _vLook.set(0, 2.2, THREE.MathUtils.lerp(-4, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 15 && t < 23.5 ? 62 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.6 ? (1 - (t - 22.8) / 0.8) * 0.92 : 0;
    this.hudEffects.speedLinesAlpha = t >= 14.5 && t < 23.5 ? 0.85 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 25.5 ? 0.36 : 0.1;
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
// 6. ZEPHYROS U2 — JULGAMENTO ATMOSFÉRICO (32s · 45% · Santuário Acima das Nuvens)
// ============================================================================
export class ZephyrosJulgamentoAtmosfericoCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#7dd3fc');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly pressureSphere = new THREE.Group();
  private readonly pressureShells: THREE.Mesh[] = [];
  private readonly floatingIslands: THREE.Mesh[] = [];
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

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#0284c7'], [0.55, '#38bdf8'], [1, '#e0f2fe']], '#ffffff', 0.32);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#bae6fd', 0.0028);
    scene.add(this.root);

    const rockTex = createProceduralRockTextures(budget.texSub, { base: '#cbd5e1', vein: '#38bdf8', strata: '#94a3b8', crack: '#64748b' });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);
    const islandMat = new THREE.MeshStandardMaterial({ map: rockTex.map, roughness: 0.72 });
    this.disposables.push(islandMat);

    // Central Sanctuary Floating Platform above infinite cloud sea
    const mainPlat = new THREE.Mesh(new THREE.CylinderGeometry(20, 12, 6, 20), islandMat);
    mainPlat.position.y = -3.1;
    this.root.add(mainPlat);
    this.disposables.push(mainPlat.geometry);

    const cloudMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.8 });
    const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), cloudMat);
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.position.y = -24;
    this.root.add(cloudSea);
    this.disposables.push(cloudMat, cloudSea.geometry);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 34 + (i % 3) * 14;
      const isl = new THREE.Mesh(createSculptedRockGeometry(4.5 + (i % 3) * 2, 1, 50 + i), islandMat);
      isl.scale.set(1.4, 0.7, 1.4);
      isl.position.set(Math.cos(a) * r, -6 + (i % 4) * 7, Math.sin(a) * r);
      this.root.add(isl);
      this.floatingIslands.push(isl);
      this.disposables.push(isl.geometry);
    }

    const hemi = new THREE.HemisphereLight('#ffffff', '#38bdf8', 1.45);
    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.position.set(30, 60, 20);
    this.root.add(hemi, sun);

    // Giant Translucent Refracting Atmospheric Pressure Sphere!
    for (let i = 0; i < 3; i++) {
      const sGeo = new THREE.IcosahedronGeometry(10 - i * 2.2, 3);
      const sMat = new THREE.MeshStandardMaterial({
        color: i === 2 ? '#ffffff' : '#7dd3fc',
        emissive: '#38bdf8',
        emissiveIntensity: 0.65 + i * 0.45,
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.34 + i * 0.14,
        wireframe: i === 0,
      });
      const m = new THREE.Mesh(sGeo, sMat);
      this.pressureSphere.add(m);
      this.pressureShells.push(m);
      this.disposables.push(sGeo, sMat);
    }
    this.pressureSphere.scale.setScalar(0.01);
    this.root.add(this.pressureSphere);

    soundSynth.playPrimordialRoar('zephyros', 1.25);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    const floatY = 12 * smoothstep(2, 8, t) * (1 - smoothstep(26, 30.5, t));
    this.attacker.root.position.set(0, floatY, 10);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -4);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 4 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // Floating platforms drift upward gently
    for (let i = 0; i < this.floatingIslands.length; i++) {
      this.floatingIslands[i].position.y += Math.sin(t * 1.4 + i) * dt * 0.8;
    }

    // 5-17s: Colossal atmospheric pressure sphere forms above defender, then compresses violently (18-23s)!
    const formP = smoothstep(5, 16.5, t);
    const crushP = smoothstep(18.5, 22.8, t);
    const burstP = smoothstep(22.8, 28, t);

    const spScale = THREE.MathUtils.lerp(0.01, 1.55, formP) * THREE.MathUtils.lerp(1.0, 0.22, crushP) * (1 + burstP * 6.0);
    this.pressureSphere.position.set(0, THREE.MathUtils.lerp(22, 1.8, crushP), -4);
    this.pressureSphere.scale.setScalar(Math.max(0.01, spScale));
    this.pressureSphere.rotation.y += dt * (2.5 + crushP * 10);
    this.pressureSphere.rotation.x += dt * 1.6;

    for (let i = 0; i < this.pressureShells.length; i++) {
      (this.pressureShells[i].material as THREE.MeshStandardMaterial).opacity =
        burstP > 0 ? Math.max(0, (1 - burstP) * 0.65) : 0.34 + i * 0.14;
    }

    this.attacker.leftShoulder.rotation.x = -2.2 + crushP * 1.4;
    this.attacker.rightShoulder.rotation.x = -2.2 + crushP * 1.4;

    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('zephyros', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.8) {
      this.defender.pelvis.position.y = 0.24;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    const shake = t >= 22.6 && t < 25.5 ? (1 - (t - 22.6) / 2.9) * 1.35 : 0;
    if (t < 6) {
      _vCam.set(4.5, 3 + floatY * 0.5, 18);
      _vLook.set(0, 2.5 + floatY, 10);
    } else if (t < 18.5) {
      const p = (t - 6) / 12.5;
      _vCam.set(Math.sin(p * 1.6) * 26, 12 + p * 12, 34);
      _vLook.set(0, 14, -4);
    } else if (t < 24.2) {
      _vCam.set(18, 9, 16);
      _vLook.set(0, 3, -4);
    } else {
      const p = clamp01((t - 24.2) / 7.8);
      _vCam.set(THREE.MathUtils.lerp(24, 6.2, p), THREE.MathUtils.lerp(16, 2.6, p), THREE.MathUtils.lerp(26, 18, p));
      _vLook.set(0, 2.2, THREE.MathUtils.lerp(-4, 10, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.5 && t < 24.5 ? 64 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.7 ? (1 - (t - 22.8) / 0.9) * 0.95 : 0;
    this.hudEffects.speedLinesAlpha = t >= 18.5 && t < 23.4 ? 0.78 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26 ? 0.4 : 0.1;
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
// 7. THALASS U1 — LEVIATÃ ABISSAL (32s · 40% Max HP · Oceano das Profundezas)
// ============================================================================
export class ThalassLeviataAbissalCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#0284c7');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly leviathan: SculptedColossusHandle;
  private readonly oceanMesh: THREE.Mesh;
  private readonly splashRing: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private impactDone = false;
  private breachRoarDone = false;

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

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#020c14'], [0.55, '#082f49'], [1, '#0369a1']], '#38bdf8', 0.25);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#062033', 0.0048);
    scene.add(this.root);

    // Stormy Oceano das Profundezas water surface
    const seaGeo = new THREE.PlaneGeometry(320, 320, 44, 44);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#07354d',
      emissive: '#022c43',
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.65,
    });
    this.oceanMesh = new THREE.Mesh(seaGeo, seaMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.root.add(this.oceanMesh);
    this.disposables.push(seaGeo, seaMat);

    const hemi = new THREE.HemisphereLight('#7dd3fc', '#031521', 1.3);
    const key = new THREE.DirectionalLight('#bae6fd', 2.4);
    key.position.set(20, 50, 30);
    this.root.add(hemi, key);

    // 120m Colossal Prehistoric Abyssal Leviathan!
    this.leviathan = buildPrimordialAbyssLeviathan120m(quality);
    this.leviathan.group.position.set(0, -45, -70);
    this.root.add(this.leviathan.group);

    const spGeo = new THREE.RingGeometry(4, 14, 48);
    const spMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.splashRing = new THREE.Mesh(spGeo, spMat);
    this.splashRing.rotation.x = -Math.PI / 2;
    this.splashRing.position.y = 0.35;
    this.root.add(this.splashRing);
    this.disposables.push(spGeo, spMat);

    soundSynth.playPrimordialRoar('thalass', 1.25);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    // Animate ocean waves
    const pos = this.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(x * 0.08 + t * 2.2) * 1.15 + Math.cos(y * 0.09 - t * 1.8) * 1.05);
    }
    pos.needsUpdate = true;

    this.attacker.root.position.set(0, 1.2, 14);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0.8, -6);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 120m Leviathan choreography: breaches from the deep (5-14s), arches over the ocean (14-19s), lunges & crushes defender (19-23s)
    if (t < 14) {
      const p = smoothstep(4.5, 14, t);
      this.leviathan.group.position.set(Math.sin(p * 1.5) * 24, THREE.MathUtils.lerp(-42, 22, p), THREE.MathUtils.lerp(-80, -32, p));
      this.leviathan.group.lookAt(0, 14, 0);
    } else if (t < 19.5) {
      const p = (t - 14) / 5.5;
      this.leviathan.group.position.set(Math.cos(p * Math.PI) * 26, 22 + Math.sin(p * Math.PI) * 12, THREE.MathUtils.lerp(-32, -24, p));
      this.leviathan.group.lookAt(0, 1, -6);
    } else {
      const lungeP = smoothstep(19.5, 22.8, t);
      const submergeP = smoothstep(24.5, 31, t);
      this.leviathan.group.position.set(
        0,
        THREE.MathUtils.lerp(22, 3.2, lungeP) - submergeP * 38,
        THREE.MathUtils.lerp(-24, -12, lungeP) - submergeP * 35,
      );
      this.leviathan.group.lookAt(0, 0.5, -6);
    }
    this.leviathan.update(t, 1.0, t > 18 && t < 24 ? 0.65 : 0.25);

    if (t >= 11.5 && !this.breachRoarDone) {
      this.breachRoarDone = true;
      soundSynth.playPrimordialRoar('thalass', 1.45);
    }

    if (t >= 22.6 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('thalass', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 22.6) {
      this.defender.pelvis.position.y = 0.25;
      this.defender.pelvis.rotation.x = -Math.PI * 0.48;
    }

    const spP = smoothstep(22.4, 28, t);
    this.splashRing.position.set(0, 0.6, -6);
    this.splashRing.scale.setScalar(1 + spP * 26);
    (this.splashRing.material as THREE.MeshBasicMaterial).opacity = spP > 0 ? (1 - spP) * 0.9 : 0;

    const shake = t >= 22.4 && t < 25.5 ? (1 - (t - 22.4) / 3.1) * 1.4 : 0;
    if (t < 6) {
      _vCam.set(5, 3.4, 21);
      _vLook.set(0, 3.0, 14);
    } else if (t < 19) {
      const p = (t - 6) / 13;
      _vCam.set(Math.sin(p * 1.4) * 34, 14 + p * 12, 42);
      _vLook.copy(this.leviathan.group.position).multiplyScalar(0.55);
    } else if (t < 24.5) {
      _vCam.set(24, 11, 18);
      _vLook.set(0, 3.5, -6);
    } else {
      const p = clamp01((t - 24.5) / 7.5);
      _vCam.set(THREE.MathUtils.lerp(24, 6.4, p), THREE.MathUtils.lerp(14, 3.2, p), THREE.MathUtils.lerp(28, 21, p));
      _vLook.set(0, 2.5, THREE.MathUtils.lerp(-6, 14, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.2 && t < 24.5 ? 62 : 50;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.6 && t < 23.4 ? (1 - (t - 22.6) / 0.8) * 0.9 : 0;
    this.hudEffects.speedLinesAlpha = t >= 19.5 && t < 23.2 ? 0.68 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26 ? 0.42 : 0.12;
    this.hudEffects.fadeBlackAlpha = t < 0.7 ? 1 - t / 0.7 : t > 31.1 ? (t - 31.1) / 0.9 : 0;
  }

  public dispose(): void {
    this.leviathan.dispose();
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}

// ============================================================================
// 8. THALASS U2 — PRESSÃO DAS PROFUNDEZAS (32s · 50% · Abismo Oceânico)
// ============================================================================
export class ThalassPressaoProfundezasCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#0369a1');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly crushSphere = new THREE.Group();
  private readonly bubbles: THREE.InstancedMesh;
  private readonly shockWave: THREE.Mesh;
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];
  private readonly dummy = new THREE.Object3D();
  private readonly bubbleCount: number;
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
    this.bubbleCount = Math.min(220, Math.floor(budget.debrisCount * 0.4));
    this.origBg = scene.background;
    this.origFog = scene.fog;
    callbacks.setOriginalArenaVisible?.(false);

    const skyTex = createAtmosphericSkyTexture(budget.texSub, Math.max(128, Math.round(budget.texSub * 0.5)), [[0, '#01080f'], [0.55, '#041d2e'], [1, '#074363']], '#0ea5e9', 0.22);
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#031524', 0.0085);
    scene.add(this.root);

    // Deep Abyssal Ocean Trench floor with bioluminescent vents
    const trenchTex = createProceduralRockTextures(budget.texSub, { base: '#0b2533', vein: '#38bdf8', strata: '#071a24', crack: '#041017' });
    this.disposables.push(trenchTex.map, trenchTex.bumpMap, trenchTex.roughnessMap);
    const trenchMat = new THREE.MeshStandardMaterial({ map: trenchTex.map, roughness: 0.78 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), trenchMat);
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);
    this.disposables.push(trenchMat, floor.geometry);

    const hemi = new THREE.HemisphereLight('#38bdf8', '#020b12', 1.15);
    const point = new THREE.PointLight('#0ea5e9', 6, 60);
    point.position.set(0, 14, 0);
    this.root.add(hemi, point);

    // Refracting Deep-Sea Crushing Sphere around the opponent
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.IcosahedronGeometry(9.5 - i * 2.1, 3);
      const mat = new THREE.MeshStandardMaterial({
        color: i === 2 ? '#0284c7' : '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.75 + i * 0.4,
        roughness: 0.06,
        metalness: 0.35,
        transparent: true,
        opacity: 0.38 + i * 0.14,
      });
      const m = new THREE.Mesh(geo, mat);
      this.crushSphere.add(m);
      this.disposables.push(geo, mat);
    }
    this.crushSphere.position.set(0, 4.5, -4);
    this.crushSphere.scale.setScalar(0.01);
    this.root.add(this.crushSphere);

    // Rising deep-sea bioluminescent bubbles
    const bGeo = new THREE.SphereGeometry(0.28, 6, 5);
    const bMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.65 });
    this.bubbles = new THREE.InstancedMesh(bGeo, bMat, this.bubbleCount);
    this.root.add(this.bubbles);
    this.disposables.push(bGeo, bMat);

    const wGeo = new THREE.RingGeometry(1.5, 5.5, 48);
    const wMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockWave = new THREE.Mesh(wGeo, wMat);
    this.shockWave.rotation.x = -Math.PI / 2;
    this.shockWave.position.set(0, 0.35, -4);
    this.root.add(this.shockWave);
    this.disposables.push(wGeo, wMat);

    soundSynth.playPrimordialRoar('thalass', 1.3);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 12);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    const suspendedY = smoothstep(4, 10, t) * 4.2 * (1 - smoothstep(23.5, 26, t));
    this.defender.root.position.set(0, suspendedY, -4);
    this.defender.root.rotation.set(0, 0, 0);

    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t > 3 && t < 24 ? 'cast' : 'idle', t, dt);
    }

    // 4-16s: Enormous deep-sea sphere traps opponent -> 16-22.8s: Thalass closes fist and implodes the sphere!
    const formP = smoothstep(4, 14, t);
    const crushP = smoothstep(15.5, 22.8, t);
    const burstP = smoothstep(22.8, 28, t);

    const spScale = THREE.MathUtils.lerp(0.01, 1.45, formP) * THREE.MathUtils.lerp(1.0, 0.14, Math.pow(crushP, 1.6)) * (1 + burstP * 8);
    this.crushSphere.position.set(0, suspendedY + 1.2, -4);
    this.crushSphere.scale.setScalar(Math.max(0.01, spScale));
    this.crushSphere.rotation.y += dt * (1.8 + crushP * 8);

    this.attacker.rightShoulder.rotation.x = -1.45;
    this.attacker.leftShoulder.rotation.x = -1.45;

    for (let i = 0; i < this.bubbleCount; i++) {
      const a = hash1(i * 17) * Math.PI * 2;
      const r = 4 + hash1(i * 23) * 28;
      const y = ((hash1(i * 31) * 24 + t * 2.4) % 24);
      this.dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r - 4);
      this.dummy.scale.setScalar(0.5 + hash1(i * 41) * 1.4);
      this.dummy.updateMatrix();
      this.bubbles.setMatrixAt(i, this.dummy.matrix);
    }
    this.bubbles.instanceMatrix.needsUpdate = true;

    if (t >= 22.8 && !this.impactDone) {
      this.impactDone = true;
      soundSynth.playPrimordialElementSfx('thalass', 'impact');
      this.callbacks.onImpactApplyDamage();
    }

    if (t >= 24.5) {
      this.defender.pelvis.position.y = 0.24;
      this.defender.pelvis.rotation.x = -Math.PI * 0.49;
    }

    this.shockWave.scale.setScalar(1 + burstP * 26);
    (this.shockWave.material as THREE.MeshBasicMaterial).opacity = burstP > 0 ? (1 - burstP) * 0.92 : 0;

    const shake = t >= 22.6 && t < 25.5 ? (1 - (t - 22.6) / 2.9) * 1.45 : crushP * 0.22;
    if (t < 6) {
      _vCam.set(4.5, 2.8, 19);
      _vLook.set(0, 2.5, 12);
    } else if (t < 23.8) {
      const a = (t - 6) * 0.35;
      _vCam.set(Math.sin(a) * 18, 6.5 + Math.cos(a) * 3, 14 + Math.cos(a) * 8);
      _vLook.set(0, suspendedY + 1.2, -4);
    } else {
      const p = clamp01((t - 23.8) / 8.2);
      _vCam.set(THREE.MathUtils.lerp(20, 6.2, p), THREE.MathUtils.lerp(12, 2.8, p), THREE.MathUtils.lerp(24, 19, p));
      _vLook.set(0, 2.4, THREE.MathUtils.lerp(-4, 12, p));
    }

    this.camera.position.set(_vCam.x + (Math.random() - 0.5) * shake, _vCam.y + (Math.random() - 0.5) * shake, _vCam.z);
    this.camera.lookAt(_vLook);
    this.camera.fov = t >= 22.6 && t < 24.5 ? 62 : 48;
    this.camera.updateProjectionMatrix();

    this.hudEffects.flashAlpha = t >= 22.8 && t < 23.6 ? (1 - (t - 22.8) / 0.8) * 0.92 : 0;
    this.hudEffects.speedLinesAlpha = t >= 19 && t < 23.2 ? 0.72 : 0;
    this.hudEffects.radialTintAlpha = t >= 22 && t < 26 ? 0.44 : 0.14;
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
