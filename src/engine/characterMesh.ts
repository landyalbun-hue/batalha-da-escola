import * as THREE from 'three';
import { CharacterVisualProfile } from '../types/game';
import { applyPS1Material, createClothTexture, createFaceTexture } from './ps1Textures';
import {
  animateBeastForm,
  animateShadowArmor,
  attachShadowArmor,
  BeastForm,
  BeastFormsMap,
  buildAllBeastForms,
  ShadowArmorRig,
} from './transformationsMesh';
import {
  animateEightGatesRig,
  animateInfinityRig,
  animateLucioRig,
  animateMuscleGrowthRig,
  attachInfinityRig,
  attachLucioRig,
  attachMuscleGrowthRig,
  attachRockLeeDetailsAndGates,
  EightGatesRig,
  InfinityRig,
  LucioFrenzyRig,
  MuscleGrowthRig,
  SpecialRigState,
} from './specialRigs';
import { animateMalakorDualRig, buildMalakorDualRig, MalakorDualRig } from './malakorRig';
import { buildMorkaiRig } from './morkaiRig';
import { animateMistushiRig, buildMistushiRig, MistushiPactRig } from './mistushiRig';
import { animateMaikeRig, buildMaikeRig, MaikeDimensionalRig } from './maikeRig';
import { animateClarkRig, buildClarkKennyRig, ClarkSpecialRig } from './clarkRig';
import { animatePedroLSpecialRig, buildPedroLRig, PedroLSpecialRig } from './pedroLRig';
import { animateVxRig, buildVxRig, VxSpecialRig } from './vxMesh';
import { isPrimordialDemonId } from './primordialDemonsData';
import {
  animatePrimordialDemonRig,
  buildPrimordialDemonRig,
  PrimordialDemonRigHandle,
} from './primordialDemonsRig';

export type AnimClip =
  | 'idle'
  | 'walk'
  | 'run'
  | 'strafe_l'
  | 'strafe_r'
  | 'retreat'
  | 'jump'
  | 'punch'
  | 'kick'
  | 'heavy'
  | 'grab'
  | 'block'
  | 'dodge'
  | 'charge'
  | 'cast'
  | 'hit'
  | 'knockdown'
  | 'ko'
  | 'surrender'
  | 'victory'
  | 'summon_kaiju'
  | 'command_attack'
  | 'mega_command'
  | 'stumble'
  | 'scratch_head'
  | 'titan_smash'
  | 'titan_roar'
  | 'titan_collapse';

export interface ArticulatedCharacterRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Object3D;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Object3D;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Object3D;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Object3D;
  auraRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  contactShadow: THREE.Mesh;
  flightAura?: THREE.Group;
  flightRingOuter?: THREE.Mesh;
  flightRingInner?: THREE.Mesh;
  liquidMetalDrop?: THREE.Mesh;
  metalShield?: THREE.Group;
  shadowArmor?: ShadowArmorRig;
  beastForms?: BeastFormsMap;
  infinityRig?: InfinityRig;
  eightGatesRig?: EightGatesRig;
  malakorRig?: MalakorDualRig;
  muscleGrowthRig?: MuscleGrowthRig;
  lucioRig?: LucioFrenzyRig;
  mistushiRig?: MistushiPactRig;
  maikeRig?: MaikeDimensionalRig;
  clarkRig?: ClarkSpecialRig;
  pedroLRig?: PedroLSpecialRig;
  vxRig?: VxSpecialRig;
  primordialRig?: PrimordialDemonRigHandle;
  bodyMaterials: THREE.MeshStandardMaterial[];
  basePelvisY: number;
  height: number;
  stance: CharacterVisualProfile['stance'];
  texturesToDispose: THREE.Texture[];
  dispose: () => void;
}

function buildHairMesh(
  style: CharacterVisualProfile['hairStyle'],
  hairMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Base hair cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.25), hairMat);
  cap.position.set(0, 0.11, -0.01);
  g.add(cap);

  const backCap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.15, 0.08), hairMat);
  backCap.position.set(0, 0.02, -0.11);
  g.add(backCap);

  switch (style) {
    case 'spiky': {
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), hairMat);
        const angle = (i / 6) * Math.PI * 2;
        spike.position.set(Math.cos(angle) * 0.07, 0.18, Math.sin(angle) * 0.07 - 0.01);
        spike.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5);
        g.add(spike);
      }
      break;
    }
    case 'long_straight': {
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.09), hairMat);
      drape.position.set(0, -0.16, -0.12);
      g.add(drape);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.12), hairMat);
      sideL.position.set(-0.12, -0.04, 0.0);
      const sideR = sideL.clone();
      sideR.position.x = 0.12;
      g.add(sideL, sideR);
      break;
    }
    case 'ponytail': {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 5), hairMat);
      tail.position.set(0, -0.06, -0.19);
      tail.rotation.x = 0.45;
      g.add(tail);
      break;
    }
    case 'twin_buns': {
      const bunL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), hairMat);
      bunL.position.set(-0.14, 0.14, -0.04);
      const bunR = bunL.clone();
      bunR.position.x = 0.14;
      g.add(bunL, bunR);
      break;
    }
    case 'bob_cut': {
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.21, 0.2), hairMat);
      sideL.position.set(-0.12, -0.01, -0.02);
      const sideR = sideL.clone();
      sideR.position.x = 0.12;
      g.add(sideL, sideR);
      break;
    }
    case 'slick_back': {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.26), hairMat);
      crest.position.set(0, 0.15, -0.04);
      crest.rotation.x = -0.22;
      g.add(crest);
      break;
    }
    case 'messy': {
      const tuft1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.26), hairMat);
      tuft1.position.set(0, 0.13, 0.01);
      tuft1.rotation.z = 0.12;
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.05), hairMat);
      bangs.position.set(0.02, 0.09, 0.12);
      g.add(tuft1, bangs);
      break;
    }
    case 'undercut': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.23), hairMat);
      top.position.set(0, 0.16, 0.01);
      g.add(top);
      break;
    }
    case 'shoulder_wave': {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.12), hairMat);
      wave.position.set(0, -0.08, -0.1);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.11), hairMat);
      sideL.position.set(-0.12, -0.05, 0.02);
      const sideR = sideL.clone();
      sideR.position.x = 0.12;
      g.add(wave, sideL, sideR);
      break;
    }
    case 'curly_top': {
      for (let i = 0; i < 5; i++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), hairMat);
        puff.position.set((i - 2) * 0.055, 0.16 + (i % 2) * 0.03, -0.01 + ((i % 3) - 1) * 0.04);
        g.add(puff);
      }
      break;
    }
    case 'buzz': {
      backCap.scale.y = 0.65;
      cap.scale.y = 0.65;
      break;
    }
    case 'bowl_cut': {
      // Iconic glossy rounded Rock Lee bowl cut with crisp straight bangs & white specular sheen band
      cap.scale.set(1.08, 1.15, 1.08);
      cap.position.set(0, 0.12, 0);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.11, 10), hairMat);
      dome.position.set(0, 0.125, -0.005);
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.055), hairMat);
      bangs.position.set(0, 0.095, 0.112);
      const shineBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.142, 0.011, 5, 12, Math.PI * 1.1),
        new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.6 }),
      );
      shineBand.rotation.x = Math.PI / 2;
      shineBand.rotation.z = -Math.PI * 0.05;
      shineBand.position.set(0, 0.145, 0.01);
      g.add(dome, bangs, shineBand);
      break;
    }
    default: {
      // short_clean
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.07), hairMat);
      front.position.set(0, 0.11, 0.1);
      g.add(front);
      break;
    }
  }

  return g;
}

/**
 * Official Custom 3D Model for Pedro Azevedo (Versão 2.0 - High-Poly PS1 Anime / Sasuke Hair)
 * Includes golden Academia Nexus jacket accents, magnetic conductor gloves,
 * magnetic levitation aura rings under boots, and liquid metal condensing sphere for Skill 6.
 */
