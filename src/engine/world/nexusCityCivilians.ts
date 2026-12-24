import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';

/**
 * NEXUS CITY CIVILIANS SYSTEM (ETAPA 4 — CIDADE NEXUS 2.0)
 *
 * Populates Cidade Nexus 2.0 with distinct, non-student urban residents
 * (merchants, baristas, waiters, guards, tourists, joggers, beachgoers, couriers)
 * following natural sidewalk/plaza/boardwalk loops and schedule visibility.
 *
 * Strictly separate from Academy student rosters (zero duplicate student IDs!)
 * and optimized for Android with automatic distance culling & LOD throttling.
 */

export interface CityCivilianSpec {
  id: string;
  name: string;
  role: string;
  greeting: string;
  shirtHex: string;
  pantsHex: string;
  hairHex: string;
  skinHex: string;
  waypoints: [number, number][];
  speed: number;
  activePeriods: DayPeriod[];
}

interface CivilianActor {
  spec: CityCivilianSpec;
  root: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  wpIdx: number;
  pauseTimer: number;
  walkCycle: number;
  lodAcc: number;
}

const CIVILIAN_ROSTER: CityCivilianSpec[] = [
  {
    id: 'civ_barista_hana',
    name: 'Hana (Barista)',
    role: 'Cafeteria Aurora',
    greeting: 'Bem-vindo à Cafeteria Aurora! Hoje o café gelado está especial para estudantes da Academia Nexus.',
    shirtHex: '#7c2d12',
    pantsHex: '#1e293b',
    hairHex: '#3b2417',
    skinHex: '#f1c7ad',
    waypoints: [[-31, -12], [-29, -8], [-31, -15]],
    speed: 1.0,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_comerciante_kenji',
    name: 'Sr. Kenji (Comerciante)',
    role: 'Centro Comercial Nexus',
    greeting: 'Equipamentos novos chegaram no Shopping Nexus! Passa lá depois das aulas.',
    shirtHex: '#1d4ed8',
    pantsHex: '#334155',
    hairHex: '#1f2937',
    skinHex: '#eab99a',
    waypoints: [[-34, 8], [-34, 16], [-30, 12]],
    speed: 1.15,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_guarda_roberto',
    name: 'Guarda Roberto',
    role: 'Segurança Urbana',
    greeting: 'Tudo tranquilo na Praça Central hoje. Lembre-se de usar as faixas de pedestres!',
    shirtHex: '#0f172a',
    pantsHex: '#0f172a',
    hairHex: '#475569',
    skinHex: '#c68d67',
    waypoints: [[-14, -14], [14, -14], [14, 14], [-14, 14]],
    speed: 1.4,
    activePeriods: ['manha', 'tarde', 'entardecer', 'noite'],
  },
  {
    id: 'civ_turista_clara',
    name: 'Clara (Turista)',
    role: 'Visitante da Ilha Nexus',
    greeting: 'A vista do calçadão costeiro e do monotrilho é incrível! Vocês estudam mesmo na Academia?',
    shirtHex: '#ec4899',
    pantsHex: '#f8fafc',
    hairHex: '#92400e',
    skinHex: '#f5ccb4',
    waypoints: [[-12, 74], [18, 74], [26, 86], [-18, 86]],
    speed: 1.35,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_atleta_diego',
    name: 'Diego (Corredor)',
    role: 'Distrito Esportivo',
    greeting: 'Nada melhor que correr pela pista urbana de Cidade Nexus para manter o ritmo!',
    shirtHex: '#ef4444',
    pantsHex: '#111827',
    hairHex: '#111827',
    skinHex: '#b47a56',
    waypoints: [[56, -42], [92, -42], [92, -6], [56, -6]],
    speed: 3.1,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_entregador_lucas',
    name: 'Entregador Lucas',
    role: 'Entregas Rápidas Nexus',
    greeting: 'Entrega urgente para o Bairro Residencial! Com licença, estudante!',
    shirtHex: '#f59e0b',
    pantsHex: '#1e293b',
    hairHex: '#27272a',
    skinHex: '#dfb195',
    waypoints: [[-56, -46], [-86, -46], [-86, 12], [-56, 12]],
    speed: 2.35,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_pescador_arthur',
    name: 'Pescador Arthur',
    role: 'Píer Costeiro',
    greeting: 'A maré hoje está calma. Excelente dia para pescar no píer de Cidade Nexus.',
    shirtHex: '#0d9488',
    pantsHex: '#78350f',
    hairHex: '#cbd5e1',
    skinHex: '#d4a17e',
    waypoints: [[4, 96], [4, 108], [6, 102]],
    speed: 0.9,
    activePeriods: ['manha', 'tarde', 'entardecer', 'noite'],
  },
  {
    id: 'civ_moradora_sofia',
    name: 'Sofia (Moradora)',
    role: 'Bairro Residencial',
    greeting: 'Adoro passear pela praça do bairro residencial no fim de tarde.',
    shirtHex: '#8b5cf6',
    pantsHex: '#334155',
    hairHex: '#1e1b4b',
    skinHex: '#f2c8ae',
    waypoints: [[-74, -8], [-64, 14], [-86, 20], [-90, -8]],
    speed: 1.25,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_arcade_ren',
    name: 'Ren (Gerente do Arcade)',
    role: 'Distrito de Lazer',
    greeting: 'O Fliperama e o Karaokê ficam ainda mais animados à noite! Aparece com seus colegas!',
    shirtHex: '#06b6d4',
    pantsHex: '#0f172a',
    hairHex: '#111827',
    skinHex: '#eec2a7',
    waypoints: [[42, 16], [56, 26], [46, 36], [36, 24]],
    speed: 1.3,
    activePeriods: ['tarde', 'entardecer', 'noite'],
  },
  {
    id: 'civ_padaria_marta',
    name: 'Dona Marta (Padeira)',
    role: 'Padaria & Mercado Nexus',
    greeting: 'Pão quentinho saindo agora! Estudantes da Academia Nexus têm desconto.',
    shirtHex: '#f8fafc',
    pantsHex: '#475569',
    hairHex: '#713f12',
    skinHex: '#e3b293',
    waypoints: [[31, 6], [33, 14], [30, 10]],
    speed: 0.95,
    activePeriods: ['manha', 'tarde'],
  },
  {
    id: 'civ_surfista_kaio',
    name: 'Kaio (Surfista)',
    role: 'Praia de Cidade Nexus',
    greeting: 'As ondas no setor costeiro estão perfeitas hoje!',
    shirtHex: '#facc15',
    pantsHex: '#0284c7',
    hairHex: '#a16207',
    skinHex: '#c88c62',
    waypoints: [[-36, 86], [-12, 88], [-24, 96]],
    speed: 1.45,
    activePeriods: ['manha', 'tarde', 'entardecer'],
  },
  {
    id: 'civ_fotografa_yumi',
    name: 'Yumi (Fotógrafa)',
    role: 'Mirante & Praça de Festivais',
    greeting: 'Estou fotografando o pôr do sol no mirante da cidade. A iluminação está maravilhosa!',
    shirtHex: '#16a34a',
    pantsHex: '#1f2937',
    hairHex: '#18181b',
    skinHex: '#f5ccb5',
    waypoints: [[64, 68], [82, 76], [74, 88], [58, 78]],
    speed: 1.2,
    activePeriods: ['tarde', 'entardecer', 'noite'],
  },
];

