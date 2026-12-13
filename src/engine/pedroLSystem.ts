export const PEDRO_L_STUDENT_ID = 'pedro_azevedo';

export const PEDRO_L_CONFIG = {
  id: PEDRO_L_STUDENT_ID,
  name: 'Pedro L',
  age: 20,
  heightMeters: 1.83,
  weightKg: 78,
  powerName: 'Magnetismo',
  combatStyle: 'Boxe + Magnetismo',
  maxLevel: 100,
  eyeColor: '#090b10', // Olhos pretos naturais em TODOS os níveis (1–100)
  hairColor: '#0e1526',
  powerColor: '#00d8ff',
  flightEnergyDrainPctPerSec: 0.04, // 4% da energia máxima por segundo
  flightSpeedMultiplier: 1.6, // 1,6x velocidade terrestre
  shieldPhysicalReduction: 0.7, // 70% redução física inicial
  shieldEnergyReduction: 0.4, // 40% redução energética inicial
  lowHpThreshold: 0.3, // 30% de vida para ativar a Ponta Incandescente Suprema (Nv. 60+)
  incandescentDamageRatio: 0.7, // 70% da vida máxima do alvo
  unlocks: {
    magneticFlight: 15,
    magneticShield: 15,
    liquidIronSpike: 15,
    magneticArmor: 40,
    incandescentSpheres: 50,
    incandescentSpike: 60,
    earthquakeIronSphere: 80,
    urbanMagneticDomain: 85,
    planetaryMagneticSovereignty: 100,
  },
} as const;

export type PedroLExpression =
  | 'neutro'
  | 'serio'
  | 'focado'
  | 'irritado'
  | 'gritando'
  | 'surpreso'
  | 'determinado'
  | 'confiante'
  | 'fechado';

export const PEDRO_L_EXPRESSION_LABELS: Record<PedroLExpression, string> = {
  neutro: 'Neutro',
  serio: 'Sério',
  focado: 'Focado',
  irritado: 'Irritado',
  gritando: 'Gritando',
  surpreso: 'Surpreso',
  determinado: 'Determinado',
  confiante: 'Confiança Contida',
  fechado: 'Olhos Fechados',
};

export type PedroLAbilityId =
  | 'magnetic_attraction'
  | 'magnetic_repulsion'
  | 'metallic_projectiles'
  | 'magnetic_impact'
  | 'liquid_iron_basic'
  | 'magnetic_flight'
  | 'magnetic_shield'
  | 'liquid_iron_spike'
  | 'magnetic_armor'
  | 'incandescent_magnetic_spheres'
  | 'incandescent_spike'
  | 'earthquake_iron_sphere'
  | 'urban_magnetic_domain'
  | 'planetary_magnetic_sovereignty';

export interface PedroLMilestone {
  level: number;
  title: string;
  abilityId?: PedroLAbilityId;
  summary: string;
}

