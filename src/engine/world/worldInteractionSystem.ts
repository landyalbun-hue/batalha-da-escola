import * as THREE from 'three';
import type { NexusZoneId } from '../../data/nexusWorldCatalog';
import type { BuiltCampusZone, ZoneHotspot } from '../campus/campusTexturesAndProps';
import type { ExplorationAnimState } from './explorationAnimator';
import type { NexusSeatRegistry } from './nexusSeatSystem';

export type InteractiveObjectKind =
  | 'chair'
  | 'bed'
  | 'desk'
  | 'computer'
  | 'bench'
  | 'fridge'
  | 'door'
  | 'stairs'
  | 'sport_equipment'
  | 'vending_machine';

export interface InteractionConsequence {
  type:
    | 'sit_toggle'
    | 'sleep_restore'
    | 'study_xp'
    | 'research_computer'
    | 'bench_rest'
    | 'fridge_snack'
    | 'door_travel'
    | 'stairs_move'
    | 'sport_train'
    | 'vending_buy';
  energyDelta?: number;
  xpGain?: number;
  creditsDelta?: number;
  targetZoneId?: NexusZoneId;
  focusStat?: 'forcaFisica' | 'velocidade' | 'inteligencia' | 'dominioPoder' | 'inteligenciaCombate';
  message: string;
}

export interface WorldInteractableObject {
  id: string;
  kind: InteractiveObjectKind;
  label: string;
  sublabel: string;
  /** Exact anchor position where the character stands/sits during interaction */
  position: THREE.Vector3;
  /** Exact facing yaw in radians for the character */
  orientation: number;
  interactDistance: number;
  animation: ExplorationAnimState;
  /** Duration in seconds (0 = persistent state such as Sitting until player moves/stands) */
  duration: number;
  conditions?: {
    minEnergy?: number;
    minCredits?: number;
  };
  consequences: InteractionConsequence;
  accentHex?: string;
  /** Optional Nexus Seat System metadata for flush non-floating sitting & occupancy control */
  seatId?: string;
  seatHeight?: number;
  approachPoint?: THREE.Vector3;
  exitPoint?: THREE.Vector3;
}

export interface ActiveInteractionSequence {
  object: WorldInteractableObject;
  phase: 'aligning' | 'performing' | 'standing_up';
  timer: number;
  consequenceApplied: boolean;
}

/**
 * Generates zone-appropriate interactive objects from a BuiltCampusZone's seats, hotspots, and layout
 * so every single Nexus Academy zone supports chairs, beds, desks, computers, benches, fridges, doors,
 * stairs, sports equipment, and vending machines with exact position & orientation alignment.
 */
