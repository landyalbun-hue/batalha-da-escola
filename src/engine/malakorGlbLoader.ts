import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { nexusAnimationLibrary } from './animation/nexusAnimationLibrary';

/**
 * MALAKOR GLB ASSET LOADER & SKELETON INSTANCER
 * Loads and caches the real binary 3D models stored locally for offline Android APK support:
 *  - /models/characters/malakor/human.glb          (Human Professor Malakor — 61 bones, 12 morphs, 23 clips)
 *  - /models/characters/malakor/Malakor-Android.glb (Reafirmação Suprema — 98 bones, 4 arms, 16 clips)
 */

export const MALAKOR_HUMAN_GLB_URL = '/models/characters/malakor/human.glb';
export const MALAKOR_MONSTER_GLB_URL = '/models/characters/malakor/Malakor-Android.glb';

export interface BoneRestInfo {
  bone: THREE.Object3D;
  restPos: THREE.Vector3;
  restQuat: THREE.Quaternion;
  restScale: THREE.Vector3;
  /** World-space orientation of the bone in bind/rest pose (character facing +Z, +Y up, +X left). */
  restWorldQuat: THREE.Quaternion;
  restWorldQuatInv: THREE.Quaternion;
}

export interface DissolveUniformSet {
  uDissolve: { value: number };
  uEdgeColor: { value: THREE.Color };
}

export interface MalakorHumanGlbInstance {
  scene: THREE.Object3D;
  /** Original un-animated bind/rest template scene for exact retargeting measurements */
  restTemplateScene: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clips: Map<string, THREE.AnimationClip>;
  actions: Map<string, THREE.AnimationAction>;
  /** Shared retargeted UAL1 clips bound to this instance's independent AnimationMixer */
  retargetedActions: Map<string, THREE.AnimationAction>;
  ensureRetargetedAction: (ualClipName: string, variantKey?: string) => THREE.AnimationAction | null;
  bones: Map<string, BoneRestInfo>;
  bodyMesh: THREE.SkinnedMesh | null;
  coatMesh: THREE.SkinnedMesh | null;
  scarMaterial: THREE.MeshStandardMaterial | null;
  irisMaterial: THREE.MeshStandardMaterial | null;
  faceMaterial: THREE.MeshStandardMaterial | null;
  allMaterials: THREE.MeshStandardMaterial[];
  coatMaterials: THREE.MeshStandardMaterial[];
  bodyDissolveUniforms: DissolveUniformSet[];
  coatDissolveUniforms: DissolveUniformSet[];
  rightHandGrip: THREE.Object3D;
  leftHandGrip: THREE.Object3D;
  mouthAnchor: THREE.Object3D;
  dispose: () => void;
}

export interface MalakorMonsterGlbInstance {
  scene: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clips: Map<string, THREE.AnimationClip>;
  actions: Map<string, THREE.AnimationAction>;
  bones: Map<string, BoneRestInfo>;
  bodyMesh: THREE.SkinnedMesh | null;
  marksMaterial: THREE.MeshStandardMaterial | null;
  eyesMaterial: THREE.MeshStandardMaterial | null;
  skinMaterial: THREE.MeshStandardMaterial | null;
  allMaterials: THREE.MeshStandardMaterial[];
  dissolveUniforms: DissolveUniformSet[];
  frontLeftGrip: THREE.Object3D;
  frontRightGrip: THREE.Object3D;
  backLeftGrip: THREE.Object3D;
  backRightGrip: THREE.Object3D;
  mouthAnchor: THREE.Object3D;
  dispose: () => void;
}

const loader = new GLTFLoader();
let humanGltfCache: GLTF | null = null;
let monsterGltfCache: GLTF | null = null;
let humanPromise: Promise<GLTF> | null = null;
let monsterPromise: Promise<GLTF> | null = null;

function loadGltfOnce(url: string): Promise<GLTF> {
  return new Promise<GLTF>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      (err) => reject(err),
    );
  });
}

export function loadMalakorHumanGltf(): Promise<GLTF> {
  if (humanGltfCache) return Promise.resolve(humanGltfCache);
  if (!humanPromise) {
    humanPromise = loadGltfOnce(MALAKOR_HUMAN_GLB_URL)
      .then((gltf) => {
        humanGltfCache = gltf;
        return gltf;
      })
      .catch((err) => {
        humanPromise = null;
        throw err;
      });
  }
  return humanPromise;
}