export const PEDRO_L_PROGRESSION: readonly PedroLMilestone[] = [
  { level: 1, title: 'Atração magnética', abilityId: 'magnetic_attraction', summary: 'Atrai fragmentos e objetos metálicos ao seu redor.' },
  { level: 2, title: 'Repulsão magnética', abilityId: 'magnetic_repulsion', summary: 'Dispara metais e afasta ameaças com impulsos magnéticos.' },
  { level: 3, title: 'Projéteis metálicos', abilityId: 'metallic_projectiles', summary: 'Acelera projéteis metálicos com precisão cirúrgica.' },
  { level: 4, title: 'Controle simultâneo de metais', summary: 'Coordena vários fragmentos metálicos em órbitas independentes.' },
  { level: 5, title: 'Impacto magnético', abilityId: 'magnetic_impact', summary: 'Libera choque eletromagnético concentrado no impacto.' },
  { level: 6, title: 'Controle de objetos pesados', summary: 'Ergue e arremessa vigas, caixas e estruturas metálicas pesadas.' },
  { level: 7, title: 'Onda de repulsão', summary: 'Expande um pulso omnidirecional que repele ataques e rivais.' },
  { level: 8, title: 'Manipulação inicial de ferro líquido', abilityId: 'liquid_iron_basic', summary: 'Controla fluido ferromagnético escuro com resposta rápida.' },
  { level: 9, title: 'Manipulação avançada de ferro', summary: 'Esculpe e endurece ligas metálicas fluidas sob alta pressão.' },
  { level: 10, title: 'Expansão do campo magnético', summary: 'Amplia o raio de detecção e controle de metais na arena.' },
  { level: 11, title: 'Controle de múltiplos projéteis', summary: 'Dispara rajadas coordenadas em múltiplos ângulos.' },
  { level: 12, title: 'Compressão magnética', summary: 'Comprime sucata metálica em núcleos de altíssima densidade.' },
  { level: 13, title: 'Tempestade metálica', summary: 'Cria um vórtice cortante de estilhaços ao redor do alvo.' },
  { level: 14, title: 'Domínio avançado', summary: 'Refinamento total do consumo energético e controle fino.' },
  { level: 15, title: 'Voo, escudo e ponta de ferro líquido', abilityId: 'magnetic_flight', summary: 'Desbloqueia Voo Magnético, Escudo Magnético e Ponta de Ferro Líquido em tempo real.' },
  { level: 20, title: 'Aprimoramento do voo e escudo', summary: 'Maior agilidade aérea e barreira magnética mais resistente.' },
  { level: 30, title: 'Manipulação de grandes estruturas', summary: 'Move contêineres, pilares e treliças metálicas inteiras.' },
  { level: 40, title: 'Armadura magnética', abilityId: 'magnetic_armor', summary: 'Reveste o corpo dos pés aos ombros com placas negras articuladas de ferro líquido.' },
  { level: 60, title: 'Ponta Incandescente Suprema', abilityId: 'incandescent_spike', summary: 'Com HP ≤ 30%, ativa cutscene de giro incandescente extremo na Ponta de Ferro causando 70% do HP máximo do alvo.' },
  { level: 70, title: 'Campo magnético de grande escala', summary: 'Amplia o alcance tático e a intensidade de impacto dos metais acelerados.' },
  { level: 80, title: 'Terremoto & Esfera Gigante de Ferro', abilityId: 'earthquake_iron_sphere', summary: 'Desencadeia terremoto eletromagnético na arena, extrai detritos e condensa uma bola gigante de ferro arremessada contra o alvo.' },
  { level: 85, title: 'Domínio Magnético Urbano', abilityId: 'urban_magnetic_domain', summary: 'Estabelece controle magnético sobre toda a cidade, erguendo veículos e estruturas.' },
  { level: 90, title: 'Expansão do domínio', summary: 'Sustenta tempestades magnéticas urbanas com alcance ampliado.' },
  { level: 95, title: 'Controle magnético continental', summary: 'Ressonância eletromagnética de alcance continental.' },
  { level: 100, title: 'Soberania Magnética Planetária', abilityId: 'planetary_magnetic_sovereignty', summary: 'Domínio dos polos magnéticos do planeta, Armadura Suprema e Tempestade Planetária.' },
] as const;

export type SphereAttackMode =
  | 'orbital'
  | 'single'
  | 'barrage'
  | 'homing'
  | 'aerial';

