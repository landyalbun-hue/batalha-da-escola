import { ArenaId, StudentAttributes, StudentRecord } from '../types/game';
import { DayPeriod, getCurrentScheduleSlot, getDayPeriod } from './campusSchedule';
import { IslandSpotId } from '../story/storyTypes';
import { isPrimordialDemonId } from '../engine/primordialDemonsData';

/**
 * Primordial Demons (Gorath, Ignar, Zephyros, Thalass, Raikron, Sylvar, Nexus)
 * are strictly barred from entering or appearing inside the Nexus Academy school campus.
 * Professor Malakor (`vilao_mahoraga`) appears strictly in his calm human faculty form in Story Mode.
 */
export function isExcludedFromSchoolCampus(student: Pick<StudentRecord, 'id' | 'role'> | null | undefined): boolean {
  if (!student) return true;
  return isPrimordialDemonId(student.id);
}

export function getZoneBackdropPngPath(zoneId: NexusZoneId, period: DayPeriod): string {
  if (period === 'noite') {
    return '/assets/story-bg/night_skyline.png';
  }
  switch (zoneId) {
    case 'jardim_despertos':
    case 'complexo_aquatico':
      return '/assets/story-bg/sakura_garden.png';
    case 'floresta_treinamento':
    case 'subsolo_secreto':
      return '/assets/story-bg/wild_forest.png';
    case 'cidade_nexus':
      return '/assets/story-bg/nexus_city.png';
    case 'terraco_panoramico':
    case 'coliseu_nexus':
    case 'complexo_esportivo':
      return '/assets/story-bg/rooftop_horizon.png';
    default:
      return '/assets/story-bg/academy_campus.png';
  }
}

export type NexusZoneId =
  | 'entrada_principal'
  | 'patio_central'
  | 'edificio_academico'
  | 'dormitorio_alfa'
  | 'dormitorio_omega'
  | 'refeitorio'
  | 'biblioteca'
  | 'centro_treinamento'
  | 'academia_musculacao'
  | 'coliseu_nexus'
  | 'terraco_panoramico'
  | 'jardim_despertos'
  | 'enfermaria'
  | 'laboratorio_poderes'
  | 'diretoria'
  | 'complexo_aquatico'
  | 'complexo_esportivo'
  | 'floresta_treinamento'
  | 'subsolo_secreto'
  | 'cidade_nexus';

export type WeatherCondition = 'limpo' | 'nublado' | 'chuva' | 'tempestade' | 'neblina';
export type CampusGraphicsPreset = 'baixo' | 'medio' | 'alto' | 'ultra';

export type MapIconType =
  | 'academia'
  | 'aulas'
  | 'treinamento'
  | 'dormitorio'
  | 'campeonato'
  | 'professores'
  | 'lojas'
  | 'natureza'
  | 'evento_especial';

export interface NexusZoneMeta {
  id: NexusZoneId;
  number: number;
  name: string;
  shortName: string;
  subtitle: string;
  category: 'campus' | 'interior' | 'combate' | 'natureza' | 'cidade' | 'secreto';
  iconType: MapIconType;
  isIndoor: boolean;
  dimensionsLabel: string;
  description: string;
  previewImage: string;
  accentHex: string;
  /** Normalized 0..100 coordinates on the General Interactive Campus Map */
  mapX: number;
  mapY: number;
  /** 3D anchor on the aerial Island Overview */
  islandAnchor: [number, number, number];
  connectedZones: NexusZoneId[];
  duelArenaId: ArenaId;
  linkedStorySpotId: IslandSpotId;
  unlockRequirement?: {
    minDay?: number;
    minRankIndex?: number;
    minMissions?: number;
    hint: string;
  };
  ambientTrack:
    | 'campus_breeze'
    | 'courtyard_fountain'
    | 'indoor_calm'
    | 'cafeteria_chatter'
    | 'training_tech'
    | 'colosseum_crowd'
    | 'garden_water'
    | 'forest_wild'
    | 'underground_eerie'
    | 'city_bustle'
    | 'pool_water';
}

export const WEATHER_LABELS: Record<WeatherCondition, { label: string; description: string }> = {
  limpo: { label: 'Céu Limpo', description: 'Visibilidade total e iluminação natural vibrante.' },
  nublado: { label: 'Nublado', description: 'Nuvens altas e luz difusa suave sobre o campus.' },
  chuva: { label: 'Chuva', description: 'Chuva constante; alunos preferem áreas cobertas.' },
  tempestade: { label: 'Tempestade', description: 'Ventos fortes, relâmpagos e atmosfera intensa.' },
  neblina: { label: 'Neblina', description: 'Névoa densa cobrindo jardins, floresta e cidade.' },
};

export const GRAPHICS_PRESET_CONFIG: Record<
  CampusGraphicsPreset,
  {
    label: string;
    description: string;
    pixelRatioCap: number;
    shadows: boolean;
    shadowMapSize: number;
    particleFactor: number;
    maxNpcs: number;
    viewDistance: number;
    forestSectorRadius: number;
  }
> = {
  baixo: {
    label: 'BAIXO',
    description: 'Prioriza 30–60 FPS em Android intermediário; sombras leves e menos partículas.',
    pixelRatioCap: 0.9,
    shadows: false,
    shadowMapSize: 512,
    particleFactor: 0.35,
    maxNpcs: 6,
    viewDistance: 130,
    forestSectorRadius: 115,
  },
  medio: {
    label: 'MÉDIO',
    description: 'Equilíbrio entre qualidade visual, vegetação e fluidez estável.',
    pixelRatioCap: 1.25,
    shadows: true,
    shadowMapSize: 512,
    particleFactor: 0.65,
    maxNpcs: 10,
    viewDistance: 190,
    forestSectorRadius: 165,
  },
  alto: {
    label: 'ALTO',
    description: 'Sombras nítidas, reflexos aprimorados, partículas e mais alunos ativos.',
    pixelRatioCap: 1.6,
    shadows: true,
    shadowMapSize: 1024,
    particleFactor: 1.0,
    maxNpcs: 14,
    viewDistance: 270,
    forestSectorRadius: 230,
  },
  ultra: {
    label: 'ULTRA',
    description: 'Qualidade visual máxima para dispositivos potentes e telas de alta resolução.',
    pixelRatioCap: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    particleFactor: 1.35,
    maxNpcs: 18,
    viewDistance: 360,
    forestSectorRadius: 310,
  },
};

