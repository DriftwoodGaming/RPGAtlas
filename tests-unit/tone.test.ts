import { describe, expect, it } from "vitest";
import { isPlainTone, toneFills } from "../src/shared/tone";

describe("screen tone", () => {
  it("knows when there is nothing to paint", () => {
    expect(isPlainTone([0, 0, 0, 0])).toBe(true);
    expect(isPlainTone([0, 0, 0, 1])).toBe(false);
  });
  it("darkens, then brightens, then takes the color out", () => {
    expect(toneFills([-52, -40, 6, 30])).toEqual([
      { how: "multiply", color: [203, 215, 255], alpha: 1 },
      { how: "lighter", color: [0, 0, 6], alpha: 1 },
      { how: "source-over", color: [128, 128, 128], alpha: (30 / 255) * 0.5 },
    ]);
  });
  it("leaves out the fills a tone does not need", () => {
    expect(toneFills([-255, -255, -255, 0])).toEqual([{ how: "multiply", color: [0, 0, 0], alpha: 1 }]);
  });
});
