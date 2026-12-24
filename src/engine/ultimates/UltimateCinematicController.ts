import * as THREE from 'three';
import { FighterVisualAdapter } from '../character3d/FighterVisualAdapter';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  getUltimateDefinition,
  UltimateActorPose,
  UltimateDefinition,
  UltimateDefenderPose,
  UltimatePhaseCue,
} from './ultimateRegistry';
import { UltimateCameraController } from './UltimateCameraController';
import {
  CinematicTransformationController,
  classifyEnemyPower,
} from './CinematicTransformationController';
import { UltimateVFXController } from './UltimateVFXController';
import { UltimateAudioController } from './UltimateAudioController';
import { UltimateDamageController } from './UltimateDamageController';
import { ClarkColossusPunchCinematic } from './ClarkColossusPunchCinematic';
import {
  LukeCartoonHudEffects,
  LukeProtagonistUltimateCinematic,
} from './LukeProtagonistUltimateCinematic';
import { VxSupremaciaElementalCinematic } from './VxSupremaciaElementalCinematic';
import { VxDragaoCelestialCinematic } from './VxDragaoCelestialCinematic';
import {
  AliceAbismoPesadelosCinematic,
  AliceCinematicHudEffects,
} from './AliceAbismoPesadelosCinematic';
import { AliceHorizonteLoucuraCinematic } from './AliceHorizonteLoucuraCinematic';
import type { PedroCinematicHudEffects } from './PedroMagneticAssets';
import { PedroPontaIncandescenteCinematic } from './PedroPontaIncandescenteCinematic';
import { PedroColapsoMagneticoCinematic } from './PedroColapsoMagneticoCinematic';
import type { ElementalCinematicHudEffects } from './ElementalCinematicShared';
import {
  GabrielPunhosTitasCinematic,
  GabrielTitaPrimordialCinematic,
} from './GabrielGeoCinematics';
import {
  IsadoraFragmentacaoMentalCinematic,
  IsadoraSoberaniaConscienciaCinematic,
} from './IsadoraTelepatiaCinematics';
import {
  MiguelDragaoJulgamentoCinematic,
  MiguelVelocidadeRelampagoCinematic,
} from './MiguelEletroCinematics';
import {
  BiancaDancaMilLaminasCinematic,
  BiancaImperatrizFuracoesCinematic,
} from './BiancaAeroCinematics';
import {
  GorathColapsoContinentalCinematic,
  GorathPunhoNucleoCinematic,
  IgnarDragaoInfernoCinematic,
  IgnarSolExtincaoCinematic,
} from './PrimordialGorathIgnarCinematics';
import {
  ZephyrosPrisaoTornadosCinematic,
  ZephyrosJulgamentoAtmosfericoCinematic,
  ThalassLeviataAbissalCinematic,
  ThalassPressaoProfundezasCinematic,
} from './PrimordialZephyrosThalassCinematics';
import {
  RaikronDeusTempestadeCinematic,
  RaikronDragaoPlasmaCinematic,
  SylvarFlorestaCondenacaoCinematic,
  SylvarFlorApocalipseCinematic,
} from './PrimordialRaikronSylvarCinematics';
import {
  NexusConvergenciaSeisElementosCinematic,
  NexusGeneseApocalipseCinematic,
} from './PrimordialNexusCinematics';

export interface UltimateParticipant {
  side: 1 | 2;
  studentId: string;
  characterName: string;
  level: number;
  maxHp: number;
  hp: number;
  rig: ArticulatedCharacterRig;
  pos: THREE.Vector3;
  facing: number;
  /** Optional enemy/self power id for adaptive cutscenes (Naomi & Malakor) */
  powerId?: string;
  /** Optional Clark Kenny sunglasses intact check */
  clarkGlassesBroken?: boolean;
}

export interface UltimateCutsceneHudState {
  active: boolean;
  tier: 1 | 2;
  attackerSide: 1 | 2;
  attackerName: string;
  dialogueSpeaker: string | null;
  title: string;
  dialogue: string | null;
  primaryColor: string;
  accentColor: string;
  progress: number;
  flashAlpha: number;
  speedLinesAlpha: number;
  impactLanded: boolean;
  vignetteAlpha?: number;
  bwImpactAlpha?: number;
  impactLinesAlpha?: number;
  fadeBlackAlpha?: number;
  cartoonPaintWarpAlpha?: number;
  cartoonPaintWarpProgress?: number;
  cartoonTitleAlpha?: number;
  cartoonTitleProgress?: number;
  cartoonRadialBgAlpha?: number;
  cartoonPowAlpha?: number;
  cartoonPowScale?: number;
  cartoonTlimAlpha?: number;
  cartoonTlimX?: number;
  cartoonTlimY?: number;
  cartoonIrisProgress?: number;
  cartoonEndCardAlpha?: number;
  aliceGlassShatterAlpha?: number;
  aliceGlassShatterProgress?: number;
  aliceWakeBlurAlpha?: number;
  aliceWarpTintAlpha?: number;
  pedroThermalDistortAlpha?: number;
  pedroMagneticPulseAlpha?: number;
  elementalRadialTintAlpha?: number;
  elementalRadialTintColor?: string;
  elementalChromaticGhostAlpha?: number;
}

export interface UltimateControllerCallbacks {
  onApplyDamage: (
    attackerSide: 1 | 2,
    defenderSide: 1 | 2,
    exactDamage: number,
    def: UltimateDefinition,
  ) => void;
  onSfx: (
    sfx: NonNullable<UltimatePhaseCue['sfx']>,
    def: UltimateDefinition,
  ) => void;
  onTemporaryArenaCrater?: (pos: THREE.Vector3, radius: number, colorHex: string) => void;
  setOriginalArenaVisible?: (visible: boolean) => void;
  onComplete?: (
    attackerSide: 1 | 2,
    defenderSide: 1 | 2,
    def: UltimateDefinition,
    exactDamageApplied: number,
  ) => void;
}

interface SavedRigPose {
  pos: THREE.Vector3;
  rotY: number;
  visible: boolean;
  pelvisY: number;
}

const _vTmp1 = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(0.001, dt)));
}

function capturePose(rig: ArticulatedCharacterRig): SavedRigPose {
  return {
    pos: rig.root.position.clone(),
    rotY: rig.root.rotation.y,
    visible: rig.root.visible,
    pelvisY: rig.pelvis.position.y,
  };
}

function restorePose(rig: ArticulatedCharacterRig, snap: SavedRigPose): void {
  rig.root.position.set(snap.pos.x, 0, snap.pos.z);
  rig.root.rotation.set(0, snap.rotY, 0);
  rig.root.visible = snap.visible;
  rig.pelvis.position.set(0, rig.basePelvisY, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, 0);
  rig.rightElbow.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
}

/**
 * Main Naruto Storm 3 Real-Time 3D Superattack Orchestrator.
 * Composes UltimateCameraController, CinematicTransformationController,
 * UltimateVFXController, UltimateAudioController, and UltimateDamageController.
 */
export class UltimateCinematicController {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private callbacks: UltimateControllerCallbacks;

  private cameraController: UltimateCameraController;
  private transformController: CinematicTransformationController;
  private vfxController: UltimateVFXController;
  private audioController: UltimateAudioController;
  private damageController: UltimateDamageController;
  private clarkColossusCinematic: ClarkColossusPunchCinematic | null = null;
  private lukeCartoonCinematic: LukeProtagonistUltimateCinematic | null = null;
  private lukeCartoonHudFx: LukeCartoonHudEffects | null = null;
  private vxSupremaciaCinematic: VxSupremaciaElementalCinematic | null = null;
  private vxDragaoCinematic: VxDragaoCelestialCinematic | null = null;
  private aliceAbismoCinematic: AliceAbismoPesadelosCinematic | null = null;
  private aliceHorizonteCinematic: AliceHorizonteLoucuraCinematic | null = null;
  private aliceHudFx: AliceCinematicHudEffects | null = null;
  private pedroPontaCinematic: PedroPontaIncandescenteCinematic | null = null;
  private pedroColapsoCinematic: PedroColapsoMagneticoCinematic | null = null;
  private pedroHudFx: PedroCinematicHudEffects | null = null;
  private elementalCinematic: {
    update: (elapsed: number, dt: number) => void;
    dispose: () => void;
    readonly hudEffects: ElementalCinematicHudEffects;
  } | null = null;
  private elementalHudFx: ElementalCinematicHudEffects | null = null;