export const NEXUS_ZONES: NexusZoneMeta[] = [
  {
    id: 'entrada_principal',
    number: 1,
    name: 'Entrada Principal da Academia',
    shortName: 'Entrada Principal',
    subtitle: 'Avenida Monumental · Portões & Brasão Nexus',
    category: 'campus',
    iconType: 'academia',
    isIndoor: false,
    dimensionsLabel: '100m × 48m',
    description:
      'Entrada monumental com portões duplos dourados, brasão da Academia Nexus, guaritas, jardins floridos, fontes simétricas e iluminação arquitetônica noturna.',
    previewImage: '/assets/aistudio/file_0000000051c0820e865374e7f4103b5d_d3af538d.png',
    accentHex: '#f59e0b',
    mapX: 50,
    mapY: 74,
    islandAnchor: [0, 2.8, 8.6],
    connectedZones: ['patio_central', 'cidade_nexus', 'complexo_esportivo'],
    duelArenaId: 'campus_externo',
    linkedStorySpotId: 'academia',
    ambientTrack: 'campus_breeze',
  },
  {
    id: 'patio_central',
    number: 2,
    name: 'Pátio Central da Academia',
    shortName: 'Pátio Central',
    subtitle: 'Praça Principal · Grande Fonte & Conexões',
    category: 'campus',
    iconType: 'academia',
    isIndoor: false,
    dimensionsLabel: '120m × 120m',
    description:
      'Praça monumental de 120 × 120m com grande fonte circular central, cerejeiras, esculturas, caminhos de pedra e acesso direto aos principais edifícios.',
    previewImage: '/assets/aistudio/file_000000005064820eba1441654aa83194_ca6b0b05.png',
    accentHex: '#fbbf24',
    mapX: 50,
    mapY: 54,
    islandAnchor: [0, 3.8, 3.4],
    connectedZones: [
      'entrada_principal',
      'edificio_academico',
      'refeitorio',
      'biblioteca',
      'dormitorio_alfa',
      'dormitorio_omega',
      'jardim_despertos',
      'coliseu_nexus',
      'centro_treinamento',
    ],
    duelArenaId: 'patio_escola',
    linkedStorySpotId: 'patio',
    ambientTrack: 'courtyard_fountain',
  },
  {
    id: 'edificio_academico',
    number: 3,
    name: 'Edifício Acadêmico (3 Andares)',
    shortName: 'Edifício Acadêmico',
    subtitle: '6 Salas de Aula · Armários · Laboratórios',
    category: 'interior',
    iconType: 'aulas',
    isIndoor: true,
    dimensionsLabel: '3 Andares · 6 Salas',
    description:
      'Prédio acadêmico completo com recepção, corredor de armários, 6 salas de aula equipadas com quadros digitais, laboratórios educacionais e escada para o terraço.',
    previewImage: '/assets/aistudio/file_000000007c9c820ea2c116ccfeef9660_840e1a33.png',
    accentHex: '#38bdf8',
    mapX: 50,
    mapY: 36,
    islandAnchor: [0, 7.6, -4.5],
    connectedZones: ['patio_central', 'terraco_panoramico', 'diretoria', 'enfermaria', 'biblioteca'],
    duelArenaId: 'campo_treinamento',
    linkedStorySpotId: 'salas_aula',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'dormitorio_alfa',
    number: 4,
    name: 'Dormitório Alfa · Masculino (3 Andares)',
    shortName: 'Dormitório Alfa',
    subtitle: 'Quartos 101–120 · Pedro L & Morkai (103) · VX & Clark (101)',
    category: 'interior',
    iconType: 'dormitorio',
    isIndoor: true,
    dimensionsLabel: '3 Andares · Ala Masculina',
    description:
      'Residência masculina de 3 andares com recepção, sala comum, lavanderia e 20 quartos numerados (101 VX & Clark Kenny, 102 William Duarte & Luke, 103 Morkai & Pedro L com o mini Kaiju vivo, 104 Mistushi & Maike).',
    previewImage: '/assets/aistudio/file_000000006494820eaecbe1d2a2fc3f45_60b9426b.png',
    accentHex: '#60a5fa',
    mapX: 25,
    mapY: 50,
    islandAnchor: [-9.8, 3.2, -1.2],
    connectedZones: ['patio_central', 'dormitorio_omega', 'refeitorio'],
    duelArenaId: 'campus_externo',
    linkedStorySpotId: 'dormitorios',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'dormitorio_omega',
    number: 5,
    name: 'Dormitório Ômega · Feminino (3 Andares)',
    shortName: 'Dormitório Ômega',
    subtitle: 'Quartos 101–120 · Alice Moura & Isadora Black (101)',
    category: 'interior',
    iconType: 'dormitorio',
    isIndoor: true,
    dimensionsLabel: '3 Andares · Ala Feminina',
    description:
      'Residência feminina de 3 andares com identidade marfim e rosa-lilás, lounge iluminado, cabines de estudo, lavanderia e 20 quartos numerados incluindo o Quarto 101 (Alice Moura & Isadora Black).',
    previewImage: '/assets/aistudio/file_00000000666c820e9acf7cca92f382f2_39a838ea.png',
    accentHex: '#ec4899',
    mapX: 74,
    mapY: 42,
    islandAnchor: [10.4, 3.8, -7.8],
    connectedZones: ['patio_central', 'dormitorio_alfa', 'jardim_despertos'],
    duelArenaId: 'floresta_ilha',
    linkedStorySpotId: 'dormitorios',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'refeitorio',
    number: 6,
    name: 'Refeitório Nexus',
    shortName: 'Refeitório',
    subtitle: 'Mesas Sociais · Cozinha · Máquinas de Bebidas',
    category: 'interior',
    iconType: 'academia',
    isIndoor: true,
    dimensionsLabel: '44m × 34m',
    description:
      'Salão amplo com janelas panorâmicas, balcões de refeições interativas, cozinha visível e mesas onde os alunos se agrupam por afinidade e rivalidade.',
    previewImage: '/assets/aistudio/file_0000000039e8820e8c01c1b4d09db844_28c6bec6.png',
    accentHex: '#fb923c',
    mapX: 35,
    mapY: 61,
    islandAnchor: [-4.6, 3.8, 2.2],
    connectedZones: ['patio_central', 'dormitorio_alfa', 'entrada_principal'],
    duelArenaId: 'patio_escola',
    linkedStorySpotId: 'refeitorio',
    ambientTrack: 'cafeteria_chatter',
  },
  {
    id: 'biblioteca',
    number: 7,
    name: 'Biblioteca Nexus (3 Níveis)',
    shortName: 'Biblioteca Nexus',
    subtitle: 'Acervo dos Despertos · Seção Restrita',
    category: 'interior',
    iconType: 'aulas',
    isIndoor: true,
    dimensionsLabel: '3 Níveis · Monumental',
    description:
      'Biblioteca catedral de 3 níveis com escadarias, mesas iluminadas, 7 coleções interativas sobre despertos e uma Seção Restrita desbloqueável na campanha.',
    previewImage: '/assets/aistudio/file_00000000d1f8820e82674ce99e6feefe_aff70f98.png',
    accentHex: '#2dd4bf',
    mapX: 33,
    mapY: 36,
    islandAnchor: [-6.8, 5.2, -8.8],
    connectedZones: ['patio_central', 'edificio_academico', 'laboratorio_poderes'],
    duelArenaId: 'campo_treinamento',
    linkedStorySpotId: 'biblioteca',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'centro_treinamento',
    number: 8,
    name: 'Centro de Treinamento de Poderes',
    shortName: 'Centro de Treino',
    subtitle: '9 Setores Especializados · Hologramas & Alvos',
    category: 'combate',
    iconType: 'treinamento',
    isIndoor: true,
    dimensionsLabel: '9 Setores · 68m × 68m',
    description:
      'Complexo futurista dividido em 9 setores (superforça, elemental, mental, velocidade, defesa, invocações, precisão, simulação e capacidade destrutiva).',
    previewImage: '/assets/aistudio/file_00000000f1b8820e9e6903614663c2c7_7dacd949.png',
    accentHex: '#06b6d4',
    mapX: 70,
    mapY: 56,
    islandAnchor: [7.6, 3.6, -2.0],
    connectedZones: ['patio_central', 'academia_musculacao', 'coliseu_nexus', 'laboratorio_poderes'],
    duelArenaId: 'campo_treinamento',
    linkedStorySpotId: 'treinamento_avancado',
    ambientTrack: 'training_tech',
  },
  {
    id: 'academia_musculacao',
    number: 9,
    name: 'Academia de Musculação',
    shortName: 'Musculação',
    subtitle: 'Supino · Halteres · Esteiras · Sacos de Boxe',
    category: 'interior',
    iconType: 'treinamento',
    isIndoor: true,
    dimensionsLabel: '36m × 28m',
    description:
      'Centro esportivo iluminado com supino, barras, halteres, esteiras, bicicletas e sacos de boxe interativos integrados aos atributos reais do personagem.',
    previewImage: '/assets/aistudio/file_000000002ec8820e949125e86f009bcf_6fbb5446.png',
    accentHex: '#f97316',
    mapX: 80,
    mapY: 64,
    islandAnchor: [9.4, 3.2, 4.6],
    connectedZones: ['centro_treinamento', 'complexo_esportivo', 'complexo_aquatico'],
    duelArenaId: 'campo_treinamento',
    linkedStorySpotId: 'academia_fisica',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'coliseu_nexus',
    number: 10,
    name: 'Coliseu Nexus (Estádio 180m)',
    shortName: 'Coliseu Nexus',
    subtitle: 'Arquibancadas · Telões · Combates Oficiais',
    category: 'combate',
    iconType: 'campeonato',
    isIndoor: false,
    dimensionsLabel: '180m Diâmetro',
    description:
      'Estádio monumental com arquibancadas, telões holográficos, camarotes, vestiários, corredores subterrâneos e combates 3D ao vivo para assistir ou disputar.',
    previewImage: '/assets/aistudio/1797602176277_ac1587a7.jpg',
    accentHex: '#ef4444',
    mapX: 84,
    mapY: 50,
    islandAnchor: [10.8, 3.5, 1.4],
    connectedZones: ['patio_central', 'centro_treinamento', 'complexo_esportivo', 'subsolo_secreto'],
    duelArenaId: 'grand_tournament',
    linkedStorySpotId: 'arena',
    ambientTrack: 'colosseum_crowd',
  },
  {
    id: 'terraco_panoramico',
    number: 11,
    name: 'Terraço Panorâmico',
    shortName: 'Terraço',
    subtitle: 'Jardins Suspensos · Vista da Cidade · Encontros',
    category: 'campus',
    iconType: 'evento_especial',
    isIndoor: false,
    dimensionsLabel: '46m × 34m · Topo',
    description:
      'Terraço jardim no topo do Edifício Acadêmico com passarelas de madeira, lago ornamental, bancos, iluminação noturna e vista panorâmica para cenas especiais.',
    previewImage: '/assets/aistudio/1797602177787_26a808c5.jpg',
    accentHex: '#f472b6',
    mapX: 50,
    mapY: 22,
    islandAnchor: [0, 10.6, -7.4],
    connectedZones: ['edificio_academico', 'diretoria'],
    duelArenaId: 'patio_escola',
    linkedStorySpotId: 'mirantes',
    ambientTrack: 'campus_breeze',
  },
  {
    id: 'jardim_despertos',
    number: 12,
    name: 'Jardim dos Despertos',
    shortName: 'Jardim',
    subtitle: 'Lago de Carpas · Cachoeiras · Cerejeiras & Lanternas',
    category: 'natureza',
    iconType: 'natureza',
    isIndoor: false,
    dimensionsLabel: '100m × 80m',
    description:
      'Santuário botânico de 100 × 80m com lago animado, peixes koi, pontes arqueadas, cerejeiras com pétalas caindo, cachoeiras e lanternas refletidas à noite.',
    previewImage: '/assets/aistudio/1797602179913_dab2acd7.jpg',
    accentHex: '#ec4899',
    mapX: 66,
    mapY: 32,
    islandAnchor: [5.4, 4.4, -7.2],
    connectedZones: ['patio_central', 'dormitorio_omega', 'floresta_treinamento'],
    duelArenaId: 'patio_escola',
    linkedStorySpotId: 'jardim',
    ambientTrack: 'garden_water',
  },
  {
    id: 'enfermaria',
    number: 13,
    name: 'Enfermaria Nexus',
    shortName: 'Enfermaria',
    subtitle: 'Leitos · Recuperação de Vida · Visitas',
    category: 'interior',
    iconType: 'academia',
    isIndoor: true,
    dimensionsLabel: '30m × 22m',
    description:
      'Ala médica luminosa com recepção, leitos hospitalares, monitores e consultório onde alunos feridos se recuperam e podem receber visitas.',
    previewImage: '/assets/aistudio/1797602182134_66d8db34.jpg',
    accentHex: '#34d399',
    mapX: 40,
    mapY: 44,
    islandAnchor: [-3.4, 5.2, -3.0],
    connectedZones: ['edificio_academico', 'patio_central'],
    duelArenaId: 'campus_externo',
    linkedStorySpotId: 'enfermaria',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'laboratorio_poderes',
    number: 14,
    name: 'Laboratório de Poderes',
    shortName: 'Lab. de Poderes',
    subtitle: 'Câmaras de Contenção · Hologramas · Pesquisas',
    category: 'interior',
    iconType: 'treinamento',
    isIndoor: true,
    dimensionsLabel: '44m × 36m',
    description:
      'Laboratório futurista com câmaras cilíndricas de contenção energética, computadores científicos, observatório e alas desbloqueáveis de evolução de poderes.',
    previewImage: '/assets/aistudio/file_00000000b90c820e9c480e7b7f5f9a6b_cab15e4a.png',
    accentHex: '#818cf8',
    mapX: 25,
    mapY: 28,
    islandAnchor: [-7.4, 5.6, -9.8],
    connectedZones: ['biblioteca', 'centro_treinamento', 'subsolo_secreto'],
    duelArenaId: 'industrial',
    linkedStorySpotId: 'laboratorio',
    ambientTrack: 'training_tech',
  },
  {
    id: 'diretoria',
    number: 15,
    name: 'Diretoria & Sala dos Professores',
    shortName: 'Diretoria',
    subtitle: 'Gabinete do Diretor · Reuniões · Arquivos',
    category: 'interior',
    iconType: 'professores',
    isIndoor: true,
    dimensionsLabel: '34m × 26m',
    description:
      'Conjunto executivo de madeira nobre com gabinete do diretor, escritórios docentes, arquivos acadêmicos, troféus e convocações oficiais da campanha.',
    previewImage: '/assets/aistudio/1797602186612_f37deba0.jpg',
    accentHex: '#eab308',
    mapX: 59,
    mapY: 28,
    islandAnchor: [2.4, 9.2, -6.5],
    connectedZones: ['edificio_academico', 'terraco_panoramico'],
    duelArenaId: 'super_torneio',
    linkedStorySpotId: 'academia',
    ambientTrack: 'indoor_calm',
  },
  {
    id: 'complexo_aquatico',
    number: 16,
    name: 'Complexo Aquático',
    shortName: 'Piscina Olímpica',
    subtitle: 'Piscina Coberta · Teto de Vidro · Natação',
    category: 'interior',
    iconType: 'treinamento',
    isIndoor: true,
    dimensionsLabel: '54m × 36m',
    description:
      'Natatório olímpico com teto de vidro panorâmico, água ondulada e reflexiva, piscina de treinamento, vestiários e arquibancadas.',
    previewImage: '/assets/aistudio/1797602188735_d0c87af1.jpg',
    accentHex: '#0ea5e9',
    mapX: 74,
    mapY: 75,
    islandAnchor: [6.8, 2.2, 8.8],
    connectedZones: ['complexo_esportivo', 'academia_musculacao'],
    duelArenaId: 'campus_externo',
    linkedStorySpotId: 'praia',
    ambientTrack: 'pool_water',
  },
  {
    id: 'complexo_esportivo',
    number: 17,
    name: 'Complexo Esportivo (Pista 400m)',
    shortName: 'Complexo Esportivo',
    subtitle: 'Pista 400m · Campo · Quadras & Obstáculos',
    category: 'campus',
    iconType: 'treinamento',
    isIndoor: false,
    dimensionsLabel: '160m × 110m',
    description:
      'Complexo atlético ao ar livre com pista oficial de 400m, campo esportivo, quadras, circuito de obstáculos e competições periódicas.',
    previewImage: '/assets/aistudio/1797602190779_2da8af08.jpg',
    accentHex: '#22c55e',
    mapX: 65,
    mapY: 70,
    islandAnchor: [5.8, 2.6, 6.2],
    connectedZones: ['entrada_principal', 'coliseu_nexus', 'academia_musculacao', 'complexo_aquatico'],
    duelArenaId: 'campo_treinamento',
    linkedStorySpotId: 'academia_fisica',
    ambientTrack: 'campus_breeze',
  },
  {
    id: 'floresta_treinamento',
    number: 18,
    name: 'Floresta de Treinamento (600×600m)',
    shortName: 'Floresta 600m',
    subtitle: '4 Setores · Rios · Cachoeiras · Ruínas & Cavernas',
    category: 'natureza',
    iconType: 'natureza',
    isIndoor: false,
    dimensionsLabel: '600m × 600m · 4 Setores',
    description:
      'Região selvagem carregada por setores com trilhas, rios, cachoeiras, pontes, ruínas antigas, acampamento, cavernas e perigo progressivo conforme se afasta da academia.',
    previewImage: '/assets/aistudio/file_0000000008dc820e87b807b98f7ece97_0f078ab8.png',
    accentHex: '#10b981',
    mapX: 84,
    mapY: 20,
    islandAnchor: [6.8, 7.6, -13.4],
    connectedZones: ['jardim_despertos', 'coliseu_nexus'],
    duelArenaId: 'floresta_ilha',
    linkedStorySpotId: 'floresta',
    ambientTrack: 'forest_wild',
  },
  {
    id: 'subsolo_secreto',
    number: 19,
    name: 'Subsolo Secreto da Academia',
    shortName: 'Subsolo Secreto',
    subtitle: 'Câmaras Confidenciais · Arquivos · Contenção',
    category: 'secreto',
    iconType: 'evento_especial',
    isIndoor: true,
    dimensionsLabel: 'Subterrâneo · Restrito',
    description:
      'Instalações ocultas sob a Academia Nexus com corredores reforçados, tubos de contenção, arquivos confidenciais, luzes de emergência e segredos dos despertos.',
    previewImage: '/assets/aistudio/1797602195686_45f1926e.jpg',
    accentHex: '#e11d48',
    mapX: 14,
    mapY: 16,
    islandAnchor: [-9.2, 1.8, -11.6],
    connectedZones: ['laboratorio_poderes', 'coliseu_nexus'],
    duelArenaId: 'cidade_clandestina',
    linkedStorySpotId: 'cavernas',
    unlockRequirement: {
      minDay: 3,
      minRankIndex: 1,
      minMissions: 1,
      hint: 'Desbloqueie avançando na campanha (Dia 3+, Rank E+ ou 1 missão concluída — ou investigue o Laboratório).',
    },
    ambientTrack: 'underground_eerie',
  },
  {
    id: 'cidade_nexus',
    number: 20,
    name: 'Cidade Nexus 2.0 (5 Distritos)',
    shortName: 'Cidade Nexus',
    subtitle: 'Comercial · Residencial · Lazer · Praia & Píer · Esportivo',
    category: 'cidade',
    iconType: 'lojas',
    isIndoor: false,
    dimensionsLabel: '232m × 209m · 5 Distritos',
    description:
      'Cidade costeira viva com trânsito real, semáforos, civis com rotina diária, Centro Comercial, Bairro Residencial, Distrito de Lazer, Orla com praia e píer de pesca e Distrito Esportivo Urbano.',
    previewImage: '/assets/aistudio/1797602198008_f0da3324.jpg',
    accentHex: '#fb7185',
    mapX: 24,
    mapY: 84,
    islandAnchor: [-11.5, 1.9, 10.2],
    connectedZones: ['entrada_principal', 'refeitorio'],
    duelArenaId: 'cidade_metropole',
    linkedStorySpotId: 'cidade',
    ambientTrack: 'city_bustle',
  },
];

