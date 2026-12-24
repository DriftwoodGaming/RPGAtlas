/* RPGAtlas — src/shared/blocks.ts
   3D map pieces (Atlas Studio): the data model and the walking rules.

   A map may carry `map.build` — a list of solid pieces (blocks, slopes,
   stairs, roofs, pillars, fences, ladders, upright props and lights) placed in
   tile units on top of the painted ground. This module turns that list into
   one walkable SURFACE per cell and answers "may a walker step from this tile
   to that one?" and "how high is the floor here?".

   Rules, in one place, shared by the game, the multiplayer server and the
   editor so they can never disagree:
   - Every cell has exactly ONE surface. Pieces are stacked bottom-up onto the
     terrain height; a piece resting on the surface raises it to its top. A
     piece floating a whole tile or more above it is walked UNDER, unless it is
     set to "Walk on top".
   - A step between two cells is allowed when the edges they share differ by at
     most half a tile. Slopes and stairs meet that by having sloping edges;
     ladders skip it on the side they lean against.
   - Fences block the edge they stand on, not the whole cell.

   A map WITHOUT `build` returns null from buildGridOf and every caller falls
   straight through to the classic rules — existing games are untouched.

   Pure and headless: no DOM, no Assets (the Beacon server imports this).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import type { GameMap, MapBuild, MapPiece, PieceKind } from "./schema";
import { wrapCoord } from "./tile-behavior-core.js";

export type { MapBuild, MapPiece, PieceKind } from "./schema";

/** Engine direction ids used for piece facing: 0 south, 1 west, 2 east, 3 north. */
export const SOUTH = 0, WEST = 1, EAST = 2, NORTH = 3;
/** Cell offset of each direction, same order as the engine's DIRD 0–3. */
export const DIR4: ReadonlyArray<readonly [number, number]> = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const OPPOSITE = [3, 2, 1, 0];

/** The tallest edge a walker steps up or down without help, in tiles. */
export const STEP_MAX = 0.5;
const EPS = 0.01;
/** Headroom under a floating piece, in tiles: less than this and it rests. */
const HEADROOM = 1;
/** The steepest ramp a walker can climb: tiles of rise per tile walked. */
const CLIMB_MAX = 1;

/** Kinds that fill space (the rest are panels, pictures or lights). */
export function isSolidKind(k: PieceKind): boolean {
  return k === "block" || k === "slope" || k === "stairs" || k === "roof" || k === "column";
}
export function isRampKind(k: PieceKind): boolean { return k === "slope" || k === "stairs"; }

/** The footprint and height a piece really occupies, with nonsense from a
 *  hand-edited file clamped to something safe. */
export function pieceBox(p: MapPiece): { x: number; y: number; z: number; w: number; d: number; h: number } {
  const n = (v: unknown, min: number, dflt: number) => {
    const f = Number(v);
    return Number.isFinite(f) ? Math.max(min, f) : dflt;
  };
  const panel = p.kind === "fence" || p.kind === "ladder";
  const alongY = panel && (p.dir === WEST || p.dir === EAST);
  return {
    x: Math.round(Number(p.x) || 0),
    y: Math.round(Number(p.y) || 0),
    z: n(p.z, 0, 0),
    w: panel && alongY ? 1 : Math.round(n(p.w, 1, 1)),
    d: p.kind === "prop" || (panel && !alongY) ? 1 : Math.round(n(p.d, 1, 1)),
    h: p.kind === "light" ? 0 : n(p.h, 0.5, 1),
  };
}

/** Height of a solid piece's top above its base at (u, v) tiles from its
 *  north-west corner. Flat for blocks; sloped for ramps and gable roofs. */
export function topAt(p: MapPiece, b: { w: number; d: number; h: number }, u: number, v: number): number {
  if (isRampKind(p.kind)) {
    const dir = p.dir ?? NORTH; // the direction you walk to go UP
    const f = dir === NORTH ? 1 - v / b.d : dir === SOUTH ? v / b.d : dir === EAST ? u / b.w : 1 - u / b.w;
    return b.h * Math.min(1, Math.max(0, f));
  }
  if (p.kind === "roof") {
    // Ridge runs west–east by default (slopes face north and south).
    const alongY = p.dir === EAST || p.dir === WEST;
    const f = alongY ? u / b.w : v / b.d;
    return b.h * (1 - Math.abs(2 * Math.min(1, Math.max(0, f)) - 1));
  }
  return b.h;
}

