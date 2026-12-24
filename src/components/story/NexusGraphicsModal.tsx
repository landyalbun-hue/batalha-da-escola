import React, { useRef, useState } from 'react';
import {
  Box,
  Cpu,
  FolderOpen,
  Gauge,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CampusGraphicsPreset } from '../../data/nexusWorldCatalog';
import {
  AmbientOcclusionMode,
  MaxFpsOption,
  NexusGraphicsSettings,
  PRESET_META,
  ReflectionQualityLevel,
  ShadowQualityLevel,
  TextureQualityLevel,
  WaterQualityLevel,
  detectRecommendedGraphicsSettings,
  getDefaultGraphicsSettings,
  getPresetSettings,
} from '../../engine/world/nexusGraphicsConfig';
import {
  RuntimePreviewSpawn,
  WORLD_ASSET_DIRECTORIES,
  WorldAssetCategory,
} from '../../engine/world/worldAssetLibrary';

interface NexusGraphicsModalProps {
  settings: NexusGraphicsSettings;
  currentFps: number;
  previewSpawns: RuntimePreviewSpawn[];
  onChangeSettings: (next: NexusGraphicsSettings) => void;
  onImportLocalModel: (file: File, category: WorldAssetCategory) => Promise<void>;
  onRemovePreviewSpawn: (spawnId: string) => void;
  onClearPreviewSpawns: () => void;
  onClose: () => void;
}

