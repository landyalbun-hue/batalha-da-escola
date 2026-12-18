import type { NexusZoneMeta, WeatherCondition } from '../../data/nexusWorldCatalog';

/**
 * Lightweight Procedural WebAudio Ambient Soundscape for Academia Nexus 3D Exploration.
 * Generates subtle filtered water, wind, birds, rain/thunder, lab tech hum, underground drone,
 * and colosseum ambience — zero external MP3 dependencies and clean stop/dispose on exit.
 */
export class CampusAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private pulseTimer: number | null = null;

  private enabled = true;
  private currentTrack: NexusZoneMeta['ambientTrack'] = 'campus_breeze';
  private currentWeather: WeatherCondition = 'limpo';

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopNodes();
    } else {
      this.startOrUpdate(this.currentTrack, this.currentWeather);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public startOrUpdate(track: NexusZoneMeta['ambientTrack'], weather: WeatherCondition): void {
    this.currentTrack = track;
    this.currentWeather = weather;
    if (!this.enabled) return;

    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }

      if (!this.masterGain) {
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.042;
        this.masterGain.connect(this.ctx.destination);
      }

      if (!this.noiseNode) {
        const sampleRate = this.ctx.sampleRate;
        const len = sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99 * b0 + white * 0.08;
          b1 = 0.92 * b1 + white * 0.14;
          data[i] = (b0 + b1) * 0.5;
        }
        this.noiseNode = this.ctx.createBufferSource();
        this.noiseNode.buffer = buf;
        this.noiseNode.loop = true;

        this.noiseFilter = this.ctx.createBiquadFilter();
        this.noiseFilter.type = 'bandpass';
        this.noiseFilter.frequency.value = 520;
        this.noiseFilter.Q.value = 0.8;

        this.noiseNode.connect(this.noiseFilter);
        this.noiseFilter.connect(this.masterGain);
        this.noiseNode.start();
      }

      if (!this.droneOsc) {
        this.droneOsc = this.ctx.createOscillator();
        this.droneOsc.type = 'sine';
        this.droneOsc.frequency.value = 62;
        this.droneGain = this.ctx.createGain();
        this.droneGain.gain.value = 0;
        this.droneOsc.connect(this.droneGain);
        this.droneGain.connect(this.masterGain);
        this.droneOsc.start();
      }

      // Tune filter & drone to match active zone + weather
      const now = this.ctx.currentTime;
      let freq = 480;
      let q = 0.7;
      let vol = 0.035;
      let droneFreq = 64;
      let droneVol = 0.0;

      if (weather === 'chuva' || weather === 'tempestade') {
        freq = weather === 'tempestade' ? 980 : 1250;
        q = 0.45;
        vol = weather === 'tempestade' ? 0.068 : 0.052;
      } else if (track === 'garden_water' || track === 'courtyard_fountain' || track === 'pool_water') {
        freq = 920;
        q = 0.6;
        vol = 0.042;
      } else if (track === 'underground_eerie') {
        freq = 220;
        q = 1.4;
        vol = 0.04;
        droneFreq = 48;
        droneVol = 0.42;
      } else if (track === 'training_tech') {
        freq = 360;
        q = 1.2;
        vol = 0.032;
        droneFreq = 82;
        droneVol = 0.25;
      } else if (track === 'colosseum_crowd' || track === 'city_bustle' || track === 'cafeteria_chatter') {
        freq = 640;
        q = 0.65;
        vol = 0.038;
      } else if (track === 'indoor_calm') {
        freq = 300;
        q = 1.0;
        vol = 0.018;
      } else if (track === 'forest_wild') {
        freq = 760;
        q = 0.85;
        vol = 0.038;
      }

      this.noiseFilter?.frequency.setTargetAtTime(freq, now, 0.35);
      this.noiseFilter?.Q.setTargetAtTime(q, now, 0.35);
      this.masterGain.gain.setTargetAtTime(vol, now, 0.35);
      this.droneOsc.frequency.setTargetAtTime(droneFreq, now, 0.4);
      this.droneGain?.gain.setTargetAtTime(droneVol, now, 0.4);

      if (this.pulseTimer === null) {
        this.pulseTimer = window.setInterval(() => this.triggerAmbientAccent(), 4200);
      }
    } catch {
      // AudioContext blocked until user gesture — ignore safely
    }
  }

  private triggerAmbientAccent(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Gentle birdsong chirp in gardens/forest/courtyard during clear/cloudy weather
    if (
      (this.currentTrack === 'garden_water' ||
        this.currentTrack === 'forest_wild' ||
        this.currentTrack === 'campus_breeze') &&
      (this.currentWeather === 'limpo' || this.currentWeather === 'nublado')
    ) {
      if (Math.random() < 0.55) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = 1850 + Math.random() * 900;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.16);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    }

    // Distant rolling thunder during storm weather
    if (this.currentWeather === 'tempestade' && Math.random() < 0.38) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 1.1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.85, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.25);
    }
  }

  private stopNodes(): void {
    if (this.pulseTimer !== null) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    try {
      this.noiseNode?.stop();
      this.noiseNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.droneOsc?.stop();
      this.droneOsc?.disconnect();
    } catch {
      // ignore
    }
    this.noiseNode = null;
    this.noiseFilter = null;
    this.droneOsc = null;
    this.droneGain = null;
  }

  public dispose(): void {
    this.stopNodes();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.masterGain = null;
  }
}
