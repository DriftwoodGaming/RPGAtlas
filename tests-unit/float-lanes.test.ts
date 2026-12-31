/* RPGAtlas — tests-unit/float-lanes.test.ts
   Words and numbers over one fighter never cover each other.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { FLOAT_MS, LINE_RISE, liftFor, lineLift, riseAt, slant, type FloatText, type MapLine } from "../src/shared/float-lanes";

/** Shows texts one after the other and answers with the smallest free space
 *  there ever is between any two (below 0 = they overlap). */
function play(texts: { at: number; tall: number }[]): { lifts: number[]; space: number } {
  const shown: { at: number; tall: number; lift: number }[] = [];
  for (const t of texts) {
    const live: FloatText[] = shown
      .map((s) => ({ lift: s.lift, tall: s.tall, age: (t.at - s.at) / FLOAT_MS }))
      .filter((s) => s.age < 1);
    shown.push({ ...t, lift: liftFor(live, t.tall) });
  }
  let space = Infinity;
  for (let now = 0; now < 6000; now += 10) {
    const live = shown.filter((s) => now >= s.at && now < s.at + FLOAT_MS);
    for (const a of live) for (const b of live) {
      if (a === b) continue;
      const y = (s: typeof a) => s.lift + riseAt((now - s.at) / FLOAT_MS);
      space = Math.min(space, Math.abs(y(a) - y(b)) - (a.tall + b.tall) / 2);
    }
  }
  return { lifts: shown.map((s) => s.lift), space };
}

describe("texts over one fighter", () => {
  it("puts DEFEATED above the number that did it", () => {
    const { lifts, space } = play([{ at: 0, tall: 25 }, { at: 0, tall: 22 }]);
    expect(lifts[0]).toBe(0);
    expect(lifts[1]).toBeGreaterThan(20);
    expect(space).toBeGreaterThanOrEqual(-0.5);
  });

  it("keeps a whole pile apart: number, weak, hits, defeated", () => {
    const { lifts, space } = play([34, 20, 22, 22].map((tall) => ({ at: 0, tall })));
    expect([...lifts].sort((a, b) => a - b)).toEqual(lifts);
    expect(space).toBeGreaterThanOrEqual(-0.5);
  });

  it("keeps the numbers of a combo apart, however fast they come", () => {
    for (const gap of [60, 130, 250, 400, 550, 800, 1100]) {
      const texts = Array.from({ length: 5 }, (_, i) => ({ at: i * gap, tall: 25 }));
      expect(play(texts).space, gap + " ms apart").toBeGreaterThanOrEqual(-0.5);
    }
  });

  it("starts at the usual place again once the others are gone", () => {
    expect(play([{ at: 0, tall: 25 }, { at: FLOAT_MS + 1, tall: 25 }]).lifts).toEqual([0, 0]);
  });
});

describe("lines over people on the map", () => {
  const line = (x: number, y: number, wide: number, from = 0, life = 80): MapLine => ({ x, y, wide, tall: 0.34, from, life });
  /** Do two lines cover each other at any tick? */
  const touch = (a: MapLine, b: MapLine): boolean => {
    for (let t = Math.max(a.from, b.from); t < Math.min(a.from + a.life, b.from + b.life); t++) {
      const y = (l: MapLine) => l.y + (LINE_RISE * (t - l.from)) / l.life;
      if (Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 && Math.abs(y(a) - y(b)) < 0.33) return true;
    }
    return false;
  };
  const place = (wanted: MapLine[]): MapLine[] => wanted.reduce<MapLine[]>((all, l) => [...all, { ...l, y: l.y + lineLift(all, l) }], []);

  it("keeps what two enemies pay apart from the level-up between them", () => {
    const all = place([line(38, -9, 2.2, 24), line(38.4, -8.8, 2.2, 28), line(37.5, -9, 3.8, 58), line(38.4, -8.8, 3.8, 62)]);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(touch(a, b)).toBe(false)));
  });
  it("keeps enemies in different rows apart on a map seen from the side", () => {
    // Three enemies in three rows, the way a 3D map at 50 degrees shows them.
    const { row, up } = slant(50), seen = (x: number, ry: number, wide: number, from: number): MapLine =>
      ({ ...line(x, 0.15 * up - ry * row, wide, from), rise: LINE_RISE * up });
    const all = place([seen(39, 9, 2.6, 24), seen(38, 7, 2.6, 40), seen(39, 9, 2.6, 58), seen(38, 7, 5.6, 74), seen(41, 10, 2.6, 60), seen(41, 10, 5, 94)]);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      for (let t = Math.max(a.from, b.from); t < Math.min(a.from + a.life, b.from + b.life); t++) {
        const y = (l: MapLine) => l.y + (l.rise! * (t - l.from)) / l.life;
        expect(Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 && Math.abs(y(a) - y(b)) < 0.33).toBe(false);
      }
    }));
    expect(slant(null)).toEqual({ row: 1, up: 1 });
    expect(slant(50, true).up).toBe(1);
  });
  it("leaves a line alone that has room beside, below or after the others", () => {
    expect(lineLift([line(10, -5, 2)], line(13, -5, 2))).toBe(0);
    expect(lineLift([line(10, -5, 2)], line(10, -7, 2))).toBe(0);
    expect(lineLift([line(10, -5, 2, 0, 40)], line(10, -5, 2, 41))).toBe(0);
  });
  it("does not send a line off the screen in a crowd", () => {
    const crowd = place(Array.from({ length: 20 }, () => line(10, -5, 2)));
    for (const l of crowd) expect(l.y).toBeLessThanOrEqual(-2);
  });
});
