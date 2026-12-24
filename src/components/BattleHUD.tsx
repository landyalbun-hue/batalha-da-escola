import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Eye,
  EyeOff,
  FastForward,
  Flame,
  Home,
  MapPin,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Shuffle,
  Sliders,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FreeCamViewPreset } from '../engine/combatEngine';
import {
  ArenaId,
  BattleHudSnapshot,
  CameraMode,
  GraphicsQualityPreset,
  GraphicsSettings,
  LevelUpReport,
  ResolutionPreset,
  StudentRecord,
} from '../types/game';
import { getRarityMeta } from '../data/powersCatalog';
import { ARENA_LIST } from '../engine/arenaBuilder';
import { getEquipmentById } from '../engine/maikeSystem';
import { CLARK_GLASSES_LABELS, formatMassKg } from '../engine/clarkSystem';
import { getVxClarkVictoryQuote } from '../engine/vxSystem';
import { getUltimateDefinition, getUltimateUnlockLevel } from '../engine/ultimates/ultimateRegistry';
import { getUltimate2Definition } from '../engine/ultimates/ultimate2Registry';
import { PWAInstallButton } from './PWAInstallButton';

interface BattleHUDProps {
  hud: BattleHudSnapshot | null;
  p1Student: StudentRecord;
  p2Student: StudentRecord;
  paused: boolean;
  timeScale: number;
  cameraMode: CameraMode;
  selectedArenaId: ArenaId;
  graphics: GraphicsSettings;
  activeTournamentMatchLabel: string | null;
  levelReports: LevelUpReport[];
  isLandscapeForced: boolean;
  gameDay: number;
  onTogglePause: () => void;
  onChangeTimeScale: (scale: number) => void;
  onChangeCamera: (mode: CameraMode) => void;
  onChangeArena: (arenaId: ArenaId) => void;
  onToggleLandscape: () => void;
  onUpdateGraphics: (patch: Partial<GraphicsSettings>) => void;
  onRematch: () => void;
  onRandomMatch: () => void;
  onOpenModal: (
    tab:
      | 'main_menu'
      | 'vs_select'
      | 'roster'
      | 'tournament'
      | 'island_campus',
  ) => void;
  onCommandMistushiPact: (side: 1 | 2, pact: 'demon' | 'angel') => void;
  onToggleMistushiManual: (side: 1 | 2, manual: boolean) => void;
  onCommandMaikePossession: (side: 1 | 2) => void;
  onCommandMaikeIntangibility: (side: 1 | 2) => void;
  onCommandPedroUltimate: (side: 1 | 2, type: 'incandescent_spike' | 'earthquake_iron_sphere') => void;
  onTriggerUltimate?: (side: 1 | 2) => void;
  onTriggerUltimate2?: (side: 1 | 2) => void;
  onSkipPossessionCutscene: () => void;
  onAdvanceGameDay: () => void;
  onFreeCamView?: (preset: FreeCamViewPreset) => void;
  onFreeCamAutoOrbit?: (enabled: boolean) => void;
  onFreeCamFov?: (fov: number) => void;
  onFreeCamSpeed?: (speed: number) => void;
  onFreeCamInput?: (patch: Partial<{ forward: number; right: number; up: number }>) => void;
}

const CAMERA_LABELS: { mode: CameraMode; label: string }[] = [
  { mode: 'horizontal', label: 'Horizontal' },
  { mode: 'third_person', label: '3ª Pessoa' },
  { mode: 'cinematic', label: 'Cinemática' },
  { mode: 'follow_p1', label: 'Lutador 1' },
  { mode: 'follow_p2', label: 'Lutador 2' },
  { mode: 'orbit', label: 'Livre' },
];

const RES_OPTIONS: { value: ResolutionPreset; label: string }[] = [
  { value: '320x180', label: '320×180' },
  { value: '480x270', label: '480×270 (PS1)' },
  { value: '640x360', label: '640×360' },
  { value: '960x540', label: '960×540' },
  { value: 'native', label: 'Nativa' },
];

const QUALITY_OPTIONS: { value: GraphicsQualityPreset; label: string }[] = [
  { value: 'low', label: 'Baixo' },
  { value: 'medium', label: 'Médio' },
  { value: 'high', label: 'Alto' },
  { value: 'ultra', label: 'Ultra' },
  { value: 'cinematic', label: 'Cinematográfica' },
];

