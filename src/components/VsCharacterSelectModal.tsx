import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArenaId, StudentRecord } from '../types/game';
import { soundSynth } from '../engine/soundSynth';
import { vibrateAndroid } from '../hooks/useAndroidApp';
import { useGamepadMenu } from '../utils/menuControls';
import {
  getOrderedVsArenas,
  loadBattleAssets,
  preloadVsModeAssets,
  TEAM_A_INITIAL_IDS,
  TEAM_B_INITIAL_IDS,
  TEAM_DEMONS_IDS,
  TEAM_EXTRA_IDS,
} from './vs/vsData';
import { isVxVsClarkMatch, VX_STUDENT_ID } from '../engine/vxSystem';
import { CUSTOM_HERO_ID } from '../data/customCharacterSystem';
import { VsCharacterSelectView } from './vs/VsCharacterSelectView';
import { VsArenaSelectView } from './vs/VsArenaSelectView';
import { VsBattleIntroView } from './vs/VsBattleIntroView';

export type VsScreenState = 'character_select' | 'arena_select' | 'battle_intro' | 'loading';

interface VsCharacterSelectModalProps {
  students: StudentRecord[];
  p1Id: string;
  p2Id: string;
  selectedArenaId: ArenaId;
  infiniteBattleTime?: boolean;
  onToggleInfiniteBattleTime?: () => void;
  onSelectP1: (id: string) => void;
  onSelectP2: (id: string) => void;
  onChangeStudentSkin?: (studentId: string, skinId: string) => void;
  onChangeArena: (arenaId: ArenaId) => void;
  onRandomMatch: () => void;
  onStartDuel: (p1Id: string, p2Id: string, arenaId: ArenaId) => void;
  onBack: () => void;
  /** Optional ref so Android hardware Back button steps through the VS state machine cleanly */
  hardwareBackRef?: React.MutableRefObject<(() => void) | null>;
}

const GRID_COLS = 4;
const GRID_ROWS = 5;
const ARENA_COLS = 7;

