import * as THREE from 'three';
import {
  KaijuAnimClip,
  KaijuRig,
  animateKaijuRig,
  buildKaijuRig,
} from '../kaijuMesh';

/**
 * NEXUS KAIJU COMPANION AI (ETAPA 6 — NEXUS LIVING WORLD 3.0)
 *
 * Brings Morkai's OFFICIAL Electric Kaiju (from `kaijuMesh.ts`) to life at ~30cm scale
 * inside Dormitório Alfa · Quarto 103 (shared by Morkai & Pedro L):
 *  - Authentic official bipedal reptilian Electric Kaiju design (black organic armor,
 *    glowing orange energy fissures, violet crystal dorsal spines & claws, harmless sparks)
 *  - 12-state autonomous life loop confined cleanly inside Room 103:
 *    sleeping, awake, walking, running, exploring, playing, eating, drinking,
 *    observing, seeking_attention, being_carried, resting
 *  - Full interactive player actions:
 *    pet (Fazer carinho), pickup (Pegar no colo), putdown (Colocar no chão),
 *    play (Brincar), feed (Alimentar), observe (Observar)
 */

export type KaijuCompanionState =
  | 'sleeping'
  | 'awake'
  | 'walking'
  | 'running'
  | 'exploring'
  | 'playing'
  | 'eating'
  | 'drinking'
  | 'observing'
  | 'seeking_attention'
  | 'being_carried'
  | 'resting';

export type KaijuInteractionAction =
  | 'pet'
  | 'pickup'
  | 'putdown'
  | 'play'
  | 'feed'
  | 'observe';

export interface KaijuRoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  bedPos: THREE.Vector3;
  foodPos: THREE.Vector3;
  waterPos: THREE.Vector3;
  toyPos: THREE.Vector3;
}

// Official Kaiju unscaled height is 1.70m -> 0.178 scale = ~30.2 cm tall!
const MINI_KAIJU_SCALE = 0.178;

export class NexusKaijuCompanion {
  public readonly group = new THREE.Group();
  public readonly rig: KaijuRig;

  public state: KaijuCompanionState = 'awake';
  public readonly position = new THREE.Vector3();
  public yaw = 0;

  private bounds: KaijuRoomBounds;
  private targetPos = new THREE.Vector3();
  private stateTimer = 3.2;
  private clipTime = 0;
  private excitedTimer = 0;
  private carryBlend = 0;
  private stage: number;

  // Harmless decorative electric excitement sparkles (only visible when happy/playing)
  private sparkGroup = new THREE.Group();
  private sparkMeshes: THREE.Mesh[] = [];
  private sparkMat: THREE.MeshBasicMaterial;
  private sparkGeo: THREE.OctahedronGeometry;

  constructor(bounds: KaijuRoomBounds, evolutionStage = 0) {
    this.bounds = bounds;
    this.stage = Math.max(0, Math.min(2, evolutionStage));
    this.group.name = 'Morkai_Living_Kaiju_30cm';

    // Build Morkai's OFFICIAL Electric Kaiju rig (NEVER a generic green pet!)
    this.rig = buildKaijuRig(this.stage, false);
    // Keep combat ground ring off during peaceful dorm life
    this.rig.groundRing.visible = false;
    this.rig.megaShockRing.visible = false;
    this.rig.root.scale.setScalar(MINI_KAIJU_SCALE);
    this.group.add(this.rig.root);

    // Harmless celebratory electric sparks
    this.sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: '#d8b4fe',
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      this.sparkMeshes.push(m);
      this.sparkGroup.add(m);
    }
    this.sparkGroup.visible = false;
    this.group.add(this.sparkGroup);

