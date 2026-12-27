/* RPGAtlas — src/shared/build-edit.ts
   Editing operations on 3D map pieces, for the Studio's Build tools: dropping
   and stretching a piece, dragging a face, turning, painting a side, saving a
   set for reuse, and reading hills out of a picture.

   Pure data in, pure data out (no DOM, no undo, no Assets): the editor wraps
   these, tests-unit/build-edit.test.ts pins them down.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import {
  DIR4, EAST, NORTH, SOUTH, WEST, buildGridOf, isRampKind, nextPieceId, pieceBox, restingHeight, rotatePiece,
} from "./blocks.js";
import { faceSize, type Face } from "./build-mesh.js";
import type { GameMap, MapBuild, MapPiece } from "./schema";

/** Biggest and tallest a single piece may get, in tiles. */
export const MAX_SIDE = 100, MAX_TALL = 30;
const half = (v: number) => Math.round(v * 2) / 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const copy = (p: MapPiece): MapPiece => JSON.parse(JSON.stringify(p));

export interface Bounds { x: number; y: number; z: number; x2: number; y2: number; z2: number }

/** The box around a set of pieces (x2/y2/z2 are the far edges). */
export function boundsOf(pieces: MapPiece[]): Bounds {
  const r: Bounds = { x: Infinity, y: Infinity, z: Infinity, x2: -Infinity, y2: -Infinity, z2: -Infinity };
  for (const p of pieces) {
    const b = pieceBox(p);
    r.x = Math.min(r.x, b.x); r.y = Math.min(r.y, b.y); r.z = Math.min(r.z, b.z);
    r.x2 = Math.max(r.x2, b.x + b.w); r.y2 = Math.max(r.y2, b.y + b.d); r.z2 = Math.max(r.z2, b.z + b.h);
  }
  return r;
}

/** Copies of `pieces` moved so their north-west bottom corner is at (x, y, z).
 *  Ids are left as they are: `adopt` gives them their final ones. */
export function movedTo(pieces: MapPiece[], x: number, y: number, z: number): MapPiece[] {
  const b = boundsOf(pieces);
  return pieces.map((p) => ({ ...copy(p), x: p.x - b.x + x, y: p.y - b.y + y, z: half(p.z - b.z + z) }));
}

/** Add copies of `pieces` to a map with fresh ids. Several pieces placed
 *  together become one group; groups inside a set stay apart from others. */
export function adopt(build: MapBuild, pieces: MapPiece[], keepGroups = false): MapPiece[] {
  let id = nextPieceId(build);
  let g = nextGroup(build);
  const seen = new Map<number, number>();
  const one = pieces.length > 1 && !keepGroups ? g++ : 0;
  const added = pieces.map((p) => {
    const c = copy(p);
    c.id = id++;
    delete c.locked;
    if (one) c.group = one;
    else if (c.group) {
      if (!seen.has(c.group)) seen.set(c.group, g++);
      c.group = seen.get(c.group);
    }
    return c;
  });
  build.pieces.push(...added);
  return added;
}
export function nextGroup(build: MapBuild): number {
  return build.pieces.reduce((m, p) => Math.max(m, p.group || 0), 0) + 1;
}

/** Everything that selects together with these pieces (their whole groups). */
export function withGroups(build: MapBuild, ids: Iterable<number>): Set<number> {
  const out = new Set(ids);
  const groups = new Set(build.pieces.filter((p) => p.group && out.has(p.id)).map((p) => p.group));
  if (groups.size) for (const p of build.pieces) if (groups.has(p.group)) out.add(p.id);
  return out;
}

// ------------------------------- placing -------------------------------

/** A piece stretched by dragging from one cell to another. Blocks, slopes and
 *  roofs fill the dragged area; fences follow the longer way; the rest move. */
export function stretched(t: MapPiece, ax: number, ay: number, cx: number, cy: number): MapPiece {
  const p = copy(t);
  const x = Math.min(ax, cx), y = Math.min(ay, cy);
  const w = Math.abs(cx - ax) + 1, d = Math.abs(cy - ay) + 1;
  if (p.kind === "fence") {
    if (w === 1 && d === 1) return { ...p, x, y, w: 1, d: 1 };
    const across = w >= d;
    const dir = p.dir ?? SOUTH;
    if (across) return { ...p, x, y: ay, w, d: 1, dir: dir === NORTH ? NORTH : SOUTH };
    return { ...p, x: ax, y, w: 1, d, dir: dir === WEST ? WEST : EAST };
  }
  const area = p.kind === "block" || p.kind === "roof" || isRampKind(p.kind);
  if (!area) return { ...p, x: cx, y: cy };
  // A plain click keeps the template's own size.
  if (w === 1 && d === 1) return { ...p, x, y };
  return { ...p, x, y, w: Math.min(MAX_SIDE, w), d: Math.min(MAX_SIDE, d) };
}

