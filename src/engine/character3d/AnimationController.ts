import type { CharacterModel } from './CharacterLoader';
export const MALAKOR_CLIPS = ['Idle','Walk','Run','Jump','Block','Punch','QuadPunch','ElbowSlash','Grab','HitReaction','Knockdown','GetUp','PowerUp','Roar','Victory','Defeat'] as const;
export type CharacterAction = typeof MALAKOR_CLIPS[number];
const looping = new Set<CharacterAction>(['Idle','Walk','Run','Block','PowerUp']);
export class AnimationController {
  private current?: CharacterAction;
  constructor(private model: CharacterModel, private aliases: Readonly<Record<string,string>> = {}) {}
  play(action: CharacterAction, restart = false) {
    if (this.current === action && !restart) return true;
    const name = this.aliases[action] ?? action;
    if (restart) this.model.mixer.stopAllAction();
    if (!this.model.play(name, 0.12, looping.has(action))) return false;
    this.current = action;
    return true;
  }
  update(dt: number) { this.model.update(dt); }
  missing(actions: readonly CharacterAction[] = MALAKOR_CLIPS) {
    const names = new Set(this.model.clips.map(c => c.name.toLowerCase()));
    return actions.filter(a => !names.has((this.aliases[a] ?? a).toLowerCase()));
  }
}
