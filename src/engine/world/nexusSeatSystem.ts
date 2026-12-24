import * as THREE from 'three';
import type { NexusZoneId } from '../../data/nexusWorldCatalog';
import type { BuiltCampusZone, SeatSpot } from '../campus/campusTexturesAndProps';

/**
 * NEXUS SEAT SYSTEM (ETAPA 2 — NEXUS LIVING WORLD 3.0)
 *
 * Universal seat registry guaranteeing:
 *  - Every chair, bench, sofa, and stool has exact `floorY`, `seatHeight`, `hipPosition`,
 *    `footPosition`, `approachPoint`, `exitPoint`, `orientation`, and exclusive `occupantId`.
 *  - Characters NEVER float above chairs (root is always anchored cleanly on `floorY`,
 *    and pelvis height adapts directly to `seatHeight`).
 *  - Two characters NEVER sit on the same chair simultaneously.
 *  - Smooth full lifecycle: approach -> align yaw -> SitDown -> Sitting/Study/Eat -> StandUp -> exitPoint.
 */

export type NexusSeatKind = 'chair' | 'bench' | 'sofa' | 'stool';

export interface NexusSeat {
  id: string;
  zoneId: NexusZoneId | 'island_overview';
  kind: NexusSeatKind;
  /** Exact floor elevation directly beneath the seat (where character feet rest!) */
  floorY: number;
  /** Height of the seat cushion surface above `floorY` (typically 0.42–0.50 m) */
  seatHeight: number;
  /** Exact world position of the seat cushion center where hips rest */
  hipPosition: THREE.Vector3;
  /** Exact world position where character root stands/rests while seated (`y = floorY`) */
  seatRootPosition: THREE.Vector3;
  /** Exact world position where character feet rest in front of seat (`y = floorY`) */
  footPosition: THREE.Vector3;
  /** Safe standing point in front of seat before sitting down */
  approachPoint: THREE.Vector3;
  /** Safe standing point when exiting seat (avoids colliding with desks/walls) */
  exitPoint: THREE.Vector3;
  /** Facing yaw in radians while seated */
  orientation: number;
  /** Active occupant (`'player'` or NPC `student.id`), or `null` if free */
  occupantId: string | null;
  occupied: boolean;
}

function inferSeatKind(zoneId: NexusZoneId | 'island_overview'): NexusSeatKind {
  if (
    zoneId === 'patio_central' ||
    zoneId === 'entrada_principal' ||
    zoneId === 'jardim_despertos' ||
    zoneId === 'terraco_panoramico' ||
    zoneId === 'cidade_nexus' ||
    zoneId === 'complexo_aquatico' ||
    zoneId === 'floresta_treinamento'
  ) {
    return 'bench';
  }
  if (zoneId === 'dormitorio_alfa' || zoneId === 'dormitorio_omega') {
    return 'sofa';
  }
  return 'chair';
}

/**
 * Resolves exact `floorY` and `seatHeight` from legacy `SeatSpot` entries:
 * Historically zone builders stored `y = floorY + 0.42..0.50` (seat cushion height) instead of `floorY`.
 * We cleanly decompose `spot.y` using `zone.getFloorHeightAt(spot.x, spot.z, spot.y)` so EVERY
 * existing and newly added zone seat sits flush on its true floor with zero floating!
 */
function resolveSeatFloorAndHeight(
  zone: BuiltCampusZone,
  spot: SeatSpot,
): { floorY: number; seatHeight: number } {
  const probedFloor = zone.getFloorHeightAt(spot.x, spot.z, Math.max(0, spot.y - 0.35));
  const delta = spot.y - probedFloor;
  if (delta >= 0.25 && delta <= 0.72) {
    return { floorY: probedFloor, seatHeight: delta };
  }
  // If spot.y was already floorY, default to ergonomic 0.45m chair cushion height
  return { floorY: probedFloor, seatHeight: 0.45 };
}

export class NexusSeatRegistry {
  private seats: NexusSeat[] = [];
  private seatById = new Map<string, NexusSeat>();
  private occupantToSeatId = new Map<string, string>();

