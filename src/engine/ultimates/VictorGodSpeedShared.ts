import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../../types/game';
import type { ArticulatedCharacterRig } from '../characterMesh';
import {
  clamp01,
  ElementalAudioBase,
  hash1,
  smoothstep,
} from './ElementalCinematicShared';

export interface VictorRaceTelemetry {
  visible: boolean;
  opacity: number;
  currentSpeedKmh: number;
  distanceKm: number;
  planetaryProgressPct: number;
  maxSpeedKmh: number;
  raceElapsedSec: number;
  lapCompleteBanner: boolean;
  frozenAtImpact: boolean;
  biomeLabel: string;
}

export interface VictorGodSpeedHudEffects {
  flashAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  fadeBlackAlpha: number;
  godSpeedTintAlpha: number;
  directionalBlurAlpha: number;
  pressureWaveAlpha: number;
  rainLensAlpha: number;
  raceTelemetry: VictorRaceTelemetry | null;
}

export interface VictorCinematicCallbacks {
  setOriginalArenaVisible?: (visible: boolean) => void;
  onImpactApplyDamage: () => void;
}

export interface VictorQualityBudget {
  texMain: number;
  texEarth: number;
  rainCount: number;
  heroDropCount: number;
  debrisCount: number;
  buildingCount: number;
  treeCount: number;
  sandCount: number;
  snowCount: number;
  splashCount: number;
  afterimageCount: number;
  earthSegments: number;
}

export function getVictorQualityBudget(quality: GraphicsQualityPreset): VictorQualityBudget {
  switch (quality) {
    case 'low':
      return {
        texMain: 512,
        texEarth: 512,
        rainCount: 380,
        heroDropCount: 28,
        debrisCount: 90,
        buildingCount: 16,
        treeCount: 48,
        sandCount: 120,
        snowCount: 140,
        splashCount: 70,
        afterimageCount: 4,
        earthSegments: 32,
      };
    case 'medium':
      return {
        texMain: 1024,
        texEarth: 1024,
        rainCount: 720,
        heroDropCount: 48,
        debrisCount: 160,
        buildingCount: 22,
        treeCount: 84,
        sandCount: 220,
        snowCount: 240,
        splashCount: 120,
        afterimageCount: 6,
        earthSegments: 44,
      };
    case 'high':
      return {
        texMain: 1024,
        texEarth: 2048,
        rainCount: 1200,
        heroDropCount: 72,
        debrisCount: 260,
        buildingCount: 28,
        treeCount: 128,
        sandCount: 360,
        snowCount: 380,
        splashCount: 180,
        afterimageCount: 8,
        earthSegments: 56,
      };
    case 'cinematic':
      return {
        texMain: 2048,
        texEarth: 4096,
        rainCount: 2200,
        heroDropCount: 110,
        debrisCount: 420,
        buildingCount: 34,
        treeCount: 190,
        sandCount: 540,
        snowCount: 560,
        splashCount: 260,
        afterimageCount: 10,
        earthSegments: 72,
      };
    case 'ultra':
    default:
      return {
        texMain: 2048,
        texEarth: 2048,
        rainCount: 1750,
        heroDropCount: 92,
        debrisCount: 340,
        buildingCount: 32,
        treeCount: 160,
        sandCount: 460,
        snowCount: 480,
        splashCount: 220,
        afterimageCount: 9,
        earthSegments: 64,
      };
  }
}

/**
 * Independent multi-clock timeline manager for God Speed.
 * Keeps Victor and the cinematic camera running at 1.0x while opponent,
 * environment, raindrops, and particles dilate smoothly down to 0.001x.
 */
export class GodSpeedClockBank {
  public victorTime = 0;
  public cameraTime = 0;
  public opponentTime = 0;
  public environmentTime = 0;
  public rainTime = 0;
  public particleTime = 0;
  public worldTimeScale = 1.0;

  public advance(dt: number, targetWorldScale: number): void {
    this.worldTimeScale = targetWorldScale;
    this.victorTime += dt;
    this.cameraTime += dt;
    const worldDt = dt * targetWorldScale;
    this.opponentTime += worldDt;
    this.environmentTime += worldDt;
    this.rainTime += worldDt;
    this.particleTime += worldDt;
  }
}

/**
 * Deterministic coupled kinematics curve for Superattack 2 ("A Última Corrida").
 * Integrates v(u) over u in [0, 1] (duration T = 10.2s) so that:
 * - peak speed reaches exactly 20,000,000 km/h
 * - accumulated distance integrates smoothly to exactly 40,075 km (100% equatorial circumference)
 * Zero random numbers: velocity and distance share the exact same analytic curve.
 */