export const BattleHUD: React.FC<BattleHUDProps> = React.memo(({
  hud,
  p1Student,
  p2Student,
  paused,
  timeScale,
  cameraMode,
  selectedArenaId,
  graphics,
  activeTournamentMatchLabel,
  levelReports,
  isLandscapeForced,
  gameDay,
  onTogglePause,
  onChangeTimeScale,
  onChangeCamera,
  onChangeArena,
  onToggleLandscape,
  onUpdateGraphics,
  onRematch,
  onRandomMatch,
  onOpenModal,
  onCommandMistushiPact,
  onToggleMistushiManual,
  onCommandMaikePossession,
  onCommandMaikeIntangibility,
  onCommandPedroUltimate,
  onTriggerUltimate,
  onTriggerUltimate2,
  onSkipPossessionCutscene,
  onAdvanceGameDay,
  onFreeCamView,
  onFreeCamAutoOrbit,
  onFreeCamFov,
  onFreeCamSpeed,
  onFreeCamInput,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showGraphicsPopover, setShowGraphicsPopover] = useState(false);
  const [showCombatFeed, setShowCombatFeed] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [freeCamAutoOrbit, setFreeCamAutoOrbit] = useState(false);
  const [freeCamFov, setFreeCamFov] = useState(54);
  const [freeCamSpeed, setFreeCamSpeed] = useState<1 | 2 | 3>(1);
  const [cleanMapView, setCleanMapView] = useState(false);
  const [showFlyPad, setShowFlyPad] = useState(false);

  const isFreeCam = cameraMode === 'orbit';

  useEffect(() => {
    if (!isFreeCam) {
      setCleanMapView(false);
      setShowFlyPad(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyH') {
        setCleanMapView((v) => !v);
      } else if (e.code === 'KeyT') {
        setFreeCamAutoOrbit((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFreeCam]);

  const isLocalFile = typeof window !== 'undefined' && window.location.protocol === 'file:';

  const handleDownloadOfflineHtml = async () => {
    if (downloadingHtml) return;
    setDownloadingHtml(true);
    try {
      const resp = await fetch('/academia-nexus-offline.txt');
      if (!resp.ok) throw new Error('Arquivo indisponível');
      const htmlText = await resp.text();
      const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Academia_Nexus_Simulador.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setDownloadingHtml(false);
    }
  };

  const p1 = hud?.p1;
  const p2 = hud?.p2;

  const p1HalfHp = Math.max(1, (p1?.maxHp ?? 2) * 0.5);
  const p2HalfHp = Math.max(1, (p2?.maxHp ?? 2) * 0.5);
  const p1Bar1Pct = p1 ? Math.max(0, Math.min(100, (p1.hp / p1HalfHp) * 100)) : 100;
  const p1Bar2Pct = p1 ? Math.max(0, Math.min(100, ((p1.hp - p1HalfHp) / p1HalfHp) * 100)) : 100;
  const p1BarsLeft = !p1 ? 2 : p1.hp > p1HalfHp ? 2 : p1.hp > 0 ? 1 : 0;

  const p2Bar1Pct = p2 ? Math.max(0, Math.min(100, (p2.hp / p2HalfHp) * 100)) : 100;
  const p2Bar2Pct = p2 ? Math.max(0, Math.min(100, ((p2.hp - p2HalfHp) / p2HalfHp) * 100)) : 100;
  const p2BarsLeft = !p2 ? 2 : p2.hp > p2HalfHp ? 2 : p2.hp > 0 ? 1 : 0;

  const p1EnPct = p1 ? Math.max(0, Math.min(100, (p1.energy / p1.maxEnergy) * 100)) : 100;
  const p2EnPct = p2 ? Math.max(0, Math.min(100, (p2.energy / p2.maxEnergy) * 100)) : 100;
  const isInfiniteTime = Boolean(graphics.infiniteBattleTime);

  const currentArenaMeta = ARENA_LIST.find((a) => a.id === selectedArenaId) || ARENA_LIST[0];

  const renderMistushiPactBar = (side: 1 | 2, snap: typeof p1) => {
    if (!snap || !snap.mistushiMaxCharges) return null;
    const charges = snap.mistushiCharges ?? 0;
    const maxCharges = snap.mistushiMaxCharges;
    const pact = snap.mistushiPact ?? 'human';
    const isManual = Boolean(snap.mistushiManualPact);
    const canAct = hud?.phase === 'fighting' || hud?.phase === 'intro';
    const alignRight = side === 2;
    const pactLabel =
      pact === 'demon' ? 'Pacto Demoníaco' : pact === 'angel' ? 'Pacto Angelical' : 'Forma Humana';
    const pactColor =
      pact === 'demon' ? 'text-rose-400' : pact === 'angel' ? 'text-amber-300' : 'text-purple-300';

    return (
      <div
        className={`mt-1 flex flex-wrap items-center gap-1.5 border border-slate-700/80 bg-[#0d121a]/90 px-2 py-1 text-[10px] ${
          alignRight ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className={`font-display font-bold tracking-wide ${pactColor}`}>{pactLabel}</span>
        <div className="flex items-center gap-0.5" title={`Cargas espirituais do Dia ${gameDay}`}>
          {Array.from({ length: maxCharges }).map((_, i) => {
            const filled = i < charges;
            return (
              <span
                key={i}
                className={`inline-block h-2.5 w-3 border ${
                  filled
                    ? pact === 'angel'
                      ? 'border-amber-300 bg-amber-400'
                      : 'border-rose-400 bg-rose-500'
                    : 'border-slate-700 bg-slate-900'
                }`}
              />
            );
          })}
          <span className="ml-1 font-mono-num text-slate-300">
            {charges}/{maxCharges} · Dia {gameDay}
          </span>
        </div>

        <button
          onClick={() => onToggleMistushiManual(side, !isManual)}
          title="Alternar controle de transformação entre IA automática e comando manual"
          className={`border px-1.5 py-0.5 font-semibold transition-colors ${
            isManual
              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-[#151e2b] text-slate-300 hover:border-slate-500'
          }`}
        >
          {isManual ? 'Manual' : 'IA'}
        </button>

        <button
          disabled={!canAct || charges <= 0 || pact === 'demon'}
          onClick={() => onCommandMistushiPact(side, 'demon')}
          className="border border-rose-500/70 bg-rose-950/60 px-1.5 py-0.5 font-bold text-rose-200 transition-colors hover:bg-rose-800/70 disabled:cursor-not-allowed disabled:opacity-35"
        >
          Demônio
        </button>
        <button
          disabled={!canAct || charges <= 0 || pact === 'angel'}
          onClick={() => onCommandMistushiPact(side, 'angel')}
          className="border border-amber-400/70 bg-amber-950/60 px-1.5 py-0.5 font-bold text-amber-200 transition-colors hover:bg-amber-800/70 disabled:cursor-not-allowed disabled:opacity-35"
        >
          Anjo
        </button>

        {charges === 0 && (
          <button
            onClick={onAdvanceGameDay}
            title="Avançar para um novo dia e restaurar as 4 transformações diárias de Mistushi"
            className="border border-emerald-400/80 bg-emerald-600/25 px-1.5 py-0.5 font-bold text-emerald-200 transition-colors hover:bg-emerald-500/35"
          >
            Novo Dia
          </button>
        )}
      </div>
    );
  };

  const renderMaikeStatusBar = (side: 1 | 2, snap: typeof p1) => {
    if (!snap || !snap.maikeForm) return null;
    const alignRight = side === 2;
    const canAct = hud?.phase === 'fighting' || hud?.phase === 'intro';
    const isTitan = snap.maikeForm === 'titan';
    const isTransforming = Boolean(snap.maikeTransforming);
    const hasPower = snap.level >= 10;
    const canPossess = snap.level >= 100 && !isTitan && !isTransforming;
    const equippedName = getEquipmentById(snap.maikeEquippedItem)?.name ?? null;

    return (
      <div
        className={`mt-1 flex flex-wrap items-center gap-1.5 border border-purple-700/75 bg-[#100b1d]/92 px-2 py-1 text-[10px] ${
          alignRight ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className={`font-display font-bold tracking-wide ${isTitan ? 'text-fuchsia-300' : 'text-emerald-300'}`}>
          {isTransforming
            ? `Transformando ${Math.round((snap.maikeTransformProgress || 0) * 100)}%`
            : isTitan
            ? 'Titã Nhar\'Zul (5,00 m)'
            : hasPower
            ? 'Maike (1,75 m)'
            : 'Sem Poder (Nv.1–9)'}
        </span>

        {hasPower && (
          <span
            className={`border px-1.5 py-0.5 font-bold ${
              snap.maikeIntangible
                ? 'border-fuchsia-400 bg-fuchsia-950/70 text-fuchsia-200'
                : 'border-slate-700 bg-slate-900/70 text-slate-300'
            }`}
          >
            {snap.maikeIntangible ? 'Intangível' : 'Tangível'}
          </span>
        )}

        {equippedName && !isTitan && (
          <span className="border border-emerald-700/70 bg-emerald-950/50 px-1.5 py-0.5 text-emerald-200">
            {equippedName}
          </span>
        )}

        {snap.maikePrisonMaxHp && snap.maikePrisonMaxHp > 0 && (
          <span className="border border-purple-500/70 bg-purple-950/60 px-1.5 py-0.5 font-mono-num text-purple-200">
            Prisão {Math.round(snap.maikePrisonHp || 0)}/{Math.round(snap.maikePrisonMaxHp)} HP
          </span>
        )}

        {hasPower && (
          <button
            disabled={!canAct || isTransforming}
            onClick={() => onCommandMaikeIntangibility(side)}
            className="border border-purple-500/80 bg-purple-950/65 px-1.5 py-0.5 font-bold text-purple-200 transition-colors hover:bg-purple-800/70 disabled:cursor-not-allowed disabled:opacity-35"
          >
            {snap.maikeIntangible ? 'Materializar' : 'Intangível'}
          </button>
        )}

        {canPossess && (
          <button
            disabled={!canAct}
            onClick={() => onCommandMaikePossession(side)}
            className="border border-fuchsia-400 bg-gradient-to-r from-purple-700 to-fuchsia-600 px-1.5 py-0.5 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            Libertar Nhar&apos;Zul (5m)
          </button>
        )}
      </div>
    );
  };

  const renderClarkStatusBar = (side: 1 | 2, snap: typeof p1) => {
    if (!snap || !snap.clarkGlassesState) return null;
    const alignRight = side === 2;
    const isSerious = snap.clarkMood === 'serious';
    const gState = snap.clarkGlassesState;
    const glassesColor =
      gState === 'destroyed'
        ? 'border-red-500 bg-red-950/80 text-red-200'
        : gState === 'dropped'
        ? 'border-orange-500 bg-orange-950/75 text-orange-200'
        : gState === 'cracked'
        ? 'border-amber-500 bg-amber-950/70 text-amber-200'
        : gState === 'misaligned'
        ? 'border-yellow-500/80 bg-yellow-950/60 text-yellow-200'
        : 'border-slate-600 bg-slate-900/80 text-slate-200';

    return (
      <div
        className={`mt-1 flex flex-wrap items-center gap-1.5 border border-[#C51B2D]/75 bg-[#1a0d12]/92 px-2 py-1 text-[10px] ${
          alignRight ? 'justify-end' : 'justify-start'
        }`}
      >
        <span
          className={`border px-1.5 py-0.5 font-display font-bold tracking-wide ${
            isSerious
              ? 'border-red-400 bg-red-950/85 text-red-200'
              : 'border-amber-400/80 bg-amber-950/60 text-amber-200'
          }`}
        >
          {isSerious ? 'Modo Sério' : 'Descontraído'}
        </span>

        <span className={`border px-1.5 py-0.5 font-bold ${glassesColor}`}>
          Óculos: {CLARK_GLASSES_LABELS[gState]}
        </span>

        {snap.clarkLiftingCapacityKg && (
          <span className="border border-red-800/70 bg-[#241016] px-1.5 py-0.5 font-mono-num text-amber-200">
            Carga: {formatMassKg(snap.clarkLiftingCapacityKg)}
          </span>
        )}

        {snap.clarkHeldObjectName && (
          <span className="border border-amber-400 bg-amber-900/75 px-1.5 py-0.5 font-bold text-white">
            Segurando: {snap.clarkHeldObjectName} ({formatMassKg(snap.clarkHeldObjectKg || 0)})
          </span>
        )}
      </div>
    );
  };

  const renderPedroStatusBar = (side: 1 | 2, snap: typeof p1) => {
    if (!snap || snap.studentId !== 'pedro_azevedo' || snap.powerName !== 'Magnetismo') return null;
    const alignRight = side === 2;
    const hpRatio = snap.maxHp > 0 ? snap.hp / snap.maxHp : 1;
    const canAct = snap.hp > 0 && hud?.phase === 'fighting' && !hud?.possessionCutscene;
    const canIncandescent = canAct && snap.level >= 60 && hpRatio <= 0.3 && snap.energy >= 35;
    const canEarthquake = canAct && snap.level >= 80 && snap.energy >= 45;

    if (snap.level < 60) return null;

    return (
      <div
        className={`mt-1 flex flex-wrap items-center gap-1.5 border border-cyan-500/70 bg-[#071525]/92 px-2 py-1 text-[10px] ${
          alignRight ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className="border border-cyan-400/70 bg-cyan-950/70 px-1.5 py-0.5 font-display font-bold tracking-wide text-cyan-200">
          Magnetismo · Cutscenes
        </span>

        <button
          type="button"
          disabled={!canIncandescent}
          onClick={() => onCommandPedroUltimate(side, 'incandescent_spike')}
          title="Desbloqueia Nv.60+ com HP ≤ 30% (causa 70% da vida máxima)"
          className="border border-orange-400 bg-gradient-to-r from-red-700 via-orange-600 to-amber-500 px-2 py-0.5 font-bold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-35"
        >
          Ponta Incandescente {hpRatio <= 0.3 ? '· PRONTA!' : '(HP ≤ 30%)'}
        </button>

        {snap.level >= 80 && (
          <button
            type="button"
            disabled={!canEarthquake}
            onClick={() => onCommandPedroUltimate(side, 'earthquake_iron_sphere')}
            title="Cutscene Nv.80+: Terremoto Eletromagnético & Esfera Gigante de Ferro"
            className="border border-cyan-300 bg-gradient-to-r from-sky-700 via-cyan-600 to-sky-500 px-2 py-0.5 font-bold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-35"
          >
            Terremoto &amp; Esfera (Nv.80)
          </button>
        )}
      </div>
    );
  };

  const activeCutscene = hud?.possessionCutscene ?? null;
  const activeUltimate = hud?.ultimateCutscene?.active ? hud.ultimateCutscene : null;
  const anyCutsceneActive = Boolean(activeCutscene || activeUltimate);
  const csTheme = activeCutscene?.theme ?? 'purple';
  const csBorder =
    csTheme === 'crimson'
      ? 'border-red-600/90'
      : csTheme === 'fire'
        ? 'border-orange-500/80'
        : csTheme === 'cyan'
          ? 'border-cyan-400/80'
          : 'border-purple-700/70';
  const csBadge =
    csTheme === 'crimson'
      ? 'border-red-500/90 bg-red-950/90 text-red-200'
      : csTheme === 'fire'
        ? 'border-orange-400/90 bg-red-950/80 text-amber-300'
        : csTheme === 'cyan'
          ? 'border-cyan-400/90 bg-cyan-950/80 text-cyan-200'
          : 'border-fuchsia-500/80 bg-fuchsia-950/70 text-fuchsia-300';
  const csTitleColor =
    csTheme === 'crimson'
      ? 'text-red-200'
      : csTheme === 'fire'
        ? 'text-amber-200'
        : csTheme === 'cyan'
          ? 'text-cyan-200'
          : 'text-purple-200';
  const csBarBg =
    csTheme === 'crimson'
      ? 'bg-red-950'
      : csTheme === 'fire'
        ? 'bg-red-950'
        : csTheme === 'cyan'
          ? 'bg-cyan-950'
          : 'bg-purple-950';
  const csBarFill =
    csTheme === 'crimson'
      ? 'from-purple-700 via-red-600 to-rose-300'
      : csTheme === 'fire'
        ? 'from-red-600 via-orange-400 to-yellow-200'
        : csTheme === 'cyan'
          ? 'from-sky-500 via-cyan-300 to-white'
          : 'from-purple-500 via-fuchsia-400 to-purple-300';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between select-none">
      {/* Optional CRT Scanlines */}
      {graphics.scanlines && <div className="crt-scanlines pointer-events-none fixed inset-0 z-0 opacity-60" />}

      {/* NARUTO STORM 3 3D SUPERATTACK CINEMA LETTERBOX & EXCLUSIVE DIALOGUE */}
      {activeUltimate && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
          {/* Temporary black-and-white high-contrast impact frame (Scene 4 Mega Soco) */}
          {(activeUltimate.bwImpactAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-0"
              style={{
                opacity: activeUltimate.bwImpactAlpha,
                backdropFilter: 'grayscale(1) contrast(1.88) brightness(1.08)',
                WebkitBackdropFilter: 'grayscale(1) contrast(1.88) brightness(1.08)',
              }}
            />
          )}

          {/* High-contrast monochrome manga radial impact lines focusing on punch contact */}
          {(activeUltimate.impactLinesAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-[5]"
              style={{
                opacity: activeUltimate.impactLinesAlpha,
                background:
                  'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.92) 0deg 1.1deg, transparent 1.1deg 3.2deg, rgba(0,0,0,0.88) 3.2deg 4.6deg, transparent 4.6deg 7.2deg)',
                maskImage: 'radial-gradient(circle at 50% 50%, transparent 24%, black 72%)',
                WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 24%, black 72%)',
              }}
            />
          )}

          {/* Dynamic anime speed-line vignette during high-speed rushes */}
          {activeUltimate.speedLinesAlpha > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-0"
              style={{
                opacity: activeUltimate.speedLinesAlpha,
                background: `repeating-conic-gradient(from 0deg at 50% 50%, ${activeUltimate.accentColor}28 0deg 2deg, transparent 2deg 9deg)`,
                maskImage: 'radial-gradient(circle at 50% 50%, transparent 42%, black 85%)',
                WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 42%, black 85%)',
              }}
            />
          )}

          {/* Dramatic focusing edge vignette (intensifies during fist concentration & impact) */}
          {(activeUltimate.vignetteAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-[6]"
              style={{
                opacity: activeUltimate.vignetteAlpha,
                background:
                  'radial-gradient(circle at 50% 50%, transparent 26%, rgba(0, 0, 0, 0.55) 62%, rgba(0, 0, 0, 0.96) 100%)',
              }}
            />
          )}

          {/* Impact white/accent detonation flash */}
          {activeUltimate.flashAlpha > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-10"
              style={{
                opacity: Math.min(0.82, activeUltimate.flashAlpha),
                background: `radial-gradient(circle at 50% 50%, #ffffff 0%, ${activeUltimate.accentColor} 55%, transparent 100%)`,
              }}
            />
          )}

          {/* Smooth dark cinematic arena transition curtain */}
          {(activeUltimate.fadeBlackAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[15] bg-black"
              style={{ opacity: Math.min(1, activeUltimate.fadeBlackAlpha ?? 0) }}
            />
          )}

          {/* LUKE U2 — Scene 1: Cartoon ink-line & colorful paint-drip circular reality warp */}
          {(activeUltimate.cartoonPaintWarpAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-[14] overflow-hidden"
              style={{
                opacity: Math.min(1, activeUltimate.cartoonPaintWarpAlpha ?? 0),
                background:
                  'repeating-conic-gradient(from 0deg at 50% 50%, #38bdf8 0deg 20deg, #facc15 20deg 40deg, #f43f5e 40deg 60deg, #4ade80 60deg 80deg, #a855f7 80deg 100deg, #09090b 100deg 104deg)',
                transform: `scale(${1 + (activeUltimate.cartoonPaintWarpProgress ?? 0) * 0.45}) rotate(${(activeUltimate.cartoonPaintWarpProgress ?? 0) * 180}deg)`,
              }}
            />
          )}

          {/* LUKE U2 — Scene 2: Elastic colorful cartoon title card "LUKE — O PROTAGONISTA ABSOLUTO" */}
          {(activeUltimate.cartoonTitleAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-x-0 top-16 z-[16] flex justify-center px-4 sm:top-20"
              style={{
                opacity: Math.min(1, activeUltimate.cartoonTitleAlpha ?? 0),
                transform: `scale(${0.65 + (activeUltimate.cartoonTitleProgress ?? 1) * 0.35}) rotate(-2deg)`,
              }}
            >
              <div
                className="relative border-[4px] border-zinc-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 px-5 py-2.5 text-center sm:px-8 sm:py-3.5"
                style={{
                  boxShadow: '6px 6px 0px #09090b',
                }}
              >
                <div
                  className="font-display text-[11px] font-black tracking-[0.26em] text-sky-900 uppercase sm:text-xs"
                  style={{ textShadow: '1px 1px 0px #ffffff' }}
                >
                  EPISÓDIO ESPECIAL
                </div>
                <div
                  className="font-display text-lg font-black tracking-wide text-white uppercase sm:text-3xl"
                  style={{
                    WebkitTextStroke: '2px #09090b',
                    textShadow: '3px 3px 0px #09090b',
                  }}
                >
                  LUKE — O PROTAGONISTA ABSOLUTO
                </div>
              </div>
            </div>
          )}

          {/* LUKE U2 — Scene 4: Yellow-and-red comic radial action lines during giant kick impact */}
          {(activeUltimate.cartoonRadialBgAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(0.88, activeUltimate.cartoonRadialBgAlpha ?? 0),
                background:
                  'repeating-conic-gradient(from 4deg at 50% 50%, #facc15 0deg 9deg, #ef4444 9deg 18deg, #fde047 18deg 24deg, #dc2626 24deg 30deg)',
                maskImage: 'radial-gradient(circle at 50% 50%, transparent 26%, rgba(0,0,0,0.92) 66%)',
                WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 26%, rgba(0,0,0,0.92) 66%)',
              }}
            />
          )}

          {/* LUKE U2 — Scene 4: Giant comic "POW!" starburst overlay */}
          {(activeUltimate.cartoonPowAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-[17] flex items-center justify-center"
              style={{
                opacity: Math.min(1, activeUltimate.cartoonPowAlpha ?? 0),
              }}
            >
              <div
                className="relative flex items-center justify-center"
                style={{
                  transform: `scale(${activeUltimate.cartoonPowScale ?? 1}) rotate(-8deg)`,
                }}
              >
                <svg
                  viewBox="0 0 260 190"
                  className="h-44 w-64 drop-shadow-[6px_6px_0px_#09090b] sm:h-60 sm:w-80"
                >
                  <polygon
                    points="130,6 154,48 206,18 196,68 252,72 212,108 248,152 190,148 184,186 136,154 92,186 84,144 26,158 58,112 10,80 68,68 48,20 104,48"
                    fill="#fde047"
                    stroke="#09090b"
                    strokeWidth="9"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points="130,26 148,58 188,36 180,74 224,78 194,106 220,138 176,136 170,164 134,140 100,164 94,132 50,142 74,108 38,84 82,76 68,38 110,58"
                    fill="#f97316"
                    stroke="#09090b"
                    strokeWidth="5"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  className="absolute font-display text-5xl font-black tracking-tight text-white italic sm:text-7xl"
                  style={{
                    WebkitTextStroke: '3px #09090b',
                    textShadow: '4px 4px 0px #09090b',
                  }}
                >
                  POW!
                </span>
              </div>
            </div>
          )}

          {/* LUKE U2 — Scene 5: Crisp "TLIM!" cartoon sky twinkle callout */}
          {(activeUltimate.cartoonTlimAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed z-[16] -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${activeUltimate.cartoonTlimX ?? 50}%`,
                top: `${Math.max(18, (activeUltimate.cartoonTlimY ?? 28) - 8)}%`,
                opacity: Math.min(1, activeUltimate.cartoonTlimAlpha ?? 0),
                transform: `translate(-50%, -50%) scale(${0.75 + (activeUltimate.cartoonTlimAlpha ?? 0) * 0.4})`,
              }}
            >
              <span
                className="font-display text-2xl font-black tracking-wider text-yellow-200 italic sm:text-4xl"
                style={{
                  WebkitTextStroke: '2px #09090b',
                  textShadow: '3px 3px 0px #09090b',
                }}
              >
                ★ TLIM! ★
              </span>
            </div>
          )}

          {/* LUKE U2 — Scene 6: Classic black circular IRIS-OUT closing around Luke */}
          {(activeUltimate.cartoonIrisProgress ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[15]"
              style={{
                background: (() => {
                  const p = Math.min(1, Math.max(0, activeUltimate.cartoonIrisProgress ?? 0));
                  const holePct = Math.max(0, (1 - p) * 78);
                  return `radial-gradient(circle at 50% 48%, transparent ${holePct}%, #09090b ${holePct + 1.4}%)`;
                })(),
              }}
            />
          )}

          {/* LUKE U2 — Scene 6: Classic cartoon "FIM DO EPISÓDIO!" title card */}
          {(activeUltimate.cartoonEndCardAlpha ?? 0) > 0.02 && (
            <div
              className="pointer-events-none fixed inset-x-0 top-20 z-[18] flex justify-center px-4 sm:top-24"
              style={{
                opacity: Math.min(1, activeUltimate.cartoonEndCardAlpha ?? 0),
              }}
            >
              <div
                className="border-[4px] border-amber-300 bg-zinc-950/95 px-6 py-2.5 text-center sm:px-9 sm:py-3"
                style={{ boxShadow: '5px 5px 0px #facc15' }}
              >
                <span
                  className="font-display text-xl font-black tracking-[0.14em] text-yellow-300 uppercase sm:text-3xl"
                  style={{ textShadow: '3px 3px 0px #000000' }}
                >
                  FIM DO EPISÓDIO!
                </span>
              </div>
            </div>
          )}

          {/* ALICE MOURA — Illusion reality-warp purple/pink chromatic veil */}
          {(activeUltimate.aliceWarpTintAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(0.85, activeUltimate.aliceWarpTintAlpha ?? 0),
                background:
                  'radial-gradient(circle at 50% 48%, rgba(236,72,153,0.12) 15%, rgba(126,34,206,0.42) 62%, rgba(12,4,24,0.82) 100%)',
                mixBlendMode: 'screen',
              }}
            />
          )}

          {/* ALICE MOURA U1 — Scene 6: Glass-shatter fracture lines breaking the Oceanic Illusion */}
          {(activeUltimate.aliceGlassShatterAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[16] overflow-hidden"
              style={{
                opacity: Math.min(1, activeUltimate.aliceGlassShatterAlpha ?? 0),
              }}
            >
              <svg
                viewBox="0 0 1000 560"
                preserveAspectRatio="none"
                className="h-full w-full"
                style={{
                  transform: `scale(${1 + (activeUltimate.aliceGlassShatterProgress ?? 0) * 0.14})`,
                  transition: 'transform 60ms linear',
                }}
              >
                <g stroke="#f8fafc" strokeOpacity="0.92" fill="none">
                  <path d="M500 280 L120 40 L0 10" strokeWidth="2.8" />
                  <path d="M500 280 L380 0" strokeWidth="2.2" />
                  <path d="M500 280 L650 20 L740 0" strokeWidth="2.6" />
                  <path d="M500 280 L940 70 L1000 50" strokeWidth="2.4" />
                  <path d="M500 280 L1000 295" strokeWidth="2.5" />
                  <path d="M500 280 L890 480 L1000 555" strokeWidth="2.8" />
                  <path d="M500 280 L610 560" strokeWidth="2.2" />
                  <path d="M500 280 L310 490 L220 560" strokeWidth="2.6" />
                  <path d="M500 280 L70 430 L0 480" strokeWidth="2.4" />
                  <path d="M500 280 L0 235" strokeWidth="2.2" />
                  {/* Concentric fracture web */}
                  <polygon
                    points="430,220 535,205 585,265 550,340 455,348 410,290"
                    strokeWidth="1.9"
                    stroke="#fbcfe8"
                  />
                  <polygon
                    points="320,145 555,115 710,210 665,405 420,435 280,320"
                    strokeWidth="1.5"
                    stroke="#bae6fd"
                    strokeOpacity="0.72"
                  />
                  {/* Translucent reflective glass shards */}
                  <polygon
                    points="500,280 585,265 650,150 535,205"
                    fill="#f472b6"
                    fillOpacity="0.18"
                    strokeWidth="1.2"
                  />
                  <polygon
                    points="500,280 430,220 320,145 410,290"
                    fill="#e0f2fe"
                    fillOpacity="0.20"
                    strokeWidth="1.2"
                  />
                  <polygon
                    points="500,280 550,340 665,405 585,265"
                    fill="#c084fc"
                    fillOpacity="0.16"
                    strokeWidth="1.2"
                  />
                </g>
              </svg>
            </div>
          )}

          {/* ALICE MOURA U2 — Scene 6: Blurred disoriented 1st-person awakening haze inside real arena */}
          {(activeUltimate.aliceWakeBlurAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[14]"
              style={{
                opacity: Math.min(1, activeUltimate.aliceWakeBlurAlpha ?? 0),
                background:
                  'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(255,255,255,0.22) 0%, rgba(244,226,255,0.34) 38%, rgba(15,8,28,0.82) 78%, rgba(2,2,8,0.96) 100%)',
              }}
            />
          )}

          {/* PEDRO L — Electromagnetic field pulse & refraction rim */}
          {(activeUltimate.pedroMagneticPulseAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.pedroMagneticPulseAlpha ?? 0),
                background:
                  'radial-gradient(circle at 50% 48%, transparent 32%, rgba(148,163,184,0.16) 64%, rgba(56,189,248,0.34) 84%, rgba(15,23,42,0.58) 100%)',
                boxShadow: 'inset 0 0 72px rgba(56,189,248,0.35)',
              }}
            />
          )}

          {/* PEDRO L U1 — Incandescent induction heat-shimmer border */}
          {(activeUltimate.pedroThermalDistortAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.pedroThermalDistortAlpha ?? 0),
                background:
                  'radial-gradient(ellipse 76% 68% at 50% 50%, transparent 44%, rgba(255,122,24,0.18) 76%, rgba(253,224,71,0.32) 92%, rgba(180,42,10,0.48) 100%)',
                boxShadow: 'inset 0 0 90px rgba(255,102,16,0.42)',
              }}
            />
          )}

          {/* ELEMENTAL & PSYCHIC CINEMATICS — Atmospheric radial aura rim */}
          {(activeUltimate.elementalRadialTintAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.elementalRadialTintAlpha ?? 0),
                background: `radial-gradient(ellipse 74% 66% at 50% 50%, transparent 46%, ${activeUltimate.elementalRadialTintColor || activeUltimate.primaryColor}38 82%, ${activeUltimate.elementalRadialTintColor || activeUltimate.primaryColor}66 100%)`,
              }}
            />
          )}

          {/* ISADORA BLACK — Telepathic visual-duplication & psychic interference rim */}
          {(activeUltimate.elementalChromaticGhostAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[13]"
              style={{
                opacity: Math.min(1, activeUltimate.elementalChromaticGhostAlpha ?? 0),
                boxShadow:
                  'inset 14px 0 64px rgba(192,132,252,0.55), inset -14px 0 64px rgba(244,114,182,0.45), inset 0 0 90px rgba(88,28,135,0.65)',
              }}
            />
          )}

          {/* VICTOR ALMEIDA — God Speed atmospheric contrast, directional slipstream & pressure wave rims */}
          {(activeUltimate.victorGodSpeed?.godSpeedTintAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.victorGodSpeed?.godSpeedTintAlpha ?? 0),
                background:
                  'radial-gradient(ellipse 76% 70% at 50% 48%, transparent 48%, rgba(186,230,253,0.14) 78%, rgba(56,189,248,0.28) 94%, rgba(7,22,42,0.52) 100%)',
                boxShadow: 'inset 0 0 76px rgba(125,211,252,0.28)',
              }}
            />
          )}

          {(activeUltimate.victorGodSpeed?.directionalBlurAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.victorGodSpeed?.directionalBlurAlpha ?? 0),
                background:
                  'repeating-linear-gradient(90deg, transparent 0px, transparent 18px, rgba(240,249,255,0.06) 19px, transparent 22px)',
                boxShadow:
                  'inset 42px 0 72px rgba(224,242,254,0.34), inset -42px 0 72px rgba(125,211,252,0.34)',
              }}
            />
          )}

          {(activeUltimate.victorGodSpeed?.pressureWaveAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[13]"
              style={{
                opacity: Math.min(1, activeUltimate.victorGodSpeed?.pressureWaveAlpha ?? 0),
                background:
                  'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.14) 0%, rgba(186,230,253,0.24) 38%, rgba(56,189,248,0.18) 64%, transparent 82%)',
                boxShadow: 'inset 0 0 110px rgba(240,249,255,0.48)',
              }}
            />
          )}

          {(activeUltimate.victorGodSpeed?.rainLensAlpha ?? 0) > 0.01 && (
            <div
              className="pointer-events-none fixed inset-0 z-[12]"
              style={{
                opacity: Math.min(1, activeUltimate.victorGodSpeed?.rainLensAlpha ?? 0),
                background:
                  'radial-gradient(circle at 12% 24%, rgba(224,242,254,0.22) 0px, transparent 26px), radial-gradient(circle at 88% 30%, rgba(224,242,254,0.18) 0px, transparent 22px), radial-gradient(circle at 18% 76%, rgba(186,230,253,0.16) 0px, transparent 24px), radial-gradient(circle at 84% 72%, rgba(240,249,255,0.20) 0px, transparent 20px)',
              }}
            />
          )}

          {/* VICTOR ALMEIDA U2 — Exclusive Planetary Race Telemetry HUD (top-right corner, never obstructing Victor) */}
          {activeUltimate.victorGodSpeed?.raceTelemetry?.visible && (() => {
            const rt = activeUltimate.victorGodSpeed!.raceTelemetry!;
            const pct = Math.min(100, Math.max(0, rt.planetaryProgressPct));
            const speedText = `${Math.round(rt.currentSpeedKmh).toLocaleString('pt-BR')} km/h`;
            const maxSpeedText = `${Math.round(rt.maxSpeedKmh).toLocaleString('pt-BR')} km/h`;
            const distText = `${Math.round(rt.distanceKm).toLocaleString('pt-BR')} km`;
            const timeText = `${rt.raceElapsedSec.toFixed(2).replace('.', ',')} s`;
            const angleRad = (pct / 100) * Math.PI * 2 - Math.PI / 2;
            const markerX = 32 + Math.cos(angleRad) * 23;
            const markerY = 32 + Math.sin(angleRad) * 23;
            const circum = 2 * Math.PI * 23;
            const dashOffset = circum * (1 - pct / 100);

            return (
              <>
                {rt.lapCompleteBanner && (
                  <div
                    className="pointer-events-none fixed left-1/2 top-16 z-[19] -translate-x-1/2 border border-sky-200/70 bg-[#051020]/90 px-5 py-1.5 text-center shadow-[0_0_28px_rgba(56,189,248,0.45)] sm:top-[72px]"
                    style={{ opacity: Math.min(1, rt.opacity) }}
                  >
                    <div className="font-display text-xs font-black tracking-[0.24em] text-white uppercase sm:text-sm">
                      VOLTA COMPLETA AO PLANETA
                    </div>
                  </div>
                )}

                <div
                  className="pointer-events-none fixed right-3 top-14 z-[18] w-[264px] border border-sky-300/35 bg-[#040c18]/86 px-3 py-2.5 text-left shadow-[0_8px_28px_rgba(2,12,27,0.72)] sm:right-5 sm:top-16 sm:w-[298px] sm:px-3.5 sm:py-3"
                  style={{ opacity: Math.min(1, rt.opacity) }}
                >
                  <div className="flex items-center justify-between border-b border-sky-200/20 pb-1.5">
                    <span className="font-display text-[10px] font-extrabold tracking-[0.18em] text-sky-200 uppercase">
                      GOD SPEED · TELEMETRIA
                    </span>
                    <span className="font-mono-num text-[9px] font-semibold tracking-wider text-sky-300/90 uppercase">
                      {rt.biomeLabel}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-3">
                    {/* Compact Planetary Orbit Mini-Map */}
                    <svg
                      viewBox="0 0 64 64"
                      className="h-14 w-14 shrink-0 sm:h-16 sm:w-16"
                      aria-hidden="true"
                    >
                      <circle
                        cx="32"
                        cy="32"
                        r="23"
                        fill="rgba(8,26,52,0.85)"
                        stroke="rgba(125,211,252,0.28)"
                        strokeWidth="1.2"
                      />
                      <ellipse
                        cx="32"
                        cy="32"
                        rx="23"
                        ry="9"
                        fill="none"
                        stroke="rgba(125,211,252,0.22)"
                        strokeWidth="0.9"
                      />
                      <ellipse
                        cx="32"
                        cy="32"
                        rx="10"
                        ry="23"
                        fill="none"
                        stroke="rgba(125,211,252,0.22)"
                        strokeWidth="0.9"
                      />
                      <line
                        x1="9"
                        y1="32"
                        x2="55"
                        y2="32"
                        stroke="rgba(186,230,253,0.18)"
                        strokeWidth="0.8"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="23"
                        fill="none"
                        stroke="#7dd3fc"
                        strokeWidth="2.4"
                        strokeDasharray={circum}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 32 32)"
                      />
                      <circle cx={markerX} cy={markerY} r="3.4" fill="#ffffff" />
                      <circle
                        cx={markerX}
                        cy={markerY}
                        r="5.6"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                      />
                    </svg>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div>
                        <div className="text-[9px] font-semibold tracking-[0.14em] text-sky-300/80 uppercase">
                          Velocidade Atual
                        </div>
                        <div className="font-mono-num text-sm font-black tracking-tight text-white tabular-nums sm:text-base">
                          {speedText}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 pt-0.5">
                        <div>
                          <div className="text-[8px] font-semibold tracking-[0.12em] text-sky-300/75 uppercase">
                            Distância
                          </div>
                          <div className="font-mono-num text-[11px] font-bold text-sky-100 tabular-nums">
                            {distText}
                          </div>
                        </div>
                        <div>
                          <div className="text-[8px] font-semibold tracking-[0.12em] text-sky-300/75 uppercase">
                            Tempo
                          </div>
                          <div className="font-mono-num text-[11px] font-bold text-sky-100 tabular-nums">
                            {timeText}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Planetary Progress Bar */}
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between text-[9px] font-semibold tracking-[0.12em] uppercase">
                      <span className="text-sky-300/85">Progresso Planetário</span>
                      <span className="font-mono-num font-bold text-white tabular-nums">
                        {pct.toFixed(1).replace('.', ',')}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-slate-900/95">
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          background: 'linear-gradient(90deg, #0284c7, #7dd3fc, #ffffff)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Max Recorded Speed */}
                  <div className="mt-2 flex items-center justify-between border-t border-sky-200/15 pt-1.5 text-[9px]">
                    <span className="font-semibold tracking-[0.1em] text-sky-300/75 uppercase">
                      Vel. Máxima Registrada
                    </span>
                    <span className="font-mono-num font-bold text-sky-100 tabular-nums">
                      {maxSpeedText}
                    </span>
                  </div>
                </div>
              </>
            );
          })()}

          {/* Top & Bottom Cinema Letterbox Bars (discreet corner Skip only for Malakor Extinção dos Despertos) */}
          {activeUltimate.title === 'Extinção dos Despertos' ? (
            <div className="pointer-events-none relative z-20 flex flex-1 flex-col justify-between p-3 sm:p-4">
              <div className="flex justify-end">
                <button
                  onClick={onSkipPossessionCutscene}
                  className="pointer-events-auto border border-red-500/40 bg-black/65 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm transition-colors hover:bg-red-950/80 whitespace-nowrap"
                >
                  Pular
                </button>
              </div>
              <div className="mx-auto h-0.5 w-48 overflow-hidden bg-white/10">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, activeUltimate.progress * 100))}%`,
                    background: `linear-gradient(90deg, ${activeUltimate.primaryColor}, ${activeUltimate.accentColor})`,
                  }}
                />
              </div>
            </div>
          ) : (
            <>
              <div
                className="pointer-events-auto relative z-20 flex h-12 items-center justify-between border-b-2 bg-black/95 px-4 sm:h-14 sm:px-6"
                style={{ borderColor: activeUltimate.primaryColor }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="shrink-0 border px-2 py-0.5 font-mono-num text-[10px] font-bold tracking-widest uppercase"
                    style={{
                      borderColor: activeUltimate.accentColor,
                      color: activeUltimate.accentColor,
                      backgroundColor: `${activeUltimate.primaryColor}26`,
                    }}
                  >
                    {activeUltimate.tier === 2
                      ? `ULT II · DESPERTAR DE EMERGÊNCIA · ${activeUltimate.attackerName}`
                      : `SUPERATAQUE · ${activeUltimate.attackerName}`}
                  </span>
                  <span className="truncate font-display text-xs font-extrabold tracking-wider text-white uppercase sm:text-sm">
                    {activeUltimate.title}
                  </span>
                </div>
                <button
                  onClick={onSkipPossessionCutscene}
                  className="ml-3 shrink-0 border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
                >
                  Pular
                </button>
              </div>

              <div
                className="relative z-20 flex min-h-[68px] flex-col items-center justify-center border-t-2 bg-black/95 px-4 py-3 text-center sm:min-h-[78px] sm:py-3.5"
                style={{ borderColor: activeUltimate.primaryColor }}
              >
                {activeUltimate.dialogue ? (
                  <div className="max-w-3xl font-display text-sm font-bold tracking-wide text-white drop-shadow sm:text-lg">
                    <span style={{ color: activeUltimate.accentColor }}>
                      {activeUltimate.dialogueSpeaker || activeUltimate.attackerName}:{' '}
                    </span>
                    &ldquo;{activeUltimate.dialogue}&rdquo;
                  </div>
                ) : (
                  <div
                    className="font-display text-xs font-bold tracking-[0.22em] uppercase sm:text-sm"
                    style={{ color: activeUltimate.accentColor }}
                  >
                    {activeUltimate.title}
                  </div>
                )}
                <div className="mt-2 h-1 w-full max-w-md overflow-hidden bg-slate-900">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, activeUltimate.progress * 100))}%`,
                      background: `linear-gradient(90deg, ${activeUltimate.primaryColor}, ${activeUltimate.accentColor}, #ffffff)`,
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* PAUSED 3D ULTIMATE / POSSESSION CUTSCENE CINEMA LETTERBOX OVERLAY */}
      {!activeUltimate && activeCutscene && (
        activeCutscene.theme === 'crimson' ? (
          /* Malakor Reafirmação Suprema: clean unobstructed 3D transformation with discreet Skip button only */
          <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
            <div className="flex justify-end">
              <button
                onClick={onSkipPossessionCutscene}
                className="pointer-events-auto border border-red-500/40 bg-black/65 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm transition-colors hover:bg-red-950/80 whitespace-nowrap"
              >
                Pular
              </button>
            </div>
            <div className="mx-auto h-0.5 w-48 overflow-hidden bg-white/10">
              <div
                className={`h-full bg-gradient-to-r ${csBarFill}`}
                style={{ width: `${Math.min(100, Math.max(0, activeCutscene.progress * 100))}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
            <div className={`pointer-events-auto flex h-12 items-center justify-between border-b ${csBorder} bg-black px-4 sm:h-14 sm:px-6`}>
              <div className="flex items-center gap-2.5">
                <span className={`border px-2 py-0.5 font-mono-num text-[10px] font-bold tracking-widest uppercase ${csBadge}`}>
                  CUTSCENE · JOGO PAUSADO
                </span>
                <span className={`font-display text-xs font-bold tracking-wider sm:text-sm ${csTitleColor}`}>
                  {activeCutscene.title}
                </span>
              </div>
              <button
                onClick={onSkipPossessionCutscene}
                className={`border ${csBorder} bg-white/5 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap`}
              >
                Pular Cutscene
              </button>
            </div>

            <div className="pointer-events-none flex flex-1 flex-col items-center justify-center px-4 text-center">
              {activeCutscene.bannerText && (
                <div className="border-y-2 border-red-500 bg-black/85 px-6 py-3 shadow-2xl">
                  <div className="font-display text-lg font-black tracking-[0.18em] text-red-100 uppercase sm:text-3xl">
                    {activeCutscene.bannerText}
                  </div>
                </div>
              )}
              {activeCutscene.dialogue && !activeCutscene.bannerText && (
                <div className="mt-auto mb-4 max-w-2xl border-l-4 border-red-500 bg-black/88 px-5 py-3 shadow-xl">
                  <div className="font-display text-sm font-bold italic tracking-wide text-red-100 sm:text-xl">
                    “{activeCutscene.dialogue}”
                  </div>
                </div>
              )}
            </div>

            <div className={`flex flex-col items-center justify-center border-t ${csBorder} bg-black px-4 py-3 text-center sm:py-4`}>
              <div className="max-w-3xl font-display text-sm font-bold tracking-wide text-white sm:text-lg">
                {activeCutscene.subtitle}
              </div>
              <div className={`mt-2 h-1.5 w-full max-w-md overflow-hidden ${csBarBg}`}>
                <div
                  className={`h-full bg-gradient-to-r ${csBarFill}`}
                  style={{ width: `${Math.min(100, Math.max(0, activeCutscene.progress * 100))}%` }}
                />
              </div>
            </div>
          </div>
        )
      )}

      {/* CLEAN FULLSCREEN MAP VIEW RESTORE BUTTON (Press H or click to bring HUD back) */}
      {!anyCutsceneActive && isFreeCam && cleanMapView && (
        <div className="pointer-events-auto fixed top-3 right-3 z-30 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePause}
            className="flex items-center gap-1 border border-slate-600/80 bg-[#0b111a]/85 px-2.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-sm hover:border-amber-400 hover:text-amber-200"
          >
            {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-300" />}
            {paused ? 'Continuar' : 'Pausar'}
          </button>
          <button
            type="button"
            onClick={() => setCleanMapView(false)}
            className="flex items-center gap-1.5 border border-amber-400/80 bg-[#0b111a]/85 px-2.5 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-sm hover:bg-amber-500/20"
          >
            <Eye className="h-3.5 w-3.5" />
            Mostrar HUD (H)
          </button>
        </div>
      )}

      {/* TOP RETRO PS1 HORIZONTAL FIGHTING HUD */}
      {!anyCutsceneActive && !cleanMapView && (
      <header className="pointer-events-auto relative z-10 w-full px-3 pt-2 sm:px-6 sm:pt-3">
        <div className="mx-auto max-w-6xl">
          <div className="mb-1 flex items-center justify-center gap-2 font-display text-[11px] font-semibold tracking-wider text-slate-300">
            <span className="text-amber-300">{currentArenaMeta.name}</span>
            {activeTournamentMatchLabel && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-amber-200">Grande Torneio · {activeTournamentMatchLabel}</span>
              </>
            )}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
            {/* FIGHTER 1 BAR */}
            <div className="min-w-0">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate font-display text-sm font-bold tracking-wide text-amber-100 sm:text-base">
                    {p1?.name || p1Student.name}
                  </span>
                  <span className="shrink-0 font-mono-num text-[11px] font-bold text-amber-400">
                    Nv.{p1?.level ?? p1Student.level}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 font-mono-num text-[11px] text-slate-300 sm:text-xs">
                  <span className="inline-flex items-center gap-0.5" title={`Barras de vida restantes: ${p1BarsLeft}/2`}>
                    <span
                      className={`h-2 w-2.5 border ${
                        p1BarsLeft >= 1 ? 'border-amber-300 bg-orange-500' : 'border-slate-700 bg-slate-900'
                      }`}
                    />
                    <span
                      className={`h-2 w-2.5 border ${
                        p1BarsLeft >= 2 ? 'border-cyan-200 bg-emerald-400' : 'border-slate-700 bg-slate-900'
                      }`}
                    />
                  </span>
                  <span>
                    {p1?.wins ?? p1Student.wins}V · Rank {p1?.rank || p1Student.rank}-{p1?.rankLevel || p1Student.rankLevel} · {p1?.hp ?? 0}/{p1?.maxHp ?? 0}
                  </span>
                </div>
              </div>

              {/* Dual-Bar Fighting Health Gauge (Bar 2 Emerald/Cyan over Bar 1 Red-to-Gold) */}
              <div className="ps1-bar-frame relative h-4 w-full overflow-hidden border border-slate-300/70 bg-[#12161d] sm:h-5">
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-amber-400 via-orange-500 to-red-600 transition-all duration-100"
                  style={{ width: `${p1Bar1Pct}%` }}
                />
                {p1Bar2Pct > 0 && (
                  <div
                    className="absolute inset-y-0 right-0 border-l border-cyan-100/80 bg-gradient-to-l from-cyan-300 via-emerald-400 to-emerald-500 transition-all duration-100"
                    style={{ width: `${p1Bar2Pct}%` }}
                  />
                )}
              </div>

              {/* Energy Gauge */}
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden border border-slate-700 bg-[#0d1218]">
                  <div
                    className="ml-auto h-full bg-sky-400"
                    style={{ width: `${p1EnPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] text-sky-300">EN {p1?.energy ?? 0}</span>
              </div>

              {/* Clean unboxed metadata line: Power + Active AI State */}
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-300">
                <span className={getRarityMeta(p1?.rarity || 'Comum').textColor}>
                  {p1?.powerName || 'Despertar'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-amber-200/90">IA: {p1?.aiState || 'Observação'}</span>
                {p1 && p1.patternMastery >= 45 && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono-num text-emerald-300">Leitura {p1.patternMastery}%</span>
                  </>
                )}
              </div>
            </div>

            {/* CENTER PS1 PIXEL TIMER (Click to toggle Infinite Battle Time) */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => onUpdateGraphics({ infiniteBattleTime: !isInfiniteTime })}
                title={
                  isInfiniteTime
                    ? 'Tempo Infinito ativado (clique para voltar a 99s)'
                    : 'Clique para ativar Tempo Infinito de Batalha (∞)'
                }
                className={`flex h-10 w-14 items-center justify-center border-2 shadow-md transition-colors sm:h-12 sm:w-16 ${
                  isInfiniteTime
                    ? 'border-cyan-300/90 bg-[#0d2842] hover:border-amber-300'
                    : 'border-slate-300/80 bg-[#11224d] hover:border-cyan-300'
                }`}
              >
                <span
                  className={`ps1-timer-glow font-mono-num font-bold ${
                    isInfiniteTime ? 'text-2xl text-cyan-300 sm:text-4xl' : 'text-xl text-amber-300 sm:text-3xl'
                  }`}
                >
                  {isInfiniteTime ? '∞' : String(hud?.timerSeconds ?? 99).padStart(2, '0')}
                </span>
              </button>
              <div className="mt-1 flex items-center gap-2">
                <button
                  onClick={() => setShowCombatFeed((v) => !v)}
                  className="text-[10px] font-medium text-slate-400 transition-colors hover:text-slate-200 whitespace-nowrap"
                >
                  {showCombatFeed ? 'Ocultar Registro' : 'Registro IA'}
                </button>
                {!isLocalFile && (
                  <>
                    <PWAInstallButton compact />
                    <button
                      onClick={handleDownloadOfflineHtml}
                      disabled={downloadingHtml}
                      className="flex items-center gap-1 border border-emerald-500/80 bg-emerald-600/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 transition-colors hover:bg-emerald-500/40 whitespace-nowrap"
                    >
                      <Download className="h-3 w-3" />
                      {downloadingHtml ? '...' : 'Baixar PC'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* FIGHTER 2 BAR */}
            <div className="min-w-0 text-right">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <div className="flex shrink-0 items-center gap-1.5 font-mono-num text-[11px] text-slate-300 sm:text-xs">
                  <span>
                    {p2?.hp ?? 0}/{p2?.maxHp ?? 0} · Rank {p2?.rank || p2Student.rank}-{p2?.rankLevel || p2Student.rankLevel} · {p2?.wins ?? p2Student.wins}V
                  </span>
                  <span className="inline-flex items-center gap-0.5" title={`Barras de vida restantes: ${p2BarsLeft}/2`}>
                    <span
                      className={`h-2 w-2.5 border ${
                        p2BarsLeft >= 2 ? 'border-cyan-200 bg-emerald-400' : 'border-slate-700 bg-slate-900'
                      }`}
                    />
                    <span
                      className={`h-2 w-2.5 border ${
                        p2BarsLeft >= 1 ? 'border-amber-300 bg-orange-500' : 'border-slate-700 bg-slate-900'
                      }`}
                    />
                  </span>
                </div>
                <div className="flex min-w-0 items-baseline justify-end gap-1.5">
                  <span className="shrink-0 font-mono-num text-[11px] font-bold text-amber-400">
                    Nv.{p2?.level ?? p2Student.level}
                  </span>
                  <span className="truncate font-display text-sm font-bold tracking-wide text-amber-100 sm:text-base">
                    {p2?.name || p2Student.name}
                  </span>
                </div>
              </div>

              <div className="ps1-bar-frame relative h-4 w-full overflow-hidden border border-slate-300/70 bg-[#12161d] sm:h-5">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 transition-all duration-100"
                  style={{ width: `${p2Bar1Pct}%` }}
                />
                {p2Bar2Pct > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 border-r border-cyan-100/80 bg-gradient-to-r from-cyan-300 via-emerald-400 to-emerald-500 transition-all duration-100"
                    style={{ width: `${p2Bar2Pct}%` }}
                  />
                )}
              </div>

              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono-num text-[10px] text-sky-300">EN {p2?.energy ?? 0}</span>
                <div className="h-1.5 flex-1 overflow-hidden border border-slate-700 bg-[#0d1218]">
                  <div className="h-full bg-sky-400" style={{ width: `${p2EnPct}%` }} />
                </div>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center justify-end gap-x-2 text-[11px] text-slate-300">
                {p2 && p2.patternMastery >= 45 && (
                  <>
                    <span className="font-mono-num text-emerald-300">Leitura {p2.patternMastery}%</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                  </>
                )}
                <span className="text-amber-200/90">IA: {p2?.aiState || 'Observação'}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className={getRarityMeta(p2?.rarity || 'Comum').textColor}>
                  {p2?.powerName || 'Despertar'}
                </span>
              </div>
            </div>
          </div>

          {/* Optional Compact Tactical Log (Only when toggled) */}
          {showCombatFeed && hud && hud.recentLog.length > 0 && (
            <div className="mx-auto mt-1.5 max-w-xl border border-slate-700/80 bg-[#0e131b]/95 px-3 py-1.5 text-xs text-slate-300">
              {hud.recentLog.map((entry) => (
                <div key={entry.id} className="flex items-baseline gap-2 py-0.5">
                  <span className="font-mono-num text-[10px] text-slate-500">
                    {String(entry.time).padStart(2, '0')}s
                  </span>
                  <span className="font-semibold text-amber-300">{entry.actor}:</span>
                  <span className="truncate text-slate-200">{entry.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </header>
      )}

      {/* EMERGENCY AWAKENING ("DESPERTAR DE EMERGÊNCIA") NON-BLOCKING BANNER (suppressed for Malakor) */}
      {!anyCutsceneActive && !cleanMapView && hud?.emergencyAwakening && !hud.emergencyAwakening.fighterName.toLowerCase().includes('malakor') && (
        <div className="pointer-events-none fixed inset-x-0 top-28 z-20 flex justify-center px-4 sm:top-32">
          <div
            className="border-y-2 bg-[#090d16]/95 px-6 py-2.5 text-center shadow-2xl"
            style={{
              borderColor: hud.emergencyAwakening.colorHex,
              boxShadow: `0 0 28px ${hud.emergencyAwakening.colorHex}55`,
            }}
          >
            <div
              className="flex items-center justify-center gap-2 font-mono-num text-[11px] font-extrabold tracking-[0.28em] uppercase"
              style={{ color: hud.emergencyAwakening.colorHex }}
            >
              <Flame className="h-3.5 w-3.5" />
              DESPERTAR DE EMERGÊNCIA
              <Flame className="h-3.5 w-3.5" />
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold tracking-wide text-white uppercase sm:text-xl">
              {hud.emergencyAwakening.fighterName} — {hud.emergencyAwakening.title}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] font-semibold tracking-widest text-amber-300 uppercase">
              ULT II DESBLOQUEADA · 35% VIDA MÁXIMA
            </div>
          </div>
        </div>
      )}

      {/* MATCH FINISHED & LEVEL-UP PROGRESSION OVERLAY */}
      {hud?.phase === 'finished' && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-black/60 px-4 py-3">
          <div className="max-h-[92%] w-full max-w-2xl overflow-y-auto border border-slate-600 bg-[#101620] p-5 text-center shadow-2xl">
            <div className="font-display text-xs font-semibold tracking-widest text-amber-400">
              RESULTADO OFICIAL · {hud.finishReason} · {currentArenaMeta.name}
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              {hud.winnerSide === 'draw'
                ? 'Empate Técnico'
                : hud.winnerSide === 1
                ? `${hud.p1.name} Venceu`
                : `${hud.p2.name} Venceu`}
            </h2>

            {(() => {
              const winnerId =
                hud.winnerSide === 1
                  ? hud.p1.studentId
                  : hud.winnerSide === 2
                  ? hud.p2.studentId
                  : null;
              const rivalQuote = getVxClarkVictoryQuote(
                winnerId,
                hud.p1.studentId,
                hud.p2.studentId,
              );
              if (!rivalQuote) return null;
              return (
                <div className="mx-auto mt-2.5 max-w-xl border border-amber-400/50 bg-black/55 px-3.5 py-2 text-xs text-amber-100">
                  <span className="font-display font-bold text-amber-300">
                    {rivalQuote.speaker}:
                  </span>{' '}
                  <span className="italic">&ldquo;{rivalQuote.line}&rdquo;</span>
                </div>
              );
            })()}

            {/* Horizontal 2-column fighter progression & unlocked moves */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-800 py-3 text-left text-xs">
              {[
                { snap: hud.p1, report: levelReports.find((r) => r.studentId === hud.p1.studentId) },
                { snap: hud.p2, report: levelReports.find((r) => r.studentId === hud.p2.studentId) },
              ].map(({ snap, report }) => {
                const leveledUp = report && report.newLevel > report.oldLevel;
                return (
                  <div
                    key={snap.studentId}
                    className={`border p-2.5 ${
                      leveledUp
                        ? 'border-amber-500/70 bg-[#17202e]'
                        : 'border-slate-800 bg-[#131a24]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-display text-sm font-bold text-white">
                        {snap.name}
                      </span>
                      <span className="shrink-0 font-mono-num text-[11px] text-slate-400">
                        HP {snap.hp}/{snap.maxHp}
                      </span>
                    </div>

                    {report ? (
                      <div className="mt-1.5 space-y-1">
                        <div className="flex items-center justify-between font-mono-num text-[11px]">
                          <span className={leveledUp ? 'font-bold text-amber-300' : 'text-slate-300'}>
                            {leveledUp
                              ? `SUBIU DE NÍVEL! Nv.${report.oldLevel} → Nv.${report.newLevel}`
                              : `Nível ${report.newLevel}`}
                          </span>
                          <span className="text-emerald-400">+{report.xpGained} XP</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{report.statBonusSummary}</div>
                        {report.unlockedMoves.length > 0 && (
                          <div className="mt-1.5 border-t border-slate-700/80 pt-1.5 text-[11px] text-amber-200">
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                              <Sparkles className="h-3 w-3" /> Novos golpes liberados:
                            </span>{' '}
                            {report.unlockedMoves.join(', ')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-1 text-[11px] text-slate-400">
                        Experiência registrada na ficha do aluno.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <button
                onClick={onRematch}
                className="flex items-center gap-1.5 bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Revanche
              </button>
              <button
                onClick={onRandomMatch}
                className="flex items-center gap-1.5 border border-slate-600 bg-[#17202d] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-[#1f2b3c] whitespace-nowrap"
              >
                <Shuffle className="h-4 w-4" />
                Luta Aleatória
              </button>
              <button
                onClick={() => onOpenModal(activeTournamentMatchLabel ? 'tournament' : 'vs_select')}
                className="border border-slate-600 bg-[#17202d] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-[#1f2b3c] whitespace-nowrap"
              >
                {activeTournamentMatchLabel ? 'Voltar ao Torneio' : 'Seleção VS / Arena'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK */}
      {!anyCutsceneActive && !cleanMapView && (
      <footer className="pointer-events-auto relative z-10 flex flex-col items-center px-2 pb-2 sm:px-3 sm:pb-3">
        {/* ENHANCED FREE CAMERA MAP EXPLORER BAR (Visible only in Câmera Livre) */}
        {isFreeCam && (
          <div className="mb-1.5 flex w-full max-w-6xl flex-col gap-1.5 border border-sky-500/60 bg-[#0b121e]/92 px-2.5 py-2 text-xs shadow-xl backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Viewpoint Presets */}
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 flex items-center gap-1 font-display text-[11px] font-bold tracking-wide text-sky-300 uppercase">
                  <Camera className="h-3.5 w-3.5 text-amber-400" />
                  Câmera Livre
                </span>
                {(
                  [
                    ['center', 'Centro'],
                    ['panoramic', 'Panorâmica'],
                    ['aerial', 'Aérea'],
                    ['low_angle', 'Ângulo Baixo'],
                    ['horizon', 'Horizonte'],
                  ] as [FreeCamViewPreset, string][]
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onFreeCamView?.(preset)}
                    className="border border-slate-700 bg-[#152033] px-2 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-sky-400 hover:bg-sky-500/20 hover:text-white whitespace-nowrap"
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Tour 360, FOV, Speed, Fly Pad & Clean Fullscreen HUD */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !freeCamAutoOrbit;
                    setFreeCamAutoOrbit(next);
                    onFreeCamAutoOrbit?.(next);
                  }}
                  title="Girar automaticamente em 360° pelo mapa (T)"
                  className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    freeCamAutoOrbit
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-slate-700 bg-[#152033] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <Orbit className="h-3.5 w-3.5" />
                  Tour 360°
                </button>

                <label
                  title="Ajustar abertura da lente (FOV) para ver mais do cenário"
                  className="flex items-center gap-1.5 border border-slate-700 bg-[#152033] px-2 py-1 text-[11px] text-slate-300"
                >
                  <span>Lente</span>
                  <input
                    type="range"
                    min={32}
                    max={78}
                    step={2}
                    value={freeCamFov}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFreeCamFov(val);
                      onFreeCamFov?.(val);
                    }}
                    className="h-1.5 w-16 accent-sky-400"
                  />
                  <span className="w-7 text-right font-mono-num text-[10px] text-sky-300">{freeCamFov}°</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const next = freeCamSpeed === 1 ? 2 : freeCamSpeed === 2 ? 3 : 1;
                    setFreeCamSpeed(next);
                    onFreeCamSpeed?.(next);
                  }}
                  title="Alterar velocidade de voo livre"
                  className="border border-slate-700 bg-[#152033] px-2 py-1 font-mono-num text-[11px] font-semibold text-sky-200 hover:border-sky-400 whitespace-nowrap"
                >
                  Vel {freeCamSpeed}x
                </button>

                <button
                  type="button"
                  onClick={() => setShowFlyPad((v) => !v)}
                  title="Abrir botões de voo na tela (ideal para celular ou mouse)"
                  className={`border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    showFlyPad
                      ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                      : 'border-slate-700 bg-[#152033] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  Controles Voo
                </button>

                <button
                  type="button"
                  onClick={() => setCleanMapView(true)}
                  title="Ocultar toda a interface para admirar o mapa em tela limpa (H)"
                  className="flex items-center gap-1 border border-emerald-500/70 bg-emerald-600/20 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Tela Limpa (H)
                </button>
              </div>
            </div>

            {/* Optional On-Screen Touch / Mouse Fly Pad */}
            {showFlyPad && (
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-slate-800 pt-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ right: -1 })}
                    onPointerUp={() => onFreeCamInput?.({ right: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ right: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ right: 0 })}
                    className="flex items-center gap-1 border border-slate-600 bg-[#1a2840] px-2.5 py-1.5 text-[11px] font-bold text-slate-100 active:bg-sky-500/40"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Esq
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ forward: 1 })}
                    onPointerUp={() => onFreeCamInput?.({ forward: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ forward: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ forward: 0 })}
                    className="flex items-center gap-1 border border-sky-500/80 bg-sky-600/25 px-3 py-1.5 text-[11px] font-bold text-sky-100 active:bg-sky-500/45"
                  >
                    <ArrowUp className="h-3.5 w-3.5" /> Frente
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ forward: -1 })}
                    onPointerUp={() => onFreeCamInput?.({ forward: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ forward: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ forward: 0 })}
                    className="flex items-center gap-1 border border-slate-600 bg-[#1a2840] px-2.5 py-1.5 text-[11px] font-bold text-slate-100 active:bg-sky-500/40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" /> Trás
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ right: 1 })}
                    onPointerUp={() => onFreeCamInput?.({ right: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ right: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ right: 0 })}
                    className="flex items-center gap-1 border border-slate-600 bg-[#1a2840] px-2.5 py-1.5 text-[11px] font-bold text-slate-100 active:bg-sky-500/40"
                  >
                    Dir <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ up: 1 })}
                    onPointerUp={() => onFreeCamInput?.({ up: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ up: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ up: 0 })}
                    className="flex items-center gap-1 border border-amber-400/75 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold text-amber-200 active:bg-amber-500/40"
                  >
                    <ChevronUp className="h-3.5 w-3.5" /> Subir (E)
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onFreeCamInput?.({ up: -1 })}
                    onPointerUp={() => onFreeCamInput?.({ up: 0 })}
                    onPointerLeave={() => onFreeCamInput?.({ up: 0 })}
                    onPointerCancel={() => onFreeCamInput?.({ up: 0 })}
                    className="flex items-center gap-1 border border-amber-400/75 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold text-amber-200 active:bg-amber-500/40"
                  >
                    <ChevronDown className="h-3.5 w-3.5" /> Descer (Q)
                  </button>
                </div>
              </div>
            )}

            <div className="hidden text-center text-[10px] text-slate-400 sm:block">
              Arraste: Girar 360° · Botão direito: Deslocar · Scroll: Zoom amplo · WASD/Setas + Q/E: Voar · Shift: Turbo · R: Panorâmica · T: Tour · H: Tela Limpa
            </div>
          </div>
        )}

        {/* Graphics Settings Popover */}
        {showGraphicsPopover && !dockCollapsed && (
          <div className="mb-2 w-full max-w-md border border-slate-700 bg-[#0e141d] p-3.5 text-xs shadow-xl">
            <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-display text-sm font-semibold text-amber-300">
                Configurações Gráficas PS1
              </span>
              <button
                onClick={() => setShowGraphicsPopover(false)}
                className="text-slate-400 hover:text-white"
              >
                Fechar
              </button>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300">Qualidade Gráfica</span>
                <div className="grid grid-cols-4 gap-1">
                  {QUALITY_OPTIONS.map((q) => {
                    const active = (graphics.quality || 'high') === q.value;
                    return (
                      <button
                        key={q.value}
                        type="button"
                        onClick={() => onUpdateGraphics({ quality: q.value })}
                        className={`border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-slate-700 bg-[#161f2c] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">Resolução Interna</span>
                <select
                  value={graphics.resolution}
                  onChange={(e) => onUpdateGraphics({ resolution: e.target.value as ResolutionPreset })}
                  className="border border-slate-700 bg-[#161f2c] px-2 py-1 text-slate-100"
                >
                  {RES_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center justify-between">
                <span className="text-slate-300">Distorção de Vértices (PS1 GTE)</span>
                <input
                  type="checkbox"
                  checked={graphics.vertexJitter}
                  onChange={(e) => onUpdateGraphics({ vertexJitter: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between">
                <span className="text-slate-300">Linhas CRT (Scanlines)</span>
                <input
                  type="checkbox"
                  checked={graphics.scanlines}
                  onChange={(e) => onUpdateGraphics({ scanlines: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between">
                <span className="text-slate-300">Exibir Hitboxes / Colisão 3D</span>
                <input
                  type="checkbox"
                  checked={graphics.showHitboxes}
                  onChange={(e) => onUpdateGraphics({ showHitboxes: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between border-t border-slate-800 pt-2">
                <span className="font-semibold text-cyan-200">Tempo Infinito de Batalha (∞)</span>
                <input
                  type="checkbox"
                  checked={isInfiniteTime}
                  onChange={(e) => onUpdateGraphics({ infiniteBattleTime: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            </div>
          </div>
        )}

        {/* Collapse / Expand Handle */}
        <button
          onClick={() => setDockCollapsed((v) => !v)}
          className="flex items-center gap-1 border border-b-0 border-slate-700/90 bg-[#0e141d] px-3 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:text-amber-300 whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" /> Mostrar Controles
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" /> Ocultar Controles
            </>
          )}
        </button>

        {!dockCollapsed && (onTriggerUltimate || onTriggerUltimate2) && !hud?.ultimateCutscene?.active && !hud?.possessionCutscene && (
          <div className="mb-1.5 flex w-full max-w-6xl items-center justify-between gap-2">
            {([1, 2] as const).map((side) => {
              const stu = side === 1 ? p1Student : p2Student;
              const snap = side === 1 ? p1 : p2;
              const isFighting = hud?.phase === 'fighting';

              // Super Ataque 1 state
              const ult1 = getUltimateDefinition(stu.id);
              const reqLv = getUltimateUnlockLevel(stu.id);
              const curLv = snap?.level ?? stu.level ?? 1;
              const u1Unlocked = curLv >= reqLv;
              const u1Enabled = stu.ultimateEnabled !== false;
              const u1Used = Boolean(snap?.ultimateUsed);
              const u1Ready = isFighting && u1Unlocked && u1Enabled && !u1Used && Boolean(onTriggerUltimate);

              // Super Ataque 2 (Despertar de Emergência) replaces Super Ataque 1 ONLY after losing the 1st health bar!
              const ult2 = getUltimate2Definition(stu.id);
              const u2Unlocked = Boolean(snap?.ultimate2Unlocked && !snap?.ultimate2Used);
              const u2Used = Boolean(snap?.ultimate2Used);
              const u2Ready = isFighting && u2Unlocked && (snap?.hp ?? 0) > 0 && Boolean(onTriggerUltimate2);

              // Show Super Ataque 2 when unlocked (1st bar lost), or when already spent and U1 isn't ready
              const showUlt2 = u2Unlocked || (u2Used && !u1Ready);

              if (showUlt2) {
                const u2Color = ult2.primaryColor || snap?.colorHex || '#f59e0b';
                const u2StatusText = u2Used
                  ? 'Super Ataque 2 · Já utilizado'
                  : !isFighting
                  ? 'Aguarde'
                  : 'Ativar Super Ataque 2 · Despertar';

                return (
                  <button
                    key={side}
                    type="button"
                    disabled={!u2Ready}
                    onClick={() => onTriggerUltimate2?.(side)}
                    title={`${stu.name} — ${ult2.title} (${u2StatusText})`}
                    style={
                      u2Ready
                        ? {
                            borderColor: u2Color,
                            backgroundColor: `${u2Color}24`,
                            boxShadow: `0 0 18px ${u2Color}66`,
                          }
                        : undefined
                    }
                    className={`flex min-w-0 flex-1 items-center gap-2 border-2 px-2.5 py-1.5 text-left transition-all ${
                      side === 2 ? 'flex-row-reverse text-right' : ''
                    } ${
                      u2Ready
                        ? 'text-white hover:brightness-125 active:scale-[0.99]'
                        : 'cursor-not-allowed border-slate-800 bg-[#0c1119]/85 text-slate-500'
                    }`}
                  >
                    <Flame
                      className="h-4 w-4 shrink-0"
                      style={{ color: u2Ready ? u2Color : '#475569' }}
                    />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate font-display text-[11px] font-extrabold tracking-wide uppercase">
                        ULT II · {stu.name} · {ult2.title}
                      </div>
                      <div
                        className="truncate font-mono-num text-[10px] font-bold"
                        style={{ color: u2Ready ? u2Color : undefined }}
                      >
                        {u2StatusText}
                      </div>
                    </div>
                  </button>
                );
              }

              const statusText = !u1Enabled
                ? 'Desativado'
                : !u1Unlocked
                ? `Requer Nv.${reqLv}`
                : u1Used
                ? 'Já utilizado'
                : !isFighting
                ? 'Aguarde'
                : 'Ativar Mega Ataque';

              return (
                <button
                  key={side}
                  type="button"
                  disabled={!u1Ready}
                  onClick={() => onTriggerUltimate?.(side)}
                  title={`${stu.name} — ${ult1.title} (${statusText})`}
                  style={
                    u1Ready
                      ? {
                          borderColor: ult1.primaryColor,
                          boxShadow: `0 0 14px ${ult1.primaryColor}44`,
                        }
                      : undefined
                  }
                  className={`flex min-w-0 flex-1 items-center gap-2 border px-2.5 py-1.5 text-left transition-all ${
                    side === 2 ? 'flex-row-reverse text-right' : ''
                  } ${
                    u1Ready
                      ? 'bg-[#101929]/95 text-white hover:brightness-125 active:scale-[0.99]'
                      : 'cursor-not-allowed border-slate-800 bg-[#0c1119]/85 text-slate-500'
                  }`}
                >
                  <Sparkles
                    className="h-4 w-4 shrink-0"
                    style={{ color: u1Ready ? ult1.primaryColor : '#475569' }}
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate font-display text-[11px] font-bold tracking-wide uppercase">
                      {stu.name} · {ult1.title}
                    </div>
                    <div
                      className="truncate font-mono-num text-[10px] font-semibold"
                      style={{ color: u1Ready ? ult1.primaryColor : undefined }}
                    >
                      {statusText}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!dockCollapsed && (
          <div className="flex w-full max-w-6xl flex-wrap items-center justify-between gap-1.5 border border-slate-700/90 bg-[#0e141d] px-2.5 py-1.5 shadow-xl">
            {/* Academy Management Navigation */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onOpenModal('main_menu')}
                className="flex items-center gap-1.5 border border-amber-400/80 bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500 hover:text-slate-950 whitespace-nowrap"
              >
                <Home className="h-3.5 w-3.5" />
                Menu
              </button>
              <button
                onClick={() => onOpenModal('vs_select')}
                className="flex items-center gap-1.5 bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                <Swords className="h-3.5 w-3.5" />
                Modo VS
              </button>
              <button
                onClick={() => onOpenModal('island_campus')}
                className="flex items-center gap-1.5 border border-sky-400/85 bg-sky-600/30 px-2.5 py-1.5 text-xs font-bold text-sky-100 transition-colors hover:bg-sky-500/45 whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5 text-amber-300" />
                História
              </button>
              <button
                onClick={() => onOpenModal('tournament')}
                className="flex items-center gap-1.5 border border-slate-700 bg-[#151e2b] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5" />
                Torneio
              </button>
              <button
                onClick={() => onOpenModal('roster')}
                className="flex items-center gap-1.5 border border-slate-700 bg-[#151e2b] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
              >
                <Sliders className="h-3.5 w-3.5" />
                Modificar
              </button>
            </div>

            {/* Arena, Camera, Orientation & Playback Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Arena Switcher */}
              <div className="flex items-center border border-slate-700 bg-[#151e2b]">
                <MapPin className="ml-2 h-3.5 w-3.5 text-amber-400" />
                <select
                  aria-label="Arena de combate"
                  value={selectedArenaId}
                  onChange={(e) => onChangeArena(e.target.value as ArenaId)}
                  className="max-w-[155px] bg-transparent px-1.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  {ARENA_LIST.map((arena) => (
                    <option key={arena.id} value={arena.id} className="bg-[#101620] text-slate-100">
                      {arena.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={onTogglePause}
                title={paused ? 'Retomar' : 'Pausar'}
                className="flex items-center gap-1 border border-slate-700 bg-[#151e2b] px-2 py-1.5 text-xs text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5" />}
                <span className="hidden lg:inline">{paused ? 'Retomar' : 'Pausar'}</span>
              </button>

              <button
                onClick={() => onChangeTimeScale(timeScale === 1 ? 1.5 : timeScale === 1.5 ? 2 : 1)}
                title="Velocidade da simulação"
                className="flex items-center gap-1 border border-slate-700 bg-[#151e2b] px-2 py-1.5 font-mono-num text-xs text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                <FastForward className="h-3.5 w-3.5 text-amber-400" />
                {timeScale}×
              </button>

              <button
                onClick={onRematch}
                title="Reiniciar combate"
                className="border border-slate-700 bg-[#151e2b] p-1.5 text-slate-200 hover:border-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={onRandomMatch}
                title="Sortear novo duelo"
                className="border border-slate-700 bg-[#151e2b] p-1.5 text-slate-200 hover:border-slate-500"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center border border-slate-700 bg-[#151e2b]">
                <Camera className="ml-2 h-3.5 w-3.5 text-slate-400" />
                <select
                  aria-label="Modo de câmera"
                  value={cameraMode}
                  onChange={(e) => onChangeCamera(e.target.value as CameraMode)}
                  className="bg-transparent px-1.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  {CAMERA_LABELS.map((c) => (
                    <option key={c.mode} value={c.mode} className="bg-[#101620] text-slate-100">
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={onToggleLandscape}
                title="Alternar modo horizontal / girar tela"
                className={`flex items-center gap-1 border px-2 py-1.5 text-xs transition-colors whitespace-nowrap ${
                  isLandscapeForced
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-[#151e2b] text-slate-200 hover:border-slate-500'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Horizontal</span>
              </button>

              <button
                onClick={() => onUpdateGraphics({ soundEnabled: !graphics.soundEnabled })}
                title={graphics.soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
                className="border border-slate-700 bg-[#151e2b] p-1.5 text-slate-200 hover:border-slate-500"
              >
                {graphics.soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-sky-400" /> : <VolumeX className="h-3.5 w-3.5 text-slate-500" />}
              </button>

              {!isLocalFile && (
                <>
                  <PWAInstallButton />
                  <button
                    onClick={handleDownloadOfflineHtml}
                    disabled={downloadingHtml}
                    title="Baixar simulador completo em arquivo único (.html) para abrir no navegador do PC"
                    className="flex items-center gap-1 border border-emerald-500/70 bg-emerald-600/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/30 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{downloadingHtml ? 'Baixando...' : 'Baixar PC (.html)'}</span>
                  </button>
                </>
              )}

              <button
                onClick={() => setShowGraphicsPopover((v) => !v)}
                title="Configurações PS1"
                className={`border p-1.5 transition-colors ${
                  showGraphicsPopover
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-[#151e2b] text-slate-200 hover:border-slate-500'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </footer>
      )}
    </div>
  );
});
