/* RPGAtlas — tests-unit/cf-engine-rooms.test.ts
   Co-op battles in Cloudflare friend rooms (docs/cf-room-battles-design.md).
   Durable Objects of one class may share an isolate, so TWO rooms must be able
   to run the engine in ONE process without touching each other. Two layers:

   1. The room engine bundle (server/build-room-engine.mjs): two rooms play
      different games with their battles overlapping, stepped in turn so each
      room's suspended event resumes while the other is mid-fight. Every frame
      each room sends must equal the frames it sends when it plays ALONE. A
      control runs both rooms on one shared engine and shows the leak this
      design exists to prevent.
   2. BeaconRoomDO itself (src/cf/room-do.ts), two objects side by side, on fakes
      for the few Workers APIs it uses.

   Each tick is driven by hand; nothing waits on real time. GPL-3.0-or-later. */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { build } from "esbuild";
import { join } from "node:path";
import { bundleRoomEngine } from "../server/build-room-engine.mjs";
import { DEFAULT_LIMITS } from "../server/src/core/config";
import {
  countScripts,
  isolatedRoomFactory,
  type InstantiateRoomEngine,
  type RoomEngineScope,
} from "../server/src/core/isolated-room";
import type { RoomOutbox, RoomSim } from "../server/src/core/room-world";
import { generateRoomCode } from "../src/shared/net/room-code";

let instantiate: InstantiateRoomEngine;
let BeaconRoomDO: any;

/** Evaluate built JS as a real module (a data: URL keeps Vite from touching it). */
const load = (js: string): Promise<any> =>
  import(/* @vite-ignore */ "data:text/javascript;base64," + Buffer.from(js).toString("base64"));

beforeAll(async () => {
  const engineJs = await bundleRoomEngine();
  ({ instantiateRoomEngine: instantiate } = await load(engineJs));
  // The DO imports the generated engine file; give it the one just built.
  const bundle = await build({
    entryPoints: [join(__dirname, "..", "server", "src", "cf", "room-do.ts")],
    bundle: true, write: false, platform: "neutral", format: "esm", logLevel: "silent",
    plugins: [{
      name: "fresh-room-engine",
      setup(b) {
        b.onResolve({ filter: /generated\/room-engine\.js$/ }, () => ({ path: "room-engine", namespace: "fresh" }));
        b.onLoad({ filter: /.*/, namespace: "fresh" }, () => ({ contents: engineJs, loader: "js" }));
      },
    }],
  });
  ({ BeaconRoomDO } = await load(bundle.outputFiles[0].text));
}, 60000);

/* ── a game that touches everything rooms could share ────────────────────── */

interface Flavour { tag: string; hp: number; exp: number; gold: number; before?: any[] }

/** One battle event under the spawn, plus a wanderer and a parallel counter so
 *  the RNG stream, the timers and the variables stay busy during the fight. The
 *  closing message reads back a variable and a switch the event set earlier. */
function game({ tag, hp, exp, gold, before = [] }: Flavour): any {
  const page = (o: any) => ({
    trigger: "action", moveType: "fixed", priority: "same", through: false, dir: 0, cond: {}, commands: [], ...o,
  });
  return {
    system: { startMapId: 1, startX: 1, startY: 1, startDir: "down", currency: "Gold" },
    maps: [{
      id: 1, width: 20, height: 20, layers: { ground: new Array(400).fill(1) },
      events: [
        { id: 1, name: "fight", x: 1, y: 2, pages: [page({ commands: [
          ...before,
          { t: "text", text: tag + " fight begins" },
          { t: "var", id: 1, op: "set", val: hp },
          { t: "switch", id: 1, val: true },
          { t: "battle", troopId: 1 },
          { t: "if", cond: { kind: "var", id: 1, cmp: "==", val: hp },
            then: [{ t: "text", text: tag + " still has its own variable" }],
            else: [{ t: "text", text: tag + " LOST its variable" }] },
        ] })] },
        { id: 2, name: "wanderer", x: 10, y: 10, pages: [page({ moveType: "random" })] },
        { id: 3, name: "counter", x: 15, y: 15, pages: [page({
          trigger: "parallel", through: true, commands: [{ t: "var", id: 2, op: "add", val: 1 }, { t: "wait", frames: 4 }],
        })] },
      ],
    }],
    commonEvents: [], assets: { tiles: {} }, autotiles: [],
    classes: [{
      id: 1, name: "Adventurer", growth: {}, learnings: [],
      base: { mhp: 50, mmp: 10, atk: 12, def: 5, mat: 5, mdf: 5, agi: 8 },
    }],
    actors: [
      { id: 1, name: tag + " Hero", classId: 1, charset: "", level: 1 },
      { id: 2, name: tag + " Scout", classId: 1, charset: "", level: 1 },
    ],
    items: [{ id: 3, name: "Potion", hp: 25 }], skills: [], states: [], weapons: [], armors: [],
    enemies: [{
      id: 1, name: tag + " Slime", sprite: "slime",
      stats: { mhp: hp, mmp: 0, atk: 4, def: 0, mat: 0, mdf: 0, agi: 1 },
      exp, gold, drops: [{ kind: "item", id: 3, denominator: 2 }], actions: [],
    }],
    troops: [{ id: 1, name: tag + " troop", enemies: [1], pages: [] }],
  };
}
const RED: Flavour = { tag: "Red", hp: 200, exp: 7, gold: 5 };
const BLUE: Flavour = { tag: "Blue", hp: 290, exp: 11, gold: 9 };

