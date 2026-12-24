import { Mesh, MeshStandardMaterial, type Group, type Object3D } from 'three';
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
 private prepared?: CharacterModel;
 private preparing = false;
 private disposed = false;
 private sequence = ['TransformationStart','TransformationPain','TransformationKneel','TransformationScream'];
 private phase = -1;
 private wait = 0;
 get transitioning() { return this.phase >= 0; }
 get transitionProgress() { return Math.min(1,Math.max(0,(this.phase + this.elapsed/3)/4)); }
 private elapsed = 0;
 private scar(model: CharacterModel, intensity: number) {
   model.root.traverse(o => {
     if (!(o instanceof Mesh)) return;
     for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
       if (m instanceof MeshStandardMaterial && /scar.mask/i.test(m.name)) {
         m.emissive.setRGB(1,0.008,0.018); m.emissiveIntensity = intensity;
       }
     }
   });
 }
 private async preloadMonster() {
   const asset = resolveCharacterForm(this.studentId,'transformed');
   if (!asset || this.preparing || this.prepared) return;
   this.preparing = true;
   try {
     const model = await characterLoader.load(asset.path,asset);
     if (this.disposed) model.dispose(); else this.prepared = model;
   } catch(e) { console.warn('Monster preload failed',e); }
   finally { this.preparing = false; }
 }
 private advanceTransition(dt: number) {
   const model = this.model;
   if (!model) return;
   while (this.phase >= 0 && this.phase < this.sequence.length) {
     const name = this.sequence[this.phase];
     const clip = model.clips.find(c => c.name === name);
     if (!clip || clip.duration <= 0) { this.phase++; this.elapsed = 0; continue; }
     if (this.elapsed === 0) model.play(name,0,false);
     const duration = clip.duration * (this.phase === 3 ? 0.72 : 1);
     const step = Math.min(Math.max(0,dt),Math.max(0,duration-this.elapsed));
     model.update(step); this.elapsed += step; dt -= step;
     this.scar(model,0.5 + (this.phase + this.elapsed/duration)*0.8);
     if (this.phase === 3) model.root.traverse(o => {
       if (!(o instanceof Mesh)) return;
       for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
         m.transparent = true; m.opacity = Math.max(0.08,1-this.elapsed/duration);
       }
     });
     if (this.elapsed + 1e-6 < duration) return;
     this.phase++; this.elapsed = 0;
   }
   if (this.phase === this.sequence.length && !this.prepared) {
     this.wait += dt;
     if (this.wait > 3) { this.phase = -1; this.requested = 'transformed'; void this.load('transformed'); }
   }
   if (this.phase === this.sequence.length && this.prepared) {
     const next = this.prepared; this.prepared = undefined;
     this.clearModel(); this.model = next; this.root.add(next.root);
     this.animation = new AnimationController(next);
     this.animation.play('Roar'); this.requested = 'transformed';
     this.lastClip = undefined; this.phase = -1; this.suppressLegacy();
   }
 }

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
   if (this.studentId === 'vilao_mahoraga' && hp > 0 && maxHp > 0 && hp <= maxHp / 2) this.transform.onHealthBarsLost(1);
   if (this.studentId === 'vilao_mahoraga' && this.requested === 'human' && this.model) {
     this.scar(this.model,Math.max(0,Math.min(1,1-hp/maxHp))*3);
     if (this.transform.form === 'transformed') {
       if (!this.prepared) void this.preloadMonster();
       if (this.phase < 0) { this.phase = 0; this.elapsed = 0; this.wait = 0; }
       this.suppressLegacy(); this.advanceTransition(dt); return;
     }
   }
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
     this.animation = new AnimationController(model, form === 'human' ? {
       ...asset.animations, ElbowSlash:'Kick', QuadPunch:'HeavyAttack', Grab:'HeavyAttack', PowerUp:'EnergyCharge', Roar:'EnergySlash'
     } : asset.animations);
     if (form === 'human' && this.studentId === 'vilao_mahoraga') void this.preloadMonster();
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
 dispose() { this.disposed = true; this.prepared?.dispose(); this.prepared = undefined; FighterVisualAdapter.instances.delete(this.root); this.generation++; this.clearModel(); }
}
