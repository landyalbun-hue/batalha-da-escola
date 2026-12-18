import { RankLetter } from '../types/game';
import {
  ClassSubjectDef,
  DynamicEventDef,
  GiftItemDef,
  IslandSpotDef,
  IslandSpotId,
  KnowledgeCategoryId,
  StoryMissionDef,
  UnlockableTechniqueDef,
} from './storyTypes';

export const RANK_ORDER: RankLetter[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'EX'];

export const RANK_REQUIREMENTS: Record<
  RankLetter,
  {
    minLevel: number;
    minKnowledgeAvg: number;
    minMastery: number;
    minMissions: number;
    minReputation: number;
    examOpponentId: string;
  }
> = {
  F: { minLevel: 1, minKnowledgeAvg: 0, minMastery: 0, minMissions: 0, minReputation: 0, examOpponentId: 'enzo_ribeiro' },
  E: { minLevel: 3, minKnowledgeAvg: 8, minMastery: 12, minMissions: 1, minReputation: 25, examOpponentId: 'diego_lopes' },
  D: { minLevel: 6, minKnowledgeAvg: 16, minMastery: 22, minMissions: 3, minReputation: 65, examOpponentId: 'miguel_torres' },
  C: { minLevel: 10, minKnowledgeAvg: 26, minMastery: 34, minMissions: 5, minReputation: 120, examOpponentId: 'victor_almeida' },
  B: { minLevel: 15, minKnowledgeAvg: 38, minMastery: 46, minMissions: 8, minReputation: 200, examOpponentId: 'helena_vasconcelos' },
  A: { minLevel: 22, minKnowledgeAvg: 52, minMastery: 58, minMissions: 12, minReputation: 310, examOpponentId: 'william_duarte' },
  S: { minLevel: 32, minKnowledgeAvg: 66, minMastery: 70, minMissions: 16, minReputation: 460, examOpponentId: 'arthur_montenegro' },
  SS: { minLevel: 45, minKnowledgeAvg: 78, minMastery: 80, minMissions: 20, minReputation: 650, examOpponentId: 'vx' },
  SSS: { minLevel: 62, minKnowledgeAvg: 88, minMastery: 90, minMissions: 25, minReputation: 900, examOpponentId: 'morkai' },
  EX: { minLevel: 80, minKnowledgeAvg: 95, minMastery: 96, minMissions: 30, minReputation: 1200, examOpponentId: 'prof_jack' },
};

export const KNOWLEDGE_LABELS: Record<KnowledgeCategoryId, string> = {
  geral: 'Conhecimento Geral',
  proprioPoder: 'Domínio do Próprio Poder',
  combate: 'Conhecimento de Combate',
  estrategico: 'Conhecimento Estratégico',
  cientifico: 'Conhecimento Científico',
  outrosPoderes: 'Análise de Outros Poderes',
};

