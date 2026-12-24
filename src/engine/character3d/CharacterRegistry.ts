/** Visual asset registry. Combat identity and stats remain in studentsInitial. */
export interface CharacterFormAsset {
  readonly path: string;
  readonly ready: boolean;
  readonly height?: number;
  readonly yaw?: number;
  readonly animations?: Readonly<Record<string, string>>;
}
export interface CharacterAsset {
  readonly studentId: string;
  readonly forms: Readonly<Record<string, CharacterFormAsset>>;
}

const base = import.meta.env.BASE_URL;
const registry: ReadonlyMap<string, CharacterAsset> = new Map([
  ['vilao_mahoraga', {
    studentId: 'vilao_mahoraga',
    forms: {
      human: { path: 'models/characters/malakor/human.glb', ready: false, height: 1.92 },
      transformed: { path: 'models/characters/malakor/Malakor-Android.glb', ready: true, height: 3.0 },
    },
  }],
]);

export function getCharacterAsset(studentId: string): CharacterAsset | undefined {
  return registry.get(studentId);
}

/** Unregistered characters and unfinished assets deliberately use the legacy rig. */
export function resolveCharacterForm(studentId: string, form = 'human'): CharacterFormAsset | undefined {
  const asset = registry.get(studentId)?.forms[form];
  if (!asset?.ready) return undefined;
  return { ...asset, path: base + asset.path };
}

export function resolveAnimation(asset: CharacterFormAsset, action: string): string {
  return asset.animations?.[action] ?? action;
}
