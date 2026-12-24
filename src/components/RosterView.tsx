import React, { useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Dumbbell, Flame, RotateCcw, Search, Shuffle, Sparkles, Swords, X } from 'lucide-react';
import { StudentAttributes, StudentRecord } from '../types/game';
import {
  ATTRIBUTE_LABELS,
  getStudentPowerRating,
  getXpRequiredForCharacterLevel,
  getXpRequiredForNextLevel,
} from '../data/studentsInitial';
import {
  getPowerById,
  getRarityMeta,
  getTechniqueUnlockLevel,
  getUnlockedMartialMoves,
  getUnlockedTechniques,
  MARTIAL_MOVES_LADDER,
  RANK_TITLES,
} from '../data/powersCatalog';
import {
  getCharacterPortraitDataUrl,
  NEXUS_PORTRAIT_FRAME_URL,
  POWER_ARCHETYPE_LABELS,
} from '../utils/characterPortrait';
import {
  NEXUS_CONCEPT_FULLBODY_URL,
  NEXUS_FIVE_PASSIVES,
} from '../engine/primordialDemonsData';
import {
  canKaijuMegaEvolve,
  getKaijuForm,
  KAIJU_FORMS,
  MEGA_FORM,
} from '../engine/kaijuMesh';
import {
  DEFAULT_MAIKE_INVENTORY_IDS,
  getEquipmentById,
  MAIKE_PROGRESSION_LADDER,
} from '../engine/maikeSystem';
import {
  CLARK_CONFIG,
  CLARK_STUDENT_ID,
  formatMassLongPt,
  getClarkNextAbility,
  getLiftingCapacity,
} from '../engine/clarkSystem';
import {
  getUltimateDamageRatio,
  getUltimateDefinition,
  getUltimateUnlockLevel,
} from '../engine/ultimates/ultimateRegistry';
import {
  getUltimate2DamageRatio,
  getUltimate2Definition,
} from '../engine/ultimates/ultimate2Registry';
import {
  resolveVxSkin,
  VX_PROGRESSION_MILESTONES,
  VX_SKINS,
  VX_STUDENT_ID,
} from '../engine/vxSystem';

interface RosterViewProps {
  students: StudentRecord[];
  p1Id: string;
  p2Id: string;
  onClose: () => void;
  onSelectFighter: (side: 1 | 2, studentId: string) => void;
  onStartDuel: (id1: string, id2: string) => void;
  onTrainStudent: (studentId: string, focus: 'fisico' | 'poder' | 'tatico') => void;
  onLevelUpStudent: (studentId: string, levels: number) => { newLevel: number; unlockedMoves: string[] };
  onLevelDownStudent: (studentId: string, levels: number, resetToOne?: boolean) => { newLevel: number };
  onRerollAllPowers: (use200: boolean) => void;
  onRerollSinglePower: (studentId: string) => void;
  onRestoreOriginalPowers: () => void;
  onToggleStudentUltimate?: (studentId: string) => void;
  onChangeStudentSkin?: (studentId: string, skinId: string) => void;
  onResetSave?: () => void;
  gameDay: number;
  onAdvanceGameDay: () => void;
}

