"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = vm.createContext({
  console,
  Assets: { T: {} },
  window: {},
});
vm.runInContext(fs.readFileSync("js/plugins.js", "utf8"), context, { filename: "js/plugins.js" });
vm.runInContext(fs.readFileSync("js/data.js", "utf8"), context, { filename: "js/data.js" });
vm.runInContext(fs.readFileSync("js/runtime/input.js", "utf8"), context, { filename: "js/runtime/input.js" });

function evaluate(source) {
  return vm.runInContext(source, context);
}

const mapHeroSource = fs.readFileSync("src/engine/scenes/map-hero.ts", "utf8");
const inputWiringSource = fs.readFileSync("src/engine/input.ts", "utf8");

const plain = (v) => JSON.parse(JSON.stringify(v));

const page = evaluate("DataDefaults.newPage()");
assert.deepEqual(plain(page.combat), { enabled: false, enemyId: 0 }, "a new page is nobody to fight, and says no more than that");

// Until version 2.12 a page listed plain numbers. They become the nearest settings of today
// (what those mean is in src/shared/map-foe.ts; tests-unit/map-foe.test.ts reads them back).
const migrated = evaluate(`RA.migrateProject({
  meta: { engine: "rpgatlas", version: 3 },
  plugins: [], assets: {}, system: {}, states: [], skills: [], classes: [],
  maps: [{
    id: 1, name: "Field", width: 3, height: 3,
    layers: { ground: new Array(9).fill(1), decor: new Array(9).fill(0), decor2: new Array(9).fill(0), over: new Array(9).fill(0) },
    shadows: new Array(9).fill(0), passOv: new Array(9).fill(0), heights: new Array(9).fill(0),
    events: [{ id: 1, name: "Wolf", x: 1, y: 1, pages: [{
      name: "", cond: {}, charset: "wolf", dir: 0,
      moveType: "random", trigger: "action", priority: "same", through: false,
      combat: { enabled: true, enemyId: 7, ai: "chase", hp: "25", touchDamage: "3", knockbackTiles: "2", invulnFrames: "18", defeatSelfSwitch: "A" },
      commands: []
    }] }]
  }]
})`);
const combat = migrated.maps[0].events[0].pages[0].combat;
assert.deepEqual(plain(combat), {
  enabled: true, enemyId: 7, defeatSelfSwitch: "A",
  own: { kind: "wanderer", idle: "wander", fight: "chase", touch: true, damage: 3, sight: 5, walls: false, leash: 0, roam: 8, push: 2, solid: 18, hp: 25 },
}, "an old chasing enemy keeps its health, its damage, how far it is pushed and its self-switch");
const again = evaluate("RA").convertActionCombat({ moveType: "random", combat: plain(combat) });
assert.deepEqual(plain(again), plain(combat), "reading a converted page again changes nothing");

const legacy = evaluate(`RA.migrateProject({
  meta: { engine: "rpgatlas", version: 3 },
  plugins: [], assets: {}, system: {}, states: [], skills: [], classes: [],
  maps: [{
    id: 1, name: "Legacy", width: 2, height: 2,
    layers: { ground: [1,1,1,1], decor: [0,0,0,0], decor2: [0,0,0,0], over: [0,0,0,0] },
    shadows: [0,0,0,0], passOv: [0,0,0,0], heights: [0,0,0,0],
    events: [{ id: 1, name: "Old", x: 0, y: 0, pages: [{
      name: "", cond: {}, charset: "", dir: 0,
      moveType: "fixed", trigger: "action", priority: "same", through: false,
      commands: []
    }] }]
  }]
})`);
assert.deepEqual(plain(legacy.maps[0].events[0].pages[0].combat), { enabled: false, enemyId: 0 });

const implicitChase = evaluate(`RA.migrateProject({
  meta: { engine: "rpgatlas", version: 3 },
  plugins: [], assets: {}, system: {}, states: [], skills: [], classes: [],
  maps: [{
    id: 1, name: "Implicit", width: 2, height: 2,
    layers: { ground: [1,1,1,1], decor: [0,0,0,0], decor2: [0,0,0,0], over: [0,0,0,0] },
    shadows: [0,0,0,0], passOv: [0,0,0,0], heights: [0,0,0,0],
    events: [{ id: 1, name: "Wolf", x: 0, y: 0, pages: [{
      name: "", cond: {}, charset: "", dir: 0,
      moveType: "random", trigger: "action", priority: "same", through: false,
      combat: { enabled: true, enemyId: 7, touchDamage: 3 },
      commands: []
    }] }]
  }]
})`);
assert.equal(implicitChase.maps[0].events[0].pages[0].combat.own.fight, "chase", "old enemies that hurt went after the player without being told");
const still = evaluate("RA").convertActionCombat({ moveType: "fixed", combat: { enabled: true, enemyId: 2, ai: "none", touchDamage: 0 } });
assert.deepEqual([still.own.idle, still.own.fight, still.own.touch], ["stand", "ignore", false], "a harmless one that stood still still does");

// The fight reads named actions, never a physical key.
assert.match(mapHeroSource, /ORDERS: Order\[\] = \["attack", "dodge", "switchHero"/, "the hero listens to named actions");
assert.match(mapHeroSource, /I\.consume\(o\)/, "and takes them from the input layer");
for (const source of [inputWiringSource, mapHeroSource]) assert.doesNotMatch(source, /["']Key[A-Z]["']/, "no key is hardcoded");

const handlers = {};
// K is Guard in a new game; a player who puts Attack there gets Attack (Guard gives way).
const bindings = evaluate("RA").mergeInputBindings(null, { keyboard: { attack: ["KeyK"] } });
assert.deepEqual(plain(bindings.keyboard.guard), ["KeyC"], "Guard gives way to a key the player chose for something else");
const Input = evaluate("createInputSystem")({
  defaultBindings: bindings,
  document: { addEventListener(type, fn) { handlers[type] = fn; } },
  window: { addEventListener() {} },
  navigator: { getGamepads: () => [] },
  isMenuOpen: () => false,
  onMenuNav() {},
});
Input.attachDOM();
const keyEvent = (code) => ({ code, repeat: false, preventDefault() {} });

handlers.keydown(keyEvent("KeyF"));
Input.poll();
assert.equal(Input.consume("attack"), false, "the old default key does not attack after rebinding");
handlers.keyup(keyEvent("KeyF"));

handlers.keydown(keyEvent("KeyK"));
Input.poll();
assert.equal(Input.consume("attack"), true, "the remapped key triggers the Attack action");

console.log("Action combat tests passed.");
