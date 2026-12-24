import * as THREE from 'three';
import { nexusAnimationLibrary } from '../animation/nexusAnimationLibrary';
import type { CharacterModel } from './CharacterLoader';

/**
 * NEXUS ANIMATION SYSTEM 2.0 — UNIFIED ANIMATION CONTROLLER
 * Single authoritative controller per character instance (prevents conflicting animation controllers).
 * Supports:
 *  - Smooth crossFade transitions
 *  - Pause / resume & Android distance-based LOD update throttling
 *  - Runtime safety fallback between Retargeted UAL1 clips and Native GLB clips
 */

export const MALAKOR_NATIVE_CLIPS = [
  'Idle',
  'Walk',
  'Run',
  'Jump',
  'Block',
  'Punch',
  'QuadPunch',
  'ElbowSlash',
  'Grab',
  'HitReaction',
  'Knockdown',
  'GetUp',
  'PowerUp',
  'Roar',
  'Victory',
  'Defeat',
] as const;

export type CharacterAction = (typeof MALAKOR_NATIVE_CLIPS)[number] | string;

const LOOPING_CLIP_REGEX = /(_Loop|^Idle$|^Walk$|^Run$|^Sprint$|^Block$|^PowerUp$|^EnergyCharge$|^Fixing_Kneeling$)/i;

export class AnimationController {
  private current?: string;
  private paused = false;
  private suspended = false;
  private speedScale = 1.0;
  private lodAccumulator = 0;

  constructor(
    private readonly model: CharacterModel,
    private readonly aliases: Readonly<Record<string, string>> = {},
  ) {}

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
  }

  public isSuspended(): boolean {
    return this.suspended;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setSpeedScale(scale: number): void {
    this.speedScale = THREE.MathUtils.clamp(scale, 0.1, 3.0);
  }

  public getCurrentAction(): string | undefined {
    return this.current;
  }

  public play(
    action: CharacterAction,
    options: { fade?: number; loop?: boolean; restart?: boolean; timeScale?: number } = {},
  ): boolean {
    if (this.suspended) return false;
    const name = this.aliases[action] ?? action;
    if (this.current === name && !options.restart) return true;
    const isLoop = options.loop ?? LOOPING_CLIP_REGEX.test(name);
    const ok = this.model.play(
      name,
      options.fade ?? 0.14,
      isLoop,
      (options.timeScale ?? 1.0) * this.speedScale,
      options.restart ?? false,
    );
    if (ok) this.current = name;
    return ok;
  }

  /**
   * Android-optimized update: optionally throttles distant NPC mixer updates
   * (`distanceToCamera > 24m` updates at ~15Hz, `> 48m` pauses mixer completely).
   */
  public update(dt: number, distanceToCamera = 0): void {
    if (this.paused || this.suspended) return;
    if (distanceToCamera > 48) return;
    if (distanceToCamera > 24) {
      this.lodAccumulator += dt;
      if (this.lodAccumulator < 0.066) return;
      this.model.update(this.lodAccumulator * this.speedScale);
      this.lodAccumulator = 0;
      return;
    }
    this.lodAccumulator = 0;
    this.model.update(dt * this.speedScale);
  }

  public isRetargetingActive(): boolean {
    return (
      this.model.skeletonProfile === 'humanoid_ual1' &&
      nexusAnimationLibrary.isRetargetingEnabled() &&
      nexusAnimationLibrary.isLoaded()
    );
  }
}
