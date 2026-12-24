import { characterLoader, type CharacterModel, type CharacterModelOptions } from './CharacterLoader';

/** Cache idle instances, never share a live skeleton or mixer between fighters. */
export class CharacterCache {
  private idle = new Map<string, CharacterModel[]>();
  private generation = 0;
  constructor(private readonly maxIdle = 1) {}
  async acquire(path: string, options: CharacterModelOptions = {}) {
    const key = JSON.stringify([path, options.height, options.yaw]);
    const generation = this.generation;
    const pool = this.idle.get(key);
    const model = pool?.pop() ?? await characterLoader.load(path, options);
    if (pool?.length === 0) this.idle.delete(key);
    let released = false;
    return { model, release: () => {
      if (released) return;
      released = true;
      model.root.removeFromParent();
      model.mixer.stopAllAction();
      // Reset authored skeleton pose and morph state before reuse.
      model.root.traverse(o => {
        const mesh = o as import('three').SkinnedMesh;
        if (mesh.isSkinnedMesh) mesh.pose();
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences.fill(0);
      });
      const count = [...this.idle.values()].reduce((n, p) => n + p.length, 0);
      if (generation !== this.generation || count >= this.maxIdle) { model.dispose(); return; }
      const list = this.idle.get(key) ?? [];
      list.push(model);
      this.idle.set(key, list);
    }};
  }
  clear() {
    this.generation++;
    for (const pool of this.idle.values()) for (const model of pool) model.dispose();
    this.idle.clear();
  }
}
export const characterCache = new CharacterCache();
