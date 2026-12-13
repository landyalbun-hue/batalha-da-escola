import React, { useMemo } from 'react';
import { ArenaId } from '../../types/game';
import { isCompactMobileViewport } from './vsData';

type ParticleStyleKind = 'rise' | 'fall' | 'pulse' | 'neon';

interface ArenaParticlePreset {
  kind: ParticleStyleKind;
  colors: string[];
  count: number;
  shape: 'dot' | 'petal' | 'shard' | 'streak';
}

const ARENA_PARTICLE_PRESETS: Record<ArenaId, ArenaParticlePreset> = {
  vulcao_ilha: {
    kind: 'rise',
    colors: ['#ff5500', '#ff9900', '#ffd166'],
    count: 20,
    shape: 'dot',
  },
  floresta_ilha: {
    kind: 'pulse',
    colors: ['#4ade80', '#bef264', '#fde047'],
    count: 18,
    shape: 'petal',
  },
  dimensao_vazio: {
    kind: 'pulse',
    colors: ['#c026d3', '#a855f7', '#e879f9'],
    count: 20,
    shape: 'shard',
  },
  cidade_clandestina: {
    kind: 'neon',
    colors: ['#ec4899', '#00e5ff', '#f43f5e'],
    count: 16,
    shape: 'streak',
  },
  subterranean_ruins: {
    kind: 'rise',
    colors: ['#2dd4bf', '#5eead4', '#38bdf8'],
    count: 18,
    shape: 'shard',
  },
  grand_tournament: {
    kind: 'rise',
    colors: ['#f59e0b', '#fde047', '#ffffff'],
    count: 18,
    shape: 'dot',
  },
  super_torneio: {
    kind: 'rise',
    colors: ['#facc15', '#38bdf8', '#fde047'],
    count: 20,
    shape: 'shard',
  },
  patio_escola: {
    kind: 'fall',
    colors: ['#f9a8d4', '#fbcfe8', '#f472b6'],
    count: 18,
    shape: 'petal',
  },
  campus_externo: {
    kind: 'fall',
    colors: ['#fbcfe8', '#86efac', '#fde68a'],
    count: 14,
    shape: 'petal',
  },
  industrial: {
    kind: 'rise',
    colors: ['#38bdf8', '#fb923c', '#bae6fd'],
    count: 14,
    shape: 'dot',
  },
  rooftop_academy: {
    kind: 'rise',
    colors: ['#fb923c', '#fde68a', '#f97316'],
    count: 14,
    shape: 'dot',
  },
  cidade_metropole: {
    kind: 'pulse',
    colors: ['#38bdf8', '#e0f2fe', '#facc15'],
    count: 14,
    shape: 'dot',
  },
  cidade_destruida: {
    kind: 'rise',
    colors: ['#f97316', '#ef4444', '#fca5a5'],
    count: 18,
    shape: 'dot',
  },
  campo_treinamento: {
    kind: 'rise',
    colors: ['#38bdf8', '#60a5fa', '#e0f2fe'],
    count: 14,
    shape: 'shard',
  },
};

interface VsArenaParticlesProps {
  arenaId: ArenaId;
}

export const VsArenaParticles: React.FC<VsArenaParticlesProps> = ({ arenaId }) => {
  const preset = ARENA_PARTICLE_PRESETS[arenaId] || ARENA_PARTICLE_PRESETS.grand_tournament;
  const isMobile = isCompactMobileViewport();
  const particleCount = isMobile ? Math.min(6, preset.count) : preset.count;

  const particles = useMemo(() => {
    return Array.from({ length: particleCount }, (_, idx) => {
      const seed = (idx * 37 + arenaId.length * 13) % 100;
      const color = preset.colors[idx % preset.colors.length];
      const left = `${4 + ((idx * 19 + seed) % 92)}%`;
      const top =
        preset.kind === 'rise'
          ? `${58 + ((idx * 13) % 40)}%`
          : preset.kind === 'fall'
            ? `${(idx * 9) % 34}%`
            : `${10 + ((idx * 17 + seed) % 78)}%`;
      const duration = `${3.2 + (idx % 5) * 0.85}s`;
      const delay = `${-((idx * 0.48) % 3.6)}s`;
      const driftX = `${((idx % 2 === 0 ? 1 : -1) * (14 + (idx % 4) * 10))}px`;
      const size =
        preset.shape === 'streak'
          ? 2
          : preset.shape === 'petal'
            ? 6 + (idx % 3) * 2
            : preset.shape === 'shard'
              ? 4 + (idx % 3) * 2
              : 3 + (idx % 3) * 1.5;

      return { idx, color, left, top, duration, delay, driftX, size };
    });
  }, [arenaId, preset, particleCount]);

  const animationName =
    preset.kind === 'rise'
      ? 'vsParticleRise'
      : preset.kind === 'fall'
        ? 'vsParticleFall'
        : preset.kind === 'neon'
          ? 'vsParticleFall'
          : 'vsParticlePulse';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
    >
      {particles.map((p) => {
        const shapeStyle: React.CSSProperties =
          preset.shape === 'petal'
            ? {
                width: `${p.size}px`,
                height: `${Math.round(p.size * 0.62)}px`,
                borderRadius: '70% 30% 70% 30%',
              }
            : preset.shape === 'shard'
              ? {
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  borderRadius: '1px',
                  transform: 'rotate(45deg)',
                }
              : preset.shape === 'streak'
                ? {
                    width: '2px',
                    height: `${24 + (p.idx % 3) * 14}px`,
                    borderRadius: '9999px',
                  }
                : {
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    borderRadius: '9999px',
                  };

        return (
          <span
            key={`${arenaId}-p-${p.idx}`}
            className="absolute"
            style={
              {
                left: p.left,
                top: p.top,
                backgroundColor: p.color,
                boxShadow: isMobile
                  ? undefined
                  : `0 0 ${preset.shape === 'streak' ? 10 : 8}px ${p.color}`,
                animation: `${animationName} ${p.duration} linear ${p.delay} infinite`,
                '--drift-x': p.driftX,
                ...shapeStyle,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
};
