import { soundSynth } from '../soundSynth';
import type { UltimatePhaseCue } from './ultimateRegistry';

/**
 * Dedicated Superattack Audio Controller.
 * Supports dramatic silence/mute transitions (e.g., Maya Oliveira's Réquiem Supersônico)
 * while safely restoring user sound preferences afterward.
 */
export class UltimateAudioController {
  private savedEnabled = true;
  private isMutedForSilence = false;

  public onCutsceneStart(): void {
    this.savedEnabled = soundSynth.enabled;
    this.isMutedForSilence = false;
  }

  public setArenaSilence(silent: boolean): void {
    if (silent && !this.isMutedForSilence) {
      this.savedEnabled = soundSynth.enabled;
      soundSynth.enabled = false;
      this.isMutedForSilence = true;
    } else if (!silent && this.isMutedForSilence) {
      soundSynth.enabled = this.savedEnabled;
      this.isMutedForSilence = false;
    }
  }

  public playCue(sfx: NonNullable<UltimatePhaseCue['sfx']>, bypassSilence = false): void {
    if (bypassSilence && this.isMutedForSilence) {
      this.setArenaSilence(false);
    }
    soundSynth.playUltimateCue(sfx);
  }

  public onCutsceneEnd(): void {
    if (this.isMutedForSilence) {
      soundSynth.enabled = this.savedEnabled;
      this.isMutedForSilence = false;
    }
  }
}
