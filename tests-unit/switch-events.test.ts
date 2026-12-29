/* RPGAtlas — tests-unit/switch-events.test.ts
   Pictures that play once (doors, levers, gates), and the ready-made Switch and Gate,
   played on the event runtime of an online zone. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Zone, type ZoneOutbox } from "../server/src/core/zone";
import { createZoneEventRuntime, engineDefaultWorld } from "../server/src/node/engine-zone";
import { DEFAULT_WORLD_LIMITS } from "../server/src/core/config";
import { blocksWay, poseOf, shownPose } from "../src/shared/event-page";
import { playAlpha, playBlocks, playDone, playedAway, playedPicture, playOf, playOfPage, playTicks, tickPlay } from "../src/shared/picture-play";
import { gatePages, newGatePlan, newSwitchPlan, switchPages, type GatePlan, type SwitchPlan } from "../src/shared/switch-events";

const door = { still: 1, smooth: true }, lever = { still: 0, smooth: true };

describe("pictures that play once", () => {
  it("rest shut until something opens them, and moving pictures keep moving", () => {
    expect(poseOf({}, door)).toBe(1);
    expect(poseOf({}, lever)).toBe(0);
    expect(poseOf({}, {})).toBeNull(); // a flame
    expect(poseOf({ pose: "move" }, lever)).toBeNull();
    expect(poseOf({ pose: 2 }, lever)).toBe(2);
    expect(shownPose({}, {})).toBe(1);
    expect(shownPose({ play: "open" }, lever)).toBe(2);
  });
  it("go from the first to the last picture once, and back when they close", () => {
    const rt: any = { play: playOf("open", 40) }, seen: number[] = [];
    for (let i = 0; i < 100; i++) { seen.push(playedPicture(rt.play, lever)!); tickPlay(rt); }
    expect(seen[0]).toBe(0);
    expect(seen[99]).toBe(2);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen); // never backwards
    expect(new Set(seen).size).toBeGreaterThan(8); // painted at the steps in between
    const back: any = { play: playOf("close", 40) };
    expect(playedPicture(back.play, lever)).toBe(2);
    for (let i = 0; i < 40; i++) tickPlay(back);
    expect(playedPicture(back.play, lever)).toBe(0);
    expect(playedPicture(playOf("open", 40), door)).toBe(1);
    // A sheet of the author's own has three pictures and nothing in between.
    const sheet: any = { play: playOf("open", 30) }, own = new Set<number>();
    for (let i = 0; i <= 30; i++) { own.add(playedPicture(sheet.play, null)!); tickPlay(sheet); }
    expect([...own]).toEqual([0, 1, 2]);
  });
  it("stand in the way until they are open, and have already opened when the map is entered", () => {
    const page = { priority: "same", through: true, charset: "gate_iron", play: "openGone", playTicks: 30, commands: [] };
    const rt: any = { ev: { pages: [{}, page] }, page, play: playOfPage(page, true) };
    expect(blocksWay(rt)).toBe(true);
    for (let i = 0; i < 30; i++) tickPlay(rt);
    expect([blocksWay(rt), playedAway(rt), playAlpha(rt)]).toEqual([false, true, 0]);
    expect(playDone(playOfPage(page, false)!)).toBe(true);
    expect(playBlocks({ play: playOfPage({ play: "close" }, true) })).toBeNull();
    expect(playOfPage({ play: "nonsense" }, true)).toBeNull();
    expect([playTicks(undefined), playTicks(-5), playTicks(99999)]).toEqual([45, 1, 600]);
  });
});

// ---- the ready-made events, really pulled ----
const W = 12;
let zone: Zone | null = null, said: string[] = [];
const world = engineDefaultWorld as any;
const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
const full = (p: any): any => ({ moveType: "fixed", through: false, dir: 0, ...p, cond: p.cond || {} });
const talk = (text: string): any => ({ t: "text", name: "", face: "", text });
function place(events: any[][]): void {
  const project: any = {
    meta: {}, system: { startMapId: 1, startX: 5, startY: 6, switches: [], variables: [], party: [], types: {} }, commonEvents: [], items: [{ id: 3, name: "Crank" }],
    maps: [{ id: 1, width: W, height: W, layers: { ground: new Array(W * W).fill(1) }, events: events.map((pages, i) => ({ id: i + 1, name: "e" + i, x: 5 + i * 2, y: 5, pages: pages.map(full) })) }],
    assets: { tiles: {} }, autotiles: [], actors: [], skills: [], weapons: [], armors: [], states: [], animations: [], quests: [], enemies: [], troops: [], classes: [],
  };
  const outbox: ZoneOutbox = { send: () => {}, sendMany: () => {}, transferOut() {}, sharedSet() {}, recordPatch() {} };
  zone = new Zone(1, project, outbox, { limits: DEFAULT_WORLD_LIMITS, seed: 1, world: engineDefaultWorld, runtimeFactory: createZoneEventRuntime });
  zone.admit(1, "Tester", "", 5, 6, 3, false);
}
async function run(ticks: number): Promise<void> { for (let i = 0; i < ticks; i++) { zone!.tick(); await flush(); for (const d of [...world.directives.pending.values()]) { said.push(d.directive.text); zone!.frame(1, { t: "reply", id: d.id, value: { kind: "message", done: true } } as any); } } }
async function pull(): Promise<void> { zone!.frame(1, { t: "input", seq: ++seq, intent: { k: "act" } } as any); await run(60); }
let seq = 0;
const state = (): any => ({ page: world.evRTs[0].pageIndex, sw: !!world.g.switches[4], v: world.g.vars[2] || 0 });
const lay = (more: Partial<SwitchPlan>): any[] => switchPages({ ...newSwitchPlan(), switchId: 4, varId: 2, sound: "", ...more }, talk);

beforeEach(() => {
  seq = 0; said = [];
  Object.assign(world.g, { switches: {}, vars: {}, selfSw: {}, pSwitches: {}, timeOfDay: 12, mapId: 0, player: null, quests: {}, inv: { item: {}, weapon: {}, armor: {} } });
  world.blocking.clear(); world.tickTimers = []; world.roster.players.clear(); world.parallels.clear(); world.commonParallels.clear();
  world.tick = 0; world.evRTs = []; world.map = null; world.directives.pending.clear(); world.directives.nextId = 1;
});
afterEach(() => { if (zone) { zone.stop(); zone = null; } });

describe("the ready-made Switch", () => {
  it("turns a switch on and off again", async () => {
    place([lay({ onText: "Click.", offText: "Clack." })]);
    expect(state()).toEqual({ page: 0, sw: false, v: 0 });
    await pull(); expect(state()).toEqual({ page: 1, sw: true, v: 0 });
    await pull(); expect(state()).toEqual({ page: 0, sw: false, v: 0 });
    expect(said).toEqual(["Click.", "Clack."]);
  });
  it("works only once, or turns a switch off", async () => {
    place([lay({ use: "once" })]);
    await pull(); await pull(); expect(state()).toEqual({ page: 1, sw: true, v: 0 });
    zone!.stop(); zone = null; world.g.selfSw = {}; world.g.switches = { 4: true };
    place([lay({ to: false })]);
    await pull(); expect(state().sw).toBe(false);
    await pull(); expect(state().sw).toBe(true);
  });
  it("adds to a variable and takes it back, or adds every time and springs back", async () => {
    place([lay({ controls: "variable", val: 5 })]);
    await pull(); expect(state()).toEqual({ page: 1, sw: false, v: 5 });
    await pull(); expect(state()).toEqual({ page: 0, sw: false, v: 0 });
    zone!.stop(); zone = null;
    place([lay({ controls: "variable", op: "add", val: 2, use: "spring" })]);
    await pull(); await pull(); await pull();
    expect(state()).toEqual({ page: 0, sw: false, v: 6 });
    zone!.stop(); zone = null; world.g.selfSw = {};
    place([lay({ controls: "variable", op: "set", val: 9, offVal: 4 })]);
    await pull(); expect(state().v).toBe(9);
    await pull(); expect(state().v).toBe(4);
  });
  it("can start on", async () => {
    place([lay({ startOn: true })]);
    await run(5); expect(state()).toEqual({ page: 2, sw: true, v: 0 });
    await pull(); expect(state()).toEqual({ page: 1, sw: false, v: 0 });
    await pull(); expect(state()).toEqual({ page: 2, sw: true, v: 0 });
  });
  it("turns itself back after a while, and once means once", async () => {
    place([lay({ back: 4, use: "once" })]);
    await pull(); expect(state()).toEqual({ page: 1, sw: true, v: 0 });
    await run(150); expect(state().sw).toBe(true);
    await run(90); expect(state()).toEqual({ page: 2, sw: false, v: 0 });
    await pull(); expect(state().sw).toBe(false);
  });
  it("asks for an item and can use it up", async () => {
    place([lay({ itemId: 3, itemUsed: true, needText: "The crank is missing." })]);
    await pull(); expect(state().sw).toBe(false); expect(said).toEqual(["The crank is missing."]);
    world.g.inv.item[3] = 1;
    await pull(); expect(state().sw).toBe(true); expect(world.g.inv.item[3] || 0).toBe(0);
  });
});

describe("the ready-made Gate", () => {
  const gate = (more: Partial<GatePlan>, remember = 0): any[] => gatePages({ ...newGatePlan(), switchId: 4, varId: 2, itemId: 3, ticks: 30, ...more }, remember, talk);
  const shut = (i = 0): boolean => blocksWay(world.evRTs[i]);
  it("says so while it is shut, opens slowly with its lever, and closes with it", async () => {
    place([gate({})]);
    await pull(); expect([shut(), said.length]).toEqual([true, 1]);
    zone!.stop(); zone = null;
    place([lay({ sound: "" }), gate({ ticks: 90 })]);
    await pull(); expect([state().sw, shut(1)]).toEqual([true, true]); // still on its way
    await run(60); expect([shut(1), playedAway(world.evRTs[1])]).toEqual([false, true]);
    await pull(); expect([state().sw, shut(1)]).toEqual([false, true]);
  });
  it("opens with a key, by hand, or when enough levers are pulled", async () => {
    place([gate({ opens: "key", itemUsed: true, shutText: "Locked." })]);
    await pull(); expect([shut(), ...said]).toEqual([true, "Locked."]);
    world.g.inv.item[3] = 1;
    await pull(); await run(40); expect(shut()).toBe(false);
    zone!.stop(); zone = null; world.g.selfSw = {};
    place([gate({ opens: "press", after: "stay" })]);
    await pull(); expect([shut(), world.evRTs[0].pageIndex, playedAway(world.evRTs[0])]).toEqual([false, 1, false]);
    zone!.stop(); zone = null; world.g.selfSw = {}; world.g.vars = { 2: 3 };
    place([gate({ opens: "variable", val: 3 }), gate({ opens: "variable", val: 4 })]);
    expect([shut(0), shut(1)]).toEqual([false, true]); // open from the start: no show for nobody
  });
  it("opens both halves of a wide gate together", async () => {
    place([gate({ opens: "press" }, 7), gate({ opens: "press" }, 7)]);
    await pull(); await run(40);
    expect([shut(0), shut(1)]).toEqual([false, false]);
  });
});
