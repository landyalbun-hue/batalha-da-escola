import {
  ArenaId,
  GraphicsSettings,
  MatchSummary,
  StudentRecord,
  TournamentMatch,
  TournamentState,
} from '../types/game';
import { createInitialStudents, getStudentPowerRating } from '../data/studentsInitial';
import { CUSTOM_HERO_ID } from '../data/customCharacterSystem';

const STORAGE_KEY = 'academia_nexus_save_v1';

export interface SavePayload {
  students: StudentRecord[];
  history: MatchSummary[];
  tournament: TournamentState | null;
  graphics: GraphicsSettings;
  selectedArenaId: ArenaId;
  gameDay: number;
  storyProtagonistId?: string;
}

export const DEFAULT_GRAPHICS: GraphicsSettings = {
  resolution: '480x270',
  quality: 'high',
  vertexJitter: true,
  scanlines: false,
  showHitboxes: false,
  soundEnabled: true,
  forceLandscapeMobile: false,
  infiniteBattleTime: false,
};

export function loadGameState(): SavePayload {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        students: createInitialStudents(),
        history: [],
        tournament: null,
        graphics: { ...DEFAULT_GRAPHICS },
        selectedArenaId: 'grand_tournament',
        gameDay: 1,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavePayload>;
    const gameDay = typeof parsed.gameDay === 'number' && parsed.gameDay >= 1 ? Math.floor(parsed.gameDay) : 1;
    const defaults = createInitialStudents();
    const savedMap = new Map((parsed.students || []).map((s) => [s.id, s]));
    const students = defaults.map((def) => {
      const saved = savedMap.get(def.id);
      if (!saved) {
        return def.id === 'mistushi'
          ? { ...def, pactChargesRemaining: 4, pactChargesDay: gameDay }
          : def;
      }
      const isClarkMigration = def.id === 'arthur_montenegro';
      const isPedroLMigration = def.id === 'pedro_azevedo';
      const isMalakorMigration = def.id === 'vilao_mahoraga';
      const isUpdatedVisual =
        def.id === 'morkai' ||
        def.id === 'mistushi' ||
        def.id === 'maike' ||
        def.id === 'vx' ||
        def.id === 'gorath' ||
        def.id === 'ignar' ||
        def.id === 'zephyros' ||
        def.id === 'thalass' ||
        def.id === 'raikron' ||
        def.id === 'sylvar' ||
        def.id === 'nexus' ||
        isClarkMigration ||
        isPedroLMigration ||
        isMalakorMigration;
      const pactDay = typeof saved.pactChargesDay === 'number' ? saved.pactChargesDay : gameDay;
      const pactChargesRemaining =
        def.powerId === 'vinculo_pactual' || saved.powerId === 'vinculo_pactual'
          ? pactDay !== gameDay
            ? 4
            : typeof saved.pactChargesRemaining === 'number'
              ? Math.max(0, Math.min(4, Math.floor(saved.pactChargesRemaining)))
              : 4
          : saved.pactChargesRemaining;
      const maikeInventory =
        def.id === 'maike' || saved.powerId === 'dominio_dimensional'
          ? Array.isArray(saved.maikeInventory) && saved.maikeInventory.length > 0
            ? Array.from(new Set(saved.maikeInventory))
            : def.maikeInventory
              ? [...def.maikeInventory]
              : undefined
          : saved.maikeInventory;
      return {
        ...def,
        ...saved,
        name:
          isClarkMigration || isPedroLMigration || isMalakorMigration
            ? def.name
            : saved.name || def.name,
        role: def.role,
        personality: isUpdatedVisual ? def.personality : saved.personality || def.personality,
        story: isUpdatedVisual ? def.story : saved.story || def.story,
        adaptedPowers: isMalakorMigration ? {} : saved.adaptedPowers ? { ...saved.adaptedPowers } : {},
        pactChargesRemaining,
        pactChargesDay: gameDay,
        maikeInventory,
        level: typeof saved.level === 'number' && saved.level >= 1 ? saved.level : 1,
        levelXp: typeof saved.levelXp === 'number' ? saved.levelXp : 0,
        attributes: { ...def.attributes, ...(saved.attributes || {}) },
        visual: isUpdatedVisual ? { ...def.visual } : { ...def.visual, ...(saved.visual || {}) },
        traits:
          isClarkMigration || isPedroLMigration || isMalakorMigration
            ? { ...def.traits }
            : { ...def.traits, ...(saved.traits || {}) },
      };
    });

    // Preserve the player's single custom created character (strictly max 1)
    const savedCustom = (parsed.students || []).find(
      (s) => s.id === CUSTOM_HERO_ID || s.isCustom,
    );
    if (savedCustom) {
      const normalizedCustom: StudentRecord = {
        ...savedCustom,
        id: CUSTOM_HERO_ID,
        isCustom: true,
        role: 'Aluno',
        level: typeof savedCustom.level === 'number' && savedCustom.level >= 1 ? savedCustom.level : 5,
        levelXp: typeof savedCustom.levelXp === 'number' ? savedCustom.levelXp : 0,
        pactChargesRemaining:
          savedCustom.powerId === 'vinculo_pactual'
            ? typeof savedCustom.pactChargesRemaining === 'number'
              ? Math.max(0, Math.min(4, Math.floor(savedCustom.pactChargesRemaining)))
              : 4
            : savedCustom.pactChargesRemaining,
        pactChargesDay: gameDay,
      };
      students.push(normalizedCustom);
    }

    const storyProtagonistId =
      parsed.storyProtagonistId === CUSTOM_HERO_ID && savedCustom
        ? CUSTOM_HERO_ID
        : 'pedro_azevedo';

    return {
      students,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 60) : [],
      tournament: parsed.tournament || null,
      graphics: { ...DEFAULT_GRAPHICS, ...(parsed.graphics || {}) },
      selectedArenaId: parsed.selectedArenaId || 'grand_tournament',
      gameDay,
      storyProtagonistId,
    };
  } catch {
    return {
      students: createInitialStudents(),
      history: [],
      tournament: null,
      graphics: { ...DEFAULT_GRAPHICS },
      selectedArenaId: 'grand_tournament',
      gameDay: 1,
    };
  }
}

