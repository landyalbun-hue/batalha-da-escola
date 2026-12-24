import * as THREE from 'three';
import type { BuiltCampusZone, WalkColliderBox } from '../campus/campusTexturesAndProps';

/**
 * NEXUS WORLD PHYSICS (ETAPA 2 — NEXUS LIVING WORLD 3.0)
 *
 * Provides reliable ground contact, stair climbing, capsule collision, wall sliding,
 * step/slope limits, and anti-fall-through protection across all Story Mode zones.
 */

export interface PhysicsCapsule {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface PhysicsMoveInput {
  currentPos: THREE.Vector3;
  desiredDeltaX: number;
  desiredDeltaZ: number;
  velY: number;
  grounded: boolean;
  dt: number;
  radius?: number;
  ignoreCapsules?: boolean;
  selfId?: string;
}

export interface PhysicsMoveResult {
  position: THREE.Vector3;
  velY: number;
  grounded: boolean;
  groundY: number;
  airHeight: number;
  onStairs: boolean;
  stairDirection: 'up' | 'down' | 'none';
  collidedWall: boolean;
}

const _raycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();
const _rayDown = new THREE.Vector3(0, -1, 0);

export class NexusWorldPhysics {
  private zone: BuiltCampusZone | null = null;
  private walkableMeshes: THREE.Object3D[] = [];
  private stairMeshes: THREE.Object3D[] = [];
  private dynamicCapsules: PhysicsCapsule[] = [];

  public readonly maxStepUp = 0.68;
  public readonly maxStepDownSnap = 0.72;
  public readonly gravity = 22.0;

  public bindZone(zone: BuiltCampusZone | null): void {
    this.zone = zone;
    this.walkableMeshes = [];
    this.stairMeshes = [];
    this.dynamicCapsules = [];
    if (!zone) return;

    zone.group.updateMatrixWorld(true);
    zone.group.traverse((obj) => {
      if (obj.userData?.nexusWalkableStair) {
        this.stairMeshes.push(obj);
        this.walkableMeshes.push(obj);
      } else if (obj.userData?.nexusWalkableFloor) {
        this.walkableMeshes.push(obj);
      }
    });
  }

  public setDynamicCapsules(capsules: PhysicsCapsule[]): void {
    this.dynamicCapsules = capsules;
  }

  /**
   * Samples reliable ground height at (x, z) near `referenceY` combining:
   *  1. Zone analytical height function (`zone.getFloorHeightAt`) — fast & exact for multi-story slabs & ramps
   *  2. Optional vertical downward raycast against explicitly tagged walkable stair/floor meshes
   * Prevents snapping onto ceilings or falling through stair slabs.
   */
  public sampleGround(
    x: number,
    z: number,
    referenceY: number,
  ): { groundY: number; onStairs: boolean } {
    if (!this.zone) return { groundY: 0, onStairs: false };

    let analyticalY = this.zone.getFloorHeightAt(x, z, referenceY);
    if (!Number.isFinite(analyticalY)) analyticalY = 0;

    let onStairs = false;
    let bestY = analyticalY;

    // Vertical raycast against tagged stair ramps for exact foot-to-ramp contact
    if (this.stairMeshes.length > 0) {
      _rayOrigin.set(x, referenceY + this.maxStepUp + 0.25, z);
      _raycaster.set(_rayOrigin, _rayDown);
      _raycaster.far = this.maxStepUp + 2.4;
      const hits = _raycaster.intersectObjects(this.stairMeshes, false);
      if (hits.length > 0) {
        for (const h of hits) {
          const hy = h.point.y;
          if (hy <= referenceY + this.maxStepUp + 0.15 && hy >= referenceY - 1.6) {
            bestY = hy;
            onStairs = true;
            break;
          }
        }
      }
    }

    // Detect analytical ramp slope even if stair mesh wasn't tagged directly
    if (!onStairs) {
      const probeAhead = this.zone.getFloorHeightAt(x, z + 0.35, referenceY);
      const probeSide = this.zone.getFloorHeightAt(x + 0.35, z, referenceY);
      const slopeZ = Math.abs(probeAhead - analyticalY);
      const slopeX = Math.abs(probeSide - analyticalY);
      if ((slopeZ > 0.045 && slopeZ < 0.52) || (slopeX > 0.045 && slopeX < 0.52)) {
        onStairs = true;
      }
    }

    // Anti-fall-through floor safety clamp (never sink below world floor)
    if (bestY < -2.5) bestY = 0;
    return { groundY: bestY, onStairs };
  }

  /**
   * Checks if a horizontal position (x, y, z) collides with zone bounds, AABB colliders,
   * steep unwalkable ledges, or dynamic NPC capsules.
   */
  public collidesAt(
    x: number,
    y: number,
    z: number,
    radius = 0.42,
    ignoreCapsules = false,
    selfId?: string,
  ): boolean {
    if (!this.zone) return false;
    const b = this.zone.bounds;
    if (x < b.minX + radius || x > b.maxX - radius || z < b.minZ + radius || z > b.maxZ - radius) {
      return true;
    }

    const colliders: WalkColliderBox[] = this.zone.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.minY !== undefined && y + 0.2 < c.minY) continue;
      if (c.maxY !== undefined && y > c.maxY) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }

