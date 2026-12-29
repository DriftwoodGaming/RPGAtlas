/* RPGAtlas — scripts/sample-kit.mjs
   What the scripts that build the sample games share: the app's own tiles, shelf pieces
   and stock database, a small kit for making maps, and short words for event commands.
   Used by build-atlas-quest.mjs and build-thornwood.mjs. GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";

export const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const read = (f) => readFileSync(join(root, f), "utf8");

// ------------------------------- the app's own helpers -------------------------------
const bundled = await build({
  stdin: {
    contents: `export * from "./src/shared/piece-library"; export * from "./src/shared/build-edit"; export * from "./src/shared/moods"; export { pieceBox } from "./src/shared/blocks";`,
    resolveDir: root, loader: "ts",
  },
  bundle: true, format: "esm", write: false, logLevel: "error",
});
export const lib = await import("data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64"));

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

// The database every new project starts with, and the add-ons it has switched on (without
// them \c[2] and [b] in a message would be shown as they are written).
vm.runInContext(read("js/plugins.js"), sandbox, { filename: "plugins" });
vm.runInContext(read("js/data.js"), sandbox, { filename: "data" });
export const stock = JSON.parse(vm.runInContext("JSON.stringify(DataDefaults.newProject())", sandbox));
export const icon = (name) => vm.runInContext("RA", sandbox).iconNamed(name);
export const TILES = JSON.parse(tiles);
export const idOf = new Map(TILES.map((t, i) => [t && t.plain, i]));
export const T = (key) => {
  const id = idOf.get(key);
  if (!id) throw new Error("No tile called " + key);
  return id;
};
export const shelf = new Map(lib.shelfItems((k) => idOf.get(k) || 0).map((i) => [i.id, i]));
export const copy = (v) => JSON.parse(JSON.stringify(v));

/** Repeatable "random" numbers, one stream per map. */
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
}

// ------------------------------- a small map kit -------------------------------
export const DOWN = 0, LEFT = 1, RIGHT = 2, UP = 3;

