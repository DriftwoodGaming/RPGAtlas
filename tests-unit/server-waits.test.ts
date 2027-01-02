/* RPGAtlas — tests-unit/server-waits.test.ts
   Timed event commands on a SERVER. Shake, flash, tint, scroll, picture moves
   and animations are timed by the renderer in a browser; a Beacon zone renders
   nothing, so a command that waited for one held its player for good. Here each
   finishes after its authored duration, on a clock of its own, and a player who
   leaves (or a room that closes) mid-wait leaves nothing behind.

   Also here: what an event with no player of its own (autorun, parallel) does
   when it needs a screen. Everyone on the map gets the message.

   Real zone + real interpreter, manual ticks, no sockets: the fast pool.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Zone, type ZoneOutbox } from "../server/src/core/zone";
import { createZoneEventRuntime, engineDefaultWorld } from "../server/src/node/engine-zone";
import { DEFAULT_WORLD_LIMITS } from "../server/src/core/config";
import { decodeServerMessage } from "../src/shared/net/protocol";

const world = engineDefaultWorld as any;
const flush = () => new Promise((r) => setTimeout(r, 0));
const page = (commands: any[], o: any = {}) => ({
  trigger: "action", moveType: "fixed", priority: "same", through: false, dir: 0, cond: {}, commands, ...o,
});
const sw = (id: number) => ({ t: "switch", id, val: true });
const say = (text: string) => ({ t: "text", text });
const on = (id: number) => !!world.g.switches[id];

let zone: Zone | null = null;
let sends: Array<{ pid: number; frame: string }> = [];

/** A zone whose events are `{ id: pages }`, event N on tile (N*2, 5). */
function mkZone(events: Record<number, any[]>, onTransfer?: (pid: number) => void, extra: any = {}): Zone {
  sends = [];
  const outbox: ZoneOutbox = {
    send: (pid, frame) => { sends.push({ pid, frame }); },
    sendMany: (pids, frame) => { for (const pid of pids) sends.push({ pid, frame }); },
    transferOut: (pid) => { if (onTransfer) onTransfer(pid); },
    sharedSet: () => {},
    recordPatch: () => {},
  };
  const project = {
    system: { startMapId: 1, startX: 1, startY: 1, startDir: "down" },
    maps: [{
      id: 1, width: 20, height: 20, layers: { ground: new Array(400).fill(1) },
      events: Object.entries(events).map(([id, pages]) => ({ id: Number(id), name: "ev" + id, x: Number(id) * 2, y: 5, pages })),
    }],
    animations: [{ id: 1, name: "Spark", items: [{ at: 10, type: "shake", duration: 20 }] }],
    commonEvents: [], assets: { tiles: {} }, autotiles: [], ...extra,
  };
  zone = new Zone(1, project, outbox, {
    limits: DEFAULT_WORLD_LIMITS, seed: 1, world: engineDefaultWorld, runtimeFactory: createZoneEventRuntime,
  });
  return zone;
}
/** Player `pid` stands south of event `id` and presses OK. */
function act(pid: number, id: number): void {
  if (!world.roster.players.has(pid)) zone!.admit(pid, "P" + pid, "", id * 2, 6, 3, false);
  zone!.frame(pid, { t: "input", seq: 1, intent: { k: "act" } });
}
async function step(n: number): Promise<void> {
  for (let i = 0; i < n; i++) { zone!.tick(); await flush(); }
}
/** Ticks until `done()`, or -1 if it is still false after `max`. */
async function ticksUntil(done: () => boolean, max: number): Promise<number> {
  await flush();
  for (let n = 0; n <= max; n++) {
    if (done()) return n;
    await step(1);
  }
  return -1;
}
const directives = (pid: number) => sends
  .filter((s) => s.pid === pid)
  .map((s) => decodeServerMessage(s.frame))
  .filter((r: any) => r.ok && r.msg.t === "directive")
  .map((r: any) => r.msg);
function expectNothingRunning(): void {
  expect(world.blocking.size).toBe(0);
  expect(world.tickTimers).toEqual([]);
  expect(world.directives.pending.size).toBe(0);
}

