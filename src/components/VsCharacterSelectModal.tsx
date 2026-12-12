import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  MapPin,
  Shuffle,
  Swords,
  X,
} from 'lucide-react';
import { ArenaId, StudentRecord } from '../types/game';
import { getPowerById, getRarityMeta } from '../data/powersCatalog';
import { ARENA_LIST } from '../engine/arenaBuilder';
import { MenuShowcaseRenderer } from '../engine/menuShowcaseRenderer';
import { soundSynth } from '../engine/soundSynth';
import {
  getCharacterPortraitDataUrl,
  POWER_ARCHETYPE_LABELS,
} from '../utils/characterPortrait';
import { UI_VERSUS_BACKGROUNDS } from '../utils/uiAssets';
import { isMobileMenuViewport, useGamepadMenu } from '../utils/menuControls';

interface VsCharacterSelectModalProps {
  students: StudentRecord[];
  p1Id: string;
  p2Id: string;
  selectedArenaId: ArenaId;
  onSelectP1: (id: string) => void;
  onSelectP2: (id: string) => void;
  onChangeArena: (arenaId: ArenaId) => void;
  onRandomMatch: () => void;
  onStartDuel: (p1Id: string, p2Id: string, arenaId: ArenaId) => void;
  onBack: () => void;
}

const GRID_COLS = 10;

