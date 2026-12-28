/* RPGAtlas — tests-unit/screen-fit.test.ts
   How big the game picture is in its window (src/shared/screen-fit.ts), and
   what happens to the old "Screen scale" of projects made before it.
   GPL-3.0-or-later. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { DetailKeeper, fitScreen, pictureDetail, WIDEST } from "../src/shared/screen-fit";

const game = { gameW: 816, gameH: 624, dpr: 1 };
const at = (winW: number, winH: number, more = {}) => fitScreen({ ...game, winW, winH, ...more });

describe("fitScreen", () => {
  it("changes nothing in a window of the game's own size", () => {
    expect(at(816, 624)).toEqual({ width: 816, scale: 1, left: 0, top: 0 });
  });

  it("fills a big window edge to edge one way, centred the other", () => {
    const r = at(2560, 1440);
    expect(r.scale).toBeCloseTo(1440 / 624); // it used to stop at 1.6
    expect(r.top).toBe(0);
    expect(r.left).toBe(Math.round((2560 - 816 * r.scale) / 2));
  });

  it("always shows the whole picture inside the window, whatever its shape", () => {
    for (const [w, h] of [[300, 900], [673, 530], [1280, 1024], [1920, 1080], [3440, 1440], [7680, 4320]]) {
      for (const fit of ["fit", "whole", "limit"]) {
        const r = at(w, h, { fit, limit: 1.6 });
        expect(816 * r.scale).toBeLessThanOrEqual(w + 0.01);
        expect(624 * r.scale).toBeLessThanOrEqual(h + 0.01);
        expect(r.width).toBe(816);
      }
    }
  });

  it("whole steps count real screen pixels, and still shrink into a small window", () => {
    expect(at(2560, 1440, { fit: "whole" }).scale).toBe(2);
    expect(at(1707, 960, { fit: "whole", dpr: 1.5 }).scale * 1.5).toBeCloseTo(2);
    expect(at(408, 312, { fit: "whole" }).scale).toBe(0.5);
  });

  it("a set size is still a limit", () => {
    expect(at(2560, 1440, { fit: "limit", limit: 2 }).scale).toBe(2);
    expect(at(1000, 700, { fit: "limit", limit: 2 }).scale).toBeCloseTo(700 / 624);
  });

  it("wide shows more at the sides, and leaves no bar", () => {
    const r = at(2560, 1440, { fit: "wide" });
    expect(r.scale).toBeCloseTo(1440 / 624);
    expect(r.width % 2).toBe(0);
    expect(r.width * r.scale).toBeGreaterThanOrEqual(2560);
    expect(r.width * r.scale).toBeLessThan(2560 + 2 * r.scale);
  });

  it("wide never goes narrower than the game, nor past a 21:9 monitor", () => {
    expect(at(600, 900, { fit: "wide" }).width).toBe(816);
    expect(at(5120, 1440, { fit: "wide" }).width).toBeLessThanOrEqual(624 * WIDEST);
  });

  it("the player's own choice wins", () => {
    expect(at(2560, 1440, { fit: "limit", limit: 1, picture: "fit" }).scale).toBeCloseTo(1440 / 624);
    expect(at(2560, 1440, { picture: "whole" }).scale).toBe(2);
    expect(at(2560, 1440, { fit: "wide", picture: "original" })).toMatchObject({ scale: 1, width: 816 });
    expect(at(2560, 1440, { fit: "whole", picture: "auto" }).scale).toBe(2);
  });
});

describe("pictureDetail", () => {
  it("is one for one until the picture grows, then follows the screen up to 4K", () => {
    expect(pictureDetail(1, 1, 816, 624)).toBe(1);
    expect(pictureDetail(0.5, 1, 816, 624)).toBe(1);
    expect(pictureDetail(2, 1.5, 816, 624)).toBe(3);
    const d = pictureDetail(10, 1, 816, 624);
    expect(816 * d * 624 * d).toBeCloseTo(3840 * 2160, -1);
    expect(pictureDetail(2, 1, 816, 624, 0)).toBe(1);
  });
});

describe("DetailKeeper", () => {
  const run = (k: DetailKeeper, ms: (share: number) => number, frames = 90 * 12) => {
    for (let i = 0; i < frames; i++) k.frame(ms(k.share));
    return k.share;
  };
  it("leaves a fast computer alone, and ignores pauses", () => {
    expect(run(new DetailKeeper(), () => 16.7)).toBe(1);
    expect(run(new DetailKeeper(), () => 900)).toBe(1);
  });
  it("lowers the detail until the game runs well, and stays there", () => {
    expect(run(new DetailKeeper(), (share) => (share > 0.5 ? 33 : 16.7))).toBe(0.5);
    expect(run(new DetailKeeper(), (share) => (share ? 50 : 30))).toBe(0);
  });
  it("gives the full picture back when fewer pixels did not help", () => {
    expect(run(new DetailKeeper(), () => 33.3)).toBe(1);
  });
  it("starts over in a window of another size", () => {
    const k = new DetailKeeper();
    run(k, (share) => (share ? 50 : 16));
    k.reset();
    expect(k.share).toBe(1);
  });
});

describe("projects from before", () => {
  const sandbox: Record<string, unknown> = { console, Assets: { T: {}, TILE: 48 } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(__dirname, "../js/data.js"), "utf8"), sandbox);
  const load = (system: object) => {
    sandbox.input = JSON.stringify({ meta: { formatVersion: 2 }, system, maps: [] });
    return JSON.parse(vm.runInContext("JSON.stringify(RA.migrateProject(JSON.parse(input)).system)", sandbox));
  };
  it("the usual 1.6 was nobody's choice, so those games now fill the window", () => {
    expect(load({ screenScale: 1.6 }).screenFit).toBe("fit");
    expect(load({}).screenFit).toBe("fit");
  });
  it("a number somebody picked stays a limit, and a saved choice stays", () => {
    expect(load({ screenScale: 1 })).toMatchObject({ screenFit: "limit", screenScale: 1 });
    expect(load({ screenScale: 3, screenFit: "wide" }).screenFit).toBe("wide");
  });
});