beforeEach(() => {
  world.g.switches = {}; world.g.vars = {}; world.g.selfSw = {}; world.g.pSwitches = {};
  world.g.timeOfDay = 12; world.blocking.clear(); world.tickTimers = []; world.roster.players.clear();
  world.directives.pending.clear(); world.pictures.clear(); world.tick = 0;
  world.tintTween = null; world.scrollTween = null; world.fadeTween = null; world.barsTween = null; world.look = null;
  world.timer = { running: false, frames: 0, common: 0 };
});
afterEach(() => { if (zone) { zone.stop(); zone = null; } });

const pic = { t: "showPic", id: 1, name: "a.png", x: 0, y: 0 };
const tone = [-50, 0, 0, 0];
const CASES: Array<[string, any[], number]> = [
  ["shake", [{ t: "shake", power: 5, speed: 5, duration: 40, wait: true }], 40],
  ["shake (default length)", [{ t: "shake", wait: true }], 30],
  ["flash", [{ t: "flash", color: "#fff", duration: 25, wait: true }], 25],
  ["tint", [{ t: "tint", tone, frames: 35, wait: true }], 35],
  ["scrollMap (waits by default)", [{ t: "scrollMap", dir: "right", distance: 3, speed: 4 }], 48],
  ["movePic", [pic, { t: "movePic", id: 1, x: 90, y: 0, frames: 30, wait: true }], 30],
  ["tintPic", [pic, { t: "tintPic", id: 1, tone, frames: 20, wait: true }], 20],
  ["playAnim (waits by default)", [{ t: "playAnim", animationId: 1, target: "this" }], 30],
  ["balloon", [{ t: "balloon", target: "this", balloonId: 1, wait: true }], 64],
  ["cameraZoom", [{ t: "cameraZoom", zoom: 2, frames: 20 }], 20],
  ["openEvent (waits by default)", [{ t: "openEvent", way: "open", ticks: 25 }], 25],
  ["fadeOut (waits by default)", [{ t: "fadeOut", frames: 25 }], 25],
  ["fadeIn (waits by default)", [{ t: "fadeIn", frames: 15 }], 15],
  ["bars", [{ t: "bars", show: true, frames: 20, wait: true }], 20],
  ["banner", [{ t: "banner", title: "Chapter 1", frames: 40, wait: true }], 40],
  ["camera (waits by default)", [{ t: "camera", to: "spot", x: 3, y: 3, frames: 30 }], 30],
];

describe("timed commands finish on a server", () => {
  it.each(CASES)("%s waits its authored duration, then the event carries on", async (_name, commands, ticks) => {
    mkZone({ 2: [page([...commands, sw(1)])] });
    act(9, 2);
    expect(await ticksUntil(() => on(1), 120)).toBe(ticks);
    expectNothingRunning();
  });

  it.each([
    ["shake", { t: "shake", duration: 40 }],
    ["flash", { t: "flash", duration: 40 }],
    ["tint", { t: "tint", tone, frames: 40 }],
    ["tint with no duration", { t: "tint", tone, frames: 0, wait: true }],
    ["scrollMap", { t: "scrollMap", dir: "right", distance: 3, wait: false }],
    ["playAnim", { t: "playAnim", animationId: 1, target: "this", wait: false }],
    ["openEvent", { t: "openEvent", way: "open", wait: false }],
    ["fadeOut", { t: "fadeOut", wait: false }],
    ["fadeIn at once", { t: "fadeIn", frames: 0 }],
    ["bars", { t: "bars", show: true }],
    ["banner", { t: "banner", title: "Chapter 1" }],
    ["camera", { t: "camera", to: "player", wait: false }],
    ["waitKey, which nobody can answer here", { t: "waitKey" }],
    ["waitMove with nobody walking", { t: "waitMove", target: "all" }],
    ["fadeAudio", { t: "fadeAudio", what: "all" }],
    ["openMenu", { t: "openMenu" }],
    ["openEvent of an event that isn't there", { t: "openEvent", eventId: 77, way: "open", ticks: 1, wait: false }],
    ["playAnim, unknown animation", { t: "playAnim", animationId: 99, target: "this" }],
  ])("%s without a wait does not pause the event", async (_name, command) => {
    mkZone({ 2: [page([command, sw(1)])] });
    act(9, 2);
    await flush();
    expect(on(1)).toBe(true);
    expectNothingRunning();
  });

  it("keeps time when the host runs several ticks at once to catch up", async () => {
    mkZone({ 2: [page([{ t: "shake", duration: 40, wait: true }, sw(1)])] });
    act(9, 2);
    await flush();
    for (let i = 0; i < 39; i++) zone!.tick();
    await flush();
    expect(on(1)).toBe(false);
    zone!.tick();
    await flush();
    expect(on(1)).toBe(true);
  });

  it.each([
    ["shake", { t: "shake", wait: true }, "duration"],
    ["flash", { t: "flash", wait: true }, "duration"],
    ["tint", { t: "tint", tone, wait: true }, "frames"],
  ])("overlapping %s effects each keep their own time", async (_name, base: any, key) => {
    // Player 9's event runs beside parallel events, one shorter, one longer.
    const once = (ms: number, id: number) => [
      page([{ ...base, [key]: ms }, sw(id), { t: "selfsw", key: "A", val: true }], { trigger: "parallel" }),
      page([], { cond: { selfSw: "A" } }),
    ];
    mkZone({ 2: [page([{ ...base, [key]: 40 }, sw(1)])], 4: once(10, 2), 6: once(90, 3) });
    act(9, 2);
    await flush();
    const at: Record<number, number> = {};
    for (let n = 1; n <= 100; n++) {
      await step(1);
      for (const id of [1, 2, 3]) if (on(id) && !at[id]) at[id] = n;
    }
    // The parallels start on the first tick, so they count from there.
    expect(at).toEqual({ 1: 40, 2: 11, 3: 91 });
  });
});