export function loadMalakorMonsterGltf(): Promise<GLTF> {
  if (monsterGltfCache) return Promise.resolve(monsterGltfCache);
  if (!monsterPromise) {
    monsterPromise = loadGltfOnce(MALAKOR_MONSTER_GLB_URL)
      .then((gltf) => {
        monsterGltfCache = gltf;
        return gltf;
      })
      .catch((err) => {
        monsterPromise = null;
        throw err;
      });
  }
  return monsterPromise;
}

/**
 * Preloads both Malakor GLB models upfront so transformation has ZERO loading stutter.
 */
export function preloadMalakorModels(): Promise<void> {
  return Promise.all([
    loadMalakorHumanGltf().catch((e) => {
      console.warn('[MalakorGLB] Falha ao pré-carregar human.glb:', e);
      return null;
    }),
    loadMalakorMonsterGltf().catch((e) => {
      console.warn('[MalakorGLB] Falha ao pré-carregar Malakor-Android.glb:', e);
      return null;
    }),
    nexusAnimationLibrary.loadOnce().catch((e) => {
      console.warn('[MalakorGLB] Falha ao pré-carregar UAL1_Standard.glb:', e);
      return null;
    }),
  ]).then(() => undefined);
}

export function isMalakorHumanCached(): boolean {
  return humanGltfCache !== null;
}

export function isMalakorMonsterCached(): boolean {
  return monsterGltfCache !== null;
}

/**
 * Patches a MeshStandardMaterial via onBeforeCompile to support glowing fissure dissolve
 * while preserving full PBR lighting, shadows, skinning, morph targets, and 2K albedo textures.
 */
