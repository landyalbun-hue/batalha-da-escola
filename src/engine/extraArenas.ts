import * as THREE from 'three';
import { ArenaTextureSet, applyPS1Material } from './ps1Textures';
import type { ArenaProp, ArenaZone, BuiltArena, PropKind } from './arenaBuilder';
import {
  buildDetailedAcademySchool,
  buildDetailedCar,
  buildDetailedHouse,
  buildDetailedTree,
  buildIslandHorizonBackdrop,
  createBannerTexture,
  PngCrowdPlacement,
  populatePngCrowd,
} from './arenaScenery';

export type PropHelperFn = (
  group: THREE.Group,
  props: ArenaProp[],
  zones: ArenaZone[],
  textures: ArenaTextureSet,
  id: string,
  kind: PropKind,
  x: number,
  z: number,
) => void;

export type DisposeGroupFn = (group: THREE.Group) => void;

/**
 * ============================================================================
 * INSANE UPGRADED ARENA: SUPER TORNEIO (MEGA-COLISEU CELESTIAL NEXUS)
 * - Octagonal Obsidian & Gold Championship Stage with pulsing circuit rings
 * - Colossal Floating Celestial Holographic Halos + Spinning Nexus Crown
 * - 4 Towering Energy Obelisks firing vertical plasma pillars into the night sky
 * - Sweeping volumetric laser searchlights + Orbiting 3D Broadcast Camera Drones
 * - Giant Glowing Jumbotron ("SUPER TORNEIO NEXUS") + Twin Side Screens
 * - 3-Tiered Mega-Grandstands packed with 200+ Expressive PNG Crowd Spectators!
 * ============================================================================
 */
