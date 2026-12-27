/* RPGAtlas — src/shared/billboard.ts
   The ways a flat picture (a character, a tree) can be shown in the 3D view.

   The camera looks down on the map, and more steeply on what is near the front
   of the screen. A picture that simply stands there is therefore seen from
   above: at the front it looks squashed and wide, at the sides it leans over.
     stand   stands in the world, facing south (how it always was);
     turn    the same, but turned about its upright axis to face the camera;
     screen  faces the screen squarely, so its shape never changes; what is
             nearer to the camera still looks bigger;
     same    that, and always the same size: the camera's place does not matter.
   For the last two only the way the picture is SEEN changes. It keeps its feet
   on the spot, casts its shadow as if it stood there, and hides and is hidden
   as an upright picture would be (`slide` below).

   Everything that must agree on where a picture is — the renderer, the mouse in
   the editor, tap-to-move, hit numbers and balloons — goes by seenPoint. The
   renderer does the same sums in its shaders (FACING in three-renderer.ts):
   change both together. World axes X east, Y UP, Z south, in any one unit.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { pieceBox } from "./blocks.js";
import type { Vec3, ViewCam } from "./hd-camera";
import type { MeshQuad } from "./build-mesh";
import type { Billboard, MapPiece } from "./schema";

export const BILLBOARDS: Billboard[] = ["stand", "turn", "screen", "same"];
/** The number the shaders know a way by; 0 = stand, the plain old path. */
export function billboardMode(b: unknown): number {
  return Math.max(0, BILLBOARDS.indexOf(b as Billboard));
}

/** The game's own choices (system.billboard). Absent anywhere = stand. */
type Choices = { billboard?: { props?: Billboard; characters?: Billboard; player?: Billboard } } | null | undefined;
const known = (b: unknown): Billboard | undefined => (BILLBOARDS.includes(b as Billboard) ? (b as Billboard) : undefined);
export function propBillboard(system: Choices, p?: { billboard?: Billboard } | null): Billboard {
  return known(p && p.billboard) || known(system && system.billboard && system.billboard.props) || "stand";
}
export function characterBillboard(system: Choices, page?: { billboard?: Billboard } | null): Billboard {
  return known(page && page.billboard) || known(system && system.billboard && system.billboard.characters) || "stand";
}
/** The player, the friends walking behind them and other players online. */
export function playerBillboard(system: Choices): Billboard {
  return known(system && system.billboard && system.billboard.player) || characterBillboard(system);
}

/** What seenPoint needs to know about the camera. */
export interface SeenFrom {
  eye: Vec3;
  up: Vec3;
  fwd: Vec3;
  /** How far away a picture is drawn at exactly its own size. */
  dist: number;
}
/** `unit` turns the camera's map pixels into the caller's measure (TILE = tiles). */
export function seenFrom(cam: ViewCam, unit = 1): SeenFrom {
  return {
    eye: [cam.eye[0] / unit, cam.eye[1] / unit, cam.eye[2] / unit], up: cam.up, fwd: cam.fwd,
    dist: Math.hypot(cam.eye[0] - cam.tX, cam.eye[1], cam.eye[2] - cam.tZ) / unit,
  };
}

/** Steepest a picture may be taken to stand towards the eye, see slide(). */
export const LEAST_LEAN = 0.2;

/** How much nearer than its feet a point `dy` up the picture counts as being, as
 *  a divisor of the feet's distance. It is where the line of sight through that
 *  point meets the upright plane the picture stands in, so a wall right behind
 *  never cuts off its head. Looking straight down there is no such place, hence
 *  the limit. */
function slide(v: SeenFrom, foot: Vec3, d0: number, dy: number): number {
  return Math.max(0.02, 1 - (dy * v.up[2]) / Math.max(v.eye[2] - foot[2], LEAST_LEAN * d0));
}

/** Where the point `dx` right of and `dy` above the feet of a picture is seen:
 *  a point in the world that lands on the right pixel at the right distance. */
export function seenPoint(v: SeenFrom, mode: number, foot: Vec3, dx: number, dy: number): Vec3 {
  return seenAt(v, mode, foot, dx, dy).at;
}
/** The same, with how much of its distance was left when it was moved there. */
function seenAt(v: SeenFrom, mode: number, foot: Vec3, dx: number, dy: number): { at: Vec3; pull: number } {
  if (mode === 1) {
    const ex = v.eye[0] - foot[0], ez = v.eye[2] - foot[2], l = Math.hypot(ex, ez) || 1;
    return { at: [foot[0] + (dx * ez) / l, foot[1] + dy, foot[2] - (dx * ex) / l], pull: 1 };
  }
  if (mode < 2) return { at: [foot[0] + dx, foot[1] + dy, foot[2]], pull: 1 };
  const d0 = (foot[0] - v.eye[0]) * v.fwd[0] + (foot[1] - v.eye[1]) * v.fwd[1] + (foot[2] - v.eye[2]) * v.fwd[2];
  const s = seenScale(v, mode, foot);
  const flat = [foot[0] + dx * s, foot[1] + v.up[1] * dy * s, foot[2] + v.up[2] * dy * s];
  const k = slide(v, foot, d0, dy * s);
  return { at: [0, 1, 2].map((i) => v.eye[i] + (flat[i] - v.eye[i]) / k) as Vec3, pull: 1 / k };
}
/** How much bigger than life a picture is made, so that it always looks the same. */
export function seenScale(v: SeenFrom, mode: number, foot: Vec3): number {
  if (mode !== 3) return 1;
  return ((foot[0] - v.eye[0]) * v.fwd[0] + (foot[1] - v.eye[1]) * v.fwd[1] + (foot[2] - v.eye[2]) * v.fwd[2]) / v.dist;
}

/** Where the prop a shape belongs to has its feet, in tiles: the middle of its
 *  bottom edge. */
export function propFoot(q: MeshQuad): Vec3 {
  const b = pieceBox(q.piece);
  return [b.x + b.w / 2, b.z, q.p[2]];
}

/** The same shapes as they are seen: props moved to where their pictures appear.
 *  Everything else is passed on untouched. In tiles, like the shapes. */
export function seenQuads(quads: MeshQuad[], v: SeenFrom, modeOf: (p: MapPiece) => number): MeshQuad[] {
  let any = false;
  const out = quads.map((q) => {
    const mode = q.piece.kind === "prop" ? modeOf(q.piece) : 0;
    if (!mode) return q;
    any = true;
    const foot = propFoot(q);
    const p: number[] = [], pull: number[] = [];
    for (let i = 0; i < 4; i++) {
      const to = seenAt(v, mode, foot, q.p[i * 3] - foot[0], q.p[i * 3 + 1] - foot[1]);
      p.push(...to.at);
      pull.push(to.pull);
    }
    return { ...q, p, home: q.p, pull };
  });
  return any ? out : quads;
}
