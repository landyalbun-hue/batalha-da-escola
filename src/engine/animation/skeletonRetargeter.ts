import * as THREE from 'three';

/**
 * NEXUS ANIMATION SYSTEM 2.0 — WORLD-SPACE POSE-ALIGNED SKELETON RETARGETER
 *
 * Retargets humanoid AnimationClips from the universal library (`UAL1_Standard.glb`,
 * 65 UE/Blender Z-up T-pose bones) onto any humanoid target skeleton (starting with
 * `public/models/characters/malakor/human.glb`, 61 A-pose bones with 180° Y Root).
 *
 * Anti-Deformation Guarantees:
 *  1. ZERO `.scale` tracks are transferred (preserves original bone scales & +10% Head).
 *  2. ZERO `.position` tracks are transferred to non-pelvis bones (Head/Neck/Jaw/Eyes/limbs
 *     cannot stretch or detach under any animation).
 *  3. Exact world-space rest-vector alignment (`Q_poseCorr`) removes T-pose -> A-pose arm
 *     angle offset (~60°) and leg splay offset (~5.3°), preventing arms from clipping into torso.
 *  4. Intermediate unmapped spine bones (`spine_02` between `spine_01` and `spine_03`) are
 *     naturally composed through world-space orientation chains so torso twist stays accurate.
 *  5. Pelvis translation is scaled by exact hip-height ratio (`targetHipY / sourceHipY`) and
 *     optional XZ horizontal root-motion stripping prevents foot sliding in-place.
 */

export interface BoneMappingEntry {
  source: string;
  target: string;
  /** Child bone name used to measure the bone's rest-pose direction vector for T->A pose alignment */
  sourceDirChild?: string;
  targetDirChild?: string;
  /** Whether to compute shortest-arc limb pose correction (arms & legs) */
  alignLimbAxis?: boolean;
  /** Clamp maximum pose correction angle (radians) for stability */
  maxPoseCorrRad?: number;
  /** True only for the root pelvis/hips bone */
  isHips?: boolean;
}

/**
 * Explicit canonical mapping verified against real bone dumps of:
 *  - Source: `public/animations/UAL1_Standard.glb` (65 joints)
 *  - Target: `public/models/characters/malakor/human.glb` (61 joints)
 * Ordered strictly parent-before-child so world-space chain evaluation is single-pass!
 */
