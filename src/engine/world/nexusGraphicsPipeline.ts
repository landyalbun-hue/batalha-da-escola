import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { NexusGraphicsSettings } from './nexusGraphicsConfig';

/**
 * Shared uniform block updated every frame for Nexus Graphics 2.0 world shaders:
 * - Vegetation wind sway
 * - Animated water shader
 * - Stylized anime Cel Shading (world-only, never touches character materials!)
 */
export interface NexusSharedShaderUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
  uCelEnabled: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSkyColor: { value: THREE.Color };
  uWaterQuality: { value: number }; // 0=baixa, 1=media, 2=alta
}

/**
 * Creates a stylized animated water ShaderMaterial (waves + Fresnel reflection + foam caustics)
 * properly tone-mapped and color-space-converted to match ACESFilmic + SRGBColorSpace.
 */
export function createAnimatedWaterMaterial(
  shared: NexusSharedShaderUniforms,
  options?: {
    deepColor?: string;
    shallowColor?: string;
    foamColor?: string;
    opacity?: number;
    waveAmp?: number;
    waveFreq?: number;
  },
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: (options?.opacity ?? 0.92) < 0.99,
    depthWrite: true,
    toneMapped: true,
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSkyColor: shared.uSkyColor,
      uWaterQuality: shared.uWaterQuality,
      uDeepColor: { value: new THREE.Color(options?.deepColor || '#0b4475') },
      uShallowColor: { value: new THREE.Color(options?.shallowColor || '#187fb5') },
      uFoamColor: { value: new THREE.Color(options?.foamColor || '#cdeeff') },
      uOpacity: { value: options?.opacity ?? 0.94 },
      uWaveAmp: { value: options?.waveAmp ?? 0.14 },
      uWaveFreq: { value: options?.waveFreq ?? 0.36 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uWaveFreq;
      uniform float uWaterQuality;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vWaveH;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float amp = uWaveAmp * mix(0.25, 1.0, clamp(uWaterQuality * 0.5, 0.0, 1.0));
        float w1 = sin(wp.x * uWaveFreq + uTime * 1.45) * cos(wp.z * (uWaveFreq * 0.85) + uTime * 1.15);
        float w2 = sin((wp.x * 0.65 - wp.z * 0.9) * (uWaveFreq * 1.8) + uTime * 2.1) * 0.45;
        float h = (w1 + w2) * amp;
        wp.y += h;
        vWaveH = h;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform float uWaterQuality;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vWaveH;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.28;
        float n1 = noise2(p + vec2(uTime * 0.24, uTime * 0.16));
        float n2 = uWaterQuality >= 1.0
          ? noise2(p * 2.2 - vec2(uTime * 0.31, -uTime * 0.21))
          : 0.5;
        float ripple = (n1 * 0.62 + n2 * 0.38);

        // Perturbed normal for specular & Fresnel
        vec3 N = normalize(vec3(
          (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.18,
          1.0,
          (n2 - 0.5) * 0.34 - (n1 - 0.5) * 0.18
        ));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 baseCol = mix(uDeepColor, uShallowColor, smoothstep(0.28, 0.78, ripple + vWaveH * 1.4));

        // Subtle anime caustic glints (kept below bloom threshold so water never blows out white)
        float caustics = smoothstep(0.74, 0.94, ripple) * (0.14 + 0.12 * clamp(uWaterQuality * 0.5, 0.0, 1.0));
        vec3 col = mix(baseCol, uSkyColor * 0.65, clamp(fresnel * 0.45, 0.0, 0.48));
        col += uFoamColor * caustics;

        // Crisp stylized sun sparkle
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), uWaterQuality >= 2.0 ? 96.0 : 48.0);
        col += vec3(0.95, 0.92, 0.84) * smoothstep(0.35, 0.9, spec) * 0.36;

        // Subtle crest foam
        float foam = smoothstep(0.07, 0.16, vWaveH) * 0.24;
        col = mix(col, uFoamColor, clamp(foam, 0.0, 0.36));

        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.__nexusWaterMat = true;
  return mat;
}

/**
 * Enhances a world MeshStandardMaterial with gentle Yu-Gi-Oh! GX Tag Force style Cel Shading
 * + optional vegetation wind sway, while strictly preserving original texture colors and NEVER
 * clipping highlights to white or touching character rigs.
 */