// ------------------------------- the surface -------------------------------

export interface BuildGrid {
  width: number;
  height: number;
  loopH: boolean;
  loopV: boolean;
  /** Surface height at each cell's four edge middles, [S, W, E, N] per cell. */
  edge: Float32Array;
  /** Extra height at the cell centre: the ridge of a roof running through it. */
  bump: Float32Array;
  /** 1 = the ridge runs west–east (height varies with y), 2 = north–south. */
  bumpAxis: Uint8Array;
  /** 0 = the tiles decide, 1 = a piece makes it walkable, 2 = blocked. */
  cover: Uint8Array;
  /** Cells whose step check counts (see MapBuild.steps). */
  stepped: Uint8Array;
  /** Bit d set = the edge in direction d is fenced off. */
  fence: Uint8Array;
  /** Ladder top height per edge, or -1. */
  ladder: Float32Array;
  /** Tallest point of any piece or terrain, in tiles. */
  maxH: number;
}

const cache = new WeakMap<object, { grid: BuildGrid; heights: unknown; w: number; h: number }>();

/** True when this map has 3D pieces (the switch for every rule here). */
export function hasBuild(map: { build?: MapBuild } | null | undefined): boolean {
  return !!(map && map.build && Array.isArray(map.build.pieces));
}

/** Tell the cache a map's pieces, heights or overrides were edited in place. */
export function invalidateBuild(map: { build?: MapBuild } | null | undefined): void {
  if (map && map.build) cache.delete(map.build);
}

/** The baked surface of a map, or null when it has no 3D pieces. */
export function buildGridOf(map: GameMap | null | undefined): BuildGrid | null {
  if (!map || !hasBuild(map)) return null;
  const build = map.build!;
  const hit = cache.get(build);
  if (hit && hit.heights === map.heights && hit.w === map.width && hit.h === map.height) return hit.grid;
  const grid = bakeBuildGrid(map);
  cache.set(build, { grid, heights: map.heights, w: map.width, h: map.height });
  return grid;
}

export function bakeBuildGrid(map: GameMap): BuildGrid {
  const W = map.width, H = map.height, n = W * H;
  const build = map.build!;
  const loop = map.loop || {};
  const g: BuildGrid = {
    width: W, height: H, loopH: !!loop.h, loopV: !!loop.v,
    edge: new Float32Array(n * 4), bump: new Float32Array(n), bumpAxis: new Uint8Array(n),
    cover: new Uint8Array(n), stepped: new Uint8Array(n), fence: new Uint8Array(n),
    ladder: new Float32Array(n * 4).fill(-1), maxH: 0,
  };
  for (let i = 0; i < n; i++) {
    const t = Number(map.heights && map.heights[i]) || 0;
    g.edge.fill(t, i * 4, i * 4 + 4);
    if (t > g.maxH) g.maxH = t;
    if (build.cliffs !== false) g.stepped[i] = 1;
  }
  // Bottom-up, so a crate on a table on a platform stacks in the right order;
  // equal bases keep list order.
  const order = build.pieces
    .map((p, i) => ({ p, i, b: pieceBox(p) }))
    .sort((a, c) => a.b.z - c.b.z || a.i - c.i);
  const panels: typeof order = [];
  for (const o of order) {
    const { p, b } = o;
    if (p.kind === "light") continue;
    g.maxH = Math.max(g.maxH, b.z + b.h);
    if (p.walk === "through") continue;
    if (p.kind === "fence" || p.kind === "ladder") { panels.push(o); continue; }
    for (let y = b.y; y < b.y + b.d; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        // An author's "always walkable" mark opens a doorway through a piece.
        if (map.passOv && map.passOv[i] === 1) continue;
        const e = i * 4;
        const surf = Math.max(g.edge[e], g.edge[e + 1], g.edge[e + 2], g.edge[e + 3]);
        const low = Math.min(g.edge[e], g.edge[e + 1], g.edge[e + 2], g.edge[e + 3]);
        const floating = b.z >= surf - EPS + HEADROOM;
        if (floating && p.walk !== "over") {
          continue; // plenty of headroom: walk underneath
        }
        if (p.kind === "prop") {
          if (p.walk === "over") continue; // a picture has no top to stand on
          if (b.z + b.h > low + EPS) { g.cover[i] = 2; g.stepped[i] = 1; }
          continue;
        }
        if (b.z + b.h < low - EPS) continue; // buried under the surface
        const u = x - b.x, v = y - b.y;
        const eS = b.z + topAt(p, b, u + 0.5, v + 1), eW = b.z + topAt(p, b, u, v + 0.5),
          eE = b.z + topAt(p, b, u + 1, v + 0.5), eN = b.z + topAt(p, b, u + 0.5, v);
        const mid = b.z + topAt(p, b, u + 0.5, v + 0.5);
        g.edge[e] = eS; g.edge[e + 1] = eW; g.edge[e + 2] = eE; g.edge[e + 3] = eN;
        const alongY = p.kind === "roof" && (p.dir === EAST || p.dir === WEST);
        const flat = alongY ? (eW + eE) / 2 : (eS + eN) / 2;
        g.bump[i] = p.kind === "roof" ? mid - flat : 0;
        g.bumpAxis[i] = g.bump[i] > EPS ? (alongY ? 2 : 1) : 0;
        g.stepped[i] = 1;
        const rise = Math.max(Math.abs(eS - eN), Math.abs(eW - eE), g.bump[i] * 2);
        g.cover[i] = p.walk === "block" || rise > CLIMB_MAX + EPS ? 2 : 1;
      }
    }
  }
  // Panels last: they only make sense against the finished surface.
  for (const { p, b } of panels) {
    const dir = p.dir ?? (p.kind === "ladder" ? NORTH : SOUTH);
    for (let y = b.y; y < b.y + b.d; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        if (p.kind === "ladder") {
          g.ladder[i * 4 + dir] = Math.max(g.ladder[i * 4 + dir], b.z + b.h);
          g.stepped[i] = 1;
          continue;
        }
        const floor = g.edge[i * 4 + dir];
        // Only a fence at walking level stops anyone: one on the terrace above
        // is overhead, one below the deck is underfoot.
        if (b.z + b.h <= floor + 0.25 || b.z >= floor + HEADROOM) continue;
        g.fence[i] |= 1 << dir;
      }
    }
  }
  return g;
}

