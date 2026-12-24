import * as THREE from 'three';
import { AIState, PowerDefinition, PowerTechnique, StudentRecord } from '../types/game';
import { ArenaProp, ArenaZone } from './arenaBuilder';
import { getTechniqueUnlockLevel, getUnlockedTechniques } from '../data/powersCatalog';
import {
  getVxMoveElement,
  getVxProgressionBonuses,
  VX_COMBO_CHAINS,
  VxElement,
} from './vxSystem';
import { getMalakorActiveSkills, MalakorRuntimeState } from './malakorSystem';

export interface OpponentMemory {
  observedAttacks: number;
  observedProjectiles: number;
  observedMelee: number;
  estimatedMaxRange: number;
  patternScore: number; // 0..100
  discoveredWeakness: boolean;
  lastEnemyAction: string;
}

export interface FighterRuntimeView {
  side: 1 | 2;
  student: StudentRecord;
  power: PowerDefinition;
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stamina: number;
  maxStamina: number;
  isAttacking: boolean;
  isCharging: boolean;
  isBlocking: boolean;
  isDodging: boolean;
  isStunned: boolean;
  isKnockedDown: boolean;
  isKO: boolean;
  isSurrendered: boolean;
  techniqueCooldowns: Record<string, number>;
  kineticCharge: number;
  adaptationStacks: number;
  incomingThreat: boolean;
  incomingThreatDist: number;
  orbitingMetalCount?: number;
  hasMetalShield?: boolean;
  hasShadowArmor?: boolean;
  activeBeastForm?: string;
  beastTransformDelay?: number;
  hasInfinity?: boolean;
  gateStage?: number;
  malakorState?: MalakorRuntimeState | null;
  muscleStage?: number;
  hasActiveKaiju?: boolean;
  kaijuIsMega?: boolean;
  kaijuMegaUsed?: boolean;
  kaijuExhausted?: boolean;
  mistushiPact?: 'human' | 'demon' | 'angel';
  mistushiCharges?: number;
  mistushiManualPact?: boolean;
  mistushiSwitchCooldown?: number;
  mistushiFuryActive?: boolean;
  mistushiRegenActive?: boolean;
  maikeForm?: 'human' | 'titan';
  maikeIntangible?: boolean;
  maikeTransforming?: boolean;
  maikeHasWeapon?: boolean;
  maikeOpponentInVoid?: boolean;
  maikeHasPrison?: boolean;
  clarkMood?: 'relaxed' | 'serious';
  clarkGlassesState?: 'intact' | 'misaligned' | 'cracked' | 'dropped' | 'destroyed';
  clarkHasLiftableProp?: boolean;
  clarkHoldingProp?: boolean;
  clarkLiftingCapacityKg?: number;
  matchElapsed?: number;
}

export interface AIDecision {
  state: AIState;
  thought: string;
  chosenTechnique?: PowerTechnique;
  moveTarget?: THREE.Vector3;
  usePropId?: string;
  strafeDir: -1 | 1;
}

/**
 * Individual utility-based AI controller for each student.
 * Does NOT cheat by reading full enemy attributes; instead learns patterns progressively during battle.
 */
export class FighterAI {
  public memory: OpponentMemory = {
    observedAttacks: 0,
    observedProjectiles: 0,
    observedMelee: 0,
    estimatedMaxRange: 3.5,
    patternScore: 0,
    discoveredWeakness: false,
    lastEnemyAction: 'Desconhecido',
  };

  public currentState: AIState = 'Observação';
  public currentThought = 'Avaliando postura e terreno...';
  private decisionCooldown = 0.25;
  private strafeDir: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
  private lastUltimateTime = -99;
  private strafeSwitchTimer = 1.6;
  private hesitationTimer = 0;
  private vxLastTechName: string | null = null;
  private vxLastElement: VxElement | null = null;
  private vxComboQueue: string[] = [];
  private nexusLastTechName: string | null = null;
  private nexusLastElement: string | null = null;
  private nexusRecentMoves: string[] = [];

  public reset(): void {
    this.memory = {
      observedAttacks: 0,
      observedProjectiles: 0,
      observedMelee: 0,
      estimatedMaxRange: 3.5,
      patternScore: 0,
      discoveredWeakness: false,
      lastEnemyAction: 'Desconhecido',
    };
    this.currentState = 'Observação';
    this.currentThought = 'Observando o adversário...';
    this.decisionCooldown = 0.2;
    this.hesitationTimer = 0;
    this.vxLastTechName = null;
    this.vxLastElement = null;
    this.vxComboQueue = [];
    this.nexusLastTechName = null;
    this.nexusLastElement = null;
    this.nexusRecentMoves = [];
  }

  /**
   * Called whenever the opponent visibly executes an attack or technique.
   */
  public observeOpponentAction(
    self: StudentRecord,
    selfPower: PowerDefinition,
    actionKind: 'melee' | 'projectile' | 'area' | 'other',
    distanceAtCast: number,
  ): void {
    this.memory.observedAttacks += 1;
    if (actionKind === 'projectile' || actionKind === 'area') {
      this.memory.observedProjectiles += 1;
      this.memory.estimatedMaxRange = Math.max(this.memory.estimatedMaxRange, Math.min(13, distanceAtCast + 1.5));
    } else if (actionKind === 'melee') {
      this.memory.observedMelee += 1;
    }
    this.memory.lastEnemyAction = actionKind;

    // Intelligent / experienced / telepathic / Six Eyes fighters learn enemy patterns much faster
    const telepathyBonus =
      selfPower.id === 'ilimitado_seis_olhos' ? 2.15 : selfPower.id === 'telepatia' ? 1.85 : 1.0;
    const learnGain =
      ((self.attributes.inteligencia + self.attributes.inteligenciaCombate + self.attributes.adaptacao) / 30) *
      telepathyBonus;

    this.memory.patternScore = Math.min(100, this.memory.patternScore + learnGain);
    if (this.memory.patternScore >= 58 && !this.memory.discoveredWeakness) {
      this.memory.discoveredWeakness = true;
    }
  }

