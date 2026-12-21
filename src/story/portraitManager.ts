import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { getCharacterPortraitDataUrl } from '../utils/characterPortrait';
import { isPrimordialDemonId } from '../engine/primordialDemonsData';
import { getPrimordialDemonPortraitDataUrl } from '../utils/primordialPortraits';
import { getStudentMeta } from './studentPersonalities';
import {
  ROMANCE_EXPRESSIONS,
  RelationshipRecord,
  RomanceExpression,
  VnExpression,
  VnLine,
} from './storyTypes';

/**
 * Official transparent individual anime portraits for VX (Jonathan).
 * Never uses the chibi sprite as a dialogue portrait.
 */
const VX_INDIVIDUAL_PORTRAITS: Partial<Record<VnExpression, string>> = {
  neutro: '/assets/story/characters/vx/portraits/neutral.png',
  feliz: '/assets/story/characters/vx/portraits/happy.png',
  surpreso: '/assets/story/characters/vx/portraits/surprised.png',
  irritado: '/assets/story/characters/vx/portraits/angry.png',
  entediado: '/assets/story/characters/vx/portraits/bored.png',
  confiante: '/assets/story/characters/vx/portraits/confident.png',
  determinado: '/assets/story/characters/vx/portraits/determined.png',
  assustado: '/assets/story/characters/vx/portraits/scared.png',
  triste: '/assets/story/characters/vx/portraits/sad.png',
  ameacador: '/assets/story/characters/vx/portraits/angry.png',
  furioso: '/assets/story/characters/vx/portraits/angry.png',
  ferido: '/assets/story/characters/vx/portraits/scared.png',
};

/**
 * Official 15-expression sheet (5 cols x 3 rows) uploaded for Nexus Rework:
 * Row 1: Neutro, Confiante, Sorriso Cruel, Sério, Determinado
 * Row 2: Irritado, Furioso, Surpreso, Desprezo, Provocador
 * Row 3: Dolorido, Ferido, Rindo, Concentrado, Supremo
 */
const NEXUS_EXPRESSION_SHEET_URL = '/assets/aistudio/file_0000000039a8820ea4408ae4071d8bcd_dfc8479f.png';

export interface ResolvedVnPortrait {
  imageUrl: string;
  isSheetSlice: boolean;
  isTransparentCutout?: boolean;
  /** CSS backgroundPosition when isSheetSlice === true */
  sheetPos?: string;
  sheetSize?: string;
  /** True when a dedicated expression PNG exists */
  hasDedicatedAsset: boolean;
  /** Expected drop-in file path for external VN packs */
  expectedAssetPath: string;
  expressionLabel: string;
  moodAccentHex: string;
  filterCss: string;
  blushLevel: number; // 0..1
  auraType: 'none' | 'warm' | 'crimson' | 'blue' | 'pink' | 'gold' | 'violet';
}

export const EXPRESSION_META: Record<
  VnExpression,
  {
    label: string;
    accentHex: string;
    filterCss: string;
    blushLevel: number;
    auraType: ResolvedVnPortrait['auraType'];
  }
> = {
  neutro: { label: 'Neutro', accentHex: '#d4af37', filterCss: 'none', blushLevel: 0, auraType: 'none' },
  feliz: { label: 'Feliz', accentHex: '#fbbf24', filterCss: 'brightness(1.06) saturate(1.08)', blushLevel: 0.12, auraType: 'warm' },
  irritado: { label: 'Irritado', accentHex: '#ef4444', filterCss: 'contrast(1.12) saturate(1.15)', blushLevel: 0, auraType: 'crimson' },
  triste: { label: 'Triste', accentHex: '#60a5fa', filterCss: 'saturate(0.75) brightness(0.92)', blushLevel: 0, auraType: 'blue' },
  surpreso: { label: 'Surpreso', accentHex: '#38bdf8', filterCss: 'brightness(1.08) contrast(1.04)', blushLevel: 0, auraType: 'gold' },
  assustado: { label: 'Assustado', accentHex: '#818cf8', filterCss: 'saturate(0.72) contrast(1.08) brightness(0.94)', blushLevel: 0, auraType: 'violet' },
  confiante: { label: 'Confiante', accentHex: '#f59e0b', filterCss: 'contrast(1.06) saturate(1.06)', blushLevel: 0, auraType: 'gold' },
  determinado: { label: 'Determinado', accentHex: '#f97316', filterCss: 'contrast(1.1) saturate(1.12)', blushLevel: 0, auraType: 'gold' },
  entediado: { label: 'Entediado', accentHex: '#94a3b8', filterCss: 'saturate(0.84) brightness(0.95)', blushLevel: 0, auraType: 'none' },
  ameacador: { label: 'Ameaçador', accentHex: '#dc2626', filterCss: 'contrast(1.14) saturate(1.18)', blushLevel: 0, auraType: 'crimson' },
  furioso: { label: 'Furioso', accentHex: '#ef4444', filterCss: 'contrast(1.18) saturate(1.25)', blushLevel: 0, auraType: 'crimson' },
  ferido: { label: 'Ferido', accentHex: '#991b1b', filterCss: 'saturate(0.82) contrast(1.08)', blushLevel: 0, auraType: 'crimson' },
  apaixonada: { label: 'Apaixonada', accentHex: '#f472b6', filterCss: 'brightness(1.07) saturate(1.12)', blushLevel: 0.82, auraType: 'pink' },
  corada: { label: 'Corada', accentHex: '#fb7185', filterCss: 'brightness(1.04) saturate(1.1)', blushLevel: 0.9, auraType: 'pink' },
  timida: { label: 'Tímida', accentHex: '#f9a8d4', filterCss: 'brightness(1.02) saturate(1.04)', blushLevel: 0.65, auraType: 'pink' },
  enciumada: { label: 'Enciumada', accentHex: '#e11d48', filterCss: 'contrast(1.08) saturate(1.1)', blushLevel: 0.45, auraType: 'crimson' },
  emocionada: { label: 'Emocionada', accentHex: '#f472b6', filterCss: 'brightness(1.08) saturate(1.08)', blushLevel: 0.55, auraType: 'warm' },
  carinhosa: { label: 'Carinhosa', accentHex: '#fda4af', filterCss: 'brightness(1.06) saturate(1.08)', blushLevel: 0.5, auraType: 'pink' },
};

