import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Gift,
  Heart,
  MapPin,
  MessageSquare,
  Moon,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { StudentRecord } from '../../types/game';
import { getPowerById } from '../../data/powersCatalog';
import { getCharacterPortraitDataUrl } from '../../utils/characterPortrait';

function getStudentPortraitUrl(student: StudentRecord): string {
  return getCharacterPortraitDataUrl(student, getPowerById(student.powerId));
}
import {
  ClassSubjectDef,
  GiftItemDef,
  IslandSpotId,
  StoryDuelRequest,
  StoryMissionDef,
  StoryRpgSaveState,
  StoryTournamentMatch,
} from '../../story/storyTypes';
import {
  CLASS_SUBJECTS,
  ISLAND_SPOTS,
  KNOWLEDGE_LABELS,
  SHOP_GIFTS,
  STORY_MISSIONS,
} from '../../story/worldCatalog';
import {
  buildAcademicRankings,
  DAILY_ROUTINE_BLOCKS,
  evaluateRankPromotionEligibility,
  formatTimeHHMM,
  getAvailableTechniquesForCharacter,
  getBirthdaysToday,
  getCalendarInfo,
  getFriendshipTier,
  getKnowledgeAverage,
  getRecommendedDailyClass,
  getReputationTier,
  getRomanceStage,
  getRoutineBlock,
} from '../../story/storySimulation';
import {
  getNextAvailableRomanceChapter,
  getRomanceRoute,
} from '../../story/romanceRoutes';
import { getStudentMeta, ROMANCE_ELIGIBLE_IDS } from '../../story/studentPersonalities';
import {
  PRIMORDIAL_DEMONS_META,
  PRIMORDIAL_STORY_EVENTS,
  type PrimordialStoryEvent,
} from '../../engine/primordialDemonsData';
import { isExcludedFromSchoolCampus } from '../../data/nexusWorldCatalog';

export type StoryHubTab =
  | 'mapa'
  | 'aulas'
  | 'missoes'
  | 'primordiais'
  | 'relacionamentos'
  | 'calendario'
  | 'perfil'
  | 'ranking'
  | 'torneios'
  | 'inventario';

interface StoryModePanelsProps {
  activeTab: StoryHubTab;
  state: StoryRpgSaveState;
  students: StudentRecord[];
  protagonist: StudentRecord;
  onTravelToSpot: (spotId: IslandSpotId) => void;
  onEnter3DAtSpot: (spotId: IslandSpotId) => void;
  onRunSpotActivity: (spotId: IslandSpotId, activityId: string) => void;
  onAttendClass: (subject: ClassSubjectDef) => void;
  onStartNpcConversation: (targetId: string) => void;
  onStartRomanceChapter: (heroineId: string, chapter: number) => void;
  onStartRomanticDate: (heroineId: string) => void;
  onGiveGift: (targetId: string, gift: GiftItemDef) => void;
  onBuyGift: (gift: GiftItemDef) => void;
  onConsumeItem: (gift: GiftItemDef) => void;
  onAcceptMission: (mission: StoryMissionDef) => void;
  onExecuteMission: (mission: StoryMissionDef, partnerId?: string) => void;
  onStartStoryDuel: (req: StoryDuelRequest) => void;
  onUnlockTechnique: (techId: string) => void;
  onRegisterTournament: () => void;
  onLaunchTournamentNow: () => void;
  onSimulateTournamentMatch: (match: StoryTournamentMatch) => void;
  onFightTournamentMatch3D: (match: StoryTournamentMatch) => void;
  onSleepNextDay: () => void;
  onResetStorySave: () => void;
  onPlayPrimordialEvent?: (ev: PrimordialStoryEvent) => void;
  onOpenNexusFusionCinematic?: () => void;
}

