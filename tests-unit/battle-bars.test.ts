/* RPGAtlas — tests-unit/battle-bars.test.ts
   How full an enemy's health bar is, and what it is measured by.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { barFill, barFull, barMode, barTone, heroBarColor } from "../src/engine/scenes/battle-bars";

describe("health bars", () => {
  it("never looks empty while somebody stands, nor full once they are hurt", () => {
    expect(barFill(0, 500)).toBe(0);
    expect(barFill(1, 9999)).toBe(3);
    expect(barFill(9998, 9999)).toBe(99);
    expect(barFill(500, 500)).toBe(100);
    expect(barFill(-5, 0)).toBe(0);
  });

  it("turns yellow at half and red at a quarter", () => {
    expect([100, 51, 50, 26, 25, 3].map(barTone)).toEqual(["", "", "mid", "mid", "low", "low"]);
    expect(heroBarColor(5, 40, "green", false)).toBe("#e2523f");
    expect(heroBarColor(40, 40, "green", false)).toBe("green");
    expect(heroBarColor(5, 40, "orange", true), "one color with Colorblind Assist").toBe("orange");
  });

  it("starts full even when a trait raises the limit, and follows a lowered one", () => {
    const en: { hp: number } = { hp: 100 };
    expect(barFull(en, 150)).toBe(100);
    en.hp = 40;
    expect(barFull(en, 150)).toBe(100);
    expect(barFull(en, 50), "a state halves the limit").toBe(50);
    en.hp = 140; // healed above what it came with
    expect(barFull(en, 150)).toBe(140);
  });

  it("shows bars unless the game says otherwise", () => {
    expect([undefined, "always", "hurt", "never", "nonsense"].map(barMode)).toEqual(["always", "always", "hurt", "never", "always"]);
  });
});
