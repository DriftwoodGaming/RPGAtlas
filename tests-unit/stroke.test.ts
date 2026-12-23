/* RPGAtlas — tests-unit/stroke.test.ts
   Freehand strokes leave no gaps between two mouse reports. GPL-3.0-or-later. */
import { describe, it, expect } from "vitest";
import { strokeCells, strokeQuads, cellBounds } from "../src/shared/stroke";

describe("strokeCells", () => {
  it("fills in every cell a fast drag jumped over", () => {
    expect(strokeCells({ x: 0, y: 0 }, { x: 4, y: 0 })).toEqual([
      { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 },
    ]);
  });
  it("never skips a row or column in any direction, and ends on the target", () => {
    for (const to of [{ x: 7, y: 3 }, { x: -5, y: 9 }, { x: -4, y: -4 }, { x: 2, y: -8 }]) {
      let prev = { x: 0, y: 0 };
      const cells = strokeCells(prev, to);
      for (const c of cells) {
        expect(Math.max(Math.abs(c.x - prev.x), Math.abs(c.y - prev.y))).toBe(1);
        prev = c;
      }
      expect(prev).toEqual(to);
    }
  });
  it("is empty within one cell, and just the target when a stroke begins", () => {
    expect(strokeCells({ x: 3, y: 3 }, { x: 3, y: 3 })).toEqual([]);
    expect(strokeCells(null, { x: 3, y: 3 })).toEqual([{ x: 3, y: 3 }]);
  });
});

describe("strokeQuads", () => {
  it("walks quarter tiles across cells", () => {
    expect(strokeQuads({ x: 0, y: 0 }, 1, { x: 1, y: 0 }, 2)).toEqual([
      { x: 0, y: 0, quad: 2 }, { x: 1, y: 0, quad: 1 }, { x: 1, y: 0, quad: 2 },
    ]);
    expect(strokeQuads({ x: 0, y: 0 }, 2, { x: 0, y: 1 }, 2)).toEqual([
      { x: 0, y: 0, quad: 8 }, { x: 0, y: 1, quad: 2 },
    ]);
  });
});

describe("cellBounds", () => {
  it("covers all cells plus padding", () => {
    expect(cellBounds([{ x: 2, y: 5 }, { x: 4, y: 1 }], 1)).toEqual({ x1: 1, y1: 0, x2: 5, y2: 6 });
  });
});
