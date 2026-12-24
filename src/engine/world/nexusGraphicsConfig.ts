import type { CampusGraphicsPreset } from '../../data/nexusWorldCatalog';

export type MaxFpsOption = 30 | 60 | 90 | 120;
export type TextureQualityLevel = 'baixa' | 'media' | 'alta';
export type ShadowQualityLevel = 'desligada' | 'baixa' | 'media' | 'alta';
export type AmbientOcclusionMode = 'desligado' | 'pre_calculado' | 'dinamico';
export type ReflectionQualityLevel = 'desligado' | 'basico' | 'alto';
export type WaterQualityLevel = 'baixa' | 'media' | 'alta';

export interface NexusGraphicsSettings {
  preset: CampusGraphicsPreset;
  /** Render resolution multiplier (0.5 .. 1.0) applied on top of devicePixelRatio cap */
  renderScale: number;
  /** Overall scene brightness multiplier (0.70 .. 1.30, default 1.0) */
  brightness: number;
  /** ACESFilmic toneMappingExposure (0.50 .. 1.25, default 0.85) */
  exposure: number;
  /** Localized atmospheric fog toggle (forest, basement, misty weather only) */
  fogEnabled: boolean;
  textureQuality: TextureQualityLevel;
  shadowQuality: ShadowQualityLevel;
  ambientOcclusion: AmbientOcclusionMode;
  celShading: boolean;
  bloom: boolean;
  /** UnrealBloomPass strength (0.0 .. 0.40, default 0.12) */
  bloomIntensity: number;
  reflections: ReflectionQualityLevel;
  /** Far clip distance in meters (60 .. 260) */
  viewDistance: number;
  /** 0.25 .. 1.0 multiplier for instanced trees/bushes/petals */
  vegetationDensity: number;
  /** 4 .. 20 maximum rendered NPCs simultaneously */
  maxVisibleNpcs: number;
  waterQuality: WaterQualityLevel;
  antialias: boolean;
  maxFps: MaxFpsOption;
  autoAdjust: boolean;
}

export const NEXUS_GRAPHICS_STORAGE_KEY = 'academia_nexus_world_graphics_v3';

export const GRAPHICS_PRESETS_2_0: Record<CampusGraphicsPreset, NexusGraphicsSettings> = {
  baixo: {
    preset: 'baixo',
    renderScale: 0.7,
    brightness: 1.0,
    exposure: 0.85,
    fogEnabled: false,
    textureQuality: 'baixa',
    shadowQuality: 'desligada',
    ambientOcclusion: 'desligado',
    celShading: true,
    bloom: false,
    bloomIntensity: 0.12,
    reflections: 'desligado',
    viewDistance: 135,
    vegetationDensity: 0.4,
    maxVisibleNpcs: 6,
    waterQuality: 'baixa',
    antialias: false,
    maxFps: 30,
    autoAdjust: false,
  },
  medio: {
    preset: 'medio',
    renderScale: 0.85,
    brightness: 1.0,
    exposure: 0.85,
    fogEnabled: true,
    textureQuality: 'media',
    shadowQuality: 'baixa',
    ambientOcclusion: 'pre_calculado',
    celShading: true,
    bloom: false,
    bloomIntensity: 0.12,
    reflections: 'basico',
    viewDistance: 175,
    vegetationDensity: 0.68,
    maxVisibleNpcs: 10,
    waterQuality: 'media',
    antialias: true,
    maxFps: 60,
    autoAdjust: false,
  },
  alto: {
    preset: 'alto',
    renderScale: 0.94,
    brightness: 1.0,
    exposure: 0.85,
    fogEnabled: true,
    textureQuality: 'alta',
    shadowQuality: 'media',
    ambientOcclusion: 'pre_calculado',
    celShading: true,
    bloom: true,
    bloomIntensity: 0.12,
    reflections: 'alto',
    viewDistance: 215,
    vegetationDensity: 0.88,
    maxVisibleNpcs: 14,
    waterQuality: 'alta',
    antialias: true,
    maxFps: 60,
    autoAdjust: false,
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.0,
    brightness: 1.0,
    exposure: 0.85,
    fogEnabled: true,
    textureQuality: 'alta',
    shadowQuality: 'alta',
    ambientOcclusion: 'dinamico',
    celShading: true,
    bloom: true,
    bloomIntensity: 0.12,
    reflections: 'alto',
    viewDistance: 260,
    vegetationDensity: 1.0,
    maxVisibleNpcs: 20,
    waterQuality: 'alta',
    antialias: true,
    maxFps: 90,
    autoAdjust: false,
  },
};