export const ISLAND_SPOTS: IslandSpotDef[] = [
  {
    id: 'academia',
    name: 'Saguão Principal da Academia Nexus',
    shortName: 'Academia',
    category: 'academia',
    description: 'Edifício central da Academia Nexus com mural oficial de missões, quadro de avisos e ranking holográfico.',
    openHour: 6, closeHour: 23, travelMinutes: 5,
    campusAnchorId: 'torre_conselho', duelArenaId: 'patio_escola', accentHex: '#eab308',
    activities: [
      { id: 'check_board', label: 'Consultar Mural de Missões', minutes: 10, energyCost: 0, description: 'Verifica contratos e avisos oficiais.', kind: 'mission' },
      { id: 'observe_campus', label: 'Observar Fluxo de Alunos', minutes: 20, energyCost: 3, description: '+Conhecimento Geral e observação social.', kind: 'study' },
    ],
  },
  {
    id: 'salas_aula',
    name: 'Salas de Aula & Auditório',
    shortName: 'Salas de Aula',
    category: 'academia',
    description: 'Auditórios onde o Prof. Jack e instrutores ministram as 12 disciplinas teóricas e táticas.',
    openHour: 7, closeHour: 21, travelMinutes: 5,
    campusAnchorId: 'sala_aula', duelArenaId: 'campo_treinamento', accentHex: '#38bdf8',
    activities: [
      { id: 'attend_daily_class', label: 'Assistir Aula do Horário', minutes: 90, energyCost: 16, description: 'Ganha XP, Conhecimento e Domínio de Poder.', kind: 'class' },
      { id: 'review_notes', label: 'Revisar Caderno no Quadro', minutes: 35, energyCost: 8, description: '+Conhecimento Geral e Estratégico.', kind: 'study' },
    ],
  },
  {
    id: 'biblioteca',
    name: 'Biblioteca Central Nexus',
    shortName: 'Biblioteca',
    category: 'academia',
    description: 'Acervo silencioso sobre história dos despertos, tática avançada e teoria dos poderes.',
    openHour: 7, closeHour: 22, travelMinutes: 10,
    campusAnchorId: 'biblioteca_lab', duelArenaId: 'campo_treinamento', accentHex: '#2dd4bf',
    activities: [
      { id: 'deep_study', label: 'Estudo Intensivo de Teoria', minutes: 60, energyCost: 12, description: '+Conhecimento Geral e Científico.', kind: 'study' },
      { id: 'study_powers', label: 'Catalogar Fraquezas de Poderes', minutes: 50, energyCost: 10, description: '+Conhecimento de Outros Poderes.', kind: 'study' },
    ],
  },
  {
    id: 'laboratorio',
    name: 'Laboratório Científico & Pesquisa',
    shortName: 'Laboratório',
    category: 'academia',
    description: 'Equipamentos de medição energética, câmara magnética de Pedro L e bancadas científicas.',
    openHour: 8, closeHour: 22, travelMinutes: 10,
    campusAnchorId: 'biblioteca_lab', duelArenaId: 'industrial', accentHex: '#a855f7',
    activities: [
      { id: 'energy_calibration', label: 'Calibrar Fluxo Energético', minutes: 60, energyCost: 14, description: '+Domínio do Próprio Poder e Científico.', kind: 'train' },
    ],
  },
  {
    id: 'enfermaria',
    name: 'Enfermaria da Academia',
    shortName: 'Enfermaria',
    category: 'academia',
    description: 'Ala médica cuidada por Sofia Nakamura. Ideal para recuperação física e primeiros socorros.',
    openHour: 6, closeHour: 24, travelMinutes: 8,
    campusAnchorId: 'sala_aula', duelArenaId: 'campus_externo', accentHex: '#34d399',
    activities: [
      { id: 'medical_rest', label: 'Descanso & Recuperação', minutes: 45, energyCost: -28, description: 'Recupera +28 de Energia.', kind: 'rest' },
      { id: 'first_aid_practice', label: 'Praticar Primeiros Socorros', minutes: 45, energyCost: 8, description: '+Conhecimento Geral e Reputação.', kind: 'study' },
    ],
  },
  {
    id: 'refeitorio',
    name: 'Refeitório & Cantina',
    shortName: 'Refeitório',
    category: 'academia',
    description: 'Ponto de encontro movimentado nos horários de café, almoço e jantar.',
    openHour: 7, closeHour: 22, travelMinutes: 8,
    campusAnchorId: 'patio_central', duelArenaId: 'patio_escola', accentHex: '#fb923c',
    activities: [
      { id: 'nutritious_meal', label: 'Refeição Completa', minutes: 35, energyCost: -32, description: 'Restaura +32 de Energia e disposição.', kind: 'rest' },
    ],
  },
  {
    id: 'dormitorios',
    name: 'Dormitórios Alfa & Ômega',
    shortName: 'Dormitórios',
    category: 'academia',
    description: 'Alojamentos dos estudantes. Permitem dormir para avançar o dia e restaurar 100% da energia.',
    openHour: 0, closeHour: 24, travelMinutes: 10,
    campusAnchorId: 'dormitorio_alfa', duelArenaId: 'campus_externo', accentHex: '#60a5fa',
    activities: [
      { id: 'quick_nap', label: 'Cochilo Restaurador', minutes: 60, energyCost: -40, description: 'Recupera +40 de Energia.', kind: 'rest' },
      { id: 'sleep_night', label: 'Dormir até o Dia Seguinte (07:00)', minutes: 0, energyCost: -100, description: 'Restaura 100% da energia e avança o calendário.', kind: 'rest' },
    ],
  },
  {
    id: 'patio',
    name: 'Pátio Central da Academia',
    shortName: 'Pátio',
    category: 'academia',
    description: 'Praça aberta diante do edifício principal, ponto de encontros, conversas e treinos leves.',
    openHour: 6, closeHour: 23, travelMinutes: 5,
    campusAnchorId: 'patio_central', duelArenaId: 'patio_escola', accentHex: '#f59e0b',
    activities: [
      { id: 'socialize_yard', label: 'Circular e Socializar', minutes: 30, energyCost: 4, description: 'Aumenta afinidade leve com alunos presentes.', kind: 'social' },
    ],
  },
  {
    id: 'arena',
    name: 'Arena Oficial Nexus',
    shortName: 'Arena',
    category: 'combate',
    description: 'Estádio principal de duelos supervisionados, exames de promoção e torneios periódicos.',
    openHour: 7, closeHour: 22, travelMinutes: 12,
    campusAnchorId: 'arena_estadio', duelArenaId: 'grand_tournament', accentHex: '#ef4444',
    activities: [
      { id: 'arena_drill', label: 'Treino de Combate Tático', minutes: 60, energyCost: 18, description: '+XP, +Conhecimento de Combate e +Domínio.', kind: 'train' },
    ],
  },
  {
    id: 'academia_fisica',
    name: 'Academia de Treinamento Físico',
    shortName: 'Treino Físico',
    category: 'combate',
    description: 'Ginásio de força, ringue de boxe e circuito de velocidade frequentado por Clark, VX, Lee e Pedro L.',
    openHour: 6, closeHour: 22, travelMinutes: 10,
    campusAnchorId: 'arena_estadio', duelArenaId: 'campo_treinamento', accentHex: '#f97316',
    activities: [
      { id: 'physical_circuit', label: 'Circuito de Força & Boxe', minutes: 60, energyCost: 20, description: '+XP e +Resistência / Força Física.', kind: 'train' },
    ],
  },
  {
    id: 'jardim',
    name: 'Jardim Botânico da Academia',
    shortName: 'Jardim',
    category: 'natureza',
    description: 'Recanto silencioso repleto de flores e ervas medicinais cuidado por Clara e frequentado por Luna.',
    openHour: 6, closeHour: 21, travelMinutes: 10,
    campusAnchorId: 'patio_central', duelArenaId: 'campus_externo', accentHex: '#4ade80',
    activities: [
      { id: 'garden_calm', label: 'Meditação & Controle Emocional', minutes: 40, energyCost: -18, description: 'Recupera +18 Energia e aumenta autocontrole.', kind: 'rest' },
    ],
  },
  {
    id: 'cerejeira',
    name: 'Cerejeira do Pátio',
    shortName: 'Cerejeira',
    category: 'natureza',
    description: 'Árvore lendária cujas pétalas cor-de-rosa caem o ano todo — refúgio favorito de Alice Moura e cenário de declarações.',
    openHour: 6, closeHour: 22, travelMinutes: 8,
    campusAnchorId: 'patio_central', duelArenaId: 'patio_escola', accentHex: '#f472b6',
    activities: [
      { id: 'cherry_reflect', label: 'Contemplar as Pétalas', minutes: 30, energyCost: -14, description: 'Recupera +14 Energia e acalma a mente.', kind: 'rest' },
    ],
  },
  {
    id: 'floresta',
    name: 'Floresta da Ilha',
    shortName: 'Floresta',
    category: 'natureza',
    description: 'Mata densa ao redor do campus usada para patrulhas, investigações energéticas e explorações.',
    openHour: 7, closeHour: 20, travelMinutes: 18,
    campusAnchorId: 'dormitorio_omega', duelArenaId: 'floresta_ilha', accentHex: '#16a34a',
    activities: [
      { id: 'forest_patrol', label: 'Patrulha de Reconhecimento', minutes: 60, energyCost: 16, description: '+XP, +Reputação e +Conhecimento Estratégico.', kind: 'explore' },
    ],
  },
  {
    id: 'montanhas',
    name: 'Montanhas & Trilhas Altas',
    shortName: 'Montanhas',
    category: 'natureza',
    description: 'Encostas rochosas para treino de resistência extrema e domínio ambiental.',
    openHour: 7, closeHour: 20, travelMinutes: 22,
    campusAnchorId: 'mirante_vulcao', duelArenaId: 'vulcao_ilha', accentHex: '#d97706',
    activities: [
      { id: 'mountain_climb', label: 'Treino de Altitude', minutes: 70, energyCost: 22, description: 'Alto ganho de XP e Domínio de Poder.', kind: 'train' },
    ],
  },
  {
    id: 'cavernas',
    name: 'Cavernas Cristalinas',
    shortName: 'Cavernas',
    category: 'natureza',
    description: 'Grutas subterrâneas com cristais ressonantes de energia — perfeitas para coleta e investigação.',
    openHour: 8, closeHour: 20, travelMinutes: 24,
    campusAnchorId: 'mirante_vulcao', duelArenaId: 'subterranean_ruins', accentHex: '#818cf8',
    activities: [
      { id: 'cave_survey', label: 'Coletar Cristais de Ressonância', minutes: 60, energyCost: 18, description: '+Créditos, +Conhecimento Científico e +XP.', kind: 'explore' },
    ],
  },
  {
    id: 'cidade',
    name: 'Cidade da Ilha (Praça Central)',
    shortName: 'Cidade',
    category: 'cidade',
    description: 'Centro urbano acolhedor com cafés, restaurantes, livraria e vida noturna iluminada.',
    openHour: 7, closeHour: 23, travelMinutes: 15,
    campusAnchorId: 'cidade_ilha', duelArenaId: 'cidade_metropole', accentHex: '#f59e0b',
    activities: [
      { id: 'city_cafe', label: 'Pausa no Café da Praça', minutes: 35, energyCost: -22, description: 'Recupera +22 Energia (custa 20 créditos).', kind: 'rest' },
    ],
  },
  {
    id: 'lojas',
    name: 'Galeria de Lojas & Presentes',
    shortName: 'Lojas',
    category: 'cidade',
    description: 'Boutique, doceria, livraria e loja de equipamentos onde você compra presentes e itens úteis.',
    openHour: 9, closeHour: 21, travelMinutes: 15,
    campusAnchorId: 'cidade_ilha', duelArenaId: 'cidade_metropole', accentHex: '#ec4899',
    activities: [
      { id: 'open_shop', label: 'Abrir Catálogo da Loja', minutes: 10, energyCost: 0, description: 'Compra presentes e itens de recuperação.', kind: 'shop' },
    ],
  },
  {
    id: 'praia',
    name: 'Praia & Cais do Porto',
    shortName: 'Praia',
    category: 'natureza',
    description: 'Orla dourada com brisa marítima, píer e pôr do sol cinematográfico — ótimo para encontros e descanso.',
    openHour: 6, closeHour: 22, travelMinutes: 18,
    campusAnchorId: 'porto_praia', duelArenaId: 'cidade_clandestina', accentHex: '#06b6d4',
    activities: [
      { id: 'beach_jog', label: 'Corrida na Areia ao Vento', minutes: 45, energyCost: 14, description: '+XP e +Agilidade/Velocidade.', kind: 'train' },
    ],
  },
  {
    id: 'mirantes',
    name: 'Mirantes Panorâmicos',
    shortName: 'Mirantes',
    category: 'natureza',
    description: 'Pontos elevados com vista completa da Academia Nexus e do oceano. Favorito para conversas profundas.',
    openHour: 6, closeHour: 23, travelMinutes: 16,
    campusAnchorId: 'mirante_vulcao', duelArenaId: 'rooftop_academy', accentHex: '#fbbf24',
    activities: [
      { id: 'horizon_focus', label: 'Planejamento Estratégico no Mirante', minutes: 40, energyCost: 6, description: '+Conhecimento Estratégico e foco mental.', kind: 'study' },
    ],
  },
  {
    id: 'treinamento_avancado',
    name: 'Área de Treinamento Avançado',
    shortName: 'Treino Avançado',
    category: 'combate',
    description: 'Simulador de gravidade, câmara elemental e zonas de impacto controlado para despertos de elite.',
    openHour: 8, closeHour: 22, travelMinutes: 15,
    campusAnchorId: 'arena_estadio', duelArenaId: 'dimensao_vazio', accentHex: '#f43f5e',
    activities: [
      { id: 'advanced_sim', label: 'Simulação de Combate Extremo', minutes: 75, energyCost: 26, description: 'Máximo ganho de XP, Domínio de Poder e Combate.', kind: 'train' },
    ],
  },
];

