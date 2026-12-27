/* RPGAtlas — tests-unit/day-clock.test.ts: the game's clock. GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import { clockStep, hasOwnHour, hourOf, startHour } from "../src/shared/day-clock";

describe("the game's clock", () => {
  it("stands still until the author chooses how long a day lasts", () => {
    expect(clockStep({}, {})).toBe(0);
    expect(clockStep({ dayLength: 0 }, {})).toBe(0);
    expect(clockStep(undefined, undefined)).toBe(0);
  });
  it("passes one full day in the chosen real minutes", () => {
    expect(clockStep({ dayLength: 10 }, {}) * 10 * 60 * 60).toBeCloseTo(24);
  });
  it("holds on a map that keeps its own hour, midnight included", () => {
    expect(hasOwnHour({ hd2d: { timeOfDay: 0 } })).toBe(true);
    expect(clockStep({ dayLength: 10 }, { hd2d: { timeOfDay: 0 } })).toBe(0);
    expect(clockStep({ dayLength: 10 }, { hd2d: { timeOfDay: "" } })).toBeGreaterThan(0);
  });
  it("starts at noon unless told otherwise, and wraps at midnight", () => {
    expect(startHour({})).toBe(12);
    expect(startHour({ startHour: 0 })).toBe(0);
    expect(startHour({ startHour: 20 })).toBe(20);
    expect(hourOf(24.5)).toBe(0.5);
    expect(hourOf(-1)).toBe(23);
    expect(hourOf("x")).toBe(0);
  });
});