const NEXUS_SHEET_CELLS: Partial<Record<VnExpression, { pos: string; size: string }>> = {
  neutro: { pos: '0% 1%', size: '500% 342%' },
  confiante: { pos: '25% 1%', size: '500% 342%' },
  determinado: { pos: '100% 1%', size: '500% 342%' },
  irritado: { pos: '0% 47%', size: '500% 342%' },
  furioso: { pos: '25% 47%', size: '500% 342%' },
  surpreso: { pos: '50% 47%', size: '500% 342%' },
  entediado: { pos: '75% 47%', size: '500% 342%' },
  triste: { pos: '75% 47%', size: '500% 342%' },
  assustado: { pos: '0% 93%', size: '500% 342%' },
  ferido: { pos: '25% 93%', size: '500% 342%' },
  feliz: { pos: '50% 93%', size: '500% 342%' },
  ameacador: { pos: '100% 93%', size: '500% 342%' },
};

// Bounded LRU cache (max 24 entries) for Android memory optimization
const MAX_CACHE_ENTRIES = 24;
const availabilityCache = new Map<string, boolean>();
const preloadedImages = new Map<string, HTMLImageElement>();

function touchLruImage(url: string, img: HTMLImageElement) {
  if (preloadedImages.has(url)) {
    preloadedImages.delete(url);
  }
  preloadedImages.set(url, img);
  while (preloadedImages.size > MAX_CACHE_ENTRIES) {
    const oldestKey = preloadedImages.keys().next().value;
    if (oldestKey) preloadedImages.delete(oldestKey);
    else break;
  }
}

export function getExpectedExpressionPath(studentId: string, expression: VnExpression): string {
  const meta = getStudentMeta(studentId);
  const isRomance = (ROMANCE_EXPRESSIONS as string[]).includes(expression);
  if (isRomance) {
    return `/assets/visual_novel/personagens/${meta.folderName}/romance/${expression}.png`;
  }
  return `/assets/visual_novel/personagens/${meta.folderName}/${expression}.png`;
}

export function probeExternalExpressionAsset(
  studentId: string,
  expression: VnExpression,
  onReady?: () => void,
): boolean {
  if (studentId === 'vx') return true;
  const url = getExpectedExpressionPath(studentId, expression);
  if (availabilityCache.has(url)) {
    return availabilityCache.get(url) === true;
  }
  availabilityCache.set(url, false);
  if (typeof window !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      availabilityCache.set(url, true);
      touchLruImage(url, img);
      onReady?.();
    };
    img.onerror = () => {
      availabilityCache.set(url, false);
    };
    img.src = url;
  }
  return false;
}

export function clearPortraitCache(): void {
  preloadedImages.clear();
}

/**
 * Automatic Expression Resolver:
 * 1. Explicit expression defined on the dialogue line ALWAYS has highest priority.
 * 2. For dynamic lines without an explicit tag, evaluates speech content, punctuation,
 *    character personality, and relationship state.
 * 3. Safely falls back to 'neutro' when no strong signal is present.
 */