export function evaluatePlanetaryRaceTelemetry(
  elapsedInRace: number,
  raceDurationSec = 10.2,
  targetDistanceKm = 40075,
  peakSpeedKmh = 20_000_000,
): {
  speedKmh: number;
  distanceKm: number;
  progressPct: number;
  maxSpeedKmh: number;
  raceElapsedSec: number;
} {
  const clampedT = Math.max(0, Math.min(raceDurationSec, elapsedInRace));
  const u = clampedT / Math.max(0.001, raceDurationSec);

  // Smooth C2 acceleration curve f(u) peaking at 1.0 near u = 0.88:
  // v(u) = peakSpeed * f(u), where integral_0^1 f(u) du is analytically normalized to targetDistanceKm.
  // Shape: f(u) = (u^1.65) * (1 - 0.16 * max(0, (u - 0.88)/0.12)^2)
  // Using numeric Simpson integration with 64 fixed sub-steps for exact velocity-distance coupling!
  const shapeAt = (x: number): number => {
    const ramp = Math.pow(clamp01(x), 1.58);
    const tail = x > 0.9 ? 1 - 0.12 * Math.pow((x - 0.9) / 0.1, 2) : 1;
    // Slight initial burst from starting blocks so velocity leaps off 0 immediately
    const launch = 0.015 * smoothstep(0, 0.06, x);
    return Math.min(1, ramp * tail + launch * (1 - ramp));
  };

  // Precomputed total integral of shapeAt(x) on [0, 1] via 64-step trapezoidal sum
  const steps = 64;
  let totalArea = 0;
  let partialArea = 0;
  let peakShape = 0;
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const w = i === 0 || i === steps ? 0.5 : 1;
    const val = shapeAt(x);
    totalArea += val * w;
    if (x <= u) {
      const prevX = Math.max(0, (i - 1) / steps);
      if (i > 0) {
        const segW = Math.min(u, x) - prevX;
        if (segW > 0) {
          partialArea += 0.5 * (shapeAt(prevX) + shapeAt(Math.min(u, x))) * segW * steps;
        }
      }
      if (val > peakShape) peakShape = val;
    }
  }
  // Fine remainder if u sits between grid points
  const fracIndex = u * steps;
  const baseIdx = Math.floor(fracIndex);
  if (baseIdx < steps && u > baseIdx / steps) {
    const x0 = baseIdx / steps;
    const segW = u - x0;
    const v0 = shapeAt(x0);
    const vu = shapeAt(u);
    partialArea += 0.5 * (v0 + vu) * segW * steps;
    if (vu > peakShape) peakShape = vu;
  }

  const normalizedProgress = totalArea > 0 ? clamp01(partialArea / totalArea) : 0;
  const currentShape = shapeAt(u);
  const currentSpeedKmh = Math.round(currentShape * peakSpeedKmh);
  const maxSpeedKmh = Math.round(Math.max(peakShape, currentShape) * peakSpeedKmh);
  const distanceKm = normalizedProgress * targetDistanceKm;

  return {
    speedKmh: currentSpeedKmh,
    distanceKm,
    progressPct: normalizedProgress * 100,
    maxSpeedKmh,
    raceElapsedSec: clampedT,
  };
}

/**
 * Procedural WebAudio synthesizer tailored exclusively for Victor Almeida's God Speed.
 * Supports continuous rain bed with real-time God Speed low-pass dilation,
 * heartbeat thumps, kinetic air-tearing dashes, atmospheric boom, surface footsteps,
 * epic rising race score, and abrupt silence for panting exhaustion.
 */
export class VictorGodSpeedAudio extends ElementalAudioBase {
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  private scoreOscs: OscillatorNode[] = [];
  private scoreGain: GainNode | null = null;

