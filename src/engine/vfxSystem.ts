import * as THREE from 'three';
import {
  buildNexusAbyssSerpent3D,
  buildNexusPrimordialPlasmaDragon3D,
} from './nexusReworkRig';
import {
  animateKaijuRig,
  buildKaijuRig,
  KAIJU_FORMS,
  KAIJU_PALETTE,
  KaijuAnimClip,
  KaijuRig,
  MEGA_FORM,
  MEGA_SEQUENCE_DURATION,
} from './kaijuMesh';

export interface ActiveProjectile {
  id: number;
  ownerSide: 1 | 2;
  techniqueName: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  damage: number;
  knockback: number;
  colorHex: string;
  life: number;
  maxLife: number;
  isHoming: boolean;
  isPiercing: boolean;
  hitDone: boolean;
  effectTag: 'burn' | 'freeze' | 'shock' | 'slow' | 'blind' | 'pull' | 'gravity' | 'none';
}

export interface ActiveAreaField {
  id: number;
  ownerSide: 1 | 2;
  techniqueName: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  damagePerTick: number;
  tickTimer: number;
  life: number;
  maxLife: number;
  effectTag: 'burn' | 'freeze' | 'shock' | 'slow' | 'blind' | 'pull' | 'gravity' | 'none';
  hitInstantDone: boolean;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
}

interface SlashRayBurst {
  group: THREE.Group;
  life: number;
  maxLife: number;
}

export type SummonKind = 'clone' | 'illusion' | 'summon';

export interface SummonedClone {
  id: number;
  ownerSide: 1 | 2;
  kind: SummonKind;
  label: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  facingYaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  colorHex: string;
  life: number;
  attackCooldown: number;
  hitFlashTimer: number;
  // Articulated 3D Kaiju companion fields (Morkai)
  kaijuRig?: KaijuRig;
  kaijuStage?: number; // 0..5
  kaijuMega?: boolean;
  kaijuMegaTimer?: number;
  kaijuMegaSequenceTimer?: number; // -1 inactive, 0..MEGA_SEQUENCE_DURATION during live transformation
  kaijuMegaShockDone?: boolean;
  kaijuExhaustionTimer?: number;
  kaijuMasteryFactor?: number; // 0..1 from Lv.80..100
  kaijuClip?: KaijuAnimClip;
  kaijuClipTime?: number;
  kaijuClipLockTimer?: number;
  kaijuLightningCooldown?: number;
  kaijuMoving?: boolean;
  kaijuRunning?: boolean;
  kaijuElapsed?: number;
}

let nextVfxId = 1;

/**
 * PS1-inspired 3D particle, projectile, area field, and Legend-of-Legaia style impact ray system.
 */
export class VFXSystem {
  public projectiles: ActiveProjectile[] = [];
  public areaFields: ActiveAreaField[] = [];
  public clones: SummonedClone[] = [];
  private particles: ParticleItem[] = [];
  private slashBursts: SlashRayBurst[] = [];
  private scene: THREE.Scene;

