/* RPGAtlas — src/engine/net/zone-event-runtime.ts
   Project Beacon MP8·B (item 1, deviation D-8-0): the per-zone ENGINE event
   runtime. A world zone (server/src/core/zone.ts) runs the PLAYER layer (grid
   movement, AOI, broadcast) headlessly; this driver adds the ENGINE layer —
   NPC/event motion, page resolution, autorun/parallel triggers, action/touch
   interaction, and the REAL interpreter registry — bound to the zone's world.

   Why one zone per process/worker (docs/mp-8-spec.md §A2): the engine's
   module-level `G`/`ctx` bind to ONE `defaultWorld` through the MP1 compat
   shim. So a zone that runs engine events adopts `defaultWorld` as its world;
   the interpreter's every read (`ctx.map`, `ctx.proj`, `G.switches`) then
   operates on THIS zone. That is why the seam ships per-worker and why the
   directory's in-process default cannot host more than one engine zone (the
   worker adapter — zone-worker.ts — is the multi-zone answer).

   Why a NEW driver and not scenes/map.ts + scenes/map-runtime.ts: those are
   render/audio-coupled (they prerender canvases, drive the Renderer, play
   Music) and cannot be bundled headless. This module re-implements the PURE
   event logic those files carry (page resolution, entity motion, the update
   scheduler) against the headless sim (collision.ts for passability, timers.ts
   for waits, directives.ts for the presentation port) — the same faithful-port
   pattern collision.ts used for `tilePassable`. The interpreter registry itself
   (interp.ts + commands/*) IS headless-bundleable and is reused verbatim
   (tests/mp-commands.test.js proves it).

   World effects reach the rest of the world through the zone outbox: world
   switch/var/timeOfDay writes fan out via `sharedSet` (persisted in the
   WorldSnapshot), per-player switch writes via `recordPatch` (persisted in the
   PlayerRecord data bag), transfers via `transferOut`, and modal commands
   (Show Message/Choices/…) through the already-wired directive broker
   (world.directives.send → the zone outbox). Self-switches are zone-local and
   ride the ZoneSnapshot.

   Solo / friend rooms are byte-identical: this runs ONLY in a world zone that
   was handed a runtime factory; nothing here is reachable from single-player or
   the MP5 room path. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

// FIRST import — stands up window.RPGAtlasDeps before deps.ts (pulled in below
// via game-state → interp) evaluates. ESM guarantees this side-effect module
// runs before the engine imports that read the shim.
import { speakLanguageOf } from "../game-words.js";
import "./headless-env.js";

import { defaultWorld } from "../state/default-world.js";
import { ctx } from "../state/engine-context.js";
import {
  G,
  param,
  addInv,
  makeActor,
  customValue,
  expForLevel,
  gainExp,
  sanitizeEquipment,
  invCount,
  initQuestRuntime,
  Quests,
  evaluateQuestFailures,
} from "../state/game-state.js";
import { compareVariable, clamp } from "../util.js";
import { initInterpServices } from "../interpreter/interp.js";
import { ServerInterp, reportEventError } from "./server-interp.js";
import { registerBuiltinCommands } from "../interpreter/commands/index.js";
import { stopTimer, tickTimer } from "../scenes/presentation-runtime.js";
import { scriptApi } from "../script-api.js";
import {
  createPresentationPort,
  participantsOf,
  beginBlocking,
  endBlocking,
  autoResolveDirectivesFor,
  resolvePendingWithEscape,
  emitDirectiveTimed,
  escapeValueOf,
  type InterpOrigin,
} from "../../shared/sim/directives.js";
import { leaveParty, requestPartyInvite } from "../../shared/sim/party.js";
import { withdrawParticipant } from "../../shared/sim/coop-battle.js";
import { createHeadlessBattle } from "./battle-runtime.js";
import { clearTickTimers, pumpTickTimers, waitTicks, tickTweenTicks } from "../../shared/sim/timers.js";
import { DIR_OFFSET, isPassable, stepLevel, type MapCollision } from "../../shared/sim/collision.js";
import { advanceRoute, eventMayStep, type RouteOps } from "../../shared/move-route.js";
import { CHASE_REST, chaseStep, chases } from "../../shared/chase.js";
import type { Directive, DirectiveReplyValue, JsonValue, PlayerId } from "../../shared/net/protocol.js";
import type { World } from "../../shared/sim/world.js";
import { blocksWay } from "../../shared/event-page.js";
import { playOfPage, tickPlay } from "../../shared/picture-play.js";
import type {
  ZoneRuntime,
  ZoneRuntimeContext,
  EventNetState,
} from "../../shared/net/zone-runtime.js";

/* ── interpreter execution contexts (map.ts PLAYER_CTX / WORLD_CTX) ──────── */
const WORLD_CTX: InterpOrigin = { playerId: null };

