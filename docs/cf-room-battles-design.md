# Co-op battles in Cloudflare friend rooms: design

Status: **option B chosen and built** (2026-12-23), not yet deployed to `beacon.rpgatlas.app`: see
[Deploy steps](#deploy-steps-for-driftwood). Closes deferral D-9E-D1 (`docs/mp-9-spec.md`).

**Choice: option B, one private copy of the engine per room.** It isolates rooms by
construction, changes no engine code that single-player runs, works on Cloudflare's free plan, and
costs about 35 KB per room.

## The problem

Self-hosted Node relays give each friend room its own worker thread, so each has its own engine. On
Cloudflare each room is a Durable Object, and objects of one class may share an isolate and
therefore share module globals ([docs][mem]). The engine keeps its world in module globals.

Tested in local `workerd` 1.20260426.1, with two rooms confirmed to be in one isolate:

| | Room B opens | Player in room A starts a battle |
|---|---|---|
| Engine switched on as it stands | No: "already bound in this process" | The battle prompt goes to the player in **room B** |
| Option B | Yes | The prompt goes to the player in room A only |

The first row leaks because `Zone`'s constructor overwrites the shared world's project, map and
message route before `createZoneEventRuntime` reaches its "already bound" check.

## What is shared today

Found by bundling the real entry points and listing every top-level binding with the TypeScript AST.

| State | Where | Mixing rooms would |
|---|---|---|
| `defaultWorld` | `state/default-world.ts` | Mix everything: players, map, events, parties, battles, prompts, timers, RNG |
| `G` | `state/game-state.ts` | Mix switches, variables, gold and inventory (alias of `defaultWorld.g`) |
| `ctx` | `state/engine-context.ts` | Mix scene, run counter, camera, shake and flash; its world fields forward to `defaultWorld` |
| `fns` | `state/engine-context.ts` | Send late-bound calls to the wrong room |
| `EngineServices` | `interpreter/interp.ts` | Run room A's commands against room B's world, battle and transfers |
| `handlers` | `interpreter/registry.ts` | Nothing now: the same built-in commands for every room |
| `liveBinding`, `servicesInstalled` | `net/zone-event-runtime.ts` | Refuse the second room |
| `Quests`, `questRuntime`, five quest hooks | `state/game-state.ts` | Nothing now: never set on a server |
| `pictures`, `scroll` | `scenes/presentation-runtime.ts` | Mix on-screen pictures (aliases of `defaultWorld`) |
| `getSysProject` | `util.ts` | Nothing now: never set on a server |
| `getUiLayer`, `UIStack` | `ui-stack.ts` | Nothing: dropped from the server bundle |
| `store`, `metas`, `urls` | `shared/asset-library.ts` | Nothing now: editor and browser only |
| `registry` | `shared/autotile-registry.ts` | Nothing now: never filled on a server |
| `cache` | `shared/formula.ts` | Nothing: parsed formulas, keyed by their text |
| `window`, `window.RPGAtlasDeps`, `location` | `net/headless-env.ts`, on `globalThis` | Nothing now: helpers without state |
| `window.AtlasRng` | `util.ts`, on `globalThis` | Reseed whichever engine loaded last |

`battle-runtime.ts` has no module-level state of its own. Its battle state lives in closures and on
the world, but it reads `G` and builds `Interp`s that read `ctx` and `EngineServices`.

## Options

### A. Pass a per-room world through the engine

Replace the globals with an explicit world argument.

- About 250 references across the headless modules (`G` 73, `ctx` 77, `defaultWorld` 55, RNG 38,
  others). `param`, `makeActor`, `rnd` and friends would each need a new argument, and 38 files in
  the engine import these modules.
- The same code runs single-player, so this is the option that puts byte-identical goldens and RNG
  order at risk. The frozen plugin and script APIs also expose these globals.
- One missed reference is a silent leak between rooms, including after an `await`.
- It would be the tidiest end state, and the only option where many worlds share one engine.

### B. One private copy of the engine per room (chosen)

At build time, bundle the whole room (`RoomWorld`, `Zone` and engine) into one function,
`instantiateRoomEngine(window, globalThis, location)`. Calling it runs every module's top level
again, so each room gets its own copy of everything in the table above. The three parameters give
each copy a private stand-in for the globals `headless-env.ts` writes.

- **No `src/engine` changes.** Single-player cannot change.
- The room talks to its copy only through `RoomSim`/`RoomOutbox`, the same boundary the Node worker
  thread uses today.
- State added to the engine later is isolated automatically.
- It is ordinary code in the deployed script, so nothing is evaluated at runtime.
- Cost: a build step before `wrangler deploy`, run automatically through Wrangler's
  [`build.command`][build], and about 220 KB (unminified) more script.

Measured in Node with the co-op demo; Cloudflare's hardware will differ:

| Per room | Cost |
|---|---|
| Engine copy | 35 KB, 0.3 ms once |
| Parsed game JSON (each room already does this) | 177 KB |
| Room state, 4 players | 27 KB |
| CPU, 4 idle players at 60 ticks a second | about 0.06% of a core |

### C. A real isolate per room (Dynamic Workers)

Workers have no threads: `node:worker_threads` and `node:vm` are stubs. The way to get an isolate
per room is a [Dynamic Worker][dyn], loaded by the room's Durable Object under the room's ID.

- The strongest isolation: separate memory, so one heavy room cannot use up another's 128 MB.
- [Workers Paid plan only][dynprice], with a charge per Dynamic Worker per day beyond the included
  1,000 a month. That ends free-plan hosting, which our guide recommends.
- Every message crosses between isolates, and the inner Worker's lifetime must be managed too.
- Option B's `RoomSim` boundary is the one this would need, so B does not rule out C later.

### Rejected: swapping globals in and out around each tick

Battles suspend on `await` and resume between ticks, when another room's globals may be loaded.
`AsyncLocalStorage` could follow the `await`s, but only by turning `G` and `ctx` into lookups that
single-player would also run.

## How the choices handle the hard parts

| | A. Explicit world | B. Copy per room | C. Isolate per room |
|---|---|---|---|
| Rooms' events and battles interleaving | Safe if no reference is missed | Safe: a resumed `await` is still inside its own copy | Safe |
| Shared 128 MB | Shared | Shared; roughly 240 KB a room with the demo | Separate |
| Hibernation or restart | State lost | State lost | State lost, in two places |
| `script` commands | Blocked | Blocked | Blocked |
| Free plan | Yes | Yes | No |
| Risk to single-player | High | None | None |

**Memory.** A game with large embedded assets costs more, because each room parses its own copy of
the JSON. That is already true today. Sharing one parsed copy is possible later, but only after
proving the engine never writes to it.

**Hibernation and restarts.** A battle is suspended JavaScript, so it cannot be saved and resumed
under any option. A room with connected players does not hibernate, because its tick timer
[prevents it][life]. Cloudflare can still restart an object, for example on a deploy, and that
resets the room, as it did before. When a socket outlives the room's memory, its player is sent "The
room was closed" and can rejoin with the same code, instead of being left in a frozen room.

**`script` commands.** Workers [do not allow `eval` or `new Function`][std]. A newer flag allows
them [only during startup][eval], before the game is loaded. `workerd` confirms:
`EvalError: Code generation from strings disallowed for this context`. On Cloudflare:

- a `script` command is skipped and logged, and the event carries on;
- an imported RPG Maker script *condition* counts as "not met";
- the room logs one warning at startup if the game uses either, and the hosting guide says so.

`shared/formula.ts` is unaffected: it has its own parser. The demo's four `script` commands only set
a screen transition, which already does nothing on a server.

**Cost.** Rooms already tick 60 times a second while anyone is connected, so billed time does not
change. The free plan's 13,000 GB-s a day is [about 28 room-hours a day][price], before and after.

## What was built

- `server/build-room-engine.mjs` bundles `server/src/room-engine/entry.ts` into
  `server/src/cf/generated/room-engine.js` (not checked in). `wrangler.jsonc` runs it before
  `wrangler dev` and `wrangler deploy`.
- `server/src/core/isolated-room.ts` makes one engine copy per room; `server/src/cf/room-do.ts` uses
  it. `ENGINE_ROOMS = "off"` returns to walk and chat, like Node's `--no-engine-rooms`.
- `room-do.ts` also gained three fixes that matter more once rooms hold battles: players connecting
  while a room is still loading now share one room; the tick makes up for lost time, as the world
  object already does; and an error in one tick can no longer keep an empty room running.
- `tests-unit/cf-engine-rooms.test.ts` runs two rooms' battles overlapping in one process. Every
  frame each room sends must equal the frames it sends when it plays alone with the same seed. A
  control test runs both rooms on one shared engine and shows the leak.
- Checked by hand in local `workerd` through `wrangler dev`: two rooms of the co-op demo, two players
  each, teamed up and won the Practice Dummy fight at the same time.

As on Node, events and battles run on the game's **start map only**. Persistent worlds on Cloudflare
(`BeaconWorldDO`) stay walk and chat.

## Deploy steps for Driftwood

Nothing here has been run. Deploying **closes every open room** on the relay; players can rejoin
with the same code. The game stored in KV does not need to change.

1. Merge this branch, then from the repo root:

   ```powershell
   cd server
   npm install
   npx wrangler deploy
   ```

   The output should include `built ...room-engine.js` before the upload.
2. Check the relay answers: <https://beacon.rpgatlas.app/health> should show `"ok":true`.
3. Open the co-op demo in two browser windows. **Play Together ▸ Create Room** in one, **Join a Room**
   in the other, then **Team Up** and start the Practice Dummy fight. Both should win.
4. If the Practice Dummy event does nothing, the relay's copy of the demo may be older than the
   dummy. Upload the current one, then try again in a new room:

   ```powershell
   npx wrangler kv key put --binding=GAME project --path ../Atlas_Quest_Coop.json --remote
   ```

5. Once it works, update the two places in `wiki/Making-Your-Game-Multiplayer.md` that say the free
   relay is walk-and-chat only, and the matching line in `wiki/Hosting-a-World.md` ("the demo's
   shared battle still needs a server you run"), then run `node scripts/build-docs-site.mjs`.

**To undo:** `npx wrangler rollback` returns to the previous version. Or set `ENGINE_ROOMS` to
`"off"` in `server/wrangler.jsonc` and deploy again.

[mem]: https://developers.cloudflare.com/durable-objects/reference/in-memory-state/
[life]: https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/
[std]: https://developers.cloudflare.com/workers/runtime-apis/web-standards/
[eval]: https://developers.cloudflare.com/workers/configuration/compatibility-flags/
[dyn]: https://developers.cloudflare.com/dynamic-workers/
[dynprice]: https://developers.cloudflare.com/dynamic-workers/pricing/
[price]: https://developers.cloudflare.com/durable-objects/platform/pricing/
[build]: https://developers.cloudflare.com/workers/wrangler/custom-builds/