function buildPedroAzevedoRig(
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
): ArticulatedCharacterRig {
  const root = new THREE.Group();
  root.name = 'PedroAzevedo_Root';

  const matPele = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.75, flatShading: true }),
  );
  const matCabelo = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.55, flatShading: true }),
  );
  const matJaqueta = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0x112244, roughness: 0.65, flatShading: true }),
  );
  const matJaquetaEscura = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0x0a1429, roughness: 0.7, flatShading: true }),
  );
  const matGola = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: 0x0a1429,
      roughness: 0.7,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  const matOuro = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0xffc83b, metalness: 0.65, roughness: 0.3, flatShading: true }),
  );
  const matCalca = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0x181c26, roughness: 0.8, flatShading: true }),
  );
  const matBota = applyPS1Material(
    new THREE.MeshStandardMaterial({ color: 0x0d1017, roughness: 0.5, flatShading: true }),
  );
  const matMagGlow = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
  const matOlho = new THREE.MeshBasicMaterial({ color: 0x1a2845 });

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    matPele,
    matCabelo,
    matJaqueta,
    matJaquetaEscura,
    matGola,
    matOuro,
    matCalca,
    matBota,
  ];

  const basePelvisY = 0.98;

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Power aura ground ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.72, 16),
    new THREE.MeshBasicMaterial({
      color: powerColorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  // Pelvis / Hips
  const pelvis = new THREE.Group();
  pelvis.position.y = basePelvisY;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.18, 12), matCalca);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Cinto dourado Academia Nexus
  const cinto = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.055, 14), matOuro);
  cinto.position.y = 0.07;
  pelvis.add(cinto);

  // Torso em V
  const torso = new THREE.Group();
  torso.position.y = 0.09;
  pelvis.add(torso);

  const peito = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.175, 0.48, 16), matJaqueta);
  peito.position.y = 0.24;
  peito.scale.set(1.08, 1, 0.72);
  peito.castShadow = true;
  torso.add(peito);

  const ziperOuro = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.46, 0.02), matOuro);
  ziperOuro.position.set(0, 0.24, 0.168);
  torso.add(ziperOuro);

  const emblema = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), matOuro);
  emblema.position.set(0.11, 0.36, 0.165);
  emblema.scale.set(1, 1.2, 0.4);
  torso.add(emblema);

  const gola = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.11, 14, 1, true), matGola);
  gola.position.y = 0.51;
  torso.add(gola);

  const bordaGola = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 16), matOuro);
  bordaGola.rotation.x = Math.PI / 2;
  bordaGola.position.y = 0.56;
  torso.add(bordaGola);

  // Neck + Head + Sasuke-Style Spiky Anime Hair
  const neck = new THREE.Group();
  neck.position.y = 0.54;
  torso.add(neck);

  const pescoco = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), matPele);
  pescoco.position.y = 0.03;
  neck.add(pescoco);

  const head = new THREE.Group();
  neck.add(head);

  const cranio = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), matPele);
  cranio.position.y = 0.17;
  cranio.scale.set(0.92, 1.08, 0.96);
  cranio.castShadow = true;
  head.add(cranio);

  const queixo = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.11, 10), matPele);
  queixo.rotation.x = Math.PI;
  queixo.position.set(0, 0.065, 0.02);
  head.add(queixo);

  [-0.048, 0.048].forEach((x) => {
    const olho = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.015), matOlho);
    olho.position.set(x, 0.165, 0.132);
    head.add(olho);
  });

  const cabeloGrupo = new THREE.Group();
  cabeloGrupo.position.y = 0.18;
  head.add(cabeloGrupo);

  const capaceteCabelo = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 14), matCabelo);
  capaceteCabelo.position.set(0, 0.02, -0.02);
  capaceteCabelo.scale.set(1.02, 1.05, 1.08);
  cabeloGrupo.add(capaceteCabelo);

  const pontasTras: { pos: [number, number, number]; rot: [number, number, number]; s: [number, number, number] }[] = [
    { pos: [0, 0.14, -0.14], rot: [-0.75, 0, 0], s: [0.09, 0.24, 0.07] },
    { pos: [-0.09, 0.11, -0.13], rot: [-0.65, -0.3, 0.35], s: [0.08, 0.22, 0.07] },
    { pos: [0.09, 0.11, -0.13], rot: [-0.65, 0.3, -0.35], s: [0.08, 0.22, 0.07] },
    { pos: [-0.13, 0.03, -0.11], rot: [-0.45, -0.45, 0.55], s: [0.075, 0.21, 0.065] },
    { pos: [0.13, 0.03, -0.11], rot: [-0.45, 0.45, -0.55], s: [0.075, 0.21, 0.065] },
    { pos: [0, 0.04, -0.16], rot: [-0.95, 0, 0], s: [0.095, 0.23, 0.07] },
  ];
  pontasTras.forEach((p) => {
    const mecha = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), matCabelo);
    mecha.scale.set(p.s[0], p.s[1], p.s[2]);
    mecha.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mecha.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    cabeloGrupo.add(mecha);
  });

  [-1, 1].forEach((lado) => {
    const franjaLonga = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.27, 7), matCabelo);
    franjaLonga.position.set(lado * 0.115, -0.06, 0.095);
    franjaLonga.rotation.set(0.18, 0, lado * -0.12 + Math.PI);
    cabeloGrupo.add(franjaLonga);

    const franjaCurta = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 6), matCabelo);
    franjaCurta.position.set(lado * 0.045, 0.04, 0.14);
    franjaCurta.rotation.set(0.35, 0, lado * -0.2 + Math.PI);
    cabeloGrupo.add(franjaCurta);
  });

  // Articulated Arms with Golden Shoulder Trim & Cyan Magnetic Conductors on Gloves
  const criarBraco = (lado: -1 | 1) => {
    const ombro = new THREE.Group();
    ombro.position.set(lado * 0.27, 0.43, 0);

    const ombreira = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), matJaquetaEscura);
    ombro.add(ombreira);

    const frisoOmbro = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.01, 6, 12), matOuro);
    frisoOmbro.rotation.y = Math.PI / 2;
    ombro.add(frisoOmbro);

    const biceps = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.25, 12), matJaqueta);
    biceps.position.y = -0.13;
    biceps.castShadow = true;
    ombro.add(biceps);

    const cotovelo = new THREE.Group();
    cotovelo.position.y = -0.26;
    ombro.add(cotovelo);

    const antebraco = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.23, 12), matJaquetaEscura);
    antebraco.position.y = -0.11;
    antebraco.castShadow = true;
    cotovelo.add(antebraco);

    const luva = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.09), matBota);
    luva.position.y = -0.25;
    cotovelo.add(luva);

    const condutor = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.03, 0.096), matMagGlow);
    condutor.position.y = -0.22;
    cotovelo.add(condutor);

    return { shoulder: ombro, elbow: cotovelo, hand: luva };
  };

  // Note: in our engine left = +X / right = -X or vice versa; keep consistent with standard rig sides
  const leftArm = criarBraco(-1);
  const rightArm = criarBraco(1);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  // Articulated Legs with Combat Boots & Gold Buckles
  const criarPerna = (lado: -1 | 1) => {
    const quadril = new THREE.Group();
    quadril.position.set(lado * 0.105, -0.05, 0);

    const coxa = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.42, 12), matCalca);
    coxa.position.y = -0.21;
    coxa.castShadow = true;
    quadril.add(coxa);

    const joelho = new THREE.Group();
    joelho.position.y = -0.42;
    quadril.add(joelho);

    const joelheira = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), matJaquetaEscura);
    joelho.add(joelheira);

    const canela = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.36, 12), matCalca);
    canela.position.y = -0.18;
    canela.castShadow = true;
    joelho.add(canela);

    const bota = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.22), matBota);
    bota.position.set(0, -0.41, 0.035);
    bota.castShadow = true;
    joelho.add(bota);

    const fivelaBota = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.025, 0.14), matOuro);
    fivelaBota.position.set(0, -0.36, 0.01);
    joelho.add(fivelaBota);

    return { hip: quadril, knee: joelho, foot: bota };
  };

  const leftLeg = criarPerna(-1);
  const rightLeg = criarPerna(1);
  pelvis.add(leftLeg.hip, rightLeg.hip);

  // Magnetic Levitation Aura Rings under Pedro's boots
  const flightAura = new THREE.Group();
  flightAura.visible = false;
  root.add(flightAura);

  const flightRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.018, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff }),
  );
  flightRingOuter.rotation.x = Math.PI / 2;
  flightAura.add(flightRingOuter);

  const flightRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.014, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffc83b }),
  );
  flightRingInner.rotation.x = Math.PI / 2;
  flightAura.add(flightRingInner);

  // Liquid Metal Condensing Sphere / Lance Point (Skill 6: Lança de Ferro Condensado)
  const liquidMetalDrop = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 2),
    new THREE.MeshStandardMaterial({
      color: 0xd8f3ff,
      emissive: 0x1e90ff,
      emissiveIntensity: 0.85,
      metalness: 0.9,
      roughness: 0.1,
    }),
  );
  liquidMetalDrop.visible = false;
  root.add(liquidMetalDrop);

  // Energy Shield Dome
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.95, 1),
    new THREE.MeshBasicMaterial({
      color: powerColorHex,
      wireframe: true,
      transparent: true,
      opacity: 0,
    }),
  );
  shieldDome.position.y = 1.0;
  shieldDome.visible = false;
  root.add(shieldDome);

  // 3D Escudo de Metal (6 floating metallic armor plates + cyan magnetic barrier rings)
  const metalShield = new THREE.Group();
  metalShield.name = 'PedroMetalShield';
  metalShield.visible = false;
  metalShield.position.y = 1.05;

  const matPlacaMetal = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: 0x8fa3b8,
      metalness: 0.85,
      roughness: 0.25,
      emissive: 0x0b3a52,
      emissiveIntensity: 0.35,
      flatShading: true,
    }),
  );
  const matBordaMetal = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.35,
      flatShading: true,
    }),
  );
  const matShieldEnergy = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  const plateCount = 6;
  const shieldRadius = 1.02;
  for (let i = 0; i < plateCount; i++) {
    const ang = (i / plateCount) * Math.PI * 2;
    const plateGroup = new THREE.Group();
    plateGroup.position.set(Math.sin(ang) * shieldRadius, (i % 2 === 0 ? 0.08 : -0.06), Math.cos(ang) * shieldRadius);
    plateGroup.rotation.y = ang;

    // Angled metallic hexagonal shield plate
    const plateMain = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.07), matPlacaMetal);
    plateMain.castShadow = true;
    plateGroup.add(plateMain);

    // Top and bottom dark-steel beveled braces
    const plateFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.09), matBordaMetal);
    plateFrameTop.position.y = 0.36;
    const plateFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.09), matBordaMetal);
    plateFrameBot.position.y = -0.36;
    plateGroup.add(plateFrameTop, plateFrameBot);

    // Glowing cyan magnetic seam & gold core bolt
    const seamGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.095), matMagGlow);
    plateGroup.add(seamGlow);
    const goldStud = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), matOuro);
    goldStud.position.z = 0.055;
    plateGroup.add(goldStud);

    metalShield.add(plateGroup);
  }

  // Upper & lower cyan magnetic containment rings linking the metal plates
  const shieldRingTop = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius, 0.028, 6, 24), matShieldEnergy);
  shieldRingTop.rotation.x = Math.PI / 2;
  shieldRingTop.position.y = 0.44;
  const shieldRingBot = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius, 0.028, 6, 24), matShieldEnergy);
  shieldRingBot.rotation.x = Math.PI / 2;
  shieldRingBot.position.y = -0.44;
  metalShield.add(shieldRingTop, shieldRingBot);

  root.add(metalShield);

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    auraRing,
    shieldDome,
    contactShadow,
    flightAura,
    flightRingOuter,
    flightRingInner,
    liquidMetalDrop,
    metalShield,
    bodyMaterials,
    basePelvisY,
    height: 1.77,
    stance: 'boxer',
    texturesToDispose: [],
    dispose,
  };
}