export const RosterView: React.FC<RosterViewProps> = ({
  students,
  p1Id,
  p2Id,
  onClose,
  onSelectFighter,
  onStartDuel,
  onTrainStudent,
  onLevelUpStudent,
  onLevelDownStudent,
  onRerollAllPowers,
  onRerollSinglePower,
  onRestoreOriginalPowers,
  onToggleStudentUltimate,
  onChangeStudentSkin,
  onResetSave,
  gameDay,
  onAdvanceGameDay,
}) => {
  const [selectedId, setSelectedId] = useState<string>(p1Id || students[0].id);
  const [query, setQuery] = useState('');
  const [trainNotice, setTrainNotice] = useState<string | null>(null);

  const selected = useMemo(
    () => students.find((s) => s.id === selectedId) || students[0],
    [students, selectedId],
  );
  const power = getPowerById(selected.powerId);
  const rarityMeta = getRarityMeta(power.rarity);
  const studentLevel = selected.level || 1;
  const unlockedTechs = getUnlockedTechniques(power, selected.rank, studentLevel);
  const unlockedMartial = getUnlockedMartialMoves(studentLevel);
  const xpNeededRank = getXpRequiredForNextLevel(selected.rank, selected.rankLevel);
  const xpNeededLevel = getXpRequiredForCharacterLevel(studentLevel);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const pw = getPowerById(s.powerId);
      return (
        s.name.toLowerCase().includes(q) ||
        (s.role || 'aluno').toLowerCase().includes(q) ||
        pw.name.toLowerCase().includes(q) ||
        pw.rarity.toLowerCase().includes(q)
      );
    });
  }, [students, query]);

  const selectedPortrait = useMemo(
    () => getCharacterPortraitDataUrl(selected, power),
    [selected, power],
  );

  const handleTrain = (focus: 'fisico' | 'poder' | 'tatico') => {
    onTrainStudent(selected.id, focus);
    const label =
      focus === 'fisico'
        ? 'Treino físico concluído (+XP de Nível e condicionamento).'
        : focus === 'poder'
        ? 'Treino de despertar concluído (+XP de Nível e domínio do poder).'
        : 'Treino tático concluído (+XP de Nível e leitura de combate).';
    setTrainNotice(label);
    window.setTimeout(() => setTrainNotice(null), 2600);
  };

  const handleManualLevelUp = (levels: number) => {
    if (studentLevel >= 100) return;
    const { newLevel, unlockedMoves } = onLevelUpStudent(selected.id, levels);
    const extra =
      unlockedMoves.length > 0
        ? ` Novos golpes liberados: ${unlockedMoves.join(', ')}.`
        : '';
    setTrainNotice(`${selected.name} subiu para o Nível ${newLevel}!${extra}`);
    window.setTimeout(() => setTrainNotice(null), 3800);
  };

  const handleManualLevelDown = (levels: number, resetToOne = false) => {
    if (studentLevel <= 1) return;
    const { newLevel } = onLevelDownStudent(selected.id, levels, resetToOne);
    setTrainNotice(
      resetToOne
        ? `${selected.name} voltou ao Nível 1 e atributos iniciais.`
        : `${selected.name} reduziu para o Nível ${newLevel}.`,
    );
    window.setTimeout(() => setTrainNotice(null), 3000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-2 sm:p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full max-h-full w-full max-w-6xl flex-col overflow-hidden border border-slate-700 bg-[#0d1219] text-slate-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-bold tracking-wide text-amber-300 sm:text-lg">
              Modificar Personagens — {students.length} Despertos
            </h2>
            <p className="hidden text-xs text-slate-400 md:block">
              Treine atributos, ajuste níveis de combate, sorteie novos poderes e organize o elenco sem telas 3D pesadas.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <button
              onClick={() => onRerollAllPowers(true)}
              className="flex items-center gap-1 border border-slate-600 bg-[#151f2d] px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:border-amber-400 whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5 text-amber-400" />
              Sortear (200)
            </button>
            <button
              onClick={onRestoreOriginalPowers}
              className="flex items-center gap-1 border border-slate-700 bg-[#151f2d] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Originais
            </button>
            {onResetSave && (
              <button
                onClick={onResetSave}
                className="flex items-center gap-1 border border-rose-900/70 bg-rose-950/35 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:border-rose-500 whitespace-nowrap"
              >
                Resetar Save
              </button>
            )}
            <button
              onClick={onClose}
              className="flex items-center gap-1 border border-rose-500/80 bg-rose-600/90 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap"
              aria-label="Fechar elenco"
            >
              <X className="h-3.5 w-3.5" />
              Voltar
            </button>
          </div>
        </div>

        {/* Main 2-column horizontal split */}
        <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr] sm:grid-cols-[300px_1fr]">
          {/* Left: Searchable Student List */}
          <div className="flex min-h-0 flex-col border-r border-slate-800">
            <div className="border-b border-slate-800 p-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar nome, cargo ou poder..."
                  className="w-full border border-slate-700 bg-[#121923] py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filtered.map((s) => {
                const pw = getPowerById(s.powerId);
                const rMeta = getRarityMeta(pw.rarity);
                const active = s.id === selected.id;
                const isP1 = s.id === p1Id;
                const isP2 = s.id === p2Id;
                const portraitUrl = getCharacterPortraitDataUrl(s, pw);
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className={`flex w-full items-center justify-between gap-2 border-b border-slate-800/70 px-2.5 py-2 text-left transition-colors ${
                      active ? 'bg-[#1a2535] text-white' : 'hover:bg-[#131b26] text-slate-300'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={portraitUrl}
                        alt={s.name}
                        className="h-9 w-9 shrink-0 border border-slate-700 bg-[#0b1018] object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold">{s.name}</span>
                          {s.role === 'Professor' && (
                            <span className="shrink-0 border border-sky-500/60 bg-sky-500/15 px-1 text-[9px] font-bold tracking-wider text-sky-300 uppercase">
                              Prof
                            </span>
                          )}
                          {s.role === 'Vilão' && (
                            <span className="shrink-0 border border-rose-500/60 bg-rose-500/15 px-1 text-[9px] font-bold tracking-wider text-rose-300 uppercase">
                              Vilão
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <span className="font-mono-num font-semibold text-amber-400">
                            Nv.{s.level || 1}
                          </span>
                          <span>·</span>
                          <span className={`truncate ${rMeta.textColor}`}>{pw.name}</span>
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-[11px]">
                      {isP1 && <span className="text-amber-400">J1</span>}
                      {isP2 && <span className="text-sky-400">J2</span>}
                      {!isP1 && !isP2 && (
                        <span className="text-slate-500">
                          {s.wins}V-{s.losses}D
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Detailed Student Dossier + 2D Portrait Card (no 3D viewer clutter) */}
          <div className="overflow-y-auto p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_1fr]">
              {/* Clean 2D Character Portrait & Power Type Card */}
              <div className="flex flex-col gap-3">
                <div className="relative overflow-hidden border border-purple-500/45 bg-[#0b101d] shadow-[0_0_24px_rgba(147,51,234,0.18)]">
                  <div className="relative aspect-square w-full overflow-hidden">
                    <img
                      src={selectedPortrait}
                      alt={selected.name}
                      className="h-full w-full object-cover"
                    />
                    <img
                      src={NEXUS_PORTRAIT_FRAME_URL}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-45 mix-blend-screen"
                    />
                  </div>
                  <div className="border-t border-slate-800 bg-[#0b1018] px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Tipo de Poder
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        {selected.visual.height.toFixed(2)}m · {selected.age} anos
                      </span>
                    </div>
                    <div className="mt-0.5 font-display text-xs font-bold text-amber-300">
                      {POWER_ARCHETYPE_LABELS[power.archetype]}
                    </div>
                  </div>
                </div>

                {/* Quick Arena Assign */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onSelectFighter(1, selected.id)}
                    className={`border px-2 py-2 text-xs font-semibold transition-colors ${
                      p1Id === selected.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-slate-700 bg-[#141d29] text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    Definir Lutador 1
                  </button>
                  <button
                    onClick={() => onSelectFighter(2, selected.id)}
                    className={`border px-2 py-2 text-xs font-semibold transition-colors ${
                      p2Id === selected.id
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-slate-700 bg-[#141d29] text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    Definir Lutador 2
                  </button>
                </div>

                <button
                  onClick={() => {
                    const opp = selected.id === p1Id ? p2Id : p1Id;
                    onStartDuel(
                      selected.id,
                      opp === selected.id ? students[selected.number % students.length].id : opp,
                    );
                  }}
                  className="flex w-full items-center justify-center gap-2 bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  <Swords className="h-4 w-4" />
                  Enviar para Arena 3D
                </button>

                {selected.id === 'nexus' && (
                  <div className="space-y-2 border border-purple-500/40 bg-[#120d1d] p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-purple-300 uppercase">
                      <span>Forma Absoluta · 4,20 m · 850 kg</span>
                      <span className="text-amber-300">6 Elementos</span>
                    </div>
                    <img
                      src={NEXUS_CONCEPT_FULLBODY_URL}
                      alt="Nexus, o Demônio da Convergência"
                      className="w-full border border-purple-500/30 object-cover"
                    />
                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                        5 Habilidades Passivas
                      </div>
                      {NEXUS_FIVE_PASSIVES.map((p) => (
                        <div key={p.name} className="border-l-2 pl-2 text-[11px] leading-snug text-slate-300" style={{ borderColor: p.colorHex }}>
                          <span className="font-semibold text-white">{p.name}:</span> {p.summary}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Info & Progression */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span
                        className={
                          selected.role === 'Professor'
                            ? 'font-semibold text-sky-300'
                            : selected.role === 'Vilão'
                            ? 'font-semibold text-rose-400'
                            : ''
                        }
                      >
                        {selected.role || 'Aluno'} {String(selected.number).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span>{selected.age} anos</span>
                      <span>·</span>
                      <span>
                        Índice de Combate{' '}
                        <span className="font-mono-num text-slate-200">{getStudentPowerRating(selected)}</span>
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white">{selected.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
                      <span className="font-semibold text-amber-300">{power.name}</span>
                      <span className="text-slate-600">·</span>
                      <span className={rarityMeta.textColor}>
                        {power.rarity === 'Desconhecida' ? 'Raridade Desconhecida (???)' : `Raridade ${power.rarity}`}
                      </span>
                      <span className="text-slate-600">·</span>
                      <button
                        onClick={() => onRerollSinglePower(selected.id)}
                        className="text-xs text-sky-400 underline-offset-2 hover:underline"
                      >
                        Sortear outro poder
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl font-bold text-amber-400">
                      Nível {studentLevel} · Rank {selected.rank}-{selected.rankLevel}
                    </div>
                    <div className="text-xs text-slate-400">{RANK_TITLES[selected.rank]}</div>
                    <div className="mt-1 font-mono-num text-[11px] text-slate-400">
                      {selected.wins} Vitórias · {selected.losses} Derrotas · {selected.kos} KOs
                    </div>
                  </div>
                </div>

                {/* Level & Rank XP Progress + Training Actions */}
                <div className="space-y-2.5 border border-slate-800 bg-[#111822] p-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-300">
                        Nível de Combate (Nv. {studentLevel} → Nv. {studentLevel + 1})
                      </span>
                      <span className="font-mono-num text-slate-300">
                        XP {selected.levelXp || 0} / {xpNeededLevel}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#090d13]">
                      <div
                        className="h-full bg-emerald-400"
                        style={{
                          width: `${Math.min(100, ((selected.levelXp || 0) / xpNeededLevel) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Cada vitória fortalece vida, energia e atributos (+2 em 8 status por nível) e desbloqueia novos golpes.
                    </p>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">
                        Rank da Academia ({selected.rank}-{selected.rankLevel}/10)
                      </span>
                      <span className="font-mono-num text-slate-400">
                        XP {selected.xp} / {xpNeededRank}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#090d13]">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${Math.min(100, (selected.xp / xpNeededRank) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2">
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-300">
                      <ArrowUpCircle className="h-3.5 w-3.5" /> Subir Nível:
                    </span>
                    <button
                      onClick={() => handleManualLevelUp(1)}
                      disabled={studentLevel >= 100}
                      className="bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +1 Nível
                    </button>
                    <button
                      onClick={() => handleManualLevelUp(5)}
                      disabled={studentLevel >= 100}
                      className="border border-emerald-500/70 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +5 Níveis
                    </button>
                    <button
                      onClick={() => handleManualLevelUp(10)}
                      disabled={studentLevel >= 100}
                      className="border border-amber-400/70 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +10 Níveis
                    </button>
                    {studentLevel >= 100 && (
                      <span className="text-[11px] font-semibold text-amber-300">Nível Máximo (100)</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="flex items-center gap-1 text-xs font-semibold text-rose-300">
                      <ArrowDownCircle className="h-3.5 w-3.5" /> Tirar Nível:
                    </span>
                    <button
                      onClick={() => handleManualLevelDown(1)}
                      disabled={studentLevel <= 1}
                      className="border border-rose-500/70 bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      -1 Nível
                    </button>
                    <button
                      onClick={() => handleManualLevelDown(5)}
                      disabled={studentLevel <= 1}
                      className="border border-rose-500/60 bg-rose-950/40 px-2.5 py-1 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-950/70 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      -5 Níveis
                    </button>
                    <button
                      onClick={() => handleManualLevelDown(100, true)}
                      disabled={studentLevel <= 1}
                      className="border border-slate-600 bg-[#172230] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-rose-400 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Resetar Nv.1
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Dumbbell className="h-3.5 w-3.5" /> Treinar:
                    </span>
                    <button
                      onClick={() => handleTrain('fisico')}
                      className="border border-slate-700 bg-[#172230] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400"
                    >
                      Condicionamento Físico
                    </button>
                    <button
                      onClick={() => handleTrain('poder')}
                      className="border border-slate-700 bg-[#172230] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400"
                    >
                      Domínio do Despertar
                    </button>
                    <button
                      onClick={() => handleTrain('tatico')}
                      className="border border-slate-700 bg-[#172230] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400"
                    >
                      Análise Tática
                    </button>
                  </div>
                  {trainNotice && <p className="text-xs font-medium text-emerald-400">{trainNotice}</p>}
                </div>

                {/* MEGA ATAQUE — Exclusive Real-Time 3D Superattack Option & Description */}
                {(() => {
                  const ult = getUltimateDefinition(selected.id);
                  const unlockLv = getUltimateUnlockLevel(selected.id);
                  const isUnlocked = studentLevel >= unlockLv;
                  const isEnabled = selected.ultimateEnabled !== false;
                  const damagePct = Math.round(getUltimateDamageRatio(selected.id, studentLevel) * 100);
                  return (
                    <div
                      className="border bg-[#101622] p-3.5"
                      style={{
                        borderColor: isUnlocked && isEnabled ? `${ult.primaryColor}99` : '#334155',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: ult.primaryColor }} />
                            <span
                              className="font-display text-xs font-bold tracking-widest uppercase"
                              style={{ color: ult.primaryColor }}
                            >
                              Mega Ataque
                            </span>
                            <span
                              className={`border px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                                isUnlocked
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                                  : 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                              }`}
                            >
                              {isUnlocked ? 'Desbloqueado' : `Requer Nv.${unlockLv}`}
                            </span>
                          </div>
                          <h4 className="mt-1 font-display text-base font-bold text-white">
                            {ult.title}
                          </h4>
                        </div>

                        {onToggleStudentUltimate && (
                          <button
                            type="button"
                            onClick={() => onToggleStudentUltimate(selected.id)}
                            className={`shrink-0 border px-3 py-1.5 text-xs font-bold transition-colors ${
                              isEnabled
                                ? 'border-emerald-400 bg-emerald-600/25 text-emerald-200 hover:bg-emerald-600/35'
                                : 'border-slate-600 bg-[#141b26] text-slate-400 hover:border-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isEnabled ? 'Mega Ataque: ATIVO' : 'Mega Ataque: DESATIVADO'}
                          </button>
                        )}
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-200">
                        {ult.description}
                      </p>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="border border-slate-800 bg-[#0b1019] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Desbloqueio</div>
                          <div className="mt-0.5 font-mono-num font-bold text-amber-300">
                            Nível {unlockLv} {isUnlocked ? '✓' : `(faltam ${unlockLv - studentLevel})`}
                          </div>
                        </div>
                        <div className="border border-slate-800 bg-[#0b1019] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Dano Fixo</div>
                          <div className="mt-0.5 font-mono-num font-bold text-rose-300">
                            {damagePct}% da Vida Máxima
                            {selected.id === 'luke' && (
                              <span className="ml-1 text-[10px] font-normal text-slate-400">
                                (30%/50%/70%)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="border border-slate-800 bg-[#0b1019] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Cutscene 3D</div>
                          <div className="mt-0.5 font-mono-num font-bold text-sky-300">
                            {ult.durationSec}s em tempo real · 1×/luta
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 border-t border-slate-800/80 pt-2 text-[11px] italic text-slate-300">
                        {ult.dialogues && ult.dialogues.length > 0 ? (
                          <div className="space-y-0.5">
                            {ult.dialogues.map((d, idx) => (
                              <div key={idx}>
                                <span className="not-italic font-semibold text-fuchsia-300">
                                  {d.speaker || selected.name}:
                                </span>{' '}
                                &ldquo;{d.text}&rdquo;
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div>
                            <span className="not-italic font-semibold text-amber-200">Fala:</span>{' '}
                            &ldquo;{ult.dialogue}&rdquo;
                            {ult.seriousDialogue && (
                              <span className="ml-2 text-slate-400">
                                (Sério: &ldquo;{ult.seriousDialogue}&rdquo;)
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* ULTIMATE 2 — DESPERTAR DE EMERGÊNCIA (Independente da Ultimate 1) */}
                {(() => {
                  const ult2 = getUltimate2Definition(selected.id);
                  return (
                    <div
                      className="border bg-[#0e131e] p-3.5"
                      style={{ borderColor: `${ult2.primaryColor}88` }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Flame className="h-3.5 w-3.5 shrink-0" style={{ color: ult2.primaryColor }} />
                        <span
                          className="font-display text-xs font-bold tracking-widest uppercase"
                          style={{ color: ult2.primaryColor }}
                        >
                          Ultimate 2 · Despertar de Emergência
                        </span>
                        <span className="border border-amber-400/60 bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-200 uppercase">
                          Nível 1+ · Ao perder 1 barra de vida
                        </span>
                      </div>
                      <h4 className="mt-1 font-display text-base font-bold text-white">
                        {ult2.title}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                        {ult2.description}
                      </p>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="border border-slate-800 bg-[#0a0f18] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Condição</div>
                          <div className="mt-0.5 font-mono-num font-bold text-amber-300">
                            Perder 1 barra inteira (Nv.1+)
                          </div>
                        </div>
                        <div className="border border-slate-800 bg-[#0a0f18] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Dano Fixo</div>
                          <div className="mt-0.5 font-mono-num font-bold text-rose-300">
                            {Math.round(getUltimate2DamageRatio(selected.id) * 100)}% da Vida Máxima
                          </div>
                        </div>
                        <div className="border border-slate-800 bg-[#0a0f18] px-2.5 py-1.5 text-[11px]">
                          <div className="text-[10px] tracking-wider text-slate-400 uppercase">Cutscene 3D</div>
                          <div className="mt-0.5 font-mono-num font-bold text-sky-300">
                            {ult2.durationSec}s em tempo real · 1×/luta
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 border-t border-slate-800/80 pt-2 text-[11px] italic text-slate-300">
                        {ult2.dialogues && ult2.dialogues.length > 0 ? (
                          <div className="space-y-0.5">
                            {ult2.dialogues.map((d, idx) => (
                              <div key={idx}>
                                <span className="not-italic font-semibold text-amber-200">
                                  {d.speaker || selected.name}:
                                </span>{' '}
                                &ldquo;{d.text}&rdquo;
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div>
                            <span className="not-italic font-semibold text-amber-200">Fala:</span>{' '}
                            &ldquo;{ult2.dialogue}&rdquo;
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* VX (Jonathan) — Skins Cosméticas & Progressão Elemental (Nv.1–100) */}
                {(selected.id === VX_STUDENT_ID || selected.powerId === 'controle_quatro_elementos') && (() => {
                  const activeSkin = resolveVxSkin(selected.skinId);
                  return (
                    <div className="border border-sky-500/55 bg-[#0d1422] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
                            VX (Jonathan) · Skins &amp; Controle dos Quatro Elementos
                          </span>
                          <div className="mt-0.5 text-[11px] text-slate-300">
                            20 anos · 1,92 m · 92 kg · Fogo · Água · Terra · Ar (12 ataques únicos)
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-sky-300">
                          Skins são 100% visuais (não alteram status)
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {VX_SKINS.map((sk) => {
                          const isSelectedSkin = activeSkin === sk.id;
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              onClick={() => onChangeStudentSkin?.(selected.id, sk.id)}
                              className={`border px-3 py-2 text-left transition-colors ${
                                isSelectedSkin
                                  ? 'border-amber-400 bg-amber-500/18 text-white'
                                  : 'border-slate-700 bg-[#101826] text-slate-300 hover:border-amber-400/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-xs font-bold text-amber-200">
                                  {sk.name}
                                </span>
                                <span className="font-mono-num text-[10px] font-bold uppercase text-amber-300">
                                  {isSelectedSkin ? 'Equipada ✓' : 'Selecionar'}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                                {sk.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-3">
                        <div className="mb-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                          Progressão Elemental (10 Marcos · Nv.1 a Nv.100)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                          {VX_PROGRESSION_MILESTONES.map((m) => {
                            const reached = studentLevel >= m.level;
                            return (
                              <div
                                key={m.level}
                                className={`border px-2 py-1 text-[10px] ${
                                  reached
                                    ? 'border-amber-400/55 bg-[#172133] text-amber-100'
                                    : 'border-slate-800 bg-[#0a1019] text-slate-500'
                                }`}
                              >
                                <div className="font-mono-num font-bold">
                                  Nv.{m.level} {reached ? '✓' : ''}
                                </div>
                                <div className="truncate opacity-90">{m.title}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Malakor — Adaptação Evolutiva & Reafirmação Suprema Panel */}
                {(selected.powerId === 'mahoraga_adaptacao' || selected.id === 'vilao_mahoraga') && (
                  <div className="border border-red-600/60 bg-[#16080f] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold tracking-wider text-red-300 uppercase">
                        Adaptação Evolutiva · Reafirmação Suprema
                      </span>
                      <span className="border border-purple-500/60 bg-purple-950/60 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-purple-200">
                        1,92m → 3,00m · 4 Braços
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                      Malakor sempre inicia toda batalha em <strong className="text-white">Forma Humana (1,92 m)</strong> com 0% de adaptação, analisando 14 tipos de dano de forma independente (máx. 60% resistência humana · 90% transformado). Suas cicatrizes evoluem progressivamente conforme perde vida.
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div className="border border-purple-700/50 bg-[#0f0714] px-2.5 py-1.5 text-[10.5px]">
                        <div className="font-display font-bold text-purple-200 uppercase">
                          Forma Humana (6 Habilidades)
                        </div>
                        <p className="mt-1 text-slate-300">
                          Punho Evolutivo · Lâminas de Energia · Absorção e Conversão · Evolução Corporal · Contra-Ataque Adaptativo · Domínio Adaptativo.
                        </p>
                      </div>
                      <div className="border border-red-700/60 bg-[#1b070c] px-2.5 py-1.5 text-[10.5px]">
                        <div className="font-display font-bold text-red-200 uppercase">
                          Reafirmação Suprema (6 Habilidades)
                        </div>
                        <p className="mt-1 text-slate-300">
                          Massacre dos Quatro Punhos · Execução Óssea · Absorção Suprema · Regeneração Extrema · Predador Adaptativo · Cataclismo Carmesim.
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 border-t border-red-900/60 pt-1.5 text-[10.5px] text-rose-300/90">
                      Regra estrita: a transformação Reafirmação Suprema (cutscene de 15s) só desperta automaticamente quando a 1ª barra de vida é completamente destruída, desbloqueando o 2º Superataque <strong className="text-red-200">Extinção dos Despertos</strong> (30s).
                    </p>
                  </div>
                )}

                {/* Morkai Evolving Kaiju Companion Progression Panel */}
                {(selected.powerId === 'vinculo_kaiju' || selected.id === 'morkai') && (() => {
                  const kForm = getKaijuForm(studentLevel);
                  const megaUnlocked = canKaijuMegaEvolve(studentLevel);
                  return (
                    <div className="border border-purple-500/55 bg-[#120e1e] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display text-xs font-bold tracking-wider text-purple-300 uppercase">
                            Evolução do Kaiju Elétrico (Preto · Laranja · Roxo)
                          </span>
                          <div className="font-mono-num text-[11px] font-semibold text-orange-300">
                            Forma Atual: {kForm.name} ({kForm.height.toFixed(2).replace('.', ',')}m ·{' '}
                            {(kForm.height / 1.7).toFixed(2).replace('.', ',')}× Morkai)
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                        {KAIJU_FORMS.map((st) => {
                          const reached = kForm.stage >= st.stage;
                          const isCurrent = kForm.stage === st.stage;
                          return (
                            <div
                              key={st.stage}
                              className={`border px-2 py-1.5 text-[10px] ${
                                isCurrent
                                  ? 'border-orange-400 bg-purple-950/80 text-white'
                                  : reached
                                  ? 'border-purple-500/50 bg-[#1a1330] text-purple-200'
                                  : 'border-slate-800 bg-[#0d0c16] text-slate-500'
                              }`}
                            >
                              <div className="font-bold truncate">
                                Nv.{st.level} · {st.height.toFixed(2).replace('.', ',')}m
                              </div>
                              <div className="truncate text-[10px] opacity-85">{st.name}</div>
                            </div>
                          );
                        })}
                        <div
                          className={`border px-2 py-1.5 text-[10px] ${
                            megaUnlocked
                              ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                              : 'border-slate-800 bg-[#0d0c16] text-slate-500'
                          }`}
                        >
                          <div className="font-bold truncate">
                            Mega (Nv.{MEGA_FORM.requiredLevel}) · 4,50m
                          </div>
                          <div className="truncate text-[10px]">
                            {megaUnlocked ? 'Ativável 1×/luta!' : 'Bloqueada'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Mistushi — Vínculo Pactual (4 Daily Charges, Demon/Angel Pacts & Progression) */}
                {(selected.powerId === 'vinculo_pactual' || selected.id === 'mistushi') && (() => {
                  const charges = selected.pactChargesRemaining ?? 4;
                  const milestones = [
                    { lv: 1, label: 'Acesso aos 2 pactos' },
                    { lv: 5, label: 'Controle espiritual' },
                    { lv: 20, label: 'Habilidades aprimoradas' },
                    { lv: 35, label: 'Pactos fortalecidos' },
                    { lv: 50, label: 'Transformação rápida' },
                    { lv: 75, label: 'Domínio avançado' },
                    { lv: 80, label: 'Despertar espiritual' },
                    { lv: 100, label: 'Potencial máximo' },
                  ];
                  return (
                    <div className="border border-rose-500/50 bg-[#140f18] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display text-xs font-bold tracking-wider text-rose-300 uppercase">
                            Vínculo Pactual — Transformação Espiritual (Dia {gameDay})
                          </span>
                          <div className="mt-1 flex items-center gap-1.5">
                            {Array.from({ length: 4 }).map((_, i) => (
                              <span
                                key={i}
                                className={`inline-block h-3 w-5 border ${
                                  i < charges
                                    ? 'border-amber-300 bg-gradient-to-r from-rose-500 to-amber-400'
                                    : 'border-slate-700 bg-slate-900'
                                }`}
                              />
                            ))}
                            <span className="font-mono-num text-[11px] font-bold text-amber-200">
                              {charges}/4 transformações diárias restantes
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={onAdvanceGameDay}
                          className="border border-emerald-400/80 bg-emerald-600/25 px-2.5 py-1 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/35 whitespace-nowrap"
                        >
                          Iniciar Novo Dia (Restaurar 4/4)
                        </button>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="border border-rose-500/40 bg-[#1c1015] p-2 text-[11px]">
                          <div className="font-display font-bold text-rose-400">Pacto Demoníaco</div>
                          <div className="mt-0.5 text-slate-300">
                            Força +60% · Agilidade +50% · Resistência 0%
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            Punho Infernal · Garras do Abismo · Investida Demoníaca · Fúria Pactual
                          </div>
                        </div>
                        <div className="border border-amber-400/40 bg-[#1b1810] p-2 text-[11px]">
                          <div className="font-display font-bold text-amber-300">Pacto Angelical</div>
                          <div className="mt-0.5 text-slate-300">
                            Resistência +60% · Regen 1% HP/s · Voo +25%
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            Regeneração Divina · Proteção Celestial · Asas Sagradas · Pulso Divino
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {milestones.map((m) => {
                          const reached = studentLevel >= m.lv;
                          return (
                            <div
                              key={m.lv}
                              className={`border px-2 py-1 text-[10px] ${
                                reached
                                  ? 'border-amber-400/50 bg-[#1d1524] text-amber-100'
                                  : 'border-slate-800 bg-[#0d0c14] text-slate-500'
                              }`}
                            >
                              <div className="font-bold">Nv.{m.lv}</div>
                              <div className="truncate opacity-85">{m.label}</div>
                            </div>
                          );
                        })}
                      </div>
                      <p className="mt-1.5 text-[10px] text-slate-400">
                        Início de combate sorteia Demônio ou Anjo (consome 1 carga). Limite fixo de 4 transformações/dia em todos os níveis; retorna à Forma Humana ao fim da luta.
                      </p>
                    </div>
                  );
                })()}

                {/* Maike — Domínio Dimensional & Titã do Vazio (Nhar'Zul) */}
                {(selected.powerId === 'dominio_dimensional' || selected.id === 'maike') && (() => {
                  const invIds =
                    selected.maikeInventory && selected.maikeInventory.length > 0
                      ? selected.maikeInventory
                      : DEFAULT_MAIKE_INVENTORY_IDS;
                  const titanUnlocked = studentLevel >= 100;
                  return (
                    <div className="border border-purple-500/60 bg-[#120d1d] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display text-xs font-bold tracking-wider text-fuchsia-300 uppercase">
                            Domínio Dimensional (???) — Entidade: Nhar&apos;Zul
                          </span>
                          <div className="mt-0.5 font-mono-num text-[11px] font-semibold text-emerald-300">
                            Humano: 1,75 m · Titã do Vazio (Nv.100): 5,00 m · 10× Vida · 10× Força · 3× Resistência · 1,5× Vel.
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                        {MAIKE_PROGRESSION_LADDER.map((m) => {
                          const reached = studentLevel >= m.level;
                          return (
                            <div
                              key={m.level}
                              className={`border px-2 py-1 text-[10px] ${
                                m.level === 100 && titanUnlocked
                                  ? 'border-fuchsia-400 bg-fuchsia-950/60 text-fuchsia-100'
                                  : reached
                                  ? 'border-purple-500/55 bg-[#1b1330] text-purple-100'
                                  : 'border-slate-800 bg-[#0d0c16] text-slate-500'
                              }`}
                            >
                              <div className="font-mono-num font-bold">
                                Nv.{m.level} {reached ? '✓' : '· Bloq.'}
                              </div>
                              <div className="truncate opacity-90">{m.title}</div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-purple-900/60 pt-2 text-[10px]">
                        <span className="font-semibold text-emerald-300">
                          Arsenal no Vazio ({invIds.length} itens persistentes, sem duplicação):
                        </span>
                        {invIds.map((id) => {
                          const eq = getEquipmentById(id);
                          if (!eq) return null;
                          return (
                            <span
                              key={id}
                              className="border border-purple-700/70 bg-purple-950/45 px-1.5 py-0.5 text-purple-200"
                            >
                              {eq.name}
                            </span>
                          );
                        })}
                      </div>
                      <p className="mt-1.5 text-[10px] text-slate-400">
                        Nv.1–9: combate 100% físico (sem poderes). Nv.10: Intangibilidade real (ataques atravessam sem colisão; precisa materializar para atacar). Nv.90: Presença de Nhar&apos;Zul. Nv.100: Possessão Suprema (5s em tempo real, preserva % de vida, retorna à forma humana no fim da luta).
                      </p>
                    </div>
                  );
                })()}

                {/* Clark Kenny — Superforça (1,90 m · 98 kg · 500 kg até 1.000 toneladas) */}
                {(selected.id === CLARK_STUDENT_ID || selected.powerId === 'superforca') && (() => {
                  const liftCap = getLiftingCapacity(studentLevel);
                  const nextAb = getClarkNextAbility(studentLevel);
                  return (
                    <div className="border border-[#C51B2D]/80 bg-[#1a0d12] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
                            Clark Kenny — Superforça Física Pura (1,90 m · 98 kg)
                          </span>
                          <div className="mt-0.5 font-mono-num text-[11px] font-semibold text-white">
                            Capacidade Atual (Nv.{studentLevel}):{' '}
                            <span className="text-amber-300">{formatMassLongPt(liftCap)}</span> · Máx. Nv.100: 1.000 toneladas
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {CLARK_CONFIG.abilities.map((ab) => {
                          const reached = studentLevel >= ab.level;
                          return (
                            <div
                              key={ab.id}
                              className={`border px-2 py-1 text-[10px] ${
                                reached
                                  ? 'border-red-500/65 bg-[#2a1219] text-red-100'
                                  : 'border-slate-800 bg-[#120b0e] text-slate-500'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono-num font-bold">
                                <span className="truncate">{ab.name}</span>
                                <span className="text-amber-300">Nv.{ab.level}</span>
                              </div>
                              <div className="truncate opacity-85">{ab.summary}</div>
                            </div>
                          );
                        })}
                      </div>

                      <p className="mt-1.5 text-[10px] text-slate-300">
                        Óculos escuros 3D independentes: golpes na cabeça podem desalinhar, rachar, derrubar ou estilhaçar os óculos, trocando Clark para postura SÉRIA (sem bônus sobrenatural de força).
                        {nextAb ? ` Próxima habilidade: ${nextAb.name} (Nv.${nextAb.level}).` : ' Todas as 6 habilidades de Superforça desbloqueadas!'}
                      </p>
                    </div>
                  );
                })()}

                {/* Personality, History, Power Details */}
                <div className="grid grid-cols-1 gap-3 text-xs leading-relaxed sm:grid-cols-2">
                  <div>
                    <div className="font-semibold text-slate-200">Personalidade & História</div>
                    <p className="mt-1 text-slate-300">{selected.personality}</p>
                    <p className="mt-1 text-slate-400">{selected.story}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200">Comportamento & Fraqueza do Poder</div>
                    <p className="mt-1 text-slate-300">{power.combatBehavior}</p>
                    <p className="mt-1 text-rose-300/90">Fraqueza: {power.weakness}</p>
                    <p className="mt-1 text-slate-400">{power.evolutionPotential}</p>
                  </div>
                </div>

                {/* Power Techniques Unlocked by Level or Rank */}
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-200">
                    Técnicas do Despertar ({unlockedTechs.length}/{power.techniques.length})
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {power.techniques.map((t) => {
                      const isUnlocked = unlockedTechs.some((u) => u.name === t.name);
                      const reqLvl = getTechniqueUnlockLevel(t);
                      return (
                        <div
                          key={t.name}
                          className={`border px-3 py-2 text-xs ${
                            isUnlocked
                              ? 'border-slate-700 bg-[#131b26] text-slate-100'
                              : 'border-slate-800/70 bg-[#0d121a] text-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>{t.name}</span>
                            <span className="font-mono-num text-[11px] text-amber-300/80">
                              {isUnlocked
                                ? `EN ${t.energyCost} · ${t.cooldown}s`
                                : power.id === 'vinculo_kaiju' || power.id === 'dominio_dimensional' || reqLvl >= 20
                                ? `Requer Nv.${reqLvl}`
                                : `Nv.${reqLvl} ou Rank ${t.unlockRank}`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">{t.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Martial Moves Unlocked by Level */}
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-200">
                    Golpes Marciais por Nível ({unlockedMartial.length}/{MARTIAL_MOVES_LADDER.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {MARTIAL_MOVES_LADDER.map((move) => {
                      const unlocked = studentLevel >= move.unlockLevel;
                      return (
                        <div
                          key={move.id}
                          className={`border px-2.5 py-1.5 text-xs ${
                            unlocked
                              ? 'border-emerald-700/60 bg-[#11201c] text-slate-100'
                              : 'border-slate-800/70 bg-[#0d121a] text-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="truncate">{move.name}</span>
                            <span className="shrink-0 font-mono-num text-[10px] text-amber-300">
                              Nv.{move.unlockLevel}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-400">
                            {move.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* All 20 Individual Attributes */}
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-200">
                    Os 20 Atributos Individuais (1–100)
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
                    {ATTRIBUTE_LABELS.map(({ key, label }) => {
                      const val = selected.attributes[key as keyof StudentAttributes];
                      return (
                        <div key={key} className="text-[11px]">
                          <div className="flex justify-between text-slate-300">
                            <span className="truncate pr-1">{label}</span>
                            <span className="font-mono-num font-semibold text-amber-200">{val}</span>
                          </div>
                          <div className="mt-0.5 h-1.5 w-full bg-slate-800">
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
