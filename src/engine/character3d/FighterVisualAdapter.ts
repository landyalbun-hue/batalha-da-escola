import * as THREE from 'three';
import { getCharacterAsset, resolveCharacterForm } from './CharacterRegistry';
import { characterLoader, type CharacterModel } from './CharacterLoader';
import { AnimationController } from './AnimationController';

/**
 * NEXUS ANIMATION SYSTEM 2.0 — FIGHTER VISUAL ADAPTER
 * Bridges registered 3D GLB character forms with AnimationController and
 * provides a clean, non-duplicative lifecycle for future 3D fighters and
 * the 3D Animation Laboratory.
 */

export interface AdaptedCharacterInstance {
  studentId: string;
  form: string;
  model: CharacterModel;
  controller: AnimationController;
  skeletonHelper: THREE.SkeletonHelper;
  dispose: () => void;
}

export class FighterVisualAdapter {
  public async mountForm(
    studentId: string,
    form: 'human' | 'transformed' = 'human',
  ): Promise<AdaptedCharacterInstance | null> {
    const formAsset = resolveCharacterForm(studentId, form);
    if (!formAsset) return null;

    const model = await characterLoader.load(formAsset.path, {
      height: formAsset.height,
      yaw: formAsset.yaw,
      skeletonProfile: formAsset.skeletonProfile,
      rigSignature: formAsset.rigSignature,
    });

    const controller = new AnimationController(model, formAsset.animations ?? {});
    const skeletonHelper = new THREE.SkeletonHelper(model.model);
    skeletonHelper.visible = false;

    return {
      studentId,
      form,
      model,
      controller,
      skeletonHelper,
      dispose: () => {
        skeletonHelper.removeFromParent();
        skeletonHelper.dispose();
        model.dispose();
      },
    };
  }

  public has3DAsset(studentId: string): boolean {
    return Boolean(getCharacterAsset(studentId));
  }
}

export const fighterVisualAdapter = new FighterVisualAdapter();
