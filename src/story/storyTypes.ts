import { ArenaId, RankLetter, StudentAttributes } from '../types/game';
import { CampusLocationId } from '../data/campusSchedule';

export type StandardExpression =
  | 'neutro'
  | 'feliz'
  | 'irritado'
  | 'triste'
  | 'surpreso'
  | 'assustado'
  | 'confiante'
  | 'determinado'
  | 'entediado'
  | 'ameacador'
  | 'furioso'
  | 'ferido';

export type RomanceExpression =
  | 'apaixonada'
  | 'corada'
  | 'timida'
  | 'enciumada'
  | 'emocionada'
  | 'carinhosa';

export type VnExpression = StandardExpression | RomanceExpression;

export const STANDARD_EXPRESSIONS: StandardExpression[] = [
  'neutro',
  'feliz',
  'irritado',
  'triste',
  'surpreso',
  'assustado',
  'confiante',
  'determinado',
  'entediado',
  'ameacador',
  'furioso',
  'ferido',
];

export const ROMANCE_EXPRESSIONS: RomanceExpression[] = [
  'apaixonada',
  'corada',
  'timida',
  'enciumada',
  'emocionada',
  'carinhosa',
];

export interface StudentPersonalityProfile {
  inteligencia: number;
  coragem: number;
  disciplina: number;
  arrogancia: number;
  empatia: number;
  timidez: number;
  competitividade: number;
  lealdade: number;
  sociabilidade: number;
  ambicao: number;
  controleEmocional: number;
  ciumes: number;
  interesseAcademico: number;
}

export type IslandSpotId =
  | 'academia'
  | 'salas_aula'
  | 'biblioteca'
  | 'laboratorio'
  | 'enfermaria'
  | 'refeitorio'
  | 'dormitorios'
  | 'patio'
  | 'arena'
  | 'academia_fisica'
  | 'jardim'
  | 'cerejeira'
  | 'floresta'
  | 'montanhas'
  | 'cavernas'
  | 'cidade'
  | 'lojas'
  | 'praia'
  | 'mirantes'
  | 'treinamento_avancado';

export interface IslandSpotDef {
  id: IslandSpotId;
  name: string;
  shortName: string;
  category: 'academia' | 'natureza' | 'cidade' | 'combate';
  description: string;
  openHour: number;
  closeHour: number;
  travelMinutes: number;
  campusAnchorId: CampusLocationId;
  duelArenaId: ArenaId;
  accentHex: string;
  activities: {
    id: string;
    label: string;
    minutes: number;
    energyCost: number;
    description: string;
    kind: 'class' | 'train' | 'study' | 'rest' | 'social' | 'mission' | 'shop' | 'explore';
  }[];
}

export type KnowledgeCategoryId =
  | 'geral'
  | 'proprioPoder'
  | 'combate'
  | 'estrategico'
  | 'cientifico'
  | 'outrosPoderes';

export type KnowledgeProfile = Record<KnowledgeCategoryId, number>;

export type FriendshipTier =
  | 'Inimigos'
  | 'Rivais'
  | 'Desconhecidos'
  | 'Conhecidos'
  | 'Amigos'
  | 'Grandes Amigos'
  | 'Melhores Amigos';

export type RomanceStage =
  | 'Sem interesse'
  | 'Curiosidade'
  | 'Interesse romântico'
  | 'Sentimentos desenvolvidos'
  | 'Possibilidade de declaração'
  | 'Relacionamento consolidado';

export type RomanceEnding = 'none' | 'namoro' | 'amizade_profunda' | 'afastamento';

export interface RelationshipRecord {
  targetId: string;
  amizade: number; // -100 to 100
  rivalidade: number; // 0 to 100 (independent from friendship!)
  confianca: number; // 0 to 100
  afinidade: number; // 0 to 100
  interesseRomantico: number; // 0 to 100 (only meaningful for 13 romanceable heroines)
  comprometimento: number; // 0 to 100
  compatibilidade: number; // 0 to 100
  romanceChapterCompleted: number; // 0..6
  romanceStatus: RomanceEnding;
  interactionsToday: number;
  lastInteractionDay: number;
  discoveredFacts: string[];
  giftsGiven: number;
  datesCompleted: number;
  duelsFoughtTogether: number;
}

export interface NpcPairBond {
  aId: string;
  bId: string;
  amizade: number;
  rivalidade: number;
}

