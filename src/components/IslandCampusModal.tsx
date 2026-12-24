import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  FastForward,
  Gamepad2,
  GraduationCap,
  Hand,
  LayoutGrid,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { ArenaId, StudentAttributes, StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import {
  formatClock,
  getCurrentScheduleSlot,
  getDayPeriod,
} from '../data/campusSchedule';
import {
  CampusGraphicsPreset,
  computeExpandedStudentPlacements,
  getNexusZone,
  GRAPHICS_PRESET_CONFIG,
  NEXUS_ZONES,
  NexusZoneId,
  storySpotToNexusZone,
  WeatherCondition,
} from '../data/nexusWorldCatalog';
import {
  CampusExplorerEngine,
  CampusFrameSnapshot,
  CampusViewMode,
  KaijuInteractionAction,
  MaxFpsOption,
  NearbyInteraction,
  RuntimePreviewSpawn,
  WorldCameraMode,
  WorldInteractableObject,
} from '../engine/campusExplorerEngine';
import {
  NexusGraphicsSettings,
  getPresetSettings,
  loadNexusGraphicsSettings,
} from '../engine/world/nexusGraphicsConfig';
import type { WorldAssetCategory } from '../engine/world/worldAssetLibrary';
import { WORLD_CAMERA_META } from '../engine/world/worldCameraSystem';
import { soundSynth } from '../engine/soundSynth';
import { CUSTOM_HERO_ID } from '../data/customCharacterSystem';
import {
  ClassSubjectDef,
  GiftItemDef,
  IslandSpotId,
  StoryDuelRequest,
  StoryDuelResult,
  StoryMissionDef,
  StoryRpgSaveState,
  StoryTournamentMatch,
  VnEffect,
  VnScene,
} from '../story/storyTypes';
import {
  advanceStoryClock,
  buildTournamentAwardScene,
  createInitialStoryState,
  createPeriodicTournament,
  formatTimeHHMM,
  getCalendarInfo,
  getRoutineBlock,
  loadStoryRpgState,
  recordStoryTournamentResult,
  resolveDeterministicNpcMatch,
  saveStoryRpgState,
} from '../story/storySimulation';
import { getIslandSpot, STORY_MISSIONS } from '../story/worldCatalog';
import {
  buildDailyConversationScene,
  buildGiftReactionScene,
  buildPostDuelReactionScene,
  buildVxClarkPatioScene,
} from '../story/dialogueGenerator';
import { resolveVnPortrait } from '../story/portraitManager';
import {
  buildRomanceChapterScene,
  buildRomanticDateScene,
} from '../story/romanceRoutes';
import { VisualNovelOverlay } from './story/VisualNovelOverlay';
import {
  STORY_HUB_TABS,
  StoryHubTab,
  StoryModePanels,
} from './story/StoryModePanels';
import {
  CampusMinimap,
  CampusSettingsPopover,
  FullCampusMapModal,
  LibraryBooksModal,
} from './story/CampusMapAndHud';
import { NexusGraphicsModal } from './story/NexusGraphicsModal';
import type { PrimordialStoryEvent } from '../engine/primordialDemonsData';

interface IslandCampusModalProps {
  students: StudentRecord[];
  gameDay: number;
  storyProtagonistId: string;
  isLandscapeForced: boolean;
  lastStoryDuelResult?: StoryDuelResult | null;
  onConsumeStoryDuelResult?: () => void;
  onChangeStoryProtagonist: (id: string) => void;
  onClose: () => void;
  onAdvanceGameDay: () => void;
  onStartCampusDuel: (opponentId: string, arenaId: ArenaId, request?: StoryDuelRequest) => void;
  onRewardPedro: (xp: number, powerXp: number, focusStat: keyof StudentAttributes) => void;
  onOpenNexusFusionCinematic?: () => void;
}

interface FloatingStickVisual {
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  sprinting: boolean;
}

export const IslandCampusModal: React.FC<IslandCampusModalProps> = ({
  students,
  gameDay,
  storyProtagonistId,
  isLandscapeForced,
  lastStoryDuelResult,
  onConsumeStoryDuelResult,
  onChangeStoryProtagonist,
  onClose,
  onAdvanceGameDay,
  onStartCampusDuel,
  onRewardPedro,
  onOpenNexusFusionCinematic,
}) => {
  const customHero = useMemo(
    () => students.find((s) => s.id === CUSTOM_HERO_ID || s.isCustom) || null,
    [students],
  );
  const activeProtagonist = useMemo(
    () =>
      students.find((s) => s.id === storyProtagonistId) ||
      students.find((s) => s.id === 'pedro_azevedo') ||
      students[0],
    [students, storyProtagonistId],
  );
  const protagonistShortName = useMemo(
    () => activeProtagonist.name.trim().split(/\s+/)[0] || 'Pedro',
    [activeProtagonist.name],
  );
  const protagonistPower = useMemo(
    () => getPowerById(activeProtagonist.powerId),
    [activeProtagonist.powerId],
  );

  // Full Persistent Story Mode RPG State (auto-saved to localStorage)
  const [rpgState, setRpgState] = useState<StoryRpgSaveState>(() =>
    loadStoryRpgState(students, activeProtagonist.id, gameDay),
  );

  // Active UI surface: defaults directly to '3d' (Tag Force 2.5D Isometric Exploration) with 1-tap Menu -> 'hub'
  const [surfaceMode, setSurfaceMode] = useState<'hub' | '3d'>('3d');
  const [activeHubTab, setActiveHubTab] = useState<StoryHubTab>('mapa');

  // 2.5D Isometric Campus Explorer state (All 20 Explorable Nexus Zones!)
  const [viewMode, setViewMode] = useState<CampusViewMode>('explore');
  const [activeZoneId, setActiveZoneId] = useState<NexusZoneId>(
    () => (rpgState.currentNexusZoneId as NexusZoneId) || 'patio_central',
  );
  const [selectedZoneId, setSelectedZoneId] = useState<NexusZoneId>(
    () => (rpgState.currentNexusZoneId as NexusZoneId) || 'patio_central',
  );
  const [weather, setWeather] = useState<WeatherCondition>(() => rpgState.weather || 'limpo');
  const [graphicsSettings, setGraphicsSettings] = useState<NexusGraphicsSettings>(() =>
    loadNexusGraphicsSettings(rpgState.graphicsPreset || 'alto'),
  );
  const [graphicsPreset, setGraphicsPreset] = useState<CampusGraphicsPreset>(
    () => loadNexusGraphicsSettings(rpgState.graphicsPreset || 'alto').preset,
  );
  const [maxFps, setMaxFps] = useState<MaxFpsOption>(
    () => loadNexusGraphicsSettings(rpgState.graphicsPreset || 'alto').maxFps,
  );
  const [cameraMode, setCameraMode] = useState<WorldCameraMode>(
    () => (rpgState.cameraMode as WorldCameraMode) || 'isometrica',
  );
  const [graphicsModalOpen, setGraphicsModalOpen] = useState<boolean>(false);
  const [previewSpawns, setPreviewSpawns] = useState<RuntimePreviewSpawn[]>([]);
  const [sprintLocked, setSprintLocked] = useState<boolean>(false);
  const [ambientEnabled, setAmbientEnabled] = useState<boolean>(true);
  const [guidedZoneId, setGuidedZoneId] = useState<NexusZoneId | null>(null);
  const [fullMapOpen, setFullMapOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [libraryModalCategory, setLibraryModalCategory] = useState<string | null>(null);
  const [clockRunning, setClockRunning] = useState<boolean>(false);
  const [mapDrawerOpen, setMapDrawerOpen] = useState<boolean>(false);
  const [exploreBarCollapsed, setExploreBarCollapsed] = useState<boolean>(true);
  const [controlMode, setControlMode] = useState<'drag' | 'dpad'>('drag');
  const [stickVisual, setStickVisual] = useState<FloatingStickVisual | null>(null);

  // Active Visual Novel Scene & Feedback Toast
  const [activeVnScene, setActiveVnScene] = useState<VnScene | null>(null);
  const [pendingDuelAfterVn, setPendingDuelAfterVn] = useState<StoryDuelRequest | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [kaijuMenuOpen, setKaijuMenuOpen] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<CampusFrameSnapshot>({
    viewMode: 'explore',
    cameraMode: 'isometrica',
    zoneId: 'patio_central',
    floorLabel: 'Pátio Central (120×120m)',
    playerX: 0,
    playerY: 0,
    playerZ: 28,
    playerYaw: Math.PI,
    playerAnimState: 'IdleRelaxed',
    isPlayerInteracting: false,
    isCarryingKaiju: false,
    currentFps: 60,
    bounds: { minX: -56, maxX: 56, minZ: -56, maxZ: 56 },
    islandPins: [],
    entityTags: [],
    minimapBlips: [],
    nearest: null,
  });

  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CampusExplorerEngine | null>(null);
  const nearestRef = useRef<NearbyInteraction | null>(null);
  nearestRef.current = snapshot.nearest;

  const dragStickRef = useRef<{
    pointerId: number;
    originX: number;
    originY: number;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Keyboard shortcut 'M' to toggle Full 20-Location General Map in 3D exploration
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'm' &&
        surfaceMode === '3d' &&
        !activeVnScene &&
        !libraryModalCategory &&
        !graphicsModalOpen
      ) {
        setFullMapOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [surfaceMode, activeVnScene, libraryModalCategory, graphicsModalOpen]);

  // Auto-save Story Mode RPG state whenever it changes
  useEffect(() => {
    saveStoryRpgState(rpgState);
  }, [rpgState]);

  const totalMinutes = rpgState.minuteOfDay;
  const currentSlot = useMemo(() => getCurrentScheduleSlot(totalMinutes), [totalMinutes]);
  const dayPeriod = useMemo(() => getDayPeriod(totalMinutes), [totalMinutes]);
  const clockStr = useMemo(() => formatClock(totalMinutes), [totalMinutes]);
  const calInfo = useMemo(() => getCalendarInfo(rpgState.day), [rpgState.day]);
  const routineBlock = useMemo(() => getRoutineBlock(rpgState.minuteOfDay), [rpgState.minuteOfDay]);

  const discoveredZones = useMemo<NexusZoneId[]>(() => {
    const saved = (rpgState.discoveredZones || ['entrada_principal', 'patio_central', 'edificio_academico']) as NexusZoneId[];
    return saved.includes(activeZoneId) ? saved : [...saved, activeZoneId];
  }, [rpgState.discoveredZones, activeZoneId]);

  const rankOrder = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'EX'];
  const rankIdx = rankOrder.indexOf(rpgState.academicRank);
  const restrictedUnlocked =
    rankIdx >= 3 || rpgState.completedMissionIds.length >= 2 || rpgState.day >= 3;
  const undergroundUnlocked =
    rankIdx >= 3 || rpgState.completedMissionIds.length >= 2 || rpgState.day >= 3;

  const placements = useMemo(
    () =>
      computeExpandedStudentPlacements(
        students,
        totalMinutes,
        rpgState.day,
        weather,
        activeProtagonist.id,
      ),
    [students, totalMinutes, rpgState.day, activeProtagonist.id, weather],
  );

  const placementsByZone = useMemo(() => {
    const map: Record<string, typeof placements> = {};
    for (const z of NEXUS_ZONES) map[z.id] = [];
    for (const p of placements) {
      if (!map[p.zoneId]) map[p.zoneId] = [];
      map[p.zoneId].push(p);
    }
    return map;
  }, [placements]);

  const pushTimeForward = useCallback(
    (deltaMin: number) => {
      setRpgState((prev) => {
        const { nextState, triggeredEvent } = advanceStoryClock(
          prev,
          deltaMin,
          students,
          activeProtagonist.id,
          onAdvanceGameDay,
        );
        if (triggeredEvent) {
          window.setTimeout(() => setActiveVnScene(triggeredEvent), 120);
        }
        return nextState;
      });
    },
    [activeProtagonist.id, onAdvanceGameDay, students],
  );

  // Optional real-time clock progression only when actively walking in 3D without overlays
  useEffect(() => {
    if (!clockRunning || surfaceMode !== '3d' || activeVnScene) return;
    const id = window.setInterval(() => {
      pushTimeForward(1);
    }, 1200);
    return () => clearInterval(id);
  }, [clockRunning, surfaceMode, activeVnScene, pushTimeForward]);

  // Process returning 3D CombatEngine Story Mode Duel result!
  useEffect(() => {
    if (!lastStoryDuelResult) return;
    const res = lastStoryDuelResult;
    const req = res.request;
    const opp = students.find((s) => s.id === req.opponentId);

    setRpgState((prev) => {
      let next = { ...prev };
      const timeStr = formatTimeHHMM(prev.minuteOfDay);

      // 1. Tournament bracket progression
      if (req.context === 'tournament' && req.tournamentMatchId && prev.activeTournament) {
        const winnerId = res.winnerId || (res.protagonistWon ? activeProtagonist.id : req.opponentId);
        const updatedT = recordStoryTournamentResult(
          prev.activeTournament,
          req.tournamentMatchId,
          winnerId,
          res.reason,
        );
        next.activeTournament = updatedT;
        if (updatedT.status === 'encerrado' && updatedT.championId) {
          const champ = students.find((s) => s.id === updatedT.championId);
          const runner = students.find((s) => s.id === updatedT.runnerUpId);
          next.championArchive = [
            {
              edition: updatedT.edition,
              name: updatedT.name,
              day: prev.day,
              championId: updatedT.championId,
              championName: champ?.name || updatedT.championId,
              runnerUpName: runner?.name || '—',
              playerPlacement:
                updatedT.championId === activeProtagonist.id
                  ? 'Campeão'
                  : updatedT.runnerUpId === activeProtagonist.id
                  ? 'Vice-Campeão'
                  : 'Participante',
            },
            ...prev.championArchive,
          ];
          const awardScene = buildTournamentAwardScene(updatedT, students, activeProtagonist.id);
          window.setTimeout(() => setActiveVnScene(awardScene), 220);
        }
      }

      // 2. Promotion Exam victory upgrades Academic Rank F -> EX!
      if (req.context === 'promotion_exam' && req.targetRank) {
        if (res.protagonistWon) {
          next.academicRank = req.targetRank;
          next.reputation += 45;
          next.eventHistory = [
            {
              id: `promo_${Date.now()}`,
              eventId: 'rank_promotion',
              day: prev.day,
              timeStr,
              title: `Promoção para Rank ${req.targetRank}`,
              outcome: `Você venceu o exame prático contra ${opp?.name || 'o examinador'} e subiu para o Rank Acadêmico ${req.targetRank}!`,
            },
            ...prev.eventHistory,
          ].slice(0, 40);
          showToast(`Parabéns! Promoção confirmada para Rank ${req.targetRank}!`);
        } else {
          showToast('Exame de promoção não concluído — treine mais e tente novamente!');
        }
      }

      // 3. Combat Mission completion
      if (req.context === 'mission' && req.missionId) {
        const mDef = STORY_MISSIONS.find((m) => m.id === req.missionId);
        if (mDef && res.protagonistWon) {
          next.completedMissionIds = [...prev.completedMissionIds, mDef.id];
          next.activeMissions = prev.activeMissions.filter((am) => am.missionId !== mDef.id);
          next.credits += mDef.rewardCredits;
          next.reputation += mDef.rewardReputation;
          next.powerMastery = Math.min(100, prev.powerMastery + mDef.rewardMastery);
          next.knowledge = {
            ...prev.knowledge,
            [mDef.knowledgeCategory]: Math.min(
              100,
              prev.knowledge[mDef.knowledgeCategory] + mDef.knowledgeGain,
            ),
          };
          onRewardPedro(mDef.rewardXp, mDef.rewardMastery * 4, 'inteligenciaCombate');
          showToast(`Missão "${mDef.title}" concluída! (+${mDef.rewardCredits} Cr · +${mDef.rewardXp} XP)`);
        }
      }

      return next;
    });

    // Trigger opponent's Visual Novel post-duel reaction!
    if (opp && req.context !== 'tournament') {
      const postScene = buildPostDuelReactionScene(
        activeProtagonist,
        opp,
        res,
        rpgState.currentSpotId,
      );
      setActiveVnScene(postScene);
    }

    onConsumeStoryDuelResult?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastStoryDuelResult]);

  // Apply Visual Novel Choice / Line Effects to RPG state
  const handleApplyVnEffect = useCallback(
    (effect: VnEffect, primaryTargetId?: string) => {
      setRpgState((prev) => {
        const next: StoryRpgSaveState = {
          ...prev,
          knowledge: { ...prev.knowledge },
          relationships: { ...prev.relationships },
          appointments: [...prev.appointments],
          eventHistory: [...prev.eventHistory],
        };

        if (primaryTargetId && next.relationships[primaryTargetId]) {
          const r = { ...next.relationships[primaryTargetId] };
          if (effect.friendshipDelta) {
            r.amizade = Math.max(-100, Math.min(100, r.amizade + effect.friendshipDelta));
          }
          if (effect.rivalryDelta) {
            r.rivalidade = Math.max(0, Math.min(100, r.rivalidade + effect.rivalryDelta));
          }
          if (effect.trustDelta) {
            r.confianca = Math.max(0, Math.min(100, r.confianca + effect.trustDelta));
          }
          if (effect.affinityDelta) {
            r.afinidade = Math.max(0, Math.min(100, r.afinidade + effect.affinityDelta));
          }
          if (effect.romanceDelta) {
            r.interesseRomantico = Math.max(0, Math.min(100, r.interesseRomantico + effect.romanceDelta));
          }
          if (effect.commitmentDelta) {
            r.comprometimento = Math.max(0, Math.min(100, r.comprometimento + effect.commitmentDelta));
          }
          r.interactionsToday += 1;
          r.lastInteractionDay = prev.day;

          if (effect.completeRomanceChapter && effect.completeRomanceChapter.heroineId === primaryTargetId) {
            r.romanceChapterCompleted = Math.max(
              r.romanceChapterCompleted,
              effect.completeRomanceChapter.chapter,
            );
            if (effect.completeRomanceChapter.ending) {
              r.romanceStatus = effect.completeRomanceChapter.ending;
            }
          }
          next.relationships[primaryTargetId] = r;
        }

        if (effect.discoverFact && next.relationships[effect.discoverFact.targetId]) {
          const r = { ...next.relationships[effect.discoverFact.targetId] };
          if (!r.discoveredFacts.includes(effect.discoverFact.fact)) {
            r.discoveredFacts = [...r.discoveredFacts, effect.discoverFact.fact];
          }
          next.relationships[effect.discoverFact.targetId] = r;
        }

        if (effect.energyDelta) {
          next.energy = Math.max(0, Math.min(next.maxEnergy, next.energy + effect.energyDelta));
        }
        if (effect.creditsDelta) {
          next.credits = Math.max(0, next.credits + effect.creditsDelta);
        }
        if (effect.reputationDelta) {
          next.reputation = Math.max(0, next.reputation + effect.reputationDelta);
        }
        if (effect.masteryGain) {
          next.powerMastery = Math.min(100, next.powerMastery + effect.masteryGain);
        }
        if (effect.knowledgeCategory && effect.knowledgeGain) {
          next.knowledge[effect.knowledgeCategory] = Math.min(
            100,
            next.knowledge[effect.knowledgeCategory] + effect.knowledgeGain,
          );
        }
        if (effect.scheduleAppointment) {
          next.appointments.unshift({
            ...effect.scheduleAppointment,
            id: `appt_${Date.now()}`,
          });
        }
        if (effect.logOutcome) {
          next.eventHistory.unshift({
            id: `ev_${Date.now()}`,
            eventId: 'vn_choice',
            day: prev.day,
            timeStr: formatTimeHHMM(prev.minuteOfDay),
            title: 'Decisão no Modo História',
            outcome: effect.logOutcome,
          });
          next.eventHistory = next.eventHistory.slice(0, 40);
        }

        if (effect.minutesAdvance && effect.minutesAdvance > 0) {
          const { nextState } = advanceStoryClock(
            next,
            effect.minutesAdvance,
            students,
            activeProtagonist.id,
            onAdvanceGameDay,
          );
          return nextState;
        }

        return next;
      });

      if (effect.xpGain && effect.xpGain > 0) {
        onRewardPedro(effect.xpGain, (effect.masteryGain || 2) * 5, 'inteligencia');
      }
      if (effect.startDuel) {
        setPendingDuelAfterVn(effect.startDuel);
      }
    },
    [activeProtagonist.id, onAdvanceGameDay, onRewardPedro, students],
  );

  // Save exact 2.5D exploration coordinates before transitioning to 3D Combat so return restores exact spot!
  const launchCombatPreservingExploration = useCallback(
    (opponentId: string, arenaId: ArenaId, request?: StoryDuelRequest) => {
      const snap = engineRef.current?.getExplorationSnapshot();
      if (snap) {
        setRpgState((prev) => {
          const updated: StoryRpgSaveState = {
            ...prev,
            currentNexusZoneId: snap.zoneId,
            savedExplorationPos: snap,
          };
          saveStoryRpgState(updated);
          return updated;
        });
      }
      onStartCampusDuel(opponentId, arenaId, request);
    },
    [onStartCampusDuel],
  );

  const handleFinishVnScene = useCallback(() => {
    setActiveVnScene(null);
    if (pendingDuelAfterVn) {
      const duel = pendingDuelAfterVn;
      setPendingDuelAfterVn(null);
      launchCombatPreservingExploration(duel.opponentId, duel.arenaId, duel);
    }
  }, [launchCombatPreservingExploration, pendingDuelAfterVn]);

  const startConversationWithNpc = useCallback(
    (targetId: string) => {
      const target = students.find((s) => s.id === targetId);
      if (!target || target.id === activeProtagonist.id) return;
      const spot = getIslandSpot(rpgState.currentSpotId);
      const rel = rpgState.relationships[targetId] || {
        targetId,
        amizade: 10,
        rivalidade: 5,
        confianca: 15,
        afinidade: 20,
        interesseRomantico: 0,
        comprometimento: 0,
        compatibilidade: 65,
        romanceChapterCompleted: 0,
        romanceStatus: 'none' as const,
        interactionsToday: 0,
        lastInteractionDay: rpgState.day,
        discoveredFacts: [],
        giftsGiven: 0,
        datesCompleted: 0,
        duelsFoughtTogether: 0,
      };
      const scene = buildDailyConversationScene(
        activeProtagonist,
        target,
        rpgState.currentSpotId,
        spot.duelArenaId,
        rel,
        rpgState.day,
        rpgState.minuteOfDay,
      );
      setActiveVnScene(scene);
      soundSynth.playClick();
    },
    [activeProtagonist, rpgState, students],
  );

  const handleSleepNextDay = useCallback(() => {
    onAdvanceGameDay();
    setRpgState((prev) => {
      const nextDay = prev.day + 1;
      const relationships = { ...prev.relationships };
      for (const k of Object.keys(relationships)) {
        relationships[k] = { ...relationships[k], interactionsToday: 0, lastInteractionDay: nextDay };
      }
      const base: StoryRpgSaveState = {
        ...prev,
        day: nextDay,
        minuteOfDay: 7 * 60,
        energy: prev.maxEnergy,
        classesAttendedToday: [],
        relationships,
      };
      const { nextState } = advanceStoryClock(base, 0, students, activeProtagonist.id);
      return nextState;
    });
    showToast(`Novo dia iniciado (Dia ${rpgState.day + 1} · 07:00)! Energia 100% restaurada.`);
    soundSynth.playClick();
  }, [activeProtagonist.id, onAdvanceGameDay, rpgState.day, showToast, students]);

  const handleTravelToSpot = useCallback(
    (spotId: IslandSpotId) => {
      const spot = getIslandSpot(spotId);
      setRpgState((prev) => {
        const moved = { ...prev, currentSpotId: spotId };
        const { nextState, triggeredEvent } = advanceStoryClock(
          moved,
          spot.travelMinutes,
          students,
          activeProtagonist.id,
          onAdvanceGameDay,
        );
        if (triggeredEvent) {
          window.setTimeout(() => setActiveVnScene(triggeredEvent), 140);
        }
        return nextState;
      });
      showToast(`Chegou em ${spot.shortName} (+${spot.travelMinutes} min)`);
      soundSynth.playClick();
    },
    [activeProtagonist.id, onAdvanceGameDay, showToast, students],
  );

  const enterExploreZone = useCallback(
    (zone: NexusZoneId, customToast?: string) => {
      if (zone === 'subsolo_secreto' && !undergroundUnlocked) {
        showToast('Subsolo Secreto bloqueado! Alcance Dia 3, Rank C ou conclua 2 missões.');
        return;
      }
      const meta = getNexusZone(zone);
      setActiveZoneId(zone);
      setSelectedZoneId(zone);
      setViewMode('explore');
      if (cameraMode === 'vista_aerea') {
        setCameraMode('isometrica');
        engineRef.current?.setCameraMode('isometrica');
      }
      setSurfaceMode('3d');
      setMapDrawerOpen(false);
      setFullMapOpen(false);
      if (guidedZoneId === zone) setGuidedZoneId(null);
      setRpgState((prev) => {
        const prevDisc = prev.discoveredZones || ['entrada_principal', 'patio_central', 'edificio_academico'];
        const nextDisc = prevDisc.includes(zone) ? prevDisc : [...prevDisc, zone];
        return {
          ...prev,
          currentSpotId: meta.linkedStorySpotId,
          currentNexusZoneId: zone,
          discoveredZones: nextDisc,
        };
      });
      showToast(customToast || `Entrou em ${meta.name}!`);
      soundSynth.playClick();
    },
    [cameraMode, guidedZoneId, showToast, undergroundUnlocked],
  );

  const handleEnter3DAtSpot = useCallback(
    (spotId: IslandSpotId) => {
      const zoneId = storySpotToNexusZone(spotId);
      const meta = getNexusZone(zoneId);
      enterExploreZone(zoneId, `Explorando ${meta.shortName} em 3D!`);
    },
    [enterExploreZone],
  );

  const handleRunSpotActivity = useCallback(
    (spotId: IslandSpotId, activityId: string) => {
      const spot = getIslandSpot(spotId);
      const act = spot.activities.find((a) => a.id === activityId);
      if (!act) return;

      if (act.id === 'sleep_night') {
        handleSleepNextDay();
        return;
      }
      if (act.kind === 'shop') {
        setActiveHubTab('inventario');
        return;
      }
      if (act.kind === 'mission') {
        setActiveHubTab('missoes');
        return;
      }
      if (act.kind === 'class') {
        setActiveHubTab('aulas');
        return;
      }
      if (act.energyCost > 0 && rpgState.energy < act.energyCost) {
        showToast('Energia baixa! Descanse nos Dormitórios, Refeitório ou use um item.');
        return;
      }
      if (act.id === 'city_cafe' && rpgState.credits < 20) {
        showToast('Créditos insuficientes (custa 20 Cr).');
        return;
      }

      setRpgState((prev) => {
        const next: StoryRpgSaveState = {
          ...prev,
          energy: Math.max(0, Math.min(prev.maxEnergy, prev.energy - act.energyCost)),
          credits: act.id === 'city_cafe' ? prev.credits - 20 : act.id === 'cave_survey' ? prev.credits + 55 : prev.credits,
          reputation: act.kind === 'explore' ? prev.reputation + 8 : prev.reputation,
          powerMastery: act.kind === 'train' ? Math.min(100, prev.powerMastery + 4) : prev.powerMastery,
          knowledge: { ...prev.knowledge },
        };
        if (act.kind === 'study') next.knowledge.geral = Math.min(100, next.knowledge.geral + 4);
        if (act.kind === 'train') next.knowledge.combate = Math.min(100, next.knowledge.combate + 3);
        if (act.id === 'cave_survey') next.knowledge.cientifico = Math.min(100, next.knowledge.cientifico + 4);
        if (act.id === 'horizon_focus') next.knowledge.estrategico = Math.min(100, next.knowledge.estrategico + 4);

        const { nextState, triggeredEvent } = advanceStoryClock(
          next,
          act.minutes,
          students,
          activeProtagonist.id,
          onAdvanceGameDay,
        );
        if (triggeredEvent) window.setTimeout(() => setActiveVnScene(triggeredEvent), 140);
        return nextState;
      });

      if (act.kind === 'train' || act.kind === 'explore') {
        onRewardPedro(act.id === 'advanced_sim' ? 85 : 50, 28, 'dominioPoder');
      } else if (act.kind === 'study') {
        onRewardPedro(35, 16, 'inteligencia');
      }
      showToast(`${act.label} concluído! (${act.description})`);
      soundSynth.playClick();
    },
    [activeProtagonist.id, handleSleepNextDay, onAdvanceGameDay, onRewardPedro, rpgState.credits, rpgState.energy, showToast, students],
  );

  const handleAttendClass = useCallback(
    (subj: ClassSubjectDef) => {
      if (rpgState.energy < subj.energyCost) {
        showToast('Energia insuficiente para esta aula! Descanse primeiro.');
        return;
      }
      setRpgState((prev) => {
        const next: StoryRpgSaveState = {
          ...prev,
          currentSpotId: subj.spotId,
          energy: Math.max(0, prev.energy - subj.energyCost),
          powerMastery: Math.min(100, prev.powerMastery + subj.masteryReward),
          reputation: prev.reputation + 8,
          classesAttendedTotal: prev.classesAttendedTotal + 1,
          classesAttendedToday: [...prev.classesAttendedToday, subj.id],
          knowledge: {
            ...prev.knowledge,
            [subj.knowledgeCategory]: Math.min(
              100,
              prev.knowledge[subj.knowledgeCategory] + subj.knowledgeReward,
            ),
          },
        };
        const { nextState, triggeredEvent } = advanceStoryClock(
          next,
          subj.durationMinutes,
          students,
          activeProtagonist.id,
          onAdvanceGameDay,
        );
        if (triggeredEvent) window.setTimeout(() => setActiveVnScene(triggeredEvent), 140);
        return nextState;
      });
      onRewardPedro(subj.xpReward, subj.masteryReward * 6, subj.focusStat);
      showToast(`Aula "${subj.name}" concluída! (+${subj.xpReward} XP · +${subj.knowledgeReward} Conhecimento)`);
      soundSynth.playClick();
    },
    [activeProtagonist.id, onAdvanceGameDay, onRewardPedro, rpgState.energy, showToast, students],
  );

  const handleAcceptMission = useCallback(
    (m: StoryMissionDef) => {
      setRpgState((prev) => ({
        ...prev,
        activeMissions: [
          ...prev.activeMissions,
          { missionId: m.id, acceptedDay: prev.day, status: 'ativa' },
        ],
      }));
      showToast(`Missão "${m.title}" aceita!`);
      soundSynth.playClick();
    },
    [showToast],
  );

  const handleExecuteMission = useCallback(
    (m: StoryMissionDef, partnerId?: string) => {
      if (rpgState.energy < m.energyCost) {
        showToast('Energia insuficiente para executar esta missão.');
        return;
      }
      if (m.requiresDuelOpponentId) {
        const spot = getIslandSpot(m.spotId);
        launchCombatPreservingExploration(m.requiresDuelOpponentId, spot.duelArenaId, {
          opponentId: m.requiresDuelOpponentId,
          arenaId: spot.duelArenaId,
          context: 'mission',
          label: m.title,
          missionId: m.id,
        });
        return;
      }
      setRpgState((prev) => {
        const rels = { ...prev.relationships };
        if (partnerId && rels[partnerId]) {
          rels[partnerId] = {
            ...rels[partnerId],
            amizade: Math.min(100, rels[partnerId].amizade + 8),
            confianca: Math.min(100, rels[partnerId].confianca + 7),
          };
        }
        const next: StoryRpgSaveState = {
          ...prev,
          currentSpotId: m.spotId,
          energy: Math.max(0, prev.energy - m.energyCost),
          credits: prev.credits + m.rewardCredits,
          reputation: prev.reputation + m.rewardReputation,
          powerMastery: Math.min(100, prev.powerMastery + m.rewardMastery),
          activeMissions: prev.activeMissions.filter((am) => am.missionId !== m.id),
          completedMissionIds: [...prev.completedMissionIds, m.id],
          relationships: rels,
          knowledge: {
            ...prev.knowledge,
            [m.knowledgeCategory]: Math.min(
              100,
              prev.knowledge[m.knowledgeCategory] + m.knowledgeGain,
            ),
          },
          eventHistory: [
            {
              id: `miss_${Date.now()}`,
              eventId: m.id,
              day: prev.day,
              timeStr: formatTimeHHMM(prev.minuteOfDay),
              title: `Missão Concluída: ${m.title}`,
              outcome: `+${m.rewardXp} XP · +${m.rewardCredits} Cr · +${m.rewardReputation} Reputação`,
            },
            ...prev.eventHistory,
          ].slice(0, 40),
        };
        const { nextState, triggeredEvent } = advanceStoryClock(
          next,
          m.durationMinutes,
          students,
          activeProtagonist.id,
          onAdvanceGameDay,
        );
        if (triggeredEvent) window.setTimeout(() => setActiveVnScene(triggeredEvent), 140);
        return nextState;
      });
      onRewardPedro(m.rewardXp, m.rewardMastery * 5, 'inteligenciaCombate');
      showToast(`Missão "${m.title}" concluída! (+${m.rewardCredits} Cr · +${m.rewardXp} XP)`);
      soundSynth.playClick();
    },
    [activeProtagonist.id, launchCombatPreservingExploration, onAdvanceGameDay, onRewardPedro, rpgState.energy, showToast, students],
  );

  const handleStartRomanceChapter = useCallback(
    (heroineId: string, chapter: number) => {
      const rel = rpgState.relationships[heroineId];
      if (!rel) return;
      const scene = buildRomanceChapterScene(heroineId, chapter, rel);
      if (scene) {
        setActiveVnScene(scene);
        soundSynth.playClick();
      }
    },
    [rpgState.relationships],
  );

  const handleStartRomanticDate = useCallback(
    (heroineId: string) => {
      const rel = rpgState.relationships[heroineId];
      const scene = buildRomanticDateScene(heroineId, rel?.datesCompleted || 0);
      if (scene) {
        setRpgState((prev) => ({
          ...prev,
          relationships: prev.relationships[heroineId]
            ? {
                ...prev.relationships,
                [heroineId]: {
                  ...prev.relationships[heroineId],
                  datesCompleted: prev.relationships[heroineId].datesCompleted + 1,
                },
              }
            : prev.relationships,
        }));
        setActiveVnScene(scene);
        soundSynth.playClick();
      }
    },
    [rpgState.relationships],
  );

  const handleGiveGift = useCallback(
    (targetId: string, gift: GiftItemDef) => {
      const qty = rpgState.inventory[gift.id] || 0;
      const target = students.find((s) => s.id === targetId);
      if (qty <= 0 || !target) return;
      setRpgState((prev) => ({
        ...prev,
        inventory: { ...prev.inventory, [gift.id]: Math.max(0, (prev.inventory[gift.id] || 1) - 1) },
        relationships: prev.relationships[targetId]
          ? {
              ...prev.relationships,
              [targetId]: {
                ...prev.relationships[targetId],
                giftsGiven: prev.relationships[targetId].giftsGiven + 1,
              },
            }
          : prev.relationships,
      }));
      const scene = buildGiftReactionScene(target, gift, rpgState.currentSpotId);
      setActiveVnScene(scene);
      soundSynth.playClick();
    },
    [rpgState.currentSpotId, rpgState.inventory, students],
  );

  const handleBuyGift = useCallback(
    (gift: GiftItemDef) => {
      if (rpgState.credits < gift.price) return;
      setRpgState((prev) => ({
        ...prev,
        credits: prev.credits - gift.price,
        inventory: { ...prev.inventory, [gift.id]: (prev.inventory[gift.id] || 0) + 1 },
      }));
      showToast(`Comprou "${gift.name}"!`);
      soundSynth.playClick();
    },
    [rpgState.credits, showToast],
  );

  const handleConsumeItem = useCallback(
    (gift: GiftItemDef) => {
      if (!gift.energyRestore || (rpgState.inventory[gift.id] || 0) <= 0) return;
      setRpgState((prev) => ({
        ...prev,
        energy: Math.min(prev.maxEnergy, prev.energy + (gift.energyRestore || 0)),
        inventory: { ...prev.inventory, [gift.id]: Math.max(0, (prev.inventory[gift.id] || 1) - 1) },
      }));
      showToast(`Usou "${gift.name}" (+${gift.energyRestore} Energia)!`);
      soundSynth.playClick();
    },
    [rpgState.inventory, showToast],
  );

  const handleUnlockTechnique = useCallback(
    (techId: string) => {
      setRpgState((prev) =>
        prev.unlockedTechniqueIds.includes(techId)
          ? prev
          : {
              ...prev,
              unlockedTechniqueIds: [...prev.unlockedTechniqueIds, techId],
              reputation: prev.reputation + 20,
            },
      );
      showToast('Nova técnica acadêmica dominada!');
      soundSynth.playClick();
    },
    [showToast],
  );

  const handleLaunchTournamentNow = useCallback(() => {
    const edition = Math.max(
      calInfo.tournamentEdition,
      rpgState.championArchive.length + 1,
    );
    const t = createPeriodicTournament(
      edition,
      rpgState.day,
      students,
      activeProtagonist.id,
      rpgState,
      true,
    );
    setRpgState((prev) => ({ ...prev, activeTournament: t }));
    showToast(`${t.name} iniciado! Sua inscrição foi confirmada.`);
    soundSynth.playClick();
  }, [activeProtagonist.id, calInfo.tournamentEdition, rpgState, showToast, students]);

  const handleRegisterTournament = useCallback(() => {
    if (!rpgState.activeTournament) return;
    const t = createPeriodicTournament(
      rpgState.activeTournament.edition,
      rpgState.activeTournament.scheduledDay,
      students,
      activeProtagonist.id,
      rpgState,
      true,
    );
    setRpgState((prev) => ({ ...prev, activeTournament: t }));
    showToast(`Inscrição confirmada em ${t.name}!`);
    soundSynth.playClick();
  }, [activeProtagonist.id, rpgState, showToast, students]);

  const handleSimulateStoryTournamentMatch = useCallback(
    (match: StoryTournamentMatch) => {
      if (!rpgState.activeTournament || !match.p1Id || !match.p2Id) return;
      const s1 = students.find((s) => s.id === match.p1Id);
      const s2 = students.find((s) => s.id === match.p2Id);
      if (!s1 || !s2) return;
      const res = resolveDeterministicNpcMatch(s1, s2, rpgState, match.id);
      const updatedT = recordStoryTournamentResult(
        rpgState.activeTournament,
        match.id,
        res.winnerId,
        res.reason,
      );
      setRpgState((prev) => {
        const next: StoryRpgSaveState = { ...prev, activeTournament: updatedT };
        if (updatedT.status === 'encerrado' && updatedT.championId) {
          const champ = students.find((s) => s.id === updatedT.championId);
          const runner = students.find((s) => s.id === updatedT.runnerUpId);
          next.championArchive = [
            {
              edition: updatedT.edition,
              name: updatedT.name,
              day: prev.day,
              championId: updatedT.championId,
              championName: champ?.name || updatedT.championId,
              runnerUpName: runner?.name || '—',
              playerPlacement:
                updatedT.championId === activeProtagonist.id
                  ? 'Campeão'
                  : updatedT.runnerUpId === activeProtagonist.id
                  ? 'Vice-Campeão'
                  : 'Participante',
            },
            ...prev.championArchive,
          ];
          const awardScene = buildTournamentAwardScene(updatedT, students, activeProtagonist.id);
          window.setTimeout(() => setActiveVnScene(awardScene), 160);
        }
        return next;
      });
      const winner = students.find((s) => s.id === res.winnerId);
      showToast(`${winner?.name || 'Vencedor'} avançou (${res.reason})!`);
      soundSynth.playClick();
    },
    [activeProtagonist.id, rpgState, showToast, students],
  );

  const handleFightStoryTournamentMatch3D = useCallback(
    (match: StoryTournamentMatch) => {
      if (!match.p1Id || !match.p2Id || !rpgState.activeTournament) return;
      const opponentId = match.p1Id === activeProtagonist.id ? match.p2Id : match.p1Id;
      launchCombatPreservingExploration(opponentId, 'grand_tournament', {
        opponentId,
        arenaId: 'grand_tournament',
        context: 'tournament',
        label: `${rpgState.activeTournament.name} · Fase ${match.round + 1}`,
        tournamentMatchId: match.id,
      });
    },
    [activeProtagonist.id, launchCombatPreservingExploration, rpgState.activeTournament],
  );

  const handleResetStorySave = useCallback(() => {
    const fresh = createInitialStoryState(students, activeProtagonist.id, 1);
    setRpgState(fresh);
    saveStoryRpgState(fresh);
    showToast('Modo História reiniciado para o Dia 1.');
    soundSynth.playClick();
  }, [activeProtagonist.id, showToast, students]);

  // 3D Direct Location Entry & Interaction handlers (All 20 Nexus Zones!)
  const handleDirectEnterZone = useCallback(
    (zoneId: NexusZoneId) => {
      const meta = getNexusZone(zoneId);
      setSelectedZoneId(zoneId);
      enterExploreZone(zoneId, `Explorando ${meta.shortName} com ${protagonistShortName}!`);
    },
    [enterExploreZone, protagonistShortName],
  );

  const handleDirectEnterRef = useRef(handleDirectEnterZone);
  handleDirectEnterRef.current = handleDirectEnterZone;

  const openIslandMap3D = useCallback(() => {
    setSurfaceMode('3d');
    setViewMode('island_map');
    setCameraMode('vista_aerea');
    engineRef.current?.setCameraMode('vista_aerea');
    setMapDrawerOpen(false);
    setFullMapOpen(false);
    setStickVisual(null);
    dragStickRef.current = null;
    engineRef.current?.setTouchMoveVector(0, 0, false);
    soundSynth.playClick();
  }, []);

  const handleChangeCameraMode = useCallback(
    (mode: WorldCameraMode) => {
      setCameraMode(mode);
      setRpgState((prev) => (prev.cameraMode === mode ? prev : { ...prev, cameraMode: mode }));
      if (mode === 'vista_aerea') {
        setViewMode('island_map');
      } else if (viewMode === 'island_map') {
        setViewMode('explore');
      }
      engineRef.current?.setCameraMode(mode);
      showToast(`Câmera: ${WORLD_CAMERA_META[mode].label}`);
      soundSynth.playClick();
    },
    [showToast, viewMode],
  );

  const handleApplyGraphicsSettings = useCallback((next: NexusGraphicsSettings) => {
    setGraphicsSettings(next);
    setGraphicsPreset(next.preset);
    setMaxFps(next.maxFps);
    engineRef.current?.setGraphicsSettings(next);
    setRpgState((prev) =>
      prev.graphicsPreset === next.preset && prev.maxFps === next.maxFps
        ? prev
        : { ...prev, graphicsPreset: next.preset, maxFps: next.maxFps },
    );
  }, []);

  const handleObjectConsequence = useCallback(
    (obj: WorldInteractableObject) => {
      const c = obj.consequences;
      if (c.type === 'sleep_restore') {
        handleSleepNextDay();
        return;
      }
      if (c.type === 'door_travel' && c.targetZoneId) {
        enterExploreZone(c.targetZoneId);
        return;
      }
      if (c.energyDelta || c.creditsDelta || c.type === 'study_xp' || c.type === 'research_computer' || c.type === 'sport_train') {
        setRpgState((prev) => {
          const next: StoryRpgSaveState = {
            ...prev,
            energy: Math.max(0, Math.min(prev.maxEnergy, prev.energy + (c.energyDelta || 0))),
            credits: Math.max(0, prev.credits + (c.creditsDelta || 0)),
            powerMastery:
              c.type === 'sport_train' ? Math.min(100, prev.powerMastery + 3) : prev.powerMastery,
            knowledge: { ...prev.knowledge },
          };
          if (c.type === 'study_xp') {
            next.knowledge.geral = Math.min(100, next.knowledge.geral + 3);
          } else if (c.type === 'research_computer') {
            next.knowledge.cientifico = Math.min(100, next.knowledge.cientifico + 4);
          } else if (c.type === 'sport_train') {
            next.knowledge.combate = Math.min(100, next.knowledge.combate + 3);
          }
          return next;
        });
      }
      if (c.xpGain && c.xpGain > 0) {
        onRewardPedro(c.xpGain, Math.round(c.xpGain * 0.5), c.focusStat || 'inteligencia');
      }
      if (
        c.type === 'study_xp' ||
        c.type === 'research_computer' ||
        c.type === 'sport_train'
      ) {
        pushTimeForward(20);
      } else if (c.type === 'bench_rest' || c.type === 'fridge_snack' || c.type === 'vending_buy') {
        pushTimeForward(10);
      }
      showToast(c.message);
    },
    [enterExploreZone, handleSleepNextDay, onRewardPedro, pushTimeForward, showToast],
  );

  const handleObjectConsequenceRef = useRef(handleObjectConsequence);
  handleObjectConsequenceRef.current = handleObjectConsequence;

  const executeInteraction = useCallback(
    (interaction: NearbyInteraction | null) => {
      if (!interaction) return;
      soundSynth.playClick();
      if (interaction.kind === 'object' && interaction.interactable) {
        const cond = interaction.interactable.conditions;
        if (cond?.minEnergy && rpgState.energy < cond.minEnergy) {
          showToast(`Energia baixa (${cond.minEnergy}% necessária). Descanse ou faça um lanche!`);
          return;
        }
        if (cond?.minCredits && rpgState.credits < cond.minCredits) {
          showToast(`Créditos insuficientes (${cond.minCredits} Cr necessários).`);
          return;
        }
        engineRef.current?.triggerObjectInteraction(interaction.interactable);
        return;
      }
      engineRef.current?.triggerInteractAnimation();
      if (interaction.kind === 'npc' && interaction.studentId) {
        startConversationWithNpc(interaction.studentId);
        return;
      }
      const hs = interaction.hotspot;
      const act = interaction.hotspotAction;
      const activeMeta = getNexusZone(activeZoneId);

      if (act === 'travel_zone' && hs?.targetZoneId) {
        enterExploreZone(hs.targetZoneId);
      } else if (act === 'attend_class') {
        setSurfaceMode('hub');
        setActiveHubTab('aulas');
      } else if (act === 'open_map') {
        setFullMapOpen(true);
      } else if (act === 'sleep_next_day') {
        handleSleepNextDay();
      } else if (act === 'study_desk') {
        const stat = hs?.focusStat || 'inteligencia';
        onRewardPedro(40, 24, stat);
        setRpgState((prev) => ({
          ...prev,
          knowledge: { ...prev.knowledge, geral: Math.min(100, prev.knowledge.geral + 4) },
        }));
        pushTimeForward(25);
        showToast(`${protagonistShortName} estudou com foco! (+40 XP · +Conhecimento)`);
      } else if (act === 'open_library_books') {
        setLibraryModalCategory(hs?.bookCategory || 'historia_mundo');
      } else if (act === 'eat_meal') {
        const gain = hs?.energyDelta || 40;
        setRpgState((prev) => ({
          ...prev,
          energy: Math.min(prev.maxEnergy, prev.energy + gain),
        }));
        pushTimeForward(20);
        showToast(`Refeição concluída! (+${gain} Energia)`);
      } else if (act === 'train_stat') {
        if (rpgState.energy < 12) {
          showToast('Energia baixa! Descanse no Dormitório, Refeitório ou Enfermaria.');
          return;
        }
        const stat = hs?.focusStat || 'forcaFisica';
        setRpgState((prev) => ({
          ...prev,
          energy: Math.max(0, prev.energy - 12),
          powerMastery: Math.min(100, prev.powerMastery + 4),
          knowledge: { ...prev.knowledge, combate: Math.min(100, prev.knowledge.combate + 3) },
        }));
        onRewardPedro(55, 32, stat);
        pushTimeForward(30);
        showToast(`Treino intenso concluído! (+55 XP · +Atributo ${stat.toUpperCase()})`);
      } else if (act === 'medical_heal') {
        setRpgState((prev) => ({ ...prev, energy: prev.maxEnergy }));
        pushTimeForward(15);
        showToast('Enfermaria Nexus: 100% da Energia e Vitalidade restauradas!');
      } else if (act === 'power_eval') {
        setRpgState((prev) => ({
          ...prev,
          powerMastery: Math.min(100, prev.powerMastery + 6),
          knowledge: { ...prev.knowledge, cientifico: Math.min(100, prev.knowledge.cientifico + 6) },
        }));
        onRewardPedro(50, 40, 'dominioPoder');
        pushTimeForward(25);
        showToast(`Avaliação no Laboratório: Domínio de ${protagonistPower.name} aprimorado! (+50 XP)`);
      } else if (act === 'watch_colosseum') {
        setRpgState((prev) => ({
          ...prev,
          knowledge: { ...prev.knowledge, estrategico: Math.min(100, prev.knowledge.estrategico + 5) },
        }));
        onRewardPedro(40, 20, 'inteligenciaCombate');
        pushTimeForward(20);
        showToast('Você assistiu à luta ao vivo no Coliseu! (+40 XP · +Tática)');
      } else if (act === 'meditate_garden') {
        const gain = hs?.energyDelta || 30;
        setRpgState((prev) => ({
          ...prev,
          energy: Math.min(prev.maxEnergy, prev.energy + gain),
          powerMastery: Math.min(100, prev.powerMastery + 3),
        }));
        onRewardPedro(35, 25, 'dominioPoder');
        pushTimeForward(20);
        showToast(`Meditação serena concluída! (+${gain} Energia · +Domínio)`);
      } else if (act === 'rooftop_event') {
        const hereNpc =
          (placementsByZone[activeZoneId] || [])[0]?.student ||
          students.find((s) => s.id === 'alice_moura' || s.id === 'helena_vasconcelos') ||
          students.find((s) => s.id !== activeProtagonist.id);
        if (hereNpc) {
          startConversationWithNpc(hereNpc.id);
        } else {
          showToast('Brisa tranquila no Terraço Panorâmico (+30 XP Estratégia).');
          onRewardPedro(30, 15, 'inteligenciaCombate');
        }
      } else if (act === 'city_shop') {
        setSurfaceMode('hub');
        setActiveHubTab('inventario');
      } else if (act === 'director_mission') {
        setSurfaceMode('hub');
        setActiveHubTab('missoes');
      } else if (act === 'inspect_secret') {
        setRpgState((prev) => ({
          ...prev,
          credits: prev.credits + 100,
          reputation: prev.reputation + 25,
          knowledge: { ...prev.knowledge, cientifico: Math.min(100, prev.knowledge.cientifico + 10) },
        }));
        onRewardPedro(90, 50, 'inteligencia');
        showToast('Arquivos Confidenciais Ômega analisados! (+90 XP · +100 Cr · +25 Reputação)');
      } else if (act === 'kaiju_interact') {
        setKaijuMenuOpen(true);
      } else if (act === 'locked_door') {
        showToast(`${hs?.label || 'Quarto trancado'} — pertence a outros alunos.`);
      } else if (act === 'start_arena_duel') {
        const opp =
          (placementsByZone[activeZoneId] || [])[0]?.student ||
          students.find((s) => s.id !== activeProtagonist.id) ||
          students[1];
        launchCombatPreservingExploration(opp.id, activeMeta.duelArenaId, {
          opponentId: opp.id,
          arenaId: activeMeta.duelArenaId,
          context: 'spar',
          label: `Combate em ${activeMeta.shortName} contra ${opp.name}`,
        });
      }
    },
    [
      activeProtagonist.id,
      activeZoneId,
      enterExploreZone,
      handleSleepNextDay,
      launchCombatPreservingExploration,
      onRewardPedro,
      placementsByZone,
      protagonistPower.name,
      protagonistShortName,
      pushTimeForward,
      rpgState.credits,
      rpgState.energy,
      showToast,
      startConversationWithNpc,
      students,
    ],
  );

  const executeInteractionRef = useRef(executeInteraction);
  executeInteractionRef.current = executeInteraction;

  // Mount Three.js Campus & 20-Zone Explorer Engine
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new CampusExplorerEngine(
      canvasMountRef.current,
      activeProtagonist,
      (snap) => {
        setSnapshot(snap);
        setCameraMode((prev) => (prev === snap.cameraMode ? prev : snap.cameraMode));
      },
      () => executeInteractionRef.current(nearestRef.current),
      (zoneId) => handleDirectEnterRef.current(zoneId),
    );
    engine.setLandscapeForced(isLandscapeForced);
    engine.setWeather(weather);
    engine.setGraphicsSettings(graphicsSettings);
    engine.setAmbientAudioEnabled(ambientEnabled);
    engine.setObjectConsequenceHandler((obj) => handleObjectConsequenceRef.current(obj));
    engine.setAutoGraphicsPresetHandler((next) => {
      setGraphicsSettings(next);
      setGraphicsPreset(next.preset);
      setMaxFps(next.maxFps);
      showToast(`Auto-ajuste ativo: Gráficos ${GRAPHICS_PRESET_CONFIG[next.preset].label}`);
    });
    if (rpgState.savedExplorationPos) {
      engine.queueRestorePosition({
        zoneId: rpgState.savedExplorationPos.zoneId as NexusZoneId,
        x: rpgState.savedExplorationPos.x,
        y: rpgState.savedExplorationPos.y,
        z: rpgState.savedExplorationPos.z,
        yaw: rpgState.savedExplorationPos.yaw,
      });
    }
    engine.setViewAndZone(viewMode, activeZoneId);
    if (cameraMode !== 'vista_aerea' && viewMode === 'explore') {
      engine.setCameraMode(cameraMode);
    }
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProtagonist.id, activeProtagonist.powerId, activeProtagonist.visual]);

  useEffect(() => {
    engineRef.current?.setLandscapeForced(isLandscapeForced);
  }, [isLandscapeForced]);

  useEffect(() => {
    engineRef.current?.setViewAndZone(viewMode, activeZoneId);
    if (activeZoneId !== 'dormitorio_alfa' || viewMode !== 'explore') {
      setKaijuMenuOpen(false);
    }
  }, [viewMode, activeZoneId]);

  useEffect(() => {
    engineRef.current?.setWeather(weather);
    setRpgState((prev) => (prev.weather === weather ? prev : { ...prev, weather }));
  }, [weather]);

  useEffect(() => {
    engineRef.current?.setAmbientAudioEnabled(ambientEnabled);
  }, [ambientEnabled]);

  useEffect(() => {
    engineRef.current?.updateWorldClock(
      totalMinutes,
      currentSlot.title,
      currentSlot.professor,
      currentSlot.isClass,
      placements,
    );
  }, [totalMinutes, currentSlot, placements]);

  useEffect(() => {
    const frozen = Boolean(
      activeVnScene ||
        surfaceMode === 'hub' ||
        fullMapOpen ||
        libraryModalCategory ||
        graphicsModalOpen,
    );
    engineRef.current?.setDialogueFreeze(frozen);
    if (frozen) {
      dragStickRef.current = null;
      setStickVisual(null);
    }
  }, [activeVnScene, surfaceMode, fullMapOpen, libraryModalCategory, graphicsModalOpen]);

  const getLocalPointerPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = modalRootRef.current;
      if (!el) return { x: clientX, y: clientY };
      const rect = el.getBoundingClientRect();
      if (isLandscapeForced) {
        return { x: clientY - rect.top, y: rect.right - clientX };
      }
      return { x: clientX - rect.left, y: clientY - rect.top };
    },
    [isLandscapeForced],
  );

  const handleDragPadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeVnScene || surfaceMode === 'hub') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const local = getLocalPointerPos(e.clientX, e.clientY);
    dragStickRef.current = { pointerId: e.pointerId, originX: local.x, originY: local.y };
    setStickVisual({ originX: local.x, originY: local.y, dx: 0, dy: 0, sprinting: false });
  };

  const handleDragPadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStickRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const local = getLocalPointerPos(e.clientX, e.clientY);
    const rawDx = local.x - st.originX;
    const rawDy = local.y - st.originY;
    const maxR = 46;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(maxR, dist);
    const normX = dist > 2 ? (rawDx / dist) * (clampedDist / maxR) : 0;
    const normY = dist > 2 ? (rawDy / dist) * (clampedDist / maxR) : 0;
    const sprinting = sprintLocked || clampedDist / maxR > 0.78;
    engineRef.current?.setTouchMoveVector(normX, normY, sprinting);
    setStickVisual({ originX: st.originX, originY: st.originY, dx: normX * maxR, dy: normY * maxR, sprinting });
  };

  const handleDragPadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStickRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStickRef.current = null;
    setStickVisual(null);
    engineRef.current?.setTouchMoveVector(0, 0, false);
  };

  const PeriodIcon =
    dayPeriod === 'manha' ? Sunrise : dayPeriod === 'tarde' ? Sun : dayPeriod === 'entardecer' ? Sunset : Moon;

  const setTouchDir = (dx: number, dz: number) => {
    engineRef.current?.setTouchMoveVector(dx, dz, sprintLocked && (dx !== 0 || dz !== 0));
  };

  const selectedZoneMeta = useMemo(() => getNexusZone(selectedZoneId), [selectedZoneId]);
  const activeZoneMeta = useMemo(() => getNexusZone(activeZoneId), [activeZoneId]);
  const selectedZoneStudents = placementsByZone[selectedZoneId] || [];

  return (
    <div
      ref={modalRootRef}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#070a12] text-slate-100 select-none"
    >
      {/* FULL-SCREEN ISOLATED 3D WEBGL CAMPUS CANVAS */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-white/15 bg-[#0b101d]/94 px-4 py-2 text-xs font-medium text-slate-100 shadow-2xl whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* =====================================================================
          MODERN ANIME-ACADEMY STORY HUB OVERLAY (surfaceMode === 'hub')
      ===================================================================== */}
      {surfaceMode === 'hub' && !activeVnScene && (
        <div className="relative z-20 flex min-h-0 flex-1 flex-col bg-[#080c15]/92">
          {/* Clean 3-Zone Editorial Hub Header */}
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#0b101c]/95 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/20 bg-[#141c2e]">
                <img
                  src={resolveVnPortrait(activeProtagonist, 'confiante').imageUrl}
                  alt={activeProtagonist.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-semibold text-white truncate">
                    Academia Nexus
                  </span>
                  <span className="hidden text-xs text-slate-400 sm:inline whitespace-nowrap">
                    · {protagonistShortName} · Rank {rpgState.academicRank} · Nv.{activeProtagonist.level}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 whitespace-nowrap">
                  <PeriodIcon className="h-3 w-3 text-[#e5b85c]" />
                  <span className="font-mono-num text-slate-200">
                    Dia {calInfo.day} ({calInfo.weekdayShort}) · {clockStr}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-emerald-300">EN {rpgState.energy}%</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#e5b85c]">{rpgState.credits} Cr</span>
                </div>
              </div>
            </div>

            {/* Center: Clean Mode Actions */}
            <div className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 p-1 md:flex">
              <button
                type="button"
                onClick={() => enterExploreZone(activeZoneId)}
                className="flex items-center gap-1.5 rounded-lg bg-[#e5b85c] px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#f0c770] whitespace-nowrap"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Explorar 3D
              </button>
              <button
                type="button"
                onClick={openIslandMap3D}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
              >
                <MapIcon className="h-3.5 w-3.5" />
                Ilha 3D
              </button>
              <button
                type="button"
                onClick={() => {
                  setFullMapOpen(true);
                  soundSynth.playClick();
                }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5 text-[#e5b85c]" />
                Atlas (20)
              </button>
            </div>

            {/* Right: Protagonist quick switch + Time + Exit */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => enterExploreZone(activeZoneId)}
                className="flex items-center gap-1 rounded-xl bg-[#e5b85c] px-2.5 py-1.5 text-xs font-semibold text-slate-950 md:hidden whitespace-nowrap"
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => {
                  pushTimeForward(60);
                  soundSynth.playClick();
                }}
                title="Avançar 1 hora"
                className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
              >
                <FastForward className="h-3 w-3 text-[#e5b85c]" />
                +1h
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>
          </header>

          {/* Clean Horizontal Tab Bar */}
          <nav className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/8 bg-[#0b101c]/80 px-4 py-2 sm:px-6">
            {STORY_HUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeHubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveHubTab(tab.id);
                    soundSynth.playClick();
                  }}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Main Scrollable Hub Content */}
          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="mx-auto max-w-5xl">
              <StoryModePanels
                activeTab={activeHubTab}
                state={rpgState}
                students={students}
                protagonist={activeProtagonist}
                onTravelToSpot={handleTravelToSpot}
                onEnter3DAtSpot={handleEnter3DAtSpot}
                onRunSpotActivity={handleRunSpotActivity}
                onAttendClass={handleAttendClass}
                onStartNpcConversation={startConversationWithNpc}
                onStartRomanceChapter={handleStartRomanceChapter}
                onStartRomanticDate={handleStartRomanticDate}
                onGiveGift={handleGiveGift}
                onBuyGift={handleBuyGift}
                onConsumeItem={handleConsumeItem}
                onAcceptMission={handleAcceptMission}
                onExecuteMission={handleExecuteMission}
                onStartStoryDuel={(req) => launchCombatPreservingExploration(req.opponentId, req.arenaId, req)}
                onUnlockTechnique={handleUnlockTechnique}
                onRegisterTournament={handleRegisterTournament}
                onLaunchTournamentNow={handleLaunchTournamentNow}
                onSimulateTournamentMatch={handleSimulateStoryTournamentMatch}
                onFightTournamentMatch3D={handleFightStoryTournamentMatch3D}
                onSleepNextDay={handleSleepNextDay}
                onResetStorySave={handleResetStorySave}
                onOpenNexusFusionCinematic={onOpenNexusFusionCinematic}
                onPlayPrimordialEvent={(ev: PrimordialStoryEvent) => {
                  const vnLines = ev.lines.map((line, idx) => ({
                    speakerId: line.speakerId,
                    speakerName: line.speakerName,
                    expression: line.expression,
                    text: line.text,
                    choices:
                      idx === ev.lines.length - 1
                        ? [
                            {
                              id: 'fight_boss',
                              label: `Enfrentar ${ev.demonId === 'nexus' ? 'Nexus (Chefe Absoluto)' : ev.lines[ev.lines.length - 1].speakerName} em 3D`,
                              hint: `Arena: ${ev.locationLabel}`,
                              effect: {
                                startDuel: {
                                  opponentId: ev.demonId,
                                  arenaId: ev.arenaId,
                                  context: 'mission' as const,
                                  label: ev.title,
                                },
                                logOutcome: `Confronto iniciado contra ${ev.title}.`,
                              },
                            },
                            {
                              id: 'retreat_study',
                              label: 'Recuar e registrar dados na Biblioteca',
                              hint: '+45 XP tático',
                              effect: {
                                xpGain: 45,
                                knowledgeCategory: 'outrosPoderes' as const,
                                knowledgeGain: 4,
                                logOutcome: `Dados registrados sobre ${ev.title}.`,
                              },
                            },
                          ]
                        : undefined,
                  }));
                  const scene: VnScene = {
                    id: `vn_${ev.id}_${Date.now()}`,
                    title: ev.title,
                    spotId: rpgState.currentSpotId,
                    primaryCharacterId: ev.demonId,
                    lines: vnLines,
                  };
                  setActiveVnScene(scene);
                }}
              />
            </div>
          </main>
        </div>
      )}

      {/* =====================================================================
          FULL-VIEWPORT 3D EXPLORATION & AERIAL ISLAND HUD (surfaceMode === '3d')
          100% Unobstructed Center · Floating Minimalist Corner Cards
      ===================================================================== */}
      {surfaceMode === '3d' && !activeVnScene && (
        <>
          {/* LEFT-HALF TOUCH-DRAG VIRTUAL ANALOG ZONE (Seamless, zero box clutter) */}
          {viewMode === 'explore' && controlMode === 'drag' && (
            <div
              onPointerDown={handleDragPadDown}
              onPointerMove={handleDragPadMove}
              onPointerUp={handleDragPadUp}
              onPointerCancel={handleDragPadUp}
              className="absolute top-20 bottom-14 left-0 z-10 w-[44%] touch-none"
              aria-label="Analógico virtual de movimento"
            >
              {!stickVisual && (
                <div className="pointer-events-none absolute bottom-5 left-5 flex h-16 w-16 items-center justify-center rounded-full border border-white/18 bg-[#0a0f1c]/42 shadow-lg">
                  <div className="h-7 w-7 rounded-full border border-white/30 bg-white/15" />
                </div>
              )}
            </div>
          )}

          {stickVisual && viewMode === 'explore' && (
            <div
              style={{
                left: `${stickVisual.originX}px`,
                top: `${stickVisual.originY}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute z-20 flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-[#0a0f1c]/45"
            >
              <div
                style={{ transform: `translate(${stickVisual.dx}px, ${stickVisual.dy}px)` }}
                className={`h-10 w-10 rounded-full border shadow-lg ${
                  stickVisual.sprinting
                    ? 'border-[#f5d38c] bg-[#e5b85c]/90'
                    : 'border-white/70 bg-white/80'
                }`}
              />
            </div>
          )}

          {/* FLOATING TOP-LEFT: LOCATION, CLOCK & PROTAGONIST STATUS */}
          <div className="pointer-events-none absolute top-3 left-3 z-30 flex items-start gap-2.5 sm:top-4 sm:left-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/12 bg-[#0a0f1c]/84 py-2 pr-4 pl-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
              <button
                type="button"
                onClick={() => {
                  setSurfaceMode('hub');
                  setActiveHubTab('perfil');
                  soundSynth.playClick();
                }}
                title="Abrir perfil e status do protagonista"
                className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/20 bg-[#141c2e] transition-transform hover:scale-105"
              >
                <img
                  src={resolveVnPortrait(activeProtagonist, 'confiante').imageUrl}
                  alt={activeProtagonist.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-semibold text-white truncate">
                    {viewMode === 'island_map' ? 'Vista Aérea · Ilha Nexus' : activeZoneMeta.shortName}
                  </span>
                  <span className="font-mono-num text-[11px] font-medium text-[#e5b85c] whitespace-nowrap">
                    {clockStr}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 whitespace-nowrap">
                  <PeriodIcon className="h-3 w-3 text-[#e5b85c]" />
                  <span>
                    Dia {calInfo.day} {calInfo.weekdayShort}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{protagonistShortName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-slate-300">Rank {rpgState.academicRank}</span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="hidden font-mono-num text-[#e5b85c] sm:inline">{rpgState.credits} Cr</span>
                </div>
                {/* Ultra-clean thin energy bar */}
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.min(100, rpgState.energy))}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] text-emerald-300">{rpgState.energy}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* FLOATING TOP-RIGHT: SLEEK ACTION STRIP + CIRCULAR RADAR MINIMAP */}
          <div className="pointer-events-none absolute top-3 right-3 z-30 flex flex-col items-end gap-2.5 sm:top-4 sm:right-4">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSurfaceMode('hub');
                  soundSynth.playClick();
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-white/14 bg-[#0a0f1c]/86 px-3 text-xs font-medium text-slate-100 shadow-lg transition-colors hover:border-[#e5b85c]/60 hover:text-white whitespace-nowrap"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[#e5b85c]" />
                <span>Menu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'island_map') enterExploreZone(activeZoneId);
                  else openIslandMap3D();
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-white/14 bg-[#0a0f1c]/86 px-3 text-xs font-medium text-slate-200 shadow-lg transition-colors hover:border-white/30 hover:text-white whitespace-nowrap"
              >
                {viewMode === 'island_map' ? (
                  <>
                    <GraduationCap className="h-3.5 w-3.5 text-[#e5b85c]" />
                    <span>Explorar</span>
                  </>
                ) : (
                  <>
                    <MapIcon className="h-3.5 w-3.5 text-[#e5b85c]" />
                    <span className="hidden sm:inline">Ilha 3D</span>
                  </>
                )}
              </button>

              {viewMode === 'explore' && (
                <button
                  type="button"
                  onClick={() => {
                    const next = engineRef.current?.cycleExploreCameraMode();
                    if (next) {
                      setCameraMode(next);
                      setRpgState((prev) => ({ ...prev, cameraMode: next }));
                      showToast(`Câmera: ${WORLD_CAMERA_META[next].label}`);
                      soundSynth.playClick();
                    }
                  }}
                  title="Alternar perspectiva de câmera (Atalho C)"
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-white/14 bg-[#0a0f1c]/86 px-2.5 text-xs font-medium text-slate-200 shadow-lg transition-colors hover:border-[#e5b85c]/60 hover:text-white whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5 text-[#e5b85c]" />
                  <span className="hidden md:inline">{WORLD_CAMERA_META[cameraMode].shortLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setClockRunning((r) => !r)}
                title={clockRunning ? 'Pausar relógio' : 'Retomar relógio'}
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/14 bg-[#0a0f1c]/86 text-slate-200 shadow-lg transition-colors hover:border-white/30 hover:text-white sm:flex"
              >
                {clockRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  pushTimeForward(60);
                  soundSynth.playClick();
                }}
                title="Avançar 1 hora"
                className="hidden h-9 items-center gap-1 rounded-xl border border-white/14 bg-[#0a0f1c]/86 px-2.5 text-xs font-medium text-slate-200 shadow-lg transition-colors hover:border-white/30 hover:text-white sm:flex whitespace-nowrap"
              >
                <FastForward className="h-3 w-3 text-[#e5b85c]" />
                +1h
              </button>

              <CampusSettingsPopover
                open={settingsOpen}
                weather={weather}
                graphicsPreset={graphicsPreset}
                maxFps={maxFps}
                cameraMode={cameraMode}
                ambientEnabled={ambientEnabled}
                protagonistId={activeProtagonist.id}
                customHeroOption={customHero ? { id: customHero.id, name: customHero.name } : null}
                onChangeProtagonist={(id) => {
                  onChangeStoryProtagonist(id);
                  const chosen = id === 'vx' ? 'VX' : id === 'pedro_azevedo' ? 'Pedro L' : customHero?.name || 'Herói';
                  showToast(`Protagonista alterado para ${chosen}`);
                }}
                onChangeCameraMode={handleChangeCameraMode}
                onOpenAdvancedGraphics={() => setGraphicsModalOpen(true)}
                onResetCamera={() => engineRef.current?.resetCameraBehindPlayer()}
                onToggleOpen={() => setSettingsOpen((v) => !v)}
                onChangeWeather={(w) => {
                  setWeather(w);
                  showToast(`Clima: ${w}`);
                }}
                onChangeGraphics={(p) => {
                  const next = getPresetSettings(p);
                  next.autoAdjust = graphicsSettings.autoAdjust;
                  handleApplyGraphicsSettings(next);
                  showToast(`Gráficos 2.0: ${GRAPHICS_PRESET_CONFIG[p].label}`);
                }}
                onChangeMaxFps={(fps) => {
                  handleApplyGraphicsSettings({ ...graphicsSettings, maxFps: fps });
                  showToast(`Limite: ${fps} FPS`);
                }}
                onToggleAmbient={() => setAmbientEnabled((v) => !v)}
                onZoomCamera={(delta) => engineRef.current?.adjustCameraDistance(delta)}
              />

              <button
                type="button"
                onClick={onClose}
                title="Voltar ao Menu Principal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/35 bg-[#1b0d14]/86 text-rose-200 shadow-lg transition-colors hover:bg-rose-600 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {viewMode === 'explore' && (
              <CampusMinimap
                snapshot={snapshot}
                activeZone={activeZoneMeta}
                guidedZoneId={guidedZoneId}
                onOpenFullMap={() => setFullMapOpen(true)}
                onClearGuide={() => setGuidedZoneId(null)}
              />
            )}
          </div>

          {/* 3D ISLAND MAP PINS (ALL 20 NEXUS ZONES) */}
          {viewMode === 'island_map' && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {snapshot.islandPins.map((pin) => {
                if (!pin.visible) return null;
                const meta = getNexusZone(pin.zoneId);
                const occupants = placementsByZone[pin.zoneId] || [];
                const isLocked = meta.id === 'subsolo_secreto' && !undergroundUnlocked;
                return (
                  <button
                    key={pin.zoneId}
                    type="button"
                    onClick={() => handleDirectEnterZone(pin.zoneId)}
                    style={{
                      left: `${pin.x * 100}%`,
                      top: `${pin.y * 100}%`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    className="pointer-events-auto absolute z-10 flex flex-col items-center transition-transform hover:z-20 hover:scale-105"
                  >
                    <div
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-left shadow-lg ${
                        isLocked
                          ? 'border-rose-500/45 bg-[#160b10]/90 text-rose-200'
                          : 'border-white/18 bg-[#0a0f1c]/88 text-slate-100 hover:border-[#e5b85c]'
                      }`}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: meta.accentHex }} />
                      <span className="font-display text-[11px] font-medium whitespace-nowrap">
                        {meta.shortName}
                      </span>
                      {occupants.length > 0 && (
                        <span className="font-mono-num text-[10px] text-[#e5b85c]">{occupants.length}</span>
                      )}
                    </div>
                    <div className="h-2 w-px bg-white/40" />
                  </button>
                );
              })}
            </div>
          )}

          {/* SUBTLE FLOATING 3D ENTITY & PORTAL TAGS (Nearby only) */}
          {viewMode === 'explore' && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {snapshot.entityTags.map((tag) => {
                if (!tag.visible) return null;
                return (
                  <button
                    key={`${tag.kind}_${tag.id}`}
                    type="button"
                    onClick={() => {
                      if (tag.kind === 'npc') {
                        startConversationWithNpc(tag.id);
                      } else if (snapshot.nearest && snapshot.nearest.id === tag.id) {
                        executeInteraction(snapshot.nearest);
                      } else {
                        const blip = snapshot.minimapBlips.find((b) => b.id === tag.id);
                        if (blip?.targetZoneId) {
                          enterExploreZone(blip.targetZoneId);
                        } else {
                          showToast('Aproxime-se para interagir (Tecla E ou toque no botão).');
                        }
                      }
                    }}
                    style={{
                      left: `${tag.x * 100}%`,
                      top: `${tag.y * 100}%`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    className={`pointer-events-auto absolute rounded-lg border px-2.5 py-0.5 text-[11px] font-medium shadow-md transition-colors whitespace-nowrap ${
                      tag.isNearest
                        ? 'border-[#f5d38c] bg-[#e5b85c] text-slate-950 font-semibold'
                        : tag.kind === 'object'
                        ? 'border-emerald-400/35 bg-[#0b101d]/84 text-emerald-200 hover:border-emerald-300'
                        : tag.kind === 'hotspot'
                        ? 'border-white/20 bg-[#0b101d]/84 text-[#f5d38c] hover:border-[#e5b85c]'
                        : 'border-white/14 bg-[#0b101d]/78 text-slate-100 hover:border-white/35'
                    }`}
                  >
                    {tag.label}
                    {tag.isNearest ? ' · E' : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* ISLAND MAP DRAWER (20 LOCAIS) */}
          {viewMode === 'island_map' && (
            <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setMapDrawerOpen((v) => !v)}
                className="pointer-events-auto flex items-center gap-1.5 rounded-t-xl border border-b-0 border-white/14 bg-[#0a0f1c]/92 px-4 py-1.5 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap"
              >
                {mapDrawerOpen ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5 text-[#e5b85c]" /> Ocultar locais
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5 text-[#e5b85c]" /> 20 Locais da Ilha · {routineBlock.shortLabel}
                  </>
                )}
              </button>
              {mapDrawerOpen && (
                <div className="pointer-events-auto w-full max-w-5xl rounded-2xl border border-white/14 bg-[#0a0f1c]/94 p-3.5 shadow-2xl">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5">
                    {NEXUS_ZONES.map((z) => {
                      const cnt = (placementsByZone[z.id] || []).length;
                      const active = z.id === selectedZoneId;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => {
                            setSelectedZoneId(z.id);
                            engineRef.current?.focusIslandZone(z.id);
                          }}
                          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                            active
                              ? 'border-[#e5b85c] bg-[#e5b85c]/20 text-white'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: z.accentHex }} />
                          <span>{z.shortName}</span>
                          {cnt > 0 && <span className="font-mono-num text-[10px] text-[#e5b85c]">{cnt}</span>}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                      {selectedZoneStudents.map((p) => (
                        <button
                          key={p.student.id}
                          type="button"
                          onClick={() => startConversationWithNpc(p.student.id)}
                          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:border-[#e5b85c]/60 whitespace-nowrap"
                        >
                          <Users className="h-3 w-3 text-[#e5b85c]" />
                          <span>{p.student.name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDirectEnterZone(selectedZoneMeta.id)}
                        className="rounded-xl bg-[#e5b85c] px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#f0c770] whitespace-nowrap"
                      >
                        Explorar {selectedZoneMeta.shortName}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const opp = selectedZoneStudents[0]?.student || students[1];
                          launchCombatPreservingExploration(opp.id, selectedZoneMeta.duelArenaId, {
                            opponentId: opp.id,
                            arenaId: selectedZoneMeta.duelArenaId,
                            context: 'spar',
                            label: `Duelo em ${selectedZoneMeta.shortName}`,
                          });
                        }}
                        className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/12 whitespace-nowrap"
                      >
                        <Swords className="h-3.5 w-3.5 text-[#e5b85c]" />
                        Duelo
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CONSOLE-RPG ERGONOMIC BOTTOM-RIGHT ACTION CLUSTER (Interagir, Correr, Pular) */}
          {viewMode === 'explore' && (
            <>
              <div className="pointer-events-none absolute right-4 bottom-12 z-20 flex flex-col items-end gap-2.5 sm:right-5 sm:bottom-10">
                {snapshot.isCarryingKaiju && (
                  <button
                    type="button"
                    onClick={() => {
                      const msg = engineRef.current?.interactWithKaiju('putdown');
                      if (msg) showToast(msg);
                    }}
                    className="pointer-events-auto flex items-center gap-2 rounded-xl border border-purple-400/60 bg-[#140c24]/92 px-3.5 py-2 text-xs font-semibold text-purple-200 shadow-xl transition-transform hover:scale-[1.02]"
                  >
                    <span>Colocar Kaiju no chão</span>
                  </button>
                )}

                {snapshot.isPlayerInteracting && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.standUpFromInteraction()}
                    className="pointer-events-auto flex items-center gap-2 rounded-xl border border-emerald-400/55 bg-[#0a1618]/92 px-3.5 py-2 text-xs font-semibold text-emerald-200 shadow-xl transition-transform hover:scale-[1.02]"
                  >
                    <span>Levantar / Sair</span>
                    <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 font-mono-num text-[10px]">
                      Espaço
                    </span>
                  </button>
                )}

                {snapshot.nearest && !snapshot.isPlayerInteracting && (
                  <button
                    type="button"
                    onClick={() => executeInteraction(snapshot.nearest)}
                    className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#e5b85c]/65 bg-[#0a0f1c]/92 px-3.5 py-2 text-left shadow-2xl transition-transform hover:scale-[1.02]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#e5b85c] font-mono-num text-xs font-bold text-slate-950">
                      E
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-xs font-semibold text-white whitespace-nowrap">
                        {snapshot.nearest.label}
                      </div>
                      <div className="max-w-[200px] truncate text-[11px] text-slate-400">
                        {snapshot.nearest.sublabel}
                      </div>
                    </div>
                  </button>
                )}

                <div className="pointer-events-auto flex items-end gap-2.5">
                  {/* Pular */}
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerJump()}
                    title="Pular (Espaço)"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/18 bg-[#0a0f1c]/82 text-slate-200 shadow-lg transition-all active:scale-95 hover:border-white/40 hover:text-white"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>

                  {/* Correr */}
                  <button
                    type="button"
                    onClick={() => {
                      setSprintLocked((v) => !v);
                      soundSynth.playClick();
                    }}
                    title={sprintLocked ? 'Desativar corrida' : 'Correr (Shift)'}
                    className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition-all active:scale-95 ${
                      sprintLocked
                        ? 'border-[#f5d38c] bg-[#e5b85c] text-slate-950'
                        : 'border-white/18 bg-[#0a0f1c]/82 text-slate-200 hover:border-white/40'
                    }`}
                  >
                    <FastForward className="h-4 w-4" />
                  </button>

                  {/* Interagir (Primary circular action) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (snapshot.nearest) {
                        executeInteraction(snapshot.nearest);
                      } else {
                        showToast('Aproxime-se de um aluno ou portal para interagir.');
                      }
                    }}
                    title="Interagir (E)"
                    className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-xl transition-all active:scale-95 ${
                      snapshot.nearest
                        ? 'border-[#f5d38c] bg-[#e5b85c] text-slate-950'
                        : 'border-white/22 bg-[#0b1120]/88 text-slate-100 hover:border-[#e5b85c]/60'
                    }`}
                  >
                    <Hand className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Optional Compact Rounded D-Pad */}
              {controlMode === 'dpad' && (
                <div className="pointer-events-auto absolute bottom-12 left-4 z-20 grid grid-cols-3 gap-1.5">
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(0, -1)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/18 bg-[#0a0f1c]/86 text-white active:bg-[#e5b85c] active:text-slate-950"
                  >
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(-1, 0)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/18 bg-[#0a0f1c]/86 text-white active:bg-[#e5b85c] active:text-slate-950"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(0, 1)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/18 bg-[#0a0f1c]/86 text-white active:bg-[#e5b85c] active:text-slate-950"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(1, 0)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/18 bg-[#0a0f1c]/86 text-white active:bg-[#e5b85c] active:text-slate-950"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}

              {/* COLLAPSIBLE BOTTOM-CENTER DOCK (Starts collapsed for 100% viewport clarity!) */}
              <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 z-20 flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setExploreBarCollapsed((v) => !v)}
                  className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/14 bg-[#0a0f1c]/84 px-3.5 py-1 text-[11px] font-medium text-slate-300 shadow-lg transition-colors hover:border-white/30 hover:text-white whitespace-nowrap"
                >
                  {exploreBarCollapsed ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5 text-[#e5b85c]" /> Atalhos rápidos
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5 text-[#e5b85c]" /> Ocultar atalhos
                    </>
                  )}
                </button>
                {!exploreBarCollapsed && (
                  <div className="pointer-events-auto mt-1.5 flex w-full max-w-4xl items-center justify-between gap-2 overflow-x-auto rounded-2xl border border-white/14 bg-[#0a0f1c]/92 px-3 py-2 text-xs shadow-2xl">
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFullMapOpen(true)}
                        className="flex items-center gap-1.5 rounded-lg bg-[#e5b85c] px-2.5 py-1 font-semibold text-slate-950 whitespace-nowrap"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        Atlas (20)
                      </button>
                      {(
                        [
                          ['patio_central', 'Pátio'],
                          ['edificio_academico', 'Acadêmico'],
                          ['dormitorio_alfa', 'Dorm. Alfa'],
                          ['centro_treinamento', 'Treino'],
                          ['coliseu_nexus', 'Coliseu'],
                          ['jardim_despertos', 'Jardim'],
                          ['floresta_treinamento', 'Floresta'],
                          ['cidade_nexus', 'Cidade'],
                        ] as [NexusZoneId, string][]
                      ).map(([zId, zLabel]) => (
                        <button
                          key={zId}
                          type="button"
                          onClick={() => enterExploreZone(zId)}
                          className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                            activeZoneId === zId
                              ? 'bg-white/15 text-[#f5d38c]'
                              : 'text-slate-300 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          {zLabel}
                        </button>
                      ))}
                      {activeZoneId === 'patio_central' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (activeProtagonist.id !== 'vx') onChangeStoryProtagonist('vx');
                            setActiveVnScene(buildVxClarkPatioScene('patio', rpgState.day, rpgState.minuteOfDay));
                            soundSynth.playClick();
                          }}
                          className="flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 font-medium text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
                        >
                          <MessageSquare className="h-3 w-3" />
                          VX & Clark
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSurfaceMode('hub');
                          setActiveHubTab('aulas');
                        }}
                        className="flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
                      >
                        <BookOpen className="h-3 w-3 text-[#e5b85c]" />
                        Aulas
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setControlMode((m) => (m === 'drag' ? 'dpad' : 'drag'));
                        engineRef.current?.setTouchMoveVector(0, 0, false);
                        setStickVisual(null);
                      }}
                      className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
                    >
                      {controlMode === 'drag' ? (
                        <>
                          <Hand className="h-3.5 w-3.5 text-[#e5b85c]" /> Analógico
                        </>
                      ) : (
                        <>
                          <Gamepad2 className="h-3.5 w-3.5 text-[#e5b85c]" /> Botões
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* TACTICAL AERIAL WORLD ATLAS MODAL (ALL 20 NEXUS LOCATIONS) */}
      {fullMapOpen && (
        <FullCampusMapModal
          currentZoneId={activeZoneId}
          discoveredZones={discoveredZones}
          guidedZoneId={guidedZoneId}
          placements={placements}
          undergroundUnlocked={undergroundUnlocked}
          activeMissionZones={rpgState.activeMissions
            .filter((m) => m.status === 'ativa')
            .map((m) => {
              const def = STORY_MISSIONS.find((sm) => sm.id === m.missionId);
              return def ? storySpotToNexusZone(def.spotId) : null;
            })
            .filter((z): z is NexusZoneId => Boolean(z))}
          onFastTravel={(zId) => enterExploreZone(zId)}
          onSetGuide={(zId) => {
            setGuidedZoneId(zId);
            showToast(`Rota definida para ${getNexusZone(zId).shortName}`);
          }}
          onClose={() => setFullMapOpen(false)}
        />
      )}

      {/* BIBLIOTECA NEXUS LORE READER MODAL */}
      {libraryModalCategory && (
        <LibraryBooksModal
          initialCategory={libraryModalCategory}
          restrictedUnlocked={restrictedUnlocked}
          onReadBook={(bookTitle, isRestricted) => {
            onRewardPedro(isRestricted ? 65 : 35, isRestricted ? 35 : 18, 'inteligencia');
            setRpgState((prev) => ({
              ...prev,
              knowledge: {
                ...prev.knowledge,
                geral: Math.min(100, prev.knowledge.geral + (isRestricted ? 8 : 4)),
                cientifico: Math.min(100, prev.knowledge.cientifico + (isRestricted ? 6 : 2)),
              },
            }));
            pushTimeForward(20);
            showToast(`Leu "${bookTitle}" (+${isRestricted ? 65 : 35} XP)`);
            setLibraryModalCategory(null);
          }}
          onClose={() => setLibraryModalCategory(null)}
        />
      )}

      {/* NEXUS GRAPHICS 2.0 & LOCAL 3D ASSET LIBRARY MODAL */}
      {graphicsModalOpen && (
        <NexusGraphicsModal
          settings={graphicsSettings}
          currentFps={snapshot.currentFps}
          previewSpawns={previewSpawns}
          onChangeSettings={handleApplyGraphicsSettings}
          onImportLocalModel={async (file: File, category: WorldAssetCategory) => {
            if (!engineRef.current) return;
            const spawned = await engineRef.current.importLocalPreviewAsset(file, category);
            setPreviewSpawns(engineRef.current.getPreviewSpawns());
            showToast(`Modelo "${spawned.entry.name}" posicionado no cenário!`);
          }}
          onRemovePreviewSpawn={(spawnId) => {
            engineRef.current?.removePreviewSpawn(spawnId);
            setPreviewSpawns(engineRef.current?.getPreviewSpawns() || []);
          }}
          onClearPreviewSpawns={() => {
            engineRef.current?.clearPreviewSpawns();
            setPreviewSpawns([]);
          }}
          onClose={() => setGraphicsModalOpen(false)}
        />
      )}

      {/* MORKAI'S 30CM LIVING KAIJU COMPANION INTERACTION SHEET */}
      {kaijuMenuOpen && activeZoneId === 'dormitorio_alfa' && (
        <div className="pointer-events-auto fixed inset-x-0 bottom-16 z-40 mx-auto w-[92vw] max-w-md px-3">
          <div className="rounded-2xl border border-purple-400/45 bg-[#0c0a18]/95 p-4 text-slate-100 shadow-2xl backdrop-blur-md">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-sm font-bold text-purple-200">
                  Mini Kaiju Elétrico de Morkai (30 cm)
                </div>
                <div className="text-xs text-slate-400">
                  Estado atual: {snapshot.kaijuStateLabel || 'Explorando o Quarto 103'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKaijuMenuOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['pet', 'Fazer carinho', 'Faíscas suaves de alegria'],
                  snapshot.isCarryingKaiju
                    ? ['putdown', 'Colocar no chão', 'Devolver ao Quarto 103']
                    : ['pickup', 'Pegar no colo', 'Carregar nos braços'],
                  ['play', 'Brincar', 'Pulos e bola energética'],
                  ['feed', 'Alimentar', 'Ração elétrica na tigela'],
                  ['observe', 'Observar', 'Acompanhar comportamento'],
                ] as [KaijuInteractionAction, string, string][]
              ).map(([actionKey, title, desc]) => (
                <button
                  key={actionKey}
                  type="button"
                  onClick={() => {
                    soundSynth.playClick();
                    const msg = engineRef.current?.interactWithKaiju(actionKey);
                    if (msg) showToast(msg);
                    if (actionKey === 'pickup' || actionKey === 'putdown') {
                      setKaijuMenuOpen(false);
                    }
                  }}
                  className="rounded-xl border border-purple-400/25 bg-purple-950/35 px-3 py-2 text-left transition-colors hover:border-purple-300/60 hover:bg-purple-900/45 active:scale-[0.98]"
                >
                  <div className="text-xs font-semibold text-white">{title}</div>
                  <div className="text-[11px] text-purple-200/75">{desc}</div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setKaijuMenuOpen(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left transition-colors hover:bg-white/10"
              >
                <div className="text-xs font-semibold text-slate-200">Fechar</div>
                <div className="text-[11px] text-slate-400">Continuar explorando</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CINEMATIC VISUAL NOVEL DIALOGUE OVERLAY */}
      {activeVnScene && (
        <VisualNovelOverlay
          scene={activeVnScene}
          students={students}
          protagonist={activeProtagonist}
          relationships={rpgState.relationships}
          textSpeed={rpgState.vnSettings.textSpeed}
          autoPlay={rpgState.vnSettings.autoPlay}
          onChangeTextSpeed={(speed) =>
            setRpgState((prev) => ({ ...prev, vnSettings: { ...prev.vnSettings, textSpeed: speed } }))
          }
          onToggleAutoPlay={() =>
            setRpgState((prev) => ({
              ...prev,
              vnSettings: { ...prev.vnSettings, autoPlay: !prev.vnSettings.autoPlay },
            }))
          }
          onApplyEffect={handleApplyVnEffect}
          onFinishScene={handleFinishVnScene}
        />
      )}
    </div>
  );
};
