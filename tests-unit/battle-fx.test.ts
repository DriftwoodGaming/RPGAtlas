/* RPGAtlas — tests-unit/battle-fx.test.ts
   Battle effects must land on their target at every window size. The engine
   scales the whole stage to fit the window, so what getBoundingClientRect()
   reports is `scale` times larger than the pixels the effects are placed in.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBattleFx } from "../src/shared/battle-fx";

const realDocument = (globalThis as any).document;

function fakeNode(): any {
  return {
    style: {},
    className: "",
    textContent: "",
    getAnimations: () => [],
    animate: () => ({ finished: new Promise(() => {}) }),
  };
}

/** An element whose layout box is given in stage pixels, seen through a stage
 *  that is scaled by `scale` and sits at (offX, offY) in the window. */
function box(scale: number, x: number, y: number, width: number, height: number, offX = 37, offY = 11): any {
  return {
    offsetWidth: width,
    getBoundingClientRect: () => ({
      left: offX + x * scale,
      top: offY + y * scale,
      width: width * scale,
      height: height * scale,
    }),
  };
}

describe("battle-fx placement", () => {
  let placed: any[];
  const layer = { appendChild: (p: any) => placed.push(p) };

  beforeEach(() => {
    placed = [];
    (globalThis as any).document = { createElement: fakeNode };
  });
  afterEach(() => {
    (globalThis as any).document = realDocument;
  });

  for (const scale of [0.5, 1, 1.6, 2.5]) {
    it(`finds the target when the game is scaled by ${scale}`, () => {
      const fx = createBattleFx(box(scale, 0, 0, 800, 600), layer);
      const at = fx.fxPoint(box(scale, 300, 200, 100, 100));
      expect(at.x).toBeCloseTo(350);
      expect(at.y).toBeCloseTo(243);
    });

    it(`finds the middle of the screen when scaled by ${scale}`, () => {
      const at = createBattleFx(box(scale, 0, 0, 800, 600), layer).fxPoint(null);
      expect(at.x).toBeCloseTo(400);
      expect(at.y).toBeCloseTo(252);
    });
  }

  it("puts a damage number on the enemy in an enlarged window", () => {
    const fx = createBattleFx(box(1.6, 0, 0, 800, 600), layer);
    fx.floatText(box(1.6, 300, 200, 100, 100), "-59", "damage");
    const number = placed.find((p) => p.textContent === "-59");
    expect(parseFloat(number.style.left)).toBeCloseTo(350);
    expect(parseFloat(number.style.top)).toBeCloseTo(231);
  });

  it("leaves plain points alone, since they are already in stage pixels", () => {
    const fx = createBattleFx(box(1.6, 0, 0, 800, 600), layer);
    expect(fx.fxPoint({ x: 120, y: 80 })).toEqual({ x: 120, y: 80 });
  });

  it("still works before the battle window has a size", () => {
    const at = createBattleFx(box(1, 0, 0, 0, 0), layer).fxPoint(null);
    expect(at).toEqual({ x: 0, y: 0 });
  });
});
