import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, RotateCw, Swords } from 'lucide-react';
import { ArenaMetadata, StudentRecord } from '../../types/game';
import { getPowerById, getRarityMeta } from '../../data/powersCatalog';
import {
  getCharacterPortraitDataUrl,
  POWER_ARCHETYPE_LABELS,
} from '../../utils/characterPortrait';
import { getVsArenaImage } from './vsData';
import { VsArenaParticles } from './VsArenaParticles';
import { isVxVsClarkMatch, VX_CLARK_INTRO_DIALOGUE } from '../../engine/vxSystem';

interface VsBattleIntroViewProps {
  fighterA: StudentRecord;
  fighterB: StudentRecord;
  arena: ArenaMetadata;
  progress: number;
  errorMessage: string | null;
  onRetry: () => void;
  onLaunchNow: () => void;
  onBack: () => void;
}

export const VsBattleIntroView: React.FC<VsBattleIntroViewProps> = ({
  fighterA,
  fighterB,
  arena,
  progress,
  errorMessage,
  onRetry,
  onLaunchNow,
  onBack,
}) => {
  const powerA = useMemo(() => getPowerById(fighterA.powerId), [fighterA.powerId]);
  const powerB = useMemo(() => getPowerById(fighterB.powerId), [fighterB.powerId]);
  const rarityA = useMemo(() => getRarityMeta(powerA.rarity), [powerA.rarity]);
  const rarityB = useMemo(() => getRarityMeta(powerB.rarity), [powerB.rarity]);
  const showVxClarkDialogue = useMemo(
    () => isVxVsClarkMatch(fighterA.id, fighterB.id),
    [fighterA.id, fighterB.id],
  );

  return (
    <div className="vs-intro-screen safe-area-pad fixed inset-0 z-50 flex h-full w-full flex-col justify-between overflow-hidden select-none">
      {/* Selected Arena Panoramic Background */}
      <img
        src={getVsArenaImage(arena.id)}
        alt={arena.name}
        referrerPolicy="no-referrer"
        className="arena-preview pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Dramatic Electric Blue (Left) vs Crimson (Right) Split Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background:
            'linear-gradient(90deg, rgba(4,16,38,0.88) 0%, rgba(7,10,22,0.52) 48%, rgba(36,6,18,0.88) 100%), linear-gradient(180deg, rgba(6,9,18,0.78) 0%, rgba(6,9,18,0.28) 50%, rgba(6,9,18,0.92) 100%)',
        }}
      />

      <VsArenaParticles arenaId={arena.id} />

      {/* Top Arena Banner */}
      <header className="relative z-10 flex items-center justify-between px-4 pt-3 sm:px-7 sm:pt-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-xs border border-white/25 bg-black/55 px-3 py-1 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300 whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Trocar Arena</span>
        </button>

        <div className="text-center">
          <div className="font-mono-num text-[10px] font-bold tracking-[0.2em] text-amber-300 uppercase">
            Arena Confirmada
          </div>
          <div className="font-display text-sm font-black tracking-wide text-white uppercase sm:text-lg">
            {arena.name}
          </div>
        </div>

        <button
          type="button"
          onClick={onLaunchNow}
          className="flex items-center gap-1.5 rounded-xs border border-amber-300 bg-amber-400/90 px-3 py-1 font-display text-xs font-black tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-300 whitespace-nowrap"
        >
          <Swords className="h-3.5 w-3.5" />
          <span>Iniciar</span>
        </button>
      </header>

      {/* Main Fighter A | VS | Fighter B Presentation Stage */}
      <main className="relative z-10 grid min-h-0 flex-1 grid-cols-[minmax(0,40fr)_minmax(0,20fr)_minmax(0,40fr)] items-center gap-2 px-4 py-2 sm:gap-4 sm:px-8">
        {/* FIGHTER A (LEFT) */}
        <div className="team-a flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-4">
          <div className="vs-energy-border-blue relative aspect-square w-28 shrink-0 overflow-hidden rounded-md border-2 border-[#00bfff] bg-[#071329] sm:w-44 lg:w-52">
            <img
              src={getCharacterPortraitDataUrl(fighterA, powerA)}
              alt={fighterA.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 text-center sm:text-left">
            <div className="font-mono-num text-[10px] font-bold text-sky-300 uppercase sm:text-xs">
              Equipe A · Nv.{fighterA.level} · Rank {fighterA.rank}
            </div>
            <h2 className="mt-0.5 truncate font-display text-lg font-black italic tracking-wide text-white uppercase drop-shadow-[0_3px_12px_rgba(0,191,255,0.65)] sm:text-3xl">
              {fighterA.name}
            </h2>
            <div className="mt-1 text-xs font-bold text-sky-100 sm:text-sm">
              {powerA.name}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:justify-start">
              <span className="text-slate-300">{POWER_ARCHETYPE_LABELS[powerA.archetype]}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-bold uppercase" style={{ color: rarityA.color }}>
                {rarityA.rarity}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER VS EMBLEM */}
        <div className="flex flex-col items-center justify-center">
          <div className="vs-symbol font-display">VS</div>
        </div>

        {/* FIGHTER B (RIGHT) */}
        <div className="team-b flex flex-col-reverse items-center gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
          <div className="min-w-0 text-center sm:text-right">
            <div className="font-mono-num text-[10px] font-bold text-rose-300 uppercase sm:text-xs">
              Rank {fighterB.rank} · Nv.{fighterB.level} · Equipe B
            </div>
            <h2 className="mt-0.5 truncate font-display text-lg font-black italic tracking-wide text-white uppercase drop-shadow-[0_3px_12px_rgba(255,36,77,0.65)] sm:text-3xl">
              {fighterB.name}
            </h2>
            <div className="mt-1 text-xs font-bold text-rose-100 sm:text-sm">
              {powerB.name}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:justify-end">
              <span className="font-bold uppercase" style={{ color: rarityB.color }}>
                {rarityB.rarity}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300">{POWER_ARCHETYPE_LABELS[powerB.archetype]}</span>
            </div>
          </div>
          <div className="vs-energy-border-red relative aspect-square w-28 shrink-0 overflow-hidden rounded-md border-2 border-[#ff244d] bg-[#210712] sm:w-44 lg:w-52">
            <img
              src={getCharacterPortraitDataUrl(fighterB, powerB)}
              alt={fighterB.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      </main>

      {/* Exclusive Pre-Battle Competitive Friendship Dialogue: Clark Kenny vs VX */}
      {showVxClarkDialogue && (
        <section
          aria-label="Diálogo pré-luta entre Clark Kenny e VX"
          className="relative z-10 mx-auto mb-2 w-full max-w-3xl px-4 sm:px-6"
        >
          <div className="border border-amber-400/55 bg-black/82 px-3.5 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.75)] backdrop-blur-xs">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-amber-300 uppercase">
              <span>Rivalidade Amigável · Pré-Combate</span>
              <span className="text-slate-400">Clark Kenny × VX</span>
            </div>
            <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2 sm:gap-x-4 sm:gap-y-1">
              {VX_CLARK_INTRO_DIALOGUE.map((line, idx) => (
                <div key={idx} className="leading-snug text-slate-100">
                  <span
                    className={`font-display font-bold ${
                      line.speakerId === 'vx' ? 'text-sky-300' : 'text-amber-300'
                    }`}
                  >
                    {line.speakerName}:
                  </span>{' '}
                  <span className="italic">&ldquo;{line.line}&rdquo;</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bottom Real Asset Loading Bar */}
      <footer className="relative z-10 px-4 pb-3 sm:px-10 sm:pb-5">
        {errorMessage ? (
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-sm border border-rose-500/70 bg-rose-950/85 px-4 py-2 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-1 rounded-xs bg-rose-500 px-3 py-1 font-bold text-white hover:bg-rose-400 whitespace-nowrap"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Tentar novamente
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-xl">
            <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] font-bold text-slate-200">
              <span>Preparando arena 3D e combatentes...</span>
              <span className="text-amber-300">{Math.round(progress)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00bfff] via-amber-400 to-[#ff244d] transition-all duration-200"
                style={{ width: `${Math.max(8, Math.min(100, progress))}%` }}
              />
            </div>
          </div>
        )}
      </footer>
    </div>
  );
};
