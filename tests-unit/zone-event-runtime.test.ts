/* RPGAtlas — tests-unit/zone-event-runtime.test.ts
   Project Beacon MP8·B (item 1, D-8-0): the per-zone ENGINE event runtime,
   proven end-to-end against the REAL interpreter registry. No golden covers a
   server event runtime (the roadmap hand-off says so), so correctness rests
   here: a Zone is built with the engine runtime attached (adopting the engine
   defaultWorld), driven by manual 60 Hz ticks, and the world effects are
   asserted on the zone outbox — world switches/vars fan out via sharedSet,
   per-player switches via recordPatch, transfers via transferOut, and modal
   commands (Show Message) through the directive broker. Autorun, parallel,
   action-button and touch triggers, and authored NPC move routes all run.

   Headless + deterministic (manual ticks, seeded RNG, no sockets/DOM): stays in
   the fast parallel pool. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Zone, type ZoneOutbox } from "../server/src/core/zone";
import { createZoneEventRuntime, engineDefaultWorld } from "../server/src/node/engine-zone";
import { DEFAULT_WORLD_LIMITS } from "../server/src/core/config";
import { decodeServerMessage, type ClientMessage } from "../src/shared/net/protocol";
import { evaluateQuestFailures, Quests, skillBlocked } from "../src/engine/state/game-state";
import { MAX_RUN_FAILURES } from "../src/engine/net/server-interp";
import { CHASE_REST } from "../src/shared/chase";
import { RA } from "../src/shared/deps";

/* ── project + event builders ────────────────────────────────────────────── */

const ground = (id: number, w: number, h: number) => ({
  id, width: w, height: h, layers: { ground: new Array(w * h).fill(1) },
});
function makeProject(events: any[]): any {
  return {
    system: { startMapId: 1, startX: 1, startY: 1, startDir: "down" },
    maps: [{ ...ground(1, 20, 20), events }, { ...ground(7, 8, 8), events: [] }],
    commonEvents: [],
    assets: { tiles: {} },
    autotiles: [],
  };
}
const ev = (id: number, x: number, y: number, pages: any[]) => ({ id, name: "ev" + id, x, y, pages });
const page = (o: any) => ({
  trigger: "action", moveType: "fixed", priority: "same", through: false,
  dir: 0, cond: {}, commands: [], ...o,
});

/* ── capturing outbox ───────────────────────────────────────────────────── */

interface Captured {
  outbox: ZoneOutbox;
  sends: Array<{ pid: number; frame: string }>;
  shared: Array<[string, any]>;
  transfers: Array<{ pid: number; mapId: number; x: number; y: number; dir: number }>;
  patches: Array<{ pid: number; patch: Record<string, any> }>;
}
function makeOutbox(): Captured {
  const sends: Captured["sends"] = [];
  const shared: Captured["shared"] = [];
  const transfers: Captured["transfers"] = [];
  const patches: Captured["patches"] = [];
  const outbox: ZoneOutbox = {
    send: (pid, frame) => sends.push({ pid, frame }),
    sendMany: (pids, frame) => { for (const pid of pids) sends.push({ pid, frame }); },
    transferOut: (pid, mapId, x, y, dir) => transfers.push({ pid, mapId, x, y, dir }),
    sharedSet: (key, value) => shared.push([key, value]),
    recordPatch: (pid, patch) => patches.push({ pid, patch }),
  };
  return { outbox, sends, shared, transfers, patches };
}
function directivesTo(cap: Captured, pid: number): any[] {
  return cap.sends
    .filter((s) => s.pid === pid)
    .map((s) => decodeServerMessage(s.frame))
    .filter((r): r is { ok: true; msg: any } => r.ok)
    .map((r) => r.msg)
    .filter((m) => m.t === "directive");
}

/* ── harness: reset the shared engine defaultWorld between tests ─────────── */

const flush = () => new Promise((r) => setTimeout(r, 0));

function resetWorld(): void {
  const w = engineDefaultWorld as any;
  w.g.switches = {}; w.g.vars = {}; w.g.selfSw = {}; w.g.pSwitches = {};
  w.g.timeOfDay = 12; w.g.mapId = 0; w.g.player = null; w.g.quests = {};
  w.blocking.clear(); w.tickTimers = []; w.roster.players.clear();
  w.parallels.clear(); w.commonParallels.clear();
  w.tick = 0; w.evRTs = []; w.map = null;
  w.directives.pending.clear(); w.directives.nextId = 1;
}

