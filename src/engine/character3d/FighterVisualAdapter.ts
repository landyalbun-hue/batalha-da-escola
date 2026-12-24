import { Bone, Quaternion, Mesh, MeshStandardMaterial, Group, IcosahedronGeometry, MeshBasicMaterial, Vector3, type Object3D } from 'three';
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
     if (o === this.model.root || o === this.rupture) continue;
     if (o.visible && !this.hidden.includes(o)) this.hidden.push(o);
     o.visible = false;
   }
 }
 private requested?: string;
 private prepared?: CharacterModel;
 private preparing = false;
 private disposed = false;
 private sequence = ['TransformationStart','TransformationPain','TransformationKneel','TransformationScream'];
 private rupture?: Group;
 private ruptureTime = 0;
 private fragments: {mesh: Mesh; origin: Vector3; velocity: Vector3}[] = [];
 private dissolve = {value: 0};
 private installRupture(model: CharacterModel) {
   if (this.rupture) return;
   const group = new Group(); this.rupture = group; this.root.add(group);
   const geo = new IcosahedronGeometry(0.045,0);
   const dark = new MeshBasicMaterial({color:0x24132d});
   const red = new MeshBasicMaterial({color:0xff2449});
   for(let i=0;i<48;i++){
     const a=i*2.39996, y=0.35+(i%12)*0.12;
     const origin=new Vector3(Math.cos(a)*0.24,y,Math.sin(a)*0.24);
     const mesh=new Mesh(geo,i%3===0?red:dark);
     mesh.position.copy(origin); mesh.scale.set(0.7,2.1,0.8); mesh.visible=false;
     group.add(mesh);
     this.fragments.push({mesh,origin,velocity:new Vector3(Math.cos(a)*(0.6+i%4*0.2),0.7+i%5*0.22,Math.sin(a)*(0.6+i%4*0.2))});
   }
   const seen=new Set<MeshStandardMaterial>();
   model.root.traverse(o=>{
     if(!(o instanceof Mesh))return;
     for(const m of Array.isArray(o.material)?o.material:[o.material]){
       if(!(m instanceof MeshStandardMaterial)||seen.has(m))continue;
       seen.add(m);
       const previous=m.onBeforeCompile.bind(m);
       m.onBeforeCompile=(shader,renderer)=>{
         previous(shader,renderer);
         shader.uniforms.nexusRupture=this.dissolve;
         shader.vertexShader='varying vec3 nexusLocal;\n'+shader.vertexShader;
         shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnexusLocal = position;');
         shader.fragmentShader='uniform float nexusRupture; varying vec3 nexusLocal;\n'+shader.fragmentShader;
         shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
           float n=0.5+0.25*sin(nexusLocal.x*43.0+sin(nexusLocal.y*29.0))+0.25*sin(nexusLocal.z*37.0+nexusLocal.y*19.0);
           if(nexusRupture>0.001){
             float threshold=nexusRupture*1.08-0.08;
             if(n<threshold)discard;
             float edge=1.0-smoothstep(0.015,0.09,n-threshold);
             totalEmissiveRadiance+=vec3(3.0,0.025,0.16)*edge;
           }`);
       };
       m.customProgramCacheKey=()=> 'nexus-malakor-rupture-v1';
       m.needsUpdate=true;
     }
   });
 }
 private updateRupture(model: CharacterModel, dt: number, progress: number) {
   this.installRupture(model);
   this.dissolve.value=this.phase===3?0.22+progress*0.78:this.phase===2?0.05+progress*0.17:0;
   this.ruptureTime+=dt;
   this.fragments.forEach((f,i)=>{
     const t=this.ruptureTime-i*0.025;
     f.mesh.visible=t>=0&&t<1.65;
     if(f.mesh.visible){
       f.mesh.position.copy(f.origin).addScaledVector(f.velocity,t);
       f.mesh.position.y-=0.55*t*t;
       f.mesh.rotation.set(t*3+i,t*5,t*2);
       f.mesh.scale.setScalar(Math.max(0.05,1-t/1.65));
     }
   });
 }
 private clearRupture(){
   if(this.rupture){
     const gs=new Set<import('three').BufferGeometry>(),ms=new Set<import('three').Material>();
     this.fragments.forEach(f=>{gs.add(f.mesh.geometry);for(const m of Array.isArray(f.mesh.material)?f.mesh.material:[f.mesh.material])ms.add(m);});
     this.rupture.removeFromParent();gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
   }
   this.rupture=undefined;this.fragments=[];this.ruptureTime=0;this.dissolve={value:0};
 }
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
     if (this.phase >= 2) this.updateRupture(model,step,this.elapsed/duration);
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
 boneWorld(pattern: RegExp): Vector3 | undefined {
   let found: Bone | undefined;
   this.model?.root.traverse(o=>{if(!found && o instanceof Bone && pattern.test(o.name))found=o;});
   return found?.getWorldPosition(new Vector3());
 }
 private enlargeHumanHead(model: CharacterModel) {
   let head: Bone | undefined;
   model.root.traverse(o=>{if(!head && o instanceof Bone && /(?:^|[:_.])head(?:$|[_.])|^mixamorigHead$/i.test(o.name))head=o;});
   if(head)head.scale.multiplyScalar(1.10);
 }
 private boxingTime=0;
 private boxingClip?: AnimClip;
 private aimArm(bone: Bone, direction: Vector3, weight: number) {
   const child=bone.children.find(o=>o instanceof Bone);
   if(!child||!bone.parent)return;
   bone.updateWorldMatrix(true,true);
   const current=child.getWorldPosition(new Vector3()).sub(bone.getWorldPosition(new Vector3())).normalize();
   if(current.lengthSq()<0.001)return;
   const world=bone.getWorldQuaternion(new Quaternion());
   const target=new Quaternion().setFromUnitVectors(current,direction.clone().normalize()).multiply(world);
   const local=bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(target);
   bone.quaternion.slerp(local,weight);
 }
 private poseBoxing(clip: AnimClip, dt: number) {
   if(this.studentId!=='vilao_mahoraga'||!this.model)return;
   if(this.boxingClip!==clip){this.boxingClip=clip;this.boxingTime=0;}
   this.boxingTime+=dt;
   if(clip!=='punch'&&clip!=='heavy')return;
   const monster=this.requested==='transformed';
   const arms: Bone[]=[];
   this.model.root.traverse(o=>{if(o instanceof Bone&&/upper.?arm|(?:^|[:_.])arm(?:[_.]|$)|mixamorig(?:left|right)arm/i.test(o.name)&&!/fore|lower|twist/i.test(o.name))arms.push(o);});
   if(!arms.length)return;
   const count=monster&&clip==='heavy'?Math.min(4,arms.length):1;
   const duration=clip==='heavy'?0.8:0.36;
   const phase=Math.min(0.999,this.boxingTime/duration);
   if(this.boxingTime>=duration)return;
   const index=Math.floor(phase*count);
   const weight=Math.sin(Math.PI*(phase*count-index))*0.92;
   const arm=arms[(index+(clip==='heavy'?1:0))%arms.length];
   const forward=new Vector3(0,0,1).applyQuaternion(this.root.getWorldQuaternion(new Quaternion()));
   this.aimArm(arm,forward,weight);
   const fore=arm.children.find(o=>o instanceof Bone&&/fore|lower/i.test(o.name));
   if(fore instanceof Bone)this.aimArm(fore,forward,weight);
 }
 cinematicKneel(dt:number,lookUp:number) {
   if(!this.model||this.studentId!=='vilao_mahoraga')return;
   this.cinematic('Idle',dt);
   const p=Math.max(0,Math.min(1,lookUp));
   this.model.root.position.y=-0.55*(1-p);
   this.model.root.traverse(o=>{
     if(!(o instanceof Bone))return;
     const n=o.name.toLowerCase();
     if(/thigh|upper.?leg|upleg/.test(n))o.rotateX(-0.85*(1-p));
     else if(/calf|shin|lower.?leg/.test(n))o.rotateX(1.45*(1-p));
     else if(/(?:^|[:_.])head(?:$|[_.])|mixamorighead/.test(n))o.rotateX(0.35*(1-p));
   });
 }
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
   this.poseBoxing(clip,dt);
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
     if(form === 'human' && this.studentId === 'vilao_mahoraga') this.enlargeHumanHead(model);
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
   this.clearRupture();
   this.model?.dispose();
   this.model = undefined;
   this.animation = undefined;
   this.hidden.forEach(o => { o.visible = true; });
   this.hidden = [];
 }
 dispose() { this.disposed = true; this.prepared?.dispose(); this.prepared = undefined; FighterVisualAdapter.instances.delete(this.root); this.generation++; this.clearModel(); }
}
