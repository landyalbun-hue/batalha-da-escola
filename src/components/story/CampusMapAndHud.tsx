import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Gauge,
  Lock,
  MapPin,
  Navigation,
  Settings,
  Sparkles,
  Sun,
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
import type { CampusFrameSnapshot, MaxFpsOption } from '../../engine/campusExplorerEngine';

// ============================================================================
// 1. TAG FORCE 2.5D MINIMAP HUD (Top-Right during 2.5D Exploration)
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
    left: Math.max(6, Math.min(94, ((x - bounds.minX) / spanX) * 100)),
    top: Math.max(6, Math.min(94, ((z - bounds.minZ) / spanZ) * 100)),
  });

  const playerPt = toPct(playerX, playerZ);
  const yawDeg = (playerYaw * 180) / Math.PI;

  return (
    <div className="pointer-events-auto absolute top-13 right-2.5 z-20 flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={onOpenFullMap}
        title="Abrir Mapa Geral Ilustrado da Academia (20 Locais)"
        className="group relative h-24 w-24 overflow-hidden border-2 border-amber-400/80 bg-[#08101c]/94 shadow-2xl sm:h-28 sm:w-28"
      >
        {/* Subtle isometric radar grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(245,158,11,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,158,11,0.35) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <span className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 font-mono-num text-[9px] font-bold text-amber-300/90">
          N
        </span>

        {/* Blips: NPCs, Portals, Activities */}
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
                  ? '#fde047'
                  : b.kind === 'npc'
                  ? '#38bdf8'
                  : b.accentHex || '#f59e0b',
              }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
                isGuidedPortal
                  ? 'h-2.5 w-2.5 rounded-full ring-2 ring-amber-200'
                  : b.kind === 'portal'
                  ? 'h-2 w-2 border border-black'
                  : b.kind === 'npc'
                  ? 'h-1.5 w-1.5 rounded-full'
                  : 'h-1.5 w-1.5 rotate-45'
              }`}
            />
          );
        })}

        {/* Player Directional Beacon */}
        <div
          style={{
            left: `${playerPt.left}%`,
            top: `${playerPt.top}%`,
            transform: `translate(-50%, -50%) rotate(${yawDeg + 180}deg)`,
          }}
          className="pointer-events-none absolute flex h-4 w-4 items-center justify-center"
        >
          <div className="h-0 w-0 border-r-[5px] border-b-[10px] border-l-[5px] border-r-transparent border-b-amber-300 border-l-transparent drop-shadow" />
        </div>

        <div className="absolute right-0 bottom-0 left-0 bg-black/85 px-1 py-0.5 text-center text-[9px] font-bold text-amber-200 truncate group-hover:bg-amber-500 group-hover:text-black">
          {activeZone.shortName} · Mapa
        </div>
      </button>

      {/* Active Floor / Sector Label */}
      <div className="max-w-[180px] border border-amber-500/45 bg-[#080d18]/92 px-2 py-0.5 text-right text-[10px] font-semibold text-amber-100 truncate">
        {floorLabel}
      </div>

      {/* Active Waypoint Guide */}
      {guidedZone && guidedZone.id !== activeZone.id && (
        <div className="flex items-center gap-1.5 border border-amber-400/80 bg-[#141008]/95 px-2 py-1 text-[10px] text-amber-200 shadow-lg">
          <Navigation className="h-3 w-3 shrink-0 text-amber-400" />
          <span className="max-w-[125px] truncate font-semibold">Destino: {guidedZone.shortName}</span>
          <button
            type="button"
            onClick={onClearGuide}
            className="text-slate-400 hover:text-white"
            title="Remover marcador"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. ILLUSTRATED ISOMETRIC GENERAL ACADEMY MAP (ALL 20 NEXUS LOCATIONS!)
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

const MINI_BUILDING_SHAPES: Record<NexusZoneMeta['category'], { roof: string; wall: string }> = {
  campus: { roof: '#f59e0b', wall: '#d97706' },
  interior: { roof: '#38bdf8', wall: '#0284c7' },
  combate: { roof: '#ef4444', wall: '#b91c1c' },
  natureza: { roof: '#10b981', wall: '#047857' },
  cidade: { roof: '#fb7185', wall: '#e11d48' },
  secreto: { roof: '#a855f7', wall: '#6b21a8' },
};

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden border-2 border-amber-400/70 bg-[#080d18] shadow-2xl">
        {/* Tag Force Header */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-500/40 bg-[#0c1426] px-3 py-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-extrabold tracking-wide text-amber-200 sm:text-base">
              MAPA ISOMÉTRICO DA ILHA NEXUS · 20 LOCAIS
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] text-slate-300 sm:inline">
              Descobertos: <strong className="font-mono-num text-amber-300">{discoveredZones.length}/20</strong>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 border border-rose-500/70 bg-rose-600/90 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-500"
            >
              <X className="h-3.5 w-3.5" />
              Fechar
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-amber-500/20 bg-[#0a101d] px-3 py-1.5">
          {(
            [
              ['all', 'Todos (20)'],
              ['campus', 'Campus'],
              ['interior', 'Edifícios'],
              ['combate', 'Combate & Treino'],
              ['natureza', 'Jardins & Floresta'],
              ['cidade', 'Cidade Nexus'],
              ['secreto', 'Subsolo'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`shrink-0 border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                filter === key
                  ? 'border-amber-300 bg-amber-500 text-black'
                  : 'border-amber-500/25 bg-[#12192b] text-slate-300 hover:border-amber-400/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main Split Layout: Illustrated Isometric Island Map + Location Detail Card */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Illustrated Isometric Island Map */}
          <div className="relative min-h-[320px] border-b border-amber-500/25 bg-[#07182b] p-2.5 lg:col-span-7 lg:min-h-[470px] lg:border-r lg:border-b-0">
            <div className="relative h-full min-h-[305px] w-full overflow-hidden border border-sky-400/35 bg-[#0c3b66]">
              {/* Subtle illustrated Tag Force campus aerial artwork layer */}
              <img
                src="/assets/aistudio/file_00000000f7d8820ea4162a269ea3abb8_3583149f.png"
                alt="Ilha da Academia Nexus"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
              />

              {/* Illustrated Isometric Island Terrain, Forest, River, Roads & Miniature Landmarks */}
              <svg
                viewBox="0 0 1000 700"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <radialGradient id="oceanGrad" cx="50%" cy="52%" r="62%">
                    <stop offset="0%" stopColor="#1e6fa8" />
                    <stop offset="68%" stopColor="#0f4470" />
                    <stop offset="100%" stopColor="#082440" />
                  </radialGradient>
                  <linearGradient id="islandGrass" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3c9459" />
                    <stop offset="55%" stopColor="#2d7a47" />
                    <stop offset="100%" stopColor="#1f5c39" />
                  </linearGradient>
                  <linearGradient id="forestCanopy" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#166534" />
                    <stop offset="100%" stopColor="#0b3b22" />
                  </linearGradient>
                  <linearGradient id="cityConcrete" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#475569" />
                    <stop offset="100%" stopColor="#263244" />
                  </linearGradient>
                </defs>

                {/* Stylized Ocean & Shoreline Waves */}
                <rect x="0" y="0" width="1000" height="700" fill="url(#oceanGrad)" opacity="0.82" />
                <ellipse cx="510" cy="365" rx="455" ry="300" fill="#38bdf8" opacity="0.16" />
                <ellipse cx="510" cy="365" rx="430" ry="276" fill="#d4b483" opacity="0.88" />

                {/* Main Isometric Island Mass */}
                <path
                  d="M 110 470 Q 95 290 220 155 Q 370 75 565 88 Q 765 70 895 160 Q 940 280 910 445 Q 860 585 675 615 Q 450 645 245 615 Q 130 575 110 470 Z"
                  fill="url(#islandGrass)"
                  stroke="#f5d59c"
                  strokeWidth="6"
                />

                {/* Northeast Dense 600m Training Forest & Winding River */}
                <path
                  d="M 620 100 Q 820 75 905 165 Q 925 270 830 295 Q 700 280 620 205 Z"
                  fill="url(#forestCanopy)"
                  opacity="0.92"
                />
                <path
                  d="M 855 115 Q 795 170 755 215 Q 705 240 655 235"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.85"
                />

                {/* Southwest Nexus Urban City District */}
                <path
                  d="M 128 490 Q 210 475 345 530 Q 365 610 250 618 Q 145 595 128 490 Z"
                  fill="url(#cityConcrete)"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  opacity="0.92"
                />

                {/* Central Grand Campus Plaza Diamond */}
                <polygon
                  points="500,260 660,365 500,485 340,365"
                  fill="#cbd5e1"
                  opacity="0.34"
                  stroke="#fde68a"
                  strokeWidth="3"
                />

                {/* Colosseum Stadium Ring (East) */}
                <ellipse cx="840" cy="350" rx="54" ry="34" fill="#b91c1c" opacity="0.45" stroke="#fca5a5" strokeWidth="3" />
                {/* Sports Track Oval (Southeast) */}
                <ellipse cx="655" cy="495" rx="64" ry="32" fill="#c2410c" opacity="0.45" stroke="#fed7aa" strokeWidth="2.5" />
                {/* Olympic Pool Rectangle */}
                <rect x="708" y="510" width="64" height="32" rx="6" fill="#0ea5e9" opacity="0.72" stroke="#bae6fd" strokeWidth="2.5" />

                {/* Connecting Paved Campus Pathways */}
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
                        stroke={highlight ? '#fde047' : isSecret ? '#c084fc' : 'rgba(254,243,199,0.52)'}
                        strokeWidth={highlight ? 4.5 : 2.5}
                        strokeDasharray={isSecret ? '8 6' : undefined}
                      />
                    );
                  }),
                )}

                {/* Miniature Stylized Isometric Building Blocks at Each Location */}
                {visibleZones.map((z) => {
                  const cx = z.mapX * 10;
                  const cy = z.mapY * 7;
                  const palette = MINI_BUILDING_SHAPES[z.category];
                  return (
                    <g key={`mini_${z.id}`} transform={`translate(${cx}, ${cy})`}>
                      {/* Drop shadow */}
                      <ellipse cx="0" cy="8" rx="18" ry="8" fill="rgba(0,0,0,0.42)" />
                      {/* Isometric block */}
                      <polygon points="-14,2 0,9 14,2 0,-5" fill={palette.wall} />
                      <polygon points="-14,-6 0,1 14,-6 0,-13" fill={palette.roof} stroke="#0f172a" strokeWidth="1.5" />
                    </g>
                  );
                })}
              </svg>

              {/* Map Legend (Top-Left) */}
              <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-2 border border-amber-400/50 bg-[#08101d]/90 px-2 py-1 text-[10px] text-amber-100">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                <span>Sua Posição</span>
                <span className="text-slate-500">·</span>
                <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
                <span>Selecionado</span>
              </div>

              {/* 20 Interactive Tag Force Location Badges */}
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
                    className={`absolute -translate-x-1/2 -translate-y-1/2 border px-1.5 py-0.5 text-[10px] font-bold shadow-md transition-transform hover:z-30 hover:scale-110 ${
                      isSelected
                        ? 'z-20 border-amber-200 bg-amber-400 text-black shadow-lg'
                        : isHere
                        ? 'z-15 border-emerald-300 bg-emerald-700 text-white'
                        : isGuide
                        ? 'z-10 border-amber-300 bg-amber-900/95 text-amber-100'
                        : 'border-white/35 bg-[#091224]/92 text-slate-100 hover:border-amber-300'
                    }`}
                  >
                    <span className="flex items-center gap-1 whitespace-nowrap">
                      {locked ? (
                        <Lock className="h-2.5 w-2.5 text-rose-400" />
                      ) : (
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: isSelected ? '#000' : isHere ? '#6ee7b7' : z.accentHex }}
                        />
                      )}
                      <span>{z.shortName}</span>
                      {hasMission && (
                        <span className="bg-rose-500 px-1 text-[8px] font-black text-white">!</span>
                      )}
                      {occ > 0 && (
                        <span className={`font-mono-num text-[9px] ${isSelected ? 'text-black/80' : 'text-amber-300'}`}>
                          {occ}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Selected Zone Details + Tag Force Reference Preview + Fast Travel */}
          <div className="flex flex-col justify-between gap-3 bg-[#0a101d] p-3.5 lg:col-span-5">
            <div className="space-y-3">
              <div className="relative h-40 w-full overflow-hidden border border-amber-500/45 bg-black sm:h-48">
                <img
                  src={selected.previewImage}
                  alt={selected.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/25 to-transparent" />
                <div className="absolute top-2 left-2 border border-amber-400/75 bg-black/85 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                  #{String(selected.number).padStart(2, '0')} · {selected.dimensionsLabel}
                </div>
                {selected.id === currentZoneId ? (
                  <div className="absolute top-2 right-2 bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-black">
                    VOCÊ ESTÁ AQUI
                  </div>
                ) : (
                  <div className="absolute top-2 right-2 border border-white/20 bg-black/75 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                    {isLocked ? 'BLOQUEADO' : isDiscovered ? 'DESCOBERTO' : 'NOVO LOCAL'}
                  </div>
                )}
                <div className="absolute right-2.5 bottom-2 left-2.5">
                  <h3 className="font-display text-base font-extrabold text-white">{selected.name}</h3>
                  <p className="text-[11px] text-amber-200/90">{selected.subtitle}</p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{selected.description}</p>

              {/* Connected Locations */}
              <div>
                <div className="mb-1 text-[10px] font-bold tracking-wider text-amber-400 uppercase">
                  Acessos Conectados
                </div>
                <div className="flex flex-wrap gap-1">
                  {selected.connectedZones.map((cid: NexusZoneId) => {
                    const cz = getNexusZone(cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedId(cid)}
                        className="border border-amber-500/35 bg-[#121a2d] px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:border-amber-400"
                      >
                        {cz.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Students in this Zone */}
              <div>
                <div className="mb-1 flex items-center gap-1 text-[10px] font-bold tracking-wider text-amber-400 uppercase">
                  <Users className="h-3 w-3" />
                  Personagens Presentes ({selectedOccupants.length})
                </div>
                {selectedOccupants.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Ambiente tranquilo neste horário.</p>
                ) : (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {selectedOccupants.slice(0, 10).map((p) => (
                      <span
                        key={p.student.id}
                        className="border border-white/15 bg-[#121a2d] px-2 py-0.5 text-[10px] text-slate-200"
                      >
                        {p.student.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {isLocked && selected.unlockRequirement && (
                <div className="border border-rose-500/60 bg-rose-950/40 p-2 text-[11px] text-rose-200">
                  <Lock className="mr-1 inline h-3.5 w-3.5" />
                  <strong>Área Secreta Bloqueada:</strong> {selected.unlockRequirement.hint}
                </div>
              )}
            </div>

            {/* Action Buttons: Guide & Fast Travel */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  onFastTravel(selected.id);
                  onClose();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 bg-amber-500 px-3 py-2 text-xs font-extrabold text-black hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <MapPin className="h-3.5 w-3.5" />
                Ir para {selected.shortName}
              </button>
              <button
                type="button"
                disabled={isLocked || selected.id === currentZoneId}
                onClick={() => {
                  onSetGuide(selected.id);
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 border border-amber-400/70 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
              >
                <Navigation className="h-3.5 w-3.5" />
                Marcar Rota
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. LIBRARY LORE READER MODAL (7 TOPICS + UNLOCKABLE RESTRICTED SECTION)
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden border border-amber-500/50 bg-[#090b12] shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/35 bg-[#101320] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-extrabold text-amber-200">
              ACERVO DA BIBLIOTECA NEXUS (3 ANDARES)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-rose-500/70 bg-rose-600/90 px-2.5 py-1 text-xs font-bold text-white"
          >
            Fechar
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          <div className="flex flex-col gap-1 border-b border-amber-500/25 bg-[#0b0d16] p-2.5 md:col-span-4 md:border-r md:border-b-0">
            {NEXUS_LIBRARY_BOOKS.map((book) => {
              const isSelected = book.id === activeBook.id;
              const isBookLocked = Boolean(book.restricted && !restrictedUnlocked);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveId(book.id)}
                  className={`flex items-center justify-between border px-2.5 py-2 text-left text-xs font-bold ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500 text-black'
                      : 'border-white/10 bg-[#121624] text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <span className="truncate">{book.title}</span>
                  {isBookLocked && <Lock className="ml-1 h-3 w-3 shrink-0 text-rose-400" />}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between gap-4 p-4 md:col-span-8">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
                  {activeBook.restricted ? 'SEÇÃO RESTRITA · NÍVEL 3' : activeBook.category}
                </span>
                <span className="text-[11px] text-amber-300">+{activeBook.xpBonus} XP</span>
              </div>
              <h3 className="font-display text-lg font-extrabold text-amber-100">{activeBook.title}</h3>
              {locked ? (
                <div className="border border-rose-500/50 bg-rose-950/35 p-4 text-xs text-rose-200">
                  <Lock className="mb-2 h-5 w-5 text-rose-400" />
                  <p className="font-bold">Acesso Restrito pela Diretoria Nexus</p>
                  <p className="mt-1 text-rose-200/80">
                    Alcance Rank C ou conclua 2 missões do Modo História para quebrar o selo dourado da Seção Restrita.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  <p className="font-semibold text-amber-100/90">{activeBook.summary}</p>
                  <p>{activeBook.excerpt}</p>
                </div>
              )}
            </div>

            {!locked && (
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-[11px] text-emerald-300">
                  <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                  Estudar este volume concede +Inteligência e +XP
                </span>
                <button
                  type="button"
                  onClick={() => onReadBook(activeBook.title, Boolean(activeBook.restricted))}
                  className="bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold text-black hover:bg-amber-400"
                >
                  Registrar Estudo (+XP)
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
// 4. ANDROID GRAPHICS, FPS CAP, WEATHER, AUDIO & ZOOM POPOVER
// ============================================================================
interface CampusSettingsPopoverProps {
  open: boolean;
  weather: WeatherCondition;
  graphicsPreset: CampusGraphicsPreset;
  maxFps: MaxFpsOption;
  ambientEnabled: boolean;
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
  ambientEnabled,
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
        className={`flex items-center gap-1 border px-2 py-1 text-[10px] font-bold whitespace-nowrap ${
          open
            ? 'border-amber-400 bg-amber-500 text-black'
            : 'border-amber-500/45 bg-[#08101c]/94 text-amber-200 hover:border-amber-400'
        }`}
      >
        <Settings className="h-3 w-3" />
        <WeatherIcon className="h-3 w-3" />
        <span>
          {GRAPHICS_PRESET_CONFIG[graphicsPreset].label} · {maxFps}fps
        </span>
      </button>

      {open && (
        <div className="absolute top-8 left-0 z-40 w-64 space-y-3 border border-amber-500/60 bg-[#090d18]/97 p-3 text-xs shadow-2xl">
          {/* Android Graphics Presets */}
          <div>
            <div className="mb-1.5 font-bold text-amber-300">Gráficos Android (LOD & Sombras)</div>
            <div className="grid grid-cols-4 gap-1">
              {(['baixo', 'medio', 'alto', 'ultra'] as CampusGraphicsPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChangeGraphics(p)}
                  className={`border py-1 text-[10px] font-extrabold ${
                    graphicsPreset === p
                      ? 'border-amber-300 bg-amber-500 text-black'
                      : 'border-white/15 bg-[#121829] text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {GRAPHICS_PRESET_CONFIG[p].label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-slate-400">{GRAPHICS_PRESET_CONFIG[graphicsPreset].description}</p>
          </div>

          {/* FPS Cap (30 / 60 FPS for Android Battery & Stability) */}
          <div>
            <div className="mb-1 flex items-center gap-1 font-bold text-amber-300">
              <Gauge className="h-3 w-3" />
              Limite de FPS
            </div>
            <div className="grid grid-cols-2 gap-1">
              {([30, 60] as MaxFpsOption[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onChangeMaxFps(fps)}
                  className={`border py-1 font-mono-num text-[10px] font-extrabold ${
                    maxFps === fps
                      ? 'border-emerald-300 bg-emerald-500 text-black'
                      : 'border-white/15 bg-[#121829] text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {fps} FPS {fps === 30 ? '(Economia)' : '(Fluido)'}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Weather */}
          <div>
            <div className="mb-1.5 font-bold text-amber-300">Clima Dinâmico</div>
            <div className="grid grid-cols-3 gap-1">
              {(['limpo', 'nublado', 'chuva', 'tempestade', 'neblina'] as WeatherCondition[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChangeWeather(w)}
                  className={`border px-1.5 py-1 text-[10px] font-bold ${
                    weather === w
                      ? 'border-amber-300 bg-amber-500 text-black'
                      : 'border-white/15 bg-[#121829] text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {WEATHER_LABELS[w].label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio & Isometric Camera Zoom */}
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={onToggleAmbient}
              className={`flex items-center gap-1 border px-2 py-1 text-[10px] font-bold ${
                ambientEnabled
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-[#121829] text-slate-400'
              }`}
            >
              {ambientEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Som Ambiente
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onZoomCamera(-1.1)}
                title="Aproximar câmera isométrica"
                className="border border-amber-500/40 bg-[#121829] p-1 text-amber-200 hover:border-amber-300"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomCamera(1.1)}
                title="Afastar câmera isométrica"
                className="border border-amber-500/40 bg-[#121829] p-1 text-amber-200 hover:border-amber-300"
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