  public evaluate(
    dt: number,
    self: FighterRuntimeView,
    enemy: FighterRuntimeView,
    props: ArenaProp[],
    zones: ArenaZone[],
  ): AIDecision {
    this.strafeSwitchTimer -= dt;
    if (this.strafeSwitchTimer <= 0) {
      this.strafeDir = Math.random() > 0.5 ? 1 : -1;
      this.strafeSwitchTimer = 1.2 + Math.random() * 1.8;
    }

    if (self.isKO) {
      this.currentState = 'Nocaute';
      this.currentThought = 'Incapaz de continuar.';
      return { state: 'Nocaute', thought: this.currentThought, strafeDir: this.strafeDir };
    }
    if (self.isSurrendered) {
      this.currentState = 'Rendição';
      this.currentThought = 'Reconheceu a derrota.';
      return { state: 'Rendição', thought: this.currentThought, strafeDir: this.strafeDir };
    }

    this.decisionCooldown -= dt;
    if (this.hesitationTimer > 0) {
      this.hesitationTimer -= dt;
    }

    const attrs = self.student.attributes;
    const traits = self.student.traits;
    const dist = self.position.distanceTo(enemy.position);
    const hpRatio = self.hp / self.maxHp;
    const energyRatio = self.energy / self.maxEnergy;
    const staminaRatio = self.stamina / self.maxStamina;
    const enemyHpRatio = enemy.hp / enemy.maxHp;

    const matchElapsed = self.matchElapsed ?? 0;
    if (matchElapsed < 1.5) {
      this.lastUltimateTime = -99;
    }
    const ultimatesLocked =
      matchElapsed < ULTIMATE_WARMUP_SECONDS ||
      matchElapsed - this.lastUltimateTime < ULTIMATE_COOLDOWN_BETWEEN;

    const unlocked = self.malakorState
      ? getMalakorActiveSkills(self.malakorState)
      : getUnlockedTechniques(self.power, self.student.rank, self.student.level || 1);
    const billTransformLocked =
      self.power.id === 'metamorfose_animal' &&
      ((self.activeBeastForm && self.activeBeastForm !== 'none') || (self.beastTransformDelay ?? 0) > 0);
    const readyTechs = billTransformLocked
      ? []
      : unlocked.filter(
          (t) =>
            (self.techniqueCooldowns[t.name] || 0) <= 0 &&
            self.energy >= t.energyCost * (1 - attrs.controleEnergetico * 0.0025) &&
            (!ultimatesLocked || !isUltimateTechnique(t)),
        );

    // Reactive instant checks for incoming threats (reflexes + learned pattern)
    const patternAnticipation = this.memory.patternScore * 0.0045;
    const dangerAwareness = (attrs.reflexos / 100) * 0.65 + patternAnticipation - traits.arrogance * 0.22;

    if (self.incomingThreat && !self.isAttacking && !self.isStunned && !self.isKnockedDown) {
      // Maike (Lv.10+): Reactive Kamui-style true Intangibility when attacked!
      if (self.power.id === 'dominio_dimensional' && (self.student.level || 1) >= 10 && !self.maikeIntangible && !self.maikeTransforming) {
        const phaseSkillName = self.maikeForm === 'titan' ? 'Intangibilidade Titânica' : 'Intangibilidade Dimensional';
        const phaseTech = readyTechs.find((t) => t.name === phaseSkillName);
        const phaseChance = (self.student.level || 1) >= 80 || self.maikeForm === 'titan' ? 0.88 : (self.student.level || 1) >= 35 ? 0.72 : 0.56;
        if (phaseTech && Math.random() < phaseChance) {
          this.currentState = 'Ataque especial';
          this.currentThought =
            self.maikeForm === 'titan'
              ? 'Nhar\'Zul deslocou seu corpo colossal para o Vazio!'
              : 'E-espera! Ativando Intangibilidade Dimensional!';
          return {
            state: 'Ataque especial',
            thought: this.currentThought,
            chosenTechnique: phaseTech,
            strafeDir: this.strafeDir,
          };
        }
      }

      const dodgeBias = (attrs.agilidade + attrs.velocidade) / 200;
      const guardBias = (attrs.durabilidade + attrs.disciplina) / 200;

      // Arrogant students sometimes ignore danger!
      if (Math.random() < Math.max(0.2, dangerAwareness)) {
        if (staminaRatio > 0.22 && dodgeBias > guardBias && Math.random() < 0.62) {
          this.currentState = 'Esquiva';
          this.currentThought =
            this.memory.patternScore > 45
              ? 'Antecipou o padrão e esquivou!'
              : 'Desviando do ataque inimigo!';
          return { state: 'Esquiva', thought: this.currentThought, strafeDir: this.strafeDir };
        }
        if (attrs.inteligenciaCombate > 66 && dist < 3.4 && staminaRatio > 0.28 && Math.random() < 0.36) {
          this.currentState = 'Contra-ataque';
          this.currentThought = 'Lendo brecha para contra-atacar!';
          return { state: 'Contra-ataque', thought: this.currentThought, strafeDir: this.strafeDir };
        }
        this.currentState = 'Defesa';
        this.currentThought = 'Assumindo guarda defensiva!';
        return { state: 'Defesa', thought: this.currentThought, strafeDir: this.strafeDir };
      }
    }

    // Throttle full utility recalculation so movements feel deliberate and natural
    if (this.decisionCooldown > 0 && this.currentState !== 'Defesa' && this.currentState !== 'Esquiva') {
      return {
        state: this.currentState,
        thought: this.currentThought,
        strafeDir: this.strafeDir,
      };
    }

    this.decisionCooldown = 0.26 + Math.random() * 0.22;

    const maikePressForward =
      self.power.id === 'dominio_dimensional' && (self.matchElapsed ?? 0) >= 15;

    // Maike (Human Form): Shy, nervous hesitation ONLY during the first 15s — after 15s (or under Titan Possession), he goes straight at the opponent!
    if (
      self.power.id === 'dominio_dimensional' &&
      self.maikeForm !== 'titan' &&
      !self.maikeTransforming &&
      !maikePressForward
    ) {
      const shyChance = (self.student.level || 1) < 10 ? 0.34 : (self.student.level || 1) < 50 ? 0.2 : 0.1;
      if (dist < 4.2 && Math.random() < shyChance) {
        this.hesitationTimer = 0.45;
        this.currentState = 'Recuo';
        this.currentThought =
          (self.student.level || 1) < 10
            ? 'D-desculpa! Ainda não tenho poder, preciso recuar...'
            : 'N-nervoso demais! Recuando para respirar...';
        return { state: 'Recuo', thought: this.currentThought, strafeDir: this.strafeDir };
      }
    }

    // Timid / low courage students can briefly hesitate under pressure (disabled for Maike after 15s or in Titan form)
    if (
      attrs.coragem < 48 &&
      hpRatio < 0.55 &&
      dist < 5.0 &&
      Math.random() < 0.24 &&
      self.maikeForm !== 'titan' &&
      !maikePressForward
    ) {
      this.hesitationTimer = 0.45;
      this.currentState = 'Recuo';
      this.currentThought = 'Hesitou diante da pressão e recuou.';
      return { state: 'Recuo', thought: this.currentThought, strafeDir: this.strafeDir };
    }

    // Utility score dictionary across all active tactical states
    const scores: Partial<Record<AIState, number>> = {};

    // 1. Surrender (Rendição) — low HP + low determination/courage + severe disadvantage
    if (hpRatio < 0.14 && enemyHpRatio > 0.42 && attrs.determinacao < 78 && attrs.coragem < 65) {
      scores['Rendição'] = (1 - hpRatio) * 80 + traits.caution * 38 - attrs.determinacao * 0.75;
    }

    // 2. Flee (Fuga) — critically hurt & cautious
    scores['Fuga'] =
      hpRatio < 0.25 && traits.caution > 0.55
        ? 62 + traits.caution * 35 - attrs.coragem * 0.45
        : 5;

    // 3. Energy Recovery (Recuperação de energia) — disciplined students manage reserves!
    const lowEnergyNeed = energyRatio < 0.26 ? 78 : energyRatio < 0.45 ? 36 : 4;
    scores['Recuperação de energia'] =
      lowEnergyNeed + (attrs.disciplina / 100) * 28 + (attrs.autocontrole / 100) * 18 - (dist < 3.6 ? 35 : 0);

    // 4. Seek Cover (Busca de cobertura) — when enemy uses projectiles or student needs breath
    const nearestCover = findNearestCoverProp(self.position, enemy.position, props);
    const projectilePressure = this.memory.observedProjectiles >= 2 ? 26 : 0;
    scores['Busca de cobertura'] = nearestCover
      ? projectilePressure +
        (hpRatio < 0.45 ? 25 : 0) +
        (energyRatio < 0.35 ? 22 : 0) +
        traits.caution * 24 -
        traits.recklessness * 25
      : 0;

    // 5. Observation (Observação) — early match analysis for intelligent/patient students
    const earlyMatch = this.memory.observedAttacks < 2;
    scores['Observação'] =
      (earlyMatch ? 54 : 16) +
      traits.patience * 26 +
      (attrs.inteligencia / 100) * 22 -
      (attrs.agressividade / 100) * 32;

    // 6. Basic Melee Attack (Ataque básico)
    const inMeleeRange = dist <= 2.65;
    scores['Ataque básico'] = inMeleeRange
      ? 68 +
        (attrs.forcaFisica / 100) * 26 +
        (attrs.agressividade / 100) * 24 +
        (enemy.isStunned ? 30 : 0)
      : 0;

    // 7. Special Power Attack / Technique Preparation (Ataque especial / Preparação de técnica)
    let bestTech: PowerTechnique | undefined;
    let bestTechScore = 0;
    const maxUnlockedLevel = unlocked.reduce((acc, t) => Math.max(acc, getTechniqueUnlockLevel(t)), 1);

    for (const tech of readyTechs) {
      let tScore = 52 + (attrs.dominioPoder / 100) * 26 + (attrs.criatividade / 100) * 14;
      const unlockLv = getTechniqueUnlockLevel(tech);

      // Strongly prioritize newly unlocked higher-tier techniques once unlocked!
      if (maxUnlockedLevel > 1) {
        if (unlockLv > 1) {
          tScore += Math.min(54, 24 + unlockLv * 3.2) + (unlockLv === maxUnlockedLevel ? 20 : 0);
        } else {
          tScore -= 16;
        }
      }

      if (tech.kind === 'heal') {
        tScore = hpRatio < 0.65 ? 92 + (1 - hpRatio) * 45 : 8;
      } else if (tech.kind === 'shield') {
        tScore = dist < 5.5 && (hpRatio < 0.72 || enemy.isAttacking) ? 74 : 20;
      } else if (tech.kind === 'buff') {
        tScore = dist > 3.2 && dist < 10 ? 64 : 38;
      } else if (tech.kind === 'clone') {
        tScore = 68 + (attrs.criatividade / 100) * 22;
      } else {
        // Offensive technique: check distance
        if (dist <= tech.range + 0.8) {
          tScore += 28;
          if (tech.kind === 'projectile' && dist > 3.8) tScore += 18;
          if (tech.kind === 'melee' && dist < 3.6) tScore += 20;
          if (tech.kind === 'dash' && dist > 3.5 && dist < tech.range + 1.2) tScore += 22;
        } else {
          tScore -= 42;
        }
      }

      // Pedro L — Level-Aware Strategic Magnetismo AI (Lv.1–14 / 15–39 / 40–49 / 50–84 / 85–99 / 100)
      if (self.power.id === 'magnetismo') {
        const orbitCount = self.orbitingMetalCount ?? 0;
        const shielded = !!self.hasMetalShield;
        const lv = self.student.level || 1;
        const lowHpClutch = lv >= 60 && hpRatio <= 0.3;

        if (tech.name === 'Ponta Incandescente Suprema') {
          // Strict rule: only available at Lv.60+ with HP <= 30%, top clutch finisher priority!
          tScore += lowHpClutch && energyRatio >= 0.32 ? 120 : -999;
        } else if (tech.name === 'Terremoto & Esfera de Ferro') {
          tScore += lv >= 80 && energyRatio >= 0.52 && dist >= 2.6 ? 68 : -24;
        } else if (tech.name === 'Escudo Magnético' || tech.name === 'Escudo de Metal') {
          tScore += !shielded && (energyRatio < 0.72 || enemy.isAttacking || dist < 6.2) ? 46 : -30;
        } else if (tech.name === 'Armadura Magnética') {
          tScore += lv >= 40 && energyRatio >= 0.45 && (hpRatio < 0.85 || dist < 6.5) ? 52 : -18;
        } else if (tech.name === 'Soberania Magnética Planetária') {
          tScore += lv >= 100 && energyRatio >= 0.76 && (hpRatio < 0.75 || enemy.hp / enemy.maxHp > 0.38) ? 74 : -35;
        } else if (tech.name === 'Domínio Magnético Urbano') {
          tScore += lv >= 85 && energyRatio >= 0.58 && dist >= 3.2 ? 60 : -22;
        } else if (tech.name === 'Ponta de Ferro Líquido' || tech.name === 'Lança de Ferro Condensado') {
          tScore += lowHpClutch
            ? 92
            : (shielded ? 52 : 38) + (dist >= 2.8 && energyRatio >= 0.25 ? 14 : -12);
        } else if (tech.name === 'Atração Magnética') {
          tScore += orbitCount < 3 ? 34 : -36;
        } else if (tech.name === 'Repulsão Magnética') {
          tScore += orbitCount > 0 ? 46 : -14;
        } else if (tech.name === 'Jab Magnético') {
          tScore += dist <= 3.1 ? 30 : -35;
        } else if (tech.name === 'Impacto Eletromagnético') {
          tScore += dist <= 4.6 ? 30 : -18;
        } else if (tech.name === 'Projétil Metálico') {
          tScore += dist >= 3.4 ? 26 : -8;
        }
      }

      // Os Seis Demônios Primordiais & Nexus — Dedicated Tactical AI Profiles
      const sid = self.student.id;
      if (sid === 'gorath') {
        // Silent, territorial, defensive colossus: armor up -> immobilize -> earthquake/granite crush
        if (tech.name === 'Armadura mineral') tScore += hpRatio < 0.85 || enemy.isAttacking ? 54 : 18;
        else if (tech.name === 'Prisão rochosa') tScore += dist > 3.6 && dist < 11 ? 48 : 12;
        else if (tech.name === 'Terremoto localizado') tScore += dist <= 8.2 ? 56 : -22;
        else if (tech.name === 'Punho de granito') tScore += dist <= 3.6 ? 52 : -30;
        else if (tech.name === 'Espinhos subterrâneos') tScore += dist > 3.2 && dist < 11.5 ? 44 : 10;
        else if (tech.name === 'Projéteis de obsidiana') tScore += dist >= 5.5 ? 42 : 4;
      } else if (sid === 'ignar') {
        // Arrogant, relentless volcanic pressure: rush with magma -> volcanic burst -> flames
        if (tech.name === 'Investida de magma') tScore += dist > 3.5 && dist < 10 ? 58 : 14;
        else if (tech.name === 'Explosão vulcânica') tScore += dist <= 7.8 ? 62 : -18;
        else if (tech.name === 'Punho incandescente') tScore += dist <= 3.5 ? 50 : -24;
        else if (tech.name === 'Rajada de chamas' || tech.name === 'Lâminas flamejantes') tScore += dist >= 4.0 ? 48 : 14;
        else if (tech.name === 'Muralha infernal') tScore += enemy.isAttacking || dist < 6.5 ? 44 : 18;
      } else if (sid === 'zephyros') {
        // Supersonic, evasive, provoking ranged skirmisher: space out, slice from afar, tornado traps
        if (tech.name === 'Barreira atmosférica') tScore += self.incomingThreat || dist < 4.4 ? 60 : 12;
        else if (tech.name === 'Corte de vácuo' || tech.name === 'Lâmina de vento') tScore += dist >= 4.2 ? 56 : 12;
        else if (tech.name === 'Tornado localizado') tScore += dist > 3.5 && dist < 11.8 ? 52 : 10;
        else if (tech.name === 'Investida supersônica') tScore += dist > 4.5 && enemyHpRatio < 0.65 ? 50 : 20;
        else if (tech.name === 'Rajada de pressão') tScore += dist < 6.0 ? 48 : 14;
      } else if (sid === 'thalass') {
        // Patient, cold strategist: fluid counter -> bind -> crushing abyssal cannon
        if (tech.name === 'Corpo fluido') tScore += self.incomingThreat || enemy.isAttacking ? 64 : 10;
        else if (tech.name === 'Prisão líquida') tScore += dist > 3.2 && dist < 11 ? 54 : 14;
        else if (tech.name === 'Canhão abissal') tScore += enemy.isStunned || dist >= 5.2 ? 58 : 18;
        else if (tech.name === 'Onda esmagadora') tScore += dist <= 9.5 ? 50 : 8;
        else if (tech.name === 'Chicote aquático') tScore += dist <= 7.2 ? 46 : -14;
        else if (tech.name === 'Lâmina de água pressurizada') tScore += dist >= 4.0 ? 46 : 16;
      } else if (sid === 'raikron') {
        // Impatient, ultra-fast combo rusher: charge field -> lightning dash -> plasma burst
        if (tech.name === 'Investida relâmpago') tScore += dist > 3.0 && dist < 11.8 ? 64 : 18;
        else if (tech.name === 'Explosão de plasma') tScore += dist <= 8.5 ? 60 : -15;
        else if (tech.name === 'Descarga em cadeia' || tech.name === 'Lança de eletricidade') tScore += dist >= 4.0 ? 52 : 16;
        else if (tech.name === 'Punho elétrico') tScore += dist <= 3.6 ? 54 : -24;
        else if (tech.name === 'Campo eletrostático') tScore += energyRatio > 0.45 ? 46 : 12;
      } else if (sid === 'sylvar') {
        // Calm, hyper-intelligent terrain controller: regen when hurt, root traps & explosive seeds
        if (tech.name === 'Regeneração vegetal') tScore += hpRatio < 0.72 ? 86 : -20;
        else if (tech.name === 'Prisão de cipós') tScore += dist > 3.0 && dist < 11.5 ? 58 : 14;
        else if (tech.name === 'Espinhos subterrâneos') tScore += dist > 2.8 && dist < 11.8 ? 52 : 12;
        else if (tech.name === 'Sementes explosivas') tScore += dist >= 4.8 ? 54 : 16;
        else if (tech.name === 'Chicote de raízes') tScore += dist <= 8.0 ? 48 : -16;
        else if (tech.name === 'Punho de madeira') tScore += dist <= 3.8 ? 52 : -22;
      } else if (sid === 'nexus') {
        // Sovereign Boss AI: intelligent 6-element combos, conductivity/root traps, anti-spam & Resonance chaining
        const enemyClose = dist <= 4.4;
        const enemyMid = dist > 4.4 && dist <= 11.0;
        const enemyFar = dist > 11.0;
        const nexusMoveElem =
          tech.name === 'Punho Tectônico' || tech.name === 'Erupção de Obsidiana' || tech.name === 'Fortaleza Continental'
            ? 'earth'
            : tech.name === 'Lança do Núcleo Solar' || tech.name === 'Erupção Infernal' || tech.name === 'Garras da Combustão'
              ? 'fire'
              : tech.name === 'Guilhotina Atmosférica' || tech.name === 'Investida Supersônica' || tech.name === 'Vórtice Esmagador'
                ? 'air'
                : tech.name === 'Canhão Abissal' || tech.name === 'Serpente das Profundezas' || tech.name === 'Prisão Oceânica'
                  ? 'water'
                  : tech.name === 'Punho do Trovão' || tech.name === 'Lança Celestial' || tech.name === 'Dragão Elétrico Primordial'
                    ? 'lightning'
                    : 'plant';

        // Anti-spam variety + Ressonância Elemental incentive (strongly favors switching elements!)
        if (this.nexusLastTechName === tech.name) tScore -= 65;
        else if (this.nexusRecentMoves.includes(tech.name)) tScore -= 28;
        if (this.nexusLastElement && this.nexusLastElement !== nexusMoveElem) tScore += 22;

        // Defense against aggressive melee / incoming threats
        if (tech.name === 'Fortaleza Continental') {
          tScore += self.incomingThreat || (enemyClose && enemy.isAttacking) || hpRatio < 0.48 ? 82 : -18;
        }
        // Combo Finisher #1: Root Trap or Ocean Prison -> Lightning Conductivity Punish!
        else if (tech.name === 'Dragão Elétrico Primordial' || tech.name === 'Lança Celestial') {
          const setupActive = enemy.isStunned || this.nexusLastElement === 'water' || this.nexusLastElement === 'plant';
          tScore += setupActive ? 92 : enemyFar || enemyMid ? 64 : 18;
        }
        // Combo Setup: Raízes da Ruína & Prisão Oceânica immobilize target at mid-range
        else if (tech.name === 'Raízes da Ruína' || tech.name === 'Prisão Oceânica') {
          tScore += !enemy.isStunned && (enemyMid || enemyClose) ? 78 : 14;
        }
        // Wind high-speed gap-closer when enemy backs off
        else if (tech.name === 'Investida Supersônica') {
          tScore += enemyFar || (enemyMid && enemyHpRatio < 0.55) ? 76 : 16;
        }
        // Close-range brutal finishers (Terra / Fogo / Raio)
        else if (tech.name === 'Punho Tectônico' || tech.name === 'Garras da Combustão' || tech.name === 'Punho do Trovão') {
          tScore += enemyClose ? 80 : -26;
        }
        // Earth + Fire magma synergy (Erupção de Obsidiana <-> Erupção Infernal)
        else if (tech.name === 'Erupção Infernal' || tech.name === 'Erupção de Obsidiana') {
          const magmaSynergy =
            (tech.name === 'Erupção Infernal' && this.nexusLastElement === 'earth') ||
            (tech.name === 'Erupção de Obsidiana' && this.nexusLastElement === 'fire');
          tScore += (enemyMid || enemyClose ? 66 : 22) + (magmaSynergy ? 26 : 0);
        }
        // Ranged pressure & true 3D summons (Serpente das Profundezas, Lança do Núcleo Solar, Canhão Abissal, Guilhotina Atmosférica)
        else if (
          tech.name === 'Serpente das Profundezas' ||
          tech.name === 'Lança do Núcleo Solar' ||
          tech.name === 'Canhão Abissal' ||
          tech.name === 'Guilhotina Atmosférica'
        ) {
          tScore += enemyFar || enemyMid ? 68 : 20;
        }
        // Area control (Vórtice Esmagador, Floresta de Espinhos, Flor da Destruição)
        else if (
          tech.name === 'Vórtice Esmagador' ||
          tech.name === 'Floresta de Espinhos' ||
          tech.name === 'Flor da Destruição'
        ) {
          tScore += enemyMid || enemyClose ? 68 : 24;
        }
      }

      // Luke (Não Listado) — Spatial & Wish Manipulation tactical synergy
      if (self.power.id === 'manipulacao_espacial_desejos') {
        if (tech.name === 'Intangibilidade') {
          tScore += enemy.isAttacking || self.incomingThreat || dist < 4.0 ? 48 : 10;
        } else if (tech.name === 'Explosão Nuclear') {
          tScore += dist >= 4.2 && energyRatio >= 0.42 ? 44 : 12;
        } else if (tech.name === 'Banimento') {
          tScore += dist <= 11.0 ? 34 : 8;
        } else if (tech.name === 'Distorção do Espaço') {
          tScore += dist <= 11.5 ? 32 : 8;
        } else if (tech.name === 'Distribuição Cerebral') {
          tScore += !enemy.isStunned && dist <= 10.5 ? 36 : 10;
        }
      }

      // William Duarte — Armadura de Sombras tactical synergy
      if (self.power.id === 'manipulacao_sombras' && tech.name === 'Armadura de Sombras') {
        tScore += !self.hasShadowArmor ? 56 : -52;
      }

      // Bill — Metamorfose Animal conservative, high-commitment tactical synergy
      if (self.power.id === 'metamorfose_animal') {
        // Fight in human form first and transform strategically only when energy and timing fit
        tScore -= 18;
        if (tech.name === 'Forma: Panda') {
          tScore += hpRatio < 0.62 ? 28 : 4;
        } else if (tech.name === 'Forma: Rinoceronte') {
          tScore += dist >= 4.4 && energyRatio >= 0.68 ? 24 : 2;
        } else if (tech.name === 'Forma: Gorila') {
          tScore += dist <= 5.2 && energyRatio >= 0.56 ? 24 : 4;
        } else if (tech.name === 'Forma: T-Rex') {
          tScore += energyRatio >= 0.78 || hpRatio < 0.48 ? 34 : -8;
        }
      }

      // VX (Jonathan) — Intelligent 4-Element Strategic AI & 4 Official Combo Chains
      if (self.power.id === 'controle_quatro_elementos') {
        const vxBonus = getVxProgressionBonuses(self.student.level || 1);
        const elem = getVxMoveElement(tech.name);
        const enemySpeed = enemy.student.attributes.velocidade + enemy.student.attributes.agilidade;
        const fastEnemy = enemySpeed >= 155;
        const effectiveRange = tech.range + vxBonus.rangeBonus;

        // Avoid repeating the same attack or spamming a single element
        if (this.vxLastTechName === tech.name) tScore -= 48;
        if (this.vxLastElement === elem) tScore -= 16;

        // Continue active combo chain if next step is ready and in range!
        if (this.vxComboQueue.length > 0 && this.vxComboQueue[0] === tech.name && dist <= effectiveRange + 1.2) {
          tScore += 76;
        }

        // Tactical element selection based on distance, enemy speed, HP & counter windows
        if (elem === 'fogo') {
          if (tech.name === 'Punho Incandescente') {
            tScore += dist <= 4.4 ? (enemy.isAttacking || enemy.isStunned ? 44 : 28) : -32;
          } else if (tech.name === 'Inferno Circular') {
            tScore += dist <= 5.2 ? 32 : -28;
          } else if (tech.name === 'Dragão Carmesim') {
            tScore += dist >= 5.0 && dist <= effectiveRange ? 36 : 4;
          }
        } else if (elem === 'agua') {
          if (tech.name === 'Prisão Oceânica') {
            tScore += !enemy.isStunned && dist <= effectiveRange ? (fastEnemy ? 48 : 30) : -24;
          } else if (tech.name === 'Lâmina Aquática') {
            tScore += dist >= 3.5 && dist <= effectiveRange ? (fastEnemy ? 34 : 24) : 4;
          } else if (tech.name === 'Tsunami Imperial') {
            tScore += dist >= 4.2 && dist <= effectiveRange ? 38 : -10;
          }
        } else if (elem === 'terra') {
          if (tech.name === 'Fortaleza Sísmica') {
            tScore +=
              enemy.isAttacking || self.incomingThreat || (hpRatio < 0.6 && dist < 6.5) ? 56 : -14;
          } else if (tech.name === 'Punho Titânico') {
            tScore += dist <= 4.4 ? 34 : -30;
          } else if (tech.name === 'Espinhos Tectônicos') {
            tScore += dist >= 3.8 && dist <= effectiveRange ? (enemy.isStunned ? 46 : 30) : -10;
          }
        } else if (elem === 'ar') {
          if (tech.name === 'Passo do Vendaval') {
            tScore +=
              self.incomingThreat || (dist >= 4.2 && dist <= 9.2) ? 42 : 12;
          } else if (tech.name === 'Corte Celestial') {
            tScore += dist >= 4.8 && dist <= effectiveRange ? 34 : 6;
          } else if (tech.name === 'Tornado Imperial') {
            tScore += dist >= 3.2 && dist <= effectiveRange ? 36 : -8;
          }
        }
      }

      // Prof. Jack — Ilimitado e Seis Olhos tactical synergy
      if (self.power.id === 'ilimitado_seis_olhos') {
        if (tech.name === 'Mugen: Infinito') {
          tScore += !self.hasInfinity ? (enemy.isAttacking || self.incomingThreat ? 74 : 56) : -60;
        } else if (tech.name === 'Vazio Roxo') {
          tScore += dist >= 3.2 ? 46 : 24;
        } else if (tech.name === 'Vazio Ilimitado') {
          tScore += !enemy.isStunned ? 48 : 14;
        } else if (tech.name === 'Lapso: Azul' || tech.name === 'Reversão: Vermelho') {
          tScore += 30;
        }
      }

      // Lee — Oito Portões Internos progressive gate opening during battle (each new gate restores 100% HP!)
      if (self.power.id === 'oito_portoes') {
        const gStage = self.gateStage ?? 0;
        if (tech.name === 'Abrir Portão Interno') {
          if (gStage >= 8) {
            tScore -= 120;
          } else {
            // Prioritizes opening the next gate when hurt to restore 100% HP, and escalates steadily!
            tScore += 42 + (hpRatio < 0.55 ? 36 : hpRatio < 0.78 ? 16 : 0) + (gStage < 2 ? 12 : 0);
          }
        } else if (tech.name === 'Gai Noturno') {
          tScore += gStage >= 6 || hpRatio < 0.35 ? 54 : 16;
        } else if (tech.name === 'Tigre Diurno') {
          tScore += dist >= 3.2 ? 40 : 22;
        } else if (tech.name === 'Lótus Primária') {
          tScore += dist <= 6.2 ? 32 : 8;
        }
      }

      // Malakor — Adaptação Evolutiva tactical synergy (6 Human Skills -> 6 Transformed Skills)
      if (self.power.id === 'mahoraga_adaptacao' && self.malakorState) {
        const m = self.malakorState;
        const isTransformed = m.form === 'TRANSFORMADO';
        const adaptAggression = (m.generalAdaptation / 100) * 18;
        const repeatDetected = m.consecutiveSameTypeHits >= 2;

        if (!isTransformed) {
          // 6 Human Skills
          if (tech.name === 'Contra-Ataque Adaptativo') {
            tScore += (enemy.isAttacking || repeatDetected || self.incomingThreat) && dist <= 4.6 ? 68 : 12;
          } else if (tech.name === 'Absorção e Conversão') {
            tScore += (self.incomingThreat || enemy.isAttacking || energyRatio < 0.45) && m.absorptionWindowTimer <= 0 ? 60 : -18;
          } else if (tech.name === 'Domínio Adaptativo') {
            tScore += m.domainTimer <= 0 && dist <= 6.2 ? 56 : -36;
          } else if (tech.name === 'Evolução Corporal') {
            tScore += m.bodyEvolutionTimer <= 0 ? 52 : -42;
          } else if (tech.name === 'Lâminas de Energia') {
            tScore += dist >= 3.4 ? 42 + adaptAggression : 10;
          } else if (tech.name === 'Punho Evolutivo') {
            tScore += dist <= 3.6 ? 46 + adaptAggression : -20;
          }
        } else {
          // 6 Transformed Skills (Reafirmação Suprema)
          if (tech.name === 'Regeneração Extrema') {
            tScore += hpRatio < 0.36 ? 84 : -65;
          } else if (tech.name === 'Absorção Suprema') {
            tScore += (self.incomingThreat || enemy.isAttacking || energyRatio < 0.45) && m.absorptionWindowTimer <= 0 ? 62 : -18;
          } else if (tech.name === 'Predador Adaptativo') {
            tScore += repeatDetected || (dist >= 2.8 && dist <= 6.2) ? 58 + adaptAggression : 22;
          } else if (tech.name === 'Execução Óssea') {
            tScore += dist <= 5.6 ? 60 + adaptAggression : 16;
          } else if (tech.name === 'Massacre dos Quatro Punhos') {
            tScore += dist <= 4.6 ? 62 + adaptAggression : -16;
          } else if (tech.name === 'Cataclismo Carmesim') {
            tScore += dist <= 7.2 && energyRatio >= 0.35 ? 64 + adaptAggression : 14;
          }
        }
      }

      // Brutus — Hipertrofia Colossal progressive muscle growth
      if (self.power.id === 'hipertrofia_colossal') {
        const mStage = self.muscleStage ?? 0;
        if (tech.name === 'Expansão Muscular') {
          tScore += mStage < 4 ? 54 - mStage * 5 : -110;
        } else if (tech.name === 'Esmagamento Titânico' || tech.name === 'Impacto Colossal') {
          tScore += 18 + mStage * 9;
        } else if (tech.name === 'Muralha de Músculos') {
          tScore += enemy.isAttacking || hpRatio < 0.65 ? 36 : 10;
        }
      }

      // Alice Moura — Ilusionismo Expandido (cards, mirrors, mirage troupe, puppet theater, kaleidoscope)
      if (self.power.id === 'ilusionismo') {
        if (tech.name === 'Troupe de Miragens' || tech.name === 'Imagem Falsa') {
          tScore += 34;
        } else if (tech.name === 'Cartas Prismáticas') {
          tScore += dist >= 3.0 ? 32 : 16;
        } else if (tech.name === 'Espelho Fantasma') {
          tScore += enemy.isAttacking || hpRatio < 0.68 ? 42 : 14;
        } else if (tech.name === 'Teatro de Marionetes' || tech.name === 'Caleidoscópio Mental') {
          tScore += 36;
        }
      }

      // Lucio Jonatham — Frenesi das Presas manic ultra-fast rushdown & razor bites
      if (self.power.id === 'frenesi_presas') {
        if (tech.name === 'Frenesi Sanguíneo') {
          tScore += hpRatio < 0.85 ? 46 : 32;
        } else if (tech.name === 'Mordida Serra-Aço') {
          tScore += dist <= 4.8 ? 44 : 18;
        } else if (tech.name === 'Rajada Maníaca') {
          tScore += dist <= 4.2 ? 38 : 12;
        } else if (tech.name === 'Zigue-Zague Alucinado') {
          tScore += dist >= 2.8 ? 40 : 20;
        } else if (tech.name === 'Tempestade de Presas') {
          tScore += dist <= 5.8 ? 48 : 16;
        }
      }

      // Morkai — Invocação de Kaiju (6 formas evolutivas + Mega Evolução Nv.80 1x por combate)
      if (self.power.id === 'vinculo_kaiju') {
        const hasKaiju = Boolean(self.hasActiveKaiju);
        const isMega = Boolean(self.kaijuIsMega);
        const megaUsed = Boolean(self.kaijuMegaUsed);
        const isMegaOnlySkill =
          tech.name === 'Punho do Trovão' ||
          tech.name === 'Sobrecarga' ||
          tech.name === 'Rugido Elétrico' ||
          tech.name === 'Domínio da Tempestade' ||
          tech.name === 'Apocalipse Voltaico';

        if (isMegaOnlySkill) {
          // Mega abilities are ONLY usable while Mega Evolution is active!
          if (!isMega) {
            tScore = -999;
          } else {
            tScore += 58 + (tech.name === 'Apocalipse Voltaico' ? 16 : 0);
          }
        } else if (tech.name === 'Ativar Mega Evolução') {
          if (megaUsed || isMega || (self.student.level || 1) < 80) {
            tScore = -999;
          } else {
            // High priority to trigger dramatic mid-battle Mega Evolution once per fight!
            tScore += (hpRatio < 0.88 || enemyHpRatio < 0.85 || dist < 9.5 ? 105 : 74);
          }
        } else if (tech.name === 'Invocar Kaiju') {
          tScore += !hasKaiju ? 94 : -130;
        } else if (self.kaijuExhausted) {
          tScore -= 24;
        } else if (hasKaiju) {
          // Prioritize the signature abilities of the Kaiju's current evolutionary tier
          if (tech.name === 'Absorção de Eletricidade') {
            tScore += hpRatio < 0.72 || energyRatio < 0.55 ? 48 : 8;
          } else if (tech.name === 'Barreira Elétrica') {
            tScore += enemy.isAttacking || hpRatio < 0.72 ? 44 : 14;
          } else if (tech.name === 'Sopro Elétrico' || tech.name === 'Tempestade de Raios' || tech.name === 'Campo Elétrico') {
            tScore += 46;
          } else if (tech.name === 'Explosão Elétrica' || tech.name === 'Impacto Sísmico Eletrificado' || tech.name === 'Golpe do Trovão') {
            tScore += 42;
          } else if (tech.name === 'Punho Elétrico' || tech.name === 'Descarga Paralisante') {
            tScore += 36;
          } else {
            tScore += 28;
          }
        }
      }

      // Mistushi — Vínculo Pactual (Transformação Espiritual Adaptativa, 4 cargas/dia)
      if (self.power.id === 'vinculo_pactual') {
        const pact = self.mistushiPact ?? 'human';
        const charges = self.mistushiCharges ?? 0;
        const manualMode = Boolean(self.mistushiManualPact);
        const switchCd = self.mistushiSwitchCooldown ?? 0;

        const isDemonSkill =
          tech.name === 'Punho Infernal' ||
          tech.name === 'Garras do Abismo' ||
          tech.name === 'Investida Demoníaca' ||
          tech.name === 'Fúria Pactual';
        const isAngelSkill =
          tech.name === 'Regeneração Divina' ||
          tech.name === 'Proteção Celestial' ||
          tech.name === 'Asas Sagradas' ||
          tech.name === 'Pulso Divino';

        if (isDemonSkill) {
          if (pact !== 'demon') {
            tScore = -999;
          } else if (tech.name === 'Fúria Pactual') {
            tScore += !self.mistushiFuryActive && (enemyHpRatio < 0.72 || dist < 6.0) ? 54 : -60;
          } else if (tech.name === 'Investida Demoníaca') {
            tScore += dist >= 3.2 && dist <= 9.2 ? 52 : 16;
          } else if (tech.name === 'Garras do Abismo') {
            tScore += dist <= 5.4 ? 56 : 12;
          } else if (tech.name === 'Punho Infernal') {
            tScore += dist <= 5.0 ? 54 + (enemyHpRatio < 0.4 ? 18 : 0) : 12;
          }
        } else if (isAngelSkill) {
          if (pact !== 'angel') {
            tScore = -999;
          } else if (tech.name === 'Regeneração Divina') {
            tScore += !self.mistushiRegenActive && hpRatio < 0.74 ? 68 + (1 - hpRatio) * 45 : -55;
          } else if (tech.name === 'Proteção Celestial') {
            tScore += enemy.isAttacking || hpRatio < 0.65 || dist < 4.8 ? 56 : 14;
          } else if (tech.name === 'Pulso Divino') {
            tScore += dist <= 6.2 ? 54 + (hpRatio < 0.5 ? 16 : 0) : 10;
          } else if (tech.name === 'Asas Sagradas') {
            tScore += dist >= 2.8 ? 44 : 26;
          }
        } else if (tech.name === 'Pacto Angelical') {
          if (manualMode || charges <= 0 || switchCd > 0 || pact === 'angel') {
            tScore = -999;
          } else {
            // Conserve charges! Switch to Angel when low HP or under heavy pressure (unless enemy is about to fall)
            const needSurvival = hpRatio < 0.44 && enemyHpRatio > 0.2;
            const desperate = hpRatio < 0.3;
            const chargePenalty = charges === 1 ? (desperate ? 0 : -45) : 0;
            tScore = needSurvival
              ? 88 + (1 - hpRatio) * 42 + chargePenalty
              : pact === 'human' && hpRatio < 0.6
                ? 76
                : -85;
          }
        } else if (tech.name === 'Pacto Demoníaco') {
          if (manualMode || charges <= 0 || switchCd > 0 || pact === 'demon') {
            tScore = -999;
          } else {
            // Switch to Demon when enemy is finishable OR when recovered & ready to press offense
            const finishOpportunity = enemyHpRatio < 0.36 && hpRatio > 0.28;
            const pressOffense = hpRatio > 0.72 && dist < 5.6 && charges >= 2;
            const chargePenalty = charges === 1 ? (finishOpportunity ? 0 : -48) : 0;
            tScore = finishOpportunity
              ? 94 + (1 - enemyHpRatio) * 35 + chargePenalty
              : pressOffense
                ? 78
                : pact === 'human'
                  ? 74
                  : -85;
          }
        }
      }

      // Maike — Domínio Dimensional (Strict Lv.10-100 progression + 5m Nhar'Zul Titan Exclusive Skills!)
      if (self.power.id === 'dominio_dimensional') {
        const isTitan = self.maikeForm === 'titan';
        const isTitanOnly =
          tech.name === 'Punho do Vazio' ||
          tech.name === 'Esmagamento Dimensional' ||
          tech.name === 'Garras da Ruptura' ||
          tech.name === 'Agarrão Dimensional' ||
          tech.name === 'Arsenal Colossal' ||
          tech.name === 'Prisão do Abismo' ||
          tech.name === 'Intangibilidade Titânica' ||
          tech.name === 'Rugido do Vazio' ||
          tech.name === 'Colapso Dimensional';

        if (self.maikeTransforming) {
          tScore = -999;
        } else if (isTitanOnly) {
          if (!isTitan) {
            tScore = -999;
          } else if (tech.name === 'Intangibilidade Titânica') {
            tScore += enemy.isAttacking || self.incomingThreat ? 78 : -40;
          } else if (tech.name === 'Colapso Dimensional') {
            tScore += dist <= 12.5 && energyRatio >= 0.42 ? 84 : 18;
          } else if (tech.name === 'Prisão do Abismo') {
            tScore += !self.maikeHasPrison ? 64 : -50;
          } else {
            tScore += dist <= tech.range + 1.2 ? 72 : 24;
          }
        } else if (tech.name === "Possessão Suprema: Nhar'Zul") {
          if (isTitan || (self.student.level || 1) < 100) {
            tScore = -999;
          } else {
            // At Lv.100, unleash Nhar'Zul dramatically in combat!
            tScore += hpRatio < 0.9 || enemyHpRatio < 0.88 ? 130 : 92;
          }
        } else if (isTitan) {
          // Once transformed into Nhar'Zul, prioritize exclusive Titan abilities
          tScore = -999;
        } else {
          // Human Maike Dimensional Skills (Lv.10..99)
          if (tech.name === 'Intangibilidade Dimensional') {
            tScore += !self.maikeIntangible && (enemy.isAttacking || dist < 4.0) ? 74 : -35;
          } else if (tech.name === 'Arsenal Dimensional') {
            tScore += !self.maikeHasWeapon ? 66 : 16;
          } else if (tech.name === 'Absorção Dimensional') {
            tScore += !self.maikeOpponentInVoid && dist <= 4.4 ? 64 : -30;
          } else if (tech.name === 'Prisão Dimensional') {
            tScore += !self.maikeHasPrison ? 62 : -45;
          } else if (tech.name === 'Portais Espaciais') {
            tScore += dist >= 3.2 ? 60 : 28;
          } else if (tech.name === 'Ruptura do Domínio') {
            tScore += 66;
          }
        }
      }

      // Clark Kenny — Superforça (Pure Physical Combat + Environmental Arsenal + Relaxed vs Serious AI)
      if (self.power.id === 'superforca') {
        const isSerious = self.clarkMood === 'serious';
        const enemyIntangible = Boolean(enemy.maikeIntangible);
        if (enemyIntangible) {
          // Smart adaptation: don't waste colossal physical cooldowns on an intangible foe!
          tScore -= 55;
        } else if (tech.name === 'Impacto Absoluto') {
          tScore += isSerious ? 86 : 48;
          if (dist <= 9.5) tScore += 18;
        } else if (tech.name === 'Arsenal do Ambiente') {
          if (self.clarkHoldingProp) {
            tScore += 92; // Immediately hurl held object!
          } else if (self.clarkHasLiftableProp) {
            tScore += (dist >= 3.6 ? 68 : 42) + (isSerious ? 12 : 22); // Loves showing off lifting props!
          } else {
            tScore += dist >= 5.2 ? 32 : -18;
          }
        } else if (tech.name === 'Impacto Supersônico') {
          const underProjPressure = this.memory.observedProjectiles >= 1 || self.incomingThreat;
          tScore += (underProjPressure ? 58 : 30) + (dist >= 3.2 && dist <= 9.5 ? 20 : -12);
        } else if (tech.name === 'Ascensão Meteórica') {
          tScore += dist <= 6.8 ? (isSerious ? 58 : 46) : 14;
        } else if (tech.name === 'Ruptura Sísmica') {
          tScore += dist <= 6.2 ? (isSerious ? 54 : 38) : -15;
        } else if (tech.name === 'Punho Colossal') {
          tScore += dist <= 3.6 ? 52 + (enemy.isBlocking ? 24 : 0) : -24;
        }
      }

      // Disciplined / Akira-like cautious students conserve big moves until decisive moments
      if (self.power.id === 'manipulacao_temporal' && energyRatio < 0.6 && hpRatio > 0.5 && enemyHpRatio > 0.45) {
        tScore -= 28;
      }
      if (this.memory.discoveredWeakness) {
        tScore += 14;
      }
      if (tScore > bestTechScore) {
        bestTechScore = tScore;
        bestTech = tech;
      }
    }

    // Check if near beneficial environmental prop/zone for creative bonus
    let creativePropId: string | undefined;
    const isDedicatedPedroMove =
      self.power.id === 'magnetismo' &&
      bestTech &&
      (bestTech.name === 'Lança de Ferro Condensado' ||
        bestTech.name === 'Escudo de Metal' ||
        bestTech.name === 'Atração Magnética' ||
        bestTech.name === 'Repulsão Magnética' ||
        bestTech.name === 'Impacto Eletromagnético');

    if (
      !isDedicatedPedroMove &&
      (self.power.environmentBonus === 'metal' || self.power.archetype === 'terrain_prop') &&
      attrs.criatividade > 55
    ) {
      const metalProp = props.find(
        (p) => !p.destroyed && p.movable && (p.isMetal || self.power.id === 'telecinese') && p.position.distanceTo(self.position) < 7.5,
      );
      if (metalProp && dist > 3.0) {
        creativePropId = metalProp.id;
        bestTechScore += 18;
      }
    }

    // Extra preference to execute newly unlocked techniques actively during combat
    const newlyUnlockedBonus = bestTech && getTechniqueUnlockLevel(bestTech) > 1 ? 20 : 0;
    scores['Ataque especial'] = bestTech ? bestTechScore + newlyUnlockedBonus : 0;
    scores['Preparação de técnica'] =
      bestTech && dist > 4.2 && energyRatio > 0.48 && (attrs.disciplina + attrs.inteligencia) > 130
        ? bestTechScore * 0.72
        : 0;

    // 8. Approach / Pursuit (Aproximação / Perseguição)
    const idealRange =
      self.power.archetype === 'melee_enhance' || self.power.archetype === 'absorption_regen'
        ? 2.2
        : self.power.archetype === 'projectile' || self.power.archetype === 'area_control'
        ? Math.min(8.0, self.power.baseRange * 0.75)
        : 4.5;

    if (dist > idealRange + 0.9) {
      scores['Aproximação'] = 60 + (attrs.agressividade / 100) * 24 + (attrs.coragem / 100) * 14;
      scores['Perseguição'] =
        enemyHpRatio < 0.48 || enemy.isKnockedDown
          ? 76 + (attrs.agressividade / 100) * 26
          : 44 + (attrs.velocidade / 100) * 20;
    } else {
      scores['Aproximação'] = 18;
      scores['Perseguição'] = 12;
    }

    // 9. Retreat (Recuo) — ranged fighters maintaining spacing or hurt fighters repositioning
    scores['Recuo'] =
      dist < idealRange - 1.3
        ? 58 + traits.caution * 28 + (attrs.inteligenciaCombate / 100) * 18
        : hpRatio < 0.35
        ? 44 + traits.caution * 22
        : 10;

    // 10. Defense & Counter-attack
    scores['Defesa'] =
      dist < 4.0 && (enemy.isAttacking || enemy.isCharging)
        ? 64 + (attrs.disciplina / 100) * 24 + (self.power.archetype === 'defensive_shield' ? 22 : 0)
        : 14;

    scores['Contra-ataque'] =
      self.kineticCharge > 12 || (dist < 3.4 && enemy.isAttacking && attrs.inteligenciaCombate > 68)
        ? 72 + (attrs.reflexos / 100) * 20
        : 8;

    // Mistushi Vínculo Pactual tactical behavioral posture shifts per active Pact!
    if (self.power.id === 'vinculo_pactual') {
      if (self.mistushiPact === 'demon') {
        // Demon Pact: aggressive rushdown, combos & pressure
        if (scores['Ataque básico']) scores['Ataque básico'] += 24;
        if (scores['Aproximação']) scores['Aproximação'] += 22;
        if (scores['Perseguição']) scores['Perseguição'] += 26;
        if (scores['Recuo']) scores['Recuo'] -= 24;
        if (scores['Defesa']) scores['Defesa'] -= 14;
      } else if (self.mistushiPact === 'angel') {
        // Angel Pact: aerial evasion, defense, regeneration & spacing
        if (scores['Defesa']) scores['Defesa'] += 22;
        if (scores['Recuo']) scores['Recuo'] += hpRatio < 0.55 ? 24 : 10;
        if (scores['Observação']) scores['Observação'] += 10;
        if (hpRatio < 0.45 && scores['Ataque básico']) scores['Ataque básico'] -= 12;
      }
    }

    // Maike — Shy in the opening 15s, then pushes forward aggressively; ruthless in 5m Titan Nhar'Zul form!
    if (self.power.id === 'dominio_dimensional') {
      if (self.maikeForm === 'titan') {
        // Nhar'Zul (aggression 95, confidence 100, shyness 0): relentless, dominant, never surrenders/flees!
        scores['Rendição'] = 0;
        scores['Fuga'] = 0;
        if (scores['Recuo']) scores['Recuo'] -= 45;
        if (scores['Observação']) scores['Observação'] -= 24;
        if (scores['Ataque básico']) scores['Ataque básico'] += 38;
        if (scores['Aproximação']) scores['Aproximação'] += 36;
        if (scores['Perseguição']) scores['Perseguição'] += 42;
      } else if (maikePressForward) {
        // After 15 seconds of battle, Maike overcomes his shyness and charges straight at the opponent!
        scores['Rendição'] = 0;
        scores['Fuga'] = 0;
        if (scores['Recuo']) scores['Recuo'] -= 42;
        if (scores['Observação']) scores['Observação'] -= 26;
        if (scores['Defesa']) scores['Defesa'] -= 10;
        if (scores['Aproximação']) scores['Aproximação'] += 34;
        if (scores['Perseguição']) scores['Perseguição'] += 40;
        if (scores['Ataque básico']) scores['Ataque básico'] += 32;
        if (scores['Ataque especial']) scores['Ataque especial'] += 22;
      } else {
        // First 15s: shy, clumsy, cautious Human Maike
        if (scores['Recuo']) scores['Recuo'] += 18;
        if (scores['Defesa']) scores['Defesa'] += 14;
        if ((self.student.level || 1) < 10) {
          if (scores['Ataque básico']) scores['Ataque básico'] -= 12;
          if (scores['Observação']) scores['Observação'] += 16;
        }
      }
    }

    // Clark Kenny — Behavioral posture shift ONLY (Relaxed charismatic showman vs Serious focused brawler; NO strength multiplier!)
    if (self.power.id === 'superforca') {
      if (self.clarkMood === 'serious') {
        // Serious mode after losing/breaking glasses or facing a superior foe: locked-in, zero showboating, relentless pressure!
        scores['Rendição'] = 0;
        scores['Fuga'] = 0;
        if (scores['Observação']) scores['Observação'] -= 22;
        if (scores['Recuo']) scores['Recuo'] -= 26;
        if (scores['Aproximação']) scores['Aproximação'] += 28;
        if (scores['Perseguição']) scores['Perseguição'] += 34;
        if (scores['Ataque básico']) scores['Ataque básico'] += 24;
        if (scores['Contra-ataque']) scores['Contra-ataque'] += 22;
      } else {
        // Relaxed charismatic mode: confident spacing, occasional playful reads, loves big flashy moves
        if (earlyMatch && scores['Observação']) scores['Observação'] += 12;
        if (scores['Ataque especial']) scores['Ataque especial'] += 10;
      }
    }

    // Environmental zone attraction (water for Hydro, shadow for Shadow, light for Light, plant for Vegetal)
    let envZoneTarget: THREE.Vector3 | undefined;
    if (self.power.environmentBonus !== 'none' && attrs.inteligencia > 62) {
      const matchingZone = zones.find(
        (z) =>
          (self.power.environmentBonus === 'water' && z.kind === 'water') ||
          (self.power.environmentBonus === 'shadow' && z.kind === 'shadow') ||
          (self.power.environmentBonus === 'light' && z.kind === 'light') ||
          (self.power.environmentBonus === 'plant' && z.kind === 'plant'),
      );
      if (matchingZone && self.position.distanceTo(matchingZone.position) > 3.2 && dist > 4.5) {
        envZoneTarget = matchingZone.position;
      }
    }

    // Select highest utility state (with slight controlled jitter for organic variety)
    let chosenState: AIState = 'Aproximação';
    let highest = -Infinity;
    for (const state of Object.keys(scores) as AIState[]) {
      const val = (scores[state] ?? 0) + (Math.random() - 0.5) * 9;
      if (val > highest) {
        highest = val;
        chosenState = state;
      }
    }

    this.currentState = chosenState;
    this.currentThought = buildThoughtLabel(chosenState, bestTech, creativePropId, this.memory.discoveredWeakness);

    let moveTarget: THREE.Vector3 | undefined;
    if (chosenState === 'Busca de cobertura' && nearestCover) {
      const away = nearestCover.position.clone().sub(enemy.position).setY(0).normalize();
      moveTarget = nearestCover.position.clone().addScaledVector(away, nearestCover.radius + 1.1);
    } else if (chosenState === 'Observação' && envZoneTarget) {
      moveTarget = envZoneTarget.clone();
    }

    const selectedTech =
      chosenState === 'Ataque especial' || chosenState === 'Preparação de técnica' ? bestTech : undefined;
    if (selectedTech && isUltimateTechnique(selectedTech)) {
      this.lastUltimateTime = matchElapsed;
    }

    if (selectedTech && self.power.id === 'controle_quatro_elementos') {
      this.vxLastTechName = selectedTech.name;
      this.vxLastElement = getVxMoveElement(selectedTech.name);
      if (this.vxComboQueue.length > 0 && this.vxComboQueue[0] === selectedTech.name) {
        this.vxComboQueue.shift();
      } else if (this.vxComboQueue.length === 0) {
        const vxBonus = getVxProgressionBonuses(self.student.level || 1);
        const matchingChain = VX_COMBO_CHAINS.find((chain) => chain.steps[0] === selectedTech.name);
        if (matchingChain && Math.random() < vxBonus.comboChainChance) {
          this.vxComboQueue = matchingChain.steps.slice(1);
        }
      }
    }

    if (selectedTech && self.student.id === 'nexus') {
      this.nexusLastTechName = selectedTech.name;
      this.nexusLastElement =
        selectedTech.name === 'Punho Tectônico' || selectedTech.name === 'Erupção de Obsidiana' || selectedTech.name === 'Fortaleza Continental'
          ? 'earth'
          : selectedTech.name === 'Lança do Núcleo Solar' || selectedTech.name === 'Erupção Infernal' || selectedTech.name === 'Garras da Combustão'
            ? 'fire'
            : selectedTech.name === 'Guilhotina Atmosférica' || selectedTech.name === 'Investida Supersônica' || selectedTech.name === 'Vórtice Esmagador'
              ? 'air'
              : selectedTech.name === 'Canhão Abissal' || selectedTech.name === 'Serpente das Profundezas' || selectedTech.name === 'Prisão Oceânica'
                ? 'water'
                : selectedTech.name === 'Punho do Trovão' || selectedTech.name === 'Lança Celestial' || selectedTech.name === 'Dragão Elétrico Primordial'
                  ? 'lightning'
                  : 'plant';
      this.nexusRecentMoves.push(selectedTech.name);
      if (this.nexusRecentMoves.length > 4) this.nexusRecentMoves.shift();
    }

    return {
      state: chosenState,
      thought: this.currentThought,
      chosenTechnique: selectedTech,
      moveTarget,
      usePropId: chosenState === 'Ataque especial' ? creativePropId : undefined,
      strafeDir: this.strafeDir,
    };
  }
}