export function buildInsaneSuperTorneioArena(
  textures: ArenaTextureSet,
  createPropHelper: PropHelperFn,
  disposeArenaGroup: DisposeGroupFn,
): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -11.5, maxX: 11.5, minZ: -7.2, maxZ: 7.2 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const extraTextures: THREE.Texture[] = [];

  const obsidianMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#0d1324', roughness: 0.52, metalness: 0.48, flatShading: true }),
  );
  const deckMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      map: textures.tournamentFloor,
      roughness: 0.48,
      metalness: 0.28,
      flatShading: true,
    }),
  );
  const royalGoldMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.38,
      roughness: 0.24,
      metalness: 0.88,
      flatShading: true,
    }),
  );
  const royalPurpleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#581c87',
      emissive: '#3b0764',
      emissiveIntensity: 0.35,
      roughness: 0.42,
      metalness: 0.55,
      flatShading: true,
    }),
  );
  const bleacherMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: textures.bleacherConcrete,
      color: '#1e293b',
      roughness: 0.86,
      flatShading: true,
    }),
  );
  const energyCyanMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const energyMagentaMat = new THREE.MeshBasicMaterial({ color: '#e879f9' });
  const energyGoldMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

  // Outer colossal abyss floor with glowing concentric arena power grid
  const pitFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: '#050814', roughness: 0.92, metalness: 0.12 }),
  );
  pitFloor.rotation.x = -Math.PI / 2;
  pitFloor.position.y = -1.6;
  group.add(pitFloor);

  const outerPowerRing = new THREE.Mesh(
    new THREE.RingGeometry(15.5, 16.4, 32),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.42 }),
  );
  outerPowerRing.rotation.x = -Math.PI / 2;
  outerPowerRing.position.y = -1.45;
  group.add(outerPowerRing);

  // Monumental Stepped Golden-Obsidian Championship Plinth
  const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(27.8, 0.9, 19.2), royalPurpleMat);
  lowerPlinth.position.y = -1.15;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.85, 17.6), obsidianMat);
  plinth.position.y = -0.525;
  const combatDeck = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.1, 16.0), deckMat);
  combatDeck.position.y = -0.05;
  combatDeck.receiveShadow = true;
  group.add(lowerPlinth, plinth, combatDeck);

  // Glowing Golden & Cyan Double Perimeter Curbs
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.24, 0.55), royalGoldMat);
  curbN.position.set(0, 0.02, -8.28);
  const curbS = curbN.clone();
  curbS.position.z = 8.28;
  const curbW = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 16.0), royalGoldMat);
  curbW.position.set(-12.6, 0.02, 0);
  const curbE = curbW.clone();
  curbE.position.x = 12.6;
  const neonEdgeN = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.08, 0.14), energyCyanMat);
  neonEdgeN.position.set(0, 0.16, -8.28);
  const neonEdgeS = neonEdgeN.clone();
  neonEdgeS.position.z = 8.28;
  group.add(curbN, curbS, curbW, curbE, neonEdgeN, neonEdgeS);

  // Radiant Multi-Ring Holographic Floor Emblem (zero flicker with polygonOffset!)
  const superRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.95, 32),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  superRingOuter.rotation.x = -Math.PI / 2;
  superRingOuter.position.y = 0.016;

  const superRingMid = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 2.8, 8),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  superRingMid.rotation.x = -Math.PI / 2;
  superRingMid.position.y = 0.02;

  const superRingCore = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 6),
    new THREE.MeshBasicMaterial({
      color: '#e879f9',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  superRingCore.rotation.x = -Math.PI / 2;
  superRingCore.position.y = 0.024;
  group.add(superRingOuter, superRingMid, superRingCore);

  // 4 Towering Dragon-Horn Energy Obelisks with Spinning Halos & Sky Plasma Beams!
  const spinningRings: THREE.Mesh[] = [];
  const plasmaBeams: THREE.Mesh[] = [];
  const obeliskCoords: [number, number, boolean][] = [
    [-13.0, -8.5, true],
    [13.0, -8.5, true],
    [-13.0, 8.5, false],
    [13.0, 8.5, false],
  ];
  obeliskCoords.forEach(([ox, oz, isBack], idx) => {
    const h = isBack ? 8.2 : 1.7;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, h, 1.45), obsidianMat);
    base.position.set(ox, h * 0.5, oz);
    const goldBand1 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.36, 1.62), royalGoldMat);
    goldBand1.position.set(ox, h - 0.35, oz);
    const goldBand2 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 1.62), royalGoldMat);
    goldBand2.position.set(ox, h * 0.45, oz);
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(isBack ? 0.92 : 0.42, 0),
      idx % 2 === 0 ? energyGoldMat : energyCyanMat,
    );
    crystal.position.set(ox, h + (isBack ? 1.25 : 0.52), oz);
    group.add(base, goldBand1, goldBand2, crystal);

    if (isBack) {
      // Swept dragon-horn fins on the giant back pylons
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 5), royalGoldMat);
        horn.position.set(ox + s * 0.95, h + 0.55, oz);
        horn.rotation.z = -s * 0.42;
        group.add(horn);
      }

      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 6, 20), energyCyanMat);
      halo.position.set(ox, h + 1.25, oz);
      group.add(halo);
      spinningRings.push(halo);

      // Vertical plasma beam shooting straight up into the sky!
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.52, 28, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? '#38bdf8' : '#e879f9',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.set(ox, h + 15.2, oz);
      group.add(beam);
      plasmaBeams.push(beam);
    }
  });

  // COLOSSAL FLOATING CELESTIAL HOLOGRAPHIC HALO ASSEMBLY OVERHEAD!
  const skyCrownGroup = new THREE.Group();
  skyCrownGroup.position.set(0, 19.5, -6.5);
  const haloRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(11.5, 0.18, 6, 36),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.72 }),
  );
  haloRing1.rotation.x = Math.PI / 2;
  const haloRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(8.2, 0.14, 6, 28),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.78 }),
  );
  haloRing2.rotation.x = Math.PI / 2 + 0.22;
  const haloRing3 = new THREE.Mesh(
    new THREE.TorusGeometry(5.2, 0.12, 6, 24),
    new THREE.MeshBasicMaterial({ color: '#e879f9', transparent: true, opacity: 0.76 }),
  );
  haloRing3.rotation.x = Math.PI / 2 - 0.24;
  const celestialCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 0), royalGoldMat);
  skyCrownGroup.add(haloRing1, haloRing2, haloRing3, celestialCore);
  group.add(skyCrownGroup);

  // Sweeping Stadium Volumetric Laser Spotlights
  const laserBeams: THREE.Mesh[] = [];
  const laserPositions: [number, number, string][] = [
    [-22, -20, '#38bdf8'],
    [-8, -24, '#facc15'],
    [8, -24, '#e879f9'],
    [22, -20, '#38bdf8'],
  ];
  for (const [lx, lz, lcol] of laserPositions) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 34, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: lcol,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    cone.position.set(lx, 17, lz);
    cone.rotation.z = lx < 0 ? -0.35 : 0.35;
    group.add(cone);
    laserBeams.push(cone);
  }

  // Colossal Curved Mega-Jumbotron Arch with Crisp Nexus Banner Texture
  const megaTex = createBannerTexture('SUPER TORNEIO NEXUS', 'FINAL SUPREMA · COLISEU CELESTIAL', '#facc15', '#0a0f24');
  const sideTex = createBannerTexture('AO VIVO · NEXUS TV', 'ARENA DOS DESPERTOS', '#38bdf8', '#140c29');
  extraTextures.push(megaTex, sideTex);

  const archL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 18.0, 1.4), royalGoldMat);
  archL.position.set(-14.5, 8.0, -24.2);
  const archR = archL.clone();
  archR.position.x = 14.5;
  const archHeader = new THREE.Mesh(new THREE.BoxGeometry(31.2, 4.4, 1.5), obsidianMat);
  archHeader.position.set(0, 15.6, -24.2);
  const archTrimTop = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.45, 1.75), royalGoldMat);
  archTrimTop.position.set(0, 17.9, -24.2);
  const megaScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(25.0, 3.6),
    new THREE.MeshBasicMaterial({ map: megaTex }),
  );
  megaScreen.position.set(0, 15.6, -23.35);
  group.add(archL, archR, archHeader, archTrimTop, megaScreen);

  // Twin Angled Side Holographic Jumbotrons
  for (const side of [-1, 1] as const) {
    const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.2, 0.6), obsidianMat);
    sideFrame.position.set(side * 24.5, 13.4, -14.5);
    sideFrame.rotation.y = side * -0.58;
    const sideScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 2.5),
      new THREE.MeshBasicMaterial({ map: sideTex }),
    );
    sideScreen.position.set(side * 24.15, 13.4, -14.15);
    sideScreen.rotation.y = side * -0.58;
    group.add(sideFrame, sideScreen);
  }

  // Orbiting 3D Broadcast Camera Drones with Glowing Red Recording LEDs
  const drones: THREE.Group[] = [];
  for (let d = 0; d < 2; d++) {
    const drone = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), obsidianMat);
    hull.scale.set(1.3, 0.7, 1.0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 6, 14), energyCyanMat);
    ring.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 8), royalGoldMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.55;
    const recLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    recLed.position.set(0.32, 0.22, 0.4);
    drone.add(hull, ring, lens, recLed);
    group.add(drone);
    drones.push(drone);
  }

  // Massive Multi-Tiered Grandstands Packed with Expressive PNG Crowd Spectators!
  const seats: PngCrowdPlacement[] = [];
  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Back Mega Grandstand (7 rows!)
  for (let row = 0; row < 7; row++) {
    const ty = 0.35 + row * 1.18;
    const tz = -11.6 - row * 1.55;
    const step = new THREE.Mesh(new THREE.BoxGeometry(36.0, 1.18, 1.5), bleacherMat);
    step.position.set(0, ty - 0.59, tz);
    group.add(step);

    if (row === 3) {
      // Glowing VIP tier trim bar
      const tierGlow = new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.16, 0.18), energyGoldMat);
      tierGlow.position.set(0, ty + 0.04, tz + 0.78);
      group.add(tierGlow);
    }

    for (let x = -16.2; x <= 16.2; x += 1.48) {
      if (rand() < 0.05) continue;
      seats.push({
        x: x + (rand() - 0.5) * 0.24,
        y: ty,
        z: tz + (rand() - 0.5) * 0.18,
        yaw: (rand() - 0.5) * 0.18,
        phase: rand() * Math.PI * 2,
        scale: 0.96 + rand() * 0.18,
        variant: Math.floor(rand() * 10),
      });
    }
  }

  // Left & Right Towering Side Grandstands (5 rows each!)
  for (const side of [-1, 1] as const) {
    for (let row = 0; row < 5; row++) {
      const ty = 0.35 + row * 1.18;
      const tx = side * (16.4 + row * 1.52);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.18, 21.5), bleacherMat);
      step.position.set(tx, ty - 0.59, -1.2);
      group.add(step);

      for (let z = -10.0; z <= 7.8; z += 1.58) {
        if (rand() < 0.08) continue;
        seats.push({
          x: tx + (rand() - 0.5) * 0.18,
          y: ty,
          z: z + (rand() - 0.5) * 0.22,
          yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
          phase: rand() * Math.PI * 2,
          scale: 0.94 + rand() * 0.18,
          variant: Math.floor(rand() * 10),
        });
      }
    }
  }

  const pngCrowd = populatePngCrowd(seats, { baseWidth: 1.12, baseHeight: 1.66 });
  group.add(pngCrowd.group);

  // Outer Stadium Rib Arches & Distant Neon Metropolis Skyline beyond the Coliseum Bowl!
  for (let i = -3; i <= 3; i++) {
    const ang = (i / 4) * 1.05;
    const rx = Math.sin(ang) * 32;
    const rz = -Math.cos(ang) * 28 - 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.2, 22, 1.8), royalPurpleMat);
    rib.position.set(rx, 9, rz);
    rib.rotation.y = -ang;
    rib.rotation.x = 0.22;
    group.add(rib);
  }

  // Rising celebratory stadium energy sparks behind the mega-coliseum
  const sparkCount = 24;
  const sparks: { mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; offset: number }[] = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.28, 0);
  const sparkColors = [energyGoldMat, energyCyanMat, energyMagentaMat];
  for (let i = 0; i < sparkCount; i++) {
    const sm = new THREE.Mesh(sparkGeo, sparkColors[i % sparkColors.length]);
    const bx = -24 + (i / sparkCount) * 48;
    const bz = -24 - (i % 3) * 3.5;
    sm.position.set(bx, 6 + (i % 7) * 2.2, bz);
    group.add(sm);
    sparks.push({ mesh: sm, baseX: bx, baseZ: bz, speed: 1.8 + (i % 4) * 0.65, offset: i * 1.3 });
  }

  // Dramatic golden + cyan + magenta stadium lighting
  const goldSpot1 = new THREE.PointLight('#fde68a', 32, 52, 1.2);
  goldSpot1.position.set(-9, 13, -6);
  const cyanSpot2 = new THREE.PointLight('#bae6fd', 26, 52, 1.2);
  cyanSpot2.position.set(9, 13, 4);
  group.add(goldSpot1, cyanSpot2);
  lampLights.push(goldSpot1, cyanSpot2);

  zones.push({ id: 'super_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 8.0 });
  createPropHelper(group, props, zones, textures, 'st_crystal_1', 'crystal_pylon', -9.6, -5.8);
  createPropHelper(group, props, zones, textures, 'st_crystal_2', 'crystal_pylon', 9.6, -5.8);
  createPropHelper(group, props, zones, textures, 'st_barrel_1', 'metal_barrel', -9.4, 5.4);
  createPropHelper(group, props, zones, textures, 'st_barrel_2', 'metal_barrel', 9.4, 5.4);

  return {
    id: 'super_torneio',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#070b1e',
    fogDensity: 0.0085,
    update: (dt, elapsed, excitement) => {
      pngCrowd.update(dt, elapsed, excitement);
      superRingMid.rotation.z = elapsed * 0.65;
      superRingCore.rotation.z = -elapsed * 1.15;

      // Celestial overhead crown rotation
      haloRing1.rotation.z = elapsed * 0.35;
      haloRing2.rotation.z = -elapsed * 0.58;
      haloRing3.rotation.z = elapsed * 0.92;
      celestialCore.rotation.y = elapsed * 1.6;
      celestialCore.position.y = Math.sin(elapsed * 2.2) * 0.45;

      for (let i = 0; i < spinningRings.length; i++) {
        spinningRings[i].rotation.y = elapsed * (i % 2 === 0 ? 2.4 : -2.4);
        spinningRings[i].rotation.x = Math.sin(elapsed * 1.7 + i) * 0.55;
      }
      for (let i = 0; i < plasmaBeams.length; i++) {
        const pulse = 0.88 + Math.sin(elapsed * 6.5 + i * 1.5) * 0.16 + excitement * 0.35;
        plasmaBeams[i].scale.set(pulse, 1, pulse);
      }
      for (let i = 0; i < laserBeams.length; i++) {
        const sweepSpeed = 0.9 + excitement * 1.4;
        laserBeams[i].rotation.z = Math.sin(elapsed * sweepSpeed + i * 1.6) * 0.52;
      }
      for (let i = 0; i < drones.length; i++) {
        const ang = elapsed * (i === 0 ? 0.42 : -0.38) + i * Math.PI;
        drones[i].position.set(Math.cos(ang) * 14.5, 9.2 + Math.sin(elapsed * 2 + i) * 0.7, Math.sin(ang) * 9.5 - 2.0);
        drones[i].lookAt(0, 1.5, 0);
      }
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const yLoop = ((elapsed * sp.speed + sp.offset) % 16) + 5.5;
        sp.mesh.position.set(sp.baseX + Math.sin(elapsed * 2 + sp.offset) * 0.8, yLoop, sp.baseZ);
        sp.mesh.rotation.y = elapsed * 3.0;
      }
      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = 24 + excitement * 10 + Math.sin(elapsed * 4.2 + i) * 2.2;
      }
    },
    dispose: () => {
      pngCrowd.dispose();
      extraTextures.forEach((t) => t.dispose());
      disposeArenaGroup(group);
    },
  };
}

