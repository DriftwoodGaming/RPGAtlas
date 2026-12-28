/* RPGAtlas — scripts/build-atlas-quest.mjs
   Builds the sample game, Atlas_Quest.json: "The Light of Driftwood Shore", a
   short adventure with a beginning, a middle and an end, made only from art and
   sound that ships with the app and from pieces on the Studio's own shelf.

       node scripts/build-atlas-quest.mjs

   Same input, same output: running it again changes nothing. It keeps the
   database (classes, skills, items…) that is already in Atlas_Quest.json and
   rewrites the maps, events, quests and the few entries the story adds.
   tests-unit/atlas-quest.test.ts walks every map to prove the game can be
   finished. The older five-map sample lives on as a test fixture in
   tests-e2e/fixtures/atlas-quest.json.
   GPL-3.0-or-later (see LICENSE). */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const file = join(root, "Atlas_Quest.json");
const read = (f) => readFileSync(join(root, f), "utf8");
const project = JSON.parse(read("Atlas_Quest.json"));

// ------------------------------- the app's own helpers -------------------------------
const bundled = await build({
  stdin: {
    contents: `export * from "./src/shared/piece-library"; export * from "./src/shared/build-edit"; export * from "./src/shared/moods"; export { pieceBox } from "./src/shared/blocks";`,
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "esm", write: false, logLevel: "error",
});
const lib = await import("data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64"));

// The tile list, from the app's art scripts (nothing is painted here).
const sandbox = { console, Math, performance, document: { createElement: () => ({ getContext: () => null }) } };
sandbox.window = sandbox.self = sandbox;
vm.createContext(sandbox);
for (const f of ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things", "art-people", "art-battlers", "art-monsters", "assets"]) {
  vm.runInContext(read(`js/${f}.js`), sandbox, { filename: f });
}
// A fresh project numbers the newer tiles in list order, straight after the first 58.
const tiles = vm.runInContext(`(() => {
  const T = AtlasArt.tiles, out = Assets.tiles.map((t) => t && { key: t.key, plain: t.key, name: t.name, pass: !!t.pass, terrain: !!t.terrain, prop: T.prop(t.key) });
  for (const [art, name, pass] of T.EXTRA) {
    const terrain = T.isGround(art);
    out.push({ key: "atlas:" + art + (pass ? (terrain ? ".terrain" : ".pass") : ""), plain: art, name, pass, terrain, prop: T.prop(art) });
  }
  return JSON.stringify(out);
})()`, sandbox);
const TILES = JSON.parse(tiles);
const idOf = new Map(TILES.map((t, i) => [t && t.plain, i]));
const T = (key) => {
  const id = idOf.get(key);
  if (!id) throw new Error("No tile called " + key);
  return id;
};
const shelf = new Map(lib.shelfItems((k) => idOf.get(k) || 0).map((i) => [i.id, i]));
const copy = (v) => JSON.parse(JSON.stringify(v));

/** Repeatable "random" numbers, one stream per map. */
function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
}

// ------------------------------- a small map kit -------------------------------
const DOWN = 0, LEFT = 1, RIGHT = 2, UP = 3;

class MapMaker {
  constructor(id, name, width, height, ground, more) {
    const zeros = () => new Array(width * height).fill(0);
    this.map = {
      id, name, width, height, tilesetId: 1, music: "none", encounters: { troops: [], rate: 0 },
      layers: { ground: new Array(width * height).fill(T(ground)), decor: zeros(), decor2: zeros(), over: zeros() },
      shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), events: [], lights: [],
      build: { pieces: [] }, ...more,
    };
    this.taken = new Set();   // squares scattered plants must leave alone
    this.rnd = dice(id * 7919 + 13);
  }
  look(mood, more) {
    this.map.hd2d = { ...lib.withMood({ tilt: 50 }, lib.MOODS.find((m) => m.id === mood)), dropShadows: true, water: true, fxaa: true, ...more };
    return this;
  }
  at(x, y) { return y * this.map.width + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height; }
  keep(x, y, w = 1, d = 1) {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) this.taken.add(i + "," + j);
    return this;
  }
  free(x, y, w = 1, d = 1) {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) if (!this.inside(i, j) || this.taken.has(i + "," + j)) return false;
    return true;
  }
  ground(key, x, y, w, d) {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) if (this.inside(i, j)) this.map.layers.ground[this.at(i, j)] = T(key);
    return this;
  }
  /** A soft-edged patch. */
  blob(key, cx, cy, rx, ry, over) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!this.inside(x, y)) continue;
      const far = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (far + (this.rnd() - 0.5) * 0.35 > 1) continue;
      if (over && this.map.layers.ground[this.at(x, y)] !== T(over)) continue;
      this.map.layers.ground[this.at(x, y)] = T(key);
    }
    return this;
  }
  /** A road through the given corners, `wide` squares across, kept clear. */
  road(key, corners, wide = 2) {
    for (let n = 1; n < corners.length; n++) {
      const [ax, ay] = corners[n - 1], [bx, by] = corners[n];
      const x = Math.min(ax, bx), y = Math.min(ay, by);
      const w = Math.abs(ax - bx) + wide, d = Math.abs(ay - by) + wide;
      this.ground(key, x, y, w, d).keep(x, y, w, d);
    }
    return this;
  }
  add(pieces, x, y, z = 0) {
    const set = lib.movedTo(copy(pieces), x, y, z);
    for (const p of lib.adopt(this.map.build, set)) {
      if (p.kind === "light") continue;
      const b = lib.pieceBox(p);
      this.keep(Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w), Math.ceil(b.d));
    }
    return this;
  }
  /** Something from the Studio's shelf. `turn` is in quarter turns. */
  put(id, x, y, { z = 0, turn = 0, change } = {}) {
    const item = shelf.get(id);
    if (!item) throw new Error("Nothing on the shelf called " + id);
    const set = copy(item.pieces);
    for (let i = 0; i < turn; i++) lib.turnSet(set);
    if (change) set.forEach(change);
    return this.add(set, x, y, z);
  }
  /** One upright picture: a tree, a barrel, a sign. */
  prop(key, x, y, more = {}) {
    const t = TILES[T(key)];
    const p = { ...lib.propFromTile(T(key), t.key, t.name.replace(/ \(passable\)$/, ""), t.prop), ...more };
    return this.add([p], x, y, more.z || 0);
  }
  props(key, ...places) { for (const [x, y, more] of places) this.prop(key, x, y, more); return this; }
  block(top, front, x, y, w, d, h, more = {}) {
    return this.add([{ id: 1, kind: "block", name: "Block", x: 0, y: 0, z: 0, w, d, h, top: T(top), front: T(front), ...more }], x, y, more.z || 0);
  }
  ramp(kind, top, front, x, y, w, d, h, dir, z = 0) {
    return this.add([{ id: 1, kind, name: kind === "stairs" ? "Stairs" : "Slope", x: 0, y: 0, z: 0, w, d, h, dir, top: T(top), front: T(front) }], x, y, z);
  }
  light(x, y, color, radius) { this.map.lights.push({ rx: x, ry: y, color, radius }); return this; }
  /** Plants and stones on squares nobody needs. `kinds` may repeat for luck. */
  scatter(kinds, x, y, w, d, chance, ground) {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (this.rnd() > chance) continue;
      const key = kinds[Math.floor(this.rnd() * kinds.length)];
      const size = (TILES[T(key)].prop || {}).size || [1, 1];
      if (!this.free(i, j, size[0], 1)) continue;
      if (ground && ![0, size[0] - 1].every((k) => ground.map(T).includes(this.map.layers.ground[this.at(i + k, j)]))) continue;
      this.prop(key, i, j);
    }
    return this;
  }
  /** A thick border of trees, open where roads leave the map. */
  hem(kinds, rows = 2) {
    const { width: W, height: H } = this.map;
    for (let r = 0; r < rows; r++) {
      for (const y of [r, H - 1 - r]) for (let x = r % 2; x < W - 1; x += 2) if (this.free(x, y, 2, 1)) this.prop(kinds[Math.floor(this.rnd() * kinds.length)], x, y);
      for (const x of [r * 2, W - 2 - r * 2]) for (let y = rows; y < H - rows; y += 1) if ((y + r) % 2 === 0 && this.free(x, y, 2, 1)) this.prop(kinds[Math.floor(this.rnd() * kinds.length)], x, y);
    }
    return this;
  }
  event(name, x, y, ...pages) {
    const id = this.map.events.length + 1;
    this.map.events.push({ id, name, x, y, pages });
    this.keep(x, y);
    return id;
  }
}

