import { StudentRecord, RankLetter } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { isExcludedFromSchoolCampus } from '../data/nexusWorldCatalog';
import {
  computeCompatibility,
  getAllCanonicalNpcPairBonds,
  getStudentMeta,
} from './studentPersonalities';
import {
  FriendshipTier,
  IslandSpotId,
  KnowledgeCategoryId,
  KnowledgeProfile,
  NpcMissionLogEntry,
  NpcRpgProgress,
  RelationshipRecord,
  ReputationTier,
  RomanceStage,
  StoryRpgSaveState,
  StoryTournamentMatch,
  StoryTournamentState,
  VnScene,
} from './storyTypes';
import {
  CLASS_SUBJECTS,
  DYNAMIC_EVENTS,
  getTournamentTitleForEdition,
  ISLAND_SPOTS,
  RANK_ORDER,
  RANK_REQUIREMENTS,
  STORY_MISSIONS,
  UNLOCKABLE_TECHNIQUES,
} from './worldCatalog';

export const STORY_RPG_STORAGE_KEY = 'academia_nexus_story_rpg_v1';

export interface RoutineBlockDef {
  id: string;
  startMinute: number;
  endMinute: number;
  label: string;
  shortLabel: string;
}

export const DAILY_ROUTINE_BLOCKS: RoutineBlockDef[] = [
  { id: 'cafe', startMinute: 7 * 60, endMinute: 8 * 60, label: 'Café da manhã e preparação', shortLabel: 'Café da Manhã' },
  { id: 'teoricas', startMinute: 8 * 60, endMinute: 10 * 60, label: 'Aulas teóricas', shortLabel: 'Aulas Teóricas' },
  { id: 'praticas', startMinute: 10 * 60, endMinute: 12 * 60, label: 'Aulas práticas', shortLabel: 'Aulas Práticas' },
  { id: 'almoco', startMinute: 12 * 60, endMinute: 14 * 60, label: 'Almoço e tempo livre', shortLabel: 'Almoço' },
  { id: 'missoes', startMinute: 14 * 60, endMinute: 17 * 60, label: 'Missões, estudos e exploração', shortLabel: 'Missões & Ilha' },
  { id: 'treinos', startMinute: 17 * 60, endMinute: 19 * 60, label: 'Treinamentos individuais e em grupo', shortLabel: 'Treinamentos' },
  { id: 'social', startMinute: 19 * 60, endMinute: 22 * 60, label: 'Socialização, estudos e encontros', shortLabel: 'Noite Social' },
  { id: 'descanso', startMinute: 22 * 60, endMinute: 24 * 60, label: 'Descanso e eventos noturnos', shortLabel: 'Descanso' },
];

export function getRoutineBlock(minuteOfDay: number): RoutineBlockDef {
  const m = Math.max(0, Math.min(1439, Math.floor(minuteOfDay)));
  for (const b of DAILY_ROUTINE_BLOCKS) {
    if (m >= b.startMinute && m < b.endMinute) return b;
  }
  return m < 7 * 60 ? DAILY_ROUTINE_BLOCKS[0] : DAILY_ROUTINE_BLOCKS[DAILY_ROUTINE_BLOCKS.length - 1];
}

