import {
  getUltimate2DamageRatio,
  getUltimate2Definition,
  getUltimate2Duration,
  ULTIMATE_2_DAMAGE_RATIO,
} from './ultimate2Registry';
import type { UltimateDefinition } from './ultimateRegistry';

/**
 * Per-fighter independent Ultimate 2 (Despertar de Emergência) state.
 * Completely decoupled from Ultimate 1 energy, cooldowns, and unlock levels.
 */
export interface Ultimate2FighterState {
  ultimate2Unlocked: boolean;
  ultimate2Used: boolean;
  ultimate2Active: boolean;
  ultimate2Damage: number;
  ultimate2Duration: number;
  ultimate2UsesPerBattle: number;
  /** Tracks whether the fighter has already crossed the 1-bar loss threshold once. */
  hasLostFirstBar: boolean;
  /** Randomized post-unlock delay (seconds) before AI may consider triggering Ultimate 2. */
  aiDelayRemaining: number;
  /** Decision cadence timer so AI evaluates autonomously instead of every frame. */
  aiCheckTimer: number;
}

export interface Ultimate2ActivationCheck {
  state: Ultimate2FighterState;
  attackerAlive: boolean;
  defenderAlive: boolean;
  anyCinematicActive: boolean;
  compatibleCombatState: boolean;
}

export const ULTIMATE_2_RULES = {
  damageRatio: ULTIMATE_2_DAMAGE_RATIO, // exact 0.35 (35% of opponent Max HP)
  usesPerBattle: 1,
  minAiDelaySec: 3.5,
  maxAiDelaySec: 12.0,
  aiDecisionIntervalSec: 1.8,
  baseAiChance: 0.24,
  closeRangeAiBonus: 0.14,
  lowHpAiBonus: 0.18,
} as const;

/**
 * Independent Ultimate 2 (Despertar de Emergência) system.
 *
 * Core guarantees:
 * - Available from Level 1 for all 42 characters.
 * - Unlocks ONCE per battle when the character loses 1 full health bar
 *   using the existing 2-bar HP structure (bar 2: 50%..100%, bar 1: 0%..50%).
 * - Health regeneration NEVER grants a second unlock or a second use.
 * - Deals EXACTLY 35% of opponent's Max HP (no multipliers).
 * - Does NOT consume Ultimate 1 energy or Ultimate 1 use.
 * - Never permits two Ultimates (U1 or U2) to execute simultaneously.
 */
export class Ultimate2System {
  public static createFighterState(studentId: string): Ultimate2FighterState {
    return {
      ultimate2Unlocked: false,
      ultimate2Used: false,
      ultimate2Active: false,
      ultimate2Damage: getUltimate2DamageRatio(studentId),
      ultimate2Duration: getUltimate2Duration(studentId),
      ultimate2UsesPerBattle: ULTIMATE_2_RULES.usesPerBattle,
      hasLostFirstBar: false,
      aiDelayRemaining: 0,
      aiCheckTimer: 0,
    };
  }

  public static resetFighterState(state: Ultimate2FighterState, studentId: string): void {
    state.ultimate2Unlocked = false;
    state.ultimate2Used = false;
    state.ultimate2Active = false;
    state.ultimate2Damage = getUltimate2DamageRatio(studentId);
    state.ultimate2Duration = getUltimate2Duration(studentId);
    state.ultimate2UsesPerBattle = ULTIMATE_2_RULES.usesPerBattle;
    state.hasLostFirstBar = false;
    state.aiDelayRemaining = 0;
    state.aiCheckTimer = 0;
  }

  /**
   * Mirrors the game's 2-bar health structure (`halfHp = maxHp * 0.5`).
   * - `hp > maxHp * 0.5` => 2 bars remaining (bar 2 active)
   * - `0 < hp <= maxHp * 0.5` => 1 bar remaining (1st full bar lost!)
   * - `hp <= 0` => 0 bars remaining (KO)
   */
  public static getRemainingHealthBars(hp: number, maxHp: number): 0 | 1 | 2 {
    if (hp <= 0 || maxHp <= 0) return 0;
    return hp > maxHp * 0.5 ? 2 : 1;
  }