// ------------------------------- event words -------------------------------
const NO_COMBAT = { enabled: false, enemyId: 0, ai: "none", hp: 0, touchDamage: 0, knockbackTiles: 1, invulnFrames: 24, defeatSelfSwitch: "" };
const when = (c = {}) => ({ switchId: 0, varId: 0, varVal: 0, selfSw: "", questId: 0, questStatus: "active", objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed", ...c });
const page = (charset, commands, more = {}) => ({
  name: "", cond: when(more.cond), charset, dir: more.dir || DOWN, moveType: more.move || "fixed",
  ...(more.stay ? { maxDistance: more.stay } : {}),
  trigger: more.trigger || "action", priority: more.priority || "same", through: !!more.through, combat: { ...NO_COMBAT }, commands,
});
/** Nothing to see and nothing in the way. */
const gone = (cond) => page("", [], { cond, priority: "below", through: true });
const step = (commands, cond) => page("", commands, { cond, trigger: "touch", priority: "below", through: true });

const FIT = { shrinkWidth: true, shrinkHeight: true }; // message windows only as big as their words
const say = (name, ...lines) => ({ t: "text", ...FIT, name, text: lines.join("\n") });
const tell = (...lines) => say("", ...lines);
const se = (name) => ({ t: "se", name });
const wait = (frames) => ({ t: "wait", frames });
const sw = (id, val = true) => ({ t: "switch", id, val });
const self = (key = "A") => ({ t: "selfsw", key, val: true });
const go = (mapId, x, y, dir) => ({ t: "transfer", mapId, x, y, dir });
const give = (id, val = 1, kind = "item") => ({ t: "item", kind, id, op: "add", val });
const gold = (val) => ({ t: "gold", op: "add", val });
const ask = (options, ...branches) => ({ t: "choices", options, branches });
const iff = (cond, then, other = []) => ({ t: "if", cond, then, else: other });
const on = (id) => ({ kind: "switch", id, val: true });
const flash = (color, duration = 40) => ({ t: "flash", color, opacity: 0.9, duration, wait: true });
const shake = (power = 4, duration = 40) => ({ t: "shake", power, speed: 6, duration, wait: true });
const balloon = (target, balloonId) => ({ t: "balloon", target, balloonId, wait: true });
const steps = (target, ...list) => ({ t: "move", target, steps: list, wait: true });
const fight = (troopId, onWin, more = {}) => ({ t: "battle", troopId, escape: true, lose: false, onWin, ...more });

const REST = [se("heal"), { t: "heal", full: true }, tell("The party rests. HP and MP are full again!"), { t: "save" }];
const savePoint = (m, x, y) => m.event("Save Crystal", x, y, page("savepoint", REST));
const chest = (m, x, y, what, ...prizes) => m.event("Chest", x, y,
  page("chest", [se("chest"), ...prizes, tell(`Found ${what}!`), self()]),
  page("chest_open", [tell("The chest is empty.")], { cond: { selfSw: "A" } }));
const sign = (m, x, y, ...lines) => m.event("Sign", x, y, page("sign", [tell(...lines)]));
/** A creature you can see coming. Beat it and it stays beaten. */
const creature = (m, name, charset, x, y, troopId, stay = 3) => m.event(name, x, y,
  page(charset, [fight(troopId, [self()])], { trigger: "touch", move: stay ? "random" : "fixed", stay }),
  gone({ selfSw: "A" }));

// ------------------------------- story numbers -------------------------------
const S = { intro: 1, runes: 2, flames: 3, crystal: 4, gloom: 5, lit: 6, cat: 7, wolves: 8, ending: 9 };
const V = { runes: 1 };
const Q = { light: 1, tonic: 2, wolves: 3, cat: 4 };
const M = { village: 1, inn: 2, cottage: 3, woods: 4, cave: 5, shore: 6, dawn: 7, lesson: 8 };
const ITEM = { potion: 1, hiPotion: 2, ether: 3, tonic: 5, apple: 6, crystal: 9 };
const TROOP = { slimes: 1, bats: 2, ghosts: 4, wasps: 5, wolf: 12, caps: 13, shards: 14, guardian: 15, gloom: 16, slime: 17, imps: 18, crabs: 19, twoBats: 20 };

// ============================== 1. Meridian Village ==============================
function village() {
  const m = new MapMaker(M.village, "Meridian Village", 40, 32, "grass", {
    music: "town", ambience: [{ key: "builtin:forest", vol: 0.35 }],
  }).look("morning", { tilt: 48 });
  m.blob("clover", 9, 13, 6, 4).blob("meadow", 30, 14, 6, 4).blob("flowers", 26, 27, 5, 3).blob("meadow", 12, 27, 4, 3).blob("tallgrass", 35, 24, 3, 4);

  // Roads: north to the woods, a square in the middle, a lane to each door.
  m.road("cobblestone", [[19, 0], [19, 29]], 2);
  m.road("path", [[7, 9], [7, 11]], 2).road("path", [[7, 11], [18, 11]], 1).road("path", [[17, 11], [17, 13]], 1);
  m.road("path", [[31, 9], [31, 16]], 2).road("path", [[26, 16], [31, 16]], 2);
  m.road("path", [[5, 18], [14, 18]], 2);
  m.road("path", [[26, 19], [33, 19]], 1).road("path", [[33, 19], [33, 21]], 1);
  m.ground("plaza", 14, 13, 12, 8).keep(14, 13, 12, 8);

  // Homes.
  m.put("house-family", 5, 4);
  m.event("Elder's door", 7, 7, page("", [se("knock"), tell("Nobody answers. Elder Rowan is out in the square.")], { trigger: "touch", priority: "below", through: true }));
  m.put("inn", 28, 4);
  m.event("Inn door", 31, 7, page("", [se("door"), go(M.inn, 6, 7, UP)], { trigger: "touch", priority: "below", through: true }));
  m.put("house-small", 4, 14);
  m.event("Cottage door", 5, 16, page("", [se("door"), go(M.cottage, 5, 6, UP)], { trigger: "touch", priority: "below", through: true }));
  m.put("church", 13, 2);
  for (const x of [14, 15]) m.event("Chapel door", x, 9, page("", [tell("It is quiet inside. Bren must be out for a walk.")], { trigger: "touch", priority: "below", through: true }));

  // The windmill on its hill.
  m.block("grass", "cliff", 32, 22, 6, 7, 1).ramp("stairs", "stonefloor", "wall_stone", 33, 20, 2, 2, 1, DOWN);
  m.put("windmill-house", 34, 23, { z: 1 });
  chest(m, 37, 27, "2 Potions", give(ITEM.potion, 2));

  // The square.
  m.prop("fountain", 19, 16);
  m.props("lamp_post", [14, 13], [25, 13], [14, 20], [25, 20]);
  m.put("lantern-pair", 16, 12);
  m.prop("market_stall", 21, 13).prop("crate_apples", 23, 13).prop("stall_bread", 15, 14).prop("barrel", 24, 14);
  m.prop("notice_board", 17, 13).props("bench_wood", [15, 19], [23, 19]);
  m.props("bush_rose", [18, 17], [21, 17]);
  m.event("Notice Board", 17, 13, page("", [tell("\\c[2]VILLAGE NEWS\\c[0]", "The lighthouse at Driftwood Shore is still dark.", "Boats are asked to stay in harbour."),
    tell("Lost: one ginger cat. Answers to Biscuit.", "Or to the sound of a biscuit tin.")]));

  // The pond, with a little pier.
  m.blob("beach", 8, 25, 6.5, 5, "grass").blob("water", 8, 25, 5, 3.6);
  m.ground("water", 5, 23, 6, 4);
  m.block("woodfloor", "wall_log", 11, 24, 3, 1, 0.5).block("woodfloor", "wall_log", 9, 24, 2, 1, 0.5);
  m.ground("beach", 13, 23, 2, 3).road("path", [[14, 24], [18, 24]], 1);
  m.props("cattails", [3, 22], [4, 28], [12, 27]).prop("rowboat", 6, 26);
  m.event("Angler", 9, 24, page("villager_m", [say("Fenn", "Fish bite better when the lighthouse is lit.", "They like to see what they're eating.")], { dir: LEFT }));

  // The farm.
  m.put("bed-crops", 24, 23).put("bed-tilled", 24, 26).prop("scarecrow", 28, 24).props("pumpkin", [28, 27], [29, 26]).prop("hay_roll", 29, 28);
  m.event("Hen", 23, 25, page("chicken", [se("chirp"), tell("Cluck.")], { move: "random", stay: 2 }));
  m.event("Farmer", 23, 28, page("farmer", [say("Odell", "Big pumpkins this year. Small carrots.", "The rabbits and I have an understanding.")]));

  // ---- people ----
  const R = "Elder Rowan";
  m.event("Opening", 0, 0,
    page("", [
      { t: "access", kind: "menu", enabled: false },
      wait(30),
      { t: "text", ...FIT, name: "", background: 1, position: 1, text: "For a hundred years, one lamp has watched over\n\\c[2]Driftwood Shore\\c[0] and guided every boat home." },
      { t: "text", ...FIT, name: "", background: 1, position: 1, text: "Last night, for the first time,\nthe lighthouse went dark." },
      steps("player", "up", "up", "up"),
      say(R, "\\n[1]! Good, you're awake.", "The lighthouse has lost its crystal, and a fog", "is creeping inland. Nobody dares to sail."),
      say(R, "There is only one place to find another:", "\\c[2]Whispering Cave\\c[0], beyond the woods to the north.", "Bring back a crystal, and we can light the lamp."),
      say("Mira", "Then I'm coming too. You swing the sword,", "I'll bring the fireballs."),
      { t: "party", op: "add", actorId: 2 }, se("levelup"), tell("Mira joined the party!"),
      { t: "questStart", questId: Q.light },
      say(R, "Walk with \\input[up] \\input[down] \\input[left] \\input[right], and hold \\input[dash] to run.", "Press \\input[ok] to talk or look at things,", "and \\input[cancel] to open your menu."),
      say(R, "Speak to people before you set off.", "And ask Bren by the chapel to join you.", "Every party needs a healer."),
      { t: "access", kind: "menu", enabled: true },
      sw(S.intro),
    ], { trigger: "auto", priority: "below", through: true }),
    gone({ switchId: S.intro }));
  m.event(R, 19, 21,
    page("elder", [say(R, "The woods are straight up the north road.")]),
    page("elder", [say(R, "Follow the road north, through the woods.", "Three old \\c[2]rune stones\\c[0] keep the cave shut.", "Touch all three and it will open.")], { cond: { switchId: S.intro }, dir: UP }),
    page("elder", [say(R, "You found a crystal? Wonderful!", "Take it through the cave to the shore.", "The lighthouse stands on the eastern cliff.")], { cond: { switchId: S.crystal }, dir: UP }),
    page("elder", [say(R, "I can see the light from here, \\n[1].", "The whole village can. Thank you.")], { cond: { switchId: S.lit }, dir: UP }));
  m.event("Mira", 20, 21, page("heroine", [], {}), gone({ switchId: S.intro }));
  m.event("Bren", 17, 9,
    page("cleric", [
      say("Bren", "Off to Whispering Cave? With no healer?", "That's brave. Or silly. Often it's both."),
      ask(["Come with us!", "Not yet"],
        [{ t: "party", op: "add", actorId: 3 }, se("levelup"), tell("Bren joined the party!", "Bren can \\c[2]Heal\\c[0] in battle and from the menu."), self()],
        [say("Bren", "I'll be right here. I packed sandwiches.")]),
    ]),
    gone({ selfSw: "A" }));
  const wares = [{ kind: "item", id: 1 }, { kind: "item", id: 3 }, { kind: "item", id: 5 }, { kind: "weapon", id: 5 }, { kind: "armor", id: 5 }, { kind: "armor", id: 6 }];
  m.event("Merchant", 22, 14, page("merchant", [say("Poppy", "Potions, bread and one slightly dented shield!", "Everything an adventurer needs."), { t: "shop", goods: wares }]));
  m.event("Guard", 21, 4,
    page("guard", [say("Guard Tam", "There are slimes in the woods. You can see them", "coming, so walk around them if you're tired."), say("Guard Tam", "Or don't! Each fight makes you stronger.")], { dir: DOWN }),
    page("guard", [say("Guard Tam", "The fog has gone. I can see all the way", "to the hills. I didn't know we had hills!")], { cond: { switchId: S.lit } }));
  m.event("Hunter Vale", 23, 9,
    page("ranger", [say("Hunter Vale", "Two \\c[2]dusk wolves\\c[0] came down with the fog.", "They've made their den past the river,", "right beside a rune stone."),
      ask(["We'll chase them off", "Sounds scary"],
        [{ t: "questStart", questId: Q.wolves }, say("Hunter Vale", "Good. Come and see me when it's done.")],
        [say("Hunter Vale", "It is. Come back if you change your mind.")])]),
    page("ranger", [say("Hunter Vale", "Cross the bridge, then look to the south-east.", "Save your strength for them.")], { cond: { questId: Q.wolves } }),
    page("ranger", [say("Hunter Vale", "Not a howl all morning! Here, you earned this."), { t: "questComplete", questId: Q.wolves }], { cond: { questId: Q.wolves, objectiveQuestId: Q.wolves, objectiveIndex: 0 } }),
    page("ranger", [say("Hunter Vale", "The road is safe again. Good hunting.")], { cond: { questId: Q.wolves, questStatus: "completed" } }));
  m.event("Pip", 11, 19,
    page("kid", [say("Pip", "Have you seen my cat? He's ginger and round", "and his name is Biscuit."), say("Pip", "He chased a glowing bug into the woods", "and he won't come home!"), { t: "questStart", questId: Q.cat }, balloon("this", 6)], { move: "random", stay: 2 }),
    page("kid", [say("Pip", "Biscuit likes shiny things.", "And naps. Mostly naps.")], { cond: { questId: Q.cat }, move: "random", stay: 2 }),
    page("kid", [say("Pip", "BISCUIT! You're back!", "Thank you, thank you, thank you!"), { t: "questComplete", questId: Q.cat }, balloon("this", 4)], { cond: { questId: Q.cat, objectiveQuestId: Q.cat, objectiveIndex: 0 } }),
    page("kid", [say("Pip", "Biscuit says thank you too.", "He says it by sitting on my head.")], { cond: { questId: Q.cat, questStatus: "completed" }, move: "random", stay: 2 }));
  m.event("Biscuit", 10, 20, gone(), page("cat", [se("chirp"), tell("Purrrrr.")], { cond: { questId: Q.cat, questStatus: "completed" }, move: "random", stay: 2 }));
  m.event("Grandma Wren", 23, 20, page("grandma", [say("Grandma Wren", "When I was a girl I sailed by that lamp.", "Bring it back, dears. Some of us have boats.")]));
  m.event("Dog", 27, 21, page("dog", [se("chirp"), tell("Woof! It wags its whole body.")], { move: "random", stay: 3 }));
  savePoint(m, 17, 22);
  sign(m, 18, 3, "North: the Whispering Woods", "Watch your step in the fog.");
  for (const x of [19, 20]) m.event("To the woods", x, 0, step([iff(on(S.intro), [go(M.woods, x - 10, 34, UP)])]));

  // Greenery wherever nothing else is.
  m.keep(17, 23, 6, 9);
  m.hem(["tree", "oak", "birch", "tree_fruit", "tree"]);
  m.scatter(["bush_flower", "tulips", "daisies", "poppies", "bush", "rock_small", "birch", "oak", "sunflowers", "bluebells"], 3, 3, 34, 26, 0.13, ["grass", "clover", "meadow", "flowers", "tallgrass"]);
  return m.map;
}

// ============================== 2. The inn, 3. Tilda's cottage ==============================
function room(id, name, w, d, floor, wall, hang, more) {
  const m = new MapMaker(id, name, w, d, floor, more).look("cosy", { tilt: 46, water: false });
  const paint = Object.fromEntries(Object.entries(hang).map(([x, key]) => ["s:" + x + ",1", T(key)]));
  m.block(wall, wall, 0, 0, w, 1, 2, { paint });
  m.block(wall, wall, 0, 1, 1, d - 1, 1).block(wall, wall, w - 1, 1, 1, d - 1, 1);
  return m;
}
function inn() {
  const m = room(M.inn, "The Sleepy Lantern", 13, 9, "woodfloor", "wall_plaster", { 2: "painting", 5: "wall_shelf", 7: "wall_shelf", 10: "wall_clock" }, { music: "tavern" });
  m.block("darkwood", "wall_log", 1, 8, 5, 1, 1).block("darkwood", "wall_log", 7, 8, 5, 1, 1).ground("carpet", 6, 6, 1, 3);
  m.prop("fireplace", 1, 1).prop("bookshelf", 3, 1).prop("counter", 6, 2).prop("counter", 7, 2).prop("counter", 5, 2).prop("keg_tap", 8, 1).prop("wine_rack", 9, 1);
  m.props("table_round", [3, 5], [9, 5]).props("stool", [2, 5], [4, 5], [8, 5], [10, 5]).prop("potted_palm", 11, 1).prop("floor_lamp", 11, 7).prop("barrel", 1, 7);
  m.light(1.5, 2, "#ff9a4a", 260).light(3.5, 5, "#ffc87a", 170).light(9.5, 5, "#ffc87a", 170).light(6.5, 2, "#ffc87a", 200).light(11.5, 6, "#ffd9a0", 170);
  m.event("Innkeeper", 6, 1, page("innkeeper", []));
  m.event("Counter", 6, 2, page("", [
    say("Marlow", "Welcome to the Sleepy Lantern!", "A warm bed is 10 \\g, and breakfast is free."),
    ask(["Stay the night (10 G)", "No, thank you"],
      [iff({ kind: "gold", val: 10, cmp: ">=" },
        [{ t: "gold", op: "sub", val: 10 }, { t: "tint", tone: [-255, -255, -255, 0], frames: 40, wait: true }, se("sleep"), wait(50), { t: "heal", full: true }, { t: "tint", tone: [0, 0, 0, 0], frames: 40, wait: true }, tell("You slept well. HP and MP are full again!")],
        [say("Marlow", "Short of coins? Then the first night is on me."), se("sleep"), { t: "heal", full: true }, tell("HP and MP are full again!")])],
      [say("Marlow", "The door is always open. The hinges are broken.")]),
  ]));
  m.event("Bard", 10, 4, page("bard", [say("Lark", "I'm writing a song about the lighthouse.", "It needs a better ending. No pressure.")]),
    page("bard", [say("Lark", "\"And the lamp was lit, and the boats came home!\"", "See? Much better ending.")], { cond: { switchId: S.lit } }));
  m.event("Sailor", 2, 4, page("sailor", [say("Captain Jory", "I heard something in the fog last night.", "Not the wind. Something \\c[2]hungry\\c[0], that eats light."), say("Captain Jory", "It didn't like Mira's lantern one bit.", "Fire and holy light, that's what I'd use.")]));
  m.event("Exit", 6, 8, step([se("door"), go(M.village, 31, 8, DOWN)]));
  return m.map;
}
function cottage() {
  const m = room(M.cottage, "Tilda's Cottage", 11, 8, "wood_pale", "wall_plaster_white", { 2: "window_white", 5: "portrait", 8: "window_white" }, { music: "town" });
  m.block("wood_pale", "wall_boards_white", 1, 7, 4, 1, 1).block("wood_pale", "wall_boards_white", 6, 7, 4, 1, 1).ground("carpet_green", 4, 3, 3, 2);
  m.prop("stove", 1, 1).prop("cupboard", 2, 1).prop("bookcase_tall", 4, 1).prop("bed_blue", 8, 2).prop("nightstand", 9, 1).prop("spinning_wheel", 1, 4).prop("table_cloth", 5, 4).prop("vase_flowers", 6, 1);
  m.light(1.5, 2, "#ff9a4a", 220).light(9.5, 2, "#ffd9a0", 200).light(5.5, 4, "#ffc87a", 200);
  const bring = { cond: { questId: Q.tonic } };
  m.event("Tilda", 7, 4,
    page("villager_f", [say("Tilda", "Oh, hello! Forgive me if I don't get up.", "This fog has given me a terrible cough."), say("Tilda", "Could you bring me a \\c[2]Potion\\c[0]?", "Poppy sells them in the square."), { t: "questStart", questId: Q.tonic }]),
    page("villager_f", [iff({ kind: "item", itemKind: "item", id: ITEM.potion, count: 1, cmp: ">=" },
      [say("Tilda", "Is that for me? You're very kind.", "Ahh. I can breathe again!"), { t: "questComplete", questId: Q.tonic }, say("Tilda", "Take these. My sister was a mage,", "and I only use them as paperweights.")],
      [say("Tilda", "One Potion, if you please. Poppy sells them", "at her stall in the square.")])], bring),
    page("villager_f", [say("Tilda", "Good as new! Go carefully out there.")], { cond: { questId: Q.tonic, questStatus: "completed" } }));
  m.event("Bed", 8, 2, page("", [tell("A soft bed with a patchwork quilt.")]));
  m.event("Exit", 5, 7, step([se("door"), go(M.village, 5, 17, DOWN)]));
  return m.map;
}

// ============================== 4. The Whispering Woods ==============================
function woods() {
  const m = new MapMaker(M.woods, "Whispering Woods", 46, 36, "forest_floor", {
    music: "forest", ambience: [{ key: "builtin:forest", vol: 0.5 }], battleback: { back1: "atlas:scene/forest" },
  }).look("forest", { tilt: 48 });
  m.blob("grass", 10, 26, 8, 6).blob("moss_ground", 8, 9, 7, 5).blob("grass", 33, 20, 7, 5).blob("leaf_litter", 15, 14, 4, 4).blob("moss_ground", 38, 30, 6, 4).blob("magic_grass", 38, 13, 6, 4);

  // The river, a waterfall at its head, and one way across.
  m.ground("water", 21, 0, 4, 36);
  m.ground("beach", 20, 0, 1, 36).ground("beach", 25, 0, 1, 36);
  m.put("waterfall", 20, 0).keep(20, 0, 6, 36);
  m.put("bridge-wood", 20, 21);

  // Roads.
  m.road("dirt", [[9, 24], [9, 35]], 2).road("dirt", [[9, 21], [19, 21]], 2).road("dirt", [[9, 21], [9, 24]], 2);
  m.road("dirt", [[9, 13], [9, 21]], 1);
  m.road("dirt", [[26, 21], [32, 21]], 2).road("dirt", [[32, 7], [32, 21]], 2);
  m.road("dirt", [[33, 22], [33, 29]], 1).road("dirt", [[33, 29], [37, 29]], 1);
  m.road("magic_grass", [[34, 15], [42, 15]], 1).keep(38, 16, 4, 1);

  // Camp.
  m.put("scene-camp", 12, 15);
  m.event("Ranger", 14, 18, page("elf", [say("Sorrel", "Rest at my fire if you like. The crystal there", "will remember how far you've come."), say("Sorrel", "Three rune stones: one on the mossy cliff,", "one in the fairy glade, one by the wolves' den.")]));
  savePoint(m, 11, 19);

  // First stone: up the ladder on the mossy cliff.
  m.block("moss_ground", "cavewall_moss", 5, 5, 9, 7, 2);
  m.put("vines", 9, 12, { change: (p) => { p.h = 2; } });
  m.keep(9, 12);
  m.props("rock_moss", [6, 6], [12, 6]).prop("tree_silver", 5, 9).prop("bush_blueberry", 12, 10);
  const rune = (x, y, line) => {
    m.prop("rune_stone", x, y, { z: 0, walk: "through", light: { color: "#7af0ff", radius: 120 } });
    return m.event("Rune Stone", x, y,
      page("", [tell(...line), se("magic"), flash("#8ff0ff", 24), { t: "var", id: V.runes, op: "add", val: 1 }, { t: "questAdvanceObj", questId: Q.light, objIndex: 0, amount: 1 }, self(),
        iff({ kind: "var", id: V.runes, cmp: ">=", val: 3 },
          [sw(S.runes), shake(4, 50), se("rumble"), tell("Far away, something heavy moves.", "\\c[2]Whispering Cave\\c[0] is open!")],
          [tell("The rune glows. \\v[1] of 3 are awake.")])]),
      page("sparkle", [tell("The rune hums happily.")], { cond: { selfSw: "A" } }));
  };
  const lift = (z) => { const p = m.map.build.pieces.at(-1); p.z = z; };
  rune(9, 7, ["Moss has grown over the letters.", "You brush it away."]); lift(2);
  chest(m, 6, 7, "a Hi-Potion", give(ITEM.hiPotion));

  // Second stone: the fairy glade, where a certain cat is napping.
  m.put("scene-fairy", 37, 10);
  m.prop("fairy_ring", 40, 15).props("mushrooms_glow", [37, 16], [43, 12]);
  rune(41, 14, ["Tiny lights dance around the stone.", "They seem to be waiting for you."]);
  m.event("Biscuit", 39, 16,
    page("cat", [tell("A round ginger cat is asleep on the moss.", "It looks far too comfortable to move.")]),
    page("cat", [balloon("this", 4), tell("\"Biscuit?\" The cat opens one eye."), se("chirp"), tell("Biscuit climbs into your backpack", "and goes straight back to sleep."), { t: "questAdvanceObj", questId: Q.cat, objIndex: 0, amount: 1 }, self()], { cond: { questId: Q.cat } }),
    gone({ selfSw: "A" }));

  // Third stone: the wolves' den.
  m.put("scene-stones", 36, 25);
  m.block("rocky", "cliff_gray", 41, 31, 4, 3, 2);
  rune(39, 31, ["Claw marks cover the stone,", "but the letters still shine."]);
  creature(m, "Dusk Wolf", "wolf_wild", 37, 30, TROOP.wolf, 2);
  creature(m, "Dusk Wolf", "wolf_wild", 39, 29, TROOP.wolf, 2);
  chest(m, 42, 29, "an Iron Sword", give(2, 1, "weapon"));

  // The cave, and what keeps it shut.
  m.put("cave-entrance", 30, 2);
  m.block("moss_ground", "cavewall_moss", 26, 2, 4, 5, 2).block("moss_ground", "cavewall_moss", 35, 2, 5, 5, 2);
  m.event("Cave mouth", 32, 4, page("", [se("step"), go(M.cave, 7, 27, UP)], { trigger: "touch", priority: "below", through: true }));
  const seal = [tell("A curtain of pale light hums across the path.", "Three empty circles are carved into the ground.", "\\v[1] of them are glowing.")];
  for (const x of [32, 33]) m.event("Seal", x, 6, page("orb", seal, { trigger: "touch" }), gone({ switchId: S.runes }));
  m.keep(30, 5, 5, 2);
  for (const x of [30, 31, 34]) m.prop(x % 2 ? "rock_moss" : "thorns", x, 6);
  sign(m, 34, 8, "WHISPERING CAVE", "Please wake the stones before entering.");

  // Other company.
  creature(m, "Slime", "slime_blob", 11, 28, TROOP.slime);
  creature(m, "Slime", "slime_blob", 15, 22, TROOP.slimes);
  creature(m, "Bats", "bat_flying", 28, 20, TROOP.twoBats);
  creature(m, "Slime", "slime_blob", 34, 17, TROOP.slimes);
  creature(m, "Gloomcap", "slime_blob", 36, 14, TROOP.caps, 2);
  creature(m, "Ghost", "ghost_floating", 33, 10, TROOP.ghosts, 2);
  chest(m, 16, 30, "3 Herbal Tonics", give(ITEM.tonic, 3));
  chest(m, 28, 27, "2 Ethers", give(ITEM.ether, 2));
  sign(m, 12, 32, "South: Meridian Village", "North: the old camp", "East: over the river to Whispering Cave");
  for (const x of [9, 10]) m.event("To the village", x, 35, step([go(M.village, x + 10, 1, DOWN)]));

  m.keep(35, 28, 9, 4).keep(10, 28, 7, 3).keep(26, 26, 4, 3).keep(32, 8, 3, 13);
  m.hem(["pine_dark", "oak", "pine", "tree_silver", "oak"], 2);
  m.scatter(["oak", "pine", "pine_dark", "fern", "bush", "bush_dark", "mushrooms_red", "rock_moss", "stump", "birch", "fern", "oak", "tree_hollow", "log"], 4, 3, 38, 30, 0.34, ["forest_floor", "grass", "moss_ground", "leaf_litter", "magic_grass"]);
  return m.map;
}

// ============================== 5. Whispering Cave ==============================
function cave() {
  const W = 32, H = 30;
  const m = new MapMaker(M.cave, "Whispering Cave", W, H, "gravel", {
    music: "cave", ambience: [{ key: "builtin:cave", vol: 0.5 }], battleback: { back1: "atlas:scene/crystal" },
  }).look("cave", { tilt: 52, ambient: 0.5 });
  const open = new Set();
  const carve = (x, y, w, d) => { for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) open.add(i + "," + j); };
  carve(6, 24, 4, 5); carve(7, 28, 2, 2);            // way in
  carve(7, 20, 2, 4); carve(7, 20, 7, 2);            // passage
  carve(12, 15, 10, 8);                              // the lake hall
  carve(3, 13, 6, 5); carve(9, 16, 3, 2);            // west room: a lever
  carve(24, 17, 6, 6); carve(22, 19, 2, 2);          // east room: a lever
  carve(16, 12, 2, 3); carve(13, 9, 8, 3);           // the gate, then a resting place
  carve(16, 7, 2, 2); carve(10, 1, 14, 6);           // the crystal chamber
  carve(24, 3, 7, 2);                                // out to the shore
  const isOpen = (x, y) => open.has(x + "," + y);

  // Everything else is rock, laid down in as few blocks as will cover it.
  const done = new Set();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (isOpen(x, y) || done.has(x + "," + y)) continue;
    let w = 1;
    while (x + w < W && !isOpen(x + w, y) && !done.has((x + w) + "," + y)) w++;
    let d = 1;
    grow: while (y + d < H) {
      for (let i = x; i < x + w; i++) if (isOpen(i, y + d) || done.has(i + "," + (y + d))) break grow;
      d++;
    }
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) done.add(i + "," + j);
    m.block("cavefloor", y < 9 ? "cavewall_crystal" : "cavewall", x, y, w, d, 1.5, { name: "Cave Rock" });
  }

  m.ground("water_magic", 14, 17, 5, 4).ground("crystal_sand", 13, 16, 1, 6).ground("crystal_sand", 14, 16, 6, 1).ground("crystal_sand", 14, 21, 6, 1).ground("crystal_sand", 19, 17, 1, 4);
  m.ground("crystalfloor", 13, 1, 8, 6).ground("crystalfloor", 16, 12, 2, 3);
  const glow = (color) => ({ light: { color, radius: 210 }, glow: true });
  m.prop("floating_crystal", 16, 18, glow("#7fe0ff"));
  m.prop("crystals", 12, 15, glow("#8ab8ff")).prop("crystals_pink", 21, 15, glow("#ff9ad8")).prop("crystals_green", 21, 22, glow("#8affb0")).prop("mushrooms_glow", 12, 22, glow("#7af0ff"));
  m.prop("torch", 6, 24, { light: { color: "#ff9a4a", radius: 240 }, walk: "block" }).prop("brazier", 9, 24, glow("#ff9a4a"));
  m.prop("crystals_yellow", 3, 13, glow("#ffe08a")).prop("mushrooms_glow", 8, 17, glow("#7af0ff")).prop("stalagmite", 4, 16).prop("bone_pile", 6, 13);
  m.prop("crystals_red", 29, 17, glow("#ff8a7a")).prop("mushrooms_violet", 24, 22, glow("#c89aff")).prop("minecart_gold", 27, 21).prop("rock_pile", 25, 17);
  m.prop("crystals", 13, 9, glow("#8ab8ff")).prop("crystals_ice", 20, 9, glow("#bff0ff"));
  m.prop("crystals_pink", 10, 1, glow("#ff9ad8")).prop("crystals", 23, 1, glow("#8ab8ff")).prop("crystals_ice", 10, 6, glow("#bff0ff")).prop("crystals_yellow", 23, 6, glow("#ffe08a"));
  m.prop("geode", 12, 2).prop("geode", 21, 2).light(29.5, 3.5, "#ffd9a0", 260);

  // Two levers put out two flames.
  const lever = (x, y) => m.event("Lever", x, y,
    page("lever", [se("lever"), { t: "var", id: 2, op: "add", val: 1 }, self(), iff({ kind: "var", id: 2, cmp: ">=", val: 2 },
      [sw(S.flames), se("fire"), tell("With a long hiss, the flames go out.", "The way north is open!")], [se("fire"), tell("One of the flames grows smaller.", "There must be another lever.")])]),
    page("lever", [tell("The lever is already down.")], { cond: { selfSw: "A" }, dir: LEFT }));
  lever(4, 14); lever(28, 18);
  for (const x of [16, 17]) m.event("Flame", x, 13, page("flame", [tell("Much too hot to walk through.", "Two pipes lead away, one west and one east.")], { trigger: "touch" }), gone({ switchId: S.flames }));

  creature(m, "Bats", "bat_flying", 8, 22, TROOP.bats, 2);
  creature(m, "Shardling", "slime_blob", 6, 15, TROOP.shards, 2);
  creature(m, "Skeleton", "skeleton", 13, 16, 8, 2);
  creature(m, "Cinder Imps", "demon", 26, 20, TROOP.imps, 2);
  chest(m, 7, 13, "a Crystal Rod", give(4, 1, "weapon"));
  chest(m, 29, 22, "a Chainmail and 80 gold", give(2, 1, "armor"), gold(80));
  savePoint(m, 18, 10);
  sign(m, 15, 10, "Whoever carved this was in a hurry:", "\"It wakes when you touch the crystal.\"");

  // The crystal and its guardian.
  m.prop("orb_pedestal", 16, 3, { light: { color: "#bff6ff", radius: 320 }, walk: "through", glow: true });
  m.event("The Whispering Crystal", 16, 3,
    page("crystal", [
      tell("The crystal sings, very softly.", "It sounds like the sea."),
      ask(["Take the crystal", "Get ready first"], [
        { t: "music", theme: "none" }, shake(6, 60), se("roar"),
        say("Stone Guardian", "W H O   T A K E S   T H E   L I G H T ?"),
        say("Mira", "It's only borrowing! For a lighthouse!"),
        fight(TROOP.guardian, [
          say("Stone Guardian", "A lamp. For the lost.", "Then take it, little ones, and keep it bright."),
          se("holy"), flash("#ffffff", 40), give(ITEM.crystal), sw(S.crystal), { t: "questSetObj", questId: Q.light, objIndex: 1, value: 1 },
          tell("You hold the \\c[2]Whispering Crystal\\c[0]!"), { t: "music", theme: "cave" },
          say("Mira", "I can smell the sea. There's a way out,", "to the east!"),
        ], { escape: false }),
      ], [])]),
    page("", [tell("An empty stone bowl. It still feels warm.")], { cond: { switchId: S.crystal } }));

  for (const x of [7, 8]) m.event("To the woods", x, 29, step([go(M.woods, x + 25, 5, DOWN)]));
  for (const y of [3, 4]) m.event("To the shore", 30, y,
    step([tell("Fog rolls in from the sea. It feels cold.", "Better find that crystal before going on."), steps("player", "left")]),
    step([go(M.shore, 4, 8 + (y - 3), DOWN)], { switchId: S.crystal }),
    step([go(M.dawn, 4, 8 + (y - 3), DOWN)], { switchId: S.lit }));
  return m.map;
}