export function saveGameState(payload: SavePayload): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function resetGameState(): SavePayload {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return {
    students: createInitialStudents(),
    history: [],
    tournament: null,
    graphics: { ...DEFAULT_GRAPHICS },
    selectedArenaId: 'grand_tournament',
    gameDay: 1,
  };
}

export function createTournament(
  students: StudentRecord[],
  size: 8 | 16 | 30,
  name: string,
  selectedIds?: string[],
  keepOrder = false,
): TournamentState {
  const byId = new Map(students.map((s) => [s.id, s]));
  let roster: StudentRecord[] = [];

  if (selectedIds && selectedIds.length > 0) {
    const seen = new Set<string>();
    for (const id of selectedIds) {
      const st = byId.get(id);
      if (st && !seen.has(st.id)) {
        seen.add(st.id);
        roster.push(st);
      }
      if (roster.length >= size) break;
    }
    if (roster.length < size) {
      const remaining = students
        .filter((s) => !seen.has(s.id))
        .sort(() => Math.random() - 0.5);
      roster = [...roster, ...remaining.slice(0, size - roster.length)];
    }
    if (!keepOrder) {
      roster = [...roster].sort(() => Math.random() - 0.5);
    }
  } else {
    roster = [...students].sort(() => Math.random() - 0.5).slice(0, size);
  }

  const bracketCapacity = size === 8 ? 8 : size === 16 ? 16 : 32;
  const totalRounds = size === 8 ? 3 : size === 16 ? 4 : 5;
  const matches: TournamentMatch[] = [];

  // For 30-fighter Super Tournament: place 2 top seeds into BYE slots (slot 0 & slot 15 of Round 0)
  // and pair the remaining 28 fighters across the other 14 Round-0 matches -> 16 fighters in Round 1!
  const byeSlots = size === 30 ? new Set([0, 15]) : new Set<number>();
  let rosterCursor = 0;

  for (let round = 0; round < totalRounds; round++) {
    const count = bracketCapacity / Math.pow(2, round + 1);
    for (let slot = 0; slot < count; slot++) {
      let p1Id: string | null = null;
      let p2Id: string | null = null;
      let winnerId: string | null = null;
      let reason: string | undefined;

      if (round === 0) {
        if (byeSlots.has(slot)) {
          p1Id = roster[rosterCursor++]?.id ?? null;
          p2Id = null;
          winnerId = p1Id;
          reason = 'Avanço Direto (Bye)';
        } else {
          p1Id = roster[rosterCursor++]?.id ?? null;
          p2Id = roster[rosterCursor++]?.id ?? null;
        }
      }

      matches.push({
        id: `r${round}_s${slot}`,
        round,
        slot,
        p1Id,
        p2Id,
        winnerId,
        reason,
      });
    }
  }

  // Propagate Round-0 BYE winners immediately into Round 1
  if (byeSlots.size > 0) {
    for (const m of matches) {
      if (m.round === 0 && m.winnerId) {
        const nextSlot = Math.floor(m.slot / 2);
        const nextMatch = matches.find((nm) => nm.round === 1 && nm.slot === nextSlot);
        if (nextMatch) {
          if (m.slot % 2 === 0) nextMatch.p1Id = m.winnerId;
          else nextMatch.p2Id = m.winnerId;
        }
      }
    }
  }

  return {
    id: `tourn_${Date.now()}`,
    name,
    size,
    matches,
    championId: null,
    createdAt: Date.now(),
  };
}