function cellIndex(g: BuildGrid, x: number, y: number): number {
  if (g.loopH) x = wrapCoord(x, g.width);
  if (g.loopV) y = wrapCoord(y, g.height);
  if (x < 0 || y < 0 || x >= g.width || y >= g.height) return -1;
  return y * g.width + x;
}

/** What the pieces say about a cell: 0 nothing, 1 walkable, 2 blocked. */
export function coverAt(g: BuildGrid, x: number, y: number): number {
  const i = cellIndex(g, x, y);
  return i < 0 ? 0 : g.cover[i];
}

function cardinalStep(g: BuildGrid, a: number, b: number, dir: number): boolean {
  const back = OPPOSITE[dir];
  if (g.fence[a] & (1 << dir) || g.fence[b] & (1 << back)) return false;
  if (!g.stepped[a] && !g.stepped[b]) return true;
  const from = g.edge[a * 4 + dir], to = g.edge[b * 4 + back];
  if (Math.abs(from - to) <= STEP_MAX + EPS) return true;
  // A ladder leans on one side of its cell and reaches from the floor to its
  // top; it works going up from that cell and coming back down onto it.
  const up = g.ladder[a * 4 + dir], down = g.ladder[b * 4 + back];
  if (to > from && up >= to - STEP_MAX - EPS) return true;
  if (from > to && down >= from - STEP_MAX - EPS) return true;
  return false;
}

/** May a walker on (x, y) step to the neighbouring cell (nx, ny), as far as
 *  heights, fences and ladders are concerned? (Whether the target is walkable
 *  at all is coverAt's question.) Diagonals must be clear both ways round.
 *  Anything further than one cell — a jump — is always allowed. */
