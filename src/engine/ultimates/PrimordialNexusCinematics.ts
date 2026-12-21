import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  animatePrimordialDemonRig,
  buildPrimordialDemonRig,
} from '../primordialDemonsRig';
import {
  buildNexusPrimordialSpear80m,
  type PrimordialSpear80mHandle,
} from '../nexusReworkRig';
import {
  PRIMORDIAL_DEMONS_META,
  SIX_DEMON_IDS,
} from '../primordialDemonsData';
import { soundSynth } from '../soundSynth';
import {
  clamp01,
  createAtmosphericSkyTexture,
  createProceduralRockTextures,
  createSculptedRockGeometry,
  ElementalCinematicCallbacks,
  ElementalCinematicHudEffects,
  getElementalQualityBudget,
  resetRigJoints,
  smoothstep,
} from './ElementalCinematicShared';

const _vCam = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vTmp = new THREE.Vector3();

function makeDefaultHudEffects(color: string): ElementalCinematicHudEffects {
  return {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0.28,
    fadeBlackAlpha: 0,
    radialTintAlpha: 0,
    radialTintColor: color,
    chromaticGhostAlpha: 0,
  };
}

function createTinyShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ============================================================================
// SUPERATAQUE 1 — CATACLISMO DOS SEIS ELEMENTOS (32s · 75% Max HP · Lv.1)
// Exclusive Scenario: PLANETA PRIMORDIAL
// 0-3s: Chest Core -> Face -> Eyes -> "Contemple o verdadeiro poder da natureza."
// 3-6s: Arena shatters -> aerial reveal of Planeta Primordial
// 6-10s (Terra): 6 irregular geological/crystal mountains prison
// 10-14s (Planta): Black roots, thorns & crimson flowers weave between mountains
// 14-18s (Água): Colossal 3D tsunami wave floods the prison
// 18-21s (Ar): Colossal spiraling tornado lifts water, rock & leaves skyward
// 21-24s (Raio): 6 branching 3D violet lightning bolts electrify prison
// 24-27s (Fogo): Magma pours down mountains merging into unstable plasma
// 27-30s (Cataclismo): Both fists close -> slow-mo 6-element detonation (75% ONCE at 27.8s)
// 30-32s (Retorno): Cold emotionless face close-up -> manifestations return
// ============================================================================
export class NexusConvergenciaSeisElementosCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#a855f7');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];

  private readonly arenaShards: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3; rot: THREE.Vector3 }> = [];
  private readonly planetGroup = new THREE.Group();
  private readonly mountains: Array<{ group: THREE.Group; baseAngle: number; targetY: number }> = [];
  private readonly roots: THREE.Mesh[] = [];
  private readonly flowers: THREE.Mesh[] = [];
  private readonly oceanWall: THREE.Mesh;
  private readonly oceanPool: THREE.Mesh;
  private readonly tornadoGroup = new THREE.Group();
  private readonly tornadoRings: THREE.Mesh[] = [];
  private readonly tornadoDebris: THREE.Mesh[] = [];
  private readonly lightningBolts: THREE.Line[] = [];
  private readonly magmaStreams: THREE.Mesh[] = [];
  private readonly plasmaCore: THREE.Mesh;
  private readonly shockwaves: THREE.Mesh[] = [];
  private readonly stormLight: THREE.PointLight;
  private readonly keyLight: THREE.DirectionalLight;

  private impactDone = false;
  private lastCue = -1;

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

    const skyTex = createAtmosphericSkyTexture(
      budget.texSub,
      Math.max(128, Math.round(budget.texSub * 0.5)),
      [
        [0, '#070512'],
        [0.42, '#1e1038'],
        [0.78, '#4c1d4b'],
        [1, '#7c2d12'],
      ],
      '#c084fc',
      0.32,
      64,
    );
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#130b24', 0.0038);
    scene.add(this.root);

    // Lighting
    const hemi = new THREE.HemisphereLight('#e9d5ff', '#1c1026', 1.25);
    this.keyLight = new THREE.DirectionalLight('#fff5e6', 2.4);
    this.keyLight.position.set(28, 60, 32);
    this.stormLight = new THREE.PointLight('#c084fc', 0, 140);
    this.stormLight.position.set(0, 26, -8);
    this.root.add(hemi, this.keyLight, this.stormLight);

    // Base Planeta Primordial terrain (massive cracked basalt expanse + distant horizon peaks)
    const rockTex = createProceduralRockTextures(budget.texSub, {
      base: '#221d28',
      vein: '#7c3aed',
      strata: '#14101a',
      crack: '#09070d',
    });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);

    const groundMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.14,
      roughness: 0.78,
      metalness: 0.2,
    });
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(115, 130, 5, 40), groundMat);
    ground.position.y = -2.5;
    this.planetGroup.add(ground);
    this.disposables.push(groundMat, ground.geometry);

    // Distant primordial horizon crags
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: '#1b1424',
      emissive: '#3b0764',
      emissiveIntensity: 0.25,
      roughness: 0.85,
      flatShading: true,
    });
    this.disposables.push(ridgeMat);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 76 + (i % 3) * 14;
      const geo = createSculptedRockGeometry(12 + (i % 4) * 5, 1, 100 + i * 7);
      const ridge = new THREE.Mesh(geo, ridgeMat);
      ridge.scale.set(1.2, 2.2 + (i % 3) * 0.7, 1.0);
      ridge.position.set(Math.cos(a) * dist, 8 + (i % 3) * 5, Math.sin(a) * dist);
      this.planetGroup.add(ridge);
      this.disposables.push(geo);
    }
    this.root.add(this.planetGroup);

    // Shattering original arena shards (3-6s transition)
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#9333ea',
      emissiveIntensity: 0.45,
      roughness: 0.55,
      flatShading: true,
    });
    this.disposables.push(shardMat);
    const shardCount = quality === 'low' ? 14 : 24;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const r = 4 + (i % 4) * 3.8;
      const geo = new THREE.OctahedronGeometry(1.1 + (i % 3) * 0.55, 0);
      const mesh = new THREE.Mesh(geo, shardMat);
      mesh.scale.set(1.6, 0.35, 1.4);
      mesh.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
      this.root.add(mesh);
      this.arenaShards.push({
        mesh,
        dir: new THREE.Vector3(Math.cos(a), 0.45 + (i % 3) * 0.25, Math.sin(a)),
        rot: new THREE.Vector3(1.5 + (i % 3), 2.1, 1.2),
      });
      this.disposables.push(geo);
    }

    // 6-10s TERRA: 6 Irregular Geological/Crystal Mountains surrounding Defender (0, 0, -8)
    const mountainMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      color: '#3b302a',
      emissive: '#78350f',
      emissiveIntensity: 0.32,
      roughness: 0.84,
      flatShading: true,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 1.4,
      roughness: 0.22,
      flatShading: true,
    });
    this.disposables.push(mountainMat, crystalMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      const mg = new THREE.Group();
      const mGeo = createSculptedRockGeometry(5.6, 1, 200 + i * 19);
      const mMesh = new THREE.Mesh(mGeo, mountainMat);
      mMesh.scale.set(1.05, 3.4, 0.95);
      mg.add(mMesh);

      // Embedded glowing geological crystals jutting from each mountain
      for (let c = 0; c < 3; c++) {
        const cGeo = new THREE.ConeGeometry(0.95, 5.2, 5);
        const crys = new THREE.Mesh(cGeo, crystalMat);
        crys.position.set((c - 1) * 1.9, 5 + c * 2.4, 2.2);
        crys.rotation.set(0.38, c, (c - 1) * 0.42);
        mg.add(crys);
        this.disposables.push(cGeo);
      }

      mg.position.set(Math.cos(a) * 14.5, -26, -8 + Math.sin(a) * 14.5);
      mg.lookAt(0, -14, -8);
      this.root.add(mg);
      this.mountains.push({ group: mg, baseAngle: a, targetY: 8.5 });
      this.disposables.push(mGeo);
    }

    // 10-14s PLANTA: Black primordial roots, thorns & crimson demon flowers weaving between mountains
    const rootMat = new THREE.MeshStandardMaterial({
      color: '#111910',
      emissive: '#15803d',
      emissiveIntensity: 0.35,
      roughness: 0.85,
    });
    const crimsonFlowerMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#991b1b',
      emissiveIntensity: 1.25,
      roughness: 0.35,
      flatShading: true,
    });
    this.disposables.push(rootMat, crimsonFlowerMat);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 18, -1, -8 + Math.sin(a) * 18),
        new THREE.Vector3(Math.cos(a + 0.35) * 10.5, 4 + (i % 3) * 3, -8 + Math.sin(a + 0.35) * 10.5),
        new THREE.Vector3(Math.cos(a + 0.85) * 4.2, 2.5 + (i % 4) * 2.2, -8 + Math.sin(a + 0.85) * 4.2),
        new THREE.Vector3(Math.cos(a + 1.35) * 1.4, 1.8 + (i % 2) * 1.4, -8 + Math.sin(a + 1.35) * 1.4),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const rGeo = new THREE.TubeGeometry(curve, 18, 0.55, 5, false);
      const rMesh = new THREE.Mesh(rGeo, rootMat);
      rMesh.scale.setScalar(0.001);
      this.root.add(rMesh);
      this.roots.push(rMesh);
      this.disposables.push(rGeo);

      if (i % 2 === 0) {
        const fGeo = new THREE.OctahedronGeometry(1.15, 0);
        const flower = new THREE.Mesh(fGeo, crimsonFlowerMat);
        flower.position.copy(pts[2]);
        flower.scale.setScalar(0.001);
        this.root.add(flower);
        this.flowers.push(flower);
        this.disposables.push(fGeo);
      }
    }

    // 14-18s ÁGUA: Colossal 3D Tsunami Wall & Rising Flooded Abyssal Pool inside prison
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      emissive: '#0369a1',
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.35,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const wallGeo = new THREE.CylinderGeometry(13.5, 15.5, 22, 24, 4, true, 0, Math.PI * 1.25);
    this.oceanWall = new THREE.Mesh(wallGeo, oceanMat);
    this.oceanWall.position.set(0, -24, -8);
    this.root.add(this.oceanWall);

    const poolGeo = new THREE.CylinderGeometry(14.2, 14.2, 1.2, 28);
    this.oceanPool = new THREE.Mesh(poolGeo, oceanMat);
    this.oceanPool.position.set(0, -2, -8);
    this.root.add(this.oceanPool);
    this.disposables.push(oceanMat, wallGeo, poolGeo);

    // 18-21s AR: Colossal Spiraling 3D Tornado wrapping the prison + lifted rocks/water/leaves
    this.tornadoGroup.position.set(0, 0, -8);
    const windMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(windMat);
    for (let i = 0; i < 10; i++) {
      const u = i / 9;
      const rGeo = new THREE.TorusGeometry(6 + u * 16, 0.55 + u * 0.45, 5, 24, Math.PI * 1.55);
      const ring = new THREE.Mesh(rGeo, windMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.5 + u * 34;
      this.tornadoGroup.add(ring);
      this.tornadoRings.push(ring);
      this.disposables.push(rGeo);
    }
    const debrisMat = new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#38bdf8', emissiveIntensity: 0.65, flatShading: true });
    this.disposables.push(debrisMat);
    for (let i = 0; i < 24; i++) {
      const dGeo = new THREE.TetrahedronGeometry(0.65 + (i % 3) * 0.35, 0);
      const deb = new THREE.Mesh(dGeo, debrisMat);
      deb.visible = false;
      this.tornadoGroup.add(deb);
      this.tornadoDebris.push(deb);
      this.disposables.push(dGeo);
    }
    this.root.add(this.tornadoGroup);

    // 21-24s RAIO: 6 Branching 3D Violet Lightning Bolts striking down into the prison
    const boltMat = new THREE.LineBasicMaterial({ color: '#f3e8ff' });
    this.disposables.push(boltMat);
    for (let i = 0; i < 6; i++) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 14; k++) {
        pts.push(new THREE.Vector3(0, 56 - k * 4.2, -8));
      }
      const bGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(bGeo, boltMat);
      line.visible = false;
      this.root.add(line);
      this.lightningBolts.push(line);
      this.disposables.push(bGeo);
    }

    // 24-27s FOGO: Magma streams pouring from the 6 mountains + Superheated Plasma Mass
    const magmaMat = new THREE.MeshStandardMaterial({
      color: '#ff4500',
      emissive: '#ffaa00',
      emissiveIntensity: 2.6,
      roughness: 0.15,
    });
    this.disposables.push(magmaMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 13.5, 16, -8 + Math.sin(a) * 13.5),
        new THREE.Vector3(Math.cos(a) * 7.2, 8.5, -8 + Math.sin(a) * 7.2),
        new THREE.Vector3(0, 4.2, -8),
      ]);
      const mGeo = new THREE.TubeGeometry(curve, 14, 0.72, 6, false);
      const stream = new THREE.Mesh(mGeo, magmaMat);
      stream.visible = false;
      this.root.add(stream);
      this.magmaStreams.push(stream);
      this.disposables.push(mGeo);
    }

    const pGeo = new THREE.IcosahedronGeometry(1, 2);
    const pMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.plasmaCore = new THREE.Mesh(pGeo, pMat);
    this.plasmaCore.position.set(0, 4.5, -8);
    this.root.add(this.plasmaCore);
    this.disposables.push(pGeo, pMat);

    // 27-30s CATACLISMO: 6 Concentric Elemental Detonation Shockwaves
    const sixCols = ['#f59e0b', '#22c55e', '#0284c7', '#e0f2fe', '#a855f7', '#ff4500'];
    for (let i = 0; i < 6; i++) {
      const sGeo = new THREE.TorusGeometry(2.5, 0.65, 8, 36);
      const sMat = new THREE.MeshBasicMaterial({
        color: sixCols[i],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sw = new THREE.Mesh(sGeo, sMat);
      sw.position.set(0, 3.2 + i * 0.8, -8);
      sw.rotation.x = Math.PI / 2 + (i - 2.5) * 0.14;
      this.root.add(sw);
      this.shockwaves.push(sw);
      this.disposables.push(sGeo, sMat);
    }

    soundSynth.playPrimordialRoar('nexus', 1.2);
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    this.attacker.root.position.set(0, 0, 16);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -8);
    this.defender.root.rotation.set(0, 0, 0);

    const nx = this.attacker.primordialRig?.nexusRework;
    if (nx) {
      if (t < 6) nx.activeElement = 'convergence';
      else if (t < 10) { nx.activeElement = 'earth'; nx.earthExpand = 1.0; }
      else if (t < 14) { nx.activeElement = 'plant'; nx.plantExpand = 1.0; }
      else if (t < 18) { nx.activeElement = 'water'; nx.waterSheen = 1.0; }
      else if (t < 21) { nx.activeElement = 'air'; nx.airFlow = 1.0; }
      else if (t < 24) { nx.activeElement = 'lightning'; nx.lightningSurge = 1.0; }
      else if (t < 27) { nx.activeElement = 'fire'; nx.fireFlare = 1.0; }
      else { nx.activeElement = 'convergence'; nx.fireFlare = 0.8; nx.lightningSurge = 0.8; }
    }
    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t >= 3 && t < 29.5 ? 'cast' : 'idle', t, dt);
    }

    // Audio & Elemental Stage Cues
    const cue =
      t < 3 ? 0 : t < 6 ? 1 : t < 10 ? 2 : t < 14 ? 3 : t < 18 ? 4 : t < 21 ? 5 : t < 24 ? 6 : t < 27 ? 7 : t < 30 ? 8 : 9;
    if (cue !== this.lastCue) {
      this.lastCue = cue;
      if (cue === 1) soundSynth.playPrimordialElementSfx('nexus', 'convergence');
      else if (cue === 2) soundSynth.playPrimordialElementSfx('gorath', 'impact');
      else if (cue === 3) soundSynth.playPrimordialElementSfx('sylvar', 'cast');
      else if (cue === 4) soundSynth.playPrimordialElementSfx('thalass', 'cast');
      else if (cue === 5) soundSynth.playPrimordialElementSfx('zephyros', 'cast');
      else if (cue === 6) soundSynth.playPrimordialElementSfx('raikron', 'impact');
      else if (cue === 7) soundSynth.playPrimordialElementSfx('ignar', 'cast');
      else if (cue === 8) soundSynth.playPrimordialElementSfx('nexus', 'impact');
    }

    // 3-6s: Shattering original arena shards flying outward
    const shatterP = smoothstep(3.0, 6.0, t);
    for (const s of this.arenaShards) {
      s.mesh.visible = t < 6.4;
      s.mesh.position.addScaledVector(s.dir, shatterP * dt * 26);
      s.mesh.rotation.x += s.rot.x * dt * (0.2 + shatterP * 3);
      s.mesh.rotation.y += s.rot.y * dt * (0.2 + shatterP * 3);
    }

    // 6-10s TERRA: 6 Mountains erupt around Defender (and collapse inward at 27-29s!)
    const mountRise = smoothstep(6.0, 9.2, t);
    const collapseP = smoothstep(27.0, 28.4, t);
    for (let i = 0; i < this.mountains.length; i++) {
      const m = this.mountains[i];
      const rad = THREE.MathUtils.lerp(14.5, 2.2, collapseP);
      const yPos = THREE.MathUtils.lerp(-26, m.targetY, mountRise) - collapseP * 4.5;
      m.group.position.set(Math.cos(m.baseAngle) * rad, yPos, -8 + Math.sin(m.baseAngle) * rad);
      m.group.visible = t >= 5.8 && t < 30.2;
    }

    // 10-14s PLANTA: Black roots, thorns & red flowers weave inward
    const rootGrow = smoothstep(10.0, 13.4, t);
    const rootFade = 1 - smoothstep(28.5, 30.2, t);
    for (let i = 0; i < this.roots.length; i++) {
      const local = clamp01(rootGrow * 1.4 - (i / this.roots.length) * 0.4) * rootFade;
      this.roots[i].scale.setScalar(Math.max(0.001, local));
    }
    for (let i = 0; i < this.flowers.length; i++) {
      const flScale = smoothstep(11.4, 13.8, t) * rootFade;
      this.flowers[i].scale.setScalar(Math.max(0.001, flScale));
      this.flowers[i].rotation.y = t * 1.4 + i;
    }

    // 14-18s ÁGUA: Colossal 3D Tsunami floods inside mountain prison
    const waveSurge = smoothstep(14.0, 17.5, t);
    const waterActive = t >= 13.8 && t < 29.0;
    this.oceanWall.visible = waterActive;
    this.oceanPool.visible = waterActive;
    if (waterActive) {
      this.oceanWall.position.y = THREE.MathUtils.lerp(-22, 8.5, Math.sin(waveSurge * Math.PI * 0.85));
      this.oceanWall.rotation.y = t * 2.2;
      this.oceanPool.position.y = THREE.MathUtils.lerp(-2, 4.2, waveSurge) - collapseP * 3;
    }

    // 18-21s AR: Colossal Spiraling Tornado wraps prison
    const windP = smoothstep(18.0, 19.6, t) * (1 - smoothstep(28.0, 29.8, t));
    this.tornadoGroup.visible = windP > 0.01;
    if (windP > 0.01) {
      for (let i = 0; i < this.tornadoRings.length; i++) {
        const ring = this.tornadoRings[i];
        ring.rotation.z = t * (5.5 + i * 0.5) * (i % 2 === 0 ? 1 : -1);
        ring.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.25, collapseP));
        (ring.material as THREE.MeshBasicMaterial).opacity = windP * 0.62;
      }
      for (let i = 0; i < this.tornadoDebris.length; i++) {
        const deb = this.tornadoDebris[i];
        deb.visible = true;
        const a = t * 4.5 + i * 0.8;
        const h = ((t * 9 + i * 2.1) % 30) + 1.5;
        const rad = (7 + h * 0.42) * THREE.MathUtils.lerp(1, 0.2, collapseP);
        deb.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
        deb.rotation.set(t * 4, t * 3, i);
      }
    }

    // 21-24s RAIO: 6 Branching 3D Violet Lightning Bolts strike prison
    const boltActive = t >= 21.0 && t < 28.8;
    this.stormLight.intensity = boltActive ? 4.2 + Math.sin(t * 40) * 2.4 : 0;
    for (let i = 0; i < this.lightningBolts.length; i++) {
      const bolt = this.lightningBolts[i];
      bolt.visible = boltActive;
      if (boltActive) {
        const a = (i / 6) * Math.PI * 2 + 0.26;
        const pos = bolt.geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < pos.count; k++) {
          const u = k / (pos.count - 1);
          const jitter = Math.sin(t * 60 + k * 7 + i * 11) * (1.8 * (1 - u * 0.5));
          const rad = THREE.MathUtils.lerp(18, 2.5, u);
          pos.setXYZ(k, Math.cos(a) * rad + jitter, THREE.MathUtils.lerp(54, 1.5, u), -8 + Math.sin(a) * rad + jitter);
        }
        pos.needsUpdate = true;
      }
    }

    // 24-27s FOGO: Magma streams converge into unstable plasma mass
    const fireP = smoothstep(24.0, 26.8, t);
    const plasmaBoom = smoothstep(27.0, 29.5, t);
    for (const ms of this.magmaStreams) {
      ms.visible = t >= 24.0 && t < 28.6;
      ms.scale.setScalar(Math.max(0.01, fireP));
    }
    const pMat = this.plasmaCore.material as THREE.MeshBasicMaterial;
    if (t >= 24.0 && t < 30.2) {
      pMat.opacity = Math.min(0.95, fireP * 0.85) * (1 - smoothstep(28.8, 30.2, t));
      const rad = 1.5 + fireP * 5.2 + plasmaBoom * 34;
      this.plasmaCore.scale.setScalar(rad);
      pMat.color.set(t >= 27.2 ? '#ffffff' : '#ff6a00');
    } else {
      pMat.opacity = 0;
    }

    // 27-30s CATACLISMO: 6 Concentric Detonation Shockwaves + 75% FIXED DAMAGE ONCE!
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const swP = smoothstep(27.2 + i * 0.12, 29.8, t);
      sw.scale.setScalar(0.5 + swP * 18);
      (sw.material as THREE.MeshBasicMaterial).opacity = swP > 0 && swP < 1 ? Math.sin(swP * Math.PI) * 0.92 : 0;
    }

    if (t >= 27.8 && !this.impactDone) {
      this.impactDone = true;
      this.callbacks.onImpactApplyDamage();
    }

    // =========================================================================
    // ATTITUDE POSES (COLD, DOMINANT, CALCULATED) & CINEMATIC CAMERA TIMELINE
    // =========================================================================
    this.hudEffects.flashAlpha = 0;
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.radialTintAlpha = 0.14;

    if (t < 3.0) {
      // 0-3s: Extreme close-up on 6-layer hexagonal chest core -> tilt up to golden eyes
      const tiltUp = smoothstep(1.1, 2.5, t);
      _vCam.set(0.35 - tiltUp * 0.2, THREE.MathUtils.lerp(2.95, 3.85, tiltUp), 13.5 - tiltUp * 0.45);
      _vLook.set(0, THREE.MathUtils.lerp(2.95, 3.82, tiltUp), 16.0);
      this.hudEffects.radialTintColor = '#a855f7';
    } else if (t < 6.0) {
      // 3-6s: Arms open wide -> aerial pullback revealing Planeta Primordial
      const p = smoothstep(3.0, 6.0, t);
      this.attacker.leftShoulder.rotation.z = -1.25 * p;
      this.attacker.rightShoulder.rotation.z = 1.25 * p;
      _vCam.set(Math.sin(p * 0.8) * 16, 4.5 + p * 18, 10 + p * 26);
      _vLook.set(0, 3.2, 4);
      this.hudEffects.flashAlpha = Math.sin(p * Math.PI) * 0.35;
      this.hudEffects.speedLinesAlpha = p * 0.55;
    } else if (t < 10.0) {
      // 6-10s TERRA: Right fist clenches -> 6 mountains erupt around opponent
      this.attacker.rightShoulder.rotation.x = -1.35;
      const p = smoothstep(6.0, 10.0, t);
      _vCam.set(-18 + p * 10, 6 + p * 8, 8 - p * 4);
      _vLook.set(0, 6, -8);
      this.hudEffects.radialTintColor = '#d97706';
    } else if (t < 14.0) {
      // 10-14s PLANTA: Left arm sweeps -> camera tracks dark root from ground to mountain prison
      this.attacker.leftShoulder.rotation.x = -1.2;
      this.attacker.leftShoulder.rotation.z = -0.6;
      const p = smoothstep(10.0, 14.0, t);
      _vCam.set(14 * (1 - p * 0.55), 1.4 + p * 6.5, 4 - p * 12);
      _vLook.set(0, 2.5 + p * 2.5, -8);
      this.hudEffects.radialTintColor = '#16a34a';
    } else if (t < 18.0) {
      // 14-18s ÁGUA: Hand raised -> massive 3D tsunami floods prison
      this.attacker.rightShoulder.rotation.x = -2.2;
      const p = smoothstep(14.0, 18.0, t);
      _vCam.set(-16 + p * 28, 12, 10);
      _vLook.set(0, 5, -8);
      this.hudEffects.radialTintColor = '#0284c7';
    } else if (t < 21.0) {
      // 18-21s AR: Wrist twist -> fast orbiting camera around colossal tornado
      const p = smoothstep(18.0, 21.0, t);
      const ang = p * Math.PI * 1.9;
      _vCam.set(Math.cos(ang) * 28, 14 + p * 10, -8 + Math.sin(ang) * 28);
      _vLook.set(0, 12, -8);
      this.hudEffects.speedLinesAlpha = 0.72;
      this.hudEffects.radialTintColor = '#7dd3fc';
    } else if (t < 24.0) {
      // 21-24s RAIO: 6 violet bolts slam into flooded prison
      const p = smoothstep(21.0, 24.0, t);
      _vCam.set(20 - p * 14, 24, 14);
      _vLook.set(0, 8, -8);
      this.hudEffects.flashAlpha = Math.max(0, Math.sin(t * 24) * 0.25);
      this.hudEffects.radialTintColor = '#a855f7';
    } else if (t < 27.0) {
      // 24-27s FOGO: Close-up on Nexus's charging magma right hand -> pan to plasma mass
      this.attacker.rightShoulder.rotation.x = -1.65;
      const p = smoothstep(24.0, 27.0, t);
      _vCam.set(THREE.MathUtils.lerp(-2.2, -12, p), THREE.MathUtils.lerp(3.2, 12, p), THREE.MathUtils.lerp(13.2, 18, p));
      _vLook.set(0, THREE.MathUtils.lerp(3.0, 6.5, p), THREE.MathUtils.lerp(15.2, -8, p));
      this.hudEffects.radialTintColor = '#ff4500';
      this.hudEffects.radialTintAlpha = 0.24;
    } else if (t < 30.0) {
      // 27-30s CATACLISMO: Both fists close -> slow-mo monumental 6-element detonation!
      this.attacker.leftShoulder.rotation.x = -1.45;
      this.attacker.rightShoulder.rotation.x = -1.45;
      this.defender.root.position.y = Math.sin(clamp01((t - 27.2) / 2.2) * Math.PI) * 5.5;
      const p = smoothstep(27.0, 30.0, t);
      const shake = (1 - p) * 1.4;
      _vCam.set(Math.sin(t * 32) * shake, 16 + p * 18, 22 + p * 26);
      _vLook.set(0, 6, -8);
      this.hudEffects.flashAlpha = t >= 27.4 && t < 28.4 ? Math.sin(clamp01((t - 27.4) / 1.0) * Math.PI) * 0.92 : 0;
      this.hudEffects.speedLinesAlpha = 0.85;
      this.hudEffects.radialTintColor = '#f59e0b';
      this.hudEffects.radialTintAlpha = 0.34;
    } else {
      // 30-32s RETORNO: Cold emotionless close-up on Nexus's face -> dissolve back
      const p = smoothstep(30.0, 32.0, t);
      _vCam.set(0.15, 3.85, 13.0);
      _vLook.set(0, 3.82, 16.0);
      this.hudEffects.fadeBlackAlpha = smoothstep(31.1, 32.0, t);
      this.hudEffects.radialTintAlpha = 0.08 * (1 - p);
    }

    this.camera.position.copy(_vCam);
    this.camera.lookAt(_vLook);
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
// SUPERATAQUE 2 — GÊNESE DA EXTINÇÃO (32s · 90% Max HP · Lv.1)
// Exclusive Scenario: DIMENSÃO DO FIM DA CRIAÇÃO
// 0-3s (Silêncio): Face close-up, chest armor plates open -> "Seis existências. Uma vontade."
// 3-6s (Ruptura Dimensional): Arena fractures -> camera flies through shards into Dimensão do Fim da Criação
// 6-11s (Os Seis Criadores): All 6 REAL 3D demons at ~40m scale emerge from floating elemental biomes
// 11-15s (Absorção): All 6 dissolve into streams absorbed into Nexus's hexagonal core
// 15-19s (Formação da Lança 80m): Nexus levitates & forges the 80m multi-structured Elemental Spear
// 19-23s (Carregamento): Camera sweeps full 80m spear -> Nexus grasps with one hand -> "Eu sou o fim de todas as coisas."
// 23-27s (Arremesso): Nexus hurls 80m spear piercing floating continents to opponent's platform
// 27-30s (Extinção): Multi-layered 6-element extinction detonation (90% ONCE at 27.5s)
// 30-32s (Retorno): Cold close-up lowering arm, armor closes -> "Insignificante."
// ============================================================================
export class NexusGeneseApocalipseCinematic {
  public readonly hudEffects = makeDefaultHudEffects('#c084fc');
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly origBg: THREE.Color | THREE.Texture | null;
  private readonly origFog: THREE.Scene['fog'];