  private malakorBreath: THREE.Group | null = null;
  private updateMalakorBreath(t: number, origin: THREE.Vector3): void {
    if(t>=9){this.clearMalakorBreath();return;}
    if(!this.malakorBreath){
      const group=new THREE.Group();
      const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      const gradient=ctx.createRadialGradient(32,32,2,32,32,32);
      gradient.addColorStop(0,'rgba(230,225,245,0.85)');
      gradient.addColorStop(0.45,'rgba(190,180,210,0.35)');
      gradient.addColorStop(1,'rgba(160,150,180,0)');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
      const map=new THREE.CanvasTexture(canvas);
      for(let i=0;i<18;i++)group.add(new THREE.Sprite(new THREE.SpriteMaterial({map,color:0xded4ee,transparent:true,depthWrite:false,opacity:0})));
      this.scene.add(group);this.malakorBreath=group;
    }
    const visual=this.attacker?FighterVisualAdapter.instances.get(this.attacker.rig.root):undefined;
    const head=visual?.boneWorld(/(?:^|[:_.])head(?:$|[_.])|^mixamorigHead$/i);
    const mouth=(head?head.add(new THREE.Vector3(0,-0.08,0)):origin.clone().add(new THREE.Vector3(0,t<5?1.05:2.48,0))).addScaledVector(this.forwardDir,0.24);
    this.malakorBreath.children.forEach((o,i)=>{
      const sprite=o as THREE.Sprite;
      const age=((t*0.9+i/18)%1);
      const pulse=Math.pow(Math.max(0,Math.sin((t-age/0.9)*Math.PI*1.7)),2);
      sprite.position.copy(mouth).addScaledVector(this.forwardDir,age*0.95).addScaledVector(this.rightDir,Math.sin(i*2.4+t)*age*0.19);
      sprite.position.y+=age*0.42;
      sprite.scale.setScalar(0.10+age*0.65);
      sprite.material.opacity=pulse*(1-age)*0.48;
    });
  }
  private clearMalakorBreath(): void {
    if(!this.malakorBreath)return;
    const maps=new Set<THREE.Texture>();
    this.malakorBreath.children.forEach(o=>{const m=(o as THREE.Sprite).material;if(m.map)maps.add(m.map);m.dispose();});
    maps.forEach(m=>m.dispose());this.malakorBreath.removeFromParent();this.malakorBreath=null;
  }
  private malakorDomain: THREE.Group | null = null;
  private malakorSky: THREE.Scene['background'] = null;
  private malakorFog: THREE.Scene['fog'] = null;
  private active = false;
  private tier: 1 | 2 = 1;
  private fixedDamageRatio: number | null = null;
  private def: UltimateDefinition | null = null;
  private attacker: UltimateParticipant | null = null;
  private defender: UltimateParticipant | null = null;

  private elapsed = 0;
  private lastPhaseIndex = -1;
  private lastDamageApplied = 0;
  private stagedAppliedMask: boolean[] = [];
  private stagedDamageTotalApplied = 0;
  private clarkSeriousMode = false;

  private attackerOrigin = new THREE.Vector3();
  private defenderOrigin = new THREE.Vector3();
  private forwardDir = new THREE.Vector3(1, 0, 0);
  private rightDir = new THREE.Vector3(0, 0, 1);

  private savedAttackerPose: SavedRigPose | null = null;
  private savedDefenderPose: SavedRigPose | null = null;

