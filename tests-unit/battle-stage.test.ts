/* RPGAtlas — tests-unit/battle-stage.test.ts
   Fighters stand on the ground: their feet stay in the lower half of the
   screen and above the command strip, nobody shares a spot, and the front row
   is always nearer the enemies than the back row.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { bodyLines, enemySpots, frontViewSpots, groundLine, inkOf, partySpots } from "../src/engine/scenes/battle-stage";

type Row = "front" | "back";

describe("where the party stands", () => {
  it("makes two pairs of a party of four with two in each row", () => {
    const s = partySpots(["front", "back", "back", "front"]);
    expect(s[0].depth).toBe(0);
    expect(s[3].depth).toBe(1);
    expect(s[1].depth).toBe(0);
    expect(s[2].depth).toBe(1);
  });

  it("keeps the front row nearer the enemies and everyone apart, in every mix", () => {
    for (let n = 1; n <= 4; n++) {
      for (let mix = 0; mix < 2 ** n; mix++) {
        const rows = Array.from({ length: n }, (_, i): Row => (mix & (1 << i) ? "back" : "front"));
        const s = partySpots(rows);
        const front = s.filter((_, i) => rows[i] === "front"), back = s.filter((_, i) => rows[i] === "back");
        for (const f of front) for (const b of back) expect(f.x).toBeLessThan(b.x);
        expect(new Set(s.map((p) => p.x + "," + p.depth)).size).toBe(n);
        for (const p of s) {
          expect(p.x).toBeGreaterThan(55);
          expect(p.x).toBeLessThan(95);
        }
      }
    }
  });
});

describe("where enemies stand", () => {
  it("gives each enemy its own spot, on the left, for any troop size", () => {
    for (let n = 0; n <= 10; n++) {
      const s = enemySpots(n);
      expect(s).toHaveLength(n);
      expect(new Set(s.map((p) => p.x + "," + p.depth)).size).toBe(n);
      for (const p of s) {
        expect(p.x).toBeGreaterThan(5);
        expect(p.x).toBeLessThan(50);
        expect(p.depth).toBeGreaterThanOrEqual(0);
        expect(p.depth).toBeLessThanOrEqual(1);
      }
    }
  });

  it("centers the line in front view", () => {
    for (let n = 1; n <= 8; n++) {
      const xs = frontViewSpots(n).map((p) => p.x);
      expect(xs.reduce((a, b) => a + b, 0) / n).toBeCloseTo(50);
      expect(Math.min(...xs)).toBeGreaterThan(5);
    }
  });
});

describe("the ground", () => {
  it("keeps feet in the lower half and above the command strip", () => {
    for (const [height, strip] of [[624, 454], [720, 550], [480, 310], [1080, 910]]) {
      for (const depth of [0, 0.5, 1]) {
        const y = groundLine(depth, height, strip);
        expect(y).toBeLessThan(strip);
        expect(y).toBeGreaterThan(Math.min(height * 0.5, strip - 30));
      }
      expect(groundLine(1, height, strip)).toBeGreaterThanOrEqual(groundLine(0, height, strip));
    }
  });
});

describe("reading a sprite", () => {
  /** A picture with a solid block, and faint pixels in the row below it. */
  function picture(w: number, h: number, x0: number, y0: number, x1: number, y1: number, faint = 0) {
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * w + x) * 4 + 3] = 255;
    if (faint) for (let x = x0; x < x1; x++) d[(y1 * w + x) * 4 + 3] = faint;
    return d;
  }

  it("ignores blank space around the figure", () => {
    expect(inkOf(picture(10, 12, 3, 2, 7, 9), 10, 12)).toEqual({ left: 3, top: 2, right: 7, bottom: 9 });
  });

  it("can leave out a faint painted shadow", () => {
    const d = picture(10, 12, 3, 2, 7, 9, 90);
    expect(inkOf(d, 10, 12).bottom).toBe(10);
    expect(inkOf(d, 10, 12, 200).bottom).toBe(9);
  });

  it("treats an empty picture as full size", () => {
    expect(inkOf(new Uint8ClampedArray(4 * 4 * 4), 4, 4)).toEqual({ left: 0, top: 0, right: 4, bottom: 4 });
  });

  it("puts the chest between head and legs on short and tall figures", () => {
    for (const ink of [{ left: 10, top: 2, right: 38, bottom: 46 }, { left: 8, top: 0, right: 40, bottom: 96 }]) {
      const { neck, waist } = bodyLines(ink);
      expect(neck).toBeGreaterThan(ink.top);
      expect(waist).toBeGreaterThan(neck);
      expect(waist).toBeLessThan(ink.bottom);
    }
  });
});
