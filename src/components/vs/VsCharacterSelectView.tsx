import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Unlock,
} from 'lucide-react';
import { StudentRecord } from '../../types/game';
import { getPowerById, getRarityMeta } from '../../data/powersCatalog';
import {
  getCharacterPortraitDataUrl,
  POWER_ARCHETYPE_LABELS,
} from '../../utils/characterPortrait';
import { isCompactMobileViewport, VS_FACADE_BG } from './vsData';
import { VsPedroLPreview3D } from './VsPedroLPreview3D';
import { PEDRO_L_STUDENT_ID } from '../../engine/pedroLSystem';
import { resolveVxSkin, VX_SKINS, VX_STUDENT_ID } from '../../engine/vxSystem';

export interface VsCharacterSelectViewProps {
  teamAPageStudents: StudentRecord[];
  teamBPageStudents: StudentRecord[];
  teamAPage: 0 | 1 | 2 | 3;
  teamBPage: 0 | 1 | 2 | 3;
  activeTeam: 'A' | 'B';
  cursorTeam: 'A' | 'B';
  cursorIndex: number;
  fighterA: StudentRecord | null;
  fighterB: StudentRecord | null;
  fighterAConfirmed: boolean;
  fighterBConfirmed: boolean;
  recentPulseId: string | null;
  inspectedStudent: StudentRecord;
  onChangeTeamAPage: (page: 0 | 1 | 2 | 3) => void;
  onChangeTeamBPage: (page: 0 | 1 | 2 | 3) => void;
  onJumpToVx?: (team: 'A' | 'B') => void;
  onJumpToDemons?: (team: 'A' | 'B') => void;
  customHeroName?: string | null;
  onJumpToCustomHero?: (team: 'A' | 'B') => void;
  onChangeStudentSkin?: (studentId: string, skinId: string) => void;
  onHoverCard: (team: 'A' | 'B', index: number, student: StudentRecord) => void;
  onConfirmCard: (team: 'A' | 'B', student: StudentRecord) => void;
  onUnlockTeam: (team: 'A' | 'B') => void;
  onRandomTeam: (team: 'A' | 'B') => void;
  onRandomBoth: () => void;
  onProceedToArena: () => void;
  onBack: () => void;
}

const SIDE_SPARKS = Array.from({ length: 12 }, (_, idx) => ({
  id: idx,
  isLeft: idx < 6,
  top: `${10 + ((idx * 17) % 80)}%`,
  offset: `${4 + (idx % 3) * 8}px`,
  size: 2.5 + (idx % 3) * 1.2,
  duration: `${2.8 + (idx % 4) * 0.7}s`,
  delay: `${-((idx * 0.45) % 2.8)}s`,
}));

