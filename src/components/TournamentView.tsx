import React, { useMemo, useState } from 'react';
import {
  Check,
  FastForward,
  Play,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { MatchSummary, StudentRecord, TournamentMatch, TournamentState } from '../types/game';
import { getPowerById, getRarityMeta } from '../data/powersCatalog';

interface TournamentViewProps {
  students: StudentRecord[];
  tournament: TournamentState | null;
  history: MatchSummary[];
  onClose: () => void;
  onCreateTournament: (size: 8 | 16 | 30, selectedIds?: string[], keepOrder?: boolean) => void;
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
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderSize, setBuilderSize] = useState<8 | 16 | 30>(8);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [keepOrder, setKeepOrder] = useState(false);
  const [search, setSearch] = useState('');

  const byId = useMemo(
    () => Object.fromEntries(students.map((s) => [s.id, s])),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const pw = getPowerById(s.powerId);
      return (
        s.name.toLowerCase().includes(q) ||
        pw.name.toLowerCase().includes(q) ||
        pw.rarity.toLowerCase().includes(q)
      );
    });
  }, [students, search]);

  const roundNames = (size: 8 | 16 | 30, round: number): string => {
    if (size === 8) {
      return ['Quartas de Final', 'Semifinal', 'Final'][round] || `Fase ${round + 1}`;
    }
    if (size === 16) {
      return ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Final'][round] || `Fase ${round + 1}`;
    }
    return (
      ['Preliminar (30)', 'Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'][round] ||
      `Fase ${round + 1}`
    );
  };

  const totalRounds = tournament ? (tournament.size === 8 ? 3 : tournament.size === 16 ? 4 : 5) : 0;

  const openBuilder = (size: 8 | 16 | 30) => {
    setBuilderSize(size);
    setSelectedIds((prev) => prev.slice(0, size));
    setSearch('');
    setBuilderOpen(true);
  };

  const handleSizeChange = (size: 8 | 16 | 30) => {
    setBuilderSize(size);
    setSelectedIds((prev) => prev.slice(0, size));
  };

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= builderSize) return prev;
      return [...prev, id];
    });
  };

  const fillRemainingRandom = () => {
    setSelectedIds((prev) => {
      if (prev.length >= builderSize) return prev;
      const chosen = new Set(prev);
      const pool = students
        .filter((s) => !chosen.has(s.id))
        .sort(() => Math.random() - 0.5);
      return [...prev, ...pool.slice(0, builderSize - prev.length).map((s) => s.id)];
    });
  };

  const startCustomTournament = () => {
    onCreateTournament(builderSize, selectedIds, keepOrder);
    setBuilderOpen(false);
  };

  const remainingSlots = Math.max(0, builderSize - selectedIds.length);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-2 sm:p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full max-h-full w-full max-w-6xl flex-col overflow-hidden border border-slate-700 bg-[#0d1219] text-slate-100 shadow-2xl"
      >
        {/* HEADER */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-bold tracking-wide text-amber-300 sm:text-lg">
              Torneio Oficial da Academia Nexus
            </h2>
            <p className="hidden text-xs text-slate-400 md:block">
              Escolha exatamente quem participa da chave ou gere um torneio aleatório na Arena do Grande Torneio.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <button
              onClick={() => openBuilder(builderSize)}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                builderOpen
                  ? 'border border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Escolher Lutadores
            </button>
            <button
              onClick={() => {
                setBuilderOpen(false);
                onCreateTournament(8);
              }}
              className="flex items-center gap-1 border border-slate-600 bg-[#151f2d] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
              title="Criar chave aleatória de 8 lutadores"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Aleatório (8)
            </button>
            <button
              onClick={() => {
                setBuilderOpen(false);
                onCreateTournament(16);
              }}
              className="flex items-center gap-1 border border-slate-600 bg-[#151f2d] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
              title="Criar chave aleatória de 16 lutadores"
            >
              <Plus className="h-3.5 w-3.5" />
              Aleatório (16)
            </button>
            <button
              onClick={() => {
                setBuilderOpen(false);
                onCreateTournament(30);
              }}
              className="flex items-center gap-1 border border-amber-400/70 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              title="Criar Super Torneio aleatório de 30 alunos"
            >
              <Trophy className="h-3.5 w-3.5" />
              Super Torneio (30)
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

        {/* BODY */}
        {builderOpen ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Builder Controls Bar */}
            <div className="shrink-0 space-y-2.5 border-b border-slate-800 bg-[#101722] px-3 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xs font-bold tracking-wider text-amber-300">
                    TAMANHO DA CHAVE:
                  </span>
                  <button
                    onClick={() => handleSizeChange(8)}
                    className={`border px-3 py-1 text-xs font-bold transition-colors ${
                      builderSize === 8
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-[#151f2d] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    8 Lutadores
                  </button>
                  <button
                    onClick={() => handleSizeChange(16)}
                    className={`border px-3 py-1 text-xs font-bold transition-colors ${
                      builderSize === 16
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-[#151f2d] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    16 Lutadores
                  </button>
                  <button
                    onClick={() => handleSizeChange(30)}
                    className={`border px-3 py-1 text-xs font-bold transition-colors ${
                      builderSize === 30
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-[#151f2d] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    30 Alunos (Super Torneio)
                  </button>
                  <span className="ml-1 font-mono-num text-xs font-bold text-emerald-300">
                    {selectedIds.length} / {builderSize} escolhidos
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={fillRemainingRandom}
                    disabled={remainingSlots === 0}
                    className="flex items-center gap-1 border border-slate-600 bg-[#151f2d] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Completar Restante
                  </button>
                  <button
                    onClick={() => setSelectedIds([])}
                    disabled={selectedIds.length === 0}
                    className="flex items-center gap-1 border border-slate-700 bg-[#151f2d] px-2.5 py-1 text-xs text-slate-300 hover:border-rose-400 hover:text-rose-200 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Limpar
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-[200px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar aluno ou poder..."
                    className="w-full border border-slate-700 bg-[#0b1018] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 select-none">
                  <input
                    type="checkbox"
                    checked={keepOrder}
                    onChange={(e) => setKeepOrder(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-500"
                  />
                  <span>Manter ordem escolhida (#1×#2, #3×#4...)</span>
                </label>
              </div>

              {/* Selected Roster Strip */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedIds.map((id, idx) => {
                    const st = byId[id];
                    if (!st) return null;
                    return (
                      <button
                        key={id}
                        onClick={() => toggleStudent(id)}
                        title="Clique para remover do torneio"
                        className="flex items-center gap-1 border border-amber-500/60 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-100 hover:border-rose-400 hover:bg-rose-500/20"
                      >
                        <span className="font-mono-num text-[10px] font-bold text-amber-300">
                          #{idx + 1}
                        </span>
                        <span>{st.name}</span>
                        <X className="h-3 w-3 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fighter Selection Grid */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {filteredStudents.map((s) => {
                  const pw = getPowerById(s.powerId);
                  const rarityMeta = getRarityMeta(pw.rarity);
                  const orderIdx = selectedIds.indexOf(s.id);
                  const isSelected = orderIdx !== -1;
                  const isFull = !isSelected && selectedIds.length >= builderSize;

                  return (
                    <button
                      key={s.id}
                      onClick={() => toggleStudent(s.id)}
                      disabled={isFull}
                      className={`flex items-center justify-between gap-2 border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : isFull
                          ? 'cursor-not-allowed border-slate-800/70 bg-[#0f151f] text-slate-500 opacity-50'
                          : 'border-slate-800 bg-[#121923] text-slate-200 hover:border-slate-500 hover:bg-[#172130]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-xs font-bold sm:text-sm">
                            {s.name}
                          </span>
                          <span className="shrink-0 font-mono-num text-[10px] text-amber-400">
                            Nv.{s.level || 1}
                          </span>
                        </div>
                        <div className={`truncate text-[11px] ${rarityMeta.textColor}`}>
                          {pw.name} · {pw.rarity}
                        </div>
                        <div className="mt-0.5 font-mono-num text-[10px] text-slate-400">
                          Rank {s.rank}-{s.rankLevel} · {s.wins}V / {s.losses}D
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isSelected ? (
                          <div className="flex items-center gap-1 bg-amber-500 px-2 py-1 font-mono-num text-[11px] font-bold text-slate-950">
                            <Check className="h-3 w-3" />#{orderIdx + 1}
                          </div>
                        ) : (
                          <span className="border border-slate-700 bg-[#0d131c] px-2 py-1 text-[10px] text-slate-400">
                            Adicionar
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Builder Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#101722] px-3 py-2.5 sm:px-5">
              <div className="text-xs text-slate-400">
                {selectedIds.length === 0
                  ? `Selecione até ${builderSize} lutadores (vagas vazias podem ser completadas automaticamente).`
                  : remainingSlots > 0
                  ? `${selectedIds.length} escolhido(s) — ${remainingSlots} vaga(s) restante(s) serão completadas aleatoriamente ao iniciar.`
                  : `Chave completa com ${builderSize} lutadores prontos!`}
              </div>
              <div className="flex items-center gap-2">
                {tournament && (
                  <button
                    onClick={() => setBuilderOpen(false)}
                    className="border border-slate-600 bg-[#151f2d] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-400"
                  >
                    Voltar à Chave Atual
                  </button>
                )}
                <button
                  onClick={startCustomTournament}
                  disabled={selectedIds.length === 0}
                  className="flex items-center gap-1.5 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {remainingSlots > 0
                    ? `Iniciar Torneio (+${remainingSlots} aleatórios)`
                    : `Iniciar Torneio (${builderSize} Escolhidos)`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {!tournament ? (
              <div className="mx-auto max-w-lg border border-slate-800 bg-[#111822] p-8 text-center">
                <Trophy className="mx-auto h-10 w-10 text-amber-400" />
                <h3 className="mt-3 font-display text-xl font-bold text-white">
                  Nenhum Torneio em Andamento
                </h3>
                <p className="mt-1.5 text-sm text-slate-400">
                  Escolha exatamente quais alunos despertos entram na chave (8, 16 ou Super Torneio de 30 alunos) ou gere um sorteio automático.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    onClick={() => openBuilder(8)}
                    className="flex items-center gap-1.5 bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <Users className="h-4 w-4" />
                    Escolher (8)
                  </button>
                  <button
                    onClick={() => openBuilder(16)}
                    className="flex items-center gap-1.5 border border-amber-400/70 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <Users className="h-4 w-4" />
                    Escolher (16)
                  </button>
                  <button
                    onClick={() => openBuilder(30)}
                    className="flex items-center gap-1.5 border border-amber-400 bg-amber-500/20 px-4 py-2 text-sm font-bold text-amber-100 hover:bg-amber-500/30"
                  >
                    <Trophy className="h-4 w-4" />
                    Super Torneio (30)
                  </button>
                  <button
                    onClick={() => onCreateTournament(30)}
                    className="border border-slate-600 bg-[#16202e] px-4 py-2 text-sm font-medium text-slate-100 hover:border-amber-400"
                  >
                    Sortear 30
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

                <div
                  className={`grid grid-cols-1 gap-4 ${
                    totalRounds >= 5
                      ? 'md:grid-cols-3 lg:grid-cols-5'
                      : 'md:grid-cols-3 lg:grid-cols-4'
                  }`}
                >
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
                          const isBye = Boolean(m.round === 0 && s1 && !s2 && m.winnerId === s1.id);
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
                                <span className="truncate">
                                  {s2 ? s2.name : isBye ? 'BYE (Cabeça de Chave)' : 'Aguardando...'}
                                </span>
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
        )}
      </div>
    </div>
  );
};
