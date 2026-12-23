/* RPGAtlas — server/src/core/isolated-room.ts
   Engine friend rooms for a host WITHOUT threads (Cloudflare Durable Objects).
   The Node host gives each room a worker thread, and so its own module globals;
   here each room instead gets its own COPY of the engine, made by calling the
   generated room-engine bundle (server/build-room-engine.mjs) once per room.

   The copy is injected, so this module stays off the engine graph like the rest
   of core/. See docs/cf-room-battles-design.md. GPL-3.0-or-later. */

import type { BeaconLimits } from "./config.js";
import type { RoomOutbox, RoomSim } from "./room-world.js";

/** One private engine. Holds at most one live engine room. */
export interface RoomEngine {
  createEngineRoom(
    project: unknown,
    outbox: RoomOutbox,
    opts: { limits: BeaconLimits; seed: number | null },
  ): RoomSim;
}

/** The stand-in for the global object one engine copy sees and writes to. */
export interface RoomEngineScope {
  window: RoomEngineScope;
  location: { search: string };
}

export type InstantiateRoomEngine = (
  window: RoomEngineScope,
  globalThis: RoomEngineScope,
  location: { search: string },
) => RoomEngine;

/** A BeaconServer `roomSimFactory` that builds a fresh engine for every room. */
export function isolatedRoomFactory(
  instantiate: InstantiateRoomEngine,
  opts: { limits: BeaconLimits; seed?: number | null },
): (project: unknown, outbox: RoomOutbox) => RoomSim {
  return (project, outbox) => {
    const scope = { location: { search: "" } } as RoomEngineScope;
    scope.window = scope;
    const engine = instantiate(scope, scope, scope.location);
    return engine.createEngineRoom(project, outbox, { limits: opts.limits, seed: opts.seed ?? null });
  };
}

interface ScannableProject {
  system?: { startMapId?: number };
  maps?: Array<{ id?: number; events?: unknown }>;
  commonEvents?: unknown;
  dialogues?: unknown;
  troops?: unknown;
}

/** Count the Script commands and Script conditions a room could run: those on
 *  the start map (the only map whose events run in a friend room) and in the
 *  project-wide lists. Workers forbid `new Function`, so a host there skips
 *  them; the count lets it say so once instead of failing quietly. */
export function countScripts(project: unknown): number {
  const p = (project || {}) as ScannableProject;
  const startId = Number(p.system?.startMapId) || 0;
  const start = (p.maps || []).find((m) => Number(m.id) === startId) || (p.maps || [])[0];
  let n = 0;
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const { t, kind } = node as { t?: unknown; kind?: unknown };
    if (t === "script" || t === "mzScript" || kind === "mzScript") n++;
    for (const child of Object.values(node)) walk(child);
  };
  walk([start?.events, p.commonEvents, p.dialogues, p.troops]);
  return n;
}
