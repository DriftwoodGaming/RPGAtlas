/* RPGAtlas — tests/system-sounds.test.js
   Moments that got a sound of their own (menu, shop, victory…) must not change a game
   whose author had picked sounds for the old, shared ones. GPL-3.0-or-later. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = vm.createContext({ console, window: {}, Assets: { T: {} } });
context.window = context;
vm.runInContext(fs.readFileSync("js/plugins.js", "utf8"), context, { filename: "js/plugins.js" });
vm.runInContext(fs.readFileSync("js/data.js", "utf8"), context, { filename: "js/data.js" });
const RA = vm.runInContext("RA", context);
const soundsOf = (sounds) => RA.migrateProject({ meta: { engine: "rpgatlas" }, maps: [], system: { sounds } }).system.sounds;

// Never touched: the old defaults become the new ones.
let s = soundsOf({ ok: "ok", equip: "item", levelup: "levelup" });
assert.equal(s.equip, "equip"); assert.equal(s.shop, "coin");
assert.equal(s.menu, "open"); assert.equal(s.victory, "victory");

// Chosen by the author: heard in both places, exactly as before.
s = soundsOf({ ok: "cursor", equip: "asset:audio/clink", levelup: "asset:audio/yay" });
assert.equal(s.equip, "asset:audio/clink"); assert.equal(s.shop, "asset:audio/clink");
assert.equal(s.menu, "cursor"); assert.equal(s.victory, "asset:audio/yay");

// Already split: picking "item" for gear now is a real choice, and loading twice is stable.
s = soundsOf({ equip: "item", shop: "coin", ok: "cursor", menu: "open", levelup: "chest", victory: "victory" });
assert.equal(s.equip, "item"); assert.equal(s.menu, "open"); assert.equal(s.victory, "victory");
assert.deepEqual({ ...soundsOf({ ...s }) }, { ...s });

// Every moment has a sound by default.
for (const def of RA.SYSTEM_SOUNDS) assert.ok(soundsOf({})[def.key], def.key);
console.log("system-sounds: ok");