export function recordTournamentMatchResult(
  tournament: TournamentState,
  matchId: string,
  winnerId: string,
  reason: string,
): TournamentState {
  const matches = tournament.matches.map((m) => ({ ...m }));
  const current = matches.find((m) => m.id === matchId);
  if (!current) return tournament;

  current.winnerId = winnerId;
  current.reason = reason;

  const nextRound = current.round + 1;
  const nextSlot = Math.floor(current.slot / 2);
  const nextMatch = matches.find((m) => m.round === nextRound && m.slot === nextSlot);

  let championId = tournament.championId;
  if (nextMatch) {
    if (current.slot % 2 === 0) {
      nextMatch.p1Id = winnerId;
    } else {
      nextMatch.p2Id = winnerId;
    }
  } else {
    championId = winnerId;
  }

  return {
    ...tournament,
    matches,
    championId,
  };
}

/**
 * Simulates a quick off-screen tournament bout based strictly on attributes, rank, mastery & tactics (NOT rarity).
 */
export function simulateQuickMatch(p1: StudentRecord, p2: StudentRecord): {
  winnerId: string;
  loserId: string;
  reason: 'Nocaute' | 'Rendição' | 'Decisão por Tempo';
} {
  const s1 =
    getStudentPowerRating(p1) +
    (p1.attributes.inteligenciaCombate + p1.attributes.dominioPoder + p1.attributes.adaptacao) * 0.9 +
    (Math.random() - 0.5) * 160;
  const s2 =
    getStudentPowerRating(p2) +
    (p2.attributes.inteligenciaCombate + p2.attributes.dominioPoder + p2.attributes.adaptacao) * 0.9 +
    (Math.random() - 0.5) * 160;

  const winner = s1 >= s2 ? p1 : p2;
  const loser = s1 >= s2 ? p2 : p1;
  const margin = Math.abs(s1 - s2);
  const reason: 'Nocaute' | 'Rendição' | 'Decisão por Tempo' =
    margin > 90 ? 'Nocaute' : loser.traits.caution > 0.72 && margin > 45 ? 'Rendição' : 'Decisão por Tempo';

  return { winnerId: winner.id, loserId: loser.id, reason };
}