  private flashAlpha = 0;
  private speedLinesAlpha = 0;
  private vignetteAlpha = 0;
  private bwImpactAlpha = 0;
  private impactLinesAlpha = 0;
  private fadeBlackAlpha = 0;
  private phaseStartAttackerY = 0;
  private phaseStartDefenderY = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    callbacks: UltimateControllerCallbacks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.callbacks = callbacks;
    this.cameraController = new UltimateCameraController(camera);
    this.transformController = new CinematicTransformationController(scene);
    this.vfxController = new UltimateVFXController(scene);
    this.audioController = new UltimateAudioController();
    this.damageController = new UltimateDamageController();
  }

  public isActive(): boolean {
    return this.active;
  }

  public getActiveTier(): 1 | 2 {
    return this.tier;
  }

  public start(
    attacker: UltimateParticipant,
    defender: UltimateParticipant,
    arenaId: string,
    arenaRadius = 11.5,
    quality: GraphicsQualityPreset = 'high',
    options?: {
      tier?: 1 | 2;
      overrideDef?: UltimateDefinition;
      fixedDamageRatio?: number;
    },
  ): boolean {
    if (this.active) return false;
    if (attacker.hp <= 0 || defender.hp <= 0) return false;

    const def = options?.overrideDef ?? getUltimateDefinition(attacker.studentId);
    this.def = def;
    this.tier = options?.tier ?? 1;
    this.fixedDamageRatio = options?.fixedDamageRatio ?? null;
    this.attacker = attacker;
    this.defender = defender;
    this.active = true;
    this.elapsed = 0;
    this.lastPhaseIndex = -1;
    this.lastDamageApplied = 0;
    this.stagedAppliedMask =
      this.fixedDamageRatio === null ? (def.stagedDamageCues || []).map(() => false) : [];
    this.stagedDamageTotalApplied = 0;
    this.flashAlpha = this.tier === 2 ? 0.78 : 0.65;
    this.speedLinesAlpha = 0;

    this.damageController.beginConfirmedSequence();
    this.audioController.onCutsceneStart();

    // Detect Clark Kenny broken/dropped glasses for serious expression + "Agora chega."
    this.clarkSeriousMode =
      attacker.studentId === 'arthur_montenegro' &&
      Boolean(
        attacker.clarkGlassesBroken ||
          (attacker.rig.clarkRig && !attacker.rig.clarkRig.headGlassesGroup.visible),
      );

    // Save clean character poses
    this.savedAttackerPose = capturePose(attacker.rig);
    this.savedDefenderPose = capturePose(defender.rig);

    // Always reset BOTH fighters cleanly to grounded opposing center-arena positions (y = 0)
    const stageHalfSpan = Math.min(3.4, Math.max(2.6, arenaRadius - 4.5));
    const atkX = attacker.side === 1 ? -stageHalfSpan : stageHalfSpan;
    const defX = defender.side === 1 ? -stageHalfSpan : stageHalfSpan;
    this.attackerOrigin.set(atkX, 0, 0);
    this.defenderOrigin.set(defX, 0, 0);

    this.forwardDir.set(defX - atkX, 0, 0).normalize();
    this.rightDir.crossVectors(_upVec, this.forwardDir).normalize();

    // Immediately ground and orient both rigs so neither starts floating from prior combat jumps
    const aYaw = Math.atan2(this.forwardDir.x, this.forwardDir.z);
    attacker.pos.copy(this.attackerOrigin);
    defender.pos.copy(this.defenderOrigin);
    attacker.rig.root.position.copy(this.attackerOrigin);
    attacker.rig.root.rotation.set(0, aYaw, 0);
    attacker.rig.pelvis.position.set(0, attacker.rig.basePelvisY, 0);
    defender.rig.root.position.copy(this.defenderOrigin);
    defender.rig.root.rotation.set(0, aYaw + Math.PI, 0);
    defender.rig.pelvis.position.set(0, defender.rig.basePelvisY, 0);
    this.phaseStartAttackerY = 0;
    this.phaseStartDefenderY = 0;

    // Initialize dedicated camera, transformation, and quality-scaled VFX controllers
    this.cameraController.captureAndInit(
      new THREE.Vector3(this.attackerOrigin.x, this.attackerOrigin.y + 1.4, this.attackerOrigin.z),
    );
    this.vignetteAlpha = 0;
    this.bwImpactAlpha = 0;
    this.impactLinesAlpha = 0;
    this.fadeBlackAlpha = 0;

    if (def.visualKey === 'clark_colossus_punch') {
      this.flashAlpha = 0;
      this.clarkColossusCinematic = new ClarkColossusPunchCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        this.clarkSeriousMode,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      return true;
    }

    if (def.visualKey === 'u2_luke_protagonist') {
      this.flashAlpha = 0;
      this.lukeCartoonCinematic = new LukeProtagonistUltimateCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      this.lukeCartoonHudFx = this.lukeCartoonCinematic.hudEffects;
      return true;
    }

    if (def.visualKey === 'vx_supremacia_elemental') {
      this.flashAlpha = 0;
      this.vxSupremaciaCinematic = new VxSupremaciaElementalCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      return true;
    }

    if (def.visualKey === 'u2_vx_dragao_celestial') {
      this.flashAlpha = 0;
      this.vxDragaoCinematic = new VxDragaoCelestialCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      return true;
    }

    if (def.visualKey === 'alice_abismo_pesadelos') {
      this.flashAlpha = 0;
      this.aliceAbismoCinematic = new AliceAbismoPesadelosCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      this.aliceHudFx = this.aliceAbismoCinematic.hudEffects;
      return true;
    }

    if (def.visualKey === 'u2_alice_horizonte_loucura') {
      this.flashAlpha = 0;
      this.aliceHorizonteCinematic = new AliceHorizonteLoucuraCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      this.aliceHudFx = this.aliceHorizonteCinematic.hudEffects;
      return true;
    }

    if (def.visualKey === 'pedro_ponta_incandescente') {
      this.flashAlpha = 0;
      this.pedroPontaCinematic = new PedroPontaIncandescenteCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      this.pedroHudFx = this.pedroPontaCinematic.hudEffects;
      return true;
    }

    if (def.visualKey === 'u2_pedro_colapso_magnetico') {
      this.flashAlpha = 0;
      this.pedroColapsoCinematic = new PedroColapsoMagneticoCinematic(
        this.scene,
        this.camera,
        attacker.rig,
        defender.rig,
        quality,
        {
          setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
          onImpactApplyDamage: () => this.applyExactDamageOnce(true),
        },
      );
      this.pedroHudFx = this.pedroColapsoCinematic.hudEffects;
      return true;
    }

    const elemCbs = {
      setOriginalArenaVisible: this.callbacks.setOriginalArenaVisible,
      onImpactApplyDamage: () => this.applyExactDamageOnce(true),
    };
    switch (def.visualKey) {
      case 'gabriel_punhos_titas':
        this.elementalCinematic = new GabrielPunhosTitasCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_gabriel_tita_primordial':
        this.elementalCinematic = new GabrielTitaPrimordialCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'isadora_fragmentacao_mental':
        this.elementalCinematic = new IsadoraFragmentacaoMentalCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_isadora_soberania_consciencia':
        this.elementalCinematic = new IsadoraSoberaniaConscienciaCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'miguel_velocidade_relampago':
        this.elementalCinematic = new MiguelVelocidadeRelampagoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_miguel_dragao_julgamento':
        this.elementalCinematic = new MiguelDragaoJulgamentoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'bianca_danca_mil_laminas':
        this.elementalCinematic = new BiancaDancaMilLaminasCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_bianca_imperatriz_furacoes':
        this.elementalCinematic = new BiancaImperatrizFuracoesCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'gorath_colapso_continental':
        this.elementalCinematic = new GorathColapsoContinentalCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_gorath_punho_nucleo':
        this.elementalCinematic = new GorathPunhoNucleoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'ignar_dragao_inferno':
        this.elementalCinematic = new IgnarDragaoInfernoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_ignar_sol_extincao':
        this.elementalCinematic = new IgnarSolExtincaoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'zephyros_prisao_tornados':
        this.elementalCinematic = new ZephyrosPrisaoTornadosCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_zephyros_julgamento_atmosferico':
        this.elementalCinematic = new ZephyrosJulgamentoAtmosfericoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'thalass_leviata_abissal':
        this.elementalCinematic = new ThalassLeviataAbissalCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_thalass_pressao_profundezas':
        this.elementalCinematic = new ThalassPressaoProfundezasCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'raikron_deus_tempestade':
        this.elementalCinematic = new RaikronDeusTempestadeCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_raikron_dragao_plasma':
        this.elementalCinematic = new RaikronDragaoPlasmaCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'sylvar_floresta_condenacao':
        this.elementalCinematic = new SylvarFlorestaCondenacaoCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_sylvar_flor_apocalipse':
        this.elementalCinematic = new SylvarFlorApocalipseCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'nexus_convergencia_elementos':
        this.elementalCinematic = new NexusConvergenciaSeisElementosCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
      case 'u2_nexus_genese_apocalipse':
        this.elementalCinematic = new NexusGeneseApocalipseCinematic(this.scene, this.camera, attacker.rig, defender.rig, quality, elemCbs);
        break;
    }
    if (this.elementalCinematic) {
      this.flashAlpha = 0;
      this.elementalHudFx = this.elementalCinematic.hudEffects;
      return true;
    }

    this.transformController.start(
      attacker.rig,
      def,
      this.attackerOrigin,
      this.defenderOrigin,
      this.clarkSeriousMode,
      attacker.level,
    );
    this.vfxController.mount(
      def,
      arenaId,
      this.attackerOrigin,
      this.defenderOrigin,
      this.forwardDir,
      this.rightDir,
      {
        attackerLevel: attacker.level,
        enemyPowerCategory: classifyEnemyPower(defender.powerId),
        quality,
      },
    );

    if (def.visualKey === 'u2_malakor_extinction') this.mountMalakorDomain();

    // Trigger opening dramatic sound
    this.audioController.playCue('start', true);
    this.callbacks.onSfx('start', def);
    return true;
  }

  private mountMalakorDomain(): void {
    const g = new THREE.Group();
    this.malakorDomain = g;
    this.malakorSky = this.scene.background;
    this.malakorFog = this.scene.fog;
    this.callbacks.setOriginalArenaVisible?.(false);
    this.scene.background = new THREE.Color('#10030e');
    this.scene.fog = new THREE.FogExp2('#180713', 0.035);
    this.scene.add(g);
    const stone = new THREE.MeshStandardMaterial({color: '#211923', roughness: 0.95, flatShading: true});
    const glow = new THREE.MeshBasicMaterial({color: '#ff183c'});
    const floor = new THREE.Mesh(new THREE.CircleGeometry(65, 64), stone);
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.04; g.add(floor);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 32; i++) {
      const a = i * 2.39996;
      const rock = new THREE.Mesh(rockGeo, stone);
      const radius = 14 + (i % 5) * 4;
      rock.position.set(Math.cos(a)*radius, i % 3 === 0 ? 4 + i % 7 : 0, Math.sin(a)*radius);
      rock.scale.set(1.4 + i%3, 2 + i%5, 1.6); rock.rotation.set(a, a*0.5, a*0.2); g.add(rock);
    }
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996;
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 3 + i%5), glow);
      crack.position.set(Math.cos(a)*(5+i%8), -0.025, Math.sin(a)*(5+i%8)); crack.rotation.y = a; g.add(crack);
    }
    g.add(new THREE.HemisphereLight('#b99adf', '#38050e', 1.7));
    const key = new THREE.DirectionalLight('#e5d6ff', 2.5); key.position.set(5,9,4); g.add(key);
    const rim = new THREE.DirectionalLight('#ff1745', 3); rim.position.set(-5,4,-6); g.add(rim);
  }

  private disposeMalakorDomain(): void {
    this.clearMalakorBreath();
    const g = this.malakorDomain;
    if (!g) return;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    g.traverse(o => { if (o instanceof THREE.Mesh) { geometries.add(o.geometry); for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m); } });
    g.removeFromParent(); geometries.forEach(x => x.dispose()); materials.forEach(x => x.dispose());
    this.scene.background = this.malakorSky; this.scene.fog = this.malakorFog;
    this.callbacks.setOriginalArenaVisible?.(true);
    this.malakorDomain = null;
  }

  public update(rawDt: number): void {
    if (!this.active || !this.def || !this.attacker || !this.defender) return;
    try {
      this.updateInternal(rawDt);
    } catch {
      // Error-safe recovery: never allow controls, timer, or camera to remain locked
      if (!this.damageController.isApplied() && this.fixedDamageRatio !== null) {
        this.applyExactDamageOnce();
      }
      this.finish();
    }
  }

  private updateInternal(rawDt: number): void {
    if (!this.active || !this.def || !this.attacker || !this.defender) return;

    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const def = this.def;

    // Exclusive 6-scene real-time 3D cinematic branch for Clark Kenny's "Punho do Colosso"
    if (this.clarkColossusCinematic) {
      this.elapsed += dt;
      this.clarkColossusCinematic.update(this.elapsed, dt);
      const fx = this.clarkColossusCinematic.hudEffects;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.bwImpactAlpha = fx.bwImpactAlpha;
      this.impactLinesAlpha = fx.impactLinesAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 30-second 6-scene real-time 3D Cartoon Dimension branch for Luke's "O Protagonista Absoluto"
    if (this.lukeCartoonCinematic) {
      this.elapsed += dt;
      this.lukeCartoonCinematic.update(this.elapsed, dt);
      const fx = this.lukeCartoonCinematic.hudEffects;
      this.lukeCartoonHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 20-second 6-scene 3D cinematic branch for VX Superattack 1: "Supremacia Elemental"
    if (this.vxSupremaciaCinematic) {
      this.elapsed += dt;
      this.vxSupremaciaCinematic.update(this.elapsed, dt);
      const fx = this.vxSupremaciaCinematic.hudEffects;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 7-scene 3D aerial cinematic branch for VX Ultimate 2: "Dragão Celestial"
    if (this.vxDragaoCinematic) {
      this.elapsed += dt;
      this.vxDragaoCinematic.update(this.elapsed, dt);
      const fx = this.vxDragaoCinematic.hudEffects;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 6-scene Oceanic Horror Illusion branch for Alice Moura Superattack 1: "Abismo dos Pesadelos"
    if (this.aliceAbismoCinematic) {
      this.elapsed += dt;
      this.aliceAbismoCinematic.update(this.elapsed, dt);
      const fx = this.aliceAbismoCinematic.hudEffects;
      this.aliceHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 6-scene Astral Cosmic Illusion branch for Alice Moura Ultimate 2: "Horizonte da Loucura"
    if (this.aliceHorizonteCinematic) {
      this.elapsed += dt;
      this.aliceHorizonteCinematic.update(this.elapsed, dt);
      const fx = this.aliceHorizonteCinematic.hudEffects;
      this.aliceHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 6-scene Liquid Iron Induction Railgun branch for Pedro L Superattack 1: "Ponta Incandescente Suprema"
    if (this.pedroPontaCinematic) {
      this.elapsed += dt;
      this.pedroPontaCinematic.update(this.elapsed, dt);
      const fx = this.pedroPontaCinematic.hudEffects;
      this.pedroHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 7-scene Industrial Magnetic Apocalypse branch for Pedro L Ultimate 2: "Colapso Magnético"
    if (this.pedroColapsoCinematic) {
      this.elapsed += dt;
      this.pedroColapsoCinematic.update(this.elapsed, dt);
      const fx = this.pedroColapsoCinematic.hudEffects;
      this.pedroHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Exclusive 22-second 3D cinematic branch for Gabriel Rocha, Isadora Black, Miguel Torres & Bianca Reis (8 ultimates)
    if (this.elementalCinematic) {
      this.elapsed += dt;
      this.elementalCinematic.update(this.elapsed, dt);
      const fx = this.elementalCinematic.hudEffects;
      this.elementalHudFx = fx;
      this.flashAlpha = fx.flashAlpha;
      this.speedLinesAlpha = fx.speedLinesAlpha;
      this.vignetteAlpha = fx.vignetteAlpha;
      this.fadeBlackAlpha = fx.fadeBlackAlpha;
      if (this.elapsed >= def.durationSec) {
        this.finish();
      }
      return;
    }

    // Determine current phase cue
    let phaseIndex = def.phases.length - 1;
    for (let i = 0; i < def.phases.length; i++) {
      if (this.elapsed >= def.phases[i].start && this.elapsed < def.phases[i].end) {
        phaseIndex = i;
        break;
      }
    }
    const phase = def.phases[phaseIndex];

    // Advance elapsed time (keeping real duration accurate while dilating body anims during slow-mo)
    this.elapsed += dt;
    const phaseDuration = Math.max(0.05, phase.end - phase.start);
    const phaseProgress = THREE.MathUtils.clamp((this.elapsed - phase.start) / phaseDuration, 0, 1);

    // Maya Oliveira's Réquiem Supersônico: total arena silence during 1.2s..14.0s, dramatic return at 14.0s finger snap!
    if (def.visualKey === 'maya_requiem') {
      this.audioController.setArenaSilence(this.elapsed >= 1.2 && this.elapsed < 14.0);
    }

    // Phase entry triggers (capture grounded/airborne height + SFX + subtle accent flash)
    if (phaseIndex !== this.lastPhaseIndex) {
      this.lastPhaseIndex = phaseIndex;
      this.phaseStartAttackerY = Math.max(0, this.attacker.rig.root.position.y);
      this.phaseStartDefenderY = Math.max(0, this.defender.rig.root.position.y);
      if (phase.sfx) {
        const bypassSilence = def.visualKey === 'maya_requiem' && this.elapsed >= 14.0;
        this.audioController.playCue(phase.sfx, bypassSilence);
        this.callbacks.onSfx(phase.sfx, def);
      }
      if (phase.triggerImpact) {
        this.flashAlpha = 0.85;
      }
    }

    // Apply staged damage cues (U1 only, e.g. VX) OR exact single-shot Max-HP damage at def.impactTime
    if (this.fixedDamageRatio === null && def.stagedDamageCues && def.stagedDamageCues.length > 0) {
      for (let i = 0; i < def.stagedDamageCues.length; i++) {
        const cue = def.stagedDamageCues[i];
        if (!this.stagedAppliedMask[i] && this.elapsed >= cue.time) {
          this.applyStagedDamageCue(i);
        }
      }
    } else if (!this.damageController.isApplied() && this.elapsed >= def.impactTime) {
      this.applyExactDamageOnce();
    }

    // Update character positions, poses, and temporary 3D transformations/summons
    const animTime = this.elapsed * (phase.slowMo ?? 1.0);
    this.updateChoreography(def, phase, phaseProgress, animTime, dt);

    // Update dedicated Storm 3 camera controller (automatically framing colossal 4.5m/5.0m forms)
    this.cameraController.update(
      phase,
      phaseProgress,
      this.attacker.rig.root.position,
      this.defender.rig.root.position,
      this.forwardDir,
      this.rightDir,
      this.transformController.currentSubjectScale,
      dt,
    );

    if(def.visualKey==='u2_malakor_extinction' && this.elapsed<9){
      const target=this.attacker.rig.root.position.clone().add(new THREE.Vector3(0,this.elapsed<5?0.9:1.9,0));
      this.camera.position.copy(target).addScaledVector(this.forwardDir,2.4).addScaledVector(this.rightDir,0.55);
      this.camera.position.y+=0.35;this.camera.lookAt(target);
    }

    // Update 3D VFX set pieces
    this.vfxController.update(
      this.elapsed,
      phase,
      phaseProgress,
      this.attacker.rig.root.position,
      this.defender.rig.root.position,
      this.camera.position,
      dt,
    );

    // Decay HUD flash & modulate speed-lines overlay
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);
    const wantsSpeedLines =
      phase.camera === 'rush_action' ||
      phase.camera === 'launch_track' ||
      phase.camera === 'impact_detonation';
    this.speedLinesAlpha = damp(this.speedLinesAlpha, wantsSpeedLines ? 0.65 : 0, 8, dt);

    // Complete cutscene cleanly when duration ends
    if (this.elapsed >= def.durationSec) {
      this.finish();
    }
  }

  public skip(): void {
    if (!this.active) return;
    if (this.fixedDamageRatio === null && this.def?.stagedDamageCues && this.def.stagedDamageCues.length > 0) {
      this.applyRemainingStagedDamage();
    } else if (!this.damageController.isApplied()) {
      this.applyExactDamageOnce();
    }
    this.finish();
  }

  public forceCancel(): void {
    if (!this.active) return;
    this.cleanupAndRestore(false);
  }

  public getHudState(): UltimateCutsceneHudState | null {
    if (!this.active || !this.def || !this.attacker) return null;
    const def = this.def;

    let displayTitle = def.title;
    let dialogueText: string | null = null;
    let dialogueSpeaker: string | null = this.attacker.characterName;

    // Maike Ultimate 2 below Level 10: preserve lore with pure physical/evasion alternative (no Void Dimension or Titan)
    if (def.visualKey === 'u2_maike_abyss' && this.attacker.level < 10) {
      displayTitle = 'Determinação Sem Limites';
      if (this.elapsed >= 13.8 && this.elapsed <= 18.2) {
        dialogueSpeaker = 'Maike';
        dialogueText = 'Eu ainda não despertei... mas não vou cair aqui!';
      }
    } else if (def.visualKey === 'maike_void' && this.attacker.level < 10) {
      displayTitle = 'Investida Desesperada';
      if (this.elapsed >= 0.5 && this.elapsed <= 4.0) {
        dialogueSpeaker = 'Maike';
        dialogueText = 'Eu não tenho poder... mas não vou desistir!';
      }
    } else if (def.visualKey === 'maike_void' && this.attacker.level < 100) {
      displayTitle = 'Ruptura Dimensional';
      if (this.elapsed >= 0.5 && this.elapsed <= 4.0) {
        dialogueSpeaker = 'Maike';
        dialogueText = 'Cuidado... a dimensão está se abrindo!';
      } else if (this.elapsed >= 20.2 && this.elapsed <= 25.0) {
        dialogueSpeaker = 'Maike';
        dialogueText = 'Eu consigo controlar esse espaço!';
      }
    } else if (def.dialogues && def.dialogues.length > 0) {
      for (const cue of def.dialogues) {
        if (this.elapsed >= cue.start && this.elapsed <= cue.end) {
          dialogueText = cue.text;
          dialogueSpeaker = cue.speaker || this.attacker.characterName;
          break;
        }
      }
    } else if (this.elapsed >= def.dialogueStart && this.elapsed <= def.dialogueEnd) {
      dialogueText =
        this.clarkSeriousMode && def.seriousDialogue ? def.seriousDialogue : def.dialogue;
    }

    return {
      active: true,
      tier: this.tier,
      attackerSide: this.attacker.side,
      attackerName: this.attacker.characterName,
      dialogueSpeaker,
      title: displayTitle,
      dialogue: dialogueText,
      primaryColor: def.primaryColor,
      accentColor: def.accentColor,
      progress: THREE.MathUtils.clamp(this.elapsed / Math.max(0.1, def.durationSec), 0, 1),
      flashAlpha: this.flashAlpha,
      speedLinesAlpha: this.speedLinesAlpha,
      impactLanded: this.damageController.isApplied() || this.stagedDamageTotalApplied > 0,
      vignetteAlpha: this.vignetteAlpha,
      bwImpactAlpha: this.bwImpactAlpha,
      impactLinesAlpha: this.impactLinesAlpha,
      fadeBlackAlpha: this.fadeBlackAlpha,
      cartoonPaintWarpAlpha: this.lukeCartoonHudFx?.cartoonPaintWarpAlpha ?? 0,
      cartoonPaintWarpProgress: this.lukeCartoonHudFx?.cartoonPaintWarpProgress ?? 0,
      cartoonTitleAlpha: this.lukeCartoonHudFx?.cartoonTitleAlpha ?? 0,
      cartoonTitleProgress: this.lukeCartoonHudFx?.cartoonTitleProgress ?? 0,
      cartoonRadialBgAlpha: this.lukeCartoonHudFx?.cartoonRadialBgAlpha ?? 0,
      cartoonPowAlpha: this.lukeCartoonHudFx?.cartoonPowAlpha ?? 0,
      cartoonPowScale: this.lukeCartoonHudFx?.cartoonPowScale ?? 0.4,
      cartoonTlimAlpha: this.lukeCartoonHudFx?.cartoonTlimAlpha ?? 0,
      cartoonTlimX: this.lukeCartoonHudFx?.cartoonTlimX ?? 50,
      cartoonTlimY: this.lukeCartoonHudFx?.cartoonTlimY ?? 28,
      cartoonIrisProgress: this.lukeCartoonHudFx?.cartoonIrisProgress ?? 0,
      cartoonEndCardAlpha: this.lukeCartoonHudFx?.cartoonEndCardAlpha ?? 0,
      aliceGlassShatterAlpha: this.aliceHudFx?.aliceGlassShatterAlpha ?? 0,
      aliceGlassShatterProgress: this.aliceHudFx?.aliceGlassShatterProgress ?? 0,
      aliceWakeBlurAlpha: this.aliceHudFx?.aliceWakeBlurAlpha ?? 0,
      aliceWarpTintAlpha: this.aliceHudFx?.aliceWarpTintAlpha ?? 0,
      pedroThermalDistortAlpha: this.pedroHudFx?.pedroThermalDistortAlpha ?? 0,
      pedroMagneticPulseAlpha: this.pedroHudFx?.pedroMagneticPulseAlpha ?? 0,
      elementalRadialTintAlpha: this.elementalHudFx?.radialTintAlpha ?? 0,
      elementalRadialTintColor: this.elementalHudFx?.radialTintColor,
      elementalChromaticGhostAlpha: this.elementalHudFx?.chromaticGhostAlpha ?? 0,
    };
  }

  private applyStagedDamageCue(index: number): void {
    if (!this.def?.stagedDamageCues || !this.attacker || !this.defender) return;
    if (this.stagedAppliedMask[index]) return;
    const cue = this.def.stagedDamageCues[index];
    this.stagedAppliedMask[index] = true;

    const totalTargetDamage = (this.defender.maxHp * 25) / 100;
    const rawStageDamage = (this.defender.maxHp * cue.percent) / 100;
    const isFinalStage = Boolean(cue.isFinal) || index === this.def.stagedDamageCues.length - 1;

    let applied = 0;
    if (isFinalStage) {
      // Apply the exact remaining balance so total damage equals 25% of Max HP
      applied = Math.max(0, totalTargetDamage - this.stagedDamageTotalApplied);
      this.defender.hp = Math.max(0, this.defender.hp - applied);
      this.damageController.applyOnce(
        { id: this.attacker.studentId, level: this.attacker.level },
        { hp: 0, maxHP: 0 },
      );
    } else {
      // Never kill the defender before the cutscene's final stage completes!
      const maxNonLethal = Math.max(0, this.defender.hp - 1);
      applied = Math.min(rawStageDamage, maxNonLethal);
      this.defender.hp = Math.max(1, this.defender.hp - applied);
    }

    this.stagedDamageTotalApplied += applied;
    this.lastDamageApplied = this.stagedDamageTotalApplied;
    this.flashAlpha = isFinalStage ? 0.95 : 0.55;

    this.audioController.playCue('impact', true);
    this.callbacks.onSfx('impact', this.def);
    if (applied > 0) {
      this.callbacks.onApplyDamage(
        this.attacker.side,
        this.defender.side,
        applied,
        this.def,
      );
    }
    if (this.callbacks.onTemporaryArenaCrater) {
      this.callbacks.onTemporaryArenaCrater(
        this.defenderOrigin.clone(),
        isFinalStage ? 4.4 : 2.6,
        cue.colorHex || this.def.primaryColor,
      );
    }
  }

  private applyRemainingStagedDamage(): void {
    if (!this.def?.stagedDamageCues || !this.attacker || !this.defender) return;
    const totalTargetDamage = (this.defender.maxHp * 25) / 100;
    const remaining = Math.max(0, totalTargetDamage - this.stagedDamageTotalApplied);
    for (let i = 0; i < this.stagedAppliedMask.length; i++) {
      this.stagedAppliedMask[i] = true;
    }
    if (remaining > 0) {
      this.defender.hp = Math.max(0, this.defender.hp - remaining);
      this.stagedDamageTotalApplied += remaining;
      this.lastDamageApplied = this.stagedDamageTotalApplied;
      this.callbacks.onApplyDamage(
        this.attacker.side,
        this.defender.side,
        remaining,
        this.def,
      );
    }
  }

  private applyExactDamageOnce(skipGenericEffects = false): void {
    if (this.damageController.isApplied() || !this.def || !this.attacker || !this.defender) return;

    let applied = 0;
    if (this.fixedDamageRatio !== null) {
      // Ultimate 2: EXACT fixed percentage of opponent's Max HP (35%), zero multipliers, available from Lv. 1!
      const rawDamage = this.defender.maxHp * this.fixedDamageRatio;
      const previousHp = this.defender.hp;
      this.defender.hp = Math.max(0, this.defender.hp - rawDamage);
      applied = previousHp - this.defender.hp;
      // Mark damage controller as applied so damage can NEVER be triggered twice
      this.damageController.applyOnce(
        { id: 'fixed_u2', level: 100 },
        { hp: 0, maxHP: 0 },
      );
    } else {
      const targetBox = { hp: this.defender.hp, maxHP: this.defender.maxHp };
      applied = this.damageController.applyOnce(
        { id: this.attacker.studentId, level: this.attacker.level },
        targetBox,
      );
    }

    this.lastDamageApplied = applied;
    if (!skipGenericEffects) {
      this.flashAlpha = 0.95;
      this.audioController.playCue('impact', true);
      this.callbacks.onSfx('impact', this.def);
    }
    this.callbacks.onApplyDamage(
      this.attacker.side,
      this.defender.side,
      applied,
      this.def,
    );
    if (!skipGenericEffects && this.callbacks.onTemporaryArenaCrater) {
      this.callbacks.onTemporaryArenaCrater(
        this.defenderOrigin.clone(),
        this.tier === 2 ? 5.0 : 4.4,
        this.def.primaryColor,
      );
    }
  }

  private finish(): void {
    const atkSide = this.attacker?.side;
    const defSide = this.defender?.side;
    const def = this.def;
    const dmg = this.lastDamageApplied;
    this.cleanupAndRestore(true);
    if (atkSide && defSide && def && this.callbacks.onComplete) {
      this.callbacks.onComplete(atkSide, defSide, def, dmg);
    }
  }

  private cleanupAndRestore(keepPostImpactSeparation: boolean): void {
    void keepPostImpactSeparation;
    if (this.clarkColossusCinematic) {
      this.clarkColossusCinematic.dispose();
      this.clarkColossusCinematic = null;
    }
    if (this.lukeCartoonCinematic) {
      this.lukeCartoonCinematic.dispose();
      this.lukeCartoonCinematic = null;
      this.lukeCartoonHudFx = null;
    }
    if (this.vxSupremaciaCinematic) {
      this.vxSupremaciaCinematic.dispose();
      this.vxSupremaciaCinematic = null;
    }
    if (this.vxDragaoCinematic) {
      this.vxDragaoCinematic.dispose();
      this.vxDragaoCinematic = null;
    }
    if (this.aliceAbismoCinematic) {
      this.aliceAbismoCinematic.dispose();
      this.aliceAbismoCinematic = null;
      this.aliceHudFx = null;
    }
    if (this.aliceHorizonteCinematic) {
      this.aliceHorizonteCinematic.dispose();
      this.aliceHorizonteCinematic = null;
      this.aliceHudFx = null;
    }
    if (this.pedroPontaCinematic) {
      this.pedroPontaCinematic.dispose();
      this.pedroPontaCinematic = null;
      this.pedroHudFx = null;
    }
    if (this.pedroColapsoCinematic) {
      this.pedroColapsoCinematic.dispose();
      this.pedroColapsoCinematic = null;
      this.pedroHudFx = null;
    }
    if (this.elementalCinematic) {
      this.elementalCinematic.dispose();
      this.elementalCinematic = null;
      this.elementalHudFx = null;
    }
    this.audioController.onCutsceneEnd();
    this.vfxController.dispose();
    this.disposeMalakorDomain();
    this.transformController.restore();
    this.cameraController.restore();
    this.damageController.reset();

    if (this.attacker && this.savedAttackerPose) {
      restorePose(this.attacker.rig, this.savedAttackerPose);
      const aYaw = Math.atan2(this.forwardDir.x, this.forwardDir.z);
      this.attacker.pos.copy(this.attackerOrigin);
      this.attacker.pos.y = 0;
      this.attacker.rig.root.position.copy(this.attackerOrigin);
      this.attacker.rig.root.rotation.set(0, aYaw, 0);
    }
    if (this.defender && this.savedDefenderPose) {
      restorePose(this.defender.rig, this.savedDefenderPose);
      const dYaw = Math.atan2(-this.forwardDir.x, -this.forwardDir.z);
      this.defender.pos.copy(this.defenderOrigin);
      this.defender.pos.y = 0;
      this.defender.rig.root.position.copy(this.defenderOrigin);
      this.defender.rig.root.rotation.set(0, dYaw, 0);
    }

    this.active = false;
    this.tier = 1;
    this.fixedDamageRatio = null;
    this.def = null;
    this.attacker = null;
    this.defender = null;
    this.savedAttackerPose = null;
    this.savedDefenderPose = null;
    this.flashAlpha = 0;
    this.speedLinesAlpha = 0;
    this.vignetteAlpha = 0;
    this.bwImpactAlpha = 0;
    this.impactLinesAlpha = 0;
    this.fadeBlackAlpha = 0;
  }

  private updateChoreography(
    def: UltimateDefinition,
    phase: UltimatePhaseCue,
    p: number,
    t: number,
    dt: number,
  ): void {
    if (!this.attacker || !this.defender) return;
    const aRig = this.attacker.rig;
    const dRig = this.defender.rig;

    if (def.visualKey === 'u2_malakor_extinction') {
      const s = this.elapsed;
      const a = aRig.root, d = dRig.root;
      const yaw = Math.atan2(this.forwardDir.x,this.forwardDir.z);
      a.rotation.set(0,yaw,0); d.rotation.set(0,yaw+Math.PI,0);
      a.position.copy(this.attackerOrigin); d.position.copy(this.defenderOrigin);
      const visual = FighterVisualAdapter.instances.get(a);
      if(s<9){
        visual?.cinematicKneel(dt,THREE.MathUtils.smoothstep(s,5,9));
      } else if(s<13){
        a.position.lerp(this.defenderOrigin.clone().addScaledVector(this.forwardDir,-1.1),THREE.MathUtils.smoothstep(s,9,13));
        visual?.cinematic('Run',dt);
      } else {
        a.position.copy(this.defenderOrigin).addScaledVector(this.forwardDir,-1.1);
        if(s<23){
          const swing=(s-13)*Math.PI*1.1;
          d.position.copy(a.position).addScaledVector(this.rightDir,Math.sin(swing)*1.65).addScaledVector(this.forwardDir,0.65);
          d.position.y=0.15+Math.abs(Math.cos(swing))*1.65;
          d.rotation.set(Math.PI*0.8, yaw+Math.PI, Math.sin(swing)*1.1);
          visual?.cinematic('Grab',dt);
        } else if(s<25){
          d.position.copy(a.position).addScaledVector(this.forwardDir,0.85);d.position.y=0.8+(s-23)*0.35;
          visual?.cinematic('Grab',dt);
        } else {
          const q=Math.min(1,(s-25)/3);
          d.position.copy(a.position).addScaledVector(this.forwardDir,0.85+q*12);
          d.position.y=Math.sin(q*Math.PI)*3;
          d.rotation.set(q*Math.PI*0.5,yaw+Math.PI,0);
          visual?.cinematic(s<26?'Punch':'Victory',dt);
        }
      }
      if(s>=13 && s<25){
        const victim=FighterVisualAdapter.instances.get(d);
        a.updateMatrixWorld(true);d.updateMatrixWorld(true);
        const hand=visual?.boneWorld(/(?:right.*hand|hand.*right|hand[_.]r$)/i);
        const contact=victim?.boneWorld(s<23?/(?:left.*foot|foot.*left|foot[_.]l$)/i:/(?:^|[:_.])head(?:$|[_.])|^mixamorigHead$/i) ?? (s<23?dRig.leftFoot:dRig.head).getWorldPosition(new THREE.Vector3());
        if(hand && contact)d.position.add(hand.sub(contact));
      }
      this.updateMalakorBreath(s,a.position);
      FighterVisualAdapter.instances.get(d)?.cinematic(s<13?'Idle':s<28?'HitReaction':'Knockdown',dt);
      return;
    }

    // 1. World positioning along cinematic stage — strictly grounded (y = 0) unless levitation/dive is part of the move!
    const aPos = _vTmp1.copy(this.attackerOrigin);
    const dPos = _vTmp2.copy(this.defenderOrigin);
    aPos.y = 0;
    dPos.y = 0;

    if (phase.attackerPose === 'levitate_dominion') {
      const lift = Math.min(1, p * 2.2);
      const targetY = 2.4 + Math.sin(t * 2.4) * 0.16;
      aPos.y = THREE.MathUtils.lerp(this.phaseStartAttackerY, targetY, lift);
    } else if (phase.attackerPose === 'sky_dive') {
      const dive = Math.min(1, p * 1.45);
      aPos.lerpVectors(
        this.attackerOrigin.clone().setY(4.8),
        this.defenderOrigin.clone().addScaledVector(this.forwardDir, -1.25).setY(0),
        dive * dive,
      );
    } else if (phase.attackerPose === 'rush_combo') {
      const rushOffset = Math.sin(t * 16) * 0.55;
      aPos.copy(this.defenderOrigin).addScaledVector(this.forwardDir, -1.35 + rushOffset * 0.35);
      aPos.addScaledVector(this.rightDir, Math.cos(t * 14) * 0.75);
      aPos.y = 0;
    } else if (phase.attackerPose === 'slingshot_pull') {
      aPos.addScaledVector(this.forwardDir, -2.2 * Math.sin(p * Math.PI * 0.5));
      aPos.y = 0;
    } else if (phase.attackerPose === 'ground_slam') {
      aPos.copy(this.defenderOrigin).addScaledVector(this.forwardDir, -1.55);
      // Crisp slam leap only at start of slam, then grounded firmly on impact
      aPos.y = p < 0.42 ? Math.sin((p / 0.42) * Math.PI) * 1.2 : 0;
    } else if (phase.attackerPose === 'calm_land') {
      // ONLY descend if the attacker was actually airborne in the previous phase! Never pop up from ground!
      aPos.y =
        this.phaseStartAttackerY > 0.08
          ? THREE.MathUtils.lerp(this.phaseStartAttackerY, 0, Math.min(1, p * 1.4))
          : 0;
    }

    if (phase.defenderPose === 'rush_blocked') {
      const lunge = Math.sin(p * Math.PI);
      dPos.lerpVectors(
        this.defenderOrigin,
        this.attackerOrigin.clone().addScaledVector(this.forwardDir, 1.85),
        lunge,
      );
      dPos.y = 0;
    } else if (phase.defenderPose === 'lifted_air') {
      const lift = Math.min(1, p * 2.2);
      const targetY = 1.9 + Math.sin(t * 3.8) * 0.16;
      dPos.y = THREE.MathUtils.lerp(this.phaseStartDefenderY, targetY, lift);
    } else if (phase.defenderPose === 'barrage_hit') {
      // Grounded hit stagger — no random mid-air floating!
      dPos.y = 0;
      dPos.addScaledVector(this.rightDir, Math.sin(t * 36) * 0.2);
      dPos.addScaledVector(this.forwardDir, Math.abs(Math.sin(t * 18)) * 0.25);
    } else if (phase.defenderPose === 'blasted_impact') {
      dPos.addScaledVector(this.forwardDir, p * 2.0);
      dPos.y = p < 0.26 ? Math.sin((p / 0.26) * Math.PI) * 0.48 : 0;
    } else if (phase.defenderPose === 'crater_down') {
      dPos.addScaledVector(this.forwardDir, 2.0);
      dPos.y = 0;
    } else {
      // Smoothly return to ground if defender was previously lifted
      dPos.y =
        this.phaseStartDefenderY > 0.08
          ? THREE.MathUtils.lerp(this.phaseStartDefenderY, 0, Math.min(1, p * 2.0))
          : 0;
    }

    // Yumi Tanaka teleports defender to rapidly shifting heights & angles during 10-15s
    if (def.visualKey === 'yumi_rifts' && this.elapsed >= 10.0 && this.elapsed < 15.0) {
      const slot = Math.floor(this.elapsed * 2.2) % 4;
      const heights = [2.6, 4.1, 1.8, 3.5];
      const lateral = [-1.4, 1.5, -0.9, 1.2];
      dPos.copy(this.defenderOrigin).addScaledVector(this.rightDir, lateral[slot]);
      dPos.y = heights[slot];
    }

    aRig.root.position.lerp(aPos, 1 - Math.exp(-14 * dt));
    dRig.root.position.lerp(dPos, 1 - Math.exp(-14 * dt));

    const aAngle = Math.atan2(
      dRig.root.position.x - aRig.root.position.x,
      dRig.root.position.z - aRig.root.position.z,
    );
    const dAngle = aAngle + Math.PI;
    aRig.root.rotation.y = aAngle;
    dRig.root.rotation.y = dAngle;

    // 2. Temporary 3D transformations, summons, and character-specific expressions
    this.transformController.update(
      this.elapsed,
      phase,
      p,
      aRig.root.position,
      dRig.root.position,
      dt,
    );

    // 3. Apply procedural 3D articulated skeleton poses (skip human limbs if beast/titan/mahoraga/pact overrides skeleton)
    if (!this.transformController.overridesHumanSkeleton) {
      this.applyAttackerPose(aRig, phase.attackerPose, t, p, dt);
    }
    this.applyDefenderPose(dRig, phase.defenderPose, t, p, dt);
    const pose = String(phase.attackerPose);
    FighterVisualAdapter.instances.get(aRig.root)?.cinematic(
      this.def?.visualKey === 'u2_malakor_extinction' ? (t < 5 ? 'Roar' : t < 10 ? 'PowerUp' : t < 12 ? 'Run' : t < 16 ? 'QuadPunch' : t < 21 ? 'ElbowSlash' : t < 24 ? 'PowerUp' : t < 27 ? 'QuadPunch' : 'Victory') : /rush|combo|barrage/.test(pose) ? 'QuadPunch' : /slam|strike|punch|impact|slash/.test(pose) ? 'ElbowSlash' : /dash|run/.test(pose) ? 'Run' : /dive|jump/.test(pose) ? 'Jump' : /land|calm|focus/.test(pose) ? 'Idle' : 'PowerUp', dt);
    const reaction = String(phase.defenderPose);
    FighterVisualAdapter.instances.get(dRig.root)?.cinematic(/down|crater/.test(reaction) ? 'Knockdown' : /block/.test(reaction) ? 'Block' : /hit|impact|blast/.test(reaction) ? 'HitReaction' : 'Idle', dt);
  }

  private applyAttackerPose(
    rig: ArticulatedCharacterRig,
    pose: UltimateActorPose,
    t: number,
    p: number,
    dt: number,
  ): void {
    const k = 12;
    let torsoX = 0;
    let torsoY = 0;
    let headX = 0;
    let lShX = 0;
    let lShZ = 0.15;
    let lElX = -0.25;
    let rShX = 0;
    let rShZ = -0.15;
    let rElX = -0.25;
    let lHipX = 0;
    let lKneeX = 0;
    let rHipX = 0;
    let rKneeX = 0;
    let pelvisY = rig.basePelvisY;

    switch (pose) {
      case 'calm_focus':
        torsoX = 0.06;
        lShX = -0.35;
        lElX = -0.8;
        rShX = -0.35;
        rElX = -0.8;
        break;
      case 'smirk':
        torsoY = 0.25;
        headX = -0.08;
        rShX = -0.55;
        rElX = -1.2;
        lShZ = 0.35;
        break;
      case 'shout_charge':
        torsoX = -0.22;
        headX = -0.28;
        lShX = -0.7;
        lShZ = 0.85;
        lElX = -1.1;
        rShX = -0.7;
        rShZ = -0.85;
        rElX = -1.1;
        lHipX = -0.25;
        lKneeX = 0.45;
        rHipX = -0.25;
        rKneeX = 0.45;
        pelvisY = rig.basePelvisY - 0.12;
        break;
      case 'hand_extend':
        torsoY = -0.35;
        rShX = -1.55;
        rShZ = -0.05;
        rElX = -0.08;
        lShX = 0.25;
        lElX = -0.6;
        break;
      case 'levitate_dominion':
        torsoX = -0.14;
        lShX = -0.5;
        lShZ = 0.95;
        lElX = -0.35;
        rShX = -0.5;
        rShZ = -0.95;
        rElX = -0.35;
        lHipX = 0.2;
        lKneeX = 0.35;
        rHipX = -0.15;
        rKneeX = 0.2;
        break;
      case 'rush_combo': {
        const s = Math.sin(t * 24);
        torsoX = 0.35;
        torsoY = s * 0.7;
        lShX = -1.3 + s * 0.9;
        lElX = -0.45;
        rShX = -1.3 - s * 0.9;
        rElX = -0.45;
        lHipX = -0.4 + s * 0.5;
        lKneeX = 0.55;
        rHipX = -0.4 - s * 0.5;
        rKneeX = 0.55;
        break;
      }
      case 'uppercut_launch':
        torsoX = -0.18;
        torsoY = 0.45;
        rShX = -2.45;
        rElX = -0.35;
        lShX = 0.45;
        lElX = -0.8;
        break;
      case 'sky_dive':
        torsoX = 0.75;
        rShX = -2.1;
        rElX = -0.1;
        lShX = 0.6;
        lHipX = -0.4;
        lKneeX = 0.8;
        rHipX = 0.4;
        break;
      case 'finger_snap':
        torsoY = -0.25;
        rShX = -1.35;
        rElX = -0.85 + Math.sin(p * Math.PI) * 0.45;
        lShX = 0.15;
        break;
      case 'ground_slam':
        torsoX = 0.65;
        lShX = -1.9 + p * 1.4;
        rShX = -1.9 + p * 1.4;
        lHipX = -0.55;
        lKneeX = 0.95;
        rHipX = -0.35;
        rKneeX = 0.75;
        pelvisY = rig.basePelvisY - 0.22;
        break;
      case 'spin_dance':
        rig.root.rotation.y += t * 8;
        lShZ = 1.2;
        rShZ = -1.2;
        torsoX = 0.15;
        break;
      case 'crossed_arms':
        lShX = -0.95;
        lShZ = -0.55;
        lElX = -1.35;
        rShX = -0.95;
        rShZ = 0.55;
        rElX = -1.35;
        break;
      case 'slingshot_pull':
        torsoX = -0.35;
        lShX = -1.5;
        lShZ = 0.9;
        rShX = -1.5;
        rShZ = -0.9;
        lHipX = -0.45;
        lKneeX = 0.8;
        rHipX = -0.45;
        rKneeX = 0.8;
        break;
      case 'bow_victory':
        torsoX = 0.35;
        lShZ = 0.65;
        rShX = -0.85;
        rElX = -1.0;
        break;
      case 'calm_land':
        torsoX = 0.08 * (1 - p);
        lShZ = 0.2;
        rShZ = -0.2;
        pelvisY = rig.basePelvisY - 0.1 * (1 - p);
        break;
    }

    rig.pelvis.position.y = damp(rig.pelvis.position.y, pelvisY, k, dt);
    rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX, k, dt);
    rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY, k, dt);
    rig.head.rotation.x = damp(rig.head.rotation.x, headX, k, dt);
    rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lShX, k, dt);
    rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lShZ, k, dt);
    rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, lElX, k, dt);
    rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rShX, k, dt);
    rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rShZ, k, dt);
    rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, rElX, k, dt);
    rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lHipX, k, dt);
    rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX, k, dt);
    rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rHipX, k, dt);
    rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX, k, dt);
  }

  private applyDefenderPose(
    rig: ArticulatedCharacterRig,
    pose: UltimateDefenderPose,
    t: number,
    _p: number,
    dt: number,
  ): void {
    const k = 12;
    let pelvisX = 0;
    let pelvisY = rig.basePelvisY;
    let torsoX = 0;
    let headY = 0;
    let lShX = -0.5;
    let lShZ = 0.35;
    let rShX = -0.5;
    let rShZ = -0.35;
    let lHipX = 0;
    let lKneeX = 0;
    let rHipX = 0;
    let rKneeX = 0;

    switch (pose) {
      case 'alert':
        torsoX = 0.14;
        lShX = -1.0;
        rShX = -1.0;
        break;
      case 'rush_blocked':
        torsoX = 0.45;
        rShX = -1.8;
        lShX = 0.4;
        lHipX = -0.45;
        lKneeX = 0.6;
        break;
      case 'trapped_ground':
        torsoX = 0.25;
        lShX = -0.85;
        lShZ = 0.9;
        rShX = -0.85;
        rShZ = -0.9;
        pelvisY = rig.basePelvisY - 0.15;
        break;
      case 'lifted_air':
        torsoX = -0.32;
        lShX = -1.6;
        lShZ = 0.7;
        rShX = -1.6;
        rShZ = -0.7;
        lHipX = 0.25 + Math.sin(t * 10) * 0.2;
        lKneeX = 0.6;
        rHipX = 0.25 - Math.sin(t * 10) * 0.2;
        rKneeX = 0.6;
        break;
      case 'barrage_hit': {
        const j = Math.sin(t * 28);
        torsoX = -0.45 + j * 0.25;
        headY = j * 0.5;
        lShX = -1.2 + j * 0.6;
        lShZ = 1.0;
        rShX = -1.2 - j * 0.6;
        rShZ = -1.0;
        break;
      }
      case 'frozen_still':
        torsoX = 0.12;
        lShX = -0.9;
        rShX = -0.9;
        break;
      case 'disoriented':
        headY = Math.sin(t * 6.5) * 0.85;
        torsoX = 0.18;
        lShX = -0.7;
        rShX = -0.7;
        break;
      case 'blasted_impact':
        pelvisX = -0.95;
        torsoX = -0.45;
        lShX = -2.0;
        lShZ = 0.9;
        rShX = -2.0;
        rShZ = -0.9;
        lHipX = 0.35;
        rHipX = 0.35;
        break;
      case 'crater_down':
        pelvisX = -Math.PI / 2 + 0.12;
        pelvisY = 0.24;
        torsoX = 0.08;
        lShZ = 0.85;
        rShZ = -0.85;
        break;
    }

    rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, pelvisX, k, dt);
    rig.pelvis.position.y = damp(rig.pelvis.position.y, pelvisY, k, dt);
    rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX, k, dt);
    rig.head.rotation.y = damp(rig.head.rotation.y, headY, k, dt);
    rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lShX, k, dt);
    rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lShZ, k, dt);
    rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rShX, k, dt);
    rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rShZ, k, dt);
    rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lHipX, k, dt);
    rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX, k, dt);
    rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rHipX, k, dt);
    rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX, k, dt);
  }
}
