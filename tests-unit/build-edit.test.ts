/* RPGAtlas — tests-unit/build-edit.test.ts
   Atlas Studio's piece editing (src/shared/build-edit.ts), the flat drawing
   order (build-flat.ts), mood presets (moods.ts) and the ready-made shelf
   (piece-library.ts). GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
import {
  MAX_SIDE, adopt, alike, boundsOf, cellCorners, fitRoof, fitToWall, gripsOf, heightsFromPicture, landed, movedTo, nudge,
  paintPiece, pulled, replaced, stretched, touchesMap, trimPaint, turnSet, withGroups,
} from "../src/shared/build-edit";
import { EAST, NORTH, SOUTH, WEST, invalidateBuild } from "../src/shared/blocks";
import { flatOrder, pieceAtFlat } from "../src/shared/build-flat";
import { MOODS, currentMood, withMood } from "../src/shared/moods";
import { SHELF_GROUPS, propFromTile, shelfItems, standsUp } from "../src/shared/piece-library";
import { pieceQuads } from "../src/shared/build-mesh";
import { BUILTIN_TILE_KEYS } from "../src/shared/sim/builtin-tile-pass";
import type { MapPiece } from "../src/shared/schema";

const P = (o: Partial<MapPiece> = {}): MapPiece =>
  ({ id: 1, kind: "block", x: 2, y: 3, z: 0, w: 1, d: 1, h: 1, top: 1, front: 2, ...o });
const mapOf = (pieces: MapPiece[], width = 12, height = 10): any => {
  const n = width * height;
  return { id: 1, name: "m", width, height, events: [], heights: Array(n).fill(0),
    layers: { ground: Array(n).fill(1), decor: Array(n).fill(0), decor2: Array(n).fill(0), over: Array(n).fill(0) },
    build: { pieces } };
};

describe("placing", () => {
  it("dragging fills the area whichever way you drag", () => {
    expect(stretched(P(), 5, 5, 3, 4)).toMatchObject({ x: 3, y: 4, w: 3, d: 2 });
    expect(stretched(P(), 3, 4, 5, 5)).toMatchObject({ x: 3, y: 4, w: 3, d: 2 });
  });
  it("a plain click keeps the piece's own size", () => {
    expect(stretched(P({ w: 4, d: 3 }), 1, 1, 1, 1)).toMatchObject({ x: 1, y: 1, w: 4, d: 3 });
  });
  it("a fence follows the longer way", () => {
    expect(stretched(P({ kind: "fence", dir: SOUTH }), 2, 2, 6, 3)).toMatchObject({ x: 2, y: 2, w: 5, d: 1, dir: SOUTH });
    expect(stretched(P({ kind: "fence", dir: SOUTH }), 2, 2, 3, 6)).toMatchObject({ x: 2, y: 2, w: 1, d: 5, dir: EAST });
  });
  it("never grows past the limit", () => {
    expect(stretched(P(), 0, 0, 500, 0).w).toBe(MAX_SIDE);
  });
  it("a ladder takes the height of the wall beside it", () => {
    const m = mapOf([P({ x: 4, y: 2, w: 3, h: 3 })]);
    expect(fitToWall(m, P({ id: 9, kind: "ladder", x: 5, y: 3, h: 1, dir: NORTH }))).toMatchObject({ dir: NORTH, h: 3, z: 0, x: 5, y: 3 });
    expect(fitToWall(m, P({ id: 9, kind: "ladder", x: 3, y: 2, h: 1, dir: NORTH }))).toMatchObject({ dir: EAST, h: 3 });
  });
  it("stairs grow long enough to climb and end at the wall", () => {
    const m = mapOf([P({ x: 4, y: 2, w: 3, h: 2 })]);
    const s = fitToWall(m, P({ id: 9, kind: "stairs", x: 5, y: 3, dir: NORTH }));
    expect(s).toMatchObject({ dir: NORTH, h: 2, w: 1, d: 2, x: 5, y: 3 });
    const e = fitToWall(m, P({ id: 9, kind: "stairs", x: 3, y: 2, dir: NORTH }));
    expect(e).toMatchObject({ dir: EAST, w: 2, d: 1, x: 2, y: 2 }); // its top end touches the wall
  });
  it("a roof covers the walls it is dropped on", () => {
    const roof = P({ kind: "roof", w: 4, d: 3, h: 1.5, dir: SOUTH });
    expect(fitRoof(P({ x: 3, y: 4, z: 1, w: 6, d: 2, h: 2 }), roof)).toMatchObject({ x: 3, y: 4, z: 3, w: 6, d: 2, h: 1.5, dir: SOUTH });
    expect(fitRoof(P({ w: 2, d: 5 }), roof)!.dir).toBe(EAST);
    expect(fitRoof(P({ w: 2, d: 5 }), roof, true)!.dir).toBe(SOUTH); // turned by hand
    expect(fitRoof(P({ w: 40, d: 30 }), roof)).toBeNull(); // a plateau is not a house
  });
  it("leaves pieces alone in the open", () => {
    const l = P({ kind: "ladder", dir: WEST, h: 2 });
    expect(fitToWall(mapOf([]), l)).toEqual(l);
  });
});

describe("copies and groups", () => {
  it("placed copies get fresh ids and become one group", () => {
    const m = mapOf([P({ id: 7, group: 2 })]);
    const added = adopt(m.build, [P({ id: 1, locked: true }), P({ id: 1 })]);
    expect(added.map((p) => p.id)).toEqual([8, 9]);
    expect(added.map((p) => p.group)).toEqual([3, 3]);
    expect(added[0].locked).toBeUndefined();
  });
  it("one piece on its own is not a group", () => {
    expect(adopt(mapOf([]).build, [P()])[0].group).toBeUndefined();
  });
  it("selecting one selects its whole group", () => {
    const m = mapOf([P({ id: 1, group: 1 }), P({ id: 2, group: 1 }), P({ id: 3 })]);
    expect([...withGroups(m.build, [1])].sort()).toEqual([1, 2]);
    expect([...withGroups(m.build, [3])]).toEqual([3]);
  });
  it("moves a set as one, without touching the original", () => {
    const set = [P({ x: 2, y: 3 }), P({ x: 4, y: 3, z: 2 })];
    const out = movedTo(set, 0, 0, 1);
    expect(out.map((p) => [p.x, p.y, p.z])).toEqual([[0, 0, 1], [2, 0, 3]]);
    expect(set[0].x).toBe(2);
  });
  it("cannot be pushed off the map or under the ground", () => {
    const m = mapOf([]), p = P({ x: 2, y: 3, w: 2 });
    nudge(m, [p], -100, 100, -5);
    expect(touchesMap(m, p)).toBe(true);
    expect(p.z).toBe(0);
    expect(nudge(m, [p], 0, 0, -1)).toBe(false);
  });
});

describe("shaping", () => {
  it("pulls one face while the opposite one stays put", () => {
    expect(pulled(P({ x: 4, w: 2 }), "w", 1)).toMatchObject({ x: 3, w: 3 });
    expect(pulled(P({ x: 4, w: 2 }), "w", -5)).toMatchObject({ x: 5, w: 1 });
    expect(pulled(P({ h: 1 }), "t", 0.6)).toMatchObject({ h: 1.5 });
    expect(pulled(P({ z: 1 }), "up", -3)).toMatchObject({ z: 0 });
  });
  it("a window keeps its place when the wall grows to the left", () => {
    const p = P({ x: 4, w: 2, paint: { "s:1,0": 9 } });
    expect(pulled(p, "w", 1).paint).toEqual({ "s:2,0": 9 });
    expect(pulled(p, "e", 1).paint).toEqual({ "s:1,0": 9 });
    expect(pulled(p, "e", -1).paint).toBeUndefined(); // that square is gone
  });
  it("every kind has grips to pull", () => {
    for (const kind of ["block", "slope", "stairs", "roof", "column", "fence", "ladder", "prop", "light"] as const) {
      expect(gripsOf(P({ kind })), kind).toContain("up");
    }
  });
  it("four quarter turns bring a set back exactly", () => {
    const set = [P({ x: 1, y: 1, w: 3, d: 2, h: 2, side: 5, paint: { "s:0,1": 9, "e:1,0": 8, "t:2,0": 7 } }), P({ id: 2, kind: "stairs", x: 4, y: 1, dir: EAST }), P({ id: 3, kind: "fence", x: 1, y: 2, w: 3, dir: SOUTH })];
    const before = JSON.parse(JSON.stringify(set));
    turnSet(set);
    expect(set).not.toEqual(before);
    expect([set[0].w, set[0].d]).toEqual([2, 3]);
    turnSet(set); turnSet(set); turnSet(set);
    expect(set).toEqual(before);
  });
  it("a turned set still fills the same sort of box", () => {
    const set = [P({ x: 1, y: 1, w: 3, d: 1 }), P({ id: 2, x: 1, y: 2 })];
    turnSet(set);
    expect(boundsOf(set)).toMatchObject({ x: 1, y: 1, x2: 3, y2: 4 });
  });
});

describe("painting sides", () => {
  it("paints one square, and takes it off again", () => {
    const p = P({ w: 2 });
    expect(paintPiece(p, "s", 1, 0, 9, "square")).toBe(true);
    expect(p.paint).toEqual({ "s:1,0": 9 });
    expect(paintPiece(p, "s", 1, 0, 0, "square")).toBe(true);
    expect(p.paint).toBeUndefined();
  });
  it("painting the front leaves the other sides as they looked", () => {
    const p = P({ top: 1, front: 2 });
    paintPiece(p, "s", 0, 0, 9, "side");
    expect(p).toMatchObject({ top: 1, front: 9, side: 2 });
  });
  it("painting everything clears single squares", () => {
    const p = P({ side: 4, paint: { "s:0,0": 3 } });
    paintPiece(p, "s", 0, 0, 9, "all");
    expect(p).toMatchObject({ top: 9, front: 9 });
    expect(p.side).toBeUndefined();
    expect(p.paint).toBeUndefined();
  });
  it("forgets squares that fell off, and nonsense", () => {
    const p = P({ paint: { "s:5,0": 3, "q:0,0": 2, "s:0,0": 4 } as any });
    trimPaint(p);
    expect(p.paint).toEqual({ "s:0,0": 4 });
  });
});

describe("hills from a picture", () => {
  const pic = { width: 4, height: 1, data: [0, 85, 170, 255] };
  it("light is high and dark is low", () => {
    expect(heightsFromPicture(pic, 4, 1, { peak: 3, step: 1 })).toEqual([0, 1, 2, 3]);
    expect(heightsFromPicture(pic, 4, 1, { peak: 3, step: 1, invert: true })).toEqual([3, 2, 1, 0]);
  });
  it("works for any picture and map size, in clean steps", () => {
    const hs = heightsFromPicture(pic, 13, 7, { peak: 4, step: 0.5, smooth: 2 });
    expect(hs.length).toBe(91);
    for (const v of hs) expect(v * 2).toBe(Math.round(v * 2));
    expect(Math.max(...hs)).toBeLessThanOrEqual(4);
  });
  it("smoothing makes a cliff gentler", () => {
    const cliff = { width: 8, height: 8, data: Array.from({ length: 64 }, (_, i) => (i % 8 < 4 ? 0 : 255)) };
    const drop = (hs: number[]) => Math.max(...hs.map((v, i) => (i % 8 ? Math.abs(v - hs[i - 1]) : 0)));
    expect(drop(heightsFromPicture(cliff, 8, 8, { peak: 4, smooth: 4 }))).toBeLessThan(drop(heightsFromPicture(cliff, 8, 8, { peak: 4 })));
  });
});

describe("cell corners", () => {
  it("follows the slope", () => {
    const m = mapOf([P({ kind: "slope", x: 2, y: 3, h: 1, dir: NORTH })]);
    invalidateBuild(m);
    const [nw, ne, se, sw] = cellCorners(m, 2, 3);
    expect(nw).toBeCloseTo(ne); expect(se).toBeCloseTo(sw);
    expect(nw).toBeGreaterThan(sw);
  });
});

describe("move to the ground", () => {
  it("sets a floating piece on what is under it, and says when nothing moves", () => {
    const table = P({ id: 1, h: 2 }), vase = P({ id: 2, z: 5 }), m = mapOf([table, vase]);
    expect(landed(m, [vase])).toBe(true);
    expect(vase.z).toBe(2);
    expect(landed(m, [vase])).toBe(false);
  });
  it("lifts a sunken piece out of a hill", () => {
    const p = P(), m = mapOf([p]);
    m.heights[3 * 12 + 2] = 1.5;
    landed(m, [p]);
    expect(p.z).toBe(1.5);
  });
  it("keeps a stack a stack and a group in one piece", () => {
    const a = P({ id: 1, z: 4 }), b = P({ id: 2, z: 5 });
    landed(mapOf([a, b]), [b, a]);
    expect([a.z, b.z]).toEqual([0, 1]);
    const c = P({ id: 3, z: 3, group: 1 }), d = P({ id: 4, z: 6, x: 5, group: 1 });
    landed(mapOf([c, d]), [c, d]);
    expect([c.z, d.z]).toEqual([0, 3]);
  });
});

describe("replace with another piece", () => {
  it("keeps place, group, lock and hours, and forgets the old paint", () => {
    const old = P({ id: 7, group: 3, locked: true, when: "night", w: 4, d: 2, h: 3, paint: { "s:0,0": 9 } });
    const now = replaced(old, P({ id: 1, top: 5, front: 6, group: 8 }));
    expect(now).toMatchObject({ id: 7, x: 2, y: 3, w: 4, d: 2, h: 3, top: 5, front: 6, group: 3, locked: true, when: "night" });
    expect(now.paint).toBeUndefined();
  });
  it("puts a differently sized prop on the same front edge", () => {
    const small = P({ id: 7, kind: "prop", x: 5, y: 5, billboard: "same" }), big = P({ kind: "prop", w: 3, h: 4 });
    expect(replaced(small, big)).toMatchObject({ x: 4, y: 5, w: 3, h: 4, billboard: "same" });
  });
  it("finds the same kind of thing", () => {
    expect(alike(P({ w: 5 }), P({ x: 9 }))).toBe(true);
    expect(alike(P(), P({ front: 3 }))).toBe(false);
    expect(alike(P(), P({ kind: "prop" }))).toBe(false);
  });
});

describe("flat view", () => {
  it("draws and picks the highest piece last", () => {
    const low = P({ id: 1, w: 3, d: 3, h: 2 }), roof = P({ id: 2, kind: "roof", z: 2, w: 3, d: 3 });
    expect(flatOrder([roof, low]).map((p) => p.id)).toEqual([1, 2]);
    expect(pieceAtFlat([roof, low], 3, 4)!.id).toBe(2);
    expect(pieceAtFlat([roof, low], 9, 9)).toBeNull();
  });
});

describe("moods", () => {
  it("have unique ids and are recognised once worn", () => {
    expect(new Set(MOODS.map((m) => m.id)).size).toBe(MOODS.length);
    for (const m of MOODS) expect(currentMood({ hd2d: withMood({ tilt: 40 }, m) } as any), m.id).toBe(m.id);
  });
  it("replace each other cleanly and keep the camera tilt", () => {
    const night = withMood({ tilt: 40 } as any, MOODS.find((m) => m.id === "night")!);
    const noon = withMood(night, MOODS.find((m) => m.id === "noon")!);
    expect(noon.tilt).toBe(40);
    expect(noon.fog).toBeUndefined();
    expect(noon.lut).toBeUndefined();
    expect(noon.enabled).toBe(true);
  });
  it("a fine-tuned mood no longer counts as the preset", () => {
    const cfg = withMood(undefined, MOODS[0]);
    cfg.ambient = 0.11;
    expect(currentMood({ hd2d: cfg } as any)).toBe("");
  });
  it("never share data between maps", () => {
    const m = MOODS.find((x) => x.look.fog)!;
    const a = withMood(undefined, m), b = withMood(undefined, m);
    a.fog!.color = "#123456";
    expect(b.fog!.color).not.toBe("#123456");
  });
});

describe("the ready-made shelf", () => {
  const items = shelfItems((k) => Math.max(0, BUILTIN_TILE_KEYS.indexOf(k as never)));
  // The newer tiles, which Scenes are made of, are tested in builtin-art.test.ts.
  it("fills every group but Scenes from the first built-in tiles", () => {
    for (const g of SHELF_GROUPS) if (g.id !== "scenes") expect(items.some((i) => i.group === g.id), g.id).toBe(true);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
  it("every piece can be drawn", () => {
    for (const i of items) for (const p of i.pieces) {
      expect(p.w > 0 && p.d > 0 && p.h > 0, i.id).toBe(true);
      if (p.kind !== "light") expect(pieceQuads(p).length, i.id).toBeGreaterThan(0);
    }
  });
  it("leaves out anything whose tiles are missing", () => {
    expect(shelfItems(() => 0).filter((i) => i.group !== "lights")).toEqual([]);
  });
  it("turns a tile into a standing prop", () => {
    expect(propFromTile(5, "x", "Tree")).toMatchObject({ kind: "prop", front: 5 });
    expect(standsUp(null)).toBe(false);
  });
});