// ============================== 6. Driftwood Shore, by night and at dawn ==============================
function shore(id, dawn) {
  const m = new MapMaker(id, dawn ? "Driftwood Shore at Dawn" : "Driftwood Shore", 46, 32, "beach", {
    music: dawn ? "sea" : "night", ambience: [{ key: "builtin:ocean", vol: 0.6 }], battleback: { back1: dawn ? "atlas:scene/beach" : "atlas:scene/night" },
  }).look(dawn ? "morning" : "night", dawn ? { tilt: 47, sun: { azimuth: 100, elevation: 20 }, bloom: 0.22, ambient: 0.6, timeOfDay: 6.5 } : { tilt: 47, ambient: 0.5 });
  m.ground("grass", 0, 0, 46, 11).blob("grass", 8, 11, 9, 4).blob("grass", 24, 11, 8, 3);
  // The sea: shallow, then deep.
  for (let x = 0; x < 46; x++) {
    const edge = 22 + Math.round(Math.sin(x / 5) * 1.3 + Math.sin(x / 2.3) * 0.6);
    m.ground("shallows", x, edge, 1, 2).ground("water", x, edge + 1, 1, 3).ground("deepwater", x, edge + 4, 1, 32 - edge);
    m.keep(x, edge, 1, 32 - edge);
  }
  m.ground("path", 4, 7, 2, 5).keep(4, 7, 2, 5);
  m.road("path", [[4, 11], [27, 11]], 2).road("path", [[18, 12], [18, 19]], 2).road("path", [[27, 11], [27, 16]], 2).road("path", [[27, 15], [32, 15]], 2);

  // The cave we came from, under a ridge.
  m.put("cave-entrance", 2, 4);
  m.block("grass", "cliff", 7, 3, 21, 3, 2).block("grass", "cliff", 0, 2, 2, 6, 2);
  m.event("Cave mouth", 4, 6, page("", [go(M.cave, 29, 3, LEFT)], { trigger: "touch", priority: "below", through: true }));

  // The lighthouse on its cliff.
  const lit = dawn;
  m.block("grass", "cliff_gray", 30, 2, 15, 11, 2);
  m.ramp("stairs", "stonefloor", "wall_stone", 32, 13, 2, 3, 2, UP);
  m.put("lighthouse-tower", 37, 5, { z: 2, change: (p) => { if (!lit && p.light) { delete p.light; delete p.glow; p.front = T("window_stone"); } } });
  m.put("fence-white", 30, 12, { z: 2, change: (p) => { p.w = 2; } }).put("fence-white", 34, 12, { z: 2, change: (p) => { p.w = 11; } });
  m.props("thorns", [37, 8, { z: 2 }], [39, 8, { z: 2 }]);
  if (lit) m.light(38.5, 6.5, "#fff0a0", 700);

  // The fishing village.
  m.put("house-log", 8, 7).put("scene-harbor", 11, 16).put("house-family", 20, 6);
  m.block("woodfloor", "wall_log", 18, 20, 2, 8, 0.5);
  m.props("lantern_post", [17, 13, { light: { color: "#ffc87a", radius: 200 }, glow: true }], [26, 13, { light: { color: "#ffc87a", radius: 200 }, glow: true }], [31, 17, { light: { color: "#ffc87a", radius: 200 }, glow: true }]);
  m.prop("beach_umbrella", 22, 17).prop("sandcastle", 24, 18).prop("driftwood", 29, 19).prop("anchor", 9, 14).prop("fishing_net", 14, 13).prop("shipwreck", 36, 18).props("giant_shell", [6, 18], [33, 20]).props("coconut_palm", [2, 15], [40, 16], [28, 18]).prop("life_ring", 20, 19);
  m.props("rowboat", [15, 23], [21, 24]);
  if (dawn) m.props("sailboat", [9, 26], [25, 27], [33, 26], [40, 28]);
  m.event("Cabin door", 10, 9, page("", [tell("A sign reads: GONE FISHING.")], { trigger: "touch", priority: "below", through: true }));
  m.event("House door", 22, 9, page("", [se("knock"), tell(dawn ? "They've all run down to the beach!" : "\"We're not coming out until it's light!\"")], { trigger: "touch", priority: "below", through: true }));

  if (!dawn) night(m); else morning(m);

  m.scatter(["bush", "grass_clump", "bush_flower", "rock_small", "birch", "daisies"], 0, 7, 30, 7, 0.12, ["grass"]);
  m.scatter(["rock_sand", "starfish", "conch", "driftwood", "seaweed", "rock_small"], 1, 13, 44, 9, 0.05, ["beach"]);
  for (let x = 7; x < 27; x += 2) if (m.rnd() < 0.8) m.prop(m.rnd() < 0.5 ? "oak" : "birch", x, 4, { z: 2 });
  return m.map;
}
function night(m) {
  const I = "Keeper Isolde";
  m.event("Arrival", 0, 0, page("", [
    wait(20), say("Mira", "There it is. No light at all."),
    { t: "scrollMap", dir: "right", distance: 22, speed: 5, wait: true }, wait(30), se("ghost"), { t: "scrollMap", dir: "left", distance: 22, speed: 6, wait: true },
    say("Mira", "Something is waiting up there on the cliff.", "Let's talk to whoever is still outside."), self(),
  ], { trigger: "auto", priority: "below", through: true }), gone({ selfSw: "A" }));
  m.event(I, 28, 14, page("sage", [
    say(I, "You carry a crystal! Oh, thank the tides.", "I am Isolde. I kept that lamp for thirty years."),
    say(I, "The \\c[2]Gloom\\c[0] came up out of the deep and drank", "the light. Now it sits by my door."),
    say(I, "It hates fire and holy light.", "Rest at the save crystal before you climb."),
  ]));
  m.event("Merchant", 24, 13, page("merchant", [say("Poppy", "Surprised to see me? I took the long way round.", "A good merchant goes where the trouble is."),
    { t: "shop", goods: [{ kind: "item", id: 1 }, { kind: "item", id: 2 }, { kind: "item", id: 3 }, { kind: "item", id: 6 }, { kind: "weapon", id: 6 }, { kind: "weapon", id: 4 }, { kind: "armor", id: 2 }, { kind: "armor", id: 4 }] }]));
  m.event("Old Fisherman", 18, 24, page("sailor", [say("Old Fisherman", "Forty years, and never a night this dark.", "Even the fish are bumping into things.")], { dir: DOWN }));
  m.event("Child", 16, 14, page("girl", [say("Nell", "I'm not scared. I'm just standing", "very close to this lantern.")]));
  savePoint(m, 30, 17);
  creature(m, "Crabs", "slime_blob", 12, 20, TROOP.crabs, 3);
  creature(m, "Ghosts", "ghost_floating", 35, 16, TROOP.ghosts, 3);
  chest(m, 43, 17, "a Golden Apple", give(ITEM.apple));
  chest(m, 3, 19, "a Flame Sword", give(7, 1, "weapon"));
  chest(m, 43, 4, "2 Hi-Potions", give(ITEM.hiPotion, 2));
  const gloom = [
    { t: "music", theme: "none" }, shake(5, 40), se("dark"),
    say("The Gloom", "Another little light...", "How \\c[3]delicious\\c[0]."),
    say("Mira", "That is a LOT of teeth."),
    fight(TROOP.gloom, [
      se("holy"), flash("#ffffff", 60), say("The Gloom", "Too... bright..."), sw(S.gloom), { t: "questSetObj", questId: Q.light, objIndex: 2, value: 1 },
      { t: "music", theme: "night" }, tell("The Gloom melts away like mist.", "The lighthouse door is clear!"),
    ], { escape: false }),
  ];
  m.event("The Gloom", 38, 9, page("demon", gloom, { trigger: "touch" }), gone({ switchId: S.gloom }));
  for (const x of [37, 39]) m.prop("thorns", x, 9, { z: 2 });
  m.event("Lighthouse door", 38, 8,
    page("", [tell("You can't reach the door yet.")], { trigger: "touch", priority: "below", through: true }),
    page("", [
      se("door"), tell("You climb a hundred and twelve steps."), tell("At the very top there is an empty lamp."),
      { t: "item", kind: "item", id: ITEM.crystal, op: "sub", val: 1 }, se("magic"), wait(30), say("Mira", "Ready? Together. One, two..."),
      { t: "music", theme: "none" }, se("holy"), flash("#fff6c8", 90), sw(S.lit), { t: "questSetObj", questId: Q.light, objIndex: 3, value: 1 },
      go(M.dawn, 27, 17, UP),
    ], { cond: { switchId: S.gloom }, trigger: "touch", priority: "below", through: true }));
}
function morning(m) {
  const R = "Elder Rowan", I = "Keeper Isolde";
  m.event("Ending", 0, 0,
    page("", [
      { t: "access", kind: "menu", enabled: false }, { t: "music", theme: "title" }, wait(60),
      say(I, "It's lit. Look at it. It's \\{lit\\}!"),
      say("Old Fisherman", "Boats! There, on the water!", "They're coming home!"), balloon("player", 1),
      { t: "scrollMap", dir: "right", distance: 9, speed: 3, wait: true }, wait(70), { t: "scrollMap", dir: "left", distance: 9, speed: 4, wait: true },
      say(R, "A hundred years from now, someone will ask", "who lit the lamp again. And they'll be told:"),
      say(R, "It was \\c[2]\\n[1]\\c[0], and Mira, and their friends."),
      say("Mira", "So. What do we do now?"),
      ask(["Breakfast", "Another adventure"], [say("Mira", "Best idea you've had all day.")], [say("Mira", "After breakfast.")]),
      { t: "questComplete", questId: Q.light },
      { t: "scrollText", speed: 2, text: [
        "ATLAS QUEST", "The Light of Driftwood Shore", "", "", "The boats came home that morning,", "every single one.", "",
        "Tilda baked. Pip brought Biscuit.", "Lark finally finished the song.", "", "And the Gloom?", "Some say it is still down there, in the deep,", "afraid of one small lamp.", "", "",
        "Made with RPGAtlas,", "using only art, music and 3D pieces", "that come with it.", "", "Open this game in the editor", "to see how every part works.", "Then make your own.", "", "", "THE END", "", "Thank you for playing!"].join("\n") },
      { t: "access", kind: "menu", enabled: true }, sw(S.ending),
      ask(["Keep exploring", "Back to the title screen"], [{ t: "save" }], [{ t: "save" }, { t: "totitle" }]),
      { t: "music", theme: "sea" },
    ], { trigger: "auto", priority: "below", through: true }),
    gone({ switchId: S.ending }));
  m.event(I, 28, 16, page("sage", [say(I, "I'll polish that crystal every day.", "Come and climb the steps any time.")], { dir: LEFT }));
  m.event(R, 26, 16, page("elder", [say(R, "I walked all night to see this.", "My knees will complain. My eyes won't.")], { dir: RIGHT }));
  m.event("Old Fisherman", 25, 18, page("sailor", [say("Old Fisherman", "Best morning in forty years.")], { dir: UP }));
  m.event("Child", 29, 18, page("girl", [say("Nell", "I wasn't scared at all.", "Well. Only until I saw you.")], { dir: UP }));
  m.event("Merchant", 24, 13, page("merchant", [say("Poppy", "Everything is half price today!", "No, sorry. Everything is the same price.", "But I'm smiling."), { t: "shop", goods: [{ kind: "item", id: 1 }, { kind: "item", id: 2 }, { kind: "item", id: 3 }] }]));
  m.event("Hunter Vale", 23, 15, page("ranger", [say("Hunter Vale", "No fog, no wolves. I might take up fishing.")]));
  m.event("Pip", 21, 15, page("kid", [say("Pip", "Can Biscuit live in the lighthouse?", "He's very good at sitting near lamps.")], { move: "random", stay: 2 }));
  m.event("Cat", 22, 14, page("cat", [se("chirp"), tell("Purrrrr.")], { move: "random", stay: 2 }));
  m.event("Lighthouse door", 38, 8, page("", [tell("The lamp hums, warm and steady."), tell("From up here you can see everything:", "the village, the woods and the whole wide sea.")], { trigger: "touch", priority: "below", through: true }));
  savePoint(m, 30, 17);
}