export function enhanceWorldMaterial(
  mat: THREE.MeshStandardMaterial,
  shared: NexusSharedShaderUniforms,
  options?: { isFoliage?: boolean; windWeight?: number },
): void {
  if (mat.userData.__nexusEnhanced) return;
  const isFoliage = Boolean(options?.isFoliage);
  const windWeight = options?.windWeight ?? (isFoliage ? 0.12 : 0.0);
  mat.userData.__nexusEnhanced = true;
  mat.userData.__nexusIsFoliage = isFoliage;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uNexusTime = shared.uTime;
    shader.uniforms.uNexusWindStrength = shared.uWindStrength;
    shader.uniforms.uNexusCelEnabled = shared.uCelEnabled;
    shader.uniforms.uNexusWindWeight = { value: windWeight };

    if (isFoliage && windWeight > 0.001) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uNexusTime;
           uniform float uNexusWindStrength;
           uniform float uNexusWindWeight;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 _wpos = modelMatrix * vec4(transformed, 1.0);
           float _swayMask = clamp((position.y + 0.4) * 0.55, 0.0, 1.5);
           float _phase = _wpos.x * 0.42 + _wpos.z * 0.37 + uNexusTime * 1.85;
           transformed.x += sin(_phase) * uNexusWindWeight * uNexusWindStrength * _swayMask;
           transformed.z += cos(_phase * 0.83) * uNexusWindWeight * uNexusWindStrength * 0.65 * _swayMask;`,
        );
    }

    // Gentle stepped anime cel-shading in linear space before tone mapping:
    // Never boosts bright areas above 1.02x, preventing whiteout clipping on stone/walls/floors.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uNexusCelEnabled;`,
      )
      .replace(
        '#include <tonemapping_fragment>',
        `if (uNexusCelEnabled > 0.5) {
           float _lum = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
           float _band = floor(_lum * 6.0 + 0.18) / 6.0;
           float _smoothBand = mix(_lum, _band, 0.22);
           float _scale = _lum > 0.004 ? (_smoothBand / _lum) : 1.0;
           gl_FragColor.rgb *= clamp(_scale, 0.84, 1.02);
         }
         #include <tonemapping_fragment>`,
      );
  };

  mat.customProgramCacheKey = () => (isFoliage ? 'nexus_world_cel_foliage_v3' : 'nexus_world_cel_v3');
  mat.needsUpdate = true;
}

/**
 * Ensures uv2 exists on geometries so pre-baked aoMap and lightMap work reliably across all world assets.
 */
export function ensureUv2ForBakedMaps(geo: THREE.BufferGeometry): void {
  if (!geo.attributes.uv2 && geo.attributes.uv) {
    geo.setAttribute('uv2', geo.attributes.uv);
  }
}

/**
 * Nexus Graphics 2.0 Pipeline Controller (Calibrated Natural Anime Pipeline).
 * - Single ACESFilmicToneMapping + SRGBColorSpace (zero duplicate tone mapping or white screen filters)
 * - Subtle PMREM environment intensity (0.0 / 0.08 / 0.14) to avoid RoomEnvironment whiteout
 * - HalfFloat HDR EffectComposer: RenderPass -> optional gentle SSAOPass -> optional selective UnrealBloomPass
 *   (strength default 0.12, threshold 0.9, radius 0.2) -> OutputPass -> optional sRGB FXAAShader
 */
