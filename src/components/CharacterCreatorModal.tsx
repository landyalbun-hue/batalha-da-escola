import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  Dices,
  Flame,
  RotateCw,
  Search,
  Shield,
  Shirt,
  Sparkles,
  Swords,
  Trash2,
  User,
  UserCheck,
  Wand2,
} from 'lucide-react';
import {
  PersonalityTraits,
  PowerArchetype,
  Rarity,
  StudentRecord,
} from '../types/game';
import {
  ACCESSORY_OPTIONS,
  buildCustomStudentRecord,
  COMBAT_BUILD_PRESETS,
  createDefaultCustomHeroDraft,
  CUSTOM_UNIFORM_PRESETS,
  CustomHeroDraft,
  EYE_COLOR_SWATCHES,
  getCombatBuildById,
  HAIR_COLOR_SWATCHES,
  HAIR_STYLE_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PERSONALITY_PRESETS,
  SKIN_TONE_SWATCHES,
  STANCE_OPTIONS,
  studentToCustomHeroDraft,
  UNIFORM_COLOR_SWATCHES,
} from '../data/customCharacterSystem';
import { getPowerById, getRarityMeta, POWERS_CATALOG, RARITY_TABLE } from '../data/powersCatalog';
import {
  getCharacterPortraitDataUrl,
  POWER_ARCHETYPE_LABELS,
} from '../utils/characterPortrait';
import {
  CreatorPreviewPose,
  CustomCharacterPreview3D,
} from './CustomCharacterPreview3D';
import { soundSynth } from '../engine/soundSynth';
import { vibrateAndroid } from '../hooks/useAndroidApp';

interface CharacterCreatorModalProps {
  existingCustomHero: StudentRecord | null;
  onSaveHero: (hero: StudentRecord) => void;
  onDeleteHero: () => void;
  onUseInVs: (heroId: string) => void;
  onUseInStory: (heroId: string) => void;
  onClose: () => void;
}

type CreatorTab = 'identity' | 'appearance' | 'uniform' | 'power' | 'traits';

const ARCHETYPE_FILTERS: Array<{ id: PowerArchetype | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'melee_enhance', label: 'Combate Físico' },
  { id: 'projectile', label: 'Projétil / Energia' },
  { id: 'area_control', label: 'Controle de Área' },
  { id: 'stealth_mobility', label: 'Mobilidade / Furtivo' },
  { id: 'defensive_shield', label: 'Defesa / Barreira' },
  { id: 'mental_disrupt', label: 'Mental / Ilusão' },
  { id: 'terrain_prop', label: 'Terreno / Objetos' },
  { id: 'time_prob', label: 'Tempo / Destino' },
  { id: 'summon_clone', label: 'Invocação / Clone' },
  { id: 'absorption_regen', label: 'Absorção / Cura' },
];

const TRAIT_CONTROLS: Array<{
  key: keyof PersonalityTraits;
  label: string;
  lowLabel: string;
  highLabel: string;
}> = [
  { key: 'honor', label: 'Honra em Combate', lowLabel: 'Implacável', highLabel: 'Honrado' },
  { key: 'creativityBias', label: 'Criatividade Tática', lowLabel: 'Direto', highLabel: 'Inventivo' },
  { key: 'patience', label: 'Paciência / Leitura', lowLabel: 'Impulsivo', highLabel: 'Paciente' },
  { key: 'caution', label: 'Cautela Defensiva', lowLabel: 'Arriscado', highLabel: 'Cauteloso' },
  { key: 'recklessness', label: 'Ousadia Ofensiva', lowLabel: 'Calculado', highLabel: 'Agressivo' },
  { key: 'arrogance', label: 'Autoconfiança', lowLabel: 'Humilde', highLabel: 'Dominante' },
];

const RANDOM_FIRST_NAMES = [
  'Kael',
  'Sora',
  'Ren',
  'Yuki',
  'Dante',
  'Ayla',
  'Luan',
  'Kira',
  'Zane',
  'Mirella',
  'Haku',
  'Téo',
  'Nadia',
  'Riku',
];

const RANDOM_LAST_NAMES = [
  'Vargas',
  'Takahashi',
  'Nogueira',
  'Sato',
  'Mendes',
  'Valente',
  'Kuroda',
  'Silveira',
  'Ribeiro',
  'Hayashi',
];

