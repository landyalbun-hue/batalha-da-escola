import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  Camera,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Gauge,
  Lock,
  MapPin,
  Navigation,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CampusGraphicsPreset,
  ExpandedStudentPlacement,
  GRAPHICS_PRESET_CONFIG,
  NEXUS_LIBRARY_BOOKS,
  NEXUS_ZONES,
  NexusZoneId,
  NexusZoneMeta,
  WEATHER_LABELS,
  WeatherCondition,
  getNexusZone,
} from '../../data/nexusWorldCatalog';
import type { CampusFrameSnapshot, MaxFpsOption, WorldCameraMode } from '../../engine/campusExplorerEngine';
import { WORLD_CAMERA_META } from '../../engine/world/worldCameraSystem';

// ============================================================================
// 1. SLEEK CIRCULAR RADAR MINIMAP (Top-Right during 3D Exploration)
// ============================================================================
interface CampusMinimapProps {
  snapshot: CampusFrameSnapshot;
  activeZone: NexusZoneMeta;
  guidedZoneId: NexusZoneId | null;
  onOpenFullMap: () => void;
  onClearGuide: () => void;
}

export const CampusMinimap: React.FC<CampusMinimapProps> = ({
  snapshot,
  activeZone,
  guidedZoneId,
  onOpenFullMap,
  onClearGuide,
}) => {
  const { bounds, playerX, playerZ, playerYaw, minimapBlips, floorLabel } = snapshot;
  const spanX = Math.max(10, bounds.maxX - bounds.minX);
  const spanZ = Math.max(10, bounds.maxZ - bounds.minZ);
  const guidedZone = guidedZoneId ? getNexusZone(guidedZoneId) : null;

  const toPct = (x: number, z: number) => ({
    left: Math.max(12, Math.min(88, ((x - bounds.minX) / spanX) * 100)),
    top: Math.max(12, Math.min(88, ((z - bounds.minZ) / spanZ) * 100)),
  });

  const playerPt = toPct(playerX, playerZ);
  const yawDeg = (playerYaw * 180) / Math.PI;

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={onOpenFullMap}
        title="Abrir Atlas da Ilha Nexus (20 locais)"
        className="group relative h-24 w-24 overflow-hidden rounded-full border border-white/18 bg-[#0a0f1c]/88 shadow-[0_12px_30px_rgba(0,0,0,0.65)] transition-transform duration-150 hover:scale-105 hover:border-[#e5b85c]/65 sm:h-28 sm:w-28"
      >
        {/* Subtle concentric radar rings */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-white/8" />
        <div className="pointer-events-none absolute inset-7 rounded-full border border-white/8" />
        <div className="pointer-events-none absolute top-1/2 right-2 left-2 h-px bg-white/6" />
        <div className="pointer-events-none absolute top-2 bottom-2 left-1/2 w-px bg-white/6" />

        <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 font-mono-num text-[9px] font-semibold text-slate-400">
          N
        </span>

        {/* Entity & Portal Blips */}
        {minimapBlips.map((b) => {
          const pt = toPct(b.x, b.z);
          const isGuidedPortal = Boolean(guidedZoneId && b.targetZoneId === guidedZoneId);
          return (
            <span
              key={b.id}
              style={{
                left: `${pt.left}%`,
                top: `${pt.top}%`,
                backgroundColor: isGuidedPortal
                  ? '#f5d38c'
                  : b.kind === 'npc'
                  ? '#7dd3fc'
                  : b.accentHex || '#e5b85c',
              }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
                isGuidedPortal
                  ? 'h-2.5 w-2.5 rounded-full ring-2 ring-[#e5b85c]/70'
                  : b.kind === 'portal'
                  ? 'h-2 w-2 rotate-45 border border-black/60'
                  : b.kind === 'npc'
                  ? 'h-1.5 w-1.5 rounded-full'
                  : 'h-1.5 w-1.5 rounded-sm'
              }`}
            />
          );
        })}

        {/* Player Arrow */}
        <div
          style={{
            left: `${playerPt.left}%`,
            top: `${playerPt.top}%`,
            transform: `translate(-50%, -50%) rotate(${yawDeg + 180}deg)`,
          }}
          className="pointer-events-none absolute flex h-4 w-4 items-center justify-center"
        >
          <div className="h-0 w-0 border-r-[4.5px] border-b-[9px] border-l-[4.5px] border-r-transparent border-b-[#f5d38c] border-l-transparent drop-shadow" />
        </div>

        <span className="pointer-events-none absolute right-0 bottom-1.5 left-0 text-center text-[9px] font-medium text-slate-300 group-hover:text-[#f5d38c]">
          Mapa
        </span>
      </button>

      {/* Quiet Sector Caption */}
      <div className="max-w-[160px] rounded-lg border border-white/10 bg-[#0a0f1c]/82 px-2.5 py-0.5 text-right text-[10px] font-medium text-slate-300 truncate">
        {floorLabel || activeZone.shortName}
      </div>

      {/* Active Route Guide */}
      {guidedZone && guidedZone.id !== activeZone.id && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#e5b85c]/40 bg-[#12100a]/90 px-2.5 py-1 text-[10px] text-[#f5d38c] shadow-lg">
          <Navigation className="h-3 w-3 shrink-0" />
          <span className="max-w-[125px] truncate font-medium">{guidedZone.shortName}</span>
          <button
            type="button"
            onClick={onClearGuide}
            className="text-slate-400 hover:text-white"
            title="Remover rota"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. GALLERY-GRADE TACTICAL WORLD ATLAS MODAL (ALL 20 NEXUS LOCATIONS)
// ============================================================================
interface FullCampusMapModalProps {
  currentZoneId: NexusZoneId;
  discoveredZones: NexusZoneId[];
  guidedZoneId: NexusZoneId | null;
  placements: ExpandedStudentPlacement[];
  undergroundUnlocked: boolean;
  activeMissionZones?: NexusZoneId[];
  onFastTravel: (zoneId: NexusZoneId) => void;
  onSetGuide: (zoneId: NexusZoneId) => void;
  onClose: () => void;
}

export const FullCampusMapModal: React.FC<FullCampusMapModalProps> = ({
  currentZoneId,
  discoveredZones,
  guidedZoneId,
  placements,
  undergroundUnlocked,
  activeMissionZones = [],
  onFastTravel,
  onSetGuide,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<NexusZoneId>(currentZoneId);
  const [filter, setFilter] = useState<'all' | NexusZoneMeta['category']>('all');

  const countsByZone = useMemo(() => {
    const map: Record<string, ExpandedStudentPlacement[]> = {};
    for (const p of placements) {
      if (!map[p.zoneId]) map[p.zoneId] = [];
      map[p.zoneId].push(p);
    }
    return map;
  }, [placements]);

  const visibleZones = useMemo(
    () => (filter === 'all' ? NEXUS_ZONES : NEXUS_ZONES.filter((z) => z.category === filter)),
    [filter],
  );

  const selected = useMemo(() => getNexusZone(selectedId), [selectedId]);
  const selectedOccupants = countsByZone[selected.id] || [];
  const isLocked = selected.id === 'subsolo_secreto' && !undergroundUnlocked;
  const isDiscovered = discoveredZones.includes(selected.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060c]/86 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19] shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Clean Editorial Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Compass className="h-4 w-4 text-[#e5b85c]" />
            <h2 className="font-display text-base font-semibold tracking-wide text-white">
              Atlas da Ilha Nexus
            </h2>
            <span className="hidden text-xs text-slate-400 sm:inline">
              · {discoveredZones.length} de 20 locais descobertos
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            Fechar
          </button>
        </div>

        {/* Clean Segmented Category Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/8 bg-[#0e1320] px-5 py-2.5">
          {(
            [
              ['all', 'Todos (20)'],
              ['campus', 'Campus'],
              ['interior', 'Edifícios'],
              ['combate', 'Combate e Treino'],
              ['natureza', 'Jardins e Floresta'],
              ['cidade', 'Cidade Nexus'],
              ['secreto', 'Subsolo'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === key
                  ? 'bg-[#e5b85c] text-slate-950'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main Split Layout: Artwork-Backed Tactical Map + Editorial Location Card */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left: Tactical Aerial Island Atlas */}
          <div className="relative min-h-[340px] border-b border-white/10 bg-[#080d17] p-4 lg:col-span-7 lg:min-h-[480px] lg:border-r lg:border-b-0">
            <div className="relative h-full min-h-[310px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#091526]">
              {/* Crisp Aerial Nexus Island Artwork */}
              <img
                src="/assets/aistudio/file_00000000f7d8820ea4162a269ea3abb8_3583149f.png"
                alt="Vista aérea da Ilha Nexus"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
              />
              {/* Measured atmospheric vignette so pins pop with razor-sharp contrast */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 48%, rgba(8,14,26,0.22) 0%, rgba(7,11,20,0.78) 100%)',
                }}
              />

              {/* Subtle Vector Route Network */}
              <svg
                viewBox="0 0 1000 700"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {NEXUS_ZONES.map((z) =>
                  z.connectedZones.map((targetId) => {
                    if (z.id >= targetId) return null;
                    const t = getNexusZone(targetId);
                    const highlight = z.id === selectedId || t.id === selectedId;
                    const isSecret = z.id === 'subsolo_secreto' || t.id === 'subsolo_secreto';
                    return (
                      <line
                        key={`${z.id}-${t.id}`}
                        x1={z.mapX * 10}
                        y1={z.mapY * 7}
                        x2={t.mapX * 10}
                        y2={t.mapY * 7}
                        stroke={
                          highlight
                            ? 'rgba(245, 211, 140, 0.88)'
                            : isSecret
                            ? 'rgba(192, 132, 252, 0.5)'
                            : 'rgba(226, 232, 240, 0.28)'
                        }
                        strokeWidth={highlight ? 2.8 : 1.4}
                        strokeDasharray={isSecret ? '6 6' : undefined}
                      />
                    );
                  }),
                )}
              </svg>

              {/* Quiet Top-Left Legend */}
              <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-3 rounded-lg border border-white/12 bg-[#0a0f1c]/88 px-3 py-1.5 text-[11px] text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Você
                </span>
                <span className="text-slate-600">·</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#e5b85c]" />
                  Selecionado
                </span>
              </div>

              {/* 20 Sleek Interactive Map Nodes */}
              {visibleZones.map((z) => {
                const isHere = z.id === currentZoneId;
                const isSelected = z.id === selectedId;
                const isGuide = z.id === guidedZoneId;
                const locked = z.id === 'subsolo_secreto' && !undergroundUnlocked;
                const hasMission = activeMissionZones.includes(z.id);
                const occ = (countsByZone[z.id] || []).length;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setSelectedId(z.id)}
                    style={{ left: `${z.mapX}%`, top: `${z.mapY}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2 py-0.5 text-[10px] font-medium shadow-md transition-all duration-150 hover:z-30 hover:scale-105 ${
                      isSelected
                        ? 'z-20 border-[#f5d38c] bg-[#e5b85c] text-slate-950 font-semibold shadow-lg'
                        : isHere
                        ? 'z-15 border-emerald-400/80 bg-emerald-950/90 text-emerald-100'
                        : isGuide
                        ? 'z-10 border-[#e5b85c]/70 bg-[#1f1a0f]/92 text-[#f5d38c]'
                        : 'border-white/20 bg-[#0a0f1c]/88 text-slate-100 hover:border-white/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      {locked ? (
                        <Lock className="h-2.5 w-2.5 text-rose-400" />
                      ) : (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: isSelected ? '#0f172a' : isHere ? '#34d399' : z.accentHex }}
                        />
                      )}
                      <span>{z.shortName}</span>
                      {hasMission && (
                        <span className="font-bold text-rose-400">!</span>
                      )}
                      {occ > 0 && (
                        <span className={`font-mono-num text-[9px] ${isSelected ? 'text-slate-900/80' : 'text-slate-400'}`}>
                          {occ}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Zone Editorial Showcase */}
          <div className="flex flex-col justify-between gap-5 bg-[#0d121e] p-5 lg:col-span-5">
            <div className="space-y-4">
              <div className="relative h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-[#080b12] sm:h-52">
                <img
                  src={selected.previewImage}
                  alt={selected.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080b12]/95 via-[#080b12]/35 to-transparent" />
                <div className="absolute right-4 bottom-3.5 left-4">
                  <div className="flex items-center gap-2 text-[11px] text-slate-300">
                    <span className="font-mono-num">#{String(selected.number).padStart(2, '0')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selected.dimensionsLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={selected.id === currentZoneId ? 'text-emerald-300 font-medium' : 'text-[#e5b85c]'}>
                      {selected.id === currentZoneId
                        ? 'Local Atual'
                        : isLocked
                        ? 'Bloqueado'
                        : isDiscovered
                        ? 'Descoberto'
                        : 'Novo Local'}
                    </span>
                  </div>
                  <h3 className="mt-0.5 font-display text-lg font-semibold text-white">{selected.name}</h3>
                  <p className="text-xs text-slate-300">{selected.subtitle}</p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-300 sm:text-[13px]">{selected.description}</p>

              {/* Connected Zones */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-400">
                  Acessos conectados
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.connectedZones.map((cid: NexusZoneId) => {
                    const cz = getNexusZone(cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedId(cid)}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-[#e5b85c]/50 hover:text-white"
                      >
                        {cz.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Present Students */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <Users className="h-3.5 w-3.5 text-[#e5b85c]" />
                  <span>Presentes agora ({selectedOccupants.length})</span>
                </div>
                {selectedOccupants.length === 0 ? (
                  <p className="text-xs text-slate-500">Ambiente tranquilo neste horário.</p>
                ) : (
                  <p className="text-xs leading-relaxed text-slate-300">
                    {selectedOccupants.slice(0, 10).map((p) => p.student.name).join(' · ')}
                  </p>
                )}
              </div>

              {isLocked && selected.unlockRequirement && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-3 text-xs text-rose-200">
                  <Lock className="mr-1.5 inline h-3.5 w-3.5" />
                  <strong>Área bloqueada:</strong> {selected.unlockRequirement.hint}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 border-t border-white/10 pt-4">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  onFastTravel(selected.id);
                  onClose();
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#e5b85c] px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#f0c770] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <MapPin className="h-3.5 w-3.5" />
                Viajar para {selected.shortName}
              </button>
              <button
                type="button"
                disabled={isLocked || selected.id === currentZoneId}
                onClick={() => {
                  onSetGuide(selected.id);
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-40"
              >
                <Navigation className="h-3.5 w-3.5" />
                Rota
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. LIBRARY LORE READER MODAL
// ============================================================================
interface LibraryBooksModalProps {
  initialCategory?: string;
  restrictedUnlocked: boolean;
  onReadBook: (bookTitle: string, isRestricted: boolean) => void;
  onClose: () => void;
}

export const LibraryBooksModal: React.FC<LibraryBooksModalProps> = ({
  initialCategory,
  restrictedUnlocked,
  onReadBook,
  onClose,
}) => {
  const [activeId, setActiveId] = useState<string>(() => {
    const match = NEXUS_LIBRARY_BOOKS.find((b) => b.category === initialCategory);
    return match ? match.id : NEXUS_LIBRARY_BOOKS[0].id;
  });

  const activeBook = NEXUS_LIBRARY_BOOKS.find((b) => b.id === activeId) || NEXUS_LIBRARY_BOOKS[0];
  const locked = Boolean(activeBook.restricted && !restrictedUnlocked);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060c]/86 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-[#e5b85c]" />
            <h2 className="font-display text-sm font-semibold text-white">
              Acervo da Biblioteca Nexus
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/12 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/12"
          >
            Fechar
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          <div className="flex flex-col gap-1 border-b border-white/10 bg-[#0d121f] p-3 md:col-span-4 md:border-r md:border-b-0">
            {NEXUS_LIBRARY_BOOKS.map((book) => {
              const isSelected = book.id === activeBook.id;
              const isBookLocked = Boolean(book.restricted && !restrictedUnlocked);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveId(book.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="truncate">{book.title}</span>
                  {isBookLocked && <Lock className="ml-1.5 h-3 w-3 shrink-0 text-rose-400" />}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between gap-5 p-6 md:col-span-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="text-[#e5b85c] font-medium">
                  {activeBook.restricted ? 'Seção Restrita · Nível 3' : activeBook.category}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">+{activeBook.xpBonus} XP</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-white">{activeBook.title}</h3>
              {locked ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 text-xs text-rose-200">
                  <Lock className="mb-2 h-5 w-5 text-rose-400" />
                  <p className="font-semibold">Acesso restrito pela Diretoria Nexus</p>
                  <p className="mt-1 text-rose-200/80">
                    Alcance Rank C ou conclua 2 missões do Modo História para desbloquear a Seção Restrita.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                  <p className="font-medium text-slate-100">{activeBook.summary}</p>
                  <p>{activeBook.excerpt}</p>
                </div>
              )}
            </div>

            {!locked && (
              <div className="flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs text-emerald-300">
                  <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
                  Concede +Inteligência e +XP
                </span>
                <button
                  type="button"
                  onClick={() => onReadBook(activeBook.title, Boolean(activeBook.restricted))}
                  className="rounded-xl bg-[#e5b85c] px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-[#f0c770]"
                >
                  Registrar Estudo
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. SLEEK UNIFIED EXPLORATION SETTINGS POPOVER (Protagonist, Graphics, FPS, Weather, Camera)
// ============================================================================
interface CampusSettingsPopoverProps {
  open: boolean;
  weather: WeatherCondition;
  graphicsPreset: CampusGraphicsPreset;
  maxFps: MaxFpsOption;
  cameraMode: WorldCameraMode;
  ambientEnabled: boolean;
  protagonistId: string;
  customHeroOption?: { id: string; name: string } | null;
  onChangeProtagonist?: (id: string) => void;
  onChangeCameraMode?: (mode: WorldCameraMode) => void;
  onOpenAdvancedGraphics?: () => void;
  onResetCamera?: () => void;
  onToggleOpen: () => void;
  onChangeWeather: (w: WeatherCondition) => void;
  onChangeGraphics: (p: CampusGraphicsPreset) => void;
  onChangeMaxFps: (fps: MaxFpsOption) => void;
  onToggleAmbient: () => void;
  onZoomCamera: (delta: number) => void;
}

export const CampusSettingsPopover: React.FC<CampusSettingsPopoverProps> = ({
  open,
  weather,
  graphicsPreset,
  maxFps,
  cameraMode,
  ambientEnabled,
  protagonistId,
  customHeroOption,
  onChangeProtagonist,
  onChangeCameraMode,
  onOpenAdvancedGraphics,
  onResetCamera,
  onToggleOpen,
  onChangeWeather,
  onChangeGraphics,
  onChangeMaxFps,
  onToggleAmbient,
  onZoomCamera,
}) => {
  const WeatherIcon =
    weather === 'limpo'
      ? Sun
      : weather === 'nublado'
      ? Cloud
      : weather === 'chuva'
      ? CloudRain
      : weather === 'tempestade'
      ? CloudLightning
      : CloudFog;

  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        onClick={onToggleOpen}
        title="Ajustes da Exploração"
        className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium shadow-lg transition-colors whitespace-nowrap ${
          open
            ? 'border-[#e5b85c] bg-[#e5b85c] text-slate-950'
            : 'border-white/14 bg-[#0a0f1c]/86 text-slate-200 hover:border-white/30 hover:text-white'
        }`}
      >
        <Settings className="h-3.5 w-3.5" />
        <WeatherIcon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Ajustes</span>
      </button>

      {open && (
        <div className="absolute top-11 right-0 z-50 w-76 space-y-3.5 rounded-2xl border border-white/14 bg-[#0b101d]/96 p-4 text-xs shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
          {/* 4-Camera Perspective Switcher */}
          {onChangeCameraMode && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 font-medium text-slate-300">
                <Camera className="h-3.5 w-3.5 text-[#e5b85c]" />
                Câmera (Atalho C)
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1">
                {(['isometrica', 'terceira_pessoa', 'elevada', 'vista_aerea'] as WorldCameraMode[]).map(
                  (mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeCameraMode(mode)}
                      className={`rounded-lg py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        cameraMode === mode
                          ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {WORLD_CAMERA_META[mode].shortLabel}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}

          {/* Protagonist Switcher */}
          {onChangeProtagonist && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 font-medium text-slate-300">
                <User className="h-3.5 w-3.5 text-[#e5b85c]" />
                Protagonista no Campus
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'vx', name: 'VX' },
                  { id: 'pedro_azevedo', name: 'Pedro L' },
                  ...(customHeroOption ? [customHeroOption] : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeProtagonist(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      protagonistId === opt.id
                        ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                        : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Graphics Presets */}
          <div>
            <div className="mb-1.5 font-medium text-slate-300">Qualidade Gráfica 2.0</div>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1">
              {(['baixo', 'medio', 'alto', 'ultra'] as CampusGraphicsPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChangeGraphics(p)}
                  className={`rounded-lg py-1 text-[11px] font-medium transition-colors ${
                    graphicsPreset === p
                      ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {GRAPHICS_PRESET_CONFIG[p].label}
                </button>
              ))}
            </div>
          </div>

          {/* FPS Cap (30 / 60 / 90 / 120) */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 font-medium text-slate-300">
              <Gauge className="h-3.5 w-3.5 text-[#e5b85c]" />
              Taxa de Quadros (FPS)
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1">
              {([30, 60, 90, 120] as MaxFpsOption[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onChangeMaxFps(fps)}
                  className={`rounded-lg py-1 font-mono-num text-[11px] font-medium transition-colors ${
                    maxFps === fps
                      ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {fps}
                </button>
              ))}
            </div>
          </div>

          {/* Open Full Nexus Graphics 2.0 & Local GLB Library */}
          {onOpenAdvancedGraphics && (
            <button
              type="button"
              onClick={() => {
                onToggleOpen();
                onOpenAdvancedGraphics();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#e5b85c]/45 bg-[#e5b85c]/14 px-3 py-2 text-[11px] font-semibold text-[#f5d38c] transition-colors hover:bg-[#e5b85c]/24"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Gráficos Avançados & Biblioteca 3D</span>
              <Box className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Weather */}
          <div>
            <div className="mb-1.5 font-medium text-slate-300">Clima</div>
            <div className="grid grid-cols-3 gap-1">
              {(['limpo', 'nublado', 'chuva', 'tempestade', 'neblina'] as WeatherCondition[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChangeWeather(w)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    weather === w
                      ? 'bg-[#e5b85c] text-slate-950 font-semibold'
                      : 'border border-white/8 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {WEATHER_LABELS[w].label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio & Camera */}
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onToggleAmbient}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                ambientEnabled
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-white/5 text-slate-400'
              }`}
            >
              {ambientEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Áudio
            </button>
            <div className="flex items-center gap-1">
              {onResetCamera && (
                <button
                  type="button"
                  onClick={onResetCamera}
                  title="Centralizar câmera"
                  className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-200 hover:bg-white/12"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onZoomCamera(-1.0)}
                title="Aproximar câmera"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-200 hover:bg-white/12"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomCamera(1.0)}
                title="Afastar câmera"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-200 hover:bg-white/12"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