/**
 * Builds a complete, articulated PS1 low-poly humanoid character rig.
 * Grounded at bottom-center (y = 0) with individual proportions, hair, face, and outfit details.
 */
export function buildArticulatedCharacter(
  visual: CharacterVisualProfile,
  powerColorHex: string,
  contactShadowTex: THREE.Texture,
  studentId?: string,
  powerId?: string,
  skinId?: string,
): ArticulatedCharacterRig {
  const isCustomHero = studentId === 'custom_hero';
  if (!isCustomHero) {
    if (studentId === 'pedro_azevedo') {
      return buildPedroLRig(powerColorHex, contactShadowTex);
    }
    if (studentId === 'morkai') {
      return buildMorkaiRig(powerColorHex, contactShadowTex);
    }
    if (studentId === 'mistushi' || powerId === 'vinculo_pactual') {
      return buildMistushiRig(powerColorHex, contactShadowTex);
    }
    if (studentId === 'maike' || powerId === 'dominio_dimensional') {
      return buildMaikeRig(powerColorHex, contactShadowTex);
    }
    if (studentId === 'arthur_montenegro') {
      return buildClarkKennyRig(powerColorHex, contactShadowTex);
    }
    if (studentId === 'vx' || powerId === 'controle_quatro_elementos') {
      return buildVxRig(powerColorHex, contactShadowTex, skinId);
    }
    if (isPrimordialDemonId(studentId)) {
      return buildPrimordialDemonRig(studentId, powerColorHex, contactShadowTex);
    }
  }
  const root = new THREE.Group();
  const hScale = visual.height / 1.76;
  const sW = visual.shoulderWidth;
  const bulk = visual.buildBulk;
  const isFem = visual.genderFrame === 'feminine';

  const faceTex = createFaceTexture(
    visual.skinHex,
    visual.hairHex,
    visual.accentHex,
    visual.genderFrame,
    visual.eyeHex,
  );
  const clothTex = createClothTexture(
    visual.primaryHex,
    visual.secondaryHex,
    visual.accentHex,
    visual.outfitStyle,
  );
  const texturesToDispose: THREE.Texture[] = [faceTex, clothTex];

  const skinMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: visual.skinHex,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const faceFrontMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.75,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const hairMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: visual.hairHex,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const primaryMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      map: clothTex,
      roughness: 0.72,
      metalness: 0.08,
      flatShading: true,
    }),
  );

  const secondaryMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: visual.secondaryHex,
      roughness: 0.8,
      metalness: 0.12,
      flatShading: true,
    }),
  );

  const accentMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: visual.accentHex,
      roughness: 0.45,
      metalness: 0.35,
      emissive: new THREE.Color(visual.accentHex),
      emissiveIntensity: 0.15,
      flatShading: true,
    }),
  );

  const bootMat = applyPS1Material(
    new THREE.MeshStandardMaterial({
      color: '#1b1f26',
      roughness: 0.6,
      metalness: 0.2,
      flatShading: true,
    }),
  );

  const bodyMaterials = [skinMat, faceFrontMat, hairMat, primaryMat, secondaryMat, accentMat, bootMat];

  // Segment lengths scaled by character height
  const legUpperLen = 0.41 * hScale;
  const legLowerLen = 0.40 * hScale;
  const footH = 0.09 * hScale;
  const basePelvisY = legUpperLen + legLowerLen + footH;

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15 * bulk, 1.15 * bulk),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Power aura ground ring (subtle, lights up during power charge/cast)
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 14),
    new THREE.MeshBasicMaterial({
      color: powerColorHex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  // Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32 * bulk * (isFem ? 0.96 : 1.02), 0.16 * hScale, 0.21 * bulk),
    secondaryMat,
  );
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Belt / waist trim
  const beltMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.34 * bulk, 0.05 * hScale, 0.23 * bulk),
    accentMat,
  );
  beltMesh.position.y = 0.06 * hScale;
  pelvis.add(beltMesh);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.08 * hScale, 0);
  pelvis.add(torso);

  const torsoH = 0.48 * hScale;
  const chestW = 0.39 * sW * (isFem ? 0.88 : 1.04);
  const chestD = 0.23 * bulk;

  // Tapered chest + waist for authentic PS1 Tekken-like silhouette
  const lowerTorso = new THREE.Mesh(
    new THREE.BoxGeometry(chestW * 0.82, torsoH * 0.42, chestD * 0.88),
    primaryMat,
  );
  lowerTorso.position.y = torsoH * 0.22;
  lowerTorso.castShadow = true;
  torso.add(lowerTorso);

  const upperChest = new THREE.Mesh(
    new THREE.BoxGeometry(chestW, torsoH * 0.58, chestD),
    primaryMat,
  );
  upperChest.position.y = torsoH * 0.7;
  upperChest.castShadow = true;
  torso.add(upperChest);

  // Outfit-specific 3D silhouette detail
  if (visual.outfitStyle === 'tactical_coat' || visual.outfitStyle === 'blazer') {
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.06, torsoH * 0.52, 0.04), secondaryMat);
    lapelL.position.set(-chestW * 0.22, torsoH * 0.72, chestD * 0.51);
    const lapelR = lapelL.clone();
    lapelR.position.x = chestW * 0.22;
    torso.add(lapelL, lapelR);

    if (visual.outfitStyle === 'tactical_coat') {
      const coatBack = new THREE.Mesh(
        new THREE.BoxGeometry(chestW * 0.96, 0.34 * hScale, 0.04),
        primaryMat,
      );
      coatBack.position.set(0, -0.15 * hScale, -chestD * 0.5);
      pelvis.add(coatBack);
    }
  } else if (visual.outfitStyle === 'combat_vest') {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(chestW * 0.92, torsoH * 0.46, chestD * 1.12),
      secondaryMat,
    );
    plate.position.y = torsoH * 0.72;
    torso.add(plate);
  } else if (visual.outfitStyle === 'hoodie_tech') {
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * bulk, 0.14 * hScale, 0.14 * bulk),
      secondaryMat,
    );
    hood.position.set(0, torsoH * 0.96, -chestD * 0.45);
    torso.add(hood);
  } else if (visual.outfitStyle === 'tunic_layered') {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * bulk, 0.26 * bulk, 0.26 * hScale, 6),
      primaryMat,
    );
    skirt.position.set(0, -0.1 * hScale, 0);
    pelvis.add(skirt);
  }

  // Shoulder pads / collar accent
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.2 * sW, 0.07 * hScale, 0.19 * bulk), accentMat);
  collar.position.set(0, torsoH + 0.01 * hScale, 0);
  torso.add(collar);

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, torsoH + 0.04 * hScale, 0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09 * hScale, 6), skinMat);
  neckMesh.position.y = 0.03 * hScale;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.14 * hScale, 0);
  neck.add(head);

  // Multi-material box so +Z has the pixel-art face!
  const headMaterials = [skinMat, skinMat, hairMat, skinMat, faceFrontMat, hairMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.23, 0.22), headMaterials);
  headMesh.castShadow = true;
  head.add(headMesh);

  const hairGroup = buildHairMesh(visual.hairStyle, hairMat);
  head.add(hairGroup);

  // Optional 3D character accessory (sunglasses, glasses, headband, scarf, earrings)
  if (visual.accessory && visual.accessory !== 'none') {
    if (visual.accessory === 'sunglasses' || visual.accessory === 'glasses') {
      const isDark = visual.accessory === 'sunglasses';
      const frameMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#111318' : '#d4af37',
        roughness: 0.3,
        metalness: 0.72,
      });
      const lensMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#090d16' : '#bae6fd',
        roughness: 0.15,
        metalness: isDark ? 0.65 : 0.25,
        transparent: !isDark,
        opacity: isDark ? 0.96 : 0.42,
      });
      const lensGeo = new THREE.BoxGeometry(0.068, 0.036, 0.014);
      const lensL = new THREE.Mesh(lensGeo, lensMat);
      lensL.position.set(-0.046, 0.012, 0.116);
      const lensR = new THREE.Mesh(lensGeo, lensMat);
      lensR.position.set(0.046, 0.012, 0.116);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.014), frameMat);
      bridge.position.set(0, 0.016, 0.117);
      const templeGeo = new THREE.BoxGeometry(0.01, 0.012, 0.14);
      const templeL = new THREE.Mesh(templeGeo, frameMat);
      templeL.position.set(-0.106, 0.016, 0.048);
      const templeR = new THREE.Mesh(templeGeo, frameMat);
      templeR.position.set(0.106, 0.016, 0.048);
      head.add(lensL, lensR, bridge, templeL, templeR);
    } else if (visual.accessory === 'headband') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.042, 0.236), accentMat);
      band.position.set(0, 0.072, 0.0);
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.03, 0.014),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 }),
      );
      plate.position.set(0, 0.072, 0.121);
      const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.15, 0.012), accentMat);
      tail1.position.set(-0.03, 0.01, -0.14);
      tail1.rotation.set(0.35, 0, 0.22);
      const tail2 = tail1.clone();
      tail2.position.x = 0.03;
      tail2.rotation.z = -0.22;
      head.add(band, plate, tail1, tail2);
    } else if (visual.accessory === 'scarf') {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.13, 0.085, 8),
        accentMat,
      );
      wrap.position.set(0, torsoH + 0.035 * hScale, 0);
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26 * hScale, 0.032), accentMat);
      drape.position.set(0.06, torsoH - 0.09 * hScale, chestD * 0.56);
      drape.rotation.z = -0.1;
      torso.add(wrap, drape);
    } else if (visual.accessory === 'earrings') {
      const silverMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.2,
        metalness: 0.9,
      });
      const ringGeo = new THREE.TorusGeometry(0.016, 0.005, 6, 10);
      const earL = new THREE.Mesh(ringGeo, silverMat);
      earL.position.set(-0.114, -0.02, 0.0);
      earL.rotation.y = Math.PI / 2;
      const earR = earL.clone();
      earR.position.x = 0.114;
      head.add(earL, earR);
    }
  }

  // Arms builder
  const armUpperLen = 0.29 * hScale;
  const armLowerLen = 0.27 * hScale;
  const armThick = (isFem ? 0.092 : 0.112) * bulk;
  const sleeveMat = visual.outfitStyle === 'martial_gi' || visual.outfitStyle === 'combat_vest' ? skinMat : primaryMat;

  function makeArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (chestW * 0.5 + armThick * 0.45), torsoH * 0.9, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.BoxGeometry(armThick * 1.15, armThick * 1.15, armThick * 1.15), primaryMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(armThick, armUpperLen, armThick), sleeveMat);
    upperArm.position.y = -armUpperLen * 0.5;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -armUpperLen, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(armThick * 0.88, armLowerLen, armThick * 0.88),
      visual.outfitStyle === 'blazer' || visual.outfitStyle === 'tactical_coat' ? primaryMat : skinMat,
    );
    forearm.position.y = -armLowerLen * 0.5;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Wristband / glove detail
    const wrist = new THREE.Mesh(new THREE.BoxGeometry(armThick * 0.96, 0.06, armThick * 0.96), accentMat);
    wrist.position.y = -armLowerLen + 0.03;
    elbow.add(wrist);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(armThick * 0.85, 0.1, armThick * 0.92), skinMat);
    hand.position.set(0, -armLowerLen - 0.04, 0.01);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs builder
  const legThick = (isFem ? 0.12 : 0.145) * bulk;

  function makeLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11 * bulk, -0.04 * hScale, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(legThick, legUpperLen, legThick * 1.05), secondaryMat);
    thigh.position.y = -legUpperLen * 0.5;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -legUpperLen, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(legThick * 0.84, legLowerLen, legThick * 0.88), secondaryMat);
    shin.position.y = -legLowerLen * 0.5;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(legThick * 0.92, footH, 0.22 * hScale), bootMat);
    foot.position.set(0, -legLowerLen - footH * 0.45, 0.05 * hScale);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee, foot };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Defensive shield dome (hidden until blocking with shield power)
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05 * hScale, 1),
    new THREE.MeshBasicMaterial({
      color: powerColorHex,
      transparent: true,
      opacity: 0.0,
      wireframe: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shieldDome.position.set(0, basePelvisY + 0.25, 0);
  shieldDome.visible = false;
  root.add(shieldDome);

  // William Duarte: Articulated 3D Armadura de Sombras attached to skeleton
  const shadowArmor =
    studentId === 'william_duarte' || powerId === 'manipulacao_sombras'
      ? attachShadowArmor({
          root,
          torso,
          head,
          leftShoulder: leftArm.shoulder,
          rightShoulder: rightArm.shoulder,
          leftElbow: leftArm.elbow,
          rightElbow: rightArm.elbow,
          hScale,
          bulk,
        })
      : undefined;

  // Bill: 4 Full 3D Animal Metamorphosis Forms (Gorila, Panda, Rinoceronte, T-Rex)
  const beastForms =
    studentId === 'bill' || powerId === 'metamorfose_animal' ? buildAllBeastForms(root) : undefined;

  // Prof. Jack: Blindfold, Six Eyes glint & Mugen Infinity Spatial Barrier
  const infinityRig =
    studentId === 'prof_jack' || powerId === 'ilimitado_seis_olhos'
      ? attachInfinityRig({ root, head, hScale })
      : undefined;

  // Lee: Authentic Rock Lee visual outfit details + 8 Inner Gates Dynamic Steam Aura
  const eightGatesRig =
    studentId === 'lee_oito_portoes' || powerId === 'oito_portoes'
      ? attachRockLeeDetailsAndGates({
          root,
          head,
          pelvis,
          leftElbow: leftArm.elbow,
          rightElbow: rightArm.elbow,
          leftKnee: leftLeg.knee,
          rightKnee: rightLeg.knee,
          hScale,
          bulk,
        })
      : undefined;

  // Malakor (Vilão): Bespoke Dual-Form Rig (1.92m Human w/ 5 Scar Stages & 12 Expressions + 3.80m Reafirmação Suprema 4-Armed Monster)
  const malakorRig =
    studentId === 'vilao_mahoraga' || powerId === 'mahoraga_adaptacao'
      ? buildMalakorDualRig(root, texturesToDispose)
      : undefined;

  // Brutus: Real-Time 3D Muscle Growth & Hypertrophy Scaling Aura
  const muscleGrowthRig =
    studentId === 'brutus_colosso' || powerId === 'hipertrofia_colossal'
      ? attachMuscleGrowthRig(root)
      : undefined;

  // Lucio Jonatham: Manic Razor-Sharp Fangs Grin, Crazed Eyes & Frenzy Aura
  const lucioRig =
    studentId === 'lucio_jonatham' || powerId === 'frenesi_presas'
      ? attachLucioRig({ root, head, hScale })
      : undefined;

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    auraRing,
    shieldDome,
    contactShadow,
    shadowArmor,
    beastForms,
    infinityRig,
    eightGatesRig,
    malakorRig,
    muscleGrowthRig,
    lucioRig,
    bodyMaterials,
    basePelvisY,
    height: visual.height,
    stance: visual.stance,
    texturesToDispose,
    dispose: () => {
      if (malakorRig) {
        // Detach GLB sub-roots BEFORE generic mesh traversal so shared cached GLB BufferGeometries stay intact!
        root.remove(malakorRig.human.root);
        root.remove(malakorRig.transformed.root);
        root.remove(malakorRig.domainMesh);
        malakorRig.dispose();
      }
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      texturesToDispose.forEach((t) => t.dispose());
    },
  };
}

