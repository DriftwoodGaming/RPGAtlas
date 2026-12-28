/* RPGAtlas — src/shared/build-pick.ts
   What is under the mouse? Ray picking against a map's terrain and 3D pieces.

   Used by the Studio's 3D view (which piece, which face, which square) and by
   tap-to-move in the game. Works on the same quads the renderer draws, so what
   you click is always what you see. Pure; everything is in tile units with
   X east, Y up, Z south.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import type { ViewCam } from "./hd-camera";
import type { GameMap, MapPiece } from "./schema";
import { buildQuads, type Face, type MeshQuad } from "./build-mesh.js";

export interface Ray { o: [number, number, number]; d: [number, number, number] }

export interface PickHit {
  /** Distance along the ray (for choosing the nearest of several hits). */
  t: number;
  /** The map cell whose surface was hit. */
  x: number;
  y: number;
  /** Exact world point, in tiles. */
  point: [number, number, number];
  /** Set when a piece was hit rather than the ground. */
  piece?: MapPiece;
  face: Face;
  u: number;
  v: number;
}

/** The ray through a viewport pixel, in tile units. */
export function screenRay(cam: ViewCam, sx: number, sy: number, tile: number): Ray {
  const vx = ((sx / cam.w) * 2 - 1) * cam.tanHalf * cam.aspect;
  const vy = (1 - (sy / cam.h) * 2) * cam.tanHalf;
  const d = [0, 1, 2].map((i) => cam.fwd[i] + cam.right[i] * vx + cam.up[i] * vy);
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return {
    o: [cam.eye[0] / tile, cam.eye[1] / tile, cam.eye[2] / tile],
    d: [d[0] / l, d[1] / l, d[2] / l],
  };
}

function hitTriangle(r: Ray, p: number[], a: number, b: number, c: number): number {
  // Möller–Trumbore, both sides.
  const ax = p[a], ay = p[a + 1], az = p[a + 2];
  const e1x = p[b] - ax, e1y = p[b + 1] - ay, e1z = p[b + 2] - az;
  const e2x = p[c] - ax, e2y = p[c + 1] - ay, e2z = p[c + 2] - az;
  const [dx, dy, dz] = r.d;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-10) return -1;
  const tx = r.o[0] - ax, ty = r.o[1] - ay, tz = r.o[2] - az;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < -1e-6 || u > 1 + 1e-6) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < -1e-6 || u + v > 1 + 1e-6) return -1;
  return (e2x * qx + e2y * qy + e2z * qz) / det;
}

/** Nearest quad under the ray. `opaque` can reject a hit on a see-through
 *  pixel of the picture (0–1 picture coordinates). */
export function pickQuads(
  quads: Iterable<MeshQuad>, r: Ray, opaque?: (q: MeshQuad, tu: number, tv: number) => boolean,
): PickHit | null {
  let best: PickHit | null = null;
  for (const q of quads) {
    let t = hitTriangle(r, q.p, 0, 3, 6);
    let tri = 0;
    if (t < 0) { t = hitTriangle(r, q.p, 6, 3, 9); tri = 1; }
    if (t < 0 || (best && t >= best.t)) continue;
    let pt: [number, number, number] = [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t, r.o[2] + r.d[2] * t];
    // A picture turned to the camera belongs to the place where it stands.
    if (q.home) pt = pointAt(q.p, q.home, 3, pt, tri, q.pull) as [number, number, number];
    if (opaque) {
      const [tu, tv] = pictureAt(q, pt, tri);
      if (!opaque(q, tu, tv)) continue;
    }
    // The cell a face belongs to is the one just inside it.
    const inX = q.face === "e" ? -1e-3 : q.face === "w" ? 1e-3 : 0;
    const inZ = q.face === "s" ? -1e-3 : q.face === "n" ? 1e-3 : 0;
    best = {
      t, point: pt, piece: q.piece, face: q.face, u: q.u, v: q.v,
      x: Math.floor(pt[0] + inX), y: Math.floor(pt[2] + inZ),
    };
  }
  return best;
}