/** How a player answers each kind of prompt. */
function answerTo(pid: number, directive: any): any {
  switch (directive.kind) {
    case "choices": return { kind: "choices", choice: 0 };
    case "battleJoin": return { kind: "battleJoin", party: [{ actorId: pid, level: 1, hp: 50, mp: 10 }] };
    case "battleCmd": return { kind: "battleCmd", cmds: directive.yours.map(() => ({ type: "attack", enemy: 0 })) };
    default: return { kind: directive.kind, done: true };
  }
}
/** Let every ready continuation run (both rooms' — they share the queue).
 *  setImmediate, not setTimeout(0): Windows rounds that up to ~15 ms. */
const settle = () => new Promise((r) => setImmediate(r));

/* ── layer 1: the engine bundle ──────────────────────────────────────────── */

/** Ticks a player "thinks" before answering, so battles stay suspended a while. */
const THINK = 5;

/** Two players who team up, then one starts the fight. One `step` = answer what
 *  is due, then tick, without letting suspended code run in between. */
class Party {
  readonly log: Array<{ pid: number; msg: any }> = [];
  sim!: RoomSim;
  private unanswered: Array<{ pid: number; id: number; directive: any; due: number }> = [];
  private seq = 0;
  private n = 0;
  readonly outbox: RoomOutbox = {
    send: (pid, frame) => this.receive(pid, frame),
    sendMany: (pids, frame) => { for (const pid of pids) this.receive(pid, frame); },
  };
  private receive(pid: number, frame: string): void {
    const msg = JSON.parse(frame);
    this.log.push({ pid, msg });
    if (msg.t === "directive") this.unanswered.push({ pid, id: msg.id, directive: msg.directive, due: this.n + THINK });
  }
  step(): void {
    const n = this.n++;
    if (n === 0) { this.sim.admit(1, "Ann", "", true); this.sim.admit(2, "Ben", "", true); }
    if (n === 2) this.sim.frame(1, { t: "input", seq: ++this.seq, intent: { k: "partyInvite", target: 2 } });
    if (n === 20) this.sim.frame(1, { t: "input", seq: ++this.seq, intent: { k: "act" } });
    const due = this.unanswered.filter((q) => q.due <= n);
    this.unanswered = this.unanswered.filter((q) => q.due > n);
    for (const q of due) {
      this.sim.frame(q.pid, { t: "reply", id: q.id, value: answerTo(q.pid, q.directive) });
    }
    this.sim.tick();
  }
  ends(): any[] {
    return this.log.flatMap(({ msg }) => (msg.t === "delta" && msg.changes.battle) || []).filter((e: any) => e.ev === "end");
  }
  get fighting(): boolean {
    return this.log.some(({ msg }) => msg.t === "directive" && msg.directive.kind === "battleCmd") && this.ends().length < 2;
  }
}

const open = (flavour: Flavour, seed: number): Party => {
  const party = new Party();
  party.sim = isolatedRoomFactory(instantiate, { limits: DEFAULT_LIMITS, seed })(game(flavour), party.outbox);
  return party;
};
const STEPS = 400;

async function playAlone(flavour: Flavour, seed: number): Promise<Party> {
  const party = open(flavour, seed);
  for (let i = 0; i < STEPS; i++) { party.step(); await settle(); }
  party.sim.stop();
  return party;
}

