/* RPGAtlas — the map camera stops at the map's edge, and centers small maps.
   GPL-3.0-or-later (see LICENSE). */
import { describe, expect, it } from "vitest";
import { edgeClamp } from "../src/shared/hd-camera.js";

describe("edgeClamp", () => {
  it("follows the player and stops at both edges of a big map", () => {
    expect(edgeClamp(300, 1920, 816)).toBe(300);
    expect(edgeClamp(-50, 1920, 816)).toBe(0);
    expect(edgeClamp(5000, 1920, 816)).toBe(1920 - 816);
  });
  it("puts a map smaller than the screen in the middle, wherever the player stands", () => {
    expect(edgeClamp(-400, 480, 816)).toBe(-168);
    expect(edgeClamp(100, 480, 816)).toBe(-168);
  });
  it("does not move a map that fits exactly", () => {
    expect(edgeClamp(77, 816, 816)).toBe(0);
  });
});