describe("leaving mid-wait leaves nothing running", () => {
  const WAITS: Array<[string, any]> = [
    ["shake", { t: "shake", duration: 600, wait: true }],
    ["wait", { t: "wait", frames: 600 }],
    ["cameraZoom", { t: "cameraZoom", zoom: 2, frames: 600 }],
  ];

  it.each(WAITS)("a player who disconnects during %s: the event finishes at once and frees the room", async (_name, wait) => {
    mkZone({ 2: [page([wait, say("anyone?"), { t: "choices", options: ["a", "b"], branches: [[sw(2)], []] }, sw(1)])], 4: [page([sw(3)])] });
    act(9, 2);
    await step(5);
    zone!.remove(9, true);
    await step(2);
    // The rest still applies to the shared world, as it does when a player
    // leaves during a message; with nobody to ask, questions take their default.
    expect([on(1), on(2)]).toEqual([true, true]);
    expect(directives(9)).toEqual([]);
    expectNothingRunning();
    act(8, 4); // a blocked room would ignore this
    await flush();
    expect(on(3)).toBe(true);
  });

  it("an endless event stops once its player is gone", async () => {
    mkZone({ 2: [page([{ t: "loop", body: [{ t: "flash", duration: 10, wait: true }, { t: "wait", frames: 5 }] }])] });
    act(9, 2);
    await step(5);
    zone!.remove(9, true);
    await step(3);
    expectNothingRunning();
  });

  it("commands after Transfer Player still run, and a message there cannot hang the map", async () => {
    mkZone({ 2: [page([{ t: "transfer", mapId: 7, x: 1, y: 1 }, { t: "tint", tone, frames: 60, wait: true }, say("bye"), sw(1)])] },
      (pid) => zone!.remove(pid, true));
    act(9, 2);
    await step(3);
    expect(on(1)).toBe(true);
    expectNothingRunning();
  });

  it("a room that closes mid-wait runs nothing more", async () => {
    mkZone({
      2: [page([{ t: "shake", duration: 600, wait: true }, sw(1)])],
      4: [page([{ t: "tint", tone, frames: 600, wait: true }, sw(2)], { trigger: "parallel" })],
    });
    act(9, 2);
    await step(5);
    zone!.stop();
    zone = null;
    await flush();
    expect([on(1), on(2)]).toEqual([false, false]);
    expectNothingRunning();
  });

  it("a room that closes during a message runs nothing more, and the next one starts clean", async () => {
    mkZone({ 2: [page([say("hello"), sw(1)])] });
    act(9, 2);
    await flush();
    expect(directives(9)).toHaveLength(1);
    zone!.stop();
    mkZone({ 2: [page([sw(2)])] });
    act(9, 2);
    await flush();
    expect([on(1), on(2)]).toEqual([false, true]);
    expectNothingRunning();
  });
});