function dampAngle(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

/**
 * Drives all articulated joints cleanly each frame based on current combat animation state.
 */
export function animateCharacterRig(
  rig: ArticulatedCharacterRig,
  clip: AnimClip,
  clipTime: number,
  elapsed: number,
  dt: number,
  airHeight: number,
  auraStrength: number,
  shieldStrength: number,
  invisibilityAlpha: number,
  isLevitating = false,
  lanceCharge = 0,
  metalShieldActive = false,
  shadowArmorActive = false,
  beastForm: BeastForm = 'none',
  specialState?: SpecialRigState,
): void {
  const speed = 15;
  let pelvisY = rig.basePelvisY;
  let pelvisPitch = 0;
  let pelvisRoll = 0;
  let torsoPitch = 0;
  let torsoYaw = 0;
  let headPitch = 0;

  let lShX = -0.35;
  let lShZ = 0.22;
  let lElX = -0.7;
  let rShX = -0.45;
  let rShZ = -0.22;
  let rElX = -0.8;

  let lHipX = -0.15;
  let lKneeX = 0.25;
  let rHipX = 0.15;
  let rKneeX = 0.22;

  // Stance baseline variation
  if (rig.stance === 'boxer') {
    torsoYaw = -0.25;
    lShX = -1.05;
    lElX = -1.45;
    rShX = -1.15;
    rElX = -1.55;
    lShZ = 0.15;
    rShZ = -0.15;
  } else if (rig.stance === 'martial') {
    torsoYaw = -0.35;
    lShX = -0.85;
    lElX = -0.6;
    rShX = -0.4;
    rElX = -1.35;
  } else if (rig.stance === 'brawler') {
    pelvisY -= 0.05;
    torsoPitch = 0.14;
    lShX = -0.7;
    lShZ = 0.35;
    lElX = -1.1;
    rShX = -0.8;
    rShZ = -0.35;
    rElX = -1.15;
  } else if (rig.stance === 'agile') {
    pelvisY -= 0.08;
    torsoPitch = 0.22;
    lHipX = -0.38;
    lKneeX = 0.65;
    rHipX = 0.28;
    rKneeX = 0.5;
  } else if (rig.stance === 'defensive') {
    torsoYaw = -0.2;
    lShX = -1.0;
    lElX = -1.25;
    rShX = -0.9;
    rElX = -1.2;
  } else {
    // poised
    torsoYaw = -0.15;
    lShX = -0.3;
    lElX = -0.5;
    rShX = -0.5;
    rElX = -0.7;
  }

  switch (clip) {
    case 'idle': {
      const bob = Math.sin(elapsed * 4.2) * 0.03;
      pelvisY += bob;
      lShX += Math.sin(elapsed * 4.2) * 0.06;
      rShX -= Math.sin(elapsed * 4.2) * 0.06;
      break;
    }
    case 'walk':
    case 'run': {
      const freq = clip === 'run' ? 12.5 : 8.2;
      const amp = clip === 'run' ? 0.85 : 0.52;
      const s = Math.sin(elapsed * freq);
      pelvisY += Math.abs(Math.cos(elapsed * freq)) * (clip === 'run' ? 0.07 : 0.035) - 0.04;
      torsoPitch = clip === 'run' ? 0.28 : 0.12;
      torsoYaw = s * 0.18;
      lHipX = s * amp;
      rHipX = -s * amp;
      lKneeX = Math.max(0.1, -s * amp * 1.15 + 0.35);
      rKneeX = Math.max(0.1, s * amp * 1.15 + 0.35);
      lShX = -s * amp * 0.9 - 0.3;
      rShX = s * amp * 0.9 - 0.3;
      lElX = -1.1;
      rElX = -1.1;
      break;
    }
    case 'retreat': {
      const s = Math.sin(elapsed * 10.0);
      torsoPitch = -0.1;
      lHipX = -s * 0.55;
      rHipX = s * 0.55;
      lKneeX = 0.45;
      rKneeX = 0.45;
      lShX = -1.1;
      rShX = -1.1;
      lElX = -1.3;
      rElX = -1.3;
      break;
    }
    case 'strafe_l':
    case 'strafe_r': {
      const dir = clip === 'strafe_l' ? 1 : -1;
      const s = Math.sin(elapsed * 10.5);
      pelvisY -= 0.06;
      pelvisRoll = dir * 0.12;
      lHipX = s * 0.45;
      rHipX = -s * 0.45;
      lKneeX = 0.55;
      rKneeX = 0.55;
      break;
    }
    case 'jump': {
      pelvisY += 0.06;
      torsoPitch = 0.18;
      lHipX = -0.65;
      lKneeX = 1.1;
      rHipX = -0.3;
      rKneeX = 0.7;
      lShX = -1.4;
      rShX = -1.4;
      lElX = -0.5;
      rElX = -0.5;
      break;
    }
    case 'punch': {
      const p = Math.min(1, clipTime / 0.36);
      const extend = Math.sin(p * Math.PI);
      torsoYaw = -0.35 + extend * 0.95;
      torsoPitch = 0.18 * extend;
      rShX = -1.55 * extend - 0.5 * (1 - extend);
      rElX = -0.12 * extend - 1.3 * (1 - extend);
      lShX = -0.9;
      lElX = -1.5;
      lHipX = -0.35;
      rHipX = 0.35;
      break;
    }
    case 'kick': {
      const p = Math.min(1, clipTime / 0.42);
      const ext = Math.sin(p * Math.PI);
      torsoPitch = -0.25 * ext;
      torsoYaw = -0.55 * ext;
      rHipX = -1.55 * ext;
      rKneeX = 0.15 * ext + 0.6 * (1 - ext);
      lHipX = 0.1;
      lKneeX = 0.2;
      lShX = -0.8;
      rShX = 0.45 * ext;
      break;
    }
    case 'heavy': {
      const p = Math.min(1, clipTime / 0.55);
      if (p < 0.38) {
        // Wind-up
        torsoYaw = -0.85;
        torsoPitch = -0.15;
        rShX = -2.2;
        rShZ = -0.5;
        rElX = -0.9;
      } else {
        // Impact smash
        const slam = Math.sin(((p - 0.38) / 0.62) * Math.PI);
        torsoYaw = 0.85 * slam;
        torsoPitch = 0.35 * slam;
        rShX = -1.6 * slam;
        rElX = -0.15;
        lShX = -0.4;
      }
      break;
    }
    case 'grab': {
      torsoPitch = 0.25;
      lShX = -1.45;
      rShX = -1.45;
      lShZ = -0.18;
      rShZ = 0.18;
      lElX = -0.45;
      rElX = -0.45;
      break;
    }
    case 'block': {
      pelvisY -= 0.08;
      torsoPitch = 0.1;
      lShX = -1.45;
      lShZ = -0.38;
      lElX = -1.65;
      rShX = -1.45;
      rShZ = 0.38;
      rElX = -1.65;
      lHipX = -0.35;
      lKneeX = 0.6;
      rHipX = 0.25;
      rKneeX = 0.55;
      break;
    }
    case 'dodge': {
      pelvisY -= 0.22;
      torsoPitch = 0.55;
      pelvisRoll = Math.sin(clipTime * 16) * 0.45;
      lHipX = -0.7;
      lKneeX = 1.2;
      rHipX = 0.3;
      rKneeX = 0.8;
      lShX = -0.5;
      rShX = -0.5;
      break;
    }
    case 'charge': {
      pelvisY -= 0.1;
      torsoPitch = 0.12;
      const shake = Math.sin(elapsed * 32) * 0.06;
      lShX = -1.25 + shake;
      rShX = -1.25 - shake;
      lShZ = 0.45;
      rShZ = -0.45;
      lElX = -1.35;
      rElX = -1.35;
      lHipX = -0.35;
      lKneeX = 0.65;
      rHipX = -0.35;
      rKneeX = 0.65;
      break;
    }
    case 'cast': {
      torsoPitch = 0.22;
      lShX = -1.6;
      rShX = -1.6;
      lShZ = 0.18;
      rShZ = -0.18;
      lElX = -0.15;
      rElX = -0.15;
      lHipX = -0.3;
      rHipX = 0.35;
      break;
    }
    case 'hit': {
      torsoPitch = -0.48;
      headPitch = -0.35;
      pelvisY -= 0.05;
      lShX = -0.3;
      lShZ = 0.65;
      rShX = -0.3;
      rShZ = -0.65;
      lElX = -0.4;
      rElX = -0.4;
      break;
    }
    case 'knockdown': {
      pelvisY = 0.22;
      pelvisPitch = -1.42;
      torsoPitch = -0.1;
      lShX = -0.6;
      lShZ = 0.7;
      rShX = -0.6;
      rShZ = -0.7;
      lHipX = 0.1;
      rHipX = -0.1;
      lKneeX = 0.3;
      rKneeX = 0.2;
      break;
    }
    case 'ko': {
      pelvisY = 0.16;
      pelvisPitch = -1.55;
      pelvisRoll = 0.15;
      torsoPitch = 0;
      lShX = -0.3;
      lShZ = 1.05;
      rShX = 0.1;
      rShZ = -0.95;
      lElX = -0.2;
      rElX = -0.35;
      lHipX = 0.05;
      rHipX = -0.05;
      lKneeX = 0.15;
      rKneeX = 0.1;
      break;
    }
    case 'surrender': {
      pelvisY = rig.basePelvisY * 0.55;
      torsoPitch = 0.1;
      headPitch = 0.35;
      lShX = -2.4;
      rShX = -2.4;
      lShZ = 0.35;
      rShZ = -0.35;
      lElX = -0.25;
      rElX = -0.25;
      lHipX = -1.1;
      lKneeX = 2.0;
      rHipX = -1.1;
      rKneeX = 2.0;
      break;
    }
    case 'victory': {
      // Heroic tournament champion pose: fist raised high to cheering stadium crowd with rhythmic power surge
      const pump = Math.sin(elapsed * 4.5);
      pelvisY += Math.max(0, pump) * 0.05;
      torsoPitch = -0.1;
      torsoYaw = Math.sin(elapsed * 1.4) * 0.16;
      headPitch = -0.14;
      rShX = -2.85 + pump * 0.18;
      rShZ = -0.28;
      rElX = -0.22;
      lShX = -0.45 + Math.cos(elapsed * 2.2) * 0.12;
      lShZ = 0.42;
      lElX = -0.85;
      lHipX = -0.18;
      lKneeX = 0.24;
      rHipX = 0.16;
      rKneeX = 0.14;
      break;
    }
    case 'summon_kaiju': {
      // Heroic Kaiju summoning command gesture: right arm raised diagonally skyward, left hand braced
      const surge = Math.sin(elapsed * 8) * 0.08;
      pelvisY -= 0.04;
      torsoPitch = -0.08;
      torsoYaw = -0.32;
      headPitch = -0.06;
      rShX = -2.35 + surge;
      rShZ = -0.32;
      rElX = -0.18;
      lShX = -0.65;
      lShZ = 0.42;
      lElX = -1.1;
      lHipX = -0.22;
      lKneeX = 0.34;
      rHipX = 0.18;
      rKneeX = 0.22;
      break;
    }
    case 'command_attack': {
      // Sharp forward attack command: right arm pointing decisively at the enemy
      pelvisY -= 0.05;
      torsoPitch = 0.14;
      torsoYaw = -0.38;
      rShX = -1.52;
      rShZ = -0.08;
      rElX = -0.06;
      lShX = 0.25;
      lShZ = 0.34;
      lElX = -0.85;
      lHipX = -0.28;
      lKneeX = 0.36;
      rHipX = 0.22;
      rKneeX = 0.24;
      break;
    }
    case 'mega_command': {
      // Dramatic Mega Evolution activation: arms cross then fling wide skyward with energy surge!
      const p = Math.min(1, clipTime / 1.1);
      if (p < 0.38) {
        torsoPitch = 0.16;
        lShX = -1.25;
        lShZ = -0.45;
        lElX = -1.35;
        rShX = -1.25;
        rShZ = 0.45;
        rElX = -1.35;
      } else {
        const pulse = Math.sin(elapsed * 14) * 0.07;
        torsoPitch = -0.18;
        headPitch = -0.18;
        lShX = -2.25 + pulse;
        lShZ = 0.72;
        lElX = -0.22;
        rShX = -2.25 - pulse;
        rShZ = -0.72;
        rElX = -0.22;
      }
      lHipX = -0.26;
      lKneeX = 0.42;
      rHipX = 0.26;
      rKneeX = 0.34;
      break;
    }
  }

  // Pedro Azevedo v2.0 Anime Aerial Levitation Pose & Magnetic Rings
  if (isLevitating && clip !== 'ko' && clip !== 'knockdown' && clip !== 'surrender') {
    lHipX = 0.25;
    lKneeX = 0.45;
    rHipX = -0.15;
    rKneeX = 0.25;
  }

  // Pedro Azevedo v2.0 Liquid Metal Lance Charging Pose (Skill 6)
  if (lanceCharge > 0.01 && clip === 'charge') {
    rShX = -1.42;
    rShZ = -0.08;
    rElX = -0.18;
    lShX = -0.55;
    lElX = -0.9;
    torsoYaw = -0.22;
  }

  rig.pelvis.position.y = dampAngle(rig.pelvis.position.y, pelvisY + airHeight, speed, dt);
  rig.pelvis.rotation.x = dampAngle(rig.pelvis.rotation.x, pelvisPitch, speed, dt);
  rig.pelvis.rotation.z = dampAngle(rig.pelvis.rotation.z, pelvisRoll, speed, dt);

  rig.torso.rotation.x = dampAngle(rig.torso.rotation.x, torsoPitch, speed, dt);
  rig.torso.rotation.y = dampAngle(rig.torso.rotation.y, torsoYaw, speed, dt);
  rig.head.rotation.x = dampAngle(rig.head.rotation.x, headPitch, speed, dt);

  rig.leftShoulder.rotation.x = dampAngle(rig.leftShoulder.rotation.x, lShX, speed, dt);
  rig.leftShoulder.rotation.z = dampAngle(rig.leftShoulder.rotation.z, lShZ, speed, dt);
  rig.leftElbow.rotation.x = dampAngle(rig.leftElbow.rotation.x, lElX, speed, dt);

  rig.rightShoulder.rotation.x = dampAngle(rig.rightShoulder.rotation.x, rShX, speed, dt);
  rig.rightShoulder.rotation.z = dampAngle(rig.rightShoulder.rotation.z, rShZ, speed, dt);
  rig.rightElbow.rotation.x = dampAngle(rig.rightElbow.rotation.x, rElX, speed, dt);

  rig.leftHip.rotation.x = dampAngle(rig.leftHip.rotation.x, lHipX, speed, dt);
  rig.leftKnee.rotation.x = dampAngle(rig.leftKnee.rotation.x, lKneeX, speed, dt);
  rig.rightHip.rotation.x = dampAngle(rig.rightHip.rotation.x, rHipX, speed, dt);
  rig.rightKnee.rotation.x = dampAngle(rig.rightKnee.rotation.x, rKneeX, speed, dt);

  // Magnetic Levitation Rings animation under boots
  if (rig.flightAura && rig.flightRingOuter && rig.flightRingInner) {
    rig.flightAura.visible = isLevitating;
    if (isLevitating) {
      rig.flightAura.position.y = Math.max(0.06, airHeight - 0.04);
      rig.flightRingOuter.rotation.z += dt * 4.5;
      rig.flightRingInner.rotation.z -= dt * 6.5;
    }
  }

  // Condensing Liquid Metal Drop -> Hypersonic Lance visual animation (legacy fallback)
  if (rig.liquidMetalDrop && !rig.pedroLRig) {
    const showDrop = lanceCharge > 0.01;
    rig.liquidMetalDrop.visible = showDrop;
    if (showDrop) {
      rig.liquidMetalDrop.position.set(0.32, 1.52 + airHeight, 0.74);
      rig.liquidMetalDrop.rotation.y += dt * 10;
      const espessura = 1.5 - lanceCharge * 1.15;
      const comprimento = 1.0 + lanceCharge * 3.2;
      rig.liquidMetalDrop.scale.set(espessura, espessura, comprimento);
      const dropMat = rig.liquidMetalDrop.material as THREE.MeshStandardMaterial;
      dropMat.emissive.setHex(lanceCharge >= 0.9 ? 0xffc83b : 0x1e90ff);
      dropMat.emissiveIntensity = 0.75 + lanceCharge * 0.95;
    }
  }

  // Legacy Metal Shield fallback
  if (rig.metalShield && !rig.pedroLRig) {
    rig.metalShield.visible = metalShieldActive;
    if (metalShieldActive) {
      rig.metalShield.position.y = airHeight + 1.06;
      rig.metalShield.rotation.y += dt * (lanceCharge > 0.01 ? 4.6 : 3.2);
      const ms = 1.0 + Math.sin(elapsed * 9) * 0.035;
      rig.metalShield.scale.set(ms, ms, ms);
    }
  }

  // Pedro L (Naruto Storm 3 Cel-Shaded 3D Rig): 5-finger hands, black-eye expressions & Lv.15-100 magnetic VFX
  if (rig.pedroLRig) {
    animatePedroLSpecialRig(
      rig,
      clip,
      elapsed,
      dt,
      airHeight,
      isLevitating,
      lanceCharge,
      metalShieldActive,
    );
  }

  // William Duarte: Armadura de Sombras animation
  if (rig.shadowArmor) {
    animateShadowArmor(rig.shadowArmor, shadowArmorActive, elapsed, dt, airHeight);
  }

  // Bill: 4 3D Animal Metamorphosis Forms swap & animation
  let beastShadowMult = 1.0;
  let hideHumanBody = false;
  if (rig.beastForms) {
    const isBeast = beastForm !== 'none';
    if (isBeast) hideHumanBody = true;
    const keys: Exclude<BeastForm, 'none'>[] = ['gorilla', 'panda', 'rhino', 'trex'];
    for (const k of keys) {
      rig.beastForms[k].root.visible = beastForm === k;
    }
    if (isBeast) {
      animateBeastForm(rig.beastForms[beastForm], beastForm, clip, clipTime, elapsed, dt, airHeight);
      beastShadowMult =
        beastForm === 'trex' ? 1.85 : beastForm === 'rhino' ? 1.72 : beastForm === 'gorilla' ? 1.42 : 1.36;
    }
  }

  // Prof. Jack: Mugen Infinity spatial barrier & Six Eyes glow
  if (rig.infinityRig) {
    animateInfinityRig(rig.infinityRig, Boolean(specialState?.infinityActive), elapsed, dt, airHeight);
  }

  // Lee: 8 Inner Gates chakra steam aura & crimson heat progression
  if (rig.eightGatesRig) {
    animateEightGatesRig(
      rig.eightGatesRig,
      rig.bodyMaterials,
      specialState?.gateStage ?? 0,
      elapsed,
      dt,
      airHeight,
    );
  }

  // Malakor (Vilão): Real GLB Dual-Form Rig (human.glb ~2.15u + Malakor-Android.glb ~3.05u, 4 Arms)
  if (rig.malakorRig) {
    hideHumanBody = true;
    const malakorOut = animateMalakorDualRig(
      rig.malakorRig,
      {
        form: specialState?.malakorForm ?? 'HUMANO',
        hpRatio: specialState?.malakorHpRatio,
        scarStage: specialState?.malakorScarStage ?? 1,
        generalAdaptation: specialState?.malakorGeneralAdaptation ?? 0,
        expression: specialState?.malakorExpression ?? 'neutro',
        transformProgress: specialState?.malakorTransformProgress ?? 0,
        domainActive: Boolean(specialState?.malakorDomainActive),
        bodyEvolutionActive: Boolean(specialState?.malakorBodyEvolutionActive),
        predatorActive: Boolean(specialState?.malakorPredatorActive),
        regenGlowActive: Boolean(specialState?.malakorRegenGlowActive),
        showEnergyBlades: Boolean(specialState?.malakorShowEnergyBlades),
        boneBladeCharge: specialState?.malakorBoneBladeCharge ?? 0,
        fourArmComboStep: specialState?.malakorFourArmComboStep ?? 0,
        humanBoxingStep: specialState?.malakorHumanBoxingStep,
      },
      clip,
      clipTime,
      elapsed,
      dt,
      airHeight,
    );
    beastShadowMult = Math.max(beastShadowMult, malakorOut.shadowMult);
  }

  // Brutus: Real-Time 3D Muscle Growth scaling
  if (rig.muscleGrowthRig) {
    const stage = specialState?.muscleStage ?? 0;
    animateMuscleGrowthRig(rig, rig.muscleGrowthRig, stage, elapsed, dt);
  }

  // Lucio Jonatham: Manic wide fanged grin twitch & high-speed frenzy aura
  if (rig.lucioRig) {
    animateLucioRig(rig, rig.lucioRig, Boolean(specialState?.frenzyActive), elapsed, dt, airHeight);
  }

  // Mistushi: Vínculo Pactual 3-Form morphing (Human / Demon w/ red smoke & jaw / Angel w/ wings & halo)
  if (rig.mistushiRig) {
    animateMistushiRig(
      rig,
      rig.mistushiRig,
      {
        pact: specialState?.mistushiPact ?? 'human',
        transformProgress: specialState?.mistushiTransformProgress ?? 0,
        transformTarget: specialState?.mistushiTransformTarget ?? (specialState?.mistushiPact ?? 'human'),
        furyActive: Boolean(specialState?.mistushiFuryActive),
        regenActive: Boolean(specialState?.mistushiRegenActive),
      },
      clip,
      clipTime,
      elapsed,
      dt,
      airHeight,
    );
  }

  // Maike: Domínio Dimensional (1.75m Human + Intangibility + 5s Transformation + 5.00m Titã do Vazio)
  if (rig.maikeRig) {
    const maikeOut = animateMaikeRig(
      rig,
      rig.maikeRig,
      {
        form: specialState?.maikeForm ?? 'human',
        intangible: Boolean(specialState?.maikeIntangible),
        isTransforming: Boolean(specialState?.maikeTransforming),
        transformProgress: specialState?.maikeTransformProgress ?? 0,
        equippedWeapon: specialState?.maikeEquippedWeapon ?? null,
        portalActive: Boolean(specialState?.maikePortalActive),
        portalPurpose: specialState?.maikePortalPurpose ?? 'none',
        presencePulse: specialState?.maikePresencePulse ?? 0,
        humanExpression: specialState?.maikeHumanExpression ?? 'timido',
        titanExpression: specialState?.maikeTitanExpression ?? 'ameacador',
      },
      clip,
      clipTime,
      elapsed,
      dt,
      airHeight,
    );
    beastShadowMult = Math.max(beastShadowMult, maikeOut.shadowMult);
  }

  // Clark Kenny: 1.90m Superforça + Independent 3D Sunglasses Physics + Dual Posture & 13 Expressions
  if (rig.clarkRig) {
    animateClarkRig(
      rig,
      rig.clarkRig,
      {
        mood: specialState?.clarkMood ?? 'relaxed',
        glassesState: specialState?.clarkGlassesState ?? 'intact',
        glassesAttached: specialState?.clarkGlassesAttached ?? true,
        expression: specialState?.clarkExpression ?? 'charming_smile',
        adjustGlassesTimer: specialState?.clarkAdjustGlassesTimer ?? 0,
        holdingObject: Boolean(specialState?.clarkHoldingObject),
        holdingTwoHands: Boolean(specialState?.clarkHoldingTwoHands),
        droppedGlassesActive: Boolean(specialState?.clarkDroppedGlassesActive),
        droppedGlassesPos: specialState?.clarkDroppedGlassesPos,
        droppedGlassesRot: specialState?.clarkDroppedGlassesRot,
        triggerShatter: Boolean(specialState?.clarkTriggerShatter),
        activeSuperMove: specialState?.clarkActiveSuperMove ?? null,
        superMoveTimer: specialState?.clarkSuperMoveTimer ?? 0,
      },
      clip,
      clipTime,
      elapsed,
      dt,
      airHeight,
    );
  }

  // VX: 1.92m Four Elements + 2 Cosmetic Skins + 6 Animated Expressions + Elemental Overlays
  if (rig.vxRig) {
    animateVxRig(rig.vxRig, undefined, clip, elapsed, dt);
  }

  // Os Seis Demônios Primordiais & Nexus: live anatomical & elemental rig animation
  if (rig.primordialRig) {
    animatePrimordialDemonRig(rig.primordialRig, clip, elapsed, dt);
  }

  if (rig.beastForms || rig.malakorRig) {
    rig.pelvis.visible = !hideHumanBody;
  }

  // Contact shadow shrinks slightly while airborne and scales up for massive forms
  const shadowScale = Math.max(0.55, 1 - airHeight * 0.25) * beastShadowMult;
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  // Power Aura Ring
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  auraMat.opacity = dampAngle(auraMat.opacity, auraStrength * 0.72, 10, dt);
  rig.auraRing.rotation.z += dt * (1.8 + auraStrength * 4);
  const aScale = (1 + Math.sin(elapsed * 8) * 0.08 + auraStrength * 0.28) * Math.max(1, beastShadowMult * 0.85);
  rig.auraRing.scale.set(aScale, aScale, 1);

  // Shield Dome (never render generic blue sphere around Pedro L)
  const shieldMat = rig.shieldDome.material as THREE.MeshBasicMaterial;
  if (shieldStrength > 0.02 && !metalShieldActive && !rig.pedroLRig) {
    rig.shieldDome.visible = true;
    rig.shieldDome.position.y = airHeight + (beastForm === 'trex' ? 1.45 : 1.05);
    const sDome = beastForm === 'trex' ? 1.65 : beastForm === 'rhino' ? 1.48 : beastForm !== 'none' ? 1.32 : 1.0;
    rig.shieldDome.scale.setScalar(sDome);
    shieldMat.opacity = dampAngle(shieldMat.opacity, shieldStrength * 0.34, 12, dt);
    rig.shieldDome.rotation.y += dt * 1.4;
  } else {
    rig.shieldDome.visible = false;
    shieldMat.opacity = 0;
  }

  // Invisibility / stealth translucency (Maike manages intangibility opacity inside animateMaikeRig)
  if (!rig.maikeRig) {
    const targetAlpha = THREE.MathUtils.clamp(invisibilityAlpha, 0.14, 1.0);
    const isTransparent = targetAlpha < 0.96;
    for (const m of rig.bodyMaterials) {
      if (m.transparent !== isTransparent) {
        m.transparent = isTransparent;
        m.needsUpdate = true;
      }
      m.opacity = dampAngle(m.opacity, targetAlpha, 10, dt);
    }
  }
}