export function buildZoneInteractables(
  zoneId: NexusZoneId,
  zone: BuiltCampusZone,
  seatRegistry?: NexusSeatRegistry,
): WorldInteractableObject[] {
  const items: WorldInteractableObject[] = [];

  // 1) Interactive Chairs / Benches / Sofas from Nexus Seat System (exact floorY + seatHeight + approach/exit!)
  const isOutdoorBench =
    zoneId === 'patio_central' ||
    zoneId === 'entrada_principal' ||
    zoneId === 'jardim_despertos' ||
    zoneId === 'terraco_panoramico' ||
    zoneId === 'cidade_nexus' ||
    zoneId === 'complexo_aquatico';

  if (seatRegistry && seatRegistry.getAllSeats().length > 0) {
    for (const seat of seatRegistry.getAllSeats()) {
      const kind: InteractiveObjectKind = seat.kind === 'bench' ? 'bench' : 'chair';
      const label =
        seat.kind === 'bench'
          ? 'Sentar no Banco'
          : seat.kind === 'sofa'
            ? 'Sentar no Sofá'
            : 'Sentar na Cadeira';
      items.push({
        id: `obj_${seat.id}`,
        kind,
        label,
        sublabel: seat.kind === 'bench' ? 'Descansar e conversar (+10 Energia)' : 'Sentar e levantar',
        position: seat.seatRootPosition.clone(),
        orientation: seat.orientation,
        interactDistance: 2.15,
        animation: 'Sitting',
        duration: 0,
        seatId: seat.id,
        seatHeight: seat.seatHeight,
        approachPoint: seat.approachPoint.clone(),
        exitPoint: seat.exitPoint.clone(),
        consequences: {
          type: seat.kind === 'bench' ? 'bench_rest' : 'sit_toggle',
          energyDelta: seat.kind === 'bench' ? 10 : 4,
          message:
            seat.kind === 'bench'
              ? 'Você descansou no banco do campus (+10 Energia).'
              : 'Sentado confortavelmente. Mova-se ou pressione E para levantar.',
        },
        accentHex: '#38bdf8',
      });
    }
  } else {
    const maxSeats = Math.min(20, zone.seatSpots.length);
    for (let i = 0; i < maxSeats; i++) {
      const s = zone.seatSpots[i];
      const floorY = zone.getFloorHeightAt(s.x, s.z, Math.max(0, s.y - 0.35));
      const seatHeight = s.y - floorY >= 0.25 && s.y - floorY <= 0.72 ? s.y - floorY : 0.45;
      const kind: InteractiveObjectKind = isOutdoorBench ? 'bench' : 'chair';
      items.push({
        id: `obj_${kind}_${zoneId}_${i}`,
        kind,
        label: isOutdoorBench ? 'Sentar no Banco' : 'Sentar na Cadeira',
        sublabel: isOutdoorBench ? 'Descansar e conversar (+10 Energia)' : 'Sentar e levantar',
        position: new THREE.Vector3(s.x, floorY, s.z),
        orientation: s.yaw,
        interactDistance: 2.15,
        animation: 'Sitting',
        duration: 0,
        seatHeight,
        consequences: {
          type: isOutdoorBench ? 'bench_rest' : 'sit_toggle',
          energyDelta: isOutdoorBench ? 10 : 4,
          message: isOutdoorBench
            ? 'Você descansou no banco do campus (+10 Energia).'
            : 'Sentado confortavelmente. Mova-se ou pressione E para levantar.',
        },
        accentHex: '#38bdf8',
      });
    }
  }

  // 2) Map zone hotspots onto aligned interactive objects where appropriate
  for (const hs of zone.hotspots) {
    const mapped = mapHotspotToInteractable(zoneId, hs);
    if (mapped) items.push(mapped);
  }

  // 3) Guaranteed signature contextual props per zone category (Vending machine, Fridge, Computer, Stairs)
  const addContextualIfAbsent = (
    kind: InteractiveObjectKind,
    id: string,
    label: string,
    sublabel: string,
    offsetX: number,
    offsetZ: number,
    yaw: number,
    animation: ExplorationAnimState,
    duration: number,
    consequences: InteractionConsequence,
    conditions?: WorldInteractableObject['conditions'],
    accentHex = '#e5b85c',
  ) => {
    if (items.some((it) => it.kind === kind)) return;
    const x = Math.max(zone.bounds.minX + 1.8, Math.min(zone.bounds.maxX - 1.8, zone.spawnPos.x + offsetX));
    const z = Math.max(zone.bounds.minZ + 1.8, Math.min(zone.bounds.maxZ - 1.8, zone.spawnPos.z + offsetZ));
    const y = zone.getFloorHeightAt(x, z, zone.spawnPos.y);
    items.push({
      id,
      kind,
      label,
      sublabel,
      position: new THREE.Vector3(x, y, z),
      orientation: yaw,
      interactDistance: 2.4,
      animation,
      duration,
      conditions,
      consequences,
      accentHex,
    });
  };

  if (zoneId === 'dormitorio_alfa' || zoneId === 'dormitorio_omega' || zoneId === 'refeitorio') {
    addContextualIfAbsent(
      'fridge',
      `obj_fridge_${zoneId}`,
      'Abrir Geladeira',
      'Pegar lanche nutritivo (+25 Energia)',
      -3.2,
      -2.4,
      0,
      'Eat',
      2.2,
      {
        type: 'fridge_snack',
        energyDelta: 25,
        message: 'Lanche rápido da geladeira! (+25 Energia)',
      },
      undefined,
      '#34d399',
    );
  }

  if (zoneId === 'biblioteca' || zoneId === 'laboratorio_poderes' || zoneId === 'diretoria' || zoneId === 'edificio_academico') {
    addContextualIfAbsent(
      'computer',
      `obj_computer_${zoneId}`,
      'Usar Computador Nexus',
      'Pesquisar dados de poderes (+35 XP · +Int)',
      3.4,
      -2.2,
      Math.PI,
      'UseComputer',
      2.4,
      {
        type: 'research_computer',
        xpGain: 35,
        focusStat: 'inteligencia',
        message: 'Pesquisa no Terminal Nexus concluída! (+35 XP · +Inteligência)',
      },
      undefined,
      '#60a5fa',
    );
  }

  if (zoneId === 'patio_central' || zoneId === 'cidade_nexus' || zoneId === 'entrada_principal' || zoneId === 'complexo_esportivo') {
    addContextualIfAbsent(
      'vending_machine',
      `obj_vending_${zoneId}`,
      'Máquina de Bebidas Nexus',
      'Comprar energético (15 Cr · +22 Energia)',
      4.4,
      -1.6,
      -Math.PI / 2,
      'Drink',
      2.0,
      {
        type: 'vending_buy',
        creditsDelta: -15,
        energyDelta: 22,
        message: 'Bebida energética comprada! (-15 Cr · +22 Energia)',
      },
      { minCredits: 15 },
      '#f59e0b',
    );
  }

  if (zoneId === 'edificio_academico' || zoneId === 'dormitorio_alfa' || zoneId === 'dormitorio_omega') {
    addContextualIfAbsent(
      'stairs',
      `obj_stairs_${zoneId}`,
      'Subir / Descer Escadas',
      'Acesso entre andares do edifício',
      -4.5,
      -3.8,
      0,
      'ClimbStairs',
      1.3,
      {
        type: 'stairs_move',
        message: 'Você percorreu as escadas do edifício.',
      },
      undefined,
      '#cbd5e1',
    );
  }

  return items;
}