describe("two engine rooms in one process", () => {
  it("overlapping battles: each room sends exactly what it sends when it plays alone", async () => {
    const redAlone = await playAlone(RED, 101);
    const blueAlone = await playAlone(BLUE, 202);

    const red = open(RED, 101);
    const blue = open(BLUE, 202);
    let overlap = 0;
    for (let i = 0; i < STEPS + 3; i++) {
      // Blue starts three ticks late. Both rooms tick before ANY suspended code
      // resumes, so the two rooms' continuations run mixed together.
      if (i < STEPS) red.step();
      if (i >= 3) blue.step();
      await settle();
      if (red.fighting && blue.fighting) overlap++;
    }
    red.sim.stop();
    blue.sim.stop();

    // The scenario is real: both fights ran at once, over several rounds.
    expect(overlap).toBeGreaterThan(10);
    expect(red.ends().map((e) => [e.result, e.exp])).toEqual([["win", 7], ["win", 7]]);
    expect(blue.ends().map((e) => [e.result, e.exp])).toEqual([["win", 11], ["win", 11]]);
    const text = (p: Party) => JSON.stringify(p.log);
    expect(text(red)).toContain("Red still has its own variable");
    expect(text(blue)).toContain("Blue still has its own variable");
    expect(text(red)).not.toContain("Blue");
    expect(text(blue)).not.toContain("Red");

    // And the proof: byte-for-byte the same as playing alone.
    expect(text(red)).toBe(text(redAlone));
    expect(text(blue)).toBe(text(blueAlone));
  });

  it("control: on ONE shared engine, the second room fails and takes the first room's prompts", async () => {
    const scope = { location: { search: "" } } as RoomEngineScope;
    scope.window = scope;
    const shared = instantiate(scope, scope, scope.location);
    const red = new Party();
    const blue = new Party();
    red.sim = shared.createEngineRoom(game(RED), red.outbox, { limits: DEFAULT_LIMITS, seed: 101 });
    const blueSim = shared.createEngineRoom(game(BLUE), blue.outbox, { limits: DEFAULT_LIMITS, seed: 202 });
    red.step();
    expect(() => blueSim.admit(1, "Bea", "", true)).toThrow(/already bound/);
    for (let i = 0; i < 30; i++) { red.step(); await settle(); }
    expect(red.log.filter((l) => l.msg.t === "directive")).toEqual([]);
    expect(blue.log.some((l) => l.msg.t === "directive")).toBe(true);
    red.sim.stop();
  });

  it("an engine copy leaves the real globals alone", () => {
    const before = Object.getOwnPropertyNames(globalThis).sort();
    open(RED, 1).sim.stop();
    expect(Object.getOwnPropertyNames(globalThis).sort()).toEqual(before);
    expect((globalThis as any).RPGAtlasDeps).toBeUndefined();
  });

  it("where `new Function` is forbidden, a Script command is skipped and its event carries on", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("Function", function forbidden() { throw new EvalError("Code generation from strings disallowed"); });
    try {
      const party = await playAlone({ ...RED, before: [{ t: "script", code: "game.addGold(1);" }] }, 101);
      expect(party.ends()).toHaveLength(2);
      expect(logged).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      logged.mockRestore();
    }
  });
});

describe("countScripts", () => {
  it("counts commands and conditions a friend room can reach, and ignores other maps", () => {
    const project = game({ ...RED, before: [
      { t: "script", code: "1" },
      { t: "if", cond: { kind: "mzScript", code: "true" }, then: [{ t: "mzScript", code: "1" }], else: [] },
    ] });
    project.commonEvents.push({ id: 1, trigger: "none", commands: [{ t: "script", code: "1" }] });
    project.maps.push({ id: 2, events: [{ id: 1, pages: [{ commands: [{ t: "script", code: "1" }] }] }] });
    expect(countScripts(project)).toBe(4);
    expect(countScripts(game(RED))).toBe(0);
    expect(countScripts(null)).toBe(0);
  });
});

/* ── layer 2: the Durable Object ─────────────────────────────────────────── */

/** The server end of a WebSocketPair, as the DO sees it. */
class FakeSocket {
  readonly got: any[] = [];
  closed: number | null = null;
  send(text: string): void { this.got.push(JSON.parse(text)); }
  close(code = 1000): void { this.closed = code; }
  directives(): any[] { return this.got.filter((m) => m.t === "directive"); }
  battle(): any[] { return this.got.flatMap((m) => (m.t === "delta" && m.changes.battle) || []); }
}

/** One room object plus the state Cloudflare would hand it. */
class FakeHost {
  readonly sockets: FakeSocket[] = [];
  readonly code = generateRoomCode();
  room: any;
  private readonly env: any;
  constructor(project: any, vars: Record<string, string> = {}) {
    this.env = { GAME: { get: async () => JSON.stringify(project) }, ...vars };
    this.restart();
  }
  /** A fresh object over the same sockets: what a restart leaves behind. */
  restart(): void {
    this.room = new BeaconRoomDO({
      acceptWebSocket: (ws: FakeSocket) => this.sockets.push(ws),
      getWebSockets: () => this.sockets.filter((s) => s.closed === null),
      storage: { setAlarm: async () => {} },
    }, this.env);
  }
  async connect(): Promise<FakeSocket> {
    const res = await this.room.fetch(new Request("https://relay.test/rt?code=" + this.code, { headers: { Upgrade: "websocket" } }));
    return res.serverEnd;
  }
  say(ws: FakeSocket, msg: any): Promise<void> { return this.room.webSocketMessage(ws, JSON.stringify(msg)); }
  async join(name: string): Promise<FakeSocket> {
    const ws = await this.connect();
    await this.say(ws, { t: "hello", proto: 1, name });
    await this.say(ws, { t: "join", code: this.code });
    return ws;
  }
  async leaveAll(): Promise<void> {
    for (const ws of this.sockets) { ws.closed ??= 1000; await this.room.webSocketClose(ws); }
  }
}