  private sharedBoxGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private sharedOctGeo = new THREE.OctahedronGeometry(0.18, 0);
  private sharedSpikeGeo = new THREE.ConeGeometry(0.06, 0.95, 4);
  private sharedUnitConeGeo = new THREE.ConeGeometry(1, 1, 8);
  private sharedUnitIcoGeo = new THREE.IcosahedronGeometry(1, 0);
  private sharedUnitOctGeo = new THREE.OctahedronGeometry(1, 0);
  private sharedUnitCircleGeo = new THREE.CircleGeometry(1, 14);
  private sharedUnitRingGeo = new THREE.RingGeometry(0.82, 1, 16);
  private sharedSpireGeo = new THREE.ConeGeometry(0.18, 1.0, 4);
  private readonly MAX_PARTICLES = 64;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Legend of Legaia / Toshinden style radiating PS1 impact rays + spark blocks on hit!
   */
  public spawnImpactBurst(pos: THREE.Vector3, colorHex: string, heavy = false): void {
    const group = new THREE.Group();
    group.position.copy(pos);

    const rayCount = heavy ? 10 : 6;
    const matMain = new THREE.MeshBasicMaterial({
      color: heavy ? '#fde047' : colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const matCore = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 1,
    });

    const core = new THREE.Mesh(this.sharedOctGeo, matCore);
    core.scale.setScalar(heavy ? 1.8 : 1.1);
    group.add(core);

    for (let i = 0; i < rayCount; i++) {
      const spike = new THREE.Mesh(this.sharedSpikeGeo, matMain);
      const theta = (i / rayCount) * Math.PI * 2 + Math.random() * 0.4;
      const phi = (Math.random() - 0.5) * Math.PI * 0.85;
      spike.rotation.set(phi, theta, Math.random() * Math.PI);
      const len = heavy ? 1.25 + Math.random() * 0.9 : 0.75 + Math.random() * 0.45;
      spike.scale.set(heavy ? 1.2 : 0.85, len, heavy ? 1.2 : 0.85);
      group.add(spike);
    }

    this.scene.add(group);
    this.slashBursts.push({ group, life: 0, maxLife: heavy ? 0.28 : 0.19 });

    // Chunky PS1 spark blocks (capped for smooth frame rate on PC & mobile)
    const sparkCount = Math.min(heavy ? 10 : 5, Math.max(0, this.MAX_PARTICLES - this.particles.length));
    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? colorHex : '#ffedd5',
        transparent: true,
        opacity: 0.95,
      });
      const m = new THREE.Mesh(this.sharedBoxGeo, mat);
      m.position.copy(pos);
      const speed = (heavy ? 5.5 : 3.4) + Math.random() * 3.5;
      const ang = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * 0.9;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * speed, Math.abs(elev) * speed + 1.4, Math.sin(ang) * speed),
        rotSpeed: new THREE.Vector3(8, 10, 6),
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        startScale: heavy ? 1.3 : 0.85,
        endScale: 0.05,
        gravity: 11,
      });
    }
  }

  /**
   * Toshinden-style layered PS1 fiery/energy explosion plume!
   */
  public spawnExplosion(pos: THREE.Vector3, colorHex: string, secondaryHex: string, scale = 1.0): void {
    this.spawnImpactBurst(pos, colorHex, true);
    const puffs = Math.min(8, Math.max(0, this.MAX_PARTICLES - this.particles.length));
    for (let i = 0; i < puffs; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? colorHex : secondaryHex,
        transparent: true,
        opacity: 0.9,
      });
      const m = new THREE.Mesh(this.sharedOctGeo, mat);
      m.position.copy(pos).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.8 * scale,
          Math.random() * 0.6 * scale,
          (Math.random() - 0.5) * 0.8 * scale,
        ),
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.5 * scale,
          1.8 + Math.random() * 3.2 * scale,
          (Math.random() - 0.5) * 4.5 * scale,
        ),
        rotSpeed: new THREE.Vector3(4, 5, 3),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        startScale: 1.4 * scale,
        endScale: 3.1 * scale,
        gravity: -1.5,
      });
    }
  }

  public spawnTrailParticle(pos: THREE.Vector3, colorHex: string, scale = 0.8): void {
    if (this.particles.length >= this.MAX_PARTICLES) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.8,
    });
    const m = new THREE.Mesh(this.sharedBoxGeo, mat);
    m.position.copy(pos);
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.8 + Math.random() * 0.9, (Math.random() - 0.5) * 0.9),
      rotSpeed: new THREE.Vector3(3, 4, 2),
      life: 0,
      maxLife: 0.32,
      startScale: scale,
      endScale: 0.05,
      gravity: 0,
    });
  }

  public spawnProjectile(params: {
    ownerSide: 1 | 2;
    techniqueName: string;
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    radius: number;
    damage: number;
    knockback: number;
    colorHex: string;
    secondaryHex: string;
    maxLife: number;
    isHoming?: boolean;
    effectTag?: ActiveProjectile['effectTag'];
    shape?: 'orb' | 'spear' | 'shard' | 'abyss_serpent' | 'plasma_dragon' | 'wind_blade';
    spearLength?: number;
  }): ActiveProjectile {
    const group = new THREE.Group();
    group.position.copy(params.origin);

    if (params.shape === 'spear') {
      const len = params.spearLength ?? 1.6;
      const tipRadius = Math.max(0.08, params.radius * 0.38);

      // Sharp hypersonic metallic cone pointing along +Z (direction of travel)
      const spearBody = new THREE.Mesh(
        new THREE.ConeGeometry(tipRadius, len, 10),
        new THREE.MeshBasicMaterial({ color: params.colorHex }),
      );
      spearBody.rotation.x = Math.PI / 2;

      const whiteCore = new THREE.Mesh(
        new THREE.ConeGeometry(tipRadius * 0.55, len * 0.92, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      whiteCore.rotation.x = Math.PI / 2;
      whiteCore.position.z = len * 0.04;

      const shockRing = new THREE.Mesh(
        new THREE.TorusGeometry(tipRadius * 1.9, tipRadius * 0.25, 6, 12),
        new THREE.MeshBasicMaterial({
          color: params.secondaryHex,
          transparent: true,
          opacity: 0.85,
        }),
      );
      shockRing.position.z = -len * 0.22;

      const trailCone = new THREE.Mesh(
        new THREE.ConeGeometry(tipRadius * 1.2, len * 0.7, 8),
        new THREE.MeshBasicMaterial({
          color: params.secondaryHex,
          transparent: true,
          opacity: 0.55,
        }),
      );
      trailCone.rotation.x = -Math.PI / 2;
      trailCone.position.z = -len * 0.72;

      group.add(spearBody, whiteCore, shockRing, trailCone);
    } else if (params.shape === 'shard') {
      const metalShard = new THREE.Mesh(
        new THREE.BoxGeometry(params.radius * 0.55, params.radius * 0.55, params.radius * 2.4),
        new THREE.MeshStandardMaterial({
          color: '#64748b',
          metalness: 0.8,
          roughness: 0.25,
          flatShading: true,
        }),
      );
      const magAura = new THREE.Mesh(
        new THREE.OctahedronGeometry(params.radius * 0.95, 0),
        new THREE.MeshBasicMaterial({
          color: params.colorHex,
          transparent: true,
          opacity: 0.7,
        }),
      );
      group.add(metalShard, magAura);
    } else if (params.shape === 'abyss_serpent') {
      const serpent = buildNexusAbyssSerpent3D(Math.max(0.85, params.radius * 1.35));
      group.add(serpent);
    } else if (params.shape === 'plasma_dragon') {
      const dragon = buildNexusPrimordialPlasmaDragon3D(Math.max(0.95, params.radius * 1.45));
      group.add(dragon);
    } else if (params.shape === 'wind_blade') {
      const bladeMat = new THREE.MeshBasicMaterial({
        color: params.colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      });
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(params.radius * 2.2, params.radius * 0.24, 5, 16, Math.PI * 0.85),
        bladeMat,
      );
      crescent.rotation.set(Math.PI / 2, 0, -Math.PI * 0.42);
      const edge = new THREE.Mesh(
        new THREE.TorusGeometry(params.radius * 2.35, params.radius * 0.1, 4, 16, Math.PI * 0.78),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 }),
      );
      edge.rotation.set(Math.PI / 2, 0, -Math.PI * 0.39);
      group.add(crescent, edge);
    } else {
      const core = new THREE.Mesh(
        this.sharedUnitIcoGeo,
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      core.scale.setScalar(params.radius * 0.72);
      const shell = new THREE.Mesh(
        this.sharedUnitOctGeo,
        new THREE.MeshBasicMaterial({
          color: params.colorHex,
          transparent: true,
          opacity: 0.82,
        }),
      );
      shell.scale.setScalar(params.radius * 1.15);
      const tail = new THREE.Mesh(
        this.sharedUnitConeGeo,
        new THREE.MeshBasicMaterial({
          color: params.secondaryHex,
          transparent: true,
          opacity: 0.65,
        }),
      );
      tail.scale.set(params.radius * 0.65, params.radius * 2.4, params.radius * 0.65);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -params.radius * 1.2;

      group.add(core, shell, tail);
    }

    group.lookAt(params.origin.clone().add(params.direction));
    this.scene.add(group);

    const proj: ActiveProjectile = {
      id: nextVfxId++,
      ownerSide: params.ownerSide,
      techniqueName: params.techniqueName,
      mesh: group,
      position: params.origin.clone(),
      velocity: params.direction.clone().normalize().multiplyScalar(params.speed),
      radius: params.radius,
      damage: params.damage,
      knockback: params.knockback,
      colorHex: params.colorHex,
      life: 0,
      maxLife: params.maxLife,
      isHoming: !!params.isHoming,
      isPiercing: false,
      hitDone: false,
      effectTag: params.effectTag || 'none',
    };
    this.projectiles.push(proj);
    return proj;
  }

  public spawnAreaField(params: {
    ownerSide: 1 | 2;
    techniqueName: string;
    position: THREE.Vector3;
    radius: number;
    damagePerTick: number;
    duration: number;
    colorHex: string;
    secondaryHex: string;
    effectTag: ActiveAreaField['effectTag'];
  }): ActiveAreaField {
    const group = new THREE.Group();
    group.position.set(params.position.x, 0.05, params.position.z);

    const disc = new THREE.Mesh(
      this.sharedUnitCircleGeo,
      new THREE.MeshBasicMaterial({
        color: params.colorHex,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    disc.scale.setScalar(params.radius);
    disc.rotation.x = -Math.PI / 2;

    const ring = new THREE.Mesh(
      this.sharedUnitRingGeo,
      new THREE.MeshBasicMaterial({
        color: params.secondaryHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.scale.setScalar(params.radius);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;

    group.add(disc, ring);

    // Add vertical low-poly energy pillars/spikes inside the area (shared geometry + material)
    const spireMat = new THREE.MeshBasicMaterial({
      color: params.colorHex,
      transparent: true,
      opacity: 0.58,
    });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(this.sharedSpireGeo, spireMat);
      spire.position.set(Math.cos(ang) * params.radius * 0.58, 0.5, Math.sin(ang) * params.radius * 0.58);
      group.add(spire);
    }

    this.scene.add(group);

    const field: ActiveAreaField = {
      id: nextVfxId++,
      ownerSide: params.ownerSide,
      techniqueName: params.techniqueName,
      mesh: group,
      position: new THREE.Vector3(params.position.x, 0, params.position.z),
      radius: params.radius,
      damagePerTick: params.damagePerTick,
      tickTimer: 0.05,
      life: 0,
      maxLife: params.duration,
      effectTag: params.effectTag,
      hitInstantDone: false,
    };
    this.areaFields.push(field);
    return field;
  }

  public spawnCloneDecoy(
    ownerSide: 1 | 2,
    pos: THREE.Vector3,
    colorHex: string,
    duration: number,
    kind: SummonKind = 'clone',
    hp = 42,
    label?: string,
  ): SummonedClone {
    const g = new THREE.Group();
    g.position.copy(pos);

    const baseOpacity = kind === 'illusion' ? 0.62 : kind === 'summon' ? 0.85 : 0.76;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: baseOpacity,
      wireframe: false,
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.24), mat);
    torso.position.y = 1.12;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), mat);
    head.position.y = 1.62;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), eyeMat);
    visor.position.set(0, 1.64, 0.12);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.12), mat);
    leftArm.position.set(-0.29, 1.1, 0.06);
    leftArm.rotation.x = -0.35;
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.12), mat);
    rightArm.position.set(0.29, 1.1, 0.06);
    rightArm.rotation.x = -0.35;

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.16), mat);
    leftLeg.position.set(-0.11, 0.4, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.16), mat);
    rightLeg.position.set(0.11, 0.4, 0);

    const ring = new THREE.Mesh(
      this.sharedUnitRingGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.scale.setScalar(0.56);

    g.add(torso, head, visor, leftArm, rightArm, leftLeg, rightLeg, ring);

    if (kind === 'summon') {
      // Guardian crest / floating shoulder crystals for invocations
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), eyeMat);
      crest.position.set(0, 1.98, 0);
      g.add(crest);
    }

    this.scene.add(g);
    const clone: SummonedClone = {
      id: nextVfxId++,
      ownerSide,
      kind,
      label: label || (kind === 'illusion' ? 'Ilusão' : kind === 'summon' ? 'Invocação' : 'Clone'),
      mesh: g,
      position: pos.clone(),
      facingYaw: 0,
      radius: 0.52,
      hp,
      maxHp: hp,
      colorHex,
      life: duration,
      attackCooldown: 1.0,
      hitFlashTimer: 0,
    };
    this.clones.push(clone);
    return clone;
  }

  public spawnKaijuSummon(params: {
    ownerSide: 1 | 2;
    pos: THREE.Vector3;
    stage: number;
    maxHp: number;
    duration: number;
    label: string;
    isMega?: boolean;
    masteryFactor?: number;
  }): SummonedClone {
    const clampedStage = Math.max(0, Math.min(5, params.stage));
    const isMega = Boolean(params.isMega);
    const rig = buildKaijuRig(clampedStage, isMega);
    rig.root.position.copy(params.pos);
    rig.root.position.y = 0;
    this.scene.add(rig.root);

    const formInfo = KAIJU_FORMS[clampedStage];
    const clone: SummonedClone = {
      id: nextVfxId++,
      ownerSide: params.ownerSide,
      kind: 'summon',
      label: params.label,
      mesh: rig.root,
      position: params.pos.clone().setY(0),
      facingYaw: 0,
      radius: isMega ? MEGA_FORM.radius : formInfo.radius,
      hp: params.maxHp,
      maxHp: params.maxHp,
      colorHex: KAIJU_PALETTE.purpleCrystal,
      life: params.duration,
      attackCooldown: 0.72,
      hitFlashTimer: 0,
      kaijuRig: rig,
      kaijuStage: clampedStage,
      kaijuMega: isMega,
      kaijuMegaTimer: isMega ? MEGA_FORM.duration / 1000 : 0,
      kaijuMegaSequenceTimer: -1,
      kaijuMegaShockDone: false,
      kaijuExhaustionTimer: 0,
      kaijuMasteryFactor: params.masteryFactor ?? 0,
      kaijuClip: 'summon',
      kaijuClipTime: 0,
      kaijuClipLockTimer: 0.58,
      kaijuLightningCooldown: 1.4,
      kaijuMoving: false,
      kaijuRunning: false,
      kaijuElapsed: 0,
    };
    this.clones.push(clone);
    return clone;
  }

  public setKaijuClip(clone: SummonedClone, clip: KaijuAnimClip, lockDuration = 0.52): void {
    if (!clone.kaijuRig) return;
    clone.kaijuClip = clip;
    clone.kaijuClipTime = 0;
    clone.kaijuClipLockTimer = lockDuration;
  }

  public removeCloneAt(idx: number, burstColor?: string): void {
    const c = this.clones[idx];
    if (!c) return;
    const formH = c.kaijuRig
      ? c.kaijuMega
        ? MEGA_FORM.height * 0.52
        : KAIJU_FORMS[c.kaijuStage || 0].height * 0.6
      : 1.05;
    this.spawnImpactBurst(c.position.clone().setY(Math.max(0.4, formH)), burstColor || c.colorHex, true);
    if (c.kaijuRig) {
      this.scene.remove(c.kaijuRig.root);
      c.kaijuRig.dispose();
    } else {
      this.disposeGroup(c.mesh);
    }
    this.clones.splice(idx, 1);
  }

  public update(dt: number): void {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotSpeed.x * dt;
      p.mesh.rotation.y += p.rotSpeed.y * dt;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(sc);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.9;
    }

    // Update impact slash bursts
    for (let i = this.slashBursts.length - 1; i >= 0; i--) {
      const b = this.slashBursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.disposeGroup(b.group);
        this.slashBursts.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      b.group.scale.setScalar(0.65 + t * 1.45);
      b.group.rotation.z += dt * 4;
      b.group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = 1 - t;
        }
      });
    }

    // Update area fields visual animation
    for (let i = this.areaFields.length - 1; i >= 0; i--) {
      const f = this.areaFields[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.disposeGroup(f.mesh);
        this.areaFields.splice(i, 1);
        continue;
      }
      f.mesh.rotation.y += dt * 1.8;
      const fade = f.life > f.maxLife - 0.5 ? (f.maxLife - f.life) / 0.5 : 1;
      f.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = Math.min(0.65, fade * 0.55);
        }
      });
    }

    // Update clones, illusions & summons
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      c.life -= dt;
      c.attackCooldown -= dt;
      c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
      c.mesh.position.copy(c.position);
      c.mesh.rotation.y = c.facingYaw;

      if (c.kaijuRig) {
        c.mesh.position.y = 0;
        c.kaijuElapsed = (c.kaijuElapsed || 0) + dt;
        c.kaijuLightningCooldown = Math.max(0, (c.kaijuLightningCooldown || 0) - dt);
        c.kaijuClipLockTimer = Math.max(0, (c.kaijuClipLockTimer || 0) - dt);
        c.kaijuExhaustionTimer = Math.max(0, (c.kaijuExhaustionTimer || 0) - dt);

        const inMegaSeq = (c.kaijuMegaSequenceTimer ?? -1) >= 0;
        if (inMegaSeq) {
          // Pause life decay while playing the 10-step real-time Mega Evolution sequence
          c.life += dt;
          c.kaijuMegaSequenceTimer = (c.kaijuMegaSequenceTimer || 0) + dt;
          const seqT = c.kaijuMegaSequenceTimer;

          // Step 4: ground lightning sparks around creature
          if (seqT > 0.78 && seqT < 2.25 && Math.random() < 0.35) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 1.6 + Math.random() * 1.4;
            this.spawnImpactBurst(
              new THREE.Vector3(c.position.x + Math.cos(ang) * dist, 0.25, c.position.z + Math.sin(ang) * dist),
              KAIJU_PALETTE.electricity,
              false,
            );
          }

          // Step 8: electric shockwave spreads across arena
          if (seqT >= 2.28 && !c.kaijuMegaShockDone) {
            c.kaijuMegaShockDone = true;
            this.spawnExplosion(c.position.clone().setY(2.2), KAIJU_PALETTE.electricity, KAIJU_PALETTE.orangeEnergy, 2.5);
          }

          // Step 9-10: complete transformation -> combat resumes in Mega form!
          if (seqT >= MEGA_SEQUENCE_DURATION) {
            c.kaijuMegaSequenceTimer = -1;
            c.kaijuMega = true;
            c.radius = MEGA_FORM.radius;
            c.kaijuClip = 'roar';
            c.kaijuClipTime = 0;
            c.kaijuClipLockTimer = 0.45;
          }
        } else if (c.kaijuMega && (c.kaijuMegaTimer || 0) > 0) {
          c.kaijuMegaTimer = Math.max(0, (c.kaijuMegaTimer || 0) - dt);
          if (c.kaijuMegaTimer <= 0) {
            // Return to 5th evolution + temporary post-Mega exhaustion (reduced by Lv.80-100 mastery)
            c.kaijuMega = false;
            const formInfo = KAIJU_FORMS[c.kaijuStage || 0];
            c.radius = formInfo.radius;
            c.label = formInfo.name;
            const mastery = c.kaijuMasteryFactor ?? 0;
            c.kaijuExhaustionTimer = THREE.MathUtils.lerp(4.5, 1.8, mastery);
            this.setKaijuClip(c, 'hit', 0.65);
            this.spawnImpactBurst(c.position.clone().setY(formInfo.height * 0.55), KAIJU_PALETTE.orangeEnergy, false);
          }
        }

        // Resolve active clip cleanly
        let activeClip: KaijuAnimClip = c.kaijuClip || 'idle';
        if ((c.kaijuMegaSequenceTimer ?? -1) >= 0) {
          activeClip = 'mega_evolve';
        } else if ((c.kaijuClipLockTimer || 0) <= 0) {
          if (c.hitFlashTimer > 0) {
            activeClip = 'hit';
          } else if (c.kaijuRunning) {
            activeClip = 'run';
          } else if (c.kaijuMoving) {
            activeClip = 'walk';
          } else {
            activeClip = 'idle';
          }
          if (activeClip !== c.kaijuClip) {
            c.kaijuClip = activeClip;
            c.kaijuClipTime = 0;
          }
        }
        c.kaijuClipTime = (c.kaijuClipTime || 0) + dt;

        animateKaijuRig(c.kaijuRig, {
          stage: c.kaijuStage || 0,
          isMega: Boolean(c.kaijuMega),
          clip: activeClip,
          clipTime: c.kaijuClipTime,
          elapsed: c.kaijuElapsed,
          dt,
          hitFlash: c.hitFlashTimer > 0,
          electricityEnabled: true,
          megaSequenceTime: (c.kaijuMegaSequenceTimer ?? -1) >= 0 ? c.kaijuMegaSequenceTimer : -1,
        });
        c.kaijuMoving = false;
        c.kaijuRunning = false;
      } else {
        c.mesh.position.y = Math.sin(c.life * 8) * (c.kind === 'summon' ? 0.12 : 0.05);
        const shimmer = c.kind === 'illusion' ? 0.48 + Math.sin(c.life * 16) * 0.16 : 0.78;
        c.mesh.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
            if (child.geometry !== this.sharedUnitRingGeo) {
              child.material.opacity = c.hitFlashTimer > 0 ? 1.0 : shimmer;
            }
          }
        });
      }

      if (c.life <= 0 || c.hp <= 0) {
        this.removeCloneAt(i, c.colorHex);
      }
    }
  }

  public removeProjectileAt(idx: number): void {
    const p = this.projectiles[idx];
    if (!p) return;
    this.disposeGroup(p.mesh);
    this.projectiles.splice(idx, 1);
  }

  public clearAll(): void {
    for (const p of this.projectiles) this.disposeGroup(p.mesh);
    for (const f of this.areaFields) this.disposeGroup(f.mesh);
    for (const c of this.clones) {
      if (c.kaijuRig) {
        this.scene.remove(c.kaijuRig.root);
        c.kaijuRig.dispose();
      } else {
        this.disposeGroup(c.mesh);
      }
    }
    for (const b of this.slashBursts) this.disposeGroup(b.group);
    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    }
    this.projectiles = [];
    this.areaFields = [];
    this.clones = [];
    this.slashBursts = [];
    this.particles = [];
  }

  private isSharedGeo(geo: THREE.BufferGeometry): boolean {
    return (
      geo === this.sharedBoxGeo ||
      geo === this.sharedOctGeo ||
      geo === this.sharedSpikeGeo ||
      geo === this.sharedUnitConeGeo ||
      geo === this.sharedUnitIcoGeo ||
      geo === this.sharedUnitOctGeo ||
      geo === this.sharedUnitCircleGeo ||
      geo === this.sharedUnitRingGeo ||
      geo === this.sharedSpireGeo
    );
  }

  private disposeGroup(group: THREE.Group): void {
    this.scene.remove(group);
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!this.isSharedGeo(obj.geometry)) {
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  }

  public dispose(): void {
    this.clearAll();
    this.sharedBoxGeo.dispose();
    this.sharedOctGeo.dispose();
    this.sharedSpikeGeo.dispose();
    this.sharedUnitConeGeo.dispose();
    this.sharedUnitIcoGeo.dispose();
    this.sharedUnitOctGeo.dispose();
    this.sharedUnitCircleGeo.dispose();
    this.sharedUnitRingGeo.dispose();
    this.sharedSpireGeo.dispose();
  }
}