function mapHotspotToInteractable(
  zoneId: NexusZoneId,
  hs: ZoneHotspot,
): WorldInteractableObject | null {
  switch (hs.action) {
    case 'sleep_next_day':
      return {
        id: `obj_bed_${hs.id}`,
        kind: 'bed',
        label: hs.label || 'Dormir na Cama',
        sublabel: 'Recuperar 100% Energia e avançar o dia',
        position: hs.position.clone(),
        orientation: 0,
        interactDistance: Math.max(2.3, hs.radius),
        animation: 'Sleep',
        duration: 1.8,
        consequences: {
          type: 'sleep_restore',
          energyDelta: 100,
          message: 'Você descansou profundamente na cama (Energia 100%).',
        },
        accentHex: '#818cf8',
      };
    case 'study_desk':
      return {
        id: `obj_desk_${hs.id}`,
        kind: 'desk',
        label: hs.label || 'Estudar na Mesa',
        sublabel: hs.sublabel || 'Estudar táticas e poderes (+40 XP)',
        position: hs.position.clone(),
        orientation: Math.PI,
        interactDistance: Math.max(2.3, hs.radius),
        animation: 'Study',
        duration: 2.2,
        consequences: {
          type: 'study_xp',
          xpGain: hs.rewardXp || 40,
          focusStat: 'inteligencia',
          message: 'Sessão de estudos concluída na mesa! (+40 XP)',
        },
        accentHex: '#38bdf8',
      };
    case 'power_eval':
      return {
        id: `obj_comp_${hs.id}`,
        kind: 'computer',
        label: hs.label || 'Terminal Científico',
        sublabel: hs.sublabel || 'Analisar domínio de poder',
        position: hs.position.clone(),
        orientation: Math.PI,
        interactDistance: Math.max(2.5, hs.radius),
        animation: 'UseComputer',
        duration: 2.1,
        consequences: {
          type: 'research_computer',
          xpGain: hs.rewardXp || 50,
          focusStat: 'dominioPoder',
          message: 'Análise no computador científico concluída! (+50 XP)',
        },
        accentHex: '#a78bfa',
      };
    case 'train_stat':
      return {
        id: `obj_sport_${hs.id}`,
        kind: 'sport_equipment',
        label: hs.label || 'Equipamento Esportivo',
        sublabel: hs.sublabel || 'Treinar físico e poder (+55 XP)',
        position: hs.position.clone(),
        orientation: 0,
        interactDistance: Math.max(2.6, hs.radius),
        animation: 'Train',
        duration: 2.4,
        conditions: { minEnergy: 12 },
        consequences: {
          type: 'sport_train',
          energyDelta: -12,
          xpGain: hs.rewardXp || 55,
          focusStat: (hs.focusStat as InteractionConsequence['focusStat']) || 'forcaFisica',
          message: 'Treino físico no equipamento concluído! (+55 XP)',
        },
        accentHex: '#fb923c',
      };
    case 'eat_meal':
      return {
        id: `obj_fridge_${hs.id}`,
        kind: 'fridge',
        label: hs.label || 'Refeição / Geladeira',
        sublabel: hs.sublabel || 'Recuperar Energia',
        position: hs.position.clone(),
        orientation: 0,
        interactDistance: Math.max(2.5, hs.radius),
        animation: 'Eat',
        duration: 2.1,
        consequences: {
          type: 'fridge_snack',
          energyDelta: hs.energyDelta || 35,
          message: `Refeição concluída em ${zoneId}! (+${hs.energyDelta || 35} Energia)`,
        },
        accentHex: '#34d399',
      };
    case 'travel_zone':
      return {
        id: `obj_door_${hs.id}`,
        kind: 'door',
        label: hs.label,
        sublabel: hs.sublabel,
        position: hs.position.clone(),
        orientation: 0,
        interactDistance: Math.max(2.5, hs.radius),
        animation: 'OpenDoor',
        duration: 0.55,
        consequences: {
          type: 'door_travel',
          targetZoneId: hs.targetZoneId,
          message: `Entrando em ${hs.label}...`,
        },
        accentHex: hs.accentHex || '#e5b85c',
      };
    default:
      return null;
  }
}

