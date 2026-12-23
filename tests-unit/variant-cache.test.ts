/* RPGAtlas — tests-unit/variant-cache.test.ts
   Faded sprite copies are reused, and evicted ones are handed back so the
   renderer can free their textures. GPL-3.0-or-later. */
import { describe, it, expect } from "vitest";
import { VariantCache } from "../src/shared/variant-cache";

describe("VariantCache", () => {
  it("returns the same object every frame for the same source and tag", () => {
    const cache = new VariantCache<object, object>(4, () => {});
    const src = {};
    let made = 0;
    const first = cache.get(src, "bush", () => (made++, {}));
    for (let i = 0; i < 100; i++) expect(cache.get(src, "bush", () => (made++, {}))).toBe(first);
    expect(made).toBe(1);
    expect(cache.get(src, "a128", () => ({}))).not.toBe(first);
    expect(cache.get({}, "bush", () => ({}))).not.toBe(first);
  });
  it("evicts the least recently used, and only when trimmed", () => {
    const gone: string[] = [];
    const cache = new VariantCache<object, string>(2, (v) => gone.push(v));
    const src = {};
    for (const t of ["a", "b", "c"]) cache.get(src, t, () => t);
    cache.get(src, "a", () => "rebuilt");
    expect(gone).toEqual([]);
    cache.trim();
    expect(gone).toEqual(["b"]);
    expect(cache.size).toBe(2);
    cache.clear();
    expect(gone.sort()).toEqual(["a", "b", "c"]);
  });
});
