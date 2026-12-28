/* RPGAtlas — tests-unit/float-lanes.test.ts
   Words and numbers over one fighter never cover each other.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { FLOAT_MS, liftFor, riseAt, type FloatText } from "../src/shared/float-lanes";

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
