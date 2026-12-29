/* RPGAtlas — tests-unit/new-project.test.ts
   What a brand-new project starts with, and that older ones keep their own look.
   GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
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

/* \c[2] and [b] in a message are the work of two built-in add-ons. The second sample game
   was once built without them, and players read "The \c[2]Thornwood\c[0] has woken up". */
describe("text codes are switched on", () => {
  const needed = ["Atlas_Core", "Atlas_TextCodes"];
  const working = (plugins: { key: string; on: boolean; code: string }[]): string[] => plugins.filter((p) => p.on && p.code).map((p) => p.key);
  it("in every new project, in the editor as in the game", () => {
    const box: Record<string, unknown> = { console, Assets: { T: new Proxy({}, { get: () => 1 }), charsetIndex: () => 0 } };
    box.window = box;
    createContext(box);
    for (const file of ["js/plugins.js", "js/data.js"]) runInContext(readFileSync(file, "utf8"), box);
    expect(working(JSON.parse(runInContext("JSON.stringify(DataDefaults.newProject().plugins)", box)))).toEqual(expect.arrayContaining(needed));
    for (const page of ["index.html", "play.html"]) {
      const html = readFileSync(page, "utf8");
      expect(html.indexOf("js/plugins.js"), page).toBeGreaterThan(0);
      expect(html.indexOf("js/plugins.js"), page).toBeLessThan(html.indexOf("js/data.js"));
    }
  });
  it.each(["Atlas_Quest.json", "Thornwood.json"])("in %s, which uses no code the game doesn't know", (file) => {
    const game = JSON.parse(readFileSync(file, "utf8"));
    expect(working(game.plugins)).toEqual(expect.arrayContaining(needed));
    const texts: string[] = [];
    JSON.stringify(game.maps, (key, value) => { if ((key === "text" || key === "name") && typeof value === "string") texts.push(value); return value; });
    const codes = new Set(texts.flatMap((t) => [...t.matchAll(/\\([a-zA-Z]+|.)/g)].map((m) => m[1])));
    const known = ["c", "i", "v", "n", "p", "g", "$", "{", "}", ".", "|", "!", ">", "<", "^", "input", "item", "weapon", "armor", "skill", "gold"];
    expect([...codes].filter((c) => !known.includes(c))).toEqual([]);
    expect(codes.has("c")).toBe(true);
  });
});