export const CharacterCreatorModal: React.FC<CharacterCreatorModalProps> = ({
  existingCustomHero,
  onSaveHero,
  onDeleteHero,
  onUseInVs,
  onUseInStory,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomHeroDraft>(() =>
    existingCustomHero
      ? studentToCustomHeroDraft(existingCustomHero)
      : createDefaultCustomHeroDraft(),
  );
  const [activeTab, setActiveTab] = useState<CreatorTab>('identity');
  const [pose, setPose] = useState<CreatorPreviewPose>('idle');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [powerSearch, setPowerSearch] = useState<string>('');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [archetypeFilter, setArchetypeFilter] = useState<PowerArchetype | 'all'>('all');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const selectedPower = useMemo(() => getPowerById(draft.powerId), [draft.powerId]);
  const selectedRarity = useMemo(
    () => getRarityMeta(selectedPower.rarity),
    [selectedPower.rarity],
  );
  const selectedBuild = useMemo(() => getCombatBuildById(draft.buildId), [draft.buildId]);

  const previewStudent = useMemo(
    () => buildCustomStudentRecord(draft, existingCustomHero),
    [draft, existingCustomHero],
  );

  const portraitUrl = useMemo(
    () => getCharacterPortraitDataUrl(previewStudent, selectedPower),
    [previewStudent, selectedPower],
  );

  const filteredPowers = useMemo(() => {
    const q = powerSearch.trim().toLowerCase();
    return POWERS_CATALOG.filter((p) => {
      if (rarityFilter !== 'all' && p.rarity !== rarityFilter) return false;
      if (archetypeFilter !== 'all' && p.archetype !== archetypeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.combatBehavior.toLowerCase().includes(q) ||
        POWER_ARCHETYPE_LABELS[p.archetype].toLowerCase().includes(q)
      );
    });
  }, [powerSearch, rarityFilter, archetypeFilter]);

  const updateVisual = <K extends keyof CustomHeroDraft['visual']>(
    key: K,
    value: CustomHeroDraft['visual'][K],
  ) => {
    setDraft((prev) => ({
      ...prev,
      visual: {
        ...prev.visual,
        [key]: value,
      },
    }));
  };

  const applyUniformPreset = (presetId: string) => {
    const preset = CUSTOM_UNIFORM_PRESETS.find((u) => u.id === presetId);
    if (!preset) return;
    soundSynth.playNav();
    setDraft((prev) => ({
      ...prev,
      visual: {
        ...prev.visual,
        outfitStyle: preset.outfitStyle,
        primaryHex: preset.primaryHex,
        secondaryHex: preset.secondaryHex,
        accentHex: preset.accentHex,
      },
    }));
  };

  const handleRandomize = () => {
    soundSynth.playNav();
    vibrateAndroid(12);
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const uniform = pick(CUSTOM_UNIFORM_PRESETS);
    const power = pick(POWERS_CATALOG);
    const build = pick(COMBAT_BUILD_PRESETS);
    const genderFrame = Math.random() > 0.48 ? 'masculine' : 'feminine';
    const firstName = pick(RANDOM_FIRST_NAMES);
    const lastName = pick(RANDOM_LAST_NAMES);

    setDraft({
      name: `${firstName} ${lastName}`,
      age: 15 + Math.floor(Math.random() * 6),
      personality: pick(PERSONALITY_PRESETS),
      story: `${firstName} ${lastName} chegou à Academia Nexus dominando ${power.name}, pronto para desafiar os melhores estudantes da ilha.`,
      powerId: power.id,
      buildId: build.id,
      visual: {
        height: Number((1.62 + Math.random() * 0.28).toFixed(2)),
        shoulderWidth: Number((0.92 + Math.random() * 0.24).toFixed(2)),
        buildBulk: Number((0.88 + Math.random() * 0.26).toFixed(2)),
        skinHex: pick(SKIN_TONE_SWATCHES),
        hairStyle: pick(HAIR_STYLE_OPTIONS).id,
        hairHex: pick(HAIR_COLOR_SWATCHES),
        eyeHex: pick(EYE_COLOR_SWATCHES),
        accessory: pick(ACCESSORY_OPTIONS).id,
        outfitStyle: uniform.outfitStyle,
        primaryHex: uniform.primaryHex,
        secondaryHex: uniform.secondaryHex,
        accentHex: uniform.accentHex,
        stance: pick(STANCE_OPTIONS).id,
        genderFrame,
      },
      traits: {
        honor: Number((0.25 + Math.random() * 0.7).toFixed(2)),
        creativityBias: Number((0.25 + Math.random() * 0.7).toFixed(2)),
        patience: Number((0.25 + Math.random() * 0.7).toFixed(2)),
        caution: Number((0.25 + Math.random() * 0.7).toFixed(2)),
        recklessness: Number((0.2 + Math.random() * 0.7).toFixed(2)),
        arrogance: Number((0.15 + Math.random() * 0.7).toFixed(2)),
      },
    });
  };

  const commitSave = (): StudentRecord => {
    const built = buildCustomStudentRecord(draft, existingCustomHero);
    onSaveHero(built);
    soundSynth.playConfirm();
    vibrateAndroid(18);
    setConfirmDelete(false);
    setSavedToast(
      existingCustomHero
        ? `Alterações de ${built.name} salvas no seu slot único.`
        : `${built.name} criado e pronto para o Modo VS e Modo História.`,
    );
    window.setTimeout(() => setSavedToast(null), 3200);
    return built;
  };

  const handleLaunchVs = () => {
    const built = commitSave();
    onUseInVs(built.id);
  };

  const handleLaunchStory = () => {
    const built = commitSave();
    onUseInStory(built.id);
  };

  const handleDeleteConfirmed = () => {
    soundSynth.playCancel();
    vibrateAndroid(16);
    onDeleteHero();
    setConfirmDelete(false);
    setDraft(createDefaultCustomHeroDraft());
    setSavedToast('Personagem removido. Seu slot único está livre novamente.');
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  const TABS: Array<{ id: CreatorTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'identity', label: 'Identidade', icon: User },
    { id: 'appearance', label: 'Aparência', icon: Sparkles },
    { id: 'uniform', label: 'Uniforme', icon: Shirt },
    { id: 'power', label: 'Poder', icon: Flame },
    { id: 'traits', label: 'Características', icon: Shield },
  ];

  return (
    <div className="safe-area-pad fixed inset-0 z-50 flex flex-col bg-[#06070c] text-[#f4efe4]">
      {/* Top Header Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-400/20 bg-[#0b0d15] px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundSynth.playCancel();
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:border-amber-400/60 hover:text-amber-200 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Menu</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-black tracking-[0.12em] text-amber-200 uppercase sm:text-base">
              Criador de Personagem
            </h1>
            <p className="truncate text-[11px] text-white/55">
              Slot Único {existingCustomHero ? '1/1 · Edite ou exclua para criar outro' : '0/1 · Limite máximo de 1 Desperto personalizado'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            className="flex items-center gap-1.5 rounded-sm border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400 hover:text-slate-950 whitespace-nowrap"
          >
            <Dices className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Aleatório</span>
          </button>

          {existingCustomHero && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500 hover:text-white whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Excluir</span>
            </button>
          )}

          {existingCustomHero && confirmDelete && (
            <div className="flex items-center gap-1.5 rounded-sm border border-rose-400/70 bg-rose-950/90 px-2 py-1">
              <span className="text-[11px] font-semibold text-rose-100 whitespace-nowrap">
                Apagar {existingCustomHero.name}?
              </span>
              <button
                type="button"
                onClick={handleDeleteConfirmed}
                className="rounded-xs bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-400 whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xs border border-white/20 px-1.5 py-0.5 text-[11px] text-white/80 hover:bg-white/10 whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </header>

      {savedToast && (
        <div className="shrink-0 border-b border-amber-400/35 bg-amber-500/15 px-4 py-1.5 text-center text-xs font-semibold text-amber-100">
          {savedToast}
        </div>
      )}

      {/* Main 2-Column Studio Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[310px_minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* LEFT COLUMN: LIVE 3D STUDIO PREVIEW + SUMMARY */}
        <aside className="flex h-[250px] shrink-0 flex-col border-b border-amber-400/20 bg-[#080a12] md:h-auto md:border-r md:border-b-0">
          <div className="relative min-h-0 flex-1">
            <CustomCharacterPreview3D
              visual={draft.visual}
              powerId={draft.powerId}
              powerColorHex={selectedPower.colorHex}
              pose={pose}
              autoRotate={autoRotate}
            />

            {/* Top-left 2D anime portrait badge */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 rounded-sm border border-amber-400/35 bg-[#090b13]/90 p-1.5 pr-3">
              <img
                src={portraitUrl}
                alt={previewStudent.name}
                className="h-11 w-11 rounded-xs border border-white/15 object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">
                  {previewStudent.name}
                </div>
                <div className="truncate text-[10px] text-amber-300/90">
                  {selectedPower.name}
                </div>
                <div className="text-[10px] text-white/55">
                  Nv. {previewStudent.level} · Rank {previewStudent.rank} · {draft.visual.height.toFixed(2)}m
                </div>
              </div>
            </div>

            {/* Bottom preview pose & rotate controls */}
            <div className="absolute right-2.5 bottom-2.5 left-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-sm border border-white/15 bg-[#090b13]/90 p-1">
                {(
                  [
                    { id: 'idle', label: 'Postura' },
                    { id: 'punch', label: 'Golpe' },
                    { id: 'cast', label: 'Poder' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPose(p.id)}
                    className={`rounded-xs px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                      pose === p.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                title="Alternar rotação automática (arraste para girar em 360°)"
                className={`flex items-center gap-1 rounded-sm border px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                  autoRotate
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-[#090b13]/90 text-white/70 hover:text-white'
                }`}
              >
                <RotateCw className="h-3 w-3" />
                <span>360°</span>
              </button>
            </div>
          </div>

          {/* Compact Desktop Info Summary below 3D canvas */}
          <div className="hidden shrink-0 border-t border-amber-400/15 bg-[#0b0d15] p-3 md:block">
            <div className="flex items-center justify-between text-[11px] text-white/65">
              <span>Estilo de Combate</span>
              <span className="font-bold text-amber-200">{selectedBuild.name}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-white/65">
              <span>Superataque (Nv. 5)</span>
              <span className="font-bold text-white">Despertar Supremo · 25% HP</span>
            </div>
            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/55">
              Arraste sobre o modelo 3D para girar. Seu personagem funciona no Modo VS e também pode ser escolhido como protagonista no Modo História.
            </p>
          </div>
        </aside>

        {/* RIGHT COLUMN: TABBED CUSTOMIZATION WORKSPACE */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0a0c14]">
          {/* Category Tabs */}
          <nav className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#0d1019] px-3 py-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundSynth.playNav();
                    setActiveTab(tab.id);
                  }}
                  className={`flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-white/10 bg-white/[0.03] text-white/75 hover:border-amber-400/40 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Scrollable Tab Content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {/* TAB 1: IDENTIDADE */}
            {activeTab === 'identity' && (
              <div className="mx-auto max-w-2xl space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <label className="block">
                    <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                      Nome do Personagem
                    </span>
                    <input
                      type="text"
                      maxLength={28}
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Ex: Kael Nogueira"
                      className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#111420] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-amber-400"
                    />
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                      Idade ({draft.age} anos)
                    </span>
                    <input
                      type="range"
                      min={14}
                      max={26}
                      value={draft.age}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, age: Number(e.target.value) }))
                      }
                      className="mt-3 w-full accent-amber-400"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Postura de Combate
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {STANCE_OPTIONS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => updateVisual('stance', st.id)}
                        className={`rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
                          draft.visual.stance === st.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-white/10 bg-[#111420] text-white/75 hover:border-white/25'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Personalidade
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.personality}
                    onChange={(e) => setDraft((p) => ({ ...p, personality: e.target.value }))}
                    className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#111420] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PERSONALITY_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, personality: preset }))}
                        className="rounded-sm border border-white/10 bg-white/[0.04] px-2.5 py-1 text-left text-[11px] text-white/70 transition-colors hover:border-amber-400/50 hover:text-amber-100"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    História / Origem na Academia Nexus
                  </span>
                  <textarea
                    rows={3}
                    maxLength={260}
                    value={draft.story}
                    onChange={(e) => setDraft((p) => ({ ...p, story: e.target.value }))}
                    className="mt-1.5 w-full resize-none rounded-sm border border-white/15 bg-[#111420] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-amber-400"
                  />
                </label>
              </div>
            )}

            {/* TAB 2: APARÊNCIA */}
            {activeTab === 'appearance' && (
              <div className="mx-auto max-w-2xl space-y-5">
                {/* Gender Frame */}
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Estrutura Corporal
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'masculine', label: 'Masculino' },
                        { id: 'feminine', label: 'Feminino' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => updateVisual('genderFrame', g.id)}
                        className={`rounded-sm border px-3 py-2 text-xs font-bold transition-colors ${
                          draft.visual.genderFrame === g.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-white/10 bg-[#111420] text-white/75 hover:border-white/25'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Proportions Sliders */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="rounded-sm border border-white/10 bg-[#111420] p-3">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-white/70">Altura</span>
                      <span className="font-mono font-bold text-amber-200">
                        {draft.visual.height.toFixed(2)}m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.58}
                      max={1.94}
                      step={0.01}
                      value={draft.visual.height}
                      onChange={(e) => updateVisual('height', Number(e.target.value))}
                      className="mt-2 w-full accent-amber-400"
                    />
                  </label>

                  <label className="rounded-sm border border-white/10 bg-[#111420] p-3">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-white/70">Ombros</span>
                      <span className="font-mono font-bold text-amber-200">
                        {Math.round(draft.visual.shoulderWidth * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.25}
                      step={0.01}
                      value={draft.visual.shoulderWidth}
                      onChange={(e) => updateVisual('shoulderWidth', Number(e.target.value))}
                      className="mt-2 w-full accent-amber-400"
                    />
                  </label>

                  <label className="rounded-sm border border-white/10 bg-[#111420] p-3">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-white/70">Porte Físico</span>
                      <span className="font-mono font-bold text-amber-200">
                        {Math.round(draft.visual.buildBulk * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.82}
                      max={1.28}
                      step={0.01}
                      value={draft.visual.buildBulk}
                      onChange={(e) => updateVisual('buildBulk', Number(e.target.value))}
                      className="mt-2 w-full accent-amber-400"
                    />
                  </label>
                </div>

                {/* Skin Tone */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                      Tom de Pele
                    </span>
                    <input
                      type="color"
                      value={draft.visual.skinHex}
                      onChange={(e) => updateVisual('skinHex', e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded-xs border border-white/20 bg-transparent"
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SKIN_TONE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateVisual('skinHex', hex)}
                        className={`h-8 w-8 rounded-full border-2 transition-transform ${
                          draft.visual.skinHex.toLowerCase() === hex.toLowerCase()
                            ? 'scale-110 border-amber-300'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Tom de pele ${hex}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Hair Style */}
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Estilo de Cabelo
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {HAIR_STYLE_OPTIONS.map((hs) => (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => updateVisual('hairStyle', hs.id)}
                        className={`rounded-sm border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                          draft.visual.hairStyle === hs.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-white/10 bg-[#111420] text-white/75 hover:border-white/25'
                        }`}
                      >
                        {hs.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hair Color & Eye Color */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                        Cor do Cabelo
                      </span>
                      <input
                        type="color"
                        value={draft.visual.hairHex}
                        onChange={(e) => updateVisual('hairHex', e.target.value)}
                        className="h-6 w-8 cursor-pointer rounded-xs border border-white/20 bg-transparent"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {HAIR_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateVisual('hairHex', hex)}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            draft.visual.hairHex.toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 border-amber-300'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Cor de cabelo ${hex}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                        Cor dos Olhos
                      </span>
                      <input
                        type="color"
                        value={draft.visual.eyeHex || '#1d4ed8'}
                        onChange={(e) => updateVisual('eyeHex', e.target.value)}
                        className="h-6 w-8 cursor-pointer rounded-xs border border-white/20 bg-transparent"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {EYE_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateVisual('eyeHex', hex)}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            (draft.visual.eyeHex || '#1d4ed8').toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 border-amber-300'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Cor dos olhos ${hex}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3D Accessories */}
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Acessório 3D
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ACCESSORY_OPTIONS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => updateVisual('accessory', acc.id)}
                        className={`rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
                          (draft.visual.accessory || 'none') === acc.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-white/10 bg-[#111420] text-white/75 hover:border-white/25'
                        }`}
                      >
                        {acc.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: UNIFORME */}
            {activeTab === 'uniform' && (
              <div className="mx-auto max-w-2xl space-y-5">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Uniformes da Academia Nexus
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {CUSTOM_UNIFORM_PRESETS.map((preset) => {
                      const isMatch =
                        draft.visual.outfitStyle === preset.outfitStyle &&
                        draft.visual.primaryHex.toLowerCase() === preset.primaryHex.toLowerCase() &&
                        draft.visual.accentHex.toLowerCase() === preset.accentHex.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyUniformPreset(preset.id)}
                          className={`flex items-start gap-3 rounded-sm border p-3 text-left transition-colors ${
                            isMatch
                              ? 'border-amber-400 bg-amber-400/15'
                              : 'border-white/10 bg-[#111420] hover:border-amber-400/40'
                          }`}
                        >
                          <div className="mt-0.5 flex shrink-0 flex-col gap-1">
                            <span
                              className="h-3.5 w-6 rounded-xs border border-white/20"
                              style={{ backgroundColor: preset.primaryHex }}
                            />
                            <div className="flex gap-1">
                              <span
                                className="h-2.5 w-2.5 rounded-xs border border-white/20"
                                style={{ backgroundColor: preset.secondaryHex }}
                              />
                              <span
                                className="h-2.5 w-2.5 rounded-xs border border-white/20"
                                style={{ backgroundColor: preset.accentHex }}
                              />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white">{preset.name}</div>
                            <p className="mt-0.5 text-[11px] leading-snug text-white/60">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Modelo de Traje
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {OUTFIT_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateVisual('outfitStyle', opt.id)}
                        className={`rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
                          draft.visual.outfitStyle === opt.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-white/10 bg-[#111420] text-white/75 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Uniform Colors */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {(
                    [
                      { key: 'primaryHex', label: 'Cor Principal' },
                      { key: 'secondaryHex', label: 'Calça / Base' },
                      { key: 'accentHex', label: 'Detalhes / Gravata' },
                    ] as const
                  ).map((col) => (
                    <div
                      key={col.key}
                      className="rounded-sm border border-white/10 bg-[#111420] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-200/90">
                          {col.label}
                        </span>
                        <input
                          type="color"
                          value={draft.visual[col.key]}
                          onChange={(e) => updateVisual(col.key, e.target.value)}
                          className="h-6 w-8 cursor-pointer rounded-xs border border-white/20 bg-transparent"
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {UNIFORM_COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateVisual(col.key, hex)}
                            className={`h-6 w-6 rounded-xs border transition-transform ${
                              draft.visual[col.key].toLowerCase() === hex.toLowerCase()
                                ? 'scale-110 border-amber-300'
                                : 'border-white/20 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                            aria-label={`${col.label} ${hex}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: PODER (TODOS OS 200+ PODERES) */}
            {activeTab === 'power' && (
              <div className="mx-auto max-w-3xl space-y-4">
                {/* Active Power Details */}
                <div className="rounded-sm border border-amber-400/35 bg-[#111420] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: selectedPower.colorHex }}
                      />
                      <h2 className="font-display text-sm font-black text-white">
                        {selectedPower.name}
                      </h2>
                    </div>
                    <span className="text-[11px] font-semibold text-amber-200">
                      {selectedRarity.rarity} · {POWER_ARCHETYPE_LABELS[selectedPower.archetype]}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                    {selectedPower.combatBehavior}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/55">
                    <span>Fraqueza: {selectedPower.weakness}</span>
                    <span>
                      Técnicas: {selectedPower.techniques.map((t) => t.name).join(' · ')}
                    </span>
                  </div>
                </div>

                {/* Search & Filters */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                    <input
                      type="text"
                      value={powerSearch}
                      onChange={(e) => setPowerSearch(e.target.value)}
                      placeholder={`Buscar entre ${POWERS_CATALOG.length} poderes...`}
                      className="w-full rounded-sm border border-white/15 bg-[#111420] py-2 pr-3 pl-8 text-xs text-white outline-none focus:border-amber-400"
                    />
                  </div>
                  <select
                    value={rarityFilter}
                    onChange={(e) => setRarityFilter(e.target.value as Rarity | 'all')}
                    className="rounded-sm border border-white/15 bg-[#111420] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                  >
                    <option value="all">Todas Raridades</option>
                    {RARITY_TABLE.map((r) => (
                      <option key={r.rarity} value={r.rarity}>
                        {r.rarity}
                      </option>
                    ))}
                  </select>
                  <select
                    value={archetypeFilter}
                    onChange={(e) =>
                      setArchetypeFilter(e.target.value as PowerArchetype | 'all')
                    }
                    className="rounded-sm border border-white/15 bg-[#111420] px-2.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                  >
                    {ARCHETYPE_FILTERS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Power Grid */}
                <div className="text-[11px] text-white/50">
                  Mostrando {filteredPowers.length} de {POWERS_CATALOG.length} poderes disponíveis
                </div>
                <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredPowers.map((power) => {
                    const selected = draft.powerId === power.id;
                    const meta = getRarityMeta(power.rarity);
                    return (
                      <button
                        key={power.id}
                        type="button"
                        onClick={() => {
                          soundSynth.playNav();
                          setDraft((p) => ({ ...p, powerId: power.id }));
                        }}
                        className={`flex flex-col rounded-sm border p-2.5 text-left transition-colors ${
                          selected
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-white/10 bg-[#111420] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: power.colorHex }}
                            />
                            <span className="truncate text-xs font-bold text-white">
                              {power.name}
                            </span>
                          </div>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                        </div>
                        <div className="mt-1 text-[10px] text-white/55">
                          {meta.rarity} · {POWER_ARCHETYPE_LABELS[power.archetype]}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/65">
                          {power.combatBehavior}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: CARACTERÍSTICAS */}
            {activeTab === 'traits' && (
              <div className="mx-auto max-w-2xl space-y-5">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Estilo de Combate & Atributos Base
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {COMBAT_BUILD_PRESETS.map((build) => {
                      const active = draft.buildId === build.id;
                      return (
                        <button
                          key={build.id}
                          type="button"
                          onClick={() => {
                            soundSynth.playNav();
                            setDraft((p) => ({ ...p, buildId: build.id }));
                          }}
                          className={`rounded-sm border p-3 text-left transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-400/15'
                              : 'border-white/10 bg-[#111420] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">{build.name}</span>
                            {active && <Check className="h-3.5 w-3.5 text-amber-300" />}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-white/60">
                            {build.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Build Stat Bars */}
                <div className="rounded-sm border border-white/10 bg-[#111420] p-3.5">
                  <div className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Atributos do Estilo {selectedBuild.name}
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                    {(
                      [
                        { label: 'Força Física', val: selectedBuild.attributes.forcaFisica },
                        { label: 'Velocidade', val: selectedBuild.attributes.velocidade },
                        { label: 'Resistência', val: selectedBuild.attributes.durabilidade },
                        { label: 'Energia', val: selectedBuild.attributes.energia },
                        { label: 'Inteligência', val: selectedBuild.attributes.inteligenciaCombate },
                        { label: 'Domínio Poder', val: selectedBuild.attributes.dominioPoder },
                      ] as const
                    ).map((stat) => (
                      <div key={stat.label}>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-white/65">{stat.label}</span>
                          <span className="font-mono font-bold text-amber-200">{stat.val}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${stat.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Personality Trait Sliders */}
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-amber-200/90 uppercase">
                    Temperamento & IA de Combate
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TRAIT_CONTROLS.map((ctrl) => {
                      const val = draft.traits[ctrl.key];
                      return (
                        <label
                          key={ctrl.key}
                          className="rounded-sm border border-white/10 bg-[#111420] p-3"
                        >
                          <div className="flex justify-between text-[11px]">
                            <span className="font-semibold text-white">{ctrl.label}</span>
                            <span className="font-mono text-amber-200">
                              {Math.round(val * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.05}
                            max={1}
                            step={0.05}
                            value={val}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                traits: {
                                  ...p.traits,
                                  [ctrl.key]: Number(e.target.value),
                                },
                              }))
                            }
                            className="mt-2 w-full accent-amber-400"
                          />
                          <div className="mt-0.5 flex justify-between text-[10px] text-white/45">
                            <span>{ctrl.lowLabel}</span>
                            <span>{ctrl.highLabel}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Sticky Action Footer */}
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-amber-400/20 bg-[#0b0d15] px-4 py-2.5">
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <UserCheck className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {existingCustomHero
                  ? `Slot ocupado por ${existingCustomHero.name} (Nv. ${existingCustomHero.level})`
                  : 'Você pode criar apenas 1 personagem personalizado'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={commitSave}
                className="flex items-center gap-1.5 rounded-sm border border-amber-300 bg-amber-400 px-3.5 py-2 text-xs font-black tracking-wide text-slate-950 uppercase transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{existingCustomHero ? 'Salvar Alterações' : 'Criar Personagem'}</span>
              </button>

              <button
                type="button"
                onClick={handleLaunchVs}
                className="flex items-center gap-1.5 rounded-sm border border-sky-400/60 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-100 transition-colors hover:bg-sky-400 hover:text-slate-950 whitespace-nowrap"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>Usar no VS</span>
              </button>

              <button
                type="button"
                onClick={handleLaunchStory}
                className="flex items-center gap-1.5 rounded-sm border border-amber-400/55 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-100 transition-colors hover:bg-amber-400 hover:text-slate-950 whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Usar na História</span>
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
};
