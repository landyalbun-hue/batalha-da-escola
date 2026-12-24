import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type WorldAssetCategory =
  | 'architecture'
  | 'furniture'
  | 'nature'
  | 'city'
  | 'vehicles'
  | 'school'
  | 'laboratory'
  | 'sports'
  | 'food'
  | 'textures'
  | 'animations';

export interface WorldAssetCollisionSpec {
  type: 'none' | 'aabb' | 'cylinder';
  /** Half-extents [hx, hy, hz] or [radius, height, radius] in meters after scaling */
  size?: [number, number, number];
  offset?: [number, number, number];
}

export interface WorldAssetInteractionPoint {
  id: string;
  label: string;
  localPosition: [number, number, number];
  localYaw: number;
  kind:
    | 'chair'
    | 'bed'
    | 'desk'
    | 'computer'
    | 'bench'
    | 'fridge'
    | 'door'
    | 'stairs'
    | 'sport_equipment'
    | 'vending_machine'
    | 'generic';
}

export interface WorldAssetLodLevel {
  distance: number;
  path: string;
}

export interface WorldAssetEntry {
  id: string;
  name: string;
  /** Relative public path (e.g. /assets/world/furniture/chair.glb) or blob: URL for runtime preview */
  path: string;
  scale: [number, number, number];
  /** Euler orientation [rx, ry, rz] in radians */
  orientation: [number, number, number];
  category: WorldAssetCategory;
  collision: WorldAssetCollisionSpec;
  interactionPoints: WorldAssetInteractionPoint[];
  lods: WorldAssetLodLevel[];
  source: string;
  license: string;
  /**
   * Honest verification state:
   * - 'verified_bundle': confirmed present in public/ for offline APK use
   * - 'runtime_preview': loaded locally in Preview via file picker / drag-drop (not yet persisted to APK)
   */
  status: 'verified_bundle' | 'runtime_preview';
  /** Inspected metadata populated automatically after GLTFLoader parses the asset */
  inspected?: {
    meshCount: number;
    boneNames: string[];
    animationNames: string[];
    boundingSize: [number, number, number];
  };
}

export interface WorldAssetDirectoryInfo {
  category: WorldAssetCategory;
  folderPath: string;
  label: string;
}

export const WORLD_ASSET_DIRECTORIES: WorldAssetDirectoryInfo[] = [
  { category: 'architecture', folderPath: 'public/assets/world/architecture/', label: 'Arquitetura' },
  { category: 'furniture', folderPath: 'public/assets/world/furniture/', label: 'Mobiliário' },
  { category: 'nature', folderPath: 'public/assets/world/nature/', label: 'Natureza' },
  { category: 'city', folderPath: 'public/assets/world/city/', label: 'Cidade' },
  { category: 'vehicles', folderPath: 'public/assets/world/vehicles/', label: 'Veículos' },
  { category: 'school', folderPath: 'public/assets/world/school/', label: 'Escola' },
  { category: 'laboratory', folderPath: 'public/assets/world/laboratory/', label: 'Laboratório' },
  { category: 'sports', folderPath: 'public/assets/world/sports/', label: 'Esportes' },
  { category: 'food', folderPath: 'public/assets/world/food/', label: 'Alimentos' },
  { category: 'textures', folderPath: 'public/assets/world/textures/', label: 'Texturas PBR / KTX2' },
  { category: 'animations', folderPath: 'public/assets/world/animations/', label: 'Animações' },
];

export interface LoadedWorldAsset {
  entry: WorldAssetEntry;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export interface RuntimePreviewSpawn {
  spawnId: string;
  entry: WorldAssetEntry;
  object: THREE.Object3D;
  zoneId: string;
  position: THREE.Vector3;
  yaw: number;
}

/**
 * Centralized 3D World Asset Library (Nexus World 2.0).
 *
 * IMPORTANT:
 * - Never registers fabricated/nonexistent .glb files.
 * - Starts with zero fake bundled environment GLBs until real offline files are placed in `public/assets/world/*`.
 * - Supports KTX2 textures when a transcoder/renderer is attached, GLTFLoader caching, LOD building,
 *   region-based reference tracking, and runtime local GLB/glTF preview importing.
 */
export class WorldAssetLibrary {
  private registry = new Map<string, WorldAssetEntry>();
  private gltfCache = new Map<string, GLTF>();
  private textureCache = new Map<string, THREE.Texture>();
  private blobUrls = new Set<string>();
  private regionAssets = new Map<string, Set<string>>();

  private gltfLoader = new GLTFLoader();
  private ktx2Loader: KTX2Loader | null = null;
  private textureLoader = new THREE.TextureLoader();

  constructor(renderer?: THREE.WebGLRenderer) {
    if (renderer) {
      this.attachRenderer(renderer);
    }
  }

  public attachRenderer(renderer: THREE.WebGLRenderer): void {
    try {
      if (!this.ktx2Loader) {
        this.ktx2Loader = new KTX2Loader();
        this.ktx2Loader.setTranscoderPath('/assets/world/textures/basis/');
      }
      this.ktx2Loader.detectSupport(renderer);
      this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    } catch {
      // KTX2 transcoder is optional until external KTX2 textures are supplied
    }
  }