export interface StudentMetaProfile {
  studentId: string;
  folderName: string;
  birthdayDay: number; // 1..30 within month
  birthdayMonth: number; // 1..12
  favoriteSpots: IslandSpotId[];
  likedGiftTags: string[];
  dislikedGiftTags: string[];
  speechStyle:
    | 'estrategico'
    | 'arrogante'
    | 'energetico'
    | 'frio'
    | 'explosivo'
    | 'timido'
    | 'gentil'
    | 'misterioso'
    | 'elegante'
    | 'protetor'
    | 'brincalhao'
    | 'caotico'
    | 'mentor';
  romanceEligible: boolean;
  personality: StudentPersonalityProfile;
}

export type ClassSubjectId =
  | 'teoria_poderes'
  | 'controle_energia'
  | 'combate_corpo'
  | 'estrategia_combate'
  | 'controle_emocional'
  | 'resistencia_fisica'
  | 'tecnicas_defensivas'
  | 'tecnicas_ofensivas'
  | 'historia_despertos'
  | 'pesquisa_poderes'
  | 'trabalho_equipe'
  | 'primeiros_socorros';

export interface ClassSubjectDef {
  id: ClassSubjectId;
  name: string;
  professor: string;
  spotId: IslandSpotId;
  scheduleBlock: 'teorica' | 'pratica';
  durationMinutes: number;
  energyCost: number;
  xpReward: number;
  masteryReward: number;
  knowledgeCategory: KnowledgeCategoryId;
  knowledgeReward: number;
  focusStat: keyof StudentAttributes;
  description: string;
}

export type MissionCategory =
  | 'treinamento'
  | 'patrulha'
  | 'investigacao'
  | 'resgate'
  | 'coleta'
  | 'escolta'
  | 'combate_simulado'
  | 'torneio'
  | 'academica'
  | 'personagem';

export interface StoryMissionDef {
  id: string;
  title: string;
  category: MissionCategory;
  rank: RankLetter;
  spotId: IslandSpotId;
  description: string;
  durationMinutes: number;
  energyCost: number;
  minLevel: number;
  rewardXp: number;
  rewardMastery: number;
  rewardCredits: number;
  rewardReputation: number;
  knowledgeCategory: KnowledgeCategoryId;
  knowledgeGain: number;
  recommendedPartnerId?: string;
  requiresDuelOpponentId?: string;
  repeatable?: boolean;
}

export interface ActiveMissionState {
  missionId: string;
  acceptedDay: number;
  partnerId?: string;
  status: 'ativa' | 'concluida' | 'falhou';
}

export interface NpcMissionLogEntry {
  id: string;
  day: number;
  timeStr: string;
  missionTitle: string;
  missionRank: RankLetter;
  participants: string[];
  success: boolean;
  summary: string;
}

export interface UnlockableTechniqueDef {
  id: string;
  characterId: string | 'all';
  name: string;
  description: string;
  requiredLevel: number;
  requiredRank: RankLetter;
  requiredKnowledgeCategory: KnowledgeCategoryId;
  requiredKnowledge: number;
  requiredMastery: number;
  category: 'Ofensiva' | 'Defensiva' | 'Elemental' | 'Tática' | 'Suporte';
}

export interface GiftItemDef {
  id: string;
  name: string;
  price: number;
  tags: string[];
  description: string;
  energyRestore?: number;
}

export interface CalendarAppointment {
  id: string;
  day: number;
  minuteOfDay: number;
  title: string;
  spotId: IslandSpotId;
  withStudentId?: string;
  kind: 'treino' | 'encontro' | 'aula' | 'missao' | 'torneio' | 'aniversario' | 'evento';
  completed?: boolean;
}

export interface StoryTournamentMatch {
  id: string;
  round: 0 | 1 | 2; // 0 = Quartas, 1 = Semi, 2 = Final
  slot: number;
  p1Id: string | null;
  p2Id: string | null;
  winnerId: string | null;
  reason?: string;
}

export interface StoryTournamentState {
  id: string;
  edition: number;
  name: string;
  scheduledDay: number;
  status: 'anunciado' | 'inscricoes' | 'em_andamento' | 'encerrado';
  playerRegistered: boolean;
  participants: string[];
  matches: StoryTournamentMatch[];
  championId: string | null;
  runnerUpId: string | null;
}

export interface TournamentChampionArchive {
  edition: number;
  name: string;
  day: number;
  championId: string;
  championName: string;
  runnerUpName: string;
  playerPlacement: string;
}

export interface DynamicEventDef {
  id: string;
  title: string;
  category: 'academico' | 'social' | 'clima' | 'competicao' | 'misterio' | 'festival';
  minDay: number;
  spotId?: IslandSpotId;
  summary: string;
  speakerId: string;
  expression: VnExpression;
  lines: VnLine[];
}

