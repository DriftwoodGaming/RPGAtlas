/* RPGAtlas — src/shared/build-mesh.ts
   Turns 3D map pieces (blocks.ts) into textured quads.

   Everything that needs the SHAPE of a piece reads this one list: the HD-2D
   renderer uploads it, the editor picks against it and outlines it. A quad
   names the tile picture it shows instead of holding texture coordinates into
   some atlas, so this stays pure (no canvas, no Assets) and unit-testable.

   World axes, in tiles: X east, Y UP, Z south.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { EAST, NORTH, SOUTH, WEST, isRampKind, isSolidKind, pieceBox, topAt } from "./blocks.js";
import type { MapPiece } from "./schema";

export type Face = "t" | "s" | "n" | "w" | "e";

/** The picture on a quad: a tile, the tiles around it on the same face (so
 *  walls and roofs join up), and an optional picture laid over it. */
export interface TileRef {
  id: number;
  over: number;
  /** Neighbour ids N, NE, E, SE, S, SW, W, NW; -1 = past the edge of the face. */
  nb: number[];
  /** Place in the four-tile pattern ground pictures are painted with, so a
   *  wide lawn on a block does not repeat one tile. */
  px: number;
  py: number;
  /** Skin of a solid: must cover its square, whatever holes the picture has. */
  solid: boolean;
  /** A picture standing on the ground (props, fences): the empty rows under
   *  what is drawn are left out, see sinkRows(). */
  stands: boolean;
}
export function tileRefKey(r: TileRef): string {
  return r.id + "/" + r.over + "/" + r.nb.join(",") + "/" + r.px + r.py + (r.solid ? "s" : "") + (r.stands ? "g" : "");
}

/** Tile art keeps a few empty rows under its feet. Stood up in 3D those rows
 *  would lift the thing off the ground and away from its shadow, so this many
 *  rows are taken away from below. `alpha(x, y)` is 0-255, y down. A picture
 *  drawn high up in its square hangs or hovers on purpose (icicles, bunting, a
 *  wisp) and stays where it is. */
export function sinkRows(alpha: (x: number, y: number) => number, size: number): number {
  const drawn = (y: number) => {
    for (let x = 0; x < size; x++) if (alpha(x, y) >= 128) return true;
    return false;
  };
  let below = 0, above = 0;
  while (below < size && !drawn(size - 1 - below)) below++;
  if (!below || below === size) return 0;
  while (!drawn(above)) above++;
  return below > size * 0.2 && above * 2 <= below ? 0 : below;
}

export interface MeshQuad {
  /** The piece this belongs to. */
  piece: MapPiece;
  face: Face;
  /** Square on the face (matches MapPiece.paint keys). */
  u: number;
  v: number;
  /** Corners A top-left, B top-right, C bottom-left, D bottom-right: X, Y, Z. */
  p: number[];
  /** Picture coordinates of the same corners, 0–1, v down. */
  t: number[];
  ref: TileRef;
  tint: number;
  /** Set when `p` is where the picture is seen instead of where it stands
   *  (billboard.ts, seenQuads): the corners it really has, and how much each was
   *  moved along the line of sight. */
  home?: number[];
  pull?: number[];
}

/** Face brightness, matching the renderer's terrain walls. */
const TINT: Record<Face, number> = { t: 1, s: 0.8, n: 0.7, w: 0.65, e: 0.65 };
/** How far panels stand off the edge they belong to, in tiles. */
const OFF = 1.5 / 48;
/** Where an upright picture stands in its tile: just in front of a character
 *  in the same tile (their feet are 8px up from the south edge). */
const PROP_V = 1 - 6 / 48;

export function faceTile(p: MapPiece, face: Face): number {
  const top = Number(p.top) || 0, front = Number(p.front) || 0, side = Number(p.side) || 0;
  if (p.kind === "prop" || p.kind === "fence" || p.kind === "ladder") return front || top || side;
  if (face === "t") return top || front || side;
  if (face === "s" || face === "n") return front || side || top;
  return side || front || top;
}

/** Size of a face in squares: [across, along], counting a part row as one. */
export function faceSize(p: MapPiece, face: Face): [number, number] {
  const b = pieceBox(p);
  if (face === "t") return [b.w, b.d];
  return [face === "s" || face === "n" ? b.w : b.d, Math.ceil(b.h)];
}

type Vec = [number, number, number];