export const VsCharacterSelectView: React.FC<VsCharacterSelectViewProps> = ({
  teamAPageStudents,
  teamBPageStudents,
  teamAPage,
  teamBPage,
  activeTeam,
  cursorTeam,
  cursorIndex,
  fighterA,
  fighterB,
  fighterAConfirmed,
  fighterBConfirmed,
  recentPulseId,
  inspectedStudent,
  onChangeTeamAPage,
  onChangeTeamBPage,
  onJumpToVx,
  onJumpToDemons,
  customHeroName,
  onJumpToCustomHero,
  onChangeStudentSkin,
  onHoverCard,
  onConfirmCard,
  onUnlockTeam,
  onRandomTeam,
  onRandomBoth,
  onProceedToArena,
  onBack,
}) => {
  const inspectedPower = useMemo(
    () => getPowerById(inspectedStudent.powerId),
    [inspectedStudent.powerId],
  );
  const inspectedRarity = useMemo(
    () => getRarityMeta(inspectedPower.rarity),
    [inspectedPower.rarity],
  );

  const fighterAPower = useMemo(
    () => (fighterA ? getPowerById(fighterA.powerId) : null),
    [fighterA],
  );
  const fighterBPower = useMemo(
    () => (fighterB ? getPowerById(fighterB.powerId) : null),
    [fighterB],
  );

  const bothConfirmed = Boolean(
    fighterA && fighterB && fighterAConfirmed && fighterBConfirmed && fighterA.id !== fighterB.id,
  );

  const isMobile = isCompactMobileViewport();

  const pedroPreviewMeta = useMemo(() => {
    if (isMobile) return null;
    if (inspectedStudent.id === PEDRO_L_STUDENT_ID) {
      const side: 'A' | 'B' =
        fighterB?.id === PEDRO_L_STUDENT_ID
          ? 'B'
          : fighterA?.id === PEDRO_L_STUDENT_ID
            ? 'A'
            : activeTeam;
      const confirmed =
        (fighterA?.id === PEDRO_L_STUDENT_ID && fighterAConfirmed) ||
        (fighterB?.id === PEDRO_L_STUDENT_ID && fighterBConfirmed);
      return { student: inspectedStudent, side, confirmed };
    }
    if (fighterA?.id === PEDRO_L_STUDENT_ID) {
      return { student: fighterA, side: 'A' as const, confirmed: fighterAConfirmed };
    }
    if (fighterB?.id === PEDRO_L_STUDENT_ID) {
      return { student: fighterB, side: 'B' as const, confirmed: fighterBConfirmed };
    }
    return null;
  }, [
    isMobile,
    inspectedStudent,
    fighterA,
    fighterB,
    fighterAConfirmed,
    fighterBConfirmed,
    activeTeam,
  ]);

  return (
    <div className="vs-screen safe-area-pad fixed inset-0 z-50 flex h-full w-full flex-col select-none">
      {/* Dark atmospheric purple/navy base + blue/red edge aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 12% 50%, rgba(0,191,255,0.22) 0%, transparent 40%), radial-gradient(circle at 88% 50%, rgba(255,36,77,0.22) 0%, transparent 40%), radial-gradient(circle at 50% 35%, rgba(124,58,237,0.24) 0%, #080b18 68%)',
        }}
      />

      {/* Real-time edge energy sparks (desktop only to keep Android WebView compositor light) */}
      {!isMobile && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
          {SIDE_SPARKS.map((sp) => (
            <span
              key={sp.id}
              className="absolute rounded-full"
              style={{
                top: sp.top,
                left: sp.isLeft ? sp.offset : undefined,
                right: sp.isLeft ? undefined : sp.offset,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                backgroundColor: sp.isLeft ? '#00bfff' : '#ff244d',
                animation: `vsParticleRise ${sp.duration} linear ${sp.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* ========================================================================
          TOP HEADER: EQUIPE A WING | GOLDEN ACADEMIA NEXUS LOGO | EQUIPE B WING
         ======================================================================== */}
      <header className="relative z-20 grid shrink-0 grid-cols-[minmax(0,43fr)_minmax(0,14fr)_minmax(0,43fr)] items-center gap-1.5 px-2 pt-1.5 pb-1 sm:px-3 sm:pt-2">
        {/* LEFT METALLIC WING — EQUIPE A */}
        <div
          className={`flex items-center justify-between gap-1.5 rounded-sm border bg-gradient-to-r from-[#091c38]/95 via-[#0e2244]/90 to-[#0a1326]/90 px-2 py-1 transition-all sm:px-3 ${
            activeTeam === 'A' && !fighterAConfirmed
              ? 'border-[#00bfff] shadow-[0_0_16px_rgba(0,191,255,0.5)]'
              : 'border-sky-500/45'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-display text-xs font-black italic tracking-wider text-sky-200 uppercase drop-shadow-[0_0_8px_rgba(0,191,255,0.75)] sm:text-base whitespace-nowrap shrink-0">
              Equipe A
            </span>
            {fighterA && fighterAConfirmed && (
              <button
                type="button"
                onClick={() => onUnlockTeam('A')}
                title="Alterar combatente da Equipe A"
                className="hidden items-center gap-1 rounded-xs border border-amber-400/70 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 transition-colors hover:bg-amber-400 hover:text-slate-950 md:flex whitespace-nowrap"
              >
                <Check className="h-3 w-3 text-amber-300" />
                <span className="max-w-[110px] truncate">{fighterA.name}</span>
                <Unlock className="h-2.5 w-2.5 opacity-80" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onJumpToCustomHero && customHeroName && (
              <button
                type="button"
                onClick={() => onJumpToCustomHero('A')}
                title={`Selecionar ${customHeroName} na Equipe A`}
                className={`flex h-6 max-w-[92px] items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wide transition-colors whitespace-nowrap ${
                  fighterA?.isCustom
                    ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                    : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-400 hover:text-slate-950'
                }`}
              >
                <span className="truncate">{customHeroName}</span>
              </button>
            )}
            {onJumpToDemons && (
              <button
                type="button"
                onClick={() => onJumpToDemons('A')}
                title="Abrir categoria DEMÔNIOS PRIMORDIAIS na Equipe A"
                className={`flex h-6 items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wider transition-colors whitespace-nowrap ${
                  teamAPage === 3
                    ? 'border-red-300 bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.65)]'
                    : 'border-red-500/70 bg-red-600/20 text-red-200 hover:bg-red-500 hover:text-white'
                }`}
              >
                DEMÔNIOS
              </button>
            )}
            {onJumpToVx && (
              <button
                type="button"
                onClick={() => onJumpToVx('A')}
                title="Selecionar #41 VX na Equipe A"
                className={`flex h-6 items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wider transition-colors whitespace-nowrap ${
                  teamAPage === 2 && !fighterA?.isCustom
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-400 hover:text-slate-950'
                }`}
              >
                VX
              </button>
            )}
            <button
              type="button"
              onClick={() => onRandomTeam('A')}
              title="Sortear combatente da Equipe A"
              className="flex h-6 items-center gap-1 rounded-xs border border-sky-400/50 bg-sky-500/15 px-1.5 text-[10px] font-bold text-sky-200 transition-colors hover:bg-sky-400 hover:text-slate-950 whitespace-nowrap"
            >
              <Shuffle className="h-3 w-3" />
              <span className="hidden lg:inline">Aleatório A</span>
            </button>

            <div className="flex items-center border border-sky-400/40 bg-[#071124]/90">
              <button
                type="button"
                aria-label="Página anterior Equipe A"
                onClick={() => onChangeTeamAPage(((teamAPage + 3) % 4) as 0 | 1 | 2 | 3)}
                className="flex h-6 w-6 items-center justify-center text-sky-200 transition-colors hover:bg-sky-500/30 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-num px-1 text-[10px] font-bold text-sky-200 whitespace-nowrap">
                {teamAPage + 1}/4
              </span>
              <button
                type="button"
                aria-label="Próxima página Equipe A"
                onClick={() => onChangeTeamAPage(((teamAPage + 1) % 4) as 0 | 1 | 2 | 3)}
                className="flex h-6 w-6 items-center justify-center text-sky-200 transition-colors hover:bg-sky-500/30 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* CENTER GOLDEN ACADEMIA NEXUS EMBLEM */}
        <div className="flex flex-col items-center justify-center text-center">
          <div className="flex items-center justify-center gap-1">
            <svg
              viewBox="0 0 36 36"
              aria-hidden="true"
              className="h-5 w-5 shrink-0 drop-shadow-[0_0_8px_rgba(245,158,11,0.75)] sm:h-7 sm:w-7"
            >
              <defs>
                <linearGradient id="nexusGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
              </defs>
              <path
                d="M18 3 L30 7.5 V18.5 C30 25.5 24.5 30.8 18 33 C11.5 30.8 6 25.5 6 18.5 V7.5 Z"
                fill="#140d04"
                stroke="url(#nexusGold)"
                strokeWidth="2.4"
              />
              <text
                x="18"
                y="23"
                textAnchor="middle"
                fill="url(#nexusGold)"
                fontSize="16"
                fontWeight="900"
                fontFamily="serif"
              >
                N
              </text>
            </svg>
            <div className="hidden leading-none sm:block">
              <div className="font-display text-[11px] font-black tracking-[0.14em] text-white uppercase lg:text-sm whitespace-nowrap">
                Academia Nexus
              </div>
              <div className="mt-0.5 text-[8px] font-bold tracking-[0.12em] text-amber-300/95 uppercase lg:text-[9px] whitespace-nowrap">
                Seleção de Personagens
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT METALLIC WING — EQUIPE B */}
        <div
          className={`flex items-center justify-between gap-1.5 rounded-sm border bg-gradient-to-l from-[#360915]/95 via-[#2c0d1b]/90 to-[#180a16]/90 px-2 py-1 transition-all sm:px-3 ${
            activeTeam === 'B' && !fighterBConfirmed
              ? 'border-[#ff244d] shadow-[0_0_16px_rgba(255,36,77,0.5)]'
              : 'border-rose-500/45'
          }`}
        >
          <div className="flex shrink-0 items-center gap-1">
            <div className="flex items-center border border-rose-400/40 bg-[#1e0711]/90">
              <button
                type="button"
                aria-label="Página anterior Equipe B"
                onClick={() => onChangeTeamBPage(((teamBPage + 3) % 4) as 0 | 1 | 2 | 3)}
                className="flex h-6 w-6 items-center justify-center text-rose-200 transition-colors hover:bg-rose-500/30 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-num px-1 text-[10px] font-bold text-rose-200 whitespace-nowrap">
                {teamBPage + 1}/4
              </span>
              <button
                type="button"
                aria-label="Próxima página Equipe B"
                onClick={() => onChangeTeamBPage(((teamBPage + 1) % 4) as 0 | 1 | 2 | 3)}
                className="flex h-6 w-6 items-center justify-center text-rose-200 transition-colors hover:bg-rose-500/30 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onRandomTeam('B')}
              title="Sortear combatente da Equipe B"
              className="flex h-6 items-center gap-1 rounded-xs border border-rose-400/50 bg-rose-500/15 px-1.5 text-[10px] font-bold text-rose-200 transition-colors hover:bg-rose-500 hover:text-white whitespace-nowrap"
            >
              <Shuffle className="h-3 w-3" />
              <span className="hidden lg:inline">Aleatório B</span>
            </button>

            {onJumpToVx && (
              <button
                type="button"
                onClick={() => onJumpToVx('B')}
                title="Selecionar #41 VX na Equipe B"
                className={`flex h-6 items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wider transition-colors whitespace-nowrap ${
                  teamBPage === 2 && !fighterB?.isCustom
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-400 hover:text-slate-950'
                }`}
              >
                VX
              </button>
            )}
            {onJumpToDemons && (
              <button
                type="button"
                onClick={() => onJumpToDemons('B')}
                title="Abrir categoria DEMÔNIOS PRIMORDIAIS na Equipe B"
                className={`flex h-6 items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wider transition-colors whitespace-nowrap ${
                  teamBPage === 3
                    ? 'border-red-300 bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.65)]'
                    : 'border-red-500/70 bg-red-600/20 text-red-200 hover:bg-red-500 hover:text-white'
                }`}
              >
                DEMÔNIOS
              </button>
            )}
            {onJumpToCustomHero && customHeroName && (
              <button
                type="button"
                onClick={() => onJumpToCustomHero('B')}
                title={`Selecionar ${customHeroName} na Equipe B`}
                className={`flex h-6 max-w-[92px] items-center rounded-xs border px-1.5 font-display text-[10px] font-black tracking-wide transition-colors whitespace-nowrap ${
                  fighterB?.isCustom
                    ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                    : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-400 hover:text-slate-950'
                }`}
              >
                <span className="truncate">{customHeroName}</span>
              </button>
            )}
          </div>

          <div className="flex min-w-0 items-center justify-end gap-2">
            {fighterB && fighterBConfirmed && (
              <button
                type="button"
                onClick={() => onUnlockTeam('B')}
                title="Alterar combatente da Equipe B"
                className="hidden items-center gap-1 rounded-xs border border-amber-400/70 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 transition-colors hover:bg-amber-400 hover:text-slate-950 md:flex whitespace-nowrap"
              >
                <Check className="h-3 w-3 text-amber-300" />
                <span className="max-w-[110px] truncate">{fighterB.name}</span>
                <Unlock className="h-2.5 w-2.5 opacity-80" />
              </button>
            )}
            <span className="font-display text-xs font-black italic tracking-wider text-rose-200 uppercase drop-shadow-[0_0_8px_rgba(255,36,77,0.75)] sm:text-base whitespace-nowrap shrink-0">
              Equipe B
            </span>
          </div>
        </div>
      </header>

      {/* ========================================================================
          MAIN 3-COLUMN HORIZONTAL STAGE: 43% EQUIPE A | 14% VS CENTER | 43% EQUIPE B
         ======================================================================== */}
      <main className="vs-layout relative z-10 min-h-0 flex-1 px-2 py-1 sm:px-3">
        {/* LEFT 43% — EQUIPE A (4x5 GRID = 20 FIGHTERS) */}
        <section
          aria-label="Equipe A"
          className={`team-a vs-energy-border-blue relative flex min-h-0 flex-col rounded-md border bg-[#070f22]/82 p-1.5 sm:p-2 ${
            activeTeam === 'A' ? 'border-[#00bfff]' : 'border-[#00bfff]/55'
          }`}
        >
          {teamAPage === 3 && (
            <div className="mb-1 flex items-center justify-between rounded-xs border border-red-500/60 bg-gradient-to-r from-red-950/90 via-amber-950/80 to-red-950/90 px-2 py-0.5">
              <span className="font-display text-[10px] font-black tracking-[0.2em] text-amber-300 uppercase">
                DEMÔNIOS PRIMORDIAIS
              </span>
              <span className="text-[9px] font-bold text-red-300 uppercase">
                6 Primordiais + Nexus (Absoluto)
              </span>
            </div>
          )}
          <div className="character-grid min-h-0 flex-1">
            {teamAPageStudents.map((student, idx) => {
              const power = getPowerById(student.powerId);
              const isSelectedA = fighterA?.id === student.id;
              const isConfirmedA = isSelectedA && fighterAConfirmed;
              const isTakenByB = fighterB?.id === student.id && fighterBConfirmed;
              const isCursor = cursorTeam === 'A' && cursorIndex === idx;
              const isPulsing = recentPulseId === `A:${student.id}`;

              return (
                <button
                  key={`A-${teamAPage}-${student.id}`}
                  type="button"
                  onMouseEnter={() => onHoverCard('A', idx, student)}
                  onFocus={() => onHoverCard('A', idx, student)}
                  onClick={() => onConfirmCard('A', student)}
                  aria-label={`Equipe A: ${student.name}`}
                  className={`character-card h-full w-full border border-sky-400/30 ${
                    isCursor || (isSelectedA && !isConfirmedA) ? 'selected' : ''
                  } ${isConfirmedA ? 'confirmed' : ''} ${
                    isPulsing ? 'confirm-pulse' : ''
                  } ${isTakenByB ? 'opacity-45' : ''}`}
                >
                  <img
                    src={getCharacterPortraitDataUrl(student, power)}
                    alt={student.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                  />
                  {/* Subtle metallic bevel rim */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.65)]"
                  />
                  {isConfirmedA && (
                    <span className="pointer-events-none absolute top-0.5 left-0.5 flex items-center gap-0.5 rounded-xs bg-amber-400 px-1 py-[1px] font-mono-num text-[8px] font-black text-slate-950 shadow sm:text-[9px]">
                      <Check className="h-2.5 w-2.5" /> A
                    </span>
                  )}
                  {isTakenByB && (
                    <span className="pointer-events-none absolute top-0.5 right-0.5 rounded-xs bg-[#ff244d] px-1 py-[1px] font-mono-num text-[8px] font-black text-white">
                      B
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* CENTER 14% — ACADEMIA NEXUS FACADE, ELECTRIC RIFTS & GIANT LUMINOUS VS */}
        <section
          aria-label="Confronto VS"
          className="relative flex min-h-0 flex-col items-center justify-between overflow-hidden rounded-md border border-purple-500/35 bg-[#090918]/90 px-1 py-1.5"
        >
          {/* Academia Nexus School Facade Background */}
          <img
            src={VS_FACADE_BG}
            alt="Fachada da Academia Nexus"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,191,255,0.28) 0%, rgba(12,10,28,0.58) 28%, rgba(12,10,28,0.58) 72%, rgba(255,36,77,0.28) 100%), linear-gradient(180deg, rgba(8,11,24,0.7) 0%, rgba(8,11,24,0.18) 45%, rgba(8,11,24,0.88) 100%)',
            }}
          />

          {/* Left Blue & Right Red Lightning Bolts (lightweight inline SVG, no expensive filter pass) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 400"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
          >
            <polyline
              points="8,0 16,65 5,130 19,205 6,285 15,355 9,400"
              fill="none"
              stroke="#00bfff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="112,0 104,70 115,140 101,210 114,290 105,360 111,400"
              fill="none"
              stroke="#ff244d"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Active Stage Indicator */}
          <div className="relative z-10 text-center">
            <span
              className={`block font-display text-[9px] font-black tracking-wider uppercase sm:text-[10px] ${
                bothConfirmed
                  ? 'text-amber-300'
                  : activeTeam === 'A'
                    ? 'text-sky-300'
                    : 'text-rose-300'
              }`}
            >
              {bothConfirmed
                ? 'Pronto!'
                : activeTeam === 'A'
                  ? 'Etapa 1 · A'
                  : 'Etapa 2 · B'}
            </span>
          </div>

          {/* Center Giant Luminous VS Symbol + Live Full-Body 3D Pedro L Preview (Desktop) */}
          <div className="relative z-10 flex min-h-0 w-full flex-1 flex-col items-center justify-center">
            {pedroPreviewMeta ? (
              <div className="relative flex h-full w-full flex-col items-center justify-center">
                <div className="h-full w-full min-h-[150px]">
                  <VsPedroLPreview3D
                    confirmed={pedroPreviewMeta.confirmed}
                    level={pedroPreviewMeta.student.level}
                    side={pedroPreviewMeta.side}
                  />
                </div>
                <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 font-display text-[9px] font-black tracking-widest text-cyan-300 uppercase drop-shadow-[0_0_8px_rgba(0,216,255,0.9)] whitespace-nowrap">
                  Pedro L · 3D
                </div>
                <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 opacity-45">
                  <div className="vs-symbol font-display scale-75">VS</div>
                </div>
              </div>
            ) : (
              <div className="vs-symbol font-display">VS</div>
            )}
          </div>

          {/* Selected Fighter Mini Preview Stack + Advance Button */}
          <div className="relative z-10 flex w-full flex-col items-center gap-1.5">
            <div className="grid w-full grid-cols-2 gap-1 px-0.5">
              {/* Mini Slot A */}
              <button
                type="button"
                onClick={() => fighterAConfirmed && onUnlockTeam('A')}
                title={fighterA ? `Equipe A: ${fighterA.name}` : 'Escolha Equipe A'}
                className={`relative aspect-square w-full overflow-hidden rounded-xs border bg-[#061228] ${
                  fighterAConfirmed
                    ? 'border-amber-400 shadow-[0_0_8px_rgba(255,215,0,0.6)]'
                    : 'border-sky-400/50'
                }`}
              >
                {fighterA && fighterAPower ? (
                  <img
                    src={getCharacterPortraitDataUrl(fighterA, fighterAPower)}
                    alt={fighterA.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-xs font-black text-sky-400/60">
                    A
                  </span>
                )}
              </button>

              {/* Mini Slot B */}
              <button
                type="button"
                onClick={() => fighterBConfirmed && onUnlockTeam('B')}
                title={fighterB ? `Equipe B: ${fighterB.name}` : 'Escolha Equipe B'}
                className={`relative aspect-square w-full overflow-hidden rounded-xs border bg-[#240712] ${
                  fighterBConfirmed
                    ? 'border-amber-400 shadow-[0_0_8px_rgba(255,215,0,0.6)]'
                    : 'border-rose-400/50'
                }`}
              >
                {fighterB && fighterBPower ? (
                  <img
                    src={getCharacterPortraitDataUrl(fighterB, fighterBPower)}
                    alt={fighterB.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-xs font-black text-rose-400/60">
                    B
                  </span>
                )}
              </button>
            </div>

            {bothConfirmed && (
              <button
                type="button"
                onClick={onProceedToArena}
                className="flex w-full items-center justify-center gap-1 rounded-xs border-2 border-amber-200 bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 px-1.5 py-1.5 font-display text-[10px] font-black tracking-wider text-slate-950 uppercase shadow-[0_0_20px_rgba(245,158,11,0.85)] transition-transform active:scale-95 hover:scale-105 sm:text-xs whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Confirmar</span>
              </button>
            )}
          </div>
        </section>

        {/* RIGHT 43% — EQUIPE B (4x5 GRID = 20 FIGHTERS) */}
        <section
          aria-label="Equipe B"
          className={`team-b vs-energy-border-red relative flex min-h-0 flex-col rounded-md border bg-[#1c0712]/82 p-1.5 sm:p-2 ${
            activeTeam === 'B' ? 'border-[#ff244d]' : 'border-[#ff244d]/55'
          }`}
        >
          {teamBPage === 3 && (
            <div className="mb-1 flex items-center justify-between rounded-xs border border-red-500/60 bg-gradient-to-r from-red-950/90 via-amber-950/80 to-red-950/90 px-2 py-0.5">
              <span className="font-display text-[10px] font-black tracking-[0.2em] text-amber-300 uppercase">
                DEMÔNIOS PRIMORDIAIS
              </span>
              <span className="text-[9px] font-bold text-red-300 uppercase">
                6 Primordiais + Nexus (Absoluto)
              </span>
            </div>
          )}
          <div className="character-grid min-h-0 flex-1">
            {teamBPageStudents.map((student, idx) => {
              const power = getPowerById(student.powerId);
              const isSelectedB = fighterB?.id === student.id;
              const isConfirmedB = isSelectedB && fighterBConfirmed;
              const isTakenByA = fighterA?.id === student.id && fighterAConfirmed;
              const isCursor = cursorTeam === 'B' && cursorIndex === idx;
              const isPulsing = recentPulseId === `B:${student.id}`;

              return (
                <button
                  key={`B-${teamBPage}-${student.id}`}
                  type="button"
                  onMouseEnter={() => onHoverCard('B', idx, student)}
                  onFocus={() => onHoverCard('B', idx, student)}
                  onClick={() => onConfirmCard('B', student)}
                  aria-label={`Equipe B: ${student.name}`}
                  className={`character-card h-full w-full border border-rose-400/30 ${
                    isCursor || (isSelectedB && !isConfirmedB) ? 'selected' : ''
                  } ${isConfirmedB ? 'confirmed' : ''} ${
                    isPulsing ? 'confirm-pulse' : ''
                  } ${isTakenByA ? 'opacity-45' : ''}`}
                >
                  <img
                    src={getCharacterPortraitDataUrl(student, power)}
                    alt={student.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.65)]"
                  />
                  {isConfirmedB && (
                    <span className="pointer-events-none absolute top-0.5 right-0.5 flex items-center gap-0.5 rounded-xs bg-amber-400 px-1 py-[1px] font-mono-num text-[8px] font-black text-slate-950 shadow sm:text-[9px]">
                      <Check className="h-2.5 w-2.5" /> B
                    </span>
                  )}
                  {isTakenByA && (
                    <span className="pointer-events-none absolute top-0.5 left-0.5 rounded-xs bg-[#00bfff] px-1 py-[1px] font-mono-num text-[8px] font-black text-slate-950">
                      A
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* ========================================================================
          BOTTOM INSPECTOR & CONTROLS BAR (CLEAN UNBOXED METADATA + SINGLE-LINE ACTIONS)
         ======================================================================== */}
      <footer className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-t border-white/12 bg-[#060914]/94 px-2.5 py-1.5 sm:px-4">
        {/* Inspected Fighter Metadata (Name · Level · Power · Rarity) */}
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
          <span className="truncate font-display font-black tracking-wide text-white uppercase">
            {inspectedStudent.name}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num shrink-0 font-bold text-slate-200">
            Nv.{inspectedStudent.level}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="truncate font-semibold text-sky-200">
            {inspectedPower.name}
          </span>
          <span className="hidden text-slate-400 lg:inline whitespace-nowrap">
            ({POWER_ARCHETYPE_LABELS[inspectedPower.archetype]})
          </span>
          <span aria-hidden="true" className="hidden text-slate-500 sm:inline">·</span>
          <span
            className="hidden shrink-0 font-bold uppercase sm:inline whitespace-nowrap"
            style={{ color: inspectedRarity.color }}
          >
            {inspectedRarity.rarity}
          </span>

          {/* Pre-combat cosmetic Skin selector whenever VX is inspected or selected */}
          {(() => {
            const vxTarget =
              inspectedStudent.id === VX_STUDENT_ID
                ? inspectedStudent
                : fighterA?.id === VX_STUDENT_ID
                ? fighterA
                : fighterB?.id === VX_STUDENT_ID
                ? fighterB
                : null;
            if (!vxTarget || !onChangeStudentSkin) return null;
            const activeSkin = resolveVxSkin(vxTarget.skinId);
            return (
              <div className="ml-1 flex shrink-0 items-center gap-1 border-l border-white/15 pl-2">
                <span className="hidden text-[10px] font-bold tracking-wider text-amber-300/90 uppercase md:inline">
                  Skin VX:
                </span>
                {VX_SKINS.map((sk) => {
                  const active = activeSkin === sk.id;
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => onChangeStudentSkin(vxTarget.id, sk.id)}
                      title={`${sk.name} — ${sk.description} (puramente visual)`}
                      className={`rounded-xs border px-1.5 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-white/20 bg-white/5 text-slate-200 hover:border-amber-300/70 hover:text-amber-200'
                      }`}
                    >
                      {sk.name}
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* Single-Line Functional Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 rounded-xs border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </button>

          <button
            type="button"
            onClick={onRandomBoth}
            title="Sortear os dois combatentes (F)"
            className="flex items-center gap-1 rounded-xs border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition-colors hover:bg-amber-400 hover:text-slate-950 whitespace-nowrap shrink-0"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Aleatório A+B</span>
          </button>

          {bothConfirmed && (
            <button
              type="button"
              onClick={onProceedToArena}
              className="flex items-center gap-1.5 rounded-xs border-2 border-amber-200 bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 px-3.5 py-1 font-display text-xs font-black tracking-wide text-slate-950 uppercase shadow-[0_0_18px_rgba(245,158,11,0.75)] transition-transform active:scale-95 hover:scale-105 whitespace-nowrap shrink-0"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Confirmar · Escolher Mapa</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
