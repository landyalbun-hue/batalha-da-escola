import {
  CharacterAccessory,
  CharacterVisualProfile,
  HairStyle,
  OutfitStyle,
  PersonalityTraits,
  StanceStyle,
  StudentAttributes,
  StudentRecord,
} from '../types/game';

export const CUSTOM_HERO_ID = 'custom_hero';
export const CUSTOM_HERO_NUMBER = 42;

export type CustomCombatBuildId =
  | 'equilibrado'
  | 'ofensivo'
  | 'velocista'
  | 'estrategista'
  | 'tanque'
  | 'dominio_poder';

export interface CustomUniformPreset {
  id: string;
  name: string;
  description: string;
  outfitStyle: OutfitStyle;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

export interface CustomCombatBuildPreset {
  id: CustomCombatBuildId;
  name: string;
  summary: string;
  attributes: StudentAttributes;
}

export interface CustomHeroDraft {
  name: string;
  age: number;
  personality: string;
  story: string;
  powerId: string;
  buildId: CustomCombatBuildId;
  visual: CharacterVisualProfile;
  traits: PersonalityTraits;
}

export const CUSTOM_UNIFORM_PRESETS: readonly CustomUniformPreset[] = [
  {
    id: 'nexus_preto_dourado',
    name: 'Uniforme Oficial Preto & Dourado',
    description: 'Blazer preto oficial da Academia Nexus com detalhes dourados e calça grafite.',
    outfitStyle: 'blazer',
    primaryHex: '#151821',
    secondaryHex: '#0c0f15',
    accentHex: '#d4af37',
  },
  {
    id: 'nexus_branco_elite',
    name: 'Uniforme Elite Branco & Dourado',
    description: 'Jaqueta branca de gala da elite estudantil com acabamentos dourados.',
    outfitStyle: 'blazer',
    primaryHex: '#eef2f7',
    secondaryHex: '#1e2430',
    accentHex: '#d4af37',
  },
  {
    id: 'nexus_carmesim',
    name: 'Uniforme Carmesim do Conselho',
    description: 'Sobretudo tático vermelho-escuro com revestimento preto e frisos dourados.',
    outfitStyle: 'tactical_coat',
    primaryHex: '#7f1d1d',
    secondaryHex: '#11131a',
    accentHex: '#f59e0b',
  },
  {
    id: 'nexus_marinho',
    name: 'Uniforme Azul Marinho Clássico',
    description: 'Blazer azul-marinho tradicional com gravata azul-celeste.',
    outfitStyle: 'blazer',
    primaryHex: '#172554',
    secondaryHex: '#0f172a',
    accentHex: '#38bdf8',
  },
  {
    id: 'gi_marcial',
    name: 'Kimono Marcial Nexus',
    description: 'Uniforme leve de artes marciais sem mangas para máxima mobilidade.',
    outfitStyle: 'martial_gi',
    primaryHex: '#f1f5f9',
    secondaryHex: '#1e293b',
    accentHex: '#dc2626',
  },
  {
    id: 'agasalho_treino',
    name: 'Agasalho Esportivo da Ilha',
    description: 'Conjunto atlético de treino com listras laterais de alta visibilidade.',
    outfitStyle: 'tracksuit',
    primaryHex: '#1e293b',
    secondaryHex: '#0f172a',
    accentHex: '#10b981',
  },
  {
    id: 'sobretudo_sombrio',
    name: 'Sobretudo Tático Noturno',
    description: 'Casaco longo de combate para duelos de alta intensidade.',
    outfitStyle: 'tactical_coat',
    primaryHex: '#18181b',
    secondaryHex: '#27272a',
    accentHex: '#a855f7',
  },
  {
    id: 'colete_combate',
    name: 'Colete de Combate & Regata',
    description: 'Colete tático reforçado deixando os braços livres para golpes diretos.',
    outfitStyle: 'combat_vest',
    primaryHex: '#1f2937',
    secondaryHex: '#374151',
    accentHex: '#f97316',
  },
  {
    id: 'moletom_tech',
    name: 'Moletom Tecnológico',
    description: 'Visual moderno com capuz estruturado e detalhes luminosos.',
    outfitStyle: 'hoodie_tech',
    primaryHex: '#1e1b4b',
    secondaryHex: '#0f172a',
    accentHex: '#06b6d4',
  },
  {
    id: 'tunica_cerimonial',
    name: 'Túnica em Camadas',
    description: 'Traje cerimonial da academia com barra longa e faixa estilizada.',
    outfitStyle: 'tunic_layered',
    primaryHex: '#312e81',
    secondaryHex: '#111827',
    accentHex: '#fbbf24',
  },
] as const;

export const OUTFIT_STYLE_OPTIONS: ReadonlyArray<{ id: OutfitStyle; label: string }> = [
  { id: 'blazer', label: 'Blazer Escolar' },
  { id: 'tactical_coat', label: 'Sobretudo Tático' },
  { id: 'martial_gi', label: 'Kimono / Gi' },
  { id: 'tracksuit', label: 'Agasalho Esportivo' },
  { id: 'combat_vest', label: 'Colete de Combate' },
  { id: 'hoodie_tech', label: 'Moletom Tech' },
  { id: 'tunic_layered', label: 'Túnica em Camadas' },
];

export const HAIR_STYLE_OPTIONS: ReadonlyArray<{ id: HairStyle; label: string }> = [
  { id: 'messy', label: 'Bagunçado Anime' },
  { id: 'spiky', label: 'Espetado' },
  { id: 'short_clean', label: 'Curto Alinhado' },
  { id: 'slick_back', label: 'Penteado p/ Trás' },
  { id: 'undercut', label: 'Undercut' },
  { id: 'long_straight', label: 'Longo Liso' },
  { id: 'ponytail', label: 'Rabo de Cavalo' },
  { id: 'shoulder_wave', label: 'Médio Ondulado' },
  { id: 'bob_cut', label: 'Chanel / Bob' },
  { id: 'twin_buns', label: 'Coques Duplos' },
  { id: 'curly_top', label: 'Cacheado Alto' },
  { id: 'bowl_cut', label: 'Corte Tigela' },
  { id: 'buzz', label: 'Raspado' },
];

export const ACCESSORY_OPTIONS: ReadonlyArray<{ id: CharacterAccessory; label: string }> = [
  { id: 'none', label: 'Nenhum' },
  { id: 'sunglasses', label: 'Óculos Escuros' },
  { id: 'glasses', label: 'Óculos Clássicos' },
  { id: 'headband', label: 'Faixa na Testa' },
  { id: 'scarf', label: 'Cachecol Tático' },
  { id: 'earrings', label: 'Brincos Prateados' },
];

export const STANCE_OPTIONS: ReadonlyArray<{ id: StanceStyle; label: string }> = [
  { id: 'martial', label: 'Marcial' },
  { id: 'boxer', label: 'Boxeador' },
  { id: 'brawler', label: 'Lutador Pesado' },
  { id: 'agile', label: 'Ágil' },
  { id: 'poised', label: 'Elegante' },
  { id: 'defensive', label: 'Defensivo' },
];

export const SKIN_TONE_SWATCHES = [
  '#f8dfd0',
  '#f0c9ad',
  '#e2b08d',
  '#d19972',
  '#b87d56',
  '#965f3c',
  '#73462c',
  '#4e2e1d',
] as const;

export const HAIR_COLOR_SWATCHES = [
  '#14161d',
  '#2c221e',
  '#6b4423',
  '#c89d54',
  '#e5e7eb',
  '#b91c1c',
  '#1d4ed8',
  '#6d28d9',
  '#0f766e',
  '#db2777',
] as const;

export const EYE_COLOR_SWATCHES = [
  '#111827',
  '#1d4ed8',
  '#06b6d4',
  '#10b981',
  '#d97706',
  '#dc2626',
  '#9333ea',
  '#e2e8f0',
] as const;

export const UNIFORM_COLOR_SWATCHES = [
  '#151821',
  '#eef2f7',
  '#172554',
  '#7f1d1d',
  '#064e3b',
  '#3b0764',
  '#374151',
  '#d4af37',
  '#f97316',
  '#38bdf8',
  '#e11d48',
  '#10b981',
] as const;

export const PERSONALITY_PRESETS = [
  'Determinado, confiante e sempre pronto para superar limites',
  'Estrategista calmo, analítico e frio sob pressão',
  'Competitivo, provocador e apaixonado por duelos difíceis',
  'Protetor, leal aos aliados e implacável contra rivais',
  'Misterioso, reservado e com foco absoluto em batalha',
  'Energético, criativo e imprevisível em combate',
] as const;

export const COMBAT_BUILD_PRESETS: readonly CustomCombatBuildPreset[] = [
  {
    id: 'equilibrado',
    name: 'Equilibrado',
    summary: 'Forte em todas as áreas, versátil contra qualquer oponente.',
    attributes: {
      forcaFisica: 74,
      velocidade: 74,
      agilidade: 74,
      resistencia: 74,
      durabilidade: 74,
      inteligencia: 74,
      inteligenciaCombate: 76,
      reflexos: 75,
      precisao: 75,
      energia: 76,
      controleEnergetico: 75,
      dominioPoder: 76,
      criatividade: 74,
      coragem: 78,
      disciplina: 74,
      agressividade: 72,
      autocontrole: 74,
      adaptacao: 76,
      experienciaCombate: 70,
      determinacao: 80,
    },
  },
  {
    id: 'ofensivo',
    name: 'Ofensivo',
    summary: 'Alto poder de ataque, força bruta e pressão constante.',
    attributes: {
      forcaFisica: 88,
      velocidade: 76,
      agilidade: 74,
      resistencia: 72,
      durabilidade: 74,
      inteligencia: 66,
      inteligenciaCombate: 74,
      reflexos: 76,
      precisao: 74,
      energia: 78,
      controleEnergetico: 70,
      dominioPoder: 80,
      criatividade: 68,
      coragem: 86,
      disciplina: 66,
      agressividade: 88,
      autocontrole: 64,
      adaptacao: 72,
      experienciaCombate: 72,
      determinacao: 84,
    },
  },
  {
    id: 'velocista',
    name: 'Velocista',
    summary: 'Reflexos extremos, esquivas rápidas e combos velozes.',
    attributes: {
      forcaFisica: 68,
      velocidade: 90,
      agilidade: 90,
      resistencia: 72,
      durabilidade: 66,
      inteligencia: 72,
      inteligenciaCombate: 78,
      reflexos: 90,
      precisao: 84,
      energia: 74,
      controleEnergetico: 76,
      dominioPoder: 74,
      criatividade: 78,
      coragem: 76,
      disciplina: 72,
      agressividade: 76,
      autocontrole: 74,
      adaptacao: 82,
      experienciaCombate: 70,
      determinacao: 78,
    },
  },
  {
    id: 'estrategista',
    name: 'Estrategista',
    summary: 'Leitura rápida do adversário, precisão e controle de energia.',
    attributes: {
      forcaFisica: 66,
      velocidade: 72,
      agilidade: 74,
      resistencia: 70,
      durabilidade: 68,
      inteligencia: 90,
      inteligenciaCombate: 90,
      reflexos: 80,
      precisao: 88,
      energia: 80,
      controleEnergetico: 88,
      dominioPoder: 82,
      criatividade: 88,
      coragem: 74,
      disciplina: 86,
      agressividade: 62,
      autocontrole: 88,
      adaptacao: 88,
      experienciaCombate: 76,
      determinacao: 80,
    },
  },
  {
    id: 'tanque',
    name: 'Tanque',
    summary: 'Resistência, durabilidade e contra-ataques pesados.',
    attributes: {
      forcaFisica: 84,
      velocidade: 62,
      agilidade: 62,
      resistencia: 90,
      durabilidade: 92,
      inteligencia: 68,
      inteligenciaCombate: 74,
      reflexos: 68,
      precisao: 72,
      energia: 78,
      controleEnergetico: 74,
      dominioPoder: 74,
      criatividade: 66,
      coragem: 88,
      disciplina: 84,
      agressividade: 74,
      autocontrole: 82,
      adaptacao: 74,
      experienciaCombate: 76,
      determinacao: 90,
    },
  },
  {
    id: 'dominio_poder',
    name: 'Domínio de Poder',
    summary: 'Reserva energética enorme e técnicas especiais devastadoras.',
    attributes: {
      forcaFisica: 64,
      velocidade: 72,
      agilidade: 72,
      resistencia: 70,
      durabilidade: 68,
      inteligencia: 80,
      inteligenciaCombate: 80,
      reflexos: 76,
      precisao: 82,
      energia: 92,
      controleEnergetico: 90,
      dominioPoder: 92,
      criatividade: 84,
      coragem: 76,
      disciplina: 78,
      agressividade: 72,
      autocontrole: 80,
      adaptacao: 80,
      experienciaCombate: 72,
      determinacao: 82,
    },
  },
] as const;

export function getCombatBuildById(id: CustomCombatBuildId): CustomCombatBuildPreset {
  return COMBAT_BUILD_PRESETS.find((b) => b.id === id) || COMBAT_BUILD_PRESETS[0];
}

export function inferCombatBuildFromAttributes(attrs: StudentAttributes): CustomCombatBuildId {
  let bestId: CustomCombatBuildId = 'equilibrado';
  let bestDiff = Infinity;
  for (const preset of COMBAT_BUILD_PRESETS) {
    let diff = 0;
    for (const key of Object.keys(preset.attributes) as Array<keyof StudentAttributes>) {
      diff += Math.abs((attrs[key] ?? 70) - preset.attributes[key]);
    }
    if (diff < bestDiff) {
      bestDiff = diff;
      bestId = preset.id;
    }
  }
  return bestId;
}

export function createDefaultCustomHeroDraft(): CustomHeroDraft {
  const defaultUniform = CUSTOM_UNIFORM_PRESETS[0];
  return {
    name: 'Meu Desperto',
    age: 17,
    personality: PERSONALITY_PRESETS[0],
    story:
      'Estudante recém-chegado à Academia Nexus com um despertar próprio, decidido a provar seu valor nos duelos e na ilha.',
    powerId: 'chamas_negras',
    buildId: 'equilibrado',
    visual: {
      height: 1.78,
      shoulderWidth: 1.04,
      buildBulk: 1.0,
      skinHex: '#e2b08d',
      hairStyle: 'messy',
      hairHex: '#14161d',
      eyeHex: '#1d4ed8',
      accessory: 'none',
      outfitStyle: defaultUniform.outfitStyle,
      primaryHex: defaultUniform.primaryHex,
      secondaryHex: defaultUniform.secondaryHex,
      accentHex: defaultUniform.accentHex,
      stance: 'martial',
      genderFrame: 'masculine',
    },
    traits: {
      arrogance: 0.35,
      caution: 0.45,
      honor: 0.78,
      creativityBias: 0.72,
      patience: 0.55,
      recklessness: 0.42,
    },
  };
}

export function studentToCustomHeroDraft(student: StudentRecord): CustomHeroDraft {
  return {
    name: student.name,
    age: student.age,
    personality: student.personality,
    story: student.story,
    powerId: student.powerId,
    buildId: inferCombatBuildFromAttributes(student.attributes),
    visual: {
      ...student.visual,
      eyeHex: student.visual.eyeHex || '#1d4ed8',
      accessory: student.visual.accessory || 'none',
    },
    traits: { ...student.traits },
  };
}

export function buildCustomStudentRecord(
  draft: CustomHeroDraft,
  existing?: StudentRecord | null,
): StudentRecord {
  const cleanName = draft.name.trim().slice(0, 28) || 'Meu Desperto';
  const cleanAge = Math.max(14, Math.min(26, Math.round(draft.age || 17)));
  const buildPreset = getCombatBuildById(draft.buildId);
  const existingBuildId = existing ? inferCombatBuildFromAttributes(existing.attributes) : null;

  // Keep earned level-up stats when editing an existing hero unless the player explicitly switched combat builds
  const attributes: StudentAttributes =
    existing && existingBuildId === draft.buildId
      ? { ...existing.attributes }
      : { ...buildPreset.attributes };

  // If the player switched builds on an already-leveled custom hero, carry over level growth cleanly
  if (existing && existingBuildId !== draft.buildId && existing.level > 1) {
    const levelBonus = Math.min(24, Math.floor((existing.level - 1) * 0.45));
    for (const key of Object.keys(attributes) as Array<keyof StudentAttributes>) {
      attributes[key] = Math.min(100, attributes[key] + levelBonus);
    }
  }

  return {
    id: CUSTOM_HERO_ID,
    number: CUSTOM_HERO_NUMBER,
    name: cleanName,
    age: cleanAge,
    role: 'Aluno',
    isCustom: true,
    personality: draft.personality.trim() || PERSONALITY_PRESETS[0],
    story:
      draft.story.trim() ||
      `${cleanName} despertou um poder singular e ingressou na Academia Nexus para trilhar seu próprio caminho.`,
    traits: { ...draft.traits },
    defaultPowerId: draft.powerId,
    powerId: draft.powerId,
    level: existing?.level ?? 5,
    levelXp: existing?.levelXp ?? 0,
    rank: existing?.rank ?? 'D',
    rankLevel: existing?.rankLevel ?? 1,
    xp: existing?.xp ?? 0,
    powerXp: existing?.powerXp ?? 0,
    attributes,
    visual: {
      ...draft.visual,
      height: Math.max(1.58, Math.min(1.94, Number(draft.visual.height) || 1.78)),
      shoulderWidth: Math.max(0.85, Math.min(1.25, Number(draft.visual.shoulderWidth) || 1.04)),
      buildBulk: Math.max(0.82, Math.min(1.28, Number(draft.visual.buildBulk) || 1.0)),
    },
    wins: existing?.wins ?? 0,
    losses: existing?.losses ?? 0,
    kos: existing?.kos ?? 0,
    surrenders: existing?.surrenders ?? 0,
    tournamentsWon: existing?.tournamentsWon ?? 0,
    ultimateEnabled: existing?.ultimateEnabled ?? true,
    adaptedPowers: existing?.adaptedPowers ?? {},
    pactChargesRemaining:
      draft.powerId === 'vinculo_pactual' ? (existing?.pactChargesRemaining ?? 4) : existing?.pactChargesRemaining,
    pactChargesDay: existing?.pactChargesDay,
    maikeInventory: existing?.maikeInventory,
  };
}