  public startRainAmbience(): void {
    if (this.rainSrc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = this.trackSource(ctx.createBufferSource());
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(0.65, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.8);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    this.rainSrc = src;
    this.rainFilter = filter;
    this.rainGain = g;
  }

  public setGodSpeedRainDilation(active: boolean, transitionSec = 0.25): void {
    if (!this.ctx || !this.rainFilter || !this.rainGain) return;
    const now = this.ctx.currentTime;
    this.rainFilter.frequency.cancelScheduledValues(now);
    this.rainGain.gain.cancelScheduledValues(now);
    if (active) {
      // Deep, distorted, muffled underwater-like slow-motion air pressure
      this.rainFilter.type = 'lowpass';
      this.rainFilter.frequency.setTargetAtTime(135, now, Math.max(0.03, transitionSec * 0.45));
      this.rainFilter.Q.setTargetAtTime(3.2, now, 0.12);
      this.rainGain.gain.setTargetAtTime(0.11, now, Math.max(0.03, transitionSec * 0.45));
      this.startGodSpeedDrone();
    } else {
      // Snap back instantaneously to full pouring night storm!
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.setTargetAtTime(2500, now, Math.max(0.015, transitionSec * 0.3));
      this.rainFilter.Q.setTargetAtTime(0.6, now, 0.06);
      this.rainGain.gain.setTargetAtTime(0.28, now, Math.max(0.015, transitionSec * 0.3));
      this.stopGodSpeedDrone(0.12);
    }
  }

  public startGodSpeedDrone(): void {
    if (this.droneOsc || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = this.trackSource(ctx.createOscillator());
    osc.type = 'sine';
    osc.frequency.setValueAtTime(52, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this.droneOsc = osc;
    this.droneGain = g;
  }

  public stopGodSpeedDrone(fadeSec = 0.15): void {
    if (!this.ctx || !this.droneGain || !this.droneOsc) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.cancelScheduledValues(now);
    this.droneGain.gain.setTargetAtTime(0.0001, now, Math.max(0.02, fadeSec * 0.4));
    const osc = this.droneOsc;
    this.droneOsc = null;
    this.droneGain = null;
    const tid = window.setTimeout(() => {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    }, Math.round((fadeSec + 0.15) * 1000));
    this.timers.push(tid);
  }

  public playHeartbeat(intensity = 1.0): void {
    // Authentic double-thump cardiac lub-dub
    this.playTone({ type: 'sine', freqStart: 74, freqEnd: 34, duration: 0.18, gain: 0.46 * intensity, attack: 0.008 });
    const tid = window.setTimeout(() => {
      if (this.disposed) return;
      this.playTone({ type: 'sine', freqStart: 62, freqEnd: 29, duration: 0.15, gain: 0.34 * intensity, attack: 0.008 });
    }, 155);
    this.timers.push(tid);
  }

  public playGodSpeedIgnition(maxIntensity = false): void {
    // Pure aerodynamic vacuum-compression drop + crisp kinetic chime (NO electric crackle!)
    this.playTone({
      type: 'sine',
      freqStart: maxIntensity ? 210 : 165,
      freqEnd: 34,
      duration: maxIntensity ? 1.1 : 0.85,
      gain: maxIntensity ? 0.56 : 0.44,
      attack: 0.01,
    });
    this.playNoiseBurst({
      duration: maxIntensity ? 0.85 : 0.6,
      gain: maxIntensity ? 0.36 : 0.28,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 180,
      q: 1.8,
      attack: 0.01,
    });
  }

  public playKineticDash(pitchScale = 1.0): void {
    this.playNoiseBurst({
      duration: 0.19,
      gain: 0.24,
      filterType: 'bandpass',
      freqStart: 640 * pitchScale,
      freqEnd: 2400 * pitchScale,
      q: 2.2,
      attack: 0.015,
    });
    this.playTone({
      type: 'sine',
      freqStart: 420 * pitchScale,
      freqEnd: 140 * pitchScale,
      duration: 0.16,
      gain: 0.12,
      attack: 0.008,
    });
  }

  public playMuffledOneInchContact(): void {
    // Compressed, terrifyingly dense low-end thump inside slowed time
    this.playTone({ type: 'sine', freqStart: 120, freqEnd: 26, duration: 0.55, gain: 0.52, attack: 0.004 });
    this.playNoiseBurst({
      duration: 0.25,
      gain: 0.22,
      filterType: 'lowpass',
      freqStart: 280,
      freqEnd: 65,
      q: 2.4,
      attack: 0.005,
    });
  }

  public playDelayedShockwaveDetonation(scale = 1.0): void {
    this.playSeismicBoom(1.15 * scale);
    this.playNoiseBurst({
      duration: 1.15,
      gain: 0.48 * scale,
      filterType: 'bandpass',
      freqStart: 1650,
      freqEnd: 220,
      q: 0.9,
      attack: 0.005,
    });
    this.playTone({
      type: 'triangle',
      freqStart: 240,
      freqEnd: 32,
      duration: 0.95,
      gain: 0.36 * scale,
      attack: 0.004,
    });
  }

  public playSneakerStep(surface: 'track' | 'asphalt' | 'sand' | 'forest' | 'snow' | 'ocean', gain = 0.2): void {
    if (surface === 'ocean') {
      this.playNoiseBurst({
        duration: 0.16,
        gain: gain * 1.25,
        filterType: 'bandpass',
        freqStart: 1400,
        freqEnd: 3200,
        q: 1.1,
        attack: 0.008,
      });
      return;
    }
    if (surface === 'sand' || surface === 'snow') {
      this.playNoiseBurst({
        duration: 0.12,
        gain,
        filterType: 'highpass',
        freqStart: surface === 'snow' ? 2200 : 1200,
        freqEnd: 600,
        q: 0.8,
        attack: 0.006,
      });
      return;
    }
    this.playTone({ type: 'triangle', freqStart: 150, freqEnd: 55, duration: 0.07, gain: gain * 0.9, attack: 0.003 });
    this.playNoiseBurst({
      duration: 0.07,
      gain: gain * 0.65,
      filterType: 'bandpass',
      freqStart: 1100,
      freqEnd: 480,
      q: 1.5,
      attack: 0.003,
    });
  }

  public playBreath(panting = false): void {
    this.playNoiseBurst({
      duration: panting ? 0.46 : 0.72,
      gain: panting ? 0.24 : 0.14,
      filterType: 'bandpass',
      freqStart: panting ? 880 : 620,
      freqEnd: panting ? 520 : 420,
      q: 2.6,
      attack: panting ? 0.08 : 0.18,
    });
  }

  public startEpicRaceScore(): void {
    if (this.scoreGain || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 1.1);
    g.connect(this.masterGain);
    this.scoreGain = g;

    // Warm heroic D-minor / F-major fifth harmonic bed that climbs with velocity
    const freqs = [73.42, 146.83, 220.0];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.trackSource(ctx.createOscillator());
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(i === 0 ? 320 : 620, now);
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.connect(lp);
      lp.connect(g);
      osc.start(now);
      this.scoreOscs.push(osc);
    }
  }

  public updateEpicRaceIntensity(progress01: number): void {
    if (!this.ctx || !this.scoreGain || this.scoreOscs.length === 0) return;
    const now = this.ctx.currentTime;
    const p = clamp01(progress01);
    // Rise smoothly by a fourth across the planetary lap
    const pitchMult = 1 + p * 0.34;
    const base = [73.42, 146.83, 220.0];
    for (let i = 0; i < this.scoreOscs.length; i++) {
      this.scoreOscs[i].frequency.setTargetAtTime(base[i] * pitchMult, now, 0.12);
    }
    this.scoreGain.gain.setTargetAtTime(0.11 + p * 0.14, now, 0.12);
  }

  public cutEpicRaceScore(): void {
    if (!this.ctx || !this.scoreGain) return;
    const now = this.ctx.currentTime;
    this.scoreGain.gain.cancelScheduledValues(now);
    this.scoreGain.gain.setTargetAtTime(0.0001, now, 0.04);
    const oscs = this.scoreOscs.slice();
    this.scoreOscs.length = 0;
    this.scoreGain = null;
    const tid = window.setTimeout(() => {
      for (const o of oscs) {
        try {
          o.stop();
        } catch {
          // ignore
        }
      }
    }, 220);
    this.timers.push(tid);
  }
}

/**
 * Temporary reversible attachment helper for Victor's God Speed visual effects:
 * - Subtle cyan-white eye glow overlays (never alters Victor's permanent face)
 * - Optional eyelid blink overlays for U1 Scene 2 (closing & opening eyes)
 * - Optional wet-uniform sheen modifier (restored cleanly on dispose)
 * - Optional raindrop trickling down cheek (U1 Scene 1) or sweat beads (U2 Scene 7)
 * - Aerodynamic white-blue airflow ribbons around body
 */
export interface VictorCharacterOverlayHandle {
  eyeGlowGroup: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  cheekDrop: THREE.Mesh;
  sweatGroup: THREE.Group;
  airflowGroup: THREE.Group;
  kineticFistAura: THREE.Group;
  setEyeGlow: (alpha: number) => void;
  setEyelidsClosed: (closed01: number) => void;
  setWetness: (wet01: number) => void;
  setAirflow: (alpha: number, time: number) => void;
  setKineticFist: (intensity: number, time: number) => void;
  setSweatVisible: (visible: boolean, time: number) => void;
  dispose: () => void;
}

export function attachVictorGodSpeedOverlay(rig: ArticulatedCharacterRig): VictorCharacterOverlayHandle {
  const savedMatStates = rig.bodyMaterials.map((m) => ({
    mat: m,
    roughness: m.roughness,
    metalness: m.metalness,
    colorHex: m.color.getHex(),
  }));

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Subtle temporary eye glow on Victor's head (+Z is face front)
  const eyeGlowGroup = new THREE.Group();
  const eyeMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const eyeHaloMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const eyeGeo = trackG(new THREE.PlaneGeometry(0.038, 0.017));
  const eyeHaloGeo = trackG(new THREE.PlaneGeometry(0.068, 0.032));

  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.044, 0.022, 0.114);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.044, 0.022, 0.114);
  const haloL = new THREE.Mesh(eyeHaloGeo, eyeHaloMat);
  haloL.position.set(-0.044, 0.022, 0.115);
  const haloR = new THREE.Mesh(eyeHaloGeo, eyeHaloMat);
  haloR.position.set(0.044, 0.022, 0.115);
  eyeGlowGroup.add(eyeL, eyeR, haloL, haloR);
  rig.head.add(eyeGlowGroup);