function pictureAt(q: MeshQuad, pt: number[], tri: number): [number, number] {
  return pointAt(q.home || q.p, q.t, 2, pt, tri) as [number, number];
}
/** What `values` (`n` numbers per corner) come to at a point on a shape. `pull`:
 *  how strongly each corner counts, for a shape seen at a slant. */
function pointAt(p: number[], values: number[], n: number, pt: number[], tri: number, pull?: number[]): number[] {
  const [a, b, c] = tri === 0 ? [0, 1, 2] : [2, 1, 3];
  const P = (i: number) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  const A = P(a), B = P(b), C = P(c);
  const sub = (m: number[], n: number[]) => [m[0] - n[0], m[1] - n[1], m[2] - n[2]];
  const dot = (m: number[], n: number[]) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
  const v0 = sub(B, A), v1 = sub(C, A), v2 = sub(pt, A);
  const d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1), d20 = dot(v2, v0), d21 = dot(v2, v1);
  const den = d00 * d11 - d01 * d01 || 1;
  let s = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den;
  if (pull) {
    const all = (1 - s - w) * pull[a] + s * pull[b] + w * pull[c];
    s = (s * pull[b]) / all;
    w = (w * pull[c]) / all;
  }
  const T = (i: number, k: number) => values[i * n + k];
  return Array.from({ length: n }, (_, k) => T(a, k) + s * (T(b, k) - T(a, k)) + w * (T(c, k) - T(a, k)));
}

/** Where the ray meets the painted ground (terrain heights included). */
export function pickGround(map: GameMap, r: Ray): PickHit | null {
  const hs = map.heights;
  const H = (x: number, y: number) =>
    x < 0 || y < 0 || x >= map.width || y >= map.height ? 0 : Number(hs && hs[y * map.width + x]) || 0;
  if (r.d[1] > -1e-6) return null; // looking level or up: never lands
  let maxH = 0;
  if (hs) for (const h of hs) if (Number(h) > maxH) maxH = Number(h);
  // March cell by cell from where the ray drops below the highest peak.
  let t = Math.max(0, (maxH - r.o[1]) / r.d[1]);
  const tEnd = -r.o[1] / r.d[1];
  let x = Math.floor(r.o[0] + r.d[0] * t), y = Math.floor(r.o[2] + r.d[2] * t);
  const sx = r.d[0] > 0 ? 1 : -1, sz = r.d[2] > 0 ? 1 : -1;
  const make = (at: number, face: Face): PickHit => ({
    t: at, x, y, face, u: 0, v: 0,
    point: [r.o[0] + r.d[0] * at, r.o[1] + r.d[1] * at, r.o[2] + r.d[2] * at],
  });
  let entered: Face = "t";
  for (let guard = 0; guard < 4096; guard++) {
    const h = H(x, y);
    const yIn = r.o[1] + r.d[1] * t;
    if (yIn < h - 1e-6) return make(t, entered); // came in through a cliff face
    const tx = Math.abs(r.d[0]) < 1e-9 ? Infinity : (x + (sx > 0 ? 1 : 0) - r.o[0]) / r.d[0];
    const tz = Math.abs(r.d[2]) < 1e-9 ? Infinity : (y + (sz > 0 ? 1 : 0) - r.o[2]) / r.d[2];
    const out = Math.min(tx, tz);
    const tTop = (h - r.o[1]) / r.d[1];
    if (tTop <= out + 1e-9 || t >= tEnd) return make(Math.min(tTop, tEnd), "t");
    if (tx < tz) { x += sx; entered = sx > 0 ? "w" : "e"; } else { y += sz; entered = sz > 0 ? "n" : "s"; }
    t = out;
  }
  return null;
}

/** The nearest solid thing — piece or ground — under the ray. */
export function pickMap(map: GameMap, r: Ray, quads?: Iterable<MeshQuad>): PickHit | null {
  const ground = pickGround(map, r);
  const pieces = quads || (map.build ? buildQuads(map.build.pieces) : []);
  const hit = pickQuads(pieces, r);
  if (hit && (!ground || hit.t < ground.t)) return hit;
  return ground;
}
