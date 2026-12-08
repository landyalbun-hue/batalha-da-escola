import React, { useMemo } from 'react';
import { Award, CheckCircle2, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { StudentRecord, TournamentWishId } from '../types/game';
import { getPowerById, getRarityMeta } from '../data/powersCatalog';
import { getChampionPreferredWish, TOURNAMENT_WISH_OPTIONS } from '../data/studentsInitial';

interface ChampionCutsceneOverlayProps {
  champion: StudentRecord;
  tournamentName: string;
  wishGranted: boolean;
  wishSummary?: string;
  unlockedMoves: string[];
  onGrantWish: (wishId: TournamentWishId) => void;
  onExitToArena: () => void;
  onOpenTournament: () => void;
}

export const ChampionCutsceneOverlay: React.FC<ChampionCutsceneOverlayProps> = ({
  champion,
  tournamentName,
  wishGranted,
  wishSummary,
  unlockedMoves,
  onGrantWish,
  onExitToArena,
  onOpenTournament,
}) => {
  const power = getPowerById(champion.powerId);
  const rarityMeta = getRarityMeta(power.rarity);
  const preference = useMemo(() => getChampionPreferredWish(champion), [champion]);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* Top PS1 Cinematic Letterbox Bar */}
      <div className="pointer-events-auto flex shrink-0 items-center justify-between gap-2 border-b border-amber-500/50 bg-[#080c12]/95 px-3 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Trophy className="h-4 w-4 shrink-0 text-amber-400 sm:h-5 sm:w-5" />
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold tracking-widest text-amber-300 sm:text-sm">
              CAMPEÃO DO GRANDE TORNEIO · {tournamentName.toUpperCase()}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-300">
              <span className="font-display font-bold text-white">{champion.name}</span>
              <span className="font-mono-num text-amber-400">Nv.{champion.level || 1}</span>
              <span className="text-slate-600">·</span>
              <span className={rarityMeta.textColor}>{power.name}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num text-slate-400">
                {champion.tournamentsWon} {champion.tournamentsWon === 1 ? 'Título' : 'Títulos'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onExitToArena}
          className="flex shrink-0 items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap"
        >
          <X className="h-3.5 w-3.5" />
          Sair da Cutscene
        </button>
      </div>

      {/* Center stays 100% open so the 3D Champion standing on the golden podium with fireworks & cheering crowd shines! */}
      <div className="flex-1" />

      {/* Bottom PS1 Cinematic Letterbox & Pedido do Campeão Panel */}
      <div className="pointer-events-auto shrink-0 border-t border-amber-500/50 bg-[#080c12]/95 px-3 py-2.5 sm:px-5 sm:py-3">
        <div className="mx-auto max-w-6xl">
          {!wishGranted ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-amber-300">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    PEDIDO DO CAMPEÃO — ESCOLHA A RECOMPENSA PERMANENTE
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs italic text-slate-200">
                    {preference.speech}
                  </p>
                </div>
                <button
                  onClick={() => onGrantWish(preference.wishId)}
                  className="flex shrink-0 items-center gap-1.5 bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Atender Pedido Sugerido
                </button>
              </div>

              {/* Compact 3x2 or 6-col horizontal grid of all Champion Wishes */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                {TOURNAMENT_WISH_OPTIONS.map((opt) => {
                  const isPreferred = opt.id === preference.wishId;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => onGrantWish(opt.id)}
                      className={`border px-2.5 py-1.5 text-left transition-colors ${
                        isPreferred
                          ? 'border-amber-400 bg-amber-500/15 text-white hover:bg-amber-500/25'
                          : 'border-slate-700 bg-[#121a26] text-slate-200 hover:border-amber-400 hover:bg-[#192435]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-display text-xs font-bold text-amber-200">
                        <span className="truncate">{opt.title}</span>
                        {isPreferred && (
                          <span className="shrink-0 text-[10px] font-semibold text-amber-400">★</span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono-num text-[10px] text-emerald-300">
                        {opt.effectLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  PEDIDO DO CAMPEÃO CONCEDIDO!
                </div>
                <p className="mt-0.5 text-xs font-medium text-slate-100">
                  {wishSummary || 'Recompensa aplicada permanentemente na ficha do campeão.'}
                </p>
                {unlockedMoves.length > 0 && (
                  <p className="mt-0.5 text-[11px] text-amber-300">
                    Novos golpes desbloqueados: {unlockedMoves.join(', ')}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={onOpenTournament}
                  className="flex items-center gap-1.5 border border-slate-600 bg-[#151f2d] px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Ver Chave / Novo Torneio
                </button>
                <button
                  onClick={onExitToArena}
                  className="flex items-center gap-1.5 bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  <Swords className="h-3.5 w-3.5" />
                  Voltar à Arena 3D
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
