import React, { useMemo } from 'react';
import { ArrowLeft, Check, Infinity as InfinityIcon, MapPin, Shuffle } from 'lucide-react';
import { ArenaId, ArenaMetadata, StudentRecord } from '../../types/game';
import { getPowerById } from '../../data/powersCatalog';
import { getCharacterPortraitDataUrl } from '../../utils/characterPortrait';
import { getVsArenaImage } from './vsData';
import { VsArenaParticles } from './VsArenaParticles';

interface VsArenaSelectViewProps {
  arenas: ArenaMetadata[];
  selectedArena: ArenaMetadata;
  fighterA: StudentRecord;
  fighterB: StudentRecord;
  infiniteBattleTime?: boolean;
  onToggleInfiniteBattleTime?: () => void;
  onSelectArena: (arenaId: ArenaId) => void;
  onRandomArena: () => void;
  onConfirmArena: () => void;
  onBack: () => void;
}

export const VsArenaSelectView: React.FC<VsArenaSelectViewProps> = ({
  arenas,
  selectedArena,
  fighterA,
  fighterB,
  infiniteBattleTime = false,
  onToggleInfiniteBattleTime,
  onSelectArena,
  onRandomArena,
  onConfirmArena,
  onBack,
}) => {
  const powerA = useMemo(() => getPowerById(fighterA.powerId), [fighterA.powerId]);
  const powerB = useMemo(() => getPowerById(fighterB.powerId), [fighterB.powerId]);

  const previewUrl = getVsArenaImage(selectedArena.id);

  return (
    <div
      className="arena-screen safe-area-pad fixed inset-0 z-50 flex h-full w-full flex-col select-none"
      style={{ '--arena-color': selectedArena.accentHex } as React.CSSProperties}
    >
      {/* ========================================================================
          TOP PANORAMIC STAGE (~60% VIEWPORT): CROSSFADE PREVIEW + PARTICLES + FIGHTER CORNERS
         ======================================================================== */}
      <section className="relative min-h-0 flex-[1.45] overflow-hidden border-b border-white/15 bg-[#060913]">
        {/* Animated Panoramic Arena Preview */}
        <img
          key={selectedArena.id}
          src={previewUrl}
          alt={selectedArena.name}
          referrerPolicy="no-referrer"
          className="arena-preview pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Dynamic Arena-Tinted Atmospheric Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] transition-all duration-500"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${selectedArena.accentHex}33 0%, transparent 62%)`,
          }}
        />

        {/* Measured Contrast Scrims (Top + Bottom) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-[#060914]/82 via-transparent to-[#060914]/95"
        />

        {/* Thematic Real-Time Arena Particles */}
        <VsArenaParticles arenaId={selectedArena.id} />

        {/* TOP BAR OVERLAY: FIGHTER A CORNER | TITLE | FIGHTER B CORNER */}
        <div className="relative z-10 flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3">
          {/* Fighter A Compact Corner Frame */}
          <div className="flex items-center gap-2 rounded-sm border border-[#00bfff]/80 bg-[#071124]/88 p-1 pr-2.5 shadow-[0_0_16px_rgba(0,191,255,0.35)]">
            <img
              src={getCharacterPortraitDataUrl(fighterA, powerA)}
              alt={fighterA.name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-xs object-contain bg-[#060d1c] sm:h-11 sm:w-11"
            />
            <div className="min-w-0 leading-tight">
              <div className="font-mono-num text-[9px] font-bold text-sky-300 uppercase">
                Equipe A · Nv.{fighterA.level}
              </div>
              <div className="max-w-[115px] truncate font-display text-xs font-black text-white sm:max-w-[160px] sm:text-sm">
                {fighterA.name}
              </div>
            </div>
          </div>

          {/* Center Title */}
          <div className="hidden flex-col items-center text-center md:flex">
            <span className="font-display text-xs font-black tracking-[0.2em] text-white uppercase drop-shadow sm:text-sm">
              Seleção de Arena
            </span>
            <span className="font-mono-num text-[10px] font-semibold text-slate-300">
              14 Cenários 3D · Academia Nexus
            </span>
          </div>

          {/* Fighter B Compact Corner Frame */}
          <div className="flex items-center gap-2 rounded-sm border border-[#ff244d]/80 bg-[#1e0711]/88 p-1 pl-2.5 text-right shadow-[0_0_16px_rgba(255,36,77,0.35)]">
            <div className="min-w-0 leading-tight">
              <div className="font-mono-num text-[9px] font-bold text-rose-300 uppercase">
                Nv.{fighterB.level} · Equipe B
              </div>
              <div className="max-w-[115px] truncate font-display text-xs font-black text-white sm:max-w-[160px] sm:text-sm">
                {fighterB.name}
              </div>
            </div>
            <img
              src={getCharacterPortraitDataUrl(fighterB, powerB)}
              alt={fighterB.name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-xs object-contain bg-[#1a0710] sm:h-11 sm:w-11"
            />
          </div>
        </div>

        {/* BOTTOM PANORAMIC INFO & ACTIONS BAR */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-2 px-3 pb-2.5 sm:flex-nowrap sm:px-5 sm:pb-3.5">
          {/* Arena Name, Description & Thematic Color Bar */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                style={{
                  backgroundColor: selectedArena.accentHex,
                  boxShadow: `0 0 12px ${selectedArena.accentHex}`,
                }}
              />
              <span className="font-mono-num text-[10px] font-bold tracking-wider uppercase text-slate-200">
                Arena Selecionada · {selectedArena.accentHex}
              </span>
            </div>
            <h2
              key={`title-${selectedArena.id}`}
              className="mt-0.5 truncate font-display text-lg font-black tracking-wide text-white uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-3xl"
            >
              {selectedArena.name}
            </h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-200/95 sm:text-sm">
              {selectedArena.subtitle}
            </p>
            <p className="hidden text-[11px] text-slate-300/85 md:block">
              {selectedArena.environmentSummary}
            </p>
          </div>

          {/* Action Buttons: Voltar | Arena Aleatória | Confirmar Arena */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-xs border border-white/25 bg-[#0a1020]/85 px-3 py-1.5 text-xs font-bold text-slate-100 transition-colors hover:border-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar</span>
            </button>

            {onToggleInfiniteBattleTime && (
              <button
                type="button"
                onClick={onToggleInfiniteBattleTime}
                title="Alternar entre limite de 99 segundos e Tempo Infinito de Batalha"
                className={`flex items-center gap-1.5 rounded-xs border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  infiniteBattleTime
                    ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                    : 'border-white/30 bg-[#0a1020]/85 text-slate-200 hover:border-cyan-300 hover:text-cyan-200'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                <span>{infiniteBattleTime ? 'Tempo: Infinito' : 'Tempo: 99s'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRandomArena}
              title="Sortear uma das 14 arenas (F)"
              className="flex items-center gap-1.5 rounded-xs border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-amber-400 hover:bg-amber-500/20 hover:text-amber-200 whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Arena Aleatória</span>
            </button>

            <button
              type="button"
              onClick={onConfirmArena}
              style={{
                borderColor: selectedArena.accentHex,
                boxShadow: `0 0 20px ${selectedArena.accentHex}66`,
              }}
              className="flex items-center gap-1.5 rounded-xs border-2 bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 px-4 py-1.5 font-display text-xs font-black tracking-wider text-slate-950 uppercase transition-transform active:scale-95 hover:scale-105 sm:px-5 sm:text-sm whitespace-nowrap shrink-0"
            >
              <Check className="h-4 w-4" />
              <span>Confirmar Arena</span>
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================================
          BOTTOM 7 COLUMNS x 2 ROWS ARENA THUMBNAIL GRID (ALL 14 ARENAS)
         ======================================================================== */}
      <section
        aria-label="Grade das 14 Arenas"
        className="relative z-10 flex min-h-0 flex-1 flex-col justify-center bg-[#070b17] px-2.5 py-2 sm:px-5 sm:py-2.5"
      >
        <div className="arena-grid mx-auto h-full max-h-[240px] w-full max-w-[1360px]">
          {arenas.map((arena, idx) => {
            const isSelected = arena.id === selectedArena.id;
            return (
              <button
                key={arena.id}
                type="button"
                onMouseEnter={() => onSelectArena(arena.id)}
                onFocus={() => onSelectArena(arena.id)}
                onClick={() => {
                  if (isSelected) {
                    onConfirmArena();
                  } else {
                    onSelectArena(arena.id);
                  }
                }}
                onDoubleClick={onConfirmArena}
                style={
                  {
                    '--arena-color': arena.accentHex,
                  } as React.CSSProperties
                }
                aria-label={`${idx + 1}. ${arena.name}`}
                className={`arena-card group h-full w-full text-left ${
                  isSelected ? 'selected' : ''
                }`}
              >
                <img
                  src={getVsArenaImage(arena.id)}
                  alt={arena.name}
                  referrerPolicy="no-referrer"
                  decoding="async"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-1.5 pt-3 pb-1">
                  <div className="flex items-center gap-1">
                    {isSelected && (
                      <MapPin
                        className="h-2.5 w-2.5 shrink-0"
                        style={{ color: arena.accentHex }}
                      />
                    )}
                    <span className="truncate font-display text-[9px] leading-tight font-extrabold text-white sm:text-[10px]">
                      {arena.name}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