export const NexusGraphicsModal: React.FC<NexusGraphicsModalProps> = ({
  settings,
  currentFps,
  previewSpawns,
  onChangeSettings,
  onImportLocalModel,
  onRemovePreviewSpawn,
  onClearPreviewSpawns,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'assets'>('graphics');
  const [importCategory, setImportCategory] = useState<WorldAssetCategory>('furniture');
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [autoReport, setAutoReport] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const update = <K extends keyof NexusGraphicsSettings>(
    key: K,
    val: NexusGraphicsSettings[K],
  ) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  const handleApplyPreset = (preset: CampusGraphicsPreset) => {
    const next = getPresetSettings(preset);
    next.autoAdjust = settings.autoAdjust;
    onChangeSettings(next);
  };

  const handleAutoDetect = () => {
    const { settings: rec, report } = detectRecommendedGraphicsSettings();
    rec.autoAdjust = true;
    onChangeSettings(rec);
    setAutoReport(
      `Recomendado: ${PRESET_META[report.recommendedPreset].label} (${report.cores} núcleos · ${report.deviceMemoryGb} GB RAM · ${report.isMobile ? 'Mobile' : 'Desktop'})`,
    );
  };

  const handleResetDefaults = () => {
    const defaults = getDefaultGraphicsSettings('medio');
    onChangeSettings(defaults);
    setAutoReport('Configurações padrão restauradas (Exposição 0.85 · Bloom 0.12 · Brilho 100%).');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportFeedback(null);
    try {
      await onImportLocalModel(file, importCategory);
      setImportFeedback(`Modelo "${file.name}" carregado na cena atual para teste no Preview.`);
    } catch (err) {
      setImportFeedback(
        err instanceof Error ? err.message : 'Falha ao importar o arquivo GLB/glTF.',
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const segBtn = (active: boolean) =>
    `rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#e5b85c] text-slate-950 font-semibold'
        : 'text-slate-300 hover:bg-white/8 hover:text-white'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060c]/88 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0b0f19] shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-4 w-4 text-[#e5b85c]" />
            <h2 className="font-display text-base font-semibold text-white">
              Nexus World 2.0 · Gráficos e Assets 3D
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-xs text-slate-300">
              {currentFps} FPS
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/12 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Fechar
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 border-b border-white/8 bg-[#0e1320] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('graphics')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'graphics'
                ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/8 hover:text-white'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            Configurações Gráficas
          </button>
          <button
            type="button"
            onClick={() => setTab('assets')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'assets'
                ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/8 hover:text-white'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            Biblioteca 3D (GLB/glTF)
          </button>
        </div>

        {/* Content Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'graphics' ? (
            <div className="space-y-5">
              {/* Presets + Hardware Auto-Detect */}
              <div className="rounded-xl border border-white/10 bg-[#101625] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">Predefinições Gráficas</div>
                    <p className="text-[11px] text-slate-400">
                      {PRESET_META[settings.preset].summary}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoDetect}
                      className="flex items-center gap-1.5 rounded-lg border border-[#e5b85c]/50 bg-[#e5b85c]/15 px-3 py-1.5 text-[11px] font-semibold text-[#f5d38c] hover:bg-[#e5b85c]/25 whitespace-nowrap"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      Detectar Automaticamente
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/12 hover:text-white whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar Padrão
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-black/30 p-1.5">
                  {(['baixo', 'medio', 'alto', 'ultra'] as CampusGraphicsPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className={segBtn(settings.preset === p)}
                    >
                      {PRESET_META[p].label}
                    </button>
                  ))}
                </div>
                {autoReport && (
                  <p className="mt-2.5 text-[11px] text-emerald-300">{autoReport}</p>
                )}
              </div>

              {/* Lighting, Exposure & Bloom Calibration */}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                {/* Brightness */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Brilho</span>
                    <span className="font-mono-num text-[#e5b85c]">
                      {Math.round(settings.brightness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={130}
                    step={2}
                    value={Math.round(settings.brightness * 100)}
                    onChange={(e) => update('brightness', Number(e.target.value) / 100)}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>

                {/* Exposure */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Exposição</span>
                    <span className="font-mono-num text-[#e5b85c]">
                      {settings.exposure.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={125}
                    step={5}
                    value={Math.round(settings.exposure * 100)}
                    onChange={(e) => update('exposure', Number(e.target.value) / 100)}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>

                {/* Bloom Intensity */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Intensidade do Bloom</span>
                    <span className="font-mono-num text-[#e5b85c]">
                      {settings.bloom ? settings.bloomIntensity.toFixed(2) : 'OFF'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={2}
                    disabled={!settings.bloom}
                    value={Math.round(settings.bloomIntensity * 100)}
                    onChange={(e) => update('bloomIntensity', Number(e.target.value) / 100)}
                    className="w-full accent-[#e5b85c] disabled:opacity-40"
                  />
                </div>
              </div>

              {/* Individual Configurable Controls Grid */}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {/* 1. Render Resolution */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Resolução de Renderização</span>
                    <span className="font-mono-num text-[#e5b85c]">
                      {Math.round(settings.renderScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={Math.round(settings.renderScale * 100)}
                    onChange={(e) => update('renderScale', Number(e.target.value) / 100)}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>

                {/* 2. FPS Cap */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Limite de FPS</div>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/30 p-1">
                    {([30, 60, 90, 120] as MaxFpsOption[]).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => update('maxFps', fps)}
                        className={`font-mono-num ${segBtn(settings.maxFps === fps)}`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Texture Quality */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Qualidade das Texturas</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
                    {(['baixa', 'media', 'alta'] as TextureQualityLevel[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => update('textureQuality', q)}
                        className={segBtn(settings.textureQuality === q)}
                      >
                        {q === 'baixa' ? 'Baixa' : q === 'media' ? 'Média' : 'Alta'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Shadow Quality */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Qualidade das Sombras</div>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/30 p-1">
                    {(['desligada', 'baixa', 'media', 'alta'] as ShadowQualityLevel[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => update('shadowQuality', q)}
                        className={segBtn(settings.shadowQuality === q)}
                      >
                        {q === 'desligada'
                          ? 'Off'
                          : q === 'baixa'
                          ? 'Baixa'
                          : q === 'media'
                          ? 'Média'
                          : 'Alta'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Ambient Occlusion */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Ambient Occlusion</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
                    {(['desligado', 'pre_calculado', 'dinamico'] as AmbientOcclusionMode[]).map((ao) => (
                      <button
                        key={ao}
                        type="button"
                        onClick={() => update('ambientOcclusion', ao)}
                        className={segBtn(settings.ambientOcclusion === ao)}
                      >
                        {ao === 'desligado'
                          ? 'Off'
                          : ao === 'pre_calculado'
                          ? 'Pré-calc.'
                          : 'Dinâmico'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. Reflections */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Reflexos Ambientais</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
                    {(['desligado', 'basico', 'alto'] as ReflectionQualityLevel[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => update('reflections', r)}
                        className={segBtn(settings.reflections === r)}
                      >
                        {r === 'desligado' ? 'Off' : r === 'basico' ? 'Básico' : 'Alto'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 7. Water Quality */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 text-xs font-medium text-slate-200">Qualidade da Água</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
                    {(['baixa', 'media', 'alta'] as WaterQualityLevel[]).map((wq) => (
                      <button
                        key={wq}
                        type="button"
                        onClick={() => update('waterQuality', wq)}
                        className={segBtn(settings.waterQuality === wq)}
                      >
                        {wq === 'baixa' ? 'Baixa' : wq === 'media' ? 'Média' : 'Alta'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 8. View Distance */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Distância de Renderização</span>
                    <span className="font-mono-num text-[#e5b85c]">{settings.viewDistance}m</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={260}
                    step={10}
                    value={settings.viewDistance}
                    onChange={(e) => update('viewDistance', Number(e.target.value))}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>

                {/* 9. Vegetation Density */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Densidade da Vegetação</span>
                    <span className="font-mono-num text-[#e5b85c]">
                      {Math.round(settings.vegetationDensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={100}
                    step={5}
                    value={Math.round(settings.vegetationDensity * 100)}
                    onChange={(e) => update('vegetationDensity', Number(e.target.value) / 100)}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>

                {/* 10. Max Visible NPCs */}
                <div className="rounded-xl border border-white/10 bg-[#101625] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Quantidade de NPCs Visíveis</span>
                    <span className="font-mono-num text-[#e5b85c]">{settings.maxVisibleNpcs}</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={20}
                    step={1}
                    value={settings.maxVisibleNpcs}
                    onChange={(e) => update('maxVisibleNpcs', Number(e.target.value))}
                    className="w-full accent-[#e5b85c]"
                  />
                </div>
              </div>

              {/* Toggles Row: Cel Shading, Bloom, Fog, Antialiasing, Auto Adjust */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                {(
                  [
                    ['celShading', 'Cel Shading', settings.celShading],
                    ['bloom', 'Bloom Poderes', settings.bloom],
                    ['fogEnabled', 'Neblina Local', settings.fogEnabled],
                    ['antialias', 'Antialiasing', settings.antialias],
                    ['autoAdjust', 'Ajuste Auto', settings.autoAdjust],
                  ] as const
                ).map(([key, label, active]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => update(key, !active)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#e5b85c]/65 bg-[#e5b85c]/15 text-[#f5d38c]'
                        : 'border-white/10 bg-[#101625] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span className="ml-2 font-mono-num text-[10px]">
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Local GLB/glTF Importer */}
              <div className="rounded-xl border border-white/10 bg-[#101625] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Upload className="h-4 w-4 text-[#e5b85c]" />
                      Importador Local de Modelos 3D (Preview)
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Selecione um arquivo <code className="text-slate-200">.glb</code> ou{' '}
                      <code className="text-slate-200">.gltf</code> do seu dispositivo para testar
                      imediatamente na cena atual com escala normalizada e inspeção de malhas/ossos.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <select
                    value={importCategory}
                    onChange={(e) => setImportCategory(e.target.value as WorldAssetCategory)}
                    className="rounded-lg border border-white/14 bg-[#0b0f19] px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#e5b85c]"
                  >
                    {WORLD_ASSET_DIRECTORIES.filter(
                      (d) => d.category !== 'textures' && d.category !== 'animations',
                    ).map((d) => (
                      <option key={d.category} value={d.category}>
                        Categoria: {d.label}
                      </option>
                    ))}
                  </select>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".glb,.gltf"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg bg-[#e5b85c] px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-[#f0c770] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {importing ? 'Importando...' : 'Importar .GLB / .glTF'}
                  </button>

                  {previewSpawns.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearPreviewSpawns}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Limpar testes ({previewSpawns.length})
                    </button>
                  )}
                </div>

                {importFeedback && (
                  <p className="mt-3 text-xs text-emerald-300">{importFeedback}</p>
                )}

                {/* Active Runtime Preview Spawns */}
                {previewSpawns.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                    <div className="text-[11px] font-semibold text-slate-300">
                      Modelos em teste na cena atual
                    </div>
                    {previewSpawns.map((sp) => (
                      <div
                        key={sp.spawnId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0f19] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">{sp.entry.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {sp.entry.category} · {sp.entry.inspected?.meshCount || 0} malhas ·{' '}
                            {sp.entry.inspected?.boneNames.length || 0} ossos ·{' '}
                            {sp.entry.inspected?.animationNames.length || 0} animações
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemovePreviewSpawn(sp.spawnId)}
                          className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
                          title="Remover modelo da cena"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Offline APK Folder Architecture Overview */}
              <div className="rounded-xl border border-white/10 bg-[#101625] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
                  <FolderOpen className="h-4 w-4 text-[#e5b85c]" />
                  Estrutura Offline para APK Android (<code className="text-[#e5b85c]">public/assets/world/</code>)
                </div>
                <p className="mb-3 text-[11px] text-slate-400">
                  As pastas oficiais da biblioteca estão criadas e prontas para receber modelos externos
                  definitivos (com registro de licença em <code>licenses/</code>) sem depender de internet no APK.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {WORLD_ASSET_DIRECTORIES.map((dir) => (
                    <div
                      key={dir.category}
                      className="flex items-center justify-between rounded-lg border border-white/8 bg-[#0b0f19] px-3 py-2 text-[11px]"
                    >
                      <span className="font-medium text-slate-200">{dir.label}</span>
                      <code className="text-[10px] text-slate-400">{dir.folderPath}</code>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-[#e5b85c]" />
                  <span>Suporte ativo a GLTFLoader, KTX2Loader, LOD, cache por região e instanciamento.</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