export function stepAllowed(g: BuildGrid, x: number, y: number, nx: number, ny: number): boolean {
  const dx = nx - x, dy = ny - y;
  if ((dx === 0 && dy === 0) || Math.abs(dx) > 1 || Math.abs(dy) > 1) return true;
  const a = cellIndex(g, x, y), b = cellIndex(g, nx, ny);
  if (a < 0 || b < 0) return true; // bounds are the tile rules' business
  const horiz = dx > 0 ? EAST : WEST, vert = dy > 0 ? SOUTH : NORTH;
  if (dy === 0) return cardinalStep(g, a, b, horiz);
  if (dx === 0) return cardinalStep(g, a, b, vert);
  const h1 = cellIndex(g, nx, y), v1 = cellIndex(g, x, ny);
  if (h1 < 0 || v1 < 0) return false;
  return cardinalStep(g, a, h1, horiz) && cardinalStep(g, h1, b, vert) &&
    cardinalStep(g, a, v1, vert) && cardinalStep(g, v1, b, horiz);
}

/** Convenience for callers holding a map: true on maps without 3D pieces. */
export function mapStepAllowed(map: GameMap | null | undefined, x: number, y: number, nx: number, ny: number): boolean {
  const g = buildGridOf(map);
  return !g || stepAllowed(g, x, y, nx, ny);
}

// ------------------------------- heights -------------------------------

function heightIn(g: BuildGrid, i: number, u: number, v: number): number {
  const e = i * 4;
  const s = g.edge[e], w = g.edge[e + 1], ea = g.edge[e + 2], n = g.edge[e + 3];
  // Ramps run along one axis only, so the other axis' edges sit at the middle:
  // adding both runs and removing the shared middle is exact for every shape.
  let h = n + (s - n) * v + (w + (ea - w) * u) - (w + ea) / 2;
  if (g.bumpAxis[i] === 1) h += g.bump[i] * (1 - Math.abs(2 * v - 1));
  else if (g.bumpAxis[i] === 2) h += g.bump[i] * (1 - Math.abs(2 * u - 1));
  return h;
}

/** Floor height (tiles) at an exact map point, e.g. (3.5, 7.9). */
export function surfaceAt(g: BuildGrid, px: number, py: number): number {
  const cx = Math.floor(px), cy = Math.floor(py);
  const i = cellIndex(g, cx, cy);
  return i < 0 ? 0 : heightIn(g, i, px - cx, py - cy);
}

/** Where a sprite's feet are inside its tile (they stand 8px up from the
 *  tile's south edge, like the 2D game draws them). */
export const FEET_U = 0.5, FEET_V = 1 - 8 / 48;

/** Floor height under a walker whose tile position is (rx, ry), whole numbers
 *  at rest and fractions mid-step. A pure function of position, so it needs no
 *  per-character state: up a kerb the rise finishes just before the edge, down
 *  a kerb the drop starts just after it — feet never sink into a block. */
export function walkerHeight(g: BuildGrid, rx: number, ry: number): number {
  const x0 = Math.floor(rx + 1e-6), y0 = Math.floor(ry + 1e-6);
  const fx = Math.max(0, rx - x0), fy = Math.max(0, ry - y0);
  const at = (x: number, y: number, u: number, v: number) => {
    const i = cellIndex(g, x, y);
    return i < 0 ? 0 : heightIn(g, i, u, v);
  };
  if (fx < 1e-4 && fy < 1e-4) return at(x0, y0, FEET_U, FEET_V);
  if (fx >= 1e-4 && fy >= 1e-4) { // diagonal: blend the four cells it crosses
    const a = at(x0, y0, FEET_U, FEET_V) * (1 - fx) + at(x0 + 1, y0, FEET_U, FEET_V) * fx;
    const b = at(x0, y0 + 1, FEET_U, FEET_V) * (1 - fx) + at(x0 + 1, y0 + 1, FEET_U, FEET_V) * fx;
    return a * (1 - fy) + b * fy;
  }
  const horiz = fx >= 1e-4;
  const f = horiz ? fx : fy; // 0 at the first cell, 1 at the second
  const start = horiz ? FEET_U : FEET_V;
  const cross = 1 - start; // the fraction at which the feet cross the edge
  const p = start + f; // feet position measured from the first cell's near edge
  const first = (t: number) => (horiz ? at(x0, y0, t, FEET_V) : at(x0, y0, FEET_U, t));
  const second = (t: number) => (horiz ? at(x0 + 1, y0, t, FEET_V) : at(x0, y0 + 1, FEET_U, t));
  const jump = second(0) - first(1);
  if (p < 1) return first(p) + (jump > 0 ? jump * (f / cross) : 0);
  return second(p - 1) + (jump < 0 ? -jump * Math.max(0, 1 - (f - cross) / (1 - cross)) : 0);
}