let zone: Zone | null = null;
function mkZone(project: any): { zone: Zone; cap: Captured } {
  const cap = makeOutbox();
  zone = new Zone(1, project, cap.outbox, {
    limits: DEFAULT_WORLD_LIMITS,
    seed: 12345,
    world: engineDefaultWorld,
    runtimeFactory: createZoneEventRuntime,
  });
  return { zone, cap };
}
async function step(n: number): Promise<void> {
  for (let i = 0; i < n; i++) { (zone as Zone).tick(); await flush(); }
}
const input = (intent: any, seq = 1): ClientMessage => ({ t: "input", seq, intent });

beforeEach(() => resetWorld());
afterEach(() => { if (zone) { zone.stop(); zone = null; } });

/* ── the tests ───────────────────────────────────────────────────────────── */

describe("per-zone engine event runtime (D-8-0)", () => {
  it("adopts the engine defaultWorld and rejects a foreign world", () => {
    // The interpreter reads through the MP1 compat shim (one zone per process).
    expect(() =>
      createZoneEventRuntime({
        world: {} as any, mapId: 1,
        collision: { width: 0, height: 0, loopH: false, loopV: false, pass: new Uint8Array(0) },
        outbox: { transferOut() {}, sharedSet() {}, recordPatch() {} },
      }),
    ).toThrow(/defaultWorld/);
  });

  it("autorun flips a WORLD switch → sharedSet, and a self-switch stays zone-local", async () => {
    const project = makeProject([
      ev(1, 2, 2, [
        page({ trigger: "auto", commands: [{ t: "switch", id: 5, val: true }, { t: "selfsw", key: "A", val: true }] }),
        page({ cond: { selfSw: "A" }, trigger: "action" }), // one-shot: page 2 is inert
      ]),
    ]);
    const { zone: z, cap } = mkZone(project);
    await step(3);
    // world switch fanned out (+ persisted via the WorldSnapshot upstream)…
    expect(cap.shared).toContainEqual(["switch:5", true]);
    // …but the self-switch is zone-local: it never fans out, and it rides the
    // ZoneSnapshot instead.
    expect(cap.shared.find(([k]) => k.startsWith("selfsw") || k.includes("A"))).toBeUndefined();
    expect(z.snapshot().selfSw["1:1:A"]).toBe(true);
    expect((engineDefaultWorld as any).g.switches[5]).toBe(true);
  });

  it("action button on an NPC runs its event → a Show Message directive reaches the actor", async () => {
    const project = makeProject([
      ev(2, 5, 5, [page({ trigger: "action", commands: [{ t: "text", text: "Welcome, traveler." }] })]),
    ]);
    const { zone: z, cap } = mkZone(project);
    z.admit(9, "Ada", "", 5, 6, 3, false); // stands south of the sign, facing up
    z.frame(9, input({ k: "act" }));
    await flush();
    const dirs = directivesTo(cap, 9);
    expect(dirs.length).toBe(1);
    expect(dirs[0].directive.kind).toBe("message");
    expect(dirs[0].directive.text).toBe("Welcome, traveler.");
  });

  it("a parallel event writes a WORLD variable → sharedSet", async () => {
    const project = makeProject([
      ev(4, 3, 3, [page({ trigger: "parallel", commands: [{ t: "var", id: 1, op: "set", val: 42 }, { t: "wait", frames: 5 }] })]),
    ]);
    const { cap } = mkZone(project);
    await step(3);
    expect(cap.shared).toContainEqual(["var:1", 42]);
  });

  it("a transfer command re-homes the acting player → transferOut", async () => {
    const project = makeProject([
      ev(5, 8, 5, [page({ trigger: "action", commands: [{ t: "transfer", mapId: 7, x: 2, y: 2, dir: 0 }] })]),
    ]);
    const { zone: z, cap } = mkZone(project);
    z.admit(4, "Bo", "", 8, 6, 3, false);
    z.frame(4, input({ k: "act" }));
    await flush();
    expect(cap.transfers).toContainEqual({ pid: 4, mapId: 7, x: 2, y: 2, dir: 0 });
  });

  it("a chaser walks up to the nearest player, runs its event once, and then rests", async () => {
    const { zone: z, cap } = mkZone(makeProject([
      ev(3, 9, 5, [page({ trigger: "touch", moveType: "chase", commands: [{ t: "var", id: 4, op: "add", val: 1 }] })]),
    ]));
    z.admit(9, "Ada", "", 5, 5, 0, false);
    // setTimeout is slow on Windows, and this takes hundreds of ticks.
    const go = async (n: number) => { for (let k = 0; k < n; k++) { z.tick(); await new Promise((r) => setImmediate(r)); } };
    const caught = () => cap.shared.filter(([key]) => key.includes("4")).length;
    await go(30);
    expect(caught()).toBe(0); // it has to walk there first
    await go(170);
    const rt = (engineDefaultWorld as any).evRTs.find((r: any) => r.ev.id === 3);
    expect([rt.x, rt.y]).toEqual([6, 5]);
    expect((engineDefaultWorld as any).g.vars[4]).toBe(1);
    expect(caught()).toBe(1);
    // Still beside the player, so it tries again, but never sooner than its rest allows.
    await go(300);
    expect((engineDefaultWorld as any).g.vars[4]).toBeGreaterThan(1);
    expect((engineDefaultWorld as any).g.vars[4]).toBeLessThanOrEqual(1 + Math.ceil(500 / CHASE_REST));
  });

  it("stepping onto a touch tile sets a PER-PLAYER switch → recordPatch", async () => {
    const project = makeProject([
      ev(3, 7, 7, [page({ trigger: "touch", priority: "below", commands: [{ t: "switch", id: 9, val: true, scope: "player" }] })]),
    ]);
    const { cap } = mkZone(project);
    (zone as Zone).admit(6, "Cy", "", 7, 8, 3, false); // one tile south of the trap
    (zone as Zone).frame(6, input({ k: "move", dir: "up", dir8: 3, run: false }));
    await step(25); // walk north onto the trap, then let the diff propagate
    expect((engineDefaultWorld as any).g.pSwitches[6]?.[9]).toBe(true);
    expect(cap.patches).toContainEqual({ pid: 6, patch: { "pSwitch:9": true } });
    // A per-player switch is NOT world-shared — it never fans out via sharedSet.
    expect(cap.shared.find(([k]) => k === "switch:9")).toBeUndefined();
  });

  it("an authored move route advances an NPC; eventStates + snapshot carry it", async () => {
    const project = makeProject([
      ev(6, 10, 10, [
        page({ trigger: "auto", commands: [{ t: "move", target: "event", steps: ["right"], wait: false }, { t: "selfsw", key: "B", val: true }] }),
        page({ cond: { selfSw: "B" }, trigger: "action" }),
      ]),
    ]);
    const { zone: z } = mkZone(project);
    await step(30); // autorun sets the one-shot route; the step completes
    const states = z.eventStates();
    const wanderer = states.find((e) => e.id === 6);
    expect(wanderer).toBeTruthy();
    expect(wanderer!.x).toBe(11); // walked one tile east
    const snap = z.snapshot();
    const saved = (snap.data.events as any[]).find((e) => e.id === 6);
    expect(saved.x).toBe(11);
  });

  it("restoreData re-applies snapshotted event positions after an eviction", async () => {
    const project = makeProject([ev(6, 10, 10, [page({ trigger: "action" })])]);
    const { zone: z } = mkZone(project);
    z.restore({ selfSw: {}, data: { events: [{ id: 6, x: 14, y: 12, dir: 2, page: 0, erased: false }] } });
    const wanderer = z.eventStates().find((e) => e.id === 6);
    expect(wanderer!.x).toBe(14);
    expect(wanderer!.y).toBe(12);
  });

  it("a runtime-less zone is byte-identical: no events field, no interpreter", () => {
    // A plain player-layer zone (fresh isolated world, no runtimeFactory) never
    // carries an events payload — the MP8·A guarantee.
    const cap = makeOutbox();
    const bare = new Zone(1, makeProject([ev(2, 5, 5, [page({ trigger: "auto", commands: [{ t: "switch", id: 5, val: true }] })])]), cap.outbox, {
      limits: DEFAULT_WORLD_LIMITS,
    });
    bare.admit(1, "Z", "", 1, 1, 0, false);
    bare.tick();
    bare.tick();
    expect(cap.shared).toHaveLength(0); // no interpreter ran
    bare.stop();
  });
});

