import type { Group, Object3D } from 'three';
import { characterLoader, type CharacterModel } from './CharacterLoader';
import { resolveCharacterForm } from './CharacterRegistry';
import { AnimationController, type CharacterAction } from './AnimationController';
import { TransformationController } from './TransformationController';
import type { AnimClip } from '../characterMesh';

const clips: Partial<Record<AnimClip, CharacterAction>> = {
 idle:'Idle', walk:'Walk', run:'Run', strafe_l:'Walk', strafe_r:'Walk', retreat:'Walk',
 jump:'Jump', punch:'Punch', kick:'ElbowSlash', dodge:'Jump', stumble:'HitReaction', scratch_head:'Idle', heavy:'QuadPunch', grab:'Grab', block:'Block',
 charge:'PowerUp', cast:'Roar', hit:'HitReaction', knockdown:'Knockdown',
 ko:'Defeat', surrender:'Defeat', victory:'Victory',
};

/** Experimental visual overlay; original rig remains the gameplay authority. */
export class FighterVisualAdapter {
 static readonly instances = new WeakMap<Group, FighterVisualAdapter>();
 private model?: CharacterModel;
 private animation?: AnimationController;
 private transform = new TransformationController();
 private generation = 0;
 private hidden: Object3D[] = [];
 private lastClip?: AnimClip;
 private suppressLegacy() {
   if (!this.model) return;
   for (const o of this.root.children) {
     if (o === this.model.root) continue;
     if (o.visible && !this.hidden.includes(o)) this.hidden.push(o);
     o.visible = false;
   }
 }
 private requested?: string;
 constructor(private root: Group, private studentId: string, private legacyBody: Object3D[]) { FighterVisualAdapter.instances.set(root, this); }
 get active() { return Boolean(this.model); }
 cinematic(action: CharacterAction, dt: number) {
   if (!this.model) return;
   this.model.root.position.y = 0;
   this.suppressLegacy();
   this.animation?.play(action);
   this.animation?.update(dt);
 }
 update(hp: number, maxHp: number, clip: AnimClip, dt: number, airHeight = 0) {
   if (this.studentId === 'vilao_mahoraga' && maxHp > 0 && hp <= maxHp / 2) this.transform.onHealthBarsLost(1);
   const form = this.transform.form;
   if (this.requested !== form) {
     this.requested = form;
     void this.load(form);
   }
   if (this.model) {
     this.model.root.position.y = airHeight;
     this.suppressLegacy();
   }
   this.animation?.play(clips[clip] ?? 'Idle', this.lastClip !== clip);
   this.lastClip = clip;
   this.animation?.update(dt);
 }
 private async load(form: string) {
   const generation = ++this.generation;
   this.clearModel();
   const asset = resolveCharacterForm(this.studentId, form);
   if (!asset) return;
   try {
     const model = await characterLoader.load(asset.path, asset);
     if (generation !== this.generation) { model.dispose(); return; }
     this.model = model;
     this.animation = new AnimationController(model, asset.animations);
     this.animation.play('Idle');
     this.hidden = this.legacyBody.filter(o => o.visible);
     this.hidden.forEach(o => { o.visible = false; });
     this.root.add(model.root);
     this.suppressLegacy();
     console.info('Malakor GLB missing animations:', this.animation.missing());
   } catch (error) { console.warn('Character GLB unavailable; using legacy rig', error); }
 }
 private clearModel() {
   this.model?.dispose();
   this.model = undefined;
   this.animation = undefined;
   this.hidden.forEach(o => { o.visible = true; });
   this.hidden = [];
 }
 dispose() { FighterVisualAdapter.instances.delete(this.root); this.generation++; this.clearModel(); }
}