/** Tallest thing on the map in tiles (terrain when there are no pieces). */
export function mapMaxHeight(map: GameMap): number {
  const g = buildGridOf(map);
  if (g) return g.maxH;
  let m = 0;
  for (const h of map.heights || []) if (Number(h) > m) m = Number(h);
  return m;
}

// ------------------------------- day & night -------------------------------

/** Night, for "only at night" pieces: when lamps make sense to switch on. */
export function isNightHour(hour: number | null | undefined): boolean {
  const h = (((Number(hour ?? 12) || 0) % 24) + 24) % 24;
  return h >= 18 || h < 6;
}
export function pieceShownAt(p: MapPiece, hour: number | null | undefined): boolean {
  if (p.when === "night") return isNightHour(hour);
  if (p.when === "day") return !isNightHour(hour);
  return true;
}

/** Light sources carried by pieces, in the renderer's light shape. `h` is the
 *  light's absolute height in tiles. */
export function buildLights(
  map: GameMap, hour: number | null | undefined,
): Array<{ rx: number; ry: number; h: number; color: string; radius: number }> {
  const out: Array<{ rx: number; ry: number; h: number; color: string; radius: number }> = [];
  if (!hasBuild(map)) return out;
  for (const p of map.build!.pieces) {
    if (!p.light || !pieceShownAt(p, hour)) continue;
    const b = pieceBox(p);
    out.push({
      rx: b.x + (b.w - 1) / 2,
      ry: b.y + (b.d - 1) / 2 + (p.kind === "prop" ? 0.45 : 0),
      h: b.z + (p.kind === "light" ? 0.75 : Math.max(0.5, b.h * 0.7)),
      color: p.light.color || "#ffcc88",
      radius: Number(p.light.radius) || 180,
    });
  }
  return out;
}

// ------------------------------- editing -------------------------------

/** The next free piece id on a map. */
export function nextPieceId(build: MapBuild): number {
  let m = 0;
  for (const p of build.pieces) if (p.id > m) m = p.id;
  return m + 1;
}

/** Give a map its (empty) piece list. Terrain cliffs start blocking only when
 *  the author has not already painted heights that people walk across. */
export function ensureBuild(map: GameMap): MapBuild {
  if (!hasBuild(map)) {
    const painted = Array.isArray(map.heights) && map.heights.some((h) => Number(h) > 0);
    map.build = { pieces: [], cliffs: !painted };
  }
  return map.build!;
}

/** Highest surface under a footprint: where a dropped piece comes to rest. */
export function restingHeight(map: GameMap, x: number, y: number, w: number, d: number): number {
  const g = buildGridOf(map);
  let top = 0;
  for (let cy = y; cy < y + d; cy++) {
    for (let cx = x; cx < x + w; cx++) {
      if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) continue;
      const i = cy * map.width + cx;
      if (g) {
        for (let k = 0; k < 4; k++) top = Math.max(top, g.edge[i * 4 + k]);
        top = Math.max(top, heightIn(g, i, 0.5, 0.5));
      } else top = Math.max(top, Number(map.heights && map.heights[i]) || 0);
    }
  }
  return Math.max(0, Math.ceil(top * 2 - EPS)) / 2;
}

/** Move every piece with a resized map; pieces left fully outside are dropped. */
export function shiftBuild(build: MapBuild, dx: number, dy: number, width: number, height: number): MapBuild {
  return {
    ...build,
    pieces: build.pieces
      .map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))
      .filter((p) => {
        const b = pieceBox(p);
        return b.x + b.w > 0 && b.y + b.d > 0 && b.x < width && b.y < height;
      }),
  };
}

/** Quarter-turn a piece in place (clockwise seen from above). */
export function rotatePiece(p: MapPiece): void {
  const turn = [WEST, NORTH, SOUTH, EAST]; // S→W, W→N, E→S, N→E
  if (p.kind !== "prop" && p.kind !== "light") {
    const w = p.w;
    p.w = p.d || 1;
    p.d = w || 1;
  }
  const dflt = p.kind === "fence" || p.kind === "roof" ? SOUTH : NORTH;
  if (p.kind !== "block" && p.kind !== "column" && p.kind !== "prop" && p.kind !== "light") {
    p.dir = turn[p.dir ?? dflt] as MapPiece["dir"];
  }
}
