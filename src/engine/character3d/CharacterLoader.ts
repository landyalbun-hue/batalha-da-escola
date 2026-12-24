import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export interface CharacterModelOptions {
  /** Target standing height in world units; omit to preserve authored scale. */
  height?: number;
  yaw?: number;
}
export interface CharacterModel {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  clips: readonly THREE.AnimationClip[];
  play(name: string, fade?: number, loop?: boolean): boolean;
  update(deltaSeconds: number): void;
  dispose(): void;
}

/** Owns independent GLB instances. Call dispose when a fighter leaves the scene. */
export class CharacterLoader {
  private readonly loader = new GLTFLoader();

  async load(path: string, options: CharacterModelOptions = {}): Promise<CharacterModel> {
    if (options.height !== undefined && (!Number.isFinite(options.height) || options.height <= 0)) {
      throw new Error('Invalid character height');
    }
    const gltf = await this.loader.loadAsync(path);
    // Each load owns its resources; no shared cache until reference counting is implemented.
    const model = clone(gltf.scene);
    const root = new THREE.Group();
    root.add(model);
    model.rotation.y += options.yaw ?? 0;
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    if (!bounds.isEmpty()) {
      const size = bounds.getSize(new THREE.Vector3());
      if (options.height !== undefined && size.y > 0) {
        model.scale.multiplyScalar(options.height / size.y);
      }
      root.updateMatrixWorld(true);
      bounds.setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= bounds.min.y;
    }
    const mixer = new THREE.AnimationMixer(model);
    let active: THREE.AnimationAction | undefined;
    let disposed = false;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const skeletons = new Set<THREE.Skeleton>();
    const images = new Set<ImageBitmap>();
    for (const scene of [...gltf.scenes, model]) {
      scene.traverse(object => {
        if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
        if (!(object instanceof THREE.Mesh)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          materials.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) {
              textures.add(value);
              if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) images.add(value.image);
            }
          }
        }
      });
    }
    return {
      root, mixer, clips: gltf.animations,
      play(name, fade = 0.15, loop = true) {
        if (disposed) return false;
        const clip = gltf.animations.find(c => c.name.toLowerCase() === name.toLowerCase());
        if (!clip) return false;
        const next = mixer.clipAction(clip);
        if (active === next && next.isRunning()) return true;
        next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = !loop;
        next.play();
        if (active && active !== next) {
          if (fade > 0) active.crossFadeTo(next, fade, false);
          else active.stop();
        }
        active = next;
        return true;
      },
      update(deltaSeconds) {
        if (!disposed && Number.isFinite(deltaSeconds) && deltaSeconds > 0) mixer.update(deltaSeconds);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        mixer.stopAllAction();
        mixer.uncacheRoot(model);
        root.removeFromParent();
        skeletons.forEach(s => s.dispose());
        geometries.forEach(g => g.dispose());
        materials.forEach(m => m.dispose());
        textures.forEach(t => t.dispose());
        images.forEach(i => i.close());
        root.clear();
      },
    };
  }
}

export const characterLoader = new CharacterLoader();