export class MapMaker {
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
    this.map.hd2d = { ...lib.withMood({ tilt: 50 }, lib.MOODS.find((m) => m.id === mood)), dropShadows: true, water: true, fxaa: true, edge: "fill", ...more };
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
  /** A soft-edged patch; `rough` is how ragged its edge is. */
  blob(key, cx, cy, rx, ry, over, rough = 0.35) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!this.inside(x, y)) continue;
      const far = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (far + (this.rnd() - 0.5) * rough > 1) continue;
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
  /** A thick, uneven border of trees, open where roads leave the map. */
  hem(kinds, rows = 2) {
    const { width: W, height: H } = this.map;
    const tree = (x, y) => { if (this.free(x, y, 2, 1)) this.prop(kinds[Math.floor(this.rnd() * kinds.length)], x, y); };
    for (let r = 0; r < rows; r++) {
      for (const y of [r, H - 1 - r]) for (let x = 0; x < W - 1; x++) if (this.rnd() < 0.7) tree(x, y);
      for (const x of [r * 2, W - 2 - r * 2]) for (let y = rows; y < H - rows; y++) if (this.rnd() < 0.6) tree(Math.min(W - 2, x + (this.rnd() < 0.4 ? 1 : 0)), y);
    }
    return this;
  }
  /** Blocks over every square `covered` says yes to, as few as will do.
   *  `style(x, y)` says what a block there is like: { top, front, h, … }. */
  cover(covered, style) {
    const { width: W, height: H } = this.map, done = new Set();
    const like = (x, y) => (x < W && y < H && covered(x, y) && !done.has(x + "," + y) ? JSON.stringify(style(x, y)) : "");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const same = like(x, y);
      if (!same) continue;
      let w = 1, d = 1;
      while (like(x + w, y) === same) w++;
      const row = (j) => { for (let i = x; i < x + w; i++) if (like(i, j) !== same) return false; return true; };
      while (row(y + d)) d++;
      for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) done.add(i + "," + j);
      const { top, front, h, ...more } = style(x, y);
      this.block(top, front, x, y, w, d, h, more);
    }
    return this;
  }
  /** A railing along every edge of the squares `inside` says yes to. */
  railing(key, inside, z) {
    const { width: W, height: H } = this.map;
    for (const [dir, dx, dy] of [[0, 0, 1], [1, -1, 0], [2, 1, 0], [3, 0, -1]]) {
      const edge = (x, y) => x >= 0 && y >= 0 && x < W && y < H && inside(x, y) && !inside(x + dx, y + dy);
      const [ax, ay] = dy ? [1, 0] : [0, 1]; // which way the railing runs
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!edge(x, y) || edge(x - ax, y - ay)) continue;
        let n = 1;
        while (edge(x + ax * n, y + ay * n)) n++;
        const taken = new Set(this.taken); // standing next to a railing is fine
        this.add([{ id: 1, kind: "fence", name: "Railing", x: 0, y: 0, z: 0, w: ax ? n : 1, d: ay ? n : 1, h: 1, dir, front: T(key) }], x, y, z);
        this.taken = taken;
      }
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
export const NO_COMBAT = { enabled: false, enemyId: 0 };
export const when = (c = {}) => ({ switchId: 0, varId: 0, varVal: 0, selfSw: "", questId: 0, questStatus: "active", objectiveQuestId: 0, objectiveIndex: 0, objectiveStatus: "completed", ...c });
export const page = (charset, commands, more = {}) => ({
  name: "", cond: when(more.cond), charset, dir: more.dir || DOWN, moveType: more.move || "fixed",
  ...(more.stay ? { maxDistance: more.stay } : {}),
  trigger: more.trigger || "action", priority: more.priority || "same", through: !!more.through, ...(more.pose == null ? {} : { pose: more.pose }), ...(more.play ? { play: more.play, playTicks: more.ticks || 45 } : {}), combat: { ...NO_COMBAT }, commands,
});
/** Nothing to see and nothing in the way. */
export const gone = (cond) => page("", [], { cond, priority: "below", through: true });
export const step = (commands, cond) => page("", commands, { cond, trigger: "touch", priority: "below", through: true });

export const FIT = { shrinkWidth: true, shrinkHeight: true }; // message windows only as big as their words
/** Who sounds how while their words appear: { name: { voice, voicePitch, voiceVary } }. "" is
 *  for signs and everything else that nobody says. Each sample game fills in its own. */
export const VOICES = {};
export const say = (name, ...lines) => ({ t: "text", ...FIT, name, text: lines.join("\n"), ...VOICES[name] });
export const tell = (...lines) => say("", ...lines);
export const se = (name) => ({ t: "se", name });
export const wait = (frames) => ({ t: "wait", frames });
export const sw = (id, val = true) => ({ t: "switch", id, val });
export const self = (key = "A") => ({ t: "selfsw", key, val: true });
export const go = (mapId, x, y, dir) => ({ t: "transfer", mapId, x, y, dir });
export const give = (id, val = 1, kind = "item") => ({ t: "item", kind, id, op: "add", val });
export const gold = (val) => ({ t: "gold", op: "add", val });
export const ask = (options, ...branches) => ({ t: "choices", options, branches });
export const iff = (cond, then, other = []) => ({ t: "if", cond, then, else: other });
export const on = (id) => ({ kind: "switch", id, val: true });
export const flash = (color, duration = 40) => ({ t: "flash", color, opacity: 0.9, duration, wait: true });
export const shake = (power = 4, duration = 40) => ({ t: "shake", power, speed: 6, duration, wait: true });
export const balloon = (target, balloonId) => ({ t: "balloon", target, balloonId, wait: true });
export const steps = (target, ...list) => ({ t: "move", target, steps: list, wait: true });
export const fight = (troopId, onWin, more = {}) => ({ t: "battle", troopId, escape: true, lose: false, onWin, ...more });