export function getIslandSpot(id: IslandSpotId): IslandSpotDef {
  return ISLAND_SPOTS.find((s) => s.id === id) || ISLAND_SPOTS[0];
}

export const CLASS_SUBJECTS: ClassSubjectDef[] = [
  {
    id: 'teoria_poderes', name: 'Teoria dos Poderes', professor: 'Prof. Jack', spotId: 'salas_aula',
    scheduleBlock: 'teorica', durationMinutes: 90, energyCost: 14, xpReward: 55, masteryReward: 4,
    knowledgeCategory: 'geral', knowledgeReward: 6, focusStat: 'inteligencia',
    description: 'Fundamentos da manifestação desperta, classificação e leis energéticas.',
  },
  {
    id: 'controle_energia', name: 'Controle de Energia', professor: 'Prof. Jack', spotId: 'laboratorio',
    scheduleBlock: 'pratica', durationMinutes: 90, energyCost: 16, xpReward: 60, masteryReward: 6,
    knowledgeCategory: 'proprioPoder', knowledgeReward: 6, focusStat: 'controleEnergetico',
    description: 'Redução de desperdício energético e precisão sob alta pressão.',
  },
  {
    id: 'combate_corpo', name: 'Combate Corpo a Corpo', professor: 'Leonardo Cruz (Monitor)', spotId: 'academia_fisica',
    scheduleBlock: 'pratica', durationMinutes: 90, energyCost: 18, xpReward: 65, masteryReward: 4,
    knowledgeCategory: 'combate', knowledgeReward: 6, focusStat: 'forcaFisica',
    description: 'Boxe, artes marciais, guarda, ritmo de golpes e contra-ataques.',
  },
  {
    id: 'estrategia_combate', name: 'Estratégia de Combate', professor: 'Prof. Jack', spotId: 'salas_aula',
    scheduleBlock: 'teorica', durationMinutes: 90, energyCost: 14, xpReward: 58, masteryReward: 4,
    knowledgeCategory: 'estrategico', knowledgeReward: 7, focusStat: 'inteligenciaCombate',
    description: 'Leitura de padrões, vantagem ambiental e neutralização de oponentes.',
  },
  {
    id: 'controle_emocional', name: 'Controle Emocional', professor: 'Prof. Jack', spotId: 'jardim',
    scheduleBlock: 'teorica', durationMinutes: 75, energyCost: 10, xpReward: 48, masteryReward: 5,
    knowledgeCategory: 'proprioPoder', knowledgeReward: 5, focusStat: 'autocontrole',
    description: 'Estabilidade mental para evitar sobrecarga de poder em momentos críticos.',
  },
  {
    id: 'resistencia_fisica', name: 'Resistência Física', professor: 'Instrutor de Arena', spotId: 'academia_fisica',
    scheduleBlock: 'pratica', durationMinutes: 90, energyCost: 20, xpReward: 68, masteryReward: 3,
    knowledgeCategory: 'combate', knowledgeReward: 5, focusStat: 'resistencia',
    description: 'Condicionamento atlético para sustentar combates longos de duas barras.',
  },
  {
    id: 'tecnicas_defensivas', name: 'Técnicas Defensivas', professor: 'Vitória Campos (Monitora)', spotId: 'arena',
    scheduleBlock: 'pratica', durationMinutes: 90, energyCost: 16, xpReward: 58, masteryReward: 5,
    knowledgeCategory: 'combate', knowledgeReward: 6, focusStat: 'durabilidade',
    description: 'Bloqueio angular, esquiva limpa e proteção de aliados.',
  },
  {
    id: 'tecnicas_ofensivas', name: 'Técnicas Ofensivas', professor: 'Prof. Jack', spotId: 'arena',
    scheduleBlock: 'pratica', durationMinutes: 90, energyCost: 18, xpReward: 68, masteryReward: 6,
    knowledgeCategory: 'proprioPoder', knowledgeReward: 6, focusStat: 'precisao',
    description: 'Combinações encadeadas, pressão ofensiva e aproveitamento de janelas.',
  },
  {
    id: 'historia_despertos', name: 'História dos Despertos', professor: 'Arquivista Nexus', spotId: 'biblioteca',
    scheduleBlock: 'teorica', durationMinutes: 75, energyCost: 12, xpReward: 46, masteryReward: 2,
    knowledgeCategory: 'geral', knowledgeReward: 7, focusStat: 'inteligencia',
    description: 'Origem da ilha, grandes campeões antigos e registros de despertos lendários.',
  },
  {
    id: 'pesquisa_poderes', name: 'Pesquisa e Desenvolvimento de Poderes', professor: 'Helena & Pedro (Lab)', spotId: 'laboratorio',
    scheduleBlock: 'teorica', durationMinutes: 90, energyCost: 15, xpReward: 62, masteryReward: 6,
    knowledgeCategory: 'cientifico', knowledgeReward: 7, focusStat: 'criatividade',
    description: 'Experimentação científica para expandir aplicações técnicas do poder.',
  },
  {
    id: 'trabalho_equipe', name: 'Trabalho em Equipe', professor: 'Prof. Jack', spotId: 'patio',
    scheduleBlock: 'pratica', durationMinutes: 80, energyCost: 14, xpReward: 54, masteryReward: 4,
    knowledgeCategory: 'outrosPoderes', knowledgeReward: 6, focusStat: 'adaptacao',
    description: 'Sinergia entre poderes distintos em missões cooperativas e resgates.',
  },
  {
    id: 'primeiros_socorros', name: 'Primeiros Socorros', professor: 'Sofia Nakamura (Monitora)', spotId: 'enfermaria',
    scheduleBlock: 'pratica', durationMinutes: 75, energyCost: 10, xpReward: 48, masteryReward: 3,
    knowledgeCategory: 'cientifico', knowledgeReward: 6, focusStat: 'disciplina',
    description: 'Estabilização de ferimentos energéticos e recuperação em campo.',
  },
];