  /**
   * Detects loss of the 1st full health bar and unlocks Ultimate 2 ONCE per battle.
   * Returns `true` ONLY on the exact transition frame when Emergency Awakening triggers.
   * Regenerating HP back above 50% and losing a bar again will NEVER re-unlock or re-trigger.
   */
  public static checkBarLossUnlock(
    state: Ultimate2FighterState,
    hp: number,
    maxHp: number,
    rng: () => number = Math.random,
  ): boolean {
    if (state.ultimate2Used || state.ultimate2Unlocked || state.hasLostFirstBar) {
      return false;
    }
    if (hp <= 0 || maxHp <= 0) return false;

    const barsRemaining = Ultimate2System.getRemainingHealthBars(hp, maxHp);
    if (barsRemaining <= 1) {
      state.hasLostFirstBar = true;
      state.ultimate2Unlocked = true;
      state.aiDelayRemaining =
        ULTIMATE_2_RULES.minAiDelaySec +
        rng() * (ULTIMATE_2_RULES.maxAiDelaySec - ULTIMATE_2_RULES.minAiDelaySec);
      state.aiCheckTimer = ULTIMATE_2_RULES.aiDecisionIntervalSec * (0.4 + rng() * 0.6);
      return true;
    }
    return false;
  }

  /**
   * Enforces all 6 mandatory activation preconditions:
   * 1. Character is alive
   * 2. Opponent is alive
   * 3. Ultimate 2 is unlocked
   * 4. Ultimate 2 has NOT been used in this battle
   * 5. No other Ultimate (1 or 2) is currently executing
   * 6. Character is in a compatible combat state (not knocked out / hard-locked)
   */
  public static canActivate(check: Ultimate2ActivationCheck): boolean {
    return (
      check.attackerAlive &&
      check.defenderAlive &&
      check.state.ultimate2Unlocked &&
      !check.state.ultimate2Used &&
      !check.state.ultimate2Active &&
      !check.anyCinematicActive &&
      check.compatibleCombatState
    );
  }

  /**
   * Autonomous AI trigger evaluation for Ultimate 2.
   * Uses a randomized post-unlock delay plus periodic tactical evaluation so fighters
   * do NOT fire Ultimate 2 synchronously the instant their 1st bar breaks.
   */
  public static evaluateAiTrigger(
    state: Ultimate2FighterState,
    dt: number,
    distanceToEnemy: number,
    attackerHpRatio: number,
    attackerAlive: boolean,
    defenderAlive: boolean,
    anyCinematicActive: boolean,
    compatibleCombatState: boolean,
    rng: () => number = Math.random,
  ): boolean {
    if (
      !Ultimate2System.canActivate({
        state,
        attackerAlive,
        defenderAlive,
        anyCinematicActive,
        compatibleCombatState,
      })
    ) {
      return false;
    }

    if (state.aiDelayRemaining > 0) {
      state.aiDelayRemaining = Math.max(0, state.aiDelayRemaining - dt);
      return false;
    }

    state.aiCheckTimer -= dt;
    if (state.aiCheckTimer > 0) {
      return false;
    }

    // Reset cadence with slight jitter so AI decisions feel organic
    state.aiCheckTimer = ULTIMATE_2_RULES.aiDecisionIntervalSec * (0.85 + rng() * 0.4);

    // Distance & desperation weighting
    let chance = ULTIMATE_2_RULES.baseAiChance;
    if (distanceToEnemy <= 7.5) {
      chance += ULTIMATE_2_RULES.closeRangeAiBonus;
    } else if (distanceToEnemy > 13.5) {
      chance *= 0.45;
    }
    if (attackerHpRatio <= 0.25) {
      chance += ULTIMATE_2_RULES.lowHpAiBonus;
    }

    return rng() < Math.min(0.62, chance);
  }

  /**
   * Exact fixed Ultimate 2 damage = 35% of opponent's Max HP.
   * Zero multipliers (level, strength, defense, rarity, crit, evolution).
   */
  public static computeFixedDamage(defenderMaxHp: number, studentId?: string): number {
    if (defenderMaxHp <= 0) return 0;
    const ratio = studentId ? getUltimate2DamageRatio(studentId) : ULTIMATE_2_RULES.damageRatio;
    return defenderMaxHp * ratio;
  }

  public static getDefinition(studentId: string): UltimateDefinition {
    return getUltimate2Definition(studentId);
  }
}
