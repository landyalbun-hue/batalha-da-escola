import * as THREE from 'three';
import type { DayPeriod } from '../../data/campusSchedule';

/**
 * NEXUS CITY TRAFFIC SYSTEM (ETAPA 4 — CIDADE NEXUS 2.0)
 *
 * Lightweight, Android-optimized 3D urban vehicle & traffic-signal simulation
 * running strictly along Cidade Nexus 2.0's dedicated asphalt avenues:
 *  - North-South West Boulevard (x = -23, northbound & southbound lanes)
 *  - North-South East Boulevard (x = +23, northbound & southbound lanes)
 *  - East-West Commercial Avenue (z = -24, eastbound & westbound lanes)
 *  - East-West Coastal/Leisure Avenue (z = +52, eastbound & westbound lanes)
 *
 * Features:
 *  - Working 3D traffic signals (red / yellow / green) at the main intersections
 *  - Cars, city buses, and cyclists smoothly slowing & stopping for red lights and player crossings
 *  - Headlights & taillights that automatically illuminate at dusk & night
 *  - Zero sidewalk/building collisions (vehicles remain strictly centered in road lanes)
 */

interface TrafficLightPole {
  axis: 'ns' | 'ew';
  x: number;
  z: number;
  redMat: THREE.MeshBasicMaterial;
  yellowMat: THREE.MeshBasicMaterial;
  greenMat: THREE.MeshBasicMaterial;
}

interface MovingVehicle {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.MeshBasicMaterial;
  kind: 'car' | 'bus' | 'bicycle';
  axis: 'ns' | 'ew';
  dir: 1 | -1;
  laneCoord: number;
  posCoord: number;
  minCoord: number;
  maxCoord: number;
  maxSpeed: number;
  curSpeed: number;
  length: number;
}

export class NexusCityTraffic {
  public readonly group = new THREE.Group();

