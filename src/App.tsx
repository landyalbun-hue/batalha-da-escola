import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, RotateCcw, Shuffle, Swords, X } from 'lucide-react';
import {
  ArenaId,
  BattleHudSnapshot,
  CameraMode,
  GraphicsSettings,
  LevelUpReport,
  MatchSummary,
  StudentAttributes,
  StudentRecord,
  TournamentMatch,
  TournamentState,
  TournamentWishId,
} from './types/game';
import {
  applyProgression,
  applyTournamentWish,
  levelDownStudent,
  levelUpStudent,
  rerollAllStudentPowers,
  restoreOriginalPowers,
} from './data/studentsInitial';
import { getPowerById, getRarityMeta, rollRandomPower } from './data/powersCatalog';
import {
  createTournament,
  loadGameState,
  recordTournamentMatchResult,
  resetGameState,
  saveGameState,
  simulateQuickMatch,
} from './utils/storage';
import { ARENA_LIST } from './engine/arenaBuilder';
import { CombatEngine } from './engine/combatEngine';
import { soundSynth } from './engine/soundSynth';
import { BattleHUD } from './components/BattleHUD';
import { ChampionCutsceneOverlay } from './components/ChampionCutsceneOverlay';
import { RosterView } from './components/RosterView';
import { TournamentView } from './components/TournamentView';
import { PowersCatalogView } from './components/PowersCatalogView';
import { MorkaiViewerModal } from './components/MorkaiViewerModal';
import { MaikeViewerModal } from './components/MaikeViewerModal';
import { ClarkViewerModal } from './components/ClarkViewerModal';
import { IslandCampusModal } from './components/IslandCampusModal';
import { OfflineIndicator } from './components/PWAInstallButton';

type ActiveModal =
  | null
  | 'matchmaker'
  | 'roster'
  | 'tournament'
  | 'catalog'
  | 'morkai_viewer'
  | 'maike_viewer'
  | 'clark_viewer'
  | 'island_campus';