export const STORY_MISSIONS: StoryMissionDef[] = [
  {
    id: 'm_treino_especial', title: 'Ajudar um aluno em treinamento especial', category: 'treinamento',
    rank: 'F', spotId: 'academia_fisica', durationMinutes: 60, energyCost: 15, minLevel: 1,
    rewardXp: 70, rewardMastery: 5, rewardCredits: 60, rewardReputation: 15,
    knowledgeCategory: 'combate', knowledgeGain: 4, recommendedPartnerId: 'maike', repeatable: true,
    description: 'Auxilie um calouro inseguro a estabilizar sua postura e controle básico no ginásio.',
  },
  {
    id: 'm_anomalia_floresta', title: 'Investigar anomalia energética na floresta', category: 'investigacao',
    rank: 'D', spotId: 'floresta', durationMinutes: 90, energyCost: 20, minLevel: 3,
    rewardXp: 110, rewardMastery: 7, rewardCredits: 110, rewardReputation: 28,
    knowledgeCategory: 'cientifico', knowledgeGain: 6, recommendedPartnerId: 'helena_vasconcelos', repeatable: true,
    description: 'Sensores detectaram oscilações incomuns entre as árvores antigas. Mapeie a fonte com segurança.',
  },
  {
    id: 'm_combate_simulado', title: 'Combate simulado supervisionado', category: 'combate_simulado',
    rank: 'E', spotId: 'arena', durationMinutes: 60, energyCost: 18, minLevel: 2,
    rewardXp: 95, rewardMastery: 6, rewardCredits: 85, rewardReputation: 22,
    knowledgeCategory: 'combate', knowledgeGain: 6, requiresDuelOpponentId: 'victor_almeida', repeatable: true,
    description: 'Enfrente um oponente designado sob observação do Prof. Jack na Arena Oficial.',
  },
  {
    id: 'm_cristais_caverna', title: 'Coletar amostras raras nas cavernas', category: 'coleta',
    rank: 'C', spotId: 'cavernas', durationMinutes: 100, energyCost: 22, minLevel: 5,
    rewardXp: 135, rewardMastery: 8, rewardCredits: 150, rewardReputation: 34,
    knowledgeCategory: 'cientifico', knowledgeGain: 7, recommendedPartnerId: 'yumi_tanaka', repeatable: true,
    description: 'Extraia três cristais de ressonância energética sem perturbar a estrutura da gruta.',
  },
  {
    id: 'm_patrulha_porto', title: 'Patrulha noturna pelo Cais e Praia', category: 'patrulha',
    rank: 'E', spotId: 'praia', durationMinutes: 75, energyCost: 16, minLevel: 2,
    rewardXp: 85, rewardMastery: 4, rewardCredits: 90, rewardReputation: 24,
    knowledgeCategory: 'estrategico', knowledgeGain: 5, recommendedPartnerId: 'theo_cardoso', repeatable: true,
    description: 'Verifique a segurança costeira e garanta que nenhum equipamento da ilha esteja fora do lugar.',
  },
  {
    id: 'm_resgate_trilha', title: 'Resgate nas trilhas das montanhas', category: 'resgate',
    rank: 'C', spotId: 'montanhas', durationMinutes: 90, energyCost: 24, minLevel: 6,
    rewardXp: 150, rewardMastery: 8, rewardCredits: 140, rewardReputation: 42,
    knowledgeCategory: 'estrategico', knowledgeGain: 6, recommendedPartnerId: 'vitoria_campos', repeatable: true,
    description: 'Um grupo de pesquisa ficou isolado após um deslizamento de pedras. Abra passagem e escolte-os.',
  },
  {
    id: 'm_escolta_equip', title: 'Escolta de equipamentos para o Laboratório', category: 'escolta',
    rank: 'D', spotId: 'cidade', durationMinutes: 70, energyCost: 16, minLevel: 4,
    rewardXp: 105, rewardMastery: 5, rewardCredits: 120, rewardReputation: 26,
    knowledgeCategory: 'geral', knowledgeGain: 5, recommendedPartnerId: 'gabriel_rocha', repeatable: true,
    description: 'Transporte núcleos de energia do porto até o laboratório científico sem sofrer danos.',
  },
  {
    id: 'm_relatorio_academia', title: 'Seminário especial de análise de poderes', category: 'academica',
    rank: 'D', spotId: 'biblioteca', durationMinutes: 80, energyCost: 14, minLevel: 3,
    rewardXp: 100, rewardMastery: 6, rewardCredits: 95, rewardReputation: 30,
    knowledgeCategory: 'outrosPoderes', knowledgeGain: 8, recommendedPartnerId: 'rafael_mendes', repeatable: true,
    description: 'Compile um dossiê tático comparando três estilos de combate distintos da Academia Nexus.',
  },
  {
    id: 'm_desafio_vx_clark', title: 'Circuito Elemental de VX e Clark Kenny', category: 'personagem',
    rank: 'B', spotId: 'treinamento_avancado', durationMinutes: 90, energyCost: 26, minLevel: 10,
    rewardXp: 210, rewardMastery: 12, rewardCredits: 220, rewardReputation: 58,
    knowledgeCategory: 'estrategico', knowledgeGain: 9, recommendedPartnerId: 'arthur_montenegro',
    requiresDuelOpponentId: 'vx', repeatable: true,
    description: 'VX e Clark montaram um duelo-teste de quatro elementos e força bruta. Mostre que está à altura!',
  },
  {
    id: 'm_desafio_elite', title: 'Simulação de Elite contra Malakor', category: 'torneio',
    rank: 'S', spotId: 'treinamento_avancado', durationMinutes: 90, energyCost: 30, minLevel: 18,
    rewardXp: 340, rewardMastery: 16, rewardCredits: 360, rewardReputation: 95,
    knowledgeCategory: 'combate', knowledgeGain: 12, requiresDuelOpponentId: 'vilao_mahoraga', repeatable: true,
    description: 'Teste extremo autorizado pela diretoria contra a adaptação de Malakor.',
  },
];