describe("messages from events that belong to nobody reach everyone on the map", () => {
  /** An autorun that runs once: `commands`, then switch 1. */
  const intro = (commands: any[]) => [
    page([...commands, sw(1), { t: "selfsw", key: "A", val: true }], { trigger: "auto" }),
    page([], { cond: { selfSw: "A" } }),
  ];
  const join = (pid: number, id = 4) => zone!.admit(pid, "P" + pid, "", id * 2, 6, 3, false);
  const heard = (pid: number) => directives(pid).map((m) => m.directive.text);
  async function reply(pid: number, value: any = { kind: "message", done: true }): Promise<void> {
    zone!.frame(pid, { t: "reply", id: directives(pid).pop().id, value });
    await flush();
  }

  it("a message brings its auto-shrink settings along, and an older one has none", async () => {
    mkZone({ 2: intro([{ ...say("Small"), shrinkWidth: true, shrinkHeight: true }, say("Full size")]) });
    join(8);
    await step(2);
    await reply(8);
    await step(2);
    expect(directives(8).map((m) => m.directive)).toEqual([
      { kind: "message", text: "Small", shrinkWidth: true, shrinkHeight: true },
      { kind: "message", text: "Full size" },
    ]);
  });

  it("everyone sees an autorun message, and the event goes on once all have closed it", async () => {
    mkZone({ 2: intro([say("Welcome"), say("Have fun")]), 4: [page([sw(3)])] });
    join(8); join(9, 6);
    await step(2);
    expect([heard(8), heard(9)]).toEqual([["Welcome"], ["Welcome"]]);
    await reply(8);
    expect(heard(8)).toEqual(["Welcome"]); // 9 is still reading
    await reply(9);
    expect([heard(8), heard(9)]).toEqual([["Welcome", "Have fun"], ["Welcome", "Have fun"]]);
    await reply(8); await reply(9);
    expect(on(1)).toBe(true);
    await step(1);
    act(8, 4); // this used to be blocked for good
    await flush();
    expect(on(3)).toBe(true);
  });

  it("a player who is away holds the event for 30 seconds at most", async () => {
    mkZone({ 2: intro([say("Welcome")]) });
    join(8); join(9, 6);
    await step(1);
    await reply(8);
    for (let i = 0; i < 1799; i++) zone!.tick();
    await flush();
    expect(on(1)).toBe(false);
    zone!.tick();
    await flush();
    expect(on(1)).toBe(true);
  });

  it("nobody waits for a player who leaves", async () => {
    mkZone({ 2: intro([say("Welcome")]) });
    join(8); join(9, 6);
    await step(1);
    await reply(8);
    zone!.remove(9, true);
    await flush();
    expect(on(1)).toBe(true);
  });

  it("a question goes to everyone and the first answer counts", async () => {
    mkZone({ 2: intro([{ t: "choices", options: ["a", "b", "c"], branches: [[sw(11)], [sw(12)], [sw(13)]] }]) });
    join(7, 5); join(8); join(9, 6);
    await step(1);
    zone!.remove(7, true); // leaving is not an answer
    await flush();
    await reply(9, { kind: "choices", choice: 2 });
    await reply(8, { kind: "choices", choice: 1 });
    expect([on(11), on(12), on(13)]).toEqual([false, false, true]);
  });

  it("on an empty map the message waits for the first player to arrive", async () => {
    mkZone({ 2: intro([say("Welcome")]) });
    await step(20);
    expect(on(1)).toBe(false);
    join(8);
    await step(2);
    expect(heard(8)).toEqual(["Welcome"]);
    await reply(8);
    expect(on(1)).toBe(true);
  });

  it("a room that closes while its map is empty leaves nothing running", async () => {
    mkZone({ 2: intro([say("Welcome")]) });
    await step(5);
    zone!.stop();
    zone = null;
    await flush();
    expect(on(1)).toBe(false);
    expectNothingRunning();
  });

  it("\"Show to: Everyone\" sends each player one copy, not two", async () => {
    mkZone({ 2: intro([{ ...say("Welcome"), to: "all" }]) });
    join(8); join(9, 6);
    await step(1);
    expect([heard(8), heard(9)]).toEqual([["Welcome"], ["Welcome"]]);
  });

  it("parallel events, autorun common events and dialogues do the same", async () => {
    mkZone(
      { 2: [page([say("parallel")], { trigger: "parallel" })] },
      undefined,
      {
        dialogues: [{ id: 1, startNodeId: 1, speakers: [], nodes: [{ id: 1, kind: "line", text: "dialogue", nextId: 0 }] }],
        commonEvents: [{ id: 1, name: "c", trigger: "auto", commands: [say("common"), { t: "dialogue", dialogueId: 1 }] }],
      },
    );
    join(8); join(9, 6);
    await step(1);
    for (const pid of [8, 9]) expect(heard(pid).sort()).toEqual(["common", "parallel"]);
    for (const pid of [8, 9])
      for (const d of directives(pid)) zone!.frame(pid, { t: "reply", id: d.id, value: { kind: "message", done: true } });
    await flush();
    for (const pid of [8, 9]) expect(heard(pid)).toContain("dialogue");
  });

  it("a message from a player's own event still goes to that player only", async () => {
    mkZone({ 4: [page([say("just you")])] });
    join(9, 6);
    act(8, 4);
    await flush();
    expect([heard(8), heard(9)]).toEqual([["just you"], []]);
  });
});