    if (!ignoreCapsules) {
      for (let i = 0; i < this.dynamicCapsules.length; i++) {
        const cap = this.dynamicCapsules[i];
        if (selfId && cap.id === selfId) continue;
        if (Math.abs(cap.y - y) > 1.35) continue;
        const minDist = radius + cap.radius;
        const dx = x - cap.x;
        const dz = z - cap.z;
        if (dx * dx + dz * dz < minDist * minDist) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Checks whether stepping from currentPos to (nx, nz) respects step-up height limit
   * (prevents teleporting up vertical walls/balconies while allowing smooth stair climbing).
   */
  private canStepTo(nx: number, nz: number, currentY: number, grounded: boolean): boolean {
    if (!this.zone) return true;
    if (!grounded) return true;
    const nextFloor = this.sampleGround(nx, nz, currentY).groundY;
    // Block instantaneous vertical teleport > maxStepUp when walking horizontally
    if (nextFloor - currentY > this.maxStepUp + 0.12) {
      return false;
    }
    return true;
  }

  /**
   * Resolves horizontal movement with clean axis-separated wall sliding, ledge/step validation,
   * capsule depenetration, gravity, smooth stair height tracking, and stair direction detection.
   */
  public stepCharacter(input: PhysicsMoveInput): PhysicsMoveResult {
    const pos = input.currentPos.clone();
    const radius = input.radius ?? 0.42;
    const dt = Math.min(0.05, Math.max(0.001, input.dt));
    let velY = input.velY;
    let grounded = input.grounded;
    let collidedWall = false;

    const prevY = pos.y;

    if (this.zone) {
      const b = this.zone.bounds;
      const targetX = THREE.MathUtils.clamp(pos.x + input.desiredDeltaX, b.minX + radius, b.maxX - radius);
      const targetZ = THREE.MathUtils.clamp(pos.z + input.desiredDeltaZ, b.minZ + radius, b.maxZ - radius);

      // 1) Try full diagonal move first for smooth corridor/stair traversal
      const fullBlocked =
        this.collidesAt(targetX, pos.y, targetZ, radius, input.ignoreCapsules, input.selfId) ||
        !this.canStepTo(targetX, targetZ, pos.y, grounded);

      if (!fullBlocked) {
        pos.x = targetX;
        pos.z = targetZ;
      } else {
        collidedWall = true;
        // 2) Clean wall sliding: resolve X independently, then Z independently
        if (
          Math.abs(targetX - pos.x) > 1e-5 &&
          !this.collidesAt(targetX, pos.y, pos.z, radius, input.ignoreCapsules, input.selfId) &&
          this.canStepTo(targetX, pos.z, pos.y, grounded)
        ) {
          pos.x = targetX;
        }
        if (
          Math.abs(targetZ - pos.z) > 1e-5 &&
          !this.collidesAt(pos.x, pos.y, targetZ, radius, input.ignoreCapsules, input.selfId) &&
          this.canStepTo(pos.x, targetZ, pos.y, grounded)
        ) {
          pos.z = targetZ;
        }
      }

      // 3) Soft capsule separation if somehow overlapping an NPC (prevents getting trapped)
      if (!input.ignoreCapsules) {
        for (let i = 0; i < this.dynamicCapsules.length; i++) {
          const cap = this.dynamicCapsules[i];
          if (input.selfId && cap.id === input.selfId) continue;
          if (Math.abs(cap.y - pos.y) > 1.3) continue;
          const dx = pos.x - cap.x;
          const dz = pos.z - cap.z;
          const minDist = radius + cap.radius;
          const dSq = dx * dx + dz * dz;
          if (dSq > 1e-5 && dSq < minDist * minDist) {
            const dist = Math.sqrt(dSq);
            const push = (minDist - dist) * 0.55;
            const px = pos.x + (dx / dist) * push;
            const pz = pos.z + (dz / dist) * push;
            if (!this.collidesAt(px, pos.y, pz, radius, true)) {
              pos.x = px;
              pos.z = pz;
            }
          }
        }
      }
    }

    // 4) Reliable vertical ground contact, gravity & smooth stair height tracking
    const { groundY, onStairs } = this.sampleGround(pos.x, pos.z, pos.y);

    if (!grounded) {
      velY -= this.gravity * dt;
      pos.y += velY * dt;
      if (pos.y <= groundY) {
        pos.y = groundY;
        velY = 0;
        grounded = true;
      }
    } else {
      const diffY = groundY - pos.y;
      if (diffY < -this.maxStepDownSnap) {
        // Stepped off a high ledge -> enter gravity fall cleanly
        grounded = false;
        velY = Math.min(velY, -0.5);
      } else {
        // Smooth progressive height adaptation on stairs & slopes (zero sudden pops!)
        const dampSpeed = onStairs ? 22 : 18;
        pos.y = THREE.MathUtils.damp(pos.y, groundY, dampSpeed, dt);
        if (Math.abs(pos.y - groundY) < 0.004) pos.y = groundY;
      }
    }

    const airHeight = Math.max(0, pos.y - groundY);
    const dyRate = (pos.y - prevY) / dt;
    let stairDirection: 'up' | 'down' | 'none' = 'none';
    if (grounded && onStairs && Math.abs(dyRate) > 0.25) {
      stairDirection = dyRate > 0 ? 'up' : 'down';
    }

    return {
      position: pos,
      velY,
      grounded,
      groundY,
      airHeight,
      onStairs,
      stairDirection,
      collidedWall,
    };
  }
}