  // Subtle skin-toned eyelids for Scene 2 eye-closing & Scene 7 exhaustion blink
  const skinColor = rig.bodyMaterials[0]?.color.clone() ?? new THREE.Color('#b97c56');
  const lidMat = trackM(
    new THREE.MeshStandardMaterial({
      color: skinColor,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const lidGeo = trackG(new THREE.PlaneGeometry(0.048, 0.032));
  const eyelidL = new THREE.Mesh(lidGeo, lidMat);
  eyelidL.position.set(-0.044, 0.024, 0.113);
  eyelidL.visible = false;
  const eyelidR = new THREE.Mesh(lidGeo, lidMat);
  eyelidR.position.set(0.044, 0.024, 0.113);
  eyelidR.visible = false;
  rig.head.add(eyelidL, eyelidR);

  // 3D teardrop raindrop trickling down Victor's cheek in U1 Scene 1
  const dropMat = trackM(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f6ff,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const dropGeo = trackG(new THREE.SphereGeometry(0.011, 10, 10));
  const cheekDrop = new THREE.Mesh(dropGeo, dropMat);
  cheekDrop.scale.set(0.85, 1.45, 0.75);
  cheekDrop.position.set(0.058, 0.04, 0.116);
  cheekDrop.visible = false;
  rig.head.add(cheekDrop);

  // Sweat droplets for U2 Scene 7 exhaustion close-up
  const sweatGroup = new THREE.Group();
  sweatGroup.visible = false;
  const sweatOffsets: [number, number, number][] = [
    [-0.072, 0.045, 0.114],
    [0.068, 0.052, 0.114],
    [0.052, -0.008, 0.115],
    [-0.058, -0.022, 0.115],
    [0.015, 0.062, 0.114],
  ];
  const sweatBeads: THREE.Mesh[] = [];
  for (let i = 0; i < sweatOffsets.length; i++) {
    const bead = new THREE.Mesh(dropGeo, dropMat);
    bead.scale.set(0.55, 0.92, 0.55);
    bead.position.set(...sweatOffsets[i]);
    bead.userData.baseY = sweatOffsets[i][1];
    sweatGroup.add(bead);
    sweatBeads.push(bead);
  }
  rig.head.add(sweatGroup);

  // Aerodynamic white-blue airflow ribbons around Victor's torso
  const airflowGroup = new THREE.Group();
  airflowGroup.visible = false;
  const airflowMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xcbeeff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const airflowRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 14 }, (_, k) => {
        const ang = (k / 13) * Math.PI * 1.65 + i * 1.5;
        const r = 0.34 + (i % 2) * 0.12 + Math.sin(k * 0.6) * 0.05;
        const y = -0.32 + (k / 13) * 0.85;
        return new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
      }),
    );
    const tubeGeo = trackG(new THREE.TubeGeometry(curve, 24, 0.011, 6, false));
    const mesh = new THREE.Mesh(tubeGeo, airflowMat);
    airflowGroup.add(mesh);
    airflowRings.push(mesh);
  }
  rig.torso.add(airflowGroup);

  // Concentrated kinetic pressure cone + concentric air rings around Victor's right fist
  const kineticFistAura = new THREE.Group();
  kineticFistAura.visible = false;
  const fistCoreMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fistRingMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fistCore = new THREE.Mesh(trackG(new THREE.IcosahedronGeometry(0.11, 2)), fistCoreMat);
  kineticFistAura.add(fistCore);
  const fistRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(trackG(new THREE.RingGeometry(0.09 + i * 0.055, 0.12 + i * 0.06, 28)), fistRingMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = -0.02 - i * 0.05;
    kineticFistAura.add(ring);
    fistRings.push(ring);
  }
  rig.rightHand.add(kineticFistAura);