export interface PedroLRuntimeState {
  level: number;
  expression: PedroLExpression;
  isFlying: boolean;
  flightTiltX: number;
  flightTiltZ: number;
  shieldActive: boolean;
  shieldIntegrity: number; // 0..1
  shieldImpactRipple: number; // 0..1 decays after hit
  shieldFormation: number; // 0..1
  liquidIronMorph: number; // 0 = liquid blob, 0.45 = elongating, 1 = solid spike
  liquidIronActive: boolean;
  liquidIronRecall: boolean;
  armorActive: boolean;
  armorSupreme: boolean;
  armorTransformProgress: number; // 0..1 bottom-up ferrofluid climb
  armorDamage: number; // 0..1 visual wear/damage
  spheresActive: boolean;
  sphereHeatStage: number; // 0..1 (gray -> spin -> red -> orange -> white-hot)
  sphereCount: number;
  sphereMode: SphereAttackMode;
  urbanDomainActive: boolean;
  urbanDomainProgress: number; // 0..1
  planetaryActive: boolean;
  planetaryPhase: number; // 0..1 cinematic sequence
  exhaustionTimer: number; // post-planetary fatigue
  vsConfirmed: boolean;
  cutsceneActive: boolean;
  cutsceneType: null | 'incandescent_spike' | 'earthquake_iron_sphere';
  cutsceneTimer: number;
}

export function createPedroLRuntimeState(level = 1): PedroLRuntimeState {
  return {
    level: Math.max(1, Math.min(100, Math.floor(level))),
    expression: 'serio',
    isFlying: false,
    flightTiltX: 0,
    flightTiltZ: 0,
    shieldActive: false,
    shieldIntegrity: 1,
    shieldImpactRipple: 0,
    shieldFormation: 0,
    liquidIronMorph: 0,
    liquidIronActive: false,
    liquidIronRecall: false,
    armorActive: false,
    armorSupreme: false,
    armorTransformProgress: 0,
    armorDamage: 0,
    spheresActive: false,
    sphereHeatStage: 0,
    sphereCount: 0,
    sphereMode: 'orbital',
    urbanDomainActive: false,
    urbanDomainProgress: 0,
    planetaryActive: false,
    planetaryPhase: 0,
    exhaustionTimer: 0,
    vsConfirmed: false,
    cutsceneActive: false,
    cutsceneType: null,
    cutsceneTimer: 0,
  };
}

export function getMaxIncandescentSpheres(level: number): number {
  if (level < 50) return 0;
  if (level >= 100) return 100;
  if (level >= 90) return 40;
  if (level >= 85) return 25;
  if (level >= 80) return 15;
  if (level >= 70) return 10;
  if (level >= 60) return 6;
  return 3;
}

export function getPedroLAIProfile(level: number):
  | 'terrestrial_boxer_magnet'
  | 'aerial_shield_liquid_iron'
  | 'armored_rushdown'
  | 'thermal_bombardment_and_spike'
  | 'urban_field_control'
  | 'planetary_pole_sovereignty' {
  if (level <= 14) return 'terrestrial_boxer_magnet';
  if (level <= 39) return 'aerial_shield_liquid_iron';
  if (level <= 49) return 'armored_rushdown';
  if (level <= 84) return 'thermal_bombardment_and_spike';
  if (level <= 99) return 'urban_field_control';
  return 'planetary_pole_sovereignty';
}

export function getPedroLAITier(level: number):
  | 'ground_boxer'
  | 'aerial_iron'
  | 'magnetic_armor'
  | 'incandescent_barrage'
  | 'urban_domain'
  | 'planetary_sovereign' {
  if (level >= 100) return 'planetary_sovereign';
  if (level >= 85) return 'urban_domain';
  if (level >= 50) return 'incandescent_barrage';
  if (level >= 40) return 'magnetic_armor';
  if (level >= 15) return 'aerial_iron';
  return 'ground_boxer';
}

export function getPedroLShieldReduction(
  level: number,
  isEnergyAttack: boolean,
  isMagnetospheric = false,
): number {
  if (isMagnetospheric) {
    return isEnergyAttack ? 0.72 : 0.85;
  }
  const bonus = level >= 20 ? Math.min(0.12, (level - 15) * 0.002) : 0;
  return isEnergyAttack
    ? Math.min(0.62, PEDRO_L_CONFIG.shieldEnergyReduction + bonus)
    : Math.min(0.82, PEDRO_L_CONFIG.shieldPhysicalReduction + bonus);
}

export function getUnlockedPedroLMilestones(level: number): PedroLMilestone[] {
  return PEDRO_L_PROGRESSION.filter((m) => m.level <= level);
}
