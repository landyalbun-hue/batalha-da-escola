import {
  CharacterVisualProfile,
  LevelUpReport,
  PersonalityTraits,
  StudentAttributes,
  StudentRecord,
  TournamentWishId,
  TournamentWishOption,
} from '../types/game';
import {
  getPowerById,
  getRankIndex,
  getUnlockedMartialMoves,
  getUnlockedTechniques,
  RANK_ORDER,
  rollRandomPower,
} from './powersCatalog';
import { DEFAULT_MAIKE_INVENTORY_IDS } from '../engine/maikeSystem';

export const ATTRIBUTE_LABELS: { key: keyof StudentAttributes; label: string; short: string }[] = [
  { key: 'forcaFisica', label: 'Força Física', short: 'FOR' },
  { key: 'velocidade', label: 'Velocidade', short: 'VEL' },
  { key: 'agilidade', label: 'Agilidade', short: 'AGI' },
  { key: 'resistencia', label: 'Resistência', short: 'RES' },
  { key: 'durabilidade', label: 'Durabilidade', short: 'DUR' },
  { key: 'inteligencia', label: 'Inteligência', short: 'INT' },
  { key: 'inteligenciaCombate', label: 'Inteligência de Combate', short: 'ICM' },
  { key: 'reflexos', label: 'Reflexos', short: 'REF' },
  { key: 'precisao', label: 'Precisão', short: 'PRE' },
  { key: 'energia', label: 'Energia', short: 'ENE' },
  { key: 'controleEnergetico', label: 'Controle Energético', short: 'CEN' },
  { key: 'dominioPoder', label: 'Domínio do Poder', short: 'DOM' },
  { key: 'criatividade', label: 'Criatividade', short: 'CRI' },
  { key: 'coragem', label: 'Coragem', short: 'COR' },
  { key: 'disciplina', label: 'Disciplina', short: 'DIS' },
  { key: 'agressividade', label: 'Agressividade', short: 'AGR' },
  { key: 'autocontrole', label: 'Autocontrole', short: 'AUT' },
  { key: 'adaptacao', label: 'Capacidade de Adaptação', short: 'ADA' },
  { key: 'experienciaCombate', label: 'Experiência de Combate', short: 'EXP' },
  { key: 'determinacao', label: 'Determinação', short: 'DET' },
];

function makeStudent(
  number: number,
  id: string,
  name: string,
  age: number,
  personality: string,
  story: string,
  defaultPowerId: string,
  traits: PersonalityTraits,
  attributes: StudentAttributes,
  visual: CharacterVisualProfile,
  role: 'Aluno' | 'Professor' | 'Vilão' = 'Aluno',
): StudentRecord {
  return {
    id,
    number,
    name,
    age,
    personality,
    story,
    traits,
    defaultPowerId,
    powerId: defaultPowerId,
    level: 1,
    levelXp: 0,
    rank: 'F',
    rankLevel: 1,
    xp: 0,
    powerXp: 0,
    attributes,
    visual,
    wins: 0,
    losses: 0,
    kos: 0,
    surrenders: 0,
    tournamentsWon: 0,
    role,
    adaptedPowers: {},
  };
}