export const VsCharacterSelectModal: React.FC<VsCharacterSelectModalProps> = ({
  students,
  p1Id,
  p2Id,
  selectedArenaId,
  infiniteBattleTime,
  onToggleInfiniteBattleTime,
  onSelectP1,
  onSelectP2,
  onChangeStudentSkin,
  onChangeArena,
  onStartDuel,
  onBack,
  hardwareBackRef,
}) => {
  const byId = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const orderedArenas = useMemo(() => getOrderedVsArenas(), []);

  // Resolve exact 20-character pages for Team A and Team B, plus Page 3 for #41+ fighters (VX)
  const teamAGroup = useMemo(() => {
    const mapped = TEAM_A_INITIAL_IDS.map((id) => byId.get(id)).filter(
      (s): s is StudentRecord => Boolean(s),
    );
    return mapped.length >= 20 ? mapped : students.slice(0, 20);
  }, [byId, students]);

  const teamBGroup = useMemo(() => {
    const mapped = TEAM_B_INITIAL_IDS.map((id) => byId.get(id)).filter(
      (s): s is StudentRecord => Boolean(s),
    );
    return mapped.length >= 20 ? mapped : students.slice(20, 40);
  }, [byId, students]);

  const teamDemonsGroup = useMemo(() => {
    return TEAM_DEMONS_IDS.map((id) => byId.get(id)).filter(
      (s): s is StudentRecord => Boolean(s),
    );
  }, [byId]);

  const teamExtraGroup = useMemo(() => {
    const known = new Set([...TEAM_A_INITIAL_IDS, ...TEAM_B_INITIAL_IDS, ...TEAM_DEMONS_IDS]);
    const explicit = TEAM_EXTRA_IDS.map((id) => byId.get(id)).filter(
      (s): s is StudentRecord => Boolean(s),
    );
    const remaining = students.filter(
      (s) => !known.has(s.id) && !TEAM_EXTRA_IDS.includes(s.id),
    );
    return [...explicit, ...remaining];
  }, [byId, students]);

  const customHero = useMemo(
    () => byId.get(CUSTOM_HERO_ID) || students.find((s) => s.isCustom) || null,
    [byId, students],
  );

  // VS Mode State Machine
  const [screen, setScreen] = useState<VsScreenState>('character_select');
  const [activeTeam, setActiveTeam] = useState<'A' | 'B'>('A');
  const [teamAPage, setTeamAPage] = useState<0 | 1 | 2 | 3>(() =>
    TEAM_DEMONS_IDS.includes(p1Id)
      ? 3
      : p1Id === CUSTOM_HERO_ID || p1Id === VX_STUDENT_ID
      ? 2
      : TEAM_B_INITIAL_IDS.includes(p1Id)
      ? 1
      : 0,
  );
  const [teamBPage, setTeamBPage] = useState<0 | 1 | 2 | 3>(() =>
    TEAM_DEMONS_IDS.includes(p2Id)
      ? 3
      : p2Id === CUSTOM_HERO_ID || p2Id === VX_STUDENT_ID
      ? 2
      : TEAM_A_INITIAL_IDS.includes(p2Id)
      ? 1
      : 0,
  );
  const [fighterAId, setFighterAId] = useState<string>(p1Id || teamAGroup[0]?.id || students[0]?.id || '');
  const [fighterBId, setFighterBId] = useState<string>(p2Id || teamBGroup[0]?.id || students[1]?.id || '');
  const [fighterAConfirmed, setFighterAConfirmed] = useState<boolean>(false);
  const [fighterBConfirmed, setFighterBConfirmed] = useState<boolean>(false);
  const [arenaId, setArenaId] = useState<ArenaId>(selectedArenaId || orderedArenas[0]?.id || 'grand_tournament');

  // Cursor & visual feedback state
  const [cursorTeam, setCursorTeam] = useState<'A' | 'B'>('A');
  const [cursorIndex, setCursorIndex] = useState<number>(0);
  const [inspectedId, setInspectedId] = useState<string>(p1Id || teamAGroup[0]?.id || '');
  const [recentPulseId, setRecentPulseId] = useState<string | null>(null);

  // Battle intro / loading state
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [introAttempt, setIntroAttempt] = useState<number>(0);

  const advanceTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const launchedRef = useRef<boolean>(false);

  const teamAPageStudents =
    teamAPage === 0
      ? teamAGroup
      : teamAPage === 1
      ? teamBGroup
      : teamAPage === 2
      ? teamExtraGroup
      : teamDemonsGroup;
  const teamBPageStudents =
    teamBPage === 0
      ? teamBGroup
      : teamBPage === 1
      ? teamAGroup
      : teamBPage === 2
      ? teamExtraGroup
      : teamDemonsGroup;

  const fighterA = byId.get(fighterAId) || teamAGroup[0] || students[0];
  const fighterB = byId.get(fighterBId) || teamBGroup[0] || students[1] || students[0];
  const inspectedStudent = byId.get(inspectedId) || (activeTeam === 'A' ? fighterA : fighterB);
  const currentArena =
    orderedArenas.find((a) => a.id === arenaId) || orderedArenas[0];

  // Gently preload all 40 portraits + 14 arena cards on mount
  useEffect(() => {
    preloadVsModeAssets();
  }, []);

  // Cleanup pending timers on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const triggerPulse = useCallback((key: string) => {
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    setRecentPulseId(key);
    pulseTimerRef.current = window.setTimeout(() => {
      setRecentPulseId(null);
    }, 460);
  }, []);

  const handleHoverCard = useCallback(
    (team: 'A' | 'B', index: number, student: StudentRecord) => {
      if (inspectedId !== student.id || cursorTeam !== team || cursorIndex !== index) {
        soundSynth.playNav();
      }
      setCursorTeam(team);
      setCursorIndex(index);
      setInspectedId(student.id);

      if (team === 'A' && !fighterAConfirmed) {
        setFighterAId(student.id);
        onSelectP1(student.id);
      } else if (team === 'B' && !fighterBConfirmed) {
        setFighterBId(student.id);
        onSelectP2(student.id);
      }
    },
    [cursorIndex, cursorTeam, fighterAConfirmed, fighterBConfirmed, inspectedId, onSelectP1, onSelectP2],
  );

  const confirmFighter = useCallback(
    (team: 'A' | 'B', student: StudentRecord) => {
      if (screen !== 'character_select') return;

      if (team === 'A') {
        if (fighterBConfirmed && student.id === fighterBId) {
          soundSynth.playCancel();
          return;
        }
        setFighterAId(student.id);
        onSelectP1(student.id);
        setFighterAConfirmed(true);
        setInspectedId(student.id);
        triggerPulse(`A:${student.id}`);
        soundSynth.playConfirm();
        vibrateAndroid(14);

        if (!fighterBConfirmed) {
          setActiveTeam('B');
          setCursorTeam('B');
          const bIdx = teamBPageStudents.findIndex((s) => s.id === fighterBId);
          setCursorIndex(bIdx >= 0 ? bIdx : 0);
        }
        return;
      }

      // Team B confirmation
      if (fighterAConfirmed && student.id === fighterAId) {
        soundSynth.playCancel();
        return;
      }
      setFighterBId(student.id);
      onSelectP2(student.id);
      setFighterBConfirmed(true);
      setInspectedId(student.id);
      triggerPulse(`B:${student.id}`);
      soundSynth.playConfirm();
      vibrateAndroid(18);

      if (!fighterAConfirmed) {
        setActiveTeam('A');
        setCursorTeam('A');
        const aIdx = teamAPageStudents.findIndex((s) => s.id === fighterAId);
        setCursorIndex(aIdx >= 0 ? aIdx : 0);
      }
    },
    [
      fighterAConfirmed,
      fighterAId,
      fighterBConfirmed,
      fighterBId,
      onSelectP1,
      onSelectP2,
      screen,
      teamAPageStudents,
      teamBPageStudents,
      triggerPulse,
    ],
  );

  const handleUnlockTeam = useCallback(
    (team: 'A' | 'B') => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      soundSynth.playCancel();
      vibrateAndroid(10);
      if (team === 'A') {
        setFighterAConfirmed(false);
        setActiveTeam('A');
        setCursorTeam('A');
      } else {
        setFighterBConfirmed(false);
        setActiveTeam('B');
        setCursorTeam('B');
      }
    },
    [],
  );

  const handleRandomTeam = useCallback(
    (team: 'A' | 'B') => {
      if (students.length < 2) return;
      const otherId = team === 'A' ? fighterBId : fighterAId;
      const pool = students.filter((s) => s.id !== otherId);
      const picked = pool[Math.floor(Math.random() * pool.length)] || students[0];
      if (!picked) return;

      // Flip the side's page automatically if the random fighter is on Page 2, 3 (VX) or 4 (Demônios)
      if (team === 'A') {
        const pageA: 0 | 1 | 2 | 3 = teamAGroup.some((s) => s.id === picked.id)
          ? 0
          : teamBGroup.some((s) => s.id === picked.id)
          ? 1
          : teamDemonsGroup.some((s) => s.id === picked.id)
          ? 3
          : 2;
        setTeamAPage(pageA);
      } else {
        const pageB: 0 | 1 | 2 | 3 = teamBGroup.some((s) => s.id === picked.id)
          ? 0
          : teamAGroup.some((s) => s.id === picked.id)
          ? 1
          : teamDemonsGroup.some((s) => s.id === picked.id)
          ? 3
          : 2;
        setTeamBPage(pageB);
      }
      confirmFighter(team, picked);
    },
    [confirmFighter, fighterAId, fighterBId, students, teamAGroup, teamBGroup, teamDemonsGroup],
  );

  const handleJumpToDemons = useCallback(
    (team: 'A' | 'B') => {
      const firstDemon = teamDemonsGroup[0];
      if (!firstDemon) return;
      soundSynth.playNav();
      if (team === 'A') {
        setTeamAPage(3);
        setCursorTeam('A');
        setCursorIndex(0);
        setInspectedId(firstDemon.id);
        if (!fighterAConfirmed) {
          setFighterAId(firstDemon.id);
          onSelectP1(firstDemon.id);
        }
      } else {
        setTeamBPage(3);
        setCursorTeam('B');
        setCursorIndex(0);
        setInspectedId(firstDemon.id);
        if (!fighterBConfirmed) {
          setFighterBId(firstDemon.id);
          onSelectP2(firstDemon.id);
        }
      }
    },
    [fighterAConfirmed, fighterBConfirmed, onSelectP1, onSelectP2, teamDemonsGroup],
  );

  const handleJumpToVx = useCallback(
    (team: 'A' | 'B') => {
      const vx = byId.get(VX_STUDENT_ID);
      if (!vx) return;
      soundSynth.playNav();
      if (team === 'A') {
        setTeamAPage(2);
        setCursorTeam('A');
        setCursorIndex(0);
        setInspectedId(vx.id);
        if (!fighterAConfirmed) {
          setFighterAId(vx.id);
          onSelectP1(vx.id);
        }
      } else {
        setTeamBPage(2);
        setCursorTeam('B');
        setCursorIndex(0);
        setInspectedId(vx.id);
        if (!fighterBConfirmed) {
          setFighterBId(vx.id);
          onSelectP2(vx.id);
        }
      }
    },
    [byId, fighterAConfirmed, fighterBConfirmed, onSelectP1, onSelectP2],
  );

  const handleJumpToCustomHero = useCallback(
    (team: 'A' | 'B') => {
      if (!customHero) return;
      soundSynth.playNav();
      const extraIdx = Math.max(0, teamExtraGroup.findIndex((s) => s.id === customHero.id));
      if (team === 'A') {
        setTeamAPage(2);
        setCursorTeam('A');
        setCursorIndex(extraIdx);
        setInspectedId(customHero.id);
        if (!fighterAConfirmed) {
          setFighterAId(customHero.id);
          onSelectP1(customHero.id);
        }
      } else {
        setTeamBPage(2);
        setCursorTeam('B');
        setCursorIndex(extraIdx);
        setInspectedId(customHero.id);
        if (!fighterBConfirmed) {
          setFighterBId(customHero.id);
          onSelectP2(customHero.id);
        }
      }
    },
    [customHero, fighterAConfirmed, fighterBConfirmed, onSelectP1, onSelectP2, teamExtraGroup],
  );

  const handleRandomBoth = useCallback(() => {
    if (students.length < 2) return;
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    const idxA = Math.floor(Math.random() * students.length);
    let idxB = Math.floor(Math.random() * students.length);
    if (idxB === idxA) idxB = (idxA + 1) % students.length;
    const pickA = students[idxA];
    const pickB = students[idxB];

    setTeamAPage(
      teamAGroup.some((s) => s.id === pickA.id)
        ? 0
        : teamBGroup.some((s) => s.id === pickA.id)
        ? 1
        : teamDemonsGroup.some((s) => s.id === pickA.id)
        ? 3
        : 2,
    );
    setTeamBPage(
      teamBGroup.some((s) => s.id === pickB.id)
        ? 0
        : teamAGroup.some((s) => s.id === pickB.id)
        ? 1
        : teamDemonsGroup.some((s) => s.id === pickB.id)
        ? 3
        : 2,
    );
    setFighterAId(pickA.id);
    setFighterBId(pickB.id);
    onSelectP1(pickA.id);
    onSelectP2(pickB.id);
    setFighterAConfirmed(true);
    setFighterBConfirmed(true);
    setInspectedId(pickB.id);
    triggerPulse(`B:${pickB.id}`);
    soundSynth.playConfirm();
    vibrateAndroid([12, 24, 14]);
  }, [onSelectP1, onSelectP2, students, teamAGroup, teamBGroup, teamDemonsGroup, triggerPulse]);

  const handleProceedToArena = useCallback(() => {
    if (!fighterA || !fighterB || fighterA.id === fighterB.id) return;
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    setFighterAConfirmed(true);
    setFighterBConfirmed(true);
    soundSynth.playModeWhoosh();
    setScreen('arena_select');
  }, [fighterA, fighterB]);

  const handleSelectArena = useCallback(
    (nextId: ArenaId) => {
      if (nextId !== arenaId) {
        soundSynth.playNav();
        setArenaId(nextId);
        onChangeArena(nextId);
      }
    },
    [arenaId, onChangeArena],
  );

  const handleRandomArena = useCallback(() => {
    if (orderedArenas.length === 0) return;
    const pool = orderedArenas.filter((a) => a.id !== arenaId);
    const pick = pool[Math.floor(Math.random() * pool.length)] || orderedArenas[0];
    soundSynth.playConfirm();
    vibrateAndroid(12);
    setArenaId(pick.id);
    onChangeArena(pick.id);
  }, [arenaId, onChangeArena, orderedArenas]);

  const handleConfirmArena = useCallback(() => {
    if (!fighterA || !fighterB) return;
    soundSynth.playConfirm();
    soundSynth.playModeWhoosh();
    vibrateAndroid(18);
    launchedRef.current = false;
    setLoadProgress(12);
    setLoadError(null);
    setScreen('battle_intro');
  }, [fighterA, fighterB]);

  const finalizeBattleLaunch = useCallback(() => {
    if (launchedRef.current || !fighterA || !fighterB) return;
    launchedRef.current = true;
    soundSynth.playBattleStart();
    vibrateAndroid([16, 28, 22]);
    onStartDuel(fighterA.id, fighterB.id, arenaId);
  }, [arenaId, fighterA, fighterB, onStartDuel]);

  // Real asset decoding & smooth launch sequence on battle_intro
  useEffect(() => {
    if (screen !== 'battle_intro') return;
    if (!fighterA || !fighterB) return;

    let cancelled = false;
    let launchTimer: number | null = null;

    const run = async () => {
      setLoadError(null);
      setLoadProgress(15);
      try {
        const introDelayMs = isVxVsClarkMatch(fighterA.id, fighterB.id) ? 4600 : 1350;
        const minDisplayDelay = new Promise<void>((resolve) => {
          launchTimer = window.setTimeout(resolve, introDelayMs);
        });
        await Promise.all([
          loadBattleAssets({
            fighterA: fighterA.id,
            fighterB: fighterB.id,
            arena: arenaId,
            onProgress: (pct) => {
              if (!cancelled) setLoadProgress(pct);
            },
          }),
          minDisplayDelay,
        ]);
        if (!cancelled) {
          setLoadProgress(100);
          finalizeBattleLaunch();
        }
      } catch {
        if (!cancelled) {
          setLoadError('Falha ao preparar os recursos da batalha.');
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (launchTimer !== null) window.clearTimeout(launchTimer);
    };
  }, [arenaId, fighterA, fighterB, finalizeBattleLaunch, introAttempt, screen]);

  // Unified multi-stage Back handler (preserves selected fighters when returning from Arena Select!)
  const goBack = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    soundSynth.playCancel();
    vibrateAndroid(10);

    if (screen === 'battle_intro' || screen === 'loading') {
      launchedRef.current = false;
      setScreen('arena_select');
      return;
    }

    if (screen === 'arena_select') {
      setScreen('character_select');
      setActiveTeam('B');
      setCursorTeam('B');
      // Keep both fighterAId and fighterBId preserved; allow re-confirming B immediately
      setFighterBConfirmed(false);
      return;
    }

    // screen === 'character_select'
    if (fighterBConfirmed) {
      setFighterBConfirmed(false);
      setActiveTeam('B');
      setCursorTeam('B');
      return;
    }
    if (activeTeam === 'B' || fighterAConfirmed) {
      setFighterAConfirmed(false);
      setActiveTeam('A');
      setCursorTeam('A');
      return;
    }

    onBack();
  }, [activeTeam, fighterAConfirmed, fighterBConfirmed, onBack, screen]);

  // Expose goBack to Android hardware Back button in App.tsx
  useEffect(() => {
    if (!hardwareBackRef) return;
    hardwareBackRef.current = goBack;
    return () => {
      if (hardwareBackRef.current === goBack) {
        hardwareBackRef.current = null;
      }
    };
  }, [goBack, hardwareBackRef]);

  // Move cursor inside active 4x5 character grid OR 7x2 arena grid
  const moveGridCursor = useCallback(
    (dRow: number, dCol: number) => {
      if (screen === 'character_select') {
        const list = cursorTeam === 'A' ? teamAPageStudents : teamBPageStudents;
        if (list.length === 0) return;
        const row = Math.floor(cursorIndex / GRID_COLS);
        const col = cursorIndex % GRID_COLS;
        const nextRow = (row + dRow + GRID_ROWS) % GRID_ROWS;
        const nextCol = (col + dCol + GRID_COLS) % GRID_COLS;
        const nextIdx = Math.min(list.length - 1, nextRow * GRID_COLS + nextCol);
        const student = list[nextIdx];
        if (student) {
          handleHoverCard(cursorTeam, nextIdx, student);
        }
        return;
      }

      if (screen === 'arena_select') {
        const curIdx = Math.max(0, orderedArenas.findIndex((a) => a.id === arenaId));
        const row = Math.floor(curIdx / ARENA_COLS);
        const col = curIdx % ARENA_COLS;
        const totalRows = Math.ceil(orderedArenas.length / ARENA_COLS);
        const nextRow = (row + dRow + totalRows) % totalRows;
        const nextCol = (col + dCol + ARENA_COLS) % ARENA_COLS;
        const nextIdx = Math.min(orderedArenas.length - 1, nextRow * ARENA_COLS + nextCol);
        const nextArena = orderedArenas[nextIdx];
        if (nextArena) {
          handleSelectArena(nextArena.id);
        }
      }
    },
    [
      arenaId,
      cursorIndex,
      cursorTeam,
      handleHoverCard,
      handleSelectArena,
      orderedArenas,
      screen,
      teamAPageStudents,
      teamBPageStudents,
    ],
  );

  const handleConfirmAction = useCallback(() => {
    if (screen === 'character_select') {
      if (fighterAConfirmed && fighterBConfirmed) {
        handleProceedToArena();
        return;
      }
      const list = cursorTeam === 'A' ? teamAPageStudents : teamBPageStudents;
      const student = list[cursorIndex] || (activeTeam === 'A' ? fighterA : fighterB);
      if (student) {
        confirmFighter(cursorTeam, student);
      }
      return;
    }

    if (screen === 'arena_select') {
      handleConfirmArena();
      return;
    }

    if (screen === 'battle_intro') {
      finalizeBattleLaunch();
    }
  }, [
    activeTeam,
    confirmFighter,
    cursorIndex,
    cursorTeam,
    fighterA,
    fighterAConfirmed,
    fighterB,
    fighterBConfirmed,
    finalizeBattleLaunch,
    handleConfirmArena,
    handleProceedToArena,
    screen,
    teamAPageStudents,
    teamBPageStudents,
  ]);

  const flipActivePagination = useCallback(() => {
    if (screen !== 'character_select') return;
    soundSynth.playNav();
    if (cursorTeam === 'A') {
      setTeamAPage((p) => ((p + 1) % 4) as 0 | 1 | 2 | 3);
    } else {
      setTeamBPage((p) => ((p + 1) % 4) as 0 | 1 | 2 | 3);
    }
  }, [cursorTeam, screen]);

  // Keyboard support across all 3 VS screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        goBack();
      } else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        handleConfirmAction();
      } else if (k === 'f' || k === 'F') {
        e.preventDefault();
        if (screen === 'character_select') handleRandomBoth();
        else if (screen === 'arena_select') handleRandomArena();
      } else if (k === 'q' || k === 'Q' || k === 'e' || k === 'E') {
        e.preventDefault();
        flipActivePagination();
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        e.preventDefault();
        moveGridCursor(0, 1);
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        e.preventDefault();
        moveGridCursor(0, -1);
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        e.preventDefault();
        moveGridCursor(1, 0);
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        moveGridCursor(-1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    flipActivePagination,
    goBack,
    handleConfirmAction,
    handleRandomArena,
    handleRandomBoth,
    moveGridCursor,
    screen,
  ]);

  // Gamepad controller support
  useGamepadMenu(true, {
    onUp: () => moveGridCursor(-1, 0),
    onDown: () => moveGridCursor(1, 0),
    onLeft: () => moveGridCursor(0, -1),
    onRight: () => moveGridCursor(0, 1),
    onConfirm: handleConfirmAction,
    onBack: goBack,
    onRandom: () => {
      if (screen === 'character_select') handleRandomBoth();
      else if (screen === 'arena_select') handleRandomArena();
    },
    onPrevTab: flipActivePagination,
    onNextTab: flipActivePagination,
  });

  if (screen === 'arena_select' && fighterA && fighterB && currentArena) {
    return (
      <VsArenaSelectView
        arenas={orderedArenas}
        selectedArena={currentArena}
        fighterA={fighterA}
        fighterB={fighterB}
        infiniteBattleTime={Boolean(infiniteBattleTime)}
        onToggleInfiniteBattleTime={onToggleInfiniteBattleTime}
        onSelectArena={handleSelectArena}
        onRandomArena={handleRandomArena}
        onConfirmArena={handleConfirmArena}
        onBack={goBack}
      />
    );
  }

  if ((screen === 'battle_intro' || screen === 'loading') && fighterA && fighterB && currentArena) {
    return (
      <VsBattleIntroView
        fighterA={fighterA}
        fighterB={fighterB}
        arena={currentArena}
        progress={loadProgress}
        errorMessage={loadError}
        onRetry={() => setIntroAttempt((n) => n + 1)}
        onLaunchNow={finalizeBattleLaunch}
        onBack={goBack}
      />
    );
  }

  return (
    <VsCharacterSelectView
      teamAPageStudents={teamAPageStudents}
      teamBPageStudents={teamBPageStudents}
      teamAPage={teamAPage}
      teamBPage={teamBPage}
      activeTeam={activeTeam}
      cursorTeam={cursorTeam}
      cursorIndex={cursorIndex}
      fighterA={fighterA}
      fighterB={fighterB}
      fighterAConfirmed={fighterAConfirmed}
      fighterBConfirmed={fighterBConfirmed}
      recentPulseId={recentPulseId}
      inspectedStudent={inspectedStudent}
      onChangeTeamAPage={(page) => {
        soundSynth.playNav();
        setTeamAPage(page);
      }}
      onChangeTeamBPage={(page) => {
        soundSynth.playNav();
        setTeamBPage(page);
      }}
      onJumpToVx={handleJumpToVx}
      onJumpToDemons={handleJumpToDemons}
      customHeroName={customHero?.name || null}
      onJumpToCustomHero={customHero ? handleJumpToCustomHero : undefined}
      onChangeStudentSkin={onChangeStudentSkin}
      onHoverCard={handleHoverCard}
      onConfirmCard={confirmFighter}
      onUnlockTeam={handleUnlockTeam}
      onRandomTeam={handleRandomTeam}
      onRandomBoth={handleRandomBoth}
      onProceedToArena={handleProceedToArena}
      onBack={goBack}
    />
  );
};
