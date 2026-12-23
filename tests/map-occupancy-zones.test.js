"use strict";
/* Who may step where, and what happens on arrival: the real map/zone runtime,
   bundled with esbuild and driven headless (same pattern as action-combat). */
const assert = require("node:assert/strict");
const path = require("node:path");
const vm = require("node:vm");
const { buildSync } = require("esbuild");

const root = path.resolve(__dirname, "..");
const at = (p) => JSON.stringify(path.join(root, p).replace(/\\/g, "/"));
const out = buildSync({
  stdin: {
    contents: `
      export { canEntityPass, blockingEventAt, updateMapCombat } from ${at("src/engine/scenes/map-runtime.ts")};
      export { resetZoneState, seedZonePresence, updateZonePresence } from ${at("src/engine/scenes/zone-runtime.ts")};
      export { ctx } from ${at("src/engine/state/engine-context.ts")};
      export { G } from ${at("src/engine/state/game-state.ts")};`,
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "cjs", write: false, platform: "node", logLevel: "silent",
}).outputFiles[0].text;
const mod = { exports: {} };
const weather = [];
const window = {
  RPGAtlasDeps: {
    Assets: { TILE: 48, tiles: [{ pass: false }, { pass: true }] },
    RA: { byId: (l, id) => (l || []).find((x) => x.id === id), traitsOf: () => [] },
    Sfx: { play() {}, getBuses: () => ({}) }, Music: { play() {} },
  },
  Atlas: { state: { weather: "none", weatherPower: 5 }, weather: (k) => weather.push(k) },
};
vm.runInNewContext(out, {
  module: mod, exports: mod.exports, require, console, window, location: { search: "" }, URLSearchParams,
});
const { ctx, G, canEntityPass, blockingEventAt, updateMapCombat } = mod.exports;
const { resetZoneState, seedZonePresence, updateZonePresence } = mod.exports;

const W = 10, fill = (v) => new Array(W * W).fill(v);
ctx.map = {
  id: 1, width: W, height: W, events: [],
  layers: { ground: fill(1), decor: fill(0), decor2: fill(0), over: fill(0) },
};
ctx.proj = { system: {}, autotiles: [], enemies: [] };
const ev = (id, x, y, extra = {}) => ({
  ev: { id }, x, y, rx: x, ry: y, tx: x, ty: y, moving: false, erased: false, route: null,
  page: { priority: "same", through: false, moveType: "fixed", commands: [] }, ...extra,
});

// ---- a tile someone is already walking onto is taken ----
const walker = ev(1, 2, 2, { moving: true, tx: 3, ty: 2 });
const other = ev(2, 4, 2);
ctx.evRTs = [walker, other];
G.player = { x: 8, y: 8, tx: 8, ty: 8, rx: 8, ry: 8, moving: false };
assert.equal(canEntityPass(other, 3, 2), false, "a tile being walked onto is reserved");
assert.equal(canEntityPass(other, 2, 2), false, "the tile being left stays taken until the step ends");
assert.equal(canEntityPass(other, 5, 2), true, "free tiles stay free");
assert.equal(blockingEventAt(3, 2), walker, "the player is blocked by it too");
walker.moving = false; walker.x = walker.tx = 2;
assert.equal(canEntityPass(other, 3, 2), true, "a stale target on a standing character reserves nothing");
Object.assign(G.player, { x: 6, y: 5, tx: 7, ty: 5, moving: true });
assert.equal(canEntityPass(other, 7, 5), false, "an event can't step where the player is stepping");
walker.moving = true; walker.tx = 3; walker.page.through = true;
assert.equal(canEntityPass(other, 3, 2), true, "through events reserve nothing");

// ---- enemies don't hurt the player while an event holds them still ----
const wolf = ev(3, 5, 5, { combat: { hp: 5, invuln: 0, hurtFlash: 0, attackCooldown: 0, stagger: 0 } });
wolf.page.combat = { enabled: true, ai: "chase", touchDamage: 3 };
ctx.evRTs = [wolf];
G.player = { x: 5, y: 6, rx: 5, ry: 6, tx: 5, ty: 6, moving: false, hurtInvuln: 0 };
G.party = [{ hp: 20 }];
ctx.blockingRun = true;
updateMapCombat();
assert.equal(G.party[0].hp, 20, "no touch damage during a conversation");
ctx.blockingRun = false;
updateMapCombat();
assert.equal(G.party[0].hp, 17, "touch damage as usual once the player can move");

// ---- arriving inside a zone is not walking into it ----
const zoneMap = {
  id: 2, width: W, height: W, zones: [
    { id: 1, kind: "transfer", shape: { type: "rect", x: 2, y: 2, w: 2, h: 2 }, transfer: { mapId: 1, x: 0, y: 0 } },
    { id: 2, kind: "weather", shape: { type: "rect", x: 2, y: 2, w: 2, h: 2 }, weather: { kind: "rain" } },
  ],
};
resetZoneState(zoneMap);
seedZonePresence(zoneMap, 2, 2);
assert.deepEqual(weather, ["rain"], "zone weather applies on arrival, before the first step");
assert.equal(updateZonePresence(zoneMap, 3, 2), null, "stepping within the arrival zone does not bounce back");
assert.equal(updateZonePresence(zoneMap, 5, 5), null);
assert.equal(updateZonePresence(zoneMap, 3, 3).mapId, 1, "walking out and back in transfers");

console.log("map occupancy, combat gating and zone arrival OK");