// Discreet floating combat sparks (14 max for smooth 60fps)
const VS_SPARKS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${i < 7 ? 4 + i * 6 : 56 + (i - 7) * 6}%`,
  top: `${14 + ((i * 21) % 62)}%`,
  size: 2.5 + (i % 3) * 1.5,
  duration: `${3.6 + (i % 4) * 0.9}s`,
  delay: `${-((i * 0.55) % 3.5)}s`,
  color: i < 7 ? '#00bfff' : '#ff1744',
}));

function getArenaThumbPath(arenaId: ArenaId): string {
  const map: Record<ArenaId, string> = {
    grand_tournament: '/assets/ui/arenas/grand_tournament_7d870fd6.png',
    industrial: '/assets/ui/arenas/industrial_3f1d1fcf.png',
    rooftop_academy: '/assets/ui/arenas/rooftop_academy_9df603c3.png',
    subterranean_ruins: '/assets/ui/arenas/subterranean_ruins_card.png',
    cidade_clandestina: '/assets/ui/arenas/cidade_clandestina_74f66269.png',
    campus_externo: '/assets/ui/arenas/campus_externo_ef3572ee.png',
    patio_escola: '/assets/ui/arenas/patio_escola_119444f4.png',
    floresta_ilha: '/assets/ui/arenas/floresta_ilha_5d7d0ad4.png',
    campo_treinamento: '/assets/ui/arenas/campo_treinamento_e54ebbf6.png',
    vulcao_ilha: '/assets/ui/arenas/vulcao_ilha_83c53ca2.png',
    cidade_destruida: '/assets/ui/arenas/cidade_destruida_a446cadf.png',
    cidade_metropole: '/assets/ui/arenas/cidade_metropole_2f31f394.png',
    dimensao_vazio: '/assets/ui/arenas/dimensao_vazio_d885bfc5.png',
    super_torneio: '/assets/ui/arenas/super_torneio_310ecb5b.png',
  };
  return map[arenaId] || '/assets/ui/arenas/patio_escola_119444f4.png';
}

export const VsCharacterSelectModal: React.FC<VsCharacterSelectModalProps> = ({
  students,
  p1Id,
  p2Id,
  selectedArenaId,
  onSelectP1,
  onSelectP2,
  onChangeArena,
  onStartDuel,
  onBack,
}) => {
  // Unified 40-character roster sorted by student number (NO fixed Equipe A / Equipe B!)
  const orderedRoster = useMemo(
    () => [...students].sort((a, b) => a.number - b.number),
    [students],
  );

  const byId = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    orderedRoster.forEach((s) => map.set(s.id, s));
    return map;
  }, [orderedRoster]);

  const [p1Locked, setP1Locked] = useState<boolean>(false);
  const [p2Locked, setP2Locked] = useState<boolean>(false);
  const [activeSlot, setActiveSlot] = useState<1 | 2>(1);
  const [cursorId, setCursorId] = useState<string>(p1Id || orderedRoster[0]?.id || '');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [arenaDrawerOpen, setArenaDrawerOpen] = useState<boolean>(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const showcaseRef = useRef<MenuShowcaseRenderer | null>(null);

  const p1 = byId.get(p1Id) || orderedRoster[0];
  const p2 = byId.get(p2Id) || orderedRoster[1] || orderedRoster[0];
  const p1Power = useMemo(() => getPowerById(p1.powerId), [p1.powerId]);
  const p2Power = useMemo(() => getPowerById(p2.powerId), [p2.powerId]);
  const p1Rarity = useMemo(() => getRarityMeta(p1Power.rarity), [p1Power.rarity]);
  const p2Rarity = useMemo(() => getRarityMeta(p2Power.rarity), [p2Power.rarity]);

  const inspected = useMemo(() => {
    const id = hoveredId || cursorId || (activeSlot === 1 ? p1.id : p2.id);
    return byId.get(id) || p1;
  }, [activeSlot, byId, cursorId, hoveredId, p1, p2]);

  const inspectedPower = useMemo(() => getPowerById(inspected.powerId), [inspected.powerId]);

  const selectedArena = useMemo(
    () => ARENA_LIST.find((a) => a.id === selectedArenaId) || ARENA_LIST[0],
    [selectedArenaId],
  );

  const canFight = Boolean(p1 && p2 && p1.id !== p2.id);

  // Desktop gets live 3D P1 & P2 stage; compact mobile uses lightweight Storm portrait stage (0 WebGL VRAM) with optional 3D toggle
  const [enable3dStage, setEnable3dStage] = useState<boolean>(() => !isMobileMenuViewport());
  const [rendererReady, setRendererReady] = useState<number>(0);

  useEffect(() => {
    if (!enable3dStage) {
      showcaseRef.current?.dispose();
      showcaseRef.current = null;
      return;
    }
    const el = stageRef.current;
    if (!el) return;
    let renderer: MenuShowcaseRenderer | null = null;
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        renderer = new MenuShowcaseRenderer(el, 'versus');
        renderer.setLightingColors('#00bfff', '#ff1744');
        showcaseRef.current = renderer;
        setRendererReady((n) => n + 1);
      } catch {
        showcaseRef.current = null;
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      renderer?.dispose();
      showcaseRef.current = null;
    };
  }, [enable3dStage]);

  // Update the 2 active 3D characters whenever P1 or P2 changes
  useEffect(() => {
    if (!enable3dStage) return;
    const renderer = showcaseRef.current;
    if (!renderer || !p1 || !p2) return;

    renderer.setSlotCharacter(0, p1, {
      pos: [-1.42, -0.06, 0.14],
      yaw: 0.56,
      entryOffsetX: -1.35,
      scale: 1.08,
      locked: p1Locked,
    });
    renderer.setSlotCharacter(1, p2, {
      pos: [1.42, -0.06, 0.14],
      yaw: -0.56,
      entryOffsetX: 1.35,
      scale: 1.08,
      locked: p2Locked,
    });
  }, [p1, p2, p1Locked, p2Locked, rendererReady, enable3dStage]);

  const cycleArena = useCallback(
    (dir: -1 | 1) => {
      const idx = ARENA_LIST.findIndex((a) => a.id === selectedArenaId);
      const next = (idx + dir + ARENA_LIST.length) % ARENA_LIST.length;
      soundSynth.playNav();
      onChangeArena(ARENA_LIST[next].id);
    },
    [onChangeArena, selectedArenaId],
  );

  const pickRandomMatchup = useCallback(() => {
    if (orderedRoster.length < 2) return;
    const i1 = Math.floor(Math.random() * orderedRoster.length);
    let i2 = Math.floor(Math.random() * orderedRoster.length);
    if (i2 === i1) i2 = (i1 + 1) % orderedRoster.length;
    const f1 = orderedRoster[i1];
    const f2 = orderedRoster[i2];
    const randArena = ARENA_LIST[Math.floor(Math.random() * ARENA_LIST.length)];
    soundSynth.playModeWhoosh();
    soundSynth.playConfirm();
    onSelectP1(f1.id);
    onSelectP2(f2.id);
    onChangeArena(randArena.id);
    setCursorId(f2.id);
    setP1Locked(true);
    setP2Locked(true);
    showcaseRef.current?.setSlotLocked(0, true);
    showcaseRef.current?.setSlotLocked(1, true);
  }, [onChangeArena, onSelectP1, onSelectP2, orderedRoster]);

  const launchBattle = useCallback(() => {
    if (!canFight) return;
    soundSynth.playBattleStart();
    onStartDuel(p1.id, p2.id, selectedArenaId);
  }, [canFight, onStartDuel, p1.id, p2.id, selectedArenaId]);

  // Select/lock portrait click or confirm
  const confirmCharacter = useCallback(
    (studentId: string) => {
      setCursorId(studentId);
      if (activeSlot === 1 && !p1Locked) {
        onSelectP1(studentId);
        setP1Locked(true);
        showcaseRef.current?.setSlotLocked(0, true);
        soundSynth.playConfirm();
        if (!p2Locked) {
          setActiveSlot(2);
          setCursorId(p2.id === studentId ? orderedRoster.find((s) => s.id !== studentId)?.id || p2.id : p2.id);
        }
        return;
      }

      if (activeSlot === 2 && !p2Locked) {
        if (studentId === p1.id) {
          // Prevent identical mirror crash — keep P2 distinct
          soundSynth.playCancel();
          return;
        }
        onSelectP2(studentId);
        setP2Locked(true);
        showcaseRef.current?.setSlotLocked(1, true);
        soundSynth.playConfirm();
        return;
      }

      // If both were already locked and player clicks a portrait, assign to active slot & re-lock cleanly
      if (activeSlot === 1) {
        if (studentId === p2.id) {
          soundSynth.playCancel();
          return;
        }
        onSelectP1(studentId);
        setP1Locked(true);
        showcaseRef.current?.setSlotLocked(0, true);
        soundSynth.playConfirm();
      } else {
        if (studentId === p1.id) {
          soundSynth.playCancel();
          return;
        }
        onSelectP2(studentId);
        setP2Locked(true);
        showcaseRef.current?.setSlotLocked(1, true);
        soundSynth.playConfirm();
      }
    },
    [activeSlot, onSelectP1, onSelectP2, orderedRoster, p1.id, p1Locked, p2.id, p2Locked],
  );

  // Move cursor across unified 10x4 grid and live-preview fighter in active unlocked slot
  const moveCursor = useCallback(
    (dRow: number, dCol: number) => {
      if (orderedRoster.length === 0) return;
      const idx = Math.max(0, orderedRoster.findIndex((s) => s.id === cursorId));
      const row = Math.floor(idx / GRID_COLS);
      const col = idx % GRID_COLS;
      const totalRows = Math.ceil(orderedRoster.length / GRID_COLS);
      const nextRow = (row + dRow + totalRows) % totalRows;
      const nextCol = (col + dCol + GRID_COLS) % GRID_COLS;
      const nextIdx = Math.min(orderedRoster.length - 1, nextRow * GRID_COLS + nextCol);
      const nextStudent = orderedRoster[nextIdx];
      if (!nextStudent) return;

      setCursorId(nextStudent.id);
      setHoveredId(null);
      soundSynth.playNav();

      if (activeSlot === 1 && !p1Locked && nextStudent.id !== p2.id) {
        onSelectP1(nextStudent.id);
      } else if (activeSlot === 2 && !p2Locked && nextStudent.id !== p1.id) {
        onSelectP2(nextStudent.id);
      }
    },
    [activeSlot, cursorId, onSelectP1, onSelectP2, orderedRoster, p1.id, p1Locked, p2.id, p2Locked],
  );

  const handleBackAction = useCallback(() => {
    if (arenaDrawerOpen) {
      soundSynth.playCancel();
      setArenaDrawerOpen(false);
      return;
    }
    if (p2Locked) {
      soundSynth.playCancel();
      setP2Locked(false);
      setActiveSlot(2);
      setCursorId(p2.id);
      showcaseRef.current?.setSlotLocked(1, false);
      return;
    }
    if (p1Locked) {
      soundSynth.playCancel();
      setP1Locked(false);
      setActiveSlot(1);
      setCursorId(p1.id);
      showcaseRef.current?.setSlotLocked(0, false);
      return;
    }
    soundSynth.playCancel();
    onBack();
  }, [arenaDrawerOpen, onBack, p1.id, p1Locked, p2.id, p2Locked]);

  const handleConfirmKey = useCallback(() => {
    if (arenaDrawerOpen) {
      soundSynth.playConfirm();
      setArenaDrawerOpen(false);
      return;
    }
    if (p1Locked && p2Locked) {
      launchBattle();
      return;
    }
    confirmCharacter(cursorId || (activeSlot === 1 ? p1.id : p2.id));
  }, [activeSlot, arenaDrawerOpen, confirmCharacter, cursorId, launchBattle, p1.id, p1Locked, p2.id, p2Locked]);

  // Keyboard controls (Arrows/WASD, Enter, Esc, F random, Q/E arena)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        handleBackAction();
      } else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        handleConfirmKey();
      } else if (k === 'f' || k === 'F') {
        e.preventDefault();
        pickRandomMatchup();
      } else if (k === 'q' || k === 'Q') {
        e.preventDefault();
        cycleArena(-1);
      } else if (k === 'e' || k === 'E') {
        e.preventDefault();
        cycleArena(1);
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        e.preventDefault();
        if (arenaDrawerOpen) cycleArena(1);
        else moveCursor(0, 1);
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        e.preventDefault();
        if (arenaDrawerOpen) cycleArena(-1);
        else moveCursor(0, -1);
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        e.preventDefault();
        if (!arenaDrawerOpen) moveCursor(1, 0);
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        if (!arenaDrawerOpen) moveCursor(-1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [arenaDrawerOpen, cycleArena, handleBackAction, handleConfirmKey, moveCursor, pickRandomMatchup]);

  // Gamepad API controls
  useGamepadMenu(true, {
    onUp: () => !arenaDrawerOpen && moveCursor(-1, 0),
    onDown: () => !arenaDrawerOpen && moveCursor(1, 0),
    onLeft: () => (arenaDrawerOpen ? cycleArena(-1) : moveCursor(0, -1)),
    onRight: () => (arenaDrawerOpen ? cycleArena(1) : moveCursor(0, 1)),
    onConfirm: handleConfirmKey,
    onBack: handleBackAction,
    onRandom: pickRandomMatchup,
    onPrevTab: () => cycleArena(-1),
    onNextTab: () => cycleArena(1),
  });

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    setParallax({ x: nx, y: ny });
    showcaseRef.current?.setPointerParallax(nx, ny);
  }, []);

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-[#06080f] text-slate-100 select-none"
    >
      {/* LAYER 0: CINEMATIC ACADEMIA NEXUS PNG BACKGROUND WITH SLOW MOTION & PARALLAX */}
      <div
        className="pointer-events-none absolute -inset-4 z-0 overflow-hidden"
        style={{
          transform: `translate3d(${(-parallax.x * 10).toFixed(1)}px, ${(-parallax.y * 6).toFixed(1)}px, 0)`,
          transition: 'transform 180ms ease-out',
        }}
      >
        <img
          src={UI_VERSUS_BACKGROUNDS.courtyard}
          alt="Academia Nexus"
          className="mode-background h-full w-full object-cover object-center opacity-70"
        />
      </div>

      {/* LAYER 1: ELECTRIC BLUE (P1) VS CRIMSON (P2) ENERGY SPLIT + READABILITY SCRIMS */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(circle at 18% 42%, rgba(0,191,255,0.28) 0%, transparent 46%), radial-gradient(circle at 82% 42%, rgba(255,23,68,0.28) 0%, transparent 46%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[#060912]/88 via-[#070a14]/25 to-[#05070e]/96" />

      {/* LAYER 2: REAL-TIME 3D FIGHTER SHOWCASE (DESKTOP) OR ANIME HERO PORTRAIT STAGE (MOBILE) */}
      {enable3dStage ? (
        <div
          ref={stageRef}
          className="pointer-events-none absolute inset-x-0 top-6 bottom-[36%] z-[4] sm:top-8 sm:bottom-[34%]"
        />
      ) : (
        <div className="pointer-events-none absolute inset-x-4 top-10 bottom-[42%] z-[4] flex items-center justify-between px-2">
          <div
            key={`p1-hero-${p1.id}`}
            className="fighter-left relative h-full max-h-[150px] w-[124px] -skew-x-8 overflow-hidden border-2 border-[#00bfff] bg-[#081326] shadow-[0_0_24px_rgba(0,191,255,0.5)]"
          >
            <img
              src={getCharacterPortraitDataUrl(p1, p1Power)}
              alt={p1.name}
              decoding="async"
              className="h-full w-full skew-x-8 scale-110 object-cover object-top"
            />
          </div>
          <div
            key={`p2-hero-${p2.id}`}
            className="fighter-right relative h-full max-h-[150px] w-[124px] skew-x-8 overflow-hidden border-2 border-[#ff1744] bg-[#210912] shadow-[0_0_24px_rgba(255,23,68,0.5)]"
          >
            <img
              src={getCharacterPortraitDataUrl(p2, p2Power)}
              alt={p2.name}
              decoding="async"
              className="h-full w-full -skew-x-8 scale-110 object-cover object-top"
            />
          </div>
        </div>
      )}

      {/* LAYER 3: LIGHTWEIGHT DUAL-COLOR FLOATING SPARKS (CAPPED ON MOBILE) */}
      <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
        {(enable3dStage ? VS_SPARKS : VS_SPARKS.slice(0, 6)).map((sp) => (
          <span
            key={sp.id}
            className="menu-particle absolute rounded-full"
            style={{
              left: sp.left,
              top: sp.top,
              width: `${sp.size}px`,
              height: `${sp.size}px`,
              backgroundColor: sp.color,
              boxShadow: `0 0 ${sp.size * 3.5}px ${sp.color}`,
              animationDuration: sp.duration,
              animationDelay: sp.delay,
            }}
          />
        ))}
      </div>

      {/* ========================================================================
          TOP HEADER BAR: JOGADOR 1 | ACADEMIA NEXUS CREST | JOGADOR 2
         ======================================================================== */}
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pt-2 pb-1 sm:px-6 sm:pt-2.5">
        {/* Back + P1 Slot Trigger */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBackAction}
            className="flex -skew-x-10 items-center gap-1 border border-white/20 bg-black/65 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-3.5 w-3.5 skew-x-10" />
            <span className="hidden skew-x-10 sm:inline">Voltar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playNav();
              setActiveSlot(1);
              setP1Locked(false);
              setCursorId(p1.id);
              showcaseRef.current?.setSlotLocked(0, false);
            }}
            className={`flex -skew-x-12 items-center gap-2 border-l-4 border-y border-r px-3 py-1 transition-all ${
              activeSlot === 1 && !p1Locked
                ? 'border-[#00bfff] bg-[#00bfff]/25 text-white shadow-[0_0_16px_rgba(0,191,255,0.4)]'
                : 'border-sky-500/40 bg-[#0b1324]/80 text-sky-200 hover:border-sky-400'
            }`}
          >
            <span className="skew-x-12 font-display text-xs font-black italic tracking-wider uppercase sm:text-sm">
              1P · Combatente 1
            </span>
            {p1Locked && <Lock className="h-3 w-3 skew-x-12 text-sky-300" />}
          </button>
        </div>

        {/* Center Crest */}
        <div className="hidden flex-col items-center text-center md:flex">
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] font-bold tracking-[0.22em] text-amber-300 uppercase">
              Academia Nexus · Combate Livre
            </span>
          </div>
        </div>

        {/* P2 Slot Trigger + Random Match */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundSynth.playNav();
              setActiveSlot(2);
              setP2Locked(false);
              setCursorId(p2.id);
              showcaseRef.current?.setSlotLocked(1, false);
            }}
            className={`flex -skew-x-12 items-center gap-2 border-r-4 border-y border-l px-3 py-1 transition-all ${
              activeSlot === 2 && !p2Locked
                ? 'border-[#ff1744] bg-[#ff1744]/25 text-white shadow-[0_0_16px_rgba(255,23,68,0.4)]'
                : 'border-rose-500/40 bg-[#1c0b14]/80 text-rose-200 hover:border-rose-400'
            }`}
          >
            {p2Locked && <Lock className="h-3 w-3 skew-x-12 text-rose-300" />}
            <span className="skew-x-12 font-display text-xs font-black italic tracking-wider uppercase sm:text-sm">
              2P · Combatente 2
            </span>
          </button>

          <button
            type="button"
            onClick={() => setEnable3dStage((v) => !v)}
            title="Alternar modelos 3D na seleção"
            className="flex -skew-x-10 items-center border border-white/25 bg-black/55 px-2 py-1 font-mono-num text-[10px] font-bold text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-200"
          >
            <span className="skew-x-10">{enable3dStage ? '3D' : '2D'}</span>
          </button>

          <button
            type="button"
            onClick={pickRandomMatchup}
            title="Sortear lutadores e arena (F)"
            className="flex -skew-x-10 items-center gap-1 border border-amber-400/55 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition-colors hover:bg-amber-400 hover:text-slate-950"
          >
            <Shuffle className="h-3.5 w-3.5 skew-x-10" />
            <span className="hidden skew-x-10 sm:inline">Aleatório</span>
          </button>
        </div>
      </header>

      {/* ========================================================================
          MIDDLE HERO STAGE: P1 INFO (LEFT) | VS + ARENA + START (CENTER) | P2 INFO (RIGHT)
         ======================================================================== */}
      <section className="relative z-10 flex min-h-0 flex-1 items-end justify-between px-3 pb-2 sm:px-6 sm:pb-3">
        {/* LEFT P1 FIGHTER CALLOUT */}
        <div
          key={`p1-info-${p1.id}`}
          className="fighter-left pointer-events-auto flex max-w-[34%] flex-col items-start gap-1"
        >
          <div className="flex items-center gap-1.5">
            <span className="bg-[#00bfff] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-slate-950">
              P1
            </span>
            <span className="font-mono-num text-[10px] font-bold text-sky-200">
              Nv.{p1.level} · Rank {p1.rank}
            </span>
            <span
              className="hidden border px-1.5 py-0.5 text-[9px] font-bold uppercase sm:inline"
              style={{ borderColor: p1Rarity.color, color: p1Rarity.color }}
            >
              {p1Rarity.rarity}
            </span>
            {p1Locked && (
              <span className="flex items-center gap-0.5 bg-sky-400/25 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-200 uppercase">
                <Check className="h-2.5 w-2.5" /> Pronto
              </span>
            )}
          </div>

          <h2 className="storm-brush-text truncate font-display text-lg leading-none font-black italic tracking-tight text-white sm:text-3xl lg:text-4xl">
            {p1.name}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 border-l-3 border-[#00bfff] bg-[#070d1c]/82 px-2 py-1 backdrop-blur-[2px]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: p1Power.colorHex, boxShadow: `0 0 8px ${p1Power.colorHex}` }}
            />
            <span className="truncate font-display text-[11px] font-bold text-white sm:text-xs">
              {p1Power.name}
            </span>
            <span className="hidden text-[10px] text-sky-300/90 sm:inline">
              · {POWER_ARCHETYPE_LABELS[p1Power.archetype]}
            </span>
          </div>
        </div>

        {/* CENTER: BLAZING VS EMBLEM + COMPACT ARENA 3D PICKER + START BATTLE */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5 sm:gap-2">
          <div className="vs-badge-pulse relative flex items-center justify-center">
            <span
              className="storm-brush-text bg-gradient-to-b from-amber-200 via-yellow-400 to-orange-600 bg-clip-text font-display text-3xl leading-none font-black italic tracking-tighter text-transparent sm:text-5xl"
              style={{ filter: 'drop-shadow(0 0 16px rgba(245,158,11,0.65))' }}
            >
              VS
            </span>
          </div>

          {/* Compact Arena 3D Picker Bar */}
          <div className="flex items-center gap-1 border border-white/20 bg-[#080d18]/88 px-1.5 py-1 shadow-lg">
            <button
              type="button"
              aria-label="Arena anterior"
              onClick={() => cycleArena(-1)}
              className="flex h-6 w-6 items-center justify-center text-slate-300 transition-colors hover:bg-white/10 hover:text-amber-300"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundSynth.playNav();
                setArenaDrawerOpen(true);
              }}
              className="flex items-center gap-1.5 px-1 text-left transition-colors hover:text-amber-300"
            >
              <img
                src={getArenaThumbPath(selectedArena.id)}
                alt={selectedArena.name}
                className="h-6 w-10 shrink-0 border border-amber-400/50 object-cover"
              />
              <div className="max-w-[110px] sm:max-w-[155px]">
                <div className="flex items-center gap-1 text-[8px] font-bold tracking-wider text-amber-300/90 uppercase">
                  <MapPin className="h-2.5 w-2.5" />
                  Arena 3D
                </div>
                <div className="truncate font-display text-[10px] leading-tight font-extrabold text-white sm:text-xs">
                  {selectedArena.name}
                </div>
              </div>
            </button>
            <button
              type="button"
              aria-label="Próxima arena"
              onClick={() => cycleArena(1)}
              className="flex h-6 w-6 items-center justify-center text-slate-300 transition-colors hover:bg-white/10 hover:text-amber-300"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Primary Launch Battle Button */}
          <button
            type="button"
            disabled={!canFight}
            onClick={launchBattle}
            className={`flex -skew-x-12 items-center gap-2 border-2 px-4 py-1.5 font-display text-xs font-black tracking-widest uppercase transition-all sm:px-6 sm:py-2 sm:text-sm ${
              p1Locked && p2Locked && canFight
                ? 'border-amber-200 bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.75)] hover:scale-105'
                : canFight
                  ? 'border-amber-400/80 bg-[#141a2b]/90 text-amber-200 hover:bg-amber-400 hover:text-slate-950'
                  : 'cursor-not-allowed border-slate-700 bg-slate-900/70 text-slate-500'
            }`}
          >
            <Swords className="h-3.5 w-3.5 skew-x-12 sm:h-4 sm:w-4" />
            <span className="skew-x-12">
              {p1Locked && p2Locked ? 'Iniciar Batalha!' : 'Lutar Agora'}
            </span>
          </button>
        </div>

        {/* RIGHT P2 FIGHTER CALLOUT */}
        <div
          key={`p2-info-${p2.id}`}
          className="fighter-right pointer-events-auto flex max-w-[34%] flex-col items-end gap-1 text-right"
        >
          <div className="flex items-center justify-end gap-1.5">
            {p2Locked && (
              <span className="flex items-center gap-0.5 bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-200 uppercase">
                <Check className="h-2.5 w-2.5" /> Pronto
              </span>
            )}
            <span
              className="hidden border px-1.5 py-0.5 text-[9px] font-bold uppercase sm:inline"
              style={{ borderColor: p2Rarity.color, color: p2Rarity.color }}
            >
              {p2Rarity.rarity}
            </span>
            <span className="font-mono-num text-[10px] font-bold text-rose-200">
              Nv.{p2.level} · Rank {p2.rank}
            </span>
            <span className="bg-[#ff1744] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-white">
              P2
            </span>
          </div>

          <h2 className="storm-brush-text truncate font-display text-lg leading-none font-black italic tracking-tight text-white sm:text-3xl lg:text-4xl">
            {p2.name}
          </h2>

          <div className="flex flex-wrap items-center justify-end gap-1.5 border-r-3 border-[#ff1744] bg-[#1a0710]/82 px-2 py-1 backdrop-blur-[2px]">
            <span className="hidden text-[10px] text-rose-300/90 sm:inline">
              {POWER_ARCHETYPE_LABELS[p2Power.archetype]} ·
            </span>
            <span className="truncate font-display text-[11px] font-bold text-white sm:text-xs">
              {p2Power.name}
            </span>
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: p2Power.colorHex, boxShadow: `0 0 8px ${p2Power.colorHex}` }}
            />
          </div>
        </div>
      </section>

      {/* ========================================================================
          BOTTOM UNIFIED 10 COLUMNS x 4 ROWS PORTRAIT GRID (ALL 40 CHARACTERS, NO FIXED TEAMS!)
         ======================================================================== */}
      <section className="relative z-20 shrink-0 border-t border-white/15 bg-gradient-to-b from-[#080c18]/94 to-[#05070e]/98 px-2.5 pt-1.5 pb-2 sm:px-5 sm:pt-2 sm:pb-2.5">
        {/* Highlighted Fighter Strip Above Grid */}
        <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`shrink-0 px-1.5 py-0.5 font-display text-[10px] font-black uppercase ${
                activeSlot === 1 ? 'bg-[#00bfff] text-slate-950' : 'bg-[#ff1744] text-white'
              }`}
            >
              {p1Locked && p2Locked
                ? 'Pronto para Lutar'
                : activeSlot === 1
                  ? 'Escolhendo P1'
                  : 'Escolhendo P2'}
            </span>
            <span className="truncate font-display text-xs font-black tracking-wide text-white uppercase sm:text-sm">
              #{String(inspected.number).padStart(2, '0')} {inspected.name}
            </span>
            <span className="hidden truncate text-[11px] text-slate-300 sm:inline">
              — {inspectedPower.name} ({POWER_ARCHETYPE_LABELS[inspectedPower.archetype]}) · Nv.{inspected.level}
            </span>
          </div>

          <span className="hidden shrink-0 font-mono-num text-[10px] text-slate-400 md:inline">
            Setas/D-Pad: Mover · Enter/A: Confirmar · Esc/B: Desfazer · F/X: Aleatório · Q/E: Arena
          </span>
        </div>

        {/* Single Unified 10x4 Grid — Both Players Can Pick ANY of the 40 Characters */}
        <div className="mx-auto grid max-w-[1160px] grid-cols-10 gap-1 sm:gap-1.5">
          {orderedRoster.map((student) => {
            const isP1 = student.id === p1.id;
            const isP2 = student.id === p2.id;
            const isCursor = student.id === cursorId;
            const firstName = student.name.split(' ')[0];

            const stateClass =
              isP1 && isP2
                ? 'selected-both'
                : isP1
                  ? 'selected-p1'
                  : isP2
                    ? 'selected-p2'
                    : isCursor
                      ? 'outline-1 outline-amber-300/90'
                      : 'border border-white/15';

            return (
              <button
                key={student.id}
                type="button"
                onMouseEnter={() => {
                  setHoveredId(student.id);
                  setCursorId(student.id);
                  soundSynth.playNav();
                  if (activeSlot === 1 && !p1Locked && student.id !== p2.id) {
                    onSelectP1(student.id);
                  } else if (activeSlot === 2 && !p2Locked && student.id !== p1.id) {
                    onSelectP2(student.id);
                  }
                }}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => confirmCharacter(student.id)}
                className={`character-portrait group relative aspect-[1.28/1] w-full overflow-hidden bg-[#0e1526] text-left focus:outline-none sm:aspect-[1.45/1] ${stateClass}`}
                title={`${student.name} · Nv.${student.level}`}
              >
                <img
                  src={getCharacterPortraitDataUrl(student, getPowerById(student.powerId))}
                  alt={student.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                />

                {/* Lightweight Metallic Nexus Bevel Frame (zero extra texture memory) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-1px_0_rgba(0,0,0,0.7)]"
                />

                {/* Bottom Nameplate Gradient */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-1 pt-2 pb-0.5">
                  <span className="block truncate font-display text-[8px] leading-none font-extrabold tracking-wide text-white uppercase sm:text-[10px]">
                    {firstName}
                  </span>
                </div>

                {/* P1 / P2 Corner Badges */}
                {isP1 && (
                  <span className="pointer-events-none absolute top-0.5 left-0.5 flex items-center gap-0.5 bg-[#00bfff] px-1 py-[1px] font-mono-num text-[8px] leading-none font-black text-slate-950">
                    1P{p1Locked ? '✓' : ''}
                  </span>
                )}
                {isP2 && (
                  <span className="pointer-events-none absolute top-0.5 right-0.5 flex items-center gap-0.5 bg-[#ff1744] px-1 py-[1px] font-mono-num text-[8px] leading-none font-black text-white">
                    2P{p2Locked ? '✓' : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ========================================================================
          SLIDE-UP 14-ARENA 3D SELECTOR OVERLAY DRAWER
         ======================================================================== */}
      {arenaDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 backdrop-blur-xs"
          onClick={() => setArenaDrawerOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden border border-amber-400/50 bg-[#0b101e] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-amber-400" />
                <h3 className="font-display text-sm font-black tracking-wider text-white uppercase sm:text-base">
                  Selecionar Arena 3D ({ARENA_LIST.length} Cenários)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const pick = ARENA_LIST[Math.floor(Math.random() * ARENA_LIST.length)];
                    soundSynth.playConfirm();
                    onChangeArena(pick.id);
                    setArenaDrawerOpen(false);
                  }}
                  className="flex items-center gap-1 border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-400 hover:text-slate-950"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Aleatória
                </button>
                <button
                  type="button"
                  onClick={() => setArenaDrawerOpen(false)}
                  className="flex h-7 w-7 items-center justify-center border border-white/20 text-slate-300 hover:border-white hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-4 md:grid-cols-5">
              {ARENA_LIST.map((arena) => {
                const active = arena.id === selectedArenaId;
                return (
                  <button
                    key={arena.id}
                    type="button"
                    onClick={() => {
                      soundSynth.playConfirm();
                      onChangeArena(arena.id);
                      setArenaDrawerOpen(false);
                    }}
                    className={`group relative overflow-hidden border text-left transition-all ${
                      active
                        ? 'border-amber-400 ring-2 ring-amber-400/70'
                        : 'border-white/15 hover:border-amber-300/70'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-slate-900">
                      <img
                        src={getArenaThumbPath(arena.id)}
                        alt={arena.name}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div className="bg-[#090d18] px-2 py-1.5">
                      <div className="truncate font-display text-[11px] font-extrabold text-white">
                        {arena.name}
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        {arena.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