export const REST = [se("heal"), { t: "heal", full: true }, tell("The party rests. HP and MP are full again!"), { t: "save" }];
export const savePoint = (m, x, y) => m.event("Save Crystal", x, y, page("savepoint", REST));
/** A lever that is pulled once and stays down. `cond` is what its second page waits for. */
export const lever = (m, x, y, commands, cond, ...after) => m.event("Lever", x, y,
  page("lever", [se("lever"), ...commands]),
  page("lever", [tell(...after)], { cond, play: "open", ticks: 24 }));
/** Something in the way until a switch is ON: gates open once and are gone, flames die down
 *  (`play` "fade"). `looks` is one picture, or one for each of the places. */
export const barrier = (m, name, looks, spots, switchId, lines, { play = "openGone", ticks = 90 } = {}) => spots.forEach(([x, y], i) => {
  const look = [looks].flat()[i % [looks].flat().length];
  m.event(name, x, y, page(look, [tell(...lines)], { trigger: "touch" }), page(look, [], { cond: { switchId }, through: true, play, ticks }));
});
/** A painted door that stays shut: words for whoever walks against it or tries it. */
export const lockedDoor = (m, name, x, y, ...lines) => m.event(name, x, y, page("", [se("knock"), tell(...lines)], { trigger: "touch" }));
/** Prizes in message codes: each with its icon, its name and how many. */
export const prizeWords = (prizes) => prizes.map((p) => (p.t === "gold" ? `\\gold[${p.val}]` : `\\${p.kind}[${p.id}]` + (p.val > 1 ? ` ×${p.val}` : ""))).join(", ").replace(/, (?=[^,]*$)/, " and ");
export const chest = (m, x, y, ...prizes) => m.event("Chest", x, y,
  page("chest", [se("chest"), ...prizes, tell(`Found ${prizeWords(prizes)}!`), self()]),
  page("chest_open", [tell("The chest is empty.")], { cond: { selfSw: "A" } }));
export const sign = (m, x, y, ...lines) => m.event("Sign", x, y, page("sign", [tell(...lines)]));
/** A creature you can see coming. Beat it and it stays beaten. */
export const DOOR = { trigger: "touch", priority: "below", through: true };
export const UNLIT = { light: undefined, glow: undefined }; // a lamp by day
export const dark = (p) => { delete p.light; delete p.glow; };
export const creature = (m, name, charset, x, y, troopId, stay = 3) => m.event(name, x, y,
  page(charset, [fight(troopId, [self()])], { trigger: "touch", move: stay ? "random" : "fixed", stay }),
  gone({ selfSw: "A" }));

// Only the tiles this game uses need a number of their own.
export function numberTiles(project) {
  const used = new Set();
  for (const map of project.maps) {
    for (const layer of Object.values(map.layers)) for (const t of layer) used.add(t);
    for (const l of map.layersAdv || []) for (const c of [l, ...(l.children || [])]) for (const t of c.data || []) used.add(t);
    for (const p of (map.build && map.build.pieces) || []) for (const t of [p.top, p.front, p.side, ...Object.values(p.paint || {})]) if (t) used.add(t);
  }
  project.assets.tiles = Object.fromEntries([...used].filter((id) => TILES[id] && TILES[id].key.startsWith("atlas:")).sort((a, b) => a - b).map((id) => [TILES[id].key, id]));
}

// One line per event command, piece or row of numbers keeps the file small and its changes readable.
const flat = (v) => v === null || typeof v !== "object";
export function print(v, pad) {
  if (flat(v)) return JSON.stringify(v);
  const list = Array.isArray(v), inner = Object.values(v);
  const one = JSON.stringify(v);
  if (!inner.length || inner.every(flat) || one.length < 160) return one;
  const rows = list ? v.map((x) => print(x, pad + " ")) : Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + print(x, pad + " "));
  return (list ? "[" : "{") + "\n" + rows.map((r) => pad + " " + r).join(",\n") + "\n" + pad + (list ? "]" : "}");
}