export function getNexusZoneById(id: NexusZoneId): NexusZoneMeta {
  return NEXUS_ZONES.find((z) => z.id === id) || NEXUS_ZONES[1];
}

export const getNexusZone = getNexusZoneById;

export function storySpotToNexusZone(spotId: IslandSpotId): NexusZoneId {
  switch (spotId) {
    case 'academia':
      return 'entrada_principal';
    case 'salas_aula':
      return 'edificio_academico';
    case 'biblioteca':
      return 'biblioteca';
    case 'laboratorio':
      return 'laboratorio_poderes';
    case 'enfermaria':
      return 'enfermaria';
    case 'refeitorio':
      return 'refeitorio';
    case 'dormitorios':
      return 'dormitorio_alfa';
    case 'patio':
      return 'patio_central';
    case 'arena':
      return 'coliseu_nexus';
    case 'academia_fisica':
      return 'academia_musculacao';
    case 'jardim':
    case 'cerejeira':
      return 'jardim_despertos';
    case 'floresta':
    case 'montanhas':
      return 'floresta_treinamento';
    case 'cavernas':
      return 'subsolo_secreto';
    case 'cidade':
    case 'lojas':
      return 'cidade_nexus';
    case 'praia':
      return 'complexo_aquatico';
    case 'mirantes':
      return 'terraco_panoramico';
    case 'treinamento_avancado':
      return 'centro_treinamento';
    default:
      return 'patio_central';
  }
}

