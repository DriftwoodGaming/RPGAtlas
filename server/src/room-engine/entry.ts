/* RPGAtlas — server/src/room-engine/entry.ts
   The entry point of the ROOM ENGINE bundle: one whole engine friend room
   (RoomWorld + Zone + the engine event runtime), the same room the Node worker
   (node/room-worker.ts) builds. server/build-room-engine.mjs wraps everything
   reachable from here in ONE function, so each call to that function evaluates
   every module again and yields a private `defaultWorld` / `G` / `ctx` /
   service surface.

   Why: Cloudflare has no threads, and Durable Objects of one class may share an
   isolate (and so its module globals). A copy per room is what keeps two rooms'
   games apart there — see docs/cf-room-battles-design.md. Do not import this
   module directly into a multi-room host; that would be one shared engine.
   GPL-3.0-or-later (see LICENSE). */

import { RoomWorld, roomWorldLimits, type RoomOutbox, type RoomSim } from "../core/room-world.js";
import { engineZoneFactory } from "../node/engine-zone.js";
import type { BeaconLimits } from "../core/config.js";

export function createEngineRoom(
  project: unknown,
  outbox: RoomOutbox,
  opts: { limits: BeaconLimits; seed: number | null },
): RoomSim {
  return new RoomWorld(project, outbox, {
    limits: opts.limits,
    seed: opts.seed,
    zoneFactory: engineZoneFactory({ project, limits: roomWorldLimits(opts.limits), seed: opts.seed }),
  });
}