export function createInitialStudents(): StudentRecord[] {
  return [
    makeStudent(
      1, 'pedro_azevedo', 'Pedro L', 20,
      'Reservado, estratégico, inteligente, observador e disciplinado.',
      'Com 1,83 m e 78 kg, Pedro L cresceu sendo subestimado e treinou boxe, física avançada e controle magnético em segredo. Dos golpes precisos com metais até Voo, Armadura Magnética, Esferas Incandescentes e a Soberania Magnética Planetária no nível 100, luta sempre com calma calculada e olhos pretos inabaláveis.',
      'magnetismo',
      { arrogance: 0.15, caution: 0.74, honor: 0.74, creativityBias: 0.82, patience: 0.88, recklessness: 0.12 },
      { forcaFisica: 50, velocidade: 56, agilidade: 60, resistencia: 58, durabilidade: 54, inteligencia: 86, inteligenciaCombate: 84, reflexos: 70, precisao: 80, energia: 62, controleEnergetico: 80, dominioPoder: 68, criatividade: 80, coragem: 68, disciplina: 88, agressividade: 44, autocontrole: 86, adaptacao: 78, experienciaCombate: 56, determinacao: 82 },
      { height: 1.83, shoulderWidth: 1.04, buildBulk: 1.0, skinHex: '#efc198', hairStyle: 'spiky', hairHex: '#0e1526', outfitStyle: 'tactical_coat', primaryHex: '#141e3b', secondaryHex: '#10131b', accentHex: '#00d8ff', stance: 'boxer', genderFrame: 'masculine' },
    ),
    makeStudent(
      2, 'william_duarte', 'William Duarte', 21,
      'Arrogante, competitivo e ambicioso.',
      'Sempre recebeu elogios por sua habilidade. Acredita que nasceu para ser superior aos demais.',
      'manipulacao_sombras',
      { arrogance: 0.92, caution: 0.25, honor: 0.2, creativityBias: 0.62, patience: 0.35, recklessness: 0.65 },
      { forcaFisica: 52, velocidade: 64, agilidade: 66, resistencia: 52, durabilidade: 48, inteligencia: 66, inteligenciaCombate: 64, reflexos: 66, precisao: 68, energia: 74, controleEnergetico: 62, dominioPoder: 66, criatividade: 62, coragem: 72, disciplina: 46, agressividade: 78, autocontrole: 40, adaptacao: 52, experienciaCombate: 56, determinacao: 76 },
      { height: 1.83, shoulderWidth: 1.04, buildBulk: 0.94, skinHex: '#e2b596', hairStyle: 'slick_back', hairHex: '#121218', outfitStyle: 'blazer', primaryHex: '#1f1635', secondaryHex: '#11131a', accentHex: '#9333ea', stance: 'poised', genderFrame: 'masculine' },
    ),
    makeStudent(
      3, 'arthur_montenegro', 'Clark Kenny', 21,
      'Extravagante, descolado, carismático, confiante e competitivo.',
      'Estrela popular da Academia Nexus com 1,90 m e 98 kg de pura força atlética. Adora impressionar a plateia, ajustar seus óculos escuros e exibir sua Superforça levantando objetos colossais — mas quando derrubam ou quebram seus óculos, o sorriso some e ele luta com foco total.',
      'superforca',
      { arrogance: 0.72, caution: 0.28, honor: 0.82, creativityBias: 0.74, patience: 0.42, recklessness: 0.52 },
      { forcaFisica: 88, velocidade: 62, agilidade: 58, resistencia: 82, durabilidade: 86, inteligencia: 60, inteligenciaCombate: 72, reflexos: 64, precisao: 64, energia: 66, controleEnergetico: 54, dominioPoder: 70, criatividade: 66, coragem: 92, disciplina: 64, agressividade: 74, autocontrole: 62, adaptacao: 66, experienciaCombate: 72, determinacao: 90 },
      { height: 1.90, shoulderWidth: 1.16, buildBulk: 1.14, skinHex: '#dda47e', hairStyle: 'shoulder_wave', hairHex: '#50301F', outfitStyle: 'tracksuit', primaryHex: '#C51B2D', secondaryHex: '#790D19', accentHex: '#EEEEEE', stance: 'brawler', genderFrame: 'masculine' },
    ),
    makeStudent(
      4, 'helena_vasconcelos', 'Helena Vasconcelos', 20,
      'Fria, calculista e perfeccionista.',
      'Cresceu em uma família de pesquisadores e aprendeu a analisar problemas antes de agir.',
      'criocinese',
      { arrogance: 0.45, caution: 0.8, honor: 0.6, creativityBias: 0.68, patience: 0.88, recklessness: 0.1 },
      { forcaFisica: 38, velocidade: 56, agilidade: 60, resistencia: 52, durabilidade: 46, inteligencia: 86, inteligenciaCombate: 78, reflexos: 64, precisao: 84, energia: 72, controleEnergetico: 82, dominioPoder: 68, criatividade: 66, coragem: 60, disciplina: 88, agressividade: 44, autocontrole: 90, adaptacao: 72, experienciaCombate: 48, determinacao: 74 },
      { height: 1.71, shoulderWidth: 0.9, buildBulk: 0.85, skinHex: '#edd0be', hairStyle: 'long_straight', hairHex: '#d8e4f2', outfitStyle: 'blazer', primaryHex: '#164e63', secondaryHex: '#0f172a', accentHex: '#67e8f9', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      5, 'dante_ferreira', 'Dante Ferreira', 19,
      'Explosivo, agressivo e impaciente.',
      'Foi expulso de diversas instituições por perder o controle emocional.',
      'pirocinese',
      { arrogance: 0.6, caution: 0.12, honor: 0.35, creativityBias: 0.48, patience: 0.12, recklessness: 0.92 },
      { forcaFisica: 64, velocidade: 62, agilidade: 58, resistencia: 60, durabilidade: 58, inteligencia: 44, inteligenciaCombate: 58, reflexos: 64, precisao: 52, energia: 78, controleEnergetico: 34, dominioPoder: 56, criatividade: 48, coragem: 82, disciplina: 26, agressividade: 94, autocontrole: 22, adaptacao: 46, experienciaCombate: 54, determinacao: 76 },
      { height: 1.79, shoulderWidth: 1.06, buildBulk: 1.04, skinHex: '#d49b76', hairStyle: 'spiky', hairHex: '#7c1d18', outfitStyle: 'hoodie_tech', primaryHex: '#7f1d1d', secondaryHex: '#1c1917', accentHex: '#fb923c', stance: 'brawler', genderFrame: 'masculine' },
    ),
    makeStudent(
      6, 'luna_martins', 'Luna Martins', 18,
      'Tímida, observadora e cautelosa.',
      'Sofreu exclusão durante a infância e desenvolveu o hábito de evitar confrontos.',
      'invisibilidade',
      { arrogance: 0.05, caution: 0.92, honor: 0.65, creativityBias: 0.66, patience: 0.82, recklessness: 0.08 },
      { forcaFisica: 32, velocidade: 64, agilidade: 76, resistencia: 44, durabilidade: 38, inteligencia: 72, inteligenciaCombate: 64, reflexos: 74, precisao: 70, energia: 56, controleEnergetico: 68, dominioPoder: 60, criatividade: 66, coragem: 34, disciplina: 64, agressividade: 24, autocontrole: 72, adaptacao: 70, experienciaCombate: 30, determinacao: 56 },
      { height: 1.61, shoulderWidth: 0.86, buildBulk: 0.82, skinHex: '#f0d3c2', hairStyle: 'bob_cut', hairHex: '#312e59', outfitStyle: 'hoodie_tech', primaryHex: '#334155', secondaryHex: '#1e293b', accentHex: '#a5b4fc', stance: 'agile', genderFrame: 'feminine' },
    ),
    makeStudent(
      7, 'victor_almeida', 'Victor Almeida', 21,
      'Competitivo, confiante e brincalhão.',
      'Era atleta antes de ingressar na academia.',
      'supervelocidade',
      { arrogance: 0.55, caution: 0.35, honor: 0.72, creativityBias: 0.64, patience: 0.38, recklessness: 0.56 },
      { forcaFisica: 54, velocidade: 88, agilidade: 84, resistencia: 62, durabilidade: 50, inteligencia: 58, inteligenciaCombate: 66, reflexos: 82, precisao: 66, energia: 58, controleEnergetico: 56, dominioPoder: 64, criatividade: 62, coragem: 76, disciplina: 60, agressividade: 68, autocontrole: 54, adaptacao: 68, experienciaCombate: 58, determinacao: 78 },
      { height: 1.78, shoulderWidth: 1.0, buildBulk: 0.92, skinHex: '#b97c56', hairStyle: 'undercut', hairHex: '#1c1917', outfitStyle: 'tracksuit', primaryHex: '#ca8a04', secondaryHex: '#1e293b', accentHex: '#38bdf8', stance: 'agile', genderFrame: 'masculine' },
    ),
    makeStudent(
      8, 'sofia_nakamura', 'Sofia Nakamura', 20,
      'Gentil, paciente e inteligente.',
      'Deseja utilizar suas habilidades para salvar pessoas, mas ingressou na academia para aprender a se defender.',
      'regeneracao',
      { arrogance: 0.08, caution: 0.76, honor: 0.88, creativityBias: 0.58, patience: 0.9, recklessness: 0.14 },
      { forcaFisica: 38, velocidade: 52, agilidade: 56, resistencia: 76, durabilidade: 72, inteligencia: 78, inteligenciaCombate: 62, reflexos: 62, precisao: 64, energia: 74, controleEnergetico: 76, dominioPoder: 66, criatividade: 58, coragem: 66, disciplina: 80, agressividade: 28, autocontrole: 84, adaptacao: 72, experienciaCombate: 38, determinacao: 82 },
      { height: 1.65, shoulderWidth: 0.88, buildBulk: 0.86, skinHex: '#f1d3bd', hairStyle: 'ponytail', hairHex: '#171717', outfitStyle: 'tunic_layered', primaryHex: '#065f46', secondaryHex: '#f1f5f9', accentHex: '#34d399', stance: 'defensive', genderFrame: 'feminine' },
    ),
    makeStudent(
      9, 'gabriel_rocha', 'Gabriel Rocha', 23,
      'Protetor, tranquilo e persistente.',
      'Trabalhou com a família em uma pedreira antes de descobrir seu poder.',
      'geocinese',
      { arrogance: 0.12, caution: 0.62, honor: 0.85, creativityBias: 0.54, patience: 0.86, recklessness: 0.25 },
      { forcaFisica: 76, velocidade: 42, agilidade: 40, resistencia: 82, durabilidade: 84, inteligencia: 58, inteligenciaCombate: 64, reflexos: 52, precisao: 60, energia: 68, controleEnergetico: 64, dominioPoder: 64, criatividade: 54, coragem: 78, disciplina: 76, agressividade: 48, autocontrole: 80, adaptacao: 60, experienciaCombate: 56, determinacao: 86 },
      { height: 1.88, shoulderWidth: 1.2, buildBulk: 1.22, skinHex: '#b87f5a', hairStyle: 'buzz', hairHex: '#2e221b', outfitStyle: 'combat_vest', primaryHex: '#78350f', secondaryHex: '#44403c', accentHex: '#d97706', stance: 'defensive', genderFrame: 'masculine' },
    ),
    makeStudent(
      10, 'isadora_black', 'Isadora Black', 22,
      'Misteriosa, independente e manipuladora.',
      'Foi criada em uma instituição que estudava fenômenos mentais.',
      'telepatia',
      { arrogance: 0.62, caution: 0.7, honor: 0.25, creativityBias: 0.78, patience: 0.8, recklessness: 0.22 },
      { forcaFisica: 36, velocidade: 54, agilidade: 58, resistencia: 48, durabilidade: 44, inteligencia: 88, inteligenciaCombate: 84, reflexos: 74, precisao: 78, energia: 78, controleEnergetico: 80, dominioPoder: 70, criatividade: 76, coragem: 62, disciplina: 74, agressividade: 52, autocontrole: 82, adaptacao: 78, experienciaCombate: 56, determinacao: 72 },
      { height: 1.72, shoulderWidth: 0.9, buildBulk: 0.86, skinHex: '#e0baa2', hairStyle: 'shoulder_wave', hairHex: '#18181b', outfitStyle: 'tactical_coat', primaryHex: '#4a044e', secondaryHex: '#18181b', accentHex: '#e879f9', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      11, 'miguel_torres', 'Miguel Torres', 19,
      'Criativo, curioso e otimista.',
      'Sempre gostou de desmontar equipamentos e construir invenções.',
      'eletrocinese',
      { arrogance: 0.22, caution: 0.42, honor: 0.76, creativityBias: 0.9, patience: 0.56, recklessness: 0.44 },
      { forcaFisica: 46, velocidade: 70, agilidade: 68, resistencia: 54, durabilidade: 46, inteligencia: 80, inteligenciaCombate: 68, reflexos: 74, precisao: 72, energia: 68, controleEnergetico: 66, dominioPoder: 62, criatividade: 88, coragem: 68, disciplina: 56, agressividade: 54, autocontrole: 60, adaptacao: 78, experienciaCombate: 44, determinacao: 76 },
      { height: 1.73, shoulderWidth: 0.96, buildBulk: 0.92, skinHex: '#c88d67', hairStyle: 'messy', hairHex: '#2b1e16', outfitStyle: 'hoodie_tech', primaryHex: '#0369a1', secondaryHex: '#1e293b', accentHex: '#facc15', stance: 'agile', genderFrame: 'masculine' },
    ),
    makeStudent(
      12, 'bianca_reis', 'Bianca Reis', 20,
      'Orgulhosa, elegante e competitiva.',
      'Cresceu praticando dança e desenvolveu excelente controle corporal.',
      'aerocinese',
      { arrogance: 0.68, caution: 0.54, honor: 0.62, creativityBias: 0.72, patience: 0.58, recklessness: 0.34 },
      { forcaFisica: 42, velocidade: 72, agilidade: 86, resistencia: 58, durabilidade: 44, inteligencia: 66, inteligenciaCombate: 70, reflexos: 76, precisao: 76, energia: 64, controleEnergetico: 72, dominioPoder: 64, criatividade: 70, coragem: 70, disciplina: 74, agressividade: 58, autocontrole: 68, adaptacao: 70, experienciaCombate: 50, determinacao: 78 },
      { height: 1.70, shoulderWidth: 0.88, buildBulk: 0.84, skinHex: '#9c6443', hairStyle: 'ponytail', hairHex: '#18181b', outfitStyle: 'tunic_layered', primaryHex: '#0284c7', secondaryHex: '#e2e8f0', accentHex: '#bae6fd', stance: 'agile', genderFrame: 'feminine' },
    ),
    makeStudent(
      13, 'nicolas_sato', 'Nicolas Sato', 21,
      'Silencioso, disciplinado e analítico.',
      'Estudou artes marciais desde a infância.',
      'controle_densidade',
      { arrogance: 0.18, caution: 0.68, honor: 0.9, creativityBias: 0.62, patience: 0.88, recklessness: 0.16 },
      { forcaFisica: 68, velocidade: 66, agilidade: 72, resistencia: 70, durabilidade: 68, inteligencia: 72, inteligenciaCombate: 84, reflexos: 78, precisao: 78, energia: 64, controleEnergetico: 78, dominioPoder: 66, criatividade: 62, coragem: 74, disciplina: 92, agressividade: 48, autocontrole: 90, adaptacao: 74, experienciaCombate: 74, determinacao: 82 },
      { height: 1.78, shoulderWidth: 1.04, buildBulk: 1.0, skinHex: '#e6c2a5', hairStyle: 'short_clean', hairHex: '#0f172a', outfitStyle: 'martial_gi', primaryHex: '#334155', secondaryHex: '#0f172a', accentHex: '#94a3b8', stance: 'martial', genderFrame: 'masculine' },
    ),
    makeStudent(
      14, 'vitoria_campos', 'Vitória Campos', 20,
      'Determinada, empática e protetora.',
      'Descobriu seu poder ao proteger uma pessoa durante um acidente.',
      'campos_forca',
      { arrogance: 0.1, caution: 0.72, honor: 0.92, creativityBias: 0.6, patience: 0.78, recklessness: 0.24 },
      { forcaFisica: 48, velocidade: 54, agilidade: 56, resistencia: 70, durabilidade: 74, inteligencia: 68, inteligenciaCombate: 72, reflexos: 72, precisao: 68, energia: 74, controleEnergetico: 76, dominioPoder: 66, criatividade: 60, coragem: 84, disciplina: 78, agressividade: 40, autocontrole: 78, adaptacao: 68, experienciaCombate: 48, determinacao: 88 },
      { height: 1.69, shoulderWidth: 0.94, buildBulk: 0.92, skinHex: '#c98e68', hairStyle: 'shoulder_wave', hairHex: '#3f2314', outfitStyle: 'combat_vest', primaryHex: '#0e7490', secondaryHex: '#1e293b', accentHex: '#22d3ee', stance: 'defensive', genderFrame: 'feminine' },
    ),
    makeStudent(
      15, 'rafael_mendes', 'Rafael Mendes', 22,
      'Paciente, estrategista e desconfiado.',
      'Cresceu jogando xadrez e estudando estratégias militares fictícias.',
      'clonagem',
      { arrogance: 0.34, caution: 0.82, honor: 0.52, creativityBias: 0.84, patience: 0.9, recklessness: 0.14 },
      { forcaFisica: 50, velocidade: 58, agilidade: 62, resistencia: 56, durabilidade: 52, inteligencia: 86, inteligenciaCombate: 84, reflexos: 66, precisao: 72, energia: 72, controleEnergetico: 74, dominioPoder: 64, criatividade: 84, coragem: 60, disciplina: 78, agressividade: 46, autocontrole: 80, adaptacao: 78, experienciaCombate: 58, determinacao: 74 },
      { height: 1.80, shoulderWidth: 1.0, buildBulk: 0.96, skinHex: '#d5a382', hairStyle: 'slick_back', hairHex: '#2c221e', outfitStyle: 'tactical_coat', primaryHex: '#1d4ed8', secondaryHex: '#1e293b', accentHex: '#60a5fa', stance: 'poised', genderFrame: 'masculine' },
    ),
    makeStudent(
      16, 'alice_moura', 'Alice Moura', 19,
      'Alegre, imprevisível e criativa.',
      'Trabalhava com apresentações artísticas antes de despertar seu poder.',
      'ilusionismo',
      { arrogance: 0.25, caution: 0.46, honor: 0.6, creativityBias: 0.94, patience: 0.48, recklessness: 0.48 },
      { forcaFisica: 36, velocidade: 64, agilidade: 74, resistencia: 48, durabilidade: 42, inteligencia: 72, inteligenciaCombate: 70, reflexos: 72, precisao: 70, energia: 68, controleEnergetico: 70, dominioPoder: 64, criatividade: 92, coragem: 64, disciplina: 52, agressividade: 44, autocontrole: 56, adaptacao: 80, experienciaCombate: 44, determinacao: 70 },
      { height: 1.64, shoulderWidth: 0.86, buildBulk: 0.84, skinHex: '#ebbfa2', hairStyle: 'twin_buns', hairHex: '#be185d', outfitStyle: 'tunic_layered', primaryHex: '#9d174d', secondaryHex: '#312e81', accentHex: '#f472b6', stance: 'agile', genderFrame: 'feminine' },
    ),
    makeStudent(
      17, 'enzo_ribeiro', 'Enzo Ribeiro', 18,
      'Nervoso, inteligente e inseguro.',
      'Despertou uma habilidade considerada inútil e deseja provar seu valor.',
      'manipulacao_papel',
      { arrogance: 0.06, caution: 0.84, honor: 0.72, creativityBias: 0.88, patience: 0.68, recklessness: 0.18 },
      { forcaFisica: 34, velocidade: 56, agilidade: 62, resistencia: 46, durabilidade: 40, inteligencia: 82, inteligenciaCombate: 72, reflexos: 66, precisao: 78, energia: 58, controleEnergetico: 74, dominioPoder: 66, criatividade: 88, coragem: 44, disciplina: 66, agressividade: 34, autocontrole: 52, adaptacao: 80, experienciaCombate: 34, determinacao: 82 },
      { height: 1.69, shoulderWidth: 0.9, buildBulk: 0.86, skinHex: '#e5be9e', hairStyle: 'messy', hairHex: '#3b2f2f', outfitStyle: 'blazer', primaryHex: '#475569', secondaryHex: '#cbd5e1', accentHex: '#f8fafc', stance: 'defensive', genderFrame: 'masculine' },
    ),
    makeStudent(
      18, 'clara_fernandes', 'Clara Fernandes', 21,
      'Serena, determinada e paciente.',
      'Cresceu em uma comunidade rural e possui grande conhecimento sobre plantas.',
      'manipulacao_vegetal',
      { arrogance: 0.1, caution: 0.68, honor: 0.84, creativityBias: 0.7, patience: 0.92, recklessness: 0.16 },
      { forcaFisica: 48, velocidade: 50, agilidade: 56, resistencia: 68, durabilidade: 62, inteligencia: 72, inteligenciaCombate: 68, reflexos: 60, precisao: 70, energia: 70, controleEnergetico: 74, dominioPoder: 66, criatividade: 70, coragem: 68, disciplina: 80, agressividade: 36, autocontrole: 86, adaptacao: 74, experienciaCombate: 46, determinacao: 82 },
      { height: 1.68, shoulderWidth: 0.9, buildBulk: 0.88, skinHex: '#c68d65', hairStyle: 'long_straight', hairHex: '#422818', outfitStyle: 'tunic_layered', primaryHex: '#15803d', secondaryHex: '#422006', accentHex: '#4ade80', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      19, 'samuel_costa', 'Samuel Costa', 23,
      'Resistente, teimoso e leal.',
      'Trabalhou durante anos em atividades físicas pesadas.',
      'endurecimento_corporal',
      { arrogance: 0.2, caution: 0.34, honor: 0.88, creativityBias: 0.36, patience: 0.64, recklessness: 0.56 },
      { forcaFisica: 80, velocidade: 44, agilidade: 42, resistencia: 88, durabilidade: 90, inteligencia: 48, inteligenciaCombate: 62, reflexos: 52, precisao: 56, energia: 58, controleEnergetico: 56, dominioPoder: 64, criatividade: 38, coragem: 88, disciplina: 74, agressividade: 66, autocontrole: 68, adaptacao: 52, experienciaCombate: 64, determinacao: 92 },
      { height: 1.93, shoulderWidth: 1.25, buildBulk: 1.28, skinHex: '#8d5536', hairStyle: 'buzz', hairHex: '#171717', outfitStyle: 'combat_vest', primaryHex: '#57534e', secondaryHex: '#292524', accentHex: '#a8a29e', stance: 'brawler', genderFrame: 'masculine' },
    ),
    makeStudent(
      20, 'aurora_klein', 'Aurora Klein', 22,
      'Ambiciosa, calculista e perfeccionista.',
      'Foi considerada um prodígio após despertar uma habilidade extremamente rara.',
      'manipulacao_gravitacional',
      { arrogance: 0.78, caution: 0.64, honor: 0.45, creativityBias: 0.7, patience: 0.74, recklessness: 0.28 },
      { forcaFisica: 38, velocidade: 54, agilidade: 58, resistencia: 52, durabilidade: 46, inteligencia: 84, inteligenciaCombate: 76, reflexos: 66, precisao: 78, energia: 78, controleEnergetico: 72, dominioPoder: 62, criatividade: 70, coragem: 68, disciplina: 82, agressividade: 58, autocontrole: 78, adaptacao: 64, experienciaCombate: 52, determinacao: 84 },
      { height: 1.74, shoulderWidth: 0.9, buildBulk: 0.85, skinHex: '#f3d8c7', hairStyle: 'long_straight', hairHex: '#e5c158', outfitStyle: 'blazer', primaryHex: '#3b0764', secondaryHex: '#0f172a', accentHex: '#a78bfa', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      21, 'diego_lopes', 'Diego Lopes', 19,
      'Brincalhão, inventivo e despreocupado.',
      'Era considerado um aluno mediano, mas encontrou aplicações inesperadas para seu poder.',
      'elasticidade_corporal',
      { arrogance: 0.24, caution: 0.42, honor: 0.68, creativityBias: 0.92, patience: 0.54, recklessness: 0.5 },
      { forcaFisica: 54, velocidade: 64, agilidade: 80, resistencia: 66, durabilidade: 64, inteligencia: 64, inteligenciaCombate: 72, reflexos: 74, precisao: 68, energia: 58, controleEnergetico: 64, dominioPoder: 68, criatividade: 90, coragem: 68, disciplina: 46, agressividade: 54, autocontrole: 58, adaptacao: 82, experienciaCombate: 50, determinacao: 72 },
      { height: 1.76, shoulderWidth: 0.96, buildBulk: 0.9, skinHex: '#cf9570', hairStyle: 'curly_top', hairHex: '#1f1713', outfitStyle: 'tracksuit', primaryHex: '#ea580c', secondaryHex: '#1e293b', accentHex: '#fb923c', stance: 'agile', genderFrame: 'masculine' },
    ),
    makeStudent(
      22, 'maya_oliveira', 'Maya Oliveira', 20,
      'Reservada, intuitiva e desconfiada.',
      'Desenvolveu seu poder após anos de prática musical.',
      'manipulacao_sonora',
      { arrogance: 0.22, caution: 0.76, honor: 0.66, creativityBias: 0.8, patience: 0.74, recklessness: 0.2 },
      { forcaFisica: 40, velocidade: 60, agilidade: 66, resistencia: 54, durabilidade: 48, inteligencia: 74, inteligenciaCombate: 72, reflexos: 78, precisao: 78, energia: 68, controleEnergetico: 76, dominioPoder: 66, criatividade: 80, coragem: 56, disciplina: 74, agressividade: 44, autocontrole: 76, adaptacao: 72, experienciaCombate: 46, determinacao: 70 },
      { height: 1.66, shoulderWidth: 0.88, buildBulk: 0.86, skinHex: '#a96e4c', hairStyle: 'bob_cut', hairHex: '#18181b', outfitStyle: 'hoodie_tech', primaryHex: '#831843', secondaryHex: '#18181b', accentHex: '#ec4899', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      23, 'leonardo_cruz', 'Leonardo Cruz', 24,
      'Experiente, disciplinado e protetor.',
      'Foi instrutor de defesa pessoal antes de ingressar na academia.',
      'absorcao_cinetica',
      { arrogance: 0.14, caution: 0.68, honor: 0.92, creativityBias: 0.56, patience: 0.86, recklessness: 0.18 },
      { forcaFisica: 72, velocidade: 58, agilidade: 60, resistencia: 80, durabilidade: 82, inteligencia: 70, inteligenciaCombate: 84, reflexos: 76, precisao: 72, energia: 66, controleEnergetico: 76, dominioPoder: 68, criatividade: 58, coragem: 84, disciplina: 88, agressividade: 50, autocontrole: 86, adaptacao: 74, experienciaCombate: 84, determinacao: 84 },
      { height: 1.86, shoulderWidth: 1.14, buildBulk: 1.14, skinHex: '#b47a56', hairStyle: 'short_clean', hairHex: '#27201c', outfitStyle: 'combat_vest', primaryHex: '#92400e', secondaryHex: '#1f2937', accentHex: '#f59e0b', stance: 'boxer', genderFrame: 'masculine' },
    ),
    makeStudent(
      24, 'yumi_tanaka', 'Yumi Tanaka', 18,
      'Curiosa, inquieta e aventureira.',
      'Sempre gostou de explorar lugares desconhecidos.',
      'teletransporte',
      { arrogance: 0.24, caution: 0.36, honor: 0.7, creativityBias: 0.84, patience: 0.32, recklessness: 0.58 },
      { forcaFisica: 40, velocidade: 74, agilidade: 84, resistencia: 52, durabilidade: 42, inteligencia: 66, inteligenciaCombate: 70, reflexos: 82, precisao: 70, energia: 66, controleEnergetico: 62, dominioPoder: 60, criatividade: 82, coragem: 76, disciplina: 48, agressividade: 58, autocontrole: 50, adaptacao: 82, experienciaCombate: 44, determinacao: 74 },
      { height: 1.59, shoulderWidth: 0.85, buildBulk: 0.82, skinHex: '#f2d3be', hairStyle: 'twin_buns', hairHex: '#18181b', outfitStyle: 'tracksuit', primaryHex: '#0284c7', secondaryHex: '#1e1b4b', accentHex: '#38bdf8', stance: 'agile', genderFrame: 'feminine' },
    ),
    makeStudent(
      25, 'heitor_barbosa', 'Heitor Barbosa', 21,
      'Persistente, humilde e criativo.',
      'Foi ridicularizado por despertar um poder pouco impressionante.',
      'manipulacao_poeira',
      { arrogance: 0.06, caution: 0.66, honor: 0.82, creativityBias: 0.9, patience: 0.82, recklessness: 0.24 },
      { forcaFisica: 54, velocidade: 60, agilidade: 64, resistencia: 70, durabilidade: 62, inteligencia: 72, inteligenciaCombate: 74, reflexos: 68, precisao: 72, energia: 60, controleEnergetico: 72, dominioPoder: 68, criatividade: 90, coragem: 72, disciplina: 78, agressividade: 44, autocontrole: 78, adaptacao: 84, experienciaCombate: 54, determinacao: 90 },
      { height: 1.76, shoulderWidth: 1.0, buildBulk: 0.98, skinHex: '#c18a64', hairStyle: 'messy', hairHex: '#4b382a', outfitStyle: 'tactical_coat', primaryHex: '#57534e', secondaryHex: '#292524', accentHex: '#d6d3d1', stance: 'boxer', genderFrame: 'masculine' },
    ),
    makeStudent(
      26, 'serena_valente', 'Serena Valente', 22,
      'Confiante, sofisticada e estratégica.',
      'Descobriu seu poder enquanto estudava fenômenos ópticos.',
      'manipulacao_luz',
      { arrogance: 0.56, caution: 0.64, honor: 0.72, creativityBias: 0.74, patience: 0.74, recklessness: 0.26 },
      { forcaFisica: 42, velocidade: 66, agilidade: 68, resistencia: 54, durabilidade: 48, inteligencia: 82, inteligenciaCombate: 78, reflexos: 76, precisao: 86, energia: 72, controleEnergetico: 78, dominioPoder: 66, criatividade: 74, coragem: 72, disciplina: 80, agressividade: 50, autocontrole: 80, adaptacao: 72, experienciaCombate: 54, determinacao: 78 },
      { height: 1.73, shoulderWidth: 0.9, buildBulk: 0.86, skinHex: '#dcb092', hairStyle: 'ponytail', hairHex: '#d99b26', outfitStyle: 'blazer', primaryHex: '#f8fafc', secondaryHex: '#1e293b', accentHex: '#facc15', stance: 'poised', genderFrame: 'feminine' },
    ),
    makeStudent(
      27, 'theo_cardoso', 'Theo Cardoso', 19,
      'Calmo, observador e adaptável.',
      'Cresceu próximo ao litoral e desenvolveu grande afinidade com ambientes aquáticos.',
      'hidrocinese',
      { arrogance: 0.14, caution: 0.66, honor: 0.78, creativityBias: 0.72, patience: 0.84, recklessness: 0.22 },
      { forcaFisica: 50, velocidade: 62, agilidade: 68, resistencia: 64, durabilidade: 56, inteligencia: 70, inteligenciaCombate: 72, reflexos: 70, precisao: 72, energia: 68, controleEnergetico: 76, dominioPoder: 64, criatividade: 72, coragem: 64, disciplina: 72, agressividade: 42, autocontrole: 82, adaptacao: 86, experienciaCombate: 48, determinacao: 74 },
      { height: 1.77, shoulderWidth: 0.98, buildBulk: 0.94, skinHex: '#c98e67', hairStyle: 'shoulder_wave', hairHex: '#2c1e16', outfitStyle: 'tracksuit', primaryHex: '#0369a1', secondaryHex: '#0f172a', accentHex: '#38bdf8', stance: 'martial', genderFrame: 'masculine' },
    ),
    makeStudent(
      28, 'naomi_silva', 'Naomi Silva', 20,
      'Determinada, curiosa e obsessiva por evolução.',
      'Cresceu estudando os limites do corpo humano e deseja superar suas próprias limitações.',
      'adaptacao_biologica',
      { arrogance: 0.3, caution: 0.56, honor: 0.72, creativityBias: 0.74, patience: 0.74, recklessness: 0.42 },
      { forcaFisica: 58, velocidade: 64, agilidade: 66, resistencia: 76, durabilidade: 72, inteligencia: 78, inteligenciaCombate: 76, reflexos: 70, precisao: 68, energia: 70, controleEnergetico: 68, dominioPoder: 60, criatividade: 74, coragem: 80, disciplina: 84, agressividade: 58, autocontrole: 72, adaptacao: 92, experienciaCombate: 56, determinacao: 92 },
      { height: 1.69, shoulderWidth: 0.94, buildBulk: 0.94, skinHex: '#8f5838', hairStyle: 'curly_top', hairHex: '#141414', outfitStyle: 'martial_gi', primaryHex: '#047857', secondaryHex: '#18181b', accentHex: '#fb7185', stance: 'martial', genderFrame: 'feminine' },
    ),
    makeStudent(
      29, 'oliver_santos', 'Oliver Santos', 23,
      'Imprevisível, descontraído e oportunista.',
      'Sempre demonstrou uma sorte incomum, até descobrir que conseguia influenciá-la.',
      'manipulacao_probabilidades',
      { arrogance: 0.46, caution: 0.38, honor: 0.42, creativityBias: 0.88, patience: 0.52, recklessness: 0.64 },
      { forcaFisica: 48, velocidade: 64, agilidade: 70, resistencia: 54, durabilidade: 50, inteligencia: 70, inteligenciaCombate: 74, reflexos: 76, precisao: 74, energia: 66, controleEnergetico: 58, dominioPoder: 58, criatividade: 88, coragem: 72, disciplina: 42, agressividade: 58, autocontrole: 54, adaptacao: 84, experienciaCombate: 60, determinacao: 68 },
      { height: 1.81, shoulderWidth: 1.0, buildBulk: 0.94, skinHex: '#d9a47e', hairStyle: 'undercut', hairHex: '#5c3c24', outfitStyle: 'tactical_coat', primaryHex: '#065f46', secondaryHex: '#27272a', accentHex: '#fbbf24', stance: 'boxer', genderFrame: 'masculine' },
    ),
    makeStudent(
      30, 'akira_moretti', 'Akira Moretti', 21,
      'Solitário, inteligente e extremamente cauteloso.',
      'Despertou uma habilidade que chamou a atenção de pesquisadores. Teme perder o controle e prejudicar outras pessoas.',
      'manipulacao_temporal',
      { arrogance: 0.1, caution: 0.94, honor: 0.82, creativityBias: 0.72, patience: 0.92, recklessness: 0.08 },
      { forcaFisica: 44, velocidade: 60, agilidade: 64, resistencia: 52, durabilidade: 46, inteligencia: 88, inteligenciaCombate: 80, reflexos: 80, precisao: 78, energia: 74, controleEnergetico: 82, dominioPoder: 54, criatividade: 72, coragem: 56, disciplina: 90, agressividade: 26, autocontrole: 94, adaptacao: 76, experienciaCombate: 44, determinacao: 72 },
      { height: 1.78, shoulderWidth: 0.96, buildBulk: 0.9, skinHex: '#ebd0bc', hairStyle: 'messy', hairHex: '#1e1b2e', outfitStyle: 'tactical_coat', primaryHex: '#1e293b', secondaryHex: '#090d16', accentHex: '#fde047', stance: 'defensive', genderFrame: 'masculine' },
    ),
    makeStudent(
      31, 'luke', 'Luke', 20,
      'Enigmático, sereno e acima de todas as classificações conhecidas.',
      'Seu registro não existe nos arquivos oficiais da Academia Nexus. Portador de um despertar Não Listado que dobra o espaço e transforma desejos em realidade absoluta.',
      'manipulacao_espacial_desejos',
      { arrogance: 0.42, caution: 0.48, honor: 0.65, creativityBias: 0.96, patience: 0.82, recklessness: 0.35 },
      { forcaFisica: 78, velocidade: 88, agilidade: 90, resistencia: 86, durabilidade: 84, inteligencia: 96, inteligenciaCombate: 94, reflexos: 92, precisao: 94, energia: 98, controleEnergetico: 95, dominioPoder: 96, criatividade: 98, coragem: 90, disciplina: 88, agressividade: 62, autocontrole: 94, adaptacao: 95, experienciaCombate: 82, determinacao: 94 },
      { height: 1.82, shoulderWidth: 1.04, buildBulk: 0.96, skinHex: '#f0cbb0', hairStyle: 'spiky', hairHex: '#f1f5f9', outfitStyle: 'tactical_coat', primaryHex: '#f8fafc', secondaryHex: '#130b24', accentHex: '#e879f9', stance: 'poised', genderFrame: 'masculine' },
    ),
    makeStudent(
      32, 'bill', 'Bill', 20,
      'Destemido, instintivo, leal e extremamente adaptável em combate.',
      'Cresceu em reservas selvagens e despertou a capacidade rara de reestruturar toda a sua biologia para assumir a forma física de grandes feras — do Gorila e Panda ao Rinoceronte e ao lendário T-Rex.',
      'metamorfose_animal',
      { arrogance: 0.25, caution: 0.32, honor: 0.78, creativityBias: 0.82, patience: 0.48, recklessness: 0.58 },
      { forcaFisica: 82, velocidade: 66, agilidade: 68, resistencia: 84, durabilidade: 86, inteligencia: 62, inteligenciaCombate: 76, reflexos: 72, precisao: 66, energia: 78, controleEnergetico: 70, dominioPoder: 84, criatividade: 78, coragem: 90, disciplina: 64, agressividade: 74, autocontrole: 62, adaptacao: 92, experienciaCombate: 68, determinacao: 88 },
      { height: 1.85, shoulderWidth: 1.14, buildBulk: 1.12, skinHex: '#d49a6a', hairStyle: 'messy', hairHex: '#3f2718', outfitStyle: 'combat_vest', primaryHex: '#166534', secondaryHex: '#1c1917', accentHex: '#22c55e', stance: 'brawler', genderFrame: 'masculine' },
    ),
    makeStudent(
      33, 'prof_jack', 'Prof. Jack', 28,
      'Descontraído, provocador, genial e absolutamente confiante em batalha.',
      'Professor lendário da Academia Nexus. Nascido com a combinação impossível do Ilimitado e dos Seis Olhos, usa uma venda escura para conter a sobrecarga sensorial enquanto manipula o espaço infinito com facilidade.',
      'ilimitado_seis_olhos',
      { arrogance: 0.78, caution: 0.35, honor: 0.72, creativityBias: 0.95, patience: 0.76, recklessness: 0.32 },
      { forcaFisica: 76, velocidade: 88, agilidade: 90, resistencia: 82, durabilidade: 78, inteligencia: 96, inteligenciaCombate: 96, reflexos: 95, precisao: 96, energia: 96, controleEnergetico: 99, dominioPoder: 95, criatividade: 92, coragem: 92, disciplina: 82, agressividade: 62, autocontrole: 94, adaptacao: 90, experienciaCombate: 94, determinacao: 90 },
      { height: 1.9, shoulderWidth: 1.04, buildBulk: 0.94, skinHex: '#f1d3be', hairStyle: 'spiky', hairHex: '#f8fafc', outfitStyle: 'tactical_coat', primaryHex: '#0f172a', secondaryHex: '#090d16', accentHex: '#38bdf8', stance: 'poised', genderFrame: 'masculine' },
      'Professor',
    ),
    makeStudent(
      34, 'lee_oito_portoes', 'Lee', 19,
      'Esforçado, ardente, honrado e incansável até o último batimento.',
      'Um prodígio do esforço puro com cabelo tigela brilhante, sobrancelhas grossas e macacão verde de treino. Sem depender de truques à distância, abre os Oito Portões Internos em plena luta para atingir velocidade e poder sobre-humanos ao custo da própria vida.',
      'oito_portoes',
      { arrogance: 0.08, caution: 0.22, honor: 0.98, creativityBias: 0.56, patience: 0.45, recklessness: 0.82 },
      { forcaFisica: 84, velocidade: 88, agilidade: 92, resistencia: 86, durabilidade: 74, inteligencia: 62, inteligenciaCombate: 84, reflexos: 88, precisao: 82, energia: 72, controleEnergetico: 70, dominioPoder: 84, criatividade: 60, coragem: 98, disciplina: 96, agressividade: 80, autocontrole: 74, adaptacao: 76, experienciaCombate: 78, determinacao: 99 },
      { height: 1.72, shoulderWidth: 0.98, buildBulk: 0.95, skinHex: '#e6b894', hairStyle: 'bowl_cut', hairHex: '#0b0d12', outfitStyle: 'tracksuit', primaryHex: '#15803d', secondaryHex: '#15803d', accentHex: '#dc2626', stance: 'martial', genderFrame: 'masculine' },
      'Aluno',
    ),
    makeStudent(
      35, 'vilao_mahoraga', 'Malakor', 26,
      'Arrogante, calculista, intimidador, confiante e estrategista implacável.',
      'Combate corporal letal aliado à Adaptação Evolutiva. Quanto mais dano recebe, mais forte, resistente e perigoso seu organismo se torna — culminando na Reafirmação Suprema (3,80 m, quatro braços e lâminas ósseas nos cotovelos) quando sua primeira barra de vida é destruída.',
      'mahoraga_adaptacao',
      { arrogance: 0.86, caution: 0.48, honor: 0.12, creativityBias: 0.82, patience: 0.78, recklessness: 0.44 },
      { forcaFisica: 88, velocidade: 80, agilidade: 78, resistencia: 90, durabilidade: 90, inteligencia: 88, inteligenciaCombate: 92, reflexos: 86, precisao: 84, energia: 88, controleEnergetico: 84, dominioPoder: 90, criatividade: 82, coragem: 92, disciplina: 80, agressividade: 84, autocontrole: 80, adaptacao: 99, experienciaCombate: 90, determinacao: 94 },
      { height: 1.92, shoulderWidth: 1.14, buildBulk: 1.08, skinHex: '#f3d9c6', hairStyle: 'spiky', hairHex: '#0c0c12', eyeHex: '#dc2626', outfitStyle: 'tactical_coat', primaryHex: '#15121d', secondaryHex: '#581c87', accentHex: '#dc2626', stance: 'martial', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      36, 'brutus_colosso', 'Brutus', 21,
      'Imponente, teimoso, protetor e orgulhoso da própria força física.',
      'Nascido com fibras musculares hiper-reativas, Brutus consegue expandir os músculos e o próprio corpo continuamente no calor da luta, ficando gigantesco, muito mais forte e resistente, ainda que cada vez mais lento.',
      'hipertrofia_colossal',
      { arrogance: 0.44, caution: 0.24, honor: 0.74, creativityBias: 0.42, patience: 0.46, recklessness: 0.72 },
      { forcaFisica: 88, velocidade: 52, agilidade: 48, resistencia: 88, durabilidade: 90, inteligencia: 58, inteligenciaCombate: 72, reflexos: 58, precisao: 64, energia: 74, controleEnergetico: 64, dominioPoder: 80, criatividade: 52, coragem: 92, disciplina: 72, agressividade: 82, autocontrole: 60, adaptacao: 66, experienciaCombate: 70, determinacao: 90 },
      { height: 1.88, shoulderWidth: 1.22, buildBulk: 1.24, skinHex: '#c88d65', hairStyle: 'buzz', hairHex: '#271c15', outfitStyle: 'combat_vest', primaryHex: '#9a3412', secondaryHex: '#1c1917', accentHex: '#f97316', stance: 'brawler', genderFrame: 'masculine' },
      'Aluno',
    ),
    makeStudent(
      37, 'lucio_jonatham', 'Lucio Jonatham', 18,
      'Maluco, hiperativo, risonho, caótico e obcecado por lutas em alta velocidade.',
      'Aluno completamente imprevisível da Academia Nexus, conhecido por seu sorriso insano repleto de dentes hiper afiados como lâminas de tubarão e por disparar rajadas de golpes tão rápidos que confundem até veteranos.',
      'frenesi_presas',
      { arrogance: 0.62, caution: 0.08, honor: 0.22, creativityBias: 0.82, patience: 0.08, recklessness: 0.94 },
      { forcaFisica: 72, velocidade: 94, agilidade: 92, resistencia: 68, durabilidade: 66, inteligencia: 64, inteligenciaCombate: 78, reflexos: 90, precisao: 82, energia: 76, controleEnergetico: 72, dominioPoder: 82, criatividade: 84, coragem: 94, disciplina: 28, agressividade: 96, autocontrole: 20, adaptacao: 80, experienciaCombate: 68, determinacao: 88 },
      { height: 1.74, shoulderWidth: 0.94, buildBulk: 0.9, skinHex: '#e6c5b0', hairStyle: 'spiky', hairHex: '#18101c', outfitStyle: 'hoodie_tech', primaryHex: '#991b1b', secondaryHex: '#111827', accentHex: '#facc15', stance: 'agile', genderFrame: 'masculine' },
      'Aluno',
    ),
    makeStudent(
      38, 'morkai', 'Morkai', 18,
      'Sério, confiante, estratégico e profundamente ligado ao seu Kaiju elétrico.',
      'Aluno da Academia Nexus de 1,70 m com cabelo loiro estilo Mod Cut, olhos castanhos e jaqueta roxa com o emblema N. Invoca um Kaiju reptiliano elétrico (armadura negra, fissuras laranja neon e espinhos cristalinos roxos) que passa por 5 evoluções permanentes (0,30 m até 3,40 m no Nv.75) e desperta a Mega Evolução de 4,50 m durante o combate no Nv.80.',
      'vinculo_kaiju',
      { arrogance: 0.26, caution: 0.42, honor: 0.84, creativityBias: 0.8, patience: 0.64, recklessness: 0.44 },
      { forcaFisica: 70, velocidade: 76, agilidade: 78, resistencia: 82, durabilidade: 78, inteligencia: 84, inteligenciaCombate: 86, reflexos: 80, precisao: 82, energia: 90, controleEnergetico: 86, dominioPoder: 90, criatividade: 82, coragem: 90, disciplina: 80, agressividade: 74, autocontrole: 78, adaptacao: 84, experienciaCombate: 74, determinacao: 94 },
      { height: 1.7, shoulderWidth: 0.98, buildBulk: 0.94, skinHex: '#dda67c', hairStyle: 'messy', hairHex: '#e3b04b', outfitStyle: 'tactical_coat', primaryHex: '#4d1d82', secondaryHex: '#15121C', accentHex: '#D54AFF', stance: 'poised', genderFrame: 'masculine' },
      'Aluno',
    ),
    {
      ...makeStudent(
        39, 'mistushi', 'Mistushi', 18,
        'Adaptativo, intenso, disciplinado e estrategista sob o peso de dois espíritos opostos.',
        'Aluno da Academia Nexus de 1,78 m com cabelo preto arrepiado de mecha branca, olhos castanhos avermelhados e uniforme roxo. Portador do Vínculo Pactual (Transformação Espiritual), alterna estrategicamente entre o Pacto Demoníaco e o Pacto Angelical dentro do limite rígido de 4 transformações por dia.',
        'vinculo_pactual',
        { arrogance: 0.34, caution: 0.54, honor: 0.78, creativityBias: 0.84, patience: 0.62, recklessness: 0.42 },
        { forcaFisica: 78, velocidade: 80, agilidade: 82, resistencia: 80, durabilidade: 78, inteligencia: 84, inteligenciaCombate: 88, reflexos: 84, precisao: 82, energia: 86, controleEnergetico: 86, dominioPoder: 88, criatividade: 84, coragem: 88, disciplina: 82, agressividade: 74, autocontrole: 80, adaptacao: 92, experienciaCombate: 76, determinacao: 90 },
        { height: 1.78, shoulderWidth: 1.0, buildBulk: 0.96, skinHex: '#e3ab82', hairStyle: 'spiky', hairHex: '#1a1622', outfitStyle: 'tactical_coat', primaryHex: '#4d1d82', secondaryHex: '#15121c', accentHex: '#ef4444', stance: 'poised', genderFrame: 'masculine' },
        'Aluno',
      ),
      pactChargesRemaining: 4,
      pactChargesDay: 1,
    },
    {
      ...makeStudent(
        40, 'maike', 'Maike', 17,
        'Extremamente tímido, atrapalhado, inseguro e gentil — mas hospeda a entidade ancestral Nhar\'Zul.',
        'Ingressou na Academia Nexus sem apresentar nenhum poder, dependendo apenas de suas capacidades físicas básicas enquanto tropeçava nos treinos. Ao atingir o Nível 10, desperta o Domínio Dimensional (raridade ???), uma ligação misteriosa com uma dimensão particular habitada pela entidade ancestral Nhar\'Zul. No Nível 100, liberta a Possessão Suprema e transforma seu próprio corpo no Titã do Vazio de 5 metros.',
        'dominio_dimensional',
        { arrogance: 0.04, caution: 0.92, honor: 0.9, creativityBias: 0.72, patience: 0.78, recklessness: 0.08 },
        { forcaFisica: 54, velocidade: 62, agilidade: 66, resistencia: 64, durabilidade: 62, inteligencia: 76, inteligenciaCombate: 64, reflexos: 72, precisao: 62, energia: 84, controleEnergetico: 72, dominioPoder: 86, criatividade: 80, coragem: 48, disciplina: 66, agressividade: 24, autocontrole: 70, adaptacao: 82, experienciaCombate: 44, determinacao: 88 },
        { height: 1.75, shoulderWidth: 0.96, buildBulk: 0.92, skinHex: '#e6b89c', hairStyle: 'shoulder_wave', hairHex: '#17141e', outfitStyle: 'tracksuit', primaryHex: '#245b32', secondaryHex: '#12351f', accentHex: '#a000ff', stance: 'defensive', genderFrame: 'masculine' },
        'Aluno',
      ),
      maikeInventory: [...DEFAULT_MAIKE_INVENTORY_IDS],
    },
    {
      ...makeStudent(
        41, 'vx', 'VX', 20,
        'Extremamente inteligente, estratégico, confiante, competitivo e cheio de marra; domina os quatro elementos com postura segura.',
        'Seu nome real é Jonathan, mas todos na Academia Nexus o conhecem como VX. Aos 20 anos e com 1,92 m de físico atlético, ingressou já experiente no controle de Fogo, Água, Terra e Ar. Sua inteligência tática e estilo provocador criam uma amizade competitiva intensa com Clark Kenny, transformando cada treino em um duelo de respeito e rivalidade.',
        'controle_quatro_elementos',
        { arrogance: 0.72, caution: 0.56, honor: 0.74, creativityBias: 0.92, patience: 0.68, recklessness: 0.34 },
        { forcaFisica: 84, velocidade: 82, agilidade: 84, resistencia: 82, durabilidade: 80, inteligencia: 92, inteligenciaCombate: 94, reflexos: 86, precisao: 88, energia: 90, controleEnergetico: 90, dominioPoder: 92, criatividade: 90, coragem: 88, disciplina: 80, agressividade: 74, autocontrole: 84, adaptacao: 90, experienciaCombate: 86, determinacao: 90 },
        { height: 1.92, shoulderWidth: 1.16, buildBulk: 1.12, skinHex: '#dfb18d', hairStyle: 'messy', hairHex: '#12131a', outfitStyle: 'tactical_coat', primaryHex: '#f1f3f8', secondaryHex: '#16181f', accentHex: '#d91926', stance: 'poised', genderFrame: 'masculine' },
        'Aluno',
      ),
      skinId: 'uniforme_branco',
    },
    // =========================================================================
    // OS SEIS DEMÔNIOS PRIMORDIAIS E A ASCENSÃO DE NEXUS (#42 - #48)
    // =========================================================================
    makeStudent(
      42, 'gorath', 'Gorath', 999,
      'Silencioso, disciplinado, brutal e territorial.',
      'Demônio da Terra (3,20 m · 580 kg · Raridade Lendária). Criado por Malakor a partir de um núcleo telúrico artificial, Gorath possui corpo colossal de rocha viva, placas tectônicas, espinhos minerais e pedras orbitando seus antebraços. Luta como uma muralha inabalável capaz de erguer montanhas inteiras.',
      'nucleo_terra_primordial',
      { arrogance: 0.48, caution: 0.42, honor: 0.55, creativityBias: 0.62, patience: 0.82, recklessness: 0.34 },
      { forcaFisica: 95, velocidade: 30, agilidade: 34, resistencia: 100, durabilidade: 100, inteligencia: 65, inteligenciaCombate: 76, reflexos: 58, precisao: 72, energia: 84, controleEnergetico: 78, dominioPoder: 75, criatividade: 62, coragem: 96, disciplina: 92, agressividade: 84, autocontrole: 86, adaptacao: 68, experienciaCombate: 84, determinacao: 96 },
      { height: 3.20, shoulderWidth: 1.48, buildBulk: 1.52, skinHex: '#57483f', hairStyle: 'buzz', hairHex: '#2c2420', outfitStyle: 'combat_vest', primaryHex: '#6b5344', secondaryHex: '#2c2420', accentHex: '#f59e0b', stance: 'brawler', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      43, 'ignar', 'Ignar', 999,
      'Arrogante, agressivo, impetuoso e destrutivo.',
      'Demônio do Fogo (2,80 m · 210 kg · Raridade Lendária). Nascido de um núcleo piroclástico artificial forjado por Malakor, Ignar possui anatomia de obsidiana rachada por onde pulsa magma incandescente, chifres vulcânicos e aura flamejante contínua. Domina erupções, dragões de magma e o poder de um sol em miniatura.',
      'nucleo_fogo_primordial',
      { arrogance: 0.9, caution: 0.2, honor: 0.3, creativityBias: 0.72, patience: 0.24, recklessness: 0.84 },
      { forcaFisica: 85, velocidade: 80, agilidade: 76, resistencia: 75, durabilidade: 78, inteligencia: 70, inteligenciaCombate: 80, reflexos: 78, precisao: 78, energia: 96, controleEnergetico: 86, dominioPoder: 100, criatividade: 76, coragem: 92, disciplina: 56, agressividade: 98, autocontrole: 44, adaptacao: 72, experienciaCombate: 82, determinacao: 92 },
      { height: 2.80, shoulderWidth: 1.32, buildBulk: 1.28, skinHex: '#262124', hairStyle: 'spiky', hairHex: '#ff4500', outfitStyle: 'combat_vest', primaryHex: '#ff4500', secondaryHex: '#191416', accentHex: '#ffb703', stance: 'brawler', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      44, 'zephyros', 'Zephyros', 999,
      'Provocador, calculista, imprevisível e veloz.',
      'Demônio do Ar (2,65 m · 95 kg · Raridade Lendária). Formado por um núcleo barométrico artificial criado por Malakor, Zephyros combina musculatura aerodinâmica, chifres afilados, lâminas de ar nos antebraços e correntes atmosféricas vivas ao redor do corpo. Move-se além da barreira do som e transforma o próprio céu em arma.',
      'nucleo_ar_primordial',
      { arrogance: 0.82, caution: 0.56, honor: 0.35, creativityBias: 0.88, patience: 0.58, recklessness: 0.46 },
      { forcaFisica: 55, velocidade: 100, agilidade: 100, resistencia: 50, durabilidade: 52, inteligencia: 90, inteligenciaCombate: 92, reflexos: 98, precisao: 94, energia: 88, controleEnergetico: 90, dominioPoder: 85, criatividade: 90, coragem: 82, disciplina: 74, agressividade: 74, autocontrole: 78, adaptacao: 88, experienciaCombate: 84, determinacao: 86 },
      { height: 2.65, shoulderWidth: 1.12, buildBulk: 0.94, skinHex: '#cbd5e1', hairStyle: 'spiky', hairHex: '#7dd3fc', outfitStyle: 'tactical_coat', primaryHex: '#7dd3fc', secondaryHex: '#334155', accentHex: '#e0f2fe', stance: 'agile', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      45, 'thalass', 'Thalass', 999,
      'Paciente, frio, analítico e estrategista.',
      'Demônio da Água (2,95 m · 280 kg · Raridade Lendária). Concebido por Malakor com um núcleo abissal pressurizado, Thalass exibe corpo musculoso revestido de escamas oceânicas escuras, guelras funcionais, membranas aquáticas e reflexos úmidos. Calcula cada movimento com frieza absoluta e comanda leviatãs das profundezas.',
      'nucleo_agua_primordial',
      { arrogance: 0.45, caution: 0.78, honor: 0.48, creativityBias: 0.86, patience: 0.94, recklessness: 0.14 },
      { forcaFisica: 75, velocidade: 75, agilidade: 78, resistencia: 85, durabilidade: 86, inteligencia: 95, inteligenciaCombate: 95, reflexos: 84, precisao: 90, energia: 90, controleEnergetico: 92, dominioPoder: 85, criatividade: 88, coragem: 88, disciplina: 94, agressividade: 66, autocontrole: 96, adaptacao: 90, experienciaCombate: 88, determinacao: 92 },
      { height: 2.95, shoulderWidth: 1.28, buildBulk: 1.22, skinHex: '#1e4255', hairStyle: 'slick_back', hairHex: '#0284c7', outfitStyle: 'tactical_coat', primaryHex: '#0284c7', secondaryHex: '#082f49', accentHex: '#38bdf8', stance: 'poised', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      46, 'raikron', 'Raikron', 999,
      'Competitivo, impaciente, elétrico e ultraveloz.',
      'Demônio do Raio (2,75 m · 180 kg · Raridade Lendária). Gerado por Malakor através de um núcleo de plasma de alta voltagem, Raikron possui musculatura branco-enegrecida percorrida por linhas condutoras e chifres elétricos que crepitam com raios brancos, azuis e violetas. Vive pela emoção da velocidade absoluta.',
      'nucleo_raio_primordial',
      { arrogance: 0.76, caution: 0.24, honor: 0.52, creativityBias: 0.8, patience: 0.18, recklessness: 0.74 },
      { forcaFisica: 80, velocidade: 100, agilidade: 98, resistencia: 65, durabilidade: 66, inteligencia: 80, inteligenciaCombate: 88, reflexos: 98, precisao: 90, energia: 94, controleEnergetico: 92, dominioPoder: 95, criatividade: 84, coragem: 92, disciplina: 64, agressividade: 90, autocontrole: 56, adaptacao: 84, experienciaCombate: 86, determinacao: 90 },
      { height: 2.75, shoulderWidth: 1.24, buildBulk: 1.12, skinHex: '#e2e8f0', hairStyle: 'spiky', hairHex: '#a855f7', outfitStyle: 'combat_vest', primaryHex: '#a855f7', secondaryHex: '#18181b', accentHex: '#38bdf8', stance: 'agile', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      47, 'sylvar', 'Sylvar', 999,
      'Inteligente, calmo, indiferente e implacável.',
      'Demônio da Planta (2,90 m · 240 kg · Raridade Lendária). Moldado por Malakor a partir de um núcleo botânico ancestral, Sylvar possui corpo de madeira pálida e osso vegetal marcado por faixas negras, galhos brotando das órbitas oculares, braço esquerdo formado por raízes negras entrelaçadas e uma flor vermelha fechada no ombro esquerdo capaz de liberar o Apocalipse Natural.',
      'nucleo_planta_primordial',
      { arrogance: 0.36, caution: 0.74, honor: 0.58, creativityBias: 0.94, patience: 0.96, recklessness: 0.12 },
      { forcaFisica: 85, velocidade: 55, agilidade: 60, resistencia: 90, durabilidade: 92, inteligencia: 100, inteligenciaCombate: 96, reflexos: 80, precisao: 92, energia: 94, controleEnergetico: 96, dominioPoder: 90, criatividade: 96, coragem: 92, disciplina: 96, agressividade: 62, autocontrole: 98, adaptacao: 94, experienciaCombate: 90, determinacao: 96 },
      { height: 2.90, shoulderWidth: 1.30, buildBulk: 1.24, skinHex: '#ece8df', hairStyle: 'buzz', hairHex: '#3b2b1d', outfitStyle: 'tunic_layered', primaryHex: '#16a34a', secondaryHex: '#ece8df', accentHex: '#dc2626', stance: 'poised', genderFrame: 'masculine' },
      'Vilão',
    ),
    makeStudent(
      48, 'nexus', 'Nexus', 999,
      'Extremamente inteligente, dominante, calculista, independente e impiedoso.',
      'Demônio da Convergência — AMEAÇA DE CLASSE ABSOLUTA (4,20 m · 850 kg · Raridade Absoluta). Fusão permanente e consciente dos Seis Demônios Primordiais. Rejeita a autoridade de Malakor e de qualquer ser vivo. Com seis chifres elementais, membros assimétricos e seis esferas orbitais vivas nas costas, domina Terra, Fogo, Ar, Água, Raio e Planta em perfeição absoluta.',
      'convergencia_primordial',
      { arrogance: 0.88, caution: 0.66, honor: 0.4, creativityBias: 1.0, patience: 0.86, recklessness: 0.25 },
      { forcaFisica: 100, velocidade: 100, agilidade: 100, resistencia: 100, durabilidade: 100, inteligencia: 100, inteligenciaCombate: 100, reflexos: 100, precisao: 100, energia: 100, controleEnergetico: 100, dominioPoder: 100, criatividade: 100, coragem: 100, disciplina: 100, agressividade: 92, autocontrole: 98, adaptacao: 100, experienciaCombate: 100, determinacao: 100 },
      { height: 4.20, shoulderWidth: 1.65, buildBulk: 1.58, skinHex: '#27272a', hairStyle: 'spiky', hairHex: '#f59e0b', outfitStyle: 'combat_vest', primaryHex: '#f59e0b', secondaryHex: '#111827', accentHex: '#c084fc', stance: 'poised', genderFrame: 'masculine' },
      'Vilão',
    ),
  ];
}

export function getXpRequiredForNextLevel(rank: StudentRecord['rank'], rankLevel: number): number {
  const rankIdx = getRankIndex(rank);
  return Math.round(100 + rankIdx * 140 + (rankLevel - 1) * 35);
}

export function getXpRequiredForCharacterLevel(level: number): number {
  return Math.round(70 + (level - 1) * 45);
}

/**
 * Applies battle/training XP gradually to BOTH Character Level (unlocking new martial moves & power skills)
 * and Academy Rank (F -> EX). Winning fights makes the student visibly stronger and unlocks new attacks!
 */
export function applyProgression(
  student: StudentRecord,
  xpGain: number,
  powerXpGain: number,
  focusStat?: keyof StudentAttributes,
): { updated: StudentRecord; rankedUp: boolean; leveledUp: boolean; report: LevelUpReport } {
  const power = getPowerById(student.powerId);
  const oldLevel = student.level || 1;
  const oldMartialSet = new Set(getUnlockedMartialMoves(oldLevel).map((m) => m.name));
  const oldTechSet = new Set(getUnlockedTechniques(power, student.rank, oldLevel).map((t) => t.name));

  let level = oldLevel;
  let levelXp = (student.levelXp || 0) + xpGain;
  let xp = student.xp + xpGain;
  let powerXp = student.powerXp + powerXpGain;
  let rank = student.rank;
  let rankLevel = student.rankLevel;
  let rankedUp = false;
  let leveledUp = false;
  let levelUpsCount = 0;

  const attrs: StudentAttributes = { ...student.attributes };

  // 1. Character Level progression (fast, rewarding growth per victory!)
  let levelGuard = 0;
  while (levelGuard < 5 && level < 100) {
    levelGuard++;
    const needLvl = getXpRequiredForCharacterLevel(level);
    if (levelXp < needLvl) break;
    levelXp -= needLvl;
    level += 1;
    levelUpsCount += 1;
    leveledUp = true;

    // Noticeable combat growth on each Level Up
    const levelBoostKeys: (keyof StudentAttributes)[] = [
      'forcaFisica',
      'velocidade',
      'durabilidade',
      'energia',
      'dominioPoder',
      'inteligenciaCombate',
      'reflexos',
      focusStat || 'determinacao',
    ];
    for (const k of levelBoostKeys) {
      attrs[k] = Math.min(100, attrs[k] + 2);
    }
  }

  // 2. Academy Rank progression (F -> EX, 10 levels each)
  let guard = 0;
  while (guard < 5) {
    guard++;
    const needed = getXpRequiredForNextLevel(rank, rankLevel);
    if (xp < needed) break;
    if (rank === 'EX' && rankLevel >= 10) {
      xp = needed;
      break;
    }
    xp -= needed;
    rankLevel += 1;
    if (rankLevel > 10) {
      const idx = getRankIndex(rank);
      if (idx < RANK_ORDER.length - 1) {
        rank = RANK_ORDER[idx + 1];
        rankLevel = 1;
        rankedUp = true;
      } else {
        rankLevel = 10;
      }
    }

    const boostKeys: (keyof StudentAttributes)[] = [
      'dominioPoder',
      'controleEnergetico',
      'experienciaCombate',
      'inteligenciaCombate',
      focusStat || 'determinacao',
    ];
    for (const k of boostKeys) {
      attrs[k] = Math.min(100, attrs[k] + (rankedUp ? 2 : 1));
    }
  }

  // Power mastery slowly grows from power usage
  if (powerXp >= 75) {
    const masterySteps = Math.floor(powerXp / 75);
    powerXp = powerXp % 75;
    attrs.dominioPoder = Math.min(100, attrs.dominioPoder + masterySteps);
  }

  if (focusStat && !leveledUp && Math.random() < 0.65) {
    attrs[focusStat] = Math.min(100, attrs[focusStat] + 1);
  }

  const newMartialMoves = getUnlockedMartialMoves(level)
    .map((m) => m.name)
    .filter((name) => !oldMartialSet.has(name));
  const newPowerTechs = getUnlockedTechniques(power, rank, level)
    .map((t) => t.name)
    .filter((name) => !oldTechSet.has(name));

  const unlockedMoves = [...newMartialMoves, ...newPowerTechs];
  const statBonusSummary =
    levelUpsCount > 0
      ? `+${levelUpsCount * 2} em Força, Velocidade, Durabilidade, Energia e Domínio`
      : '+Experiência de combate e domínio do poder';

  return {
    updated: {
      ...student,
      level,
      levelXp,
      xp,
      powerXp,
      rank,
      rankLevel,
      attributes: attrs,
    },
    rankedUp,
    leveledUp,
    report: {
      studentId: student.id,
      studentName: student.name,
      oldLevel,
      newLevel: level,
      xpGained: xpGain,
      rankedUp,
      newRank: rank,
      unlockedMoves,
      statBonusSummary,
    },
  };
}

/**
 * Manually levels up a chosen student by `levelsToGain` (1..100), granting full stat growth,
 * rank XP, and reporting all newly unlocked martial moves and awakening techniques.
 */
export function levelUpStudent(
  student: StudentRecord,
  levelsToGain = 1,
): { updated: StudentRecord; unlockedMoves: string[]; oldLevel: number; newLevel: number } {
  const safeLevels = Math.max(1, Math.min(99, Math.floor(levelsToGain)));
  const oldLevel = student.level || 1;
  let current = student;
  const unlockedSet = new Set<string>();

  for (let i = 0; i < safeLevels; i++) {
    if ((current.level || 1) >= 100) break;
    const needed = Math.max(
      1,
      getXpRequiredForCharacterLevel(current.level || 1) - (current.levelXp || 0),
    );
    const { updated, report } = applyProgression(current, needed, 35, 'dominioPoder');
    current = updated;
    for (const move of report.unlockedMoves) {
      unlockedSet.add(move);
    }
  }

  return {
    updated: current,
    unlockedMoves: Array.from(unlockedSet),
    oldLevel,
    newLevel: current.level || 1,
  };
}

let cachedInitialById: Map<string, StudentRecord> | null = null;
function getInitialStudentBaseline(studentId: string): StudentRecord | undefined {
  if (!cachedInitialById) {
    cachedInitialById = new Map(createInitialStudents().map((s) => [s.id, s]));
  }
  return cachedInitialById.get(studentId);
}

/**
 * Manually lowers a student's level by `levelsToRemove` (or resets to Lv.1 if `resetToOne` is true),
 * cleanly reversing level-up stat bonuses down to the student's original baseline attributes and rank.
 */
export function levelDownStudent(
  student: StudentRecord,
  levelsToRemove = 1,
  resetToOne = false,
): { updated: StudentRecord; oldLevel: number; newLevel: number } {
  const oldLevel = student.level || 1;
  const targetLevel = resetToOne ? 1 : Math.max(1, oldLevel - Math.max(1, Math.floor(levelsToRemove)));
  const baseline = getInitialStudentBaseline(student.id);

  if (targetLevel <= 1) {
    return {
      updated: {
        ...student,
        level: 1,
        levelXp: 0,
        xp: 0,
        powerXp: 0,
        rank: 'F',
        rankLevel: 1,
        attributes: baseline ? { ...baseline.attributes } : { ...student.attributes },
      },
      oldLevel,
      newLevel: 1,
    };
  }

  // Rebuild cleanly from baseline + (targetLevel - 1) level-ups so stats & rank stay perfectly proportional!
  if (baseline) {
    const baseClone: StudentRecord = {
      ...student,
      level: 1,
      levelXp: 0,
      xp: 0,
      powerXp: 0,
      rank: 'F',
      rankLevel: 1,
      attributes: { ...baseline.attributes },
    };
    const { updated } = levelUpStudent(baseClone, targetLevel - 1);
    return {
      updated,
      oldLevel,
      newLevel: updated.level || targetLevel,
    };
  }

  const removed = Math.max(0, oldLevel - targetLevel);
  const attrs: StudentAttributes = { ...student.attributes };
  const levelBoostKeys: (keyof StudentAttributes)[] = [
    'forcaFisica',
    'velocidade',
    'durabilidade',
    'energia',
    'dominioPoder',
    'inteligenciaCombate',
    'reflexos',
    'determinacao',
  ];
  for (const k of levelBoostKeys) {
    attrs[k] = Math.max(20, attrs[k] - removed * 2);
  }
  return {
    updated: {
      ...student,
      level: targetLevel,
      levelXp: 0,
      attributes: attrs,
    },
    oldLevel,
    newLevel: targetLevel,
  };
}

export function rerollAllStudentPowers(students: StudentRecord[], useFull200Catalog = true): StudentRecord[] {
  return students.map((s) => {
    const rolled = rollRandomPower(!useFull200Catalog);
    return {
      ...s,
      powerId: rolled.id,
      powerXp: 0,
    };
  });
}

export function restoreOriginalPowers(students: StudentRecord[]): StudentRecord[] {
  return students.map((s) => ({
    ...s,
    powerId: s.defaultPowerId,
  }));
}

export function getStudentPowerRating(student: StudentRecord): number {
  const rankIdx = getRankIndex(student.rank);
  const a = student.attributes;
  const avgAttr =
    (a.forcaFisica +
      a.velocidade +
      a.agilidade +
      a.resistencia +
      a.durabilidade +
      a.inteligencia +
      a.inteligenciaCombate +
      a.reflexos +
      a.precisao +
      a.energia +
      a.controleEnergetico +
      a.dominioPoder +
      a.criatividade +
      a.coragem +
      a.disciplina +
      a.autocontrole +
      a.adaptacao +
      a.experienciaCombate +
      a.determinacao) /
    19;
  return Math.round(avgAttr * 10 + (student.level - 1) * 45 + rankIdx * 120 + student.rankLevel * 12);
}

export const TOURNAMENT_WISH_OPTIONS: TournamentWishOption[] = [
  {
    id: 'level_up',
    title: 'Subir +1 Nível',
    effectLabel: '+1 Nível · Atributos · Novos Golpes',
    description: 'Avança imediatamente 1 nível completo, fortalecendo status e liberando novos golpes.',
  },
  {
    id: 'strength',
    title: 'Mais Força Física',
    effectLabel: '+8 Força · +3 Agressividade',
    description: 'Amplia drasticamente o impacto dos golpes corpo a corpo e arremessos.',
  },
  {
    id: 'resistance',
    title: 'Mais Resistência',
    effectLabel: '+8 Resistência · +5 Energia',
    description: 'Aumenta o fôlego em lutas longas e amplia a reserva energética para poderes.',
  },
  {
    id: 'defense',
    title: 'Mais Defesa',
    effectLabel: '+8 Durabilidade · +5 Autocontrole',
    description: 'Fortalece a guarda, aumenta a vida máxima e reduz o dano recebido.',
  },
  {
    id: 'speed',
    title: 'Mais Velocidade',
    effectLabel: '+6 Velocidade · +5 Agilidade · +5 Reflexos',
    description: 'Melhora movimentação na arena, esquivas perfeitas e contra-ataques.',
  },
  {
    id: 'power_mastery',
    title: 'Domínio do Poder',
    effectLabel: '+8 Domínio · +6 Controle Energético',
    description: 'Potencializa as técnicas do Despertar e reduz o desperdício de energia.',
  },
];

export function getChampionPreferredWish(student: StudentRecord): {
  wishId: TournamentWishId;
  speech: string;
} {
  const a = student.attributes;
  if (a.forcaFisica >= 70 && a.forcaFisica >= a.durabilidade) {
    return {
      wishId: 'strength',
      speech:
        '“Diretor, venci o Grande Torneio! Como recompensa, peço um treinamento extremo para aumentar ainda mais minha Força Física!”',
    };
  }
  if (a.durabilidade < 58) {
    return {
      wishId: 'defense',
      speech:
        '“A vitória foi dura... Meu pedido como campeão é reforçar minha Defesa e Durabilidade para suportar qualquer adversário!”',
    };
  }
  if (a.resistencia < 60) {
    return {
      wishId: 'resistance',
      speech:
        '“Quero aguentar batalhas ainda maiores sem recuar. Peço para aumentar minha Resistência e fôlego de combate!”',
    };
  }
  if (a.dominioPoder >= 72) {
    return {
      wishId: 'power_mastery',
      speech:
        '“Sinto meu Despertar pronto para o próximo estágio. Peço acesso à câmara especial para elevar meu Domínio do Poder!”',
    };
  }
  return {
    wishId: 'level_up',
    speech:
      '“Conquistei o topo da Academia Nexus! Como pedido de campeão, quero subir +1 Nível imediatamente e dominar novos golpes!”',
  };
}

export function applyTournamentWish(
  student: StudentRecord,
  wishId: TournamentWishId,
): { updated: StudentRecord; summary: string; unlockedMoves: string[] } {
  if (wishId === 'level_up') {
    const needed = getXpRequiredForCharacterLevel(student.level || 1);
    const { updated, report } = applyProgression(student, needed, 40, 'determinacao');
    const unlockedText =
      report.unlockedMoves.length > 0
        ? ` · Novos golpes: ${report.unlockedMoves.join(', ')}`
        : '';
    return {
      updated,
      summary: `Pedido atendido: Subiu para Nível ${updated.level} (+2 em 8 atributos)${unlockedText}`,
      unlockedMoves: report.unlockedMoves,
    };
  }

  const attrs: StudentAttributes = { ...student.attributes };
  let summary = '';

  switch (wishId) {
    case 'strength':
      attrs.forcaFisica = Math.min(100, attrs.forcaFisica + 8);
      attrs.agressividade = Math.min(100, attrs.agressividade + 3);
      summary = `Pedido atendido: Força Física +8 (agora ${attrs.forcaFisica}) e Agressividade +3`;
      break;
    case 'resistance':
      attrs.resistencia = Math.min(100, attrs.resistencia + 8);
      attrs.energia = Math.min(100, attrs.energia + 5);
      summary = `Pedido atendido: Resistência +8 (agora ${attrs.resistencia}) e Energia +5`;
      break;
    case 'defense':
      attrs.durabilidade = Math.min(100, attrs.durabilidade + 8);
      attrs.autocontrole = Math.min(100, attrs.autocontrole + 5);
      summary = `Pedido atendido: Defesa/Durabilidade +8 (agora ${attrs.durabilidade}) e Autocontrole +5`;
      break;
    case 'speed':
      attrs.velocidade = Math.min(100, attrs.velocidade + 6);
      attrs.agilidade = Math.min(100, attrs.agilidade + 5);
      attrs.reflexos = Math.min(100, attrs.reflexos + 5);
      summary = `Pedido atendido: Velocidade +6 (${attrs.velocidade}), Agilidade +5 e Reflexos +5`;
      break;
    case 'power_mastery':
      attrs.dominioPoder = Math.min(100, attrs.dominioPoder + 8);
      attrs.controleEnergetico = Math.min(100, attrs.controleEnergetico + 6);
      summary = `Pedido atendido: Domínio do Poder +8 (${attrs.dominioPoder}) e Controle Energético +6`;
      break;
  }

  return {
    updated: {
      ...student,
      attributes: attrs,
    },
    summary,
    unlockedMoves: [],
  };
}