/**
 * ============================================================================
 * NEW ARENA 11: CAMPO DE TREINAMENTO (DENTRO DA ESCOLA — ACADEMIA NEXUS)
 * High-tech indoor Nexus Academy training arena with reinforced combat mat,
 * vaulted skylight roof, holographic telemetry wall, target dummies, weapon
 * racks, and a 2nd-floor observation gallery packed with PNG student spectators!
 * ============================================================================
 */
export function buildCampoTreinamentoArena(
  textures: ArenaTextureSet,
  createPropHelper: PropHelperFn,
  disposeArenaGroup: DisposeGroupFn,
): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.8, maxX: 10.8, minZ: -6.8, maxZ: 6.8 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];
  const extraTextures: THREE.Texture[] = [];

  const floorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      map: textures.tournamentFloor,
      roughness: 0.65,
      metalness: 0.16,
      flatShading: true,
    }),
  );
  const navyWallMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.28, flatShading: true }),
  );
  const lightPanelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.68, metalness: 0.14, flatShading: true }),
  );
  const purpleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#581c87', roughness: 0.55, metalness: 0.25, flatShading: true }),
  );
  const steelMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72, flatShading: true }),
  );
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const skylightMat = new THREE.MeshBasicMaterial({ color: '#bae6fd' });

  // Reinforced indoor training hall floor
  const outerFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), navyWallMat);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.06;
  group.add(outerFloor);

  const matDeck = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.12, 15.2), floorMat);
  matDeck.position.y = -0.06;
  matDeck.receiveShadow = true;
  group.add(matDeck);

  // Glowing cyan tactical combat boundary lines + Nexus center training circle
  const lineMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.48, 28), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.016;
  const innerCircle = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.35, 6),
    new THREE.MeshBasicMaterial({
      color: '#a855f7',
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  innerCircle.rotation.x = -Math.PI / 2;
  innerCircle.position.y = 0.02;
  group.add(centerCircle, innerCircle);

  // Perimeter glowing boundary strips
  for (const sz of [-7.35, 7.35]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(22.8, 0.22), lineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.015, sz);
    group.add(strip);
  }

  // Indoor Hall Walls (Back, Left, Right) with Nexus purple accents & white acoustic panels
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 15, 0.8), navyWallMat);
  backWall.position.set(0, 7.5, -12.8);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 15, 26), navyWallMat);
  leftWall.position.set(-16.2, 7.5, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = 16.2;
  group.add(backWall, leftWall, rightWall);

  // Decorative white/purple architectural wall ribs
  for (let x = -13; x <= 13; x += 5.2) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.7, 14.5, 0.9), lightPanelMat);
    rib.position.set(x, 7.25, -12.3);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 13.5, 0.14), cyanGlowMat);
    strip.position.set(x, 7.25, -11.8);
    group.add(rib, strip);
  }

  // 2nd-Floor Indoor Observation Gallery Balcony (Back + Left + Right) with glass railing!
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.7,
  });

  const backBalcony = new THREE.Mesh(new THREE.BoxGeometry(31.6, 0.55, 3.2), lightPanelMat);
  backBalcony.position.set(0, 4.4, -10.9);
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(31.4, 1.05, 0.1), glassRailMat);
  backGlass.position.set(0, 5.2, -9.35);
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(31.6, 0.12, 0.16), steelMat);
  backRail.position.set(0, 5.75, -9.35);
  group.add(backBalcony, backGlass, backRail);

  for (const side of [-1, 1] as const) {
    const sideBalc = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 19.5), lightPanelMat);
    sideBalc.position.set(side * 14.4, 4.4, -0.5);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 19.2), glassRailMat);
    sideGlass.position.set(side * 12.95, 5.2, -0.5);
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 19.4), steelMat);
    sideRail.position.set(side * 12.95, 5.75, -0.5);
    group.add(sideBalc, sideGlass, sideRail);
  }

  // Expressive PNG Student Spectators watching from the 2nd-floor School Observation Gallery!
  const gallerySeats: PngCrowdPlacement[] = [];
  for (let x = -11.5; x <= 11.5; x += 2.15) {
    gallerySeats.push({
      x,
      y: 4.68,
      z: -10.35,
      yaw: 0,
      scale: 0.96,
      phase: x * 0.7,
      variant: Math.abs(Math.round(x * 3)) % 10,
    });
  }
  for (const side of [-1, 1] as const) {
    for (let z = -7.2; z <= 6.2; z += 2.4) {
      gallerySeats.push({
        x: side * 14.0,
        y: 4.68,
        z,
        yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
        scale: 0.95,
        phase: z * 0.9 + side,
        variant: Math.abs(Math.round(z * 2 + side * 4)) % 10,
      });
    }
  }
  const pngCrowd = populatePngCrowd(gallerySeats, { baseWidth: 1.04, baseHeight: 1.56 });
  group.add(pngCrowd.group);

  // Giant Holographic Training Status Monitor on Back Wall
  const screenTex = createBannerTexture('CAMPO DE TREINAMENTO', 'ACADEMIA NEXUS · SIMULADOR INTERNO', '#38bdf8', '#0f172a');
  extraTextures.push(screenTex);
  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.6, 0.55), steelMat);
  screenFrame.position.set(0, 9.6, -12.2);
  const screenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(14.4, 2.95),
    new THREE.MeshBasicMaterial({ map: screenTex }),
  );
  screenFace.position.set(0, 9.6, -11.9);
  group.add(screenFrame, screenFace);

  // Training Dummies & Equipment Racks along the ground-floor recessed wall
  for (const dx of [-8.8, -5.2, 5.2, 8.8]) {
    const dummy = new THREE.Group();
    dummy.position.set(dx, 0, -10.4);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.25, 8), steelMat);
    stand.position.y = 0.125;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.35, 6), steelMat);
    post.position.y = 0.8;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 1.1, 8), purpleMat);
    pad.position.y = 1.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lightPanelMat);
    head.position.y = 2.18;
    dummy.add(stand, post, pad, head);
    group.add(dummy);
  }

  // Vaulted Steel Ceiling Trusses + Bright Skylight Panels
  for (let z = -10; z <= 8; z += 6) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(33, 0.55, 0.55), steelMat);
    truss.position.set(0, 14.0, z);
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), skylightMat);
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, 14.3, z + 3);
    group.add(truss, skylight);
  }

  // Crisp bright indoor academy lighting
  const hallLight1 = new THREE.PointLight('#e0f2fe', 30, 44, 1.2);
  hallLight1.position.set(-5, 11.5, -2);
  const hallLight2 = new THREE.PointLight('#f8fafc', 26, 44, 1.2);
  hallLight2.position.set(5, 11.5, 3);
  group.add(hallLight1, hallLight2);
  lampLights.push(hallLight1, hallLight2);

  zones.push({ id: 'train_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 7.5 });
  zones.push({ id: 'train_metal', kind: 'metal', position: new THREE.Vector3(0, 0, -4), radius: 9.0 });

  createPropHelper(group, props, zones, textures, 'tr_barrel_1', 'metal_barrel', -7.8, -4.4);
  createPropHelper(group, props, zones, textures, 'tr_barrel_2', 'metal_barrel', 7.8, -4.4);
  createPropHelper(group, props, zones, textures, 'tr_crate_1', 'crate', -7.6, 4.4);
  createPropHelper(group, props, zones, textures, 'tr_crate_2', 'crate', 7.6, 4.4);

  return {
    id: 'campo_treinamento',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#152238',
    fogDensity: 0.011,
    update: (dt, elapsed, excitement) => {
      pngCrowd.update(dt, elapsed, excitement);
      innerCircle.rotation.z = elapsed * 0.5;
      hallLight1.intensity = 28 + Math.sin(elapsed * 2.5) * 1.8 + excitement * 4;
    },
    dispose: () => {
      pngCrowd.dispose();
      extraTextures.forEach((t) => t.dispose());
      disposeArenaGroup(group);
    },
  };
}

/**
 * ============================================================================
 * NEW ARENA 12: PÁTIO DA ESCOLA (ACADEMIA NEXUS — SUNLIT COURTYARD)
 * Directly faces the monumental Giant 3D Academia Nexus School, with ornate
 * central fountain, manicured trees/palms, campus town houses, parked 3D cars,
 * fluttering school banners, and cheering PNG classmates along the stairs!
 * ============================================================================
 */
export function buildPatioEscolaArena(
  textures: ArenaTextureSet,
  createPropHelper: PropHelperFn,
  disposeArenaGroup: DisposeGroupFn,
): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -11.4, maxX: 11.4, minZ: -7.4, maxZ: 7.4 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const grassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#3b8c47', roughness: 0.92, flatShading: true }),
  );
  const tileMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#d6cfc2',
      map: textures.tournamentFloor,
      roughness: 0.78,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  const marbleMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.68, flatShading: true }),
  );
  const roadMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88, flatShading: true }),
  );
  const purpleBannerMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#6b21a8', roughness: 0.65, flatShading: true }),
  );
  const goldMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.75, flatShading: true }),
  );

  // Island ocean, hills, distant volcano & drifting clouds!
  const horizon = buildIslandHorizonBackdrop({ includeVolcano: true, includeOcean: true, includeClouds: true, yOffset: -0.5 });
  group.add(horizon.group);

  // Expansive sunny school lawn island terrace
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(108, 2.0, 96), grassMat);
  lawn.position.set(0, -1.06, -8);
  lawn.receiveShadow = true;
  group.add(lawn);

  // Main paved stone school courtyard deck
  const courtyardDeck = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.22, 18.4), tileMat);
  courtyardDeck.position.y = -0.11;
  courtyardDeck.receiveShadow = true;
  group.add(courtyardDeck);

  // Golden & purple inlaid courtyard emblem
  const emblemRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 4.65, 28),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  emblemRing.rotation.x = -Math.PI / 2;
  emblemRing.position.y = 0.016;
  group.add(emblemRing);

  // Decorative low courtyard stone hedges & marble balustrades
  for (const sx of [-13.4, 13.4]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 18.6), marbleMat);
    curb.position.set(sx, 0.275, 0);
    group.add(curb);
  }

  // GIANT MONUMENTAL 3D ACADEMIA NEXUS SCHOOL DOMINATING THE COURTYARD!
  const giantSchool = buildDetailedAcademySchool({ scale: 1.05, nightMode: false });
  giantSchool.position.set(0, 0, -25.5);
  group.add(giantSchool);

  // Ornate Tiered Courtyard Fountain in front of the school stairs
  const fountain = new THREE.Group();
  fountain.position.set(0, 0, -11.4);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.72, 14), marbleMat);
  basin.position.y = 0.36;
  const fWater = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 14),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.waterPool,
        roughness: 0.12,
        metalness: 0.45,
        transparent: true,
        opacity: 0.88,
      }),
    ),
  );
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.y = 0.64;
  const tierCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 2.0, 8), marbleMat);
  tierCol.position.y = 1.0;
  const tierBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.48, 0.36, 10), marbleMat);
  tierBowl.position.y = 1.9;
  const waterJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 1.15, 8),
    new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.78 }),
  );
  waterJet.position.y = 2.55;
  fountain.add(basin, fWater, tierCol, tierBowl, waterJet);
  group.add(fountain);

  // Campus Road & Detailed Parked 3D Cars + Campus Houses flanking the courtyard!
  const sideRoadL = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 42), roadMat);
  sideRoadL.position.set(-22.5, -0.02, -4);
  const sideRoadR = sideRoadL.clone();
  sideRoadR.position.x = 22.5;
  group.add(sideRoadL, sideRoadR);

  const car1 = buildDetailedCar({ bodyHex: '#2563eb', style: 'sedan' });
  car1.position.set(-20.8, 0, -4.5);
  car1.rotation.y = 0.08;
  const car2 = buildDetailedCar({ bodyHex: '#dc2626', style: 'sport' });
  car2.position.set(20.8, 0, -6.2);
  car2.rotation.y = -0.14;
  const car3 = buildDetailedCar({ style: 'taxi' });
  car3.position.set(21.2, 0, 3.8);
  car3.rotation.y = Math.PI + 0.06;
  group.add(car1, car2, car3);

  // Detailed 3D Dormitory / Town Houses flanking the school grounds
  const houseConfigs: [number, number, number, string, string][] = [
    [-30.5, -13.5, 0.45, '#f5e6d3', '#1e3a8a'],
    [-31.5, 2.5, 1.25, '#e2e8f0', '#9a3412'],
    [30.5, -13.5, -0.45, '#fef3c7', '#581c87'],
    [31.5, 2.5, -1.25, '#e0f2fe', '#1e3a8a'],
  ];
  for (const [hx, hz, hry, wh, rh] of houseConfigs) {
    const h = buildDetailedHouse({ wallHex: wh, roofHex: rh, stories: 2, scale: 1.15 });
    h.position.set(hx, 0, hz);
    h.rotation.y = hry;
    group.add(h);
  }

  // Lush Composite Trees & Palms framing the sunlit patio
  const trees: [number, number, 'oak' | 'palm' | 'pine', number][] = [
    [-16.2, -10.8, 'palm', 1.15],
    [16.2, -10.8, 'palm', 1.15],
    [-16.5, -2.5, 'oak', 1.1],
    [16.5, -2.5, 'oak', 1.1],
    [-16.0, 6.2, 'oak', 1.05],
    [16.0, 6.2, 'oak', 1.05],
    [-10.5, -14.8, 'palm', 1.05],
    [10.5, -14.8, 'palm', 1.05],
  ];
  for (const [tx, tz, st, sc] of trees) {
    const tr = buildDetailedTree(st, sc);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // Fluttering Academia Nexus School Flagpoles
  const flags: THREE.Mesh[] = [];
  for (const fx of [-11.5, -5.8, 5.8, 11.5]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.8, 6), goldMat);
    pole.position.set(fx, 3.4, -10.2);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.08), purpleBannerMat);
    flag.position.set(fx + 0.85, 6.2, -10.2);
    group.add(pole, flag);
    flags.push(flag);
  }

  // Expressive PNG Student Classmates cheering around the courtyard perimeter!
  const patioCrowdSeats: PngCrowdPlacement[] = [];
  for (let x = -11.6; x <= 11.6; x += 1.95) {
    if (Math.abs(x) < 3.4) continue; // Keep fountain unobstructed
    patioCrowdSeats.push({
      x,
      y: 0.02,
      z: -9.9,
      yaw: 0,
      scale: 0.98,
      phase: x * 0.8,
      variant: Math.abs(Math.round(x * 2)) % 10,
    });
  }
  for (const side of [-1, 1] as const) {
    for (let z = -6.2; z <= 5.8; z += 2.2) {
      patioCrowdSeats.push({
        x: side * 14.3,
        y: 0.02,
        z,
        yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
        scale: 0.96,
        phase: z * 0.65 + side,
        variant: Math.abs(Math.round(z + side * 3)) % 10,
      });
    }
  }
  const pngCrowd = populatePngCrowd(patioCrowdSeats, { baseWidth: 1.06, baseHeight: 1.58 });
  group.add(pngCrowd.group);

  const sunFill = new THREE.PointLight('#fffbeb', 32, 52, 1.15);
  sunFill.position.set(4, 16, 8);
  group.add(sunFill);
  lampLights.push(sunFill);

  zones.push({ id: 'patio_fountain_water', kind: 'water', position: new THREE.Vector3(0, 0, -6.4), radius: 3.4 });
  zones.push({ id: 'patio_sunlight', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 10.0 });

  createPropHelper(group, props, zones, textures, 'pe_planter_1', 'planter', -8.0, -5.0);
  createPropHelper(group, props, zones, textures, 'pe_planter_2', 'planter', 8.0, -5.0);
  createPropHelper(group, props, zones, textures, 'pe_planter_3', 'planter', -8.0, 5.0);
  createPropHelper(group, props, zones, textures, 'pe_planter_4', 'planter', 8.0, 5.0);
  createPropHelper(group, props, zones, textures, 'pe_pillar_1', 'stone_pillar', -9.6, 0.0);
  createPropHelper(group, props, zones, textures, 'pe_pillar_2', 'stone_pillar', 9.6, 0.0);
  createPropHelper(group, props, zones, textures, 'pe_bench_1', 'bench', -4.8, 5.6);
  createPropHelper(group, props, zones, textures, 'pe_bench_2', 'bench', 4.8, 5.6);

  return {
    id: 'patio_escola',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#6ab4f0',
    fogDensity: 0.0065,
    update: (dt, elapsed, excitement) => {
      pngCrowd.update(dt, elapsed, excitement);
      waterJet.scale.y = 0.9 + Math.sin(elapsed * 8.2) * 0.14;
      waterJet.rotation.y = elapsed * 2.4;
      for (let i = 0; i < flags.length; i++) {
        flags[i].rotation.y = Math.sin(elapsed * 3.4 + i) * 0.22;
      }
      for (let i = 0; i < horizon.clouds.length; i++) {
        horizon.clouds[i].position.x += dt * (0.45 + (i % 3) * 0.18);
        if (horizon.clouds[i].position.x > 65) horizon.clouds[i].position.x = -65;
      }
    },
    dispose: () => {
      pngCrowd.dispose();
      disposeArenaGroup(group);
    },
  };
}