    // Start gently in front of Morkai's Kaiju cushion bed inside Room 103 facing the room
    this.position.set(bounds.bedPos.x + 1.15, bounds.floorY, bounds.bedPos.z - 0.85);
    this.yaw = 0.75;
    this.targetPos.copy(bounds.toyPos);
    this.excitedTimer = 4.0;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
  }

  public isBeingCarried(): boolean {
    return this.state === 'being_carried';
  }

  public getStateLabelPt(): string {
    switch (this.state) {
      case 'sleeping': return 'Dormindo na caminha';
      case 'awake': return 'Acordado e atento';
      case 'walking': return 'Passeando pelo Quarto 103';
      case 'running': return 'Correndo animado';
      case 'exploring': return 'Explorando o quarto';
      case 'playing': return 'Brincando com faíscas elétricas';
      case 'eating': return 'Comendo na tigela';
      case 'drinking': return 'Bebendo água';
      case 'observing': return 'Observando você curioso';
      case 'seeking_attention': return 'Pedindo atenção';
      case 'being_carried': return 'No seu colo (calmo e protegido)';
      case 'resting': return 'Descansando no cantinho';
    }
  }

  /**
   * Executes one of the 6 rich interactive companion actions and returns a warm feedback message.
   */
  public performInteraction(
    action: KaijuInteractionAction,
    playerPos: THREE.Vector3,
    playerYaw: number,
  ): string {
    this.clipTime = 0;
    if (action === 'pickup') {
      this.state = 'being_carried';
      this.stateTimer = 999;
      this.excitedTimer = 2.4;
      this.carryBlend = 0;
      return 'Você pegou o mini Kaiju de Morkai no colo! Ele solta faíscas suaves de alegria.';
    }
    if (action === 'putdown') {
      // Gently place back on the floor in front of the player (clamped safely inside room if inside Alfa 103)
      const fwdX = Math.sin(playerYaw);
      const fwdZ = Math.cos(playerYaw);
      this.position.set(
        playerPos.x + fwdX * 0.72,
        playerPos.y,
        playerPos.z + fwdZ * 0.72,
      );
      // If placed near Room 103, clamp softly within room floor bounds
      if (Math.abs(playerPos.y - this.bounds.floorY) < 1.2) {
        this.position.x = THREE.MathUtils.clamp(this.position.x, this.bounds.minX + 0.35, this.bounds.maxX - 0.35);
        this.position.z = THREE.MathUtils.clamp(this.position.z, this.bounds.minZ + 0.35, this.bounds.maxZ - 0.35);
        this.position.y = this.bounds.floorY;
      }
      this.state = 'awake';
      this.stateTimer = 2.6;
      this.excitedTimer = 1.4;
      return 'Você colocou o Kaiju suavemente no chão. Ele balança a cauda e volta a explorar!';
    }
    if (action === 'pet') {
      if (this.state !== 'being_carried') {
        this.state = 'seeking_attention';
        this.stateTimer = 3.8;
      }
      this.excitedTimer = 3.5;
      return 'Você fez carinho no mini Kaiju! Ele fecha os olhos satisfeito e emite pequenas faíscas violetas.';
    }
    if (action === 'play') {
      if (this.state === 'being_carried') {
        this.excitedTimer = 3.2;
        return 'O Kaiju se agita todo animado no seu colo tentando brincar com suas mãos!';
      }
      this.state = 'playing';
      this.targetPos.copy(this.bounds.toyPos);
      this.stateTimer = 5.5;
      this.excitedTimer = 5.0;
      return 'Você brincou com o Kaiju! Ele pula em volta do brinquedo soltando faíscas elétricas inofensivas.';
    }
    if (action === 'feed') {
      if (this.state === 'being_carried') {
        this.excitedTimer = 2.6;
        return 'Você deu um petisco energético ao Kaiju no seu colo! Ele come feliz.';
      }
      this.state = 'eating';
      this.targetPos.copy(this.bounds.foodPos);
      this.stateTimer = 5.0;
      this.excitedTimer = 2.5;
      return 'Você alimentou o Kaiju de Morkai! Ele corre para a tigela de ração energética.';
    }
    // observe
    if (this.state !== 'being_carried') {
      this.state = 'observing';
      this.stateTimer = 4.2;
    }
    return `Você observa o mini Kaiju de Morkai (${this.getStateLabelPt()}). Ele inclina a cabeça olhando para você!`;
  }

  private pickNextAutonomousState(playerNear: boolean): void {
    const roll = Math.random();
    if (playerNear && roll < 0.34) {
      this.state = 'seeking_attention';
      this.stateTimer = 3.6 + Math.random() * 2.5;
      return;
    }
    if (roll < 0.14) {
      this.state = 'sleeping';
      this.targetPos.copy(this.bounds.bedPos);
      this.stateTimer = 7.5 + Math.random() * 5.0;
    } else if (roll < 0.28) {
      this.state = 'walking';
      this.pickRandomRoomTarget();
      this.stateTimer = 4.0 + Math.random() * 3.5;
    } else if (roll < 0.40) {
      this.state = 'running';
      this.pickRandomRoomTarget();
      this.stateTimer = 2.6 + Math.random() * 2.2;
    } else if (roll < 0.54) {
      this.state = 'exploring';
      this.pickRandomRoomTarget();
      this.stateTimer = 4.2 + Math.random() * 2.8;
    } else if (roll < 0.68) {
      this.state = 'playing';
      this.targetPos.copy(this.bounds.toyPos);
      this.stateTimer = 4.5 + Math.random() * 2.5;
      this.excitedTimer = 3.5;
    } else if (roll < 0.78) {
      this.state = 'eating';
      this.targetPos.copy(this.bounds.foodPos);
      this.stateTimer = 4.2 + Math.random() * 2.0;
    } else if (roll < 0.86) {
      this.state = 'drinking';
      this.targetPos.copy(this.bounds.waterPos);
      this.stateTimer = 3.6 + Math.random() * 1.8;
    } else if (roll < 0.93) {
      this.state = 'observing';
      this.stateTimer = 3.2 + Math.random() * 2.2;
    } else {
      this.state = 'resting';
      this.targetPos.copy(this.bounds.bedPos);
      this.stateTimer = 5.0 + Math.random() * 3.0;
    }
  }

  private pickRandomRoomTarget(): void {
    const pad = 0.65;
    this.targetPos.set(
      THREE.MathUtils.lerp(this.bounds.minX + pad, this.bounds.maxX - pad, Math.random()),
      this.bounds.floorY,
      THREE.MathUtils.lerp(this.bounds.minZ + pad, this.bounds.maxZ - pad, Math.random()),
    );
  }

  public update(
    elapsed: number,
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
  ): void {
    this.clipTime += dt;
    if (this.excitedTimer > 0) {
      this.excitedTimer = Math.max(0, this.excitedTimer - dt);
    }

    // 1) BEING CARRIED MODE: snug cradle right in front of the player's chest!
    if (this.state === 'being_carried') {
      this.carryBlend = Math.min(1, this.carryBlend + dt * 6.5);
      const fwdX = Math.sin(playerYaw);
      const fwdZ = Math.cos(playerYaw);
      const cradlePosX = playerPos.x + fwdX * 0.34;
      const cradlePosY = playerPos.y + 1.04 + Math.sin(elapsed * 3.2) * 0.015;
      const cradlePosZ = playerPos.z + fwdZ * 0.34;
      this.position.x = THREE.MathUtils.lerp(this.position.x, cradlePosX, Math.min(1, dt * 16));
      this.position.y = THREE.MathUtils.lerp(this.position.y, cradlePosY, Math.min(1, dt * 16));
      this.position.z = THREE.MathUtils.lerp(this.position.z, cradlePosZ, Math.min(1, dt * 16));
      // Face gently sideways/outward so player & camera see its cute expressive Kaiju face!
      this.yaw = playerYaw + 0.55;

      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.set(0, this.yaw, 0);

      animateKaijuRig(this.rig, {
        stage: this.stage,
        isMega: false,
        clip: 'idle',
        clipTime: this.clipTime,
        elapsed,
        dt,
        electricityEnabled: this.excitedTimer > 0,
      });
      this.rig.root.scale.setScalar(MINI_KAIJU_SCALE);
      this.rig.groundRing.visible = false;
      // Snug curled-legs pose while held in arms
      this.rig.leftHip.rotation.x = -0.65;
      this.rig.rightHip.rotation.x = -0.65;
      this.rig.leftKnee.rotation.x = 0.85;
      this.rig.rightKnee.rotation.x = 0.85;
      this.rig.head.rotation.y = Math.sin(elapsed * 1.4) * 0.35;
      this.rig.tail1.rotation.y = Math.sin(elapsed * 5.2) * 0.38;

      this.updateSparks(elapsed);
      return;
    }

    // 2) AUTONOMOUS ROOM 103 AI LOOP
    const sameFloor = Math.abs(playerPos.y - this.bounds.floorY) < 1.25;
    const distToPlayer = sameFloor ? this.position.distanceTo(playerPos) : 99;
    const playerInRoom =
      sameFloor &&
      playerPos.x >= this.bounds.minX - 0.6 &&
      playerPos.x <= this.bounds.maxX + 0.6 &&
      playerPos.z >= this.bounds.minZ - 0.6 &&
      playerPos.z <= this.bounds.maxZ + 0.6;

    this.stateTimer -= dt;
    if (this.stateTimer <= 0) {
      this.pickNextAutonomousState(playerInRoom && distToPlayer < 4.5);
    }

    let kaijuClip: KaijuAnimClip = 'idle';
    let moveSpeed = 0;
    let navTarget: THREE.Vector3 | null = null;

    if (this.state === 'walking' || this.state === 'exploring') {
      navTarget = this.targetPos;
      moveSpeed = 0.72;
    } else if (this.state === 'running') {
      navTarget = this.targetPos;
      moveSpeed = 1.45;
    } else if (this.state === 'seeking_attention' && playerInRoom) {
      navTarget = playerPos;
      moveSpeed = distToPlayer > 1.05 ? 1.15 : 0;
    } else if (
      this.state === 'sleeping' ||
      this.state === 'resting' ||
      this.state === 'eating' ||
      this.state === 'drinking' ||
      this.state === 'playing'
    ) {
      const distT = Math.hypot(
        this.targetPos.x - this.position.x,
        this.targetPos.z - this.position.z,
      );
      if (distT > 0.28) {
        navTarget = this.targetPos;
        moveSpeed = this.state === 'playing' ? 1.3 : 0.85;
      }
    }

    let isMoving = false;
    if (navTarget && moveSpeed > 0.01) {
      const dx = navTarget.x - this.position.x;
      const dz = navTarget.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      const stopDist = navTarget === playerPos ? 0.95 : 0.24;
      if (dist > stopDist) {
        const step = Math.min(dist - stopDist * 0.5, moveSpeed * dt);
        this.position.x = THREE.MathUtils.clamp(
          this.position.x + (dx / dist) * step,
          this.bounds.minX + 0.3,
          this.bounds.maxX - 0.3,
        );
        this.position.z = THREE.MathUtils.clamp(
          this.position.z + (dz / dist) * step,
          this.bounds.minZ + 0.3,
          this.bounds.maxZ - 0.3,
        );
        const wantYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
        this.yaw += diff * Math.min(1, dt * 8);
        isMoving = true;
        kaijuClip = moveSpeed > 1.15 ? 'run' : 'walk';
      }
    }

    // Face player curiously when observing or seeking attention up close
    if (!isMoving && (this.state === 'observing' || this.state === 'seeking_attention') && playerInRoom) {
      const wantYaw = Math.atan2(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const diff = Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
      this.yaw += diff * Math.min(1, dt * 6);
    }

    if (!isMoving && this.state === 'playing') {
      kaijuClip = 'victory';
    }

    this.position.y = this.bounds.floorY;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.set(0, this.yaw, 0);

    // Run official Kaiju rig animator, then enforce exact ~30cm scale & peaceful state overrides
    animateKaijuRig(this.rig, {
      stage: this.stage,
      isMega: false,
      clip: kaijuClip,
      clipTime: this.clipTime,
      elapsed,
      dt,
      electricityEnabled: this.excitedTimer > 0 || this.state === 'playing',
    });
    this.rig.root.scale.setScalar(MINI_KAIJU_SCALE);
    this.rig.groundRing.visible = false;

    // Expressive living state overlays (sleeping curled, eating/drinking dip, playful hop, curious tilt)
    if (!isMoving) {
      if (this.state === 'sleeping') {
        this.rig.pelvis.position.y = this.rig.basePelvisY * 0.48 + Math.sin(elapsed * 1.4) * 0.015;
        this.rig.torso.rotation.x = 0.62;
        this.rig.neck.rotation.x = 0.38;
        this.rig.head.rotation.z = 0.25;
        this.rig.leftHip.rotation.x = -1.1;
        this.rig.rightHip.rotation.x = -1.1;
        this.rig.leftKnee.rotation.x = 1.4;
        this.rig.rightKnee.rotation.x = 1.4;
      } else if (this.state === 'resting') {
        this.rig.pelvis.position.y = this.rig.basePelvisY * 0.65;
        this.rig.leftHip.rotation.x = -0.85;
        this.rig.rightHip.rotation.x = -0.85;
        this.rig.leftKnee.rotation.x = 1.15;
        this.rig.rightKnee.rotation.x = 1.15;
        this.rig.tail1.rotation.y = Math.sin(elapsed * 1.8) * 0.22;
      } else if (this.state === 'eating' || this.state === 'drinking') {
        const dip = Math.abs(Math.sin(elapsed * (this.state === 'eating' ? 4.8 : 3.6)));
        this.rig.torso.rotation.x = 0.58 + dip * 0.16;
        this.rig.neck.rotation.x = 0.42 + dip * 0.22;
        this.rig.jaw.rotation.x = dip * 0.24;
      } else if (this.state === 'playing') {
        const hop = Math.max(0, Math.sin(elapsed * 6.5)) * 0.08;
        this.rig.root.position.y = this.bounds.floorY + hop;
        this.rig.tail1.rotation.y = Math.sin(elapsed * 9.0) * 0.45;
      } else if (this.state === 'observing' || this.state === 'seeking_attention') {
        this.rig.head.rotation.z = Math.sin(elapsed * 1.6) * 0.24;
        this.rig.tail1.rotation.y = Math.sin(elapsed * 6.5) * 0.42;
      }
    }

    this.updateSparks(elapsed);
  }

  private updateSparks(elapsed: number): void {
    const showSparks = this.excitedTimer > 0 || this.state === 'playing';
    this.sparkGroup.visible = showSparks;
    if (!showSparks) return;
    this.sparkGroup.position.set(this.position.x, this.position.y + 0.22, this.position.z);
    for (let i = 0; i < this.sparkMeshes.length; i++) {
      const m = this.sparkMeshes[i];
      const a = elapsed * 4.5 + (i / this.sparkMeshes.length) * Math.PI * 2;
      const r = 0.18 + Math.sin(elapsed * 6 + i) * 0.05;
      m.position.set(Math.cos(a) * r, Math.sin(elapsed * 7 + i * 1.7) * 0.1, Math.sin(a) * r);
      m.rotation.set(elapsed * 4, elapsed * 5, i);
      const sc = 0.55 + 0.5 * Math.abs(Math.sin(elapsed * 8 + i));
      m.scale.setScalar(sc);
    }
  }

  public dispose(): void {
    this.rig.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
  }
}
