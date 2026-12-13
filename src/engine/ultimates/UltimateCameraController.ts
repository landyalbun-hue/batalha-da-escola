import * as THREE from 'three';
import type { UltimatePhaseCue } from './ultimateRegistry';

const _vMid = new THREE.Vector3();
const _vPlanet = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(0.001, dt)));
}

/**
 * Dedicated Naruto Storm 3 Camera Controller.
 * Manages close-ups, orbital sweeps, giant low-angle framing, defender POV,
 * orbital space shots, perspective FOV distortion, Dutch-angle roll, and shake.
 */
export class UltimateCameraController {
  private camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private currentRoll = 0;

  private savedPos = new THREE.Vector3();
  private savedQuat = new THREE.Quaternion();
  private savedFov = 46;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public captureAndInit(initialLook: THREE.Vector3): void {
    this.savedPos.copy(this.camera.position);
    this.savedQuat.copy(this.camera.quaternion);
    this.savedFov = this.camera.fov;
    this.currentPos.copy(this.camera.position);
    this.currentLook.copy(initialLook);
    this.currentRoll = 0;
  }

  public update(
    phase: UltimatePhaseCue,
    p: number,
    attackerPos: THREE.Vector3,
    defenderPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    subjectScale: number,
    dt: number,
  ): void {
    const aPos = attackerPos;
    const dPos = defenderPos;
    _vMid.addVectors(aPos, dPos).multiplyScalar(0.5);

    // Automatically pull back & aim higher when framing colossal forms (4.5m Mega Kaiju, 5m Nhar'Zul, Giant Brutus, T-Rex)
    const giantBoost = Math.max(1.0, subjectScale);

    switch (phase.camera) {
      case 'face_closeup':
        _targetPos
          .copy(aPos)
          .addScaledVector(forwardDir, 1.48 * giantBoost)
          .addScaledVector(rightDir, (0.32 - p * 0.45) * giantBoost);
        _targetPos.y = aPos.y + 1.56 * giantBoost;
        _targetLook.set(aPos.x, aPos.y + 1.52 * giantBoost, aPos.z);
        break;

      case 'low_hero':
        _targetPos
          .copy(aPos)
          .addScaledVector(forwardDir, 2.8 * giantBoost)
          .addScaledVector(rightDir, (1.4 - p * 0.9) * giantBoost);
        _targetPos.y = Math.max(0.45, aPos.y + 0.55);
        _targetLook.set(aPos.x, aPos.y + 1.48 * giantBoost, aPos.z);
        break;

      case 'orbit_attacker': {
        const ang = p * Math.PI * 1.15 - 0.5;
        const r = 4.0 * giantBoost;
        _targetPos.set(
          aPos.x + Math.cos(ang) * r,
          aPos.y + (1.75 + Math.sin(p * Math.PI) * 0.55) * giantBoost,
          aPos.z + Math.sin(ang) * r,
        );
        _targetLook.set(aPos.x, aPos.y + 1.35 * giantBoost, aPos.z);
        break;
      }

      case 'orbit_defender': {
        const ang = p * Math.PI * 1.3 + 0.4;
        const r = 4.6;
        _targetPos.set(
          dPos.x + Math.cos(ang) * r,
          dPos.y + 2.0,
          dPos.z + Math.sin(ang) * r,
        );
        _targetLook.set(dPos.x, dPos.y + 1.25, dPos.z);
        break;
      }

      case 'defender_pov': {
        _targetPos.set(dPos.x, dPos.y + 1.58, dPos.z);
        const yaw = Math.sin(p * Math.PI * 3.0) * 1.4;
        _targetLook.set(
          dPos.x + Math.cos(yaw) * 4.5,
          dPos.y + 1.4,
          dPos.z + Math.sin(yaw) * 4.5,
        );
        break;
      }

      case 'rush_action':
        _targetPos
          .copy(_vMid)
          .addScaledVector(rightDir, 3.9 * (1 - p * 0.22) * Math.min(1.5, giantBoost))
          .addScaledVector(forwardDir, -1.2 + p * 2.4);
        _targetPos.y = 1.48 + Math.sin(p * Math.PI * 2) * 0.4;
        _targetLook.copy(dPos).setY(dPos.y + 1.15);
        break;

      case 'aerial_rise':
        _targetPos
          .copy(aPos)
          .addScaledVector(forwardDir, 4.4 * giantBoost)
          .addScaledVector(rightDir, 2.2 * giantBoost);
        _targetPos.y = Math.max(1.2, aPos.y - 0.8 + p * 1.6);
        _targetLook.set(aPos.x, aPos.y + 1.4 * giantBoost, aPos.z);
        break;

      case 'planet_space': {
        _vPlanet.set(_vMid.x, 42, _vMid.z);
        const ang = -0.35 + p * 0.85;
        _targetPos.set(
          _vPlanet.x + Math.sin(ang) * 12.5,
          _vPlanet.y + 2.4 - p * 1.6,
          _vPlanet.z + Math.cos(ang) * 12.5,
        );
        _targetLook.copy(_vPlanet);
        break;
      }

      case 'sky_eclipse':
        _targetPos.copy(_vMid).addScaledVector(rightDir, 5.4 * Math.min(1.4, giantBoost));
        _targetPos.y = 1.6;
        _targetLook.set(dPos.x, 7.6 - p * 3.8, dPos.z - 2.6);
        break;

      case 'top_chessboard':
        _targetPos.set(_vMid.x, 10.5 - p * 2.2, _vMid.z + 5.2);
        _targetLook.set(_vMid.x, 0.6, _vMid.z);
        break;

      case 'mind_palace': {
        const ang = p * Math.PI * 0.85;
        _targetPos.set(dPos.x + Math.cos(ang) * 4.8, dPos.y + 2.1, dPos.z + Math.sin(ang) * 4.8);
        _targetLook.set(dPos.x, dPos.y + 1.35, dPos.z);
        break;
      }

      case 'theater_stage':
        _targetPos
          .copy(dPos)
          .addScaledVector(forwardDir, -7.2)
          .addScaledVector(rightDir, Math.sin(p * Math.PI) * 1.4);
        _targetPos.y = 2.6;
        _targetLook.set(dPos.x, dPos.y + 1.7, dPos.z);
        break;

      case 'launch_track':
        _targetPos
          .copy(_vMid)
          .addScaledVector(rightDir, 5.6 * Math.min(1.5, giantBoost))
          .addScaledVector(forwardDir, -2.0 + p * 4.5);
        _targetPos.y = 3.2 - p * 1.4;
        _targetLook.lerpVectors(aPos, dPos, p);
        _targetLook.y += 1.3;
        break;

      case 'impact_detonation':
        _targetPos
          .copy(dPos)
          .addScaledVector(rightDir, 6.2 + p * 2.2)
          .addScaledVector(forwardDir, -2.5);
        _targetPos.y = 3.0 + p * 1.6;
        _targetLook.set(dPos.x, dPos.y + 1.2, dPos.z);
        break;

      case 'landing_pose':
      default:
        _targetPos
          .copy(aPos)
          .addScaledVector(forwardDir, 3.4 * giantBoost)
          .addScaledVector(rightDir, 1.4 * giantBoost);
        _targetPos.y = aPos.y + 1.35 * giantBoost;
        _targetLook.set(aPos.x, aPos.y + 1.35 * giantBoost, aPos.z);
        break;
    }

    const snapRate = phase.camera === 'planet_space' || phase.camera === 'defender_pov' ? 22 : 9.5;
    this.currentPos.lerp(_targetPos, 1 - Math.exp(-snapRate * dt));
    this.currentLook.lerp(_targetLook, 1 - Math.exp(-snapRate * dt));

    const shakeAmt = phase.shake ?? 0;
    const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shakeY = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

    this.camera.position.set(
      this.currentPos.x + shakeX,
      this.currentPos.y + shakeY,
      this.currentPos.z,
    );
    this.camera.lookAt(this.currentLook);

    const targetRoll = phase.roll ?? 0;
    this.currentRoll = damp(this.currentRoll, targetRoll, 8, dt);
    if (Math.abs(this.currentRoll) > 0.0005) {
      this.camera.rotateZ(this.currentRoll);
    }

    const targetFov = phase.fov ?? 46;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  public restore(): void {
    this.camera.fov = this.savedFov;
    this.camera.position.copy(this.savedPos);
    this.camera.quaternion.copy(this.savedQuat);
    this.camera.updateProjectionMatrix();
  }
}