  private vehicles: MovingVehicle[] = [];
  private lights: TrafficLightPole[] = [];
  private signalTimer = 0;

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor() {
    this.group.name = 'NexusCityTraffic';
    this.buildTrafficLights();
    this.buildParkedCars();
    this.buildMovingVehicles();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildTrafficLights(): void {
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 6));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.14));
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 1.25, 0.36));
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.13, 6, 6));
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.4 }));
    const boxMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 }));

    const placements: { x: number; z: number; yaw: number; axis: 'ns' | 'ew' }[] = [
      { x: -17.5, z: -18.5, yaw: 0, axis: 'ns' },
      { x: 17.5, z: -18.5, yaw: Math.PI, axis: 'ns' },
      { x: -28.5, z: -29.5, yaw: Math.PI * 0.5, axis: 'ew' },
      { x: 28.5, z: -29.5, yaw: -Math.PI * 0.5, axis: 'ew' },
      { x: -17.5, z: 46.5, yaw: 0, axis: 'ns' },
      { x: 17.5, z: 46.5, yaw: Math.PI, axis: 'ns' },
    ];

    for (const p of placements) {
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.yaw;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.6;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-1.1, 4.9, 0);
      const box = new THREE.Mesh(boxGeo, boxMat);
      box.position.set(-1.9, 4.5, 0);

      const redMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#450a0a' }));
      const yellowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#422006' }));
      const greenMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#052e16' }));

      const rMesh = new THREE.Mesh(bulbGeo, redMat);
      rMesh.position.set(-1.9, 4.86, 0.16);
      const yMesh = new THREE.Mesh(bulbGeo, yellowMat);
      yMesh.position.set(-1.9, 4.5, 0.16);
      const gMesh = new THREE.Mesh(bulbGeo, greenMat);
      gMesh.position.set(-1.9, 4.14, 0.16);

      g.add(pole, arm, box, rMesh, yMesh, gMesh);
      this.group.add(g);

      this.lights.push({ axis: p.axis, x: p.x, z: p.z, redMat, yellowMat, greenMat });
    }
  }

  private createVehicleMesh(
    kind: 'car' | 'bus' | 'bicycle',
    bodyColor: string,
  ): { root: THREE.Group; wheels: THREE.Mesh[]; headlights: THREE.MeshBasicMaterial } {
    const root = new THREE.Group();
    const wheels: THREE.Mesh[] = [];
    const paintMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.34, metalness: 0.42 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.18, metalness: 0.72 }),
    );
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 }));
    const headlights = this.trackMat(new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
    const tailMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));

    if (kind === 'bus') {
      const hull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.35, 2.35, 7.6)), paintMat);
      hull.position.y = 1.55;
      hull.castShadow = true;
      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.39, 0.45, 7.64)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })),
      );
      stripe.position.y = 1.1;
      const wind = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.39, 0.92, 6.9)), glassMat);
      wind.position.y = 2.02;
      const hl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.24, 0.08)), headlights);
      hl.position.set(0, 0.88, 3.82);
      const tl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.24, 0.08)), tailMat);
      tl.position.set(0, 0.92, -3.82);
      root.add(hull, stripe, wind, hl, tl);

      const wGeo = this.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 10));
      wGeo.rotateZ(Math.PI * 0.5);
      for (const [wx, wz] of [[-1.12, 2.3], [1.12, 2.3], [-1.12, -2.3], [1.12, -2.3]]) {
        const w = new THREE.Mesh(wGeo, tireMat);
        w.position.set(wx, 0.46, wz);
        root.add(w);
        wheels.push(w);
      }
    } else if (kind === 'car') {
      const lower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.86, 0.68, 4.1)), paintMat);
      lower.position.y = 0.68;
      lower.castShadow = true;
      const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.62, 0.58, 2.15)), paintMat);
      cabin.position.set(0, 1.24, -0.15);
      const glass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.66, 0.44, 1.95)), glassMat);
      glass.position.set(0, 1.24, -0.15);
      const hl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.52, 0.18, 0.08)), headlights);
      hl.position.set(0, 0.72, 2.06);
      const tl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.52, 0.18, 0.08)), tailMat);
      tl.position.set(0, 0.72, -2.06);
      root.add(lower, cabin, glass, hl, tl);

      const wGeo = this.trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8));
      wGeo.rotateZ(Math.PI * 0.5);
      for (const [wx, wz] of [[-0.88, 1.25], [0.88, 1.25], [-0.88, -1.25], [0.88, -1.25]]) {
        const w = new THREE.Mesh(wGeo, tireMat);
        w.position.set(wx, 0.34, wz);
        root.add(w);
        wheels.push(w);
      }
    } else {
      // Sleek city bicycle + rider silhouette
      const frame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.42, 1.2)), paintMat);
      frame.position.y = 0.65;
      const riderTorso = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.36, 0.56, 0.24)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.75 })),
      );
      riderTorso.position.set(0, 1.24, -0.05);
      riderTorso.rotation.x = 0.22;
      const riderHead = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.14, 7, 7)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#f3cbb3', roughness: 0.68 })),
      );
      riderHead.position.set(0, 1.66, 0.04);
      root.add(frame, riderTorso, riderHead);

      const wGeo = this.trackGeo(new THREE.TorusGeometry(0.32, 0.045, 6, 12));
      wGeo.rotateY(Math.PI * 0.5);
      for (const wz of [0.56, -0.56]) {
        const w = new THREE.Mesh(wGeo, tireMat);
        w.position.set(0, 0.34, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    return { root, wheels, headlights };
  }

  private buildParkedCars(): void {
    const parkedSpecs: { x: number; z: number; yaw: number; color: string }[] = [
      { x: -34, z: -38, yaw: Math.PI * 0.5, color: '#e2e8f0' },
      { x: -41, z: -38, yaw: Math.PI * 0.5, color: '#3b82f6' },
      { x: 36, z: -38, yaw: -Math.PI * 0.5, color: '#ef4444' },
      { x: -64, z: 16, yaw: 0, color: '#10b981' },
      { x: -64, z: 24, yaw: 0, color: '#f59e0b' },
      { x: 64, z: 22, yaw: Math.PI, color: '#6366f1' },
    ];

    for (const p of parkedSpecs) {
      const { root } = this.createVehicleMesh('car', p.color);
      root.position.set(p.x, 0, p.z);
      root.rotation.y = p.yaw;
      this.group.add(root);
    }
  }

  private buildMovingVehicles(): void {
    const specs: {
      kind: 'car' | 'bus' | 'bicycle';
      color: string;
      axis: 'ns' | 'ew';
      dir: 1 | -1;
      laneCoord: number;
      startPos: number;
      minCoord: number;
      maxCoord: number;
      speed: number;
    }[] = [
      // East-West Commercial Avenue (z = -24: eastbound lane z = -22.2, westbound lane z = -25.8)
      { kind: 'bus', color: '#0284c7', axis: 'ew', dir: 1, laneCoord: -22.2, startPos: -68, minCoord: -110, maxCoord: 110, speed: 6.2 },
      { kind: 'car', color: '#ef4444', axis: 'ew', dir: 1, laneCoord: -22.2, startPos: 12, minCoord: -110, maxCoord: 110, speed: 8.4 },
      { kind: 'car', color: '#f59e0b', axis: 'ew', dir: -1, laneCoord: -25.8, startPos: 65, minCoord: -110, maxCoord: 110, speed: 7.8 },
      { kind: 'car', color: '#e2e8f0', axis: 'ew', dir: -1, laneCoord: -25.8, startPos: -18, minCoord: -110, maxCoord: 110, speed: 8.6 },
      { kind: 'bicycle', color: '#22c55e', axis: 'ew', dir: 1, laneCoord: -20.2, startPos: -42, minCoord: -102, maxCoord: 102, speed: 3.8 },

      // East-West Coastal/Leisure Boulevard (z = +52: eastbound z = 53.8, westbound z = 50.2)
      { kind: 'bus', color: '#10b981', axis: 'ew', dir: -1, laneCoord: 50.2, startPos: 54, minCoord: -110, maxCoord: 110, speed: 5.9 },
      { kind: 'car', color: '#38bdf8', axis: 'ew', dir: 1, laneCoord: 53.8, startPos: -55, minCoord: -110, maxCoord: 110, speed: 7.9 },
      { kind: 'car', color: '#a855f7', axis: 'ew', dir: -1, laneCoord: 50.2, startPos: -32, minCoord: -110, maxCoord: 110, speed: 7.4 },
      { kind: 'bicycle', color: '#f43f5e', axis: 'ew', dir: -1, laneCoord: 56.2, startPos: 28, minCoord: -100, maxCoord: 100, speed: 3.6 },

      // North-South West Avenue (x = -23: southbound x = -24.8, northbound x = -21.2)
      { kind: 'car', color: '#14b8a6', axis: 'ns', dir: 1, laneCoord: -24.8, startPos: -60, minCoord: -95, maxCoord: 74, speed: 7.6 },
      { kind: 'car', color: '#f97316', axis: 'ns', dir: -1, laneCoord: -21.2, startPos: 45, minCoord: -95, maxCoord: 74, speed: 7.9 },

      // North-South East Avenue (x = +23: southbound x = 21.2, northbound x = 24.8)
      { kind: 'car', color: '#6366f1', axis: 'ns', dir: 1, laneCoord: 21.2, startPos: -48, minCoord: -95, maxCoord: 74, speed: 7.5 },
      { kind: 'car', color: '#facc15', axis: 'ns', dir: -1, laneCoord: 24.8, startPos: 52, minCoord: -95, maxCoord: 74, speed: 8.1 },
    ];

    for (const s of specs) {
      const { root, wheels, headlights } = this.createVehicleMesh(s.kind, s.color);
      this.group.add(root);
      this.vehicles.push({
        root,
        wheels,
        headlights,
        kind: s.kind,
        axis: s.axis,
        dir: s.dir,
        laneCoord: s.laneCoord,
        posCoord: s.startPos,
        minCoord: s.minCoord,
        maxCoord: s.maxCoord,
        maxSpeed: s.speed,
        curSpeed: s.speed,
        length: s.kind === 'bus' ? 8.2 : s.kind === 'car' ? 4.5 : 1.6,
      });
    }
  }

  public update(dt: number, period: DayPeriod, playerPos: THREE.Vector3): void {
    // 22-second traffic light cycle: 0..9s NS green / EW red, 9..11s NS yellow, 11..20s EW green / NS red, 20..22s EW yellow
    this.signalTimer = (this.signalTimer + dt) % 22;
    const nsGreen = this.signalTimer < 9;
    const nsYellow = this.signalTimer >= 9 && this.signalTimer < 11;
    const ewGreen = this.signalTimer >= 11 && this.signalTimer < 20;
    const ewYellow = this.signalTimer >= 20;

    for (const l of this.lights) {
      const isGreen = l.axis === 'ns' ? nsGreen : ewGreen;
      const isYellow = l.axis === 'ns' ? nsYellow : ewYellow;
      const isRed = !isGreen && !isYellow;
      l.greenMat.color.set(isGreen ? '#22c55e' : '#052e16');
      l.yellowMat.color.set(isYellow ? '#facc15' : '#422006');
      l.redMat.color.set(isRed ? '#ef4444' : '#450a0a');
    }

    const isNight = period === 'noite' || period === 'entardecer';
    const nsStopLines = [-24, 52];
    const ewStopLines = [-23, 23];

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.headlights.color.set(isNight ? '#fef08a' : '#cbd5e1');

      let mustStop = false;
      const axisGreen = v.axis === 'ns' ? nsGreen : ewGreen;

      // 1) Respect red/yellow lights right before intersection stop line
      if (!axisGreen) {
        const stopLines = v.axis === 'ns' ? nsStopLines : ewStopLines;
        for (const sl of stopLines) {
          const stopPos = sl - v.dir * 6.5;
          const distAhead = (stopPos - v.posCoord) * v.dir;
          if (distAhead >= -0.4 && distAhead <= 6.5) {
            mustStop = true;
            break;
          }
        }
      }

      // 2) Politely yield if the player is standing or crossing directly ahead in this vehicle's lane
      const vx = v.axis === 'ew' ? v.posCoord : v.laneCoord;
      const vz = v.axis === 'ns' ? v.posCoord : v.laneCoord;
      const dxP = playerPos.x - vx;
      const dzP = playerPos.z - vz;
      const alongP = v.axis === 'ew' ? dxP * v.dir : dzP * v.dir;
      const lateralP = Math.abs(v.axis === 'ew' ? dzP : dxP);
      if (alongP > 0 && alongP < v.length * 0.65 + 4.8 && lateralP < 2.2) {
        mustStop = true;
      }

      // 3) Avoid rear-ending another vehicle on the same lane
      if (!mustStop) {
        for (let j = 0; j < this.vehicles.length; j++) {
          if (i === j) continue;
          const other = this.vehicles[j];
          if (other.axis !== v.axis || other.dir !== v.dir || Math.abs(other.laneCoord - v.laneCoord) > 0.8) {
            continue;
          }
          const gap = (other.posCoord - v.posCoord) * v.dir;
          if (gap > 0 && gap < (v.length + other.length) * 0.5 + 3.2) {
            mustStop = true;
            break;
          }
        }
      }

      const targetSpd = mustStop ? 0 : v.maxSpeed;
      v.curSpeed = THREE.MathUtils.damp(v.curSpeed, targetSpd, mustStop ? 7.5 : 3.4, dt);
      v.posCoord += v.dir * v.curSpeed * dt;

      if (v.dir > 0 && v.posCoord > v.maxCoord) v.posCoord = v.minCoord;
      if (v.dir < 0 && v.posCoord < v.minCoord) v.posCoord = v.maxCoord;

      if (v.axis === 'ew') {
        v.root.position.set(v.posCoord, 0, v.laneCoord);
        v.root.rotation.y = v.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      } else {
        v.root.position.set(v.laneCoord, 0, v.posCoord);
        v.root.rotation.y = v.dir > 0 ? 0 : Math.PI;
      }

      const wheelSpin = (v.curSpeed * dt) / 0.36;
      for (const w of v.wheels) {
        w.rotation.x += wheelSpin;
      }
    }
  }

  public dispose(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.disposableGeos = [];
    this.disposableMats = [];
    this.vehicles = [];
    this.lights = [];
  }
}