export default function App() {
  const initialSave = useMemo(() => loadGameState(), []);

  const [students, setStudents] = useState<StudentRecord[]>(initialSave.students);
  const [history, setHistory] = useState<MatchSummary[]>(initialSave.history);
  const [tournament, setTournament] = useState<TournamentState | null>(initialSave.tournament);
  const [graphics, setGraphics] = useState<GraphicsSettings>(initialSave.graphics);
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>(initialSave.selectedArenaId);
  const [gameDay, setGameDay] = useState<number>(initialSave.gameDay || 1);

  // Default featured opener: Pedro Azevedo (Magnetismo) vs William Duarte (Manipulação de Sombras)
  const [p1Id, setP1Id] = useState<string>(initialSave.students[0].id);
  const [p2Id, setP2Id] = useState<string>(initialSave.students[1].id);
  const [activeTournamentMatchId, setActiveTournamentMatchId] = useState<string | null>(null);

  const [hud, setHud] = useState<BattleHudSnapshot | null>(null);
  const [lastLevelReports, setLastLevelReports] = useState<LevelUpReport[]>([]);
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [cameraMode, setCameraMode] = useState<CameraMode>('horizontal');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [cutsceneChampionId, setCutsceneChampionId] = useState<string | null>(null);
  const [wishUnlockedMoves, setWishUnlockedMoves] = useState<string[]>([]);

  // Horizontal simulator enforcement on portrait viewports (e.g. Android phones held vertically)
  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  const [preferLandscape, setPreferLandscape] = useState<boolean>(true);
  const isLandscapeForced = isPortraitViewport && preferLandscape;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);

  const activeTournamentMatchRef = useRef<string | null>(null);
  activeTournamentMatchRef.current = activeTournamentMatchId;
  const studentsRef = useRef<StudentRecord[]>(students);
  studentsRef.current = students;
  const tournamentRef = useRef<TournamentState | null>(tournament);
  tournamentRef.current = tournament;

  const p1Student = useMemo(
    () => students.find((s) => s.id === p1Id) || students[0],
    [students, p1Id],
  );
  const p2Student = useMemo(
    () => students.find((s) => s.id === p2Id) || students[1],
    [students, p2Id],
  );

  // Track viewport aspect ratio so portrait mobile devices automatically rotate into horizontal mode
  useEffect(() => {
    const onResize = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Re-notify Three.js canvas when landscape rotation toggles so aspect ratio updates immediately
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => cancelAnimationFrame(raf);
  }, [isLandscapeForced]);

  // Allow pressing Escape to close any open menu immediately
  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  // Suspend background 3D battle rendering whenever a full-screen menu is open so PC CPU/GPU stays cool
  useEffect(() => {
    engineRef.current?.setRenderingSuspended(activeModal !== null);
  }, [activeModal]);

  // Persist to LocalStorage automatically
  useEffect(() => {
    saveGameState({ students, history, tournament, graphics, selectedArenaId, gameDay });
  }, [students, history, tournament, graphics, selectedArenaId, gameDay]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundSynth.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const launchChampionCutscene = useCallback((champion: StudentRecord) => {
    setActiveModal(null);
    setSelectedArenaId('grand_tournament');
    setCutsceneChampionId(champion.id);
    setWishUnlockedMoves([]);
    setPaused(false);
    engineRef.current?.startChampionCutscene(champion);
  }, []);

  const handleMatchFinish = useCallback(
    (summary: MatchSummary) => {
      setHistory((prev) => [summary, ...prev].slice(0, 60));

      let updatedChampionCandidate: StudentRecord | null = null;
      const tMatchId = activeTournamentMatchRef.current;
      const curT = tournamentRef.current;
      let nextTournamentAfterMatch: TournamentState | null = null;
      let crownedNewChampionId: string | null = null;

      if (tMatchId && summary.winnerId && curT) {
        nextTournamentAfterMatch = recordTournamentMatchResult(
          curT,
          tMatchId,
          summary.winnerId,
          summary.reason,
        );
        if (nextTournamentAfterMatch.championId && !curT.championId) {
          crownedNewChampionId = nextTournamentAfterMatch.championId;
        }
      }

      setStudents((prev) => {
        const reports: LevelUpReport[] = [];
        const nextStudents = prev.map((s) => {
          if (s.id !== summary.p1Id && s.id !== summary.p2Id) return s;
          const isWinner = summary.winnerId === s.id;
          const isDraw = summary.winnerId === null;
          // Winning fights awards generous XP so fighters level up rapidly and unlock new moves!
          const xpGain = isWinner ? 85 : isDraw ? 50 : 35;
          const powerHits = s.id === summary.p1Id ? summary.p1PowerHits : summary.p2PowerHits;
          const powerXpGain = 22 + powerHits * 10;
          const { updated, report } = applyProgression(s, xpGain, powerXpGain, 'experienciaCombate');
          reports.push(report);
          const finalRecord: StudentRecord = {
            ...updated,
            wins: updated.wins + (isWinner ? 1 : 0),
            losses: updated.losses + (!isWinner && !isDraw ? 1 : 0),
            kos: updated.kos + (isWinner && summary.reason === 'Nocaute' ? 1 : 0),
            surrenders:
              updated.surrenders + (!isWinner && !isDraw && summary.reason === 'Rendição' ? 1 : 0),
            tournamentsWon:
              crownedNewChampionId === s.id ? updated.tournamentsWon + 1 : updated.tournamentsWon,
            adaptedPowers:
              summary.adaptedPowersUpdates?.[s.id] !== undefined
                ? { ...summary.adaptedPowersUpdates[s.id] }
                : updated.adaptedPowers,
            pactChargesRemaining:
              summary.pactChargesUpdates?.[s.id] !== undefined
                ? summary.pactChargesUpdates[s.id]
                : updated.pactChargesRemaining,
            maikeInventory:
              summary.maikeInventoryUpdates?.[s.id] !== undefined
                ? [...summary.maikeInventoryUpdates[s.id]]
                : updated.maikeInventory,
          };
          if (crownedNewChampionId === s.id) {
            updatedChampionCandidate = finalRecord;
          }
          return finalRecord;
        });
        setLastLevelReports(reports);
        return nextStudents;
      });

      if (nextTournamentAfterMatch) {
        setTournament(nextTournamentAfterMatch);
      }

      // Automatically transition into the 3D Champion Cutscene & Pedido do Campeão when a tournament is won!
      if (crownedNewChampionId) {
        const champId = crownedNewChampionId;
        window.setTimeout(() => {
          const champ =
            updatedChampionCandidate ||
            studentsRef.current.find((st) => st.id === champId);
          if (champ) {
            launchChampionCutscene(champ);
          }
        }, 1200);
      }
    },
    [launchChampionCutscene],
  );

  const handlePactChargeChange = useCallback((studentId: string, remaining: number) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, pactChargesRemaining: Math.max(0, Math.min(4, remaining)) } : s,
      ),
    );
  }, []);

  const handleAdvanceGameDay = useCallback(() => {
    setGameDay((prevDay) => {
      const nextDay = prevDay + 1;
      setStudents((prev) =>
        prev.map((s) =>
          s.powerId === 'vinculo_pactual' || s.id === 'mistushi'
            ? { ...s, pactChargesRemaining: 4, pactChargesDay: nextDay }
            : s,
        ),
      );
      return nextDay;
    });
    engineRef.current?.restoreMistushiDailyCharges();
  }, []);

  const handleCommandMistushiPact = useCallback((side: 1 | 2, pact: 'demon' | 'angel') => {
    engineRef.current?.commandMistushiPact(side, pact);
  }, []);

  const handleToggleMistushiManual = useCallback((side: 1 | 2, manual: boolean) => {
    engineRef.current?.setMistushiManualMode(side, manual);
  }, []);

  const handleCommandMaikePossession = useCallback((side: 1 | 2) => {
    engineRef.current?.commandMaikePossession(side);
  }, []);

  const handleCommandMaikeIntangibility = useCallback((side: 1 | 2) => {
    engineRef.current?.commandMaikeIntangibility(side);
  }, []);

  const handleSkipPossessionCutscene = useCallback(() => {
    engineRef.current?.skipMaikePossessionCutscene();
  }, []);

  // Initialize Three.js Combat Engine ONCE in isolated canvas mount ref
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new CombatEngine(
      canvasMountRef.current,
      initialSave.graphics,
      initialSave.selectedArenaId,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMatchFinish: (summary) => handleMatchFinish(summary),
        onPactChargeChange: (studentId, remaining) => handlePactChargeChange(studentId, remaining),
      },
    );
    engineRef.current = engine;
    engine.startMatch(initialSave.students[0], initialSave.students[1], initialSave.selectedArenaId);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMatchFinish, handlePactChargeChange, initialSave]);

  const startDuel = useCallback(
    (
      id1: string,
      id2: string,
      tournamentMatchId: string | null = null,
      arenaOverride?: ArenaId,
    ) => {
      const s1 = students.find((s) => s.id === id1) || students[0];
      const s2 = students.find((s) => s.id === id2) || students[1];
      const targetArena = arenaOverride || selectedArenaId;
      if (arenaOverride) {
        setSelectedArenaId(arenaOverride);
      }
      setP1Id(s1.id);
      setP2Id(s2.id);
      setActiveTournamentMatchId(tournamentMatchId);
      setCutsceneChampionId(null);
      setLastLevelReports([]);
      setPaused(false);
      engineRef.current?.setPaused(false);
      engineRef.current?.startMatch(s1, s2, targetArena);
      soundSynth.playClick();
    },
    [students, selectedArenaId],
  );

  const handleChangeArena = useCallback((arenaId: ArenaId) => {
    setSelectedArenaId(arenaId);
    engineRef.current?.setArena(arenaId);
    soundSynth.playClick();
  }, []);

  const handleToggleLandscape = useCallback(() => {
    // On mobile landscape-capable browsers, also try native orientation lock when fullscreen is available
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (isPortraitViewport) {
      setPreferLandscape((v) => !v);
    } else if (orient && typeof orient.lock === 'function') {
      orient.lock('landscape').catch(() => {
        // Ignore if browser disallows orientation lock outside fullscreen
      });
    }
    soundSynth.playClick();
  }, [isPortraitViewport]);

  const handleRematch = useCallback(() => {
    startDuel(p1Student.id, p2Student.id, activeTournamentMatchId);
  }, [p1Student.id, p2Student.id, activeTournamentMatchId, startDuel]);

  const handleRandomMatch = useCallback(() => {
    const idx1 = Math.floor(Math.random() * students.length);
    let idx2 = Math.floor(Math.random() * students.length);
    if (idx2 === idx1) idx2 = (idx1 + 1) % students.length;
    startDuel(students[idx1].id, students[idx2].id, null);
  }, [students, startDuel]);

  const handleTogglePause = useCallback(() => {
    setPaused((p) => {
      const next = !p;
      engineRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleChangeTimeScale = useCallback((scale: number) => {
    setTimeScale(scale);
    engineRef.current?.setTimeScale(scale);
  }, []);

  const handleChangeCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleUpdateGraphics = useCallback((patch: Partial<GraphicsSettings>) => {
    setGraphics((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.applyGraphicsSettings(next);
      return next;
    });
  }, []);

  const handleOpenModal = useCallback(
    (
      tab:
        | 'matchmaker'
        | 'roster'
        | 'tournament'
        | 'catalog'
        | 'morkai_viewer'
        | 'maike_viewer'
        | 'clark_viewer'
        | 'island_campus',
    ) => {
      setActiveModal(tab);
    },
    [],
  );

  const handleStartCampusDuel = useCallback(
    (opponentId: string, arenaId: ArenaId) => {
      setActiveModal(null);
      startDuel('pedro_azevedo', opponentId, null, arenaId);
    },
    [startDuel],
  );

  const handleRewardPedroFromCampus = useCallback(
    (xp: number, powerXp: number, focusStat: keyof StudentAttributes) => {
      setStudents((prev) =>
        prev.map((s) => {
          if (s.id !== 'pedro_azevedo') return s;
          const { updated } = applyProgression(s, xp, powerXp, focusStat);
          return updated;
        }),
      );
    },
    [],
  );

  const handleTrainStudent = useCallback(
    (studentId: string, focus: 'fisico' | 'poder' | 'tatico') => {
      const focusStat: keyof StudentAttributes =
        focus === 'fisico'
          ? 'forcaFisica'
          : focus === 'poder'
          ? 'dominioPoder'
          : 'inteligenciaCombate';
      setStudents((prev) =>
        prev.map((s) => {
          if (s.id !== studentId) return s;
          const { updated } = applyProgression(s, 45, focus === 'poder' ? 35 : 15, focusStat);
          return updated;
        }),
      );
      soundSynth.playClick();
    },
    [],
  );

  const handleLevelUpStudent = useCallback(
    (studentId: string, levels: number): { newLevel: number; unlockedMoves: string[] } => {
      const target = studentsRef.current.find((s) => s.id === studentId);
      if (!target) return { newLevel: 1, unlockedMoves: [] };
      const { updated, newLevel, unlockedMoves } = levelUpStudent(target, levels);
      setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
      soundSynth.playClick();
      return { newLevel, unlockedMoves };
    },
    [],
  );

  const handleLevelDownStudent = useCallback(
    (studentId: string, levels: number, resetToOne = false): { newLevel: number } => {
      const target = studentsRef.current.find((s) => s.id === studentId);
      if (!target) return { newLevel: 1 };
      const { updated, newLevel } = levelDownStudent(target, levels, resetToOne);
      setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
      soundSynth.playClick();
      return { newLevel };
    },
    [],
  );

  const handleRerollAllPowers = useCallback((use200: boolean) => {
    setStudents((prev) => rerollAllStudentPowers(prev, use200));
    soundSynth.playClick();
  }, []);

  const handleRerollSinglePower = useCallback((studentId: string) => {
    const rolled = rollRandomPower(false);
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, powerId: rolled.id, powerXp: 0 } : s)),
    );
    soundSynth.playClick();
  }, []);

  const handleRestoreOriginalPowers = useCallback(() => {
    setStudents((prev) => restoreOriginalPowers(prev));
    soundSynth.playClick();
  }, []);

  const handleCreateTournament = useCallback(
    (size: 8 | 16 | 30, selectedIds?: string[], keepOrder = false) => {
      const title =
        size === 30
          ? 'Super Torneio Nexus (30 Alunos)'
          : `Grande Torneio Nexus (${size} Despertos)`;
      const nextT = createTournament(students, size, title, selectedIds, keepOrder);
      setTournament(nextT);
      soundSynth.playClick();
    },
    [students],
  );

  const handleWatchTournamentMatch = useCallback(
    (match: TournamentMatch) => {
      if (!match.p1Id || !match.p2Id) return;
      const arenaTarget: ArenaId =
        tournamentRef.current?.size === 30 ? 'super_torneio' : 'grand_tournament';
      startDuel(match.p1Id, match.p2Id, match.id, arenaTarget);
    },
    [startDuel],
  );

  const handleSimulateTournamentMatch = useCallback(
    (match: TournamentMatch) => {
      if (!match.p1Id || !match.p2Id || !tournament) return;
      const s1 = students.find((s) => s.id === match.p1Id);
      const s2 = students.find((s) => s.id === match.p2Id);
      if (!s1 || !s2) return;
      const res = simulateQuickMatch(s1, s2);
      const nextT = recordTournamentMatchResult(tournament, match.id, res.winnerId, res.reason);
      const newlyCrownedId =
        nextT.championId && !tournament.championId ? nextT.championId : null;
      let crownedStudent: StudentRecord | null = null;

      const loserPowerId = res.loserId === s1.id ? s1.powerId : s2.powerId;
      setTournament(nextT);
      setStudents((prev) =>
        prev.map((st) => {
          const isMahoragaUser =
            st.powerId === 'mahoraga_adaptacao' || st.id === 'vilao_mahoraga';
          if (st.id === res.winnerId) {
            const { updated } = applyProgression(st, 70, 26, 'experienciaCombate');
            const nextAdapted = isMahoragaUser
              ? {
                  ...(updated.adaptedPowers || {}),
                  [loserPowerId]: Math.min(4, ((updated.adaptedPowers || {})[loserPowerId] || 0) + 1),
                }
              : updated.adaptedPowers;
            const finalWinner: StudentRecord = {
              ...updated,
              wins: updated.wins + 1,
              tournamentsWon:
                newlyCrownedId === st.id ? updated.tournamentsWon + 1 : updated.tournamentsWon,
              adaptedPowers: nextAdapted,
            };
            if (newlyCrownedId === st.id) crownedStudent = finalWinner;
            return finalWinner;
          }
          if (st.id === res.loserId) {
            const { updated } = applyProgression(st, 28, 12, 'adaptacao');
            return {
              ...updated,
              losses: updated.losses + 1,
              adaptedPowers: isMahoragaUser ? {} : updated.adaptedPowers,
            };
          }
          return st;
        }),
      );

      if (newlyCrownedId) {
        const champ = crownedStudent || students.find((st) => st.id === newlyCrownedId);
        if (champ) {
          launchChampionCutscene(champ);
          return;
        }
      }
      soundSynth.playClick();
    },
    [students, tournament, launchChampionCutscene],
  );

  const handleGrantChampionWish = useCallback(
    (wishId: TournamentWishId) => {
      if (!cutsceneChampionId || !tournament || tournament.wishGranted) return;
      const champ = students.find((s) => s.id === cutsceneChampionId);
      if (!champ) return;
      const { updated, summary, unlockedMoves } = applyTournamentWish(champ, wishId);
      setStudents((prev) => prev.map((s) => (s.id === champ.id ? updated : s)));
      setTournament((prev) =>
        prev ? { ...prev, wishGranted: true, wishSummary: summary } : prev,
      );
      setWishUnlockedMoves(unlockedMoves);
      engineRef.current?.triggerCutsceneCelebrationBurst();
    },
    [cutsceneChampionId, tournament, students],
  );

  const handleExitCutscene = useCallback(() => {
    setCutsceneChampionId(null);
    setActiveTournamentMatchId(null);
    startDuel(p1Student.id, p2Student.id, null, selectedArenaId);
  }, [p1Student.id, p2Student.id, selectedArenaId, startDuel]);

  const handleOpenChampionCutscene = useCallback(() => {
    if (!tournament?.championId) return;
    const champ = students.find((s) => s.id === tournament.championId);
    if (champ) {
      launchChampionCutscene(champ);
    }
  }, [tournament, students, launchChampionCutscene]);

  const handleResetSave = useCallback(() => {
    const fresh = resetGameState();
    setStudents(fresh.students);
    setHistory(fresh.history);
    setTournament(fresh.tournament);
    setGraphics(fresh.graphics);
    setSelectedArenaId(fresh.selectedArenaId);
    setCutsceneChampionId(null);
    setLastLevelReports([]);
    engineRef.current?.applyGraphicsSettings(fresh.graphics);
    setP1Id(fresh.students[0].id);
    setP2Id(fresh.students[1].id);
    setGameDay(fresh.gameDay || 1);
    setActiveTournamentMatchId(null);
    engineRef.current?.startMatch(fresh.students[0], fresh.students[1], fresh.selectedArenaId);
    setActiveModal(null);
  }, []);

  const activeTournamentLabel = useMemo(() => {
    if (!tournament || !activeTournamentMatchId) return null;
    const m = tournament.matches.find((item) => item.id === activeTournamentMatchId);
    if (!m) return null;
    return `Chave ${m.round + 1} · Duelo ${m.slot + 1}`;
  }, [tournament, activeTournamentMatchId]);

  const cutsceneChampion = useMemo(
    () => (cutsceneChampionId ? students.find((s) => s.id === cutsceneChampionId) || null : null),
    [cutsceneChampionId, students],
  );

  return (
    <div
      className={
        isLandscapeForced
          ? 'landscape-rotated bg-[#0b0e12]'
          : 'relative h-screen w-screen overflow-hidden bg-[#0b0e12]'
      }
    >
      {/* Dedicated Isolated 3D WebGL Viewport */}
      <div ref={canvasMountRef} className="h-full w-full" />

      {/* 3D Champion Cutscene & Pedido do Campeão Overlay */}
      {cutsceneChampion && tournament ? (
        <ChampionCutsceneOverlay
          champion={cutsceneChampion}
          tournamentName={tournament.name}
          wishGranted={Boolean(tournament.wishGranted)}
          wishSummary={tournament.wishSummary}
          unlockedMoves={wishUnlockedMoves}
          onGrantWish={handleGrantChampionWish}
          onExitToArena={handleExitCutscene}
          onOpenTournament={() => {
            setCutsceneChampionId(null);
            setActiveModal('tournament');
          }}
        />
      ) : (
        /* Retro PS1 Horizontal Fighting HUD + Collapsible Bottom Dock */
        <BattleHUD
          hud={hud}
          p1Student={p1Student}
          p2Student={p2Student}
          paused={paused}
          timeScale={timeScale}
          cameraMode={cameraMode}
          selectedArenaId={selectedArenaId}
          graphics={graphics}
          activeTournamentMatchLabel={activeTournamentLabel}
          levelReports={lastLevelReports}
          isLandscapeForced={isLandscapeForced}
          gameDay={gameDay}
          onTogglePause={handleTogglePause}
          onChangeTimeScale={handleChangeTimeScale}
          onChangeCamera={handleChangeCamera}
          onChangeArena={handleChangeArena}
          onToggleLandscape={handleToggleLandscape}
          onUpdateGraphics={handleUpdateGraphics}
          onRematch={handleRematch}
          onRandomMatch={handleRandomMatch}
          onOpenModal={handleOpenModal}
          onCommandMistushiPact={handleCommandMistushiPact}
          onToggleMistushiManual={handleToggleMistushiManual}
          onCommandMaikePossession={handleCommandMaikePossession}
          onCommandMaikeIntangibility={handleCommandMaikeIntangibility}
          onSkipPossessionCutscene={handleSkipPossessionCutscene}
          onAdvanceGameDay={handleAdvanceGameDay}
        />
      )}

      {/* QUICK MATCHMAKER + 4-ARENA PICKER MODAL */}
      {activeModal === 'matchmaker' && (
        <div
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-2 sm:p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full max-h-full w-full max-w-4xl flex-col overflow-hidden border border-slate-700 bg-[#0d1219] text-slate-100 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 sm:px-5 sm:py-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-bold tracking-wide text-amber-300 sm:text-lg">
                  Organizar Combate 3D — Escolher Arena e Despertos
                </h2>
                <p className="hidden text-xs text-slate-400 sm:block">
                  Selecione o cenário 3D e dois alunos despertos para lutarem autonomamente na horizontal.
                </p>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="flex shrink-0 items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap"
                aria-label="Fechar menu"
              >
                <X className="h-3.5 w-3.5" />
                Fechar
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {/* 4 Arenas Horizontal Grid */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-amber-300">
                  <MapPin className="h-3.5 w-3.5" />
                  ARENA DE COMBATE ({ARENA_LIST.length} CENÁRIOS 3D)
                </div>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {ARENA_LIST.map((arena) => {
                    const active = arena.id === selectedArenaId;
                    return (
                      <button
                        key={arena.id}
                        onClick={() => handleChangeArena(arena.id)}
                        className={`border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-[#111822] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="font-display text-xs font-bold text-amber-200">
                          {arena.name}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                          {arena.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fighter 1 vs Fighter 2 Horizontal Columns */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {[
                  { side: 1 as const, label: 'Lutador 1 (Esquerda)', selectedId: p1Id, setSelected: setP1Id },
                  { side: 2 as const, label: 'Lutador 2 (Direita)', selectedId: p2Id, setSelected: setP2Id },
                ].map(({ side, label, selectedId, setSelected }) => (
                  <div key={side} className="flex flex-col border border-slate-800 bg-[#111822]">
                    <div className="border-b border-slate-800 px-3 py-2 font-display text-xs font-bold tracking-wider text-amber-300">
                      {label}
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                      {students.map((s) => {
                        const pw = getPowerById(s.powerId);
                        const isSel = s.id === selectedId;
                        return (
                          <button
                            key={s.id}
                            onClick={() => setSelected(s.id)}
                            className={`flex w-full items-center justify-between border-b border-slate-800/60 px-3 py-2 text-left text-xs ${
                              isSel ? 'bg-amber-500/20 text-white' : 'text-slate-300 hover:bg-[#172130]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-semibold">{s.name}</span>
                                {s.role === 'Professor' && (
                                  <span className="shrink-0 border border-sky-500/60 bg-sky-500/15 px-1 text-[9px] font-bold tracking-wider text-sky-300 uppercase">
                                    Prof.
                                  </span>
                                )}
                                {s.role === 'Vilão' && (
                                  <span className="shrink-0 border border-rose-500/60 bg-rose-500/15 px-1 text-[9px] font-bold tracking-wider text-rose-300 uppercase">
                                    Vilão
                                  </span>
                                )}
                              </div>
                              <div className={`truncate text-[11px] ${getRarityMeta(pw.rarity).textColor}`}>
                                {pw.name}
                              </div>
                            </div>
                            <div className="ml-2 shrink-0 text-right font-mono-num text-[11px]">
                              <span className="font-semibold text-amber-400">Nv.{s.level || 1}</span>
                              <span className="ml-1.5 text-slate-500">{s.wins}V</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-3 py-2 sm:px-5 sm:py-3">
              <button
                onClick={handleResetSave}
                className="flex items-center gap-1.5 border border-rose-900/70 bg-rose-950/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar Save Local
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    handleRandomMatch();
                    setActiveModal(null);
                  }}
                  className="flex items-center gap-1.5 border border-slate-600 bg-[#151f2d] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-400"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Duelo Aleatório
                </button>
                <button
                  disabled={p1Id === p2Id}
                  onClick={() => {
                    startDuel(p1Id, p2Id, null, selectedArenaId);
                    setActiveModal(null);
                  }}
                  className="flex items-center gap-1.5 bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Swords className="h-4 w-4" />
                  Iniciar Combate 3D
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROSTER & 3D DOSSIER MODAL */}
      {activeModal === 'roster' && (
        <RosterView
          students={students}
          p1Id={p1Id}
          p2Id={p2Id}
          onClose={() => setActiveModal(null)}
          onSelectFighter={(side, id) => {
            if (side === 1) setP1Id(id);
            else setP2Id(id);
          }}
          onStartDuel={(id1, id2) => startDuel(id1, id2, null, selectedArenaId)}
          onTrainStudent={handleTrainStudent}
          onLevelUpStudent={handleLevelUpStudent}
          onLevelDownStudent={handleLevelDownStudent}
          onRerollAllPowers={handleRerollAllPowers}
          onRerollSinglePower={handleRerollSinglePower}
          onRestoreOriginalPowers={handleRestoreOriginalPowers}
          onOpenMorkaiViewer={() => setActiveModal('morkai_viewer')}
          onOpenMaikeViewer={() => setActiveModal('maike_viewer')}
          onOpenClarkViewer={() => setActiveModal('clark_viewer')}
          gameDay={gameDay}
          onAdvanceGameDay={handleAdvanceGameDay}
        />
      )}

      {/* TOURNAMENT MODAL */}
      {activeModal === 'tournament' && (
        <TournamentView
          students={students}
          tournament={tournament}
          history={history}
          onClose={() => setActiveModal(null)}
          onCreateTournament={handleCreateTournament}
          onWatchMatch={handleWatchTournamentMatch}
          onSimulateMatch={handleSimulateTournamentMatch}
          onOpenChampionCutscene={handleOpenChampionCutscene}
        />
      )}

      {/* 200 POWERS CATALOG MODAL */}
      {activeModal === 'catalog' && <PowersCatalogView onClose={() => setActiveModal(null)} />}

      {/* 360-DEGREE 3D MORKAI & KAIJU INTERACTIVE VIEWER */}
      {activeModal === 'morkai_viewer' && (
        <MorkaiViewerModal
          morkaiLevel={students.find((s) => s.id === 'morkai')?.level || 1}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 360-DEGREE 3D MAIKE & TITÃ DO VAZIO (NHAR'ZUL) INTERACTIVE VIEWER & TEST ARENA */}
      {activeModal === 'maike_viewer' && (
        <MaikeViewerModal
          maikeLevel={students.find((s) => s.id === 'maike')?.level || 1}
          initialInventory={students.find((s) => s.id === 'maike')?.maikeInventory}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 360-DEGREE 3D CLARK KENNY & SUPERFORÇA INTERACTIVE VIEWER & PHYSICS TEST LAB */}
      {activeModal === 'clark_viewer' && (
        <ClarkViewerModal
          clarkLevel={students.find((s) => s.id === 'arthur_montenegro')?.level || 1}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* YU-GI-OH GX TAG FORCE STYLE ISLAND MAP + 3D CLASSROOM & CAMPUS EXPLORATION WITH PEDRO */}
      {activeModal === 'island_campus' && (
        <IslandCampusModal
          students={students}
          gameDay={gameDay}
          isLandscapeForced={isLandscapeForced}
          onClose={() => setActiveModal(null)}
          onAdvanceGameDay={handleAdvanceGameDay}
          onStartCampusDuel={handleStartCampusDuel}
          onRewardPedro={handleRewardPedroFromCampus}
        />
      )}

      {/* PWA OFFLINE MODE INDICATOR */}
      <OfflineIndicator />
    </div>
  );
}
