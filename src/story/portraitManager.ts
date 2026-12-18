import { StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { getCharacterPortraitDataUrl } from '../utils/characterPortrait';
import { getStudentMeta } from './studentPersonalities';
import {
  ROMANCE_EXPRESSIONS,
  RomanceExpression,
  VnExpression,
} from './storyTypes';

/**
 * Official 6-expression anime sheet uploaded for VX (Alegria, Raiva, Tristeza, Surpresa, Medo, Determinação).
 * Sliced cleanly via CSS background-position when dedicated single PNGs are not yet placed in /assets/visual_novel/personagens/vx/.
 */
const VX_EXPRESSION_SHEET_URL = '/assets/aistudio/Screenshot_20261217-134628_2_a619e7bd.jpg';

export interface ResolvedVnPortrait {
  imageUrl: string;
  isSheetSlice: boolean;
  /** CSS backgroundPosition when isSheetSlice === true */
  sheetPos?: string;
  sheetSize?: string;
  /** True when a dedicated expression PNG exists at /assets/visual_novel/personagens/<folder>/... */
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
  apaixonada: { label: 'Apaixonada', accentHex: '#f472b6', filterCss: 'brightness(1.07) saturate(1.12)', blushLevel: 0.82, auraType: 'pink' },
  corada: { label: 'Corada', accentHex: '#fb7185', filterCss: 'brightness(1.04) saturate(1.1)', blushLevel: 0.9, auraType: 'pink' },
  timida: { label: 'Tímida', accentHex: '#f9a8d4', filterCss: 'brightness(1.02) saturate(1.04)', blushLevel: 0.65, auraType: 'pink' },
  enciumada: { label: 'Enciumada', accentHex: '#e11d48', filterCss: 'contrast(1.08) saturate(1.1)', blushLevel: 0.45, auraType: 'crimson' },
  emocionada: { label: 'Emocionada', accentHex: '#f472b6', filterCss: 'brightness(1.08) saturate(1.08)', blushLevel: 0.55, auraType: 'warm' },
  carinhosa: { label: 'Carinhosa', accentHex: '#fda4af', filterCss: 'brightness(1.06) saturate(1.08)', blushLevel: 0.5, auraType: 'pink' },
};

const VX_SHEET_CELLS: Partial<Record<VnExpression, { pos: string; size: string }>> = {
  feliz: { pos: '4% 2%', size: '205% 335%' },
  irritado: { pos: '96% 2%', size: '205% 335%' },
  triste: { pos: '4% 49%', size: '205% 335%' },
  surpreso: { pos: '96% 49%', size: '205% 335%' },
  assustado: { pos: '4% 96%', size: '205% 335%' },
  determinado: { pos: '96% 96%', size: '205% 335%' },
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

/**
 * Probes once per URL whether an external drop-in VN PNG exists (e.g. from Nexus_Visual_Novel_Pacote_Inicial.zip).
 * Loads strictly on demand and caches boundedly.
 */
export function probeExternalExpressionAsset(
  studentId: string,
  expression: VnExpression,
  onReady?: () => void,
): boolean {
  const url = getExpectedExpressionPath(studentId, expression);
  if (availabilityCache.has(url)) {
    return availabilityCache.get(url) === true;
  }
  // Mark optimistically false until loaded so UI renders official portrait immediately with zero flicker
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

  // VX has an official 6-expression anime sheet already in the project!
  if (student.id === 'vx' && VX_SHEET_CELLS[safeExpr]) {
    const cell = VX_SHEET_CELLS[safeExpr]!;
    return {
      imageUrl: VX_EXPRESSION_SHEET_URL,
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

  // Fallback uses the character's EXACT official anime portrait (preserving 100% facial identity, hair, eyes, uniform)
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
