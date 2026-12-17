import * as THREE from 'three';
import { createPlanetaryEarthTexture, createStorm3GradientMap } from '../pedroLTextures';
import type { GraphicsQualityPreset } from '../../types/game';
import type { PowerAdaptCategory } from './CinematicTransformationController';
import { UltimateDefinition, UltimatePhaseCue } from './ultimateRegistry';

export interface UltimateVisualBuildOptions {
  attackerLevel?: number;
  enemyPowerCategory?: PowerAdaptCategory;
  quality?: GraphicsQualityPreset;
}

export interface UltimateVisualStage {
  group: THREE.Group;
  update: (
    elapsed: number,
    phase: UltimatePhaseCue,
    phaseProgress: number,
    attackerPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    rawDt: number,
  ) => void;
  dispose: () => void;
}

type StageUpdater = (
  elapsed: number,
  fxStage: number,
  phaseProgress: number,
  attackerPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  rawDt: number,
) => void;

const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _color = new THREE.Color();
const _colorB = new THREE.Color();

function createCelMaterial(
  colorHex: string | number,
  gradientMap: THREE.DataTexture,
  opts?: {
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    blending?: THREE.Blending;
    depthWrite?: boolean;
  },
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap,
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
    blending: opts?.blending ?? THREE.NormalBlending,
    depthWrite: opts?.depthWrite ?? !(opts?.transparent ?? false),
  });
}

function addOutline(
  mesh: THREE.Mesh,
  thickness = 1.055,
  color = 0x0b0d14,
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
  return outline;
}

function createGlowMaterial(
  colorHex: string | number,
  opacity = 0.85,
  additive = true,
  side: THREE.Side = THREE.DoubleSide,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    side,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
  });
}

function createCraterAndFissureGroup(
  primaryHex: string,
  accentHex: string,
  gradientMap: THREE.DataTexture,
): {
  root: THREE.Group;
  ring: THREE.Mesh;
  ring2: THREE.Mesh;
  flashSphere: THREE.Mesh;
  debris: THREE.InstancedMesh;
  debrisSeeds: Array<{ angle: number; speed: number; up: number; rot: number; scale: number }>;
} {
  const root = new THREE.Group();

  // Scorch/crater disc with jagged radial cracks
  const craterGeo = new THREE.CylinderGeometry(3.8, 4.3, 0.08, 24);
  const craterMat = createCelMaterial(0x141720, gradientMap, {
    transparent: true,
    opacity: 0.92,
  });
  const crater = new THREE.Mesh(craterGeo, craterMat);
  crater.position.y = 0.04;
  root.add(crater);

  // Inner glowing fissures
  const crackGeo = new THREE.BoxGeometry(0.16, 0.06, 4.6);
  const crackMat = createGlowMaterial(accentHex, 0.9, true, THREE.FrontSide);
  for (let i = 0; i < 8; i++) {
    const crack = new THREE.Mesh(crackGeo, crackMat);
    crack.position.y = 0.08;
    crack.rotation.y = (i / 8) * Math.PI + (i % 2) * 0.14;
    root.add(crack);
  }

  // Primary shockwave torus
  const ringGeo = new THREE.TorusGeometry(1.4, 0.14, 10, 42);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = createGlowMaterial(primaryHex, 0.95, true);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.4;
  root.add(ring);

  // Secondary vertical dome shockwave
  const ring2Geo = new THREE.TorusGeometry(1.1, 0.1, 10, 36);
  const ring2Mat = createGlowMaterial(accentHex, 0.85, true);
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.position.y = 1.4;
  root.add(ring2);

  // Impact detonation core sphere
  const flashGeo = new THREE.SphereGeometry(1.0, 22, 18);
  const flashMat = createGlowMaterial(accentHex, 0.92, true, THREE.FrontSide);
  const flashSphere = new THREE.Mesh(flashGeo, flashMat);
  flashSphere.position.y = 1.2;
  root.add(flashSphere);

  // Flying rubble InstancedMesh (44 chunks)
  const debrisCount = 44;
  const debrisGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const debrisMat = createCelMaterial(0x3a3f4c, gradientMap);
  const debris = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
  const debrisSeeds: Array<{ angle: number; speed: number; up: number; rot: number; scale: number }> = [];
  for (let i = 0; i < debrisCount; i++) {
    debrisSeeds.push({
      angle: (i / debrisCount) * Math.PI * 2 + (i % 5) * 0.23,
      speed: 2.8 + (i % 7) * 1.15,
      up: 3.5 + (i % 6) * 1.2,
      rot: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4)),
      scale: 0.45 + (i % 5) * 0.28,
    });
  }
  root.add(debris);
  root.visible = false;

  return { root, ring, ring2, flashSphere, debris, debrisSeeds };
}

function createSpeedLinesGroup(accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const count = 28;
  const geo = new THREE.BoxGeometry(0.035, 0.035, 9.5);
  const mat = createGlowMaterial(accentHex, 0.52, true, THREE.FrontSide);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 3.2 + (i % 3) * 0.85;
    const streak = new THREE.Mesh(geo, mat);
    streak.position.set(Math.cos(a) * r, Math.sin(a) * r, -4.5 + (i % 4) * 1.4);
    group.add(streak);
  }
  group.visible = false;
  return group;
}

function createCelHumanoidSilhouette(
  colorHex: string | number,
  opacity: number,
  gradientMap: THREE.DataTexture,
  additive = false,
): THREE.Group {
  const g = new THREE.Group();
  const mat = additive
    ? createGlowMaterial(colorHex, opacity, true, THREE.FrontSide)
    : createCelMaterial(colorHex, gradientMap, {
        emissive: colorHex,
        emissiveIntensity: 0.4,
        transparent: opacity < 0.99,
        opacity,
      });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat);
  head.position.y = 1.56;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.62, 10), mat);
  torso.position.y = 1.08;
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.46, 4, 8), mat);
  lArm.position.set(-0.28, 1.06, 0.12);
  lArm.rotation.x = -0.6;
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.46, 4, 8), mat);
  rArm.position.set(0.28, 1.06, 0.12);
  rArm.rotation.x = -0.6;
  const lLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.58, 4, 8), mat);
  lLeg.position.set(-0.13, 0.42, 0.08);
  const rLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.58, 4, 8), mat);
  rLeg.position.set(0.13, 0.42, -0.08);

  g.add(head, torso, lArm, rArm, lLeg, rLeg);
  return g;
}

function createGiantHandMesh(
  colorHex: string | number,
  emissiveHex: string | number,
  gradientMap: THREE.DataTexture,
  isLeft: boolean,
): THREE.Group {
  const hand = new THREE.Group();
  const mat = createCelMaterial(colorHex, gradientMap, {
    emissive: emissiveHex,
    emissiveIntensity: 0.45,
  });

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.5, 10), mat);
  wrist.position.y = -0.75;
  addOutline(wrist, 1.05);
  hand.add(wrist);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.42), mat);
  palm.position.y = 0.25;
  addOutline(palm, 1.05);
  hand.add(palm);

  const fingerGeo = new THREE.ConeGeometry(0.14, 0.95, 8);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(fingerGeo, mat);
    f.position.set(-0.42 + i * 0.28, 1.08, 0.08);
    f.rotation.x = 0.35;
    addOutline(f, 1.06);
    hand.add(f);
  }
  const thumb = new THREE.Mesh(fingerGeo, mat);
  thumb.position.set(isLeft ? 0.66 : -0.66, 0.45, 0.16);
  thumb.rotation.z = isLeft ? -0.75 : 0.75;
  thumb.rotation.x = 0.35;
  addOutline(thumb, 1.06);
  hand.add(thumb);

  return hand;
}

function createArenaHeavyProp(arenaId: string, gradientMap: THREE.DataTexture): THREE.Group {
  const prop = new THREE.Group();
  const id = (arenaId || '').toLowerCase();

  if (id.includes('cidade') || id.includes('rua') || id.includes('clandestin') || id.includes('destruid')) {
    // Stylized anime sedan car
    const bodyMat = createCelMaterial(0xd9383a, gradientMap);
    const cabinMat = createCelMaterial(0x1f2a3e, gradientMap);
    const wheelMat = createCelMaterial(0x171920, gradientMap);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 1.25), bodyMat);
    addOutline(body, 1.04);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.52, 1.12), cabinMat);
    cabin.position.set(-0.1, 0.56, 0);
    addOutline(cabin, 1.04);
    prop.add(body, cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12);
    wheelGeo.rotateX(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.82, 0.62],
      [0.82, 0.62],
      [-0.82, -0.62],
      [0.82, -0.62],
    ]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, -0.32, wz);
      prop.add(w);
    }
  } else if (id.includes('vulc') || id.includes('crater') || id.includes('deserto') || id.includes('montanh')) {
    // Colossal volcanic boulder with glowing magma veins
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.35, 1),
      createCelMaterial(0x3a2c2b, gradientMap, { emissive: 0xff5a1f, emissiveIntensity: 0.22 }),
    );
    addOutline(rock, 1.04);
    prop.add(rock);
  } else if (id.includes('florest') || id.includes('parque') || id.includes('jardim')) {
    // Massive uprooted ancient tree trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.68, 3.6, 12),
      createCelMaterial(0x5d3d28, gradientMap),
    );
    trunk.rotation.z = Math.PI / 2;
    addOutline(trunk, 1.04);
    prop.add(trunk);
  } else if (id.includes('industr') || id.includes('porto') || id.includes('hangar')) {
    // Heavy steel I-beam / shipping container block
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.9, 1.2),
      createCelMaterial(0xc2410c, gradientMap),
    );
    addOutline(beam, 1.04);
    prop.add(beam);
  } else if (id.includes('torneio') || id.includes('ruin') || id.includes('templo') || id.includes('coliseu')) {
    // Carved stone arena pillar
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.62, 3.4, 14),
      createCelMaterial(0xcbd5e1, gradientMap),
    );
    col.rotation.z = Math.PI / 2;
    addOutline(col, 1.04);
    prop.add(col);
  } else {
    // Massive reinforced concrete slab torn from the academy rooftop/ground
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.65, 2.1),
      createCelMaterial(0x7c8594, gradientMap),
    );
    addOutline(slab, 1.04);
    const rebarMat = createCelMaterial(0x334155, gradientMap);
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(1.55, 0, i * 0.36);
      prop.add(bar);
    }
    prop.add(slab);
  }

  return prop;
}