export function formatTimeHHMM(minuteOfDay: number): string {
  const clamped = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getCalendarInfo(day: number): {
  day: number;
  dayOfMonth: number;
  week: number;
  month: number;
  weekdayName: string;
  weekdayShort: string;
  nextTournamentDay: number;
  daysUntilTournament: number;
  tournamentEdition: number;
} {
  const d = Math.max(1, day);
  const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const shorts = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const idx = (d - 1) % 7;
  const week = Math.floor((d - 1) / 7) + 1;
  const month = Math.floor((d - 1) / 30) + 1;
  const dayOfMonth = ((d - 1) % 30) + 1;
  const edition = Math.ceil(d / 15);
  const nextTournamentDay = edition * 15;
  return {
    day: d,
    dayOfMonth,
    week,
    month,
    weekdayName: weekdays[idx],
    weekdayShort: shorts[idx],
    nextTournamentDay,
    daysUntilTournament: Math.max(0, nextTournamentDay - d),
    tournamentEdition: edition,
  };
}

export function getFriendshipTier(amizade: number): FriendshipTier {
  if (amizade <= -51) return 'Inimigos';
  if (amizade <= -1) return 'Rivais';
  if (amizade <= 19) return 'Desconhecidos';
  if (amizade <= 39) return 'Conhecidos';
  if (amizade <= 59) return 'Amigos';
  if (amizade <= 79) return 'Grandes Amigos';
  return 'Melhores Amigos';
}

export function getRomanceStage(score: number, status: RelationshipRecord['romanceStatus']): RomanceStage {
  if (status === 'namoro') return 'Relacionamento consolidado';
  if (score >= 90) return 'Relacionamento consolidado';
  if (score >= 80) return 'Possibilidade de declaração';
  if (score >= 60) return 'Sentimentos desenvolvidos';
  if (score >= 40) return 'Interesse romântico';
  if (score >= 20) return 'Curiosidade';
  return 'Sem interesse';
}

export function getReputationTier(rep: number): ReputationTier {
  if (rep >= 900) return 'Lenda da Academia Nexus';
  if (rep >= 620) return 'Elite da academia';
  if (rep >= 400) return 'Referência entre os alunos';
  if (rep >= 240) return 'Destaque acadêmico';
  if (rep >= 120) return 'Aluno respeitado';
  if (rep >= 40) return 'Aluno promissor';
  return 'Desconhecido';
}

export function getKnowledgeAverage(k: KnowledgeProfile): number {
  const vals = Object.values(k);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function getRankIndex(rank: RankLetter): number {
  return Math.max(0, RANK_ORDER.indexOf(rank));
}

export function getNextRank(rank: RankLetter): RankLetter | null {
  const idx = getRankIndex(rank);
  return idx < RANK_ORDER.length - 1 ? RANK_ORDER[idx + 1] : null;
}

export function evaluateRankPromotionEligibility(
  protagonist: StudentRecord,
  state: StoryRpgSaveState,
): {
  nextRank: RankLetter | null;
  eligible: boolean;
  missing: string[];
  examOpponentId?: string;
} {
  const nextRank = getNextRank(state.academicRank);
  if (!nextRank) return { nextRank: null, eligible: false, missing: ['Rank máximo EX atingido'] };
  const req = RANK_REQUIREMENTS[nextRank];
  const avgK = getKnowledgeAverage(state.knowledge);
  const missing: string[] = [];
  if (protagonist.level < req.minLevel) missing.push(`Nível ${protagonist.level}/${req.minLevel}`);
  if (avgK < req.minKnowledgeAvg) missing.push(`Conhecimento médio ${avgK}/${req.minKnowledgeAvg}`);
  if (state.powerMastery < req.minMastery) missing.push(`Domínio de Poder ${Math.round(state.powerMastery)}/${req.minMastery}`);
  if (state.completedMissionIds.length < req.minMissions) {
    missing.push(`Missões ${state.completedMissionIds.length}/${req.minMissions}`);
  }
  if (state.reputation < req.minReputation) missing.push(`Reputação ${state.reputation}/${req.minReputation}`);
  return {
    nextRank,
    eligible: missing.length === 0,
    missing,
    examOpponentId: req.examOpponentId,
  };
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function computeNpcSpotForBlock(
  student: StudentRecord,
  blockId: string,
  day: number,
): { spotId: IslandSpotId; activity: string } {
  const meta = getStudentMeta(student.id);
  const seed = deterministicHash(`${student.id}_${day}_${blockId}`);

  if (student.id === 'prof_jack') {
    if (blockId === 'teoricas' || blockId === 'praticas') return { spotId: 'salas_aula', activity: 'Ministrando aula na Academia' };
    if (blockId === 'almoco') return { spotId: 'cidade', activity: 'Comprando doces na praça' };
    if (blockId === 'treinos') return { spotId: 'arena', activity: 'Supervisionando treinos na Arena' };
    if (blockId === 'descanso') return { spotId: 'academia', activity: 'Revisando registros da diretoria' };
    return { spotId: 'patio', activity: 'Observando os estudantes' };
  }

  if (blockId === 'cafe') {
    const spots: IslandSpotId[] = ['refeitorio', 'refeitorio', 'dormitorios', 'patio'];
    const spotId = spots[seed % spots.length];
    return { spotId, activity: spotId === 'refeitorio' ? 'Tomando café da manhã' : 'Se preparando para o dia' };
  }

  if (blockId === 'teoricas') {
    if (meta.personality.interesseAcademico >= 45 || seed % 10 < 7) {
      const studySpots: IslandSpotId[] = ['salas_aula', 'salas_aula', 'biblioteca', 'laboratorio'];
      const spotId = studySpots[seed % studySpots.length];
      return { spotId, activity: spotId === 'salas_aula' ? 'Assistindo aula teórica' : 'Estudo dirigido' };
    }
    return { spotId: meta.favoriteSpots[0] || 'patio', activity: 'Treinando por conta própria' };
  }

  if (blockId === 'praticas') {
    const pracSpots: IslandSpotId[] = ['arena', 'academia_fisica', 'laboratorio', 'salas_aula', 'enfermaria'];
    if (student.id === 'sofia_nakamura') return { spotId: 'enfermaria', activity: 'Prática de primeiros socorros' };
    if (student.id === 'pedro_azevedo' || student.id === 'aurora_klein') {
      return { spotId: 'laboratorio', activity: 'Experimento de controle energético' };
    }
    const spotId = pracSpots[seed % pracSpots.length];
    return { spotId, activity: 'Aula prática supervisionada' };
  }

  if (blockId === 'almoco') {
    const lunchSpots: IslandSpotId[] = ['refeitorio', 'refeitorio', 'cidade', 'patio', 'cerejeira', 'jardim'];
    const spotId = lunchSpots[seed % lunchSpots.length];
    return { spotId, activity: spotId === 'refeitorio' ? 'Almoçando com colegas' : 'Pausa do almoço' };
  }

  if (blockId === 'missoes') {
    const spotId = meta.favoriteSpots[seed % meta.favoriteSpots.length] || 'floresta';
    const actBySpot: Partial<Record<IslandSpotId, string>> = {
      floresta: 'Em patrulha na floresta',
      cavernas: 'Explorando cristais nas cavernas',
      montanhas: 'Subindo trilhas de treino',
      biblioteca: 'Pesquisando estratégias',
      laboratorio: 'Calibrando poder no laboratório',
      cerejeira: 'Relaxando sob a cerejeira',
      jardim: 'Cuidando do jardim botânico',
      cidade: 'Visitando cafés da cidade',
    };
    return { spotId, activity: actBySpot[spotId] || 'Realizando atividade da tarde' };
  }

  if (blockId === 'treinos') {
    if (meta.personality.competitividade >= 60) {
      const tSpots: IslandSpotId[] = ['arena', 'academia_fisica', 'treinamento_avancado'];
      const spotId = tSpots[seed % tSpots.length];
      return { spotId, activity: 'Treinamento intensivo de combate' };
    }
    const spotId = meta.favoriteSpots[seed % meta.favoriteSpots.length] || 'patio';
    return { spotId, activity: 'Praticando domínio de poder' };
  }

  if (blockId === 'social') {
    const socialSpots: IslandSpotId[] = ['cidade', 'patio', 'cerejeira', 'praia', 'mirantes', 'lojas', 'refeitorio'];
    const spotId = seed % 2 === 0 ? meta.favoriteSpots[seed % meta.favoriteSpots.length] : socialSpots[seed % socialSpots.length];
    return { spotId, activity: 'Socializando e aproveitando a noite' };
  }

  // Descanso (22:00+)
  if (meta.personality.disciplina >= 60 || seed % 3 !== 0) {
    return { spotId: 'dormitorios', activity: 'Descansando no dormitório' };
  }
  return { spotId: 'mirantes', activity: 'Observando o céu noturno' };
}

export function createInitialStoryState(
  students: StudentRecord[],
  protagonistId: string,
  initialDay = 1,
): StoryRpgSaveState {
  const protagonist = students.find((s) => s.id === protagonistId) || students[0];
  const canonicalBonds = getAllCanonicalNpcPairBonds();
  const relationships: Record<string, RelationshipRecord> = {};
  const npcProgress: Record<string, NpcRpgProgress> = {};
  const block = getRoutineBlock(8 * 60);

  for (const s of students) {
    if (isExcludedFromSchoolCampus(s) && s.id !== protagonist.id) continue;
    if (s.id !== protagonist.id) {
      const canon = canonicalBonds.find(
        (b) =>
          (b.aId === protagonist.id && b.bId === s.id) ||
          (b.bId === protagonist.id && b.aId === s.id),
      );
      relationships[s.id] = {
        targetId: s.id,
        amizade: canon ? canon.amizade : s.id === 'prof_jack' ? 28 : 12,
        rivalidade: canon ? canon.rivalidade : s.id === 'william_duarte' ? 50 : 8,
        confianca: canon ? Math.max(15, Math.round((canon.amizade + 40) * 0.6)) : 16,
        afinidade: canon ? Math.max(20, Math.round((canon.amizade + 50) * 0.6)) : 20,
        interesseRomantico: 0,
        comprometimento: 0,
        compatibilidade: computeCompatibility(protagonist, s),
        romanceChapterCompleted: 0,
        romanceStatus: 'none',
        interactionsToday: 0,
        lastInteractionDay: initialDay,
        discoveredFacts: [],
        giftsGiven: 0,
        datesCompleted: 0,
        duelsFoughtTogether: 0,
      };
    }

    const pos = computeNpcSpotForBlock(s, block.id, initialDay);
    const meta = getStudentMeta(s.id);
    const baseK = Math.round(meta.personality.inteligencia * 0.28 + s.level * 0.7);
    npcProgress[s.id] = {
      studentId: s.id,
      academicRank: s.rank || 'E',
      knowledge: {
        geral: Math.min(99, baseK + 4),
        proprioPoder: Math.min(99, baseK + 6),
        combate: Math.min(99, Math.round(meta.personality.competitividade * 0.28 + s.level * 0.7)),
        estrategico: Math.min(99, baseK + 2),
        cientifico: Math.min(99, Math.round(meta.personality.interesseAcademico * 0.28 + s.level * 0.6)),
        outrosPoderes: Math.min(99, baseK),
      },
      powerMastery: Math.min(100, Math.round(14 + s.level * 1.4)),
      missionsCompleted: s.level > 5 ? 3 : 1,
      classesAttended: 2,
      tournamentsWon: s.tournamentsWon || 0,
      reputation: Math.round(20 + s.wins * 12 + s.level * 6),
      currentSpotId: pos.spotId,
      currentActivity: pos.activity,
    };
  }

  return {
    version: 1,
    day: initialDay,
    minuteOfDay: 8 * 60 + 15,
    currentSpotId: 'salas_aula',
    energy: 100,
    maxEnergy: 100,
    credits: 180,
    reputation: 30,
    academicRank: protagonist.rank || 'F',
    powerMastery: Math.min(100, Math.round(16 + protagonist.level * 1.6)),
    knowledge: {
      geral: 12,
      proprioPoder: 16,
      combate: 14,
      estrategico: 14,
      cientifico: 10,
      outrosPoderes: 10,
    },
    unlockedTechniqueIds: [],
    relationships,
    npcPairBonds: canonicalBonds,
    npcProgress,
    activeMissions: [
      { missionId: 'm_treino_especial', acceptedDay: initialDay, status: 'ativa' },
    ],
    completedMissionIds: [],
    npcMissionHistory: [
      {
        id: 'init_log_1',
        day: initialDay,
        timeStr: '07:40',
        missionTitle: 'Patrulha matinal da ilha',
        missionRank: 'E',
        participants: ['vx', 'arthur_montenegro'],
        success: true,
        summary: 'VX e Clark Kenny concluíram a patrulha matinal disputando quem chegava primeiro ao mirante.',
      },
    ],
    appointments: [
      {
        id: 'appt_torneio_1',
        day: 15,
        minuteOfDay: 14 * 60,
        title: 'Torneio dos Novatos (1º Campeonato)',
        spotId: 'arena',
        kind: 'torneio',
      },
    ],
    activeTournament: null,
    championArchive: [],
    triggeredEventIds: [],
    eventHistory: [
      {
        id: 'ev_init',
        eventId: 'boas_vindas',
        day: initialDay,
        timeStr: '08:00',
        title: 'Início do Semestre na Academia Nexus',
        outcome: 'Sua jornada escolar e competitiva na ilha começou! O 1º Torneio acontece no Dia 15.',
      },
    ],
    inventory: {
      gift_cafe_especial: 1,
      gift_doce_cerejeira: 1,
      gift_lanche_proteico: 1,
    },
    classesAttendedTotal: 0,
    classesAttendedToday: [],
    lastSimulatedBlockKey: `${initialDay}_${block.id}`,
    vnSettings: {
      textSpeed: 'normal',
      autoPlay: false,
    },
  };
}

export function loadStoryRpgState(
  students: StudentRecord[],
  protagonistId: string,
  fallbackDay = 1,
): StoryRpgSaveState {
  try {
    const raw = localStorage.getItem(STORY_RPG_STORAGE_KEY);
    if (!raw) return createInitialStoryState(students, protagonistId, fallbackDay);
    const parsed = JSON.parse(raw) as Partial<StoryRpgSaveState>;
    const fresh = createInitialStoryState(students, protagonistId, parsed.day || fallbackDay);

    const excludedIds = new Set(
      students
        .filter((s) => isExcludedFromSchoolCampus(s) && s.id !== protagonistId)
        .map((s) => s.id),
    );

    const mergedRelationships: StoryRpgSaveState['relationships'] = {
      ...fresh.relationships,
      ...(parsed.relationships || {}),
    };
    const mergedNpcProgress: StoryRpgSaveState['npcProgress'] = {
      ...fresh.npcProgress,
      ...(parsed.npcProgress || {}),
    };
    for (const badId of excludedIds) {
      delete mergedRelationships[badId];
      delete mergedNpcProgress[badId];
    }

    let sanitizedTournament = parsed.activeTournament ?? fresh.activeTournament;
    if (
      sanitizedTournament &&
      sanitizedTournament.participants.some((pid) => excludedIds.has(pid))
    ) {
      sanitizedTournament = null;
    }

    return {
      ...fresh,
      ...parsed,
      activeTournament: sanitizedTournament,
      knowledge: { ...fresh.knowledge, ...(parsed.knowledge || {}) },
      relationships: mergedRelationships,
      npcProgress: mergedNpcProgress,
      inventory: { ...fresh.inventory, ...(parsed.inventory || {}) },
      vnSettings: { ...fresh.vnSettings, ...(parsed.vnSettings || {}) },
    };
  } catch {
    return createInitialStoryState(students, protagonistId, fallbackDay);
  }
}

export function saveStoryRpgState(state: StoryRpgSaveState): void {
  try {
    localStorage.setItem(STORY_RPG_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Deterministic stat/knowledge/mastery/level combat resolver for Story Mode NPC tournament matches.
 * Never purely random — reflects genuine academic + combat progression!
 */
export function resolveDeterministicNpcMatch(
  s1: StudentRecord,
  s2: StudentRecord,
  state: StoryRpgSaveState,
  seedSalt: string,
): { winnerId: string; loserId: string; reason: string } {
  const scoreFor = (st: StudentRecord): number => {
    const prog = state.npcProgress[st.id];
    const avgK = prog ? getKnowledgeAverage(prog.knowledge) : 20;
    const mastery = prog ? prog.powerMastery : 20;
    const attrSum =
      st.attributes.forcaFisica +
      st.attributes.velocidade +
      st.attributes.inteligenciaCombate * 1.4 +
      st.attributes.dominioPoder * 1.3 +
      st.attributes.resistencia +
      st.attributes.determinacao;
    return st.level * 12 + avgK * 2.2 + mastery * 1.8 + attrSum * 0.45;
  };

  const p1Score = scoreFor(s1);
  const p2Score = scoreFor(s2);
  const h = deterministicHash(`${s1.id}_${s2.id}_${state.day}_${seedSalt}`) % 100;
  // Small ±6% tactical variance so upsets happen only between close rivals
  const p1Final = p1Score * (0.94 + (h / 100) * 0.12);
  const p2Final = p2Score * (0.94 + (((h + 47) % 100) / 100) * 0.12);
  const winner = p1Final >= p2Final ? s1 : s2;
  const loser = winner.id === s1.id ? s2 : s1;
  const gap = Math.abs(p1Final - p2Final);
  const reason = gap > 95 ? 'Nocaute' : gap > 45 ? 'Domínio Tático' : 'Decisão Técnica';
  return { winnerId: winner.id, loserId: loser.id, reason };
}

export function createPeriodicTournament(
  edition: number,
  scheduledDay: number,
  students: StudentRecord[],
  protagonistId: string,
  state: StoryRpgSaveState,
  playerRegistered: boolean,
): StoryTournamentState {
  // Rank eligible NPCs by ambition + competitiveness + level
  const candidates = students
    .filter((s) => s.id !== protagonistId && s.role !== 'Professor' && s.id !== 'vilao_mahoraga' && !isExcludedFromSchoolCampus(s))
    .sort((a, b) => {
      const mA = getStudentMeta(a.id).personality;
      const mB = getStudentMeta(b.id).personality;
      const scoreA = mA.competitividade + mA.ambicao + a.level * 2 + (deterministicHash(`${a.id}_${edition}`) % 35);
      const scoreB = mB.competitividade + mB.ambicao + b.level * 2 + (deterministicHash(`${b.id}_${edition}`) % 35);
      return scoreB - scoreA;
    });

  const pool = playerRegistered
    ? [protagonistId, ...candidates.slice(0, 7).map((s) => s.id)]
    : candidates.slice(0, 8).map((s) => s.id);

  const matches: StoryTournamentMatch[] = [
    { id: `t${edition}_q0`, round: 0, slot: 0, p1Id: pool[0] || null, p2Id: pool[1] || null, winnerId: null },
    { id: `t${edition}_q1`, round: 0, slot: 1, p1Id: pool[2] || null, p2Id: pool[3] || null, winnerId: null },
    { id: `t${edition}_q2`, round: 0, slot: 2, p1Id: pool[4] || null, p2Id: pool[5] || null, winnerId: null },
    { id: `t${edition}_q3`, round: 0, slot: 3, p1Id: pool[6] || null, p2Id: pool[7] || null, winnerId: null },
    { id: `t${edition}_s0`, round: 1, slot: 0, p1Id: null, p2Id: null, winnerId: null },
    { id: `t${edition}_s1`, round: 1, slot: 1, p1Id: null, p2Id: null, winnerId: null },
    { id: `t${edition}_f0`, round: 2, slot: 0, p1Id: null, p2Id: null, winnerId: null },
  ];

  return {
    id: `story_tourney_${edition}`,
    edition,
    name: getTournamentTitleForEdition(edition),
    scheduledDay,
    status: state.day >= scheduledDay ? 'em_andamento' : 'inscricoes',
    playerRegistered,
    participants: pool,
    matches,
    championId: null,
    runnerUpId: null,
  };
}

export function recordStoryTournamentResult(
  tournament: StoryTournamentState,
  matchId: string,
  winnerId: string,
  reason: string,
): StoryTournamentState {
  const matches = tournament.matches.map((m) =>
    m.id === matchId ? { ...m, winnerId, reason } : { ...m },
  );

  const findMatch = (round: 0 | 1 | 2, slot: number) =>
    matches.find((m) => m.round === round && m.slot === slot);

  // Propagate winners to semifinals & final
  const q0 = findMatch(0, 0);
  const q1 = findMatch(0, 1);
  const q2 = findMatch(0, 2);
  const q3 = findMatch(0, 3);
  const s0 = findMatch(1, 0);
  const s1 = findMatch(1, 1);
  const f0 = findMatch(2, 0);

  if (s0) {
    s0.p1Id = q0?.winnerId || null;
    s0.p2Id = q1?.winnerId || null;
  }
  if (s1) {
    s1.p1Id = q2?.winnerId || null;
    s1.p2Id = q3?.winnerId || null;
  }
  if (f0) {
    f0.p1Id = s0?.winnerId || null;
    f0.p2Id = s1?.winnerId || null;
  }

  let championId = tournament.championId;
  let runnerUpId = tournament.runnerUpId;
  let status = tournament.status;
  if (f0?.winnerId) {
    championId = f0.winnerId;
    runnerUpId = f0.winnerId === f0.p1Id ? f0.p2Id : f0.p1Id;
    status = 'encerrado';
  }

  return {
    ...tournament,
    matches,
    championId,
    runnerUpId,
    status,
  };
}

/**
 * Simulates the living campus efficiently ONLY when crossing into a new daily routine block or day.
 * Zero per-frame overhead on Android!
 */
export function simulateWorldTimeBlock(
  state: StoryRpgSaveState,
  students: StudentRecord[],
  protagonistId: string,
): { nextState: StoryRpgSaveState; triggeredEvent: VnScene | null } {
  const block = getRoutineBlock(state.minuteOfDay);
  const blockKey = `${state.day}_${block.id}`;
  if (state.lastSimulatedBlockKey === blockKey) {
    return { nextState: state, triggeredEvent: null };
  }

  const nextNpcProgress: Record<string, NpcRpgProgress> = { ...state.npcProgress };
  const nextMissionHistory: NpcMissionLogEntry[] = [...state.npcMissionHistory];
  const nextBonds = state.npcPairBonds.map((b) => ({ ...b }));
  const timeStr = formatTimeHHMM(state.minuteOfDay);

  for (const s of students) {
    if (isExcludedFromSchoolCampus(s) && s.id !== protagonistId) continue;
    const prev = nextNpcProgress[s.id];
    const pos = computeNpcSpotForBlock(s, block.id, state.day);
    if (!prev) continue;
    const meta = getStudentMeta(s.id);
    const updated: NpcRpgProgress = {
      ...prev,
      currentSpotId: pos.spotId,
      currentActivity: pos.activity,
      knowledge: { ...prev.knowledge },
    };

    // NPCs grow realistically from classes and training!
    if ((block.id === 'teoricas' || block.id === 'praticas') && meta.personality.interesseAcademico >= 40) {
      updated.classesAttended += 1;
      const cat: KnowledgeCategoryId = block.id === 'teoricas' ? 'geral' : 'combate';
      updated.knowledge[cat] = Math.min(100, updated.knowledge[cat] + 1);
      updated.powerMastery = Math.min(100, updated.powerMastery + 0.5);
    } else if (block.id === 'treinos' && meta.personality.competitividade >= 50) {
      updated.powerMastery = Math.min(100, updated.powerMastery + 0.8);
      updated.knowledge.proprioPoder = Math.min(100, updated.knowledge.proprioPoder + 1);
      updated.reputation += 2;
    }

    // Independent academic rank auto-promotion for NPCs based on their progress
    const nextRank = getNextRank(updated.academicRank);
    if (nextRank) {
      const req = RANK_REQUIREMENTS[nextRank];
      if (
        s.level >= req.minLevel &&
        getKnowledgeAverage(updated.knowledge) >= req.minKnowledgeAvg &&
        updated.powerMastery >= req.minMastery
      ) {
        updated.academicRank = nextRank;
      }
    }

    nextNpcProgress[s.id] = updated;
  }

  // Autonomous NPC mission completion during the afternoon block (14:00–17:00)
  if (block.id === 'missoes') {
    const seed = deterministicHash(`npc_mission_${state.day}`);
    const mission = STORY_MISSIONS[seed % STORY_MISSIONS.length];
    const activeNpcs = students.filter(
      (s) => s.id !== protagonistId && s.role !== 'Professor' && s.id !== 'vilao_mahoraga' && !isExcludedFromSchoolCampus(s),
    );
    if (activeNpcs.length >= 2) {
      const lead = activeNpcs[seed % activeNpcs.length];
      const partner = activeNpcs[(seed + 7) % activeNpcs.length];
      const leadProg = nextNpcProgress[lead.id];
      const partnerProg = nextNpcProgress[partner.id];
      const success = (lead.level + partner.level + (seed % 10)) >= mission.minLevel * 2;
      if (leadProg) {
        leadProg.missionsCompleted += success ? 1 : 0;
        leadProg.reputation += success ? 14 : 4;
      }
      if (partnerProg) {
        partnerProg.missionsCompleted += success ? 1 : 0;
        partnerProg.reputation += success ? 12 : 4;
      }
      // Update NPC-to-NPC friendship between mission partners
      const existingBond = nextBonds.find(
        (b) =>
          (b.aId === lead.id && b.bId === partner.id) ||
          (b.bId === lead.id && b.aId === partner.id),
      );
      if (existingBond) {
        existingBond.amizade = Math.min(100, existingBond.amizade + (success ? 3 : 1));
      } else {
        nextBonds.push({ aId: lead.id, bId: partner.id, amizade: 24, rivalidade: 10 });
      }

      nextMissionHistory.unshift({
        id: `npc_m_${state.day}_${seed}`,
        day: state.day,
        timeStr,
        missionTitle: mission.title,
        missionRank: mission.rank,
        participants: [lead.id, partner.id],
        success,
        summary: success
          ? `${lead.name} e ${partner.name} concluíram "${mission.title}" (Rank ${mission.rank}) com sucesso!`
          : `${lead.name} e ${partner.name} enfrentaram dificuldades em "${mission.title}", mas retornaram em segurança.`,
      });
    }
  }

  // Periodic 15-day tournament lifecycle (announce 3 days before, start on exact day 15, 30, 45...)
  const cal = getCalendarInfo(state.day);
  let activeTournament = state.activeTournament;
  if (
    cal.daysUntilTournament <= 3 &&
    (!activeTournament || activeTournament.edition < cal.tournamentEdition)
  ) {
    activeTournament = createPeriodicTournament(
      cal.tournamentEdition,
      cal.nextTournamentDay,
      students,
      protagonistId,
      state,
      false,
    );
  }
  if (activeTournament && state.day >= activeTournament.scheduledDay && activeTournament.status === 'inscricoes') {
    activeTournament = { ...activeTournament, status: 'em_andamento' };
  }

  // Check if a non-repeating Dynamic Event triggers at the player's current spot
  let triggeredEvent: VnScene | null = null;
  let triggeredEventIds = state.triggeredEventIds;
  const candidateEv = DYNAMIC_EVENTS.find(
    (ev) =>
      !state.triggeredEventIds.includes(ev.id) &&
      state.day >= ev.minDay &&
      (!ev.spotId || ev.spotId === state.currentSpotId),
  );
  if (candidateEv) {
    triggeredEventIds = [...state.triggeredEventIds, candidateEv.id];
    triggeredEvent = {
      id: `dyn_${candidateEv.id}`,
      title: `Evento Dinâmico · ${candidateEv.title}`,
      spotId: candidateEv.spotId || state.currentSpotId,
      primaryCharacterId: candidateEv.speakerId,
      lines: candidateEv.lines,
    };
  }

  const nextState: StoryRpgSaveState = {
    ...state,
    npcProgress: nextNpcProgress,
    npcPairBonds: nextBonds,
    npcMissionHistory: nextMissionHistory.slice(0, 40),
    activeTournament,
    triggeredEventIds,
    lastSimulatedBlockKey: blockKey,
  };

  return { nextState, triggeredEvent };
}

export function advanceStoryClock(
  state: StoryRpgSaveState,
  deltaMinutes: number,
  students: StudentRecord[],
  protagonistId: string,
  onNewDay?: () => void,
): { nextState: StoryRpgSaveState; triggeredEvent: VnScene | null; rolledNewDay: boolean } {
  let day = state.day;
  let minute = state.minuteOfDay + deltaMinutes;
  let rolledNewDay = false;
  let energy = state.energy;
  let classesAttendedToday = state.classesAttendedToday;
  const relationships = { ...state.relationships };

  if (minute >= 24 * 60) {
    day += 1;
    minute = 7 * 60;
    rolledNewDay = true;
    energy = Math.min(state.maxEnergy, Math.max(energy, 85));
    classesAttendedToday = [];
    for (const key of Object.keys(relationships)) {
      relationships[key] = { ...relationships[key], interactionsToday: 0, lastInteractionDay: day };
    }
    onNewDay?.();
  }

  const intermediate: StoryRpgSaveState = {
    ...state,
    day,
    minuteOfDay: minute,
    energy,
    classesAttendedToday,
    relationships,
  };

  const { nextState, triggeredEvent } = simulateWorldTimeBlock(intermediate, students, protagonistId);
  return { nextState, triggeredEvent, rolledNewDay };
}

export interface RankingRow {
  student: StudentRecord;
  academicRank: RankLetter;
  overallScore: number;
  combatScore: number;
  studyScore: number;
  masteryScore: number;
  activityScore: number;
  tournamentsWon: number;
}

export function buildAcademicRankings(
  students: StudentRecord[],
  protagonistId: string,
  state: StoryRpgSaveState,
): RankingRow[] {
  return students
    .filter((s) => s.role !== 'Professor' && s.id !== 'vilao_mahoraga' && !isExcludedFromSchoolCampus(s))
    .map((s) => {
      const isPlayer = s.id === protagonistId;
      const prog = state.npcProgress[s.id];
      const rank = isPlayer ? state.academicRank : prog?.academicRank || s.rank;
      const knowledgeAvg = isPlayer
        ? getKnowledgeAverage(state.knowledge)
        : prog
        ? getKnowledgeAverage(prog.knowledge)
        : 20;
      const mastery = isPlayer ? state.powerMastery : prog?.powerMastery || 20;
      const missions = isPlayer ? state.completedMissionIds.length : prog?.missionsCompleted || 0;
      const classes = isPlayer ? state.classesAttendedTotal : prog?.classesAttended || 0;
      const rep = isPlayer ? state.reputation : prog?.reputation || 20;
      const tourneys = isPlayer
        ? state.championArchive.filter((c) => c.championId === s.id).length + (s.tournamentsWon || 0)
        : (prog?.tournamentsWon || 0) + (s.tournamentsWon || 0);

      const combatScore = Math.round(s.level * 12 + s.wins * 18 + s.attributes.inteligenciaCombate * 1.2);
      const studyScore = Math.round(knowledgeAvg * 4 + classes * 14);
      const masteryScore = Math.round(mastery * 5 + s.attributes.dominioPoder * 1.5);
      const activityScore = Math.round(missions * 22 + classes * 10 + rep * 0.4);
      const overallScore = Math.round(
        combatScore * 0.32 +
          studyScore * 0.24 +
          masteryScore * 0.24 +
          activityScore * 0.2 +
          tourneys * 120 +
          getRankIndex(rank) * 45,
      );

      return {
        student: s,
        academicRank: rank,
        overallScore,
        combatScore,
        studyScore,
        masteryScore,
        activityScore,
        tournamentsWon: tourneys,
      };
    })
    .sort((a, b) => b.overallScore - a.overallScore);
}

export function getAvailableTechniquesForCharacter(
  protagonist: StudentRecord,
  state: StoryRpgSaveState,
) {
  return UNLOCKABLE_TECHNIQUES.filter(
    (t) => t.characterId === 'all' || t.characterId === protagonist.id,
  ).map((tech) => {
    const unlocked = state.unlockedTechniqueIds.includes(tech.id);
    const rankOk = getRankIndex(state.academicRank) >= getRankIndex(tech.requiredRank);
    const levelOk = protagonist.level >= tech.requiredLevel;
    const knowledgeOk = (state.knowledge[tech.requiredKnowledgeCategory] || 0) >= tech.requiredKnowledge;
    const masteryOk = state.powerMastery >= tech.requiredMastery;
    const canUnlock = !unlocked && rankOk && levelOk && knowledgeOk && masteryOk;
    return { tech, unlocked, canUnlock, rankOk, levelOk, knowledgeOk, masteryOk };
  });
}

export function getRecommendedDailyClass(minuteOfDay: number, day: number) {
  const block = getRoutineBlock(minuteOfDay);
  const matching = CLASS_SUBJECTS.filter((c) =>
    block.id === 'teoricas' ? c.scheduleBlock === 'teorica' : c.scheduleBlock === 'pratica',
  );
  const list = matching.length > 0 ? matching : CLASS_SUBJECTS;
  return list[(day - 1) % list.length];
}

export function getBirthdaysToday(students: StudentRecord[], day: number): StudentRecord[] {
  const cal = getCalendarInfo(day);
  return students.filter((s) => {
    const meta = getStudentMeta(s.id);
    return meta.birthdayDay === cal.dayOfMonth && meta.birthdayMonth === ((cal.month - 1) % 12) + 1;
  });
}

export function getLocationLabel(spotId: IslandSpotId): string {
  return ISLAND_SPOTS.find((s) => s.id === spotId)?.name || spotId;
}

export function buildTournamentAwardScene(
  tournament: StoryTournamentState,
  students: StudentRecord[],
  protagonistId: string,
): VnScene {
  const champ = students.find((s) => s.id === tournament.championId);
  const isPlayerChamp = tournament.championId === protagonistId;
  const champPower = champ ? getPowerById(champ.powerId).name : 'Poder Desperto';
  return {
    id: `tourney_awards_${tournament.edition}`,
    title: `Cerimônia de Premiação · ${tournament.name}`,
    spotId: 'arena',
    primaryCharacterId: isPlayerChamp ? 'prof_jack' : champ?.id || 'prof_jack',
    lines: [
      {
        speakerId: 'narrador',
        text: `Os holofotes dourados da Arena Nexus iluminam o pódio central. A edição #${tournament.edition} — ${tournament.name} — chega ao grande encerramento!`,
      },
      {
        speakerId: 'prof_jack',
        expression: 'feliz',
        text: isPlayerChamp
          ? `Parabéns ao nosso grande campeão!! Você provou que estratégia, treino e controle superam qualquer obstáculo nesta ilha!`
          : `Grande torneio! ${champ?.name || 'O campeão'} levou o troféu com domínio absoluto de ${champPower}!`,
      },
      {
        speakerId: isPlayerChamp ? 'arthur_montenegro' : champ?.id || 'vx',
        expression: 'confiante',
        text: isPlayerChamp
          ? `Mandou demais!! Todo mundo na Academia Nexus tá falando da sua vitória! No próximo torneio daqui a 15 dias eu vou atrás desse cinturão!`
          : `Valeu a luta! O nível da Academia Nexus só sobe a cada quinze dias — preparem-se para o próximo campeonato!`,
        effect: {
          reputationDelta: isPlayerChamp ? 120 : 30,
          creditsDelta: isPlayerChamp ? 350 : 80,
          xpGain: isPlayerChamp ? 180 : 60,
          logOutcome: `${tournament.name} encerrado! Campeão: ${champ?.name || 'Desconhecido'}.`,
        },
      },
    ],
  };
}