  /**
   * Registers an asset metadata entry. Callers must only register verified bundled files or runtime local imports.
   */
  public registerAsset(entry: WorldAssetEntry): void {
    this.registry.set(entry.id, entry);
  }

  public unregisterAsset(id: string): void {
    this.registry.delete(id);
    const cached = this.gltfCache.get(id);
    if (cached) {
      this.disposeObject3D(cached.scene);
      this.gltfCache.delete(id);
    }
  }

  public getEntry(id: string): WorldAssetEntry | undefined {
    return this.registry.get(id);
  }

  public listEntries(category?: WorldAssetCategory): WorldAssetEntry[] {
    const all = Array.from(this.registry.values());
    return category ? all.filter((e) => e.category === category) : all;
  }

  /**
   * Loads and caches a registered GLB/glTF asset, returning a fresh safe clone (preserving skeletons if present).
   */
  public async loadAssetInstance(
    id: string,
    regionTag?: string,
  ): Promise<LoadedWorldAsset | null> {
    const entry = this.registry.get(id);
    if (!entry || !entry.path) return null;

    if (regionTag) {
      let set = this.regionAssets.get(regionTag);
      if (!set) {
        set = new Set();
        this.regionAssets.set(regionTag, set);
      }
      set.add(id);
    }

    let gltf = this.gltfCache.get(id);
    if (!gltf) {
      try {
        gltf = await this.gltfLoader.loadAsync(entry.path);
        this.gltfCache.set(id, gltf);
        entry.inspected = this.inspectGltf(gltf);
      } catch (err) {
        console.warn(`[WorldAssetLibrary] Falha ao carregar asset "${id}" (${entry.path}):`, err);
        return null;
      }
    }

    const cloned = this.cloneGltfScene(gltf.scene);
    cloned.scale.set(entry.scale[0], entry.scale[1], entry.scale[2]);
    cloned.rotation.set(entry.orientation[0], entry.orientation[1], entry.orientation[2]);
    cloned.userData.__nexusWorldMesh = true;
    cloned.userData.__worldAssetId = entry.id;
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = true;
        obj.userData.__nexusWorldMesh = true;
      }
    });

    return {
      entry,
      scene: cloned,
      animations: gltf.animations || [],
    };
  }

  /**
   * Builds a THREE.LOD wrapper when an asset defines multiple LOD levels, or returns a single-level LOD.
   */
  public async loadAssetWithLod(
    id: string,
    regionTag?: string,
  ): Promise<THREE.LOD | null> {
    const primary = await this.loadAssetInstance(id, regionTag);
    if (!primary) return null;

    const lod = new THREE.LOD();
    lod.name = `LOD_${id}`;
    lod.addLevel(primary.scene, 0);

    for (const level of primary.entry.lods) {
      if (!level.path || level.distance <= 0) continue;
      try {
        const subGltf = await this.gltfLoader.loadAsync(level.path);
        const subClone = this.cloneGltfScene(subGltf.scene);
        subClone.scale.set(
          primary.entry.scale[0],
          primary.entry.scale[1],
          primary.entry.scale[2],
        );
        subClone.rotation.set(
          primary.entry.orientation[0],
          primary.entry.orientation[1],
          primary.entry.orientation[2],
        );
        lod.addLevel(subClone, level.distance);
      } catch {
        // Ignore optional missing LOD file
      }
    }

    return lod;
  }

  /**
   * Loads and caches a texture (PNG/JPG/WebP or KTX2).
   */
  public async loadTexture(path: string, isColor = true): Promise<THREE.Texture | null> {
    const cached = this.textureCache.get(path);
    if (cached) return cached;
    try {
      let tex: THREE.Texture;
      if (path.toLowerCase().endsWith('.ktx2') && this.ktx2Loader) {
        tex = await this.ktx2Loader.loadAsync(path);
      } else {
        tex = await this.textureLoader.loadAsync(path);
      }
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      this.textureCache.set(path, tex);
      return tex;
    } catch (err) {
      console.warn(`[WorldAssetLibrary] Falha ao carregar textura "${path}":`, err);
      return null;
    }
  }

  /**
   * Local Runtime Importer for Preview testing:
   * Accepts a local `.glb` or `.gltf` File from the user, parses it with GLTFLoader,
   * inspects real meshes/bones/animations/bounds, auto-normalizes extreme scales, and registers it as `runtime_preview`.
   */
  public async importLocalModelFile(
    file: File,
    category: WorldAssetCategory = 'furniture',
    opts?: {
      scale?: number;
      license?: string;
      source?: string;
    },
  ): Promise<LoadedWorldAsset> {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext !== 'glb' && ext !== 'gltf') {
      throw new Error('Formato não suportado. Selecione um arquivo .glb ou .gltf.');
    }

    const blobUrl = URL.createObjectURL(file);
    this.blobUrls.add(blobUrl);

    const gltf = await this.gltfLoader.loadAsync(blobUrl);
    const inspected = this.inspectGltf(gltf);

    // Auto-normalize huge CAD/Sketchfab scales so preview spawns stay usable (around 1.8m max if unscaled > 20m)
    const maxDim = Math.max(inspected.boundingSize[0], inspected.boundingSize[1], inspected.boundingSize[2], 0.01);
    const autoScale =
      typeof opts?.scale === 'number'
        ? opts.scale
        : maxDim > 18
        ? Number((2.2 / maxDim).toFixed(3))
        : maxDim < 0.08
        ? Number((1.2 / maxDim).toFixed(3))
        : 1;

    const cleanName = file.name.replace(/\.(glb|gltf)$/i, '');
    const id = `local_${category}_${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}_${Date.now().toString(36)}`;

    const halfX = Math.max(0.25, (inspected.boundingSize[0] * autoScale) * 0.5);
    const halfY = Math.max(0.25, (inspected.boundingSize[1] * autoScale) * 0.5);
    const halfZ = Math.max(0.25, (inspected.boundingSize[2] * autoScale) * 0.5);

    const entry: WorldAssetEntry = {
      id,
      name: cleanName,
      path: blobUrl,
      scale: [autoScale, autoScale, autoScale],
      orientation: [0, 0, 0],
      category,
      collision: {
        type: 'aabb',
        size: [halfX, halfY, halfZ],
      },
      interactionPoints: [],
      lods: [],
      source: opts?.source || `Importação Local (${file.name})`,
      license: opts?.license || 'Teste local no Preview (adicione licença em public/assets/world/licenses/ antes do APK)',
      status: 'runtime_preview',
      inspected,
    };

    this.registry.set(id, entry);
    this.gltfCache.set(id, gltf);

    const cloned = this.cloneGltfScene(gltf.scene);
    cloned.scale.set(autoScale, autoScale, autoScale);

    // Lift bottom of bounding box cleanly to y = 0 so spawned objects rest on the floor
    const box = new THREE.Box3().setFromObject(cloned);
    if (isFinite(box.min.y)) {
      cloned.position.y -= box.min.y;
    }

    cloned.userData.__nexusWorldMesh = true;
    cloned.userData.__worldAssetId = id;
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = true;
        obj.userData.__nexusWorldMesh = true;
      }
    });

    return {
      entry,
      scene: cloned,
      animations: gltf.animations || [],
    };
  }

  /**
   * Unloads cached GLTF assets that belong exclusively to a region no longer active.
   */
  public unloadRegion(regionTag: string): void {
    const ids = this.regionAssets.get(regionTag);
    if (!ids) return;
    this.regionAssets.delete(regionTag);

    for (const id of ids) {
      let stillReferenced = false;
      for (const otherSet of this.regionAssets.values()) {
        if (otherSet.has(id)) {
          stillReferenced = true;
          break;
        }
      }
      if (!stillReferenced) {
        const entry = this.registry.get(id);
        if (entry?.status === 'runtime_preview') continue; // keep user-imported preview assets cached
        const cached = this.gltfCache.get(id);
        if (cached) {
          this.disposeObject3D(cached.scene);
          this.gltfCache.delete(id);
        }
      }
    }
  }

  public getCacheStats(): { registered: number; cachedModels: number; cachedTextures: number } {
    return {
      registered: this.registry.size,
      cachedModels: this.gltfCache.size,
      cachedTextures: this.textureCache.size,
    };
  }

  private cloneGltfScene(scene: THREE.Group): THREE.Group {
    let hasSkinned = false;
    scene.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
    });
    return (hasSkinned ? SkeletonUtils.clone(scene) : scene.clone(true)) as THREE.Group;
  }

  private inspectGltf(gltf: GLTF): NonNullable<WorldAssetEntry['inspected']> {
    let meshCount = 0;
    const boneNames: string[] = [];
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshCount += 1;
      if ((obj as THREE.Bone).isBone && obj.name) boneNames.push(obj.name);
    });
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3();
    if (!box.isEmpty()) box.getSize(size);
    return {
      meshCount,
      boneNames: boneNames.slice(0, 64),
      animationNames: (gltf.animations || []).map((a) => a.name).filter(Boolean),
      boundingSize: [
        Number(size.x.toFixed(2)),
        Number(size.y.toFixed(2)),
        Number(size.z.toFixed(2)),
      ],
    };
  }

  public disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          const std = mat as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.aoMap?.dispose();
          std.emissiveMap?.dispose();
          mat.dispose();
        }
      }
    });
  }

  public dispose(): void {
    for (const gltf of this.gltfCache.values()) {
      this.disposeObject3D(gltf.scene);
    }
    this.gltfCache.clear();
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
    for (const url of this.blobUrls) {
      URL.revokeObjectURL(url);
    }
    this.blobUrls.clear();
    this.regionAssets.clear();
    this.ktx2Loader?.dispose();
    this.ktx2Loader = null;
  }
}