export const UNLOCKABLE_TECHNIQUES: UnlockableTechniqueDef[] = [
  {
    id: 'tech_foco_tatico', characterId: 'all', name: 'Leitura de Fluxo Nexus',
    description: 'Técnica acadêmica que antecipa janelas de contra-ataque estudando o ritmo do oponente.',
    requiredLevel: 3, requiredRank: 'E', requiredKnowledgeCategory: 'estrategico', requiredKnowledge: 12, requiredMastery: 15,
    category: 'Tática',
  },
  {
    id: 'tech_guarda_energia', characterId: 'all', name: 'Barreira de Estabilização',
    description: 'Condensa energia interna para amortecer impactos sem quebrar a postura marcial.',
    requiredLevel: 6, requiredRank: 'D', requiredKnowledgeCategory: 'proprioPoder', requiredKnowledge: 22, requiredMastery: 26,
    category: 'Defensiva',
  },
  {
    id: 'tech_sinergia_campo', characterId: 'all', name: 'Domínio Ambiental Aplicado',
    description: 'Usa geometria do terreno e física de campo para ampliar alcance tático.',
    requiredLevel: 12, requiredRank: 'C', requiredKnowledgeCategory: 'cientifico', requiredKnowledge: 34, requiredMastery: 40,
    category: 'Ofensiva',
  },
  {
    id: 'tech_pedro_pulso', characterId: 'pedro_azevedo', name: 'Pulso Magnético de Precisão',
    description: 'Reorienta múltiplos vetores metálicos simultaneamente com cálculo instantâneo de Pedro L.',
    requiredLevel: 8, requiredRank: 'C', requiredKnowledgeCategory: 'cientifico', requiredKnowledge: 28, requiredMastery: 35,
    category: 'Elemental',
  },
  {
    id: 'vx_elemental_combo', characterId: 'vx', name: 'Convergência dos Quatro Elementos',
    description: 'Sequência estratégica assinada por VX: prisão de terra, jato de água, vento cortante e ignição sincronizada.',
    requiredLevel: 15, requiredRank: 'B', requiredKnowledgeCategory: 'estrategico', requiredKnowledge: 45, requiredMastery: 52,
    category: 'Elemental',
  },
  {
    id: 'tech_clark_impacto', characterId: 'arthur_montenegro', name: 'Onda de Choque Titânica',
    description: 'Concentra a superforça de Clark Kenny em uma pressão de ar devastadora sem tirar os óculos.',
    requiredLevel: 10, requiredRank: 'C', requiredKnowledgeCategory: 'combate', requiredKnowledge: 30, requiredMastery: 38,
    category: 'Ofensiva',
  },
  {
    id: 'tech_soberania_mental', characterId: 'all', name: 'Foco Inabalável da Elite',
    description: 'Mantém estabilidade total de energia e calma emocional em finais de torneio.',
    requiredLevel: 25, requiredRank: 'A', requiredKnowledgeCategory: 'geral', requiredKnowledge: 55, requiredMastery: 62,
    category: 'Suporte',
  },
];

