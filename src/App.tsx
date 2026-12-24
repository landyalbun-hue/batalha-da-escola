import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { rollRandomPower } from './data/powersCatalog';
import {
  createTournament,
  loadGameState,
  recordTournamentMatchResult,
  resetGameState,
  saveGameState,
  simulateQuickMatch,
} from './utils/storage';
import { CombatEngine, FreeCamViewPreset } from './engine/combatEngine';
import { soundSynth } from './engine/soundSynth';
import { BattleHUD } from './components/BattleHUD';
import { ChampionCutsceneOverlay } from './components/ChampionCutsceneOverlay';
import {
  MAIN_MENU_VIDEOS,
  MainMenuDestination,
  MainMenuScreen,
  pickNextMenuVideoIndex,
} from './components/MainMenuScreen';
import { VsCharacterSelectModal } from './components/VsCharacterSelectModal';
import { TestModeModal } from './components/TestModeModal';
import { RosterView } from './components/RosterView';
import { TournamentView } from './components/TournamentView';
import { PowersCatalogView } from './components/PowersCatalogView';
import { MorkaiViewerModal } from './components/MorkaiViewerModal';
import { MaikeViewerModal } from './components/MaikeViewerModal';
import { ClarkViewerModal } from './components/ClarkViewerModal';
import { PedroLViewerModal } from './components/PedroLViewerModal';
import { RaijinDragonViewerModal } from './components/RaijinDragonViewerModal';
import { NexusFusionCinematicModal } from './components/NexusFusionCinematicModal';
import { AnimationLabModal } from './components/AnimationLabModal';
import { IslandCampusModal } from './components/IslandCampusModal';
import { CharacterCreatorModal } from './components/CharacterCreatorModal';
import { CUSTOM_HERO_ID } from './data/customCharacterSystem';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useAndroidApp, vibrateAndroid } from './hooks/useAndroidApp';
import { StoryDuelRequest, StoryDuelResult } from './story/storyTypes';

type ActiveModal =
  | null
  | 'main_menu'
  | 'vs_select'
  | 'creator'
  | 'test_mode'
  | 'animation_lab'
  | 'roster'
  | 'tournament'
  | 'catalog'
  | 'raijin_viewer'
  | 'pedro_l_viewer'
  | 'morkai_viewer'
  | 'maike_viewer'
  | 'clark_viewer'
  | 'nexus_fusion'
  | 'island_campus';