describe("Start Timer counts down on a server", () => {
  const timer = { t: "timer", op: "start", seconds: 1, common: 1 };
  const onZero = (commands: any[]) => ({ commonEvents: [{ id: 1, name: "time's up", trigger: "none", commands }] });

  it("runs its common event when the time is up, once", async () => {
    mkZone({ 2: [page([timer, sw(1)])] }, undefined, onZero([{ t: "var", id: 1, op: "add", val: 1 }]));
    act(9, 2);
    await flush();
    expect(on(1)).toBe(true); // starting it does not pause the event
    await step(59);
    expect(world.g.vars[1] || 0).toBe(0);
    await step(1);
    expect(world.g.vars[1]).toBe(1);
    await step(70);
    expect(world.g.vars[1]).toBe(1);
  });

  it("Stop Timer stops it", async () => {
    mkZone({ 2: [page([timer])], 4: [page([{ t: "timer", op: "stop" }])] }, undefined, onZero([sw(1)]));
    act(9, 2);
    await step(30);
    act(8, 4);
    await step(60);
    expect(on(1)).toBe(false);
  });

  it("keeps going when the player who started it leaves", async () => {
    mkZone({ 2: [page([timer])] }, undefined, onZero([sw(1)]));
    act(9, 2);
    await step(10);
    zone!.remove(9, true);
    await step(50);
    expect(on(1)).toBe(true);
  });

  it("running out during someone's event waits for that event, and is not lost", async () => {
    mkZone({ 2: [page([timer])], 4: [page([{ t: "wait", frames: 80 }, sw(2)])] }, undefined, onZero([sw(1)]));
    act(9, 2);
    await flush();
    act(8, 4);
    await step(79);
    expect([on(1), on(2)]).toEqual([false, false]);
    await step(3);
    expect([on(1), on(2)]).toEqual([true, true]);
  });

  it("its message reaches everyone on the map", async () => {
    mkZone({ 2: [page([timer])] }, undefined, onZero([say("Time's up!")]));
    act(9, 2); act(8, 4);
    await step(61);
    expect([8, 9].map((pid) => directives(pid).map((m) => m.directive.text))).toEqual([["Time's up!"], ["Time's up!"]]);
  });

  it("a room that closes takes its timer with it", async () => {
    mkZone({ 2: [page([timer])] }, undefined, onZero([sw(1)]));
    act(9, 2);
    await step(10);
    zone!.stop();
    mkZone({ 2: [page([])] }, undefined, onZero([sw(1)]));
    await step(70);
    expect(on(1)).toBe(false);
  });
});