/**
 * Runtime Interaction Sequencer:
 * 1. Smoothly walks & rotates the player character to the interactive object's exact anchor position & yaw.
 * 2. Plays the object's dedicated ExplorationAnimState (`Sitting`, `Sleep`, `Study`, `UseComputer`, `Drink`, etc.).
 * 3. Fires the RPG consequence callback cleanly.
 * 4. Returns smoothly to `IdleRelaxed` (or remains `Sitting` until the player moves or cancels).
 */
export class WorldInteractionController {
  public active: ActiveInteractionSequence | null = null;
  private seatRegistry: NexusSeatRegistry | null = null;

  public bindSeatRegistry(registry: NexusSeatRegistry | null): void {
    this.seatRegistry = registry;
  }

  public startInteraction(obj: WorldInteractableObject): void {
    // Toggle stand-up if already sitting on the same chair/bench
    if (
      this.active &&
      this.active.object.id === obj.id &&
      this.active.object.duration === 0 &&
      this.active.phase === 'performing'
    ) {
      this.requestStandUp();
      return;
    }
    // Check exclusive seat occupancy before starting sit interaction
    if (obj.seatId && this.seatRegistry) {
      const claimed = this.seatRegistry.claimSeat(obj.seatId, 'player');
      if (!claimed) return; // Seat currently occupied by another student!
    }
    this.active = {
      object: obj,
      phase: 'aligning',
      timer: 0,
      consequenceApplied: false,
    };
  }

  public requestStandUp(): void {
    if (!this.active) return;
    if (this.active.object.animation === 'Sitting') {
      this.active.phase = 'standing_up';
      this.active.timer = 0;
    } else {
      this.seatRegistry?.releaseOccupant('player');
      this.active = null;
    }
  }

  public cancelImmediately(): void {
    this.seatRegistry?.releaseOccupant('player');
    this.active = null;
  }

  public isBlockingMovement(): boolean {
    return this.active !== null && this.active.phase !== 'standing_up';
  }