/**
 * ============================================================================
 * NEW ARENA 13: VULCÃO DA ILHA (CALDEIRA ATIVA DO PICO)
 * Dramatic obsidian basalt combat plateau perched over a glowing volcanic
 * caldera with molten lava rivers, lava waterfalls, basalt spires, rising
 * fiery ember particles, and a sweeping view down toward Nexus Island!
 * ============================================================================
 */
export function buildVulcaoIlhaArena(
  textures: ArenaTextureSet,
  createPropHelper: PropHelperFn,
  disposeArenaGroup: DisposeGroupFn,
): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -10.8, maxX: 10.8, minZ: -6.8, maxZ: 6.8 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const basaltFloorMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#251e22',
      map: textures.ruinsStone,
      roughness: 0.92,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const obsidianCliffMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#1a1418', roughness: 0.88, metalness: 0.22, flatShading: true }),
  );
  const lavaMat = new THREE.MeshBasicMaterial({ color: '#ff5500' });
  const magmaCoreMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

  // Glowing Molten Magma Sea inside the Caldera Abyss below the battle plateau!
  const magmaSea = new THREE.Mesh(new THREE.CircleGeometry(95, 24), lavaMat);
  magmaSea.rotation.x = -Math.PI / 2;
  magmaSea.position.y = -2.4;
  group.add(magmaSea);

  // Swirling incandescent magma ring right beneath the arena rim
  const magmaPulseRing = new THREE.Mesh(
    new THREE.RingGeometry(13.2, 16.5, 22),
    new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 0.52 }),
  );
  magmaPulseRing.rotation.x = -Math.PI / 2;
  magmaPulseRing.position.y = -2.28;
  group.add(magmaPulseRing);

  // Solid Volcanic Basalt Combat Plateau (octagon/box composite rising above the magma)
  const plateauBase = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 16.2, 2.4, 12), obsidianCliffMat);
  plateauBase.position.y = -1.26;
  group.add(plateauBase);

  const combatDeck = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.14, 15.6), basaltFloorMat);
  combatDeck.position.y = -0.07;
  combatDeck.receiveShadow = true;
  group.add(combatDeck);

  // Glowing molten magma fissures inlaid in the basalt deck (zero flicker with polygonOffset!)
  const fissureMat = new THREE.MeshBasicMaterial({
    color: '#ff6b00',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const crackRing = new THREE.Mesh(new THREE.RingGeometry(3.8, 4.15, 11), fissureMat);
  crackRing.rotation.x = -Math.PI / 2;
  crackRing.position.y = 0.018;
  group.add(crackRing);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const vein = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 6.2), fissureMat);
    vein.rotation.x = -Math.PI / 2;
    vein.rotation.z = ang;
    vein.position.set(Math.sin(ang) * 5.2, 0.018, Math.cos(ang) * 3.8);
    group.add(vein);
  }

  // Sculpted Multi-Tier Faceted Obsidian Basalt Cliffs encircling the caldera (ZERO plain cones!)
  const cliffCoords: [number, number, number, number][] = [
    [-26, -16, 6.2, 18],
    [-16, -22, 7.2, 24],
    [-3, -26, 8.6, 28],
    [12, -23, 7.8, 25],
    [24, -17, 6.8, 20],
    [-25, 2, 5.8, 14],
    [25, 2, 5.8, 14],
    [-22, 14, 5.0, 10],
    [22, 14, 5.0, 10],
  ];
  cliffCoords.forEach(([cx, cz, cr, ch], idx) => {
    const cluster = new THREE.Group();
    cluster.position.set(cx, -2.5, cz);
    cluster.rotation.y = idx * 0.72;
    const mainCol = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.42, cr * 0.92, ch, 6), obsidianCliffMat);
    mainCol.position.y = ch * 0.5;
    const sideSpire = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.25, cr * 0.56, ch * 0.74, 6), obsidianCliffMat);
    sideSpire.position.set(cr * 0.48, ch * 0.36, cr * 0.18);
    sideSpire.rotation.z = -0.14;
    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(cr * 0.62, 0), obsidianCliffMat);
    shoulder.scale.set(1.2, 0.85, 1.0);
    shoulder.position.set(-cr * 0.38, ch * 0.25, cr * 0.25);
    cluster.add(mainCol, sideSpire, shoulder);
    group.add(cluster);
  });

  // Cascading Glowing Lava Waterfalls pouring down the rear volcanic cliffs!
  const lavaFalls: THREE.Mesh[] = [];
  for (const [lx, lz, lh] of [
    [-11.5, -18.5, 16],
    [9.8, -19.0, 17],
  ] as [number, number, number][]) {
    const fall = new THREE.Mesh(new THREE.BoxGeometry(2.4, lh, 0.9), lavaMat);
    fall.position.set(lx, lh * 0.42 - 2.2, lz);
    fall.rotation.x = 0.24;
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.1, lh, 1.02), magmaCoreMat);
    core.position.set(lx, lh * 0.42 - 2.2, lz + 0.08);
    core.rotation.x = 0.24;
    group.add(fall, core);
    lavaFalls.push(fall, core);
  }

  // Volcanic Stone Arch framing the fiery peak sky
  const archL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 3.2), obsidianCliffMat);
  archL.position.set(-7.5, 4.2, -14.8);
  archL.rotation.z = -0.22;
  const archR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 3.2), obsidianCliffMat);
  archR.position.set(7.5, 4.2, -14.8);
  archR.rotation.z = 0.22;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.8, 3.4), obsidianCliffMat);
  archTop.position.set(0, 9.8, -14.8);
  group.add(archL, archR, archTop);

  // Rising Animated Volcanic Ember Particles
  const embers: { mesh: THREE.Mesh; bx: number; bz: number; speed: number; phase: number }[] = [];
  const emberGeo = new THREE.OctahedronGeometry(0.22, 0);
  for (let i = 0; i < 32; i++) {
    const em = new THREE.Mesh(emberGeo, i % 3 === 0 ? magmaCoreMat : lavaMat);
    const bx = -16 + (i / 32) * 32;
    const bz = -14 + ((i * 7) % 24);
    em.position.set(bx, (i % 9) * 1.4, bz);
    group.add(em);
    embers.push({ mesh: em, bx, bz, speed: 1.6 + (i % 5) * 0.55, phase: i * 1.1 });
  }

  // Intense Volcanic Magma Rim Lighting
  const lavaGlowL = new THREE.PointLight('#ff6b00', 36, 48, 1.25);
  lavaGlowL.position.set(-8, 7.5, -8);
  const lavaGlowR = new THREE.PointLight('#facc15', 26, 46, 1.3);
  lavaGlowR.position.set(8, 8.5, 6);
  group.add(lavaGlowL, lavaGlowR);
  lampLights.push(lavaGlowL, lavaGlowR);

  zones.push({ id: 'volc_light', kind: 'light', position: new THREE.Vector3(0, 0, 0), radius: 8.5 });
  createPropHelper(group, props, zones, textures, 'vl_pillar_1', 'stone_pillar', -7.2, -4.2);
  createPropHelper(group, props, zones, textures, 'vl_pillar_2', 'stone_pillar', 7.2, -4.2);
  createPropHelper(group, props, zones, textures, 'vl_crystal_1', 'crystal_pylon', -7.6, 4.4);
  createPropHelper(group, props, zones, textures, 'vl_crystal_2', 'crystal_pylon', 7.6, 4.4);

  return {
    id: 'vulcao_ilha',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#2a0d0b',
    fogDensity: 0.0145,
    update: (_dt, elapsed, excitement) => {
      magmaPulseRing.rotation.z = elapsed * 0.18;
      magmaPulseRing.scale.setScalar(1.0 + Math.sin(elapsed * 2.4) * 0.04);
      for (let i = 0; i < lavaFalls.length; i++) {
        const s = 0.94 + Math.sin(elapsed * 8.0 + i) * 0.08;
        lavaFalls[i].scale.x = s;
      }
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const y = ((elapsed * e.speed + e.phase) % 13.5) - 1.2;
        e.mesh.position.set(e.bx + Math.sin(elapsed * 2.3 + e.phase) * 0.9, y, e.bz);
        e.mesh.rotation.y = elapsed * 3.5;
      }
      lavaGlowL.intensity = 32 + Math.sin(elapsed * 6.5) * 4.5 + excitement * 6;
      lavaGlowR.intensity = 24 + Math.cos(elapsed * 5.2) * 3.5;
    },
    dispose: () => disposeArenaGroup(group),
  };
}

