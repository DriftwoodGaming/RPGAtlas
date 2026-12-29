/* RPGAtlas — src/shared/fight-shapes.ts
   The places an attack on the map reaches: an arc, a lane or a circle, measured in tiles
   from the middle of whoever strikes, and turned to face any of the eight directions.
   Heroes, enemies, the warning marks on the ground and the editor's preview all use them.
   GPL-3.0-or-later (see LICENSE). */

export type Shape =
  /** A slice of a circle ahead: `r` tiles far, `deg` degrees wide (360 = all round). */
  | { kind: "arc"; r: number; deg: number }
  /** A straight lane ahead: `r` tiles far, `w` tiles to each side. */
  | { kind: "lane"; r: number; w: number }
  /** A round patch whose middle is `at` tiles ahead. */
  | { kind: "circle"; r: number; at: number };

/** How much of a character counts when an attack reaches for them, in tiles. */
export const BODY = 0.38;

const D = Math.SQRT1_2;
/** Unit vectors of the eight directions: down, left, right, up, then the diagonals. */
export const FACING: readonly (readonly [number, number])[] = [
  [0, 1], [-1, 0], [1, 0], [0, -1], [-D, D], [D, D], [-D, -D], [D, -D],
];
export const facingOf = (dir: number): readonly [number, number] => FACING[dir] || FACING[0];

/** Does `shape` of somebody facing (ux, uy) reach a body (dx, dy) tiles away? */
export function reaches(shape: Shape, ux: number, uy: number, dx: number, dy: number, body = BODY): boolean {
  const ahead = dx * ux + dy * uy, aside = Math.abs(dx * uy - dy * ux), far = Math.hypot(dx, dy);
  if (shape.kind === "lane") return ahead > -body && ahead <= shape.r + body && aside <= shape.w + body;
  if (shape.kind === "circle") return Math.hypot(dx - ux * shape.at, dy - uy * shape.at) <= shape.r + body;
  if (far > shape.r + body) return false;
  if (far <= body || shape.deg >= 360) return true;
  // The edge of a body may stick into the slice though its middle does not.
  const extra = Math.asin(Math.min(1, body / far));
  return Math.acos(Math.max(-1, Math.min(1, ahead / far))) <= (shape.deg * Math.PI) / 360 + extra;
}

/** The outline as points in tiles around the striker, for drawing. */
export function outline(shape: Shape, ux: number, uy: number): [number, number][] {
  const base = Math.atan2(uy, ux);
  if (shape.kind === "lane") {
    const corner = (a: number, s: number): [number, number] => [ux * a - uy * s, uy * a + ux * s];
    return [corner(0.3, -shape.w), corner(shape.r, -shape.w), corner(shape.r, shape.w), corner(0.3, shape.w)];
  }
  const round = shape.kind === "circle" || shape.deg >= 360;
  const cx = shape.kind === "circle" ? ux * shape.at : 0, cy = shape.kind === "circle" ? uy * shape.at : 0;
  const half = round ? Math.PI : (shape as { deg: number }).deg * (Math.PI / 360);
  const steps = Math.max(6, Math.round((half * 2) / 0.22));
  const pts: [number, number][] = round ? [] : [[0, 0]];
  for (let i = 0; i <= steps; i++) {
    const a = base - half + (half * 2 * i) / steps;
    pts.push([cx + Math.cos(a) * shape.r, cy + Math.sin(a) * shape.r]);
  }
  return pts;
}

/** How far ahead of the striker a shape gets. */
export const reachOf = (s: Shape): number => (s.kind === "circle" ? s.at + s.r : s.r);