  private readonly riftShards: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3 }> = [];
  private readonly floatingContinents: Array<{ group: THREE.Group; basePos: THREE.Vector3; speed: number }> = [];
  private readonly sixAvatars: ArticulatedCharacterRig[] = [];
  private readonly sixStreams: THREE.Mesh[] = [];
  private readonly spear80m: PrimordialSpear80mHandle;
  private readonly defenderPlatform: THREE.Group;
  private readonly extinctionLayers: THREE.Mesh[] = [];
  private readonly extinctionRoots: THREE.Mesh[] = [];
  private readonly extinctionBolts: THREE.Line[] = [];

  private impactDone = false;
  private lastCue = -1;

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

    // Dimensão do Fim da Criação skybox (deep cosmic indigo, crimson horizon, violet nebulae)
    const skyTex = createAtmosphericSkyTexture(
      budget.texSub,
      Math.max(128, Math.round(budget.texSub * 0.5)),
      [
        [0, '#04020a'],
        [0.36, '#1a0933'],
        [0.72, '#3b0764'],
        [1, '#7c2d12'],
      ],
      '#c084fc',
      0.34,
      110,
    );
    this.disposables.push(skyTex);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2('#0e061e', 0.0022);
    scene.add(this.root);

    const hemi = new THREE.HemisphereLight('#f3e8ff', '#160924', 1.35);
    const key = new THREE.DirectionalLight('#fef9c3', 2.5);
    key.position.set(40, 88, 45);
    const rim = new THREE.PointLight('#a855f7', 4.5, 220);
    rim.position.set(0, 32, 10);
    this.root.add(hemi, key, rim);

    const rockTex = createProceduralRockTextures(budget.texSub, {
      base: '#1f1b2b',
      vein: '#c084fc',
      strata: '#110d1a',
      crack: '#06040a',
    });
    this.disposables.push(rockTex.map, rockTex.bumpMap, rockTex.roughnessMap);

    const islandMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.16,
      roughness: 0.72,
      metalness: 0.25,
      flatShading: true,
    });
    this.disposables.push(islandMat);

    // Nexus's sovereign floating obsidian sanctuary platform (at z = +42)
    const attPlatGeo = new THREE.CylinderGeometry(16, 10, 8, 8);
    const attPlat = new THREE.Mesh(attPlatGeo, islandMat);
    attPlat.position.set(0, -4, 42);
    this.root.add(attPlat);
    this.disposables.push(attPlatGeo);

    // Opponent's isolated floating mineral platform (at z = -54)
    this.defenderPlatform = new THREE.Group();
    this.defenderPlatform.position.set(0, 0, -54);
    const defPlatGeo = new THREE.CylinderGeometry(12, 6, 7, 7);
    const defPlat = new THREE.Mesh(defPlatGeo, islandMat);
    defPlat.position.y = -3.5;
    this.defenderPlatform.add(defPlat);
    this.root.add(this.defenderPlatform);
    this.disposables.push(defPlatGeo);

    // 3-6s Geometric Dimensional Rift Shards
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#a855f7',
      emissiveIntensity: 0.75,
      roughness: 0.3,
      flatShading: true,
    });
    this.disposables.push(shardMat);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const geo = new THREE.OctahedronGeometry(1.4 + (i % 3) * 0.6, 0);
      const shard = new THREE.Mesh(geo, shardMat);
      shard.scale.set(1.5, 0.4, 1.3);
      shard.position.set(Math.cos(a) * (4 + (i % 4) * 2.5), 1.5 + (i % 3) * 1.2, 42 + Math.sin(a) * 5);
      this.root.add(shard);
      this.riftShards.push({ mesh: shard, dir: new THREE.Vector3(Math.cos(a), 0.3, Math.sin(a)) });
      this.disposables.push(geo);
    }

    // Floating Elemental Continents in Dimensão do Fim da Criação (volcanoes, suspended oceans, inverted forests, crystals)
    const biomeColors = ['#d97706', '#ff4500', '#38bdf8', '#0284c7', '#a855f7', '#22c55e'];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const grp = new THREE.Group();
      const basePos = new THREE.Vector3(
        side * (24 + (i % 4) * 18),
        -6 + (i % 5) * 11,
        30 - i * 11,
      );
      grp.position.copy(basePos);

      const rockGeo = createSculptedRockGeometry(6.5 + (i % 3) * 3.5, 1, 300 + i * 13);
      const rock = new THREE.Mesh(rockGeo, islandMat);
      rock.scale.set(1.5, 0.72, 1.4);
      grp.add(rock);
      this.disposables.push(rockGeo);

      // Elemental landmark crown (volcano cone / crystal spire / suspended ocean disc / inverted root canopy)
      const crownMat = new THREE.MeshStandardMaterial({
        color: biomeColors[i % 6],
        emissive: biomeColors[i % 6],
        emissiveIntensity: 1.1,
        roughness: 0.25,
        flatShading: true,
      });
      const crownGeo =
        i % 3 === 0
          ? new THREE.ConeGeometry(3.8, 12, 5)
          : i % 3 === 1
            ? new THREE.OctahedronGeometry(4.2, 0)
            : new THREE.CylinderGeometry(5.5, 4.2, 1.4, 12);
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = i % 6 === 5 ? -6.5 : 5.2; // Inverted forests hang underneath!
      grp.add(crown);
      this.disposables.push(crownGeo, crownMat);

      this.root.add(grp);
      this.floatingContinents.push({ group: grp, basePos, speed: 0.4 + (i % 3) * 0.25 });
    }

    // 6-11s OS SEIS CRIADORES: All 6 REAL 3D Demon Models at ~40m colossal scale behind Nexus!
    const shadowTex = createTinyShadowTexture();
    this.disposables.push(shadowTex);
    for (let i = 0; i < SIX_DEMON_IDS.length; i++) {
      const id = SIX_DEMON_IDS[i];
      const meta = PRIMORDIAL_DEMONS_META[id];
      const rig = buildPrimordialDemonRig(id, meta.primaryHex, shadowTex, quality);
      const scale40m = 40 / meta.heightMeters;
      rig.root.scale.setScalar(scale40m);
      const ang = -Math.PI * 0.42 + (i / 5) * Math.PI * 0.84;
      rig.root.position.set(Math.sin(ang) * 56, -42, 42 + Math.cos(ang) * 46);
      rig.root.lookAt(0, 8, -20);
      rig.root.visible = false;
      this.root.add(rig.root);
      this.sixAvatars.push(rig);

      // Elemental absorption energy stream linking each 40m demon to Nexus's chest core
      const sCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.sin(ang) * 56, 22, 42 + Math.cos(ang) * 46),
        new THREE.Vector3(Math.sin(ang) * 26, 15, 42 + Math.cos(ang) * 20),
        new THREE.Vector3(0, 3.2, 42),
      ]);
      const sGeo = new THREE.TubeGeometry(sCurve, 18, 1.35, 6, false);
      const sMat = new THREE.MeshBasicMaterial({
        color: meta.primaryHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const stream = new THREE.Mesh(sGeo, sMat);
      this.root.add(stream);
      this.sixStreams.push(stream);
      this.disposables.push(sGeo, sMat);
    }

    // 15-27s THE 80-METER MULTI-STRUCTURED ELEMENTAL SPEAR!
    this.spear80m = buildNexusPrimordialSpear80m(quality);
    this.spear80m.group.visible = false;
    this.root.add(this.spear80m.group);

    // 27-30s MULTI-LAYERED 6-ELEMENT EXTINCTION DETONATION AT OPPONENT PLATFORM (0, 2, -54)
    const extCols = ['#d97706', '#ff4500', '#38bdf8', '#e0f2fe', '#a855f7', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      const lGeo = i % 2 === 0 ? new THREE.IcosahedronGeometry(1, 2) : new THREE.TorusGeometry(2.8, 0.72, 8, 32);
      const lMat = new THREE.MeshBasicMaterial({
        color: extCols[i],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: i === 4,
      });
      const mesh = new THREE.Mesh(lGeo, lMat);
      mesh.position.set(0, 3.5, -54);
      if (i % 2 === 1) mesh.rotation.x = Math.PI / 2 + (i - 2) * 0.2;
      this.root.add(mesh);
      this.extinctionLayers.push(mesh);
      this.disposables.push(lGeo, lMat);
    }

    // Colossal erupting roots + violet arcs across shattered platform during Extinction
    const extRootMat = new THREE.MeshStandardMaterial({ color: '#142614', emissive: '#22c55e', emissiveIntensity: 0.9, roughness: 0.75 });
    const extBoltMat = new THREE.LineBasicMaterial({ color: '#f3e8ff' });
    this.disposables.push(extRootMat, extBoltMat);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rGeo = new THREE.ConeGeometry(1.4, 24, 5);
      const rMesh = new THREE.Mesh(rGeo, extRootMat);
      rMesh.position.set(Math.cos(a) * 8, -12, -54 + Math.sin(a) * 8);
      rMesh.rotation.z = Math.cos(a) * 0.45;
      rMesh.rotation.x = Math.sin(a) * 0.45;
      rMesh.visible = false;
      this.root.add(rMesh);
      this.extinctionRoots.push(rMesh);
      this.disposables.push(rGeo);

      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 10; k++) pts.push(new THREE.Vector3(0, 2, -54));
      const bGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const bolt = new THREE.Line(bGeo, extBoltMat);
      bolt.visible = false;
      this.root.add(bolt);
      this.extinctionBolts.push(bolt);
      this.disposables.push(bGeo);
    }
  }

  public update(t: number, dt: number): void {
    resetRigJoints(this.attacker);
    resetRigJoints(this.defender);

    // Levitation between 15s and 27.5s
    const levHeight = smoothstep(14.8, 17.5, t) * (1 - smoothstep(29.0, 30.8, t)) * 18.0;
    this.attacker.root.position.set(0, levHeight, 42);
    this.attacker.root.rotation.set(0, Math.PI, 0);
    this.defender.root.position.set(0, 0, -54);
    this.defender.root.rotation.set(0, 0, 0);

    // Open chest armor plates in 0-3s (revealing blazing inner core) and seal shut at 30-32s!
    const nx = this.attacker.primordialRig?.nexusRework;
    if (nx) {
      nx.activeElement = 'convergence';
      nx.armorOpenAmount = smoothstep(0.6, 2.8, t) * (1 - smoothstep(30.0, 31.6, t));
      nx.fireFlare = smoothstep(11, 26, t);
      nx.lightningSurge = smoothstep(11, 27, t);
    }
    if (this.attacker.primordialRig) {
      animatePrimordialDemonRig(this.attacker.primordialRig, t >= 11 && t < 29 ? 'cast' : 'idle', t, dt);
    }

    // Audio timeline (0-3s = Dramatic Silence before rupture!)
    const cue =
      t < 3 ? 0 : t < 6 ? 1 : t < 11 ? 2 : t < 15 ? 3 : t < 19 ? 4 : t < 23 ? 5 : t < 27 ? 6 : t < 30 ? 7 : 8;
    if (cue !== this.lastCue) {
      this.lastCue = cue;
      if (cue === 1) soundSynth.playPrimordialElementSfx('nexus', 'convergence');
      else if (cue === 2) soundSynth.playPrimordialRoar('nexus', 1.4);
      else if (cue === 3) soundSynth.playPrimordialElementSfx('raikron', 'cast');
      else if (cue === 4) soundSynth.playPrimordialElementSfx('ignar', 'cast');
      else if (cue === 6) soundSynth.playPrimordialElementSfx('zephyros', 'impact');
      else if (cue === 7) soundSynth.playPrimordialElementSfx('nexus', 'impact');
    }

    // Float dimensional continents gently (and push away when the 80m spear pierces through!)
    const pierceP = smoothstep(23.5, 26.8, t);
    for (let i = 0; i < this.floatingContinents.length; i++) {
      const fc = this.floatingContinents[i];
      fc.group.position.y = fc.basePos.y + Math.sin(t * fc.speed + i) * 1.8;
      fc.group.rotation.y = Math.sin(t * 0.15 + i) * 0.12;
      if (pierceP > 0 && pierceP < 1) {
        const push = (i % 2 === 0 ? -1 : 1) * pierceP * 6;
        fc.group.position.x = fc.basePos.x + push;
      }
    }

    // 3-6s Rift Shards
    const riftP = smoothstep(3.0, 6.0, t);
    for (const s of this.riftShards) {
      s.mesh.visible = t >= 2.8 && t < 6.4;
      s.mesh.position.addScaledVector(s.dir, riftP * dt * 24);
      s.mesh.rotation.x += dt * 3;
      s.mesh.rotation.y += dt * 2.5;
    }

    // 6-15s OS SEIS CRIADORES (40m Real 3D Demon Models -> Absorb into Nexus Core)
    const rise6 = smoothstep(6.0, 9.6, t);
    const absorbP = smoothstep(11.0, 14.8, t);
    for (let i = 0; i < this.sixAvatars.length; i++) {
      const rig = this.sixAvatars[i];
      const meta = PRIMORDIAL_DEMONS_META[SIX_DEMON_IDS[i]];
      const baseScale = 40 / meta.heightMeters;
      const visible = t >= 5.8 && t < 15.0;
      rig.root.visible = visible;
      if (visible) {
        const ang = -Math.PI * 0.42 + (i / 5) * Math.PI * 0.84;
        const rad = THREE.MathUtils.lerp(56, 4, absorbP);
        const yPos = THREE.MathUtils.lerp(-40, 2, rise6) + absorbP * 8;
        rig.root.position.set(Math.sin(ang) * rad, yPos, 42 + Math.cos(ang) * rad * 0.82);
        rig.root.scale.setScalar(Math.max(0.02, baseScale * (1 - absorbP * 0.94)));
        if (rig.primordialRig) {
          animatePrimordialDemonRig(rig.primordialRig, 'cast', t + i, dt);
        }
      }
      const stMat = this.sixStreams[i].material as THREE.MeshBasicMaterial;
      stMat.opacity = t >= 10.8 && t < 15.2 ? Math.sin(clamp01((t - 10.8) / 4.4) * Math.PI) * 0.92 : 0;
    }

    // 15-27s THE 80-METER ELEMENTAL SPEAR (Formation -> Charge -> One-Hand Grasp -> Throw -> Impact!)
    const spearForm = smoothstep(15.0, 18.8, t);
    const spearThrow = smoothstep(23.2, 27.0, t);
    const spearVisible = t >= 15.0 && t < 27.4;
    this.spear80m.group.visible = spearVisible;
    if (spearVisible) {
      this.spear80m.update(t, 0.8 + smoothstep(18, 25, t) * 1.4);
      if (t < 23.2) {
        // Floats horizontally/diagonally above Nexus's outstretched right arm, pointing toward -Z opponent
        const sScale = Math.max(0.02, spearForm);
        this.spear80m.group.scale.setScalar(sScale);
        const graspDrop = smoothstep(20.6, 22.4, t);
        this.spear80m.group.position.set(
          THREE.MathUtils.lerp(-2.5, -1.6, graspDrop),
          levHeight + THREE.MathUtils.lerp(18, 5.5, graspDrop) + Math.sin(t * 2.5) * 0.8,
          40,
        );
        // Aim +Y spear tip toward opponent at (0, 2, -54)
        this.spear80m.group.rotation.set(-Math.PI * 0.44 - graspDrop * 0.09, 0, 0);
      } else {
        // 23.2-27s ARREMESSO: Hurls straight from (0, 23, 40) to impact at (0, 2, -54)!
        this.spear80m.group.scale.setScalar(1.0);
        const zPos = THREE.MathUtils.lerp(40, -34, spearThrow);
        const yPos = THREE.MathUtils.lerp(23.5, 4.5, spearThrow);
        this.spear80m.group.position.set(0, yPos, zPos);
        this.spear80m.group.rotation.set(-Math.PI * 0.56, 0, t * 5.5);
      }
    }

    // 27-30s EXTINÇÃO: Multi-layered 6-Element Extinction Detonation + 90% FIXED DAMAGE ONCE!
    const extP = smoothstep(27.0, 30.0, t);
    for (let i = 0; i < this.extinctionLayers.length; i++) {
      const layer = this.extinctionLayers[i];
      const lp = smoothstep(27.0 + i * 0.1, 30.0, t);
      const mat = layer.material as THREE.MeshBasicMaterial;
      if (lp > 0 && lp < 1) {
        layer.scale.setScalar(1.5 + lp * (22 + i * 6));
        layer.rotation.y = t * (2 + i);
        mat.opacity = Math.sin(lp * Math.PI) * 0.92;
      } else {
        mat.opacity = 0;
      }
    }
    for (let i = 0; i < this.extinctionRoots.length; i++) {
      const r = this.extinctionRoots[i];
      r.visible = t >= 27.3 && t < 30.2;
      if (r.visible) {
        r.position.y = THREE.MathUtils.lerp(-14, 12, smoothstep(27.3, 28.8, t));
      }
      const bolt = this.extinctionBolts[i];
      bolt.visible = t >= 27.1 && t < 29.8;
      if (bolt.visible) {
        const a = (i / this.extinctionBolts.length) * Math.PI * 2 + t * 2;
        const pos = bolt.geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < pos.count; k++) {
          const u = k / (pos.count - 1);
          const rad = u * (24 + extP * 32);
          pos.setXYZ(
            k,
            Math.cos(a) * rad + Math.sin(t * 50 + k * 7) * 2.5,
            2 + Math.sin(u * Math.PI) * 18 + Math.cos(t * 45 + k * 9) * 2,
            -54 + Math.sin(a) * rad,
          );
        }
        pos.needsUpdate = true;
      }
    }

    if (t >= 27.5 && !this.impactDone) {
      this.impactDone = true;
      this.callbacks.onImpactApplyDamage();
    }

    // =========================================================================
    // POSES & DIRECTOR CAMERA CHOREOGRAPHY (0..32s)
    // =========================================================================
    this.hudEffects.flashAlpha = 0;
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.radialTintAlpha = 0.16;

    if (t < 3.0) {
      // 0-3s SILÊNCIO: Dramatic close-up on Nexus's face & opening chest armor plates
      const p = smoothstep(0, 3, t);
      _vCam.set(0.3 - p * 0.2, 3.65, 39.2 - p * 0.4);
      _vLook.set(0, 3.45, 42.0);
      this.hudEffects.vignetteAlpha = 0.48;
      this.hudEffects.radialTintColor = '#a855f7';
    } else if (t < 6.0) {
      // 3-6s RUPTURA DIMENSIONAL: Arms open -> camera flies backward through shards revealing cosmos
      const p = smoothstep(3.0, 6.0, t);
      this.attacker.leftShoulder.rotation.z = -1.35 * p;
      this.attacker.rightShoulder.rotation.z = 1.35 * p;
      _vCam.set(Math.sin(p * 1.1) * 14, 5 + p * 18, 36 - p * 28);
      _vLook.set(0, 6, 42);
      this.hudEffects.flashAlpha = Math.sin(p * Math.PI) * 0.45;
      this.hudEffects.speedLinesAlpha = p * 0.65;
    } else if (t < 11.0) {
      // 6-11s OS SEIS CRIADORES: Wide heroic shot showcasing all 6 towering 40m demons behind Nexus!
      const p = smoothstep(6.0, 11.0, t);
      _vCam.set(-22 + p * 44, 18 + p * 8, -4 + p * 6);
      _vLook.set(0, 16, 46);
      this.hudEffects.radialTintColor = '#f59e0b';
    } else if (t < 15.0) {
      // 11-15s ABSORÇÃO: Camera spirals toward Nexus's open blazing core as all 6 giants stream in
      const p = smoothstep(11.0, 15.0, t);
      const ang = p * Math.PI * 1.25;
      const rad = THREE.MathUtils.lerp(36, 9, p);
      _vCam.set(Math.sin(ang) * rad, 8 + (1 - p) * 14, 42 - Math.cos(ang) * rad);
      _vLook.set(0, 3.2 + levHeight * 0.4, 42);
      this.hudEffects.speedLinesAlpha = 0.55;
      this.hudEffects.radialTintColor = '#c084fc';
    } else if (t < 19.0) {
      // 15-19s FORMAÇÃO DA LANÇA DE 80M: Nexus levitates & extends right arm forging the colossal spear
      this.attacker.rightShoulder.rotation.x = -2.4;
      const p = smoothstep(15.0, 19.0, t);
      _vCam.set(18 + p * 22, levHeight + 14 + p * 8, 34 - p * 20);
      _vLook.set(0, levHeight + 14, 40);
      this.hudEffects.radialTintColor = '#f59e0b';
    } else if (t < 23.2) {
      // 19-23.2s CARREGAMENTO: Full-length sweeping camera along the 80m spear -> Nexus one-hand grasp!
      this.attacker.rightShoulder.rotation.x = -2.1;
      const p = smoothstep(19.0, 23.2, t);
      if (p < 0.65) {
        const sp = p / 0.65;
        // Sweep from rear pommel (z=+78) along entire 80m shaft to blazing crystal tip (z=+2)
        _vCam.set(16, levHeight + 18, THREE.MathUtils.lerp(76, 4, sp));
        _vLook.set(0, levHeight + 15, THREE.MathUtils.lerp(66, 2, sp));
      } else {
        const gp = (p - 0.65) / 0.35;
        // Dramatic close-up on Nexus grasping the spear with one hand looking at opponent
        _vCam.set(-4.2 + gp * 1.5, levHeight + 4.2, 37.5);
        _vLook.set(0, levHeight + 3.6, 42);
      }
      this.hudEffects.radialTintColor = '#c084fc';
    } else if (t < 27.0) {
      // 23.2-27s ARREMESSO: Nexus hurls spear -> high-speed camera tracks 80m spear piercing continents!
      this.attacker.rightShoulder.rotation.x = -0.8;
      this.attacker.torso.rotation.y = 0.45;
      const p = smoothstep(23.2, 27.0, t);
      const spearZ = THREE.MathUtils.lerp(40, -34, p);
      _vCam.set(18 - p * 6, THREE.MathUtils.lerp(28, 12, p), spearZ - 14);
      _vLook.set(0, THREE.MathUtils.lerp(20, 4, p), spearZ - 26);
      this.hudEffects.speedLinesAlpha = 0.92;
      this.hudEffects.radialTintColor = '#ff6a00';
      this.hudEffects.flashAlpha = p < 0.14 ? (1 - p / 0.14) * 0.4 : 0;
    } else if (t < 30.0) {
      // 27-30s EXTINÇÃO: Monumental pull-back revealing the 6-element cosmic extinction detonation!
      this.defender.root.position.y = Math.sin(clamp01((t - 27.0) / 2.4) * Math.PI) * 8.0;
      const p = smoothstep(27.0, 30.0, t);
      const shake = (1 - p) * 2.1;
      _vCam.set(Math.sin(t * 36) * shake, 22 + p * 36, -6 + p * 52);
      _vLook.set(0, 6, -54);
      this.hudEffects.flashAlpha = t >= 27.1 && t < 28.4 ? Math.sin(clamp01((t - 27.1) / 1.3) * Math.PI) * 0.96 : 0;
      this.hudEffects.speedLinesAlpha = 0.9;
      this.hudEffects.radialTintColor = '#f59e0b';
      this.hudEffects.radialTintAlpha = 0.4;
    } else {
      // 30-32s RETORNO: Cold superior close-up lowering arm, armor seals shut -> "Insignificante."
      const p = smoothstep(30.0, 32.0, t);
      this.attacker.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.8, 0, p);
      _vCam.set(0.25, 3.85, 39.0);
      _vLook.set(0, 3.8, 42.0);
      this.hudEffects.fadeBlackAlpha = smoothstep(31.1, 32.0, t);
      this.hudEffects.radialTintAlpha = 0.08 * (1 - p);
    }

    this.camera.position.copy(_vCam);
    this.camera.lookAt(_vLook);
    _vTmp.set(0, 0, 0);
  }

  public dispose(): void {
    for (const rig of this.sixAvatars) rig.dispose();
    this.spear80m.dispose();
    this.scene.remove(this.root);
    this.scene.background = this.origBg;
    this.scene.fog = this.origFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    for (const d of this.disposables) d.dispose();
  }
}