export class NexusGraphicsPipeline {
  public readonly sharedUniforms: NexusSharedShaderUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uCelEnabled: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
    uSkyColor: { value: new THREE.Color('#6db4e8') },
    uWaterQuality: { value: 1.0 },
  };

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private settings: NexusGraphicsSettings;

  private pmrem: THREE.PMREMGenerator | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private renderPass: RenderPass | null = null;
  private ssaoPass: SSAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private outputPass: OutputPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private useComposer = false;

  private viewportW = 1280;
  private viewportH = 720;
  private envTimeScale = 1.0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    initialSettings: NexusGraphicsSettings,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.settings = { ...initialSettings };

    if (!this.isSoftwareGl) {
      try {
        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        this.envRenderTarget = this.pmrem.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
        this.scene.environment = this.envRenderTarget.texture;
      } catch {
        this.scene.environment = null;
      }
    }

    this.applySettings(this.settings);
  }

  public getSettings(): NexusGraphicsSettings {
    return this.settings;
  }

  public setEnvironmentTimeScale(scale: number): void {
    this.envTimeScale = THREE.MathUtils.clamp(scale, 0.0, 1.0);
    this.updateEnvironmentIntensity();
  }

  private updateEnvironmentIntensity(): void {
    if (!this.isSoftwareGl && this.envRenderTarget && this.settings.reflections !== 'desligado') {
      const base = this.settings.reflections === 'alto' ? 0.14 : 0.08;
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = base * this.envTimeScale;
    } else {
      this.scene.environment = null;
      this.scene.environmentIntensity = 0.0;
    }
  }

  public setSize(width: number, height: number): void {
    this.viewportW = Math.max(1, Math.floor(width));
    this.viewportH = Math.max(1, Math.floor(height));
    const pr = this.computeEffectivePixelRatio();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(this.viewportW, this.viewportH, false);

    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(this.viewportW, this.viewportH);
    }
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(
        1 / (this.viewportW * pr),
        1 / (this.viewportH * pr),
      );
    }
    if (this.ssaoPass) {
      this.ssaoPass.setSize(this.viewportW, this.viewportH);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(this.viewportW, this.viewportH);
    }
  }

  public computeEffectivePixelRatio(): number {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cap = this.isSoftwareGl
      ? 0.85
      : this.settings.preset === 'ultra'
      ? 2.0
      : this.settings.preset === 'alto'
      ? 1.65
      : this.settings.preset === 'medio'
      ? 1.3
      : 1.0;
    return Math.max(0.5, Math.min(dpr, cap) * this.settings.renderScale);
  }

  public applySettings(next: NexusGraphicsSettings, sunLight?: THREE.DirectionalLight): void {
    this.settings = { ...next };

    // 1. Resolution, color space & single ACESFilmic tone mapping
    const pr = this.computeEffectivePixelRatio();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(this.viewportW, this.viewportH, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = THREE.MathUtils.clamp(
      next.exposure * next.brightness,
      0.35,
      1.6,
    );

    // 2. Shadows
    const shadowsEnabled = !this.isSoftwareGl && next.shadowQuality !== 'desligada';
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (sunLight) {
      sunLight.castShadow = shadowsEnabled;
      const mapSize =
        next.shadowQuality === 'alta'
          ? 2048
          : next.shadowQuality === 'media'
          ? 1024
          : 512;
      if (shadowsEnabled && sunLight.shadow.mapSize.width !== mapSize) {
        sunLight.shadow.mapSize.set(mapSize, mapSize);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }
    }

    // 3. Controlled PMREM reflections (subtle specular response scaled by time of day)
    this.updateEnvironmentIntensity();

    // 4. Camera view distance (always keep sky dome & panoramic horizon inside far plane)
    this.camera.far = Math.max(280, next.viewDistance * 1.6);
    this.camera.updateProjectionMatrix();

    // 5. Shared shader uniforms (Cel Shading + Water Quality)
    this.sharedUniforms.uCelEnabled.value = next.celShading ? 1.0 : 0.0;
    this.sharedUniforms.uWaterQuality.value =
      next.waterQuality === 'alta' ? 2.0 : next.waterQuality === 'media' ? 1.0 : 0.0;

    // 6. Texture anisotropy across existing world scene
    const aniso =
      this.isSoftwareGl || next.textureQuality === 'baixa'
        ? 1
        : next.textureQuality === 'media'
        ? Math.min(4, this.renderer.capabilities.getMaxAnisotropy())
        : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.applySceneMaterialSettings(aniso);

    // 7. Post-processing EffectComposer (only on real GPU when Bloom or Dynamic AO is active)
    this.rebuildPostProcessing();
  }

  private applySceneMaterialSettings(anisotropy: number): void {
    const aoIntensity =
      this.settings.ambientOcclusion === 'desligado'
        ? 0.0
        : this.settings.ambientOcclusion === 'pre_calculado'
        ? 0.72
        : 0.85;

    this.scene.traverse((obj) => {
      if (!obj.userData.__nexusWorldMesh) return;
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.aoMap) m.aoMapIntensity = aoIntensity;
          if (m.map) {
            m.map.anisotropy = anisotropy;
            m.map.needsUpdate = true;
          }
          if (m.bumpMap) m.bumpMap.anisotropy = anisotropy;
          if (m.normalMap) m.normalMap.anisotropy = anisotropy;
        }
      }
    });
  }

  private rebuildPostProcessing(): void {
    const wantDynamicAo = !this.isSoftwareGl && this.settings.ambientOcclusion === 'dinamico';
    const wantBloom = !this.isSoftwareGl && this.settings.bloom && this.settings.bloomIntensity > 0.005;
    const wantFxaa = !this.isSoftwareGl && this.settings.antialias;
    const shouldCompose = wantDynamicAo || wantBloom;

    if (!shouldCompose) {
      this.useComposer = false;
      this.disposeComposer();
      return;
    }

    if (!this.composer) {
      const pr = this.computeEffectivePixelRatio();
      const rtW = Math.max(1, Math.floor(this.viewportW * pr));
      const rtH = Math.max(1, Math.floor(this.viewportH * pr));
      this.composerTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });

      this.composer = new EffectComposer(this.renderer, this.composerTarget);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(this.viewportW, this.viewportH);

      // Pass 1: Linear HDR Scene Render
      this.renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(this.renderPass);

      // Pass 2: Soft Dynamic Ambient Occlusion (subtle contact shading, zero white artifacts)
      this.ssaoPass = new SSAOPass(this.scene, this.camera, this.viewportW, this.viewportH);
      this.ssaoPass.output = SSAOPass.OUTPUT.Default;
      this.ssaoPass.kernelRadius = 3.5;
      this.ssaoPass.minDistance = 0.004;
      this.ssaoPass.maxDistance = 0.055;
      this.composer.addPass(this.ssaoPass);

      // Pass 3: Selective Bloom (highlights powers, energies & emissive materials only)
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.viewportW, this.viewportH),
        this.settings.bloomIntensity,
        0.2,
        0.9,
      );
      this.composer.addPass(this.bloomPass);

      // Pass 4: Single ACESFilmic Tone Mapping + SRGBColorSpace Conversion
      this.outputPass = new OutputPass();
      this.composer.addPass(this.outputPass);

      // Pass 5: sRGB FXAA (runs strictly AFTER OutputPass so tone mapping is never duplicated)
      this.fxaaPass = new ShaderPass(FXAAShader);
      this.fxaaPass.material.uniforms.resolution.value.set(
        1 / (this.viewportW * pr),
        1 / (this.viewportH * pr),
      );
      this.composer.addPass(this.fxaaPass);
    }

    if (this.ssaoPass) this.ssaoPass.enabled = wantDynamicAo;
    if (this.bloomPass) {
      this.bloomPass.enabled = wantBloom;
      this.bloomPass.strength = THREE.MathUtils.clamp(this.settings.bloomIntensity, 0.0, 0.4);
      this.bloomPass.radius = 0.2;
      this.bloomPass.threshold = 0.9;
    }
    if (this.fxaaPass) this.fxaaPass.enabled = wantFxaa;
    this.useComposer = true;
  }

  /**
   * Tags & upgrades a loaded world zone group with:
   * - World-only Cel Shading hook
   * - Vegetation wind sway on foliage meshes
   * - Animated water shader on waterMeshes
   * - uv2 verification for pre-baked AO & lightmaps
   */
  public upgradeZoneVisuals(
    zoneGroup: THREE.Group,
    waterMeshes: THREE.Mesh[],
  ): void {
    const waterSet = new Set<THREE.Object3D>(waterMeshes);
    const upgradedMats = new WeakSet<THREE.Material>();

    zoneGroup.traverse((obj) => {
      obj.userData.__nexusWorldMesh = true;
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) return;
      obj.frustumCulled = true;
      ensureUv2ForBakedMaps(obj.geometry);

      if (waterSet.has(obj)) {
        const oldMat = obj.material as THREE.MeshStandardMaterial;
        if (!oldMat.userData?.__nexusWaterMat) {
          const animWater = createAnimatedWaterMaterial(this.sharedUniforms, {
            deepColor: '#0b4475',
            shallowColor: '#187fb5',
            foamColor: '#cdeeff',
            opacity: oldMat.transparent ? oldMat.opacity : 0.94,
            waveAmp: obj.geometry instanceof THREE.PlaneGeometry ? 0.16 : 0.05,
            waveFreq: 0.34,
          });
          obj.material = animWater;
          oldMat.dispose();
        }
        return;
      }

      const nameHint = `${obj.name} ${obj.parent?.name || ''}`.toLowerCase();
      const isFoliage =
        Boolean(obj.userData.__nexusFoliage) ||
        /leaf|leaves|foliage|canopy|crown|sakura|tree|bush|hedge|palm|frond|shrub|grass_tuft/.test(
          nameHint,
        );

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && !upgradedMats.has(m)) {
          upgradedMats.add(m);
          if (!m.transparent && m.emissiveIntensity < 0.35) {
            enhanceWorldMaterial(m, this.sharedUniforms, {
              isFoliage,
              windWeight: isFoliage ? 0.11 : 0,
            });
          }
        }
      }
    });

    const aniso =
      this.isSoftwareGl || this.settings.textureQuality === 'baixa'
        ? 1
        : this.settings.textureQuality === 'media'
        ? 4
        : 8;
    this.applySceneMaterialSettings(aniso);
  }

  public updateFrameUniforms(
    elapsedSec: number,
    windStrength: number,
    sunDirection: THREE.Vector3,
    skyColor: THREE.Color,
  ): void {
    this.sharedUniforms.uTime.value = elapsedSec;
    this.sharedUniforms.uWindStrength.value = windStrength;
    this.sharedUniforms.uSunDir.value.copy(sunDirection).normalize();
    this.sharedUniforms.uSkyColor.value.copy(skyColor);
  }

  public render(): void {
    if (this.useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private disposeComposer(): void {
    if (this.ssaoPass) {
      this.ssaoPass.dispose();
      this.ssaoPass = null;
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.outputPass) {
      this.outputPass.dispose();
      this.outputPass = null;
    }
    this.renderPass = null;
    this.fxaaPass = null;
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.composerTarget) {
      this.composerTarget.dispose();
      this.composerTarget = null;
    }
  }

  public dispose(): void {
    this.disposeComposer();
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.pmrem?.dispose();
    this.pmrem = null;
    this.scene.environment = null;
  }
}
