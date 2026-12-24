import * as THREE from 'three';
import type { AnimClip, ArticulatedCharacterRig } from '../characterMesh';
import type { PedroLExpression } from '../pedroLSystem';
import type { ClarkExpression } from '../clarkSystem';
import { animateBeastForm, BeastForm } from '../transformationsMesh';
import { animateMistushiRig, MistushiPactForm } from '../mistushiRig';
import {
  animateEightGatesRig,
  animateInfinityRig,
  animateMuscleGrowthRig,
} from '../specialRigs';
import { animateMalakorDualRig } from '../malakorRig';
import { animateKaijuRig, buildKaijuRig, KaijuAnimClip, KaijuRig } from '../kaijuMesh';
import {
  animateVoidTitanSkeleton,
  buildVoidDimensionSceneGroup,
  buildVoidTitanRig,
  VoidDimensionParts,
  VoidTitanSkeleton,
} from '../maikeRig';
import type { UltimateDefinition, UltimatePhaseCue } from './ultimateRegistry';

export type PowerAdaptCategory =
  | 'fire'
  | 'ice'
  | 'electric'
  | 'physical'
  | 'speed'
  | 'mental'
  | 'temporal'
  | 'spatial';

export function classifyEnemyPower(powerId?: string): PowerAdaptCategory {
  const id = (powerId || '').toLowerCase();
  if (id.includes('piro') || id.includes('fogo') || id.includes('sol')) return 'fire';
  if (id.includes('crio') || id.includes('gelo')) return 'ice';
  if (id.includes('eletro') || id.includes('raio') || id.includes('kaiju')) return 'electric';
  if (id.includes('velo') || id.includes('vento') || id.includes('som')) return 'speed';
  if (id.includes('ment') || id.includes('telepat') || id.includes('ilus')) return 'mental';
  if (id.includes('tempo') || id.includes('crono')) return 'temporal';
  if (id.includes('portal') || id.includes('grav') || id.includes('infinit') || id.includes('dimens') || id.includes('desejo')) return 'spatial';
  return 'physical';
}

interface SavedTransformState {
  pelvisVis: boolean;
  beastVis: Record<string, boolean>;
  malakorWasTransformed: boolean;
  mistushiForm?: MistushiPactForm;
  eightGatesVis: boolean;
  infinityVis: boolean;
  muscleScale: number;
  rootScale: THREE.Vector3;
  torsoScale: THREE.Vector3;
  lShScale: THREE.Vector3;
  rShScale: THREE.Vector3;
  pedroExpr?: PedroLExpression;
  pedroArmorVis?: boolean[];
  clarkExpr?: ClarkExpression;
  clarkGlassesVis?: boolean;
  matOpacities: Array<{ mat: THREE.MeshStandardMaterial; opacity: number; transparent: boolean }>;
}

/**
 * Dedicated Cinematic Transformation & Summon Controller.
 * Orchestrates temporary 3D forms during cutscenes (Morkai's mandatory 4.50m Mega Kaiju,
 * Bill's 3D Gorilla -> Rhino -> T-Rex, Mistushi's Demon -> Angel with zero charge cost,
 * Maike's 5.00m Obsidian Void Titan Nhar'Zul + Void Dimension, Malakor's General Divino,
 * Brutus's Giant Hypertrophy, Lee's Green -> Blue -> Red 8th Gate, Prof. Jack's Six Eyes,
 * Pedro L's temporary armor + strict pure-black eyes) and restores EVERY rig cleanly afterward!
 */
export class CinematicTransformationController {
  private scene: THREE.Scene;
  private rig: ArticulatedCharacterRig | null = null;
  private def: UltimateDefinition | null = null;
  private saved: SavedTransformState | null = null;
  private clarkSeriousMode = false;
  private attackerLevel = 1;

  // Temporary cinematic summons (strictly disposed on restore!)
  private tempGroup = new THREE.Group();
  private morkaiMegaKaiju: KaijuRig | null = null;
  private maikeVoidTitan: VoidTitanSkeleton | null = null;
  private maikeVoidTextures: THREE.Texture[] = [];
  private maikeVoidDim: VoidDimensionParts | null = null;