/**
 * ============================================================================
 * NEW ARENA 14: FLORESTA DA ILHA (CLAREIRA ANCESTRAL)
 * Sunlit enchanted forest clearing deep on Nexus Island: moss & earth floor,
 * shimmering forest stream (water zone), ancient carved ruins, towering
 * multi-part composite ancient & pine trees, golden sunbeams, and glowing fireflies!
 * ============================================================================
 */
export function buildFlorestaIlhaArena(
  textures: ArenaTextureSet,
  createPropHelper: PropHelperFn,
  disposeArenaGroup: DisposeGroupFn,
): BuiltArena {
  const group = new THREE.Group();
  const bounds = { minX: -11.0, maxX: 11.0, minZ: -7.0, maxZ: 7.0 };
  const props: ArenaProp[] = [];
  const zones: ArenaZone[] = [];
  const lampLights: THREE.PointLight[] = [];

  const forestGrassMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#2b5e36', roughness: 0.94, flatShading: true }),
  );
  const earthClearingMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#5c5340',
      map: textures.ruinsStone,
      roughness: 0.92,
      flatShading: true,
    }),
  );
  const mossStoneMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#4c6352', roughness: 0.9, flatShading: true }),
  );
  const barkMat = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: '#4d331f', roughness: 0.94, flatShading: true }),
  );

  // Island horizon with distant volcano peak peeking above the ancient forest canopy!
  const horizon = buildIslandHorizonBackdrop({ includeVolcano: true, includeOcean: false, includeClouds: true, yOffset: 1.5 });
  group.add(horizon.group);

  // Lush deep forest floor
  const forestGround = new THREE.Mesh(new THREE.CircleGeometry(95, 24), forestGrassMat);
  forestGround.rotation.x = -Math.PI / 2;
  forestGround.position.y = -0.06;
  forestGround.receiveShadow = true;
  group.add(forestGround);

  // Sunlit packed earth & mossy stone battle clearing deck
  const clearingSlab = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 0.14, 18), earthClearingMat);
  clearingSlab.position.y = -0.07;
  clearingSlab.receiveShadow = true;
  group.add(clearingSlab);

  // Shimmering Forest Brook / Pond along the north-west clearing edge (water zone!)
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 14),
    applyPS1Material(
      new THREE.MeshStandardMaterial({
        map: textures.waterPool,
        roughness: 0.12,
        metalness: 0.48,
        transparent: true,
        opacity: 0.86,
      }),
    ),
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-5.2, 0.024, -4.6);
  group.add(pond);

  // Mossy stepping stones around the pond
  for (const [sx, sz, sr] of [
    [-7.8, -4.4, 0.65],
    [-5.8, -7.2, 0.72],
    [-2.4, -5.6, 0.58],
  ] as [number, number, number][]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sr, 0), mossStoneMat);
    rock.scale.set(1.2, 0.55, 1.0);
    rock.position.set(sx, 0.22, sz);
    group.add(rock);
  }

  // Ancient Moss-Covered Forest Ruin Arch in the background
  const ruinPillarL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.5), mossStoneMat);
  ruinPillarL.position.set(-3.6, 3.1, -13.2);
  const ruinPillarR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.4, 1.5), mossStoneMat);
  ruinPillarR.position.set(3.6, 2.7, -13.2);
  const ruinLintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 1.8), mossStoneMat);
  ruinLintel.position.set(0, 6.3, -13.2);
  ruinLintel.rotation.z = -0.08;
  group.add(ruinPillarL, ruinPillarR, ruinLintel);

  // Fallen mossy forest log near right clearing edge
  const fallenLog = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 5.8, 7), barkMat);
  fallenLog.rotation.z = Math.PI / 2;
  fallenLog.rotation.y = 0.35;
  fallenLog.position.set(11.6, 0.45, -6.2);
  group.add(fallenLog);

  // Dense Multi-Layered Ring of Towering Composite Trees (Ancient + Oak + Pine)
  const treeRing: [number, number, 'ancient' | 'oak' | 'pine', number][] = [
    [-16.5, -11.5, 'ancient', 1.28],
    [-9.5, -15.8, 'pine', 1.45],
    [0.5, -18.5, 'ancient', 1.38],
    [10.2, -15.2, 'pine', 1.4],
    [16.8, -10.8, 'ancient', 1.25],
    [-18.2, -2.5, 'ancient', 1.18],
    [18.2, -2.5, 'ancient', 1.2],
    [-17.2, 6.8, 'oak', 1.25],
    [17.2, 6.8, 'oak', 1.25],
    [-23.5, -17.5, 'pine', 1.6],
    [23.5, -17.5, 'pine', 1.6],
    [-12.5, -24.0, 'ancient', 1.55],
    [13.5, -23.5, 'ancient', 1.5],
    [-24.5, -6.5, 'oak', 1.35],
    [24.5, -6.5, 'oak', 1.35],
  ];
  for (const [tx, tz, style, sc] of treeRing) {
    const tr = buildDetailedTree(style, sc);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = (tx * 0.7 + tz * 0.4) % (Math.PI * 2);
    group.add(tr);
  }

  // Dappled Golden Forest Sunbeams slanting down through the canopy!
  const sunbeamMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.09,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const [bx, bz] of [
    [-5.5, -4.5],
    [4.5, -6.5],
    [0.0, -1.5],
  ] as [number, number][]) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(2.8, 22, 8, 1, true), sunbeamMat);
    ray.position.set(bx, 10.5, bz);
    ray.rotation.z = -0.24;
    group.add(ray);
  }

  // Animated Glowing Forest Fireflies & Golden Pollen Motes
  const fireflies: { mesh: THREE.Mesh; bx: number; by: number; bz: number; phase: number }[] = [];
  const ffGeo = new THREE.OctahedronGeometry(0.14, 0);
  const ffMat = new THREE.MeshBasicMaterial({ color: '#bef264' });
  for (let i = 0; i < 28; i++) {
    const ff = new THREE.Mesh(ffGeo, ffMat);
    const bx = -13 + (i / 28) * 26;
    const by = 1.0 + (i % 5) * 0.95;
    const bz = -10 + ((i * 5) % 18);
    ff.position.set(bx, by, bz);
    group.add(ff);
    fireflies.push({ mesh: ff, bx, by, bz, phase: i * 1.4 });
  }

  // Warm sunlit canopy lighting
  const forestSun = new THREE.PointLight('#fef3c7', 30, 48, 1.2);
  forestSun.position.set(4, 15, 4);
  const emeraldFill = new THREE.PointLight('#86efac', 16, 36, 1.4);
  emeraldFill.position.set(-7, 7, -6);
  group.add(forestSun, emeraldFill);
  lampLights.push(forestSun, emeraldFill);

  zones.push({ id: 'forest_pond', kind: 'water', position: new THREE.Vector3(-5.2, 0, -4.6), radius: 3.6 });
  zones.push({ id: 'forest_plants', kind: 'plant', position: new THREE.Vector3(0, 0, 0), radius: 9.5 });
  zones.push({ id: 'forest_shadow_r', kind: 'shadow', position: new THREE.Vector3(8.5, 0, -4.5), radius: 3.8 });

  createPropHelper(group, props, zones, textures, 'fl_planter_1', 'planter', -8.0, 4.2);
  createPropHelper(group, props, zones, textures, 'fl_planter_2', 'planter', 8.0, -4.2);
  createPropHelper(group, props, zones, textures, 'fl_pillar_1', 'stone_pillar', 7.6, 4.0);
  createPropHelper(group, props, zones, textures, 'fl_crystal_1', 'crystal_pylon', 0.0, -5.6);

  return {
    id: 'floresta_ilha',
    group,
    bounds,
    props,
    zones,
    lampLights,
    skyColorHex: '#5ca388',
    fogDensity: 0.0115,
    update: (dt, elapsed) => {
      for (let i = 0; i < fireflies.length; i++) {
        const f = fireflies[i];
        f.mesh.position.set(
          f.bx + Math.sin(elapsed * 1.3 + f.phase) * 1.2,
          f.by + Math.cos(elapsed * 1.9 + f.phase) * 0.55,
          f.bz + Math.cos(elapsed * 1.1 + f.phase) * 0.9,
        );
        const glowScale = 0.7 + Math.abs(Math.sin(elapsed * 3.2 + f.phase)) * 0.7;
        f.mesh.scale.setScalar(glowScale);
      }
      for (let i = 0; i < horizon.clouds.length; i++) {
        horizon.clouds[i].position.x += dt * 0.35;
        if (horizon.clouds[i].position.x > 65) horizon.clouds[i].position.x = -65;
      }
    },
    dispose: () => disposeArenaGroup(group),
  };
}