/** Quads of one piece. */
export function pieceQuads(p: MapPiece): MeshQuad[] {
  const out: MeshQuad[] = [];
  const b = pieceBox(p);
  if (p.kind === "light") return out;

  const refAt = (face: Face, u: number, v: number, cols: number, rows: number): TileRef => {
    const id = faceTile(p, face);
    const over = (p.paint && Number(p.paint[face + ":" + u + "," + v])) || 0;
    const solid = isSolidKind(p.kind), stands = p.kind === "prop" || p.kind === "fence";
    if (p.stretch) return { id, over, nb: [], px: 0, py: 0, solid, stands };
    const at = (face === "w" || face === "e" ? b.y : b.x) + u;
    const px = at & 3, py = (face === "t" ? b.y + v : -Math.floor(b.z + v) - 1) & 3;
    // Vertical faces count rows upward, the top face counts them southward.
    const up = face === "t" ? -1 : 1;
    const nb = AROUND.map(([du, dn]) => {
      const x = u + du, y = v + dn * up;
      return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : id;
    });
    return { id, over, nb, px, py, solid, stands };
  };
  const add = (
    face: Face, u: number, v: number, cols: number, rows: number,
    pts: Vec[], uv: Array<[number, number]>, tint = TINT[face],
  ) => {
    const ref = refAt(face, u, v, cols, rows);
    if (!ref.id && !ref.over) return;
    out.push({ piece: p, face, u, v, p: pts.flat(), t: uv.flat(), ref, tint });
  };

  /** A convex polygon on a vertical face, given in (across, up) tiles from the
   *  face's bottom-left, cut into squares. `at` places a face point in 3D. */
  const wallPoly = (
    face: Face, poly: Array<[number, number]>, cols: number, height: number,
    at: (a: number, up: number) => Vec, tint?: number,
  ) => {
    const rows = Math.max(1, Math.ceil(height - 1e-6));
    const maxA = Math.max(...poly.map((q) => q[0])), minA = Math.min(...poly.map((q) => q[0]));
    const maxY = Math.max(...poly.map((q) => q[1])), minY = Math.min(...poly.map((q) => q[1]));
    for (let u = Math.floor(minA + 1e-6); u < maxA - 1e-6; u++) {
      for (let v = Math.floor(minY + 1e-6); v < maxY - 1e-6; v++) {
        let c = clip(poly, 0, u, 1);
        c = clip(c, 0, u + 1, -1);
        c = clip(c, 1, v, 1);
        c = clip(c, 1, v + 1, -1);
        if (c.length < 3) continue;
        const uvOf = ([a, y]: [number, number]): [number, number] =>
          p.stretch ? [a / cols, 1 - y / height] : [a - u, 1 - (y - v)];
        const paintU = Math.min(cols - 1, u), paintV = Math.min(rows - 1, v);
        const emit = (A: [number, number], B: [number, number], C: [number, number], D: [number, number]) =>
          add(face, paintU, paintV, cols, rows, [A, B, C, D].map((q) => at(q[0], q[1])),
            [A, B, C, D].map(uvOf), tint);
        if (c.length === 4 && isRect(c)) {
          const [a0, a1] = [Math.min(...c.map((q) => q[0])), Math.max(...c.map((q) => q[0]))];
          const [y0, y1] = [Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[1]))];
          emit([a0, y1], [a1, y1], [a0, y0], [a1, y0]);
        } else {
          for (let k = 1; k + 1 < c.length; k++) emit(c[0], c[k], c[k + 1], c[k + 1]);
        }
      }
    }
  };
  const rect = (cols: number, h: number, base = 0): Array<[number, number]> =>
    [[0, base], [cols, base], [cols, h], [0, h]];

  const x0 = b.x, x1 = b.x + b.w, z0 = b.y, z1 = b.y + b.d, y0 = b.z, y1 = b.z + b.h;
  const south = (z: number) => (a: number, up: number): Vec => [x0 + a, y0 + up, z];
  const east = (x: number) => (a: number, up: number): Vec => [x, y0 + up, z0 + a];

  /** A patch of the top face between depths/widths, `hA`/`hB` = its height at
   *  the north/south (or west/east) end. */
  const topPatch = (u0: number, v0: number, u1: number, v1: number, h: (u: number, v: number) => number) => {
    const u = Math.floor(u0 + 1e-6), v = Math.floor(v0 + 1e-6);
    const pt = (a: number, c: number): Vec => [x0 + a, y0 + h(a, c), z0 + c];
    const uv = (a: number, c: number): [number, number] =>
      p.stretch ? [a / b.w, c / b.d] : [a - u, c - v];
    add("t", u, v, b.w, b.d,
      [pt(u0, v0), pt(u1, v0), pt(u0, v1), pt(u1, v1)], [uv(u0, v0), uv(u1, v0), uv(u0, v1), uv(u1, v1)]);
  };

  if (p.kind === "block") {
    for (let v = 0; v < b.d; v++) for (let u = 0; u < b.w; u++) topPatch(u, v, u + 1, v + 1, () => b.h);
    wallPoly("n", rect(b.w, b.h), b.w, b.h, south(z0));
    wallPoly("w", rect(b.d, b.h), b.d, b.h, east(x0));
    wallPoly("e", rect(b.d, b.h), b.d, b.h, east(x1));
    wallPoly("s", rect(b.w, b.h), b.w, b.h, south(z1));
    return out;
  }

  if (isRampKind(p.kind)) {
    const dir = p.dir ?? NORTH;
    const alongZ = dir === NORTH || dir === SOUTH;
    const run = alongZ ? b.d : b.w, across = alongZ ? b.w : b.d;
    const rising = dir === SOUTH || dir === EAST; // height grows with the coordinate
    const steps = p.kind === "stairs" ? Math.max(3, Math.round(b.h * 6)) : 0;
    const smooth = (s: number) => b.h * (rising ? s / run : 1 - s / run);
    // Tread boundaries along the run, and the height of each tread.
    const cuts: Array<[number, number, number, number]> = []; // s0, s1, h at s0, h at s1
    if (steps) {
      for (let k = 0; k < steps; k++) {
        // Treads sit close to the smooth ramp a walker's feet follow, so shoes
        // neither sink into the stone nor hover over it.
        const h = b.h * (((rising ? k : steps - 1 - k) + 0.4) / steps);
        cuts.push([(run * k) / steps, (run * (k + 1)) / steps, h, h]);
      }
    } else cuts.push([0, run, smooth(0), smooth(run)]);
    for (const [s0, s1, h0, h1] of cuts) {
      for (let s = s0; s < s1 - 1e-6;) {
        const e = Math.min(s1, Math.floor(s + 1e-6) + 1);
        const hAt = (q: number) => h0 + ((h1 - h0) * (q - s0)) / (s1 - s0);
        for (let a = 0; a < across; a++) {
          if (alongZ) topPatch(a, s, a + 1, e, (_u, v) => hAt(v));
          else topPatch(s, a, e, a + 1, (u) => hAt(u));
        }
        s = e;
      }
      // Riser on the low side of each tread; the full back wall on the high end.
      if (steps) {
        const low = Math.max(0, Math.min(h0, h1) - b.h / steps);
        const at = rising ? s0 : s1;
        const f: Face = alongZ ? (rising ? "n" : "s") : rising ? "w" : "e";
        wallPoly(f, rect(across, h0, low), across, b.h, alongZ ? south(z0 + at) : east(x0 + at));
      }
      // Side walls under this stretch.
      const poly: Array<[number, number]> = [[s0, 0], [s1, 0], [s1, h1], [s0, h0]];
      if (alongZ) {
        wallPoly("w", poly, run, b.h, east(x0));
        wallPoly("e", poly, run, b.h, east(x1));
      } else {
        wallPoly("n", poly, run, b.h, south(z0));
        wallPoly("s", poly, run, b.h, south(z1));
      }
    }
    if (alongZ) wallPoly(rising ? "s" : "n", rect(across, b.h), across, b.h, south(rising ? z1 : z0));
    else wallPoly(rising ? "e" : "w", rect(across, b.h), across, b.h, east(rising ? x1 : x0));
    return out;
  }

  if (p.kind === "roof") {
    const alongY = p.dir === EAST || p.dir === WEST;
    const span = alongY ? b.w : b.d, len = alongY ? b.d : b.w;
    const h = (u: number, v: number) => topAt(p, b, u, v);
    const marks = [...new Set([...Array(span + 1).keys(), span / 2])].sort((a, c) => a - c);
    for (let k = 0; k + 1 < marks.length; k++) {
      for (let a = 0; a < len; a++) {
        if (alongY) topPatch(marks[k], a, marks[k + 1], a + 1, h);
        else topPatch(a, marks[k], a + 1, marks[k + 1], h);
      }
    }
    const gable: Array<[number, number]> = [[0, 0], [span, 0], [span / 2, b.h]];
    if (alongY) {
      wallPoly("n", gable, span, b.h, south(z0));
      wallPoly("s", gable, span, b.h, south(z1));
    } else {
      wallPoly("w", gable, span, b.h, east(x0));
      wallPoly("e", gable, span, b.h, east(x1));
    }
    return out;
  }

  if (p.kind === "column") {
    // An eight-sided pillar filling its footprint.
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = b.w / 2, rz = b.d / 2;
    const k = Math.tan(Math.PI / 8);
    const ring: Array<[number, number]> = [
      [-k, 1], [k, 1], [1, k], [1, -k], [k, -1], [-k, -1], [-1, -k], [-1, k],
    ];
    const pt = (i: number, y: number): Vec => [cx + ring[i][0] * rx, y, cz + ring[i][1] * rz];
    const faces: Array<[Face, number]> = [
      ["s", 0.82], ["s", 0.76], ["e", 0.65], ["e", 0.62], ["n", 0.62], ["w", 0.62], ["w", 0.65], ["s", 0.76],
    ];
    for (let i = 0; i < 8; i++) {
      const [f, tint] = faces[i];
      const A = pt(i, 0), B = pt((i + 1) % 8, 0);
      wallPoly(f, rect(1, b.h), 1, b.h, (a, up) => [A[0] + (B[0] - A[0]) * a, y0 + up, A[2] + (B[2] - A[2]) * a], tint);
    }
    const uv = (q: Vec): [number, number] => [(q[0] - x0) / b.w, (q[2] - z0) / b.d];
    // The cap: two end trapezoids and the middle band.
    for (const [a, c, d, e] of [[5, 4, 6, 3], [6, 3, 7, 2], [7, 2, 0, 1]]) {
      const q = [pt(a, y1), pt(c, y1), pt(d, y1), pt(e, y1)];
      add("t", 0, 0, 1, 1, q, q.map(uv));
    }
    return out;
  }

  if (p.kind === "fence" || p.kind === "ladder") {
    const dir = p.dir ?? (p.kind === "ladder" ? NORTH : SOUTH);
    const sideways = dir === WEST || dir === EAST;
    const f: Face = "s";
    if (!sideways) {
      wallPoly(f, rect(b.w, b.h), b.w, b.h, south(dir === SOUTH ? z1 - OFF : z0 + OFF), 0.95);
      return out;
    }
    const x = dir === EAST ? x1 - OFF : x0 + OFF;
    wallPoly(f, rect(b.d, b.h), b.d, b.h, east(x), 0.8);
    if (p.kind === "fence") {
      // Seen end-on a panel is a hairline, so posts facing the camera mark it.
      for (let v = 0; v < b.d * 2; v++) {
        const z = z0 + 0.25 + v * 0.5;
        const half = 0.11;
        for (let r = 0; r < Math.ceil(b.h); r++) {
          const top = Math.min(b.h, r + 1), t0 = 1 - (top - r);
          add(f, Math.floor(v / 2), r, b.d, Math.ceil(b.h),
            [[x - half, y0 + top, z], [x + half, y0 + top, z], [x - half, y0 + r, z], [x + half, y0 + r, z]],
            [[0.5 - half, t0], [0.5 + half, t0], [0.5 - half, 1], [0.5 + half, 1]], 0.95);
        }
      }
    }
    return out;
  }

  // prop: an upright picture facing the camera
  wallPoly("s", rect(b.w, b.h), b.w, b.h, south(b.y + PROP_V), 1);
  return out;
}