  return {
    eyeGlowGroup,
    eyelidL,
    eyelidR,
    cheekDrop,
    sweatGroup,
    airflowGroup,
    kineticFistAura,
    setEyeGlow: (alpha: number) => {
      const a = clamp01(alpha);
      eyeGlowGroup.visible = a > 0.01;
      eyeMat.opacity = a * 0.82;
      eyeHaloMat.opacity = a * 0.48;
    },
    setEyelidsClosed: (closed01: number) => {
      const c = clamp01(closed01);
      const show = c > 0.04;
      eyelidL.visible = show;
      eyelidR.visible = show;
      if (show) {
        eyelidL.scale.set(1, c, 1);
        eyelidR.scale.set(1, c, 1);
      }
    },
    setWetness: (wet01: number) => {
      const w = clamp01(wet01);
      for (const s of savedMatStates) {
        s.mat.roughness = THREE.MathUtils.lerp(s.roughness, Math.min(0.24, s.roughness * 0.32), w);
        s.mat.metalness = THREE.MathUtils.lerp(s.metalness, Math.max(0.22, s.metalness + 0.18), w);
      }
    },
    setAirflow: (alpha: number, time: number) => {
      const a = clamp01(alpha);
      airflowGroup.visible = a > 0.02;
      airflowMat.opacity = a * 0.42;
      for (let i = 0; i < airflowRings.length; i++) {
        airflowRings[i].rotation.y = time * (5.2 + i * 1.4) * (i % 2 === 0 ? 1 : -1);
      }
    },
    setKineticFist: (intensity: number, time: number) => {
      const k = clamp01(intensity);
      kineticFistAura.visible = k > 0.01;
      if (!kineticFistAura.visible) return;
      fistCoreMat.opacity = k * 0.65;
      fistRingMat.opacity = k * 0.72;
      const pulse = 1 + Math.sin(time * 28) * 0.12;
      fistCore.scale.setScalar((0.65 + k * 0.65) * pulse);
      for (let i = 0; i < fistRings.length; i++) {
        const phase = (time * 3.8 + i * 0.33) % 1;
        fistRings[i].scale.setScalar((0.65 + phase * 1.35) * (0.6 + k * 0.7));
        fistRings[i].rotation.z = time * (6 + i * 2);
      }
    },
    setSweatVisible: (visible: boolean, time: number) => {
      sweatGroup.visible = visible;
      if (!visible) return;
      for (let i = 0; i < sweatBeads.length; i++) {
        const b = sweatBeads[i];
        const baseY = b.userData.baseY as number;
        const trickle = ((time * (0.014 + i * 0.003) + i * 0.27) % 1) * 0.036;
        b.position.y = baseY - trickle;
      }
    },
    dispose: () => {
      for (const s of savedMatStates) {
        s.mat.roughness = s.roughness;
        s.mat.metalness = s.metalness;
        s.mat.color.setHex(s.colorHex);
      }
      rig.head.remove(eyeGlowGroup, eyelidL, eyelidR, cheekDrop, sweatGroup);
      rig.torso.remove(airflowGroup);
      rig.rightHand.remove(kineticFistAura);
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}

/**
 * Translucent cyan-white aerodynamic silhouette afterimage pool for Victor's God Speed dashes.
 * Built from composite humanoid silhouette segments so afterimages read crisply as Victor's stride.
 */
export class VictorAfterimagePool {
  private readonly ghosts: { group: THREE.Group; mat: THREE.MeshBasicMaterial; life: number; maxLife: number }[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly parent: THREE.Group;
  private cursor = 0;

  constructor(parent: THREE.Group, count: number) {
    this.parent = parent;
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.52, 0.22);
    const headGeo = new THREE.BoxGeometry(0.21, 0.23, 0.21);
    const limbGeo = new THREE.BoxGeometry(0.12, 0.48, 0.12);
    this.geos.push(torsoGeo, headGeo, limbGeo);

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xe0f2fe : 0x7dd3fc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const g = new THREE.Group();
      const torso = new THREE.Mesh(torsoGeo, mat);
      torso.position.y = 1.16;
      const head = new THREE.Mesh(headGeo, mat);
      head.position.y = 1.58;
      const armL = new THREE.Mesh(limbGeo, mat);
      armL.position.set(-0.26, 1.15, 0.08);
      armL.rotation.x = -0.45;
      const armR = new THREE.Mesh(limbGeo, mat);
      armR.position.set(0.26, 1.15, -0.08);
      armR.rotation.x = 0.45;
      const legL = new THREE.Mesh(limbGeo, mat);
      legL.position.set(-0.12, 0.52, 0.14);
      legL.rotation.x = 0.42;
      const legR = new THREE.Mesh(limbGeo, mat);
      legR.position.set(0.12, 0.52, -0.14);
      legR.rotation.x = -0.42;
      g.add(torso, head, armL, armR, legL, legR);
      g.visible = false;
      this.parent.add(g);
      this.ghosts.push({ group: g, mat, life: 0, maxLife: 0.45 });
    }
  }

  public spawn(pos: THREE.Vector3, rotY: number, leanX = 0.22, maxLife = 0.45): void {
    const slot = this.ghosts[this.cursor];
    this.cursor = (this.cursor + 1) % this.ghosts.length;
    slot.group.position.copy(pos);
    slot.group.rotation.set(leanX, rotY, 0);
    slot.group.visible = true;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.mat.opacity = 0.42;
  }

  public update(dt: number): void {
    for (const s of this.ghosts) {
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - dt);
      const ratio = s.life / Math.max(0.01, s.maxLife);
      s.mat.opacity = ratio * 0.42;
      if (s.life <= 0) {
        s.group.visible = false;
      }
    }
  }

  public clear(): void {
    for (const s of this.ghosts) {
      s.life = 0;
      s.group.visible = false;
      s.mat.opacity = 0;
    }
  }

