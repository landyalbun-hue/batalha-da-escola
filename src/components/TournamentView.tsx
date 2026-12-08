import React from 'react';
import { FastForward, Play, Plus, Sparkles, Trophy, X } from 'lucide-react';
import { MatchSummary, StudentRecord, TournamentMatch, TournamentState } from '../types/game';
import { getPowerById } from '../data/powersCatalog';

interface TournamentViewProps {
  students: StudentRecord[];
  tournament: TournamentState | null;
  history: MatchSummary[];
  onClose: () => void;
  onCreateTournament: (size: 8 | 16) => void;
  onWatchMatch: (match: TournamentMatch) => void;
  onSimulateMatch: (match: TournamentMatch) => void;
  onOpenChampionCutscene: () => void;
}

export const TournamentView: React.FC<TournamentViewProps> = ({
  students,
  tournament,
  history,
  onClose,
  onCreateTournament,
  onWatchMatch,
  onSimulateMatch,
  onOpenChampionCutscene,
}) => {
  const byId = Object.fromEntries(students.map((s) => [s.id, s]));

  const roundNames = (size: 8 | 16, round: number): string => {
    if (size === 8) {
      return ['Quartas de Final', 'Semifinal', 'Final'][round] || `Fase ${round + 1}`;
    }
    return ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Final'][round] || `Fase ${round + 1}`;
  };

  const totalRounds = tournament ? (tournament.size === 8 ? 3 : 4) : 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-2 sm:p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full max-h-full w-full max-w-6xl flex-col overflow-hidden border border-slate-700 bg-[#0d1219] text-slate-100 shadow-2xl"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-bold tracking-wide text-amber-300 sm:text-lg">
              Torneio Oficial da Academia Nexus
            </h2>
            <p className="hidden text-xs text-slate-400 md:block">
              Assista qualquer confronto ao vivo na Arena do Grande Torneio ou simule chaves secundárias.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <button
              onClick={() => onCreateTournament(8)}
              className="flex items-center gap-1 bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Torneio (8)
            </button>
            <button
              onClick={() => onCreateTournament(16)}
              className="flex items-center gap-1 border border-slate-600 bg-[#151f2d] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Grande Torneio (16)
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap"
              aria-label="Fechar torneio"
            >
              <X className="h-3.5 w-3.5" />
              Fechar
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!tournament ? (
            <div className="mx-auto max-w-lg border border-slate-800 bg-[#111822] p-8 text-center">
              <Trophy className="mx-auto h-10 w-10 text-amber-400" />
              <h3 className="mt-3 font-display text-xl font-bold text-white">
                Nenhum Torneio em Andamento
              </h3>
              <p className="mt-1.5 text-sm text-slate-400">
                Crie uma chave eliminatória com 8 ou 16 alunos despertos para testar estratégias autônomas e coroar um campeão.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  onClick={() => onCreateTournament(8)}
                  className="bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Iniciar Chave de 8
                </button>
                <button
                  onClick={() => onCreateTournament(16)}
                  className="border border-slate-600 bg-[#16202e] px-4 py-2 text-sm font-medium text-slate-100 hover:border-amber-400"
                >
                  Iniciar Chave de 16
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {tournament.championId && byId[tournament.championId] && (
                <div className="border border-amber-400/60 bg-amber-500/10 p-4 text-center">
                  <div className="font-display text-xs font-semibold tracking-widest text-amber-300">
                    CAMPEÃO DA ACADEMIA NEXUS
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold text-white">
                    {byId[tournament.championId].name}
                  </div>
                  <div className="text-xs text-slate-300">
                    Nv.{byId[tournament.championId].level || 1} ·{' '}
                    {getPowerById(byId[tournament.championId].powerId).name} · Rank{' '}
                    {byId[tournament.championId].rank}-{byId[tournament.championId].rankLevel}
                  </div>
                  {tournament.wishSummary && (
                    <div className="mt-1.5 text-xs font-medium text-emerald-300">
                      {tournament.wishSummary}
                    </div>
                  )}
                  <div className="mt-3 flex justify-center">
                    <button
                      onClick={() => {
                        onOpenChampionCutscene();
                        onClose();
                      }}
                      className="flex items-center gap-1.5 bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {tournament.wishGranted
                        ? 'Rever Cutscene do Campeão'
                        : 'Assistir Cutscene e Fazer Pedido do Campeão'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: totalRounds }).map((_, round) => {
                  const roundMatches = tournament.matches.filter((m) => m.round === round);
                  return (
                    <div key={round} className="space-y-3">
                      <h3 className="border-b border-slate-800 pb-1.5 font-display text-sm font-bold text-amber-300">
                        {roundNames(tournament.size, round)}
                      </h3>
                      {roundMatches.map((m) => {
                        const s1 = m.p1Id ? byId[m.p1Id] : null;
                        const s2 = m.p2Id ? byId[m.p2Id] : null;
                        const playable = Boolean(s1 && s2 && !m.winnerId);
                        return (
                          <div
                            key={m.id}
                            className="border border-slate-800 bg-[#121923] p-3 text-xs"
                          >
                            <div
                              className={`flex items-center justify-between py-1 ${
                                m.winnerId && m.winnerId === s1?.id ? 'font-bold text-amber-300' : 'text-slate-200'
                              }`}
                            >
                              <span className="truncate">{s1 ? s1.name : 'Aguardando...'}</span>
                              {s1 && <span className="font-mono-num text-[10px] text-slate-400">{s1.rank}-{s1.rankLevel}</span>}
                            </div>
                            <div className="my-1 border-t border-slate-800/80" />
                            <div
                              className={`flex items-center justify-between py-1 ${
                                m.winnerId && m.winnerId === s2?.id ? 'font-bold text-amber-300' : 'text-slate-200'
                              }`}
                            >
                              <span className="truncate">{s2 ? s2.name : 'Aguardando...'}</span>
                              {s2 && <span className="font-mono-num text-[10px] text-slate-400">{s2.rank}-{s2.rankLevel}</span>}
                            </div>

                            {playable && (
                              <div className="mt-2.5 flex gap-1.5">
                                <button
                                  onClick={() => {
                                    onWatchMatch(m);
                                    onClose();
                                  }}
                                  className="flex flex-1 items-center justify-center gap-1 bg-amber-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                                >
                                  <Play className="h-3 w-3" /> Assistir 3D
                                </button>
                                <button
                                  onClick={() => onSimulateMatch(m)}
                                  className="flex items-center justify-center gap-1 border border-slate-700 bg-[#182230] px-2 py-1.5 text-[11px] text-slate-200 hover:border-slate-500"
                                  title="Simular resultado rápido"
                                >
                                  <FastForward className="h-3 w-3" /> Simular
                                </button>
                              </div>
                            )}

                            {m.winnerId && (
                              <div className="mt-1.5 text-[10px] text-emerald-400">
                                Vencedor: {byId[m.winnerId]?.name} ({m.reason || 'Vitória'})
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Academy Match History */}
          {history.length > 0 && (
            <div className="mt-8 border-t border-slate-800 pt-5">
              <h3 className="mb-3 font-display text-sm font-bold text-slate-200">
                Histórico Recente de Combates ({history.length})
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {history.slice(0, 9).map((h) => {
                  const s1 = byId[h.p1Id];
                  const s2 = byId[h.p2Id];
                  const win = h.winnerId ? byId[h.winnerId] : null;
                  return (
                    <div key={h.id} className="border border-slate-800 bg-[#111822] px-3 py-2 text-xs">
                      <div className="font-semibold text-slate-200">
                        {s1?.name || h.p1Id} vs {s2?.name || h.p2Id}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Vencedor: <span className="text-amber-300">{win ? win.name : 'Empate'}</span> · {h.reason} ·{' '}
                        <span className="font-mono-num">{h.durationSec}s</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
