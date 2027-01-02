/* RPGAtlas — tests-unit/builtin-features.test.ts
   Text codes, transfer effects and weather were plugins once. Opening an older project
   hands their work to the engine without changing what its players see.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { engineDoes, featureOff } from "../src/shared/builtin-features";

const box: any = { console };
runInContext(readFileSync("js/plugins.js", "utf8") + "\n;globalThis.B = AtlasBuiltins;", createContext(box));

/** The four plugins as a real older project carries them. */
const shipped = (): any[] => JSON.parse(readFileSync("tests-e2e/fixtures/atlas-quest.json", "utf8")).plugins;
function open(change: (plugins: any[], project: any) => void = () => {}, ancient = false): any {
  const project: any = { meta: { builtinsSeeded: true, formatVersion: 2 }, system: {}, maps: [{ id: 1 }, { id: 2 }, { id: 9 }], plugins: shipped() };
  change(project.plugins, project);
  box.p = JSON.stringify(project);
  return JSON.parse(runInContext(`{ const q = JSON.parse(p); B.convert(q, ${ancient}); JSON.stringify(q); }`, box));
}
const named = (list: any[], key: string): any => list.find((p) => p.key === key);
const keys = (p: any): string[] => p.plugins.map((x: any) => x.key);
const EXAMPLE = "Example_Fireflies";

describe("opening a project that still has our old plugins", () => {
  it("takes them out, switches everything on, and leaves the example, switched off", () => {
    const p = open();
    expect(shipped().map((x) => x.key)).toEqual(["Atlas_Core", "Atlas_TextCodes", "Atlas_Transitions", "Atlas_Weather"]);
    expect([keys(p), p.plugins[0].on, p.plugins[0].id, p.system.builtinsOff]).toEqual([[EXAMPLE], false, 5, undefined]);
    for (const f of ["textCodes", "transitions", "weather"] as const) expect(engineDoes(p, f)).toBe(true);
  });
  it("keeps the fog the weather plugin put on map 2, where people can now change it", () => {
    expect(open().maps.map((m: any) => m.weather && m.weather.kind)).toEqual(["none", "fog", undefined]);
    expect(open((l) => { named(l, "Atlas_Weather").on = false; }).maps[1].weather).toBeUndefined();
  });
  it("leaves off what was off, deleted, or could not start", () => {
    expect(open((l) => { named(l, "Atlas_TextCodes").on = false; }).system.builtinsOff).toEqual(["textCodes"]);
    expect(open((l) => { l.pop(); }).system.builtinsOff).toEqual(["weather"]);
    expect(open((l) => { named(l, "Atlas_Core").on = false; }).system.builtinsOff).toEqual(["textCodes", "transitions", "weather"]);
    expect(open((l) => { l.push(l.shift()); }).system.builtinsOff).toEqual(["textCodes", "transitions", "weather"]);
  });
  it("never touches a copy somebody changed, which runs in place of ours", () => {
    const p = open((l) => { named(l, "Atlas_Weather").code += "// mine"; });
    expect(keys(p)).toEqual(["Atlas_Weather", EXAMPLE]);
    expect(p.plugins[0].code).toContain("// mine");
    expect([engineDoes(p, "weather"), featureOff(p, "weather"), engineDoes(p, "textCodes")]).toEqual([false, false, true]);
    expect(p.maps[1].weather).toBeUndefined(); // their copy has its own list
    p.plugins[0].on = false;
    expect(engineDoes(p, "weather")).toBe(true);
  });
  it("leaves the user's own plugins where they were", () => {
    expect(keys(open((l) => { l.splice(1, 0, { key: "Mine", on: true, code: "1" }); }))).toEqual(["Mine", EXAMPLE]);
  });
  it("happens once: an old copy somebody brings back later is theirs", () => {
    const again = open((l, p) => { p.meta.builtinsInEngine = true; });
    expect(again.plugins).toHaveLength(4);
  });
  it("a file from before the plugins existed gets everything", () => {
    const p = open((l, q) => { l.length = 0; q.meta = {}; }, true);
    expect([p.plugins, p.system.builtinsOff]).toEqual([[], undefined]);
  });
});

it("new projects have one plugin: the example, switched off and ready to run", () => {
  const [example, ...rest] = JSON.parse(runInContext("JSON.stringify(B.seed(1))", box));
  expect([rest, example.name, example.on]).toEqual([[], "Example: Fireflies", false]);
  expect(example.code.startsWith("/* Example: Fireflies.")).toBe(true);
  const hooks: any = {}, win: any = {}, drawn: string[] = [];
  new Function("window", "atlas", "game", example.code)(win, { SCREEN_W: 100, SCREEN_H: 100, onMapLoad: (f: any) => { hooks.load = f; }, onRender: (f: any) => { hooks.draw = f; } }, {});
  const pencil = new Proxy({}, { get: (_t, name) => () => { drawn.push(String(name)); }, set: () => true });
  hooks.load({ id: 1 });
  hooks.draw(pencil, { t: 0 });
  expect(drawn.filter((n) => n === "fill")).toHaveLength(60);
  win.Fireflies.show = false;
  drawn.length = 0;
  hooks.draw(pencil, { t: 1 });
  expect(drawn).toEqual([]);
});