export function buildUltimateVisualStage(
  def: UltimateDefinition,
  arenaId: string,
  attackerOrigin: THREE.Vector3,
  targetOrigin: THREE.Vector3,
  forwardDir: THREE.Vector3,
  rightDir: THREE.Vector3,
  opts?: UltimateVisualBuildOptions,
): UltimateVisualStage {
  const group = new THREE.Group();
  group.name = `ultimate_stage_${def.visualKey}`;
  const gradientMap = createStorm3GradientMap();

  const quality: GraphicsQualityPreset = opts?.quality ?? 'high';
  const qualityScale = quality === 'low' ? 0.45 : quality === 'medium' ? 0.72 : 1.0;
  const attackerLevel = opts?.attackerLevel ?? 50;
  const enemyPowerCategory: PowerAdaptCategory = opts?.enemyPowerCategory ?? 'physical';
  const qCount = (base: number, min = 6) => Math.max(min, Math.round(base * qualityScale));

  const midPoint = new THREE.Vector3().addVectors(attackerOrigin, targetOrigin).multiplyScalar(0.5);

  // Dynamic dramatic lighting (scaled for mobile quality tiers)
  const keyLight = new THREE.PointLight(def.primaryColor, quality === 'low' ? 2.4 : 3.5, 26, 1.4);
  keyLight.position.copy(attackerOrigin).add(new THREE.Vector3(0, 3.2, 0));
  group.add(keyLight);

  const impactLight = new THREE.PointLight(def.accentColor, 0, quality === 'low' ? 18 : 32, 1.2);
  impactLight.position.copy(targetOrigin).add(new THREE.Vector3(0, 2.4, 0));
  if (quality !== 'low') {
    group.add(impactLight);
  }

  // Common Storm 3 elements: attacker aura ring + impact crater/shockwave + camera speed-lines
  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.08, 10, 36),
    createGlowMaterial(def.primaryColor, 0.88, true),
  );
  auraRing.rotation.x = Math.PI / 2;
  group.add(auraRing);

  const auraPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.35, 6.2, 20, 1, true),
    createGlowMaterial(def.primaryColor, 0.24, true, THREE.DoubleSide),
  );
  auraPillar.visible = false;
  group.add(auraPillar);

  const crater = createCraterAndFissureGroup(def.primaryColor, def.accentColor, gradientMap);
  crater.root.position.copy(targetOrigin);
  group.add(crater.root);

  const speedLines = createSpeedLinesGroup(def.accentColor);
  group.add(speedLines);

  // Build bespoke 3D signature visuals per character visualKey
  const customUpdaters: StageUpdater[] = [];
  const customGroup = new THREE.Group();
  group.add(customGroup);

  const addUpdater = (fn: StageUpdater) => customUpdaters.push(fn);

  switch (def.visualKey) {
    // ---------------------------------------------------------------------
    // 01. PEDRO L — SOBERANIA MAGNÉTICA PLANETÁRIA (28s)
    // ---------------------------------------------------------------------
    case 'pedro_planetary': {
      // 1. Magnetic ground rings & levitating arena metal debris
      const magRings: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(1.8 + i * 1.1, 0.06, 8, 42),
          createGlowMaterial(i % 2 === 0 ? '#00e5ff' : '#38bdf8', 0.78, true),
        );
        r.rotation.x = Math.PI / 2;
        customGroup.add(r);
        magRings.push(r);
      }

      // 2. Temporary translucent magnetic dome ONLY during 8-12s counter-block phase
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 24, 18),
        createGlowMaterial('#00e5ff', 0.28, true, THREE.DoubleSide),
      );
      const domeWire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.58, 1),
        new THREE.MeshBasicMaterial({
          color: '#7dd3fc',
          wireframe: true,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      dome.add(domeWire);
      dome.visible = false;
      customGroup.add(dome);

      // 3. 120 InstancedMesh iron spheres (silver -> orange -> white-hot incandescent!)
      const sphereCount = 120;
      const sphereGeo = new THREE.SphereGeometry(0.16, 10, 8);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.85,
        roughness: 0.22,
        emissive: 0x000000,
      });
      const ironSpheres = new THREE.InstancedMesh(sphereGeo, sphereMat, sphereCount);
      const sphereSeeds = Array.from({ length: sphereCount }, (_, i) => ({
        angle: (i / sphereCount) * Math.PI * 2 * 5,
        radius: 1.6 + (i % 9) * 0.48,
        height: 1.1 + (i % 11) * 0.42,
        speed: 1.1 + (i % 6) * 0.35,
        scale: 0.65 + (i % 5) * 0.22,
      }));
      ironSpheres.visible = false;
      customGroup.add(ironSpheres);

      // 4. Orbital Planet Earth + 3D cyan dipole magnetic field lines (17-21s space shot!)
      const planetGroup = new THREE.Group();
      const earthTex = createPlanetaryEarthTexture();
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 32, 24),
        new THREE.MeshToonMaterial({ map: earthTex, gradientMap }),
      );
      planetGroup.add(earth);

      // Atmosphere glow shell
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(4.42, 24, 18),
        createGlowMaterial('#00e5ff', 0.28, true, THREE.BackSide),
      );
      planetGroup.add(atmo);

      // 8 3D dipole magnetic field torus arcs emerging from North & South poles
      const fieldMat = createGlowMaterial('#38bdf8', 0.78, true);
      for (let i = 0; i < 8; i++) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.06, 8, 48), fieldMat);
        arc.rotation.y = (i / 8) * Math.PI;
        arc.position.x = Math.cos((i / 8) * Math.PI) * 1.4;
        planetGroup.add(arc);
      }
      // Subtle starfield around Earth
      const starGeo = new THREE.SphereGeometry(0.08, 6, 4);
      const starMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      const stars = new THREE.InstancedMesh(starGeo, starMat, 80);
      for (let i = 0; i < 80; i++) {
        const theta = (i * 2.3999) % (Math.PI * 2);
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 80);
        const dist = 16 + (i % 5) * 2.5;
        _dummy.position.set(
          dist * Math.sin(phi) * Math.cos(theta),
          dist * Math.cos(phi),
          dist * Math.sin(phi) * Math.sin(theta),
        );
        _dummy.scale.setScalar(0.6 + (i % 4) * 0.45);
        _dummy.updateMatrix();
        stars.setMatrixAt(i, _dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      planetGroup.add(stars);
      planetGroup.position.set(midPoint.x, 42, midPoint.z);
      planetGroup.visible = false;
      customGroup.add(planetGroup);

      // 5. Giant Incandescent Liquid-Iron Lance (white-hot tip + cyan rings)
      const lanceGroup = new THREE.Group();
      const lanceMat = createCelMaterial('#ff7b00', gradientMap, {
        emissive: '#fff4d6',
        emissiveIntensity: 1.35,
      });
      const lanceCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 5.2, 16), lanceMat);
      lanceCone.rotation.x = Math.PI / 2;
      addOutline(lanceCone, 1.04, 0x0c192c);
      lanceGroup.add(lanceCone);
      const lanceCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 5.5, 16),
        createGlowMaterial('#00e5ff', 0.42, true),
      );
      lanceCore.rotation.x = Math.PI / 2;
      lanceGroup.add(lanceCore);
      for (let i = 0; i < 3; i++) {
        const lr = new THREE.Mesh(
          new THREE.TorusGeometry(0.85 + i * 0.25, 0.05, 8, 28),
          createGlowMaterial('#00e5ff', 0.85, true),
        );
        lr.position.z = -1.4 + i * 1.2;
        lanceGroup.add(lr);
      }
      lanceGroup.visible = false;
      customGroup.add(lanceGroup);

      addUpdater((t, fxStage, phaseProgress, aPos, tPos) => {
        // Magnetic rings orbit around Pedro
        magRings.forEach((r, i) => {
          r.visible = fxStage >= 1 && t < 17 || t >= 21;
          r.position.set(aPos.x, aPos.y + 0.3 + i * 0.65, aPos.z);
          r.rotation.z = t * (1.8 + i * 0.7) * (i % 2 === 0 ? 1 : -1);
          r.rotation.x = Math.PI / 2 + Math.sin(t * 2 + i) * 0.25;
        });

        // Temporary magnetic dome ONLY during 8-12s counter-block
        dome.visible = t >= 7.8 && t <= 12.2;
        if (dome.visible) {
          dome.position.set(aPos.x, aPos.y + 1.05, aPos.z);
          dome.rotation.y = t * 2.2;
          const pulse = 1 + Math.sin(t * 14) * 0.05;
          dome.scale.setScalar(pulse);
        }

        // 120 iron spheres appear from 12s to 24.5s, heating from silver -> orange -> white-hot
        const showSpheres = t >= 12.0 && t <= 24.8;
        ironSpheres.visible = showSpheres;
        if (showSpheres) {
          const heat = THREE.MathUtils.clamp((t - 13.5) / 3.5, 0, 1);
          const converge = t >= 21.0 ? THREE.MathUtils.clamp((t - 21.0) / 3.2, 0, 1) : 0;
          _color.setHex(0x94a3b8);
          _colorB.setHex(heat > 0.65 ? 0xfff4d6 : 0xff6b00);
          sphereMat.emissive.copy(_colorB);
          sphereMat.emissiveIntensity = heat * 1.65;

          for (let i = 0; i < sphereCount; i++) {
            const s = sphereSeeds[i];
            const ang = s.angle + t * s.speed * (1 + heat * 1.4);
            const r = s.radius * (1 - converge * 0.88);
            const cx = THREE.MathUtils.lerp(aPos.x, tPos.x, converge);
            const cy = THREE.MathUtils.lerp(aPos.y + s.height, tPos.y + 1.2, converge);
            const cz = THREE.MathUtils.lerp(aPos.z, tPos.z, converge);
            _dummy.position.set(cx + Math.cos(ang) * r, cy + Math.sin(t * 3 + i) * 0.25, cz + Math.sin(ang) * r);
            _dummy.scale.setScalar(s.scale * (1 + heat * 0.25));
            _dummy.rotation.set(t * 2 + i, t * 1.5, 0);
            _dummy.updateMatrix();
            ironSpheres.setMatrixAt(i, _dummy.matrix);
          }
          ironSpheres.instanceMatrix.needsUpdate = true;
        }

        // Planet Earth space shot (17s - 21s)
        planetGroup.visible = t >= 16.8 && t <= 21.2;
        if (planetGroup.visible) {
          earth.rotation.y = t * 0.35;
          planetGroup.rotation.z = Math.sin(t * 0.7) * 0.08;
        }

        // Giant Incandescent Lance (21s - 25.5s)
        lanceGroup.visible = t >= 21.0 && t <= 25.5;
        if (lanceGroup.visible) {
          const launchP = THREE.MathUtils.clamp((t - 22.8) / 1.4, 0, 1);
          _vA.set(aPos.x, aPos.y + 4.8, aPos.z);
          _vB.set(tPos.x, tPos.y + 1.0, tPos.z);
          lanceGroup.position.lerpVectors(_vA, _vB, launchP * launchP);
          lanceGroup.lookAt(_vB);
          const s = 0.75 + Math.sin(phaseProgress * Math.PI) * 0.45;
          lanceGroup.scale.setScalar(s);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 02. WILLIAM D. — ECLIPSE ABSOLUTO
    // ---------------------------------------------------------------------
    case 'william_eclipse': {
      const shadowPool = new THREE.Mesh(
        new THREE.CylinderGeometry(5.8, 6.2, 0.06, 32),
        createCelMaterial(0x090512, gradientMap, { emissive: '#6d28d9', emissiveIntensity: 0.45 }),
      );
      shadowPool.position.set(midPoint.x, 0.03, midPoint.z);
      customGroup.add(shadowPool);

      const leftHand = createGiantHandMesh(0x0b0616, '#7c3aed', gradientMap, true);
      const rightHand = createGiantHandMesh(0x0b0616, '#7c3aed', gradientMap, false);
      customGroup.add(leftHand, rightHand);

      // Eclipse sun in sky
      const eclipseGroup = new THREE.Group();
      const darkSun = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 24, 18),
        new THREE.MeshBasicMaterial({ color: 0x05020a }),
      );
      const corona = new THREE.Mesh(
        new THREE.TorusGeometry(2.75, 0.24, 12, 48),
        createGlowMaterial('#a855f7', 0.95, true),
      );
      eclipseGroup.add(darkSun, corona);
      eclipseGroup.position.set(targetOrigin.x, 12.5, targetOrigin.z - 6);
      customGroup.add(eclipseGroup);

      const implosion = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 20, 16),
        createCelMaterial(0x0a0414, gradientMap, { emissive: '#9333ea', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }),
      );
      customGroup.add(implosion);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        const poolScale = Math.min(1.4, 0.25 + t * 0.22);
        shadowPool.scale.set(poolScale, 1, poolScale);

        const handsUp = fxStage >= 2 && fxStage <= 4;
        leftHand.visible = handsUp;
        rightHand.visible = handsUp;
        if (handsUp) {
          const squeeze = fxStage === 4 ? p * 0.55 : 0;
          leftHand.position.set(tPos.x - (1.35 - squeeze), tPos.y + 0.4, tPos.z);
          leftHand.rotation.z = -0.35;
          rightHand.position.set(tPos.x + (1.35 - squeeze), tPos.y + 0.4, tPos.z);
          rightHand.rotation.z = 0.35;
        }

        eclipseGroup.visible = fxStage >= 3;
        eclipseGroup.lookAt(midPoint);
        corona.rotation.z = t * 1.4;

        implosion.visible = fxStage >= 4;
        implosion.position.set(tPos.x, tPos.y + 1.2, tPos.z);
        const s = fxStage === 4 ? 0.4 + p * 3.8 : Math.max(0.01, 4.2 * (1 - p));
        implosion.scale.setScalar(s);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 03. CLARK KENNY — IMPACTO ABSOLUTO (arena-dependent heavy object!)
    // ---------------------------------------------------------------------
    case 'clark_impact': {
      const heavyProp = createArenaHeavyProp(arenaId, gradientMap);
      heavyProp.visible = false;
      customGroup.add(heavyProp);

      const windCones: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Mesh(
          new THREE.ConeGeometry(0.9 + i * 0.45, 2.2, 16, 1, true),
          createGlowMaterial('#fde047', 0.55, true),
        );
        c.rotation.x = Math.PI / 2;
        c.visible = false;
        customGroup.add(c);
        windCones.push(c);
      }

      addUpdater((t, fxStage, p, aPos, tPos) => {
        heavyProp.visible = fxStage >= 2 && fxStage <= 4;
        if (heavyProp.visible) {
          if (fxStage === 2) {
            heavyProp.position.set(aPos.x, aPos.y + 2.35 + Math.sin(p * Math.PI) * 0.35, aPos.z);
            heavyProp.rotation.set(0, t * 1.2, Math.sin(p * Math.PI) * 0.25);
          } else {
            _vA.set(aPos.x, aPos.y + 2.4, aPos.z);
            _vB.set(tPos.x, tPos.y + 1.1, tPos.z);
            heavyProp.position.lerpVectors(_vA, _vB, Math.min(1, p * 1.35));
            heavyProp.rotation.x += 0.25;
            heavyProp.rotation.z += 0.18;
          }
        }

        const punchWind = fxStage === 3 || fxStage === 4;
        windCones.forEach((c, idx) => {
          c.visible = punchWind;
          if (punchWind) {
            c.position.lerpVectors(aPos, tPos, 0.35 + idx * 0.22);
            c.position.y += 1.2;
            c.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
            c.scale.setScalar(0.75 + p * (0.9 + idx * 0.3));
          }
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 04. HELENA FROST — ZERO ABSOLUTO: CATEDRAL DE CRISTAL
    // ---------------------------------------------------------------------
    case 'helena_zero': {
      const iceFloor = new THREE.Mesh(
        new THREE.CylinderGeometry(6.5, 6.8, 0.08, 6),
        createCelMaterial('#bae6fd', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.45, transparent: true, opacity: 0.85 }),
      );
      iceFloor.position.set(midPoint.x, 0.04, midPoint.z);
      customGroup.add(iceFloor);

      const icePrison = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.7, 0),
        createCelMaterial('#e0f2fe', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.5, transparent: true, opacity: 0.62 }),
      );
      addOutline(icePrison, 1.03, 0x0c4a6e);
      customGroup.add(icePrison);

      const lanceGeo = new THREE.ConeGeometry(0.18, 2.4, 6);
      const lanceMat = createCelMaterial('#e0f2fe', gradientMap, { emissive: '#7dd3fc', emissiveIntensity: 0.7 });
      const lances = new THREE.InstancedMesh(lanceGeo, lanceMat, 18);
      customGroup.add(lances);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        const floorS = Math.min(1.2, 0.2 + t * 0.25);
        iceFloor.scale.set(floorS, 1, floorS);

        icePrison.visible = fxStage >= 2 && fxStage <= 4;
        icePrison.position.set(tPos.x, tPos.y + 1.15, tPos.z);
        icePrison.rotation.y = t * 0.6;
        icePrison.scale.set(0.95, fxStage === 4 ? 1.15 + p * 0.4 : 1.35, 0.95);

        lances.visible = fxStage >= 3 && fxStage <= 4;
        if (lances.visible) {
          const strike = fxStage === 4 ? p : 0;
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + t * 0.4;
            const r = THREE.MathUtils.lerp(4.2, 0.3, strike);
            _dummy.position.set(tPos.x + Math.cos(ang) * r, tPos.y + THREE.MathUtils.lerp(3.2, 1.1, strike), tPos.z + Math.sin(ang) * r);
            _dummy.lookAt(tPos.x, tPos.y + 1.1, tPos.z);
            _dummy.rotateX(Math.PI / 2);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            lances.setMatrixAt(i, _dummy.matrix);
          }
          lances.instanceMatrix.needsUpdate = true;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 05. DANTE VALE — SUPERNOVA SOLAR
    // ---------------------------------------------------------------------
    case 'dante_supernova': {
      const flamePillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.9, 10, 18, 1, true),
        createGlowMaterial('#f97316', 0.48, true),
      );
      customGroup.add(flamePillar);

      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(2.4, 24, 20),
        createCelMaterial('#fff7ed', gradientMap, { emissive: '#ff5500', emissiveIntensity: 1.8 }),
      );
      const sunHalo = new THREE.Mesh(
        new THREE.SphereGeometry(2.9, 20, 16),
        createGlowMaterial('#facc15', 0.45, true),
      );
      sun.add(sunHalo);
      customGroup.add(sun);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        flamePillar.visible = fxStage >= 1 && fxStage <= 3;
        flamePillar.position.set(aPos.x, 4.5, aPos.z);
        flamePillar.rotation.y = t * 5.0;

        sun.visible = fxStage >= 3;
        if (sun.visible) {
          if (fxStage === 3) {
            sun.position.set(aPos.x, aPos.y + 5.2, aPos.z);
            sun.scale.setScalar(0.35 + p * 0.95);
          } else if (fxStage === 4) {
            _vA.set(aPos.x, aPos.y + 5.2, aPos.z);
            _vB.set(tPos.x, tPos.y + 1.1, tPos.z);
            sun.position.lerpVectors(_vA, _vB, Math.min(1, p * 1.4));
            sun.scale.setScalar(1.3 + p * 2.2);
          } else {
            sun.scale.setScalar(Math.max(0.01, 3.2 * (1 - p)));
          }
          sun.rotation.y = t * 2.4;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 06. LUNA MARTINS — APAGÃO FANTASMA (silhouettes + footprints + slash arcs)
    // ---------------------------------------------------------------------
    case 'luna_erase': {
      const silhouettes: THREE.Group[] = [];
      for (let i = 0; i < 6; i++) {
        const s = createCelHumanoidSilhouette('#a5f3fc', 0.34, gradientMap, true);
        customGroup.add(s);
        silhouettes.push(s);
      }

      const footprintGeo = new THREE.RingGeometry(0.14, 0.28, 16);
      footprintGeo.rotateX(-Math.PI / 2);
      const footprintMat = createGlowMaterial('#e0f2fe', 0.82, true);
      const footprints: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const fp = new THREE.Mesh(footprintGeo, footprintMat);
        const a = (i / 12) * Math.PI * 2;
        fp.position.set(targetOrigin.x + Math.cos(a) * 2.4, 0.06, targetOrigin.z + Math.sin(a) * 2.4);
        fp.visible = false;
        customGroup.add(fp);
        footprints.push(fp);
      }

      const slashArcs: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(1.5, 0.07, 8, 28, Math.PI * 1.15),
          createGlowMaterial('#ffffff', 0.92, true),
        );
        arc.visible = false;
        customGroup.add(arc);
        slashArcs.push(arc);
      }

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        footprints.forEach((fp, i) => {
          fp.visible = fxStage >= 2 && fxStage <= 4 && (i / 12) <= Math.min(1, p * 1.4 + (fxStage > 2 ? 1 : 0));
          const a = (i / 12) * Math.PI * 2;
          fp.position.set(tPos.x + Math.cos(a) * 2.3, 0.06, tPos.z + Math.sin(a) * 2.3);
        });

        silhouettes.forEach((s, i) => {
          s.visible = fxStage >= 2 && fxStage <= 4;
          const a = (i / 6) * Math.PI * 2 + t * 3.8;
          const r = fxStage === 4 ? 1.0 : 2.5;
          s.position.set(tPos.x + Math.cos(a) * r, tPos.y, tPos.z + Math.sin(a) * r);
          s.lookAt(tPos.x, tPos.y + 1.0, tPos.z);
        });

        slashArcs.forEach((arc, i) => {
          arc.visible = fxStage === 3 || fxStage === 4;
          if (arc.visible) {
            arc.position.set(tPos.x, tPos.y + 1.05, tPos.z);
            arc.rotation.set(i * 0.9 + t * 5, i * 1.1, t * 4);
            arc.scale.setScalar(0.8 + p * 1.2);
          }
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 07. VICTOR FLASH — BARREIRA DO SOM
    // ---------------------------------------------------------------------
    case 'victor_sonic': {
      const afterimages: THREE.Group[] = [];
      for (let i = 0; i < 10; i++) {
        const img = createCelHumanoidSilhouette(i % 2 === 0 ? '#facc15' : '#38bdf8', 0.55, gradientMap, true);
        customGroup.add(img);
        afterimages.push(img);
      }
      const machCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 4.4, 24, 1, true),
        createGlowMaterial('#fef08a', 0.65, true),
      );
      machCone.rotation.x = Math.PI / 2;
      customGroup.add(machCone);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        afterimages.forEach((img, i) => {
          img.visible = fxStage >= 2 && fxStage <= 4;
          const a = (i / 10) * Math.PI * 2 + t * 14;
          const r = fxStage === 4 ? 1.1 : 3.2;
          img.position.set(tPos.x + Math.cos(a) * r, tPos.y + (i % 3) * 0.35, tPos.z + Math.sin(a) * r);
          img.lookAt(tPos);
        });
        machCone.visible = fxStage >= 3 && fxStage <= 4;
        if (machCone.visible) {
          machCone.position.lerpVectors(aPos, tPos, p);
          machCone.position.y += 1.15;
          machCone.lookAt(tPos.x, tPos.y + 1.15, tPos.z);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 08. SOFIA NAKAMURA — FÊNIX ESMERALDA (visual-only regen!)
    // ---------------------------------------------------------------------
    case 'sofia_phoenix': {
      const phoenix = new THREE.Group();
      const bodyMat = createGlowMaterial('#10b981', 0.9, true);
      const wingMat = createGlowMaterial('#6ee7b7', 0.85, true);
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 12), bodyMat);
      body.rotation.x = Math.PI / 2;
      phoenix.add(body);
      const leftWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.1), wingMat);
      leftWing.position.set(-1.45, 0.1, 0);
      const rightWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.1), wingMat);
      rightWing.position.set(1.45, 0.1, 0);
      phoenix.add(leftWing, rightWing);
      customGroup.add(phoenix);

      const petals = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.18, 0.28),
        createGlowMaterial('#a7f3d0', 0.85, true),
        48,
      );
      customGroup.add(petals);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        phoenix.visible = fxStage >= 2;
        if (phoenix.visible) {
          leftWing.rotation.z = Math.sin(t * 14) * 0.55;
          rightWing.rotation.z = -Math.sin(t * 14) * 0.55;
          if (fxStage <= 3) {
            phoenix.position.set(aPos.x, aPos.y + 2.8 + Math.sin(t * 4) * 0.3, aPos.z);
            phoenix.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          } else {
            phoenix.position.lerpVectors(aPos, tPos, Math.min(1, p * 1.4));
            phoenix.position.y += 1.4 * (1 - p * 0.6);
            phoenix.lookAt(tPos.x, tPos.y + 1.0, tPos.z);
          }
        }
        petals.visible = fxStage >= 1;
        for (let i = 0; i < 48; i++) {
          const ang = (i / 48) * Math.PI * 2 + t * 1.2;
          const r = 1.4 + (i % 7) * 0.65;
          const y = ((i * 0.37 + t * 1.4) % 5.5) + 0.2;
          _dummy.position.set(midPoint.x + Math.cos(ang) * r, y, midPoint.z + Math.sin(ang) * r);
          _dummy.rotation.set(t * 2 + i, t * 3, i);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          petals.setMatrixAt(i, _dummy.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 09. GABRIEL ROCHA — ESMAGAMENTO TECTÔNICO
    // ---------------------------------------------------------------------
    case 'gabriel_tectonic': {
      const pillars: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const pil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.65, 4.2, 7),
          createCelMaterial(0x785a46, gradientMap),
        );
        addOutline(pil, 1.04);
        customGroup.add(pil);
        pillars.push(pil);
      }
      const leftRockHand = createGiantHandMesh(0x6b4f3a, '#d97706', gradientMap, true);
      const rightRockHand = createGiantHandMesh(0x6b4f3a, '#d97706', gradientMap, false);
      leftRockHand.scale.setScalar(1.45);
      rightRockHand.scale.setScalar(1.45);
      customGroup.add(leftRockHand, rightRockHand);

      addUpdater((_t, fxStage, p, _aPos, tPos) => {
        pillars.forEach((pil, i) => {
          const a = (i / 8) * Math.PI * 2;
          pil.visible = fxStage >= 2;
          const rise = fxStage === 2 ? p : 1;
          pil.position.set(tPos.x + Math.cos(a) * 3.8, -2.0 + rise * 3.2, tPos.z + Math.sin(a) * 3.8);
        });
        const showHands = fxStage >= 3 && fxStage <= 4;
        leftRockHand.visible = showHands;
        rightRockHand.visible = showHands;
        if (showHands) {
          const gap = fxStage === 4 ? THREE.MathUtils.lerp(3.2, 0.55, Math.min(1, p * 1.6)) : 3.2;
          leftRockHand.position.set(tPos.x - gap, tPos.y + 1.5, tPos.z);
          leftRockHand.rotation.z = -Math.PI / 2;
          rightRockHand.position.set(tPos.x + gap, tPos.y + 1.5, tPos.z);
          rightRockHand.rotation.z = Math.PI / 2;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 10. ISADORA MENTE — LABIRINTO PSÍQUICO
    // ---------------------------------------------------------------------
    case 'isadora_mind': {
      const mirrors: THREE.Mesh[] = [];
      const frameMat = createCelMaterial('#f472b6', gradientMap, { emissive: '#db2777', emissiveIntensity: 0.7 });
      const glassMat = createGlowMaterial('#fbcfe8', 0.48, true);
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.08), glassMat);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.66, 0.05), frameMat);
        m.add(frame);
        customGroup.add(m);
        mirrors.push(m);
      }
      const mirages = Array.from({ length: 4 }, () =>
        createCelHumanoidSilhouette('#ec4899', 0.55, gradientMap, true),
      );
      mirages.forEach((m) => customGroup.add(m));

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        mirrors.forEach((m, i) => {
          m.visible = fxStage >= 2;
          const a = (i / 10) * Math.PI * 2 + t * 0.55;
          const r = fxStage >= 4 ? 3.5 + p * 5.0 : 3.4;
          m.position.set(tPos.x + Math.cos(a) * r, tPos.y + 1.6 + Math.sin(t * 2 + i) * 0.45, tPos.z + Math.sin(a) * r);
          m.lookAt(tPos.x, tPos.y + 1.4, tPos.z);
          if (fxStage >= 4) m.rotation.z += p * 1.5;
        });
        mirages.forEach((mg, i) => {
          mg.visible = fxStage === 2 || fxStage === 3;
          const a = (i / 4) * Math.PI * 2 + t * 1.6;
          mg.position.set(tPos.x + Math.cos(a) * 2.1, tPos.y, tPos.z + Math.sin(a) * 2.1);
          mg.lookAt(tPos);
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 11. MIGUEL VOLT — TEMPESTADE VOLTAICA
    // ---------------------------------------------------------------------
    case 'miguel_voltaic': {
      const plasmaOrb = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 20, 16),
        createGlowMaterial('#38bdf8', 0.85, true),
      );
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.95, 14, 10),
        createGlowMaterial('#fef08a', 0.92, true),
      );
      const pylons: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const py = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.22, 3.2, 8),
          createCelMaterial('#0284c7', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.7 }),
        );
        customGroup.add(py);
        pylons.push(py);
      }
      customGroup.add(plasmaOrb, bolt);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        pylons.forEach((py, i) => {
          py.visible = fxStage >= 2;
          const a = (i / 6) * Math.PI * 2;
          py.position.set(tPos.x + Math.cos(a) * 3.5, 1.6, tPos.z + Math.sin(a) * 3.5);
        });
        plasmaOrb.visible = fxStage >= 3;
        plasmaOrb.position.set(tPos.x, 7.8, tPos.z);
        plasmaOrb.scale.setScalar(0.7 + Math.sin(t * 24) * 0.15 + (fxStage === 4 ? 0.5 : 0));
        bolt.visible = fxStage === 4;
        bolt.position.set(tPos.x, 4.0, tPos.z);
        bolt.scale.set(1.2 - p * 0.5, 1, 1.2 - p * 0.5);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 12. BIANCA VENTO — FURACÃO CORTANTE
    // ---------------------------------------------------------------------
    case 'bianca_vacuum': {
      const tornado = new THREE.Group();
      for (let i = 0; i < 9; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.85 + i * 0.34, 0.11, 8, 32),
          createGlowMaterial(i % 2 === 0 ? '#a7f3d0' : '#34d399', 0.62, true),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = i * 0.65;
        tornado.add(ring);
      }
      customGroup.add(tornado);

      const scytheWave = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.18, 8, 28, Math.PI),
        createGlowMaterial('#ecfdf5', 0.92, true),
      );
      customGroup.add(scytheWave);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        tornado.visible = fxStage >= 2 && fxStage <= 4;
        tornado.position.set(tPos.x, 0.2, tPos.z);
        tornado.rotation.y = t * 12;

        scytheWave.visible = fxStage === 4;
        scytheWave.position.lerpVectors(aPos, tPos, Math.min(1, p * 1.5));
        scytheWave.position.y += 1.6;
        scytheWave.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 13. NICOLAS TITAN — METEORO DE DENSIDADE
    // ---------------------------------------------------------------------
    case 'nicolas_meteor': {
      const meteorCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 5.2, 18, 1, true),
        createGlowMaterial('#f97316', 0.72, true),
      );
      const densityRings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const dr = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.45, 0.08, 8, 32),
          createGlowMaterial('#e2e8f0', 0.8, true),
        );
        dr.rotation.x = Math.PI / 2;
        customGroup.add(dr);
        densityRings.push(dr);
      }
      customGroup.add(meteorCone);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        densityRings.forEach((dr, i) => {
          dr.visible = fxStage >= 1 && fxStage <= 4;
          dr.position.set(aPos.x, aPos.y + 0.5 + i * 0.4, aPos.z);
          dr.scale.setScalar(1 + Math.sin(t * 10 + i) * 0.12);
        });
        meteorCone.visible = fxStage === 3 || fxStage === 4;
        if (meteorCone.visible) {
          meteorCone.position.set(aPos.x, aPos.y + 1.4, aPos.z);
          meteorCone.rotation.x = Math.PI;
          meteorCone.scale.setScalar(0.8 + p * 0.8);
          if (fxStage === 4) meteorCone.position.lerp(tPos, p);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 14. VITÓRIA PRISMA — PRISÃO PRISMÁTICA
    // ---------------------------------------------------------------------
    case 'vitoria_prism': {
      const prismShell = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.4, 0),
        createCelMaterial('#2dd4bf', gradientMap, { emissive: '#5eead4', emissiveIntensity: 0.65, transparent: true, opacity: 0.52 }),
      );
      const prismWire = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.46, 0),
        new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 }),
      );
      prismShell.add(prismWire);
      customGroup.add(prismShell);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        prismShell.visible = fxStage >= 2;
        prismShell.position.set(tPos.x, tPos.y + 1.25, tPos.z);
        prismShell.rotation.set(t * 1.1, t * 1.8, 0);
        const s = fxStage === 3 ? THREE.MathUtils.lerp(1.4, 0.55, p) : fxStage === 4 ? 0.55 + p * 3.2 : 1.3;
        prismShell.scale.setScalar(s);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 15. RAFAEL TÁTICO — XEQUE-MATE QUÍNTUPLO
    // ---------------------------------------------------------------------
    case 'rafael_chess': {
      // Glowing holographic chessboard
      const board = new THREE.Group();
      const sqGeo = new THREE.PlaneGeometry(1.15, 1.15);
      sqGeo.rotateX(-Math.PI / 2);
      const darkSq = createGlowMaterial('#1d4ed8', 0.45, true);
      const lightSq = createGlowMaterial('#93c5fd', 0.55, true);
      for (let x = -3; x <= 3; x++) {
        for (let z = -3; z <= 3; z++) {
          const sq = new THREE.Mesh(sqGeo, (x + z) % 2 === 0 ? darkSq : lightSq);
          sq.position.set(x * 1.2, 0.06, z * 1.2);
          board.add(sq);
        }
      }
      board.position.set(midPoint.x, 0, midPoint.z);
      customGroup.add(board);

      const clones = Array.from({ length: 4 }, () =>
        createCelHumanoidSilhouette('#60a5fa', 0.72, gradientMap, true),
      );
      clones.forEach((c) => customGroup.add(c));

      addUpdater((_t, fxStage, p, _aPos, tPos) => {
        board.visible = fxStage >= 2;
        clones.forEach((c, i) => {
          c.visible = fxStage >= 2 && fxStage <= 4;
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const r = fxStage === 4 ? THREE.MathUtils.lerp(3.2, 0.7, Math.min(1, p * 1.5)) : 3.2;
          c.position.set(tPos.x + Math.cos(a) * r, tPos.y, tPos.z + Math.sin(a) * r);
          c.lookAt(tPos);
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 16. ALICE LUNA — ESPETÁCULO DO CAOS
    // ---------------------------------------------------------------------
    case 'alice_theater': {
      const curtainMat = createCelMaterial('#be123c', gradientMap, { emissive: '#881337', emissiveIntensity: 0.35 });
      const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.5, 4.5), curtainMat);
      const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.5, 4.5), curtainMat);
      customGroup.add(leftCurtain, rightCurtain);

      const cards = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.55, 0.85, 0.04),
        createCelMaterial('#fff1f2', gradientMap, { emissive: '#f43f5e', emissiveIntensity: 0.45 }),
        48,
      );
      customGroup.add(cards);

      const mandala = new THREE.Mesh(
        new THREE.TorusKnotGeometry(1.8, 0.14, 64, 8),
        createGlowMaterial('#facc15', 0.82, true),
      );
      customGroup.add(mandala);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        leftCurtain.visible = fxStage >= 2 && fxStage <= 4;
        rightCurtain.visible = leftCurtain.visible;
        leftCurtain.position.set(tPos.x - 4.8, 3.6, tPos.z);
        rightCurtain.position.set(tPos.x + 4.8, 3.6, tPos.z);

        cards.visible = fxStage >= 2;
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2 * 2 + t * 3.5;
          const r = 1.6 + (i % 6) * 0.55;
          _dummy.position.set(tPos.x + Math.cos(a) * r, 0.6 + (i % 8) * 0.55, tPos.z + Math.sin(a) * r);
          _dummy.rotation.set(t * 4 + i, t * 3, i);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          cards.setMatrixAt(i, _dummy.matrix);
        }
        cards.instanceMatrix.needsUpdate = true;

        mandala.visible = fxStage >= 3;
        mandala.position.set(tPos.x, tPos.y + 1.5, tPos.z);
        mandala.rotation.set(t * 2, t * 3, 0);
        mandala.scale.setScalar(fxStage === 4 ? 0.6 + p * 2.2 : 1.0);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 17. ENZO PAPER — DRAGÃO DE ORIGAMI
    // ---------------------------------------------------------------------
    case 'enzo_origami': {
      const sheets = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.38, 0.52),
        createCelMaterial('#f8fafc', gradientMap, { emissive: '#e2e8f0', emissiveIntensity: 0.35, side: THREE.DoubleSide }),
        96,
      );
      customGroup.add(sheets);

      // Segmented 3D Origami Dragon
      const dragon = new THREE.Group();
      const dragonMat = createCelMaterial('#ffffff', gradientMap, { emissive: '#ef4444', emissiveIntensity: 0.28 });
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.9, 4), dragonMat);
      head.rotation.x = Math.PI / 2;
      addOutline(head, 1.05);
      dragon.add(head);
      const segs: THREE.Mesh[] = [];
      for (let i = 1; i <= 10; i++) {
        const seg = new THREE.Mesh(new THREE.OctahedronGeometry(0.55 - i * 0.035, 0), dragonMat);
        seg.position.z = -i * 0.85;
        addOutline(seg, 1.05);
        dragon.add(seg);
        segs.push(seg);
      }
      customGroup.add(dragon);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        sheets.visible = fxStage >= 1;
        for (let i = 0; i < 96; i++) {
          const a = (i / 96) * Math.PI * 2 * 3 + t * 3.0;
          const r = 1.4 + (i % 8) * 0.45;
          _dummy.position.set(midPoint.x + Math.cos(a) * r, 0.5 + ((i * 0.31 + t * 2.1) % 5.5), midPoint.z + Math.sin(a) * r);
          _dummy.rotation.set(t * 5 + i, t * 4, i);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          sheets.setMatrixAt(i, _dummy.matrix);
        }
        sheets.instanceMatrix.needsUpdate = true;

        dragon.visible = fxStage >= 3;
        if (dragon.visible) {
          segs.forEach((s, i) => {
            s.position.x = Math.sin(t * 8 - i * 0.6) * 0.45;
            s.position.y = Math.cos(t * 6 - i * 0.5) * 0.3;
          });
          if (fxStage === 3) {
            dragon.position.set(aPos.x, aPos.y + 3.6, aPos.z);
            dragon.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          } else {
            _vA.set(aPos.x, aPos.y + 3.6, aPos.z);
            _vB.set(tPos.x, tPos.y + 1.0, tPos.z);
            dragon.position.lerpVectors(_vA, _vB, Math.min(1, p * 1.4));
            dragon.lookAt(_vB);
          }
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 18. CLARA FLORA — JARDIM DO ÉDEN SELVAGEM
    // ---------------------------------------------------------------------
    case 'clara_garden': {
      const vines: THREE.Mesh[] = [];
      const vineMat = createCelMaterial('#15803d', gradientMap, { emissive: '#22c55e', emissiveIntensity: 0.35 });
      for (let i = 0; i < 6; i++) {
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.5, 8), vineMat);
        addOutline(v, 1.06);
        customGroup.add(v);
        vines.push(v);
      }
      const flower = new THREE.Group();
      const petalMat = createCelMaterial('#f472b6', gradientMap, { emissive: '#ec4899', emissiveIntensity: 0.4 });
      for (let i = 0; i < 8; i++) {
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), petalMat);
        pet.scale.set(0.55, 1.45, 0.2);
        const a = (i / 8) * Math.PI * 2;
        pet.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0);
        pet.rotation.z = a - Math.PI / 2;
        flower.add(pet);
      }
      customGroup.add(flower);

      const vineFist = createGiantHandMesh('#166534', '#4ade80', gradientMap, false);
      vineFist.scale.setScalar(1.4);
      customGroup.add(vineFist);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        vines.forEach((v, i) => {
          v.visible = fxStage >= 2;
          const a = (i / 6) * Math.PI * 2 + t * 0.7;
          v.position.set(tPos.x + Math.cos(a) * 1.3, 1.8, tPos.z + Math.sin(a) * 1.3);
          v.rotation.z = Math.sin(t * 3 + i) * 0.28;
        });
        flower.visible = fxStage >= 2;
        flower.position.set(aPos.x - forwardDir.x * 1.4, aPos.y + 2.2, aPos.z - forwardDir.z * 1.4);
        flower.lookAt(tPos);
        flower.rotation.z = t * 0.4;

        vineFist.visible = fxStage >= 3 && fxStage <= 4;
        if (vineFist.visible) {
          vineFist.position.set(tPos.x, fxStage === 4 ? THREE.MathUtils.lerp(6.0, 1.0, Math.min(1, p * 1.5)) : 6.0, tPos.z);
          vineFist.rotation.x = Math.PI;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 19. SAMUEL FERRO — FORTALEZA DIAMANTINA
    // ---------------------------------------------------------------------
    case 'samuel_diamond': {
      const diamondArmor = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.35, 1),
        createCelMaterial('#e0f2fe', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.7, transparent: true, opacity: 0.55 }),
      );
      const burstShards = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.32, 0),
        createCelMaterial('#bae6fd', gradientMap, { emissive: '#ffffff', emissiveIntensity: 0.8 }),
        36,
      );
      customGroup.add(diamondArmor, burstShards);

      addUpdater((t, fxStage, p, aPos, tPos) => {
        diamondArmor.visible = fxStage >= 1 && fxStage <= 4;
        diamondArmor.position.set(aPos.x, aPos.y + 1.15, aPos.z);
        diamondArmor.rotation.y = t * 3.5;

        burstShards.visible = fxStage >= 3;
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          const elev = ((i % 5) - 2) * 0.45;
          const r = fxStage === 4 ? 0.6 + p * 5.2 : 1.5;
          _dummy.position.set(tPos.x + Math.cos(a) * r, tPos.y + 1.2 + elev * r * 0.4, tPos.z + Math.sin(a) * r);
          _dummy.rotation.set(t * 4 + i, i, t * 3);
          _dummy.scale.setScalar(1.1);
          _dummy.updateMatrix();
          burstShards.setMatrixAt(i, _dummy.matrix);
        }
        burstShards.instanceMatrix.needsUpdate = true;
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 20. AURORA GRAV — SINGULARIDADE ZERO
    // ---------------------------------------------------------------------
    case 'aurora_singularity': {
      const blackHole = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 24, 18),
        new THREE.MeshBasicMaterial({ color: 0x05020c }),
      );
      const accretion = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.22, 10, 48),
        createGlowMaterial('#c084fc', 0.92, true),
      );
      accretion.rotation.x = Math.PI / 2.4;
      blackHole.add(accretion);
      customGroup.add(blackHole);

      const floatRocks = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.35, 0),
        createCelMaterial('#4c1d95', gradientMap, { emissive: '#a855f7', emissiveIntensity: 0.35 }),
        40,
      );
      customGroup.add(floatRocks);

      addUpdater((t, fxStage, p, _aPos, tPos) => {
        blackHole.visible = fxStage >= 2;
        blackHole.position.set(tPos.x, tPos.y + 2.4, tPos.z);
        accretion.rotation.z = t * 5.5;
        const s = fxStage === 4 ? 1.45 - p * 0.9 : 0.4 + Math.min(1, p * 1.4);
        blackHole.scale.setScalar(Math.max(0.15, s));

        floatRocks.visible = fxStage >= 1;
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2 + t * 2.4;
          const r = fxStage === 4 ? THREE.MathUtils.lerp(5.2, 0.4, p) : 3.2 + (i % 5) * 0.7;
          const y = 0.8 + ((i * 0.55 + t * 1.4) % 4.5);
          _dummy.position.set(tPos.x + Math.cos(a) * r, y, tPos.z + Math.sin(a) * r);
          _dummy.rotation.set(t * 2 + i, t, i);
          _dummy.scale.setScalar(0.8 + (i % 3) * 0.35);
          _dummy.updateMatrix();
          floatRocks.setMatrixAt(i, _dummy.matrix);
        }
        floatRocks.instanceMatrix.needsUpdate = true;
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 21. DIEGO ELÁSTICO — ESTILINGUE SUPERELÁSTICO
    // ---------------------------------------------------------------------
    case 'diego_slingshot': {
      const bandMat = createCelMaterial('#f97316', gradientMap, { emissive: '#fb923c', emissiveIntensity: 0.35 });
      const leftBand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 10), bandMat);
      const rightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 10), bandMat);
      const giantFist = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), bandMat);
      addOutline(giantFist, 1.05);
      customGroup.add(leftBand, rightBand, giantFist);

      addUpdater((_t, fxStage, p, aPos, tPos) => {
        const stretch = fxStage === 2 || fxStage === 3;
        leftBand.visible = stretch;
        rightBand.visible = stretch;
        if (stretch) {
          _vA.copy(midPoint).addScaledVector(rightDir, -6.5).setY(1.6);
          _vB.copy(midPoint).addScaledVector(rightDir, 6.5).setY(1.6);
          _vC.copy(aPos).setY(1.4);

          const lenL = _vA.distanceTo(_vC);
          leftBand.position.lerpVectors(_vA, _vC, 0.5);
          leftBand.scale.set(1, lenL, 1);
          leftBand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _vA.clone().sub(_vC).normalize());

          const lenR = _vB.distanceTo(_vC);
          rightBand.position.lerpVectors(_vB, _vC, 0.5);
          rightBand.scale.set(1, lenR, 1);
          rightBand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _vB.clone().sub(_vC).normalize());
        }

        giantFist.visible = fxStage === 3 || fxStage === 4;
        if (giantFist.visible) {
          giantFist.position.lerpVectors(aPos, tPos, fxStage === 4 ? Math.min(1, p * 1.4) : 0.25);
          giantFist.position.y += 1.25;
          giantFist.scale.setScalar(fxStage === 4 ? 1.35 + p * 0.8 : 0.8 + p * 0.5);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 22. MAYA OLIVEIRA — RÉQUIEM SUPERSÔNICO (20s, 25%)
    // ---------------------------------------------------------------------
    case 'maya_requiem': {
      // Glowing headphones halo during 0-4s adjustment + concentric magenta rings (4-9s) + conductor waves (9-14s) + supersonic snap blast (14-18s)
      const headphoneHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.045, 8, 28),
        createGlowMaterial('#f472b6', 0.9, true),
      );
      customGroup.add(headphoneHalo);

      const concentricRings: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i++) {
        const cr = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.85, 0.065, 8, 40),
          createGlowMaterial(i % 2 === 0 ? '#ec4899' : '#f0abfc', 0.78, true),
        );
        cr.rotation.x = Math.PI / 2;
        customGroup.add(cr);
        concentricRings.push(cr);
      }

      const acousticWaves: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const w = new THREE.Mesh(
          new THREE.TorusGeometry(0.85 + i * 0.35, 0.09, 8, 32),
          createGlowMaterial(i % 2 === 0 ? '#db2777' : '#ffffff', 0.9, true),
        );
        customGroup.add(w);
        acousticWaves.push(w);
      }

      const snapDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 24, 18),
        createGlowMaterial('#f472b6', 0.82, true, THREE.DoubleSide),
      );
      customGroup.add(snapDome);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        headphoneHalo.visible = t < 5.0;
        headphoneHalo.position.set(aPos.x, aPos.y + 1.56, aPos.z);
        headphoneHalo.rotation.y = t * 4;
        headphoneHalo.scale.setScalar(1 + Math.sin(t * 10) * 0.12);

        concentricRings.forEach((cr, i) => {
          cr.visible = t >= 4.0 && t <= 19.0;
          const pulse = ((t * 1.1 + i * 0.18) % 1);
          cr.position.set(aPos.x, 0.18 + i * 0.25, aPos.z);
          cr.scale.setScalar(0.65 + pulse * (t >= 14 ? 2.6 : 1.5));
        });

        acousticWaves.forEach((w, i) => {
          w.visible = t >= 9.0 && t <= 18.0;
          const travel = ((t * 2.2 + i * 0.17) % 1);
          w.position.lerpVectors(aPos, tPos, travel);
          w.position.y += 1.25;
          w.lookAt(tPos.x, tPos.y + 1.25, tPos.z);
          w.scale.setScalar(0.55 + travel * (t >= 14 ? 2.5 : 1.4));
        });

        snapDome.visible = t >= 14.0 && t <= 18.5;
        if (snapDome.visible) {
          snapDome.position.set(tPos.x, tPos.y + 1.2, tPos.z);
          snapDome.scale.setScalar(0.5 + p * 4.2);
          (snapDome.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, 0.85 * (1 - p * 0.8));
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 23. LEONARDO CRUZ — DÍNAMO PERPÉTUO (19s, 25%)
    // ---------------------------------------------------------------------
    case 'leonardo_dynamo': {
      // Golden kinetic lines wrapping Leonardo's body during staged absorption (4-9s), fist convergence (9-13s), counter shockwave (13-17s)
      const kineticRings: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const kr = new THREE.Mesh(
          new THREE.TorusGeometry(0.58 + (i % 3) * 0.14, 0.04, 8, 28),
          createGlowMaterial(i % 2 === 0 ? '#facc15' : '#fef08a', 0.9, true),
        );
        customGroup.add(kr);
        kineticRings.push(kr);
      }

      const fistCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 2),
        createGlowMaterial('#fef08a', 0.95, true),
      );
      const shockBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.9, 14, 18, 1, true),
        createGlowMaterial('#f59e0b', 0.88, true),
      );
      shockBeam.rotation.x = Math.PI / 2;
      const shockWaveRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.8, 0.22, 10, 36),
        createGlowMaterial('#fef08a', 0.95, true),
      );
      customGroup.add(fistCore, shockBeam, shockWaveRing);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        const absorbing = t >= 3.8 && t <= 13.5;
        kineticRings.forEach((kr, i) => {
          kr.visible = absorbing;
          const intensity = THREE.MathUtils.clamp((t - 4.0) / 5.0, 0.2, 1.0);
          kr.position.set(aPos.x, aPos.y + 0.45 + i * 0.22, aPos.z);
          kr.rotation.set(Math.PI / 2 + Math.sin(t * 6 + i) * 0.55, t * 4 + i, i * 0.6);
          kr.scale.setScalar(0.75 + intensity * 0.45);
        });

        fistCore.visible = t >= 8.8 && t <= 14.2;
        if (fistCore.visible) {
          fistCore.position.copy(aPos).addScaledVector(forwardDir, 0.55).addScaledVector(rightDir, 0.28);
          fistCore.position.y += 1.25;
          fistCore.rotation.set(t * 7, t * 5, 0);
          fistCore.scale.setScalar(0.55 + Math.sin(t * 16) * 0.14 + (t > 12 ? 0.5 : 0));
        }

        const blast = t >= 13.0 && t <= 17.6;
        shockBeam.visible = blast;
        shockWaveRing.visible = blast;
        if (blast) {
          shockBeam.position.lerpVectors(aPos, tPos, 0.55);
          shockBeam.position.y += 1.2;
          shockBeam.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          shockBeam.scale.set(0.9 + p * 1.1, 0.9 + p * 1.1, 1.3);

          shockWaveRing.position.lerpVectors(aPos, tPos, Math.min(1.25, p * 1.4));
          shockWaveRing.position.y += 1.2;
          shockWaveRing.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          shockWaveRing.scale.setScalar(0.7 + p * 2.5);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 24. YUMI TANAKA — DANÇA DAS FENDAS (21s, 25%)
    // ---------------------------------------------------------------------
    case 'yumi_rifts': {
      const portals: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const pt = new THREE.Mesh(
          new THREE.TorusGeometry(1.12, 0.13, 10, 32),
          createGlowMaterial(i % 2 === 0 ? '#38bdf8' : '#6366f1', 0.92, true),
        );
        const core = new THREE.Mesh(
          new THREE.CircleGeometry(1.02, 24),
          createGlowMaterial('#0c4a6e', 0.78, false),
        );
        pt.add(core);
        customGroup.add(pt);
        portals.push(pt);
      }

      // Vertical chain of sky-to-ground portals during 15-19s drop-kick!
      const dropPortals: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const dp = new THREE.Mesh(
          new THREE.TorusGeometry(1.35, 0.14, 10, 32),
          createGlowMaterial('#7dd3fc', 0.95, true),
        );
        dp.rotation.x = Math.PI / 2;
        customGroup.add(dp);
        dropPortals.push(dp);
      }

      const slashRibbons: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.14, 5.2),
          createGlowMaterial('#bae6fd', 0.85, true),
        );
        customGroup.add(rib);
        slashRibbons.push(rib);
      }

      addUpdater((t, _fxStage, p, _aPos, tPos) => {
        portals.forEach((pt, i) => {
          pt.visible = t >= 0.4 && t <= 19.5;
          const a = (i / 8) * Math.PI * 2 + t * 0.95;
          const r = t >= 15 ? THREE.MathUtils.lerp(3.2, 1.4, p) : 3.2;
          pt.position.set(
            tPos.x + Math.cos(a) * r,
            tPos.y + 1.2 + (i % 3) * 1.1,
            tPos.z + Math.sin(a) * r,
          );
          pt.lookAt(tPos.x, tPos.y + 1.3, tPos.z);
        });

        dropPortals.forEach((dp, i) => {
          dp.visible = t >= 14.8 && t <= 19.2;
          dp.position.set(tPos.x, 0.55 + i * 1.55, tPos.z);
          dp.rotation.z = t * 5 * (i % 2 === 0 ? 1 : -1);
          dp.scale.setScalar(0.85 + Math.sin(t * 10 + i) * 0.12);
        });

        slashRibbons.forEach((rib, i) => {
          rib.visible = t >= 4.0 && t <= 15.0;
          const a = (i / 6) * Math.PI * 2 + t * 6.5;
          rib.position.set(tPos.x, tPos.y + 1.3 + (i % 3) * 0.5, tPos.z);
          rib.rotation.set(i * 0.7, a, 0.4);
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 25. HEITOR BARBOSA — TEMPESTADE ABRASIVA (19s, 25%)
    // ---------------------------------------------------------------------
    case 'heitor_dust': {
      // Swirling dust particle cloud + 5 false dust silhouettes + concentrated dust vortex detonation
      const dustCount = qCount(110, 36);
      const dustCloud = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.22, 0),
        createCelMaterial('#d97706', gradientMap, { emissive: '#b45309', emissiveIntensity: 0.25, transparent: true, opacity: 0.78 }),
        dustCount,
      );
      customGroup.add(dustCloud);

      const falseSilhouettes = Array.from({ length: 5 }, () =>
        createCelHumanoidSilhouette('#f59e0b', 0.45, gradientMap, false),
      );
      falseSilhouettes.forEach((s) => customGroup.add(s));

      const vortexCone = new THREE.Mesh(
        new THREE.ConeGeometry(3.9, 7.6, 20, 1, true),
        createCelMaterial('#d97706', gradientMap, { emissive: '#f59e0b', emissiveIntensity: 0.35, transparent: true, opacity: 0.58, side: THREE.DoubleSide }),
      );
      vortexCone.rotation.x = Math.PI;
      customGroup.add(vortexCone);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        dustCloud.visible = t >= 0.5 && t <= 18.2;
        if (dustCloud.visible) {
          const compress = t >= 14.0 && t <= 17.5 ? THREE.MathUtils.clamp((t - 14.0) / 2.2, 0, 1) : 0;
          for (let i = 0; i < dustCount; i++) {
            const ang = (i / dustCount) * Math.PI * 2 * 4 + t * (t < 4 ? 2.5 : 6.2);
            const baseR = t < 4 ? THREE.MathUtils.lerp(0.6, 4.2, p) : 1.2 + (i % 8) * 0.52;
            const r = baseR * (1 - compress * 0.65);
            const cx = t < 4 ? THREE.MathUtils.lerp(aPos.x, tPos.x, p) : tPos.x;
            const cz = t < 4 ? THREE.MathUtils.lerp(aPos.z, tPos.z, p) : tPos.z;
            const y = 0.25 + ((i * 0.37 + t * 2.2) % 4.6);
            _dummy.position.set(cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r);
            _dummy.rotation.set(t * 4 + i, t * 3, i);
            _dummy.scale.setScalar(0.65 + (i % 4) * 0.28);
            _dummy.updateMatrix();
            dustCloud.setMatrixAt(i, _dummy.matrix);
          }
          dustCloud.instanceMatrix.needsUpdate = true;
        }

        falseSilhouettes.forEach((s, i) => {
          s.visible = t >= 4.0 && t <= 14.2;
          const a = (i / 5) * Math.PI * 2 + t * 2.4;
          const r = t >= 9 ? 2.0 + Math.sin(t * 8 + i) * 0.6 : 3.1;
          s.position.set(tPos.x + Math.cos(a) * r, tPos.y, tPos.z + Math.sin(a) * r);
          s.lookAt(tPos.x, tPos.y + 1.0, tPos.z);
        });

        vortexCone.visible = t >= 13.8 && t <= 17.6;
        vortexCone.position.set(tPos.x, 3.8, tPos.z);
        vortexCone.rotation.y = t * 11;
        vortexCone.scale.setScalar(1.2 - p * 0.55);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 26. SERENA VALENTE — AURORA PRISMÁTICA (21s, 25%)
    // ---------------------------------------------------------------------
    case 'serena_aurora': {
      // 8 golden photonic mirrors + geometric crisscrossing reflected beam network + celestial aurora convergence
      const mirrors: THREE.Mesh[] = [];
      const mirrorMat = createCelMaterial('#fef08a', gradientMap, { emissive: '#f59e0b', emissiveIntensity: 0.75, transparent: true, opacity: 0.78 });
      const borderMat = createGlowMaterial('#fde047', 0.95, true);
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.2, 0.08), mirrorMat);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.34, 0.05), borderMat);
        m.add(rim);
        customGroup.add(m);
        mirrors.push(m);
      }

      const laserBeams: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 7.6, 8),
          createGlowMaterial(i % 2 === 0 ? '#fef08a' : '#7dd3fc', 0.9, true),
        );
        b.rotation.x = Math.PI / 2;
        customGroup.add(b);
        laserBeams.push(b);
      }

      const auroraPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 2.5, 18, 22, 1, true),
        createGlowMaterial('#fffbeb', 0.88, true),
      );
      const auroraRings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(2.1 + i * 0.65, 0.12, 8, 40),
          createGlowMaterial(i % 2 === 0 ? '#fde047' : '#38bdf8', 0.85, true),
        );
        customGroup.add(r);
        auroraRings.push(r);
      }
      customGroup.add(auroraPillar);

      addUpdater((t, _fxStage, p, _aPos, tPos) => {
        mirrors.forEach((m, i) => {
          m.visible = t >= 3.8 && t <= 19.5;
          const a = (i / 8) * Math.PI * 2 + t * 0.35;
          const r = 3.8;
          m.position.set(tPos.x + Math.cos(a) * r, 1.85 + (i % 2) * 0.85, tPos.z + Math.sin(a) * r);
          m.lookAt(tPos.x, tPos.y + 1.3, tPos.z);
        });

        laserBeams.forEach((b, i) => {
          b.visible = t >= 8.8 && t <= 19.2;
          if (b.visible) {
            const m = mirrors[i];
            b.position.lerpVectors(m.position, tPos, 0.5);
            b.position.y = (m.position.y + tPos.y + 1.2) * 0.5;
            b.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
            const thickness = t >= 15 ? 2.2 : 1.0;
            b.scale.set(thickness, thickness, 1.0);
          }
        });

        auroraRings.forEach((r, i) => {
          r.visible = t >= 14.8 && t <= 19.8;
          r.position.set(tPos.x, 1.2 + i * 1.1, tPos.z);
          r.rotation.set(Math.PI / 2 + Math.sin(t * 2 + i) * 0.3, t * 2.2, i);
          r.scale.setScalar(0.8 + p * 1.2);
        });

        auroraPillar.visible = t >= 15.0 && t <= 19.5;
        auroraPillar.position.set(tPos.x, 8.5, tPos.z);
        auroraPillar.scale.set(0.6 + p * 1.35, 1, 0.6 + p * 1.35);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 27. THEO CARDOSO — LEVIATÃ DAS PROFUNDEZAS (22s, 25%)
    // ---------------------------------------------------------------------
    case 'theo_tidal': {
      // Sculpted colossal 3D Water Sea Dragon Leviathan + swirling whirlpool + hydro jet + cinematic rain
      const whirlpool = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const w = new THREE.Mesh(
          new THREE.TorusGeometry(1.3 + i * 0.5, 0.22, 10, 32),
          createCelMaterial('#0284c7', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.48, transparent: true, opacity: 0.78 }),
        );
        w.rotation.x = Math.PI / 2;
        w.position.y = i * 0.45;
        whirlpool.add(w);
      }
      customGroup.add(whirlpool);

      // Sculpted 3D Leviathan Sea Dragon
      const leviathan = new THREE.Group();
      const waterMat = createCelMaterial('#0284c7', gradientMap, { emissive: '#38bdf8', emissiveIntensity: 0.55, transparent: true, opacity: 0.88 });
      const foamMat = createGlowMaterial('#e0f2fe', 0.9, true);
      const lHead = new THREE.Mesh(new THREE.ConeGeometry(0.92, 2.5, 8), waterMat);
      lHead.rotation.x = Math.PI / 2;
      addOutline(lHead, 1.04, 0x082f49);
      const lEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), foamMat);
      lEyeL.position.set(-0.35, 0.25, 0.4);
      const lEyeR = lEyeL.clone();
      lEyeR.position.x = 0.35;
      leviathan.add(lHead, lEyeL, lEyeR);
      const lSegs: THREE.Mesh[] = [];
      for (let i = 1; i <= 11; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.28, 0.86 - i * 0.052), 10, 8), waterMat);
        seg.position.z = -i * 0.92;
        leviathan.add(seg);
        lSegs.push(seg);
      }
      customGroup.add(leviathan);

      const hydroJet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.35, 11, 16, 1, true),
        createGlowMaterial('#7dd3fc', 0.85, true),
      );
      hydroJet.rotation.x = Math.PI / 2;
      customGroup.add(hydroJet);

      const rainCount = qCount(72, 24);
      const rain = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.03, 0.75, 0.03),
        createGlowMaterial('#bae6fd', 0.65, true),
        rainCount,
      );
      customGroup.add(rain);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        whirlpool.visible = t >= 4.0 && t <= 20.5;
        whirlpool.position.set(tPos.x, 0.1, tPos.z);
        whirlpool.rotation.y = t * 6.5;

        leviathan.visible = t >= 4.0 && t <= 20.4;
        if (leviathan.visible) {
          lSegs.forEach((s, i) => {
            s.position.x = Math.sin(t * 7 - i * 0.55) * 0.52;
            s.position.y = Math.cos(t * 5 - i * 0.45) * 0.32;
          });
          if (t < 15.0) {
            const ang = t * 1.9;
            leviathan.position.set(tPos.x + Math.cos(ang) * 4.4, 2.2 + Math.sin(t * 2.4) * 0.7, tPos.z + Math.sin(ang) * 4.4);
            leviathan.lookAt(tPos.x + Math.cos(ang + 0.4) * 4.4, 2.2, tPos.z + Math.sin(ang + 0.4) * 4.4);
          } else {
            _vA.set(aPos.x, aPos.y + 3.8, aPos.z);
            _vB.set(tPos.x, tPos.y + 1.1, tPos.z);
            leviathan.position.lerpVectors(_vA, _vB, Math.min(1, p * 1.45));
            leviathan.lookAt(_vB);
          }
        }

        hydroJet.visible = t >= 15.0 && t <= 20.0;
        if (hydroJet.visible) {
          hydroJet.position.lerpVectors(aPos, tPos, 0.5);
          hydroJet.position.y += 1.3;
          hydroJet.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
        }

        rain.visible = t >= 18.0;
        if (rain.visible) {
          for (let i = 0; i < rainCount; i++) {
            const a = (i / rainCount) * Math.PI * 2 * 3;
            const r = 0.8 + (i % 9) * 0.75;
            const y = 7.5 - ((t * 9.5 + i * 0.31) % 7.5);
            _dummy.position.set(midPoint.x + Math.cos(a) * r, y, midPoint.z + Math.sin(a) * r);
            _dummy.rotation.set(0, 0, 0.12);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            rain.setMatrixAt(i, _dummy.matrix);
          }
          rain.instanceMatrix.needsUpdate = true;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 28. NAOMI SILVA — ÁPICE EVOLUTIVO (24s, 25% — adapts visually to enemy power!)
    // ---------------------------------------------------------------------
    case 'naomi_apex': {
      const adaptPalette: Record<PowerAdaptCategory, { main: string; sub: string }> = {
        fire: { main: '#f97316', sub: '#fef08a' },
        ice: { main: '#38bdf8', sub: '#e0f2fe' },
        electric: { main: '#facc15', sub: '#fef9c3' },
        physical: { main: '#ef4444', sub: '#fda4af' },
        speed: { main: '#10b981', sub: '#6ee7b7' },
        mental: { main: '#a855f7', sub: '#e9d5ff' },
        temporal: { main: '#06b6d4', sub: '#fef08a' },
        spatial: { main: '#6366f1', sub: '#c4b5fd' },
      };
      const pal = adaptPalette[enemyPowerCategory];

      // Stylized 3D DNA double-helix rotating around Naomi + adaptive energy aura
      const dnaGroup = new THREE.Group();
      const nodeMatA = createGlowMaterial(pal.main, 0.92, true);
      const nodeMatB = createGlowMaterial(pal.sub, 0.92, true);
      const rungMat = createGlowMaterial('#ffffff', 0.75, true);
      for (let i = 0; i < 14; i++) {
        const y = i * 0.24 - 1.5;
        const a = i * 0.65;
        const nA = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), nodeMatA);
        nA.position.set(Math.cos(a) * 0.95, y, Math.sin(a) * 0.95);
        const nB = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), nodeMatB);
        nB.position.set(-Math.cos(a) * 0.95, y, -Math.sin(a) * 0.95);
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), rungMat);
        rung.position.y = y;
        rung.rotation.z = Math.PI / 2;
        rung.rotation.y = -a;
        dnaGroup.add(nA, nB, rung);
      }
      customGroup.add(dnaGroup);

      const adaptRings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const ar = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.35, 0.08, 8, 32),
          createGlowMaterial(i % 2 === 0 ? pal.main : pal.sub, 0.88, true),
        );
        customGroup.add(ar);
        adaptRings.push(ar);
      }

      const finishWave = new THREE.Mesh(
        new THREE.SphereGeometry(1.3, 20, 16),
        createGlowMaterial(pal.main, 0.85, true),
      );
      customGroup.add(finishWave);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        dnaGroup.visible = t >= 4.0 && t <= 22.0;
        dnaGroup.position.set(aPos.x, aPos.y + 1.45, aPos.z);
        dnaGroup.rotation.y = t * 3.8;

        adaptRings.forEach((ar, i) => {
          ar.visible = t >= 9.0 && t <= 22.5;
          ar.position.set(aPos.x, aPos.y + 1.15, aPos.z);
          ar.rotation.set(t * 2.5 + i, t * 3.0 - i, i * 0.8);
          ar.scale.setScalar(0.85 + Math.sin(t * 10 + i) * 0.14);
        });

        finishWave.visible = t >= 19.0 && t <= 22.5;
        finishWave.position.set(tPos.x, tPos.y + 1.2, tPos.z);
        finishWave.scale.setScalar(0.5 + p * 3.4);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 29. OLIVER SANTOS — JACKPOT DO DESTINO (23s, 25% — 2 golden dice + roulette + randomized comical props!)
    // ---------------------------------------------------------------------
    case 'oliver_jackpot': {
      // Randomized comical ricochet variation (0 = giant coin, 1 = billiard spheres, 2 = tumbling barrel)
      const comicVariant = Math.floor(Math.random() * 3);

      const diceMat = createCelMaterial('#facc15', gradientMap, { emissive: '#eab308', emissiveIntensity: 0.55 });
      const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), diceMat);
      const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), diceMat);
      addOutline(die1, 1.05);
      addOutline(die2, 1.05);
      customGroup.add(die1, die2);

      // Glowing golden energy roulette wheel behind Oliver (4-21s)
      const roulette = new THREE.Group();
      const rOuter = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 10, 40), createGlowMaterial('#facc15', 0.92, true));
      const rInner = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 8, 32), createGlowMaterial('#fef08a', 0.88, true));
      roulette.add(rOuter, rInner);
      for (let i = 0; i < 12; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 5.1, 0.06), createGlowMaterial(i % 2 === 0 ? '#facc15' : '#ef4444', 0.85, true));
        spoke.rotation.z = (i / 12) * Math.PI;
        roulette.add(spoke);
      }
      customGroup.add(roulette);

      // Comical ricochet prop
      const prop =
        comicVariant === 0
          ? new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.35, 20), diceMat)
          : comicVariant === 1
            ? new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 14), createCelMaterial('#ef4444', gradientMap, { emissive: '#facc15', emissiveIntensity: 0.45 }))
            : new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.0, 14), createCelMaterial('#b45309', gradientMap, { emissive: '#facc15', emissiveIntensity: 0.25 }));
      addOutline(prop, 1.05);
      customGroup.add(prop);

      const coinCount = qCount(56, 20);
      const coins = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.07, 10),
        createCelMaterial('#facc15', gradientMap, { emissive: '#eab308', emissiveIntensity: 0.65 }),
        coinCount,
      );
      customGroup.add(coins);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        const showDice = t < 9.0;
        die1.visible = showDice;
        die2.visible = showDice;
        if (showDice) {
          const settled = t >= 3.2;
          die1.position.set(aPos.x + forwardDir.x * 1.4 - rightDir.x * 0.65, settled ? 0.45 : 2.6 - Math.min(1, t / 3.2) * 2.15, aPos.z + forwardDir.z * 1.4 - rightDir.z * 0.65);
          die2.position.set(aPos.x + forwardDir.x * 1.4 + rightDir.x * 0.65, settled ? 0.45 : 2.9 - Math.min(1, t / 3.2) * 2.45, aPos.z + forwardDir.z * 1.4 + rightDir.z * 0.65);
          if (!settled) {
            die1.rotation.set(t * 9, t * 7, t * 5);
            die2.rotation.set(t * 8, t * 10, t * 6);
          } else {
            die1.rotation.set(0, 0.4, 0);
            die2.rotation.set(0, -0.3, 0);
          }
        }

        roulette.visible = t >= 4.0 && t <= 21.5;
        roulette.position.copy(aPos).addScaledVector(forwardDir, -1.2);
        roulette.position.y += 2.2;
        roulette.lookAt(tPos.x, 2.2, tPos.z);
        roulette.rotation.z = t * (t >= 15 ? 8 : 3.5);

        prop.visible = t >= 9.0 && t <= 21.2;
        if (prop.visible) {
          if (t < 15.0) {
            const bounce = Math.abs(Math.sin(t * 5.2));
            prop.position.set(tPos.x + Math.sin(t * 4.5) * 2.4, 0.9 + bounce * 3.2, tPos.z + Math.cos(t * 4.5) * 2.4);
          } else {
            prop.position.set(tPos.x, THREE.MathUtils.lerp(6.8, 1.0, Math.min(1, p * 1.45)), tPos.z);
          }
          prop.rotation.set(t * 6, t * 5, t * 4);
        }

        coins.visible = t >= 14.5;
        if (coins.visible) {
          for (let i = 0; i < coinCount; i++) {
            const a = (i / coinCount) * Math.PI * 2 * 2 + t * 3.2;
            const r = 1.1 + (i % 7) * 0.55;
            const y = 6.2 - ((t * 4.5 + i * 0.23) % 6.2);
            _dummy.position.set(tPos.x + Math.cos(a) * r, y, tPos.z + Math.sin(a) * r);
            _dummy.rotation.set(t * 6 + i, t * 5, i);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            coins.setMatrixAt(i, _dummy.matrix);
          }
          coins.instanceMatrix.needsUpdate = true;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 30. AKIRA MORETTI — ESTASE CRONOLÓGICA (24s, 25%)
    // ---------------------------------------------------------------------
    case 'akira_chrono': {
      // Giant golden clock behind Akira + frozen floating dust motes + suspended temporal impact echoes
      const clock = new THREE.Group();
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(4.3, 0.16, 10, 48),
        createGlowMaterial('#eab308', 0.92, true),
      );
      const innerRim = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.08, 8, 40),
        createGlowMaterial('#fef08a', 0.8, true),
      );
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.3, 0.08), createGlowMaterial('#fef08a', 0.95, true));
      hourHand.position.y = 1.1;
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.5, 0.08), createGlowMaterial('#ffffff', 0.95, true));
      minHand.position.y = 1.7;
      const hPivot = new THREE.Group();
      hPivot.add(hourHand);
      const mPivot = new THREE.Group();
      mPivot.add(minHand);
      clock.add(rim, innerRim, hPivot, mPivot);
      for (let i = 0; i < 12; i++) {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.06), createGlowMaterial('#fde047', 0.9, true));
        const a = (i / 12) * Math.PI * 2;
        tick.position.set(Math.sin(a) * 3.8, Math.cos(a) * 3.8, 0);
        tick.rotation.z = -a;
        clock.add(tick);
      }
      customGroup.add(clock);

      // Suspended golden impact echoes popping around frozen opponent during 9-19s, detonating at 19s!
      const impactEchoes: THREE.Mesh[] = [];
      for (let i = 0; i < 10; i++) {
        const echo = new THREE.Mesh(
          new THREE.TorusGeometry(0.65, 0.07, 8, 24),
          createGlowMaterial(i % 2 === 0 ? '#facc15' : '#ffffff', 0.92, true),
        );
        customGroup.add(echo);
        impactEchoes.push(echo);
      }

      const moteCount = qCount(50, 18);
      const frozenMotes = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.08, 0),
        createGlowMaterial('#fef08a', 0.78, true),
        moteCount,
      );
      for (let i = 0; i < moteCount; i++) {
        const a = (i / moteCount) * Math.PI * 2 * 3;
        const r = 1.2 + (i % 8) * 0.75;
        _dummy.position.set(midPoint.x + Math.cos(a) * r, 0.6 + (i % 7) * 0.65, midPoint.z + Math.sin(a) * r);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        frozenMotes.setMatrixAt(i, _dummy.matrix);
      }
      frozenMotes.instanceMatrix.needsUpdate = true;
      customGroup.add(frozenMotes);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        const timeFrozen = t >= 4.0 && t < 19.0;
        clock.visible = t >= 0.4 && t <= 22.8;
        clock.position.copy(aPos).addScaledVector(forwardDir, -1.8);
        clock.position.y = 3.2;
        clock.lookAt(tPos.x, 3.2, tPos.z);
        if (!timeFrozen) {
          hPivot.rotation.z = -t * 1.8;
          mPivot.rotation.z = -t * 12;
        }
        clock.scale.setScalar(t >= 19 ? 1 + p * 0.45 : 1);

        frozenMotes.visible = timeFrozen;

        impactEchoes.forEach((echo, i) => {
          const appearAt = 9.0 + i * 0.55;
          echo.visible = t >= appearAt && t <= 22.2;
          if (echo.visible) {
            const a = (i / 10) * Math.PI * 2;
            const r = t >= 19 ? 0.5 + p * 3.8 : 1.05;
            echo.position.set(tPos.x + Math.cos(a) * r, tPos.y + 0.8 + (i % 4) * 0.35, tPos.z + Math.sin(a) * r);
            echo.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
            echo.scale.setScalar(t >= 19 ? 1 + p * 2.2 : 0.9);
          }
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 31. LUKE — DESEJO DO FIM (28s, 30%/50%/70% — visual cosmic scale grows with level!)
    // ---------------------------------------------------------------------
    case 'luke_wish': {
      const tier = attackerLevel >= 50 ? 3 : attackerLevel >= 30 ? 2 : 1;

      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(1.7 + i * 0.85, 0.09, 10, 44),
          createGlowMaterial(i % 2 === 0 ? '#e879f9' : '#fef08a', 0.9, true),
        );
        customGroup.add(r);
        rings.push(r);
      }

      const wishOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.4, 2),
        createGlowMaterial('#ffffff', 0.92, true),
      );
      const wishShell = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 22, 18),
        createGlowMaterial('#e879f9', 0.55, true),
      );
      wishOrb.add(wishShell);
      customGroup.add(wishOrb);

      // Cosmic stars & distant planets scaling visually with Luke's level tier!
      const starCount = tier === 1 ? qCount(28, 12) : tier === 2 ? qCount(72, 24) : qCount(115, 36);
      const stars = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.09, 6, 4),
        createGlowMaterial('#fdf4ff', 0.9, true),
        starCount,
      );
      for (let i = 0; i < starCount; i++) {
        const a = (i * 2.3999) % (Math.PI * 2);
        const r = (tier === 1 ? 6.5 : 14) + (i % 6) * 2.2;
        const y = 1.5 + (i % 9) * 1.4;
        _dummy.position.set(midPoint.x + Math.cos(a) * r, y, midPoint.z + Math.sin(a) * r);
        _dummy.scale.setScalar(0.6 + (i % 4) * 0.4);
        _dummy.updateMatrix();
        stars.setMatrixAt(i, _dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      customGroup.add(stars);

      // Tier 3 (Lv.50+): distant celestial planetary distortions in the background!
      const planets: THREE.Mesh[] = [];
      if (tier >= 3) {
        const pConfigs = [
          { r: 2.2, color: '#a855f7', x: -13, y: 9.5, z: -12 },
          { r: 1.5, color: '#38bdf8', x: 14, y: 11, z: -10 },
          { r: 1.8, color: '#f472b6', x: 0, y: 13.5, z: -16 },
        ];
        for (const pc of pConfigs) {
          const pl = new THREE.Mesh(
            new THREE.SphereGeometry(pc.r, 18, 14),
            createCelMaterial(pc.color, gradientMap, { emissive: pc.color, emissiveIntensity: 0.45 }),
          );
          pl.position.set(midPoint.x + pc.x, pc.y, midPoint.z + pc.z);
          customGroup.add(pl);
          planets.push(pl);
        }
      }

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        const cosmicOn = t >= 4.0 && t <= 26.5;
        stars.visible = cosmicOn;
        stars.rotation.y = t * 0.12;
        planets.forEach((pl, idx) => {
          pl.visible = t >= 9.0 && t <= 26.5;
          pl.rotation.y = t * (0.25 + idx * 0.12);
        });

        rings.forEach((r, i) => {
          r.visible = cosmicOn;
          const cx = t >= 22 ? tPos.x : aPos.x;
          const cz = t >= 22 ? tPos.z : aPos.z;
          r.position.set(cx, 1.8, cz);
          r.rotation.set(t * (1.2 + i * 0.4), t * (1.4 - i * 0.3), i * 0.6);
          r.scale.setScalar(t >= 22 ? 0.6 + p * (2.2 + tier * 0.45) : 0.8 + tier * 0.15);
        });

        wishOrb.visible = t >= 15.0 && t <= 26.2;
        if (wishOrb.visible) {
          wishOrb.position.lerpVectors(aPos, tPos, t >= 22 ? Math.min(1, p * 1.45) : 0.2);
          wishOrb.position.y += 2.2;
          wishOrb.rotation.y = t * 4.5;
          wishOrb.scale.setScalar(t >= 22 ? 0.8 + p * (2.5 + tier * 0.5) : 0.4 + p * 0.8);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 32. BILL — FÚRIA DA ERA PRIMORDIAL (26s, 25% — Gorilla -> Rhino -> T-Rex VFX!)
    // ---------------------------------------------------------------------
    case 'bill_apex': {
      const stompRings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(1.4 + i * 0.95, 0.16, 8, 32),
          createGlowMaterial(i % 2 === 0 ? '#f59e0b' : '#ef4444', 0.88, true),
        );
        r.rotation.x = Math.PI / 2;
        customGroup.add(r);
        stompRings.push(r);
      }

      const chargeCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 5.4, 18, 1, true),
        createGlowMaterial('#fbbf24', 0.62, true),
      );
      chargeCone.rotation.x = Math.PI / 2;
      customGroup.add(chargeCone);

      const roarWaves: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const rw = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.65, 0.12, 8, 32),
          createGlowMaterial('#fde047', 0.86, true),
        );
        customGroup.add(rw);
        roarWaves.push(rw);
      }

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        // Gorilla shock stomps (4-9s) & T-Rex tail slam (19-23s)
        const showStomps = (t >= 4 && t < 9.2) || (t >= 19 && t < 23.2);
        stompRings.forEach((r, i) => {
          r.visible = showStomps;
          const pulse = ((t * 2.2 + i * 0.25) % 1);
          r.position.set(t >= 19 ? tPos.x : aPos.x, 0.22 + i * 0.14, t >= 19 ? tPos.z : aPos.z);
          r.scale.setScalar(0.5 + pulse * 2.4);
        });

        // Rhino charge dust cone (9-14s)
        chargeCone.visible = t >= 9 && t < 14.2;
        if (chargeCone.visible) {
          chargeCone.position.lerpVectors(aPos, tPos, 0.5);
          chargeCone.position.y = 1.3;
          chargeCone.lookAt(tPos.x, 1.3, tPos.z);
        }

        // T-Rex seismic roar shockwaves (14-21s)
        roarWaves.forEach((rw, i) => {
          rw.visible = t >= 14.2 && t <= 20.5;
          const wave = ((t * 2.6 + i * 0.2) % 1);
          rw.position.lerpVectors(aPos, tPos, wave);
          rw.position.y += 2.6 - wave * 0.9;
          rw.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          rw.scale.setScalar(0.7 + wave * 2.5 + p * 0.2);
        });
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 33. PROF. JACK — VAZIO ILIMITADO — COLISÃO ABSOLUTA (29s, 50%)
    // ---------------------------------------------------------------------
    case 'jack_hollow': {
      // Mugen barrier (0-4s) + Blue & Red orbs (8-19s) + Cosmic Unlimited Void dome (13-27s) + Hollow Purple beam (19-27s)
      const mugenDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 22, 18),
        createGlowMaterial('#38bdf8', 0.32, true, THREE.DoubleSide),
      );
      const blueOrb = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), createGlowMaterial('#38bdf8', 0.94, true));
      const redOrb = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), createGlowMaterial('#ef4444', 0.94, true));

      const voidDome = new THREE.Mesh(
        new THREE.SphereGeometry(26, 24, 18),
        new THREE.MeshBasicMaterial({ color: 0x050214, side: THREE.BackSide }),
      );
      const voidRing1 = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.28, 10, 48), createGlowMaterial('#60a5fa', 0.72, true));
      const voidRing2 = new THREE.Mesh(new THREE.TorusGeometry(12.5, 0.22, 10, 48), createGlowMaterial('#c084fc', 0.65, true));
      voidDome.add(voidRing1, voidRing2);

      const purpleOrb = new THREE.Mesh(new THREE.SphereGeometry(2.5, 24, 20), createGlowMaterial('#a855f7', 0.95, true));
      const purpleCore = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 16), createGlowMaterial('#ffffff', 0.92, true));
      purpleOrb.add(purpleCore);

      const purpleBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 2.6, 18, 20, 1, true),
        createGlowMaterial('#c084fc', 0.72, true),
      );
      purpleBeam.rotation.x = Math.PI / 2;

      customGroup.add(mugenDome, blueOrb, redOrb, voidDome, purpleOrb, purpleBeam);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        mugenDome.visible = t < 4.5;
        mugenDome.position.set(aPos.x, aPos.y + 1.15, aPos.z);
        mugenDome.scale.setScalar(1 + Math.sin(t * 14) * 0.05);

        voidDome.visible = t >= 13.0 && t <= 27.5;
        voidDome.position.set(midPoint.x, 2, midPoint.z);
        voidRing1.rotation.set(t * 0.4, t * 0.6, 0.3);
        voidRing2.rotation.set(-t * 0.3, t * 0.5, -0.4);

        const orbsOn = t >= 8.0 && t <= 24.0;
        blueOrb.visible = orbsOn;
        redOrb.visible = orbsOn;
        if (orbsOn) {
          const mergeP = t >= 19.0 ? THREE.MathUtils.clamp((t - 19.0) / 4.5, 0, 1) : 0;
          const sep = THREE.MathUtils.lerp(2.5, 0.04, mergeP);
          blueOrb.position.copy(aPos).addScaledVector(rightDir, -sep).add(new THREE.Vector3(0, 1.8, 0));
          redOrb.position.copy(aPos).addScaledVector(rightDir, sep).add(new THREE.Vector3(0, 1.8, 0));
          blueOrb.scale.setScalar(0.9 + Math.sin(t * 18) * 0.1);
          redOrb.scale.setScalar(0.9 + Math.cos(t * 18) * 0.1);
        }

        const firePurple = t >= 23.2 && t <= 27.4;
        purpleOrb.visible = firePurple;
        purpleBeam.visible = firePurple;
        if (firePurple) {
          _vA.copy(aPos).add(new THREE.Vector3(0, 1.65, 0));
          _vB.copy(tPos).add(new THREE.Vector3(0, 1.4, 0));
          purpleOrb.position.lerpVectors(_vA, _vB, Math.min(1, p * 1.45));
          purpleOrb.scale.setScalar(0.95 + p * 1.65);

          purpleBeam.position.lerpVectors(_vA, _vB, 0.55);
          purpleBeam.lookAt(_vB);
          purpleBeam.scale.set(0.9 + p * 0.9, 0.9 + p * 0.9, 1.25);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 34. LEE — OITAVO PORTÃO — GAI NOTURNO (26s, 25% — Green -> Blue -> Red + Red 3D Dragon!)
    // ---------------------------------------------------------------------
    case 'lee_nightguy': {
      const vaporRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.8, 0.22, 10, 36),
        createGlowMaterial('#22c55e', 0.86, true),
      );
      vaporRing.rotation.x = Math.PI / 2;
      customGroup.add(vaporRing);

      // Colossal Red 3D Dragon (Gai Noturno)
      const crimsonDragon = new THREE.Group();
      const dMat = createGlowMaterial('#ef4444', 0.92, true);
      const eyeMat = createGlowMaterial('#fef08a', 0.98, true);
      const head = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.4, 10), dMat);
      head.rotation.x = Math.PI / 2;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), eyeMat);
      eL.position.set(-0.45, 0.35, 0.45);
      const eR = eL.clone();
      eR.position.x = 0.45;
      crimsonDragon.add(head, eL, eR);
      const dSegs: THREE.Mesh[] = [];
      for (let i = 1; i <= 9; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22 - i * 0.085, 0.26, 8, 22), dMat);
        ring.position.z = -i * 0.95;
        crimsonDragon.add(ring);
        dSegs.push(ring);
      }
      customGroup.add(crimsonDragon);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        vaporRing.visible = t < 23.5;
        vaporRing.position.set(aPos.x, aPos.y + 0.35, aPos.z);
        vaporRing.rotation.z = t * 8;
        const vMat = vaporRing.material as THREE.MeshBasicMaterial;
        if (t < 4) vMat.color.set('#22c55e');
        else if (t < 9) vMat.color.set('#38bdf8');
        else vMat.color.set('#ef4444');
        vaporRing.scale.setScalar(0.9 + Math.sin(t * 14) * 0.18 + (t >= 9 ? 0.55 : 0));

        crimsonDragon.visible = t >= 13.8 && t <= 23.5;
        if (crimsonDragon.visible) {
          dSegs.forEach((s, i) => {
            s.position.x = Math.sin(t * 10 - i * 0.55) * 0.48;
            s.position.y = Math.cos(t * 8 - i * 0.55) * 0.35;
          });
          if (t < 19.0) {
            crimsonDragon.position.set(aPos.x, aPos.y + 2.2, aPos.z);
            crimsonDragon.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          } else {
            crimsonDragon.position.lerpVectors(aPos, tPos, Math.min(1, p * 1.45));
            crimsonDragon.position.y += 1.5;
            crimsonDragon.lookAt(tPos.x, tPos.y + 1.2, tPos.z);
          }
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 35. MALAKOR — CONTRA-ADAPTAÇÃO ABSOLUTA (29s, 60% — Dharma Wheel + enemy counter ring + Sword!)
    // ---------------------------------------------------------------------
    case 'malakor_dharma': {
      const counterColorMap: Record<PowerAdaptCategory, string> = {
        fire: '#f97316',
        ice: '#38bdf8',
        electric: '#facc15',
        physical: '#ef4444',
        speed: '#10b981',
        mental: '#c084fc',
        temporal: '#06b6d4',
        spatial: '#6366f1',
      };
      const counterColor = counterColorMap[enemyPowerCategory];

      const wheel = new THREE.Group();
      const goldMat = createCelMaterial('#f59e0b', gradientMap, { emissive: '#fbbf24', emissiveIntensity: 0.78 });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.22, 10, 36), goldMat);
      addOutline(rim, 1.04);
      wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.6, 8), goldMat);
        spoke.rotation.z = a;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), goldMat);
        orb.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0);
        wheel.add(spoke, orb);
      }
      customGroup.add(wheel);

      // Enemy power manifestation cage shattered upon adaptation (4-14s)
      const enemyPowerRing = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.2, 1),
        createGlowMaterial(counterColor, 0.65, true, THREE.DoubleSide),
      );
      customGroup.add(enemyPowerRing);

      // Sword of Extermination golden/black energy cross & detonation
      const slashCross = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.34, 0.4), createGlowMaterial('#fef08a', 0.94, true));
      s1.rotation.z = Math.PI / 4;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.34, 0.4), createCelMaterial('#090510', gradientMap, { emissive: '#f59e0b', emissiveIntensity: 1.1 }));
      s2.rotation.z = -Math.PI / 4;
      slashCross.add(s1, s2);
      customGroup.add(slashCross);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        wheel.visible = t >= 0.4 && t <= 28.0;
        wheel.position.set(aPos.x, aPos.y + (t >= 9 ? 4.4 : 3.2), aPos.z);
        wheel.rotation.x = Math.PI / 2;
        // Distinct 1/8th turns on adaptation pulses!
        wheel.rotation.z = t < 4 ? 0 : t < 14 ? Math.PI * 0.5 : t < 19 ? Math.PI : t * 2.2;

        enemyPowerRing.visible = t >= 4.0 && t <= 14.5;
        enemyPowerRing.position.set(aPos.x, aPos.y + 1.5, aPos.z);
        enemyPowerRing.rotation.set(t * 2, t * 3, 0);
        enemyPowerRing.scale.setScalar(t >= 12 ? 1 + (t - 12) * 1.4 : 1);

        slashCross.visible = t >= 23.0 && t <= 27.6;
        slashCross.position.set(tPos.x, tPos.y + 1.5, tPos.z);
        slashCross.lookAt(aPos.x, aPos.y + 1.5, aPos.z);
        slashCross.scale.setScalar(0.65 + p * 1.6);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 36. BRUTUS — IMPACTO DO TITÃ COLOSSAL (23s, 25%)
    // ---------------------------------------------------------------------
    case 'brutus_colossus': {
      const shockCones: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(1.5 + i * 1.1, 0.22, 8, 32),
          createGlowMaterial(i % 2 === 0 ? '#ef4444' : '#f97316', 0.88, true),
        );
        r.rotation.x = Math.PI / 2;
        customGroup.add(r);
        shockCones.push(r);
      }

      const slamPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 3.6, 7.5, 18, 1, true),
        createGlowMaterial('#fb923c', 0.65, true),
      );
      customGroup.add(slamPillar);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        shockCones.forEach((r, i) => {
          r.visible = t >= 4.0 && t <= 20.5;
          const pulse = ((t * 1.8 + i * 0.22) % 1);
          const cx = t >= 15 ? tPos.x : aPos.x;
          const cz = t >= 15 ? tPos.z : aPos.z;
          r.position.set(cx, 0.22 + i * 0.14, cz);
          r.scale.setScalar(t >= 15 ? 0.5 + p * (1.8 + i * 0.4) : 0.4 + pulse * 1.6);
        });
        slamPillar.visible = t >= 15.0 && t <= 20.2;
        slamPillar.position.set(tPos.x, 3.4, tPos.z);
        slamPillar.scale.set(0.6 + p * 1.5, 1, 0.6 + p * 1.5);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 37. LUCIO — TEMPESTADE DAS MIL PRESAS (22s, 25% — zigzag trails + giant energy jaws!)
    // ---------------------------------------------------------------------
    case 'lucio_fangs': {
      const zigzagTrails: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const zt = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 6.2),
          createGlowMaterial(i % 2 === 0 ? '#ef4444' : '#fb923c', 0.88, true),
        );
        customGroup.add(zt);
        zigzagTrails.push(zt);
      }

      const jaws = new THREE.Group();
      const fangMat = createCelMaterial('#1e1b4b', gradientMap, { emissive: '#dc2626', emissiveIntensity: 0.85 });
      for (let i = -4; i <= 4; i++) {
        const topFang = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.55, 8), fangMat);
        topFang.position.set(i * 0.48, 2.35, 0);
        topFang.rotation.x = Math.PI;
        addOutline(topFang, 1.05);
        const botFang = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.55, 8), fangMat);
        botFang.position.set(i * 0.48, -2.35, 0);
        addOutline(botFang, 1.05);
        jaws.add(topFang, botFang);
      }
      customGroup.add(jaws);

      addUpdater((t, _fxStage, p, _aPos, tPos) => {
        zigzagTrails.forEach((zt, i) => {
          zt.visible = t >= 4.0 && t <= 16.0;
          const a = (i / 8) * Math.PI * 2 + t * 8.5;
          zt.position.set(tPos.x + Math.cos(a) * 1.1, tPos.y + 1.0 + (i % 4) * 0.35, tPos.z + Math.sin(a) * 1.1);
          zt.rotation.set(i * 0.5, a, 0.45);
        });

        jaws.visible = t >= 15.0 && t <= 20.5;
        jaws.position.set(tPos.x, tPos.y + 1.4, tPos.z);
        const bite = t >= 16.2 ? THREE.MathUtils.lerp(1.2, 0.2, Math.min(1, p * 1.9)) : 1.2;
        jaws.scale.set(1.2, bite, 1.2);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 38. MORKAI — APOCALIPSE VOLTAICO (30s, 27% — Storm clouds + orange/purple voltaic beam from 4.5m Mega Kaiju!)
    // ---------------------------------------------------------------------
    case 'morkai_kaiju': {
      // Storm cloud ring overhead + crackling orange & neon-purple lightning bolts + colossal mouth beam
      const stormRing = new THREE.Mesh(
        new THREE.TorusGeometry(7.2, 1.4, 10, 32),
        createCelMaterial('#1e1b4b', gradientMap, { emissive: '#6d28d9', emissiveIntensity: 0.45, transparent: true, opacity: 0.82 }),
      );
      stormRing.rotation.x = Math.PI / 2;
      customGroup.add(stormRing);

      const bolts: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.22, 11.5, 6),
          createGlowMaterial(i % 2 === 0 ? '#f97316' : '#a855f7', 0.92, true),
        );
        customGroup.add(b);
        bolts.push(b);
      }

      const chargeOrb = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 20, 16),
        createGlowMaterial('#f97316', 0.92, true),
      );
      const chargeCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 16, 12),
        createGlowMaterial('#a855f7', 0.95, true),
      );
      chargeOrb.add(chargeCore);
      customGroup.add(chargeOrb);

      const voltaicBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 2.25, 18, 20, 1, true),
        createGlowMaterial('#f97316', 0.9, true),
      );
      voltaicBeam.rotation.x = Math.PI / 2;
      const beamPurple = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.45, 18, 16, 1, true),
        createGlowMaterial('#c084fc', 0.92, true),
      );
      const beamWhite = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.75, 18, 12, 1, true),
        createGlowMaterial('#fff7ed', 0.96, true),
      );
      voltaicBeam.add(beamPurple, beamWhite);
      customGroup.add(voltaicBeam);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        stormRing.visible = t >= 4.0 && t <= 28.0;
        stormRing.position.set(midPoint.x, 10.5, midPoint.z);
        stormRing.rotation.z = t * 0.7;

        bolts.forEach((b, i) => {
          b.visible = t >= 8.0 && t <= 27.5 && Math.sin(t * 22 + i * 3.1) > 0.15;
          const a = (i / 8) * Math.PI * 2 + t * 0.5;
          b.position.set(midPoint.x + Math.cos(a) * 5.2, 5.2, midPoint.z + Math.sin(a) * 5.2);
          b.rotation.z = Math.sin(t * 14 + i) * 0.18;
        });

        chargeOrb.visible = t >= 18.0 && t <= 23.4;
        if (chargeOrb.visible) {
          chargeOrb.position.copy(aPos).addScaledVector(forwardDir, 2.2);
          chargeOrb.position.y += 3.6;
          chargeOrb.scale.setScalar(0.4 + p * 1.15 + Math.sin(t * 24) * 0.1);
        }

        voltaicBeam.visible = t >= 22.8 && t <= 27.4;
        if (voltaicBeam.visible) {
          _vA.copy(aPos).addScaledVector(forwardDir, 1.8).setY(3.5);
          _vB.copy(tPos).setY(1.2);
          voltaicBeam.position.lerpVectors(_vA, _vB, 0.5);
          voltaicBeam.lookAt(_vB);
          const pulse = 1 + Math.sin(t * 30) * 0.14;
          voltaicBeam.scale.set(pulse * (0.85 + p * 0.75), pulse * (0.85 + p * 0.75), 1.3);
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 39. MISTUSHI — JULGAMENTO DOS DOIS PACTOS (29s, 25% — Demon & Angel silhouettes + dual sky spirits!)
    // ---------------------------------------------------------------------
    case 'mistushi_pact': {
      // Colossal Demon spirit silhouette (crimson) & Angel spirit silhouette (golden) in sky
      const demonSpirit = createCelHumanoidSilhouette('#dc2626', 0.65, gradientMap, true);
      demonSpirit.scale.setScalar(2.6);
      const angelSpirit = createCelHumanoidSilhouette('#fde047', 0.65, gradientMap, true);
      angelSpirit.scale.setScalar(2.6);
      const angelHalo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 28), createGlowMaterial('#fef08a', 0.95, true));
      angelHalo.rotation.x = Math.PI / 2;
      angelHalo.position.y = 1.95;
      angelSpirit.add(angelHalo);
      customGroup.add(demonSpirit, angelSpirit);

      const demonFlame = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.3, 12, 18, 1, true),
        createCelMaterial('#14050a', gradientMap, { emissive: '#dc2626', emissiveIntensity: 1.1, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      );
      const angelPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 2.4, 15, 18, 1, true),
        createGlowMaterial('#fef08a', 0.78, true),
      );
      const pactSigil = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.15, 8, 6),
        createGlowMaterial('#ef4444', 0.92, true),
      );
      pactSigil.rotation.x = Math.PI / 2;
      customGroup.add(demonFlame, angelPillar, pactSigil);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        const showDemon = t < 14.5 || (t >= 19.0 && t <= 27.5);
        const showAngel = t < 4.5 || (t >= 14.0 && t <= 27.5);

        demonSpirit.visible = showDemon;
        demonSpirit.position.copy(t >= 19 ? tPos : aPos).addScaledVector(rightDir, -3.4).setY(2.2);
        demonSpirit.lookAt(tPos.x, 1.5, tPos.z);

        angelSpirit.visible = showAngel;
        angelSpirit.position.copy(t >= 19 ? tPos : aPos).addScaledVector(rightDir, 3.4).setY(2.4);
        angelSpirit.lookAt(tPos.x, 1.5, tPos.z);

        pactSigil.visible = t >= 4.0 && t <= 27.5;
        pactSigil.position.set(tPos.x, 0.08, tPos.z);
        pactSigil.rotation.z = t * 2.4;
        (pactSigil.material as THREE.MeshBasicMaterial).color.set(t >= 14 ? '#fde047' : '#ef4444');

        demonFlame.visible = (t >= 4.0 && t <= 14.0) || (t >= 23.0 && t <= 27.2);
        demonFlame.position.set(t >= 23 ? tPos.x : aPos.x, 5.5, t >= 23 ? tPos.z : aPos.z);
        demonFlame.rotation.y = -t * 6;

        angelPillar.visible = t >= 14.0 && t <= 27.2;
        angelPillar.position.set(t >= 23 ? tPos.x : aPos.x, 7.2, t >= 23 ? tPos.z : aPos.z);
        angelPillar.scale.set(t >= 23 ? 0.8 + p * 1.4 : 0.75, 1, t >= 23 ? 0.8 + p * 1.4 : 0.75);
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 40. MAIKE — NHAR'ZUL — COLAPSO DIMENSIONAL (33s, 25% — Chains + Rift + Blades + Shattering Glass!)
    // ---------------------------------------------------------------------
    case 'maike_void':
    default: {
      // Purple dimensional chains binding opponent (4-15s) + giant dimensional rift (4-25s) + summoned void blades (20-25s) + shattering glass collapse (25-30s)
      const chains: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const ch = new THREE.Mesh(
          new THREE.TorusGeometry(2.3, 0.12, 8, 32),
          createGlowMaterial(i % 2 === 0 ? '#c084fc' : '#7c3aed', 0.9, true),
        );
        customGroup.add(ch);
        chains.push(ch);
      }

      const rift = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 3.6, 18),
        createGlowMaterial('#a855f7', 0.88, true, THREE.DoubleSide),
      );
      const riftCore = new THREE.Mesh(
        new THREE.CircleGeometry(2.8, 18),
        new THREE.MeshBasicMaterial({ color: 0x090214, side: THREE.DoubleSide }),
      );
      rift.add(riftCore);
      customGroup.add(rift);

      const voidBlades: THREE.Mesh[] = [];
      const bladeMat = createCelMaterial('#1e0836', gradientMap, { emissive: '#c084fc', emissiveIntensity: 1.05 });
      for (let i = 0; i < 6; i++) {
        const bl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.8, 4), bladeMat);
        bl.rotation.x = Math.PI;
        addOutline(bl, 1.05, 0x05010a);
        customGroup.add(bl);
        voidBlades.push(bl);
      }

      // Shattering dimensional glass shards (25-30s)
      const shardCount = qCount(72, 24);
      const glassShards = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.42, 1.35, 3),
        createGlowMaterial('#d8b4fe', 0.85, true, THREE.DoubleSide),
        shardCount,
      );
      customGroup.add(glassShards);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        chains.forEach((ch, i) => {
          ch.visible = t >= 4.0 && t <= 25.2;
          ch.position.set(tPos.x, tPos.y + 1.3, tPos.z);
          ch.rotation.set(t * 2.2 + i, t * 2.8, i * 0.7);
          ch.scale.setScalar(t >= 20 ? 0.8 : 1.25);
        });

        rift.visible = t >= 4.0 && t <= 26.0;
        rift.position.set(midPoint.x, 4.2, midPoint.z);
        rift.lookAt(aPos.x, 4.2, aPos.z);
        rift.rotation.z = t * 1.4;
        rift.scale.set(0.75 + Math.sin(t * 3) * 0.08, 1.45, 1);

        voidBlades.forEach((bl, i) => {
          bl.visible = t >= 20.0 && t <= 26.5;
          const a = (i / 6) * Math.PI * 2;
          const fall = t >= 24.0 ? THREE.MathUtils.clamp((t - 24.0) / 1.5, 0, 1) : 0;
          bl.position.set(tPos.x + Math.cos(a) * (1.8 - fall * 1.2), THREE.MathUtils.lerp(7.5, 1.4, fall), tPos.z + Math.sin(a) * (1.8 - fall * 1.2));
        });

        glassShards.visible = t >= 25.0 && t <= 30.2;
        if (glassShards.visible) {
          for (let i = 0; i < shardCount; i++) {
            const a = (i / shardCount) * Math.PI * 2 * 3;
            const elev = ((i % 7) - 3) * 0.5;
            const r = 1.2 + p * (4.5 + (i % 5) * 1.8);
            _dummy.position.set(tPos.x + Math.cos(a) * r, 2.2 + elev * r * 0.45, tPos.z + Math.sin(a) * r);
            _dummy.rotation.set(t * 5 + i, t * 4, i * 0.9);
            _dummy.scale.setScalar(Math.max(0.1, 1.2 - p * 0.8));
            _dummy.updateMatrix();
            glassShards.setMatrixAt(i, _dummy.matrix);
          }
          glassShards.instanceMatrix.needsUpdate = true;
        }
        if (attackerLevel < 10) {
          chains.forEach((c) => {
            c.visible = false;
          });
          rift.visible = false;
          voidBlades.forEach((b) => {
            b.visible = false;
          });
          glassShards.visible = false;
        }
      });
      break;
    }

    // ---------------------------------------------------------------------
    // 41. VX (JONATHAN) — SOBERANIA ELEMENTAL: COLAPSO ABSOLUTO (20s, 25% em 4 estágios)
    // 0-2s Prep | 2-6s Fogo (5%) | 6-10s Terra (6%) | 10-14s Ar (5%) | 14-19s Água (9%) | 19-20s Final
    // ---------------------------------------------------------------------
    case 'vx_elements': {
      // Stage 1 (2-6s): Giant flame stream + fiery detonation sphere
      const fireJet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 1.55, 8.2, 16, 1, true),
        createGlowMaterial('#ff521b', 0.88, true),
      );
      fireJet.rotation.x = Math.PI / 2;
      const fireCore = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 18, 14),
        createCelMaterial('#ffbd2e', gradientMap, {
          emissive: '#ff3d00',
          emissiveIntensity: 1.6,
          transparent: true,
          opacity: 0.85,
        }),
      );
      customGroup.add(fireJet, fireCore);

      // Stage 2 (6-10s): 14 erupting giant tectonic stone spikes + flying boulders
      const spikeGeo = new THREE.ConeGeometry(0.46, 3.8, 6);
      const spikeMat = createCelMaterial('#6b4c32', gradientMap, {
        emissive: '#92400e',
        emissiveIntensity: 0.25,
      });
      const earthSpikes = new THREE.InstancedMesh(spikeGeo, spikeMat, 14);
      customGroup.add(earthSpikes);

      // Stage 3 (10-14s): Towering spiraling wind tornado capturing enemy
      const tornadoGroup = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const tRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.75 + i * 0.32, 0.1, 8, 28),
          createGlowMaterial(i % 2 === 0 ? '#e0f2fe' : '#94a3b8', 0.72, true),
        );
        tRing.rotation.x = Math.PI / 2;
        tRing.position.y = i * 0.68;
        tornadoGroup.add(tRing);
      }
      customGroup.add(tornadoGroup);

      // Stage 4 (14-19s): Massive pressurized hydro jet + huge water blast dome
      const hydroJet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.85, 9.0, 18, 1, true),
        createGlowMaterial('#0ea5e9', 0.9, true),
      );
      hydroJet.rotation.x = Math.PI / 2;
      const hydroDome = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 22, 16),
        createCelMaterial('#7dd3fc', gradientMap, {
          emissive: '#0284c7',
          emissiveIntensity: 1.35,
          transparent: true,
          opacity: 0.78,
        }),
      );
      const hydroRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.28, 10, 36),
        createGlowMaterial('#e0f2fe', 0.92, true),
      );
      hydroRing.rotation.x = Math.PI / 2;
      customGroup.add(hydroJet, hydroDome, hydroRing);

      addUpdater((t, _fxStage, p, aPos, tPos) => {
        // Stage 1: Fire (2-6s)
        const fireOn = t >= 2.0 && t < 6.4;
        fireJet.visible = fireOn;
        fireCore.visible = fireOn;
        if (fireOn) {
          const fp = THREE.MathUtils.clamp((t - 2.0) / 4.0, 0, 1);
          fireJet.position.lerpVectors(aPos, tPos, 0.5);
          fireJet.position.y += 1.25;
          fireJet.lookAt(tPos.x, tPos.y + 1.25, tPos.z);
          fireJet.scale.set(0.8 + fp * 0.7, 0.8 + fp * 0.7, 0.4 + Math.min(1, fp * 1.4));

          fireCore.position.set(tPos.x, tPos.y + 1.25, tPos.z);
          fireCore.rotation.y = t * 5;
          fireCore.scale.setScalar(0.5 + fp * 1.9);
        }

        // Stage 2: Earth (6-10.3s)
        const earthOn = t >= 6.0 && t < 10.4;
        earthSpikes.visible = earthOn;
        if (earthOn) {
          const ep = THREE.MathUtils.clamp((t - 6.0) / 4.0, 0, 1);
          for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2;
            const ringR = i < 6 ? 1.15 : 2.55;
            const rise = Math.min(1, ep * 2.2 - (i % 4) * 0.14);
            _dummy.position.set(
              tPos.x + Math.cos(ang) * ringR,
              -1.6 + Math.max(0, rise) * 3.1,
              tPos.z + Math.sin(ang) * ringR,
            );
            _dummy.rotation.set(Math.sin(ang) * 0.25, ang, Math.cos(ang) * 0.25);
            _dummy.scale.set(1, 0.75 + (i % 3) * 0.35, 1);
            _dummy.updateMatrix();
            earthSpikes.setMatrixAt(i, _dummy.matrix);
          }
          earthSpikes.instanceMatrix.needsUpdate = true;
        }

        // Stage 3: Air Tornado (10-14.3s)
        const airOn = t >= 10.0 && t < 14.3;
        tornadoGroup.visible = airOn;
        if (airOn) {
          const ap = THREE.MathUtils.clamp((t - 10.0) / 4.0, 0, 1);
          tornadoGroup.position.set(tPos.x, 0.15, tPos.z);
          tornadoGroup.rotation.y = t * 14.5;
          tornadoGroup.scale.setScalar(0.65 + Math.sin(ap * Math.PI) * 0.65);
        }

        // Stage 4: Water Pressurized Slam & Explosion (14-19.2s)
        const waterOn = t >= 14.0 && t < 19.2;
        hydroJet.visible = waterOn && t < 18.2;
        hydroDome.visible = waterOn && t >= 15.6;
        hydroRing.visible = waterOn && t >= 16.0;
        if (waterOn) {
          const wp = THREE.MathUtils.clamp((t - 14.0) / 5.0, 0, 1);
          hydroJet.position.lerpVectors(aPos, tPos, 0.5);
          hydroJet.position.y += 1.8 * (1 - wp * 0.45);
          hydroJet.lookAt(tPos.x, tPos.y + 0.9, tPos.z);
          hydroJet.scale.set(0.9 + wp * 0.9, 0.9 + wp * 0.9, 1.15);

          hydroDome.position.set(tPos.x, 0.75, tPos.z);
          hydroDome.rotation.y = -t * 4.5;
          hydroDome.scale.setScalar(0.45 + Math.max(0, wp - 0.3) * 3.4);

          hydroRing.position.set(tPos.x, 0.2, tPos.z);
          hydroRing.scale.setScalar(0.6 + p * 2.8);
        }
      });
      break;
    }

    // =========================================================================
    // ULTIMATE 2 (DESPERTAR DE EMERGÊNCIA) BESPOKE 3D SET PIECES
    // =========================================================================
    case 'u2_pedro_rupture': {
      // Two opposing metallic orbital masses + crackling blue electromagnetic rings + crushing core
      const metalMat = createCelMaterial('#334155', gradientMap, {
        emissive: '#38bdf8',
        emissiveIntensity: 0.7,
      });
      const leftMass = new THREE.Group();
      const rightMass = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45 + (i % 3) * 0.18, 0),
          metalMat,
        );
        const a = (i / 8) * Math.PI * 2;
        shard.position.set(Math.cos(a) * 1.1, Math.sin(a * 2) * 0.65, Math.sin(a) * 1.1);
        (i % 2 === 0 ? leftMass : rightMass).add(shard);
      }
      const emRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.12, 8, 36),
        createGlowMaterial('#38bdf8', 0.9, true),
      );
      const emRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.1, 8, 36),
        createGlowMaterial('#818cf8', 0.82, true),
      );
      emRing1.rotation.x = Math.PI / 2;
      emRing2.rotation.x = Math.PI / 3;
      const crushSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 20, 14),
        createGlowMaterial('#60a5fa', 0.85, true),
      );
      customGroup.add(leftMass, rightMass, emRing1, emRing2, crushSphere);

      addUpdater((t, _fxStage, _p, _aPos, tPos) => {
        const gather = THREE.MathUtils.clamp((t - 3.0) / 7.0, 0, 1);
        const crush = THREE.MathUtils.clamp((t - 14.0) / 4.2, 0, 1);
        const sep = THREE.MathUtils.lerp(4.8, 0.35, crush);
        leftMass.visible = t >= 3.0 && t < 21.0;
        rightMass.visible = t >= 3.0 && t < 21.0;
        leftMass.position.set(tPos.x - sep, 1.8 + Math.sin(t * 3) * 0.3, tPos.z);
        rightMass.position.set(tPos.x + sep, 1.8 - Math.sin(t * 3) * 0.3, tPos.z);
        leftMass.rotation.set(t * 2.5, t * 3.8, 0);
        rightMass.rotation.set(-t * 2.5, -t * 3.8, 0);
        leftMass.scale.setScalar(0.35 + gather * 0.95);
        rightMass.scale.setScalar(0.35 + gather * 0.95);

        emRing1.visible = t >= 3.0 && t < 21.0;
        emRing2.visible = t >= 6.0 && t < 21.0;
        emRing1.position.set(tPos.x, 1.6, tPos.z);
        emRing2.position.set(tPos.x, 1.8, tPos.z);
        emRing1.rotation.z = t * 5.2;
        emRing2.rotation.y = -t * 4.4;
        emRing1.scale.setScalar(0.6 + gather * 1.1);

        crushSphere.visible = t >= 17.6 && t < 21.2;
        if (crushSphere.visible) {
          const cp = (t - 17.6) / 3.6;
          crushSphere.position.set(tPos.x, 1.4, tPos.z);
          crushSphere.scale.setScalar(0.4 + Math.sin(cp * Math.PI) * 2.8);
        }
      });
      break;
    }

    case 'u2_william_tomb': {
      // Dark shadow pool + grasping spikes + towering Shadow Colossus silhouette behind William
      const shadowPool = new THREE.Mesh(
        new THREE.CircleGeometry(6.8, 32),
        createGlowMaterial('#3b0764', 0.78, false),
      );
      shadowPool.rotation.x = -Math.PI / 2;
      shadowPool.position.y = 0.06;

      const shadowColossus = new THREE.Group();
      const colMat = createCelMaterial('#090514', gradientMap, {
        emissive: '#7e22ce',
        emissiveIntensity: 0.65,
      });
      const colTorso = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.2, 7), colMat);
      colTorso.position.y = 2.4;
      const colHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), colMat);
      colHead.position.y = 4.6;
      const colEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), createGlowMaterial('#e879f9', 1, true));
      const colEyeR = colEyeL.clone();
      colEyeL.position.set(-0.26, 4.65, 0.58);
      colEyeR.position.set(0.26, 4.65, 0.58);
      shadowColossus.add(colTorso, colHead, colEyeL, colEyeR);

      const spikeGeo = new THREE.ConeGeometry(0.28, 2.8, 5);
      const spikes = new THREE.InstancedMesh(spikeGeo, colMat, 12);
      const voidImplosion = new THREE.Mesh(
        new THREE.SphereGeometry(2.0, 18, 14),
        createGlowMaterial('#9333ea', 0.85, true),
      );
      customGroup.add(shadowPool, shadowColossus, spikes, voidImplosion);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        shadowPool.visible = t >= 2.5 && t < 21.2;
        shadowPool.position.set((aPos.x + tPos.x) * 0.5, 0.06, (aPos.z + tPos.z) * 0.5);
        shadowPool.scale.setScalar(THREE.MathUtils.clamp((t - 2.5) / 4.0, 0.1, 1.35));

        shadowColossus.visible = t >= 9.5 && t < 21.0;
        if (shadowColossus.visible) {
          const rise = THREE.MathUtils.clamp((t - 9.5) / 3.0, 0.1, 1);
          shadowColossus.position.set(aPos.x, -1.8 + rise * 1.8, aPos.z);
          shadowColossus.lookAt(tPos.x, 0, tPos.z);
          shadowColossus.scale.setScalar(0.5 + rise * 0.75);
        }

        spikes.visible = t >= 5.5 && t < 20.5;
        if (spikes.visible) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + t * 0.35;
            const r = t >= 17.5 ? 0.6 : 1.7;
            _dummy.position.set(tPos.x + Math.cos(a) * r, 0.9, tPos.z + Math.sin(a) * r);
            _dummy.rotation.set(Math.sin(a) * 0.35, a, Math.cos(a) * 0.35);
            _dummy.scale.setScalar(0.8 + Math.sin(t * 6 + i) * 0.25);
            _dummy.updateMatrix();
            spikes.setMatrixAt(i, _dummy.matrix);
          }
          spikes.instanceMatrix.needsUpdate = true;
        }

        voidImplosion.visible = t >= 17.8 && t < 21.2;
        if (voidImplosion.visible) {
          const vp = (t - 17.8) / 3.4;
          voidImplosion.position.set(tPos.x, 1.3, tPos.z);
          voidImplosion.scale.setScalar(0.5 + Math.sin(vp * Math.PI) * 2.6);
        }
      });
      break;
    }

    case 'u2_clark_colossus': {
      // Torn arena boulder + crimson shock cones + seismic blast dome
      const boulder = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.55, 0),
        createCelMaterial('#57534e', gradientMap, { emissive: '#dc2626', emissiveIntensity: 0.25 }),
      );
      const shockCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 4.2, 16, 1, true),
        createGlowMaterial('#ef4444', 0.75, true),
      );
      shockCone.rotation.x = Math.PI / 2;
      const blastRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.26, 8, 32),
        createGlowMaterial('#fbbf24', 0.9, true),
      );
      blastRing.rotation.x = Math.PI / 2;
      customGroup.add(boulder, shockCone, blastRing);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        boulder.visible = t >= 10.0 && t < 18.4;
        if (boulder.visible) {
          const throwP = THREE.MathUtils.clamp((t - 12.2) / 5.5, 0, 1);
          boulder.position.lerpVectors(
            aPos.clone().setY(3.1),
            tPos.clone().setY(1.2),
            throwP * throwP,
          );
          boulder.rotation.set(t * 4.5, t * 3.1, 0);
        }
        shockCone.visible = (t >= 3.0 && t < 10.0) || (t >= 17.5 && t < 21.0);
        if (shockCone.visible) {
          shockCone.position.lerpVectors(aPos, tPos, 0.55).setY(1.4);
          shockCone.lookAt(tPos.x, 1.4, tPos.z);
          shockCone.scale.setScalar(0.8 + Math.sin(t * 14) * 0.2);
        }
        blastRing.visible = t >= 17.8 && t < 21.2;
        if (blastRing.visible) {
          const bp = (t - 17.8) / 3.4;
          blastRing.position.set(tPos.x, 0.25, tPos.z);
          blastRing.scale.setScalar(0.5 + bp * 3.6);
        }
      });
      break;
    }

    case 'u2_helena_zero': {
      // Frozen arena mirror + 16 crystal spikes + colossal ice prism shattering at impact
      const iceFloor = new THREE.Mesh(
        new THREE.CircleGeometry(7.2, 32),
        createGlowMaterial('#38bdf8', 0.52, true),
      );
      iceFloor.rotation.x = -Math.PI / 2;
      iceFloor.position.y = 0.05;

      const iceMat = createCelMaterial('#bae6fd', gradientMap, {
        emissive: '#0ea5e9',
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.84,
      });
      const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 3.2, 6), iceMat, 16);
      const giantPrism = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), iceMat);
      customGroup.add(iceFloor, spikes, giantPrism);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        iceFloor.visible = t >= 2.5 && t < 21.2;
        iceFloor.position.set((aPos.x + tPos.x) * 0.5, 0.05, (aPos.z + tPos.z) * 0.5);
        iceFloor.scale.setScalar(THREE.MathUtils.clamp((t - 2.5) / 3.5, 0.1, 1.35));

        spikes.visible = t >= 6.0 && t < 20.8;
        if (spikes.visible) {
          const sp = THREE.MathUtils.clamp((t - 6.0) / 3.5, 0, 1);
          const shatter = t >= 18.0 ? (t - 18.0) * 5.2 : 0;
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const r = (i % 2 === 0 ? 1.8 : 3.2) + shatter;
            _dummy.position.set(tPos.x + Math.cos(a) * r, -1.2 + sp * 2.4 + shatter * 0.4, tPos.z + Math.sin(a) * r);
            _dummy.rotation.set(Math.sin(a) * 0.25 + shatter, a, Math.cos(a) * 0.25);
            _dummy.scale.setScalar(Math.max(0.1, 1 - shatter * 0.12));
            _dummy.updateMatrix();
            spikes.setMatrixAt(i, _dummy.matrix);
          }
          spikes.instanceMatrix.needsUpdate = true;
        }

        giantPrism.visible = t >= 13.5 && t < 18.4;
        if (giantPrism.visible) {
          const gp = THREE.MathUtils.clamp((t - 13.5) / 2.2, 0.1, 1);
          giantPrism.position.set(tPos.x, 1.5, tPos.z);
          giantPrism.rotation.y = t * 1.4;
          giantPrism.scale.set(gp * 0.9, gp * 1.45, gp * 0.9);
        }
      });
      break;
    }

    case 'u2_luke_judgment': {
      // 30s Infinite white dimension + radiant spatial rifts + colossal descending white sphere
      const whiteDome = new THREE.Mesh(
        new THREE.SphereGeometry(18, 20, 14),
        createGlowMaterial('#f8fafc', 0.32, false),
      );
      whiteDome.material.side = THREE.BackSide;

      const judgmentSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 24, 16),
        createCelMaterial('#ffffff', gradientMap, {
          emissive: '#f0abfc',
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.92,
        }),
      );
      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.18, 10, 40),
        createGlowMaterial('#e879f9', 0.95, true),
      );
      const riftRing = new THREE.Mesh(
        new THREE.TorusGeometry(5.2, 0.14, 10, 40),
        createGlowMaterial('#ffffff', 0.85, true),
      );
      haloRing.rotation.x = Math.PI / 2;
      customGroup.add(whiteDome, judgmentSphere, haloRing, riftRing);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        whiteDome.visible = t >= 9.0 && t < 29.0;
        whiteDome.position.set((aPos.x + tPos.x) * 0.5, 2, (aPos.z + tPos.z) * 0.5);

        judgmentSphere.visible = t >= 14.5 && t < 28.5;
        if (judgmentSphere.visible) {
          const charge = THREE.MathUtils.clamp((t - 14.5) / 7.5, 0.2, 1.45);
          const drop = THREE.MathUtils.clamp((t - 22.0) / 3.8, 0, 1);
          judgmentSphere.position.set(tPos.x, THREE.MathUtils.lerp(7.5, 1.3, drop * drop), tPos.z);
          judgmentSphere.scale.setScalar(charge + drop * 0.95);
          judgmentSphere.rotation.y = t * 2.5;
        }

        haloRing.visible = t >= 12.0 && t < 28.8;
        haloRing.position.set(tPos.x, 1.6, tPos.z);
        haloRing.rotation.z = t * 3.8;
        haloRing.scale.setScalar(0.7 + Math.sin(t * 2.4) * 0.25);

        riftRing.visible = t >= 9.5 && t < 28.8;
        riftRing.position.set(tPos.x, 2.8, tPos.z);
        riftRing.rotation.set(t * 1.4, t * 2.1, t * 0.9);
      });
      break;
    }

    case 'u2_bill_alpha': {
      // Primal 4-beast shockwave rings + volcanic T-Rex finale burst
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.24, 8, 32),
        createGlowMaterial('#f59e0b', 0.88, true),
      );
      ringA.rotation.x = Math.PI / 2;
      const magmaDome = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 18, 14),
        createGlowMaterial('#ef4444', 0.82, true),
      );
      customGroup.add(ringA, magmaDome);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        ringA.visible = t >= 3.0 && t < 21.0;
        ringA.position.set(t >= 14 ? tPos.x : aPos.x, 0.22, t >= 14 ? tPos.z : aPos.z);
        ringA.scale.setScalar(0.8 + ((t * 1.8) % 2.4));
        magmaDome.visible = t >= 17.5 && t < 21.2;
        if (magmaDome.visible) {
          const mp = (t - 17.5) / 3.7;
          magmaDome.position.set(tPos.x, 1.1, tPos.z);
          magmaDome.scale.setScalar(0.5 + Math.sin(mp * Math.PI) * 2.5);
        }
      });
      break;
    }

    case 'u2_jack_horizon': {
      // Concentric azure-violet gravitational rings + event horizon singularity sphere
      const horizonCore = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 22, 16),
        createCelMaterial('#1e1b4b', gradientMap, {
          emissive: '#a855f7',
          emissiveIntensity: 1.5,
        }),
      );
      const blueRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.1, 0.16, 10, 38),
        createGlowMaterial('#38bdf8', 0.92, true),
      );
      const violetRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.14, 10, 38),
        createGlowMaterial('#c084fc', 0.88, true),
      );
      customGroup.add(horizonCore, blueRing, violetRing);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        const show = t >= 6.0 && t < 21.2;
        horizonCore.visible = show;
        blueRing.visible = t >= 3.0 && t < 21.2;
        violetRing.visible = show;
        if (show) {
          const travel = THREE.MathUtils.clamp((t - 15.5) / 2.8, 0, 1);
          const pos = _vA.lerpVectors(aPos.clone().setY(2.2), tPos.clone().setY(1.4), travel);
          horizonCore.position.copy(pos);
          const s = t >= 17.8 ? 1.4 + Math.sin(((t - 17.8) / 3.4) * Math.PI) * 2.4 : 0.65 + (t - 6.0) * 0.08;
          horizonCore.scale.setScalar(s);
          blueRing.position.copy(pos);
          violetRing.position.copy(pos);
          blueRing.rotation.set(t * 2.6, t * 1.9, 0);
          violetRing.rotation.set(-t * 2.1, 0, t * 2.8);
        } else if (blueRing.visible) {
          blueRing.position.set(aPos.x, 1.5, aPos.z);
          blueRing.rotation.y = t * 4;
        }
      });
      break;
    }

    case 'u2_lee_ascension': {
      // Crimson spiraling 8th-gate aura dragon vortex + meteor dive blast
      const vortex = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(0.9 + i * 0.28, 0.12, 8, 28),
          createGlowMaterial(i % 2 === 0 ? '#ef4444' : '#f97316', 0.85, true),
        );
        r.rotation.x = Math.PI / 2;
        r.position.y = i * 0.55;
        vortex.add(r);
      }
      const diveSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.0, 18, 14),
        createGlowMaterial('#dc2626', 0.88, true),
      );
      customGroup.add(vortex, diveSphere);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        vortex.visible = t >= 6.0 && t < 20.8;
        if (vortex.visible) {
          vortex.position.set(aPos.x, 0.15, aPos.z);
          vortex.rotation.y = t * 15;
        }
        diveSphere.visible = t >= 17.2 && t < 21.2;
        if (diveSphere.visible) {
          const dp = (t - 17.2) / 4.0;
          diveSphere.position.set(tPos.x, 1.2, tPos.z);
          diveSphere.scale.setScalar(0.6 + Math.sin(dp * Math.PI) * 2.7);
        }
      });
      break;
    }

    case 'u2_malakor_extinction': {
      // 30s Apocalyptic crimson fissures + golden Dharma halo + dark extinction pillar
      const dharmaRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.6, 0.2, 10, 40),
        createGlowMaterial('#facc15', 0.92, true),
      );
      dharmaRing.rotation.x = Math.PI / 2;
      const extinctionPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 3.1, 14, 18, 1, true),
        createGlowMaterial('#dc2626', 0.86, true),
      );
      const darkCore = new THREE.Mesh(
        new THREE.SphereGeometry(2.4, 20, 14),
        createCelMaterial('#18181b', gradientMap, { emissive: '#ef4444', emissiveIntensity: 1.4 }),
      );
      customGroup.add(dharmaRing, extinctionPillar, darkCore);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        dharmaRing.visible = t >= 3.0 && t < 29.0;
        dharmaRing.position.set(aPos.x, 4.4, aPos.z);
        dharmaRing.rotation.z = t * 2.2;

        extinctionPillar.visible = t >= 23.0 && t < 29.0;
        if (extinctionPillar.visible) {
          extinctionPillar.position.set(tPos.x, 7.0, tPos.z);
          extinctionPillar.rotation.y = t * 6.5;
          const ep = THREE.MathUtils.clamp((t - 23.0) / 3.0, 0.2, 1.5);
          extinctionPillar.scale.set(ep, 1, ep);
        }

        darkCore.visible = t >= 21.5 && t < 29.0;
        if (darkCore.visible) {
          darkCore.position.set(tPos.x, 1.5, tPos.z);
          darkCore.scale.setScalar(0.6 + Math.sin(t * 4) * 0.25 + (t >= 25 ? 1.4 : 0));
        }
      });
      break;
    }

    case 'u2_brutus_destruction': {
      // Triple seismic ground-shattering domes
      const dome1 = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        createGlowMaterial('#ea580c', 0.78, true),
      );
      const shockRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.28, 8, 32),
        createGlowMaterial('#fbbf24', 0.9, true),
      );
      shockRing.rotation.x = Math.PI / 2;
      customGroup.add(dome1, shockRing);

      addUpdater((t, _fxStage, _p, _aPos, tPos) => {
        const hit = t >= 10.0 && t < 21.2;
        dome1.visible = hit;
        shockRing.visible = hit;
        if (hit) {
          const pulse = t >= 17.8 ? 1.8 + ((t - 17.8) * 1.4) : 0.6 + ((t * 1.4) % 1.4);
          dome1.position.set(tPos.x, 0.05, tPos.z);
          dome1.scale.setScalar(pulse);
          shockRing.position.set(tPos.x, 0.2, tPos.z);
          shockRing.scale.setScalar(pulse * 1.25);
        }
      });
      break;
    }

    case 'u2_morkai_apocalypse': {
      // High-voltage orange-purple storm pillars + colossal Mega Kaiju breath plasma beam
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 2.0, 10.0, 18, 1, true),
        createGlowMaterial('#a855f7', 0.9, true),
      );
      beam.rotation.x = Math.PI / 2;
      const beamCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.9, 10.2, 14, 1, true),
        createGlowMaterial('#fb923c', 0.95, true),
      );
      beamCore.rotation.x = Math.PI / 2;
      const stormRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.2, 8, 36),
        createGlowMaterial('#c084fc', 0.85, true),
      );
      stormRing.rotation.x = Math.PI / 2;
      customGroup.add(beam, beamCore, stormRing);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        const firing = t >= 16.5 && t < 21.2;
        beam.visible = firing;
        beamCore.visible = firing;
        if (firing) {
          beam.position.lerpVectors(aPos, tPos, 0.5).setY(2.2);
          beam.lookAt(tPos.x, 1.3, tPos.z);
          beamCore.position.copy(beam.position);
          beamCore.quaternion.copy(beam.quaternion);
          const s = 0.8 + Math.sin(t * 22) * 0.2;
          beam.scale.set(s, s, 1);
          beamCore.scale.set(s, s, 1);
        }
        stormRing.visible = t >= 3.0 && t < 21.2;
        stormRing.position.set(tPos.x, 0.25, tPos.z);
        stormRing.rotation.z = t * 5;
        stormRing.scale.setScalar(0.8 + Math.sin(t * 6) * 0.35 + (firing ? 0.9 : 0));
      });
      break;
    }

    case 'u2_mistushi_eclipse': {
      // Dual Demon (crimson) & Angel (gold) orbiting spirit projections converging in radiant eclipse beam
      const demonSpirit = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        createGlowMaterial('#dc2626', 0.9, true),
      );
      const angelSpirit = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        createGlowMaterial('#fde047', 0.92, true),
      );
      const eclipseRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.22, 10, 36),
        createGlowMaterial('#f59e0b', 0.92, true),
      );
      eclipseRing.rotation.x = Math.PI / 2;
      const eclipseCore = new THREE.Mesh(
        new THREE.SphereGeometry(2.3, 20, 14),
        createGlowMaterial('#fef08a', 0.86, true),
      );
      customGroup.add(demonSpirit, angelSpirit, eclipseRing, eclipseCore);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        const showSpirits = t >= 3.0 && t < 20.8;
        demonSpirit.visible = showSpirits;
        angelSpirit.visible = t >= 10.0 && t < 20.8;
        if (showSpirits) {
          const converge = THREE.MathUtils.clamp((t - 15.0) / 3.2, 0, 1);
          const center = _vA.lerpVectors(aPos, tPos, converge);
          const r = THREE.MathUtils.lerp(2.2, 0.3, converge);
          demonSpirit.position.set(center.x + Math.cos(t * 4) * r, 2.2, center.z + Math.sin(t * 4) * r);
          angelSpirit.position.set(center.x - Math.cos(t * 4) * r, 2.2, center.z - Math.sin(t * 4) * r);
          demonSpirit.rotation.y = t * 5;
          angelSpirit.rotation.y = -t * 5;
        }
        eclipseRing.visible = t >= 14.0 && t < 21.2;
        eclipseRing.position.set(tPos.x, 1.4, tPos.z);
        eclipseRing.rotation.z = t * 4.5;
        eclipseCore.visible = t >= 17.8 && t < 21.2;
        if (eclipseCore.visible) {
          const ep = (t - 17.8) / 3.4;
          eclipseCore.position.set(tPos.x, 1.4, tPos.z);
          eclipseCore.scale.setScalar(0.5 + Math.sin(ep * Math.PI) * 2.5);
        }
      });
      break;
    }

    case 'u2_maike_abyss': {
      // Lv.<10: agile cyan-white martial impact rings (no Void); Lv.10+: dark abyssal gravity well + crushing implosion
      const isDimensional = attackerLevel >= 10;
      const mainRing = new THREE.Mesh(
        new THREE.TorusGeometry(isDimensional ? 3.8 : 2.4, 0.22, 10, 36),
        createGlowMaterial(isDimensional ? '#818cf8' : '#38bdf8', 0.9, true),
      );
      mainRing.rotation.x = Math.PI / 2;
      const coreSphere = new THREE.Mesh(
        new THREE.SphereGeometry(isDimensional ? 2.4 : 1.7, 20, 14),
        createGlowMaterial(isDimensional ? '#312e81' : '#e0f2fe', 0.88, true),
      );
      customGroup.add(mainRing, coreSphere);

      addUpdater((t, _fxStage, _p, _aPos, tPos) => {
        mainRing.visible = t >= 5.5 && t < 21.2;
        mainRing.position.set(tPos.x, isDimensional ? 1.5 : 0.25, tPos.z);
        mainRing.rotation.z = t * 4.2;
        mainRing.scale.setScalar(0.75 + Math.sin(t * 5) * 0.25 + (t >= 17.8 ? 1.2 : 0));

        coreSphere.visible = t >= 17.6 && t < 21.2;
        if (coreSphere.visible) {
          const cp = (t - 17.6) / 3.6;
          coreSphere.position.set(tPos.x, 1.3, tPos.z);
          coreSphere.scale.setScalar(0.45 + Math.sin(cp * Math.PI) * (isDimensional ? 2.8 : 2.0));
        }
      });
      break;
    }

    case 'u2_vx_cataclysm': {
      // 4 distinct orbiting elemental spheres (Fire, Earth, Air, Water) -> Earth pillars + Water vortex -> Unified 4-element vortex!
      const elemColors = ['#ff521b', '#b45309', '#e0f2fe', '#0ea5e9'];
      const orbs = elemColors.map((hex) =>
        new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 14, 12),
          createGlowMaterial(hex, 0.94, true),
        ),
      );
      const earthPillars = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.42, 3.5, 6),
        createCelMaterial('#78350f', gradientMap, { emissive: '#b45309', emissiveIntensity: 0.3 }),
        10,
      );
      const cataclysmVortex = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.3, 0.14, 8, 30),
          createGlowMaterial(elemColors[i % 4], 0.85, true),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = i * 0.55;
        cataclysmVortex.add(ring);
      }
      customGroup.add(...orbs, earthPillars, cataclysmVortex);

      addUpdater((t, _fxStage, _p, aPos, tPos) => {
        // 4 orbiting elemental spheres (3-18s)
        const showOrbs = t >= 2.8 && t < 18.6;
        const converge = THREE.MathUtils.clamp((t - 14.0) / 3.8, 0, 1);
        const center = _vA.lerpVectors(aPos, tPos, converge);
        const orbR = THREE.MathUtils.lerp(2.1, 0.45, converge);
        orbs.forEach((orb, idx) => {
          orb.visible = showOrbs;
          if (showOrbs) {
            const ang = t * 4.2 + (idx / 4) * Math.PI * 2;
            orb.position.set(
              center.x + Math.cos(ang) * orbR,
              1.9 + Math.sin(t * 5 + idx) * 0.35,
              center.z + Math.sin(ang) * orbR,
            );
            orb.scale.setScalar(0.85 + converge * 0.65);
          }
        });

        // Earth pillars erupting around target (10-15s)
        earthPillars.visible = t >= 9.8 && t < 16.0;
        if (earthPillars.visible) {
          const ep = THREE.MathUtils.clamp((t - 9.8) / 2.5, 0, 1);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            _dummy.position.set(tPos.x + Math.cos(a) * 2.1, -1.4 + ep * 2.8, tPos.z + Math.sin(a) * 2.1);
            _dummy.rotation.set(Math.sin(a) * 0.2, a, Math.cos(a) * 0.2);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            earthPillars.setMatrixAt(i, _dummy.matrix);
          }
          earthPillars.instanceMatrix.needsUpdate = true;
        }

        // Unified 4-element cataclysmic vortex (14-21.2s)
        cataclysmVortex.visible = t >= 13.8 && t < 21.2;
        if (cataclysmVortex.visible) {
          const vp = THREE.MathUtils.clamp((t - 13.8) / 3.2, 0.25, 1.35);
          cataclysmVortex.position.set(tPos.x, 0.15, tPos.z);
          cataclysmVortex.rotation.y = t * 14;
          cataclysmVortex.scale.setScalar(vp);
        }
      });
      break;
    }
  }

  // Main per-frame update function
  const update = (
    elapsed: number,
    phase: UltimatePhaseCue,
    phaseProgress: number,
    attackerPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    rawDt: number,
  ) => {
    const fxStage = phase.fxStage;

    // Update dynamic lights
    keyLight.position.set(attackerPos.x, attackerPos.y + 3.2, attackerPos.z);
    keyLight.intensity = 2.8 + fxStage * 0.9 + Math.sin(elapsed * 12) * 0.4;

    // Aura ring & vertical chakra/energy pillar around attacker
    auraRing.position.set(attackerPos.x, attackerPos.y + 0.14, attackerPos.z);
    auraRing.rotation.z = elapsed * 4.2;
    const auraScale = 0.85 + fxStage * 0.16 + Math.sin(elapsed * 10) * 0.08;
    auraRing.scale.setScalar(auraScale);

    auraPillar.visible = fxStage >= 1 && fxStage <= 3;
    if (auraPillar.visible) {
      auraPillar.position.set(attackerPos.x, attackerPos.y + 3.1, attackerPos.z);
      auraPillar.rotation.y = elapsed * 3.5;
    }

    // Camera-attached anime speed-lines during rush/impact
    const highSpeed =
      phase.camera === 'rush_action' ||
      phase.camera === 'launch_track' ||
      phase.camera === 'impact_detonation';
    speedLines.visible = highSpeed;
    if (highSpeed) {
      speedLines.position.copy(cameraPos);
      speedLines.lookAt(targetPos.x, targetPos.y + 1.2, targetPos.z);
      speedLines.rotation.z = elapsed * 3.0;
    }

    // Impact crater, shockwaves, detonation flash & flying debris
    const impactAge = elapsed - def.impactTime;
    const showImpact = impactAge >= -0.05;
    crater.root.visible = showImpact;
    if (showImpact) {
      const tImp = Math.max(0, impactAge);
      crater.root.position.set(targetPos.x, 0, targetPos.z);

      // Expanding primary & secondary shockwave rings
      const ringScale = 1 + tImp * 6.5;
      crater.ring.scale.set(ringScale, ringScale, 1);
      (crater.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - tImp * 0.65);

      const ring2Scale = 1 + tImp * 5.0;
      crater.ring2.scale.setScalar(ring2Scale);
      crater.ring2.rotation.y = elapsed * 3;
      (crater.ring2.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - tImp * 0.6);

      // Flash detonation core sphere
      const flashS = Math.max(0.01, (1 + tImp * 7.5) * Math.max(0, 1 - tImp * 0.9));
      crater.flashSphere.visible = tImp < 1.15;
      crater.flashSphere.scale.setScalar(flashS);
      (crater.flashSphere.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.92 - tImp * 0.85);

      impactLight.position.set(targetPos.x, targetPos.y + 2.4, targetPos.z);
      impactLight.intensity = Math.max(0, 9.0 * (1 - tImp * 0.55));

      // Flying rubble with ballistic gravity
      for (let i = 0; i < crater.debrisSeeds.length; i++) {
        const s = crater.debrisSeeds[i];
        const dist = s.speed * tImp;
        const y = Math.max(0.12, 0.4 + s.up * tImp - 6.8 * tImp * tImp);
        _dummy.position.set(Math.cos(s.angle) * dist, y, Math.sin(s.angle) * dist);
        _dummy.rotation.set(s.rot * tImp, s.rot * 0.7 * tImp, 0);
        _dummy.scale.setScalar(s.scale * Math.max(0.15, 1 - tImp * 0.25));
        _dummy.updateMatrix();
        crater.debris.setMatrixAt(i, _dummy.matrix);
      }
      crater.debris.instanceMatrix.needsUpdate = true;
    } else {
      impactLight.intensity = 0;
    }

    // Run character-specific 3D set-piece updater
    for (let i = 0; i < customUpdaters.length; i++) {
      customUpdaters[i](elapsed, fxStage, phaseProgress, attackerPos, targetPos, rawDt);
    }
  };

  // Strict GPU disposal when cutscene completes or skips
  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          if (mat && !disposedMats.has(mat)) {
            disposedMats.add(mat);
            const map = (mat as THREE.MeshBasicMaterial).map;
            if (map && map !== gradientMap) map.dispose();
            mat.dispose();
          }
        });
      }
    });
    gradientMap.dispose();
  };

  return { group, update, dispose };
}
