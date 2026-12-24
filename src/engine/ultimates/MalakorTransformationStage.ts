import * as THREE from 'three';
import type { MalakorDualRig } from '../malakorRig';

/**
 * MALAKOR — REAFIRMAÇÃO SUPREMA (15s Supernatural Transformation Realm)
 * Temporarily replaces the combat arena with a dark crimson-moon realm:
 *  - Dark ominous sky dome + Giant Glowing Red Moon
 *  - Deep purple atmospheric fog
 *  - Dark cracked obsidian ground with glowing red/purple fissures
 *  - Levitating obsidian rocks slowly orbiting & rising
 *  - Rising crimson & purple energy particles + rupture coat/fissure fragments
 *  - Flickering red & violet lightning bolts
 *  - Expanding shockwave ring on Stage 4 Roar
 *
 * 5-Stage Sequence:
 *  1. (0.0 – 3.0s)  Instabilidade: scars ignite, Malakor trembles & looks at hands
 *  2. (3.0 – 6.5s)  Dor e evolução: drops to knees, glowing red cracks flare, facial close-up
 *  3. (6.5 – 10.5s) Ruptura: coat dissolves first, human body ruptures, 4-arm monster emerges from within
 *  4. (10.5 – 13.8s) Revelação: 3m 4-arm monster fully revealed, lifts head, roars + shockwave + camera pull-back
 *  5. (13.8 – 15.0s) Retorno: realm fades & original arena/camera/controls restore cleanly
 */

function createCrackedRealmFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0c0810';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle basalt stone grain
  for (let i = 0; i < 900; i++) {
    const x = (i * 197) % 512;
    const y = (i * 313) % 512;
    const r = 2 + (i % 7);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30,20,38,0.45)' : 'rgba(6,4,10,0.55)';
    ctx.fillRect(x, y, r, r);
  }

  // Radial & jagged crimson-purple cracks glowing from center
  const cx = 256;
  const cy = 256;
  for (let b = 0; b < 22; b++) {
    let ang = (b / 22) * Math.PI * 2 + (b % 3) * 0.11;
    let x = cx;
    let y = cy;
    ctx.strokeStyle = b % 3 === 0 ? '#a855f7' : '#ef4444';
    ctx.lineWidth = b % 4 === 0 ? 3.2 : 1.8;
    ctx.shadowColor = b % 3 === 0 ? '#9333ea' : '#dc2626';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 9; s++) {
      ang += (((b * 13 + s * 7) % 11) - 5) * 0.09;
      const step = 18 + ((b + s * 3) % 18);
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBloodMoonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(118, 114, 18, 128, 128, 124);
  grad.addColorStop(0, '#ff6b6b');
  grad.addColorStop(0.45, '#dc2626');
  grad.addColorStop(0.82, '#7f1d1d');
  grad.addColorStop(1, '#2a0408');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Dark lunar maria blotches
  for (let i = 0; i < 36; i++) {
    const x = 35 + ((i * 67) % 186);
    const y = 35 + ((i * 97) % 186);
    const r = 8 + (i % 22);
    ctx.fillStyle = 'rgba(42, 4, 10, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FloatingRockData {
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
  scale: number;
  rotSpeed: number;
}

interface EnergySparkData {
  angle: number;
  radius: number;
  y: number;
  vy: number;
  speed: number;
  scale: number;
}

interface ShardData {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  active: boolean;
}

const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _qRot = new THREE.Quaternion();
const _eRot = new THREE.Euler();

export class MalakorTransformationStage {
  public readonly group = new THREE.Group();
  private readonly floorTex: THREE.CanvasTexture;
  private readonly moonTex: THREE.CanvasTexture;
  private readonly rocksMesh: THREE.InstancedMesh;
  private readonly rocksData: FloatingRockData[] = [];
  private readonly sparksMesh: THREE.InstancedMesh;
  private readonly sparksData: EnergySparkData[] = [];
  private readonly shards: ShardData[] = [];
  private readonly lightningBolts: THREE.Line[] = [];
  private readonly shockwaveRing: THREE.Mesh;
  private readonly shockwaveMat: THREE.MeshBasicMaterial;
  private readonly groundFissureRing: THREE.Mesh;
  private readonly groundFissureMat: THREE.MeshBasicMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly moonHaloMat: THREE.MeshBasicMaterial;
  private readonly moonOuterHaloMat: THREE.MeshBasicMaterial;
  private readonly redLight: THREE.PointLight;
  private readonly purpleLight: THREE.PointLight;
  private readonly underLight: THREE.PointLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly moonGroup = new THREE.Group();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private shardsLaunched = false;
  private shockwaveStarted = false;
  private shockwaveAge = 0;

  constructor(actorOrigin: THREE.Vector3, forwardDir: THREE.Vector3, isLowEnd = false) {
    this.group.name = 'Malakor_Supernatural_Transform_Realm';
    this.group.position.copy(actorOrigin);

    // 1. Dark Cracked Obsidian Ground
    this.floorTex = createCrackedRealmFloorTexture();
    const floorGeo = new THREE.CircleGeometry(46, 40);
    this.floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.72,
      metalness: 0.16,
      emissive: '#450a18',
      emissiveIntensity: 0.6,
    });
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.02;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);
    this.disposableGeos.push(floorGeo);
    this.disposableMats.push(this.floorMat);

    // 2. Giant Glowing Blood-Red Moon placed dramatically behind Malakor relative to camera!
    this.moonTex = createBloodMoonTexture();
    const moonGeo = new THREE.SphereGeometry(9.5, 24, 20);
    const moonMat = new THREE.MeshBasicMaterial({ map: this.moonTex, fog: false });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    const haloGeo = new THREE.RingGeometry(9.2, 14.5, 40);
    this.moonHaloMat = new THREE.MeshBasicMaterial({
      color: '#dc2626',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const haloMesh = new THREE.Mesh(haloGeo, this.moonHaloMat);
    const outerHaloGeo = new THREE.RingGeometry(13.8, 22.0, 40);
    this.moonOuterHaloMat = new THREE.MeshBasicMaterial({
      color: '#7f1d1d',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const outerHaloMesh = new THREE.Mesh(outerHaloGeo, this.moonOuterHaloMat);
    this.moonGroup.add(moonMesh, haloMesh, outerHaloMesh);
    // Position behind Malakor (negative forwardDir) & high in sky
    this.moonGroup.position.set(-forwardDir.x * 34, 15.5, -forwardDir.z * 34);
    this.moonGroup.lookAt(actorOrigin.x, 3, actorOrigin.z);
    this.group.add(this.moonGroup);
    this.disposableGeos.push(moonGeo, haloGeo, outerHaloGeo);
    this.disposableMats.push(moonMat, this.moonHaloMat, this.moonOuterHaloMat);

    // 3. Levitating Jagged Floating Rocks (InstancedMesh for crisp Android FPS)
    const rockCount = isLowEnd ? 18 : 34;
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#1f1628',
      roughness: 0.85,
      metalness: 0.12,
      emissive: '#4c0519',
      emissiveIntensity: 0.35,
      flatShading: true,
    });
    this.rocksMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    this.rocksMesh.frustumCulled = false;
    for (let i = 0; i < rockCount; i++) {
      this.rocksData.push({
        angle: (i / rockCount) * Math.PI * 2 + (i % 5) * 0.23,
        radius: 3.2 + (i % 9) * 1.15,
        baseY: 0.5 + (i % 7) * 0.95,
        speed: (0.28 + (i % 5) * 0.14) * (i % 2 === 0 ? 1 : -1),
        scale: 0.55 + (i % 6) * 0.26,
        rotSpeed: 0.5 + (i % 4) * 0.35,
      });
    }
    this.group.add(this.rocksMesh);
    this.disposableGeos.push(rockGeo);
    this.disposableMats.push(rockMat);

    // 4. Rising Crimson & Purple Energy Particles (InstancedMesh)
    const sparkCount = isLowEnd ? 40 : 84;
    const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: '#ff3b5c',
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.sparksMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    this.sparksMesh.frustumCulled = false;
    const cRed = new THREE.Color('#ef4444');
    const cPurple = new THREE.Color('#a855f7');
    for (let i = 0; i < sparkCount; i++) {
      this.sparksData.push({
        angle: Math.random() * Math.PI * 2,
        radius: 0.45 + Math.random() * 4.4,
        y: Math.random() * 5.2,
        vy: 1.4 + Math.random() * 2.8,
        speed: (1.0 + Math.random() * 1.8) * (i % 2 === 0 ? 1 : -1),
        scale: 0.6 + Math.random() * 1.1,
      });
      this.sparksMesh.setColorAt(i, i % 3 === 0 ? cPurple : cRed);
    }
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;
    this.group.add(this.sparksMesh);
    this.disposableGeos.push(sparkGeo);
    this.disposableMats.push(sparkMat);

    // 5. Coat & Rupture Fragments (erupt outward during Stage 3 Ruptura)
    const shardGeo = new THREE.TetrahedronGeometry(0.18, 0);
    const shardMatCoat = new THREE.MeshStandardMaterial({
      color: '#1b1024',
      emissive: '#9333ea',
      emissiveIntensity: 0.9,
      roughness: 0.5,
      flatShading: true,
    });
    const shardMatRed = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: 1.8,
      roughness: 0.3,
      flatShading: true,
    });
    this.disposableGeos.push(shardGeo);
    this.disposableMats.push(shardMatCoat, shardMatRed);
    const shardCount = isLowEnd ? 16 : 28;
    for (let i = 0; i < shardCount; i++) {
      const m = new THREE.Mesh(shardGeo, i % 2 === 0 ? shardMatCoat : shardMatRed);
      m.visible = false;
      this.group.add(m);
      this.shards.push({
        mesh: m,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        active: false,
      });
    }

    // 6. Red & Purple Jagged Lightning Bolts
    const boltCount = isLowEnd ? 4 : 7;
    for (let i = 0; i < boltCount; i++) {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 8; s++) pts.push(new THREE.Vector3(0, s, 0));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? '#ff2a4d' : '#c084fc',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      this.group.add(line);
      this.lightningBolts.push(line);
      this.disposableGeos.push(geo);
      this.disposableMats.push(mat);
    }

    // 7. Ground Fissure Glow Ring & Stage 4 Expanding Roar Shockwave
    const fissGeo = new THREE.RingGeometry(0.75, 2.4, 32);
    this.groundFissureMat = new THREE.MeshBasicMaterial({
      color: '#dc2626',
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundFissureRing = new THREE.Mesh(fissGeo, this.groundFissureMat);
    this.groundFissureRing.rotation.x = -Math.PI / 2;
    this.groundFissureRing.position.y = 0.06;
    this.group.add(this.groundFissureRing);

    const waveGeo = new THREE.RingGeometry(0.6, 1.4, 36);
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: '#ff2e4c',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockwaveRing = new THREE.Mesh(waveGeo, this.shockwaveMat);
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.14;
    this.shockwaveRing.visible = false;
    this.group.add(this.shockwaveRing);
    this.disposableGeos.push(fissGeo, waveGeo);
    this.disposableMats.push(this.groundFissureMat, this.shockwaveMat);

    // 8. Dramatic Supernatural Blood-Moon Lighting
    this.redLight = new THREE.PointLight('#ef4444', 18, 24, 1.25);
    this.redLight.position.set(forwardDir.x * 2.4, 2.2, forwardDir.z * 2.4);
    this.purpleLight = new THREE.PointLight('#9333ea', 16, 24, 1.25);
    this.purpleLight.position.set(-forwardDir.x * 3.0, 4.2, -forwardDir.z * 3.0);
    this.underLight = new THREE.PointLight('#ff1e3c', 10, 14, 1.4);
    this.underLight.position.set(0, 0.38, 0.35);
    this.rimLight = new THREE.DirectionalLight('#ff4d6d', 2.6);
    this.rimLight.position.set(-forwardDir.x * 8, 8.5, -forwardDir.z * 8);
    this.group.add(this.redLight, this.purpleLight, this.underLight, this.rimLight);
  }

  public update(
    t: number,
    dur: number,
    dt: number,
    malakorRig: MalakorDualRig | undefined,
  ): {
    stage: 1 | 2 | 3 | 4 | 5;
    cameraOffsetForward: number;
    cameraOffsetRight: number;
    cameraY: number;
    lookY: number;
    cameraShake: number;
    triggerRoarSfx: boolean;
    triggerRuptureSfx: boolean;
  } {
    const prog = THREE.MathUtils.clamp(t / Math.max(0.1, dur), 0, 1);

    // Animate levitating floating rocks rising as power builds
    const liftBoost = 1 + prog * 2.2;
    for (let i = 0; i < this.rocksData.length; i++) {
      const r = this.rocksData[i];
      r.angle += r.speed * dt * (1 + prog * 0.9);
      const y = r.baseY + Math.sin(t * 1.9 + i) * 0.35 + prog * 1.35;
      _vPos.set(Math.cos(r.angle) * r.radius, y, Math.sin(r.angle) * r.radius);
      _eRot.set(t * r.rotSpeed, t * r.rotSpeed * 0.7, i);
      _qRot.setFromEuler(_eRot);
      _vScale.setScalar(r.scale * (0.9 + liftBoost * 0.08));
      _m4.compose(_vPos, _qRot, _vScale);
      this.rocksMesh.setMatrixAt(i, _m4);
    }
    this.rocksMesh.instanceMatrix.needsUpdate = true;

    // Animate rising red & purple energy particles
    for (let i = 0; i < this.sparksData.length; i++) {
      const sp = this.sparksData[i];
      sp.angle += sp.speed * dt;
      sp.y += sp.vy * dt * (1 + prog * 1.4);
      if (sp.y > 6.5) sp.y = 0.1;
      const rad = sp.radius * (1 - sp.y * 0.06);
      _vPos.set(Math.cos(sp.angle) * rad, sp.y, Math.sin(sp.angle) * rad);
      _qRot.identity();
      _vScale.setScalar(sp.scale * (1 + prog * 0.5));
      _m4.compose(_vPos, _qRot, _vScale);
      this.sparksMesh.setMatrixAt(i, _m4);
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;

    // Flickering supernatural red & purple lightning bolts
    const boltActivity = t >= 2.2 && t <= 13.8 ? 1 : 0;
    for (let i = 0; i < this.lightningBolts.length; i++) {
      const line = this.lightningBolts[i];
      const mat = line.material as THREE.LineBasicMaterial;
      const flash = boltActivity > 0 && Math.sin(t * (17 + i * 5.3) + i * 2.1) > 0.72;
      mat.opacity = flash ? 0.92 : 0;
      if (flash) {
        const ang = (i / this.lightningBolts.length) * Math.PI * 2 + t * 2.3;
        const baseR = 1.6 + (i % 3) * 1.6;
        const bx = Math.cos(ang) * baseR;
        const bz = Math.sin(ang) * baseR;
        const posAttr = line.geometry.attributes.position as THREE.BufferAttribute;
        for (let s = 0; s <= 8; s++) {
          const frac = s / 8;
          const jitter = s === 0 || s === 8 ? 0 : 0.65;
          posAttr.setXYZ(
            s,
            bx + (Math.random() - 0.5) * jitter,
            frac * 9.5,
            bz + (Math.random() - 0.5) * jitter,
          );
        }
        posAttr.needsUpdate = true;
      }
    }

    // Ground fissure pulse & Blood-Red Moon volumetric corona breathing
    this.groundFissureRing.rotation.z += dt * (1.2 + prog * 2.4);
    this.groundFissureRing.scale.setScalar(1 + prog * 1.45 + Math.sin(t * 8) * 0.08);
    this.groundFissureMat.opacity = 0.38 + prog * 0.54;
    const moonPulse = 0.88 + Math.sin(t * 4.2) * 0.12;
    this.moonHaloMat.opacity = (0.36 + prog * 0.34) * moonPulse;
    this.moonOuterHaloMat.opacity = (0.18 + prog * 0.24) * moonPulse;
    this.floorMat.emissiveIntensity = 0.55 + prog * 0.85 + Math.sin(t * 7.0) * 0.1;

    // Update flying rupture coat/body fragments
    for (const sh of this.shards) {
      if (!sh.active) continue;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.vel.y += 1.2 * dt; // supernatural upward pull
      sh.mesh.rotation.x += sh.rotVel.x * dt;
      sh.mesh.rotation.y += sh.rotVel.y * dt;
      sh.mesh.rotation.z += sh.rotVel.z * dt;
      sh.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 0.55));
      if (sh.mesh.scale.x < 0.08) {
        sh.active = false;
        sh.mesh.visible = false;
      }
    }

    // Update Stage 4 Shockwave ring
    if (this.shockwaveStarted) {
      this.shockwaveAge += dt;
      const wp = THREE.MathUtils.clamp(this.shockwaveAge / 1.85, 0, 1);
      this.shockwaveRing.visible = wp < 1;
      this.shockwaveRing.scale.setScalar(1 + wp * 22);
      this.shockwaveMat.opacity = (1 - wp) * 0.92;
    }

    let stage: 1 | 2 | 3 | 4 | 5 = 1;
    let cameraOffsetForward = 3.2;
    let cameraOffsetRight = 0.5;
    let cameraY = 1.6;
    let lookY = 1.5;
    let cameraShake = 0;
    let triggerRoarSfx = false;
    let triggerRuptureSfx = false;

    if (t < 3.0) {
      // ETAPA 1 (0–3s) — INSTABILIDADE: stops fighting, scars blaze intensely, looks at trembling hands
      stage = 1;
      const p1 = t / 3.0;
      malakorRig?.setCinematicMode({
        mode: 'transform_instability',
        phaseTime: t,
        phaseProgress: p1,
        coatDissolve: 0,
        bodyDissolve: 0,
        monsterDissolve: 1,
        eyeBoost: p1 * 0.7,
        breathIntensity: 0.6,
      });
      cameraOffsetForward = THREE.MathUtils.lerp(3.4, 2.25, p1);
      cameraOffsetRight = THREE.MathUtils.lerp(0.95, 0.3, p1);
      cameraY = THREE.MathUtils.lerp(1.65, 1.48, p1);
      lookY = 1.52;
      this.redLight.intensity = 14 + p1 * 14;
      this.purpleLight.intensity = 12 + p1 * 10;
      this.underLight.intensity = 8 + p1 * 10;
      this.rimLight.intensity = 2.4 + p1 * 0.9;
    } else if (t < 6.5) {
      // ETAPA 2 (3–6.5s) — DOR E EVOLUÇÃO: hunches, drops to knees (Fixing_Kneeling_Base + agony upper body), dramatic facial close-up
      stage = 2;
      const p2 = (t - 3.0) / 3.5;
      malakorRig?.setCinematicMode({
        mode: 'transform_kneel_pain',
        phaseTime: t - 3.0,
        phaseProgress: p2,
        coatDissolve: p2 > 0.75 ? (p2 - 0.75) * 0.6 : 0,
        bodyDissolve: 0,
        monsterDissolve: 1,
        eyeBoost: 0.8 + p2 * 0.5,
        breathIntensity: 0.9,
      });
      cameraOffsetForward = THREE.MathUtils.lerp(2.4, 1.45, p2);
      cameraOffsetRight = THREE.MathUtils.lerp(0.35, -0.25, p2);
      cameraY = THREE.MathUtils.lerp(1.42, 1.18, p2);
      lookY = THREE.MathUtils.lerp(1.45, 1.15, p2);
      cameraShake = 0.08 + p2 * 0.14;
      this.redLight.intensity = 26 + Math.sin(t * 16) * 9;
      this.purpleLight.intensity = 20 + p2 * 14;
      this.underLight.intensity = 22 + Math.sin(t * 12) * 6;
      this.rimLight.intensity = 3.3 + p2 * 1.1;
    } else if (t < 10.5) {
      // ETAPA 3 (6.5–10.5s) — RUPTURA: coat dissolves FIRST -> human body ruptures -> monster rises from within!
      stage = 3;
      const p3 = (t - 6.5) / 4.0;
      const coatDissolve = THREE.MathUtils.clamp(p3 / 0.42, 0, 1);
      const bodyDissolve = THREE.MathUtils.clamp((p3 - 0.25) / 0.52, 0, 1);
      const monsterDissolve = 1 - THREE.MathUtils.clamp((p3 - 0.34) / 0.56, 0, 1);

      if (!this.shardsLaunched && p3 >= 0.12) {
        this.shardsLaunched = true;
        triggerRuptureSfx = true;
        for (let i = 0; i < this.shards.length; i++) {
          const sh = this.shards[i];
          const ang = (i / this.shards.length) * Math.PI * 2;
          sh.mesh.visible = true;
          sh.mesh.position.set(Math.cos(ang) * 0.35, 0.7 + (i % 5) * 0.32, Math.sin(ang) * 0.35);
          sh.mesh.scale.setScalar(0.85 + (i % 4) * 0.28);
          sh.vel.set(Math.cos(ang) * (2.6 + (i % 4) * 0.8), 1.4 + (i % 3) * 0.9, Math.sin(ang) * (2.6 + (i % 4) * 0.8));
          sh.rotVel.set(4 + (i % 3), 5 + (i % 4), 3 + (i % 5));
          sh.active = true;
        }
      }

      malakorRig?.setCinematicMode({
        mode: 'transform_rupture',
        phaseTime: t - 6.5,
        phaseProgress: p3,
        coatDissolve,
        bodyDissolve,
        monsterDissolve,
        eyeBoost: 1.35,
        breathIntensity: 1.0,
      });

      cameraOffsetForward = THREE.MathUtils.lerp(2.2, 4.9, p3);
      cameraOffsetRight = Math.sin(p3 * Math.PI) * 1.85;
      cameraY = THREE.MathUtils.lerp(1.25, 2.15, p3);
      lookY = THREE.MathUtils.lerp(1.35, 2.0, p3);
      cameraShake = 0.26 + Math.sin(p3 * Math.PI) * 0.22;
      this.redLight.intensity = 42 + Math.sin(t * 24) * 14;
      this.purpleLight.intensity = 36 + Math.cos(t * 20) * 10;
      this.underLight.intensity = 34 + Math.sin(t * 22) * 10;
      this.rimLight.intensity = 4.6 + Math.sin(p3 * Math.PI) * 1.2;
    } else if (t < 13.8) {
      // ETAPA 4 (10.5–13.8s) — REVELAÇÃO: 3m 4-arm monster fully revealed, lifts head & roars + shockwave!
      stage = 4;
      const p4 = (t - 10.5) / 3.3;
      if (!this.shockwaveStarted && p4 >= 0.2) {
        this.shockwaveStarted = true;
        this.shockwaveAge = 0;
        triggerRoarSfx = true;
      }
      malakorRig?.setCinematicMode({
        mode: 'transform_roar',
        phaseTime: t - 10.5,
        phaseProgress: p4,
        coatDissolve: 1,
        bodyDissolve: 1,
        monsterDissolve: 0,
        eyeBoost: 1.4,
        breathIntensity: 0.9,
      });
      // Dramatic pull-back revealing all 4 arms and towering ~3m silhouette against the giant red moon!
      cameraOffsetForward = THREE.MathUtils.lerp(4.4, 7.6, p4);
      cameraOffsetRight = THREE.MathUtils.lerp(0.6, -0.45, p4);
      cameraY = THREE.MathUtils.lerp(1.85, 2.55, p4);
      lookY = 1.95;
      cameraShake = p4 >= 0.2 && p4 <= 0.65 ? 0.36 : 0.06;
      this.redLight.intensity = 34;
      this.purpleLight.intensity = 24;
      this.underLight.intensity = 22;
      this.rimLight.intensity = 4.2;
    } else {
      // ETAPA 5 (13.8–15.0s) — RETORNO: settles cleanly before restoring arena
      stage = 5;
      const p5 = (t - 13.8) / 1.2;
      malakorRig?.setCinematicMode({
        mode: 'u2_end_breathe',
        phaseTime: t - 13.8,
        phaseProgress: p5,
        coatDissolve: 1,
        bodyDissolve: 1,
        monsterDissolve: 0,
        eyeBoost: (1 - p5) * 0.8,
        breathIntensity: 0.7,
      });
      cameraOffsetForward = THREE.MathUtils.lerp(7.6, 6.8, p5);
      cameraOffsetRight = THREE.MathUtils.lerp(-0.45, 0.2, p5);
      cameraY = 2.4;
      lookY = 1.85;
      this.redLight.intensity = THREE.MathUtils.lerp(34, 8, p5);
      this.purpleLight.intensity = THREE.MathUtils.lerp(24, 4, p5);
      this.underLight.intensity = THREE.MathUtils.lerp(22, 4, p5);
      this.rimLight.intensity = THREE.MathUtils.lerp(4.2, 1.8, p5);
    }

    return {
      stage,
      cameraOffsetForward,
      cameraOffsetRight,
      cameraY,
      lookY,
      cameraShake,
      triggerRoarSfx,
      triggerRuptureSfx,
    };
  }

  public dispose(): void {
    this.floorTex.dispose();
    this.moonTex.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
