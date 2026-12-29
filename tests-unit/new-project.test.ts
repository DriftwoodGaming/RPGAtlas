/* RPGAtlas — tests-unit/new-project.test.ts
   What a brand-new project starts with, and that older ones keep their own look.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { characterBillboard, playerBillboard, propBillboard } from "../src/shared/billboard";
import { mapSizeFor } from "../src/shared/map-size";
import { stockProject, dataScript } from "./stock-project";

describe("a new project", () => {
  const p = stockProject();
  it("is Large widescreen, with people and props that face the screen", () => {
    expect([p.system.screenWidth, p.system.screenHeight]).toEqual([1280, 720]);
    expect([characterBillboard(p.system), playerBillboard(p.system), propBillboard(p.system)]).toEqual(["screen", "screen", "screen"]);
  });
  it("starts on a map that fills the screen", () => {
    const m = p.maps.find((q: { id: number }) => q.id === p.system.startMapId);
    expect(m.width * 48).toBeGreaterThanOrEqual(1280);
    expect(m.height * 48).toBeGreaterThanOrEqual(720);
  });
});

it("opening an older project changes neither its shape nor how its pictures stand", () => {
  const old = stockProject();
  Object.assign(old.system, { screenWidth: 816, screenHeight: 624 });
  delete old.system.billboard;
  dataScript().RA.migrateProject(old);
  expect([old.system.screenWidth, old.system.screenHeight]).toEqual([816, 624]);
  expect([characterBillboard(old.system), propBillboard(old.system)]).toEqual(["stand", "stand"]);
});

it("an empty map fills the game's screen and is never smaller than 20 x 15", () => {
  expect(mapSizeFor({ screenWidth: 1280, screenHeight: 720 })).toEqual([27, 15]);
  expect(mapSizeFor({ screenWidth: 816, screenHeight: 624 })).toEqual([20, 15]);
  expect(mapSizeFor({})).toEqual([20, 15]);
});