// ============================== 8. The layers-and-zones lesson map ==============================
/** The map the guides use to explain layers, zones and automap rules. Nobody
 *  visits it while playing, so its doors only talk. */
function lesson() {
  const map = copy(JSON.parse(read("tests-e2e/fixtures/atlas-quest.json")).maps[4]);
  map.id = M.lesson;
  map.name = "Lesson: Layers and Zones";
  map.folderId = 1;
  map.events = map.events.map((e) => ({ ...e, pages: [{ ...e.pages[0], cond: when(),
    commands: e.name === "Sign" || /sign/i.test(e.name) ? e.pages[0].commands : [say("", "This map is a lesson. Open it in the editor", "to see how its layers and zones are made.")] }] }));
  for (const z of map.zones || []) if (z.transfer) z.transfer = { mapId: M.village, x: 19, y: 25, dir: UP };
  for (const z of map.zones || []) if (z.encounter) z.encounter = { troops: [TROOP.slime], rate: 14 };
  return map;
}

// ------------------------------- database additions -------------------------------
const put = (list, entry) => { const i = list.findIndex((e) => e.id === entry.id); if (i < 0) list.push(entry); else list[i] = entry; };
const stats = (mhp, atk, def, mat, mdf, agi) => ({ mhp, atk, def, mat, mdf, agi });
put(project.items, { id: ITEM.crystal, name: "Whispering Crystal", icon: 52, price: 0, hp: 0, mp: 0, keyItem: true, desc: "It sings, very softly. It belongs in a lighthouse." });
put(project.enemies, { id: 13, name: "Stone Guardian", boss: true, sprite: "golem", color: "#7f9fc0", stats: stats(190, 13, 13, 8, 9, 5), exp: 90, gold: 120, actions: [{ skillId: 0, weight: 5 }, { skillId: 10, weight: 3 }] });
put(project.enemies, { id: 14, name: "The Gloom", boss: true, sprite: "demon", color: "#5a4a9a", stats: stats(300, 18, 13, 16, 12, 11), exp: 200, gold: 0, actions: [{ skillId: 0, weight: 4 }, { skillId: 12, weight: 3 }, { skillId: 9, weight: 2 }],
  traits: [{ type: "element", key: "fire", value: 150 }] });
