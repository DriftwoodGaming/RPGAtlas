/* RPGAtlas — tests-unit/builtin-art.test.ts
   The built-in tile pictures (js/art-tiles*.js) and the Studio shelf made from
   them (src/shared/piece-library.ts): every picture paints something, names and
   keys are not used twice, older tiles keep their place, and every ready-made
   piece finds its tiles. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pieceQuads, sinkRows } from "../src/shared/build-mesh";
import { PROP_THEMES, SHELF_GROUPS, propFromTile, shelfItems, standsUp } from "../src/shared/piece-library";
import { BUILTIN_TILE_KEYS } from "../src/shared/sim/builtin-tile-pass";

// A canvas that only remembers the last picture written to it.
const document = {
  createElement: () => {
    const c: any = { width: 0, height: 0, data: null };
    c.getContext = () => ({
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img: any) => { c.data = img.data; },
    });
    return c;
  },
};
// One plain function rather than a node:vm context: painting is 20 times slower in there.
const source = ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things"]
  .map((file) => readFileSync(join(__dirname, "../js", file + ".js"), "utf8")).join("\n");
const Art: any = new Function("document", "window", source + "\nreturn AtlasArt.tiles;")(document, {});
const EXTRA: [string, string, boolean][] = Art.EXTRA;
const all = [...BUILTIN_TILE_KEYS.slice(1), ...EXTRA.map((e) => e[0])];
const seen = (key: string) => {
  const data = Art.tileCanvas(key, 0).data as Uint8ClampedArray;
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 40) n++;
  return n;
};

describe("built-in tile pictures", () => {
  it("each have their own key, name and painter", () => {
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(EXTRA.map((e) => e[1])).size).toBe(EXTRA.length);
    expect(all.filter((k) => !Art.has(k))).toEqual([]);
  });
  it("all paint something", () => {
    expect(all.filter((k) => seen(k) < 60)).toEqual([]);
  });
  it("stand on the ground in 3D, unless they are drawn hanging or hovering", () => {
    const rows = (key: string) => {
      const data = Art.tileCanvas(key, 0).data as Uint8ClampedArray;
      const alpha = (x: number, y: number) => data[(y * 48 + x) * 4 + 3];
      let gap = 0;
      while (gap < 48 && ![...Array(48).keys()].some((x) => alpha(x, 47 - gap) >= 128)) gap++;
      return { gap, sink: sinkRows(alpha, 48) };
    };
    for (const key of ["bush_flower", "anchor", "barrel", "crate", "chest", "oak", "log", "pumpkin", "tent", "lamp_post", "rock_small"]) {
      const { gap, sink } = rows(key);
      expect(gap, key).toBeGreaterThan(0);
      expect(sink, key).toBe(gap);
    }
    for (const key of ["icicles", "bunting", "wisp", "lantern_string"]) expect(rows(key).sink, key).toBe(0);
  });
  it("ground pictures cover their whole square", () => {
    expect(all.filter((k) => Art.isGround(k) && seen(k) < 48 * 48)).toEqual([]);
  });
  it("say in their name when heroes can walk through them", () => {
    const wrong = EXTRA.filter(([key, name, pass]) => !Art.isGround(key) && pass !== /\(passable\)$/.test(name));
    expect(wrong.map((e) => e[0])).toEqual([]);
  });
  it("come after the older ones, so tile numbers are handed out in the same order", () => {
    expect([EXTRA[0][0], EXTRA[124][0], EXTRA[125][0]]).toEqual(["grass_lush", "portal", "grass_savanna"]);
    expect(EXTRA.length).toBeGreaterThan(600);
  });
});

describe("the Studio shelf made from them", () => {
  const items = shelfItems((k) => all.indexOf(k) + 1);
  it("finds a picture for every ready-made piece", () => {
    const missing = new Set<string>();
    shelfItems((k) => { if (!Art.has(k)) missing.add(k); return 1; });
    expect([...missing]).toEqual([]);
    expect(items.length).toBeGreaterThan(300);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(new Set(items.map((i) => i.name + "/" + i.group)).size).toBe(items.length);
    for (const g of SHELF_GROUPS) expect(items.filter((i) => i.group === g.id).length, g.id).toBeGreaterThan(15);
  });
  it("starts every set at its own corner, and lays pictures only on squares that exist", () => {
    for (const i of items) {
      expect([Math.min(...i.pieces.map((p) => p.x)), Math.min(...i.pieces.map((p) => p.y))], i.id).toEqual([0, 0]);
      for (const p of i.pieces) {
        const faces = new Set(pieceQuads(p).map((q) => q.face + ":" + q.u + "," + q.v));
        for (const at of Object.keys(p.paint || {})) expect(faces.has(at), i.id + " " + at).toBe(true);
      }
    }
  });
  it("sorts every standing prop under one of the buttons", () => {
    const props = all.filter((k) => standsUp({ key: k, category: Art.category(k), terrain: Art.isGround(k), prop: Art.prop(k) }));
    expect(props.length).toBeGreaterThan(400);
    const themes = new Set<string>(PROP_THEMES.map((g) => g.id));
    expect(props.filter((k) => !themes.has(Art.prop(k).theme))).toEqual([]);
    for (const g of PROP_THEMES) expect(props.filter((k) => Art.prop(k).theme === g.id).length, g.id).toBeGreaterThan(15);
  });
  it("stands props up the way their painter said", () => {
    const stand = (k: string, end = "") => propFromTile(9, "atlas:" + k + end, k, Art.prop(k));
    expect(stand("oak")).toMatchObject({ w: 2, h: 2, stretch: true });
    expect(stand("lamp_post")).toMatchObject({ w: 1, h: 2, stretch: true });
    expect(stand("giant_flower").walk).toBeUndefined();
    expect(stand("tulips", ".pass").walk).toBe("through");
    expect(stand("brazier").glow).toBe(true);
    expect(standsUp({ key: "rug_bear", category: "object", prop: Art.prop("rug_bear") })).toBe(false);
  });
});
