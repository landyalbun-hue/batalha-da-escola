import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { nexusAnimationLibrary } from '../animation/nexusAnimationLibrary';
import type { CharacterSkeletonProfile } from './CharacterRegistry';

/**
 * NEXUS ANIMATION SYSTEM 2.0 — CHARACTER LOADER
 * Caches raw GLTF binaries per path (offline APK friendly, zero redundant fetches),
 * instantiates independent skeletons via SkeletonUtils.clone, creates an independent
 * AnimationMixer per active character, and binds shared retargeted AnimationClips from
 * NexusAnimationLibrary for compatible humanoid characters.
 */

export interface CharacterModelOptions {
  /** Target standing height in world units; omit to preserve authored scale. */
  height?: number;
  yaw?: number;
  skeletonProfile?: CharacterSkeletonProfile;
  rigSignature?: string;
}

export interface CharacterModel {
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  nativeClips: readonly THREE.AnimationClip[];
  retargetedClips: Map<string, THREE.AnimationClip>;
  skeletonProfile: CharacterSkeletonProfile;
  rigSignature: string;
  play(name: string, fade?: number, loop?: boolean, timeScale?: number, restart?: boolean): boolean;
  update(deltaSeconds: number): void;
  dispose(): void;
}

export class CharacterLoader {
  private readonly loader = new GLTFLoader();
  private readonly gltfCache = new Map<string, GLTF>();
  private readonly inflight = new Map<string, Promise<GLTF>>();

  private loadRawGltfCached(path: string): Promise<GLTF> {
    const cached = this.gltfCache.get(path);
    if (cached) return Promise.resolve(cached);
    const existing = this.inflight.get(path);
    if (existing) return existing;

    const promise = this.loader
      .loadAsync(path)
      .then((gltf) => {
        this.gltfCache.set(path, gltf);
        this.inflight.delete(path);
        return gltf;
      })
      .catch((err) => {
        this.inflight.delete(path);
        throw err;
      });
    this.inflight.set(path, promise);
    return promise;
  }

  async load(path: string, options: CharacterModelOptions = {}): Promise<CharacterModel> {
    if (options.height !== undefined && (!Number.isFinite(options.height) || options.height <= 0)) {
      throw new Error('Invalid character height');
    }

    const skeletonProfile: CharacterSkeletonProfile = options.skeletonProfile ?? 'humanoid_ual1';
    const rigSignature = options.rigSignature ?? path;

    const [gltf] = await Promise.all([
      this.loadRawGltfCached(path),
      skeletonProfile === 'humanoid_ual1'
        ? nexusAnimationLibrary.loadOnce().catch(() => null)
        : Promise.resolve(null),
    ]);

    const model = clone(gltf.scene);
    const root = new THREE.Group();
    root.add(model);
    if (options.yaw) model.rotation.y += options.yaw;
    root.updateMatrixWorld(true);

    // Measure original bounds & ground cleanly at y = 0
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

    // Share retargeted AnimationClips (Android optimization) while keeping mixer independent!
    const retargetedClips = new Map<string, THREE.AnimationClip>();
    if (skeletonProfile === 'humanoid_ual1' && nexusAnimationLibrary.isLoaded()) {
      const prewarmed =
        rigSignature === 'malakor_human'
          ? nexusAnimationLibrary.prewarmMalakorHumanClips(gltf.scene)
          : new Map<string, THREE.AnimationClip>();
      for (const [k, v] of prewarmed) retargetedClips.set(k, v);
    }

    const mixer = new THREE.AnimationMixer(model);
    let active: THREE.AnimationAction | undefined;
    let activeName = '';
    let disposed = false;

    const resolveClip = (name: string): THREE.AnimationClip | undefined => {
      if (skeletonProfile === 'humanoid_ual1' && nexusAnimationLibrary.isRetargetingEnabled()) {
        const hit = retargetedClips.get(name);
        if (hit) return hit;
        const onDemand = nexusAnimationLibrary.getOrCreateRetargetedClip(
          rigSignature,
          gltf.scene,
          name,
        );
        if (onDemand) {
          retargetedClips.set(name, onDemand);
          return onDemand;
        }
      }
      const lower = name.toLowerCase();
      return gltf.animations.find((c) => c.name.toLowerCase() === lower);
    };

    return {
      root,
      model,
      mixer,
      nativeClips: gltf.animations,
      retargetedClips,
      skeletonProfile,
      rigSignature,
      play(name, fade = 0.14, loop = true, timeScale = 1.0, restart = false) {
        if (disposed) return false;
        const clip = resolveClip(name);
        if (!clip) return false;
        const next = mixer.clipAction(clip);
        if (active === next && activeName === name && next.isRunning() && !restart) {
          next.setEffectiveTimeScale(timeScale);
          return true;
        }
        next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1);
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = !loop;
        next.play();
        if (active && active !== next) {
          if (fade > 0) active.crossFadeTo(next, fade, false);
          else active.stop();
        }
        active = next;
        activeName = name;
        return true;
      },
      update(deltaSeconds) {
        if (!disposed && Number.isFinite(deltaSeconds) && deltaSeconds > 0) {
          mixer.update(Math.min(0.05, deltaSeconds));
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        mixer.stopAllAction();
        mixer.uncacheRoot(model);
        root.removeFromParent();
        root.clear();
      },
    };
  }
}

export const characterLoader = new CharacterLoader();
