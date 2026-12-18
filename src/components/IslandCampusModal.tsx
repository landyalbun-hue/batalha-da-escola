import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  FastForward,
  Gamepad2,
  GraduationCap,
  Hand,
  LayoutGrid,
  Map as MapIcon,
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
  CampusLocationId,
  CLASS_SCHEDULE,
  computeStudentPlacements,
  ExplorableZoneId,
  formatClock,
  getCurrentScheduleSlot,
  getDayPeriod,
  getLocationById,
  ISLAND_LOCATIONS,
} from '../data/campusSchedule';
import {
  CampusExplorerEngine,
  CampusFrameSnapshot,
  CampusViewMode,
  NearbyInteraction,
} from '../engine/campusExplorerEngine';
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
} from '../story/dialogueGenerator';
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

  // Active UI surface: 'hub' (Black & Gold RPG Menu) vs '3d' (Live 3D Island & Campus Explorer)
  const [surfaceMode, setSurfaceMode] = useState<'hub' | '3d'>('hub');
  const [activeHubTab, setActiveHubTab] = useState<StoryHubTab>('mapa');

  // 3D Campus Explorer state
  const [viewMode, setViewMode] = useState<CampusViewMode>('island_map');
  const [activeZoneId, setActiveZoneId] = useState<ExplorableZoneId>('sala_aula');
  const [selectedLocId, setSelectedLocId] = useState<CampusLocationId>('sala_aula');
  const [clockRunning, setClockRunning] = useState<boolean>(false);
  const [mapDrawerOpen, setMapDrawerOpen] = useState<boolean>(false);
  const [exploreBarCollapsed, setExploreBarCollapsed] = useState<boolean>(false);
  const [controlMode, setControlMode] = useState<'drag' | 'dpad'>('drag');
  const [stickVisual, setStickVisual] = useState<FloatingStickVisual | null>(null);

  // Active Visual Novel Scene & Feedback Toast
  const [activeVnScene, setActiveVnScene] = useState<VnScene | null>(null);
  const [pendingDuelAfterVn, setPendingDuelAfterVn] = useState<StoryDuelRequest | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<CampusFrameSnapshot>({
    viewMode: 'island_map',
    zoneId: 'sala_aula',
    islandPins: [],
    entityTags: [],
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

  const placements = useMemo(
    () => computeStudentPlacements(students, totalMinutes, rpgState.day, activeProtagonist.id),
    [students, totalMinutes, rpgState.day, activeProtagonist.id],
  );

  const placementsByLocation = useMemo(() => {
    const map: Record<CampusLocationId, typeof placements> = {
      sala_aula: [],
      patio_central: [],
      cidade_ilha: [],
      dormitorio_alfa: [],
      arena_estadio: [],
      dormitorio_omega: [],
      biblioteca_lab: [],
      porto_praia: [],
      mirante_vulcao: [],
      torre_conselho: [],
    };
    for (const p of placements) {
      map[p.locationId].push(p);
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

  const handleFinishVnScene = useCallback(() => {
    setActiveVnScene(null);
    if (pendingDuelAfterVn) {
      const duel = pendingDuelAfterVn;
      setPendingDuelAfterVn(null);
      onStartCampusDuel(duel.opponentId, duel.arenaId, duel);
    }
  }, [onStartCampusDuel, pendingDuelAfterVn]);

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
    (zone: ExplorableZoneId, customToast?: string) => {
      setActiveZoneId(zone);
      setSelectedLocId(zone);
      setViewMode('explore');
      setSurfaceMode('3d');
      setMapDrawerOpen(false);
      if (customToast) showToast(customToast);
      soundSynth.playClick();
    },
    [showToast],
  );

  const handleEnter3DAtSpot = useCallback(
    (spotId: IslandSpotId) => {
      const spot = getIslandSpot(spotId);
      const loc = getLocationById(spot.campusAnchorId);
      setRpgState((prev) => ({ ...prev, currentSpotId: spotId }));
      enterExploreZone(loc.exploreZoneId, `Explorando ${spot.shortName} em 3D!`);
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
        onStartCampusDuel(m.requiresDuelOpponentId, spot.duelArenaId, {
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
    [activeProtagonist.id, onAdvanceGameDay, onRewardPedro, onStartCampusDuel, rpgState.energy, showToast, students],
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
      onStartCampusDuel(opponentId, 'grand_tournament', {
        opponentId,
        arenaId: 'grand_tournament',
        context: 'tournament',
        label: `${rpgState.activeTournament.name} · Fase ${match.round + 1}`,
        tournamentMatchId: match.id,
      });
    },
    [activeProtagonist.id, onStartCampusDuel, rpgState.activeTournament],
  );

  const handleResetStorySave = useCallback(() => {
    const fresh = createInitialStoryState(students, activeProtagonist.id, 1);
    setRpgState(fresh);
    saveStoryRpgState(fresh);
    showToast('Modo História reiniciado para o Dia 1.');
    soundSynth.playClick();
  }, [activeProtagonist.id, showToast, students]);

  // 3D Direct Location Entry & Interaction handlers
  const handleDirectEnterLocation = useCallback(
    (locId: CampusLocationId) => {
      const loc = getLocationById(locId);
      setSelectedLocId(locId);
      if (loc.explorable3D) {
        enterExploreZone(loc.exploreZoneId, `Entrou em ${loc.shortName} com ${protagonistShortName}!`);
      } else if (locId === 'arena_estadio') {
        const opp =
          placementsByLocation.arena_estadio[0]?.student ||
          students.find((s) => s.id !== activeProtagonist.id) ||
          students[1];
        onStartCampusDuel(opp.id, loc.duelArenaId, {
          opponentId: opp.id,
          arenaId: loc.duelArenaId,
          context: 'spar',
          label: `Duelo na Arena contra ${opp.name}`,
        });
      } else {
        enterExploreZone(
          loc.exploreZoneId,
          `${loc.shortName} · Explorando acesso em ${getLocationById(loc.exploreZoneId).shortName}`,
        );
      }
    },
    [activeProtagonist.id, enterExploreZone, onStartCampusDuel, placementsByLocation.arena_estadio, protagonistShortName, students],
  );

  const handleDirectEnterRef = useRef(handleDirectEnterLocation);
  handleDirectEnterRef.current = handleDirectEnterLocation;

  const openIslandMap3D = useCallback(() => {
    setSurfaceMode('3d');
    setViewMode('island_map');
    setMapDrawerOpen(false);
    setStickVisual(null);
    dragStickRef.current = null;
    engineRef.current?.setTouchMoveVector(0, 0, false);
    soundSynth.playClick();
  }, []);

  const executeInteraction = useCallback(
    (interaction: NearbyInteraction | null) => {
      if (!interaction) return;
      soundSynth.playClick();
      if (interaction.kind === 'npc' && interaction.studentId) {
        startConversationWithNpc(interaction.studentId);
        return;
      }
      const act = interaction.hotspotAction;
      if (act === 'attend_class') {
        setSurfaceMode('hub');
        setActiveHubTab('aulas');
      } else if (act === 'go_courtyard') {
        enterExploreZone('patio_central');
      } else if (act === 'go_classroom') {
        enterExploreZone('sala_aula');
      } else if (act === 'go_city') {
        enterExploreZone('cidade_ilha');
      } else if (act === 'go_dorm') {
        enterExploreZone('dormitorio_alfa');
      } else if (act === 'open_map') {
        openIslandMap3D();
      } else if (act === 'sleep_next_day') {
        handleSleepNextDay();
      } else if (act === 'study_desk') {
        onRewardPedro(35, 22, 'inteligencia');
        pushTimeForward(30);
        showToast(`${protagonistShortName} estudou Estratégia & ${protagonistPower.name}! (+35 XP)`);
      } else if (act === 'start_arena_duel') {
        const opp =
          placementsByLocation.arena_estadio[0]?.student ||
          students.find((s) => s.id !== activeProtagonist.id) ||
          students[1];
        onStartCampusDuel(opp.id, 'grand_tournament', {
          opponentId: opp.id,
          arenaId: 'grand_tournament',
          context: 'spar',
          label: `Sparring na Arena contra ${opp.name}`,
        });
      }
    },
    [
      activeProtagonist.id,
      enterExploreZone,
      handleSleepNextDay,
      onRewardPedro,
      onStartCampusDuel,
      openIslandMap3D,
      placementsByLocation.arena_estadio,
      protagonistPower.name,
      protagonistShortName,
      pushTimeForward,
      showToast,
      startConversationWithNpc,
      students,
    ],
  );

  const executeInteractionRef = useRef(executeInteraction);
  executeInteractionRef.current = executeInteraction;

  // Mount Three.js Campus & Island Explorer Engine (remains live behind VN scenes!)
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new CampusExplorerEngine(
      canvasMountRef.current,
      activeProtagonist,
      viewMode,
      activeZoneId,
      {
        onSnapshot: (snap) => setSnapshot(snap),
        onTriggerInteract: () => executeInteractionRef.current(nearestRef.current),
        onTapIslandLocation: (locId) => handleDirectEnterRef.current(locId),
      },
    );
    engine.setLandscapeForced(isLandscapeForced);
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
    engineRef.current?.setModeAndZone(viewMode, activeZoneId);
  }, [viewMode, activeZoneId]);

  useEffect(() => {
    engineRef.current?.syncWorldState(
      totalMinutes,
      currentSlot.title,
      currentSlot.professor,
      currentSlot.isClass,
      placements,
    );
  }, [totalMinutes, currentSlot, placements]);

  useEffect(() => {
    const frozen = Boolean(activeVnScene || surfaceMode === 'hub');
    engineRef.current?.setDialogueFreeze(frozen);
    if (frozen) {
      dragStickRef.current = null;
      setStickVisual(null);
    }
  }, [activeVnScene, surfaceMode]);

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
    const sprinting = clampedDist / maxR > 0.76;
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
    engineRef.current?.setTouchMoveVector(dx, dz, false);
  };

  const selectedLocation = useMemo(() => getLocationById(selectedLocId), [selectedLocId]);
  const selectedLocStudents = placementsByLocation[selectedLocId] || [];

  return (
    <div
      ref={modalRootRef}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#06070b] text-slate-100 select-none"
    >
      {/* FULL-SCREEN ISOLATED 3D WEBGL CAMPUS CANVAS (Visible behind VN & in 3D Mode) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* BLACK & GOLD TOP STORY SUMMARY BAR */}
      <header className="relative z-30 flex h-11 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-amber-500/35 bg-[#08090e]/95 px-2.5 shadow-lg">
        {/* Left: Mode Switch (Hub RPG vs Mapa 3D vs Explorar 3D) + Protagonist */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex items-center border border-amber-500/40 bg-[#101118]">
            <button
              type="button"
              onClick={() => {
                setSurfaceMode('hub');
                soundSynth.playClick();
              }}
              className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                surfaceMode === 'hub'
                  ? 'bg-amber-500 text-black'
                  : 'text-amber-100 hover:text-amber-300'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              Hub RPG
            </button>
            <button
              type="button"
              onClick={openIslandMap3D}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold whitespace-nowrap ${
                surfaceMode === '3d' && viewMode === 'island_map'
                  ? 'bg-amber-500 text-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              Ilha 3D
            </button>
            <button
              type="button"
              onClick={() => enterExploreZone(activeZoneId)}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold whitespace-nowrap ${
                surfaceMode === '3d' && viewMode === 'explore'
                  ? 'bg-amber-500 text-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <GraduationCap className="h-3 w-3" />
              {protagonistShortName} 3D
            </button>
          </div>

          {customHero && (
            <div className="flex items-center border border-amber-500/35 bg-[#101118]">
              <button
                type="button"
                onClick={() => {
                  onChangeStoryProtagonist('pedro_azevedo');
                  showToast('Protagonista: Pedro L');
                }}
                className={`px-2 py-1 text-[10px] font-bold whitespace-nowrap ${
                  activeProtagonist.id === 'pedro_azevedo'
                    ? 'bg-amber-400 text-black'
                    : 'text-slate-300'
                }`}
              >
                Pedro L
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeStoryProtagonist(customHero.id);
                  showToast(`Protagonista: ${customHero.name}`);
                }}
                className={`max-w-[90px] truncate px-2 py-1 text-[10px] font-bold whitespace-nowrap ${
                  activeProtagonist.id === customHero.id
                    ? 'bg-emerald-400 text-black'
                    : 'text-emerald-200'
                }`}
              >
                {customHero.name}
              </button>
            </div>
          )}
        </div>

        {/* Center: Live RPG Summary (Day, Clock, Rank, Level, Energy, Credits, Tournament) */}
        <div className="flex shrink-0 items-center gap-2 text-[11px] whitespace-nowrap">
          <div className="flex items-center gap-1.5 border border-amber-500/40 bg-[#11121a] px-2 py-0.5">
            <PeriodIcon className="h-3 w-3 text-amber-300" />
            <span className="font-mono-num font-bold text-amber-300">
              D{calInfo.day} {calInfo.weekdayShort}
            </span>
            <span className="font-mono-num font-extrabold text-white">{clockStr}</span>
            <span className="hidden text-slate-400 md:inline">· {routineBlock.shortLabel}</span>
          </div>

          <div className="hidden items-center gap-2 border border-amber-500/25 bg-[#11121a] px-2 py-0.5 sm:flex">
            <span className="font-mono-num font-bold text-amber-200">
              Rank {rpgState.academicRank} · Nv.{activeProtagonist.level}
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-0.5 font-mono-num text-emerald-300">
              <BatteryCharging className="h-3 w-3" />
              {rpgState.energy}%
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-0.5 font-mono-num text-amber-300">
              <Coins className="h-3 w-3" />
              {rpgState.credits}
            </span>
            <span className="hidden items-center gap-0.5 font-mono-num text-amber-200 lg:flex">
              <span className="mr-1 text-slate-600">·</span>
              <Trophy className="h-3 w-3 text-amber-400" />
              Torneio D{calInfo.nextTournamentDay}
            </span>
          </div>

          {surfaceMode === '3d' && (
            <>
              <button
                type="button"
                onClick={() => setClockRunning((r) => !r)}
                className="border border-amber-500/35 bg-[#101118] p-1 text-amber-200 hover:border-amber-400"
                title={clockRunning ? 'Pausar relógio' : 'Retomar relógio'}
              >
                {clockRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  pushTimeForward(30);
                  soundSynth.playClick();
                }}
                className="border border-amber-500/35 bg-[#101118] px-1.5 py-0.5 font-mono-num text-[10px] text-amber-200 hover:border-amber-400"
              >
                +30m
              </button>
            </>
          )}
        </div>

        {/* Right: Next Block & Exit */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              pushTimeForward(60);
              soundSynth.playClick();
            }}
            title="Avançar 1 hora"
            className="border border-amber-500/35 bg-[#101118] px-2 py-1 text-[10px] font-semibold text-amber-200 hover:border-amber-400 whitespace-nowrap"
          >
            <FastForward className="inline h-3 w-3 mr-0.5" />
            +1h
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 border border-rose-500/75 bg-rose-600/90 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500 whitespace-nowrap"
          >
            <X className="h-3 w-3" />
            Sair
          </button>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="pointer-events-none absolute top-13 left-1/2 z-50 -translate-x-1/2 border border-amber-400 bg-[#0b0c12]/96 px-3.5 py-1.5 text-xs font-semibold text-amber-200 shadow-2xl whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* BLACK & GOLD STORY MODE RPG HUB OVERLAY */}
      {surfaceMode === 'hub' && !activeVnScene && (
        <div className="relative z-20 flex min-h-0 flex-1 flex-col bg-[#06070b]/88">
          {/* Organized Horizontal Navigation Tabs */}
          <nav className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-amber-500/25 bg-[#090a10]/95 px-2.5 py-1.5">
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
                  className={`flex shrink-0 items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-amber-400 bg-amber-500 text-black'
                      : 'border-amber-500/20 bg-[#11121a] text-slate-300 hover:border-amber-400/60 hover:text-amber-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Main Scrollable Hub Content */}
          <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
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
                onStartStoryDuel={(req) => onStartCampusDuel(req.opponentId, req.arenaId, req)}
                onUnlockTechnique={handleUnlockTechnique}
                onRegisterTournament={handleRegisterTournament}
                onLaunchTournamentNow={handleLaunchTournamentNow}
                onSimulateTournamentMatch={handleSimulateStoryTournamentMatch}
                onFightTournamentMatch3D={handleFightStoryTournamentMatch3D}
                onSleepNextDay={handleSleepNextDay}
                onResetStorySave={handleResetStorySave}
              />
            </div>
          </main>
        </div>
      )}

      {/* 3D CAMPUS EXPLORATION & AERIAL ISLAND MODE */}
      {surfaceMode === '3d' && !activeVnScene && (
        <>
          {/* FLOATING TOUCH-DRAG ANALOG JOYSTICK ZONE */}
          {viewMode === 'explore' && controlMode === 'drag' && (
            <div
              onPointerDown={handleDragPadDown}
              onPointerMove={handleDragPadMove}
              onPointerUp={handleDragPadUp}
              onPointerCancel={handleDragPadUp}
              className="absolute top-11 bottom-10 left-0 z-10 w-[52%] touch-none"
              aria-label="Área de arrastar para mover protagonista"
            >
              {!stickVisual && (
                <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1 border border-amber-500/40 bg-[#090a10]/80 px-2 py-1 text-[10px] text-amber-100">
                  <Hand className="h-3 w-3 text-amber-300" />
                  <span>Arraste aqui para andar</span>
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
              className="pointer-events-none absolute z-20 flex h-24 w-24 items-center justify-center rounded-full border-2 border-amber-400/80 bg-[#0a0b12]/50"
            >
              <div
                style={{ transform: `translate(${stickVisual.dx}px, ${stickVisual.dy}px)` }}
                className={`h-10 w-10 rounded-full border-2 shadow-lg ${
                  stickVisual.sprinting
                    ? 'border-amber-100 bg-amber-400/95'
                    : 'border-amber-200 bg-amber-500/80'
                }`}
              />
            </div>
          )}

          {/* 3D ISLAND MAP PINS */}
          {viewMode === 'island_map' && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {snapshot.islandPins.map((pin) => {
                if (!pin.visible) return null;
                const loc = getLocationById(pin.locationId);
                const occupants = placementsByLocation[pin.locationId] || [];
                const isClassHere = currentSlot.isClass && currentSlot.locationId === pin.locationId;
                return (
                  <button
                    key={pin.locationId}
                    type="button"
                    onClick={() => handleDirectEnterLocation(pin.locationId)}
                    style={{
                      left: `${pin.x * 100}%`,
                      top: `${pin.y * 100}%`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    className="pointer-events-auto absolute z-10 flex flex-col items-center transition-transform hover:z-20 hover:scale-105"
                  >
                    <div
                      className={`flex items-center gap-1 border px-1.5 py-0.5 text-left shadow-md ${
                        isClassHere
                          ? 'border-amber-300 bg-[#0d0d14]/95 text-white'
                          : 'border-amber-500/45 bg-[#090a10]/90 text-amber-50 hover:border-amber-300'
                      }`}
                    >
                      <span className="inline-block h-2 w-2 shrink-0" style={{ backgroundColor: loc.accentHex }} />
                      <span className="font-display text-[10px] font-bold whitespace-nowrap sm:text-[11px]">
                        {loc.shortName}
                      </span>
                      <span className="font-mono-num text-[10px] text-amber-300">{occupants.length}</span>
                    </div>
                    <div className="h-1.5 w-0.5" style={{ backgroundColor: loc.accentHex }} />
                  </button>
                );
              })}
            </div>
          )}

          {/* FLOATING 3D ENTITY & HOTSPOT LABELS (Talking launches Visual Novel!) */}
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
                      } else {
                        const hs = snapshot.nearest && snapshot.nearest.id === tag.id ? snapshot.nearest : null;
                        if (hs) executeInteraction(hs);
                        else if (tag.id === 'chalkboard_class') {
                          setSurfaceMode('hub');
                          setActiveHubTab('aulas');
                        } else if (tag.id === 'exit_courtyard' || tag.id === 'city_to_courtyard' || tag.id === 'dorm_exit') {
                          enterExploreZone('patio_central');
                        } else if (tag.id === 'enter_classroom') {
                          enterExploreZone('sala_aula');
                        } else if (tag.id === 'walk_to_city') {
                          enterExploreZone('cidade_ilha');
                        } else if (tag.id === 'walk_to_dorm') {
                          enterExploreZone('dormitorio_alfa');
                        } else if (tag.id === 'open_island_map' || tag.id === 'city_open_map') {
                          openIslandMap3D();
                        } else if (tag.id === 'sleep_bed') {
                          handleSleepNextDay();
                        }
                      }
                    }}
                    style={{
                      left: `${tag.x * 100}%`,
                      top: `${tag.y * 100}%`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    className={`pointer-events-auto absolute border px-1.5 py-0.5 text-[10px] font-semibold shadow whitespace-nowrap ${
                      tag.isNearest
                        ? 'border-amber-300 bg-amber-500 text-black'
                        : tag.kind === 'hotspot'
                        ? 'border-amber-500/75 bg-[#0e0f17]/92 text-amber-200 hover:bg-amber-500 hover:text-black'
                        : 'border-amber-500/40 bg-[#0a0b12]/88 text-amber-50 hover:border-amber-300'
                    }`}
                  >
                    {tag.sublabel ? `${tag.sublabel} ` : ''}
                    {tag.label}
                    {tag.isNearest ? ' · Conversar' : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* ISLAND MAP DRAWER */}
          {viewMode === 'island_map' && (
            <div className="pointer-events-none absolute right-2 bottom-0 left-2 z-20 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setMapDrawerOpen((v) => !v)}
                className="pointer-events-auto flex items-center gap-1.5 border border-b-0 border-amber-500/60 bg-[#090a10]/95 px-3 py-1 text-[11px] font-bold text-amber-200 hover:text-white whitespace-nowrap"
              >
                {mapDrawerOpen ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Descer Painel
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Locais & Alunos · {routineBlock.shortLabel}
                  </>
                )}
              </button>
              {mapDrawerOpen && (
                <div className="pointer-events-auto w-full max-w-4xl border border-b-0 border-amber-500/50 bg-[#090a10]/96 p-2.5 shadow-2xl">
                  <div className="flex items-center gap-1 overflow-x-auto pb-2">
                    {ISLAND_LOCATIONS.map((loc) => {
                      const cnt = (placementsByLocation[loc.id] || []).length;
                      const active = loc.id === selectedLocId;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            setSelectedLocId(loc.id);
                            engineRef.current?.focusIslandLocation(loc.id);
                          }}
                          className={`flex shrink-0 items-center gap-1 border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : 'border-amber-500/25 bg-[#12131c] text-slate-300'
                          }`}
                        >
                          <span className="inline-block h-2 w-2" style={{ backgroundColor: loc.accentHex }} />
                          <span>{loc.shortName}</span>
                          <span className="font-mono-num text-[10px] text-amber-300">{cnt}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                      {selectedLocStudents.map((p) => (
                        <button
                          key={p.student.id}
                          type="button"
                          onClick={() => startConversationWithNpc(p.student.id)}
                          className="flex shrink-0 items-center gap-1 border border-amber-500/30 bg-[#12131c] px-2 py-1 text-[11px] text-amber-50 hover:border-amber-400 whitespace-nowrap"
                        >
                          <Users className="h-3 w-3 text-amber-400" />
                          <span>{p.student.name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDirectEnterLocation(selectedLocation.id)}
                        className="bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-black hover:bg-amber-400 whitespace-nowrap"
                      >
                        Entrar ({selectedLocation.shortName})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const opp = selectedLocStudents[0]?.student || students[1];
                          onStartCampusDuel(opp.id, selectedLocation.duelArenaId, {
                            opponentId: opp.id,
                            arenaId: selectedLocation.duelArenaId,
                            context: 'spar',
                            label: `Duelo em ${selectedLocation.shortName}`,
                          });
                        }}
                        className="flex items-center gap-1 border border-amber-400/70 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 whitespace-nowrap"
                      >
                        <Swords className="h-3.5 w-3.5" />
                        Duelo
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EXPLORE MODE PROXIMITY PROMPT, OPTIONAL D-PAD & BOTTOM BAR */}
          {viewMode === 'explore' && (
            <>
              {snapshot.nearest && (
                <div className="pointer-events-auto absolute right-3 bottom-14 z-20">
                  <button
                    type="button"
                    onClick={() => executeInteraction(snapshot.nearest)}
                    className="flex items-center gap-2 border-2 border-amber-400 bg-[#090a10]/95 px-3 py-1.5 text-left shadow-2xl hover:bg-[#1a1509]"
                  >
                    <span className="bg-amber-400 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-black">
                      E
                    </span>
                    <div>
                      <div className="font-display text-xs font-bold text-amber-200 whitespace-nowrap">
                        {snapshot.nearest.label}
                      </div>
                      <div className="max-w-[200px] truncate text-[10px] text-slate-300">
                        {snapshot.nearest.sublabel}
                      </div>
                    </div>
                  </button>
                </div>
              )}

              {controlMode === 'dpad' && (
                <div className="pointer-events-auto absolute bottom-12 left-3 z-20 grid grid-cols-3 gap-1">
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(0, -1)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-10 w-10 items-center justify-center border border-amber-500/50 bg-[#090a10]/90 text-white active:bg-amber-500 active:text-black"
                  >
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(-1, 0)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-10 w-10 items-center justify-center border border-amber-500/50 bg-[#090a10]/90 text-white active:bg-amber-500 active:text-black"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(0, 1)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-10 w-10 items-center justify-center border border-amber-500/50 bg-[#090a10]/90 text-white active:bg-amber-500 active:text-black"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchDir(1, 0)}
                    onPointerUp={() => setTouchDir(0, 0)}
                    onPointerLeave={() => setTouchDir(0, 0)}
                    className="flex h-10 w-10 items-center justify-center border border-amber-500/50 bg-[#090a10]/90 text-white active:bg-amber-500 active:text-black"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}

              <div className="pointer-events-none absolute right-2 bottom-0 left-2 z-20 flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setExploreBarCollapsed((v) => !v)}
                  className="pointer-events-auto flex items-center gap-1 border border-b-0 border-amber-500/40 bg-[#090a10]/92 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 whitespace-nowrap"
                >
                  {exploreBarCollapsed ? (
                    <>
                      <ChevronUp className="h-3 w-3" /> Mostrar Locais 3D
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3 w-3" /> Descer Barra
                    </>
                  )}
                </button>
                {!exploreBarCollapsed && (
                  <div className="pointer-events-auto flex w-full max-w-4xl items-center justify-between gap-1.5 overflow-x-auto border border-b-0 border-amber-500/40 bg-[#090a10]/94 px-2 py-1 text-[11px]">
                    <div className="flex shrink-0 items-center gap-1">
                      {(
                        [
                          ['sala_aula', 'Sala de Aula'],
                          ['patio_central', 'Pátio'],
                          ['cidade_ilha', 'Cidade'],
                          ['dormitorio_alfa', 'Dormitório'],
                        ] as [ExplorableZoneId, string][]
                      ).map(([zId, zLabel]) => (
                        <button
                          key={zId}
                          type="button"
                          onClick={() => enterExploreZone(zId)}
                          className={`border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            activeZoneId === zId
                              ? 'border-amber-400 bg-amber-500 text-black'
                              : 'border-amber-500/25 bg-[#12131c] text-slate-200'
                          }`}
                        >
                          {zLabel}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setSurfaceMode('hub');
                          setActiveHubTab('aulas');
                        }}
                        className="flex items-center gap-1 border border-amber-400/70 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 whitespace-nowrap"
                      >
                        <BookOpen className="h-3 w-3" />
                        Aulas (12)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setControlMode((m) => (m === 'drag' ? 'dpad' : 'drag'));
                        engineRef.current?.setTouchMoveVector(0, 0, false);
                        setStickVisual(null);
                      }}
                      className="flex shrink-0 items-center gap-1 border border-amber-500/45 bg-[#12131c] px-2 py-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap"
                    >
                      {controlMode === 'drag' ? (
                        <>
                          <Hand className="h-3 w-3 text-amber-300" /> Arrastar
                        </>
                      ) : (
                        <>
                          <Gamepad2 className="h-3 w-3 text-amber-300" /> Botões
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

      {/* FULL VISUAL NOVEL STAGE OVERLAY (Portraits above Dialogue Box, Expressions, Branching Choices) */}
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