  public buildFromZone(zone: BuiltCampusZone): NexusSeat[] {
    this.clear();
    const kind = inferSeatKind(zone.zoneId);

    for (let i = 0; i < zone.seatSpots.length; i++) {
      const spot = zone.seatSpots[i];
      const { floorY, seatHeight } = resolveSeatFloorAndHeight(zone, spot);
      const fwdX = Math.sin(spot.yaw);
      const fwdZ = Math.cos(spot.yaw);

      const id = `seat_${zone.zoneId}_${i}`;
      const seat: NexusSeat = {
        id,
        zoneId: zone.zoneId,
        kind,
        floorY,
        seatHeight,
        hipPosition: new THREE.Vector3(spot.x, floorY + seatHeight, spot.z),
        // CRITICAL: Character root rests cleanly on `floorY` (NOT `floorY + seatHeight`!),
        // eliminating the +45cm floating bug across all classrooms, dorms, cafeteria, and benches!
        seatRootPosition: new THREE.Vector3(spot.x, floorY, spot.z),
        footPosition: new THREE.Vector3(spot.x + fwdX * 0.36, floorY, spot.z + fwdZ * 0.36),
        approachPoint: new THREE.Vector3(spot.x + fwdX * 0.62, floorY, spot.z + fwdZ * 0.62),
        exitPoint: new THREE.Vector3(spot.x + fwdX * 0.68, floorY, spot.z + fwdZ * 0.68),
        orientation: spot.yaw,
        occupantId: null,
        occupied: false,
      };
      this.seats.push(seat);
      this.seatById.set(id, seat);
    }

    return this.seats;
  }

  public clear(): void {
    this.seats = [];
    this.seatById.clear();
    this.occupantToSeatId.clear();
  }

  public getAllSeats(): readonly NexusSeat[] {
    return this.seats;
  }

  public getSeatById(id: string): NexusSeat | undefined {
    return this.seatById.get(id);
  }

  public getSeatForOccupant(occupantId: string): NexusSeat | null {
    const id = this.occupantToSeatId.get(occupantId);
    if (!id) return null;
    return this.seatById.get(id) ?? null;
  }

  /**
   * Claims a specific seat exclusively if unoccupied (or already held by same occupant).
   */
  public claimSeat(seatId: string, occupantId: string): NexusSeat | null {
    const seat = this.seatById.get(seatId);
    if (!seat) return null;
    if (seat.occupied && seat.occupantId !== occupantId) return null;

    this.releaseOccupant(occupantId);
    seat.occupied = true;
    seat.occupantId = occupantId;
    this.occupantToSeatId.set(occupantId, seat.id);
    return seat;
  }

  /**
   * Claims the next free seat (optionally preferring seats nearest to a reference coordinate).
   */
  public claimFreeSeat(
    occupantId: string,
    preferPos?: { x: number; y: number; z: number },
  ): NexusSeat | null {
    const existing = this.getSeatForOccupant(occupantId);
    if (existing) return existing;

    let chosen: NexusSeat | null = null;
    if (preferPos) {
      let bestDistSq = Infinity;
      for (const s of this.seats) {
        if (s.occupied) continue;
        const dy = (s.floorY - preferPos.y) * 2.5;
        const dx = s.seatRootPosition.x - preferPos.x;
        const dz = s.seatRootPosition.z - preferPos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          chosen = s;
        }
      }
    } else {
      chosen = this.seats.find((s) => !s.occupied) ?? null;
    }

    if (!chosen) return null;
    return this.claimSeat(chosen.id, occupantId);
  }

  public releaseOccupant(occupantId: string): void {
    const seatId = this.occupantToSeatId.get(occupantId);
    if (!seatId) return;
    const seat = this.seatById.get(seatId);
    if (seat && seat.occupantId === occupantId) {
      seat.occupied = false;
      seat.occupantId = null;
    }
    this.occupantToSeatId.delete(occupantId);
  }

  /**
   * Finds the closest unoccupied seat within `maxDist` of (x, y, z) for player prompt detection.
   */
  public findNearestFreeSeat(
    x: number,
    y: number,
    z: number,
    maxDist = 2.25,
  ): NexusSeat | null {
    let best: NexusSeat | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const s of this.seats) {
      if (s.occupied) continue;
      if (Math.abs(s.floorY - y) > 1.2) continue;
      const dx = s.seatRootPosition.x - x;
      const dz = s.seatRootPosition.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = s;
      }
    }
    return best;
  }
}