export interface DynamicEventLog {
  id: string;
  eventId: string;
  day: number;
  timeStr: string;
  title: string;
  outcome: string;
}

export type ReputationTier =
  | 'Desconhecido'
  | 'Aluno promissor'
  | 'Aluno respeitado'
  | 'Destaque acadêmico'
  | 'Referência entre os alunos'
  | 'Elite da academia'
  | 'Lenda da Academia Nexus';

export interface NpcRpgProgress {
  studentId: string;
  academicRank: RankLetter;
  knowledge: KnowledgeProfile;
  powerMastery: number; // 0..100
  missionsCompleted: number;
  classesAttended: number;
  tournamentsWon: number;
  reputation: number;
  currentSpotId: IslandSpotId;
  currentActivity: string;
}

export interface StoryDuelRequest {
  opponentId: string;
  arenaId: ArenaId;
  context: 'spar' | 'rival' | 'mission' | 'tournament' | 'promotion_exam';
  label: string;
  tournamentMatchId?: string;
  missionId?: string;
  targetRank?: RankLetter;
}

export interface StoryDuelResult {
  request: StoryDuelRequest;
  winnerId: string | null;
  protagonistWon: boolean;
  reason: string;
}

export interface VnEffect {
  friendshipDelta?: number;
  rivalryDelta?: number;
  trustDelta?: number;
  affinityDelta?: number;
  romanceDelta?: number;
  commitmentDelta?: number;
  xpGain?: number;
  masteryGain?: number;
  energyDelta?: number;
  creditsDelta?: number;
  reputationDelta?: number;
  minutesAdvance?: number;
  knowledgeCategory?: KnowledgeCategoryId;
  knowledgeGain?: number;
  scheduleAppointment?: Omit<CalendarAppointment, 'id'>;
  startDuel?: StoryDuelRequest;
  completeRomanceChapter?: { heroineId: string; chapter: number; ending?: RomanceEnding };
  discoverFact?: { targetId: string; fact: string };
  logOutcome?: string;
}

export interface VnChoice {
  id: string;
  label: string;
  hint?: string;
  nextLineIndex?: number;
  responseLines?: VnLine[];
  effect?: VnEffect;
}

export interface VnLine {
  speakerId: string | 'narrador' | 'player';
  speakerName?: string;
  expression?: VnExpression;
  secondarySpeakerId?: string;
  secondaryExpression?: VnExpression;
  text: string;
  choices?: VnChoice[];
  effect?: VnEffect;
}

export interface VnScene {
  id: string;
  title: string;
  spotId: IslandSpotId;
  primaryCharacterId?: string;
  isRomanceScene?: boolean;
  lines: VnLine[];
}

export interface StoryRpgSaveState {
  version: number;
  day: number;
  minuteOfDay: number; // 420 = 07:00 .. 1440
  currentSpotId: IslandSpotId;
  energy: number; // 0..100
  maxEnergy: number;
  credits: number;
  reputation: number;
  academicRank: RankLetter;
  powerMastery: number; // 0..100
  knowledge: KnowledgeProfile;
  unlockedTechniqueIds: string[];
  relationships: Record<string, RelationshipRecord>;
  npcPairBonds: NpcPairBond[];
  npcProgress: Record<string, NpcRpgProgress>;
  activeMissions: ActiveMissionState[];
  completedMissionIds: string[];
  npcMissionHistory: NpcMissionLogEntry[];
  appointments: CalendarAppointment[];
  activeTournament: StoryTournamentState | null;
  championArchive: TournamentChampionArchive[];
  triggeredEventIds: string[];
  eventHistory: DynamicEventLog[];
  inventory: Record<string, number>;
  classesAttendedTotal: number;
  classesAttendedToday: string[];
  lastSimulatedBlockKey: string;
  vnSettings: {
    textSpeed: 'normal' | 'rapido' | 'instantaneo';
    autoPlay: boolean;
  };
  currentNexusZoneId?: string;
  discoveredZones?: string[];
  weather?: 'limpo' | 'nublado' | 'chuva' | 'tempestade' | 'neblina';
  graphicsPreset?: 'baixo' | 'medio' | 'alto' | 'ultra';
  maxFps?: 30 | 60 | 90 | 120;
  cameraMode?: 'isometrica' | 'terceira_pessoa' | 'elevada' | 'vista_aerea';
  protagonistId?: string;
  savedExplorationPos?: {
    zoneId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
}
