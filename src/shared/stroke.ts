/* RPGAtlas — src/shared/stroke.ts
   The grid cells a freehand brush stroke passes through. The browser reports
   the mouse only every few milliseconds, so a quick drag jumps over tiles;
   painting every cell on the line between two reports leaves no gaps. Pure.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

export interface Cell { x: number; y: number }

/** Cells on the straight line from `from` (left out — it is already painted) to
 *  `to` (included), in stroke order. Same cell ⇒ []. No `from` ⇒ just `to`. */
export function strokeCells(from: Cell | null | undefined, to: Cell): Cell[] {
  if (!from) return [{ x: to.x, y: to.y }];
  const dx = to.x - from.x, dy = to.y - from.y;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  const out: Cell[] = [];
  for (let i = 1; i <= n; i++) {
    out.push({ x: from.x + Math.round((dx * i) / n), y: from.y + Math.round((dy * i) / n) });
  }
  return out;
}

/** The same line walked in quarter-tiles, for the Shadow Pen. `quad` is the
 *  shadow bit within the cell: 1 top-left, 2 top-right, 4 bottom-left, 8
 *  bottom-right. */
export function strokeQuads(
  from: Cell | null | undefined, fromQuad: number, to: Cell, toQuad: number,
): Array<Cell & { quad: number }> {
  const half = (c: Cell, q: number): Cell => ({
    x: c.x * 2 + (q === 2 || q === 8 ? 1 : 0),
    y: c.y * 2 + (q >= 4 ? 1 : 0),
  });
  return strokeCells(from && fromQuad ? half(from, fromQuad) : null, half(to, toQuad)).map((h) => ({
    x: h.x >> 1, y: h.y >> 1, quad: 1 << ((h.y & 1) * 2 + (h.x & 1)),
  }));
}

/** The block of cells covering `cells`, grown by `pad` on every side. */
export function cellBounds(cells: Cell[], pad = 0): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const c of cells) {
    if (c.x < x1) x1 = c.x;
    if (c.x > x2) x2 = c.x;
    if (c.y < y1) y1 = c.y;
    if (c.y > y2) y2 = c.y;
  }
  return { x1: x1 - pad, y1: y1 - pad, x2: x2 + pad, y2: y2 + pad };
}
