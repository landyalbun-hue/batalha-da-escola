import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Rarity } from '../types/game';
import { getRarityMeta, POWERS_CATALOG, RARITY_TABLE } from '../data/powersCatalog';

interface PowersCatalogViewProps {
  onClose: () => void;
}

export const PowersCatalogView: React.FC<PowersCatalogViewProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'Todos'>('Todos');
  const [onlyInitial30, setOnlyInitial30] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POWERS_CATALOG.filter((p) => {
      if (onlyInitial30 && !p.isInitial30) return false;
      if (rarityFilter !== 'Todos' && p.rarity !== rarityFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.weakness.toLowerCase().includes(q) ||
        p.techniques.some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [query, rarityFilter, onlyInitial30]);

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
              Catálogo de Despertares — {POWERS_CATALOG.length} Poderes Distintos
            </h2>
            <p className="hidden text-xs text-slate-400 md:block">
              A raridade indica a chance de despertar, nunca força automática. Qualquer poder pode atingir o Rank EX.
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex shrink-0 items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap"
            aria-label="Fechar catálogo"
          >
            <X className="h-3.5 w-3.5" />
            Fechar
          </button>
        </div>

        {/* Filter Bar & Rarity Distribution */}
        <div className="space-y-3 border-b border-slate-800 bg-[#101620] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar poder, técnica ou fraqueza..."
                className="w-full border border-slate-700 bg-[#141c28] py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={onlyInitial30}
                onChange={(e) => setOnlyInitial30(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              Apenas os 30 Poderes Iniciais
            </label>
            <div className="font-mono-num text-xs text-slate-400">
              Exibindo {filtered.length} de {POWERS_CATALOG.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setRarityFilter('Todos')}
              className={`border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                rarityFilter === 'Todos'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-[#141c28] text-slate-300 hover:border-slate-500'
              }`}
            >
              Todos
            </button>
            {RARITY_TABLE.map((r) => (
              <button
                key={r.rarity}
                onClick={() => setRarityFilter(r.rarity)}
                className={`border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  rarityFilter === r.rarity
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-[#141c28] text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className={r.textColor}>{r.rarity}</span>{' '}
                <span className="font-mono-num text-slate-400">
                  {r.rarity === 'Não Listado' ? 'Acima de todos' : `${r.probability}%`}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Grid of Powers */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const rMeta = getRarityMeta(p.rarity);
              return (
                <div key={p.id} className="border border-slate-800 bg-[#121923] p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-sm font-bold text-white">{p.name}</div>
                    <span className={`shrink-0 font-medium ${rMeta.textColor}`}>{p.rarity}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono-num text-[11px] text-slate-400">
                    <span>Custo {p.baseEnergyCost}</span>
                    <span>·</span>
                    <span>Alcance {p.baseRange}m</span>
                    <span>·</span>
                    <span>Recarga {p.baseCooldown}s</span>
                    {p.isInitial30 && (
                      <>
                        <span>·</span>
                        <span className="text-amber-300">Elenco Inicial</span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 text-slate-300">{p.combatBehavior}</p>
                  <p className="mt-1 text-rose-300/90">Fraqueza: {p.weakness}</p>
                  <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                    Técnicas: {p.techniques.map((t) => t.name).join(' · ')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