const ULTIMATE_WARMUP_SECONDS = 22;
const ULTIMATE_COOLDOWN_BETWEEN = 14;

const ULTIMATE_NAME_PATTERN =
  /soberania|dom[ií]nio|terremoto|incandescente|possess[aã]o|explos[aã]o nuclear|expans[aã]o|vazio|port[aã]o|suprem|tit[aã]|pacto|mega|f[uú]ria|armadura magn[eé]tica|absoluto|planet[aá]ri/i;

function isUltimateTechnique(tech: PowerTechnique): boolean {
  if (tech.energyCost >= 34) return true;
  if (tech.cooldown >= 8.0) return true;
  if ((tech.unlockLevel ?? 1) >= 40) return true;
  if (tech.damageMultiplier >= 2.2) return true;
  return ULTIMATE_NAME_PATTERN.test(tech.name);
}

function findNearestCoverProp(
  selfPos: THREE.Vector3,
  enemyPos: THREE.Vector3,
  props: ArenaProp[],
): ArenaProp | null {
  let best: ArenaProp | null = null;
  let bestDist = Infinity;
  for (const p of props) {
    if (p.destroyed) continue;
    const dSelf = p.position.distanceTo(selfPos);
    const dEnemy = p.position.distanceTo(enemyPos);
    if (dSelf < 6.5 && dEnemy > 2.2 && dSelf < bestDist) {
      best = p;
      bestDist = dSelf;
    }
  }
  return best;
}

