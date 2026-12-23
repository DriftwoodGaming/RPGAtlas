/* RPGAtlas — src/shared/variant-cache.ts
   A small least-recently-used cache for pictures DERIVED from another picture
   (a sprite frame with its feet faded in tall grass, a half-transparent
   character, …).

   The HD-2D renderer uploads one GPU texture per canvas OBJECT it is handed.
   Building a fresh derived canvas every frame therefore also uploaded a fresh
   texture every frame, and nothing ever released the old ones. Going through
   this cache the same (source, tag) pair always returns the same object, and
   `trim()` reports what fell out so the owner can release its texture.

   Entries only ever leave through trim()/clear(), never inside get(): a value
   handed out during a frame stays valid until the caller trims after drawing.
   Pure — no DOM. Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later. */

export class VariantCache<S extends object, V> {
  private ids = new WeakMap<S, number>();
  private nextId = 1;
  private map = new Map<string, V>(); // insertion order = least recent first
  private max: number;
  private onEvict: (value: V) => void;

  constructor(max: number, onEvict: (value: V) => void) {
    this.max = Math.max(1, max);
    this.onEvict = onEvict;
  }

  get size(): number { return this.map.size; }

  /** The variant of `source` named `tag`, built with `make` the first time. */
  get(source: S, tag: string, make: () => V): V {
    let id = this.ids.get(source);
    if (id == null) { id = this.nextId++; this.ids.set(source, id); }
    const key = id + ":" + tag;
    const hit = this.map.get(key);
    if (hit !== undefined) {
      this.map.delete(key); // re-insert as most recent
      this.map.set(key, hit);
      return hit;
    }
    const made = make();
    this.map.set(key, made);
    return made;
  }

  /** Evict least-recently-used entries down to the limit. */
  trim(): void {
    while (this.map.size > this.max) {
      const [key, value] = this.map.entries().next().value as [string, V];
      this.map.delete(key);
      this.onEvict(value);
    }
  }

  clear(): void {
    const values = [...this.map.values()];
    this.map.clear();
    for (const v of values) this.onEvict(v);
  }
}