  public dispose(): void {
    for (const s of this.ghosts) {
      this.parent.remove(s.group);
      s.mat.dispose();
    }
    for (const g of this.geos) g.dispose();
  }
}

/** Creates high-detail wet stormy asphalt PBR maps (albedo, bump, puddle roughness mask). */
export function createWetAsphaltTextures(size: number, repeatX = 6, repeatY = 24): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const cAlbedo = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cAlbedo.width = cBump.width = cRough.width = size;
  cAlbedo.height = cBump.height = cRough.height = size;
  const aCtx = cAlbedo.getContext('2d')!;
  const bCtx = cBump.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;

  aCtx.fillStyle = '#141922';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#626262'; // damp sheen baseline
  rCtx.fillRect(0, 0, size, size);

  // Aggregate tarmac grain
  const grains = Math.min(4200, Math.floor((size * size) / 95));
  for (let i = 0; i < grains; i++) {
    const x = hash1(i * 4.7) * size;
    const y = hash1(i * 9.3) * size;
    const r = 0.8 + hash1(i * 2.1) * (size / 260);
    aCtx.fillStyle = i % 2 === 0 ? '#1d2430' : '#0d1118';
    aCtx.globalAlpha = 0.35;
    aCtx.fillRect(x, y, r, r);
    bCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#525252';
    bCtx.globalAlpha = 0.32;
    bCtx.fillRect(x, y, r, r);
  }
  aCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Reflective rainwater puddles (near-zero roughness = crisp reflections)
  for (let p = 0; p < 16; p++) {
    const px = hash1(p * 17.3) * size;
    const py = hash1(p * 29.1) * size;
    const rx = size * (0.06 + hash1(p * 5.1) * 0.12);
    const ry = size * (0.05 + hash1(p * 8.7) * 0.14);
    const grad = rCtx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
    grad.addColorStop(0, '#0a0a0a');
    grad.addColorStop(0.75, '#181818');
    grad.addColorStop(1, 'rgba(98,98,98,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, hash1(p * 3.3) * Math.PI, 0, Math.PI * 2);
    rCtx.fill();

    aCtx.fillStyle = '#0c1524';
    aCtx.globalAlpha = 0.45;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx * 0.9, ry * 0.9, hash1(p * 3.3) * Math.PI, 0, Math.PI * 2);
    aCtx.fill();
  }
  aCtx.globalAlpha = 1;

  // Road cracks
  aCtx.strokeStyle = '#080b10';
  bCtx.strokeStyle = '#1a1a1a';
  aCtx.lineWidth = Math.max(1, size / 340);
  bCtx.lineWidth = Math.max(1.5, size / 280);
  for (let c = 0; c < 10; c++) {
    let cx = hash1(c * 13.7) * size;
    let cy = hash1(c * 23.9) * size;
    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash1(c * 5 + s * 4.1) - 0.5) * size * 0.18;
      cy += (hash1(c * 7 + s * 6.3) - 0.5) * size * 0.18;
      aCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    bCtx.stroke();
  }

  const wrap = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const map = wrap(cAlbedo, true);
  const bumpMap = wrap(cBump, false);
  const roughnessMap = wrap(cRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Creates moody abandoned night-metropolis building facade textures (albedo + emissive window mask). */
export function createStormBuildingTextures(size: number, seed: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const cMap = document.createElement('canvas');
  const cEm = document.createElement('canvas');
  cMap.width = cEm.width = size;
  cMap.height = cEm.height = size;
  const ctx = cMap.getContext('2d')!;
  const eCtx = cEm.getContext('2d')!;

  ctx.fillStyle = '#151c28';
  ctx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 16;
  const cw = size / cols;
  const rh = size / rows;

  // Concrete structural mullions & weather stains
  ctx.fillStyle = '#1e2736';
  for (let r = 0; r < rows; r++) {
    ctx.fillRect(0, r * rh, size, rh * 0.14);
  }
  for (let c = 0; c < cols; c++) {
    ctx.fillRect(c * cw, 0, cw * 0.14, size);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rnd = hash1(seed * 89 + r * 23 + c * 11);
      const wx = c * cw + cw * 0.2;
      const wy = r * rh + rh * 0.2;
      const ww = cw * 0.64;
      const wh = rh * 0.62;
      // Glass pane base reflection
      ctx.fillStyle = rnd > 0.7 ? '#24354c' : '#0f1724';
      ctx.fillRect(wx, wy, ww, wh);
      // Sparse lonely emergency / office lights in abandoned storm city
      if (rnd > 0.84) {
        const warm = rnd > 0.92;
        const glow = warm ? '#d6c39c' : '#7cb8dc';
        ctx.fillStyle = glow;
        ctx.fillRect(wx, wy, ww, wh);
        eCtx.fillStyle = glow;
        eCtx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return {
    map,
    emissiveMap,
    dispose: () => {
      map.dispose();
      emissiveMap.dispose();
    },
  };
}

/** Creates an authentic Olympic-grade red-terracotta synthetic running track texture with 8 lanes & white start line. */
export function createAthleticsTrackTexture(size: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cBump.width = size;
  cMap.height = cBump.height = size;
  const ctx = cMap.getContext('2d')!;
  const bCtx = cBump.getContext('2d')!;

  ctx.fillStyle = '#9c3626';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Synthetic rubberized track granules
  const gran = Math.min(3600, Math.floor((size * size) / 110));
  for (let i = 0; i < gran; i++) {
    const x = hash1(i * 6.3) * size;
    const y = hash1(i * 11.7) * size;
    const d = 1 + hash1(i * 3.1) * (size / 260);
    ctx.fillStyle = i % 2 === 0 ? '#b24231' : '#7c281b';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x, y, d, d);
    bCtx.fillStyle = i % 2 === 0 ? '#a4a4a4' : '#585858';
    bCtx.globalAlpha = 0.4;
    bCtx.fillRect(x, y, d, d);
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // 8 crisp white lane dividers running vertically (along track Z)
  const lanes = 8;
  ctx.fillStyle = '#f1f5f9';
  const lineW = Math.max(2, size * 0.0085);
  for (let i = 0; i <= lanes; i++) {
    const x = (i / lanes) * size;
    ctx.fillRect(x - lineW * 0.5, 0, lineW, size);
  }
  // White start line perpendicular across track
  ctx.fillRect(0, size * 0.5 - lineW * 1.4, size, lineW * 2.8);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 5);
  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 16);

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates high-resolution procedural Planet Earth textures:
 * - Equirectangular albedo with recognizable continents (Americas, Europe, Africa, Asia, Australia, Polar ice)
 * - Ocean/land roughness map (reflective ocean, matte continents)
 * - Drifting cloud-deck alpha texture
 */
export function createEarthTextures(width: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const height = Math.max(256, Math.floor(width / 2));
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cCloud = document.createElement('canvas');
  cMap.width = cRough.width = cCloud.width = width;
  cMap.height = cRough.height = cCloud.height = height;

  const ctx = cMap.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;
  const clCtx = cCloud.getContext('2d')!;

  // Deep ocean bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#133152');
  oceanGrad.addColorStop(0.18, '#0c3a6e');
  oceanGrad.addColorStop(0.5, '#084c8d');
  oceanGrad.addColorStop(0.82, '#0c3a6e');
  oceanGrad.addColorStop(1, '#122c4a');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Glossy oceans baseline
  rCtx.fillStyle = '#363636';
  rCtx.fillRect(0, 0, width, height);

  // Helper to paint stylized organic continent polygons + coastal shelf glow
  const paintLandmass = (
    pts: [number, number][],
    biomeColor: string,
    desertPatch?: [number, number, number, number],
  ) => {
    const drawPoly = (targetCtx: CanvasRenderingContext2D) => {
      targetCtx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = pts[i][0] * width;
        const py = pts[i][1] * height;
        if (i === 0) targetCtx.moveTo(px, py);
        else targetCtx.lineTo(px, py);
      }
      targetCtx.closePath();
    };
    // Shallow turquoise coastal shelf
    ctx.save();
    drawPoly(ctx);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = width * 0.012;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Landmass fill
    ctx.fillStyle = biomeColor;
    ctx.fill();

    // Optional arid/mountain interior patch clipped inside landmass
    if (desertPatch) {
      ctx.clip();
      const [dx, dy, drx, dry] = desertPatch;
      const g = ctx.createRadialGradient(
        dx * width,
        dy * height,
        drx * width * 0.1,
        dx * width,
        dy * height,
        Math.max(drx * width, dry * height),
      );
      g.addColorStop(0, '#c2a16b');
      g.addColorStop(0.65, '#9d8251');
      g.addColorStop(1, 'rgba(157,130,81,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(dx * width, dy * height, drx * width, dry * height, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Matte land in roughness map
    drawPoly(rCtx);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fill();
  };

  // North America
  paintLandmass(
    [
      [0.09, 0.21], [0.16, 0.16], [0.27, 0.18], [0.31, 0.25], [0.27, 0.34],
      [0.24, 0.42], [0.22, 0.46], [0.18, 0.41], [0.14, 0.33], [0.10, 0.27],
    ],
    '#346b3b',
    [0.19, 0.33, 0.055, 0.06],
  );
  // South America
  paintLandmass(
    [
      [0.25, 0.49], [0.31, 0.51], [0.36, 0.58], [0.34, 0.68], [0.30, 0.78],
      [0.27, 0.84], [0.25, 0.73], [0.24, 0.60],
    ],
    '#2a6e38',
    [0.29, 0.67, 0.03, 0.09],
  );
  // Greenland
  paintLandmass(
    [
      [0.36, 0.10], [0.42, 0.09], [0.44, 0.17], [0.39, 0.22], [0.35, 0.17],
    ],
    '#dbeafe',
  );
  // Europe
  paintLandmass(
    [
      [0.46, 0.26], [0.51, 0.18], [0.58, 0.17], [0.60, 0.25], [0.56, 0.33],
      [0.50, 0.34], [0.46, 0.31],
    ],
    '#3c7040',
  );
  // Africa
  paintLandmass(
    [
      [0.47, 0.37], [0.55, 0.36], [0.61, 0.42], [0.63, 0.52], [0.59, 0.64],
      [0.55, 0.74], [0.51, 0.71], [0.49, 0.57], [0.44, 0.47],
    ],
    '#4a7038',
    [0.53, 0.44, 0.075, 0.065],
  );
  // Asia
  paintLandmass(
    [
      [0.59, 0.16], [0.72, 0.15], [0.85, 0.18], [0.91, 0.25], [0.86, 0.36],
      [0.82, 0.45], [0.76, 0.47], [0.71, 0.44], [0.67, 0.46], [0.62, 0.39],
      [0.58, 0.31],
    ],
    '#3f6d3d',
    [0.70, 0.34, 0.09, 0.075],
  );
  // Australia
  paintLandmass(
    [
      [0.79, 0.62], [0.86, 0.60], [0.91, 0.66], [0.89, 0.74], [0.82, 0.75], [0.78, 0.69],
    ],
    '#9e7042',
    [0.84, 0.68, 0.045, 0.04],
  );

  // Polar Ice Caps (North & Antarctica)
  ctx.fillStyle = '#e8f3fb';
  ctx.fillRect(0, 0, width, height * 0.075);
  ctx.fillRect(0, height * 0.905, width, height * 0.095);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, width, height * 0.075);
  rCtx.fillRect(0, height * 0.905, width, height * 0.095);

  // Procedural cloud systems (transparent PNG-style canvas)
  clCtx.clearRect(0, 0, width, height);
  for (let i = 0; i < 160; i++) {
    const cx = hash1(i * 19.3) * width;
    const cy = height * (0.08 + hash1(i * 7.7) * 0.84);
    const rx = width * (0.025 + hash1(i * 13.1) * 0.068);
    const ry = height * (0.012 + hash1(i * 5.9) * 0.032);
    const g = clCtx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.55, 'rgba(232,245,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    clCtx.fillStyle = g;
    clCtx.beginPath();
    clCtx.ellipse(cx, cy, rx, ry, (hash1(i * 3.7) - 0.5) * 0.7, 0, Math.PI * 2);
    clCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  const cloudMap = new THREE.CanvasTexture(cCloud);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.wrapS = THREE.RepeatWrapping;
  cloudMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    map,
    roughnessMap,
    cloudMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      cloudMap.dispose();
    },
  };
}

/** Builds a sculpted 3D teardrop geometry for close-up & instanced raindrops (not plain cylinders!). */
export function createRaindropTeardropGeometry(radius = 0.022, height = 0.075, segments = 10): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = bottom rounded tip, 1 = upper tapered tail
    const y = (t - 0.35) * height;
    const r = radius * Math.sin(t * Math.PI) * Math.pow(1 - t * 0.55, 0.75);
    pts.push(new THREE.Vector2(Math.max(0.0005, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a realistic composite multi-part abandoned urban car (body, cabin, glass, wheels, headlights). */
export function buildCompositeCarProp(
  bodyColor: number,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
  trackM: <T extends THREE.Material>(m: T) => T,
): THREE.Group {
  const car = new THREE.Group();
  const paintMat = trackM(
    new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.22, // wet glossy rain sheen
      metalness: 0.65,
    }),
  );
  const glassMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x0c1928,
      roughness: 0.08,
      metalness: 0.85,
    }),
  );
  const tireMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );
  const lampMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  );
  const tailMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
  );

  const chassis = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.88, 0.66, 4.35)), paintMat);
  chassis.position.y = 0.64;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  const cabin = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.62, 0.56, 2.25)), paintMat);
  cabin.position.set(0, 1.22, -0.18);
  cabin.castShadow = true;
  car.add(cabin);

  const windshield = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.56, 0.44, 2.32)), glassMat);
  windshield.position.set(0, 1.22, -0.18);
  car.add(windshield);

  const wheelGeo = trackG(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12));
  wheelGeo.rotateZ(Math.PI * 0.5);
  const wheelCoords: [number, number, number][] = [
    [-0.92, 0.35, 1.32],
    [0.92, 0.35, 1.32],
    [-0.92, 0.35, -1.32],
    [0.92, 0.35, -1.32],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    car.add(w);
  }

  const headGeo = trackG(new THREE.BoxGeometry(0.36, 0.16, 0.08));
  const hlL = new THREE.Mesh(headGeo, lampMat);
  hlL.position.set(-0.62, 0.68, 2.18);
  const hlR = new THREE.Mesh(headGeo, lampMat);
  hlR.position.set(0.62, 0.68, 2.18);
  const tlL = new THREE.Mesh(headGeo, tailMat);
  tlL.position.set(-0.62, 0.7, -2.18);
  const tlR = new THREE.Mesh(headGeo, tailMat);
  tlR.position.set(0.62, 0.7, -2.18);
  car.add(hlL, hlR, tlL, tlR);

  return car;
}