function floorAt(map: GameMap, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 0;
  return restingHeight(map, x, y, 1, 1);
}

/** Turn a ladder, stairs, slope or fence to face the wall next to it, and make
 *  ladders and stairs exactly as tall as the climb. Untouched in the open. */
export function fitToWall(map: GameMap, t: MapPiece): MapPiece {
  const p = copy(t);
  if (p.kind !== "ladder" && !isRampKind(p.kind)) return p;
  const here = floorAt(map, p.x, p.y);
  let best = -1, rise = 0;
  const first = p.dir ?? NORTH;
  for (const dir of [first, NORTH, WEST, EAST, SOUTH]) {
    const [dx, dy] = DIR4[dir];
    const up = floorAt(map, p.x + dx, p.y + dy) - here;
    if (up > 0.5 && (best < 0 || up < rise)) { best = dir; rise = up; }
  }
  if (best < 0) return p;
  if (p.kind === "ladder") return { ...p, dir: best as MapPiece["dir"], z: here, h: rise };
  // Long enough to walk up, with its top edge against the wall.
  const run = Math.max(1, Math.ceil(rise));
  const wide = p.dir === WEST || p.dir === EAST ? p.d : p.w;
  const [dx, dy] = DIR4[best];
  const alongX = dx !== 0;
  return {
    ...p, dir: best as MapPiece["dir"], z: here, h: rise,
    w: alongX ? run : wide, d: alongX ? wide : run,
    x: dx > 0 ? p.x - run + 1 : p.x, y: dy > 0 ? p.y - run + 1 : p.y,
  };
}

/** A roof laid over the walls it was dropped on: the same width and depth, with
 *  its ridge along the longer side (or as the author turned it). Null when the
 *  piece below is not a house: too big, or not a block. */
export function fitRoof(walls: MapPiece, t: MapPiece, turned = false): MapPiece | null {
  const p = copy(t), b = pieceBox(walls);
  if (p.kind !== "roof" || walls.kind !== "block" || b.w > 10 || b.d > 10) return null;
  return { ...p, x: b.x, y: b.y, z: half(b.z + b.h), w: b.w, d: b.d, dir: turned ? p.dir : b.d > b.w ? EAST : SOUTH };
}

// ------------------------------- shaping -------------------------------

export type Grip = Face | "up";

/** Which grips make sense on a piece. */
export function gripsOf(p: MapPiece): Grip[] {
  if (p.kind === "light") return ["up"];
  if (p.kind === "prop") return ["e", "t", "up"];
  if (p.kind === "ladder" || p.kind === "fence") {
    return p.dir === WEST || p.dir === EAST ? ["n", "s", "t", "up"] : ["w", "e", "t", "up"];
  }
  return ["w", "e", "n", "s", "t", "up"];
}

/** `from` with one face pulled `by` tiles outward (or pushed in). The opposite
 *  face stays put; "up" lifts the whole piece instead. */
export function pulled(from: MapPiece, grip: Grip, by: number): MapPiece {
  const p = copy(from);
  if (grip === "up") { p.z = clamp(half(p.z + by), 0, MAX_TALL); return p; }
  if (grip === "t") { p.h = clamp(half(p.h + by), 0.5, MAX_TALL); return p; }
  const n = Math.round(by);
  if (grip === "e") p.w = clamp(p.w + n, 1, MAX_SIDE);
  else if (grip === "s") p.d = clamp(p.d + n, 1, MAX_SIDE);
  else if (grip === "w") { p.w = clamp(p.w + n, 1, MAX_SIDE); p.x = from.x + from.w - p.w; }
  else { p.d = clamp(p.d + n, 1, MAX_SIDE); p.y = from.y + from.d - p.d; }
  // Squares painted on a face keep their place when the west or north end moves.
  if (p.paint && (grip === "w" || grip === "n")) {
    const du = grip === "w" ? p.w - from.w : 0, dv = grip === "n" ? p.d - from.d : 0;
    p.paint = remap(p.paint, (f, u, v) => {
      if (f === "t") return [f, u + du, v + dv];
      if (f === "s" || f === "n") return [f, u + du, v];
      return [f, u + dv, v];
    });
  }
  trimPaint(p);
  return p;
}

function remap(
  paint: Record<string, number>, fn: (f: Face, u: number, v: number) => [Face, number, number],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, id] of Object.entries(paint)) {
    const m = /^([tsnwe]):(-?\d+),(-?\d+)$/.exec(k);
    if (!m) continue;
    const [f, u, v] = fn(m[1] as Face, Number(m[2]), Number(m[3]));
    out[f + ":" + u + "," + v] = id;
  }
  return out;
}

