import * as THREE from 'three';
import type { WalkColliderBox } from '../campus/campusTexturesAndProps';

/**
 * Four instant-switchable Story Mode cameras (Nexus World 2.0):
 * 1. `isometrica`: Elevated angled Tag Force perspective
 * 2. `terceira_pessoa`: Controllable third-person over-the-shoulder / follow camera
 * 3. `elevada`: High panoramic exploration view
 * 4. `vista_aerea`: Full 3D Island Overview Map
 */
export type WorldCameraMode = 'isometrica' | 'terceira_pessoa' | 'elevada' | 'vista_aerea';

export const WORLD_CAMERA_META: Record<
  WorldCameraMode,
  { label: string; shortLabel: string; hint: string }
> = {
  isometrica: {
    label: 'Câmera Isométrica',
    shortLabel: 'Isométrica',
    hint: 'Ângulo clássico elevado ao estilo Tag Force.',
  },
  terceira_pessoa: {
    label: 'Câmera em 3ª Pessoa',
    shortLabel: '3ª Pessoa',
    hint: 'Visão próxima controlável atrás do personagem.',
  },
  elevada: {
    label: 'Câmera Elevada',
    shortLabel: 'Elevada',
    hint: 'Visão ampla panorâmica de exploração do cenário.',
  },
  vista_aerea: {
    label: 'Vista Aérea da Ilha',
    shortLabel: 'Ilha 3D',
    hint: 'Mapa 3D completo da Ilha Nexus para seleção direta de destinos.',
  },
};

export interface CameraBoundsSpec {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  cameraClamp?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    minY: number;
    maxY: number;
  };
  colliders: WalkColliderBox[];
  isIndoor: boolean;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _testPt = new THREE.Vector3();

/**
 * Smooth multi-perspective camera controller with:
 * - Instant perspective switching without restarting the active map
 * - Exponential frame-rate-independent damping
 * - Wall & collider avoidance sweep so the camera pulls smoothly inward instead of clipping walls
 * - Indoor ceiling & room clamp adaptation
 */
export class WorldCameraSystem {
  public mode: WorldCameraMode = 'isometrica';
  public lastExploreMode: Exclude<WorldCameraMode, 'vista_aerea'> = 'isometrica';

  // Third-person / explore orbit state
  public orbitYaw = 0;
  public orbitPitch = 0.56;
  public zoomScale = 1.0;

  // Island aerial orbit state
  public islandYaw = 0.24;
  public islandPitch = 0.52;
  public islandDist = 37;
  public islandTarget = new THREE.Vector3(0, 2.2, -1.2);
  private islandTargetGoal = new THREE.Vector3(0, 2.2, -1.2);

  private initialized = false;

  public setMode(next: WorldCameraMode, playerYaw?: number): void {
    this.mode = next;
    if (next !== 'vista_aerea') {
      this.lastExploreMode = next;
    }
    if (next === 'isometrica') {
      this.orbitPitch = 0.62;
      this.zoomScale = 1.0;
    } else if (next === 'terceira_pessoa') {
      this.orbitPitch = 0.28;
      this.zoomScale = 1.0;
      if (typeof playerYaw === 'number') {
        this.orbitYaw = playerYaw + Math.PI;
      }
    } else if (next === 'elevada') {
      this.orbitPitch = 0.86;
      this.zoomScale = 1.0;
    }
  }

  public cycleExploreCamera(playerYaw?: number): WorldCameraMode {
    const order: Exclude<WorldCameraMode, 'vista_aerea'>[] = [
      'isometrica',
      'terceira_pessoa',
      'elevada',
    ];
    const idx = order.indexOf(this.lastExploreMode);
    const next = order[(idx + 1) % order.length];
    this.setMode(next, playerYaw);
    return next;
  }

  public orbitDrag(dx: number, dy: number): void {
    if (this.mode === 'vista_aerea') {
      this.islandYaw -= dx * 0.0055;
      this.islandPitch = Math.max(0.28, Math.min(1.18, this.islandPitch + dy * 0.0045));
      return;
    }
    this.orbitYaw -= dx * 0.0062;
    const minPitch = this.mode === 'terceira_pessoa' ? 0.12 : this.mode === 'elevada' ? 0.55 : 0.36;
    const maxPitch = this.mode === 'terceira_pessoa' ? 0.72 : this.mode === 'elevada' ? 1.18 : 0.92;
    this.orbitPitch = Math.max(minPitch, Math.min(maxPitch, this.orbitPitch + dy * 0.0045));
  }