export const UAL1_TO_MALAKOR_HUMAN_MAP: readonly BoneMappingEntry[] = [
  // Core Spine & Head (ZERO pose correction distortion; preserves upright neck/head)
  { source: 'pelvis', target: 'Hips', isHips: true },
  { source: 'spine_01', target: 'Spine' },
  { source: 'spine_03', target: 'Chest' },
  { source: 'neck_01', target: 'Neck' },
  { source: 'Head', target: 'Head' },

  // Left Arm (T-pose -> A-pose limb axis alignment!)
  { source: 'clavicle_l', target: 'Clavicle.L' },
  {
    source: 'upperarm_l',
    target: 'UpperArm.L',
    sourceDirChild: 'lowerarm_l',
    targetDirChild: 'Forearm.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 1.35,
  },
  {
    source: 'lowerarm_l',
    target: 'Forearm.L',
    sourceDirChild: 'hand_l',
    targetDirChild: 'Hand.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 1.35,
  },
  {
    source: 'hand_l',
    target: 'Hand.L',
    sourceDirChild: 'middle_01_l',
    targetDirChild: 'middle01.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.55,
  },

  // Left Fingers (15 bones)
  { source: 'thumb_01_l', target: 'thumb01.L' },
  { source: 'thumb_02_l', target: 'thumb02.L' },
  { source: 'thumb_03_l', target: 'thumb03.L' },
  { source: 'index_01_l', target: 'index01.L' },
  { source: 'index_02_l', target: 'index02.L' },
  { source: 'index_03_l', target: 'index03.L' },
  { source: 'middle_01_l', target: 'middle01.L' },
  { source: 'middle_02_l', target: 'middle02.L' },
  { source: 'middle_03_l', target: 'middle03.L' },
  { source: 'ring_01_l', target: 'ring01.L' },
  { source: 'ring_02_l', target: 'ring02.L' },
  { source: 'ring_03_l', target: 'ring03.L' },
  { source: 'pinky_01_l', target: 'little01.L' },
  { source: 'pinky_02_l', target: 'little02.L' },
  { source: 'pinky_03_l', target: 'little03.L' },

  // Right Arm (T-pose -> A-pose limb axis alignment!)
  { source: 'clavicle_r', target: 'Clavicle.R' },
  {
    source: 'upperarm_r',
    target: 'UpperArm.R',
    sourceDirChild: 'lowerarm_r',
    targetDirChild: 'Forearm.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 1.35,
  },
  {
    source: 'lowerarm_r',
    target: 'Forearm.R',
    sourceDirChild: 'hand_r',
    targetDirChild: 'Hand.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 1.35,
  },
  {
    source: 'hand_r',
    target: 'Hand.R',
    sourceDirChild: 'middle_01_r',
    targetDirChild: 'middle01.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.55,
  },

  // Right Fingers (15 bones)
  { source: 'thumb_01_r', target: 'thumb01.R' },
  { source: 'thumb_02_r', target: 'thumb02.R' },
  { source: 'thumb_03_r', target: 'thumb03.R' },
  { source: 'index_01_r', target: 'index01.R' },
  { source: 'index_02_r', target: 'index02.R' },
  { source: 'index_03_r', target: 'index03.R' },
  { source: 'middle_01_r', target: 'middle01.R' },
  { source: 'middle_02_r', target: 'middle02.R' },
  { source: 'middle_03_r', target: 'middle03.R' },
  { source: 'ring_01_r', target: 'ring01.R' },
  { source: 'ring_02_r', target: 'ring02.R' },
  { source: 'ring_03_r', target: 'ring03.R' },
  { source: 'pinky_01_r', target: 'little01.R' },
  { source: 'pinky_02_r', target: 'little02.R' },
  { source: 'pinky_03_r', target: 'little03.R' },

  // Left Leg (removes ~5.3° splay mismatch cleanly)
  {
    source: 'thigh_l',
    target: 'Thigh.L',
    sourceDirChild: 'calf_l',
    targetDirChild: 'Shin.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  {
    source: 'calf_l',
    target: 'Shin.L',
    sourceDirChild: 'foot_l',
    targetDirChild: 'Foot.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  {
    source: 'foot_l',
    target: 'Foot.L',
    sourceDirChild: 'ball_l',
    targetDirChild: 'Toe.L',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  { source: 'ball_l', target: 'Toe.L' },

  // Right Leg
  {
    source: 'thigh_r',
    target: 'Thigh.R',
    sourceDirChild: 'calf_r',
    targetDirChild: 'Shin.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  {
    source: 'calf_r',
    target: 'Shin.R',
    sourceDirChild: 'foot_r',
    targetDirChild: 'Foot.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  {
    source: 'foot_r',
    target: 'Foot.R',
    sourceDirChild: 'ball_r',
    targetDirChild: 'Toe.R',
    alignLimbAxis: true,
    maxPoseCorrRad: 0.35,
  },
  { source: 'ball_r', target: 'Toe.R' },
];

export interface RetargetClipOptions {
  /** Sampling rate in Hz for baked retargeted tracks (default 30 FPS — crisp & lightweight for Android) */
  sampleRate?: number;
  /** Strip horizontal X/Z pelvis translation to prevent foot sliding in locomotion & combat */
  stripHorizontalRootMotion?: boolean;
  /** Keep vertical Y pelvis bob/crouch/kneel/sit displacement */
  keepVerticalRootMotion?: boolean;
  /** Optional vertical Y floor-safety offset in target units */
  pelvisYOffset?: number;
  /** Optional bone exclusion filter (e.g. skip upper body when using Fixing_Kneeling strictly as kneeling base) */
  excludeTargetBones?: ReadonlySet<string>;
  /** Custom output clip name */
  outputName?: string;
}

export interface RetargetDiagnostics {
  mappedBonesCount: number;
  unmappedSourceBones: string[];
  sourceHipHeight: number;
  targetHipHeight: number;
  hipScaleRatio: number;
  poseCorrectionsDeg: Record<string, number>;
}

interface PreparedBoneLink {
  entry: BoneMappingEntry;
  sourceNode: THREE.Object3D;
  targetNode: THREE.Object3D;
  sourceRestWorldQ: THREE.Quaternion;
  sourceRestWorldQInv: THREE.Quaternion;
  targetRestWorldQ: THREE.Quaternion;
  targetParentRestWorldQ: THREE.Quaternion;
  /** World-space rotation bringing target bone's bind limb axis onto source bone's bind limb axis */
  poseCorrWorldQ: THREE.Quaternion;
  /** Index of mapped parent link in links[] (-1 if parent is not in mapped chain, e.g. Hips -> Root) */
  parentLinkIdx: number;
}

/**
 * Resolves bone mapping automatically for any future humanoid GLB by matching canonical aliases
 * if exact `human.glb` names are not present.
 */
export function buildAutoHumanoidMapping(
  sourceRoot: THREE.Object3D,
  targetRoot: THREE.Object3D,
): BoneMappingEntry[] {
  const targetNames = new Set<string>();
  targetRoot.traverse((o) => {
    if (o.name) targetNames.add(o.name);
  });

  // Fast path: exact match for Professor Malakor (`human.glb`) & compatible rigs
  if (targetNames.has('Hips') && targetNames.has('UpperArm.L') && targetNames.has('Thigh.L')) {
    return UAL1_TO_MALAKOR_HUMAN_MAP.filter((e) => targetNames.has(e.target));
  }

  // Generic alias matcher for future 3D characters (Mixamo / ReadyPlayerMe / Blender / UE rigs)
  const findTarget = (patterns: RegExp[]): string | null => {
    for (const pat of patterns) {
      for (const name of targetNames) {
        if (pat.test(name)) return name;
      }
    }
    return null;
  };

  const aliasTable: Array<{
    source: string;
    patterns: RegExp[];
    isHips?: boolean;
    alignLimbAxis?: boolean;
    sourceDirChild?: string;
    maxPoseCorrRad?: number;
  }> = [
    { source: 'pelvis', patterns: [/^hips$/i, /mixamorig.*hips/i, /^pelvis$/i], isHips: true },
    { source: 'spine_01', patterns: [/^spine$/i, /^spine_?0?1$/i, /mixamorig.*spine$/i] },
    { source: 'spine_03', patterns: [/^chest$/i, /^spine_?0?[23]$/i, /upperchest/i, /mixamorig.*spine2/i] },
    { source: 'neck_01', patterns: [/^neck$/i, /^neck_?0?1$/i, /mixamorig.*neck/i] },
    { source: 'Head', patterns: [/^head$/i, /mixamorig.*head$/i] },
    { source: 'clavicle_l', patterns: [/^clavicle[._]l$/i, /leftshoulder/i, /^shoulder[._]l$/i] },
    {
      source: 'upperarm_l',
      patterns: [/^upperarm[._]l$/i, /leftarm$/i, /^upper_?arm[._]l$/i],
      alignLimbAxis: true,
      sourceDirChild: 'lowerarm_l',
      maxPoseCorrRad: 1.35,
    },
    {
      source: 'lowerarm_l',
      patterns: [/^forearm[._]l$/i, /leftforearm$/i, /^lower_?arm[._]l$/i],
      alignLimbAxis: true,
      sourceDirChild: 'hand_l',
      maxPoseCorrRad: 1.35,
    },
    { source: 'hand_l', patterns: [/^hand[._]l$/i, /lefthand$/i] },
    { source: 'clavicle_r', patterns: [/^clavicle[._]r$/i, /rightshoulder/i, /^shoulder[._]r$/i] },
    {
      source: 'upperarm_r',
      patterns: [/^upperarm[._]r$/i, /rightarm$/i, /^upper_?arm[._]r$/i],
      alignLimbAxis: true,
      sourceDirChild: 'lowerarm_r',
      maxPoseCorrRad: 1.35,
    },
    {
      source: 'lowerarm_r',
      patterns: [/^forearm[._]r$/i, /rightforearm$/i, /^lower_?arm[._]r$/i],
      alignLimbAxis: true,
      sourceDirChild: 'hand_r',
      maxPoseCorrRad: 1.35,
    },
    { source: 'hand_r', patterns: [/^hand[._]r$/i, /righthand$/i] },
    {
      source: 'thigh_l',
      patterns: [/^thigh[._]l$/i, /leftupleg$/i],
      alignLimbAxis: true,
      sourceDirChild: 'calf_l',
      maxPoseCorrRad: 0.35,
    },
    {
      source: 'calf_l',
      patterns: [/^shin[._]l$/i, /^calf[._]l$/i, /leftleg$/i],
      alignLimbAxis: true,
      sourceDirChild: 'foot_l',
      maxPoseCorrRad: 0.35,
    },
    { source: 'foot_l', patterns: [/^foot[._]l$/i, /leftfoot$/i] },
    { source: 'ball_l', patterns: [/^toe[._]l$/i, /^ball[._]l$/i, /lefttoebase$/i] },
    {
      source: 'thigh_r',
      patterns: [/^thigh[._]r$/i, /rightupleg$/i],
      alignLimbAxis: true,
      sourceDirChild: 'calf_r',
      maxPoseCorrRad: 0.35,
    },
    {
      source: 'calf_r',
      patterns: [/^shin[._]r$/i, /^calf[._]r$/i, /rightleg$/i],
      alignLimbAxis: true,
      sourceDirChild: 'foot_r',
      maxPoseCorrRad: 0.35,
    },
    { source: 'foot_r', patterns: [/^foot[._]r$/i, /rightfoot$/i] },
    { source: 'ball_r', patterns: [/^toe[._]r$/i, /^ball[._]r$/i, /righttoebase$/i] },
  ];

  const resolved: BoneMappingEntry[] = [];
  const sourceToTarget = new Map<string, string>();
  for (const row of aliasTable) {
    if (!sourceRoot.getObjectByName(row.source)) continue;
    const tName = findTarget(row.patterns);
    if (!tName) continue;
    sourceToTarget.set(row.source, tName);
    resolved.push({
      source: row.source,
      target: tName,
      isHips: row.isHips,
      alignLimbAxis: row.alignLimbAxis,
      sourceDirChild: row.sourceDirChild,
      maxPoseCorrRad: row.maxPoseCorrRad,
    });
  }

  for (const entry of resolved) {
    if (entry.sourceDirChild && !entry.targetDirChild) {
      entry.targetDirChild = sourceToTarget.get(entry.sourceDirChild);
    }
  }
  return resolved;
}

/**
 * Clones only the bone/node hierarchy of a GLTF scene (WITHOUT SkinnedMeshes or textures)
 * so we can evaluate source AnimationClips cleanly in memory without ever rendering the library avatar!
 */
export function buildLightweightSkeletonClone(scene: THREE.Object3D): THREE.Group {
  const cloneNode = (src: THREE.Object3D): THREE.Object3D => {
    const node = (src as THREE.Bone).isBone ? new THREE.Bone() : new THREE.Object3D();
    node.name = src.name;
    node.position.copy(src.position);
    node.quaternion.copy(src.quaternion);
    node.scale.copy(src.scale);
    for (const child of src.children) {
      // Skip meshes completely — we NEVER render or clone the demo avatar geometry!
      if ((child as THREE.Mesh).isMesh) continue;
      node.add(cloneNode(child));
    }
    return node;
  };
  const wrapper = new THREE.Group();
  wrapper.name = 'Nexus_Retarget_SourceRig';
  for (const child of scene.children) {
    if ((child as THREE.Mesh).isMesh) continue;
    wrapper.add(cloneNode(child));
  }
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

/**
 * Captures bind/rest state for both skeletons and computes exact world-space T->A pose corrections.
 */
function prepareRetargetLinks(
  sourceRig: THREE.Object3D,
  targetRig: THREE.Object3D,
  mapping: readonly BoneMappingEntry[],
): {
  links: PreparedBoneLink[];
  sourceHipsRestWorldPos: THREE.Vector3;
  targetHipsRestLocalPos: THREE.Vector3;
  targetHipsParentRestWorldQInv: THREE.Quaternion;
  hipScaleRatio: number;
  diagnostics: RetargetDiagnostics;
} {
  sourceRig.updateMatrixWorld(true);
  targetRig.updateMatrixWorld(true);

  const sourceByName = new Map<string, THREE.Object3D>();
  sourceRig.traverse((o) => {
    if (o.name && !sourceByName.has(o.name)) sourceByName.set(o.name, o);
  });

  const targetByName = new Map<string, THREE.Object3D>();
  targetRig.traverse((o) => {
    if (o.name && !targetByName.has(o.name)) targetByName.set(o.name, o);
  });

  const links: PreparedBoneLink[] = [];
  const targetToLinkIdx = new Map<string, number>();
  const unmappedSourceBones: string[] = [];
  const poseCorrectionsDeg: Record<string, number> = {};

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const vSrc = new THREE.Vector3();
  const vTgt = new THREE.Vector3();

  const PROTECTED_FACE_BONE_RE = /(jaw|eye|eyelid|brow|lip|mouth|cheek|nose|tongue|face|hair)/i;

  for (const entry of mapping) {
    if (PROTECTED_FACE_BONE_RE.test(entry.target) || PROTECTED_FACE_BONE_RE.test(entry.source)) {
      continue;
    }
    const sNode = sourceByName.get(entry.source);
    const tNode = targetByName.get(entry.target);
    if (!sNode || !tNode) {
      unmappedSourceBones.push(entry.source);
      continue;
    }

    const sWorldQ = new THREE.Quaternion();
    sNode.getWorldQuaternion(sWorldQ);
    const tWorldQ = new THREE.Quaternion();
    tNode.getWorldQuaternion(tWorldQ);

    const tParentWorldQ = new THREE.Quaternion();
    if (tNode.parent) tNode.parent.getWorldQuaternion(tParentWorldQ);

    const poseCorrWorldQ = new THREE.Quaternion();
    if (entry.alignLimbAxis && entry.sourceDirChild && entry.targetDirChild) {
      const sChild = sourceByName.get(entry.sourceDirChild);
      const tChild = targetByName.get(entry.targetDirChild);
      if (sChild && tChild) {
        sNode.getWorldPosition(pA);
        sChild.getWorldPosition(pB);
        vSrc.subVectors(pB, pA);

        tNode.getWorldPosition(pA);
        tChild.getWorldPosition(pB);
        vTgt.subVectors(pB, pA);

        if (vSrc.lengthSq() > 1e-6 && vTgt.lengthSq() > 1e-6) {
          vSrc.normalize();
          vTgt.normalize();
          // Shortest-arc world rotation rotating target's rest bone vector onto source's rest bone vector
          poseCorrWorldQ.setFromUnitVectors(vTgt, vSrc);
          const angle = 2 * Math.acos(THREE.MathUtils.clamp(poseCorrWorldQ.w, -1, 1));
          const maxAng = entry.maxPoseCorrRad ?? 1.35;
          if (angle > maxAng && angle > 1e-5) {
            poseCorrWorldQ.slerp(new THREE.Quaternion(), 1 - maxAng / angle);
          }
          poseCorrectionsDeg[entry.target] = Math.round(THREE.MathUtils.radToDeg(Math.min(angle, maxAng)) * 10) / 10;
        }
      }
    }

    // Find nearest mapped ancestor of targetNode
    let parentLinkIdx = -1;
    let cursor = tNode.parent;
    while (cursor) {
      const found = targetToLinkIdx.get(cursor.name);
      if (found !== undefined) {
        parentLinkIdx = found;
        break;
      }
      cursor = cursor.parent;
    }

    targetToLinkIdx.set(entry.target, links.length);
    links.push({
      entry,
      sourceNode: sNode,
      targetNode: tNode,
      sourceRestWorldQ: sWorldQ,
      sourceRestWorldQInv: sWorldQ.clone().invert(),
      targetRestWorldQ: tWorldQ,
      targetParentRestWorldQ: tParentWorldQ,
      poseCorrWorldQ,
      parentLinkIdx,
    });
  }

  const hipsLink = links.find((l) => l.entry.isHips) ?? links[0];
  const sourceHipsRestWorldPos = new THREE.Vector3();
  const targetHipsRestWorldPos = new THREE.Vector3();
  const targetHipsRestLocalPos = new THREE.Vector3();
  const targetHipsParentRestWorldQInv = new THREE.Quaternion();

  if (hipsLink) {
    hipsLink.sourceNode.getWorldPosition(sourceHipsRestWorldPos);
    hipsLink.targetNode.getWorldPosition(targetHipsRestWorldPos);
    targetHipsRestLocalPos.copy(hipsLink.targetNode.position);
    targetHipsParentRestWorldQInv.copy(hipsLink.targetParentRestWorldQ).invert();
  }

  // Measure target root scale so hip scale ratio stays in target local units
  const targetWorldScale = new THREE.Vector3(1, 1, 1);
  if (hipsLink?.targetNode.parent) {
    hipsLink.targetNode.parent.getWorldScale(targetWorldScale);
  }
  const sourceHipHeight = Math.max(0.2, sourceHipsRestWorldPos.y);
  const targetHipHeight = Math.max(0.2, targetHipsRestWorldPos.y / Math.max(0.01, targetWorldScale.y));
  const hipScaleRatio = THREE.MathUtils.clamp(targetHipHeight / sourceHipHeight, 0.55, 1.85);

  return {
    links,
    sourceHipsRestWorldPos,
    targetHipsRestLocalPos,
    targetHipsParentRestWorldQInv,
    hipScaleRatio,
    diagnostics: {
      mappedBonesCount: links.length,
      unmappedSourceBones,
      sourceHipHeight,
      targetHipHeight,
      hipScaleRatio,
      poseCorrectionsDeg,
    },
  };
}

/**
 * Retargets a single source AnimationClip from `sourceRig` onto `targetRig`, returning
 * a clean, Android-optimized `THREE.AnimationClip` containing ONLY safe quaternion tracks
 * (plus scaled pelvis translation) — ZERO scale tracks, ZERO non-root position tracks!
 */
export function retargetAnimationClip(
  sourceClip: THREE.AnimationClip,
  sourceRigTemplate: THREE.Object3D,
  targetRigAtRest: THREE.Object3D,
  mapping: readonly BoneMappingEntry[] = UAL1_TO_MALAKOR_HUMAN_MAP,
  options: RetargetClipOptions = {},
): { clip: THREE.AnimationClip; diagnostics: RetargetDiagnostics } {
  const sampleRate = options.sampleRate ?? 30;
  const stripXZ = options.stripHorizontalRootMotion ?? true;
  const keepY = options.keepVerticalRootMotion ?? true;
  const pelvisYOffset = options.pelvisYOffset ?? 0;
  const exclude = options.excludeTargetBones;

  // Work on a lightweight isolated bone hierarchy so we never mutate the template
  const evalSourceRig = buildLightweightSkeletonClone(sourceRigTemplate);
  const {
    links,
    sourceHipsRestWorldPos,
    targetHipsRestLocalPos,
    targetHipsParentRestWorldQInv,
    hipScaleRatio,
    diagnostics,
  } = prepareRetargetLinks(evalSourceRig, targetRigAtRest, mapping);

  const duration = Math.max(0.033, sourceClip.duration);
  const numFrames = Math.max(2, Math.round(duration * sampleRate) + 1);
  const times = new Float32Array(numFrames);

  // Allocate flat track buffers per mapped link
  const quatBuffers: Float32Array[] = links.map(() => new Float32Array(numFrames * 4));
  const hipsLinkIdx = links.findIndex((l) => l.entry.isHips);
  const hipsPosBuffer = hipsLinkIdx >= 0 ? new Float32Array(numFrames * 3) : null;

  const mixer = new THREE.AnimationMixer(evalSourceRig);
  const action = mixer.clipAction(sourceClip);
  action.reset();
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.play();

  // Reusable scratch math (zero GC churn inside sample loop)
  const qSrcWorld = new THREE.Quaternion();
  const qDeltaWorld = new THREE.Quaternion();
  const qTargetWorld = new THREE.Quaternion();
  const qParentWorldInv = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const prevQuats: THREE.Quaternion[] = links.map(() => new THREE.Quaternion());
  const computedTargetWorldQ: THREE.Quaternion[] = links.map(() => new THREE.Quaternion());
  const vSrcHipsPos = new THREE.Vector3();
  const vDeltaPos = new THREE.Vector3();
  const vLocalHips = new THREE.Vector3();

  for (let f = 0; f < numFrames; f++) {
    const t = f === numFrames - 1 ? duration : (f / (numFrames - 1)) * duration;
    times[f] = t;

    mixer.setTime(t);
    evalSourceRig.updateMatrixWorld(true);

    for (let i = 0; i < links.length; i++) {
      const link = links[i];

      // 1) World-space rotation delta of source bone from its rest pose: ΔW = W_S(t) * inv(W_S_rest)
      link.sourceNode.getWorldQuaternion(qSrcWorld);
      qDeltaWorld.copy(qSrcWorld).multiply(link.sourceRestWorldQInv);

      // Protect Neck & Head against extreme library twists that distort head/hair posture
      if (link.entry.target === 'Head' || link.entry.target === 'Neck') {
        const halfAngle = Math.acos(THREE.MathUtils.clamp(Math.abs(qDeltaWorld.w), 0, 1));
        const angle = halfAngle * 2;
        const maxHeadAngle = link.entry.target === 'Head' ? 0.65 : 0.45;
        if (angle > maxHeadAngle && angle > 1e-4) {
          qDeltaWorld.slerp(new THREE.Quaternion(), 1 - maxHeadAngle / angle);
        }
      }

      // 2) Desired world-space orientation of target bone, applying T->A pose correction cleanly:
      //    W_T_target = ΔW * Q_poseCorr * W_T_rest
      qTargetWorld
        .copy(qDeltaWorld)
        .multiply(link.poseCorrWorldQ)
        .multiply(link.targetRestWorldQ)
        .normalize();

      computedTargetWorldQ[i].copy(qTargetWorld);

      // 3) Convert into target bone's LOCAL space using ALREADY-animated parent's world quaternion!
      if (link.parentLinkIdx >= 0) {
        qParentWorldInv.copy(computedTargetWorldQ[link.parentLinkIdx]).invert();
      } else {
        qParentWorldInv.copy(link.targetParentRestWorldQ).invert();
      }
      qLocal.copy(qParentWorldInv).multiply(qTargetWorld).normalize();

      // Ensure quaternion hemisphere continuity across consecutive frames (prevents slerp flips!)
      if (f > 0 && qLocal.dot(prevQuats[i]) < 0) {
        qLocal.set(-qLocal.x, -qLocal.y, -qLocal.z, -qLocal.w);
      }
      prevQuats[i].copy(qLocal);

      const buf = quatBuffers[i];
      const off = f * 4;
      buf[off] = qLocal.x;
      buf[off + 1] = qLocal.y;
      buf[off + 2] = qLocal.z;
      buf[off + 3] = qLocal.w;
    }

    // 4) Pelvis position track ONLY (scaled by exact hip height ratio, XZ optionally stripped)
    if (hipsPosBuffer && hipsLinkIdx >= 0) {
      const hipsLink = links[hipsLinkIdx];
      hipsLink.sourceNode.getWorldPosition(vSrcHipsPos);
      vDeltaPos.subVectors(vSrcHipsPos, sourceHipsRestWorldPos);
      if (stripXZ) {
        vDeltaPos.x = 0;
        vDeltaPos.z = 0;
      }
      if (!keepY) {
        vDeltaPos.y = 0;
      }
      vDeltaPos.multiplyScalar(hipScaleRatio);
      vDeltaPos.y += pelvisYOffset;

      // Rotate world displacement into target Hips' parent local space (handles Root 180° Y automatically!)
      vDeltaPos.applyQuaternion(targetHipsParentRestWorldQInv);
      vLocalHips.copy(targetHipsRestLocalPos).add(vDeltaPos);

      // Guardrail: never allow pelvis to sink underground or shoot into orbit
      vLocalHips.y = THREE.MathUtils.clamp(vLocalHips.y, 0.24, targetHipsRestLocalPos.y + 0.95);

      const pOff = f * 3;
      hipsPosBuffer[pOff] = vLocalHips.x;
      hipsPosBuffer[pOff + 1] = vLocalHips.y;
      hipsPosBuffer[pOff + 2] = vLocalHips.z;
    }
  }

  mixer.stopAllAction();
  mixer.uncacheRoot(evalSourceRig);

  // Build final AnimationClip tracks (STRICT: only quaternion tracks + Hips position; ZERO scale tracks!)
  const tracks: THREE.KeyframeTrack[] = [];
  for (let i = 0; i < links.length; i++) {
    const targetName = links[i].entry.target;
    if (exclude && exclude.has(targetName)) continue;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${targetName}.quaternion`, times, quatBuffers[i]));
  }
  if (hipsPosBuffer && hipsLinkIdx >= 0) {
    const hipsName = links[hipsLinkIdx].entry.target;
    if (!exclude || !exclude.has(hipsName)) {
      tracks.push(new THREE.VectorKeyframeTrack(`${hipsName}.position`, times, hipsPosBuffer));
    }
  }

  const outClip = new THREE.AnimationClip(
    options.outputName ?? sourceClip.name,
    duration,
    tracks,
  );
  outClip.optimize();

  return { clip: outClip, diagnostics };
}