/** Forget squares that are no longer on the piece. */
export function trimPaint(p: MapPiece): void {
  if (!p.paint) return;
  const out: Record<string, number> = {};
  for (const [k, id] of Object.entries(p.paint)) {
    const m = /^([tsnwe]):(\d+),(\d+)$/.exec(k);
    if (!m || !id) continue;
    const [w, h] = faceSize(p, m[1] as Face);
    if (Number(m[2]) < w && Number(m[3]) < h) out[k] = id;
  }
  if (Object.keys(out).length) p.paint = out;
  else delete p.paint;
}

/** Quarter-turn a whole set clockwise (seen from above) about its own box. */
export function turnSet(pieces: MapPiece[]): void {
  if (!pieces.length) return;
  const all = boundsOf(pieces);
  const depth = all.y2 - all.y;
  for (const p of pieces) {
    const b = pieceBox(p);
    const nx = all.x + depth - (b.y - all.y) - b.d, ny = all.y + (b.x - all.x);
    turnPaint(p, b.d);
    rotatePiece(p);
    p.x = nx;
    p.y = ny;
  }
}

/** Carry a piece's side pictures round with it (call before turning). */
function turnPaint(p: MapPiece, d: number): void {
  if (p.kind === "prop" || p.kind === "fence" || p.kind === "ladder") return;
  if (p.side && p.front) { const f = p.front; p.front = p.side; p.side = f; }
  if (!p.paint) return;
  p.paint = remap(p.paint, (f, u, v) => {
    if (f === "t") return ["t", d - 1 - v, u];
    if (f === "s") return ["w", u, v];
    if (f === "w") return ["n", d - 1 - u, v];
    if (f === "n") return ["e", u, v];
    return ["s", d - 1 - u, v];
  });
}

/** Slide pieces, keeping the set on the map and above the ground. */
export function nudge(map: GameMap, pieces: MapPiece[], dx: number, dy: number, dz: number): boolean {
  if (!pieces.length) return false;
  const b = boundsOf(pieces);
  // At least one row or column stays on the map, so nothing can get lost.
  dx = clamp(dx, 1 - b.x2, map.width - 1 - b.x);
  dy = clamp(dy, 1 - b.y2, map.height - 1 - b.y);
  dz = clamp(dz, -b.z, MAX_TALL - b.z);
  if (!dx && !dy && !dz) return false;
  for (const p of pieces) { p.x += dx; p.y += dy; p.z = half(p.z + dz); }
  return true;
}

/** Let pieces down (or up) onto whatever is under them. Groups stay together and
 *  land as one; the rest land one by one, the lowest first, so a stack stays a
 *  stack. Returns whether anything moved. */
export function landed(map: GameMap, pieces: MapPiece[]): boolean {
  const sets = new Map<string, MapPiece[]>();
  for (const p of pieces) {
    const key = p.group ? "g" + p.group : "p" + p.id;
    sets.set(key, [...(sets.get(key) || []), p]);
  }
  const waiting = new Set(pieces.map((p) => p.id));
  let moved = false;
  for (const set of [...sets.values()].sort((a, b) => boundsOf(a).z - boundsOf(b).z)) {
    const rest = { ...map, build: { ...map.build!, pieces: map.build!.pieces.filter((p) => !waiting.has(p.id)) } };
    const b = boundsOf(set), z = restingHeight(rest, b.x, b.y, b.x2 - b.x, b.y2 - b.y);
    if (Math.abs(z - b.z) > 0.01) {
      moved = true;
      for (const p of set) p.z = Math.min(MAX_TALL, half(p.z + z - b.z));
    }
    for (const p of set) waiting.delete(p.id);
  }
  return moved;
}

/** `p` turned into another piece on the same spot. Its place, group, lock, hours
 *  and name-giving choices stay; a wall swapped for a wall keeps its size too. */
export function replaced(p: MapPiece, by: MapPiece): MapPiece {
  const next: MapPiece = { ...copy(by), id: p.id, x: p.x, y: p.y, z: p.z };
  for (const k of ["group", "locked", "when"] as const) delete next[k];
  if (p.group) next.group = p.group;
  if (p.locked) next.locked = true;
  if (p.when) next.when = p.when;
  if (p.kind === by.kind && p.kind !== "prop") Object.assign(next, { w: p.w, d: p.d, h: p.h, dir: p.dir });
  else { // around the same middle, with the same front edge
    const a = pieceBox(p), b = pieceBox(next);
    next.x = Math.round(a.x + (a.w - b.w) / 2);
    next.y = a.y + a.d - b.d;
  }
  if (p.kind === "prop" && by.kind === "prop" && p.billboard) next.billboard = p.billboard;
  return next;
}