/** How long a message from a world event waits for players who don't answer:
 *  30 seconds, the same patience a shared battle has. */
const WORLD_ASK_TIMEOUT_TICKS = 30 * 60;

/* ── page resolution (headless port of scenes/map-runtime.ts) ───────────── */

/** morning 5–10, day 10–17, evening 17–21, night 21–5 (map-runtime timeBandOf). */
function timeBandOf(hour: any): string {
  const h2 = (((Number(hour) || 0) % 24) + 24) % 24;
  if (h2 >= 5 && h2 < 10) return "morning";
  if (h2 >= 10 && h2 < 17) return "day";
  if (h2 >= 17 && h2 < 21) return "evening";
  return "night";
}

/** Is this page's condition set satisfied by the current world state? Faithful
 *  to map-runtime `pageActive` for the SERVER-evaluable conditions (switch /
 *  time band / variable / self-switch). Quest + objective conditions are read
 *  best-effort from `G.quests` and default to inactive when the quest runtime
 *  has no record (the safe direction — a quest-gated page stays closed until
 *  the quest state proves otherwise; server quest runtime is a later slice). */
function pageActive(mapId: number, evId: any, page: any): boolean {
  const c = page.cond || {};
  if (c.switchId && !G.switches[c.switchId]) return false;
  if (c.timeBand && timeBandOf(G.timeOfDay) !== c.timeBand) return false;
  if (c.varId && !compareVariable(G.vars[c.varId] || 0, c.varVal, c.cmp || ">=")) return false;
  if (c.selfSw && !G.selfSw[mapId + ":" + evId + ":" + c.selfSw]) return false;
  if (c.questId) {
    const q = G.quests && G.quests[c.questId];
    if (!q || q.status !== (c.questStatus || "active")) return false;
  }
  if (c.objectiveQuestId) {
    const q = G.quests && G.quests[c.objectiveQuestId];
    const objs = q && q.objectives;
    const done = !!(objs && objs[Number(c.objectiveIndex) || 0] && objs[Number(c.objectiveIndex) || 0].done);
    if ((c.objectiveStatus || "completed") === "completed" ? !done : done) return false;
  }
  return true;
}

/** Build one event runtime state — the headless subset of map-runtime.makeEvRT
 *  (no charset index / light / on-map combat: the server needs event LOGIC, not
 *  its sprite). */
function makeEvRT(world: World, mapId: number, evData: any): any {
  const rt: any = {
    ev: evData,
    x: evData.x, y: evData.y,
    rx: evData.x, ry: evData.y,
    prx: evData.x, pry: evData.y,
    dir: 0, animT: 0, moving: false, tx: evData.x, ty: evData.y,
    page: null, pageIndex: -1, erased: false, locked: false,
    moveT: 30 + world.rnd(90), route: null, speed: 0.05,
  };
  refreshPage(mapId, rt);
  return rt;
}

/** Re-resolve one event's active page (highest-index active page wins). */
function refreshPage(mapId: number, rt: any): void {
  let pi = -1;
  for (let i = rt.ev.pages.length - 1; i >= 0; i--) {
    if (pageActive(mapId, rt.ev.id, rt.ev.pages[i])) {
      pi = i;
      break;
    }
  }
  if (pi === rt.pageIndex) return;
  const watched = rt.pageIndex >= 0;
  rt.pageIndex = pi;
  rt.page = pi >= 0 ? rt.ev.pages[pi] : null;
  rt.play = playOfPage(rt.page, watched);
  if (rt.page) rt.dir = rt.page.dir || 0;
}

/* ── the runtime ─────────────────────────────────────────────────────────── */

// One process/worker binds one engine runtime to defaultWorld. Guard against a
// second live binding (the in-process directory must shard engine zones onto
// workers — §A2); stop() clears it, so sequential creation (tests) is fine.
let liveBinding = false;
let servicesInstalled = false;

/** The engine-runtime factory: conforms to ZoneRuntimeFactory (server-side,
 *  DOM-free interface), so the zone injects it without importing the engine. */
