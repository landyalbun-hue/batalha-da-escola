/**
 * Central Superattack Damage & Autonomous Activation Rules Controller
 * Enforces exact Max-HP percentage damage with ZERO multipliers or double hits.
 */

export interface UltimateConfigResult {
  unlockLevel: number;
  damagePercent: number;
  unlocked: boolean;
}

export interface UltimateDamageAttacker {
  id: string;
  level: number;
}

export interface UltimateDamageTarget {
  hp: number;
  maxHP: number;
}

export interface UltimateBattleDamageState {
  ultimateHitConfirmed: boolean;
  ultimateDamageApplied: boolean;
}

export interface UltimateActivationFighter {
  id: string;
  level: number;
  hp: number;
  isStunned: boolean;
  isAttacking: boolean;
  isDefeated: boolean;
  ultimateUses?: number;
  ultimateCooldown?: number;
  target: { hp: number } | null;
}

export interface UltimateActivationBattleState {
  cinematicActive: boolean;
  elapsedTime: number;
}

export const ultimateRules = {
  firstCheckAfter: 12,
  checkInterval: 3,
  activationChance: 0.08,
  maxUsesPerBattle: 1,
  failedAttemptCooldown: 5,
} as const;

/**
 * Exact unlock level and damage percentage table for all 40 characters:
 * - Pedro L (pedro_azevedo / pedro_l): Lv.70 unlock, 80% Max HP
 * - Morkai (morkai): Lv.5 unlock, 27% Max HP
 * - Malakor (vilao_mahoraga / malakor): Lv.5 unlock, 60% Max HP
 * - Prof. Jack (prof_jack): Lv.5 unlock, 50% Max HP
 * - Luke (luke): Lv.5 unlock, 30% (Lv.5-29), 50% (Lv.30-49), 70% (Lv.50-100)
 * - All other 35 characters: Lv.5 unlock, exact 25% Max HP
 */
export function getUltimateConfig(characterId: string, level: number): UltimateConfigResult {
  let unlockLevel = 5;
  let damagePercent = 25;

  switch (characterId) {
    case 'pedro_azevedo':
    case 'pedro_l':
      unlockLevel = 70;
      damagePercent = 80;
      break;

    case 'morkai':
      damagePercent = 27;
      break;

    case 'vilao_mahoraga':
    case 'malakor':
      damagePercent = 60;
      break;

    case 'prof_jack':
      damagePercent = 50;
      break;

    case 'luke':
      damagePercent = level >= 50 ? 70 : level >= 30 ? 50 : 30;
      break;

    // Os Seis Demônios Primordiais e Nexus — todos desbloqueados no Nível 1 com dano fixo
    case 'gorath':
      unlockLevel = 1;
      damagePercent = 40;
      break;
    case 'ignar':
      unlockLevel = 1;
      damagePercent = 40;
      break;
    case 'zephyros':
      unlockLevel = 1;
      damagePercent = 35;
      break;
    case 'thalass':
      unlockLevel = 1;
      damagePercent = 40;
      break;
    case 'raikron':
      unlockLevel = 1;
      damagePercent = 45;
      break;
    case 'sylvar':
      unlockLevel = 1;
      damagePercent = 40;
      break;
    case 'nexus':
      unlockLevel = 1;
      damagePercent = 75;
      break;

    default:
      unlockLevel = 5;
      damagePercent = 25;
      break;
  }

  return {
    unlockLevel,
    damagePercent,
    unlocked: level >= unlockLevel,
  };
}

/**
 * Applies exact superattack Max-HP percentage damage ONCE on confirmed hit.
 * Never applies strength, level, rarity, crit, armor, or shield multipliers.
 */
export function applyUltimateDamage(
  attacker: UltimateDamageAttacker,
  target: UltimateDamageTarget,
  battle: UltimateBattleDamageState,
): number {
  const config = getUltimateConfig(attacker.id, attacker.level);

  if (!config.unlocked) return 0;
  if (!battle.ultimateHitConfirmed) return 0;
  if (battle.ultimateDamageApplied) return 0;

  const damage = (target.maxHP * config.damagePercent) / 100;
  const previousHP = target.hp;
  target.hp = Math.max(0, target.hp - damage);
  battle.ultimateDamageApplied = true;

  return previousHP - target.hp;
}

/**
 * Autonomous AI activation check executed ONLY on 3-second decision intervals (never per frame).
 */
export function shouldUseUltimate(
  fighter: UltimateActivationFighter,
  battle: UltimateActivationBattleState,
  rng: () => number = Math.random,
): boolean {
  const config = getUltimateConfig(fighter.id, fighter.level);

  if (!config.unlocked) return false;
  if (fighter.hp <= 0) return false;
  if (!fighter.target || fighter.target.hp <= 0) return false;
  if (fighter.isStunned) return false;
  if (fighter.isAttacking) return false;
  if (fighter.isDefeated) return false;
  if (battle.cinematicActive) return false;
  if (battle.elapsedTime < ultimateRules.firstCheckAfter) return false;
  if ((fighter.ultimateUses || 0) >= ultimateRules.maxUsesPerBattle) return false;
  if ((fighter.ultimateCooldown || 0) > 0) return false;

  return rng() < ultimateRules.activationChance;
}

export class UltimateDamageController {
  private state: UltimateBattleDamageState = {
    ultimateHitConfirmed: false,
    ultimateDamageApplied: false,
  };

  public beginConfirmedSequence(): void {
    this.state.ultimateHitConfirmed = true;
    this.state.ultimateDamageApplied = false;
  }

  public applyOnce(attacker: UltimateDamageAttacker, target: UltimateDamageTarget): number {
    return applyUltimateDamage(attacker, target, this.state);
  }

  public isApplied(): boolean {
    return this.state.ultimateDamageApplied;
  }

  public reset(): void {
    this.state.ultimateHitConfirmed = false;
    this.state.ultimateDamageApplied = false;
  }
}
