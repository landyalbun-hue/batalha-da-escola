import type { Object3D, WebGLRenderer } from 'three';
export type CharacterQuality = 'low' | 'medium' | 'high';
export const CHARACTER_QUALITY = {
  low: { pixelRatioCap: 1, facialHz: 12, shadows: false },
  medium: { pixelRatioCap: 1.5, facialHz: 24, shadows: true },
  high: { pixelRatioCap: 2, facialHz: 60, shadows: true },
} as const;
export function applyCharacterQuality(root: Object3D, quality: CharacterQuality) {
  root.traverse(o => {
    if ((o as import('three').Mesh).isMesh) {
      o.castShadow = CHARACTER_QUALITY[quality].shadows;
      o.receiveShadow = CHARACTER_QUALITY[quality].shadows;
    }
  });
}
export function applyRendererQuality(renderer: WebGLRenderer, quality: CharacterQuality, deviceRatio: number) {
  renderer.setPixelRatio(Math.min(Math.max(0.5, deviceRatio), CHARACTER_QUALITY[quality].pixelRatioCap));
}
/** Call only for cosmetic facial updates, not combat or skeletal movement. */
export class FacialUpdateBudget {
  private elapsed = 0;
  shouldUpdate(dt: number, quality: CharacterQuality, visible: boolean, cinematic: boolean) {
    if (!visible) { this.elapsed = 0; return false; }
    this.elapsed += Math.max(0, dt);
    if (cinematic || this.elapsed >= 1 / CHARACTER_QUALITY[quality].facialHz) {
      this.elapsed = 0; return true;
    }
    return false;
  }
}