export function resolveDynamicExpression(
  line: VnLine | null,
  speaker: StudentRecord | null,
  relationship?: RelationshipRecord,
): VnExpression {
  if (!line) return 'neutro';
  if (line.expression) return line.expression;

  const text = (line.text || '').toLowerCase();

  // Bored / bureaucratic / tedious topics
  if (/relat[oó]rio|burocracia|chato|t[eé]dio|entediad|escrit[oó]rio|s[eé]rio\.\.\.|tanto faz|boceja/.test(text)) {
    return 'entediado';
  }
  // Surprise / unexpected twists
  if (/\?!|surpresa|ningu[eé]m me avisou|imposs[ií]vel|como assim|espera a[ií]|o qu[eê]\?|inacredit[aá]vel/.test(text)) {
    return 'surpreso';
  }
  // Irritation / provocation / rivalry tension
  if (/testar meu pr[oó]ximo golpe|chega|idiota|irritad|med[ií]ocre|calado|basta|pare com isso|raiva|odeio/.test(text)) {
    return 'irritado';
  }
  // Fear / danger / warning
  if (/cuidado|perigo|socorro|medo|assust|ferid|emboscada|armadilha/.test(text)) {
    return 'assustado';
  }
  // Sadness / defeat / regret
  if (/desculp|triste|perdi|derrota|saudade|lament|infelizmente/.test(text)) {
    return 'triste';
  }
  // Determination / battle focus
  if (/vamos com tudo|n[aã]o vou recuar|treinar duro|superar|determinad|miss[aã]o|torneio|foco total/.test(text)) {
    return 'determinado';
  }
  // Confidence / teasing / strategic assurance
  if (/subestimando|f[aá]cil|garanto|pode deixar|relaxa|claro que|eu sei|v[aã]o cair|melhor/.test(text)) {
    return 'confiante';
  }
  // Happiness / celebration / friendliness
  if (/haha|obrigad|parab[eé]ns|incr[ií]vel|gostei|bom trabalho|[oó]timo|feliz|sorri|legal|boa!/.test(text)) {
    return 'feliz';
  }

  // Fallback guided gently by relationship / personality
  if (relationship) {
    if (relationship.amizade <= -20) return 'irritado';
    if (relationship.amizade >= 65 && speaker) return 'feliz';
  }
  return 'neutro';
}

export function resolveVnPortrait(
  student: StudentRecord,
  expression: VnExpression = 'neutro',
): ResolvedVnPortrait {
  const meta = getStudentMeta(student.id);
  const safeExpr: VnExpression =
    !meta.romanceEligible && (ROMANCE_EXPRESSIONS as string[]).includes(expression)
      ? 'feliz'
      : expression;
  const info = EXPRESSION_META[safeExpr] || EXPRESSION_META.neutro;
  const expectedPath = getExpectedExpressionPath(student.id, safeExpr);

  // VX uses his 9 dedicated individual transparent anime portraits!
  if (student.id === 'vx') {
    const vxUrl = VX_INDIVIDUAL_PORTRAITS[safeExpr] || VX_INDIVIDUAL_PORTRAITS.neutro!;
    return {
      imageUrl: vxUrl,
      isSheetSlice: false,
      isTransparentCutout: true,
      hasDedicatedAsset: true,
      expectedAssetPath: vxUrl,
      expressionLabel: info.label,
      moodAccentHex: info.accentHex,
      filterCss: 'none',
      blushLevel: 0,
      auraType: info.auraType,
    };
  }

  const hasDedicated = availabilityCache.get(expectedPath) === true;
  if (hasDedicated) {
    return {
      imageUrl: expectedPath,
      isSheetSlice: false,
      hasDedicatedAsset: true,
      expectedAssetPath: expectedPath,
      expressionLabel: info.label,
      moodAccentHex: info.accentHex,
      filterCss: 'none',
      blushLevel: 0,
      auraType: info.auraType,
    };
  }

  // Nexus Rework has an official 15-expression sheet
  if (student.id === 'nexus') {
    const cell = NEXUS_SHEET_CELLS[safeExpr] || NEXUS_SHEET_CELLS.neutro!;
    return {
      imageUrl: NEXUS_EXPRESSION_SHEET_URL,
      isSheetSlice: true,
      sheetPos: cell.pos,
      sheetSize: cell.size,
      hasDedicatedAsset: true,
      expectedAssetPath: expectedPath,
      expressionLabel: info.label,
      moodAccentHex: info.accentHex,
      filterCss: 'none',
      blushLevel: 0,
      auraType: info.auraType,
    };
  }

  // Other 6 Primordial Demons retain their dynamic procedural 8-expression portraits
  if (isPrimordialDemonId(student.id)) {
    const demonExprUrl = getPrimordialDemonPortraitDataUrl(student.id, safeExpr);
    if (demonExprUrl) {
      return {
        imageUrl: demonExprUrl,
        isSheetSlice: false,
        hasDedicatedAsset: true,
        expectedAssetPath: expectedPath,
        expressionLabel: info.label,
        moodAccentHex: info.accentHex,
        filterCss: 'none',
        blushLevel: 0,
        auraType: info.auraType,
      };
    }
  }

  const officialUrl = getCharacterPortraitDataUrl(student, getPowerById(student.powerId));
  return {
    imageUrl: officialUrl,
    isSheetSlice: false,
    hasDedicatedAsset: false,
    expectedAssetPath: expectedPath,
    expressionLabel: info.label,
    moodAccentHex: info.accentHex,
    filterCss: info.filterCss,
    blushLevel: info.blushLevel,
    auraType: info.auraType,
  };
}

export function isRomanceExpression(expr?: VnExpression): expr is RomanceExpression {
  return Boolean(expr && (ROMANCE_EXPRESSIONS as string[]).includes(expr));
}
