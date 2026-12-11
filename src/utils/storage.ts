import {
  ArenaId,
  GraphicsSettings,
  MatchSummary,
  StudentRecord,
  TournamentMatch,
  TournamentState,
} from '../types/game';
import { createInitialStudents, getStudentPowerRating } from '../data/studentsInitial';

const STORAGE_KEY = 'academia_nexus_save_v1';

export interface SavePayload {
  students: StudentRecord[];
  history: MatchSummary[];
  tournament: TournamentState | null;
  graphics: GraphicsSettings;
  selectedArenaId: ArenaId;
}

export const DEFAULT_GRAPHICS: GraphicsSettings = {
  resolution: '480x270',
  vertexJitter: true,
  scanlines: false,
  showHitboxes: false,
  soundEnabled: true,
  forceLandscapeMobile: false,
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
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavePayload>;
    const defaults = createInitialStudents();
    const savedMap = new Map((parsed.students || []).map((s) => [s.id, s]));
    const students = defaults.map((def) => {
      const saved = savedMap.get(def.id);
      if (!saved) return def;
      const isUpdatedMorkai = def.id === 'morkai';
      return {
        ...def,
        ...saved,
        role: def.role,
        personality: isUpdatedMorkai ? def.personality : saved.personality || def.personality,
        story: isUpdatedMorkai ? def.story : saved.story || def.story,
        adaptedPowers: saved.adaptedPowers ? { ...saved.adaptedPowers } : {},
        level: typeof saved.level === 'number' && saved.level >= 1 ? saved.level : 1,
        levelXp: typeof saved.levelXp === 'number' ? saved.levelXp : 0,
        attributes: { ...def.attributes, ...(saved.attributes || {}) },
        visual: isUpdatedMorkai ? { ...def.visual } : { ...def.visual, ...(saved.visual || {}) },
        traits: { ...def.traits, ...(saved.traits || {}) },
      };
    });
    return {
      students,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 60) : [],
      tournament: parsed.tournament || null,
      graphics: { ...DEFAULT_GRAPHICS, ...(parsed.graphics || {}) },
      selectedArenaId: parsed.selectedArenaId || 'grand_tournament',
    };
  } catch {
    return {
      students: createInitialStudents(),
      history: [],
      tournament: null,
      graphics: { ...DEFAULT_GRAPHICS },
      selectedArenaId: 'grand_tournament',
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