export interface LibraryBookEntry {
  id: string;
  category:
    | 'História dos Despertos'
    | 'Classificação de Poderes'
    | 'Técnicas de Combate'
    | 'Controle de Energia'
    | 'Evolução de Habilidades'
    | 'Criaturas Sobrenaturais'
    | 'Eventos Históricos'
    | 'Seção Restrita';
  title: string;
  restricted?: boolean;
  summary: string;
  excerpt: string;
  xpBonus: number;
  knowledgeCategory: 'geral' | 'proprioPoder' | 'combate' | 'estrategico' | 'cientifico' | 'outrosPoderes';
  focusStat: keyof StudentAttributes;
}

export const NEXUS_LIBRARY_BOOKS: LibraryBookEntry[] = [
  {
    id: 'book_historia',
    category: 'História dos Despertos',
    title: 'Crônicas do Primeiro Despertar',
    summary: 'Como a Ilha Nexus foi erguida para proteger e instruir os primeiros jovens despertos.',
    excerpt:
      'Há trinta anos, anomalias gravitacionais e elementais revelaram a existência dos Despertos. A Academia Nexus foi fundada como refúgio científico e marcial para transformar instinto bruto em domínio consciente.',
    xpBonus: 38,
    knowledgeCategory: 'geral',
    focusStat: 'inteligencia',
  },
  {
    id: 'book_classificacao',
    category: 'Classificação de Poderes',
    title: 'Compêndio de Arquétipos & Ranks (F a EX)',
    summary: 'Taxonomia oficial entre poderes físicos, elementais, mentais, espaciais e pactuais.',
    excerpt:
      'Cada poder desperto responde a três vetores: densidade energética, custo metabólico e taxa de adaptação. Usuários de Superforça pura como Clark Kenny atingem picos cinéticos sem assinatura elemental.',
    xpBonus: 42,
    knowledgeCategory: 'outrosPoderes',
    focusStat: 'inteligencia',
  },
  {
    id: 'book_tecnicas',
    category: 'Técnicas de Combate',
    title: 'Tratado de Cadência, Guarda e Contra-Ataque',
    summary: 'Manual tático escrito pelo corpo docente para neutralizar adversários mais fortes.',
    excerpt:
      'Um combatente estratégico vence antes do segundo golpe: ler o eixo do ombro adversário reduz o tempo de reação em 32% e abre janelas decisivas contra ataques de área.',
    xpBonus: 45,
    knowledgeCategory: 'combate',
    focusStat: 'inteligenciaCombate',
  },
  {
    id: 'book_energia',
    category: 'Controle de Energia',
    title: 'Respiração de Fluxo & Estabilização de Aura',
    summary: 'Técnicas de contenção interna para evitar colapso de estamina em lutas longas.',
    excerpt:
      'Pulsações curtas e cadenciadas consomem metade da energia de descargas contínuas. Estudantes de Magnetismo e manipulação espacial obtêm precisão triplicada ao estabilizar o pulso.',
    xpBonus: 44,
    knowledgeCategory: 'proprioPoder',
    focusStat: 'dominioPoder',
  },
  {
    id: 'book_evolucao',
    category: 'Evolução de Habilidades',
    title: 'Despertar Secundário & Limites do Corpo',
    summary: 'Estudos sobre como o estresse extremo desbloqueia técnicas avançadas.',
    excerpt:
      'Sob pressão crítica em combate real, o sistema nervoso de um Desperto pode forçar uma segunda ressonância — fenômeno conhecido nos torneios como Despertar de Emergência.',
    xpBonus: 46,
    knowledgeCategory: 'estrategico',
    focusStat: 'adaptacao',
  },
  {
    id: 'book_criaturas',
    category: 'Criaturas Sobrenaturais',
    title: 'Bestiário da Ilha: Kaijus, Pactos e Entidades',
    summary: 'Registros raros sobre invocações autônomas e anomalias da Floresta de Treinamento.',
    excerpt:
      'Entidades vinculadas — como o Kaiju de Morkai ou os espíritos pactuais de Mistushi — compartilham frequência neural com seus portadores e exigem áreas reforçadas para treinamento.',
    xpBonus: 44,
    knowledgeCategory: 'outrosPoderes',
    focusStat: 'autocontrole',
  },
  {
    id: 'book_eventos',
    category: 'Eventos Históricos',
    title: 'O Incidente do Subsolo & A Barreira da Ilha',
    summary: 'Relato parcial dos antigos experimentos subterrâneos encerrados pela Diretoria.',
    excerpt:
      'Antes do Coliseu atual, o setor subterrâneo abrigou câmaras de amplificação de poder. Após uma sobrecarga de assinatura desconhecida, os acessos foram selados por ordem direta.',
    xpBonus: 48,
    knowledgeCategory: 'cientifico',
    focusStat: 'inteligencia',
  },
  {
    id: 'book_restrito_1',
    category: 'Seção Restrita',
    title: '[CONFIDENCIAL] Projeto Ascensão: Dossiê Nível EX',
    restricted: true,
    summary: 'Registros secretos sobre o verdadeiro propósito da Academia Nexus e do Subsolo.',
    excerpt:
      'Os registros selados revelam que a ilha foi construída sobre uma falha dimensional adormecida. Estudantes de ressonância rara — incluindo Pedro L, Maike e VX — são capazes de interagir diretamente com o núcleo subterrâneo.',
    xpBonus: 85,
    knowledgeCategory: 'cientifico',
    focusStat: 'dominioPoder',
  },
  {
    id: 'book_demonios_primordiais_origem',
    category: 'Seção Restrita',
    title: '[CONFIDENCIAL] Os Seis Demônios Primordiais',
    restricted: true,
    summary: 'Relatório secreto da Academia Nexus sobre os seis núcleos elementais artificiais criados por Malakor.',
    excerpt:
      'Investigações de campo confirmaram que Malakor sintetizou seis núcleos elementais artificiais: Gorath (Terra · 3,20 m), Ignar (Fogo · 2,80 m), Zephyros (Ar · 2,65 m), Thalass (Água · 2,95 m), Raikron (Raio · 2,75 m) e Sylvar (Planta · 2,90 m). Embora criados por Malakor, todos possuem autonomia própria, superataques ativos no Nível 1 e ameaçam diretamente a Ilha Nexus.',
    xpBonus: 95,
    knowledgeCategory: 'outrosPoderes',
    focusStat: 'inteligencia',
  },
  {
    id: 'book_demonios_elementos_taticas',
    category: 'Criaturas Sobrenaturais',
    title: 'Anatomia & Combate dos Seis Elementos Primordiais',
    summary: 'Perfil técnico de atributos, comportamento tático e contramedidas para Gorath, Ignar, Zephyros, Thalass, Raikron e Sylvar.',
    excerpt:
      'Gorath domina resistência tectônica (Colapso Continental 40% / Punho do Núcleo Terrestre 50%); Ignar funde obsidiana e magma solar (40% / 50%); Zephyros dita velocidade hipersônica (35% / 45%); Thalass calcula pressão abissal (40% / 50%); Raikron conduz plasma em alta voltagem (45% / 55%); Sylvar controla a flora ancestral (40% / 50%).',
    xpBonus: 90,
    knowledgeCategory: 'combate',
    focusStat: 'inteligenciaCombate',
  },
  {
    id: 'book_ascensao_de_nexus',
    category: 'Seção Restrita',
    title: '[PROTOCOLO ÔMEGA] A Ascensão de Nexus — Classe Absoluta',
    restricted: true,
    summary: 'Registro máximo da fusão permanente dos Seis Demônios Primordiais em Nexus (4,20 m · 850 kg).',
    excerpt:
      'Quando os seis núcleos entram em ressonância na câmara subterrânea, os seis demônios dissolvem-se em energia pura e originam NEXUS, o Demônio da Convergência: 4,20 m, 850 kg, placas ósseas angulares, seis chifres de obsidiana, núcleo hexagonal, seis manifestações elementais e 18 golpes elementais. Nexus não obedece a Malakor — seus superataques Cataclismo dos Seis Elementos (75%) e Gênese da Extinção (90%) são a maior ameaça já registrada.',
    xpBonus: 120,
    knowledgeCategory: 'estrategico',
    focusStat: 'dominioPoder',
  },
];