put(project.enemies, { id: 15, name: "Shore Crab", sprite: "crab", color: "#d8714f", stats: stats(60, 16, 14, 4, 6, 8), exp: 24, gold: 30, actions: [{ skillId: 0, weight: 5 }] });
// The spell-casters stand behind the fighters, and Mira learns to lift someone off the ground.
for (const [id, row] of [[1, "front"], [2, "back"], [3, "back"], [4, "front"]]) project.actors.find((a) => a.id === id).row = row;
put(project.states, { id: 8, name: "Float", icon: 15, color: "#a8dcff", restrict: "none", hpTurn: 0, minTurns: 3, maxTurns: 5, removeAtEnd: true, motion: "float", traits: [{ type: "special", key: "evadeChance", value: 20 }] });
put(project.skills, { id: 26, name: "Levitate", icon: 15, type: "heal", power: 0, mp: 3, scope: "ally", color: "#a8dcff", formula: "0", stateId: 8, stateChance: 100, desc: "Lifts one ally off the ground. Physical attacks miss them more often." });
const mage = project.classes.find((c) => c.id === 2);
if (!mage.learnings.some((l) => l.skillId === 26)) mage.learnings.splice(1, 0, { level: 2, skillId: 26 });
const troop = (id, name, enemies, pages = []) => put(project.troops, { id, name, enemies, pages });
// Gentle enough for a first game: no single hit can knock out a hero who is
// at full health. The woods come first, then the cave's spell-casters.
for (const [id, mat] of [[4, 5], [10, 12], [11, 12]]) project.enemies.find((e) => e.id === id).stats.mat = mat;
project.enemies.find((e) => e.id === 2).stats.atk = 9;
const wolf = project.enemies.find((e) => e.id === 7);
wolf.stats.atk = 13;
wolf.actions = [{ skillId: 0, weight: 5 }];
troop(TROOP.twoBats, "Two Bats", [2, 2]);
troop(TROOP.wolf, "Dusk Wolf", [7]);
troop(TROOP.caps, "Gloomcaps", [8, 1]);
troop(TROOP.shards, "Shardling", [11]);
troop(TROOP.guardian, "Stone Guardian", [13], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [say("Stone Guardian", "Y O U   A R E   S T R O N G .", "G O O D .")] }]);
troop(TROOP.gloom, "The Gloom", [14], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [say("The Gloom", "Put... that... out!"), say("Mira", "It's shrinking! Keep going!")] }]);
troop(TROOP.slime, "Slime", [1]);
troop(TROOP.imps, "Cinder Imps", [10, 2]);
troop(TROOP.crabs, "Shore Crabs", [15, 15]);