describe("BeaconRoomDO", () => {
  const hosts: FakeHost[] = [];
  const host = (project: any, vars?: Record<string, string>): FakeHost => {
    const h = new FakeHost(project, vars);
    hosts.push(h);
    return h;
  };
  beforeAll(() => {
    let last: FakeSocket;
    vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = (last = new FakeSocket()); });
    vi.stubGlobal("Response", class { status: number; serverEnd = last; constructor(_b: unknown, o: any) { this.status = o?.status; } });
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  });
  afterEach(async () => { for (const h of hosts.splice(0)) await h.leaveAll(); });
  afterAll(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  /** Run both rooms for a while, answering every prompt as it appears. */
  async function run(players: Array<[FakeHost, FakeSocket, number]>, until: () => boolean): Promise<void> {
    const answered = new Map<FakeSocket, number>();
    for (let i = 0; i < 600 && !until(); i++) {
      for (const [h, ws, pid] of players) {
        const open = ws.directives();
        for (const d of open.slice(answered.get(ws) || 0)) await h.say(ws, { t: "reply", id: d.id, value: answerTo(pid, d.directive) });
        answered.set(ws, open.length);
      }
      vi.advanceTimersByTime(48);
      await settle();
    }
  }

  it("runs two rooms' shared battles side by side, each with its own rewards", async () => {
    const red = host(game(RED));
    const blue = host(game(BLUE));
    const [r1, b1, r2, b2] = [await red.join("Ann"), await blue.join("Cat"), await red.join("Ben"), await blue.join("Dee")];
    const everyone: Array<[FakeHost, FakeSocket, number]> = [[red, r1, 1], [blue, b1, 1], [red, r2, 2], [blue, b2, 2]];
    for (const [h, ws] of [[red, r1], [blue, b1]] as const) await h.say(ws, { t: "input", seq: 1, intent: { k: "partyInvite", target: 2 } });
    await run(everyone, () => [r2, b2].every((s) => s.got.some((m) => m.changes?.party?.length)));
    for (const [h, ws] of [[red, r1], [blue, b1]] as const) await h.say(ws, { t: "input", seq: 2, intent: { k: "act" } });
    const ended = (s: FakeSocket) => s.battle().find((e) => e.ev === "end");
    await run(everyone, () => [r1, r2, b1, b2].every(ended));

    expect([r1, r2].map((s) => [ended(s)?.result, ended(s)?.exp])).toEqual([["win", 7], ["win", 7]]);
    expect([b1, b2].map((s) => [ended(s)?.result, ended(s)?.exp])).toEqual([["win", 11], ["win", 11]]);
    expect(JSON.stringify([r1.got, r2.got])).not.toContain("Blue");
    expect(JSON.stringify([b1.got, b2.got])).not.toContain("Red");
  });

  it("players who connect while the game is still loading share one room", async () => {
    const h = host(game(RED));
    const [a, b] = await Promise.all([h.connect(), h.connect()]);
    for (const [ws, name] of [[a, "Ann"], [b, "Ben"]] as const) {
      await h.say(ws, { t: "hello", proto: 1, name });
      await h.say(ws, { t: "join", code: h.code });
    }
    const ids = [a, b].map((ws) => ws.got.find((m) => m.t === "welcome")?.playerId);
    expect(ids).toEqual([1, 2]);
  });

  it("ENGINE_ROOMS=off runs a walk-and-chat room: no events, no battles", async () => {
    const h = host(game(RED), { ENGINE_ROOMS: "off" });
    const a = await h.join("Ann");
    await h.say(a, { t: "input", seq: 1, intent: { k: "act" } });
    await run([[h, a, 1]], () => a.got.filter((m) => m.t === "delta").length > 20);
    expect(a.got.filter((m) => m.t === "delta").length).toBeGreaterThan(20);
    expect(a.directives()).toEqual([]);
  });

  it("after a restart, tells a player the room closed instead of leaving them frozen", async () => {
    const h = host(game(RED));
    const a = await h.join("Ann");
    const old = h.room;
    h.restart();
    await h.say(a, { t: "ping" });
    expect(a.got.at(-1)).toEqual({ t: "kick", code: "room-closed" });
    expect(a.closed).toBe(1012);
    await old.webSocketClose(a);
    const back = await h.join("Ann"); // the same code works again
    expect(back.got.some((m) => m.t === "welcome")).toBe(true);
  });
});
