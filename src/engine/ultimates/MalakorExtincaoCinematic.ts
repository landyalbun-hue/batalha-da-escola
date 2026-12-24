import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import { animateMalakorDualRig } from '../malakorRig';
import { soundSynth } from '../soundSynth';

/**
 * MALAKOR — ULTIMATE II (30 SECONDS · 35% MAX HP)
 * "EXTINÇÃO DOS DESPERTOS"
 *
 * Strictly physical, brutal monstrous grappling & slam choreography — ZERO red beam!
 *
 * Timeline:
 *  00–05s: Malakor kneeling naturally on cracked ground, head bowed, front hands braced,
 *          heavy chest/shoulder breathing + animated mouth breath smoke (18 sprites bound to real head/jaw).
 *  05–09s: Slow menacing head lift, blazing red eyes, aggressive glare, mouth smoke continues -> stands up.
 *  09–13s: Breath smoke stops; monstrous high-speed 4-arm sprint with footsteps kicking dust & cracks.
 *  13–23s: Precise skeletal ankle grab (hand.front.R -> defender ankle) + 5 alternating ground slams
 *          (Left, Right, Left, Right, Left) with dust, ground cracks, rock fragments, shake & SFX.
 *  23–25s: Releases leg, immediately grabs opponent's HEAD with upper right hand (hand.back.R),
 *          hoists opponent suspended in the air, close-up menacing stare.
 *  25–28s: Coils torso and hurls opponent violently across the devastated arena with speed trail,
 *          massive ground crater impact (applies exact 35% Max HP ONCE!), sliding skid & dust.
 *  28–30s: Cuts back to towering Malakor breathing heavily, 4 arms returning to guard, restoring original arena.
 */

export interface MalakorExtincaoCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

export interface MalakorExtincaoHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
}

interface BreathSmokeParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

interface DebrisParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
  active: boolean;
}

