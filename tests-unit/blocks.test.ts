/* RPGAtlas — tests-unit/blocks.test.ts
   3D map pieces: the one-surface-per-cell walking rules (src/shared/blocks.ts),
   the quads they are drawn with (build-mesh.ts) and picking (build-pick.ts).
   GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
import {
  EAST, NORTH, SOUTH, WEST, bakeBuildGrid, buildGridOf, buildLights, coverAt, ensureBuild,
  invalidateBuild, isNightHour, mapStepAllowed, restingHeight, rotatePiece, shiftBuild,
  stepAllowed, surfaceAt, walkerHeight, FEET_V,
} from "../src/shared/blocks";
import { pieceQuads, faceSize } from "../src/shared/build-mesh";
import { pickGround, pickMap, screenRay, type Ray } from "../src/shared/build-pick";
import { makeCam, projectToScreen } from "../src/shared/hd-camera";
import { bakeMapCollision, canStep, isPassable } from "../src/shared/sim/collision";
import { BUILTIN_TILE_KEYS } from "../src/shared/sim/builtin-tile-pass";
import { findPath } from "../src/shared/pathfind";
import type { MapPiece } from "../src/shared/schema";

const GRASS = BUILTIN_TILE_KEYS.indexOf("grass");
const WATER = BUILTIN_TILE_KEYS.indexOf("water");

let ids = 0;
function piece(over: Partial<MapPiece>): MapPiece {
  return { id: ++ids, kind: "block", x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, top: 1, front: 2, ...over };
}
function map(pieces: MapPiece[] | null, extra: any = {}): any {
  const width = extra.width || 8, height = extra.height || 8;
  const n = width * height;
  return {
    id: 1, name: "m", width, height, events: [],
    layers: { ground: Array(n).fill(GRASS), decor: Array(n).fill(0), decor2: Array(n).fill(0), over: Array(n).fill(0) },
    ...(pieces ? { build: { pieces, ...(extra.build || {}) } } : {}),
    ...extra, ...(extra.build && !pieces ? {} : { build: pieces ? { pieces, ...(extra.build || {}) } : undefined }),
  };
}
const step = (m: any, x: number, y: number, nx: number, ny: number) => {
  invalidateBuild(m);
  return mapStepAllowed(m, x, y, nx, ny);
};

describe("maps without pieces", () => {
  it("have no grid and never restrict a step, whatever their heights", () => {
    const m = map(null, { heights: Array(64).fill(0).map((_, i) => (i % 3) * 4) });
    expect(buildGridOf(m)).toBeNull();
    expect(mapStepAllowed(m, 0, 0, 1, 0)).toBe(true);
    expect(bakeMapCollision({}, m).build).toBeNull();
  });
});

describe("solid pieces", () => {
  it("a full block cannot be stepped onto, but its top is one level walk", () => {
    const m = map([piece({ x: 2, y: 2, w: 3, d: 2, h: 1 })]);
    expect(step(m, 1, 2, 2, 2)).toBe(false);
    expect(step(m, 2, 2, 1, 2)).toBe(false);
    expect(step(m, 2, 2, 3, 2)).toBe(true);
    expect(step(m, 3, 2, 3, 3)).toBe(true);
    expect(coverAt(buildGridOf(m)!, 2, 2)).toBe(1);
    expect(coverAt(buildGridOf(m)!, 0, 0)).toBe(0);
  });
  it("a half-height block is a step", () => {
    const m = map([piece({ x: 2, y: 2, h: 0.5 })]);
    expect(step(m, 1, 2, 2, 2)).toBe(true);
    expect(surfaceAt(buildGridOf(m)!, 2.5, 2.5)).toBe(0.5);
  });
  it("stacks: a crate on a platform raises the surface twice", () => {
    const m = map([piece({ x: 2, y: 2, z: 1, h: 0.5 }), piece({ x: 2, y: 2, w: 2, h: 1 })]);
    expect(surfaceAt(buildGridOf(m)!, 2.5, 2.5)).toBe(1.5);
    expect(step(m, 3, 2, 2, 2)).toBe(true);
  });
  it("a deck a tile overhead is walked under, unless set to walk on top", () => {
    const deck = piece({ x: 2, y: 2, z: 1, h: 0.5 });
    const m = map([deck]);
    expect(surfaceAt(buildGridOf(m)!, 2.5, 2.5)).toBe(0);
    expect(step(m, 1, 2, 2, 2)).toBe(true);
    deck.walk = "over";
    expect(step(m, 1, 2, 2, 2)).toBe(false);
    expect(surfaceAt(buildGridOf(m)!, 2.5, 2.5)).toBe(1.5);
  });
  it("walk settings: through is scenery, block stops everyone", () => {
    const p = piece({ x: 2, y: 2, h: 0.5, walk: "through" });
    const m = map([p]);
    expect(coverAt(buildGridOf(m)!, 2, 2)).toBe(0);
    p.walk = "block"; invalidateBuild(m);
    expect(coverAt(buildGridOf(m)!, 2, 2)).toBe(2);
  });
  it("props block the tile they stand on; an always-walkable mark opens a doorway", () => {
    const m = map([piece({ kind: "prop", x: 1, y: 1, h: 2 }), piece({ x: 3, y: 3, h: 2 })]);
    expect(coverAt(buildGridOf(m)!, 1, 1)).toBe(2);
    m.passOv = Array(64).fill(0); m.passOv[3 * 8 + 3] = 1;
    invalidateBuild(m);
    expect(coverAt(buildGridOf(m)!, 3, 3)).toBe(0);
    expect(step(m, 3, 4, 3, 3)).toBe(true);
  });
});

describe("ways up", () => {
  for (const kind of ["slope", "stairs"] as const) {
    it(kind + " climbs only along its direction", () => {
      // Rises northward from (2,4) onto the block at (2,3).
      const m = map([piece({ kind, x: 2, y: 4, dir: NORTH, h: 1 }), piece({ x: 2, y: 3, h: 1 })]);
      expect(step(m, 2, 5, 2, 4)).toBe(true);
      expect(step(m, 2, 4, 2, 3)).toBe(true);
      expect(step(m, 2, 3, 2, 4)).toBe(true);
      const g = buildGridOf(m)!;
      expect(surfaceAt(g, 2.5, 4.999)).toBeCloseTo(0, 2);
      expect(surfaceAt(g, 2.5, 4.001)).toBeCloseTo(1, 2);
      expect(surfaceAt(g, 2.5, 4.5)).toBeCloseTo(0.5, 5);
    });
  }
  it("a two-high ramp needs two tiles of run; steeper is blocked", () => {
    const steep = map([piece({ kind: "slope", x: 2, y: 4, h: 2, dir: NORTH })]);
    expect(coverAt(buildGridOf(steep)!, 2, 4)).toBe(2);
    const long = map([piece({ kind: "slope", x: 2, y: 3, d: 2, h: 2, dir: NORTH })]);
    expect(coverAt(buildGridOf(long)!, 2, 4)).toBe(1);
    expect(step(long, 2, 4, 2, 3)).toBe(true);
  });
  it("a ladder links its floor to the ledge it leans on, on that side only", () => {
    const m = map([piece({ x: 2, y: 1, w: 3, d: 2, h: 3 }), piece({ kind: "ladder", x: 3, y: 3, h: 3, dir: NORTH })]);
    expect(step(m, 3, 3, 3, 2)).toBe(true);
    expect(step(m, 3, 2, 3, 3)).toBe(true);
    expect(step(m, 2, 3, 2, 2)).toBe(false);
    m.build.pieces[1].h = 2; // too short to reach the top
    expect(step(m, 3, 3, 3, 2)).toBe(false);
  });
  it("a fence closes one edge from both sides and nothing else", () => {
    const m = map([piece({ kind: "fence", x: 2, y: 2, w: 2, dir: SOUTH })]);
    expect(step(m, 2, 2, 2, 3)).toBe(false);
    expect(step(m, 2, 3, 2, 2)).toBe(false);
    expect(step(m, 3, 3, 3, 2)).toBe(false);
    expect(step(m, 2, 2, 3, 2)).toBe(true);
    expect(step(m, 2, 1, 2, 2)).toBe(true);
    // No cutting the corner past its end either.
    expect(step(m, 1, 3, 2, 2)).toBe(false);
  });
  it("roof ridges are walkable when gentle and blocked when steep", () => {
    const gentle = map([piece({ kind: "roof", x: 1, y: 1, w: 3, d: 4, h: 2 })]);
    expect(coverAt(buildGridOf(gentle)!, 2, 2)).toBe(1);
    expect(surfaceAt(buildGridOf(gentle)!, 2.5, 3)).toBeCloseTo(2, 5);
    const steep = map([piece({ kind: "roof", x: 1, y: 1, w: 3, d: 2, h: 3 })]);
    expect(coverAt(buildGridOf(steep)!, 2, 1)).toBe(2);
  });
});

describe("terrain heights", () => {
  const heights = Array(64).fill(0); heights[2 * 8 + 2] = 2;
  it("stop walkers on a new 3D map, not on one that already used them", () => {
    const fresh = map([], { heights: heights.slice() });
    expect(step(fresh, 1, 2, 2, 2)).toBe(false);
    fresh.build.cliffs = false;
    expect(step(fresh, 1, 2, 2, 2)).toBe(true);
    const old: any = map(null, { heights: heights.slice() });
    expect(ensureBuild(old).cliffs).toBe(false);
    expect(ensureBuild(map(null)).cliffs).toBe(true);
  });
});

describe("walker height", () => {
  const m = map([piece({ x: 2, y: 2, h: 0.5 }), piece({ kind: "slope", x: 4, y: 3, d: 2, h: 1, dir: NORTH })]);
  const g = bakeBuildGrid(m);
  it("matches the floor at rest", () => {
    expect(walkerHeight(g, 2, 2)).toBe(0.5);
    expect(walkerHeight(g, 4, 4)).toBeCloseTo(surfaceAt(g, 4.5, 4 + FEET_V), 5);
  });
  it("has no jumps anywhere along a walk, and never sinks into the kerb", () => {
    const walks: Array<(t: number) => [number, number]> = [
      (t) => [1 + t * 2, 2], (t) => [2, 1 + t * 2], (t) => [4, 6 - t * 3], // up the ramp to its top row
    ];
    for (const at of walks) {
      let prev = walkerHeight(g, ...at(0));
      for (let i = 1; i <= 400; i++) {
        const [x, y] = at(i / 400);
        const h = walkerHeight(g, x, y);
        expect(Math.abs(h - prev)).toBeLessThan(0.06);
        expect(h).toBeGreaterThanOrEqual(surfaceAt(g, x + 0.5, y + FEET_V) - 0.06);
        prev = h;
      }
    }
  });
});

describe("server collision and paths", () => {
  it("a deck over water is walkable, a wall on grass is not reachable", () => {
    const m = map([piece({ x: 0, y: 3, w: 8, h: 0.5 }), piece({ x: 5, y: 5, h: 2 })]);
    for (let x = 0; x < 8; x++) m.layers.ground[3 * 8 + x] = WATER;
    const mc = bakeMapCollision({}, m);
    expect(isPassable(mc, 4, 3)).toBe(true);
    expect(canStep(mc, 4, 4, 3)).toBe(true);
    expect(canStep(mc, 4, 5, 2)).toBe(false);
    const flat = map(null); flat.layers.ground[3 * 8] = WATER;
    expect(isPassable(bakeMapCollision({}, flat), 0, 3)).toBe(false);
  });
  it("path finding walks round to the stairs", () => {
    const m = map([piece({ x: 2, y: 2, w: 3, d: 2, h: 1 }), piece({ kind: "stairs", x: 5, y: 2, h: 1, dir: WEST })]);
    const mc = bakeMapCollision({}, m);
    const path = findPath((x, y, fx, fy) => isPassable(mc, x, y) && stepAllowed(mc.build!, fx, fy, x, y), 1, 2, 2, 2);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(5);
  });
});

describe("day, night and lights", () => {
  it("night pieces shine only at night", () => {
    const m = map([piece({ kind: "light", x: 3, y: 3, z: 1, light: { color: "#ffffff", radius: 100 }, when: "night" })]);
    expect(buildLights(m, 12)).toEqual([]);
    expect(buildLights(m, 22)).toHaveLength(1);
    expect([18, 23, 0, 5.9].every(isNightHour)).toBe(true);
    expect([6, 12, 17.9].some(isNightHour)).toBe(false);
  });
});

describe("editing helpers", () => {
  it("pieces come to rest on the highest thing beneath them", () => {
    const m = map([piece({ x: 2, y: 2, h: 1.5 })]);
    expect(restingHeight(m, 1, 1, 1, 1)).toBe(0);
    expect(restingHeight(m, 1, 1, 2, 2)).toBe(1.5);
  });
  it("four quarter turns come back to the start", () => {
    for (const kind of ["block", "slope", "fence", "roof", "ladder"] as const) {
      const p = piece({ kind, w: 3, d: 1, dir: kind === "block" ? undefined : EAST });
      const before = JSON.stringify(p);
      rotatePiece(p);
      expect(JSON.stringify(p)).not.toBe(before);
      rotatePiece(p); rotatePiece(p); rotatePiece(p);
      expect(JSON.stringify(p)).toBe(before);
    }
  });
  it("resizing shifts pieces and drops the ones left outside", () => {
    const b = shiftBuild({ pieces: [piece({ x: 0, w: 2 }), piece({ x: 6 })], cliffs: true }, -1, 0, 4, 4);
    expect(b.pieces.map((p) => p.x)).toEqual([-1]);
    expect(b.cliffs).toBe(true);
  });
});

describe("mesh", () => {
  const area = (q: { p: number[] }) => {
    const v = (i: number) => q.p.slice(i * 3, i * 3 + 3);
    const cross = (a: number[], b: number[], c: number[]) => {
      const e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]);
      return Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
    };
    return cross(v(0), v(1), v(2)) + cross(v(2), v(1), v(3));
  };
  const total = (p: MapPiece, face: string) => pieceQuads(p).filter((q) => q.face === face).reduce((s, q) => s + area(q), 0);

  it("covers every face of a block exactly once", () => {
    const p = piece({ w: 3, d: 2, h: 2.5 });
    expect(total(p, "t")).toBeCloseTo(6);
    expect(total(p, "s")).toBeCloseTo(7.5);
    expect(total(p, "e")).toBeCloseTo(5);
    expect(faceSize(p, "s")).toEqual([3, 3]);
  });
  it("covers slopes, stairs and gables whichever way they face", () => {
    for (const dir of [SOUTH, WEST, EAST, NORTH]) {
      const along = dir === SOUTH || dir === NORTH;
      const p = piece({ kind: "slope", w: 2, d: 2, h: 1, dir });
      expect(total(p, "t")).toBeCloseTo(2 * Math.hypot(2, 1));
      expect(total(p, along ? "e" : "s")).toBeGreaterThan(0.99);
      const s = piece({ kind: "stairs", w: 2, d: 2, h: 1, dir });
      expect(total(s, "t")).toBeCloseTo(4);
      const r = piece({ kind: "roof", w: 3, d: 3, h: 1, dir });
      expect(total(r, "t")).toBeCloseTo(2 * 3 * Math.hypot(1.5, 1));
      expect(total(r, along ? "w" : "s")).toBeCloseTo(1.5);
    }
  });
  it("lays paint on one square only and keeps picture coordinates in range", () => {
    const p = piece({ w: 2, h: 2, paint: { "s:1,0": 9 } });
    const painted = pieceQuads(p).filter((q) => q.ref.over === 9);
    expect(painted).toHaveLength(1);
    expect(painted[0].p[1]).toBe(1); // top edge of the bottom row
    for (const kind of ["block", "slope", "stairs", "roof", "column", "fence", "ladder", "prop"] as const) {
      for (const stretch of [false, true]) {
        for (const q of pieceQuads(piece({ kind, w: 3, d: 2, h: 1.5, stretch }))) {
          for (const t of q.t) { expect(t).toBeGreaterThan(-1e-6); expect(t).toBeLessThan(1 + 1e-6); }
          expect(q.p.every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});

describe("picking", () => {
  const T = 48;
  const cam = makeCam(0, 0, 8 * T, 8 * T, 1, 50);
  const at = (x: number, y: number, z: number): Ray => {
    const s = projectToScreen(cam, [x * T, y * T, z * T]);
    return screenRay(cam, s.sx, s.sy, T);
  };
  it("finds the top and the front square of a block", () => {
    const m = map([piece({ x: 2, y: 3, w: 2, d: 2, h: 2 })]);
    const top = pickMap(m, at(3.5, 2, 3.5))!;
    expect([top.piece?.id, top.face, top.u, top.v, top.x, top.y]).toEqual([m.build.pieces[0].id, "t", 1, 0, 3, 3]);
    const front = pickMap(m, at(2.5, 1.5, 5))!;
    expect([front.face, front.u, front.v, front.x, front.y]).toEqual(["s", 0, 1, 2, 4]);
  });
  it("finds flat ground and raised terrain", () => {
    const m = map([]);
    const g = pickMap(m, at(6.5, 0, 6.5))!;
    expect([g.piece, g.x, g.y]).toEqual([undefined, 6, 6]);
    const hills = map([], { heights: Array(64).fill(0).map((_, i) => (i === 4 * 8 + 4 ? 3 : 0)) });
    const top = pickGround(hills, at(4.5, 3, 4.5))!;
    expect([top.x, top.y, top.face]).toEqual([4, 4, "t"]);
    const cliff = pickGround(hills, at(4.5, 1.5, 5))!;
    expect([cliff.x, cliff.y, cliff.face]).toEqual([4, 4, "s"]);
  });
});