export interface ExpandedStudentPlacement {
  student: StudentRecord;
  zoneId: NexusZoneId;
  activity: string;
  isSeated: boolean;
  behavior: 'idle' | 'stroll' | 'seated' | 'train' | 'jog' | 'swim' | 'spar';
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Autonomous Student Routine Simulation across ALL 20 Nexus Zones!
 * Respects schedule, day/night, weather (rain moves outdoor students indoors!),
 * character signature routines (Pedro magnetism, Clark lifting, William shadows, Morkai + Kaiju, Sofia infirmary),
 * and friendships/rivalries.
 */
export function computeExpandedStudentPlacements(
  students: StudentRecord[],
  totalMinutes: number,
  gameDay: number,
  weather: WeatherCondition,
  protagonistId = 'pedro_azevedo',
): ExpandedStudentPlacement[] {
  const slot = getCurrentScheduleSlot(totalMinutes);
  const period: DayPeriod = getDayPeriod(totalMinutes);
  const bucket = Math.floor(totalMinutes / 75);
  const badWeather = weather === 'chuva' || weather === 'tempestade';

  const getStudentDormZone = (s: StudentRecord): NexusZoneId =>
    s.visual?.genderFrame === 'feminine' ? 'dormitorio_omega' : 'dormitorio_alfa';

  return students
    .filter((s) => s.id !== protagonistId && !isExcludedFromSchoolCampus(s))
    .map((student) => {
      const seed = hashSeed(`${student.id}_${gameDay}_${bucket}`);
      const ownDorm = getStudentDormZone(student);

      // Professor Malakor (calm human faculty routine — NEVER combat posture or monster form in Story Mode!)
      if (student.id === 'vilao_mahoraga') {
        if (slot.id === 'aula_2') {
          return {
            student,
            zoneId: 'edificio_academico',
            activity: 'Ministrando aula de Adaptação & Tática (Prof. Malakor)',
            isSeated: false,
            behavior: 'idle',
          };
        }
        if (period === 'noite') {
          return {
            student,
            zoneId: 'diretoria',
            activity: 'Analisando dossiês na Sala dos Professores',
            isSeated: false,
            behavior: 'idle',
          };
        }
        if (slot.id === 'almoco' || slot.id === 'intervalo') {
          return {
            student,
            zoneId: 'patio_central',
            activity: 'Caminhando com postura serena pelo Pátio Central',
            isSeated: false,
            behavior: 'stroll',
          };
        }
        const malakorZones: NexusZoneId[] = ['diretoria', 'edificio_academico', 'centro_treinamento', 'biblioteca'];
        const mz = malakorZones[seed % malakorZones.length];
        return {
          student,
          zoneId: mz,
          activity:
            mz === 'biblioteca'
              ? 'Lendo tratados de evolução biológica na Biblioteca'
              : mz === 'centro_treinamento'
              ? 'Observando o desempenho técnico dos alunos'
              : 'Coordenando atividades docentes',
          isSeated: false,
          behavior: mz === 'biblioteca' ? 'idle' : 'stroll',
        };
      }

      // Professor Jack: Classroom during classes, Diretoria / Colosseum / Courtyard otherwise
      if (student.role === 'Professor' || student.id === 'prof_jack') {
        if (slot.isClass) {
          return {
            student,
            zoneId: 'edificio_academico',
            activity: `Ministrando ${slot.shortTitle}`,
            isSeated: false,
            behavior: 'idle',
          };
        }
        if (period === 'noite') {
          return {
            student,
            zoneId: 'diretoria',
            activity: 'Revisando avaliações e missões na Diretoria',
            isSeated: false,
            behavior: 'idle',
          };
        }
        const profZones: NexusZoneId[] = ['diretoria', 'coliseu_nexus', 'patio_central', 'centro_treinamento'];
        return {
          student,
          zoneId: profZones[seed % profZones.length],
          activity: 'Supervisionando os despertos',
          isSeated: false,
          behavior: 'stroll',
        };
      }

      // Nighttime (19:30 - 06:00): Strict gender-matched dorms!
      // Dormitório Alfa (Masculino): 101 VX & Clark, 102 William & Luke, 103 Morkai & Pedro L (+ Kaiju), 104 Mistushi & Maike
      // Dormitório Ômega (Feminino): 101 Alice Moura & Isadora Black + alunas da academia
      if (period === 'noite') {
        if (student.id === 'morkai' || student.id === 'pedro_azevedo') {
          return {
            student,
            zoneId: seed % 5 === 0 ? 'terraco_panoramico' : 'dormitorio_alfa',
            activity:
              student.id === 'morkai'
                ? 'Cuidando do seu mini Kaiju no Quarto 103 (Dormitório Alfa)'
                : 'Estudando física e magnetismo no Quarto 103 (Dormitório Alfa)',
            isSeated: false,
            behavior: 'idle',
          };
        }
        if (
          student.id === 'vx' ||
          student.id === 'arthur_montenegro' ||
          student.id === 'william_duarte' ||
          student.id === 'luke' ||
          student.id === 'mistushi' ||
          student.id === 'maike'
        ) {
          return {
            student,
            zoneId: seed % 5 === 0 ? 'cidade_nexus' : 'dormitorio_alfa',
            activity:
              student.id === 'arthur_montenegro'
                ? 'Polindo seus óculos no Quarto 101 (Dormitório Alfa)'
                : student.id === 'vx'
                ? 'Revisando estratégias elementais no Quarto 101 (Dormitório Alfa)'
                : student.id === 'william_duarte'
                ? 'Lendo sob luz baixa no Quarto 102 (Dormitório Alfa)'
                : student.id === 'luke'
                ? 'Observando o céu pela janela do Quarto 102'
                : 'Descansando no Quarto 104 (Dormitório Alfa)',
            isSeated: false,
            behavior: 'idle',
          };
        }
        if (student.id === 'alice_moura' || student.id === 'isadora_black') {
          return {
            student,
            zoneId: seed % 5 === 0 ? 'jardim_despertos' : 'dormitorio_omega',
            activity:
              student.id === 'alice_moura'
                ? 'Organizando seu estúdio artístico no Quarto 101 (Dormitório Ômega)'
                : 'Lendo relatórios psíquicos no Quarto 101 (Dormitório Ômega)',
            isSeated: false,
            behavior: 'idle',
          };
        }
        const nightZones: NexusZoneId[] = [
          ownDorm,
          ownDorm,
          ownDorm,
          'cidade_nexus',
          'terraco_panoramico',
          'jardim_despertos',
          'biblioteca',
        ];
        const z = nightZones[seed % nightZones.length];
        return {
          student,
          zoneId: badWeather && (z === 'jardim_despertos' || z === 'terraco_panoramico') ? ownDorm : z,
          activity:
            z === 'cidade_nexus'
              ? 'Passeio noturno pelas ruas iluminadas da Cidade Nexus'
              : z === 'terraco_panoramico'
              ? 'Observando as luzes da cidade no Terraço'
              : z === 'biblioteca'
              ? 'Estudando silenciosamente na Biblioteca'
              : `Descansando no ${ownDorm === 'dormitorio_omega' ? 'Dormitório Ômega' : 'Dormitório Alfa'}`,
          isSeated: z === 'biblioteca',
          behavior: z === 'cidade_nexus' ? 'stroll' : z === 'biblioteca' ? 'seated' : 'idle',
        };
      }

      // Morning arrival (06:00 - 08:00): Students waking up in their own gender-assigned dorm & heading to campus!
      if (slot.id === 'manha_livre') {
        const morningPool: NexusZoneId[] = [
          'entrada_principal',
          'entrada_principal',
          'patio_central',
          'refeitorio',
          ownDorm,
          ownDorm,
          'edificio_academico',
        ];
        const z = morningPool[seed % morningPool.length];
        return {
          student,
          zoneId: z,
          activity:
            z === 'entrada_principal'
              ? 'Chegando pelos portões da Academia Nexus'
              : z === 'refeitorio'
              ? 'Tomando café da manhã no Refeitório'
              : z === ownDorm
              ? 'Se preparando no dormitório para as aulas'
              : 'Conversando com amigos antes do sinal',
          isSeated: z === 'refeitorio',
          behavior: z === 'refeitorio' ? 'seated' : 'stroll',
        };
      }

      // Class Hours: Majority inside Edifício Acadêmico (seated!), plus practical groups in Training/Lab/Library/Sports
      if (slot.isClass) {
        const coreClassIds = new Set([
          'william_duarte',
          'arthur_montenegro',
          'helena_vasconcelos',
          'dante_ferreira',
          'luna_martins',
          'sofia_nakamura',
          'morkai',
          'maike',
          'vx',
          'alice_moura',
          'isadora_black',
          'luke',
        ]);
        if (coreClassIds.has(student.id) || seed % 10 < 4) {
          return {
            student,
            zoneId: 'edificio_academico',
            activity: `Assistindo ${slot.shortTitle}`,
            isSeated: true,
            behavior: 'seated',
          };
        }
        const practicalZones: NexusZoneId[] = [
          'centro_treinamento',
          'biblioteca',
          'laboratorio_poderes',
          'complexo_esportivo',
          'complexo_aquatico',
          'enfermaria',
        ];
        const z = practicalZones[seed % practicalZones.length];
        return {
          student,
          zoneId: badWeather && z === 'complexo_esportivo' ? 'academia_musculacao' : z,
          activity:
            z === 'centro_treinamento'
              ? 'Aula prática de domínio de poder'
              : z === 'biblioteca'
              ? 'Pesquisa acadêmica na Biblioteca Nexus'
              : z === 'laboratorio_poderes'
              ? 'Avaliação energética no Laboratório'
              : z === 'complexo_aquatico'
              ? 'Treino de resistência aquática'
              : 'Atividade prática orientada',
          isSeated: false,
          behavior: z === 'complexo_aquatico' ? 'swim' : z === 'complexo_esportivo' ? 'jog' : 'train',
        };
      }

      // Lunch / Almoço: Refeitório packed + Cidade Nexus + Pátio + Jardim!
      if (slot.id === 'almoco') {
        const lunchPool: NexusZoneId[] = [
          'refeitorio',
          'refeitorio',
          'refeitorio',
          'patio_central',
          'cidade_nexus',
          'jardim_despertos',
          'terraco_panoramico',
        ];
        let z = lunchPool[seed % lunchPool.length];
        if (badWeather && (z === 'patio_central' || z === 'jardim_despertos' || z === 'terraco_panoramico')) {
          z = 'refeitorio';
        }
        return {
          student,
          zoneId: z,
          activity:
            z === 'refeitorio'
              ? 'Almoçando com amigos no Refeitório'
              : z === 'cidade_nexus'
              ? 'Almoçando nas cafeterias da Cidade Nexus'
              : 'Descansando no horário de almoço',
          isSeated: z === 'refeitorio',
          behavior: z === 'refeitorio' ? 'seated' : 'stroll',
        };
      }

      // Signature afternoon/free-time routines for iconic characters!
      if (student.id === 'pedro_azevedo' && seed % 2 === 0) {
        return {
          student,
          zoneId: 'centro_treinamento',
          activity: 'Praticando magnetismo com esferas metálicas',
          isSeated: false,
          behavior: 'train',
        };
      }
      if (student.id === 'arthur_montenegro') {
        const clarkZone: NexusZoneId = seed % 2 === 0 ? 'academia_musculacao' : 'centro_treinamento';
        return {
          student,
          zoneId: clarkZone,
          activity:
            clarkZone === 'academia_musculacao'
              ? 'Testando carga máxima no supino'
              : 'Testando levantamento de superforça',
          isSeated: false,
          behavior: 'train',
        };
      }
      if (student.id === 'william_duarte') {
        return {
          student,
          zoneId: seed % 2 === 0 ? 'centro_treinamento' : 'coliseu_nexus',
          activity: 'Praticando manipulação de sombras',
          isSeated: false,
          behavior: 'train',
        };
      }
      if (student.id === 'morkai') {
        return {
          student,
          zoneId: seed % 2 === 0 ? 'centro_treinamento' : 'floresta_treinamento',
          activity: 'Treinando em sincronia com seu Kaiju',
          isSeated: false,
          behavior: 'train',
        };
      }
      if (student.id === 'sofia_nakamura' && seed % 2 === 0) {
        return {
          student,
          zoneId: 'enfermaria',
          activity: 'Acompanhando alunos em recuperação na Enfermaria',
          isSeated: false,
          behavior: 'idle',
        };
      }
      if (student.id === 'helena_vasconcelos' && seed % 2 === 0) {
        return {
          student,
          zoneId: 'biblioteca',
          activity: 'Pesquisando classificação de poderes na Biblioteca',
          isSeated: false,
          behavior: 'idle',
        };
      }
      if (student.id === 'alice_moura' && !badWeather && seed % 2 === 0) {
        return {
          student,
          zoneId: 'jardim_despertos',
          activity: 'Criando borboletas ilusórias sob as cerejeiras',
          isSeated: false,
          behavior: 'stroll',
        };
      }
      if (student.id === 'vx' && seed % 2 === 0) {
        return {
          student,
          zoneId: 'coliseu_nexus',
          activity: 'Analisando duelos elementais no Coliseu',
          isSeated: false,
          behavior: 'spar',
        };
      }

      // Afternoon / Sunset free-time distribution across ALL remaining explorable zones
      const freePool: NexusZoneId[] = badWeather
        ? [
            'centro_treinamento',
            'academia_musculacao',
            'biblioteca',
            'refeitorio',
            'complexo_aquatico',
            'laboratorio_poderes',
            'coliseu_nexus',
            ownDorm,
            'enfermaria',
          ]
        : [
            'patio_central',
            'cidade_nexus',
            'cidade_nexus',
            'coliseu_nexus',
            'centro_treinamento',
            'jardim_despertos',
            'complexo_esportivo',
            'complexo_aquatico',
            'academia_musculacao',
            'terraco_panoramico',
            'floresta_treinamento',
            'biblioteca',
            'laboratorio_poderes',
            'entrada_principal',
          ];
      const z = freePool[seed % freePool.length];
      const spontaneousActivity =
        z === 'complexo_esportivo'
          ? 'Correndo voltas na pista de 400 metros'
          : z === 'complexo_aquatico'
          ? 'Treinando natação na piscina olímpica'
          : z === 'floresta_treinamento'
          ? 'Explorando trilhas da Floresta de Treinamento'
          : z === 'coliseu_nexus'
          ? 'Assistindo e disputando sparrings no Coliseu'
          : z === 'cidade_nexus'
          ? seed % 3 === 0
            ? 'Verificando mensagens no celular na Orla da Cidade'
            : seed % 3 === 1
            ? 'Conversando com amigos nas lojas da Cidade Nexus'
            : 'Tomando café e passeando pela Cidade Nexus'
          : z === 'jardim_despertos'
          ? seed % 2 === 0
            ? 'Lendo um livro à sombra das cerejeiras'
            : 'Meditando próximo ao lago de carpas'
          : z === 'biblioteca'
          ? 'Lendo e pesquisando na Biblioteca Nexus'
          : z === 'terraco_panoramico'
          ? 'Apreciando o pôr do sol no Terraço'
          : seed % 2 === 0
          ? 'Conversando com colegas pelo campus'
          : 'Checando mensagens no celular durante o tempo livre';
      return {
        student,
        zoneId: z,
        activity: spontaneousActivity,
        isSeated: z === 'biblioteca' || (z === 'jardim_despertos' && seed % 2 === 0),
        behavior:
          z === 'complexo_esportivo'
            ? 'jog'
            : z === 'complexo_aquatico'
            ? 'swim'
            : z === 'coliseu_nexus'
            ? 'spar'
            : z === 'centro_treinamento' || z === 'academia_musculacao'
            ? 'train'
            : z === 'biblioteca'
            ? 'seated'
            : 'stroll',
      };
    });
}