export class NexusCityCivilians {
  public readonly group = new THREE.Group();
  private actors: CivilianActor[] = [];
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor() {
    this.group.name = 'NexusCityCivilians';
    this.buildRoster();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildRoster(): void {
    const torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.24));
    const limbGeo = this.trackGeo(new THREE.BoxGeometry(0.13, 0.58, 0.14));
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.72, 0.16));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
    const hairGeo = this.trackGeo(new THREE.SphereGeometry(0.172, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const shoeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 }));

    for (let i = 0; i < CIVILIAN_ROSTER.length; i++) {
      const spec = CIVILIAN_ROSTER[i];
      const root = new THREE.Group();
      const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: spec.shirtHex, roughness: 0.78 }));
      const pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: spec.pantsHex, roughness: 0.82 }));
      const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: spec.skinHex, roughness: 0.72 }));
      const hairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: spec.hairHex, roughness: 0.82 }));

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.06;
      torso.castShadow = true;
      root.add(torso);

      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.position.set(-0.29, 1.02, 0);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.position.set(0.29, 1.02, 0);
      root.add(leftArm, rightArm);

      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.11, 0.4, 0);
      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.11, 0.4, 0);
      const shoeL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.1, 0.24)), shoeMat);
      shoeL.position.set(0, -0.35, 0.04);
      leftLeg.add(shoeL);
      const shoeR = shoeL.clone();
      rightLeg.add(shoeR);
      root.add(leftLeg, rightLeg);

      const head = new THREE.Group();
      head.position.y = 1.5;
      const skull = new THREE.Mesh(headGeo, skinMat);
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.y = 0.02;
      head.add(skull, hair);
      root.add(head);

      const start = spec.waypoints[0];
      root.position.set(start[0], 0, start[1]);
      this.group.add(root);

      this.actors.push({
        spec,
        root,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        head,
        pos: new THREE.Vector3(start[0], 0, start[1]),
        yaw: i * 0.9,
        wpIdx: 1 % spec.waypoints.length,
        pauseTimer: (i % 3) * 0.7,
        walkCycle: i * 1.4,
        lodAcc: 0,
      });
    }
  }

  public update(dt: number, period: DayPeriod, playerPos: THREE.Vector3, maxDist = 72): void {
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const activeNow = a.spec.activePeriods.includes(period);
      const distPlayer = a.pos.distanceTo(playerPos);

      if (!activeNow || distPlayer > maxDist) {
        a.root.visible = false;
        continue;
      }
      a.root.visible = true;

      // Throttle distant civilian animation updates for Android FPS
      const isFar = distPlayer > 28;
      a.lodAcc += dt;
      if (isFar && a.lodAcc < 0.07) continue;
      const stepDt = isFar ? a.lodAcc : dt;
      a.lodAcc = 0;

      if (distPlayer < 2.6) {
        // Politely pause and face the player when nearby
        const toPlayer = Math.atan2(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
        const diff = Math.atan2(Math.sin(toPlayer - a.yaw), Math.cos(toPlayer - a.yaw));
        a.yaw += diff * Math.min(1, stepDt * 6);
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 8, stepDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 8, stepDt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 8, stepDt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -0.45, 7, stepDt);
      } else if (a.pauseTimer > 0) {
        a.pauseTimer -= stepDt;
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 8, stepDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 8, stepDt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 8, stepDt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, 0, 8, stepDt);
        a.head.rotation.y = Math.sin(a.walkCycle * 0.5) * 0.25;
      } else {
        const target = a.spec.waypoints[a.wpIdx];
        const dx = target[0] - a.pos.x;
        const dz = target[1] - a.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.55) {
          a.wpIdx = (a.wpIdx + 1) % a.spec.waypoints.length;
          a.pauseTimer = 1.5 + (i % 4) * 0.8;
        } else {
          a.pos.x += (dx / dist) * a.spec.speed * stepDt;
          a.pos.z += (dz / dist) * a.spec.speed * stepDt;
          const wantYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(wantYaw - a.yaw), Math.cos(wantYaw - a.yaw));
          a.yaw += diff * Math.min(1, stepDt * 7);

          a.walkCycle += stepDt * (a.spec.speed * 4.2);
          const swing = Math.sin(a.walkCycle) * (a.spec.speed > 2.2 ? 0.65 : 0.42);
          a.leftLeg.rotation.x = swing;
          a.rightLeg.rotation.x = -swing;
          a.leftArm.rotation.x = -swing * 0.72;
          a.rightArm.rotation.x = swing * 0.72;
          a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, 0, 6, stepDt);
        }
      }

      a.root.position.copy(a.pos);
      a.root.rotation.y = a.yaw;
    }
  }

  public getVisibleCivilians(): { id: string; name: string; role: string; greeting: string; pos: THREE.Vector3 }[] {
    const out: { id: string; name: string; role: string; greeting: string; pos: THREE.Vector3 }[] = [];
    for (const a of this.actors) {
      if (!a.root.visible) continue;
      out.push({
        id: a.spec.id,
        name: a.spec.name,
        role: a.spec.role,
        greeting: a.spec.greeting,
        pos: a.pos,
      });
    }
    return out;
  }

  public dispose(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.disposableGeos = [];
    this.disposableMats = [];
    this.actors = [];
  }
}
