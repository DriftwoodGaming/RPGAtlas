/* RPGAtlas — tests-unit/window-look.test.ts
   Whose window color and transparency counts: the player's, an event's or the
   game's; and maps where nobody runs. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env";
import { RA as headless } from "../src/shared/deps";
import { ctx } from "../src/engine/state/engine-context";
import { applyWindowTone, windowColor, windowOpacity } from "../src/engine/state/window-tone";
import { wantsDash } from "../src/engine/state/player-options";

// The project helpers as the game has them.
const page: any = vm.createContext({ console, Assets: { T: {} } });
for (const file of ["js/plugins.js", "js/data.js"]) vm.runInContext(readFileSync(file, "utf8"), page);
const { RA } = vm.runInContext("({ RA })", page);
Object.assign(headless as any, RA);

const vars: Record<string, string> = {}, classes = new Set<string>();
beforeEach(() => {
  for (const k of Object.keys(vars)) delete vars[k];
  classes.clear();
  Object.assign(ctx, {
    proj: { system: { windowColor: "#102030", windowOpacity: 80 } }, playerOptions: {}, map: null,
    stage: {
      style: { setProperty: (k: string, v: string) => { vars[k] = v; }, removeProperty: (k: string) => { delete vars[k]; } },
      classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) },
    },
  });
  applyWindowTone(null);
});

describe("window color and transparency", () => {
  it("starts with the game's own", () => {
    expect([windowColor(), windowOpacity()]).toEqual(["#102030", 0.8]);
    expect(vars["--win-top-rgb"]).toBe("16, 32, 48");
    expect(vars["--own-panel"]).toBeUndefined();
  });
  it("an event can change it, and the player's choice beats both", () => {
    applyWindowTone([64, 0, 0]);
    expect(windowColor()).toBe("#400000");
    Object.assign(ctx.playerOptions, { windowColor: "#16381f", windowOpacity: 30 });
    applyWindowTone([0, 0, 64]);
    expect([windowColor(), vars["--win-op"], vars["--own-op"]]).toEqual(["#16381f", "0.3", "30%"]);
    expect(classes.has("see-through")).toBe(true);
    ctx.playerOptions = {};
    applyWindowTone(null);
    expect(windowColor()).toBe("#102030");
    expect(classes.has("see-through")).toBe(false);
  });
});

describe("a map where nobody runs", () => {
  it("stops every way of running", () => {
    ctx.Input = { pressed: () => true } as any;
    for (const dashMode of ["hold", "always", "toggle"]) {
      Object.assign(ctx, { playerOptions: { dashMode }, dashLatch: true, map: {} });
      expect(wantsDash(), dashMode).toBe(true);
      ctx.map = { noRunning: true } as any;
      expect(wantsDash(), dashMode).toBe(false);
    }
  });
});
