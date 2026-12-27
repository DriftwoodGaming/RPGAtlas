/* RPGAtlas — src/editor/importers/mz/art-cuts.ts
   Where every picture sits inside an RPG Maker MV/MZ sheet, as plain numbers.

   An RM terrain "kind" takes its picture from a block of one of the A sheets, and
   three different rules say how that block turns into a map cell: floors (a 2x3
   block with all 47 shapes), walls and roofs (a 2x2 block with edges only) and
   waterfalls (a 2x1 block with side edges only). Atlas draws all of them with the
   floor rule. Every corner piece of the other two depends only on its own two
   edges, so `terrainCut` can lay their pieces out as a floor block and the map
   looks the same as in RPG Maker.

   Everything here is pure, so it is tested without a canvas. ../rm-art.ts does
   the drawing.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import type { RmTileFamily } from "./tile-ids";
import { slugKey } from "./slug";

/** Position of an A sheet or B–E/A5 sheet in a tileset's `tilesetNames`. */
export const SHEET_SLOT: Partial<Record<RmTileFamily, number>> = {
  A1: 0, A2: 1, A3: 2, A4: 3, A5: 4, B: 5, C: 6, D: 7, E: 8,
};

/** How many tiles wide each sheet is; the tile size follows from the image. */
export const SHEET_COLS: Partial<Record<RmTileFamily, number>> = {
  A1: 16, A2: 16, A3: 16, A4: 16, A5: 8, B: 16, C: 16, D: 16, E: 16,
};

/** Column and row of a plain tile in its sheet. B–E sheets hold two 8-wide
 *  halves, one after the other. */
export function plainTileCell(family: RmTileFamily, index: number): { col: number; row: number } {
  if (family === "A5") return { col: index % 8, row: Math.floor(index / 8) };
  return { col: (index % 8) + (index >= 128 ? 8 : 0), row: Math.floor((index % 128) / 8) };
}

/** One quarter-tile copied from the sheet to the finished block, in quarter-tile units. */
export interface QuarterCopy { sx: number; sy: number; dx: number; dy: number }

export interface TerrainCut {
  /** Animation frames, side by side in the finished block (1 = still). */
  frames: number;
  copies: QuarterCopy[];
}

type Rule = "floor" | "wall" | "fall";

/** RM shows a new water picture every half second. */
export const WATER_FPS = 2;

/** The block's top-left corner in tiles for each frame, and the rule it follows. */
function blockOf(kind: number): { rule: Rule; at: Array<[number, number]> } {
  const tx = kind % 8, ty = Math.floor(kind / 8);
  if (kind < 16) {
    if (kind === 2 || kind === 3) return { rule: "floor", at: [[6, kind === 2 ? 0 : 3]] };
    const x = kind < 4 ? 0 : Math.floor(tx / 4) * 8;
    const y = kind < 4 ? kind * 3 : ty * 6 + (Math.floor(tx / 2) % 2) * 3;
    if (kind >= 4 && kind % 2) return { rule: "fall", at: [0, 1, 2].map((f) => [x + 6, y + f]) };
    return { rule: "floor", at: [0, 1, 2, 1].map((f) => [x + f * 2, y]) }; // water rocks back and forth
  }
  if (kind < 48) return { rule: "floor", at: [[tx * 2, (ty - 2) * 3]] };
  if (kind < 80) return { rule: "wall", at: [[tx * 2, (ty - 6) * 2]] };
  // A4: a row of wall tops (3 tiles high), then the row of their faces (2 high).
  const face = ty % 2 === 1;
  return { rule: face ? "wall" : "floor", at: [[tx * 2, Math.floor((ty - 10) / 2) * 5 + (face ? 3 : 0)]] };
}

/** For each corner of a cell: where the floor block keeps the piece for "both
 *  neighbours there", "only the side one", "only the upper/lower one", "neither"
 *  and "both, but not the diagonal". Same places as CornerTable in shared/autotile.ts. */
const CORNERS: Array<{
  right: boolean; low: boolean;
  both: Array<[number, number]>; side: [number, number]; vert: [number, number]; none: [number, number];
}> = [
  { right: false, low: false, both: [[2, 4], [2, 0]], side: [2, 2], vert: [0, 4], none: [0, 0] },
  { right: true, low: false, both: [[1, 4], [3, 0]], side: [1, 2], vert: [3, 4], none: [1, 0] },
  { right: false, low: true, both: [[2, 3], [2, 1]], side: [2, 5], vert: [0, 3], none: [0, 1] },
  { right: true, low: true, both: [[1, 3], [3, 1]], side: [1, 5], vert: [3, 3], none: [1, 1] },
];

/** Everything to copy so that terrain `kind` (0–127) becomes an Atlas floor block:
 *  4 quarter-tiles wide per frame and 6 high. */
export function terrainCut(kind: number): TerrainCut {
  const { rule, at } = blockOf(kind);
  const copies: QuarterCopy[] = [];
  at.forEach(([bx, by], frame) => {
    const ox = bx * 2, oy = by * 2, out = frame * 4;
    if (rule === "floor") {
      for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) copies.push({ sx: ox + x, sy: oy + y, dx: out + x, dy: y });
      return;
    }
    for (const c of CORNERS) {
      // An open side shows the block's outer column, a closed one its inner column.
      const x = (open: boolean): number => (c.right ? (open ? 3 : 1) : (open ? 0 : 2));
      const y = (open: boolean): number =>
        rule === "fall" ? (c.low ? 1 : 0) : (c.low ? (open ? 3 : 1) : (open ? 0 : 2));
      const put = (to: [number, number], openX: boolean, openY: boolean): void => {
        copies.push({ sx: ox + x(openX), sy: oy + y(openY), dx: out + to[0], dy: to[1] });
      };
      for (const to of c.both) put(to, false, false);
      put(c.side, false, true);
      put(c.vert, true, false);
      put(c.none, true, true);
    }
  });
  return { frames: at.length, copies };
}

/** A `$` in front of a character sheet's name means it holds one character, not eight. */
export function isSingleCharacter(name: string): boolean {
  return (/^[!$]+/.exec(name)?.[0] || "").includes("$");
}

/** The name the converters give character (or face) `index` of a sheet. */
export function characterKey(name: string, index = 0): string {
  const slug = slugKey(name);
  return slug && index ? slug + "-" + index : slug;
}