const blankQuest = { visible: true, startReqs: [], failConditions: [], rewards: [], failEffects: [], failText: "", nextQuestIds: [], autoStartNext: false, allowRestartOnFail: false, canAbandon: false };
const goal = (label, count = 1) => ({ kind: "event", label, count, enemyId: 0, itemKind: "item", id: 0, targetMapId: 0, targetEventId: 0, consumeOnComplete: false });
project.quests = [
  { ...blankQuest, id: Q.light, name: "The Dark Lighthouse", category: "main", shortDesc: "Bring a new light to Driftwood Shore.",
    desc: "The lighthouse has lost its crystal. Wake the three rune stones in the woods, find another crystal in Whispering Cave, and carry it to the shore.",
    objectives: [goal("Wake the rune stones", 3), goal("Find the Whispering Crystal"), goal("Defeat the Gloom"), goal("Light the lighthouse")], rewards: [{ kind: "gold", amount: 500 }] },
  { ...blankQuest, id: Q.tonic, name: "Tilda's Cough", category: "side", shortDesc: "Bring Tilda a Potion.",
    desc: "The fog has given Tilda a cough. Poppy sells Potions at her stall in the square.",
    objectives: [{ kind: "fetch", label: "Bring Tilda a Potion", count: 1, enemyId: 0, itemKind: "item", id: ITEM.potion, targetMapId: 0, targetEventId: 0, consumeOnComplete: true }],
    rewards: [{ kind: "exp", amount: 20 }, { kind: "item", itemKind: "item", id: ITEM.ether, count: 2 }] },
  { ...blankQuest, id: Q.wolves, name: "Wolves in the Fog", category: "side", shortDesc: "Chase off two dusk wolves.",
    desc: "Two dusk wolves have made a den in the south-east of the woods, beside a rune stone. Hunter Vale will pay to see them gone.",
    objectives: [{ ...goal("Defeat dusk wolves", 2), kind: "kill", enemyId: 7 }], rewards: [{ kind: "exp", amount: 45 }, { kind: "gold", amount: 100 }] },
  { ...blankQuest, id: Q.cat, name: "Come Home, Biscuit", category: "side", shortDesc: "Find Pip's cat in the woods.",
    desc: "Pip's cat Biscuit ran into the woods after a glowing bug. He is ginger, round and fond of naps.",
    objectives: [goal("Find Biscuit")], rewards: [{ kind: "exp", amount: 20 }, { kind: "item", itemKind: "item", id: ITEM.apple, count: 1 }] },
];