/**
 * Shared natural athletic sprinter gait animation for Victor.
 * Authentic forward trunk lean, counter-rotating shoulders/hips, high knee drive,
 * natural arm pump, and grounded foot contact — NEVER rotating wheel legs!
 */
export function applyNaturalSprintPose(
  rig: ArticulatedCharacterRig,
  stridePhase: number,
  intensity01: number,
): void {
  const s = Math.sin(stridePhase);
  const c = Math.cos(stridePhase);
  const k = clamp01(intensity01);

  // Subtle rhythmic vertical bounce synchronized with foot push-off
  rig.pelvis.position.set(0, rig.basePelvisY - 0.07 * k + Math.abs(c) * 0.065 * k, 0);
  rig.pelvis.rotation.set(0.18 * k, s * 0.16 * k, 0);
  // Athletic forward sprint lean + counter-rotating torso
  rig.torso.rotation.set(0.36 * k, -s * 0.26 * k, -s * 0.05 * k);
  rig.neck.rotation.set(-0.22 * k, s * 0.1 * k, 0);
  rig.head.rotation.set(-0.18 * k, 0, 0);

  // High knee drive & rearward extension with realistic knee flexion
  const leftHipPitch = s * 1.05 * k;
  const rightHipPitch = -s * 1.05 * k;
  rig.leftHip.rotation.set(leftHipPitch, 0, 0);
  rig.rightHip.rotation.set(rightHipPitch, 0, 0);
  rig.leftKnee.rotation.set(Math.max(0.14, (-c * 0.65 + 0.55) * 1.15 * k), 0, 0);
  rig.rightKnee.rotation.set(Math.max(0.14, (c * 0.65 + 0.55) * 1.15 * k), 0, 0);

  // Opposing athletic arm drive (~90° elbows)
  rig.leftShoulder.rotation.set(-s * 1.12 * k, 0, -0.14 * k);
  rig.rightShoulder.rotation.set(s * 1.12 * k, 0, 0.14 * k);
  rig.leftElbow.rotation.set(-1.42 * k - Math.max(0, -s) * 0.25 * k, 0, 0);
  rig.rightElbow.rotation.set(-1.42 * k - Math.max(0, s) * 0.25 * k, 0, 0);
}
