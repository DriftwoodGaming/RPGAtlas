/* RPGAtlas — tests-unit/layer-lower-entries.test.ts
   Which layers animated terrain is looked for on. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { registerAutotile, clearAutotiles, tileIdOf } from "../src/shared/autotile-registry";
import { mapHasAnimatedTerrain } from "../src/shared/autotile-anim";
import { lowerEntries, recomposeLowerCell } from "../src/shared/layer-composite";

const WATER = tileIdOf(9), STONE = tileIdOf(8);
const map = (over: any = {}): any => ({
  width: 2, height: 1,
  layers: { ground: [1, 1], decor: [0, 0], decor2: [0, 0], over: [0, 0] },
  ...over,
});
const tileLayer = (id: number, data: number[], extra: any = {}) =>
  ({ id, name: "L" + id, type: "tile", data, ...extra });

beforeEach(() => {
  clearAutotiles();
  registerAutotile(WATER, {} as any, { kind: "a1", anim: { frames: 3, fps: 4 } });
  registerAutotile(STONE, {} as any);
});
afterAll(() => clearAutotiles());

describe("lowerEntries", () => {
  it("includes tile layers inside groups; leaves out hidden and overhead ones", () => {
    const inGroup = [WATER, 0];
    const m = map({
      layersAdv: [
        { id: 20, name: "g", type: "group", children: [tileLayer(21, inGroup)] },
        { id: 22, name: "off", type: "group", visible: false, children: [tileLayer(23, [WATER, 0])] },
        tileLayer(24, [WATER, 0], { slot: "above" }),
      ],
    });
    const data = lowerEntries(m).filter((e) => e.data).map((e) => e.data);
    expect(data).toEqual([inGroup]);
    expect(lowerEntries(m).map((e) => e.role).filter(Boolean)).toEqual(["ground", "decor", "decor2"]);
  });
});

describe("mapHasAnimatedTerrain", () => {
  it("asks about this map, not the whole project", () => {
    expect(mapHasAnimatedTerrain(map())).toBe(false);
    expect(mapHasAnimatedTerrain(map({ layers: { ground: [STONE, 1], decor: [0, 0], decor2: [0, 0], over: [0, 0] } }))).toBe(false);
    expect(mapHasAnimatedTerrain(map({ layers: { ground: [1, WATER], decor: [0, 0], decor2: [0, 0], over: [0, 0] } }))).toBe(true);
    expect(mapHasAnimatedTerrain(null)).toBe(false);
  });
});

describe("recomposeLowerCell background", () => {
  const spyCtx = () => {
    const calls: string[] = [];
    return { calls, g: new Proxy({}, {
      get: (_t, k) => (...a: any[]) => { calls.push(String(k) + ":" + a.join()); },
      set: () => true,
    }) as any };
  };
  it("keeps parallax maps see-through and paints the base on others", () => {
    const m = map({ layers: { ground: [0, 0], decor: [0, 0], decor2: [0, 0], over: [0, 0] } });
    const clear = spyCtx(), fill = spyCtx();
    recomposeLowerCell(clear.g, m, 1, 0, 0, () => {}, 48, null);
    recomposeLowerCell(fill.g, m, 1, 0, 0, () => {}, 48, "#101018");
    expect(clear.calls).toContain("clearRect:48,0,48,48");
    expect(clear.calls.some((c) => c.startsWith("fillRect"))).toBe(false);
    expect(fill.calls).toContain("fillRect:48,0,48,48");
  });
});