export default function App() {
  const initialSave = useMemo(() => loadGameState(), []);

  const [students, setStudents] = useState<StudentRecord[]>(initialSave.students);
  const [history, setHistory] = useState<MatchSummary[]>(initialSave.history);
  const [tournament, setTournament] = useState<TournamentState | null>(initialSave.tournament);
  const [graphics, setGraphics] = useState<GraphicsSettings>(initialSave.graphics);
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>(initialSave.selectedArenaId);
  const [gameDay, setGameDay] = useState<number>(initialSave.gameDay || 1);
  const [storyProtagonistId, setStoryProtagonistId] = useState<string>(
    initialSave.storyProtagonistId || 'vx',
  );

  // Default featured opener: Pedro Azevedo (Magnetismo) vs William Duarte (Manipulação de Sombras)
  const [p1Id, setP1Id] = useState<string>(initialSave.students[0].id);
  const [p2Id, setP2Id] = useState<string>(initialSave.students[1].id);
  const [activeTournamentMatchId, setActiveTournamentMatchId] = useState<string | null>(null);

  const [hud, setHud] = useState<BattleHudSnapshot | null>(null);
  const [lastLevelReports, setLastLevelReports] = useState<LevelUpReport[]>([]);
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [cameraMode, setCameraMode] = useState<CameraMode>('horizontal');
  const [activeModal, setActiveModal] = useState<ActiveModal>(() => {
    if (typeof window === 'undefined') return 'main_menu';
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'vs') return 'vs_select';
    if (mode === 'creator') return 'creator';
    if (mode === 'tournament') return 'tournament';
    if (mode === 'story') return 'island_campus';
    if (mode === 'customize') return 'roster';
    return 'main_menu';
  });
  const [menuGifIndex, setMenuGifIndex] = useState<number>(() =>
    Math.floor(Math.random() * MAIN_MENU_VIDEOS.length),
  );
  const [hasActiveBattle, setHasActiveBattle] = useState<boolean>(false);
  const modalOriginRef = useRef<'menu' | 'battle'>('menu');
  const vsBackHandlerRef = useRef<(() => void) | null>(null);
  const [cutsceneChampionId, setCutsceneChampionId] = useState<string | null>(null);
  const [wishUnlockedMoves, setWishUnlockedMoves] = useState<string[]>([]);
  const activeStoryDuelRef = useRef<StoryDuelRequest | null>(null);
  const [lastStoryDuelResult, setLastStoryDuelResult] = useState<StoryDuelResult | null>(null);
  const nexusFusionReturnRef = useRef<'test_mode' | 'island_campus'>('test_mode');

  // Horizontal simulator enforcement on portrait viewports (e.g. Android phones held vertically)
  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  const [preferLandscape, setPreferLandscape] = useState<boolean>(true);
  const isLandscapeForced = isPortraitViewport && preferLandscape;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const graphicsRef = useRef<GraphicsSettings>(graphics);
  graphicsRef.current = graphics;
  const selectedArenaRef = useRef<ArenaId>(selectedArenaId);
  selectedArenaRef.current = selectedArenaId;
  const handleMatchFinishRef = useRef<(summary: MatchSummary) => void>(() => {});
  const handlePactChargeChangeRef = useRef<(studentId: string, remaining: number) => void>(() => {});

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
  const customHero = useMemo(
    () => students.find((s) => s.id === CUSTOM_HERO_ID || s.isCustom) || null,
    [students],
  );
  const activeStoryProtagonistId = useMemo(
    () =>
      students.some((s) => s.id === storyProtagonistId)
        ? storyProtagonistId
        : 'pedro_azevedo',
    [students, storyProtagonistId],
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

  // Open Main Menu and switch to a different animated character video without immediate repeat
  const openMainMenu = useCallback(() => {
    setMenuGifIndex((prev) => pickNextMenuVideoIndex(prev));
    modalOriginRef.current = 'menu';
    setActiveModal('main_menu');
  }, []);

  const closeOverlaySmart = useCallback(() => {
    if (modalOriginRef.current === 'menu') {
      openMainMenu();
    } else {
      setActiveModal(null);
    }
  }, [openMainMenu]);

  const handleNavigateBack = useCallback(() => {
    if (!activeModal || activeModal === 'main_menu') return;
    if (activeModal === 'vs_select' && vsBackHandlerRef.current) {
      vsBackHandlerRef.current();
      return;
    }
    if (
      activeModal === 'raijin_viewer' ||
      activeModal === 'pedro_l_viewer' ||
      activeModal === 'clark_viewer' ||
      activeModal === 'maike_viewer' ||
      activeModal === 'morkai_viewer' ||
      activeModal === 'catalog'
    ) {
      setActiveModal('test_mode');
    } else {
      closeOverlaySmart();
    }
  }, [activeModal, closeOverlaySmart]);

  const { isFullscreen, toggleFullscreenLandscape } = useAndroidApp({
    modalKey: activeModal,
    onHardwareBack: handleNavigateBack,
  });

  // Clean up Android Home Screen shortcut query param after initial launch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('mode')) {
      params.delete('mode');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
      try {
        window.history.replaceState(null, '', nextUrl);
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
  }, []);

  // Allow pressing Escape to return cleanly from sub-menus (vs_select manages its own multi-step Escape)
  useEffect(() => {
    if (!activeModal || activeModal === 'main_menu' || activeModal === 'vs_select') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      handleNavigateBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, handleNavigateBack]);

  // Suspend background 3D battle rendering whenever a full-screen menu is open so PC CPU/GPU stays cool
  useEffect(() => {
    engineRef.current?.setRenderingSuspended(activeModal !== null);
  }, [activeModal]);

  // Persist to LocalStorage automatically
  useEffect(() => {
    saveGameState({
      students,
      history,
      tournament,
      graphics,
      selectedArenaId,
      gameDay,
      storyProtagonistId: activeStoryProtagonistId,
    });
  }, [students, history, tournament, graphics, selectedArenaId, gameDay, activeStoryProtagonistId]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundSynth.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const ensureEngine = useCallback((): CombatEngine | null => {
    if (engineRef.current) return engineRef.current;
    if (!canvasMountRef.current) return null;
    const engine = new CombatEngine(
      canvasMountRef.current,
      graphicsRef.current,
      selectedArenaRef.current,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMatchFinish: (summary) => handleMatchFinishRef.current(summary),
        onPactChargeChange: (studentId, remaining) =>
          handlePactChargeChangeRef.current(studentId, remaining),
      },
    );
    engineRef.current = engine;
    return engine;
  }, []);

  const launchChampionCutscene = useCallback(
    (champion: StudentRecord) => {
      setActiveModal(null);
      setSelectedArenaId('grand_tournament');
      setCutsceneChampionId(champion.id);
      setWishUnlockedMoves([]);
      setPaused(false);
      const engine = ensureEngine();
      engine?.setRenderingSuspended(false);
      engine?.startChampionCutscene(champion);
    },
    [ensureEngine],
  );

  const handleMatchFinish = useCallback(
    (summary: MatchSummary) => {
      vibrateAndroid([18, 30, 18]);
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

      // If this 3D combat duel originated from Story Mode, capture its result and return smoothly to Story Mode!
      if (activeStoryDuelRef.current) {
        const req = activeStoryDuelRef.current;
        activeStoryDuelRef.current = null;
        const protagonistWon = summary.winnerId === summary.p1Id;
        setLastStoryDuelResult({
          request: req,
          winnerId: summary.winnerId,
          protagonistWon,
          reason: summary.reason,
        });
        window.setTimeout(() => {
          setActiveModal('island_campus');
        }, 1600);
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

  const handleCommandPedroUltimate = useCallback(
    (side: 1 | 2, type: 'incandescent_spike' | 'earthquake_iron_sphere') => {
      engineRef.current?.commandPedroUltimate(side, type);
    },
    [],
  );

  const handleTriggerUltimate = useCallback((side: 1 | 2) => {
    const ok = engineRef.current?.commandTriggerUltimate(side);
    if (ok) {
      setPaused(false);
    }
  }, []);

  const handleTriggerUltimate2 = useCallback((side: 1 | 2) => {
    const ok = engineRef.current?.commandTriggerUltimate2(side);
    if (ok) {
      setPaused(false);
    }
  }, []);

  handleMatchFinishRef.current = handleMatchFinish;
  handlePactChargeChangeRef.current = handlePactChargeChange;

  // Dispose Three.js Combat Engine cleanly on app unmount (created lazily on first 3D battle to save mobile RAM)
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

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
      setHasActiveBattle(true);
      setPaused(false);
      const engine = ensureEngine();
      engine?.setRenderingSuspended(false);
      engine?.setPaused(false);
      engine?.startMatch(s1, s2, targetArena);
      soundSynth.playClick();
    },
    [students, selectedArenaId, ensureEngine],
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

  const handleFreeCamView = useCallback((preset: FreeCamViewPreset) => {
    engineRef.current?.setFreeCamView(preset);
  }, []);

  const handleFreeCamAutoOrbit = useCallback((enabled: boolean) => {
    engineRef.current?.setFreeCamAutoOrbit(enabled);
  }, []);

  const handleFreeCamFov = useCallback((fov: number) => {
    engineRef.current?.setFreeCamFov(fov);
  }, []);

  const handleFreeCamSpeed = useCallback((speed: number) => {
    engineRef.current?.setFreeCamSpeed(speed);
  }, []);

  const handleFreeCamInput = useCallback(
    (patch: Partial<{ forward: number; right: number; up: number }>) => {
      engineRef.current?.setFreeCamInput(patch);
    },
    [],
  );

  const handleUpdateGraphics = useCallback((patch: Partial<GraphicsSettings>) => {
    setGraphics((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.applyGraphicsSettings(next);
      return next;
    });
  }, []);

  const handleSelectMainMenuMode = useCallback(
    (dest: MainMenuDestination) => {
      soundSynth.playClick();
      modalOriginRef.current = 'menu';
      switch (dest) {
        case 'story':
          setActiveModal('island_campus');
          break;
        case 'vs':
          setActiveModal('vs_select');
          break;
        case 'creator':
          setActiveModal('creator');
          break;
        case 'tournament':
          setActiveModal('tournament');
          break;
        case 'test':
          setActiveModal('test_mode');
          break;
        case 'customize':
          setActiveModal('roster');
          break;
        case 'resume_battle':
          setActiveModal(null);
          break;
      }
    },
    [],
  );

  const handleSaveCustomHero = useCallback((hero: StudentRecord) => {
    // Strictly enforce maximum 1 custom character slot
    const normalized: StudentRecord = {
      ...hero,
      id: CUSTOM_HERO_ID,
      isCustom: true,
    };
    setStudents((prev) => {
      const withoutExisting = prev.filter((s) => s.id !== CUSTOM_HERO_ID && !s.isCustom);
      return [...withoutExisting, normalized];
    });
  }, []);

  const handleDeleteCustomHero = useCallback(() => {
    setStudents((prev) => prev.filter((s) => s.id !== CUSTOM_HERO_ID && !s.isCustom));
    setP1Id((prev) => (prev === CUSTOM_HERO_ID ? 'pedro_azevedo' : prev));
    setP2Id((prev) => (prev === CUSTOM_HERO_ID ? 'william_duarte' : prev));
    setStoryProtagonistId((prev) => (prev === CUSTOM_HERO_ID ? 'pedro_azevedo' : prev));
  }, []);

  const handleOpenModal = useCallback(
    (
      tab:
        | 'main_menu'
        | 'vs_select'
        | 'roster'
        | 'tournament'
        | 'island_campus',
    ) => {
      soundSynth.playClick();
      if (tab === 'main_menu') {
        openMainMenu();
        return;
      }
      modalOriginRef.current = 'battle';
      setActiveModal(tab);
    },
    [openMainMenu],
  );

  const handleStartCampusDuel = useCallback(
    (opponentId: string, arenaId: ArenaId, request?: StoryDuelRequest) => {
      activeStoryDuelRef.current = request || null;
      setActiveModal(null);
      startDuel(activeStoryProtagonistId, opponentId, null, arenaId);
    },
    [activeStoryProtagonistId, startDuel],
  );

  const handleRewardPedroFromCampus = useCallback(
    (xp: number, powerXp: number, focusStat: keyof StudentAttributes) => {
      setStudents((prev) =>
        prev.map((s) => {
          if (s.id !== activeStoryProtagonistId) return s;
          const { updated } = applyProgression(s, xp, powerXp, focusStat);
          return updated;
        }),
      );
    },
    [activeStoryProtagonistId],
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

  const handleToggleStudentUltimate = useCallback((studentId: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, ultimateEnabled: s.ultimateEnabled === false ? true : false } : s,
      ),
    );
    soundSynth.playClick();
  }, []);

  const handleChangeStudentSkin = useCallback((studentId: string, skinId: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, skinId } : s)),
    );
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

      setTournament(nextT);
      setStudents((prev) =>
        prev.map((st) => {
          const isMalakorUser =
            st.powerId === 'mahoraga_adaptacao' || st.id === 'vilao_mahoraga';
          if (st.id === res.winnerId) {
            const { updated } = applyProgression(st, 70, 26, 'experienciaCombate');
            const finalWinner: StudentRecord = {
              ...updated,
              wins: updated.wins + 1,
              tournamentsWon:
                newlyCrownedId === st.id ? updated.tournamentsWon + 1 : updated.tournamentsWon,
              adaptedPowers: isMalakorUser ? {} : updated.adaptedPowers,
            };
            if (newlyCrownedId === st.id) crownedStudent = finalWinner;
            return finalWinner;
          }
          if (st.id === res.loserId) {
            const { updated } = applyProgression(st, 28, 12, 'adaptacao');
            return {
              ...updated,
              losses: updated.losses + 1,
              adaptedPowers: isMalakorUser ? {} : updated.adaptedPowers,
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
    setStoryProtagonistId('pedro_azevedo');
    setGameDay(fresh.gameDay || 1);
    setActiveTournamentMatchId(null);
    setHasActiveBattle(false);
    engineRef.current?.startMatch(fresh.students[0], fresh.students[1], fresh.selectedArenaId);
    openMainMenu();
  }, [openMainMenu]);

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
          onCommandPedroUltimate={handleCommandPedroUltimate}
          onTriggerUltimate={handleTriggerUltimate}
          onTriggerUltimate2={handleTriggerUltimate2}
          onSkipPossessionCutscene={handleSkipPossessionCutscene}
          onAdvanceGameDay={handleAdvanceGameDay}
          onFreeCamView={handleFreeCamView}
          onFreeCamAutoOrbit={handleFreeCamAutoOrbit}
          onFreeCamFov={handleFreeCamFov}
          onFreeCamSpeed={handleFreeCamSpeed}
          onFreeCamInput={handleFreeCamInput}
        />
      )}

      {/* NARUTO STORM STYLE MAIN MODE SELECTION SCREEN (3 ALTERNATING ANIMATED GIF BACKGROUNDS) */}
      {activeModal === 'main_menu' && (
        <MainMenuScreen
          gifIndex={menuGifIndex}
          hasActiveBattle={hasActiveBattle}
          gameDay={gameDay}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreenLandscape}
          onSelectMode={handleSelectMainMenuMode}
        />
      )}

      {/* VS MODE FIGHTING-GAME CHARACTER SELECT (43/14/43 + 7x2 ARENA SELECT + PRE-BATTLE VS INTRO) */}
      {activeModal === 'vs_select' && (
        <VsCharacterSelectModal
          students={students}
          p1Id={p1Id}
          p2Id={p2Id}
          selectedArenaId={selectedArenaId}
          infiniteBattleTime={Boolean(graphics.infiniteBattleTime)}
          onToggleInfiniteBattleTime={() =>
            handleUpdateGraphics({ infiniteBattleTime: !graphics.infiniteBattleTime })
          }
          onSelectP1={setP1Id}
          onSelectP2={setP2Id}
          onChangeStudentSkin={handleChangeStudentSkin}
          onChangeArena={handleChangeArena}
          onRandomMatch={() => {
            handleRandomMatch();
            setActiveModal(null);
          }}
          onStartDuel={(id1, id2, arenaId) => {
            startDuel(id1, id2, null, arenaId);
            setActiveModal(null);
          }}
          onBack={closeOverlaySmart}
          hardwareBackRef={vsBackHandlerRef}
        />
      )}

      {/* TEST MODE HUB (3D VIEWERS & 200 POWERS CATALOG) */}
      {activeModal === 'test_mode' && (
        <TestModeModal
          onOpenAnimationLab={() => setActiveModal('animation_lab')}
          onOpenNexusFusion={() => {
            nexusFusionReturnRef.current = 'test_mode';
            setActiveModal('nexus_fusion');
          }}
          onOpenRaijinViewer={() => setActiveModal('raijin_viewer')}
          onOpenPedroLViewer={() => setActiveModal('pedro_l_viewer')}
          onOpenClarkViewer={() => setActiveModal('clark_viewer')}
          onOpenMaikeViewer={() => setActiveModal('maike_viewer')}
          onOpenMorkaiViewer={() => setActiveModal('morkai_viewer')}
          onOpenCatalog={() => setActiveModal('catalog')}
          onBack={openMainMenu}
        />
      )}

      {/* 3D ANIMATION LABORATORY — NEXUS ANIMATION SYSTEM 2.0 (TEST MODE) */}
      {activeModal === 'animation_lab' && (
        <AnimationLabModal onClose={() => setActiveModal('test_mode')} />
      )}

      {/* CHARACTER MODIFICATION & TRAINING SCREEN (CLEAN 2D PORTRAITS, NO 3D VIEWER CLUTTER) */}
      {activeModal === 'roster' && (
        <RosterView
          students={students}
          p1Id={p1Id}
          p2Id={p2Id}
          onClose={closeOverlaySmart}
          onSelectFighter={(side, id) => {
            if (side === 1) setP1Id(id);
            else setP2Id(id);
          }}
          onStartDuel={(id1, id2) => {
            startDuel(id1, id2, null, selectedArenaId);
            setActiveModal(null);
          }}
          onTrainStudent={handleTrainStudent}
          onLevelUpStudent={handleLevelUpStudent}
          onLevelDownStudent={handleLevelDownStudent}
          onRerollAllPowers={handleRerollAllPowers}
          onRerollSinglePower={handleRerollSinglePower}
          onRestoreOriginalPowers={handleRestoreOriginalPowers}
          onToggleStudentUltimate={handleToggleStudentUltimate}
          onChangeStudentSkin={handleChangeStudentSkin}
          onResetSave={handleResetSave}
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
          onClose={closeOverlaySmart}
          onCreateTournament={handleCreateTournament}
          onWatchMatch={(match) => {
            handleWatchTournamentMatch(match);
            setActiveModal(null);
          }}
          onSimulateMatch={handleSimulateTournamentMatch}
          onOpenChampionCutscene={handleOpenChampionCutscene}
        />
      )}

      {/* 200 POWERS CATALOG MODAL (TEST MODE) */}
      {activeModal === 'catalog' && <PowersCatalogView onClose={() => setActiveModal('test_mode')} />}

      {/* 360-DEGREE 3D MORKAI & KAIJU INTERACTIVE VIEWER (TEST MODE) */}
      {activeModal === 'morkai_viewer' && (
        <MorkaiViewerModal
          morkaiLevel={students.find((s) => s.id === 'morkai')?.level || 1}
          onClose={() => setActiveModal('test_mode')}
        />
      )}

      {/* 360-DEGREE 3D MAIKE & TITÃ DO VAZIO (NHAR'ZUL) INTERACTIVE VIEWER & TEST ARENA (TEST MODE) */}
      {activeModal === 'maike_viewer' && (
        <MaikeViewerModal
          maikeLevel={students.find((s) => s.id === 'maike')?.level || 1}
          initialInventory={students.find((s) => s.id === 'maike')?.maikeInventory}
          onClose={() => setActiveModal('test_mode')}
        />
      )}

      {/* 360-DEGREE 3D PEDRO L STORM 3 INTERACTIVE STUDIO & MAGNETISMO LAB (TEST MODE) */}
      {activeModal === 'pedro_l_viewer' && (
        <PedroLViewerModal
          initialLevel={students.find((s) => s.id === 'pedro_azevedo')?.level || 15}
          onClose={() => setActiveModal('test_mode')}
        />
      )}

      {/* 360-DEGREE 3D RAIJIN — DRAGÃO CELESTIAL DO TROVÃO VALIDATION VIEWER (TEST MODE) */}
      {activeModal === 'raijin_viewer' && (
        <RaijinDragonViewerModal onClose={() => setActiveModal('test_mode')} />
      )}

      {/* 360-DEGREE 3D CLARK KENNY & SUPERFORÇA INTERACTIVE VIEWER & PHYSICS TEST LAB (TEST MODE) */}
      {activeModal === 'clark_viewer' && (
        <ClarkViewerModal
          clarkLevel={students.find((s) => s.id === 'arthur_montenegro')?.level || 1}
          onClose={() => setActiveModal('test_mode')}
        />
      )}

      {/* CHARACTER CREATOR MODE (STRICTLY 1 CUSTOM CHARACTER FOR VS & STORY MODES) */}
      {activeModal === 'creator' && (
        <CharacterCreatorModal
          existingCustomHero={customHero}
          onSaveHero={handleSaveCustomHero}
          onDeleteHero={handleDeleteCustomHero}
          onUseInVs={(heroId) => {
            setP1Id(heroId);
            if (p2Id === heroId) setP2Id('william_duarte');
            modalOriginRef.current = 'menu';
            setActiveModal('vs_select');
          }}
          onUseInStory={(heroId) => {
            setStoryProtagonistId(heroId);
            modalOriginRef.current = 'menu';
            setActiveModal('island_campus');
          }}
          onClose={closeOverlaySmart}
        />
      )}

      {/* STORY MODE: RPG ESCOLAR, VISUAL NOVEL & 3D CAMPUS EXPLORATION */}
      {activeModal === 'island_campus' && (
        <IslandCampusModal
          students={students}
          gameDay={gameDay}
          storyProtagonistId={activeStoryProtagonistId}
          isLandscapeForced={isLandscapeForced}
          lastStoryDuelResult={lastStoryDuelResult}
          onConsumeStoryDuelResult={() => setLastStoryDuelResult(null)}
          onChangeStoryProtagonist={setStoryProtagonistId}
          onClose={closeOverlaySmart}
          onAdvanceGameDay={handleAdvanceGameDay}
          onStartCampusDuel={handleStartCampusDuel}
          onRewardPedro={handleRewardPedroFromCampus}
          onOpenNexusFusionCinematic={() => {
            nexusFusionReturnRef.current = 'island_campus';
            setActiveModal('nexus_fusion');
          }}
        />
      )}

      {/* 45-SECOND SPECIAL 3D FUSION CINEMATIC — NASCIMENTO DE NEXUS */}
      {activeModal === 'nexus_fusion' && (
        <NexusFusionCinematicModal
          open={true}
          initialQuality={graphics.quality}
          onClose={() => setActiveModal(nexusFusionReturnRef.current)}
          onFightNexus={() => {
            startDuel(activeStoryProtagonistId, 'nexus', null, 'dimensao_vazio');
            setActiveModal(null);
          }}
        />
      )}

      {/* PWA OFFLINE MODE INDICATOR */}
      <OfflineIndicator />
    </div>
  );
}