  public getActiveSeatHeight(): number | undefined {
    return this.active?.object.seatHeight;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYawRef: { value: number },
    hasMovementInput: boolean,
    onConsequence: (obj: WorldInteractableObject) => void,
  ): { animState: ExplorationAnimState | null; animTime: number; seatHeight?: number } {
    if (!this.active) return { animState: null, animTime: 0 };

    const seq = this.active;
    const obj = seq.object;

    // Allow player to stand up naturally by moving the stick/WASD when sitting
    if (seq.phase === 'performing' && obj.duration === 0 && hasMovementInput && seq.timer > 0.35) {
      this.requestStandUp();
    }

    if (seq.phase === 'aligning') {
      seq.timer += dt;
      const dx = obj.position.x - playerPos.x;
      const dz = obj.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.09 && seq.timer < 1.35) {
        const step = Math.min(dist, 4.2 * dt);
        playerPos.x += (dx / dist) * step;
        playerPos.z += (dz / dist) * step;
        const walkYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(
          Math.sin(walkYaw - playerYawRef.value),
          Math.cos(walkYaw - playerYawRef.value),
        );
        playerYawRef.value += diff * Math.min(1, dt * 11);
        return { animState: 'Walk', animTime: seq.timer, seatHeight: obj.seatHeight };
      }

      // Snap cleanly into exact floor-anchored seat root position & orientation
      playerPos.x = THREE.MathUtils.damp(playerPos.x, obj.position.x, 14, dt);
      playerPos.y = THREE.MathUtils.damp(playerPos.y, obj.position.y, 16, dt);
      playerPos.z = THREE.MathUtils.damp(playerPos.z, obj.position.z, 14, dt);
      const yawDiff = Math.atan2(
        Math.sin(obj.orientation - playerYawRef.value),
        Math.cos(obj.orientation - playerYawRef.value),
      );
      playerYawRef.value += yawDiff * Math.min(1, dt * 14);

      if (Math.abs(yawDiff) < 0.08 || seq.timer >= 1.45) {
        playerPos.copy(obj.position);
        playerYawRef.value = obj.orientation;
        seq.phase = 'performing';
        seq.timer = 0;
      }
      return {
        animState: obj.animation === 'Sitting' ? 'SitDown' : 'IdleRelaxed',
        animTime: seq.timer,
        seatHeight: obj.seatHeight,
      };
    }

    if (seq.phase === 'performing') {
      seq.timer += dt;
      // Keep player flush on seat floor anchor while seated (zero vertical drift!)
      if (obj.animation === 'Sitting') {
        playerPos.copy(obj.position);
        playerYawRef.value = obj.orientation;
      }
      if (!seq.consequenceApplied && seq.timer >= Math.min(0.45, obj.duration * 0.5 || 0.35)) {
        seq.consequenceApplied = true;
        onConsequence(obj);
      }

      if (obj.duration > 0 && seq.timer >= obj.duration) {
        if (obj.animation === 'Sleep') {
          seq.phase = 'standing_up';
          seq.timer = 0;
        } else {
          this.seatRegistry?.releaseOccupant('player');
          this.active = null;
          return { animState: 'IdleRelaxed', animTime: 0 };
        }
      }

      const activeAnim: ExplorationAnimState =
        obj.animation === 'Sitting' && seq.timer < 0.42 ? 'SitDown' : obj.animation;
      return { animState: activeAnim, animTime: seq.timer, seatHeight: obj.seatHeight };
    }

    // standing_up phase: smoothly move to safe exitPoint & release seat occupancy!
    seq.timer += dt;
    const isWake = obj.animation === 'Sleep';
    const standDur = isWake ? 0.65 : 0.42;
    if (obj.exitPoint && !isWake) {
      const exitFrac = Math.min(1, seq.timer / standDur);
      playerPos.x = THREE.MathUtils.lerp(obj.position.x, obj.exitPoint.x, exitFrac);
      playerPos.z = THREE.MathUtils.lerp(obj.position.z, obj.exitPoint.z, exitFrac);
      playerPos.y = obj.exitPoint.y;
    }
    if (seq.timer >= standDur) {
      this.seatRegistry?.releaseOccupant('player');
      this.active = null;
      return { animState: 'IdleRelaxed', animTime: 0 };
    }
    return { animState: isWake ? 'WakeUp' : 'StandUp', animTime: seq.timer, seatHeight: obj.seatHeight };
  }
}