const AROUND = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;

/** Quads of a whole set of pieces. Blocks standing flush side by side join up:
 *  their lawns and walls run on across the gap instead of each ending in its
 *  own border. */
export function buildQuads(pieces: MapPiece[]): MeshQuad[] {
  const quads = pieces.flatMap(pieceQuads);
  if (pieces.length < 2) return quads;
  const place = (q: MeshQuad): [string, number, number] | null => {
    const p = q.piece;
    if (p.kind !== "block" || p.stretch) return null;
    const b = pieceBox(p);
    if (q.face === "t") return ["t" + (b.z + b.h), b.x + q.u, b.y + q.v];
    if (q.face === "s" || q.face === "n") return [q.face + (q.face === "s" ? b.y + b.d : b.y), b.x + q.u, b.z + q.v];
    return [q.face + (q.face === "e" ? b.x + b.w : b.x), b.y + q.u, b.z + q.v];
  };
  const at = new Map<string, number>();
  for (const q of quads) {
    const k = place(q);
    if (k) at.set(k.join("|"), q.ref.id);
  }
  for (const q of quads) {
    if (!q.ref.nb.includes(-1)) continue;
    const k = place(q);
    if (!k) continue;
    const up = q.face === "t" ? -1 : 1;
    AROUND.forEach(([dx, dn], i) => {
      if (q.ref.nb[i] !== -1) return;
      const id = at.get([k[0], k[1] + dx, k[2] + dn * up].join("|"));
      if (id !== undefined) q.ref.nb[i] = id;
    });
  }
  return quads;
}

function isRect(c: Array<[number, number]>): boolean {
  const xs = new Set(c.map((q) => q[0].toFixed(5))), ys = new Set(c.map((q) => q[1].toFixed(5)));
  return xs.size === 2 && ys.size === 2;
}

/** Keep the part of a convex polygon where sign·(coord − at) ≥ 0. */
function clip(poly: Array<[number, number]>, axis: 0 | 1, at: number, sign: 1 | -1): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = sign * (a[axis] - at), db = sign * (b[axis] - at);
    if (da >= -1e-9) out.push(a);
    if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  // Clipping exactly through a corner repeats it.
  return out.filter((q, i) => {
    const r = out[(i + 1) % out.length];
    return out.length < 2 || Math.abs(q[0] - r[0]) > 1e-7 || Math.abs(q[1] - r[1]) > 1e-7;
  });
}