export const SHOP_GIFTS: GiftItemDef[] = [
  { id: 'gift_cafe_especial', name: 'Café Artesanal da Ilha', price: 35, tags: ['cafe', 'comida'], description: 'Aroma intenso; favorito de estrategistas e pesquisadores.', energyRestore: 18 },
  { id: 'gift_cha_camomila', name: 'Chá Floral de Camomila', price: 35, tags: ['cha', 'natureza'], description: 'Calmante aromático colhido no jardim da ilha.', energyRestore: 18 },
  { id: 'gift_livro_tatica', name: 'Manual de Estratégia Avançada', price: 70, tags: ['livro', 'estrategia'], description: 'Obra clássica sobre leitura de combate e tática.' },
  { id: 'gift_doce_cerejeira', name: 'Caixa de Doces da Cerejeira', price: 45, tags: ['doce', 'brincadeira'], description: 'Doces coloridos adorados por personalidades alegres.', energyRestore: 22 },
  { id: 'gift_faixa_treino', name: 'Faixa de Treino Reforçada', price: 60, tags: ['treino', 'combate'], description: 'Equipamento durável para treinos pesados na arena.' },
  { id: 'gift_cristal_cientifico', name: 'Prisma de Calibração', price: 85, tags: ['ciencia', 'estrategia'], description: 'Instrumento preciso para medir fluxo energético.' },
  { id: 'gift_caderno_arte', name: 'Caderno de Esboços Dourado', price: 55, tags: ['arte', 'livro'], description: 'Papel especial para desenhos, partituras e anotações.' },
  { id: 'gift_fones_acusticos', name: 'Fones Acústicos de Precisão', price: 90, tags: ['musica', 'estilo'], description: 'Som limpo e equilibrado; amado por músicos e dançarinos.' },
  { id: 'gift_muda_rara', name: 'Vaso de Orquídea Azul', price: 65, tags: ['natureza', 'arte'], description: 'Planta rara cultivada na estufa da cidade.' },
  { id: 'gift_relogio_dourado', name: 'Broche Dourado Nexus', price: 110, tags: ['luxo', 'estilo'], description: 'Acessório elegante em preto e dourado.' },
  { id: 'gift_lanche_proteico', name: 'Combo Energético do Porto', price: 40, tags: ['comida', 'treino'], description: 'Refeição completa que restaura +35 de energia.', energyRestore: 35 },
];