  public currentSubjectScale = 1.0;
  public overridesHumanSkeleton = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.tempGroup.name = 'ultimate_cinematic_transformations';
  }

  public start(
    rig: ArticulatedCharacterRig,
    def: UltimateDefinition,
    attackerOrigin: THREE.Vector3,
    defenderOrigin: THREE.Vector3,
    clarkSeriousMode: boolean,
    attackerLevel = 1,
  ): void {
    this.restore();
    this.rig = rig;
    this.def = def;
    this.clarkSeriousMode = clarkSeriousMode;
    this.attackerLevel = attackerLevel;
    this.currentSubjectScale = 1.0;
    this.overridesHumanSkeleton = false;

    const beastVis: Record<string, boolean> = {};
    if (rig.beastForms) {
      for (const k of Object.keys(rig.beastForms) as Array<Exclude<BeastForm, 'none'>>) {
        beastVis[k] = rig.beastForms[k].root.visible;
      }
    }

    this.saved = {
      pelvisVis: rig.pelvis.visible,
      beastVis,
      malakorWasTransformed: rig.malakorRig ? rig.malakorRig.transformed.root.visible : false,
      mistushiForm: rig.mistushiRig ? rig.mistushiRig.currentForm : undefined,
      eightGatesVis: rig.eightGatesRig ? rig.eightGatesRig.auraGroup.visible : false,
      infinityVis: rig.infinityRig ? rig.infinityRig.barrierGroup.visible : false,
      muscleScale: rig.muscleGrowthRig ? rig.muscleGrowthRig.currentScale : 1.0,
      rootScale: rig.root.scale.clone(),
      torsoScale: rig.torso.scale.clone(),
      lShScale: rig.leftShoulder.scale.clone(),
      rShScale: rig.rightShoulder.scale.clone(),
      pedroExpr: rig.pedroLRig ? rig.pedroLRig.state.expression : undefined,
      pedroArmorVis: rig.pedroLRig ? rig.pedroLRig.armorSections.map((s) => s.group.visible) : undefined,
      clarkExpr: rig.clarkRig ? rig.clarkRig.currentExpression : undefined,
      clarkGlassesVis: rig.clarkRig ? rig.clarkRig.headGlassesGroup.visible : undefined,
      matOpacities: rig.bodyMaterials.map((mat) => ({
        mat,
        opacity: mat.opacity,
        transparent: mat.transparent,
      })),
    };

    // Spawn temporary 3D summons for Morkai (MANDATORY 4.50m Mega Kaiju) & Maike (5.00m Obsidian Void Titan)
    this.scene.add(this.tempGroup);

    if (def.visualKey === 'morkai_kaiju' || def.visualKey === 'u2_morkai_apocalypse') {
      // MANDATORY RULE: Always spawn the full 4.50m Mega Evolution Kaiju regardless of Morkai's level!
      this.morkaiMegaKaiju = buildKaijuRig(5, true);
      this.morkaiMegaKaiju.root.position.copy(attackerOrigin).add(new THREE.Vector3(0, 0, -1.6));
      this.morkaiMegaKaiju.root.visible = false;
      this.tempGroup.add(this.morkaiMegaKaiju.root);
    } else if (def.visualKey === 'maike_void') {
      // Maike U1 3-Tier Rule: Lv.5-9 physical, Lv.10-99 Void Dimension, Lv.100 Void Titan
      if (this.attackerLevel >= 100) {
        this.maikeVoidTextures = [];
        this.maikeVoidTitan = buildVoidTitanRig(this.maikeVoidTextures);
        this.maikeVoidTitan.root.position.copy(attackerOrigin);
        this.maikeVoidTitan.root.visible = false;
        this.tempGroup.add(this.maikeVoidTitan.root);
      }

      if (this.attackerLevel >= 10) {
        this.maikeVoidDim = buildVoidDimensionSceneGroup(true);
        this.maikeVoidDim.group.position.set(
          (attackerOrigin.x + defenderOrigin.x) * 0.5,
          0,
          (attackerOrigin.z + defenderOrigin.z) * 0.5,
        );
        this.maikeVoidDim.group.visible = false;
        this.tempGroup.add(this.maikeVoidDim.group);
      }
    } else if (def.visualKey === 'u2_maike_abyss') {
      // Maike U2 Rule:
      // Lv. 1-9: Pure physical/evasion alternative (no Void Dimension, no Titan, preserves lore!)
      // Lv. 10+: Void Dimension + purely cinematic Void Titan Nhar'Zul behind Maike!
      if (this.attackerLevel >= 10) {
        this.maikeVoidTextures = [];
        this.maikeVoidTitan = buildVoidTitanRig(this.maikeVoidTextures);
        this.maikeVoidTitan.root.position.copy(attackerOrigin);
        this.maikeVoidTitan.root.visible = false;
        this.tempGroup.add(this.maikeVoidTitan.root);

        this.maikeVoidDim = buildVoidDimensionSceneGroup(true);
        this.maikeVoidDim.group.position.set(
          (attackerOrigin.x + defenderOrigin.x) * 0.5,
          0,
          (attackerOrigin.z + defenderOrigin.z) * 0.5,
        );
        this.maikeVoidDim.group.visible = false;
        this.tempGroup.add(this.maikeVoidDim.group);
      }
    }
  }

  public update(
    elapsed: number,
    phase: UltimatePhaseCue,
    phaseProgress: number,
    attackerPos: THREE.Vector3,
    defenderPos: THREE.Vector3,
    dt: number,
  ): void {
    if (!this.rig || !this.def) return;
    const rig = this.rig;
    const key = this.def.visualKey;
    this.currentSubjectScale = 1.0;
    this.overridesHumanSkeleton = false;


    // -----------------------------------------------------------------------
    // 03. CLARK KENNY — Serious expression if glasses broken/dropped
    // -----------------------------------------------------------------------
    if (key === 'clark_impact' && rig.clarkRig) {
      const expr: ClarkExpression = this.clarkSeriousMode
        ? 'serious'
        : phase.attackerPose === 'smirk' || phase.attackerPose === 'bow_victory'
          ? 'confident'
          : 'focused';
      if (rig.clarkRig.currentExpression !== expr) {
        rig.clarkRig.currentExpression = expr;
        rig.clarkRig.faceMat.map = rig.clarkRig.faceTextures[expr];
        rig.clarkRig.faceMat.needsUpdate = true;
      }
    }

    // -----------------------------------------------------------------------
    // 06. LUNA MARTINS — Translucent distortion invisibility
    // -----------------------------------------------------------------------
    if (key === 'luna_erase') {
      const invisible = phase.fxStage >= 2 && phase.fxStage <= 3;
      for (let i = 0; i < rig.bodyMaterials.length; i++) {
        const m = rig.bodyMaterials[i];
        m.transparent = invisible;
        m.opacity = invisible ? 0.14 : 1.0;
      }
    }

    // -----------------------------------------------------------------------
    // 31. LUKE — Intangibility shimmer during 0-4s (preserves white hair, magenta eyes, white uniform!)
    // -----------------------------------------------------------------------
    if (key === 'luke_wish') {
      const intangible = elapsed < 4.2;
      for (let i = 0; i < rig.bodyMaterials.length; i++) {
        const m = rig.bodyMaterials[i];
        m.transparent = intangible;
        m.opacity = intangible ? 0.55 + Math.sin(elapsed * 18) * 0.15 : 1.0;
      }
    }

    // -----------------------------------------------------------------------
    // 32. BILL — Exclusive 3D Gorilla (4-9s) -> Rhino (9-14s) -> T-Rex (14-23s) -> Human (23-26s)
    // -----------------------------------------------------------------------
    if (key === 'bill_apex' && rig.beastForms) {
      let activeBeast: BeastForm = 'none';
      let beastClip: AnimClip = 'idle';
      if (elapsed >= 4 && elapsed < 9) {
        activeBeast = 'gorilla';
        beastClip = 'punch';
        this.currentSubjectScale = 1.3;
      } else if (elapsed >= 9 && elapsed < 14) {
        activeBeast = 'rhino';
        beastClip = 'run';
        this.currentSubjectScale = 1.45;
      } else if (elapsed >= 14 && elapsed < 23) {
        activeBeast = 'trex';
        beastClip = elapsed < 19 ? 'charge' : 'heavy';
        this.currentSubjectScale = 1.85;
      }

      rig.pelvis.visible = activeBeast === 'none';
      for (const k of ['gorilla', 'panda', 'rhino', 'trex'] as Array<Exclude<BeastForm, 'none'>>) {
        const bf = rig.beastForms[k];
        bf.root.visible = k === activeBeast;
        if (k === activeBeast) {
          animateBeastForm(bf, k, beastClip, elapsed, elapsed, dt, 0);
        }
      }
      this.overridesHumanSkeleton = activeBeast !== 'none';
    }

    // -----------------------------------------------------------------------
    // 33. PROF. JACK — Mugen Infinity (0-4s) & Glowing Blue Eyes (4-27s)
    // -----------------------------------------------------------------------
    if (key === 'jack_hollow' && rig.infinityRig) {
      const mugenActive = elapsed < 4.5 || (elapsed >= 13 && elapsed <= 27);
      animateInfinityRig(rig.infinityRig, mugenActive, elapsed, dt, Math.max(0, attackerPos.y));
    }

    // -----------------------------------------------------------------------
    // 34. LEE — Green (0-4s) -> Blue (4-9s) -> Red 8th Gate (9-23s) -> Exhausted (23-26s)
    // -----------------------------------------------------------------------
    if (key === 'lee_nightguy' && rig.eightGatesRig) {
      let gateStage = 0;
      if (elapsed < 4) gateStage = 3; // Emerald Green
      else if (elapsed < 9) gateStage = 6; // Turquoise Blue
      else if (elapsed < 23) gateStage = 8; // Crimson Red (8th Gate!)
      else gateStage = 0; // Exhausted kneeling
      animateEightGatesRig(
        rig.eightGatesRig,
        rig.bodyMaterials,
        gateStage,
        elapsed,
        dt,
        Math.max(0, attackerPos.y),
      );
    }

    // -----------------------------------------------------------------------
    // 35. MALAKOR — Supremacia Evolutiva (U1: STRICTLY preserves current form — NEVER transforms Human early!)
    // -----------------------------------------------------------------------
    if (key === 'malakor_dharma' && rig.malakorRig) {
      const keepTransformed = Boolean(this.saved?.malakorWasTransformed);
      rig.pelvis.visible = false;
      const mClip: AnimClip =
        elapsed < 9 ? 'idle' : elapsed < 14 ? 'charge' : elapsed < 19 ? 'cast' : elapsed < 25 ? 'heavy' : 'cast';
      animateMalakorDualRig(
        rig.malakorRig,
        {
          form: keepTransformed ? 'TRANSFORMADO' : 'HUMANO',
          hpRatio: keepTransformed ? 0.35 : 0.75,
          scarStage: elapsed >= 14 ? 5 : elapsed >= 9 ? 4 : 3,
          generalAdaptation: elapsed >= 14 ? 100 : 75,
          expression: elapsed < 9 ? 'sorriso_arrogante' : elapsed < 19 ? 'sorriso_sombrio' : 'furia',
          transformProgress: keepTransformed ? 1 : 0,
          domainActive: elapsed >= 4 && elapsed < 19,
          bodyEvolutionActive: elapsed >= 9,
          predatorActive: elapsed >= 19,
          regenGlowActive: false,
          showEnergyBlades: !keepTransformed && elapsed >= 14,
          boneBladeCharge: keepTransformed && elapsed >= 14 ? 1 : 0,
          fourArmComboStep: Math.floor(elapsed * 2.4) % 4,
        },
        mClip,
        elapsed,
        elapsed,
        dt,
        0,
      );
      this.currentSubjectScale = keepTransformed ? 1.48 : 1.05;
      this.overridesHumanSkeleton = true;
    }

    // -----------------------------------------------------------------------
    // 36. BRUTUS — Colossal Height & Muscle Expansion (4-20s), Restore (20-23s)
    // -----------------------------------------------------------------------
    if (key === 'brutus_colossus' && rig.muscleGrowthRig) {
      let stage = 0;
      if (elapsed >= 2 && elapsed < 5) stage = 2;
      else if (elapsed >= 5 && elapsed < 20) stage = 4;
      else stage = 0;
      animateMuscleGrowthRig(rig, rig.muscleGrowthRig, stage, elapsed, dt);
      this.currentSubjectScale = stage >= 4 ? 1.65 : stage >= 2 ? 1.3 : 1.0;
    }

    // -----------------------------------------------------------------------
    // 38. MORKAI — MANDATORY 4.50m MEGA EVOLUTION KAIJU (4-30s, ALL levels!)
    // -----------------------------------------------------------------------
    if (key === 'morkai_kaiju' && this.morkaiMegaKaiju) {
      const kRig = this.morkaiMegaKaiju;
      const summoned = elapsed >= 4.0;
      kRig.root.visible = summoned;
      if (summoned) {
        // Rapid evolution stages 0..5 during 8-13s -> full 4.50m Mega Evolution (13-27s) -> shrink back (27-30s)
        let stage = 1;
        let isMega = false;
        let megaSeq = -1;
        let kClip: KaijuAnimClip = 'idle';

        if (elapsed < 8) {
          stage = 1;
          kClip = 'summon';
        } else if (elapsed < 13) {
          const evoP = (elapsed - 8) / 5;
          stage = Math.min(5, Math.floor(evoP * 6));
          megaSeq = evoP * 3.2;
          isMega = evoP >= 0.45;
          kClip = 'mega_evolve';
        } else if (elapsed < 18) {
          stage = 5;
          isMega = true;
          kClip = 'claw';
        } else if (elapsed < 23) {
          stage = 5;
          isMega = true;
          kClip = 'shock_shot';
        } else if (elapsed < 27) {
          stage = 5;
          isMega = true;
          kClip = 'breath';
        } else {
          stage = 3;
          isMega = false;
          kClip = 'idle';
        }

        // Position Kaiju dynamically: rushing near opponent during 13-18s, towering beside Morkai otherwise
        const rushP = elapsed >= 13 && elapsed < 18 ? Math.sin(((elapsed - 13) / 5) * Math.PI) : 0;
        kRig.root.position.lerpVectors(
          attackerPos.clone().add(new THREE.Vector3(0, 0, -1.5)),
          defenderPos.clone().add(new THREE.Vector3(-1.8, 0, 0)),
          rushP * 0.72,
        );
        kRig.root.lookAt(defenderPos.x, 0, defenderPos.z);

        animateKaijuRig(kRig, {
          stage,
          isMega,
          clip: kClip,
          clipTime: elapsed,
          elapsed,
          dt,
          electricityEnabled: true,
          megaSequenceTime: megaSeq,
        });

        // Guarantee full 4.50m Mega scale during main attack (13-27s) regardless of Morkai's level!
        if (isMega) {
          this.currentSubjectScale = 2.05;
        }
      }
    }

    // -----------------------------------------------------------------------
    // 39. MISTUSHI — Human (0-4s) -> Demon (4-14s) -> Angel (14-27s) -> Prior (27-29s)
    // ZERO daily charges consumed!
    // -----------------------------------------------------------------------
    if (key === 'mistushi_pact' && rig.mistushiRig) {
      let pact: MistushiPactForm = 'human';
      let mClip: AnimClip = 'idle';
      let tProg = 0;
      let tTarget: MistushiPactForm = 'human';

      if (elapsed < 4) {
        pact = 'human';
      } else if (elapsed < 14) {
        pact = 'demon';
        tTarget = 'demon';
        tProg = elapsed < 5.5 ? (elapsed - 4) / 1.5 : 0;
        mClip = elapsed < 9 ? 'charge' : 'punch';
      } else if (elapsed < 27) {
        pact = 'angel';
        tTarget = 'angel';
        tProg = elapsed < 15.5 ? (elapsed - 14) / 1.5 : 0;
        mClip = elapsed < 23 ? 'cast' : 'heavy';
      } else {
        pact = this.saved?.mistushiForm || 'human';
      }

      animateMistushiRig(
        rig,
        rig.mistushiRig,
        {
          pact,
          transformProgress: tProg,
          transformTarget: tTarget,
          furyActive: pact === 'demon',
          regenActive: pact === 'angel',
        },
        mClip,
        elapsed,
        elapsed,
        dt,
        Math.max(0, attackerPos.y),
      );
      this.overridesHumanSkeleton = pact !== 'human';
    }

    // -----------------------------------------------------------------------
    // 40. MAIKE — 3-Tier Superattack (Lv.5-9 Physical / Lv.10-99 Dimensional / Lv.100 Void Titan!)
    // -----------------------------------------------------------------------
    if (key === 'maike_void') {
      const canVoid = this.attackerLevel >= 10;
      const canTitan = this.attackerLevel >= 100 && Boolean(this.maikeVoidTitan);
      const inVoid = canVoid && elapsed >= 9.0 && elapsed <= 30.0;
      const isTitan = canTitan && elapsed >= 15.0 && elapsed <= 30.0;

      if (this.maikeVoidDim) {
        this.maikeVoidDim.group.visible = inVoid;
        if (inVoid) {
          this.maikeVoidDim.monoliths.forEach((m) => {
            m.mesh.position.y = m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.65;
            m.mesh.rotation.y += dt * 0.15;
          });
        }
      }

      if (!isTitan && (elapsed < 4.0 || elapsed > 30.0)) {
        rig.leftShoulder.rotation.x = -0.9 + Math.sin(elapsed * 32) * 0.08;
        rig.rightShoulder.rotation.x = -0.9 + Math.cos(elapsed * 32) * 0.08;
      }

      rig.pelvis.visible = !isTitan;
      if (this.maikeVoidTitan) {
        this.maikeVoidTitan.root.visible = isTitan;
        if (isTitan) {
          this.maikeVoidTitan.root.position.copy(attackerPos);
          this.maikeVoidTitan.root.lookAt(defenderPos.x, attackerPos.y, defenderPos.z);
          const tClip: AnimClip =
            elapsed < 20 ? 'titan_roar' : elapsed < 25 ? 'titan_smash' : 'heavy';
          animateVoidTitanSkeleton(
            this.maikeVoidTitan,
            tClip,
            elapsed,
            elapsed,
            dt,
            0,
            elapsed < 20 ? 'rugido' : 'dominante',
            false,
          );
          this.currentSubjectScale = 2.15;
          this.overridesHumanSkeleton = true;
        }
      }
    }

    // -----------------------------------------------------------------------
    // 41. VX (JONATHAN) — 4-Element Sovereign Expressions & Hair Breeze (preserves selected skin!)
    // -----------------------------------------------------------------------
    if (key === 'vx_elements' && rig.vxRig) {
      if (elapsed < 2.0) {
        rig.vxRig.setExpression('confiante');
      } else if (elapsed < 6.0) {
        rig.vxRig.setExpression('determinada');
      } else if (elapsed < 14.0) {
        rig.vxRig.setExpression('irritada');
      } else if (elapsed < 19.0) {
        rig.vxRig.setExpression('determinada');
      } else {
        rig.vxRig.setExpression('provocadora');
      }
      rig.vxRig.frontHairGroup.rotation.x = Math.sin(elapsed * 11) * 0.12;
      rig.vxRig.frontHairGroup.rotation.z = Math.cos(elapsed * 8) * 0.08;
    }

    // =========================================================================
    // ULTIMATE 2 (DESPERTAR DE EMERGÊNCIA) EXCLUSIVE 3D TRANSFORMATIONS
    // =========================================================================


    // U2: CLARK KENNY — Removes sunglasses at 0-3s if intact, switches to serious expression
    if (key === 'u2_clark_colossus' && rig.clarkRig) {
      if (elapsed >= 1.1) {
        rig.clarkRig.headGlassesGroup.visible = false;
      }
      const expr: ClarkExpression = elapsed < 1.1 ? 'focused' : elapsed < 21.0 ? 'serious' : 'confident';
      if (rig.clarkRig.currentExpression !== expr) {
        rig.clarkRig.currentExpression = expr;
        rig.clarkRig.faceMat.map = rig.clarkRig.faceTextures[expr];
        rig.clarkRig.faceMat.needsUpdate = true;
      }
    }

    // U2: LUKE (30s) — Intangibility shimmer during 6-9s (preserves white hair, magenta eyes, white uniform!)
    if (key === 'u2_luke_judgment') {
      const intangible = elapsed >= 6.0 && elapsed < 9.5;
      for (let i = 0; i < rig.bodyMaterials.length; i++) {
        const m = rig.bodyMaterials[i];
        m.transparent = intangible;
        m.opacity = intangible ? 0.52 + Math.sin(elapsed * 18) * 0.16 : 1.0;
      }
    }

    // U2: BILL — Panda (3-6s) -> Gorilla (6-10s) -> Rhino (10-14s) -> T-Rex (14-21s) -> Human (21-22s)
    if (key === 'u2_bill_alpha' && rig.beastForms) {
      let activeBeast: BeastForm = 'none';
      let beastClip: AnimClip = 'idle';
      if (elapsed >= 3 && elapsed < 6) {
        activeBeast = 'panda';
        beastClip = 'heavy';
        this.currentSubjectScale = 1.25;
      } else if (elapsed >= 6 && elapsed < 10) {
        activeBeast = 'gorilla';
        beastClip = 'punch';
        this.currentSubjectScale = 1.38;
      } else if (elapsed >= 10 && elapsed < 14) {
        activeBeast = 'rhino';
        beastClip = 'run';
        this.currentSubjectScale = 1.5;
      } else if (elapsed >= 14 && elapsed < 21) {
        activeBeast = 'trex';
        beastClip = elapsed < 18 ? 'charge' : 'heavy';
        this.currentSubjectScale = 1.9;
      }

      rig.pelvis.visible = activeBeast === 'none';
      for (const k of ['gorilla', 'panda', 'rhino', 'trex'] as Array<Exclude<BeastForm, 'none'>>) {
        const bf = rig.beastForms[k];
        bf.root.visible = k === activeBeast;
        if (k === activeBeast) {
          animateBeastForm(bf, k, beastClip, elapsed, elapsed, dt, 0);
        }
      }
      this.overridesHumanSkeleton = activeBeast !== 'none';
    }

    // U2: PROF. JACK — Infinity barrier active across Horizon Collapse
    if (key === 'u2_jack_horizon' && rig.infinityRig) {
      const mugenActive = elapsed >= 2.5 && elapsed < 21.0;
      animateInfinityRig(rig.infinityRig, mugenActive, elapsed, dt, Math.max(0, attackerPos.y));
    }

    // U2: LEE — Green (3-6s) -> Blue (6-10s) -> Crimson 8th Gate (10-21s) -> Exhausted (21-22s)
    if (key === 'u2_lee_ascension' && rig.eightGatesRig) {
      let gateStage = 0;
      if (elapsed >= 3 && elapsed < 6) gateStage = 3;
      else if (elapsed >= 6 && elapsed < 10) gateStage = 6;
      else if (elapsed >= 10 && elapsed < 21) gateStage = 8;
      animateEightGatesRig(
        rig.eightGatesRig,
        rig.bodyMaterials,
        gateStage,
        elapsed,
        dt,
        Math.max(0, attackerPos.y),
      );
    }

    // U2: MALAKOR (22s) — Extinção Carmesim in full 3.80m 4-armed Reafirmação Suprema form (ZERO Dharma wheel!)
    if (key === 'u2_malakor_extinction' && rig.malakorRig) {
      rig.pelvis.visible = false;
      const mClip: AnimClip =
        elapsed < 3 ? 'idle' : elapsed < 6 ? 'charge' : elapsed < 12.5 ? 'heavy' : elapsed < 16.5 ? 'cast' : 'heavy';
      animateMalakorDualRig(
        rig.malakorRig,
        {
          form: 'TRANSFORMADO',
          scarStage: 5,
          generalAdaptation: 100,
          expression: elapsed < 6 ? 'sorriso_sombrio' : 'furia',
          transformProgress: 1,
          domainActive: elapsed >= 12.5 && elapsed < 19.5,
          bodyEvolutionActive: true,
          predatorActive: elapsed >= 6 && elapsed < 19.5,
          regenGlowActive: false,
          showEnergyBlades: false,
          boneBladeCharge: elapsed >= 6 ? 1 : 0.45,
          fourArmComboStep: Math.floor(elapsed * 3.1) % 4,
        },
        mClip,
        elapsed,
        elapsed,
        dt,
        0,
      );
      this.currentSubjectScale = 1.58;
      this.overridesHumanSkeleton = true;
    }

    // U2: BRUTUS — Instant hypertrophy (0-3s) -> Colossal titan form (3-21s) -> Restore (21-22s)
    if (key === 'u2_brutus_destruction' && rig.muscleGrowthRig) {
      let stage = 0;
      if (elapsed < 3) stage = 2;
      else if (elapsed < 21) stage = 4;
      animateMuscleGrowthRig(rig, rig.muscleGrowthRig, stage, elapsed, dt);
      this.currentSubjectScale = stage >= 4 ? 1.7 : stage >= 2 ? 1.3 : 1.0;
    }

    // U2: MORKAI — Mandatory temporary 4.50m Mega Evolution Kaiju (3-21s, regardless of level!), restores cleanly at 21s
    if (key === 'u2_morkai_apocalypse' && this.morkaiMegaKaiju) {
      const kRig = this.morkaiMegaKaiju;
      const summoned = elapsed >= 2.8 && elapsed < 21.4;
      kRig.root.visible = summoned;
      if (summoned) {
        let stage = 5;
        let isMega = true;
        let megaSeq = -1;
        let kClip: KaijuAnimClip = 'idle';

        if (elapsed < 6.0) {
          const evoP = THREE.MathUtils.clamp((elapsed - 2.8) / 3.2, 0, 1);
          stage = Math.min(5, Math.floor(2 + evoP * 4));
          megaSeq = evoP * 3.0;
          kClip = 'mega_evolve';
        } else if (elapsed < 10.0) {
          kClip = 'claw';
        } else if (elapsed < 14.0) {
          kClip = 'shock_shot';
        } else if (elapsed < 18.0) {
          kClip = 'claw';
        } else {
          kClip = 'breath';
        }

        const rushP =
          elapsed >= 14.0 && elapsed < 18.0 ? Math.sin(((elapsed - 14.0) / 4.0) * Math.PI) : 0;
        kRig.root.position.lerpVectors(
          attackerPos.clone().add(new THREE.Vector3(0, 0, -1.6)),
          defenderPos.clone().add(new THREE.Vector3(-1.7, 0, 0)),
          rushP * 0.72,
        );
        kRig.root.lookAt(defenderPos.x, 0, defenderPos.z);

        animateKaijuRig(kRig, {
          stage,
          isMega,
          clip: kClip,
          clipTime: elapsed,
          elapsed,
          dt,
          electricityEnabled: true,
          megaSequenceTime: megaSeq,
        });
        this.currentSubjectScale = 2.08;
      }
    }

    // U2: MISTUSHI — Demon (3-10s) -> Angel with Wings (10-21s) -> Restore prior form (21-22s), ZERO pact charges consumed!
    if (key === 'u2_mistushi_eclipse' && rig.mistushiRig) {
      let pact: MistushiPactForm = 'human';
      let mClip: AnimClip = 'idle';
      let tProg = 0;
      let tTarget: MistushiPactForm = 'human';

      if (elapsed < 3) {
        pact = 'human';
      } else if (elapsed < 10) {
        pact = 'demon';
        tTarget = 'demon';
        tProg = elapsed < 4.4 ? (elapsed - 3) / 1.4 : 0;
        mClip = elapsed < 6 ? 'charge' : 'punch';
      } else if (elapsed < 21) {
        pact = 'angel';
        tTarget = 'angel';
        tProg = elapsed < 11.4 ? (elapsed - 10) / 1.4 : 0;
        mClip = elapsed < 18 ? 'cast' : 'heavy';
      } else {
        pact = this.saved?.mistushiForm || 'human';
      }

      animateMistushiRig(
        rig,
        rig.mistushiRig,
        {
          pact,
          transformProgress: tProg,
          transformTarget: tTarget,
          furyActive: pact === 'demon',
          regenActive: pact === 'angel',
        },
        mClip,
        elapsed,
        elapsed,
        dt,
        Math.max(0, attackerPos.y),
      );
      this.overridesHumanSkeleton = pact !== 'human';
    }

    // U2: MAIKE — Lv.<10 physical/evasion ONLY; Lv.10+ Intangibility (3-6s) + Void Dimension (6-21s) + Cinematic Titan behind Maike (14-21s)
    if (key === 'u2_maike_abyss' && this.attackerLevel >= 10) {
      const intangible = elapsed >= 3.0 && elapsed < 6.2;
      for (let i = 0; i < rig.bodyMaterials.length; i++) {
        const m = rig.bodyMaterials[i];
        m.transparent = intangible;
        m.opacity = intangible ? 0.35 + Math.sin(elapsed * 20) * 0.18 : 1.0;
      }

      const inVoid = elapsed >= 6.0 && elapsed < 21.2;
      const showTitanBehind = elapsed >= 14.0 && elapsed < 21.2 && Boolean(this.maikeVoidTitan);

      if (this.maikeVoidDim) {
        this.maikeVoidDim.group.visible = inVoid;
        if (inVoid) {
          this.maikeVoidDim.monoliths.forEach((m) => {
            m.mesh.position.y = m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.7;
            m.mesh.rotation.y += dt * 0.18;
          });
        }
      }

      // Keep Maike's human body visible in foreground while Void Titan looms dramatically behind him!
      if (this.maikeVoidTitan) {
        this.maikeVoidTitan.root.visible = showTitanBehind;
        if (showTitanBehind) {
          const backDir = attackerPos.clone().sub(defenderPos).setY(0);
          if (backDir.lengthSq() < 0.01) backDir.set(-1, 0, 0);
          else backDir.normalize();
          this.maikeVoidTitan.root.position.copy(attackerPos).addScaledVector(backDir, 2.6);
          this.maikeVoidTitan.root.lookAt(defenderPos.x, attackerPos.y, defenderPos.z);
          const tClip: AnimClip = elapsed < 18.0 ? 'titan_roar' : 'titan_smash';
          animateVoidTitanSkeleton(
            this.maikeVoidTitan,
            tClip,
            elapsed,
            elapsed,
            dt,
            0,
            elapsed < 18.0 ? 'rugido' : 'dominante',
            false,
          );
          this.currentSubjectScale = 2.0;
        }
      }
    }

    // U2: VX (JONATHAN) — 4-Element Sovereign Expressions & Hair Breeze (preserves selected skin!)
    if (key === 'u2_vx_cataclysm' && rig.vxRig) {
      if (elapsed < 3.0) rig.vxRig.setExpression('confiante');
      else if (elapsed < 10.0) rig.vxRig.setExpression('determinada');
      else if (elapsed < 18.0) rig.vxRig.setExpression('irritada');
      else if (elapsed < 21.0) rig.vxRig.setExpression('determinada');
      else rig.vxRig.setExpression('confiante');
      rig.vxRig.frontHairGroup.rotation.x = Math.sin(elapsed * 12) * 0.14;
      rig.vxRig.frontHairGroup.rotation.z = Math.cos(elapsed * 9) * 0.09;
    }
  }

  public restore(): void {
    if (this.rig && this.saved) {
      const rig = this.rig;
      const s = this.saved;
      rig.pelvis.visible = s.pelvisVis;
      rig.root.scale.copy(s.rootScale);
      rig.torso.scale.copy(s.torsoScale);
      rig.leftShoulder.scale.copy(s.lShScale);
      rig.rightShoulder.scale.copy(s.rShScale);

      if (rig.beastForms) {
        for (const k of Object.keys(rig.beastForms) as Array<Exclude<BeastForm, 'none'>>) {
          rig.beastForms[k].root.visible = Boolean(s.beastVis[k]);
        }
      }
      if (rig.malakorRig) {
        rig.malakorRig.clearCinematicMode();
        rig.malakorRig.human.root.visible = !s.malakorWasTransformed;
        rig.malakorRig.transformed.root.visible = s.malakorWasTransformed;
        rig.malakorRig.domainMesh.visible = false;
      }
      if (rig.mistushiRig && s.mistushiForm) {
        rig.mistushiRig.currentForm = s.mistushiForm;
        animateMistushiRig(
          rig,
          rig.mistushiRig,
          {
            pact: s.mistushiForm,
            transformProgress: 0,
            transformTarget: s.mistushiForm,
            furyActive: false,
            regenActive: false,
          },
          'idle',
          0,
          0,
          0.016,
          0,
        );
      }
      if (rig.eightGatesRig) {
        rig.eightGatesRig.auraGroup.visible = s.eightGatesVis;
      }
      if (rig.infinityRig) {
        rig.infinityRig.barrierGroup.visible = s.infinityVis;
      }
      if (rig.muscleGrowthRig) {
        rig.muscleGrowthRig.currentScale = s.muscleScale;
      }
      if (rig.pedroLRig && s.pedroExpr) {
        rig.pedroLRig.setExpression(s.pedroExpr);
        if (s.pedroArmorVis) {
          rig.pedroLRig.armorSections.forEach((sec, idx) => {
            sec.group.visible = s.pedroArmorVis![idx] ?? false;
          });
        }
      }
      if (rig.clarkRig && s.clarkExpr) {
        rig.clarkRig.currentExpression = s.clarkExpr;
        rig.clarkRig.faceMat.map = rig.clarkRig.faceTextures[s.clarkExpr];
        rig.clarkRig.faceMat.needsUpdate = true;
        if (s.clarkGlassesVis !== undefined) {
          rig.clarkRig.headGlassesGroup.visible = s.clarkGlassesVis;
        }
      }
      for (let i = 0; i < s.matOpacities.length; i++) {
        const m = s.matOpacities[i];
        m.mat.opacity = m.opacity;
        m.mat.transparent = m.transparent;
        m.mat.needsUpdate = true;
      }
    }

    // Dispose temporary summons cleanly
    if (this.morkaiMegaKaiju) {
      this.tempGroup.remove(this.morkaiMegaKaiju.root);
      this.morkaiMegaKaiju.dispose();
      this.morkaiMegaKaiju = null;
    }
    if (this.maikeVoidTitan) {
      this.tempGroup.remove(this.maikeVoidTitan.root);
      this.maikeVoidTitan = null;
    }
    if (this.maikeVoidDim) {
      this.tempGroup.remove(this.maikeVoidDim.group);
      this.maikeVoidDim = null;
    }
    for (const tex of this.maikeVoidTextures) {
      tex.dispose();
    }
    this.maikeVoidTextures = [];

    // Dispose remaining temp meshes in tempGroup
    this.tempGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
    this.tempGroup.clear();
    if (this.tempGroup.parent) {
      this.scene.remove(this.tempGroup);
    }

    this.rig = null;
    this.def = null;
    this.saved = null;
    this.currentSubjectScale = 1.0;
    this.overridesHumanSkeleton = false;
  }
}
