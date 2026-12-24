import { Bone, Mesh, Quaternion, Euler, type Object3D } from 'three';
export interface FacialPose {
  morphs?: Readonly<Record<string, number>>;
  /** Local rotation offsets in radians, relative to the current animation pose. */
  bones?: Readonly<Record<string, readonly [number,number,number]>>;
}
export class FacialExpressionController {
  private bones = new Map<string, Bone>();
  private meshes: Mesh[] = [];
  private previous = new Map<Bone, Quaternion>();
  private previousMorphs: {mesh: Mesh; index: number; value: number}[] = [];
  constructor(root: Object3D) {
    root.traverse(o => {
      if (o instanceof Bone) this.bones.set(o.name, o);
      if (o instanceof Mesh && o.morphTargetDictionary && o.morphTargetInfluences) this.meshes.push(o);
    });
  }
  /** Restore before mixer.update, then apply after mixer.update to avoid accumulating offsets. */
  restore() {
    for (const [bone, rotation] of this.previous) bone.quaternion.copy(rotation);
    this.previous.clear();
    for (const {mesh,index,value} of this.previousMorphs) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = value;
    this.previousMorphs = [];
  }
  apply(pose: FacialPose, strength = 1) {
    this.restore();
    const w = Math.max(0, Math.min(1, strength));
    for (const [name, angles] of Object.entries(pose.bones ?? {})) {
      const bone = this.bones.get(name);
      if (!bone) continue;
      this.previous.set(bone, bone.quaternion.clone());
      bone.quaternion.multiply(new Quaternion().setFromEuler(new Euler(angles[0]*w, angles[1]*w, angles[2]*w)));
    }
    for (const mesh of this.meshes) for (const [name,value] of Object.entries(pose.morphs ?? {})) {
      const index = mesh.morphTargetDictionary?.[name];
      if (index === undefined || !mesh.morphTargetInfluences) continue;
      this.previousMorphs.push({mesh,index,value:mesh.morphTargetInfluences[index]});
      mesh.morphTargetInfluences[index] = Math.max(0, Math.min(1,value*w));
    }
  }
  boneNames() { return [...this.bones.keys()]; }
}
