/* RPGAtlas — tests-unit/scene-commands.test.ts
   The commands that stage a scene, and their small helpers, run by the real
   interpreter: fades, bars, the camera, Exit Event, loops that count, reckoning,
   HP, places, and what a saved game keeps of them. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import "../src/engine/net/headless-env.js";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Interp, initInterpServices } from "../src/engine/interpreter/interp";
import { registerBuiltinCommands } from "../src/engine/interpreter/commands/index";
import { G } from "../src/engine/state/game-state";
import { ctx } from "../src/engine/state/engine-context";
import { defaultWorld } from "../src/engine/state/default-world";
import {
  cameraFocus, clearCover, resetScroll, restorePresentation, serializePresentation, updatePresentation,
} from "../src/engine/scenes/presentation-runtime";

const g = G as any, c = ctx as any, world = defaultWorld as any;
let calls: any[] = [], frames = 0;
const who = (id: number, x: number, y: number) => ({ ev: { id, pages: [] }, x, y, rx: x, ry: y, dir: 0 });
const run = (list: any[], ev: any = c.evRTs[0]) => new Interp(ev).runList(list);
const sw = (id: number) => ({ t: "switch", id, val: true });

beforeAll(() => {
  registerBuiltinCommands();
  const hear = (name: string) => (...args: any[]) => { calls.push([name, ...args]); };
  initInterpServices({
    ctx: c, // one frame of the game
    frameWait: () => new Promise<void>((r) => { frames++; updatePresentation(); setImmediate(r); }),
    waitFrames: async (n: number) => { for (let i = 0; i < n; i++) { frames++; updatePresentation(); } },
    refreshAllPages: hear("pages"), evaluateQuestFailures: () => {}, syncFollowers: () => {}, refreshPlayerCharset: hear("look"),
    eventRuntimeById: (id: any) => c.evRTs.find((rt: any) => rt.ev.id === Number(id)),
    clamp: (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), param: (a: any, k: string) => a.stats[k],
    requestGameOver: hear("gameover"), showBanner: hear("banner"), waitForOk: hear("ok"), openMenu: hear("menu"), autosaveNow: hear("autosave"), saveLoadMenu: hear("slots"),
    ownedCount: (kind: string, id: number) => (kind === "item" && id === 3 ? 7 : 0), playTime: () => 90.5, mpOnline: () => false,
    proj: { commonEvents: [] },
  });
});
beforeEach(() => {
  calls = []; frames = 0;
  c.scene = "map"; c.runEpoch = 0;
  c.evRTs = [who(1, 4, 4), who(2, 10, 6)];
  g.mapId = 1; g.vars = {}; g.switches = {}; g.selfSw = {}; g.gold = 120; g.wallet = { 2: 9 }; g.steps = 33; g.timeOfDay = 7.5; g.hudHidden = false;
  g.player = { x: 2, y: 2, rx: 2, ry: 2, dir: 0 };
  g.party = [1, 2].map((actorId) => ({ actorId, level: 5, hp: 50, mp: 10, exp: 0, tp: 0, stats: { mhp: 80, mmp: 20, atk: 14 } }));
  clearCover(); resetScroll();
});

describe("fades and bars", () => {
  it("go dark, wait for it, stay dark, and come back", async () => {
    await run([{ t: "fadeOut", color: "#ffffff", frames: 20 }]);
    expect([world.fade.level, world.fade.color, frames]).toEqual([1, "#ffffff", 20]);
    await run([{ t: "fadeIn", frames: 10, wait: false }, sw(1)]);
    expect([g.switches[1], frames]).toEqual([true, 20]); // did not wait
    for (let i = 0; i < 10; i++) updatePresentation();
    expect([world.fade.level, world.fadeTween]).toEqual([0, null]);
  });
  it("do not hold up an event in a battle, where the map stands still", async () => {
    c.scene = "battle";
    await run([{ t: "fadeOut" }, sw(1)]);
    expect([g.switches[1], world.fade.level]).toEqual([true, 0]);
  });
  it("are kept by a saved game, which stays as it was without them", async () => {
    expect(serializePresentation()).not.toHaveProperty("fade");
    expect(serializePresentation()).not.toHaveProperty("bars");
    await run([{ t: "fadeOut", color: "#8c1010", frames: 30, wait: false }, { t: "bars", show: true, frames: 0 }]);
    const saved = JSON.parse(JSON.stringify(serializePresentation()));
    clearCover();
    restorePresentation(saved);
    expect([world.fade, world.bars]).toEqual([{ level: 1, color: "#8c1010" }, 1]);
    restorePresentation({});
    expect([world.fade.level, world.bars]).toEqual([0, 0]);
  });
  it("take no color that is none", async () => {
    await run([{ t: "fadeOut", color: "url(x)", frames: 0 }]);
    expect(world.fade.color).toBe("#000000");
  });
});

describe("the camera", () => {
  const at = () => { const f = cameraFocus(g.player.rx, g.player.ry); return [f.rx, f.ry]; };
  it("glides to a place, goes along with an event, and comes back to the player", async () => {
    expect(at()).toEqual([2, 2]);
    await run([{ t: "camera", to: "spot", x: 12, y: 8, frames: 30 }]);
    expect([at(), frames]).toEqual([[12, 8], 30]);
    await run([{ t: "camera", to: 2, frames: 0 }]);
    Object.assign(c.evRTs[1], { rx: 11.5, ry: 6 });
    expect(at()).toEqual([11.5, 6]);
    await run([{ t: "camera", to: "player", frames: 20 }]);
    expect([at(), world.look]).toEqual([[2, 2], null]);
  });
  it("stays where it is when there is no such event", async () => {
    await run([{ t: "camera", to: 99, frames: 10 }]);
    expect([world.look, frames]).toEqual([null, 0]);
  });
});

describe("the flow of an event", () => {
  it("ends at Exit Event, from inside a loop and a branch too", async () => {
    await run([{ t: "loop", body: [{ t: "if", cond: { kind: "gold", cmp: ">=", val: 1 }, then: [sw(1), { t: "exitEvent" }, sw(2)], else: [] }, sw(3)] }, sw(4)]);
    expect(g.switches).toEqual({ 1: true });
  });
  it("repeats as often as the loop says, and Break Loop still ends it", async () => {
    const more = { t: "var", id: 1, op: "add", val: 1 };
    await run([{ t: "loop", times: 4, body: [more] }, { t: "loop", times: 9, body: [more, { t: "breakLoop" }] }]);
    expect(g.vars[1]).toBe(5);
  });
  it("waits for people who walk, not for a route that repeats, and a note does nothing", async () => {
    c.evRTs[1].route = { steps: [], repeat: false };
    const going = run([{ t: "note", text: "x" }, { t: "waitMove", target: "all" }, sw(1)]);
    await new Promise((r) => setTimeout(r, 5));
    expect(g.switches).toEqual({});
    c.evRTs[1].route = null;
    await going;
    c.evRTs[1].route = { steps: [], repeat: true };
    await run([{ t: "waitMove", target: 2 }, { t: "waitKey" }, sw(2)]);
    expect([g.switches, calls.filter((x) => x[0] === "ok").length]).toEqual([{ 1: true, 2: true }, 1]);
  }, 5000);
});

describe("numbers", () => {
  const reckon = async (now: number, cmd: any) => { g.vars = { 1: now, 2: 3 }; await run([{ t: "var", id: 1, ...cmd }]); return g.vars[1]; };
  it("are reckoned in whole numbers, with a number or another variable", async () => {
    expect(await reckon(7, { op: "mul", val: 3 })).toBe(21);
    expect(await reckon(7, { op: "div", val: 2 })).toBe(3);
    expect(await reckon(7, { op: "mod", valVarId: 2 })).toBe(1);
    expect(await reckon(7, { op: "div", val: 0 })).toBe(7);
    expect(await reckon(7, { op: "set", valVarId: 2 })).toBe(3);
  });
  it("of the game can be read into a variable", async () => {
    const data = async (more: any) => { await run([{ t: "getData", varId: 9, ...more }]); return g.vars[9]; };
    expect(await data({ what: "gold" })).toBe(120);
    expect(await data({ what: "gold", currencyId: 2 })).toBe(9);
    expect(await data({ what: "item", kind: "item", id: 3 })).toBe(7);
    expect(await data({ what: "hero", actorId: 2, stat: "level" })).toBe(5);
    expect(await data({ what: "hero", actorId: 2, stat: "atk" })).toBe(14);
    expect(await data({ what: "hero", actorId: 8, stat: "atk" })).toBe(0);
    expect(await data({ what: "playTime" })).toBe(90);
    expect(await data({ what: "hour" })).toBe(7);
    expect(await data({ what: "eventX", eventId: 2 })).toBe(10);
    expect(await data({ what: "eventY" })).toBe(4); // this event
    expect(await data({ what: "partySize" })).toBe(2);
  });
});

describe("heroes", () => {
  const hp = () => g.party.map((a: any) => a.hp);
  it("lose and get HP, one or all, and fall only where that is allowed", async () => {
    await run([{ t: "changeHp", actorId: 2, op: "sub", value: 20 }]);
    expect(hp()).toEqual([50, 30]);
    await run([{ t: "changeHp", actorId: 0, op: "sub", value: 999 }]);
    expect(hp()).toEqual([1, 1]);
    g.vars[4] = 500;
    await run([{ t: "changeHp", actorId: 1, op: "add", value: 0, valVarId: 4 }]);
    expect(hp()).toEqual([80, 1]);
    await run([{ t: "changeHp", actorId: 2, op: "sub", value: 5, allowKo: true }]);
    expect([hp(), calls]).toEqual([[80, 0], []]);
    await run([{ t: "changeHp", actorId: 0, op: "add", value: 5 }]);
    expect(hp()).toEqual([80, 0]); // who has fallen stays down
    await run([{ t: "changeHp", actorId: 0, op: "sub", value: 999, allowKo: true }]);
    expect(calls.map((x) => x[0])).toEqual(["gameover"]);
  });
  it("change who walks in front", async () => {
    await run([{ t: "partyLead", actorId: 2 }, { t: "partyLead", actorId: 7 }]);
    expect(g.party.map((a: any) => a.actorId)).toEqual([2, 1]);
  });
});

describe("events", () => {
  it("turn to somebody, are put somewhere, and change places", async () => {
    await run([{ t: "face", target: "this", toward: 2 }, { t: "face", target: "player", toward: "this" }]);
    expect([c.evRTs[0].dir, g.player.dir]).toEqual([2, 0]);
    g.vars = { 5: 12, 6: 3 };
    await run([{ t: "eventPlace", eventId: 2, x: 5, y: 6, byVar: true, dir: 3 }]);
    expect([c.evRTs[1].x, c.evRTs[1].ry, c.evRTs[1].dir]).toEqual([12, 3, 3]);
    await run([{ t: "eventPlace", eventId: 0, swapId: 2 }]);
    expect(c.evRTs.map((e: any) => [e.x, e.y])).toEqual([[12, 3], [4, 4]]);
  });
  it("go away and come back", async () => {
    await run([{ t: "erase", eventId: 2 }]);
    expect([c.evRTs[0].erased, c.evRTs[1].erased]).toEqual([undefined, true]);
    await run([{ t: "unerase", eventId: 2 }, { t: "selfsw", eventId: 2, key: "B", val: true }, { t: "selfsw", key: "A", val: true }]);
    expect(c.evRTs[1].erased).toBe(false);
    expect(g.selfSw).toEqual({ "1:2:B": true, "1:1:A": true });
  });
});

it("menus open on the map only", async () => {
  const list = [{ t: "openMenu" }, { t: "openLoad" }, { t: "autosave" }, { t: "hud", show: false }, { t: "banner", title: "", at: "top", frames: 60 }];
  await run(list);
  expect(calls.map((x) => x[0])).toEqual(["menu", "slots", "autosave", "banner"]);
  expect(g.hudHidden).toBe(true);
  calls = []; c.scene = "battle";
  await run(list.slice(0, 3));
  expect(calls).toEqual([]);
});
