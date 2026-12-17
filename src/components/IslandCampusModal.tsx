import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  FastForward,
  Gamepad2,
  GraduationCap,
  Hand,
  Heart,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Sun,
  Sunrise,
  Sunset,
  Swords,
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
  getDayPeriodLabel,
  getLocationById,
  getStudentDialogue,
  getWeekdayLabel,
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

interface IslandCampusModalProps {
  students: StudentRecord[];
  gameDay: number;
  storyProtagonistId: string;
  isLandscapeForced: boolean;
  onChangeStoryProtagonist: (id: string) => void;
  onClose: () => void;
  onAdvanceGameDay: () => void;
  onStartCampusDuel: (opponentId: string, arenaId: ArenaId) => void;
  onRewardPedro: (xp: number, powerXp: number, focusStat: keyof StudentAttributes) => void;
}

const AFFINITY_STORAGE_KEY = 'academia_nexus_pedro_affinity_v1';

function loadAffinityMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(AFFINITY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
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

  // Start at 08:15 (1st Class active!) with bottom drawer COLLAPSED so the 3D Island shines unobstructed!
  const [viewMode, setViewMode] = useState<CampusViewMode>('island_map');
  const [activeZoneId, setActiveZoneId] = useState<ExplorableZoneId>('sala_aula');
  const [selectedLocId, setSelectedLocId] = useState<CampusLocationId>('sala_aula');
  const [totalMinutes, setTotalMinutes] = useState<number>(8 * 60 + 15);
  const [clockRunning, setClockRunning] = useState<boolean>(true);
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  // Collapsible panels so the user can slide menus down anytime!
  const [mapDrawerOpen, setMapDrawerOpen] = useState<boolean>(false);
  const [exploreBarCollapsed, setExploreBarCollapsed] = useState<boolean>(false);

  // Movement mode in 3D Exploration: 'drag' (floating touch-drag analog stick, default!) vs 'dpad' (arrow buttons)
  const [controlMode, setControlMode] = useState<'drag' | 'dpad'>('drag');
  const [stickVisual, setStickVisual] = useState<FloatingStickVisual | null>(null);

  const [affinityMap, setAffinityMap] = useState<Record<string, number>>(() => loadAffinityMap());

  // Active Dialogue / Classroom Lesson / Toast Feedback
  const [dialogueStudentId, setDialogueStudentId] = useState<string | null>(null);
  const [lessonModalOpen, setLessonModalOpen] = useState<boolean>(false);
  const [lessonOutcome, setLessonOutcome] = useState<string | null>(null);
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

  // Active touch-drag joystick pointer state
  const dragStickRef = useRef<{
    pointerId: number;
    originX: number;
    originY: number;
  } | null>(null);

  const currentSlot = useMemo(() => getCurrentScheduleSlot(totalMinutes), [totalMinutes]);
  const dayPeriod = useMemo(() => getDayPeriod(totalMinutes), [totalMinutes]);
  const clockStr = useMemo(() => formatClock(totalMinutes), [totalMinutes]);

  const placements = useMemo(
    () => computeStudentPlacements(students, totalMinutes, gameDay, activeProtagonist.id),
    [students, totalMinutes, gameDay, activeProtagonist.id],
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

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Persist affinity map
  useEffect(() => {
    try {
      localStorage.setItem(AFFINITY_STORAGE_KEY, JSON.stringify(affinityMap));
    } catch {
      // Ignore storage quota errors
    }
  }, [affinityMap]);

  // Live in-game Tag Force clock progression
  useEffect(() => {
    if (!clockRunning || dialogueStudentId || lessonModalOpen) return;
    const id = window.setInterval(() => {
      setTotalMinutes((prev) => {
        const next = prev + 1;
        if (next >= 24 * 60) {
          onAdvanceGameDay();
          return 7 * 60;
        }
        return next;
      });
    }, 850);
    return () => clearInterval(id);
  }, [clockRunning, dialogueStudentId, lessonModalOpen, onAdvanceGameDay]);

  const handleAdvanceTime = useCallback(
    (deltaMin: number) => {
      setTotalMinutes((prev) => {
        const next = prev + deltaMin;
        if (next >= 24 * 60) {
          onAdvanceGameDay();
          return 7 * 60;
        }
        return next;
      });
      soundSynth.playClick();
    },
    [onAdvanceGameDay],
  );

  const handleJumpNextSlot = useCallback(() => {
    const idx = CLASS_SCHEDULE.findIndex((s) => s.id === currentSlot.id);
    if (idx >= 0 && idx < CLASS_SCHEDULE.length - 1) {
      setTotalMinutes(CLASS_SCHEDULE[idx + 1].startMinute + 5);
    } else {
      onAdvanceGameDay();
      setTotalMinutes(7 * 60);
    }
    soundSynth.playClick();
  }, [currentSlot.id, onAdvanceGameDay]);

  const handleSleepNextDay = useCallback(() => {
    onAdvanceGameDay();
    setTotalMinutes(7 * 60);
    showToast(`Novo dia iniciado (Dia ${gameDay + 1} · 07:00)! Energias restauradas.`);
    soundSynth.playClick();
  }, [gameDay, onAdvanceGameDay, showToast]);

  const enterExploreZone = useCallback((zone: ExplorableZoneId, customToast?: string) => {
    setActiveZoneId(zone);
    setSelectedLocId(zone);
    setViewMode('explore');
    setMapDrawerOpen(false);
    setDialogueStudentId(null);
    setLessonModalOpen(false);
    setLessonOutcome(null);
    if (customToast) showToast(customToast);
    soundSynth.playClick();
  }, [showToast]);

  /**
   * 1-Click Direct Entry into ANY Island Location!
   * Clicking a pin OR tapping a 3D building on the Island immediately takes Pedro there!
   */
  const handleDirectEnterLocation = useCallback(
    (locId: CampusLocationId) => {
      const loc = getLocationById(locId);
      setSelectedLocId(locId);
      if (loc.explorable3D) {
        enterExploreZone(
          loc.exploreZoneId,
          `Entrou em ${loc.shortName} com ${protagonistShortName}!`,
        );
      } else if (locId === 'arena_estadio') {
        const opp =
          placementsByLocation.arena_estadio[0]?.student ||
          students.find((s) => s.id !== activeProtagonist.id) ||
          students[1];
        soundSynth.playClick();
        onStartCampusDuel(opp.id, loc.duelArenaId);
      } else {
        enterExploreZone(
          loc.exploreZoneId,
          `${loc.shortName} · Explorando acesso em ${getLocationById(loc.exploreZoneId).shortName}`,
        );
      }
    },
    [
      activeProtagonist.id,
      enterExploreZone,
      onStartCampusDuel,
      placementsByLocation.arena_estadio,
      protagonistShortName,
      students,
    ],
  );

  const handleDirectEnterRef = useRef(handleDirectEnterLocation);
  handleDirectEnterRef.current = handleDirectEnterLocation;

  const openIslandMap = useCallback(() => {
    setViewMode('island_map');
    setMapDrawerOpen(false);
    setDialogueStudentId(null);
    setLessonModalOpen(false);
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
        setDialogueStudentId(interaction.studentId);
        return;
      }

      const act = interaction.hotspotAction;
      if (act === 'attend_class') {
        if (currentSlot.isClass) {
          setLessonOutcome(null);
          setLessonModalOpen(true);
        } else {
          onRewardPedro(25, 18, 'inteligencia');
          handleAdvanceTime(25);
          showToast(`${protagonistShortName} revisou as anotações na lousa! (+25 XP · Inteligência)`);
        }
      } else if (act === 'go_courtyard') {
        enterExploreZone('patio_central');
      } else if (act === 'go_classroom') {
        enterExploreZone('sala_aula');
      } else if (act === 'go_city') {
        enterExploreZone('cidade_ilha');
      } else if (act === 'go_dorm') {
        enterExploreZone('dormitorio_alfa');
      } else if (act === 'open_map') {
        openIslandMap();
      } else if (act === 'sleep_next_day') {
        handleSleepNextDay();
      } else if (act === 'study_desk') {
        onRewardPedro(35, 28, 'inteligencia');
        handleAdvanceTime(30);
        showToast(
          `${protagonistShortName} estudou Estratégia & ${protagonistPower.name} na escrivaninha! (+35 XP)`,
        );
      } else if (act === 'start_arena_duel') {
        const opp =
          placementsByLocation.arena_estadio[0]?.student ||
          students.find((s) => s.id !== activeProtagonist.id) ||
          students[1];
        onStartCampusDuel(opp.id, 'grand_tournament');
      }
    },
    [
      activeProtagonist.id,
      currentSlot.isClass,
      enterExploreZone,
      handleAdvanceTime,
      handleSleepNextDay,
      onRewardPedro,
      onStartCampusDuel,
      openIslandMap,
      placementsByLocation.arena_estadio,
      protagonistPower.name,
      protagonistShortName,
      showToast,
      students,
    ],
  );

  const executeInteractionRef = useRef(executeInteraction);
  executeInteractionRef.current = executeInteraction;

  // Mount Three.js Campus & Island Explorer Engine whenever the Story Mode protagonist changes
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
    // Intentionally rebuild only when protagonist identity/visual/power changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProtagonist.id, activeProtagonist.powerId, activeProtagonist.visual]);

  // Keep engine synced with portrait-rotated mobile landscape state
  useEffect(() => {
    engineRef.current?.setLandscapeForced(isLandscapeForced);
  }, [isLandscapeForced]);

  // Sync View Mode & Active Zone
  useEffect(() => {
    engineRef.current?.setModeAndZone(viewMode, activeZoneId);
  }, [viewMode, activeZoneId]);

  // Sync Clock, Schedule & Student Placements
  useEffect(() => {
    engineRef.current?.syncWorldState(
      totalMinutes,
      currentSlot.title,
      currentSlot.professor,
      currentSlot.isClass,
      placements,
    );
  }, [totalMinutes, currentSlot, placements]);

  // Freeze Pedro movement during dialogue or lesson overlay
  useEffect(() => {
    const frozen = Boolean(dialogueStudentId || lessonModalOpen || showSchedule);
    engineRef.current?.setDialogueFreeze(frozen);
    if (frozen) {
      dragStickRef.current = null;
      setStickVisual(null);
    }
  }, [dialogueStudentId, lessonModalOpen, showSchedule]);

  // Shortcut 'M' toggles Island Map <-> Exploration cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogueStudentId || lessonModalOpen) return;
      if (e.code === 'KeyM') {
        setViewMode((prev) => (prev === 'island_map' ? 'explore' : 'island_map'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialogueStudentId, lessonModalOpen]);

  // Helper: converts physical pointer (clientX, clientY) into local visual coordinates inside modalRootRef
  // (works 100% accurately both normally and inside CSS .landscape-rotated!)
  const getLocalPointerPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = modalRootRef.current;
      if (!el) return { x: clientX, y: clientY };
      const rect = el.getBoundingClientRect();
      if (isLandscapeForced) {
        return {
          x: clientY - rect.top,
          y: rect.right - clientX,
        };
      }
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    },
    [isLandscapeForced],
  );

  // Floating Touch-Drag Analog Stick Handlers (Left half of screen in Explore mode!)
  const handleDragPadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dialogueStudentId || lessonModalOpen || showSchedule) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const local = getLocalPointerPos(e.clientX, e.clientY);
    dragStickRef.current = {
      pointerId: e.pointerId,
      originX: local.x,
      originY: local.y,
    };
    setStickVisual({
      originX: local.x,
      originY: local.y,
      dx: 0,
      dy: 0,
      sprinting: false,
    });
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
    setStickVisual({
      originX: st.originX,
      originY: st.originY,
      dx: normX * maxR,
      dy: normY * maxR,
      sprinting,
    });
  };

  const handleDragPadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStickRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStickRef.current = null;
    setStickVisual(null);
    engineRef.current?.setTouchMoveVector(0, 0, false);
  };

  const selectedLocation = useMemo(() => getLocationById(selectedLocId), [selectedLocId]);
  const selectedLocStudents = placementsByLocation[selectedLocId] || [];

  const dialogueStudent = useMemo(
    () => (dialogueStudentId ? students.find((s) => s.id === dialogueStudentId) || null : null),
    [dialogueStudentId, students],
  );

  const handleIncreaseAffinity = (studentId: string) => {
    setAffinityMap((prev) => ({
      ...prev,
      [studentId]: Math.min(4, (prev[studentId] || 0) + 1),
    }));
    onRewardPedro(18, 10, 'disciplina');
    handleAdvanceTime(15);
    showToast('Afinidade com o colega aumentada! (+15 min)');
  };

  const handleSelectLessonChoice = (choiceIdx: number) => {
    const choice = currentSlot.lessonChoices[choiceIdx];
    if (!choice) return;
    onRewardPedro(choice.xpBonus, choice.powerXpBonus, currentSlot.focusStat);
    setLessonOutcome(choice.outcome);
    setTotalMinutes(currentSlot.endMinute + 2);
    soundSynth.playClick();
  };

  const PeriodIcon =
    dayPeriod === 'manha'
      ? Sunrise
      : dayPeriod === 'tarde'
      ? Sun
      : dayPeriod === 'entardecer'
      ? Sunset
      : Moon;

  const setTouchDir = (dx: number, dz: number) => {
    engineRef.current?.setTouchMoveVector(dx, dz, false);
  };

  return (
    <div
      ref={modalRootRef}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#0a101b] text-slate-100 select-none"
    >
      {/* FULL-SCREEN ISOLATED 3D WEBGL CANVAS */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* FLOATING TOUCH-DRAG ANALOG JOYSTICK ZONE (Left 52% of screen in Explore Mode!) */}
      {viewMode === 'explore' &&
        controlMode === 'drag' &&
        !dialogueStudent &&
        !lessonModalOpen &&
        !showSchedule && (
          <div
            onPointerDown={handleDragPadDown}
            onPointerMove={handleDragPadMove}
            onPointerUp={handleDragPadUp}
            onPointerCancel={handleDragPadUp}
            className="absolute top-10 bottom-10 left-0 z-10 w-[52%] touch-none"
            aria-label="Área de arrastar para mover Pedro"
          >
            {/* Subtle unobtrusive hint when idle */}
            {!stickVisual && (
              <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1 bg-[#0b1322]/75 px-2 py-1 text-[10px] text-slate-300 border border-slate-700/60">
                <Hand className="h-3 w-3 text-amber-300" />
                <span>Arraste aqui para andar</span>
              </div>
            )}
          </div>
        )}

      {/* VISUAL ANALOG STICK RING & KNOB (Only visible while finger/pointer is dragging!) */}
      {stickVisual && viewMode === 'explore' && (
        <div
          style={{
            left: `${stickVisual.originX}px`,
            top: `${stickVisual.originY}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-none absolute z-20 flex h-24 w-24 items-center justify-center rounded-full border-2 border-sky-400/75 bg-[#0b1426]/45"
        >
          <div
            style={{
              transform: `translate(${stickVisual.dx}px, ${stickVisual.dy}px)`,
            }}
            className={`h-10 w-10 rounded-full border-2 shadow-lg ${
              stickVisual.sprinting
                ? 'border-amber-200 bg-amber-400/90'
                : 'border-sky-100 bg-sky-400/85'
            }`}
          />
        </div>
      )}

      {/* ULTRA-CLEAN 1-TAP ISLAND MAP PINS (Click any pin -> enters immediately!) */}
      {viewMode === 'island_map' && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {snapshot.islandPins.map((pin) => {
            if (!pin.visible) return null;
            const loc = getLocationById(pin.locationId);
            const occupants = placementsByLocation[pin.locationId] || [];
            const isSelected = selectedLocId === pin.locationId;
            const isClassHere = currentSlot.isClass && currentSlot.locationId === pin.locationId;
            return (
              <button
                key={pin.locationId}
                onClick={() => handleDirectEnterLocation(pin.locationId)}
                style={{
                  left: `${pin.x * 100}%`,
                  top: `${pin.y * 100}%`,
                  transform: 'translate(-50%, -100%)',
                }}
                title={`Clique para entrar em ${loc.name}`}
                className={`pointer-events-auto absolute flex flex-col items-center transition-transform ${
                  isSelected ? 'z-20' : 'z-10 hover:z-20 hover:scale-105'
                }`}
              >
                <div
                  className={`flex items-center gap-1 border px-1.5 py-0.5 text-left shadow-md ${
                    isClassHere
                      ? 'border-amber-300 bg-[#0d182b]/95 text-white'
                      : 'border-slate-600/90 bg-[#0b1322]/90 text-slate-100 hover:border-sky-400'
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 shrink-0"
                    style={{ backgroundColor: loc.accentHex }}
                  />
                  <span className="font-display text-[10px] font-bold whitespace-nowrap sm:text-[11px]">
                    {loc.shortName}
                  </span>
                  {isClassHere && (
                    <span className="bg-amber-400 px-1 text-[8px] font-extrabold text-slate-950">
                      AULA
                    </span>
                  )}
                  <span className="font-mono-num text-[10px] text-sky-300">
                    {occupants.length}
                  </span>
                </div>
                <div
                  className="h-1.5 w-0.5"
                  style={{ backgroundColor: isClassHere ? '#fcd34d' : loc.accentHex }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* FLOATING 3D ENTITY & HOTSPOT LABELS (Explore Mode with Pedro) */}
      {viewMode === 'explore' && !dialogueStudent && !lessonModalOpen && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {snapshot.entityTags.map((tag) => {
            if (!tag.visible) return null;
            return (
              <button
                key={`${tag.kind}_${tag.id}`}
                onClick={() => {
                  if (tag.kind === 'npc') {
                    setDialogueStudentId(tag.id);
                    soundSynth.playClick();
                  } else {
                    const hs = snapshot.nearest && snapshot.nearest.id === tag.id
                      ? snapshot.nearest
                      : null;
                    if (hs) {
                      executeInteraction(hs);
                    } else if (tag.id === 'chalkboard_class') {
                      executeInteraction({
                        kind: 'hotspot',
                        id: tag.id,
                        label: tag.label,
                        sublabel: '',
                        hotspotAction: 'attend_class',
                      });
                    } else if (tag.id === 'exit_courtyard' || tag.id === 'city_to_courtyard' || tag.id === 'dorm_exit') {
                      enterExploreZone('patio_central');
                    } else if (tag.id === 'enter_classroom') {
                      enterExploreZone('sala_aula');
                    } else if (tag.id === 'walk_to_city') {
                      enterExploreZone('cidade_ilha');
                    } else if (tag.id === 'walk_to_dorm') {
                      enterExploreZone('dormitorio_alfa');
                    } else if (tag.id === 'open_island_map' || tag.id === 'city_open_map') {
                      openIslandMap();
                    } else if (tag.id === 'sleep_bed') {
                      handleSleepNextDay();
                    } else if (tag.id === 'study_physics') {
                      executeInteraction({
                        kind: 'hotspot',
                        id: tag.id,
                        label: tag.label,
                        sublabel: '',
                        hotspotAction: 'study_desk',
                      });
                    }
                  }
                }}
                style={{
                  left: `${tag.x * 100}%`,
                  top: `${tag.y * 100}%`,
                  transform: 'translate(-50%, -100%)',
                }}
                className={`pointer-events-auto absolute border px-1.5 py-0.5 text-[10px] font-semibold shadow transition-colors whitespace-nowrap ${
                  tag.isNearest
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : tag.kind === 'hotspot'
                    ? 'border-amber-500/75 bg-[#121a29]/90 text-amber-200 hover:bg-amber-500 hover:text-slate-950'
                    : 'border-slate-600/80 bg-[#0d1420]/85 text-slate-100 hover:border-sky-400'
                }`}
              >
                {tag.sublabel ? `${tag.sublabel} ` : ''}
                {tag.label}
                {tag.isNearest ? ' · Toque' : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* SLIM SINGLE-ROW TOP TAG FORCE BAR (Never wraps on mobile landscape!) */}
      <header className="relative z-20 flex h-10 shrink-0 items-center justify-between gap-1.5 overflow-x-auto border-b border-sky-900/80 bg-[#0b1322]/94 px-2 shadow-md">
        {/* Left: Compact Mode Toggle */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex items-center border border-slate-700 bg-[#121c2e]">
            <button
              onClick={openIslandMap}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                viewMode === 'island_map'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              Mapa
            </button>
            <button
              onClick={() => enterExploreZone(activeZoneId)}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                viewMode === 'explore'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <GraduationCap className="h-3 w-3" />
              {protagonistShortName} 3D
            </button>
          </div>

          {customHero && (
            <div className="flex items-center border border-amber-500/40 bg-[#121c2e]">
              <button
                type="button"
                onClick={() => {
                  if (activeProtagonist.id !== 'pedro_azevedo') {
                    setDialogueStudentId(null);
                    onChangeStoryProtagonist('pedro_azevedo');
                    showToast('Protagonista alterado para Pedro L!');
                    soundSynth.playClick();
                  }
                }}
                className={`px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                  activeProtagonist.id === 'pedro_azevedo'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Pedro L
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeProtagonist.id !== customHero.id) {
                    setDialogueStudentId(null);
                    onChangeStoryProtagonist(customHero.id);
                    showToast(`Protagonista alterado para ${customHero.name}!`);
                    soundSynth.playClick();
                  }
                }}
                className={`max-w-[96px] truncate px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                  activeProtagonist.id === customHero.id
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-emerald-200 hover:text-white'
                }`}
                title={`Explorar e duelar como ${customHero.name}`}
              >
                {customHero.name}
              </button>
            </div>
          )}

          <span className="hidden items-center gap-1 text-[11px] font-semibold text-sky-200 md:flex whitespace-nowrap">
            <Compass className="h-3.5 w-3.5 text-sky-400" />
            {viewMode === 'island_map'
              ? 'Toque em qualquer local para entrar'
              : getLocationById(activeZoneId).shortName}
          </span>
        </div>

        {/* Center: Compact Clock + Time Controls */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="flex items-center gap-1.5 border border-amber-500/45 bg-[#101a2d] px-2 py-0.5 text-[11px] whitespace-nowrap">
            <PeriodIcon className="h-3 w-3 text-amber-300" />
            <span className="font-mono-num font-bold text-amber-300">
              D{gameDay} {getWeekdayLabel(gameDay)}
            </span>
            <span className="font-mono-num font-extrabold text-white">{clockStr}</span>
            <span className="hidden text-slate-400 sm:inline">· {getDayPeriodLabel(dayPeriod)}</span>
          </div>

          <button
            onClick={() => setClockRunning((r) => !r)}
            title={clockRunning ? 'Pausar relógio' : 'Retomar relógio'}
            className="border border-slate-700 bg-[#121c2e] p-1 text-slate-200 hover:border-sky-400"
          >
            {clockRunning ? (
              <Pause className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3 text-emerald-400" />
            )}
          </button>
          <button
            onClick={() => handleAdvanceTime(30)}
            className="border border-slate-700 bg-[#121c2e] px-1.5 py-0.5 font-mono-num text-[11px] text-slate-200 hover:border-amber-400 whitespace-nowrap"
          >
            +30m
          </button>
          <button
            onClick={handleJumpNextSlot}
            title="Próximo horário"
            className="border border-slate-700 bg-[#121c2e] p-1 text-amber-200 hover:border-amber-400"
          >
            <FastForward className="h-3 w-3" />
          </button>
        </div>

        {/* Right: Schedule & Exit */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => setShowSchedule((v) => !v)}
            className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              showSchedule
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-[#121c2e] text-slate-200 hover:border-sky-400'
            }`}
          >
            <CalendarClock className="h-3 w-3" />
            Horários
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500 whitespace-nowrap"
          >
            <X className="h-3 w-3" />
            Lutas
          </button>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="pointer-events-none absolute top-12 left-1/2 z-30 -translate-x-1/2 border border-amber-400 bg-[#0d1626]/95 px-3 py-1 text-[11px] font-semibold text-amber-200 shadow-xl whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* ISLAND MAP: COLLAPSIBLE BOTTOM DRAWER (Starts Collapsed so 3D Island is Unobstructed!) */}
      {viewMode === 'island_map' && !dialogueStudent && (
        <div className="pointer-events-none absolute right-2 bottom-0 left-2 z-20 flex flex-col items-center">
          {/* Pull-up / Push-down Handle */}
          <button
            onClick={() => setMapDrawerOpen((v) => !v)}
            className="pointer-events-auto flex items-center gap-1.5 border border-b-0 border-sky-600/80 bg-[#0b1322]/95 px-3 py-1 text-[11px] font-bold text-amber-200 shadow-lg hover:text-white whitespace-nowrap"
          >
            {mapDrawerOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Descer Painel
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Locais & Alunos · {currentSlot.shortTitle}
              </>
            )}
          </button>

          {mapDrawerOpen && (
            <div className="pointer-events-auto w-full max-w-4xl border border-b-0 border-sky-700/80 bg-[#0b1322]/96 p-2.5 shadow-2xl">
              {/* Compact Horizontal Location Strip */}
              <div className="flex items-center gap-1 overflow-x-auto pb-2">
                {ISLAND_LOCATIONS.map((loc) => {
                  const cnt = (placementsByLocation[loc.id] || []).length;
                  const active = loc.id === selectedLocId;
                  return (
                    <button
                      key={loc.id}
                      onClick={() => {
                        setSelectedLocId(loc.id);
                        engineRef.current?.focusIslandLocation(loc.id);
                      }}
                      className={`flex shrink-0 items-center gap-1 border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : 'border-slate-700 bg-[#131e31] text-slate-300 hover:border-sky-400'
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2"
                        style={{ backgroundColor: loc.accentHex }}
                      />
                      <span>{loc.shortName}</span>
                      <span className="font-mono-num text-[10px] text-sky-300">{cnt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Location Students (Horizontal Scroll - Never tall!) + Direct Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
                <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                  {selectedLocStudents.length === 0 ? (
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      Nenhum aluno em {selectedLocation.shortName} às {clockStr}.
                    </span>
                  ) : (
                    selectedLocStudents.map((p) => (
                      <button
                        key={p.student.id}
                        onClick={() => {
                          setDialogueStudentId(p.student.id);
                          soundSynth.playClick();
                        }}
                        className="flex shrink-0 items-center gap-1 border border-slate-700 bg-[#131e31] px-2 py-1 text-[11px] text-slate-200 hover:border-amber-400 whitespace-nowrap"
                      >
                        <Users className="h-3 w-3 text-sky-400" />
                        <span className="font-semibold">{p.student.name}</span>
                        <span className="font-mono-num text-[10px] text-amber-300">
                          Nv.{p.student.level}
                        </span>
                      </button>
                    ))
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => handleDirectEnterLocation(selectedLocation.id)}
                    className="flex items-center gap-1 bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    Entrar ({selectedLocation.shortName})
                  </button>
                  <button
                    onClick={() => {
                      const targetOpp =
                        selectedLocStudents[0]?.student ||
                        students.find((s) => s.id !== 'pedro_azevedo') ||
                        students[1];
                      onStartCampusDuel(targetOpp.id, selectedLocation.duelArenaId);
                    }}
                    className="flex items-center gap-1 border border-sky-500/80 bg-sky-600/25 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:bg-sky-600/40 whitespace-nowrap"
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

      {/* EXPLORE MODE: PROXIMITY ACTION PROMPT + OPTIONAL D-PAD + COLLAPSIBLE BOTTOM BAR */}
      {viewMode === 'explore' && !dialogueStudent && !lessonModalOpen && (
        <>
          {/* Proximity Interact Prompt (Right side / bottom-right so it never blocks touch-drag left side!) */}
          {snapshot.nearest && (
            <div className="pointer-events-auto absolute right-3 bottom-14 z-20">
              <button
                onClick={() => executeInteraction(snapshot.nearest)}
                className="flex items-center gap-2 border-2 border-amber-300 bg-[#0d1729]/95 px-3 py-1.5 text-left shadow-2xl transition-colors hover:bg-[#172846]"
              >
                <span className="bg-amber-400 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-slate-950">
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

          {/* Optional Classic Button D-Pad (ONLY when user switches from Drag to D-Pad!) */}
          {controlMode === 'dpad' && (
            <div className="pointer-events-auto absolute bottom-12 left-3 z-20 grid grid-cols-3 gap-1">
              <div />
              <button
                onPointerDown={() => setTouchDir(0, -1)}
                onPointerUp={() => setTouchDir(0, 0)}
                onPointerLeave={() => setTouchDir(0, 0)}
                className="flex h-10 w-10 items-center justify-center border border-slate-600 bg-[#0e1726]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Andar para frente"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div />
              <button
                onPointerDown={() => setTouchDir(-1, 0)}
                onPointerUp={() => setTouchDir(0, 0)}
                onPointerLeave={() => setTouchDir(0, 0)}
                className="flex h-10 w-10 items-center justify-center border border-slate-600 bg-[#0e1726]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Andar para esquerda"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onPointerDown={() => setTouchDir(0, 1)}
                onPointerUp={() => setTouchDir(0, 0)}
                onPointerLeave={() => setTouchDir(0, 0)}
                className="flex h-10 w-10 items-center justify-center border border-slate-600 bg-[#0e1726]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Andar para trás"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <button
                onPointerDown={() => setTouchDir(1, 0)}
                onPointerUp={() => setTouchDir(0, 0)}
                onPointerLeave={() => setTouchDir(0, 0)}
                className="flex h-10 w-10 items-center justify-center border border-slate-600 bg-[#0e1726]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Andar para direita"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Collapsible Bottom Exploration Dock */}
          <div className="pointer-events-none absolute right-2 bottom-0 left-2 z-20 flex flex-col items-center">
            <button
              onClick={() => setExploreBarCollapsed((v) => !v)}
              className="pointer-events-auto flex items-center gap-1 border border-b-0 border-slate-700 bg-[#0b1322]/92 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:text-amber-300 whitespace-nowrap"
            >
              {exploreBarCollapsed ? (
                <>
                  <ChevronUp className="h-3 w-3" /> Mostrar Locais & Controles
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3" /> Descer Barra
                </>
              )}
            </button>

            {!exploreBarCollapsed && (
              <div className="pointer-events-auto flex w-full max-w-4xl items-center justify-between gap-1.5 overflow-x-auto border border-b-0 border-slate-700/90 bg-[#0b1322]/94 px-2 py-1 text-[11px] shadow-xl">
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
                      onClick={() => enterExploreZone(zId)}
                      className={`border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        activeZoneId === zId
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-[#131d2f] text-slate-200 hover:border-sky-400'
                      }`}
                    >
                      {zLabel}
                    </button>
                  ))}
                  {activeZoneId === 'sala_aula' && currentSlot.isClass && (
                    <button
                      onClick={() => {
                        setLessonOutcome(null);
                        setLessonModalOpen(true);
                      }}
                      className="flex items-center gap-1 border border-emerald-400 bg-emerald-600/30 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-600/50 whitespace-nowrap"
                    >
                      <BookOpen className="h-3 w-3" />
                      Assistir Aula
                    </button>
                  )}
                </div>

                {/* Toggle Touch-Drag Analog vs Classic D-Pad */}
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => {
                      setControlMode((m) => (m === 'drag' ? 'dpad' : 'drag'));
                      engineRef.current?.setTouchMoveVector(0, 0, false);
                      setStickVisual(null);
                    }}
                    className="flex items-center gap-1 border border-sky-500/70 bg-sky-600/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-600/35 whitespace-nowrap"
                  >
                    {controlMode === 'drag' ? (
                      <>
                        <Hand className="h-3 w-3 text-amber-300" />
                        Andar: Arrastar
                      </>
                    ) : (
                      <>
                        <Gamepad2 className="h-3 w-3 text-amber-300" />
                        Andar: Botões
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAG FORCE VISUAL-NOVEL DIALOGUE BOX */}
      {dialogueStudent && (
        <div className="pointer-events-auto absolute right-3 bottom-3 left-3 z-30 mx-auto max-w-2xl border-2 border-sky-400/90 bg-[#0b1426]/96 p-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-amber-300">
                {dialogueStudent.name}
              </span>
              <span className="text-[11px] text-slate-400">
                · {dialogueStudent.role || 'Aluno'} · Nv.{dialogueStudent.level} ·{' '}
                {getPowerById(dialogueStudent.powerId).name}
              </span>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-3 w-3 ${
                      i < (affinityMap[dialogueStudent.id] || 0)
                        ? 'fill-rose-500 text-rose-400'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
            <button
              onClick={() => setDialogueStudentId(null)}
              className="border border-slate-600 bg-[#142038] px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
            >
              Fechar
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-100 sm:text-sm">
            “
            {getStudentDialogue(
              dialogueStudent,
              getPowerById(dialogueStudent.powerId).name,
              viewMode === 'explore' ? activeZoneId : selectedLocId,
              dayPeriod,
              affinityMap[dialogueStudent.id] || 0,
              currentSlot.isClass,
              activeProtagonist.name,
              protagonistPower.name,
            )}
            ”
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={() => handleIncreaseAffinity(dialogueStudent.id)}
              className="flex items-center gap-1 border border-sky-500/80 bg-sky-600/25 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-600/45"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Conversar (+Afinidade)
            </button>
            <button
              onClick={() => {
                const arenaId = getLocationById(
                  viewMode === 'explore' ? activeZoneId : selectedLocId,
                ).duelArenaId;
                onStartCampusDuel(dialogueStudent.id, arenaId);
              }}
              className="flex items-center gap-1 bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Swords className="h-3.5 w-3.5" />
              Duelo 3D ({protagonistShortName} vs {dialogueStudent.name.split(' ')[0]})
            </button>
          </div>
        </div>
      )}

      {/* INTERACTIVE CLASSROOM LESSON MODAL (Tag Force Class Attendance!) */}
      {lessonModalOpen && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-3">
          <div className="w-full max-w-lg border-2 border-emerald-400/80 bg-[#0d1824] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <div>
                <div className="text-[11px] font-semibold text-emerald-300">
                  SALA DE AULA · {clockStr} · {currentSlot.professor}
                </div>
                <h3 className="font-display text-sm font-bold text-white sm:text-base">
                  {currentSlot.title}
                </h3>
              </div>
              <button
                onClick={() => setLessonModalOpen(false)}
                className="border border-slate-600 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
              >
                Sair
              </button>
            </div>

            {lessonOutcome ? (
              <div className="mt-3 space-y-3">
                <p className="border border-emerald-500/50 bg-emerald-950/40 p-2.5 text-xs text-emerald-100 sm:text-sm">
                  {lessonOutcome}
                </p>
                <div className="flex items-center justify-between gap-2 text-xs text-amber-300">
                  <span>{protagonistShortName} concluiu a aula e ganhou XP!</span>
                  <button
                    onClick={() => setLessonModalOpen(false)}
                    className="bg-amber-500 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs text-slate-200 sm:text-sm">{currentSlot.lessonPrompt}</p>
                <div className="space-y-1.5">
                  {currentSlot.lessonChoices.map((ch, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectLessonChoice(idx)}
                      className="flex w-full items-center justify-between border border-slate-700 bg-[#132236] px-3 py-2 text-left text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400 hover:bg-[#1a2e49]"
                    >
                      <span>{ch.label}</span>
                      <span className="ml-2 shrink-0 font-mono-num text-emerald-300">
                        +{ch.xpBonus} XP
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CLASS SCHEDULE DRAWER */}
      {showSchedule && (
        <div
          onClick={() => setShowSchedule(false)}
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86%] w-full max-w-2xl flex-col border border-sky-700 bg-[#0b1424] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
              <h3 className="font-display text-sm font-bold text-amber-300">
                Horários da Ilha & Aulas — Dia {gameDay} ({getWeekdayLabel(gameDay)})
              </h3>
              <button
                onClick={() => setShowSchedule(false)}
                className="border border-slate-700 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
              >
                Fechar
              </button>
            </div>
            <div className="flex-1 divide-y divide-slate-800 overflow-y-auto p-2">
              {CLASS_SCHEDULE.map((slot) => {
                const isNow = slot.id === currentSlot.id;
                return (
                  <div
                    key={slot.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 text-xs ${
                      isNow ? 'bg-amber-500/15 text-white' : 'text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num font-bold text-sky-300">
                          {formatClock(slot.startMinute)}–{formatClock(slot.endMinute)}
                        </span>
                        <span className="font-display font-bold text-white">{slot.title}</span>
                        {isNow && (
                          <span className="bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                            AGORA
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{slot.description}</p>
                    </div>
                    <button
                      onClick={() => {
                        setTotalMinutes(slot.startMinute + 5);
                        setShowSchedule(false);
                        soundSynth.playClick();
                      }}
                      className="shrink-0 border border-slate-700 bg-[#132035] px-2 py-1 text-[11px] font-semibold text-amber-200 hover:border-amber-400 whitespace-nowrap"
                    >
                      Ir
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
