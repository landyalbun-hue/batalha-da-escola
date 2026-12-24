/**
 * NEXUS ANIMATION SYSTEM 2.0 — CHARACTER REGISTRY
 * Central registry of GLB 3D character assets and animation library profiles.
 * Combat identity, levels, powers, and stats remain in studentsInitial.
 * Internal ID of Professor Malakor is strictly preserved as `vilao_mahoraga`.
 */

export type CharacterSkeletonProfile = 'humanoid_ual1' | 'quad_arm_monster' | 'custom';

export interface CharacterFormAsset {
  readonly path: string;
  readonly ready: boolean;
  readonly height?: number;
  readonly yaw?: number;
  readonly skeletonProfile: CharacterSkeletonProfile;
  readonly rigSignature: string;
  readonly animations?: Readonly<Record<string, string>>;
}

export interface CharacterAsset {
  readonly studentId: string;
  readonly displayName: string;
  readonly forms: Readonly<Record<string, CharacterFormAsset>>;
}

const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';

const registry: ReadonlyMap<string, CharacterAsset> = new Map([
  [
    'vilao_mahoraga',
    {
      studentId: 'vilao_mahoraga',
      displayName: 'Professor Malakor',
      forms: {
        human: {
          path: 'models/characters/malakor/human.glb',
          ready: true,
          height: 2.15,
          skeletonProfile: 'humanoid_ual1',
          rigSignature: 'malakor_human',
        },
        transformed: {
          path: 'models/characters/malakor/Malakor-Android.glb',
          ready: true,
          height: 3.05,
          skeletonProfile: 'quad_arm_monster',
          rigSignature: 'malakor_monster_4arm',
        },
      },
    },
  ],
]);

export function getCharacterAsset(studentId: string): CharacterAsset | undefined {
  return registry.get(studentId);
}

export function getRegisteredCharacters(): CharacterAsset[] {
  return Array.from(registry.values());
}

/** Unregistered characters and unfinished assets deliberately keep their existing rig. */
export function resolveCharacterForm(
  studentId: string,
  form = 'human',
): CharacterFormAsset | undefined {
  const asset = registry.get(studentId)?.forms[form];
  if (!asset?.ready) return undefined;
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return { ...asset, path: `${cleanBase}${asset.path}` };
}

export function resolveAnimation(asset: CharacterFormAsset, action: string): string {
  return asset.animations?.[action] ?? action;
}
