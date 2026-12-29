"use strict";
/* RPGAtlas - tests/boats-and-events.test.js
   An event in the water stops a boat or a ship, the way it stops the player on
   foot, and answers from the deck. That is what lets a whirlpool close off part
   of the sea (the Lantern Sea in Atlas Quest). An airship flies over it.
   GPL-3.0-or-later (see LICENSE). */

const assert = require("node:assert/strict");
const path = require("node:path");
const vm = require("node:vm");
const { buildSync } = require("esbuild");

const root = path.resolve(__dirname, "..");
const from = (file) => JSON.stringify(path.join(root, file).replace(/\\/g, "/"));
const code = buildSync({
  stdin: {
    contents: `export { ctx } from ${from("src/engine/state/engine-context.ts")};
export { G } from ${from("src/engine/state/game-state.ts")};
export { playerStepPassable, eventOffTheBow } from ${from("src/engine/scenes/map-runtime.ts")};`,
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  format: "cjs",
  write: false,
  platform: "node",
  logLevel: "silent",
}).outputFiles[0].text;

const WATER = 7;
const mod = { exports: {} };
vm.runInNewContext(code, {
  module: mod,
  exports: mod.exports,
  require,
  console,
  window: { RPGAtlasDeps: { Assets: { TILE: 48, tiles: { [WATER]: { id: WATER, key: "water", pass: false } } }, RA: {} } },
  location: { search: "" },
  URLSearchParams,
});
const { ctx, G, playerStepPassable, eventOffTheBow } = mod.exports;

// Three tiles of water in a row, with the hero's boat on the left one, facing right.
ctx.map = {
  width: 3, height: 1, loop: false, zones: [], passOv: [0, 0, 0],
  layers: { ground: [WATER, WATER, WATER], decor: [0, 0, 0], decor2: [0, 0, 0] },
};
ctx.Input = { pressed: () => false };
G.player = { x: 0, y: 0, dir: 2 };
const event = (page, x = 1) => ({
  x, y: 0, tx: x, ty: 0, erased: false,
  page: { priority: "same", through: false, trigger: "touch", commands: [{ t: "text" }], ...page },
});

G.vehicle = "boat";
ctx.evRTs = [];
assert.equal(playerStepPassable(1, 0), true, "a boat sails open water");
assert.equal(eventOffTheBow("touch"), undefined, "open water starts nothing");

const whirlpool = event({});
ctx.evRTs = [whirlpool];
for (const vehicle of ["boat", "ship"]) {
  G.vehicle = vehicle;
  assert.equal(playerStepPassable(1, 0), false, `a whirlpool stops a ${vehicle}`);
  assert.equal(eventOffTheBow("touch"), whirlpool, `sailing a ${vehicle} into it starts it`);
  assert.equal(eventOffTheBow("action"), undefined, "a touch event does not wait for the action button");
}
G.vehicle = "airship";
assert.equal(playerStepPassable(1, 0), true, "an airship flies over it");
assert.equal(eventOffTheBow("touch"), undefined, "and does not start it");
G.vehicle = null;
assert.equal(eventOffTheBow("touch"), undefined, "on foot the ordinary rules decide");

G.vehicle = "boat";
whirlpool.erased = true;
assert.equal(playerStepPassable(1, 0), true, "once it is gone, the way is open");

ctx.evRTs = [event({ priority: "below" })];
assert.equal(playerStepPassable(1, 0), true, "what lies below the player stops nobody");
assert.equal(eventOffTheBow("touch"), undefined, "and stays quiet under a boat");

const fisher = event({ trigger: "action" });
ctx.evRTs = [fisher];
assert.equal(eventOffTheBow("action"), fisher, "the action button talks to who is in the way");
ctx.evRTs = [event({ trigger: "action", commands: [] })];
assert.equal(eventOffTheBow("action"), undefined, "an event with nothing to say is only an obstacle");
assert.equal(playerStepPassable(1, 0), false);

console.log("Boats and events tests passed.");