export const PRESET_META: Record<
  CampusGraphicsPreset,
  { label: string; summary: string }
> = {
  baixo: {
    label: 'Baixo',
    summary: 'Máximo desempenho em celulares Android básicos (sem sombras dinâmicas nem pós-processamento).',
  },
  medio: {
    label: 'Médio',
    summary: 'Equilíbrio ideal para Android: iluminação natural, sombras leves, AO pré-calculado e cores vivas.',
  },
  alto: {
    label: 'Alto',
    summary: 'Cel shading nítido, sombras 1024px, Bloom calibrado (0.12) para poderes/energias e água animada.',
  },
  ultra: {
    label: 'Ultra',
    summary: 'Fidelidade máxima com AO dinâmico suave, sombras 2048px, Bloom calibrado e até 20 NPCs.',
  },
};

export function getPresetSettings(preset: CampusGraphicsPreset): NexusGraphicsSettings {
  return { ...GRAPHICS_PRESETS_2_0[preset] };
}

export function getDefaultGraphicsSettings(
  fallbackPreset: CampusGraphicsPreset = 'medio',
): NexusGraphicsSettings {
  return getPresetSettings(fallbackPreset);
}

export function sanitizeGraphicsSettings(
  raw: Partial<NexusGraphicsSettings> | null | undefined,
  fallbackPreset: CampusGraphicsPreset = 'medio',
): NexusGraphicsSettings {
  const preset: CampusGraphicsPreset =
    raw?.preset && raw.preset in GRAPHICS_PRESETS_2_0 ? raw.preset : fallbackPreset;
  const base = GRAPHICS_PRESETS_2_0[preset];
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const validFps: MaxFpsOption[] = [30, 60, 90, 120];
  const maxFps: MaxFpsOption = validFps.includes(raw?.maxFps as MaxFpsOption)
    ? (raw?.maxFps as MaxFpsOption)
    : base.maxFps;

  return {
    preset,
    renderScale:
      typeof raw?.renderScale === 'number' ? clamp(raw.renderScale, 0.5, 1.0) : base.renderScale,
    brightness:
      typeof raw?.brightness === 'number' ? clamp(raw.brightness, 0.7, 1.3) : base.brightness,
    exposure:
      typeof raw?.exposure === 'number' ? clamp(raw.exposure, 0.5, 1.25) : base.exposure,
    fogEnabled: typeof raw?.fogEnabled === 'boolean' ? raw.fogEnabled : base.fogEnabled,
    textureQuality:
      raw?.textureQuality === 'baixa' || raw?.textureQuality === 'media' || raw?.textureQuality === 'alta'
        ? raw.textureQuality
        : base.textureQuality,
    shadowQuality:
      raw?.shadowQuality === 'desligada' ||
      raw?.shadowQuality === 'baixa' ||
      raw?.shadowQuality === 'media' ||
      raw?.shadowQuality === 'alta'
        ? raw.shadowQuality
        : base.shadowQuality,
    ambientOcclusion:
      raw?.ambientOcclusion === 'desligado' ||
      raw?.ambientOcclusion === 'pre_calculado' ||
      raw?.ambientOcclusion === 'dinamico'
        ? raw.ambientOcclusion
        : base.ambientOcclusion,
    celShading: typeof raw?.celShading === 'boolean' ? raw.celShading : base.celShading,
    bloom: typeof raw?.bloom === 'boolean' ? raw.bloom : base.bloom,
    bloomIntensity:
      typeof raw?.bloomIntensity === 'number'
        ? clamp(raw.bloomIntensity, 0.0, 0.4)
        : base.bloomIntensity,
    reflections:
      raw?.reflections === 'desligado' || raw?.reflections === 'basico' || raw?.reflections === 'alto'
        ? raw.reflections
        : base.reflections,
    viewDistance:
      typeof raw?.viewDistance === 'number' ? clamp(raw.viewDistance, 60, 260) : base.viewDistance,
    vegetationDensity:
      typeof raw?.vegetationDensity === 'number'
        ? clamp(raw.vegetationDensity, 0.25, 1.0)
        : base.vegetationDensity,
    maxVisibleNpcs:
      typeof raw?.maxVisibleNpcs === 'number'
        ? Math.round(clamp(raw.maxVisibleNpcs, 4, 20))
        : base.maxVisibleNpcs,
    waterQuality:
      raw?.waterQuality === 'baixa' || raw?.waterQuality === 'media' || raw?.waterQuality === 'alta'
        ? raw.waterQuality
        : base.waterQuality,
    antialias: typeof raw?.antialias === 'boolean' ? raw.antialias : base.antialias,
    maxFps,
    autoAdjust: typeof raw?.autoAdjust === 'boolean' ? raw.autoAdjust : base.autoAdjust,
  };
}

