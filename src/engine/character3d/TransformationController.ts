/** Per-fighter, per-match state. Driven by the combat engine's actual health-bar events. */
export class TransformationController {
  private transformed = false;
  get form(): 'human' | 'transformed' { return this.transformed ? 'transformed' : 'human'; }
  /** Returns true exactly once, after a complete bar is lost. Healing cannot revert it. */
  onHealthBarsLost(totalBarsLost: number): boolean {
    if (this.transformed || !Number.isFinite(totalBarsLost) || totalBarsLost < 1) return false;
    this.transformed = true;
    return true;
  }
  resetForNewMatch() { this.transformed = false; }
}
