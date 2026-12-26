/* RPGAtlas — tests-unit/hud-layout.test.ts
   The quest log is as small as its text, keeps its designed corner on the map,
   and moves to the bottom right while the main menu is open.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { boxesOverlap, dockTracker, trackerBox } from "../src/engine/hud-layout";

const STAGE = { w: 816, h: 624 };
const AREA = { x: 0, y: 0, ...STAGE };
const MENU = { x: 642, y: 14, w: 160, h: 384 };

describe("the quest log on the map", () => {
  it("shrinks to its text and holds on to the top right corner", () => {
    const css = trackerBox({ x: 70, y: 2, w: 28, h: 32 }, []);
    expect(css).toMatchObject({ width: "auto", height: "auto", left: "auto", right: "2%", top: "2%", bottom: "auto", maxWidth: "28%" });
    expect(parseFloat(css.maxHeight)).toBeCloseTo(96); // room for a long list
  });

  it("holds on to the bottom left corner when designed there", () => {
    expect(trackerBox({ x: 2, y: 66, w: 28, h: 32 }, [])).toMatchObject({ left: "2%", right: "auto", top: "auto", bottom: "2%" });
  });

  it("stops growing at the next widget below it, but not at one beside it", () => {
    const below = trackerBox({ x: 70, y: 2, w: 28, h: 32 }, [{ x: 78, y: 60, w: 20, h: 26 }]);
    expect(parseFloat(below.maxHeight)).toBeCloseTo(56);
    const beside = trackerBox({ x: 70, y: 2, w: 28, h: 32 }, [{ x: 2, y: 60, w: 20, h: 26 }]);
    expect(parseFloat(beside.maxHeight)).toBeCloseTo(96);
  });
});

describe("the quest log while the menu is open", () => {
  it("sits in the bottom right corner, under the menu", () => {
    const css = dockTracker(AREA, STAGE, MENU, 104);
    expect(css).toMatchObject({ right: "14px", bottom: "14px" });
    expect(STAGE.h - 14 - parseFloat(css.maxHeight)).toBeGreaterThan(MENU.y + MENU.h);
  });

  it("goes beside the menu when the list is too tall to fit under it", () => {
    const css = dockTracker(AREA, STAGE, MENU, 420);
    expect(STAGE.w - parseFloat(css.right)).toBeLessThan(MENU.x);
    expect(css.bottom).toBe("14px");
  });

  it("follows a menu area smaller than the screen", () => {
    const css = dockTracker({ x: 100, y: 50, w: 616, h: 524 }, STAGE, null, 100);
    expect(css).toMatchObject({ right: "114px", bottom: "64px" });
  });

  it("knows when two windows overlap", () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
  });
});