// ------------------------------- the whole game -------------------------------
const named = (names, size = 50) => { const out = new Array(size).fill(""); for (const [i, n] of Object.entries(names)) out[i - 1] = n; return out; };
Object.assign(project.system, {
  title: "Atlas Quest", startMapId: M.village, startX: 19, startY: 25, startDir: UP, party: [1], startGold: 150,
  followers: true, autosave: true, battleView: "side",
  switches: named({ [S.intro]: "Story has begun", [S.runes]: "Cave is open", [S.flames]: "Cave flames are out", [S.crystal]: "Have the crystal", [S.gloom]: "Gloom defeated", [S.lit]: "Lighthouse is lit", [S.ending]: "Ending seen" }),
  variables: named({ [V.runes]: "Rune stones awake", 2: "Levers pulled" }),
});
project.system.music = { title: "title", battle: "battle" };
// No minimap in this game, so the quest list takes its corner.
project.system.hudDesign = { enabled: true, widgets: [{ id: "quests", type: "quests", x: 70, y: 2, w: 28, h: 32, visible: true, label: "", questLimit: 3 }] };
project.assets = { ...project.assets, tiles: Object.fromEntries(TILES.slice(59 - 1).map((t, i) => [t && t.key, i + 58]).filter(([k]) => k && k.startsWith("atlas:"))) };
project.mapFolders = [{ id: 1, name: "Lessons", parentId: null }];
project.maps = [village(), inn(), cottage(), woods(), cave(), shore(M.shore, false), shore(M.dawn, true), lesson()];
project.commonEvents = [];

