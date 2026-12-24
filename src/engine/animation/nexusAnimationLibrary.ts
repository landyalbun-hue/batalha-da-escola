import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  buildAutoHumanoidMapping,
  buildLightweightSkeletonClone,
  retargetAnimationClip,
  type RetargetClipOptions,
  type RetargetDiagnostics,
  UAL1_TO_MALAKOR_HUMAN_MAP,
} from './skeletonRetargeter';

/**
 * NEXUS ANIMATION SYSTEM 2.0 — UNIVERSAL ANIMATION LIBRARY & CATALOG
 *
 * Loads `public/animations/UAL1_Standard.glb` ONCE (offline-bundled for Android APK),
 * never renders the demo avatar, inspects all 43 real clips present in the binary,
 * catalogs every movement cleanly (including explicitly tagging pending procedural Story
 * activities that do not exist in UAL1_Standard.glb), and shares retargeted AnimationClips
 * across all compatible humanoid rigs while keeping AnimationMixers independent per character.
 */

export const UAL1_LIBRARY_URL = '/animations/UAL1_Standard.glb';
const RETARGET_SAFETY_STORAGE_KEY = 'nexus_anim_v2_retarget_enabled';

export type AnimationCatalogCategory =
  | 'story_locomotion'
  | 'story_social'
  | 'story_interaction'
  | 'story_pending'
  | 'combat_human'
  | 'transformation'
  | 'extra_library';

export type AnimationSourceType = 'ual1_retargeted' | 'procedural_pending' | 'native_glb';

export interface UniversalAnimationCatalogEntry {
  id: string;
  label: string;
  category: AnimationCatalogCategory;
  source: AnimationSourceType;
  /** Exact clip name inside UAL1_Standard.glb if source === 'ual1_retargeted' */
  ualClipName?: string;
  loop: boolean;
  stripRootXZ: boolean;
  /** True only if verified present in the loaded binary (never falsely marked true!) */
  verifiedInGlb: boolean;
  /** Safe for Malakor Human Story/Combat use (false for Dance/Pistol/Sword demo clips) */
  recommendedForMalakor: boolean;
  notes: string;
}

/**
 * Master catalog referencing ONLY real clip names verified inside `public/animations/UAL1_Standard.glb`
 * plus explicitly marked pending/procedural future Story activities.
 */