export function loadNexusGraphicsSettings(
  fallbackPreset: CampusGraphicsPreset = 'medio',
): NexusGraphicsSettings {
  try {
    const raw = window.localStorage.getItem(NEXUS_GRAPHICS_STORAGE_KEY);
    if (!raw) return getPresetSettings(fallbackPreset);
    return sanitizeGraphicsSettings(JSON.parse(raw), fallbackPreset);
  } catch {
    return getPresetSettings(fallbackPreset);
  }
}

export function saveNexusGraphicsSettings(settings: NexusGraphicsSettings): void {
  try {
    window.localStorage.setItem(NEXUS_GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors in restricted webviews
  }
}

export interface HardwareCapabilityReport {
  isMobile: boolean;
  isSoftwareGl: boolean;
  cores: number;
  deviceMemoryGb: number;
  rendererName: string;
  recommendedPreset: CampusGraphicsPreset;
}

export function detectHardwareCapabilities(): HardwareCapabilityReport {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory || 4)
      : 4;

  let rendererName = 'WebGL';
  let isSoftwareGl = false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'WebGL');
        isSoftwareGl = /SwiftShader|llvmpipe|Software|Basic Render|Mesa OffScreen/i.test(rendererName);
      }
    }
  } catch {
    // ignore
  }

  let recommendedPreset: CampusGraphicsPreset = 'medio';
  if (isSoftwareGl) {
    recommendedPreset = 'baixo';
  } else if (isMobile) {
    if (cores >= 8 && deviceMemoryGb >= 6) recommendedPreset = 'alto';
    else if (cores >= 6 && deviceMemoryGb >= 4) recommendedPreset = 'medio';
    else recommendedPreset = 'baixo';
  } else {
    if (cores >= 8 && deviceMemoryGb >= 8) recommendedPreset = 'ultra';
    else if (cores >= 4 && deviceMemoryGb >= 4) recommendedPreset = 'alto';
    else recommendedPreset = 'medio';
  }

  return {
    isMobile,
    isSoftwareGl,
    cores,
    deviceMemoryGb,
    rendererName,
    recommendedPreset,
  };
}

export function detectRecommendedGraphicsSettings(): {
  settings: NexusGraphicsSettings;
  report: HardwareCapabilityReport;
} {
  const report = detectHardwareCapabilities();
  const base = getPresetSettings(report.recommendedPreset);
  if (report.isSoftwareGl) {
    base.bloom = false;
    base.ambientOcclusion = 'desligado';
    base.shadowQuality = 'desligada';
    base.maxFps = 30;
  }
  return { settings: base, report };
}

/**
 * Lightweight rolling FPS sampler used for the graphics panel readout and optional auto-adjust.
 */
export class NexusFpsMonitor {
  private samples: number[] = [];
  private maxSamples = 40;
  private lastAutoAdjustAt = 0;
  public currentFps = 60;
  public avgFrameMs = 16.6;

  public pushFrameDelta(dtSec: number): void {
    if (dtSec <= 0.0005 || dtSec > 1.0) return;
    this.samples.push(dtSec);
    if (this.samples.length > this.maxSamples) this.samples.shift();
    let sum = 0;
    for (let i = 0; i < this.samples.length; i++) sum += this.samples[i];
    const avg = sum / this.samples.length;
    this.avgFrameMs = avg * 1000;
    this.currentFps = Math.max(1, Math.min(240, Math.round(1 / avg)));
  }

  /**
   * Returns a lower/higher preset suggestion when autoAdjust is enabled and FPS deviates for > 5 seconds.
   */
  public evaluateAutoAdjust(
    nowMs: number,
    current: NexusGraphicsSettings,
    isSoftwareGl: boolean,
  ): CampusGraphicsPreset | null {
    if (!current.autoAdjust || isSoftwareGl || this.samples.length < 30) return null;
    if (nowMs - this.lastAutoAdjustAt < 5500) return null;

    const order: CampusGraphicsPreset[] = ['baixo', 'medio', 'alto', 'ultra'];
    const idx = order.indexOf(current.preset);
    const targetLow = Math.min(24, current.maxFps * 0.65);

    if (this.currentFps < targetLow && idx > 0) {
      this.lastAutoAdjustAt = nowMs;
      return order[idx - 1];
    }
    if (this.currentFps >= current.maxFps - 3 && this.avgFrameMs < 11.5 && idx < order.length - 1) {
      this.lastAutoAdjustAt = nowMs;
      return order[idx + 1];
    }
    return null;
  }
}