// Only the tiles this game uses need a number of their own.
const used = new Set();
for (const map of project.maps) {
  for (const layer of Object.values(map.layers)) for (const t of layer) used.add(t);
  for (const l of map.layersAdv || []) for (const c of [l, ...(l.children || [])]) for (const t of c.data || []) used.add(t);
  for (const p of (map.build && map.build.pieces) || []) for (const t of [p.top, p.front, p.side, ...Object.values(p.paint || {})]) if (t) used.add(t);
}
project.assets.tiles = Object.fromEntries([...used].filter((id) => TILES[id] && TILES[id].key.startsWith("atlas:")).sort((a, b) => a - b).map((id) => [TILES[id].key, id]));

// One line per event command, piece or row of numbers keeps the file small and its changes readable.
const flat = (v) => v === null || typeof v !== "object";
function print(v, pad) {
  if (flat(v)) return JSON.stringify(v);
  const list = Array.isArray(v), inner = Object.values(v);
  const one = JSON.stringify(v);
  if (!inner.length || inner.every(flat) || one.length < 160) return one;
  const rows = list ? v.map((x) => print(x, pad + " ")) : Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + print(x, pad + " "));
  return (list ? "[" : "{") + "\n" + rows.map((r) => pad + " " + r).join(",\n") + "\n" + pad + (list ? "]" : "}");
}
writeFileSync(file, print(project, "") + "\n");
const count = (f) => project.maps.reduce((n, map) => n + f(map), 0);
console.log(`[atlas-quest] wrote ${project.maps.length} maps, ${count((x) => x.events.length)} events and ${count((x) => (x.build ? x.build.pieces.length : 0))} 3D pieces`);