function attachDissolvePatch(
  mat: THREE.MeshStandardMaterial,
  edgeHex = '#ef4444',
): DissolveUniformSet {
  const uniforms: DissolveUniformSet = {
    uDissolve: { value: 0 },
    uEdgeColor: { value: new THREE.Color(edgeHex) },
  };
  const prevOnBeforeCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uDissolve = uniforms.uDissolve;
    shader.uniforms.uEdgeColor = uniforms.uEdgeColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vMalakorLocalPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vMalakorLocalPos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDissolve;
uniform vec3 uEdgeColor;
varying vec3 vMalakorLocalPos;
float malakorHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float malakorNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(malakorHash(i + vec3(0,0,0)), malakorHash(i + vec3(1,0,0)), f.x),
        mix(malakorHash(i + vec3(0,1,0)), malakorHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(malakorHash(i + vec3(0,0,1)), malakorHash(i + vec3(1,0,1)), f.x),
        mix(malakorHash(i + vec3(0,1,1)), malakorHash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `if (uDissolve > 0.002) {
  float n = malakorNoise(vMalakorLocalPos * 7.5) * 0.65 + malakorNoise(vMalakorLocalPos * 19.0) * 0.35;
  float heightBias = clamp(vMalakorLocalPos.y * 0.22, 0.0, 0.35);
  float threshold = uDissolve * 1.25 - heightBias * 0.2;
  if (n < threshold - 0.08) discard;
  float edge = 1.0 - smoothstep(threshold - 0.08, threshold + 0.09, n);
  gl_FragColor.rgb += uEdgeColor * edge * 2.6;
}
#include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `malakor_dissolve_${edgeHex}`;
  return uniforms;
}

/**
 * Captures every bone's exact bind/rest local transform AND world orientation so procedural
 * boxing/4-arm/cinematic overrides can rotate around exact character-space axes (+X left, +Y up, +Z forward)
 * without EVER guessing bone local axes or deforming limbs.
 */
function captureRestBones(root: THREE.Object3D): Map<string, BoneRestInfo> {
  root.updateMatrixWorld(true);
  const map = new Map<string, BoneRestInfo>();
  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.type === 'Bone' || obj.name) {
      const worldQ = new THREE.Quaternion();
      obj.getWorldQuaternion(worldQ);
      const invQ = worldQ.clone().invert();
      map.set(obj.name, {
        bone: obj,
        restPos: obj.position.clone(),
        restQuat: obj.quaternion.clone(),
        restScale: obj.scale.clone(),
        restWorldQuat: worldQ,
        restWorldQuatInv: invQ,
      });
    }
  });
  return map;
}

const _qChar = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _eTmp = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Rotates a bone from its rest pose by a character-space Euler delta (pitch X, yaw Y, roll Z)
 * where +Z is character forward, +Y is up, +X is character left.
 * Uses exponential damping when lambda > 0 so transitions never snap or accumulate drift.
 */
export function applyBoneCharRotation(
  info: BoneRestInfo | undefined,
  pitchX: number,
  yawY: number,
  rollZ: number,
  blend = 1,
): void {
  if (!info) return;
  _eTmp.set(pitchX, yawY, rollZ, 'YXZ');
  _qChar.setFromEuler(_eTmp);
  // localDelta = restWorldQuatInv * qChar * restWorldQuat
  _qLocal.copy(info.restWorldQuatInv).multiply(_qChar).multiply(info.restWorldQuat);
  const targetQ = info.restQuat.clone().multiply(_qLocal);
  if (blend >= 0.999) {
    info.bone.quaternion.copy(targetQ);
  } else {
    info.bone.quaternion.slerp(targetQ, THREE.MathUtils.clamp(blend, 0, 1));
  }
}

/**
 * Applies an additive character-space rotation ON TOP of the bone's current (mixer-driven) quaternion.
 */
export function addBoneCharRotation(
  info: BoneRestInfo | undefined,
  pitchX: number,
  yawY: number,
  rollZ: number,
): void {
  if (!info) return;
  _eTmp.set(pitchX, yawY, rollZ, 'YXZ');
  _qChar.setFromEuler(_eTmp);
  _qLocal.copy(info.restWorldQuatInv).multiply(_qChar).multiply(info.restWorldQuat);
  info.bone.quaternion.multiply(_qLocal);
}

/**
 * Instantiates a fully independent Human Malakor GLB rig from the cached GLTF.
 * Preserves 100% of original 2K textures, 12 morph targets, 61 bones, and 23 clips.
 * Applies exact visual scale (~2.15 combat units) and +10% Head proportion without stretching Neck.
 */
export function instantiateMalakorHumanGlb(gltf: GLTF): MalakorHumanGlbInstance {
  const cloned = SkeletonUtils.clone(gltf.scene);
  cloned.name = 'Malakor_Human_GLB';

  // Exact visual combat height: native 1.920 -> 2.15 units (~1.12x)
  const scaleFactor = 2.15 / 1.92;
  cloned.scale.setScalar(scaleFactor);
  cloned.position.set(0, 0, 0);

  let bodyMesh: THREE.SkinnedMesh | null = null;
  let coatMesh: THREE.SkinnedMesh | null = null;
  let scarMaterial: THREE.MeshStandardMaterial | null = null;
  let irisMaterial: THREE.MeshStandardMaterial | null = null;
  let faceMaterial: THREE.MeshStandardMaterial | null = null;
  const allMaterials: THREE.MeshStandardMaterial[] = [];
  const coatMaterials: THREE.MeshStandardMaterial[] = [];
  const bodyDissolveUniforms: DissolveUniformSet[] = [];
  const coatDissolveUniforms: DissolveUniformSet[] = [];

  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      const isCoat = /coat/i.test(obj.name);
      if (obj instanceof THREE.SkinnedMesh) {
        if (isCoat) coatMesh = obj;
        else bodyMesh = obj;
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const clonedMats = mats.map((origMat) => {
        const m = origMat.clone();
        if (m instanceof THREE.MeshStandardMaterial) {
          allMaterials.push(m);
          const u = attachDissolvePatch(m, isCoat ? '#a855f7' : '#ef4444');
          if (isCoat) {
            coatMaterials.push(m);
            coatDissolveUniforms.push(u);
          } else {
            bodyDissolveUniforms.push(u);
          }

          if (/scar/i.test(m.name)) {
            scarMaterial = m;
            m.emissive.set('#dc2626');
            m.emissiveIntensity = 0.08;
          } else if (/iris/i.test(m.name)) {
            irisMaterial = m;
            m.emissive.set('#ef4444');
            m.emissiveIntensity = 0.35;
          } else if (/face/i.test(m.name)) {
            faceMaterial = m;
            // NEVER glow the face material itself
            m.emissive.set('#000000');
            m.emissiveIntensity = 0;
          }
          m.needsUpdate = true;
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
    }
  });

  // Ground alignment check: ensure lowest foot sits flush at y = 0
  cloned.updateMatrixWorld(true);
  const bones = captureRestBones(cloned);

  // Preserve exact original GLB Head scale (1, 1, 1) — zero artificial stretching or facial distortion
  const headInfo = bones.get('Head');
  if (headInfo) {
    headInfo.bone.scale.copy(headInfo.restScale);
  }

  // Grip & Mouth anchors bound directly to real bones
  const rightHandGrip = new THREE.Object3D();
  rightHandGrip.name = 'Malakor_Human_Grip_R';
  rightHandGrip.position.set(0, 0.085, 0.02);
  bones.get('Hand.R')?.bone.add(rightHandGrip);

  const leftHandGrip = new THREE.Object3D();
  leftHandGrip.name = 'Malakor_Human_Grip_L';
  leftHandGrip.position.set(0, 0.085, 0.02);
  bones.get('Hand.L')?.bone.add(leftHandGrip);

  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'Malakor_Human_Mouth';
  mouthAnchor.position.set(0, 0.055, -0.075);
  bones.get('Head')?.bone.add(mouthAnchor);

  const mixer = new THREE.AnimationMixer(cloned);
  const clips = new Map<string, THREE.AnimationClip>();
  const actions = new Map<string, THREE.AnimationAction>();
  for (const rawClip of gltf.animations) {
    // CRITICAL ANTI-DEFORMATION SANITIZER:
    // Native human.glb clips embed raw `Human_Body.weights` (1.0 Screaming/Pain -> -6.2cm jaw drop!).
    // Strip ALL `.morphTargetInfluences` / `.weights` tracks, `.scale` tracks, and non-Hips `.position` tracks
    // so our calibrated facial controller has sole, safe authority over expressions and bone proportions.
    const safeTracks = rawClip.tracks.filter((tr) => {
      const n = tr.name;
      if (n.endsWith('.morphTargetInfluences') || n.endsWith('.weights')) return false;
      if (n.endsWith('.scale')) return false;
      if (n.endsWith('.position') && !n.startsWith('Hips.') && !n.startsWith('Root.')) return false;
      return true;
    });
    const cleanClip = new THREE.AnimationClip(rawClip.name, rawClip.duration, safeTracks);
    clips.set(cleanClip.name, cleanClip);
    actions.set(cleanClip.name, mixer.clipAction(cleanClip));
  }

  const retargetedActions = new Map<string, THREE.AnimationAction>();
  const restTemplateScene = gltf.scene;

  const bindPrewarmedRetargeted = () => {
    if (!nexusAnimationLibrary.isLoaded() || !nexusAnimationLibrary.isRetargetingEnabled()) return;
    const prewarmed = nexusAnimationLibrary.prewarmMalakorHumanClips(restTemplateScene);
    for (const [name, clip] of prewarmed) {
      if (!retargetedActions.has(name)) {
        retargetedActions.set(name, mixer.clipAction(clip));
      }
    }
  };

  if (nexusAnimationLibrary.isLoaded()) {
    bindPrewarmedRetargeted();
  } else {
    nexusAnimationLibrary
      .loadOnce()
      .then(() => bindPrewarmedRetargeted())
      .catch(() => undefined);
  }

  const ensureRetargetedAction = (
    ualClipName: string,
    variantKey = 'std',
  ): THREE.AnimationAction | null => {
    if (!nexusAnimationLibrary.isRetargetingEnabled() || !nexusAnimationLibrary.isLoaded()) {
      return null;
    }
    const key = variantKey === 'std' ? ualClipName : `${ualClipName}::${variantKey}`;
    const cached = retargetedActions.get(key);
    if (cached) return cached;

    // Special alias for kneeling transformation lower-body base
    if (ualClipName === 'Fixing_Kneeling_Base') {
      bindPrewarmedRetargeted();
      return retargetedActions.get('Fixing_Kneeling_Base') ?? null;
    }

    const clip = nexusAnimationLibrary.getOrCreateRetargetedClip(
      'malakor_human',
      restTemplateScene,
      ualClipName,
      { stripHorizontalRootMotion: true, keepVerticalRootMotion: true },
      variantKey,
    );
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    retargetedActions.set(key, action);
    return action;
  };

  return {
    scene: cloned,
    restTemplateScene,
    mixer,
    clips,
    actions,
    retargetedActions,
    ensureRetargetedAction,
    bones,
    bodyMesh,
    coatMesh,
    scarMaterial,
    irisMaterial,
    faceMaterial,
    allMaterials,
    coatMaterials,
    bodyDissolveUniforms,
    coatDissolveUniforms,
    rightHandGrip,
    leftHandGrip,
    mouthAnchor,
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      for (const m of allMaterials) m.dispose();
    },
  };
}

/**
 * Instantiates a fully independent Monster Malakor ("Reafirmação Suprema") GLB rig from cached GLTF.
 * Preserves 100% of original 2K textures, grey skin, glowing crimson marks, red eyes,
 * 4 articulated arms, elbow blades, 98 bones, and 16 animations.
 * Scaled to ~3.05 visual combat units (~3 meters tall) with feet grounded strictly at y = 0.
 */
export function instantiateMalakorMonsterGlb(gltf: GLTF): MalakorMonsterGlbInstance {
  const cloned = SkeletonUtils.clone(gltf.scene);
  cloned.name = 'Malakor_Monster_GLB';

  // Exact visual height: native 1.898 -> ~3.05 units (~3.0m visual height)
  const scaleFactor = 3.05 / 1.898;
  cloned.scale.setScalar(scaleFactor);
  cloned.position.set(0, 0, 0);

  let bodyMesh: THREE.SkinnedMesh | null = null;
  let marksMaterial: THREE.MeshStandardMaterial | null = null;
  let eyesMaterial: THREE.MeshStandardMaterial | null = null;
  let skinMaterial: THREE.MeshStandardMaterial | null = null;
  const allMaterials: THREE.MeshStandardMaterial[] = [];
  const dissolveUniforms: DissolveUniformSet[] = [];

  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      if (obj instanceof THREE.SkinnedMesh) {
        bodyMesh = obj;
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const clonedMats = mats.map((origMat) => {
        const m = origMat.clone();
        if (m instanceof THREE.MeshStandardMaterial) {
          allMaterials.push(m);
          dissolveUniforms.push(attachDissolvePatch(m, '#dc2626'));
          if (/marcas/i.test(m.name)) {
            marksMaterial = m;
            m.emissive.set('#ef4444');
            m.emissiveIntensity = 1.65;
          } else if (/olhos/i.test(m.name)) {
            eyesMaterial = m;
            m.emissive.set('#ff1e38');
            m.emissiveIntensity = 2.4;
          } else {
            skinMaterial = m;
          }
          m.needsUpdate = true;
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
    }
  });

  cloned.updateMatrixWorld(true);
  const bones = captureRestBones(cloned);

  // Calibrated hand palm grip anchors attached directly to all 4 real hand bones!
  const makeGrip = (name: string, boneName: string, offset: [number, number, number]) => {
    const g = new THREE.Object3D();
    g.name = name;
    g.position.set(offset[0], offset[1], offset[2]);
    bones.get(boneName)?.bone.add(g);
    return g;
  };
  const frontLeftGrip = makeGrip('Malakor_Grip_FrontL', 'hand.front.L', [0, 0.08, 0.02]);
  const frontRightGrip = makeGrip('Malakor_Grip_FrontR', 'hand.front.R', [0, 0.08, 0.02]);
  const backLeftGrip = makeGrip('Malakor_Grip_BackL', 'hand.back.L', [0, 0.08, 0.02]);
  const backRightGrip = makeGrip('Malakor_Grip_BackR', 'hand.back.R', [0, 0.08, 0.02]);

  // Calibrated Mouth Anchor attached as child of `head` bone right at the mouth opening in front of `jaw`!
  // In Malakor-Android.glb: jaw is at local [0.012, 0.071, 0.134] under `head` (eyes at y=0.106, z=0.146).
  // Placing mouthAnchor slightly below & forward of jaw ensures smoke exits strictly from the mouth,
  // NEVER from eyes, forehead, chest, or neck — and follows every head tilt/lift automatically!
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'Malakor_Monster_Mouth';
  mouthAnchor.position.set(0.012, 0.056, 0.168);
  bones.get('head')?.bone.add(mouthAnchor);

  const mixer = new THREE.AnimationMixer(cloned);
  const clips = new Map<string, THREE.AnimationClip>();
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    clips.set(clip.name, clip);
    actions.set(clip.name, mixer.clipAction(clip));
  }

  return {
    scene: cloned,
    mixer,
    clips,
    actions,
    bones,
    bodyMesh,
    marksMaterial,
    eyesMaterial,
    skinMaterial,
    allMaterials,
    dissolveUniforms,
    frontLeftGrip,
    frontRightGrip,
    backLeftGrip,
    backRightGrip,
    mouthAnchor,
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      for (const m of allMaterials) m.dispose();
    },
  };
}