export const DYNAMIC_EVENTS: DynamicEventDef[] = [
  {
    id: 'ev_boas_vindas_vx',
    title: 'Chegada de VX e Desafio no Pátio',
    category: 'competicao',
    minDay: 2,
    spotId: 'patio',
    summary: 'VX (Jonathan) demonstra os quatro elementos ao lado de Clark Kenny diante dos alunos.',
    speakerId: 'vx',
    expression: 'confiante',
    lines: [
      {
        speakerId: 'narrador',
        text: 'Uma multidão se reúne no Pátio Central. Fogo, água, vento e pedras flutuam em perfeita harmonia ao redor de um aluno alto de mechas vermelhas.',
      },
      {
        speakerId: 'vx',
        secondarySpeakerId: 'arthur_montenegro',
        expression: 'confiante',
        secondaryExpression: 'feliz',
        text: 'Relaxa, Clark — eu disse que ia só aquecer. Mas parece que metade da academia veio assistir! E aí, quem quer testar estratégia contra os quatro elementos?',
        choices: [
          {
            id: 'ev_vx_analyze',
            label: 'Analisar a rotação elemental em voz alta',
            hint: '+Amizade VX · +Conhecimento Estratégico',
            effect: {
              friendshipDelta: 10,
              knowledgeCategory: 'estrategico',
              knowledgeGain: 6,
              reputationDelta: 15,
              xpGain: 45,
              logOutcome: 'VX ficou impressionado com sua leitura dos quatro elementos!',
            },
            responseLines: [
              {
                speakerId: 'vx',
                expression: 'surpreso',
                text: 'Opa! Você percebeu a transição entre ar e fogo em menos de dois segundos! Gostei de você — vamos treinar juntos logo!',
              },
            ],
          },
          {
            id: 'ev_vx_cheer',
            label: 'Aplaudir a dupla e provocar Clark Kenny',
            hint: '+Amizade · +Reputação',
            effect: {
              friendshipDelta: 6,
              reputationDelta: 12,
              xpGain: 30,
              logOutcome: 'Você animou a plateia no pátio com VX e Clark Kenny.',
            },
            responseLines: [
              {
                speakerId: 'arthur_montenegro',
                expression: 'confiante',
                text: 'Hahaha! Tá vendo, VX? Esse aí tem coragem! Prepara que no torneio do Dia 15 a arena vai tremer!',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ev_festival_cerejeira',
    title: 'Festival das Pétalas da Cerejeira',
    category: 'festival',
    minDay: 5,
    spotId: 'cerejeira',
    summary: 'Alice Moura organiza um espetáculo de borboletas luminosas sob a cerejeira do pátio.',
    speakerId: 'alice_moura',
    expression: 'feliz',
    lines: [
      {
        speakerId: 'narrador',
        text: 'Pétalas rosadas dançam no ar enquanto centenas de borboletas luminosas iluminam o entardecer da Academia Nexus.',
      },
      {
        speakerId: 'alice_moura',
        expression: 'feliz',
        text: 'Bem-vindo ao Festival da Cerejeira!! Todo mundo deixou as rivalidades de lado por uma noite — vem aproveitar a luz com a gente!',
        choices: [
          {
            id: 'ev_cherry_stay',
            label: 'Ajudar Alice a criar um final inesquecível',
            hint: '+Amizade Alice · +Romance · +Reputação',
            effect: {
              friendshipDelta: 10,
              romanceDelta: 8,
              reputationDelta: 18,
              energyDelta: 15,
              logOutcome: 'Você brilhou ao lado de Alice Moura no Festival da Cerejeira!',
            },
            responseLines: [
              {
                speakerId: 'alice_moura',
                expression: 'corada',
                text: 'Ebaaa!! Com você ajudando, esse foi o festival mais bonito de toda a história da ilha!',
              },
            ],
          },
          {
            id: 'ev_cherry_rest',
            label: 'Relaxar sob a árvore e recuperar energias',
            hint: '+30 Energia · +Conhecimento Geral',
            effect: {
              energyDelta: 30,
              knowledgeCategory: 'geral',
              knowledgeGain: 4,
              logOutcome: 'Você descansou sob a cerejeira durante o festival.',
            },
            responseLines: [
              {
                speakerId: 'alice_moura',
                expression: 'carinhosa',
                text: 'Descansar também faz parte da magia! Aproveita a brisa!',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ev_palestra_jack',
    title: 'Aula Magna Surpresa do Prof. Jack',
    category: 'academico',
    minDay: 8,
    spotId: 'salas_aula',
    summary: 'O Prof. Jack abre o auditório para revelar segredos de domínio de energia e controle emocional.',
    speakerId: 'prof_jack',
    expression: 'confiante',
    lines: [
      {
        speakerId: 'prof_jack',
        expression: 'confiante',
        text: 'Atenção, futuros monstros da Academia Nexus! Hoje vou ensinar algo que não está nos livros: como derrotar alguém com poder mais raro usando pura inteligência!',
        choices: [
          {
            id: 'ev_jack_focus',
            label: 'Participar da demonstração prática na frente da turma',
            hint: '+80 XP · +Domínio · +Reputação',
            effect: {
              xpGain: 80,
              masteryGain: 8,
              knowledgeCategory: 'proprioPoder',
              knowledgeGain: 7,
              reputationDelta: 25,
              energyDelta: -12,
              logOutcome: 'Você se destacou na Aula Magna do Prof. Jack!',
            },
            responseLines: [
              {
                speakerId: 'prof_jack',
                expression: 'feliz',
                text: 'Excelente!! Essa é a diferença entre quem depende de raridade e quem conquista o Rank S no suor!',
              },
            ],
          },
          {
            id: 'ev_jack_notes',
            label: 'Anotar cada princípio científico em detalhes',
            hint: '+Conhecimento Científico · +Geral',
            effect: {
              xpGain: 50,
              knowledgeCategory: 'cientifico',
              knowledgeGain: 8,
              logOutcome: 'Você registrou notas preciosas na Aula Magna do Prof. Jack.',
            },
            responseLines: [
              {
                speakerId: 'prof_jack',
                expression: 'neutro',
                text: 'Mente afiada! Esse caderno vai valer ouro antes do próximo campeonato.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ev_chuva_energetica',
    title: 'Tempestade Magnética na Ilha',
    category: 'clima',
    minDay: 11,
    spotId: 'laboratorio',
    summary: 'Uma chuva carregada de eletricidade atmosférica altera o campo energético do campus.',
    speakerId: 'helena_vasconcelos',
    expression: 'surpreso',
    lines: [
      {
        speakerId: 'helena_vasconcelos',
        expression: 'surpreso',
        text: 'Os medidores do laboratório dispararam! A tempestade atmosférica está amplificando o fluxo energético da ilha inteira.',
        choices: [
          {
            id: 'ev_storm_calibrate',
            label: 'Ajudar Helena a estabilizar os sensores do laboratório',
            hint: '+Amizade Helena · +Conhecimento Científico · +Créditos',
            effect: {
              friendshipDelta: 10,
              romanceDelta: 6,
              knowledgeCategory: 'cientifico',
              knowledgeGain: 8,
              creditsDelta: 90,
              reputationDelta: 22,
              logOutcome: 'Você e Helena estabilizaram o laboratório durante a tempestade magnética!',
            },
            responseLines: [
              {
                speakerId: 'helena_vasconcelos',
                expression: 'feliz',
                text: 'Trabalho impecável. Sem a sua calma sob pressão, teríamos perdido semanas de pesquisa.',
              },
            ],
          },
          {
            id: 'ev_storm_train',
            label: 'Aproveitar a sobrecarga para treinar controle interno',
            hint: '+90 XP · +Domínio de Poder',
            effect: {
              xpGain: 90,
              masteryGain: 9,
              energyDelta: -16,
              logOutcome: 'Você absorveu experiência treinando durante a tempestade magnética.',
            },
            responseLines: [
              {
                speakerId: 'helena_vasconcelos',
                expression: 'neutro',
                text: 'Audacioso... mas admito que seu controle evoluiu visivelmente.',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const TOURNAMENT_TITLES: string[] = [
  'Torneio dos Novatos',
  'Campeonato Acadêmico',
  'Torneio dos Despertos',
  'Campeonato de Elite',
  'Torneio dos Mestres',
  'Grande Campeonato Nexus',
];

export function getTournamentTitleForEdition(edition: number): string {
  if (edition <= TOURNAMENT_TITLES.length) {
    return TOURNAMENT_TITLES[edition - 1];
  }
  const cycle = TOURNAMENT_TITLES[(edition - 1) % TOURNAMENT_TITLES.length];
  return `${cycle} · Edição ${edition}`;
}
