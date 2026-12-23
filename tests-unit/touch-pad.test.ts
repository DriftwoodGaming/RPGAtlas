import { describe, expect, it } from "vitest";
import { padDirections, touchLabel, touchVisible } from "../src/shared/touch-pad";

describe("padDirections", () => {
  it("asks for nothing near the middle", () => {
    expect(padDirections(5, -5, 60, true)).toEqual([]);
    expect(padDirections(0, 0, 60, false)).toEqual([]);
    expect(padDirections(5, 5, 0, false)).toEqual([]);
  });
  it("picks the stronger direction in four-way games", () => {
    expect(padDirections(50, 10, 60, false)).toEqual(["right"]);
    expect(padDirections(-50, 45, 60, false)).toEqual(["left"]);
    expect(padDirections(10, -50, 60, false)).toEqual(["up"]);
    expect(padDirections(-10, 50, 60, false)).toEqual(["down"]);
  });
  it("gives every one of the eight directions an equal slice", () => {
    const seen: Record<string, number> = {};
    for (let a = 0; a < 360; a++) {
      const r = ((a + 0.5) * Math.PI) / 180;
      const key = padDirections(Math.cos(r) * 50, Math.sin(r) * 50, 60, true).join("+");
      seen[key] = (seen[key] || 0) + 1;
    }
    expect(Object.keys(seen)).toHaveLength(8);
    for (const n of Object.values(seen)) expect(Math.abs(n - 45)).toBeLessThanOrEqual(1);
  });
});

describe("touchVisible", () => {
  it("follows the option, and the device when it is Auto", () => {
    expect(touchVisible("on", false, false)).toBe(true);
    expect(touchVisible("off", true, true)).toBe(false);
    expect(touchVisible(undefined, false, false)).toBe(false);
    expect(touchVisible("auto", true, false)).toBe(true);
    expect(touchVisible("auto", false, true)).toBe(true);
  });
});

it("names every button", () => {
  expect(touchLabel("ok")).toBe("OK");
  expect(touchLabel("custom")).toBe("custom");
});
