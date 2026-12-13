import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { PowerAdaptCategory } from './CinematicTransformationController';
import type { UltimateDefinition, UltimatePhaseCue } from './ultimateRegistry';
import {
  buildUltimateVisualStage,
  UltimateVisualBuildOptions,
  UltimateVisualStage,
} from './ultimateVisualBuilder';

/**
 * Dedicated Superattack VFX & Environment Stage Controller.
 * Handles quality-scaled 3D set pieces (low / medium / high / ultra), sky/fog drama,
 * and strict GPU memory disposal upon completion or cancellation.
 */
export class UltimateVFXController {
  private scene: THREE.Scene;
  private stage: UltimateVisualStage | null = null;
  private savedBackground: THREE.Color | THREE.Texture | null = null;
  private savedFogColor: THREE.Color | null = null;
  private savedFogNear = 20;
  private savedFogFar = 80;
  private hasSavedEnv = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public mount(
    def: UltimateDefinition,
    arenaId: string,
    attackerOrigin: THREE.Vector3,
    targetOrigin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    opts?: {
      attackerLevel?: number;
      enemyPowerCategory?: PowerAdaptCategory;
      quality?: GraphicsQualityPreset;
    },
  ): void {
    this.dispose();

    const fog = this.scene.fog instanceof THREE.Fog ? this.scene.fog : null;
    this.savedBackground =
      this.scene.background instanceof THREE.Color
        ? this.scene.background.clone()
        : this.scene.background;
    this.savedFogColor = fog ? fog.color.clone() : null;
    this.savedFogNear = fog ? fog.near : 20;
    this.savedFogFar = fog ? fog.far : 80;
    this.hasSavedEnv = true;

    const buildOpts: UltimateVisualBuildOptions = {
      attackerLevel: opts?.attackerLevel,
      enemyPowerCategory: opts?.enemyPowerCategory,
      quality: opts?.quality ?? 'high',
    };

    this.stage = buildUltimateVisualStage(
      def,
      arenaId,
      attackerOrigin,
      targetOrigin,
      forwardDir,
      rightDir,
      buildOpts,
    );
    this.scene.add(this.stage.group);

    this.scene.background = new THREE.Color(def.skyHex);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(def.skyHex);
    }
  }

  public update(
    elapsed: number,
    phase: UltimatePhaseCue,
    phaseProgress: number,
    attackerPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    dt: number,
  ): void {
    if (!this.stage) return;
    this.stage.update(elapsed, phase, phaseProgress, attackerPos, targetPos, cameraPos, dt);
  }

  public dispose(): void {
    if (this.stage) {
      this.scene.remove(this.stage.group);
      this.stage.dispose();
      this.stage = null;
    }

    if (this.hasSavedEnv) {
      this.scene.background = this.savedBackground;
      if (this.scene.fog instanceof THREE.Fog && this.savedFogColor) {
        this.scene.fog.color.copy(this.savedFogColor);
        this.scene.fog.near = this.savedFogNear;
        this.scene.fog.far = this.savedFogFar;
      }
      this.hasSavedEnv = false;
    }
  }
}