/** The same thing somewhere else: kind and pictures match, size may differ. */
export function alike(a: MapPiece, b: MapPiece): boolean {
  return a.kind === b.kind && (["top", "front", "side"] as const).every((k) => (a[k] || 0) === (b[k] || 0)) && !a.light === !b.light;
}

// ------------------------------- painting -------------------------------

export type PaintReach = "square" | "side" | "all";

/** Put a tile picture on a piece: on one square, one side, or everywhere.
 *  Tile 0 on a square takes the square's picture off again. */
export function paintPiece(p: MapPiece, face: Face, u: number, v: number, tile: number, reach: PaintReach): boolean {
  const before = JSON.stringify(p);
  const flat = p.kind === "prop" || p.kind === "fence" || p.kind === "ladder";
  if (reach === "all" || (flat && reach !== "square")) {
    if (tile) {
      p.front = tile;
      if (!flat) { p.top = tile; delete p.side; }
    }
    delete p.paint;
  } else if (reach === "side") {
    if (tile) {
      if (face === "t") {
        // The sides may be borrowing the top's picture: keep theirs as it was.
        if (!p.front && !p.side && p.top) p.front = p.top;
        p.top = tile;
      } else if (face === "s" || face === "n") {
        if (!p.side && p.front) p.side = p.front;
        if (!p.top && p.front) p.top = p.front;
        p.front = tile;
      } else {
        p.side = tile;
      }
    }
    if (p.paint) {
      const same = face === "s" || face === "n" ? "sn" : face === "w" || face === "e" ? "we" : "t";
      for (const k of Object.keys(p.paint)) if (same.includes(k[0])) delete p.paint[k];
      trimPaint(p);
    }
  } else if (tile) {
    p.paint = { ...p.paint, [face + ":" + u + "," + v]: tile };
  } else if (p.paint) {
    delete p.paint[face + ":" + u + "," + v];
    trimPaint(p);
  }
  return JSON.stringify(p) !== before;
}

// ------------------------------- hills from a picture -------------------------------

export interface GrayPicture { width: number; height: number; /** 0 (dark) – 255 (light) per pixel */ data: ArrayLike<number> }
export interface HillOptions {
  /** Height of the lightest parts, in tiles. */
  peak: number;
  /** Size of one step: 0.5 can be walked up, 1 makes cliffs. */
  step?: number;
  /** Dark = high instead. */
  invert?: boolean;
  /** Rounds of smoothing, 0–4. */
  smooth?: number;
}

/** Terrain heights from a black-and-white picture stretched over the map:
 *  the lighter the picture, the higher the ground. */
export function heightsFromPicture(pic: GrayPicture, w: number, h: number, o: HillOptions): number[] {
  let grid = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Average every pixel this tile covers, so thin lines are not missed.
      const x0 = Math.floor((x / w) * pic.width), x1 = Math.max(x0 + 1, Math.floor(((x + 1) / w) * pic.width));
      const y0 = Math.floor((y / h) * pic.height), y1 = Math.max(y0 + 1, Math.floor(((y + 1) / h) * pic.height));
      let sum = 0, n = 0;
      for (let py = y0; py < Math.min(y1, pic.height); py++) {
        for (let px = x0; px < Math.min(x1, pic.width); px++) { sum += pic.data[py * pic.width + px]; n++; }
      }
      const v = n ? sum / n / 255 : 0;
      grid[y * w + x] = o.invert ? 1 - v : v;
    }
  }
  for (let r = 0; r < Math.min(4, o.smooth || 0); r++) {
    const next = new Float64Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            sum += grid[ny * w + nx]; n++;
          }
        }
        next[y * w + x] = sum / n;
      }
    }
    grid = next;
  }
  const step = o.step || 0.5, peak = clamp(o.peak, 0, 9);
  return Array.from(grid, (v) => Math.round((v * peak) / step) * step);
}

/** Is any part of this footprint on the map? */
export function touchesMap(map: GameMap, p: MapPiece): boolean {
  const b = pieceBox(p);
  return b.x + b.w > 0 && b.y + b.d > 0 && b.x < map.width && b.y < map.height;
}

/** Heights of a cell's four corners [NW, NE, SE, SW], for drawing on it. */
export function cellCorners(map: GameMap, x: number, y: number): [number, number, number, number] {
  const i = y * map.width + x;
  const g = buildGridOf(map);
  if (!g) {
    const t = Number(map.heights && map.heights[i]) || 0;
    return [t, t, t, t];
  }
  const s = g.edge[i * 4], w = g.edge[i * 4 + 1], e = g.edge[i * 4 + 2], n = g.edge[i * 4 + 3];
  const mid = (w + e) / 2;
  return [n + w - mid, n + e - mid, s + e - mid, s + w - mid];
}