interface DustPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  maxScale: number;
  active: boolean;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function createSoftSmokeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(235, 226, 245, 0.85)');
  grad.addColorStop(0.42, 'rgba(196, 181, 214, 0.48)');
  grad.addColorStop(0.76, 'rgba(148, 126, 174, 0.16)');
  grad.addColorStop(1, 'rgba(120, 100, 148, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDevastatedGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#100c14';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1200; i++) {
    const x = (i * 211) % 512;
    const y = (i * 347) % 512;
    const s = 2 + (i % 6);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(42,30,48,0.45)' : 'rgba(8,6,12,0.5)';
    ctx.fillRect(x, y, s, s);
  }
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.52)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 28; k++) {
    let x = (k * 93) % 512;
    let y = (k * 151) % 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (((k * 11 + s * 17) % 31) - 15) * 3.5;
      y += (((k * 19 + s * 13) % 31) - 15) * 3.5;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createCraterDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
  grad.addColorStop(0, 'rgba(12, 4, 8, 0.92)');
  grad.addColorStop(0.55, 'rgba(40, 12, 22, 0.65)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 14; i++) {
    let ang = (i / 14) * Math.PI * 2;
    let x = 128;
    let y = 128;
    ctx.strokeStyle = i % 3 === 0 ? '#a855f7' : '#ef4444';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      ang += (((i * 7 + s * 11) % 9) - 4) * 0.14;
      x += Math.cos(ang) * 20;
      y += Math.sin(ang) * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MalakorExtincaoCinematic {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly attacker: ArticulatedCharacterRig;
  private readonly defender: ArticulatedCharacterRig;
  private readonly callbacks: MalakorExtincaoCallbacks;
  private readonly isLowEnd: boolean;

  public readonly hudEffects: MalakorExtincaoHudEffects = {
    flashAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0.25,
    fadeBlackAlpha: 0,
  };

  private readonly stageRoot = new THREE.Group();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTex: THREE.Texture[] = [];

  private readonly savedBackground: THREE.Color | THREE.Texture | THREE.CubeTexture | null;
  private readonly savedFog: THREE.Fog | THREE.FogExp2 | null;
  private readonly savedFov: number;
  private readonly defenderAnkleObject: THREE.Object3D;
  private readonly defenderHeadObject: THREE.Object3D;
  private readonly defenderHeight: number;

  // Breath smoke system (18 pooled animated sprites anchored to real mouth!)
  private readonly smokePool: BreathSmokeParticle[] = [];
  private smokeSpawnAccum = 0;

  // Impact debris, dust clouds, ground cracks & throw speed trail
  private readonly debrisPool: DebrisParticle[] = [];
  private readonly dustPool: DustPuff[] = [];
  private readonly crackDecals: THREE.Mesh[] = [];
  private readonly throwTrailMesh: THREE.Mesh;
  private readonly throwTrailMat: THREE.MeshBasicMaterial;
  private readonly ambientDustPoints: THREE.Points;

  private readonly redSpot: THREE.PointLight;
  private readonly purpleSpot: THREE.PointLight;
  private readonly moonGroup = new THREE.Group();

  // Event triggers (strictly fire once)
  private lastFootstepIdx = -1;
  private slamHitTriggered = [false, false, false, false, false];
  private headGrabSfxFired = false;
  private throwReleaseSfxFired = false;
  private throwImpactFired = false;
  private damageApplied = false;
  private throwReleasePos = new THREE.Vector3(0, 2.35, -0.5);
  private shakeStrength = 0;

  // Saved original defender limb rotations & position for spotless restoration
  private readonly savedDefenderPos = new THREE.Vector3();
  private readonly savedDefenderRot = new THREE.Euler();

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    attacker: ArticulatedCharacterRig,
    defender: ArticulatedCharacterRig,
    quality: GraphicsQualityPreset,
    callbacks: MalakorExtincaoCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.attacker = attacker;
    this.defender = defender;
    this.callbacks = callbacks;
    this.isLowEnd = quality === 'low';

    this.savedBackground = scene.background;
    this.savedFog = scene.fog;
    this.savedFov = camera.fov;
    this.savedDefenderPos.copy(defender.root.position);
    this.savedDefenderRot.copy(defender.root.rotation);

    // Resolve defender's real ankle & head anchor (supports BOTH GLB rigs and standard articulated rigs!)
    this.defenderHeight = Math.max(1.5, defender.height || 1.9);
    this.defenderAnkleObject = this.resolveDefenderAnkle(defender);
    this.defenderHeadObject = this.resolveDefenderHead(defender);

    // Hide original arena cleanly
    callbacks.setOriginalArenaVisible?.(false);

    this.stageRoot.name = 'Malakor_U2_ExtincaoDosDespertos_Stage';
    scene.add(this.stageRoot);
    scene.background = new THREE.Color('#09030c');
    scene.fog = new THREE.FogExp2('#16051c', 0.024);

    // 1. Devastated Cracked Ground (extended wide for the long final throw!)
    const groundTex = createDevastatedGroundTexture();
    this.disposableTex.push(groundTex);
    const groundGeo = new THREE.PlaneGeometry(140, 140);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.84,
      metalness: 0.1,
      emissive: '#220510',
      emissiveIntensity: 0.35,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.stageRoot.add(ground);
    this.disposableGeos.push(groundGeo);
    this.disposableMats.push(groundMat);

    // 2. Giant Red Moon in the dark devastated sky
    const moonGeo = new THREE.SphereGeometry(11, 24, 18);
    const moonMat = new THREE.MeshBasicMaterial({ color: '#c81d25', fog: false });
    const moonGlowGeo = new THREE.RingGeometry(10.8, 15.8, 36);
    const moonGlowMat = new THREE.MeshBasicMaterial({
      color: '#dc2626',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    this.moonGroup.add(new THREE.Mesh(moonGeo, moonMat), new THREE.Mesh(moonGlowGeo, moonGlowMat));
    this.moonGroup.position.set(-14, 19, -48);
    this.moonGroup.lookAt(0, 2, 0);
    this.stageRoot.add(this.moonGroup);
    this.disposableGeos.push(moonGeo, moonGlowGeo);
    this.disposableMats.push(moonMat, moonGlowMat);

    // 3. Shattered Rocks & Rubble around the wasteland
    const boulderGeo = new THREE.DodecahedronGeometry(0.9, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#1b1420',
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true,
    });
    this.disposableGeos.push(boulderGeo);
    this.disposableMats.push(boulderMat);
    const rockCount = this.isLowEnd ? 22 : 42;
    const rubbleInst = new THREE.InstancedMesh(boulderGeo, boulderMat, rockCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const z = -18 + (i / rockCount) * 54;
      const x = side * (6.2 + (i % 7) * 2.4);
      dummy.position.set(x, 0.35 + (i % 3) * 0.25, z);
      dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      dummy.scale.set(0.7 + (i % 5) * 0.42, 0.5 + (i % 4) * 0.36, 0.7 + (i % 3) * 0.4);
      dummy.updateMatrix();
      rubbleInst.setMatrixAt(i, dummy.matrix);
    }
    rubbleInst.instanceMatrix.needsUpdate = true;
    this.stageRoot.add(rubbleInst);

    // 4. Ambient Floating Dust Particles
    const dustCount = this.isLowEnd ? 70 : 140;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 32;
      dustPositions[i * 3 + 1] = 0.25 + Math.random() * 6.5;
      dustPositions[i * 3 + 2] = -14 + Math.random() * 44;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#c4b5fd',
      size: 0.09,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.ambientDustPoints = new THREE.Points(dustGeo, dustMat);
    this.stageRoot.add(this.ambientDustPoints);
    this.disposableGeos.push(dustGeo);
    this.disposableMats.push(dustMat);

    // 5. Dramatic Red & Purple Cinematic Lighting
    const hemi = new THREE.HemisphereLight('#581c87', '#1a060e', 1.15);
    this.redSpot = new THREE.PointLight('#ef4444', 24, 30, 1.25);
    this.redSpot.position.set(3.5, 4.5, -5);
    this.purpleSpot = new THREE.PointLight('#9333ea', 20, 32, 1.25);
    this.purpleSpot.position.set(-4.5, 5.2, 2);
    this.stageRoot.add(hemi, this.redSpot, this.purpleSpot);

    // 6. Animated Mouth Breath Smoke Pool (18 optimized billboard sprites!)
    const smokeTex = createSoftSmokeTexture();
    this.disposableTex.push(smokeTex);
    const smokeCount = 18;
    for (let i = 0; i < smokeCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#e5dcf0', // greyish-white with subtle violet tint
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.stageRoot.add(sprite);
      this.disposableMats.push(mat);
      this.smokePool.push({
        sprite,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1.5,
        startScale: 0.14,
        endScale: 0.62,
        active: false,
      });
    }

    // 7. Ground Impact Crack Decals Pool (for sprint cracks + 5 slams + final throw crater!)
    const craterTex = createCraterDecalTexture();
    this.disposableTex.push(craterTex);
    const decalGeo = new THREE.PlaneGeometry(1, 1);
    this.disposableGeos.push(decalGeo);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: craterTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.04;
      mesh.visible = false;
      this.stageRoot.add(mesh);
      this.crackDecals.push(mesh);
      this.disposableMats.push(mat);
    }

    // 8. Rock Fragment Debris Pool
    const fragGeo = new THREE.TetrahedronGeometry(0.16, 0);
    const fragMat = new THREE.MeshStandardMaterial({
      color: '#2e2434',
      roughness: 0.85,
      flatShading: true,
    });
    this.disposableGeos.push(fragGeo);
    this.disposableMats.push(fragMat);
    const debrisCount = this.isLowEnd ? 24 : 44;
    for (let i = 0; i < debrisCount; i++) {
      const m = new THREE.Mesh(fragGeo, fragMat);
      m.visible = false;
      this.stageRoot.add(m);
      this.debrisPool.push({
        mesh: m,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        age: 0,
        maxAge: 1.2,
        active: false,
      });
    }

    // 9. Expanding Dust Cloud Pool
    const puffGeo = new THREE.IcosahedronGeometry(0.45, 1);
    this.disposableGeos.push(puffGeo);
    const puffCount = this.isLowEnd ? 18 : 30;
    for (let i = 0; i < puffCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#6b5a75',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(puffGeo, mat);
      m.visible = false;
      this.stageRoot.add(m);
      this.disposableMats.push(mat);
      this.dustPool.push({
        mesh: m,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 0.9,
        maxScale: 2.2,
        active: false,
      });
    }

    // 10. Speed Trail Cone for Final Throw (25-28s)
    const trailGeo = new THREE.ConeGeometry(0.95, 7.5, 12, 1, true);
    trailGeo.rotateX(Math.PI / 2);
    this.throwTrailMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.throwTrailMesh = new THREE.Mesh(trailGeo, this.throwTrailMat);
    this.throwTrailMesh.visible = false;
    this.stageRoot.add(this.throwTrailMesh);
    this.disposableGeos.push(trailGeo);
    this.disposableMats.push(this.throwTrailMat);

    // Initial stage setup: Malakor kneeling at z = -9.5 facing +Z; Opponent standing at z = 0 facing -Z!
    this.attacker.root.visible = true;
    this.attacker.root.position.set(0, 0, -9.5);
    this.attacker.root.rotation.set(0, 0, 0);
    if (this.attacker.malakorRig) {
      this.attacker.pelvis.visible = false;
      this.attacker.malakorRig.human.root.visible = false;
      this.attacker.malakorRig.transformed.root.visible = true;
    }

    this.defender.root.visible = true;
    this.defender.root.position.set(0, 0, 0);
    this.defender.root.rotation.set(0, Math.PI, 0);
    this.resetDefenderPose();

    soundSynth.playAwakening();
  }

  private resolveDefenderAnkle(rig: ArticulatedCharacterRig): THREE.Object3D {
    if (rig.malakorRig?.humanGlb && rig.malakorRig.human.root.visible) {
      const f = rig.malakorRig.humanGlb.bones.get('Foot.R')?.bone;
      if (f) return f;
    }
    if (rig.malakorRig?.monsterGlb && rig.malakorRig.transformed.root.visible) {
      const f = rig.malakorRig.monsterGlb.bones.get('foot.R')?.bone;
      if (f) return f;
    }
    return rig.rightFoot || rig.rightKnee;
  }

  private resolveDefenderHead(rig: ArticulatedCharacterRig): THREE.Object3D {
    if (rig.malakorRig?.humanGlb && rig.malakorRig.human.root.visible) {
      const h = rig.malakorRig.humanGlb.bones.get('Head')?.bone;
      if (h) return h;
    }
    if (rig.malakorRig?.monsterGlb && rig.malakorRig.transformed.root.visible) {
      const h = rig.malakorRig.monsterGlb.bones.get('head')?.bone;
      if (h) return h;
    }
    return rig.head;
  }

  private resetDefenderPose(): void {
    const d = this.defender;
    d.pelvis.position.set(0, d.basePelvisY, 0);
    d.pelvis.rotation.set(0, 0, 0);
    d.torso.rotation.set(0, 0, 0);
    d.neck.rotation.set(0, 0, 0);
    d.head.rotation.set(0, 0, 0);
    d.leftShoulder.rotation.set(0, 0, 0);
    d.leftElbow.rotation.set(0, 0, 0);
    d.rightShoulder.rotation.set(0, 0, 0);
    d.rightElbow.rotation.set(0, 0, 0);
    d.leftHip.rotation.set(0, 0, 0);
    d.leftKnee.rotation.set(0, 0, 0);
    d.rightHip.rotation.set(0, 0, 0);
    d.rightKnee.rotation.set(0, 0, 0);
  }

  private spawnCrackDecal(x: number, z: number, scale: number): void {
    const slot = this.crackDecals.find((m) => !m.visible) || this.crackDecals[0];
    slot.visible = true;
    slot.position.set(x, 0.04, z);
    slot.rotation.z = Math.random() * Math.PI * 2;
    slot.scale.set(scale, scale, 1);
  }

  private spawnImpactBurst(x: number, z: number, intensity = 1.0): void {
    // Spawn stone fragments
    let spawnedFrag = 0;
    const wantFrag = Math.round((this.isLowEnd ? 6 : 11) * intensity);
    for (const d of this.debrisPool) {
      if (d.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 5.2) * intensity;
      d.active = true;
      d.age = 0;
      d.maxAge = 0.75 + Math.random() * 0.55;
      d.mesh.visible = true;
      d.mesh.position.set(x + (Math.random() - 0.5) * 0.6, 0.18, z + (Math.random() - 0.5) * 0.6);
      d.mesh.scale.setScalar((0.55 + Math.random() * 0.9) * intensity);
      d.vel.set(Math.cos(ang) * spd, (3.2 + Math.random() * 4.5) * intensity, Math.sin(ang) * spd);
      d.rotVel.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      if (++spawnedFrag >= wantFrag) break;
    }

    // Spawn dust clouds
    let spawnedDust = 0;
    const wantDust = Math.round((this.isLowEnd ? 4 : 7) * intensity);
    for (const p of this.dustPool) {
      if (p.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = (1.6 + Math.random() * 3.0) * intensity;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.75 + Math.random() * 0.45;
      p.maxScale = (1.6 + Math.random() * 1.4) * intensity;
      p.mesh.visible = true;
      p.mesh.position.set(x + Math.cos(ang) * 0.35, 0.25, z + Math.sin(ang) * 0.35);
      p.mesh.scale.setScalar(0.35);
      p.vel.set(Math.cos(ang) * spd, 0.8 + Math.random() * 1.1, Math.sin(ang) * spd);
      p.mat.opacity = 0.55;
      if (++spawnedDust >= wantDust) break;
    }
  }

  private emitBreathSmokeFromMouth(dt: number, elapsed: number, emitting: boolean): void {
    const mRig = this.attacker.malakorRig;
    if (emitting && mRig) {
      // Synchronized to Malakor's rhythmic exhale phase!
      const exhalePhase = Math.sin(elapsed * 2.55);
      const rate = exhalePhase > 0.05 ? 11.5 : 2.5; // bursts on exhale, faint lingering wisp between breaths
      this.smokeSpawnAccum += dt * rate;
      while (this.smokeSpawnAccum >= 1) {
        this.smokeSpawnAccum -= 1;
        const slot = this.smokePool.find((p) => !p.active);
        if (!slot) break;
        if (!mRig.getMouthWorldPosition(_v1)) break;
        mRig.getMouthWorldForward(_v2);

        slot.active = true;
        slot.age = 0;
        slot.maxAge = 1.25 + Math.random() * 0.55;
        slot.startScale = 0.14 + Math.random() * 0.06;
        slot.endScale = 0.58 + Math.random() * 0.28;
        slot.sprite.visible = true;
        slot.sprite.position.copy(_v1).addScaledVector(_v2, 0.04);
        slot.sprite.scale.setScalar(slot.startScale);
        // Move initially forward out of the mouth, then rise naturally
        slot.vel.set(
          _v2.x * (0.72 + Math.random() * 0.32) + (Math.random() - 0.5) * 0.18,
          _v2.y * 0.22 + 0.14,
          _v2.z * (0.72 + Math.random() * 0.32) + (Math.random() - 0.5) * 0.18,
        );
        slot.mat.opacity = 0;
      }
    }

    // Update all active smoke puffs (forward drag -> upward rise -> progressive expansion -> natural fade)
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.age += dt;
      const frac = p.age / p.maxAge;
      if (frac >= 1) {
        p.active = false;
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      // Forward momentum eases off as warm breath vapor rises upward
      p.vel.x *= Math.max(0.2, 1 - dt * 1.45);
      p.vel.z *= Math.max(0.2, 1 - dt * 1.45);
      p.vel.y += 0.58 * dt;
      p.sprite.position.addScaledVector(p.vel, dt);

      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(frac, 0.72));
      p.sprite.scale.setScalar(scale);

      // Smooth fade-in then gradual dissipation
      const fadeIn = clamp01(frac / 0.16);
      const fadeOut = 1 - smoothstep((frac - 0.22) / 0.78);
      p.mat.opacity = fadeIn * fadeOut * 0.58;
    }
  }

  private updateParticles(dt: number, elapsed: number): void {
    this.ambientDustPoints.rotation.y = elapsed * 0.03;

    for (const d of this.debrisPool) {
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vel.y -= 15.5 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      if (d.mesh.position.y < 0.08) {
        d.mesh.position.y = 0.08;
        d.vel.y *= -0.35;
        d.vel.x *= 0.65;
        d.vel.z *= 0.65;
      }
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;
    }

    for (const p of this.dustPool) {
      if (!p.active) continue;
      p.age += dt;
      const frac = p.age / p.maxAge;
      if (frac >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.max(0.2, 1 - dt * 2.2));
      p.mesh.scale.setScalar(THREE.MathUtils.lerp(0.35, p.maxScale, frac));
      p.mat.opacity = (1 - frac) * 0.52;
    }
  }

  /**
   * Aligns `defender.root.position` so that `anchorObj` (ankle or head) sits at exact `targetWorldPos`!
   * Guarantees zero floating separation and zero limb clipping!
   */
  private pinDefenderAnchorToWorldPoint(
    anchorObj: THREE.Object3D,
    targetWorldPos: THREE.Vector3,
    minFloorY = 0.08,
  ): void {
    this.defender.root.updateMatrixWorld(true);
    anchorObj.getWorldPosition(_v3);
    _v4.copy(targetWorldPos).sub(_v3);
    this.defender.root.position.add(_v4);
    if (this.defender.root.position.y < minFloorY && targetWorldPos.y < 0.9) {
      // Keep defender from sinking underground while pinned by the ankle during slam
      this.defender.root.position.y = Math.max(this.defender.root.position.y, -0.35);
    }
    this.defender.root.updateMatrixWorld(true);
  }

  public update(elapsed: number, dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const mRig = this.attacker.malakorRig;

    this.hudEffects.flashAlpha = Math.max(0, this.hudEffects.flashAlpha - safeDt * 2.4);
    this.hudEffects.speedLinesAlpha = 0;
    this.hudEffects.vignetteAlpha = 0.28;
    this.hudEffects.fadeBlackAlpha =
      elapsed < 0.35 ? 1 - elapsed / 0.35 : elapsed > 29.4 ? (elapsed - 29.4) / 0.6 : 0;

    let desiredFov = 46;
    const emitSmoke = elapsed < 9.0;

    if (elapsed < 5.0) {
      // =====================================================================
      // 00–05s: MALAKOR AJOELHADO (Kneeling naturally, head down, heavy breath + mouth smoke)
      // =====================================================================
      const p = elapsed / 5.0;
      this.attacker.root.position.set(0, 0, -9.5);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_kneel_breathe',
        phaseTime: elapsed,
        phaseProgress: p,
        eyeBoost: 0.35,
        breathIntensity: 1.0,
      });

      this.resetDefenderPose();
      this.defender.root.position.set(0, 0, 0);
      this.defender.root.rotation.set(0, Math.PI, 0);
      this.defender.torso.rotation.x = 0.08;
      this.defender.leftShoulder.rotation.x = -0.85;
      this.defender.rightShoulder.rotation.x = -0.85;

      // Camera pushes slowly toward Malakor's bowed kneeling face
      desiredFov = THREE.MathUtils.lerp(42, 30, smoothstep(p));
      _camPos.set(
        THREE.MathUtils.lerp(2.4, 1.05, smoothstep(p)),
        THREE.MathUtils.lerp(1.55, 1.12, smoothstep(p)),
        THREE.MathUtils.lerp(-5.6, -7.25, smoothstep(p)),
      );
      _camLook.set(0, THREE.MathUtils.lerp(1.18, 1.15, smoothstep(p)), -9.35);
    } else if (elapsed < 9.0) {
      // =====================================================================
      // 05–09s: OLHAR AMEAÇADOR (Slow head lift, glowing red eyes, glare -> stands up!)
      // =====================================================================
      const p = (elapsed - 5.0) / 4.0;
      this.attacker.root.position.set(0, 0, -9.5);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_glare_rise',
        phaseTime: elapsed,
        phaseProgress: p,
        eyeBoost: 0.55 + smoothstep(p) * 1.45,
        breathIntensity: 1.0 - p * 0.25,
      });

      // Tight dramatic close-up on Malakor's face as eyes blaze, then tracks up as he rises
      const standFollow = smoothstep((p - 0.52) / 0.48);
      desiredFov = THREE.MathUtils.lerp(26, 36, standFollow);
      _camPos.set(
        THREE.MathUtils.lerp(0.62, 1.45, standFollow),
        THREE.MathUtils.lerp(1.32, 2.38, standFollow),
        THREE.MathUtils.lerp(-7.55, -6.5, standFollow),
      );
      _camLook.set(0, THREE.MathUtils.lerp(1.38, 2.48, standFollow), -9.45);
    } else if (elapsed < 13.0) {
      // =====================================================================
      // 09–13s: CORRIDA MONSTRUOSA (Predatory 4-arm sprint + dust/crack footsteps!)
      // =====================================================================
      const p = (elapsed - 9.0) / 4.0;
      const runCurve = Math.pow(p, 1.18);
      const zPos = THREE.MathUtils.lerp(-9.5, -1.75, runCurve);
      this.attacker.root.position.set(0, 0, zPos);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_monster_sprint',
        phaseTime: elapsed - 9.0,
        phaseProgress: p,
        eyeBoost: 1.4,
        breathIntensity: 0,
      });

      this.hudEffects.speedLinesAlpha = 0.22 + p * 0.32;

      // Heavy footsteps producing dust & small cracks every ~0.42s
      const stepIdx = Math.floor((elapsed - 9.0) / 0.42);
      if (stepIdx !== this.lastFootstepIdx) {
        this.lastFootstepIdx = stepIdx;
        const sideX = stepIdx % 2 === 0 ? 0.52 : -0.52;
        this.spawnCrackDecal(sideX, zPos - 0.25, 1.15);
        this.spawnImpactBurst(sideX, zPos - 0.25, 0.48);
        this.shakeStrength = Math.max(this.shakeStrength, 0.14);
        soundSynth.playHit(false);
      }

      // Opponent braces nervously as the 3m colossus charges straight at them
      this.defender.root.position.set(0, 0, 0);
      this.defender.root.rotation.set(0, Math.PI, 0);
      this.defender.torso.rotation.x = -0.14 * p;
      this.defender.leftShoulder.rotation.x = -1.25;
      this.defender.rightShoulder.rotation.x = -1.25;

      // Camera tracks laterally first (9–11.2s) then sweeps dynamically behind Malakor (11.2–13s)
      desiredFov = 54;
      if (p < 0.56) {
        const sp = p / 0.56;
        _camPos.set(THREE.MathUtils.lerp(4.4, 3.6, sp), 1.85, zPos + 1.4);
        _camLook.set(0, 1.75, zPos + 0.6);
      } else {
        const bp = smoothstep((p - 0.56) / 0.44);
        _camPos.set(
          THREE.MathUtils.lerp(3.6, -2.1, bp),
          THREE.MathUtils.lerp(1.85, 2.55, bp),
          zPos - THREE.MathUtils.lerp(-1.4, 4.4, bp),
        );
        _camLook.set(0, 1.65, zPos + 2.2);
      }
    } else if (elapsed < 23.0) {
      // =====================================================================
      // 13–23s: ESMAGAMENTOS ALTERNADOS (5 Slams: Left, Right, Left, Right, Left!)
      // =====================================================================
      const slamLocal = elapsed - 13.0; // 0..10s
      const slamIdx = Math.min(4, Math.floor(slamLocal / 2.0)); // 0..4
      const slamArc = (slamLocal - slamIdx * 2.0) / 2.0; // 0..1 within current slam
      // Alternating sides: 0=Left(-1), 1=Right(+1), 2=Left(-1), 3=Right(+1), 4=Left(-1)
      const prevSide = slamIdx === 0 ? 0.35 : slamIdx % 2 === 0 ? 1 : -1;
      const targetSide = slamIdx % 2 === 0 ? -1 : 1;
      const swingSide = THREE.MathUtils.lerp(prevSide, targetSide, smoothstep(clamp01(slamArc / 0.62)));

      this.attacker.root.position.set(0, 0, -1.65);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_leg_slam',
        phaseTime: slamLocal,
        phaseProgress: slamLocal / 10.0,
        slamSide: swingSide,
        slamArc,
        eyeBoost: 1.6,
        breathIntensity: 0,
      });

      // Animate Malakor FIRST so hand.front.R world transform is exact for this frame!
      this.stepMalakorRig(elapsed, safeDt);

      // Pin defender's REAL ankle tightly inside Malakor's right front palm (`frontR`)!
      const impactPeak = slamArc >= 0.62 && slamArc <= 0.85;
      const defenderSpinPitch = THREE.MathUtils.lerp(Math.PI * 0.72, Math.PI * 1.18, smoothstep(clamp01((slamArc - 0.3) / 0.42)));
      const defenderRoll = swingSide * 0.65;

      this.defender.root.rotation.set(defenderSpinPitch, Math.PI + swingSide * 0.4, defenderRoll);
      // Ragdoll limb whip reaction during swing & slam
      const whip = Math.sin(slamArc * Math.PI * 2) * 0.45;
      this.defender.pelvis.position.set(0, this.defender.basePelvisY, 0);
      this.defender.torso.rotation.set(impactPeak ? -0.55 : 0.25 + whip * 0.35, 0, swingSide * 0.28);
      this.defender.head.rotation.set(impactPeak ? -0.45 : 0.25, 0, whip * 0.3);
      this.defender.leftShoulder.rotation.set(-2.2 + whip, 0, 0.75);
      this.defender.rightShoulder.rotation.set(-2.2 - whip, 0, -0.75);
      this.defender.leftHip.rotation.set(0.35 + whip * 0.4, 0, 0.25);
      this.defender.leftKnee.rotation.set(0.65, 0, 0);
      this.defender.rightHip.rotation.set(-0.08, 0, 0); // grabbed leg stays straight in grip!
      this.defender.rightKnee.rotation.set(0.12, 0, 0);

      if (mRig && mRig.getHandGripWorldTransform('frontR', _v1, _q1)) {
        // Keep impact grounded cleanly above floor while keeping ankle 100% locked inside Malakor's hand!
        if (_v1.y < 0.24) _v1.y = 0.24;
        this.pinDefenderAnchorToWorldPoint(this.defenderAnkleObject, _v1, 0.08);
      }

      // Trigger impact burst, ground crack, stone debris, shake & sound at exact smash moment (slamArc >= 0.64)!
      if (slamArc >= 0.64 && !this.slamHitTriggered[slamIdx]) {
        this.slamHitTriggered[slamIdx] = true;
        const impactX = -targetSide * 2.15;
        const impactZ = -0.35;
        this.spawnCrackDecal(impactX, impactZ, 2.55);
        this.spawnImpactBurst(impactX, impactZ, 1.15);
        this.shakeStrength = 0.68;
        this.hudEffects.flashAlpha = 0.32;
        soundSynth.playHit(true);
      }

      // Dynamic sweeping low-angle action camera following the 5 brutal slams
      desiredFov = 54;
      const camSwivel = Math.sin(slamLocal * 0.55) * 1.4;
      _camPos.set(camSwivel + swingSide * -1.4, 2.25, 4.35);
      _camLook.set(-swingSide * 0.75, 1.35, -0.95);
    } else if (elapsed < 25.0) {
      // =====================================================================
      // 23–25s: AGARRAMENTO PELA CABEÇA (Upper hand grabs opponent's head, lifts off ground, menacing eye contact!)
      // =====================================================================
      const p = (elapsed - 23.0) / 2.0;
      this.attacker.root.position.set(0, 0, -1.65);
      this.attacker.root.rotation.set(0, 0, 0);

      if (!this.headGrabSfxFired) {
        this.headGrabSfxFired = true;
        this.shakeStrength = 0.32;
        soundSynth.playBlock();
      }

      mRig?.setCinematicMode({
        mode: 'u2_head_grab',
        phaseTime: elapsed - 23.0,
        phaseProgress: p,
        eyeBoost: 1.9,
        breathIntensity: 0.4,
      });

      // Animate Malakor first so upper right hand (`backR`) position is exact!
      this.stepMalakorRig(elapsed, safeDt);

      // Defender suspended helplessly by the head, limbs struggling/dangling!
      const dangle = Math.sin(elapsed * 9.5);
      this.defender.root.rotation.set(0.14, Math.PI, 0);
      this.defender.pelvis.position.set(0, this.defender.basePelvisY, 0);
      this.defender.torso.rotation.set(0.18, 0, 0);
      this.defender.head.rotation.set(-0.22, 0, 0);
      // Hands desperately clawing at Malakor's wrist/forearm
      this.defender.leftShoulder.rotation.set(-2.35, 0, 0.25);
      this.defender.leftElbow.rotation.set(-0.85, 0, 0);
      this.defender.rightShoulder.rotation.set(-2.35, 0, -0.25);
      this.defender.rightElbow.rotation.set(-0.85, 0, 0);
      // Dangling legs off the ground
      this.defender.leftHip.rotation.set(0.22 + dangle * 0.2, 0, 0.08);
      this.defender.leftKnee.rotation.set(0.52 + dangle * 0.15, 0, 0);
      this.defender.rightHip.rotation.set(0.22 - dangle * 0.2, 0, -0.08);
      this.defender.rightKnee.rotation.set(0.52 - dangle * 0.15, 0, 0);

      if (mRig && mRig.getHandGripWorldTransform('backR', _v1)) {
        // Ensure opponent hangs cleanly above the floor scaled to their height
        const minHeadY = this.defenderHeight + 0.35;
        if (_v1.y < minHeadY) _v1.y = minHeadY;
        this.pinDefenderAnchorToWorldPoint(this.defenderHeadObject, _v1, 0.28);
        this.throwReleasePos.copy(this.defender.root.position);
      }

      // Intimate dramatic close-up framing BOTH faces (Malakor staring coldly at suspended opponent)
      desiredFov = THREE.MathUtils.lerp(40, 30, smoothstep(p));
      _camPos.set(THREE.MathUtils.lerp(2.75, 2.15, smoothstep(p)), 2.55, THREE.MathUtils.lerp(0.95, 0.25, smoothstep(p)));
      _camLook.set(-0.1, 2.48, -0.95);
    } else if (elapsed < 28.0) {
      // =====================================================================
      // 25–28s: ARREMESSO FINAL (Wind-up -> violent throw across arena -> crater + skid + 35% DAMAGE!)
      // =====================================================================
      const p = (elapsed - 25.0) / 3.0;
      const releaseT = 0.38; // release at 26.14s
      this.attacker.root.position.set(0, 0, -1.65);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_final_throw',
        phaseTime: elapsed - 25.0,
        phaseProgress: p,
        eyeBoost: 2.0,
        breathIntensity: 0,
      });

      this.stepMalakorRig(elapsed, safeDt);

      if (p < releaseT) {
        // Still gripped in upper right hand during violent torso wind-up!
        this.defender.root.rotation.set(0.22, Math.PI, -0.25 * (p / releaseT));
        if (mRig && mRig.getHandGripWorldTransform('backR', _v1)) {
          this.pinDefenderAnchorToWorldPoint(this.defenderHeadObject, _v1, 0.25);
          this.throwReleasePos.copy(this.defender.root.position);
        }
        desiredFov = 46;
        _camPos.set(3.4, 2.35, 1.4);
        _camLook.set(0, 2.2, -1.1);
      } else {
        // LAUNCHED! Opponent hurtles ~24 units far down the devastated wasteland!
        if (!this.throwReleaseSfxFired) {
          this.throwReleaseSfxFired = true;
          this.shakeStrength = 0.55;
          soundSynth.playPowerCast('projectile');
        }
        const flightFrac = clamp01((p - releaseT) / 0.32); // 26.14s -> 27.10s ballistic flight
        const skidFrac = clamp01((p - (releaseT + 0.32)) / (1 - (releaseT + 0.32))); // 27.10s -> 28.0s skid!

        const startX = this.throwReleasePos.x;
        const startY = Math.max(0.55, this.throwReleasePos.y);
        const startZ = this.throwReleasePos.z;
        const landZ = 18.5;
        const finalSkidZ = 24.5;

        if (flightFrac < 1) {
          // High-speed ballistic arc + tumbling spin + crimson speed trail!
          const curZ = THREE.MathUtils.lerp(startZ, landZ, flightFrac);
          const arcY = THREE.MathUtils.lerp(startY, 0.22, flightFrac) + Math.sin(flightFrac * Math.PI) * 3.1;
          const curX = THREE.MathUtils.lerp(startX, 0.4, flightFrac);
          this.defender.root.position.set(curX, arcY, curZ);
          this.defender.root.rotation.set(flightFrac * Math.PI * 3.2, Math.PI, flightFrac * 2.4);

          this.throwTrailMesh.visible = true;
          this.throwTrailMesh.position.set(curX, arcY + 0.5, curZ - 3.6);
          this.throwTrailMat.opacity = 0.72 * (1 - flightFrac * 0.4);
          this.hudEffects.speedLinesAlpha = 0.58;

          desiredFov = 58;
          _camPos.set(curX + 4.4, arcY + 1.85, curZ - 3.2);
          _camLook.set(curX, arcY + 0.5, curZ + 1.2);
        } else {
          // MASSIVE GROUND IMPACT + SKIDDING SLIDE (NEVER teleports or disappears!)
          if (!this.throwImpactFired) {
            this.throwImpactFired = true;
            this.spawnCrackDecal(0.4, landZ, 5.2);
            this.spawnImpactBurst(0.4, landZ, 1.85);
            this.shakeStrength = 1.05;
            this.hudEffects.flashAlpha = 0.78;
            soundSynth.playHit(true);
            soundSynth.playPowerCast('area');
            if (!this.damageApplied) {
              this.damageApplied = true;
              this.callbacks.onImpactApplyDamage(); // EXACT 35% MAX HP APPLIED ONCE!
            }
          }
          this.throwTrailMesh.visible = false;
          const skidEase = 1 - Math.pow(1 - skidFrac, 2.2);
          const curZ = THREE.MathUtils.lerp(landZ, finalSkidZ, skidEase);
          const bounceY = skidFrac < 0.28 ? Math.sin((skidFrac / 0.28) * Math.PI) * 0.45 : 0;
          this.defender.root.position.set(0.4, bounceY, curZ);
          this.defender.root.rotation.set(-Math.PI * 0.48, Math.PI + 0.3, 0.2);
          this.defender.pelvis.position.set(0, 0.24, 0);

          if (skidFrac < 0.78 && Math.random() < 0.55) {
            this.spawnImpactBurst(0.4, curZ - 0.5, 0.45);
          }

          desiredFov = 48;
          _camPos.set(3.8, 1.85, curZ - 4.2);
          _camLook.set(0.4, 0.55, curZ);
        }
      }
    } else {
      // =====================================================================
      // 28–30s: ENCERRAMENTO (Returns to towering Malakor breathing heavily, 4 arms to guard!)
      // =====================================================================
      const p = (elapsed - 28.0) / 2.0;
      this.throwTrailMesh.visible = false;
      this.attacker.root.position.set(0, 0, -1.65);
      this.attacker.root.rotation.set(0, 0, 0);

      mRig?.setCinematicMode({
        mode: 'u2_end_breathe',
        phaseTime: elapsed - 28.0,
        phaseProgress: p,
        eyeBoost: THREE.MathUtils.lerp(1.4, 0.35, p),
        breathIntensity: 0.9,
      });

      // Dim supernatural lights smoothly as scene prepares to restore arena
      this.redSpot.intensity = THREE.MathUtils.lerp(24, 6, p);
      this.purpleSpot.intensity = THREE.MathUtils.lerp(20, 4, p);

      desiredFov = THREE.MathUtils.lerp(36, 44, p);
      _camPos.set(THREE.MathUtils.lerp(-1.4, 0.8, p), THREE.MathUtils.lerp(2.15, 2.35, p), THREE.MathUtils.lerp(2.6, 4.2, p));
      _camLook.set(0, 2.05, -1.65);
    }

    // Update Malakor rig if not already stepped during grab phases
    if (elapsed < 13.0 || elapsed >= 28.0) {
      this.stepMalakorRig(elapsed, safeDt);
    }

    // Update mouth breath smoke (emits ONLY 00–09s, naturally dissipates after 09s!)
    this.emitBreathSmokeFromMouth(safeDt, elapsed, emitSmoke);

    // Update debris & dust particles
    this.updateParticles(safeDt, elapsed);

    // Move dynamic spotlights to keep Malakor dramatically lit
    this.redSpot.position.set(this.attacker.root.position.x + 3.2, 4.2, this.attacker.root.position.z + 3.0);
    this.purpleSpot.position.set(this.attacker.root.position.x - 3.8, 4.8, this.attacker.root.position.z - 2.5);

    // Apply camera & impact shake
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, Math.min(1, safeDt * 7));
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(_camPos);
    if (this.shakeStrength > 0.008) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeStrength;
      this.camera.position.y = Math.max(0.45, this.camera.position.y + (Math.random() - 0.5) * this.shakeStrength);
      this.shakeStrength = Math.max(0, this.shakeStrength - safeDt * 2.1);
    }
    this.camera.lookAt(_camLook);
  }

  private stepMalakorRig(elapsed: number, dt: number): void {
    const mRig = this.attacker.malakorRig;
    if (!mRig) return;
    this.attacker.pelvis.visible = false;
    animateMalakorDualRig(
      mRig,
      {
        form: 'TRANSFORMADO',
        scarStage: 5,
        generalAdaptation: 100,
        hpRatio: 0.35,
        expression: elapsed < 5 ? 'concentrado' : 'furia',
        transformProgress: 1,
        domainActive: false,
        bodyEvolutionActive: true,
        predatorActive: elapsed >= 9 && elapsed < 28,
        regenGlowActive: false,
        showEnergyBlades: false,
        boneBladeCharge: 0.7,
        fourArmComboStep: 0,
      },
      'idle',
      elapsed,
      elapsed,
      dt,
      0,
    );
  }

  public dispose(): void {
    if (!this.damageApplied) {
      this.damageApplied = true;
      this.callbacks.onImpactApplyDamage();
    }

    this.attacker.malakorRig?.clearCinematicMode();
    if (this.attacker.malakorRig) {
      this.attacker.malakorRig.human.root.visible = false;
      this.attacker.malakorRig.transformed.root.visible = true;
    }

    this.resetDefenderPose();
    this.defender.root.position.copy(this.savedDefenderPos);
    this.defender.root.rotation.copy(this.savedDefenderRot);

    this.scene.remove(this.stageRoot);
    this.scene.background = this.savedBackground;
    this.scene.fog = this.savedFog;
    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();

    for (const t of this.disposableTex) t.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();

    this.callbacks.setOriginalArenaVisible?.(true);
  }
}