const BASE_CATALOG_DEFS: readonly Omit<UniversalAnimationCatalogEntry, 'verifiedInGlb'>[] = [
  // --- MODO HISTÓRIA (UAL1_Standard.glb verified) ---
  { id: 'Idle_Loop', label: 'Repouso Natural', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Idle_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Postura relaxada natural fora de combate' },
  { id: 'Idle_Talking_Loop', label: 'Conversar em Pé', category: 'story_social', source: 'ual1_retargeted', ualClipName: 'Idle_Talking_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Diálogo natural com alunos no campus' },
  { id: 'Walk_Formal_Loop', label: 'Caminhada Elegante (Professor)', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Walk_Formal_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Caminhada formal padrão de Professor Malakor' },
  { id: 'Walk_Loop', label: 'Caminhada Normal', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Walk_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Caminhada casual pelo campus' },
  { id: 'Jog_Fwd_Loop', label: 'Corrida Leve (Jog)', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Jog_Fwd_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Trote leve de deslocamento' },
  { id: 'Sprint_Loop', label: 'Corrida Rápida (Sprint)', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Sprint_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Corrida em velocidade máxima' },
  { id: 'Sitting_Enter', label: 'Sentar (Entrada)', category: 'story_interaction', source: 'ual1_retargeted', ualClipName: 'Sitting_Enter', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Transição para cadeira ou banco' },
  { id: 'Sitting_Idle_Loop', label: 'Sentado (Repouso)', category: 'story_interaction', source: 'ual1_retargeted', ualClipName: 'Sitting_Idle_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Permanecer sentado naturalmente' },
  { id: 'Sitting_Talking_Loop', label: 'Conversar Sentado', category: 'story_social', source: 'ual1_retargeted', ualClipName: 'Sitting_Talking_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Diálogo sentado em mesa/banco' },
  { id: 'Sitting_Exit', label: 'Levantar (Saída)', category: 'story_interaction', source: 'ual1_retargeted', ualClipName: 'Sitting_Exit', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Levantar da cadeira suavemente' },
  { id: 'Interact', label: 'Interagir com Objeto', category: 'story_interaction', source: 'ual1_retargeted', ualClipName: 'Interact', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Acionar portas, painéis, terminais' },
  { id: 'PickUp_Table', label: 'Pegar Objeto na Mesa', category: 'story_interaction', source: 'ual1_retargeted', ualClipName: 'PickUp_Table', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Pegar livros, itens ou documentos' },
  { id: 'Fixing_Kneeling', label: 'Ajoelhar (Base)', category: 'transformation', source: 'ual1_retargeted', ualClipName: 'Fixing_Kneeling', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Base estrutural ajoelhada (também usada na transformação)' },
  { id: 'Jump_Start', label: 'Iniciar Salto', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Jump_Start', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Impulso inicial de salto' },
  { id: 'Jump_Loop', label: 'No Ar (Salto)', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Jump_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Sustentação aérea durante salto' },
  { id: 'Jump_Land', label: 'Aterrissar', category: 'story_locomotion', source: 'ual1_retargeted', ualClipName: 'Jump_Land', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Amortecimento ao tocar o solo' },

  // --- MODO VS MALAKOR HUMANO (UAL1_Standard.glb verified) ---
  { id: 'Punch_Jab', label: 'Soco Jab Esquerdo', category: 'combat_human', source: 'ual1_retargeted', ualClipName: 'Punch_Jab', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Jab técnico rápido — base dos Combos 1, 2 e 3' },
  { id: 'Punch_Cross', label: 'Soco Direto Direito', category: 'combat_human', source: 'ual1_retargeted', ualClipName: 'Punch_Cross', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Direto potente com rotação de tronco — Combos 1, 2 e 3' },
  { id: 'Hit_Chest', label: 'Impacto no Peito', category: 'combat_human', source: 'ual1_retargeted', ualClipName: 'Hit_Chest', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Reação a golpe corporal recebido' },
  { id: 'Hit_Head', label: 'Impacto na Cabeça', category: 'combat_human', source: 'ual1_retargeted', ualClipName: 'Hit_Head', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Reação a golpe alto recebido' },
  { id: 'Roll', label: 'Esquiva / Rolamento', category: 'combat_human', source: 'ual1_retargeted', ualClipName: 'Roll', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Esquiva tática ágil em combate' },

  // --- EXTRAS PRESENTES NA BIBLIOTECA (inspecionáveis no Laboratório) ---
  { id: 'Crouch_Idle_Loop', label: 'Agachado (Repouso)', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Crouch_Idle_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },
  { id: 'Crouch_Fwd_Loop', label: 'Andar Agachado', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Crouch_Fwd_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },
  { id: 'Push_Loop', label: 'Empurrar Objeto', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Push_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },
  { id: 'Death01', label: 'Queda / Derrota', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Death01', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },
  { id: 'Spell_Simple_Idle_Loop', label: 'Canalizar Energia (Base)', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Spell_Simple_Idle_Loop', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },
  { id: 'Spell_Simple_Shoot', label: 'Disparo de Energia', category: 'extra_library', source: 'ual1_retargeted', ualClipName: 'Spell_Simple_Shoot', loop: false, stripRootXZ: true, recommendedForMalakor: true, notes: 'Clipe real extra da biblioteca UAL1' },

  // --- ATIVIDADES FUTURAS DO MODO HISTÓRIA (NÃO EXISTEM EM UAL1 — PROCEDURAIS DEDICADAS) ---
  { id: 'Study', label: 'Estudar na Mesa [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural específica sobre Sitting_Idle_Loop' },
  { id: 'ReadBook', label: 'Ler Livro [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural dedicada' },
  { id: 'Sleep', label: 'Dormir [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural dedicada' },
  { id: 'Eat', label: 'Comer [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural dedicada' },
  { id: 'UsePhone', label: 'Usar Celular [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural dedicada' },
  { id: 'TeachClass', label: 'Ministrar Aula [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural sobre Idle_Talking_Loop' },
  { id: 'ClimbStairs', label: 'Subir Escadas [Procedural]', category: 'story_pending', source: 'procedural_pending', loop: true, stripRootXZ: true, recommendedForMalakor: true, notes: 'Ausente em UAL1_Standard.glb — animação procedural dedicada de degraus' },
];

export interface LoadedUniversalLibrary {
  sourceRig: THREE.Group;
  rawClips: Map<string, THREE.AnimationClip>;
  availableClipNames: string[];
  catalog: UniversalAnimationCatalogEntry[];
}

class NexusAnimationLibraryManager {
  private readonly loader = new GLTFLoader();
  private loaded: LoadedUniversalLibrary | null = null;
  private loadingPromise: Promise<LoadedUniversalLibrary> | null = null;
  private loadError: string | null = null;

  /**
   * Shared retargeted AnimationClip cache keyed by `${rigSignature}::${clipName}::${variant}`
   * Android optimization: compatible rigs share the exact same retargeted AnimationClip memory!
   */
  private readonly retargetCache = new Map<string, THREE.AnimationClip>();
  private readonly diagnosticsCache = new Map<string, RetargetDiagnostics>();

  /** Safety fallback flag — can be toggled off at runtime to revert cleanly to original GLB clips */
  private retargetingEnabled = true;

  constructor() {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(RETARGET_SAFETY_STORAGE_KEY) : null;
      if (saved === 'false') this.retargetingEnabled = false;
    } catch {
      // Ignore storage access failures in restricted environments
    }
  }

  public isRetargetingEnabled(): boolean {
    return this.retargetingEnabled;
  }

  public setRetargetingEnabled(enabled: boolean): void {
    this.retargetingEnabled = enabled;
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(RETARGET_SAFETY_STORAGE_KEY, enabled ? 'true' : 'false');
      }
    } catch {
      // ignore
    }
  }

  public isLoaded(): boolean {
    return this.loaded !== null;
  }

  public getLoadError(): string | null {
    return this.loadError;
  }

  public getLoadedLibrary(): LoadedUniversalLibrary | null {
    return this.loaded;
  }

  public getCatalog(): UniversalAnimationCatalogEntry[] {
    if (this.loaded) return this.loaded.catalog;
    return BASE_CATALOG_DEFS.map((d) => ({ ...d, verifiedInGlb: false }));
  }

  public getDiagnostics(rigSignature: string): RetargetDiagnostics | undefined {
    return this.diagnosticsCache.get(rigSignature);
  }

  /**
   * Loads `public/animations/UAL1_Standard.glb` ONCE and extracts ONLY its skeleton hierarchy
   * and AnimationClips (immediately disposing demo avatar geometry/materials/textures!).
   */
  public loadOnce(): Promise<LoadedUniversalLibrary> {
    if (this.loaded) return Promise.resolve(this.loaded);
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = new Promise<GLTF>((resolve, reject) => {
      this.loader.load(UAL1_LIBRARY_URL, resolve, undefined, reject);
    })
      .then((gltf) => {
        const sourceRig = buildLightweightSkeletonClone(gltf.scene);

        // Immediately dispose demo avatar meshes/materials/textures — NEVER render the demo character!
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (!mat) continue;
              for (const v of Object.values(mat)) {
                if (v instanceof THREE.Texture) v.dispose();
              }
              mat.dispose();
            }
          }
        });

        const rawClips = new Map<string, THREE.AnimationClip>();
        const availableClipNames: string[] = [];
        for (const clip of gltf.animations) {
          rawClips.set(clip.name, clip);
          availableClipNames.push(clip.name);
        }
        availableClipNames.sort();

        const catalog: UniversalAnimationCatalogEntry[] = BASE_CATALOG_DEFS.map((def) => ({
          ...def,
          verifiedInGlb:
            def.source === 'ual1_retargeted' && def.ualClipName
              ? rawClips.has(def.ualClipName)
              : false,
        }));

        this.loaded = {
          sourceRig,
          rawClips,
          availableClipNames,
          catalog,
        };
        this.loadError = null;
        return this.loaded;
      })
      .catch((err) => {
        this.loadingPromise = null;
        this.loadError = err instanceof Error ? err.message : String(err);
        console.warn('[NexusAnimationLibrary] Falha ao carregar UAL1_Standard.glb:', this.loadError);
        throw err;
      });

    return this.loadingPromise;
  }

  /**
   * Returns a cached, retargeted AnimationClip for the given target rig signature (e.g. 'malakor_human').
   * If already retargeted once, returns the shared AnimationClip instantly (O(1), zero memory duplication!).
   */
  public getOrCreateRetargetedClip(
    rigSignature: string,
    targetRestScene: THREE.Object3D,
    ualClipName: string,
    options: RetargetClipOptions = {},
    variantKey = 'std',
  ): THREE.AnimationClip | null {
    if (!this.retargetingEnabled || !this.loaded) return null;
    const cacheKey = `${rigSignature}::${ualClipName}::${variantKey}`;
    const existing = this.retargetCache.get(cacheKey);
    if (existing) return existing;

    const rawClip = this.loaded.rawClips.get(ualClipName);
    if (!rawClip) return null;

    const mapping =
      rigSignature === 'malakor_human'
        ? UAL1_TO_MALAKOR_HUMAN_MAP
        : buildAutoHumanoidMapping(this.loaded.sourceRig, targetRestScene);

    if (mapping.length < 8) return null;

    const { clip, diagnostics } = retargetAnimationClip(
      rawClip,
      this.loaded.sourceRig,
      targetRestScene,
      mapping,
      {
        sampleRate: 30,
        stripHorizontalRootMotion: true,
        keepVerticalRootMotion: true,
        outputName: `UAL1_${ualClipName}_${variantKey}`,
        ...options,
      },
    );

    this.retargetCache.set(cacheKey, clip);
    if (!this.diagnosticsCache.has(rigSignature)) {
      this.diagnosticsCache.set(rigSignature, diagnostics);
    }
    return clip;
  }

  /**
   * Pre-retargets the core Story Mode + VS Combat clips for Malakor Human in one clean batch
   * so there is ZERO runtime hitch during gameplay or combat combos!
   */
  public prewarmMalakorHumanClips(targetRestScene: THREE.Object3D): Map<string, THREE.AnimationClip> {
    const out = new Map<string, THREE.AnimationClip>();
    if (!this.loaded || !this.retargetingEnabled) return out;

    const coreClips = [
      // Story Mode (16 verified clips)
      'Idle_Loop',
      'Idle_Talking_Loop',
      'Walk_Formal_Loop',
      'Walk_Loop',
      'Jog_Fwd_Loop',
      'Sprint_Loop',
      'Sitting_Enter',
      'Sitting_Idle_Loop',
      'Sitting_Talking_Loop',
      'Sitting_Exit',
      'Interact',
      'PickUp_Table',
      'Fixing_Kneeling',
      'Jump_Start',
      'Jump_Loop',
      'Jump_Land',
      // VS Combat Human (5 additional verified clips)
      'Punch_Jab',
      'Punch_Cross',
      'Hit_Chest',
      'Hit_Head',
      'Roll',
    ];

    for (const name of coreClips) {
      const clip = this.getOrCreateRetargetedClip('malakor_human', targetRestScene, name, {
        stripHorizontalRootMotion: true,
        keepVerticalRootMotion: true,
      });
      if (clip) out.set(name, clip);
    }

    // Special lower-body-focused kneeling base clip for Transformation Stage 2
    // (keeps Spine/Chest/Neck/Head/Arms free for bespoke agony/heavy-breathing/fists animation!)
    const kneelLowerExclude = new Set([
      'Chest',
      'Neck',
      'Head',
      'Clavicle.L',
      'UpperArm.L',
      'Forearm.L',
      'Hand.L',
      'Clavicle.R',
      'UpperArm.R',
      'Forearm.R',
      'Hand.R',
      'thumb01.L', 'thumb02.L', 'thumb03.L',
      'index01.L', 'index02.L', 'index03.L',
      'middle01.L', 'middle02.L', 'middle03.L',
      'ring01.L', 'ring02.L', 'ring03.L',
      'little01.L', 'little02.L', 'little03.L',
      'thumb01.R', 'thumb02.R', 'thumb03.R',
      'index01.R', 'index02.R', 'index03.R',
      'middle01.R', 'middle02.R', 'middle03.R',
      'ring01.R', 'ring02.R', 'ring03.R',
      'little01.R', 'little02.R', 'little03.R',
    ]);
    const kneelBase = this.getOrCreateRetargetedClip(
      'malakor_human',
      targetRestScene,
      'Fixing_Kneeling',
      {
        stripHorizontalRootMotion: true,
        keepVerticalRootMotion: true,
        excludeTargetBones: kneelLowerExclude,
      },
      'kneel_base',
    );
    if (kneelBase) out.set('Fixing_Kneeling_Base', kneelBase);

    return out;
  }

  public getCacheStats(): { loaded: boolean; rawClips: number; retargetedCached: number } {
    return {
      loaded: this.loaded !== null,
      rawClips: this.loaded?.rawClips.size ?? 0,
      retargetedCached: this.retargetCache.size,
    };
  }
}

export const nexusAnimationLibrary = new NexusAnimationLibraryManager();