function buildThoughtLabel(
  state: AIState,
  tech?: PowerTechnique,
  propId?: string,
  discoveredWeakness?: boolean,
): string {
  switch (state) {
    case 'Observação':
      return discoveredWeakness ? 'Explorando brecha identificada.' : 'Lendo postura e ritmo do oponente...';
    case 'Aproximação':
      return 'Encurtando distância para engajar.';
    case 'Perseguição':
      return 'Pressionando adversário em desvantagem!';
    case 'Recuo':
      return 'Reposicionando para controlar o alcance.';
    case 'Ataque básico':
      return 'Executando combinação corpo a corpo!';
    case 'Ataque especial':
      if (propId) return `Usando objeto da arena com ${tech?.name || 'poder'}!`;
      return tech ? `Ativando técnica: ${tech.name}!` : 'Desencadeando poder desperto!';
    case 'Preparação de técnica':
      return tech ? `Concentrando energia para ${tech.name}...` : 'Preparando técnica avançada...';
    case 'Defesa':
      return 'Protegendo-se contra impacto iminente.';
    case 'Esquiva':
      return 'Esquivando lateralmente do golpe!';
    case 'Contra-ataque':
      return 'Aguardando o momento exato para contra-atacar!';
    case 'Recuperação de energia':
      return 'Controlando respiração para recuperar energia.';
    case 'Busca de cobertura':
      return 'Buscando cobertura atrás de obstáculo da arena.';
    case 'Fuga':
      return 'Tentando escapar sob risco crítico!';
    case 'Rendição':
      return 'Sem condições de continuar. Rendição!';
    case 'Nocaute':
      return 'Nocauteado!';
  }
}