export function createZoneEventRuntime(rtx: ZoneRuntimeContext): ZoneRuntime {
  const world = rtx.world;
  if (world !== (defaultWorld as unknown as World)) {
    // The zone MUST have been built with `world: defaultWorld` — the interpreter
    // reads through the compat shim, which only ever points at defaultWorld.
    throw new Error("zone-event-runtime: zone world must be defaultWorld (§A2 one-zone-per-process)");
  }
  if (liveBinding) {
    throw new Error("zone-event-runtime: an engine runtime is already bound in this process (shard onto a worker)");
  }
  liveBinding = true;

  const mapId = rtx.mapId;
  const collision: MapCollision = rtx.collision;
  const outbox = rtx.outbox;
  /** Set by stop(). A run still unwinding after that must not touch the world:
   *  the next room may already be using it. */
  let stopped = false;

  // onLeave answers whatever a leaving player had open, but their event carries
  // on and can ask again. Nobody would ever answer that, and the event would
  // block the map for good, so it takes the default answer straight away.
  // Battle questions are left alone: they have a deadline, which paces the fight.
  const deliver = world.directives.send;
  if (deliver) {
    world.directives.send = (pid, frame) => {
      const battle = frame.directive.kind === "battleJoin" || frame.directive.kind === "battleCmd";
      if (!battle && !world.roster.players.has(pid as PlayerId)) {
        resolvePendingWithEscape(world, frame.id);
      } else {
        deliver(pid, frame);
      }
    };
  }

  const parallels = world.parallels;
  const commonParallels = world.commonParallels;

  // World-effect propagation shadows (§A5): interpreter command handlers write
  // g.switches/g.vars/g.pSwitches/g.timeOfDay DIRECTLY (the audited commands are
  // reused unchanged); the runtime diffs against these shadows once per tick and
  // fans the changes out through the outbox. Seeded at start() from the world's
  // (already-replayed) shared state, so a value the directory pushed in is never
  // echoed back as if the runtime authored it.
  const shSwitch = new Map<string, boolean>();
  const shVar = new Map<string, number>();
  let shTime = 0;
  const shPSwitch = new Map<string, boolean>(); // key = pid + ":" + id

  /* ── entity queries + motion (headless port of map-runtime) ────────────── */

  function tilePassable(x: number, y: number): boolean {
    return isPassable(collision, x, y);
  }
  function entityAt(x: number, y: number, exclude?: any): any[] {
    return world.evRTs.filter(
      (rt: any) => rt !== exclude && !rt.erased && rt.page && rt.x === x && rt.y === y,
    );
  }
  /** The solid event on a tile or already stepping onto it (kept in step with
   *  map-runtime.blockingEventAt). */
  function blockingEventAt(x: number, y: number, exclude?: any): any {
    for (const rt of world.evRTs as any[]) {
      if (rt === exclude || rt.erased || !blocksWay(rt)) continue;
      if ((rt.x === x && rt.y === y) || (rt.moving && rt.tx === x && rt.ty === y)) return rt;
    }
    return undefined;
  }
  /** A player standing on (or stepping onto) a tile blocks an NPC's step. */
  function playerBlocks(x: number, y: number): boolean {
    for (const p of world.roster.players.values()) {
      const px = p.moving ? p.tx : p.x;
      const py = p.moving ? p.ty : p.y;
      if (px === x && py === y) return true;
    }
    return false;
  }
  function canEntityPass(rt: any, nx: number, ny: number): boolean {
    if (rt.page && rt.page.through) return true;
    if (!tilePassable(nx, ny) || !stepLevel(collision, rt.x, rt.y, nx, ny)) return false;
    if (blockingEventAt(nx, ny, rt)) return false;
    if (playerBlocks(nx, ny) && (!rt.page || rt.page.priority === "same")) return false;
    return true;
  }
  function dirTo(fx: number, fy: number, tx: number, ty: number): number {
    const dx = tx - fx, dy = ty - fy;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 2 : 1;
    return dy > 0 ? 0 : 3;
  }
  function startMove(ent: any, dir: number): void {
    ent.dir = dir;
    const [dx, dy] = DIR_OFFSET[dir] || [0, 0];
    ent.tx = ent.x + dx;
    ent.ty = ent.y + dy;
    ent.moving = true;
  }
  /** Advance an in-progress step (map-runtime.updateEntityMotion). */
  function updateEntityMotion(ent: any, speed: number): boolean {
    if (!ent.moving) return false;
    const sx = Math.sign(ent.tx - ent.rx), sy = Math.sign(ent.ty - ent.ry);
    ent.rx += sx * speed;
    ent.ry += sy * speed;
    if (
      (sx !== 0 && Math.sign(ent.tx - ent.rx) !== sx) ||
      (sy !== 0 && Math.sign(ent.ty - ent.ry) !== sy) ||
      (sx === 0 && sy === 0)
    ) {
      ent.rx = ent.tx; ent.ry = ent.ty; ent.x = ent.tx; ent.y = ent.ty;
      ent.moving = false;
      return true;
    }
    ent.animT++;
    return false;
  }
  function setRoute(ent: any, steps: any, onDone: any, opts?: any): void {
    ent.route = {
      steps, idx: 0, wait: 0, onDone,
      repeat: !!(opts && opts.repeat),
      skippable: !opts || opts.skippable !== false,
      gap: (opts && Number(opts.gap)) || 0,
      touch: !!(opts && opts.touch),
      blocked: 0,
    };
  }
  /** This zone's RouteOps. Move routes run through the SAME step machine the
   *  map scene uses (src/shared/move-route.ts) — this driver used to carry its
   *  own cut-down copy that understood four of the twelve steps that existed,
   *  which is exactly the drift the shared module exists to stop. What is
   *  genuinely different here is listed on each capability: a server has no
   *  hop arc, no speakers, and many players rather than one.  */
  const ZONE_ROUTE_OPS: RouteOps = {
    canStep(ent: any, x: number, y: number): boolean {
      if (!canEntityPass(ent, x, y)) return false;
      const dx = x - ent.x, dy = y - ent.y;
      if (dx !== 0 && dy !== 0 && !(canEntityPass(ent, x, ent.y) && canEntityPass(ent, ent.x, y)))
        return false;
      return true;
    },
    startMove,
    // No startJump: the zone has no hop arc (updateJumpMotion is render-side),
    // so the shared machine walks the first tile instead — the character still
    // ends up where the route sends it.
    /** "The player" in a shared world is whoever is NEAREST the character, so
     *  toward/away and face-player still mean something with a crowd on the
     *  map. No one here (an empty zone) ⇒ those steps are skipped. */
    playerTile(): { x: number; y: number } | null {
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (const p of world.roster.players.values()) {
        const d = Math.abs(p.x - routeAsker.x) + Math.abs(p.y - routeAsker.y);
        if (d < bestD) { bestD = d; best = { x: p.x, y: p.y }; }
      }
      return best;
    },
    rnd: (n: number) => world.rnd(n),
    // No playSe: a server has no speakers (route sounds are a client flourish).
    setSwitch: (id: number, on: boolean) => {
      // The per-tick world diff (diffAndPropagate) fans the write out to every
      // player; writing G is the whole job here.
      if (id > 0) G.switches[id] = on;
      refreshAllPages();
    },
    setGraphic(ent: any, charset: string): void {
      // The zone has no sprite sheets; record the key so the snapshot carries
      // it and each client resolves its own index.
      ent.charset = charset;
    },
  };
  /** Whose route is being advanced right now (playerTile needs the asker to
   *  pick the nearest player). Set immediately before each advanceRoute. */
  let routeAsker: any = { x: 0, y: 0 };
  function updateRoute(ent: any): void {
    if (!ent.route || ent.moving) return;
    routeAsker = ent;
    advanceRoute(ent, ZONE_ROUTE_OPS);
  }

  /** Movement "Chase" (shared/chase.ts): after whoever is nearest. */
  function chaseHere(rt: any): boolean {
    if (rt.locked || ctx.blockingRun) return false;
    if (rt.chaseRest > 0) { rt.chaseRest--; return true; }
    let pid: PlayerId | null = null, near: any = null, best = Infinity;
    for (const [id, p] of world.roster.players) {
      const d = Math.abs(p.x - rt.x) + Math.abs(p.y - rt.y);
      if (d < best) { best = d; pid = id; near = p; }
    }
    const go = chaseStep(rt, near, (x, y) => canEntityPass(rt, x, y) && eventMayStep(rt, x, y));
    if (!go) return false;
    if (!go.caught) {
      startMove(rt, go.dir);
      rt.moveT = 40;
      return true;
    }
    rt.dir = go.dir;
    if (rt.page.trigger === "touch" && rt.page.commands.length) {
      currentActorPid = pid;
      void runEventBlocking(rt, { playerId: pid as PlayerId }, near).finally(() => { currentActorPid = null; });
    }
    return true;
  }

  function refreshAllPages(): void {
    for (const rt of world.evRTs) if (!rt.erased) refreshPage(mapId, rt);
  }

  /* ── blocking interpreter runs (map.ts runEventBlocking / common events) ── */

  // Every run is started fire-and-forget, so a rejection that escaped here would
  // be unhandled and end the worker (the whole room). ServerInterp contains
  // throwing commands; these boundaries catch whatever fails around them, and
  // always release the players the run paused.

  async function runEventBlocking(rt: any, origin: InterpOrigin, faceTo?: { x: number; y: number }): Promise<void> {
    if (ctx.blockingRun) return;
    const participants = participantsOf(world, origin);
    beginBlocking(world, participants);
    rt.locked = true;
    if (origin.playerId != null && faceTo) rt.dir = dirTo(rt.x, rt.y, faceTo.x, faceTo.y);
    const facedDir = rt.dir;
    try {
      try {
        await new ServerInterp(rt, undefined, undefined, origin).runList(rt.page.commands);
      } finally {
        rt.locked = false;
        if (chases(rt.page)) rt.chaseRest = CHASE_REST;
        if (rt.dir === facedDir) rt.dir = (rt.page && rt.page.dir) || 0;
        refreshAllPages();
      }
    } catch (e) {
      reportEventError("map " + mapId + ", event " + rt.ev.id, e);
    } finally {
      if (!stopped) endBlocking(world, participants);
    }
  }

  async function runCommonEventBlocking(commonEvent: any, origin: InterpOrigin): Promise<void> {
    if (ctx.blockingRun) return;
    const participants = participantsOf(world, origin);
    beginBlocking(world, participants);
    try {
      try {
        await new ServerInterp(null, undefined, undefined, origin).callCommonEvent(commonEvent.id);
      } finally {
        refreshAllPages();
      }
    } catch (e) {
      reportEventError("map " + mapId + ", common event " + commonEvent.id, e);
    } finally {
      if (!stopped) endBlocking(world, participants);
    }
  }

  function updateCommonEvents(): void {
    const proj = world.proj as any;
    const commonEvents = (proj && proj.commonEvents) || [];
    if (!ctx.blockingRun) {
      const autorun = commonEvents.find(
        (ce: any) => ce.trigger === "auto" && ce.commands.length && commonEventEnabled(ce),
      );
      if (autorun) void runCommonEventBlocking(autorun, WORLD_CTX);
    }
    for (const ce of commonEvents) {
      if (
        ce.trigger !== "parallel" ||
        !ce.commands.length ||
        !commonEventEnabled(ce) ||
        commonParallels.get(ce.id)
      ) continue;
      commonParallels.set(ce.id, true);
      void new ServerInterp(null, undefined, undefined, WORLD_CTX)
        .callCommonEvent(ce.id)
        .catch((e) => reportEventError("map " + mapId + ", common event " + ce.id, e))
        .finally(async () => {
          if (stopped) return;
          await waitTicks(world, 3);
          commonParallels.set(ce.id, false);
        });
    }
  }
  /** Common event whose Start Timer ran out and that has not run yet (0 = none). */
  let timerDue = 0;
  /** Count the room's timer down (map.ts update) and run its common event at 0.
   *  The map scene drops the event if another one is running at that moment.
   *  Here that other event may be a different player's, so it waits its turn. */
  function updateTimer(): void {
    timerDue = tickTimer() || timerDue;
    if (!timerDue || ctx.blockingRun) return;
    const id = timerDue;
    timerDue = 0;
    void new ServerInterp(null, undefined, undefined, WORLD_CTX)
      .callCommonEvent(id)
      .catch((e) => reportEventError("map " + mapId + ", common event " + id, e));
  }
  function commonEventEnabled(ce: any): boolean {
    return !ce.switchId || !!G.switches[ce.switchId];
  }

  /* ── world-effect diffing (→ outbox: sharedSet / recordPatch) ──────────── */

  function seedShadows(): void {
    shSwitch.clear();
    for (const k of Object.keys(G.switches)) shSwitch.set(k, !!G.switches[k]);
    shVar.clear();
    for (const k of Object.keys(G.vars)) shVar.set(k, Number(G.vars[k]) || 0);
    shTime = Number(G.timeOfDay) || 0;
    shPSwitch.clear();
    for (const pid of Object.keys(G.pSwitches || {})) {
      const bucket = G.pSwitches[pid] || {};
      for (const id of Object.keys(bucket)) shPSwitch.set(pid + ":" + id, !!bucket[id]);
    }
  }
  /** Emit outbox writes for every world-shared / per-player change since the
   *  last diff, then re-baseline the shadows. Runs once per tick. */
  function diffAndPropagate(): void {
    // world switches
    for (const k of Object.keys(G.switches)) {
      const v = !!G.switches[k];
      if (shSwitch.get(k) !== v) {
        shSwitch.set(k, v);
        outbox.sharedSet("switch:" + k, v);
      }
    }
    // world variables (only numeric cells fan out — the applyShared contract)
    for (const k of Object.keys(G.vars)) {
      const v = Number(G.vars[k]) || 0;
      if (shVar.get(k) !== v) {
        shVar.set(k, v);
        outbox.sharedSet("var:" + k, v);
      }
    }
    // time of day
    const t = Number(G.timeOfDay) || 0;
    if (t !== shTime) {
      shTime = t;
      outbox.sharedSet("timeOfDay", t);
    }
    // per-player switches → the origin player's durable record data bag
    const ps = G.pSwitches || {};
    for (const pid of Object.keys(ps)) {
      const bucket = ps[pid] || {};
      for (const id of Object.keys(bucket)) {
        const key = pid + ":" + id;
        const v = !!bucket[id];
        if (shPSwitch.get(key) !== v) {
          shPSwitch.set(key, v);
          const numPid = Number(pid);
          if (Number.isFinite(numPid)) {
            outbox.recordPatch(numPid as PlayerId, { ["pSwitch:" + id]: v });
          }
        }
      }
    }
  }

  /* ── the injected service surface (headless EngineServices) ─────────────── */

  /** Resolves once a player is on this map (at once if one already is), or
   *  when the zone stops. */
  function somebodyHere(): Promise<void> {
    if (world.roster.players.size || stopped) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = {
        left: Infinity, resolve,
        step: () => { if (world.roster.players.size) timer.left = 0; },
      };
      world.tickTimers.push(timer);
    });
  }

  /** Put a world event's message or question to everyone on the map (§C3.1:
   *  one directive each, join on all replies). An empty map keeps it for the
   *  first player to arrive. The first real answer counts; someone who leaves
   *  or never answers doesn't get to choose for the rest. */
  async function askEveryone(directive: Directive): Promise<DirectiveReplyValue> {
    await somebodyHere();
    let answer: DirectiveReplyValue | null = null;
    await Promise.all(
      Array.from(world.roster.players.keys(), async (pid) => {
        const value = await emitDirectiveTimed(world, pid, directive, WORLD_ASK_TIMEOUT_TICKS);
        if (!answer && world.roster.players.has(pid)) answer = value;
      }),
    );
    return answer || escapeValueOf(directive);
  }

  const presentation = createPresentationPort(world, askEveryone);
  // MP9·E (D-9E-2): the headless shared-battle runner replaces the D-8-6
  // Battle stub — co-op AND N=1 solo battles run server-side. The runner reads
  // the acting player lazily (the closure resolves at Battle.run time, inside
  // a player-origin blocking run).
  const battleSvc = createHeadlessBattle(world, () => currentActorPid);
  const noop = (): void => {};
  const asyncNoop = async (): Promise<void> => {};
  const audioStub: any = { play: noop, stop: noop, playMe: noop, bgmPosition: () => 0, stopSe: noop, applyAmbience: noop };

  if (!servicesInstalled) {
    servicesInstalled = true;
    // Conditions and scripts read the game-state quest exports directly, so
    // those must exist here too. On a server this builds headless-env's
    // stand-in, and the services below hand out the same object.
    initQuestRuntime();
    registerBuiltinCommands();
  }
  // (Re)install the service surface each factory call — one runtime is live at a
  // time (guarded above), so the singleton EngineServices always points at the
  // current zone's world-backed services.
  const EngineServices: any = {
    ctx,
    presentation,
    // state ops
    refreshAllPages,
    evaluateQuestFailures,
    addInv, makeActor, param, customValue, expForLevel, gainExp, sanitizeEquipment,
    clamp, rnd: (n: number) => world.rnd(n),
    getProj: () => world.proj,
    ownsItem: (kind: string, id: number) => invCount(kind, id) > 0,
    ownedCount: (kind: string, id: number) => invCount(kind, id),
    // routing / world (the seam wiring of D-8-0)
    transferPlayer: async (toMapId: number, x?: number, y?: number, dir?: number) => {
      const pid = currentActorPid;
      if (pid != null) outbox.transferOut(pid as PlayerId, toMapId, x ?? -1, y ?? -1, dir ?? -1);
    },
    setRoute,
    eventRuntimeById: (id: any) =>
      world.evRTs.find((rt: any) => rt.ev && rt.ev.id === (Number(id) || 0) && !rt.erased) || null,
    // waits / tweens (world-tick clock)
    waitFrames: (n: any) => waitTicks(world, n),
    frameWait: () => waitTicks(world, 1),
    tickTween: (n: any, step: any) => tickTweenTicks(world, n, step),
    // multiplayer conditions
    mpOnline: () => true,
    mpPlayerCount: () => world.roster.players.size + 1,
    mpAllOnMap: (m: number) => {
      for (const p of world.roster.players.values()) if (p.mapId !== m) return false;
      return true;
    },
    // scripting (headless script-api)
    scriptApi,
    Quests,
    // headless no-ops: a server renders nothing, plays no audio, runs no
    // shops/menus this slice (deviation D-8-6, battles un-stubbed at MP9·E).
    // Present so the audited command handlers never throw on a missing service.
    showMessage: asyncNoop,
    applyWindowTone: noop, locationInfo: () => 0,
    vehicleState: () => null, tryVehicleAction: noop, setMapParallax: noop,
    refreshPlayerCharset: noop, syncFollowers: noop,
    saveLoadMenu: asyncNoop, gameOver: asyncNoop, toTitle: asyncNoop, autosaveNow: noop,
    // MP9·E (D-9E-2): the REAL headless battle runner (battle-runtime.ts).
    Battle: battleSvc.Battle, Shop: { open: asyncNoop },
    playMapAnimation: noop, AudioDeck: audioStub, Sfx: audioStub, Music: audioStub,
    wireShopGoods: () => [], applyShopTranscript: noop,
    // The in-troop command bridge (RM 331–340 + Change Enemy TP): live while a
    // headless battle runs, undefined outside — the fns-bridge semantics.
    get battleAddEnemyTp() { return battleSvc.addEnemyTp; },
    get battleEnemyOps() { return battleSvc.enemyOps; },
  };
  initInterpServices(EngineServices);

  /** During a player-origin blocking run, which player the run acts for (so
   *  transfer resolves to that player). Null for world runs (autorun/parallel);
   *  a world-context transfer has no single subject and is a no-op this slice. */
  let currentActorPid: PlayerId | null = null;

  /* ── ZoneRuntime surface (called by the zone) ──────────────────────────── */

  return {
    start(): void {
      ctx.scene = "map";
      world.proj = world.proj || rtx.world.proj;
      world.g.mapId = mapId;
      const proj = world.proj as any;
      speakLanguageOf(proj);
      const map = proj && proj.maps ? proj.maps.find((m: any) => Number(m.id) === mapId) : null;
      world.map = map || null;
      // Maps can pin the day/night clock on entry (map-runtime.loadMap).
      if (map && map.hd2d && map.hd2d.timeOfDay != null && map.hd2d.timeOfDay !== "") {
        world.g.timeOfDay = clamp(Number(map.hd2d.timeOfDay) || 0, 0, 24);
      }
      world.evRTs = map && Array.isArray(map.events) ? map.events.map((e: any) => makeEvRT(world, mapId, e)) : [];
      world.lastTimeBand = timeBandOf(world.g.timeOfDay);
      parallels.clear();
      commonParallels.clear();
      seedShadows();
    },

    tick(): void {
      // The zone already advanced world.tick and moved players this tick; the
      // runtime advances the engine layer, then propagates world effects.
      for (const rt of world.evRTs) { rt.prx = rt.rx; rt.pry = rt.ry; tickPlay(rt); }
      pumpTickTimers(world);
      updateTimer();
      // day/night page refresh (map.ts update())
      const band = timeBandOf(G.timeOfDay);
      if (band !== world.lastTimeBand && !ctx.blockingRun) {
        world.lastTimeBand = band;
        refreshAllPages();
      }
      for (const rt of world.evRTs) {
        if (rt.erased || !rt.page) continue;
        if (rt.moving) updateEntityMotion(rt, rt.speed);
        if (!rt.moving && rt.route) {
          updateRoute(rt);
        } else if (!rt.moving) {
          if (chases(rt.page) && chaseHere(rt)) {
            // it has seen somebody and is after them
          } else if ((rt.page.moveType === "random" || chases(rt.page)) && !rt.locked && !ctx.blockingRun) {
            if (--rt.moveT <= 0) {
              rt.moveT = 40 + world.rnd(100);
              const d = world.rnd(4);
              const nx = rt.x + DIR_OFFSET[d][0];
              const ny = rt.y + DIR_OFFSET[d][1];
              if (world.rnd(4) === 0) rt.dir = d;
              // Wander leash (page.maxDistance) — the same rule the map scene
              // applies, from the same shared module (see shared/move-route.ts).
              else if (canEntityPass(rt, nx, ny) && eventMayStep(rt, nx, ny)) startMove(rt, d);
            }
          }
        }
        // autorun / parallel (world contexts — the scheduler triggered them)
        if (!ctx.blockingRun && rt.page.trigger === "auto" && rt.page.commands.length) {
          void runEventBlocking(rt, WORLD_CTX);
        }
        if (rt.page.trigger === "parallel" && rt.page.commands.length && !parallels.get(rt)) {
          parallels.set(rt, true);
          void new ServerInterp(rt, undefined, undefined, WORLD_CTX)
            .runList(rt.page.commands)
            .catch((e) => reportEventError("map " + mapId + ", event " + rt.ev.id, e))
            .finally(async () => {
              if (stopped) return;
              await waitTicks(world, 3);
              parallels.set(rt, false);
            });
        }
      }
      updateCommonEvents();
      diffAndPropagate();
    },

    onAct(pid: PlayerId, x: number, y: number, dir: number): void {
      if (ctx.blockingRun) return;
      const [dx, dy] = DIR_OFFSET[dir] || [0, 0];
      const spots: Array<[number, number]> = [[x + dx, y + dy], [x, y]];
      for (const [sx, sy] of spots) {
        const rt = entityAt(sx, sy).find(
          (r: any) => r.page.trigger === "action" && r.page.commands.length,
        );
        if (rt) {
          currentActorPid = pid;
          void runEventBlocking(rt, { playerId: pid }, { x, y }).finally(() => {
            currentActorPid = null;
          });
          return;
        }
      }
    },

    onArrive(pid: PlayerId, x: number, y: number): void {
      if (ctx.blockingRun) return;
      const rt = entityAt(x, y).find(
        (r: any) =>
          r.page.trigger === "touch" &&
          r.page.commands.length &&
          (r.page.priority !== "same" || r.page.through),
      );
      if (rt) {
        currentActorPid = pid;
        void runEventBlocking(rt, { playerId: pid }, { x, y }).finally(() => {
          currentActorPid = null;
        });
      }
    },

    eventStates(): EventNetState[] {
      const out: EventNetState[] = [];
      for (const rt of world.evRTs) {
        if (!rt.page || rt.erased) continue;
        out.push({
          id: rt.ev.id, x: rt.x, y: rt.y, rx: rt.rx, ry: rt.ry,
          dir: rt.dir, moving: rt.moving, page: rt.pageIndex,
        });
      }
      return out;
    },

    snapshotData(): Record<string, JsonValue> {
      const events: JsonValue[] = [];
      for (const rt of world.evRTs) {
        events.push({ id: rt.ev.id, x: rt.x, y: rt.y, dir: rt.dir, page: rt.pageIndex, erased: rt.erased });
      }
      return { events };
    },

    restoreData(data: Record<string, JsonValue>): void {
      const events = data && (data.events as any[]);
      if (!Array.isArray(events)) return;
      const byId = new Map<number, any>();
      for (const rt of world.evRTs) byId.set(rt.ev.id, rt);
      for (const e of events) {
        const rt = byId.get(e.id);
        if (!rt) continue;
        rt.x = rt.tx = e.x; rt.y = rt.ty = e.y;
        rt.rx = rt.prx = e.x; rt.ry = rt.pry = e.y;
        rt.dir = e.dir;
        rt.erased = !!e.erased;
      }
    },

    noteExternalShared(key: string, value: JsonValue): void {
      // The directory applied a world-shared write (fan-out from another zone);
      // re-baseline the shadow so diffAndPropagate does not echo it back out.
      if (key === "timeOfDay") {
        if (typeof value === "number") shTime = value;
      } else if (key.startsWith("switch:")) {
        shSwitch.set(key.slice(7), !!value);
      } else if (key.startsWith("var:")) {
        if (typeof value === "number") shVar.set(key.slice(4), value);
      }
    },

    onPartyIntent(pid: PlayerId, intent): void {
      // MP9·E (the F-1 fix): the same dispatcher shape as the local host's
      // handlePartyIntent (scenes/map.ts), minus toasts — clients toast off the
      // party table the zone broadcasts (changes.party). The sim core validates
      // authoritatively: bad targets / full parties never emit an invite, and
      // the consent question rides the ordinary `choices` directive.
      if (intent.k === "partyInvite") {
        const e = world.roster.players.get(pid) as { name?: string } | undefined;
        void requestPartyInvite(world, pid, intent.target, (e && e.name) || "A friend");
      } else {
        leaveParty(world, pid);
      }
    },

    onLeave(pid: PlayerId): void {
      // Withdraw from a live shared battle first (D-6-4 — releases their block
      // and auto-resolves their battle pendings), then dissolve party
      // membership (one-zone party scope, D-9E-4 — a transfer or disconnect
      // leaves the team), then sweep any remaining pendings (C3.4) so no
      // interpreter can hang on the absent player.
      withdrawParticipant(world, pid);
      leaveParty(world, pid);
      autoResolveDirectivesFor(world, pid);
    },

    stop(): void {
      // End every run now, not just the ticking: the new epoch makes them all
      // stale, and answering their questions and timers lets each one unwind.
      stopped = true;
      ctx.runEpoch = (ctx.runEpoch || 0) + 1;
      for (const p of Array.from(world.directives.pending.values())) {
        // A battle answered with defaults would fight on, so it is just dropped.
        if (p.directive.kind === "battleJoin" || p.directive.kind === "battleCmd") world.directives.pending.delete(p.id);
        else resolvePendingWithEscape(world, p.id);
      }
      clearTickTimers(world);
      stopTimer();
      world.blocking.clear();
      world.coopBattle.active = null;
      parallels.clear();
      commonParallels.clear();
      world.evRTs = [];
      liveBinding = false;
    },
  };
}