/* ── quests + broken commands: an event must not take the room down ──────── */

// An operator nothing recognizes makes compareVariable throw: a real throwing
// command, not a stub.
const BROKEN = { t: "if", cond: { kind: "var", id: 1, val: 0, cmp: "??" }, then: [], else: [] };
const say = (text: string) => ({ t: "text", text });

describe("events survive quests and broken commands on the server", () => {
  let errors: ReturnType<typeof vi.spyOn>;
  const rejections: unknown[] = [];
  const onRejection = (e: unknown) => { rejections.push(e); };
  beforeEach(() => {
    rejections.length = 0;
    process.on("unhandledRejection", onRejection);
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    await flush();
    process.off("unhandledRejection", onRejection);
    errors.mockRestore();
    // What killed a room worker: a rejection nobody handled.
    expect(rejections).toEqual([]);
  });

  /** Player 9 presses OK on an action event holding `commands`. */
  async function act(commands: any[], extra: any = {}): Promise<{ zone: Zone; cap: Captured }> {
    const project = { ...makeProject([ev(2, 5, 5, [page({ commands })])]), ...extra };
    const h = mkZone(project);
    h.zone.admit(9, "Ada", "", 5, 6, 3, false);
    h.zone.frame(9, input({ k: "act" }));
    await flush();
    return h;
  }
  const texts = (cap: Captured) => directivesTo(cap, 9).map((m) => m.directive.text);
  function dismissLast(h: { zone: Zone; cap: Captured }): Promise<unknown> {
    const last = directivesTo(h.cap, 9).pop();
    h.zone.frame(9, { t: "reply", id: last.id, value: { kind: "message", done: true } });
    return flush();
  }
  const blocked = () => (engineDefaultWorld as any).blocking.size;

  it("a quest condition reads \"not active\", and the event carries on", async () => {
    const h = await act(
      [
        { t: "if", cond: { kind: "quest", questId: 1, status: "active" }, then: [say("active")], else: [say("not yet")] },
        say("after"),
      ],
      { quests: [{ id: 1, name: "Shells", objectives: [] }] },
    );
    expect(texts(h.cap)).toEqual(["not yet"]);
    await dismissLast(h);
    expect(texts(h.cap)).toEqual(["not yet", "after"]);
    await dismissLast(h);
    expect(blocked()).toBe(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it("quest commands and every quest script call are safe", async () => {
    const h = await act(
      [
        { t: "questStart", questId: 1 },
        { t: "questAdvanceObj", questId: 1, objIndex: 0, amount: 1 },
        { t: "questSetObj", questId: 1, objIndex: 0, value: 1 },
        { t: "questComplete", questId: 1 },
        { t: "questFail", questId: 1 },
        {
          t: "script",
          code: `game.startQuest(1); game.advanceQuestObjective(1, 0, 1); game.setQuestObjective(1, 0, 1);
                 game.completeQuest(1); game.failQuest(1); game.abandonQuest(1);
                 game.setVar(1, game.questStatus(1) + "/" + game.quest(1).status + "/" + game.quest(99));`,
        },
        say("after"),
      ],
      { quests: [{ id: 1, name: "Shells", objectives: [] }] },
    );
    expect(texts(h.cap)).toEqual(["after"]);
    expect((engineDefaultWorld as any).g.vars[1]).toBe("inactive/inactive/null");
    expect(errors).not.toHaveBeenCalled();
  });

  it("a script runs past game.setSwitch and game.setVar", async () => {
    const h = await act([
      { t: "script", code: "game.setSwitch(3, true); game.setVar(4, 7); game.setSwitch(5, true);" },
      say("after"),
    ]);
    const g = (engineDefaultWorld as any).g;
    expect([g.switches[3], g.vars[4], g.switches[5]]).toEqual([true, 7, true]);
    expect(texts(h.cap)).toEqual(["after"]);
    expect(errors).not.toHaveBeenCalled();
  });

  it("script code and commands share one quest stand-in", async () => {
    await act([say("hi")]);
    expect(Quests.status(1)).toBe("inactive");
    expect(evaluateQuestFailures()).toBeUndefined();
  });

  it("sound and music commands are silent, not errors", async () => {
    const h = await act([{ t: "se", name: "chime" }, { t: "music", theme: "town" }, say("after")]);
    expect(texts(h.cap)).toEqual(["after"]);
    expect(errors).not.toHaveBeenCalled();
  });

  it("a throwing command is logged and skipped; the message after it appears and the player is released", async () => {
    const h = await act([BROKEN, say("after")]);
    expect(texts(h.cap)).toEqual(["after"]);
    expect(errors).toHaveBeenCalledTimes(1);
    expect(String(errors.mock.calls[0][0])).toMatch(/map 1.*event 2.*"if"/);
    expect(blocked()).toBe(1);
    await dismissLast(h);
    expect(blocked()).toBe(0);
    // Still a working room: the same event runs again (and is not logged twice).
    h.zone.frame(9, input({ k: "act" }, 2));
    await flush();
    expect(texts(h.cap)).toEqual(["after", "after"]);
    expect(errors).toHaveBeenCalledTimes(1);
  });

  it("a failure outside any command is caught at every run boundary, and players are released", async () => {
    // Not a real array, so seeking the jump's label throws in runList itself,
    // where no command is there to contain it.
    const outside = { length: 1, 0: { t: "jump", name: "nowhere" } };
    const project = makeProject([
      ev(2, 5, 5, [page({ commands: outside })]),
      ev(3, 3, 3, [page({ trigger: "parallel", commands: outside })]),
      ev(4, 8, 7, [page({ commands: [say("still here")] })]),
    ]);
    project.commonEvents = [
      { id: 1, name: "par", trigger: "parallel", commands: outside },
      { id: 2, name: "auto", trigger: "auto", switchId: 1, commands: outside },
    ];
    const { zone: z, cap } = mkZone(project);
    z.admit(9, "Ada", "", 5, 6, 3, false);
    z.frame(9, input({ k: "act" }));
    await flush();
    expect(blocked()).toBe(0);
    await step(3);
    (engineDefaultWorld as any).g.switches[1] = true;
    await step(2);
    (engineDefaultWorld as any).g.switches[1] = false;
    await step(2);
    const where = errors.mock.calls.map((c: unknown[]) => String(c[0]));
    for (const name of ["event 2", "event 3", "common event 1", "common event 2"])
      expect(where).toContain("Event error (map 1, " + name + "):");
    expect(blocked()).toBe(0);
    z.admit(8, "Bo", "", 8, 8, 3, false); // stands south of event 4, facing it
    z.frame(8, input({ k: "act" }));
    await flush();
    expect(directivesTo(cap, 8).map((m) => m.directive.text)).toEqual(["still here"]);
  });

  it("a loop whose way out is broken gives up and releases the player", async () => {
    const h = await act([{ t: "loop", body: [{ t: "if", cond: BROKEN.cond, then: [{ t: "breakLoop" }] }] }]);
    await step(2);
    expect(blocked()).toBe(0);
    expect(errors.mock.calls.length).toBeLessThanOrEqual(MAX_RUN_FAILURES);
    h.zone.frame(9, input({ k: "act" }, 2));
    await flush();
    expect(blocked()).toBe(0);
  });

  it("throwing autorun, parallel and common events leave the zone running", async () => {
    const project = makeProject([
      ev(1, 2, 2, [page({ trigger: "auto", commands: [BROKEN, { t: "switch", id: 1, val: true }, { t: "selfsw", key: "A", val: true }] }), page({ cond: { selfSw: "A" } })]),
      ev(3, 3, 3, [page({ trigger: "parallel", commands: [BROKEN, { t: "var", id: 2, op: "add", val: 1 }] })]),
    ]);
    project.commonEvents = [
      { id: 1, name: "auto", trigger: "auto", switchId: 1, commands: [BROKEN, { t: "switch", id: 1, val: false }, { t: "switch", id: 2, val: true }] },
      { id: 2, name: "par", trigger: "parallel", commands: [BROKEN, { t: "var", id: 3, op: "add", val: 1 }] },
    ];
    const { cap } = mkZone(project);
    await step(30);
    const g = (engineDefaultWorld as any).g;
    expect(cap.shared).toContainEqual(["switch:2", true]);
    expect(g.vars[2]).toBeGreaterThan(1); // re-armed, not run once
    expect(g.vars[3]).toBeGreaterThan(1);
    expect(blocked()).toBe(0);
  });

  it("a granted-skill-type class can be checked without a types list (RA.typeList)", async () => {
    await act([say("hi")], { classes: [{ id: 1, traits: [{ type: "skill", key: "addType:magic", value: 1 }] }], states: [] });
    const hero = { classId: 1, states: [] };
    expect(skillBlocked(hero, { id: 1, type: "phys" })).toBe(true);
    expect(skillBlocked(hero, { id: 2, type: "magic" })).toBe(false);
    // The headless list must stay the one js/data.js ships.
    const source = readFileSync(join(__dirname, "..", "js", "data.js"), "utf8");
    const real = runInNewContext(source.slice(0, source.indexOf("const DataDefaults")) + "\nRA;");
    expect(real).toBeTruthy();
    expect(RA.typeList({}, "skillTypes")).toEqual(JSON.parse(JSON.stringify(real.typeList({}, "skillTypes"))));
  });
});