export const StoryModePanels: React.FC<StoryModePanelsProps> = ({
  activeTab,
  state,
  students,
  protagonist,
  onTravelToSpot,
  onEnter3DAtSpot,
  onRunSpotActivity,
  onAttendClass,
  onStartNpcConversation,
  onStartRomanceChapter,
  onStartRomanticDate,
  onGiveGift,
  onBuyGift,
  onConsumeItem,
  onAcceptMission,
  onExecuteMission,
  onStartStoryDuel,
  onUnlockTechnique,
  onRegisterTournament,
  onLaunchTournamentNow,
  onSimulateTournamentMatch,
  onFightTournamentMatch3D,
  onSleepNextDay,
  onResetStorySave,
  onPlayPrimordialEvent,
  onOpenNexusFusionCinematic,
}) => {
  const [spotFilter, setSpotFilter] = useState<'todos' | 'academia' | 'combate' | 'natureza' | 'cidade'>('todos');
  const [relFilter, setRelFilter] = useState<'todos' | 'romance' | 'amigos' | 'rivais'>('todos');
  const [selectedRelId, setSelectedRelId] = useState<string>('helena_vasconcelos');
  const [rankTab, setRankTab] = useState<'geral' | 'combate' | 'estudo' | 'dominio' | 'atividade' | 'torneios'>('geral');
  const [confirmReset, setConfirmReset] = useState(false);

  const cal = useMemo(() => getCalendarInfo(state.day), [state.day]);
  const block = useMemo(() => getRoutineBlock(state.minuteOfDay), [state.minuteOfDay]);
  const recommendedClass = useMemo(
    () => getRecommendedDailyClass(state.minuteOfDay, state.day),
    [state.minuteOfDay, state.day],
  );
  const rankings = useMemo(
    () => buildAcademicRankings(students, protagonist.id, state),
    [students, protagonist.id, state],
  );
  const promoCheck = useMemo(
    () => evaluateRankPromotionEligibility(protagonist, state),
    [protagonist, state],
  );
  const techniques = useMemo(
    () => getAvailableTechniquesForCharacter(protagonist, state),
    [protagonist, state],
  );
  const birthdaysToday = useMemo(
    () => getBirthdaysToday(students, state.day),
    [students, state.day],
  );

  const npcsBySpot = useMemo(() => {
    const map: Record<string, StudentRecord[]> = {};
    for (const s of students) {
      if (s.id === protagonist.id) continue;
      const sp = state.npcProgress[s.id]?.currentSpotId || 'patio';
      if (!map[sp]) map[sp] = [];
      map[sp].push(s);
    }
    return map;
  }, [students, protagonist.id, state.npcProgress]);

  const sortedRankings = useMemo(() => {
    const copy = [...rankings];
    if (rankTab === 'combate') copy.sort((a, b) => b.combatScore - a.combatScore);
    else if (rankTab === 'estudo') copy.sort((a, b) => b.studyScore - a.studyScore);
    else if (rankTab === 'dominio') copy.sort((a, b) => b.masteryScore - a.masteryScore);
    else if (rankTab === 'atividade') copy.sort((a, b) => b.activityScore - a.activityScore);
    else if (rankTab === 'torneios') copy.sort((a, b) => b.tournamentsWon - a.tournamentsWon || b.overallScore - a.overallScore);
    return copy;
  }, [rankings, rankTab]);

  // 1. MAPA DA ILHA (20 LOCAIS)
  if (activeTab === 'mapa') {
    const spots = ISLAND_SPOTS.filter((sp) => spotFilter === 'todos' || sp.category === spotFilter);
    const currentHour = Math.floor(state.minuteOfDay / 60);

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#f5d38c]">
              Mapa Interativo da Ilha · 20 Locais
            </h2>
            <p className="text-[11px] text-slate-400">
              Bloco atual: {block.label} ({formatTimeHHMM(state.minuteOfDay)}) · Alunos circulam conforme rotina e personalidade.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(['todos', 'academia', 'combate', 'natureza', 'cidade'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSpotFilter(cat)}
                className={`border px-2 py-1 text-[11px] font-semibold capitalize whitespace-nowrap ${
                  spotFilter === cat
                    ? 'border-[#e5b85c] rounded-xl bg-[#e5b85c] text-slate-950 font-semibold'
                    : 'rounded-xl border-white/10 bg-white/5 text-slate-300 hover:border-[#e5b85c]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {spots.map((spot) => {
            const isHere = state.currentSpotId === spot.id;
            const isOpen = currentHour >= spot.openHour && currentHour <= spot.closeHour;
            const presentNpcs = npcsBySpot[spot.id] || [];
            return (
              <div
                key={spot.id}
                className={`flex flex-col justify-between border p-3 transition-colors ${
                  isHere
                    ? 'rounded-2xl border-[#e5b85c]/55 bg-[#151c2e]'
                    : 'rounded-2xl border-white/10 bg-[#0e1422]/90 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 shrink-0"
                          style={{ backgroundColor: spot.accentHex }}
                        />
                        <h3 className="font-display text-xs font-bold text-white">
                          {spot.name}
                        </h3>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {String(spot.openHour).padStart(2, '0')}h–{String(spot.closeHour).padStart(2, '0')}h · Viagem {spot.travelMinutes}m · {isOpen ? 'Aberto' : 'Fechado'}
                      </div>
                    </div>
                    {isHere && (
                      <span className="border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/18 px-1.5 py-0.5 text-[10px] font-bold text-slate-100 whitespace-nowrap">
                        Você está aqui
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-300">{spot.description}</p>

                  {/* Present NPCs */}
                  <div className="mt-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Presentes agora ({presentNpcs.length})
                    </div>
                    {presentNpcs.length === 0 ? (
                      <div className="mt-0.5 text-[11px] text-slate-500">Local tranquilo neste horário.</div>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {presentNpcs.slice(0, 6).map((npc) => (
                          <button
                            key={npc.id}
                            type="button"
                            onClick={() => onStartNpcConversation(npc.id)}
                            className="flex items-center gap-1 border border-white/12 bg-[#141b2d] px-1.5 py-0.5 text-[10px] text-white hover:border-[#e5b85c] rounded-lg hover:bg-[#e5b85c]/"
                          >
                            <MessageSquare className="h-2.5 w-2.5 text-[#e5b85c]" />
                            <span>{npc.name}</span>
                          </button>
                        ))}
                        {presentNpcs.length > 6 && (
                          <span className="text-[10px] text-slate-400">+{presentNpcs.length - 6}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                  {!isHere ? (
                    <button
                      type="button"
                      disabled={!isOpen}
                      onClick={() => onTravelToSpot(spot.id)}
                      className="flex items-center gap-1 rounded-xl bg-[#e5b85c] px-2.5 py-1 text-[11px] font-bold text-black hover:bg-[#f0c770] disabled:opacity-40 whitespace-nowrap"
                    >
                      <MapPin className="h-3 w-3" />
                      Ir ({spot.travelMinutes}m)
                    </button>
                  ) : (
                    spot.activities.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => onRunSpotActivity(spot.id, act.id)}
                        className="flex items-center gap-1 border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-2 py-1 text-[11px] font-semibold text-slate-100 hover:bg-amber-500 hover:text-black whitespace-nowrap"
                      >
                        <Sparkles className="h-3 w-3" />
                        {act.label}
                      </button>
                    ))
                  )}
                  <button
                    type="button"
                    onClick={() => onEnter3DAtSpot(spot.id)}
                    className="flex items-center gap-1 border border-slate-700 bg-[#141b2d] px-2 py-1 text-[11px] text-slate-200 hover:border-[#e5b85c] whitespace-nowrap"
                  >
                    <Compass className="h-3 w-3 text-[#f5d38c]" />
                    Explorar 3D
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 2. AULAS & TREINOS (12 DISCIPLINAS)
  if (activeTab === 'aulas') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#f5d38c]">
              Grade Curricular · 12 Disciplinas da Academia Nexus
            </h2>
            <p className="text-[11px] text-slate-400">
              Aulas concedem XP, Conhecimento (6 categorias) e Domínio de Poder sem alterar dano fixo dos Super Ataques.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAttendClass(recommendedClass)}
            className="flex items-center gap-1.5 rounded-xl bg-[#e5b85c] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#f0c770] whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Aula Recomendada: {recommendedClass.name}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CLASS_SUBJECTS.map((subj) => {
            const doneToday = state.classesAttendedToday.includes(subj.id);
            return (
              <div
                key={subj.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xs font-bold text-white">{subj.name}</h3>
                    <span className="text-[10px] font-semibold uppercase text-[#f5d38c] whitespace-nowrap">
                      {subj.scheduleBlock === 'teorica' ? 'Teórica' : 'Prática'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {subj.professor} · {subj.durationMinutes} min · -{subj.energyCost} Energia
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-300">{subj.description}</p>
                  <div className="mt-2 font-mono-num text-[10px] text-slate-100/90">
                    +{subj.xpReward} XP · +{subj.knowledgeReward} {KNOWLEDGE_LABELS[subj.knowledgeCategory]} · +{subj.masteryReward}% Domínio
                  </div>
                </div>
                <div className="mt-2.5 border-t border-white/10 pt-2">
                  <button
                    type="button"
                    disabled={doneToday || state.energy < subj.energyCost}
                    onClick={() => onAttendClass(subj)}
                    className="w-full border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 py-1.5 text-[11px] font-bold text-slate-100 hover:bg-amber-500 hover:text-black disabled:opacity-40"
                  >
                    {doneToday
                      ? 'Concluída Hoje'
                      : state.energy < subj.energyCost
                      ? 'Energia Insuficiente'
                      : 'Assistir Disciplina'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. MISSÕES + MISSÕES AUTÔNOMAS DE NPCS
  if (activeTab === 'missoes') {
    const activeIds = new Set(state.activeMissions.filter((m) => m.status === 'ativa').map((m) => m.missionId));
    return (
      <div className="space-y-4">
        <div className="border-b border-white/10 pb-2">
          <h2 className="font-display text-sm font-bold text-[#f5d38c]">
            Mural Oficial de Missões (Ranks F → EX)
          </h2>
          <p className="text-[11px] text-slate-400">
            Concluídas por você: <strong className="font-mono-num text-slate-100">{state.completedMissionIds.length}</strong> · Outros alunos também executam missões de forma autônoma!
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {STORY_MISSIONS.map((m) => {
            const isActive = activeIds.has(m.id);
            const partner = m.recommendedPartnerId
              ? students.find((s) => s.id === m.recommendedPartnerId)
              : null;
            const duelOpp = m.requiresDuelOpponentId
              ? students.find((s) => s.id === m.requiresDuelOpponentId)
              : null;
            return (
              <div key={m.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xs font-bold text-white">{m.title}</h3>
                    <span className="border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#f5d38c] whitespace-nowrap">
                      Rank {m.rank}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {m.category.replace('_', ' ')} · {m.durationMinutes} min · -{m.energyCost} Energia · Nv. rec. {m.minLevel}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-300">{m.description}</p>
                  <div className="mt-2 font-mono-num text-[10px] text-slate-100">
                    +{m.rewardXp} XP · +{m.rewardCredits} Cr · +{m.rewardReputation} Rep · +{m.knowledgeGain} {KNOWLEDGE_LABELS[m.knowledgeCategory]}
                  </div>
                  {duelOpp && (
                    <div className="mt-1 text-[10px] text-rose-300">
                      Inclui combate 3D oficial contra {duelOpp.name}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                  {!isActive ? (
                    <button
                      type="button"
                      onClick={() => onAcceptMission(m)}
                      className="border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-amber-500 hover:text-black whitespace-nowrap"
                    >
                      Aceitar Missão
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={state.energy < m.energyCost}
                        onClick={() => onExecuteMission(m)}
                        className="rounded-xl bg-[#e5b85c] px-2.5 py-1 text-[11px] font-bold text-black hover:bg-[#f0c770] disabled:opacity-40 whitespace-nowrap"
                      >
                        {duelOpp ? 'Iniciar Combate 3D' : 'Executar Solo'}
                      </button>
                      {partner && !duelOpp && (
                        <button
                          type="button"
                          disabled={state.energy < m.energyCost}
                          onClick={() => onExecuteMission(m, partner.id)}
                          className="border border-emerald-400/60 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500 hover:text-black disabled:opacity-40 whitespace-nowrap"
                        >
                          Em Dupla com {partner.name}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Autonomous NPC Mission Log */}
        <div className="rounded-2xl border border-white/10 bg-[#0c111e]/90 p-3">
          <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
            <ScrollText className="h-3.5 w-3.5" />
            Atividade Recente dos Alunos da Ilha (Simulação Viva)
          </div>
          <div className="space-y-1.5 text-[11px]">
            {state.npcMissionHistory.slice(0, 8).map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-2 border-b border-white/5 pb-1">
                <span className="text-slate-200">
                  <strong className="font-mono-num text-[#f5d38c]">D{log.day} {log.timeStr}</strong> · {log.summary}
                </span>
                <span className={log.success ? 'text-emerald-400 whitespace-nowrap' : 'text-rose-400 whitespace-nowrap'}>
                  {log.success ? 'Sucesso' : 'Parcial'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. RELACIONAMENTOS, AMIZADE, RIVALIDADE & 13 ROTAS DE ROMANCE
  if (activeTab === 'relacionamentos') {
    const others = students.filter((s) => s.id !== protagonist.id && !isExcludedFromSchoolCampus(s));
    const filtered = others.filter((s) => {
      const rel = state.relationships[s.id];
      if (relFilter === 'romance') return ROMANCE_ELIGIBLE_IDS.includes(s.id);
      if (relFilter === 'amigos') return (rel?.amizade || 0) >= 40;
      if (relFilter === 'rivais') return (rel?.rivalidade || 0) >= 35;
      return true;
    });
    const selected = others.find((s) => s.id === selectedRelId) || filtered[0] || others[0];
    const rel = selected ? state.relationships[selected.id] : undefined;
    const meta = selected ? getStudentMeta(selected.id) : undefined;
    const route = selected ? getRomanceRoute(selected.id) : null;
    const nextChapterInfo = selected && route ? getNextAvailableRomanceChapter(selected.id, rel) : { chapter: null };
    const ownedGifts = SHOP_GIFTS.filter((g) => (state.inventory[g.id] || 0) > 0);

    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['todos', `Todos (${others.length})`],
                ['romance', 'Romance (13)'],
                ['amigos', 'Amigos'],
                ['rivais', 'Rivais'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRelFilter(id)}
                className={`border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  relFilter === id
                    ? 'border-[#e5b85c] rounded-xl bg-[#e5b85c] text-slate-950 font-semibold'
                    : 'rounded-xl border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
            {filtered.map((st) => {
              const r = state.relationships[st.id];
              const isRom = ROMANCE_ELIGIBLE_IDS.includes(st.id);
              const active = selected?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedRelId(st.id)}
                  className={`flex w-full items-center gap-2.5 border p-2 text-left transition-colors ${
                    active
                      ? 'border-[#e5b85c] bg-[#161e30]'
                      : 'rounded-2xl border-white/10 bg-[#0e1422]/90 hover:border-white/25'
                  }`}
                >
                  <img
                    src={getStudentPortraitUrl(st)}
                    alt={st.name}
                    className="h-10 w-10 shrink-0 border border-amber-500/40 object-cover object-top"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-xs font-bold text-white">
                        {st.name}
                      </span>
                      {isRom && (
                        <span className="flex items-center gap-0.5 font-mono-num text-[10px] text-pink-300 whitespace-nowrap">
                          <Heart className="h-2.5 w-2.5" />
                          {r?.interesseRomantico ?? 0}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Amiz. <strong className="font-mono-num text-slate-100">{r?.amizade ?? 0}</strong> ({getFriendshipTier(r?.amizade ?? 0)}) · Rival <strong className="font-mono-num text-rose-300">{r?.rivalidade ?? 0}</strong>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {selected && rel && meta && (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3 lg:col-span-7">
            <div className="flex items-start gap-3 border-b border-white/10 pb-3">
              <img
                src={getStudentPortraitUrl(selected)}
                alt={selected.name}
                className="h-20 w-20 shrink-0 border border-[#e5b85c]/55 object-cover object-top"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-100">
                    {selected.name}
                  </h3>
                  <span className="font-mono-num text-[11px] text-[#f5d38c]">
                    Nv.{selected.level} · Rank {state.npcProgress[selected.id]?.academicRank || selected.rank}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {getPowerById(selected.powerId).name} · {selected.age} anos · Local atual:{' '}
                  <strong className="text-slate-100">
                    {ISLAND_SPOTS.find((sp) => sp.id === state.npcProgress[selected.id]?.currentSpotId)?.shortName || 'Campus'}
                  </strong>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{selected.personality}</p>
              </div>
            </div>

            {/* Individual Meters: Friendship, Independent Rivalry, Trust, Compatibility, Romance */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="border border-white/10 bg-black/30 p-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Amizade ({getFriendshipTier(rel.amizade)})</span>
                  <strong className="font-mono-num text-[#f5d38c]">{rel.amizade}/100</strong>
                </div>
                <div className="mt-1 h-1.5 bg-slate-800">
                  <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, Math.min(100, (rel.amizade + 100) / 2))}%` }} />
                </div>
              </div>
              <div className="border border-white/10 bg-black/30 p-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Rivalidade Independente</span>
                  <strong className="font-mono-num text-rose-300">{rel.rivalidade}/100</strong>
                </div>
                <div className="mt-1 h-1.5 bg-slate-800">
                  <div className="h-full bg-rose-500" style={{ width: `${rel.rivalidade}%` }} />
                </div>
              </div>
              <div className="border border-white/10 bg-black/30 p-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Confiança</span>
                  <strong className="font-mono-num text-sky-300">{rel.confianca}/100</strong>
                </div>
                <div className="mt-1 h-1.5 bg-slate-800">
                  <div className="h-full bg-sky-400" style={{ width: `${rel.confianca}%` }} />
                </div>
              </div>
              <div className="border border-white/10 bg-black/30 p-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Compatibilidade</span>
                  <strong className="font-mono-num text-emerald-300">{rel.compatibilidade}%</strong>
                </div>
                <div className="mt-1 h-1.5 bg-slate-800">
                  <div className="h-full bg-emerald-400" style={{ width: `${rel.compatibilidade}%` }} />
                </div>
              </div>
            </div>

            {/* Romance Route Panel (only for the 13 eligible adult female characters) */}
            {route && (
              <div className="border border-pink-500/35 bg-[#180d14] p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-pink-200">
                    <Heart className="h-3.5 w-3.5 text-pink-400" />
                    Rota Individual: {route.routeTitle}
                  </div>
                  <span className="font-mono-num text-[10px] text-pink-300">
                    {getRomanceStage(rel.interesseRomantico, rel.romanceStatus)} · Cap. {rel.romanceChapterCompleted}/6
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-pink-100/80">{route.themeSummary}</p>
                <div className="mt-2 h-1.5 bg-black/50">
                  <div className="h-full bg-pink-400" style={{ width: `${rel.interesseRomantico}%` }} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {nextChapterInfo.chapter ? (
                    <button
                      type="button"
                      disabled={Boolean(nextChapterInfo.lockedReason)}
                      onClick={() => onStartRomanceChapter(selected.id, nextChapterInfo.chapter!.chapter)}
                      className="flex items-center gap-1 bg-pink-500 px-2.5 py-1 text-[11px] font-bold text-black hover:bg-pink-400 disabled:opacity-45 whitespace-nowrap"
                    >
                      <Heart className="h-3 w-3" />
                      {nextChapterInfo.chapter.title}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-pink-200">
                      {rel.romanceStatus === 'namoro'
                        ? 'Relacionamento consolidado!'
                        : rel.romanceStatus === 'amizade_profunda'
                        ? 'Final alcançado: Amizade Profunda'
                        : 'Rota concluída'}
                    </span>
                  )}
                  {nextChapterInfo.lockedReason && (
                    <span className="text-[10px] text-pink-200/75">{nextChapterInfo.lockedReason}</span>
                  )}
                  {(rel.interesseRomantico >= 40 || rel.romanceStatus === 'namoro') && (
                    <button
                      type="button"
                      onClick={() => onStartRomanticDate(selected.id)}
                      className="border border-pink-400/70 bg-pink-500/15 px-2.5 py-1 text-[11px] font-semibold text-pink-200 hover:bg-pink-500 hover:text-black whitespace-nowrap"
                    >
                      Convidar para Encontro
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick Social Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onStartNpcConversation(selected.id)}
                className="flex items-center gap-1 rounded-xl bg-[#e5b85c] px-3 py-1.5 text-[11px] font-bold text-black hover:bg-[#f0c770] whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Conversar (Visual Novel)
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartStoryDuel({
                    opponentId: selected.id,
                    arenaId: 'grand_tournament',
                    context: 'spar',
                    label: `Sparring 3D contra ${selected.name}`,
                  })
                }
                className="flex items-center gap-1 border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-amber-500 hover:text-black whitespace-nowrap"
              >
                <Swords className="h-3.5 w-3.5" />
                Duelo 3D
              </button>
            </div>

            {/* Gift Giving */}
            <div className="border-t border-white/10 pt-2">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Gift className="h-3 w-3 text-[#e5b85c]" />
                Dar Presente do Inventário
              </div>
              {ownedGifts.length === 0 ? (
                <div className="text-[11px] text-slate-500">
                  Sem presentes no inventário — compre na aba Inventário & Loja.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {ownedGifts.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onGiveGift(selected.id, g)}
                      className="border border-white/12 bg-[#141b2d] px-2 py-1 text-[10px] text-white hover:border-[#e5b85c]"
                    >
                      {g.name} (x{state.inventory[g.id]})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Discovered Info */}
            {rel.discoveredFacts.length > 0 && (
              <div className="border-t border-white/10 pt-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Informações Descobertas
                </div>
                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                  {rel.discoveredFacts.map((f, idx) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 5. CALENDÁRIO & ROTINA DIÁRIA
  if (activeTab === 'calendario') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#f5d38c]">
              Calendário Acadêmico · Mês {cal.month} · Semana {cal.week} · Dia {cal.day} ({cal.weekdayName})
            </h2>
            <p className="text-[11px] text-slate-400">
              Próximo Torneio Periódico: Dia {cal.nextTournamentDay} (faltam {cal.daysUntilTournament} dias)
            </p>
          </div>
          <button
            type="button"
            onClick={onSleepNextDay}
            className="flex items-center gap-1.5 border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-amber-500 hover:text-black whitespace-nowrap"
          >
            <Moon className="h-3.5 w-3.5" />
            Descansar até Amanhã (07:00)
          </button>
        </div>

        {birthdaysToday.length > 0 && (
          <div className="border border-pink-400/60 bg-pink-500/15 p-2.5 text-xs text-pink-100">
            Aniversário hoje: <strong>{birthdaysToday.map((b) => b.name).join(', ')}</strong>! Dar um presente hoje gera bônus especial.
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
              <Calendar className="h-3.5 w-3.5" />
              Rotina Diária da Academia (8 Blocos)
            </h3>
            <div className="space-y-1.5 text-[11px]">
              {DAILY_ROUTINE_BLOCKS.map((b) => {
                const isNow = b.id === block.id;
                return (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between border px-2.5 py-1.5 ${
                      isNow
                        ? 'border-[#e5b85c] rounded-xl bg-[#e5b85c]/14 text-white'
                        : 'border-white/10 bg-black/25 text-slate-300'
                    }`}
                  >
                    <span className="font-mono-num text-[10px] text-[#f5d38c]">
                      {formatTimeHHMM(b.startMinute)}–{formatTimeHHMM(b.endMinute)}
                    </span>
                    <span className="font-medium">{b.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <h3 className="mb-2 font-display text-xs font-bold text-[#f5d38c]">
              Compromissos & Eventos Marcados
            </h3>
            {state.appointments.length === 0 ? (
              <p className="text-xs text-slate-400">Nenhum compromisso agendado ainda.</p>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {state.appointments.slice(0, 10).map((ap) => (
                  <div key={ap.id} className="border border-white/10 bg-black/25 p-2">
                    <div className="flex justify-between font-semibold text-slate-100">
                      <span>{ap.title}</span>
                      <span className="font-mono-num text-[10px]">
                        Dia {ap.day} · {formatTimeHHMM(ap.minuteOfDay)}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Local: {ISLAND_SPOTS.find((s) => s.id === ap.spotId)?.shortName || ap.spotId}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 6. PERFIL, CONHECIMENTO (6 CATEGORIAS), RANK F→EX & TÉCNICAS
  if (activeTab === 'perfil') {
    const avgK = getKnowledgeAverage(state.knowledge);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <div className="flex items-center gap-3">
              <img
                src={getStudentPortraitUrl(protagonist)}
                alt={protagonist.name}
                className="h-16 w-16 border border-[#e5b85c] object-cover object-top"
              />
              <div>
                <h2 className="font-display text-base font-bold text-slate-100">{protagonist.name}</h2>
                <div className="text-xs text-slate-300">
                  {getPowerById(protagonist.powerId).name} · Nível <strong className="font-mono-num text-[#f5d38c]">{protagonist.level}</strong>
                </div>
                <div className="text-[11px] text-[#f5d38c]">
                  Rank Acadêmico {state.academicRank} · {getReputationTier(state.reputation)} ({state.reputation} Rep.)
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center text-[11px]">
              <div className="border border-white/10 bg-black/30 p-1.5">
                <div className="text-[10px] text-slate-400">Domínio Poder</div>
                <div className="font-mono-num text-sm font-bold text-[#f5d38c]">{Math.round(state.powerMastery)}%</div>
              </div>
              <div className="border border-white/10 bg-black/30 p-1.5">
                <div className="text-[10px] text-slate-400">Conhec. Médio</div>
                <div className="font-mono-num text-sm font-bold text-sky-300">{avgK}/100</div>
              </div>
              <div className="border border-white/10 bg-black/30 p-1.5">
                <div className="text-[10px] text-slate-400">Vitórias / Missões</div>
                <div className="font-mono-num text-sm font-bold text-emerald-300">
                  {protagonist.wins} / {state.completedMissionIds.length}
                </div>
              </div>
            </div>

            {/* Rank F -> EX Promotion Exam (Independent of Power Rarity!) */}
            <div className="mt-3 border border-white/12 bg-[#151c2e] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#f5d38c]">
                  Promoção de Rank Acadêmico (Independente da Raridade)
                </span>
                {promoCheck.nextRank && (
                  <span className="font-mono-num text-xs font-bold text-white">
                    {state.academicRank} → {promoCheck.nextRank}
                  </span>
                )}
              </div>
              {promoCheck.nextRank ? (
                promoCheck.eligible ? (
                  <button
                    type="button"
                    onClick={() =>
                      onStartStoryDuel({
                        opponentId: promoCheck.examOpponentId || 'helena_vasconcelos',
                        arenaId: 'grand_tournament',
                        context: 'promotion_exam',
                        label: `Exame de Promoção para Rank ${promoCheck.nextRank}`,
                        targetRank: promoCheck.nextRank!,
                      })
                    }
                    className="mt-2 w-full bg-amber-500 py-1.5 text-xs font-bold text-black hover:bg-[#f0c770]"
                  >
                    Iniciar Exame Prático 3D para Rank {promoCheck.nextRank}
                  </button>
                ) : (
                  <div className="mt-1.5 text-[11px] text-slate-300">
                    Requisitos pendentes: {promoCheck.missing.join(' · ')}
                  </div>
                )
              ) : (
                <div className="mt-1 text-xs text-slate-100">Você atingiu o topo absoluto: Rank EX!</div>
              )}
            </div>
          </div>

          {/* 6 Knowledge Categories */}
          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
              <BookOpen className="h-3.5 w-3.5" />
              Conhecimento Acadêmico (6 Categorias)
            </h3>
            <div className="space-y-2 text-[11px]">
              {(Object.keys(KNOWLEDGE_LABELS) as Array<keyof typeof KNOWLEDGE_LABELS>).map((cat) => (
                <div key={cat}>
                  <div className="flex justify-between">
                    <span className="text-slate-200">{KNOWLEDGE_LABELS[cat]}</span>
                    <strong className="font-mono-num text-[#f5d38c]">{Math.round(state.knowledge[cat])}/100</strong>
                  </div>
                  <div className="mt-0.5 h-1.5 bg-slate-800">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, state.knowledge[cat])}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Unlockable Techniques */}
        <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
            <Zap className="h-3.5 w-3.5" />
            Técnicas Desbloqueáveis (Nível + Rank + Conhecimento + Domínio)
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {techniques.map(({ tech, unlocked, canUnlock }) => (
              <div key={tech.id} className="flex flex-col justify-between border border-white/10 bg-black/30 p-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-white">{tech.name}</span>
                    <span className="text-[10px] text-[#f5d38c]">{tech.category}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{tech.description}</p>
                  <div className="mt-1.5 font-mono-num text-[10px] text-slate-400">
                    Nv.{tech.requiredLevel} · Rank {tech.requiredRank} · {KNOWLEDGE_LABELS[tech.requiredKnowledgeCategory]} {tech.requiredKnowledge} · Domínio {tech.requiredMastery}%
                  </div>
                </div>
                <div className="mt-2">
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Técnica Dominada
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnlock}
                      onClick={() => onUnlockTechnique(tech.id)}
                      className="border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-amber-500 hover:text-black disabled:opacity-35"
                    >
                      {canUnlock ? 'Desbloquear Técnica' : 'Requisitos Pendentes'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 7. RANKING ACADÊMICO DINÂMICO (GERAL + 5 CATEGORIAS)
  if (activeTab === 'ranking') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <h2 className="font-display text-sm font-bold text-[#f5d38c]">
            Ranking Dinâmico da Academia Nexus
          </h2>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['geral', 'Geral'],
                ['combate', 'Combatentes'],
                ['estudo', 'Estudantes'],
                ['dominio', 'Domínio Poder'],
                ['atividade', 'Mais Ativos'],
                ['torneios', 'Campeões'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRankTab(k)}
                className={`border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  rankTab === k
                    ? 'border-[#e5b85c] rounded-xl bg-[#e5b85c] text-slate-950 font-semibold'
                    : 'rounded-xl border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0e1422]/90">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-black/50 text-[10px] uppercase tracking-wider text-[#f5d38c]">
              <tr>
                <th className="px-2.5 py-2">#</th>
                <th className="px-2.5 py-2">Estudante</th>
                <th className="px-2.5 py-2">Rank</th>
                <th className="px-2.5 py-2">Nível</th>
                <th className="px-2.5 py-2 text-right">Pontuação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedRankings.slice(0, 20).map((row, i) => {
                const isMe = row.student.id === protagonist.id;
                const val =
                  rankTab === 'combate'
                    ? row.combatScore
                    : rankTab === 'estudo'
                    ? row.studyScore
                    : rankTab === 'dominio'
                    ? row.masteryScore
                    : rankTab === 'atividade'
                    ? row.activityScore
                    : rankTab === 'torneios'
                    ? row.tournamentsWon
                    : row.overallScore;
                return (
                  <tr key={row.student.id} className={isMe ? 'rounded-xl bg-[#e5b85c]/14' : ''}>
                    <td className="px-2.5 py-1.5 font-mono-num font-bold text-[#f5d38c]">{i + 1}</td>
                    <td className="px-2.5 py-1.5">
                      <div className="flex items-center gap-2">
                        <img
                          src={getStudentPortraitUrl(row.student)}
                          alt={row.student.name}
                          className="h-7 w-7 border border-amber-500/40 object-cover object-top"
                        />
                        <div>
                          <div className="font-semibold text-amber-50">
                            {row.student.name} {isMe ? '(Você)' : ''}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {getPowerById(row.student.powerId).name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-1.5 font-mono-num font-bold text-slate-100">{row.academicRank}</td>
                    <td className="px-2.5 py-1.5 font-mono-num text-slate-200">Nv.{row.student.level}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono-num font-bold text-[#f5d38c]">
                      {rankTab === 'torneios' ? `${val} título(s)` : val}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 8. TORNEIOS PERIÓDICOS (A CADA 15 DIAS)
  if (activeTab === 'torneios') {
    const t = state.activeTournament;
    const findName = (id: string | null) =>
      id ? students.find((s) => s.id === id)?.name || id : 'A definir';

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#f5d38c]">
              Torneios Periódicos do Modo História (A cada 15 dias)
            </h2>
            <p className="text-[11px] text-slate-400">
              Dia 15 Novatos · Dia 30 Acadêmico · Dia 45 Despertos · Dia 60 Elite · Dia 75 Mestres · Dia 90 Grande Campeonato Nexus.
            </p>
          </div>
          {!t && (
            <button
              type="button"
              onClick={onLaunchTournamentNow}
              className="flex items-center gap-1.5 rounded-xl bg-[#e5b85c] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#f0c770] whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5" />
              Abrir Inscrições da Edição #{cal.tournamentEdition}
            </button>
          )}
        </div>

        {t ? (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  {t.name} (Edição #{t.edition})
                </h3>
                <div className="text-[11px] text-slate-400">
                  Dia oficial: {t.scheduledDay} · Status: <strong className="text-[#f5d38c]">{t.status}</strong> · Inscrição do jogador: {t.playerRegistered ? 'Confirmada' : 'Opcional'}
                </div>
              </div>
              {!t.playerRegistered && t.status !== 'encerrado' && (
                <button
                  type="button"
                  onClick={onRegisterTournament}
                  className="rounded-xl bg-[#e5b85c] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#f0c770] whitespace-nowrap"
                >
                  Inscrever {protagonist.name} no Torneio
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {([0, 1, 2] as const).map((roundIdx) => {
                const roundTitle = roundIdx === 0 ? 'Quartas de Final' : roundIdx === 1 ? 'Semifinais' : 'Grande Final';
                const rMatches = t.matches.filter((m) => m.round === roundIdx);
                return (
                  <div key={roundIdx} className="space-y-2">
                    <div className="font-display text-[11px] font-bold uppercase tracking-wider text-[#f5d38c]">
                      {roundTitle}
                    </div>
                    {rMatches.map((m) => {
                      const ready = Boolean(m.p1Id && m.p2Id && !m.winnerId);
                      const hasPlayer = m.p1Id === protagonist.id || m.p2Id === protagonist.id;
                      return (
                        <div key={m.id} className="border border-white/10 bg-black/40 p-2 text-xs">
                          <div className={m.winnerId === m.p1Id ? 'font-bold text-[#f5d38c]' : 'text-slate-200'}>
                            {findName(m.p1Id)}
                          </div>
                          <div className="my-0.5 text-[10px] text-slate-500">vs</div>
                          <div className={m.winnerId === m.p2Id ? 'font-bold text-[#f5d38c]' : 'text-slate-200'}>
                            {findName(m.p2Id)}
                          </div>
                          {m.winnerId && (
                            <div className="mt-1 text-[10px] text-emerald-400">
                              Vencedor: {findName(m.winnerId)} ({m.reason})
                            </div>
                          )}
                          {ready && (
                            <div className="mt-2 flex gap-1.5">
                              {hasPlayer && (
                                <button
                                  type="button"
                                  onClick={() => onFightTournamentMatch3D(m)}
                                  className="flex-1 bg-amber-500 py-1 text-[10px] font-bold text-black hover:bg-[#f0c770]"
                                >
                                  Lutar em 3D
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSimulateTournamentMatch(m)}
                                className="flex-1 border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/14 py-1 text-[10px] font-semibold text-slate-100 hover:bg-amber-500 hover:text-black"
                              >
                                {hasPlayer ? 'Simular' : 'Resolver Luta'}
                              </button>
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
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-4 text-xs text-slate-300">
            Faltam <strong className="font-mono-num text-[#f5d38c]">{cal.daysUntilTournament} dias</strong> para o próximo campeonato oficial (Dia {cal.nextTournamentDay}). Você também pode abrir a chave agora para testar o torneio!
          </div>
        )}

        {/* Champion Hall */}
        <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
            <Crown className="h-3.5 w-3.5" />
            Galeria de Campeões do Modo História
          </h3>
          {state.championArchive.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhum campeonato concluído ainda nesta temporada.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {state.championArchive.map((c) => (
                <div key={c.edition} className="flex flex-wrap justify-between border-b border-white/10 pb-1">
                  <span className="font-semibold text-white">
                    #{c.edition} {c.name} (Dia {c.day})
                  </span>
                  <span className="text-[#f5d38c]">
                    Campeão: <strong>{c.championName}</strong> · Vice: {c.runnerUpName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 8B. ARCO ESPECIAL — OS SEIS DEMÔNIOS PRIMORDIAIS & A ASCENSÃO DE NEXUS
  if (activeTab === 'primordiais') {
    return (
      <div className="space-y-4">
        <div className="border-2 border-amber-500/70 bg-gradient-to-r from-[#1a090d] via-[#170b21] to-[#1a0e06] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-[0.25em] text-red-400 uppercase">
                <Flame className="h-3.5 w-3.5 text-[#e5b85c]" />
                Arco Especial do Modo História · Protocolo Ômega
              </div>
              <h2 className="mt-1 font-display text-base font-black text-slate-100 sm:text-lg">
                Os Seis Demônios Primordiais &amp; A Ascensão de Nexus
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
                Os seis núcleos elementais artificiais forjados por Malakor despertaram pela Ilha Nexus — mas nenhuma dessas criaturas se submete ao criador. Investigue os eventos, dialogue em Visual Novel e enfrente os seis chefes antes da Convergência Absoluta.
              </p>
            </div>
            {onOpenNexusFusionCinematic && (
              <button
                type="button"
                onClick={onOpenNexusFusionCinematic}
                className="flex items-center gap-2 border border-amber-300 bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 px-3.5 py-2 font-display text-xs font-black text-black shadow-lg hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                Cinemática 45s: Nascimento de Nexus
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {PRIMORDIAL_STORY_EVENTS.map((ev) => {
            const meta = PRIMORDIAL_DEMONS_META[ev.demonId];
            const demonStudent = students.find((s) => s.id === ev.demonId);
            const isNexus = ev.demonId === 'nexus';
            return (
              <div
                key={ev.id}
                className={`flex flex-col justify-between gap-3 border p-3.5 ${
                  isNexus
                    ? 'border-[#e5b85c]/55 bg-gradient-to-br from-[#1f0b13] via-[#170c26] to-[#1a1106] md:col-span-2'
                    : 'border-red-500/35 bg-[#0d0c14]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {demonStudent && (
                    <img
                      src={getStudentPortraitUrl(demonStudent)}
                      alt={meta.name}
                      className="h-16 w-16 shrink-0 rounded border object-cover"
                      style={{ borderColor: meta.primaryHex }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-1.5 py-0.5 text-[9px] font-black uppercase text-black"
                        style={{ backgroundColor: meta.primaryHex }}
                      >
                        {meta.elementLabel}
                      </span>
                      <span className="border border-red-400/50 bg-red-950/60 px-1.5 py-0.5 text-[9px] font-bold text-red-200 uppercase">
                        {ev.threatBadge}
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        Nv. Rec. {ev.recommendedLevel}+
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-black text-white">
                      {ev.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">{ev.subtitle}</p>
                    <div className="mt-1.5 text-[10px] text-slate-400">
                      <span className="text-[#f5d38c] font-semibold">Local:</span> {ev.locationLabel} ·{' '}
                      <span className="text-rose-300 font-semibold">U1:</span> {meta.u1Title} ({Math.round(meta.u1DamageRatio * 100)}%) ·{' '}
                      <span className="text-purple-300 font-semibold">U2:</span> {meta.u2Title} ({Math.round(meta.u2DamageRatio * 100)}%)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="text-[10px] font-semibold text-emerald-300">
                    {ev.rewardSummary}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onPlayPrimordialEvent && (
                      <button
                        type="button"
                        onClick={() => onPlayPrimordialEvent(ev)}
                        className="flex items-center gap-1 border border-sky-400/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500 hover:text-black"
                      >
                        <MessageSquare className="h-3 w-3" />
                        Cena VN
                      </button>
                    )}
                    {ev.triggersFusionCinematic && onOpenNexusFusionCinematic && (
                      <button
                        type="button"
                        onClick={onOpenNexusFusionCinematic}
                        className="flex items-center gap-1 border border-[#e5b85c]/55 rounded-xl bg-[#e5b85c]/18 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-[#f0c770] hover:text-black"
                      >
                        <Sparkles className="h-3 w-3" />
                        Fusão 45s
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onStartStoryDuel({
                          opponentId: ev.demonId,
                          arenaId: ev.arenaId,
                          context: 'mission',
                          label: `Chefe Primordial: ${meta.name}`,
                        })
                      }
                      className="flex items-center gap-1 bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1 text-[11px] font-black text-black hover:brightness-110"
                    >
                      <Swords className="h-3 w-3" />
                      Enfrentar Chefe 3D
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 9. INVENTÁRIO, LOJA, HISTÓRICO DE EVENTOS & CONFIGURAÇÕES
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div>
          <h2 className="font-display text-sm font-bold text-[#f5d38c]">
            Inventário, Loja da Ilha & Histórico de Eventos
          </h2>
          <p className="text-[11px] text-slate-400">
            Créditos disponíveis: <strong className="font-mono-num text-[#f5d38c]">{state.credits} Cr</strong> · Auto-save local ativo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="border border-rose-500/50 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-600 hover:text-white"
            >
              Reiniciar Modo História
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetStorySave();
                }}
                className="bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                Confirmar Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="border border-slate-600 px-2 py-1 text-[11px] text-slate-300"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
            <ShoppingBag className="h-3.5 w-3.5" />
            Loja de Presentes & Suprimentos
          </h3>
          <div className="space-y-1.5 text-xs">
            {SHOP_GIFTS.map((item) => {
              const qty = state.inventory[item.id] || 0;
              return (
                <div key={item.id} className="flex items-center justify-between gap-2 border border-white/10 bg-black/30 p-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white">
                      {item.name} {qty > 0 ? <span className="font-mono-num text-emerald-400">· x{qty}</span> : null}
                    </div>
                    <div className="text-[10px] text-slate-400">{item.description}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.energyRestore && qty > 0 && (
                      <button
                        type="button"
                        onClick={() => onConsumeItem(item)}
                        className="border border-emerald-400/60 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500 hover:text-black whitespace-nowrap"
                      >
                        +{item.energyRestore} En.
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={state.credits < item.price}
                      onClick={() => onBuyGift(item)}
                      className="rounded-xl bg-[#e5b85c] px-2 py-1 font-mono-num text-[10px] font-bold text-black hover:bg-[#f0c770] disabled:opacity-35 whitespace-nowrap"
                    >
                      {item.price} Cr
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3">
            <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
              <Award className="h-3.5 w-3.5" />
              Histórico de Eventos da Temporada
            </h3>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
              {state.eventHistory.slice(0, 20).map((ev) => (
                <div key={ev.id} className="border-b border-white/10 pb-1">
                  <div className="font-semibold text-slate-100">
                    <span className="font-mono-num">D{ev.day} {ev.timeStr}</span> · {ev.title}
                  </div>
                  <div className="text-slate-300">{ev.outcome}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0e1422]/90 p-3 text-[11px] text-slate-300">
            <div className="mb-1 flex items-center gap-1.5 font-display text-xs font-bold text-[#f5d38c]">
              <Shield className="h-3.5 w-3.5" />
              Manifesto de Retratos Visual Novel (49 Personagens · Incl. 7 Demônios Primordiais)
            </div>
            <p>
              Todos os 49 personagens (incluindo os 6 Demônios Primordiais e Nexus) utilizam retratos oficiais com 8 expressões padrão e 6 expressões românticas para as 13 personagens elegíveis. Para usar artes dedicadas adicionais, coloque os PNGs em{' '}
              <code className="text-slate-100">public/assets/visual_novel/personagens/&lt;personagem&gt;/</code> seguindo{' '}
              <code className="text-slate-100">manifest.json</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const STORY_HUB_TABS: { id: StoryHubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'mapa', label: 'Mapa (20)', icon: MapPin },
  { id: 'aulas', label: 'Aulas (12)', icon: BookOpen },
  { id: 'missoes', label: 'Missões', icon: ScrollText },
  { id: 'primordiais', label: 'Demônios Primordiais', icon: Flame },
  { id: 'relacionamentos', label: 'Social & Romance', icon: Heart },
  { id: 'calendario', label: 'Calendário', icon: Calendar },
  { id: 'perfil', label: 'Perfil & Técnicas', icon: User },
  { id: 'ranking', label: 'Ranking', icon: Users },
  { id: 'torneios', label: 'Torneios', icon: Trophy },
  { id: 'inventario', label: 'Loja & Eventos', icon: ShoppingBag },
];