  public adjustZoom(delta: number): void {
    if (this.mode === 'vista_aerea') {
      this.islandDist = Math.max(20, Math.min(58, this.islandDist + delta * 3.0));
      return;
    }
    this.zoomScale = Math.max(0.65, Math.min(1.45, this.zoomScale + delta * 0.12));
  }

  public resetBehindPlayer(playerYaw: number): void {
    this.orbitYaw = playerYaw + Math.PI;
    if (this.mode === 'terceira_pessoa') {
      this.orbitPitch = 0.28;
    } else if (this.mode === 'elevada') {
      this.orbitPitch = 0.86;
    } else {
      this.orbitPitch = 0.62;
    }
    this.zoomScale = 1.0;
  }

  public focusIslandAnchor(x: number, y: number, z: number): void {
    this.islandTargetGoal.set(x, Math.max(1.2, y), z);
  }

  public snapToImmediate(): void {
    this.initialized = false;
  }

  /**
   * Returns horizontal camera yaw for screen-relative WASD/Joystick movement.
   */
  public getMovementBasisYaw(): number {
    return this.orbitYaw;
  }

  public update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    playerPos: THREE.Vector3,
    zoneSpec: CameraBoundsSpec | null,
    overrideFocus?: { target: THREE.Vector3; dist?: number; pitch?: number } | null,
  ): void {
    const smoothLambda = 8.5;

    if (this.mode === 'vista_aerea') {
      this.islandTarget.x = THREE.MathUtils.damp(this.islandTarget.x, this.islandTargetGoal.x, 5.2, dt);
      this.islandTarget.y = THREE.MathUtils.damp(this.islandTarget.y, this.islandTargetGoal.y, 5.2, dt);
      this.islandTarget.z = THREE.MathUtils.damp(this.islandTarget.z, this.islandTargetGoal.z, 5.2, dt);

      const hDist = Math.cos(this.islandPitch) * this.islandDist;
      const vDist = Math.sin(this.islandPitch) * this.islandDist;
      _desiredPos.set(
        this.islandTarget.x + Math.sin(this.islandYaw) * hDist,
        this.islandTarget.y + vDist,
        this.islandTarget.z + Math.cos(this.islandYaw) * hDist,
      );
      _desiredTarget.copy(this.islandTarget);
    } else {
      const isIndoor = Boolean(zoneSpec?.isIndoor);
      let baseDist: number;
      let lookHeight: number;
      let shoulderOffset = 0;

      if (this.mode === 'terceira_pessoa') {
        baseDist = (isIndoor ? 4.2 : 5.6) * this.zoomScale;
        lookHeight = 1.48;
        shoulderOffset = 0.34;
      } else if (this.mode === 'elevada') {
        baseDist = (isIndoor ? 7.6 : 17.5) * this.zoomScale;
        lookHeight = 1.2;
      } else {
        // isometrica (Tag Force elevated angle — stays cleanly below indoor ceiling slabs)
        baseDist = (isIndoor ? 6.4 : 11.4) * this.zoomScale;
        lookHeight = 1.25;
      }

      const rawPitch = overrideFocus?.pitch ?? this.orbitPitch;
      const pitch = isIndoor ? Math.min(rawPitch, this.mode === 'elevada' ? 0.44 : 0.36) : rawPitch;
      const dist = overrideFocus?.dist ?? baseDist;

      if (overrideFocus) {
        _desiredTarget.copy(overrideFocus.target);
      } else {
        _desiredTarget.set(playerPos.x, playerPos.y + lookHeight, playerPos.z);
        if (shoulderOffset > 0) {
          const rightX = Math.cos(this.orbitYaw);
          const rightZ = -Math.sin(this.orbitYaw);
          _desiredTarget.x += rightX * shoulderOffset;
          _desiredTarget.z += rightZ * shoulderOffset;
        }
      }

      const horiz = Math.cos(pitch) * dist;
      const vert = Math.sin(pitch) * dist;
      _desiredPos.set(
        _desiredTarget.x + Math.sin(this.orbitYaw) * horiz,
        _desiredTarget.y + vert,
        _desiredTarget.z + Math.cos(this.orbitYaw) * horiz,
      );

      // 1) Clamp camera cleanly inside room/zone interior walls & current-floor ceiling
      if (zoneSpec?.cameraClamp) {
        const c = zoneSpec.cameraClamp;
        const floorCeilingY = isIndoor ? Math.min(c.maxY, playerPos.y + 3.65) : c.maxY;
        _desiredPos.x = Math.max(c.minX, Math.min(c.maxX, _desiredPos.x));
        _desiredPos.z = Math.max(c.minZ, Math.min(c.maxZ, _desiredPos.z));
        _desiredPos.y = Math.max(c.minY, Math.min(floorCeilingY, _desiredPos.y));
      } else if (zoneSpec?.bounds) {
        const b = zoneSpec.bounds;
        const pad = isIndoor ? 0.65 : -8;
        _desiredPos.x = Math.max(b.minX + pad, Math.min(b.maxX - pad, _desiredPos.x));
        _desiredPos.z = Math.max(b.minZ + pad, Math.min(b.maxZ - pad, _desiredPos.z));
        _desiredPos.y = Math.max(playerPos.y + 0.9, _desiredPos.y);
      }

      // 2) Wall & pillar collision avoidance: sample along target -> camera segment and pull inward
      if (zoneSpec && zoneSpec.colliders.length > 0) {
        const safeFraction = this.computeWallFreeFraction(
          _desiredTarget,
          _desiredPos,
          zoneSpec.colliders,
          isIndoor ? 0.45 : 0.35,
        );
        if (safeFraction < 0.995) {
          const clampedFrac = Math.max(0.28, safeFraction);
          _desiredPos.lerpVectors(_desiredTarget, _desiredPos, clampedFrac);
          _desiredPos.y = Math.max(playerPos.y + 0.85, _desiredPos.y);
        }
      }
    }

    if (!this.initialized) {
      camera.position.copy(_desiredPos);
      _currentLookAt.copy(_desiredTarget);
      this.initialized = true;
    } else {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, smoothLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, smoothLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, smoothLambda, dt);
      _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _desiredTarget.x, smoothLambda + 1.5, dt);
      _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _desiredTarget.y, smoothLambda + 1.5, dt);
      _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _desiredTarget.z, smoothLambda + 1.5, dt);
    }

    camera.lookAt(_currentLookAt);
  }

  /**
   * Checks 10 sample steps along the camera boom against tall structural colliders
   * so walls/pillars pull the camera smoothly forward rather than occluding the player.
   */
  private computeWallFreeFraction(
    origin: THREE.Vector3,
    goal: THREE.Vector3,
    colliders: WalkColliderBox[],
    margin: number,
  ): number {
    _segDir.subVectors(goal, origin);
    const totalLen = _segDir.length();
    if (totalLen < 1.2) return 1.0;

    const steps = 10;
    for (let s = 2; s <= steps; s++) {
      const t = s / steps;
      _testPt.copy(origin).addScaledVector(_segDir, t);
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        // Only treat tall walls/pillars (or full-height boxes) as camera occluders, ignore low tables/benches
        const boxW = box.maxX - box.minX;
        const boxD = box.maxZ - box.minZ;
        if (boxW < 0.9 && boxD < 0.9) continue; // narrow table/chair leg
        if (box.maxY !== undefined && _testPt.y > box.maxY + 0.4) continue;
        if (box.minY !== undefined && _testPt.y < box.minY - 0.3) continue;

        if (
          _testPt.x >= box.minX - margin &&
          _testPt.x <= box.maxX + margin &&
          _testPt.z >= box.minZ - margin &&
          _testPt.z <= box.maxZ + margin
        ) {
          return Math.max(0.28, (s - 1.2) / steps);
        }
      }
    }
    return 1.0;
  }
}
