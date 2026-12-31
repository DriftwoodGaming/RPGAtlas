/* RPGAtlas — tests-unit/gear-parts.test.ts
   Prefixes and suffixes (the dice, the finished piece, the bag, saves, the blacksmith,
   shops) and Custom Values. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { beforeEach, describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env.js";
import { ctx } from "../src/engine/state/engine-context.js";
import { G, addInv, canActorEquip, customValue, makeActor, param } from "../src/engine/state/game-state.js";
import { FIRST_MADE, forgetUnused, giveInv, makePiece, ownedCount, restoreMade, takeInv } from "../src/engine/state/made-gear.js";
import { forgeJobs, forgePiece, forgePrice, swapPiece } from "../src/engine/scenes/forge.js";
import { openStock } from "../src/engine/scenes/shop.js";
import { Interp } from "../src/engine/interpreter/interp.js";
import { buildPiece, partFits, rollParts } from "../src/shared/gear-parts.js";
import { parseFormula } from "../src/shared/formula.js";

const parts = [
  { id: 1, name: "Jagged", place: "before", fits: { weapon: true }, rows: [{ stat: "atk", from: 1, to: 4 }], price: 20 },
  { id: 2, name: "of the Bear", place: "after", fits: { weapon: [2], armor: true }, rows: [{ stat: "def", from: 1, to: 3 }], traits: [{ type: "special", key: "hpRegen", value: 3 }], rarityId: 2 },
  { id: 3, name: "Strong", place: "before", fits: { item: true }, rows: [{ stat: "hp", from: 50, to: 50, pct: true }] },
  { id: 4, name: "Kingly", place: "before", fits: { weapon: true }, rows: [{ stat: "value:1", from: 5, to: 5 }], level: 20 },
];
const project = (on = true): any => ({
  system: { types: { itemRarities: [{ id: 1, name: "Common" }, { id: 2, name: "Rare" }] } },
  gearParts: { on, chance: { weapon: { before: 100, after: 100 }, armor: { before: 0, after: 0 }, item: { before: 100, after: 0 } }, list: parts },
  customValues: [{ id: 1, name: "Holy Power", type: "number", on: ["weapons"] }, { id: 2, name: "Blessed", type: "yesno", on: ["weapons"] }],
  actors: [{ id: 1, name: "Ann", classId: 1, level: 1, custom: { 1: 2 } }],
  classes: [{ id: 1, name: "Fighter", base: { mhp: 100, mmp: 10, atk: 20, def: 10, mat: 2, mdf: 5, agi: 8 }, growth: {}, learnings: [], traits: [] }],
  weapons: [{ id: 1, name: "Iron Sword", wtypeId: 2, price: 100, rarityId: 1, params: { atk: 10 }, custom: { 1: 3, 2: true } }, { id: 2, name: "Relic", noParts: true, price: 1, params: { atk: 1 } }],
  armors: [], items: [{ id: 1, name: "Potion", hp: 50, desc: "Restores 50 HP." }, { id: 2, name: "Letter", hp: 1, keyItem: true }],
  skills: [], states: [], enemies: [], troops: [], maps: [],
});
let ann: any;
const start = (on = true): void => {
  ctx.proj = project(on);
  Object.assign(G, { vars: {}, inv: { item: {}, weapon: {}, armor: {} }, made: null, shopStock: null, mapId: 1 });
  ann = makeActor(1);
  G.party = [ann];
};
beforeEach(() => start());

describe("the pieces", () => {
  it("adds name, stats, traits, price and rarity, and leaves the plain one alone", () => {
    const base = ctx.proj.weapons[0], piece = buildPiece(ctx.proj, ctx.proj.gearParts, "weapon", base, [[1, 4], [2, 3]], 99);
    expect(piece).toMatchObject({ name: "Jagged Iron Sword of the Bear", baseId: 1, price: 120, rarityId: 2, params: { atk: 14, def: 3 } });
    expect(piece.traits).toHaveLength(1);
    expect(base).toEqual(project().weapons[0]);
  });
  it("goes only where it fits, and only from its level on", () => {
    const axe = { id: 9, wtypeId: 3, params: {} };
    expect([partFits("weapon", axe, parts[1] as any), partFits("item", { mp: 5 }, parts[2] as any)]).toEqual([false, false]);
    const names = new Set(Array.from({ length: 60 }, () => rollParts(ctx.proj.gearParts, "weapon", ctx.proj.weapons[0], undefined, 5, Math.random)[0][0]));
    expect([...names]).toEqual([1]);
  });
  it("uses up no dice while it is off", () => {
    let rolls = 0;
    ctx.proj.gearParts.on = false;
    start(false);
    expect(giveInv("weapon", 1, 2)).toEqual([1]);
    expect(rollParts(null, "weapon", ctx.proj.weapons[0], "always", 1, () => { rolls++; return 0; })).toEqual([]);
    expect([rolls, G.inv.weapon, G.made]).toEqual([0, { 1: 2 }, null]);
  });
});

describe("the bag", () => {
  it("finds a special piece, wears it, counts it as the plain one, and takes plain ones first", () => {
    const [id] = giveInv("weapon", 1, 1);
    expect(id).toBeGreaterThanOrEqual(FIRST_MADE);
    expect(canActorEquip(ann, "weapon", id)).toBe(true);
    ann.weaponId = id;
    expect(param(ann, "atk")).toBeGreaterThan(30);
    expect(new Interp(null).testCond({ kind: "actor", actorId: 1, check: "weapon", itemId: 1 })).toBe(true);
    addInv("weapon", 1, 1);
    expect(ownedCount("weapon", 1)).toBe(2);
    takeInv("weapon", 1, 1);
    expect(G.inv.weapon).toEqual({ [id]: 1 });
    takeInv("weapon", 1, 1);
    expect(ownedCount("weapon", 1)).toBe(0);
  });
  it("leaves out what must stay plain, and does what a chest asks for", () => {
    expect([giveInv("weapon", 2, 1), giveInv("item", 2, 1), giveInv("weapon", 1, 1, "plain")]).toEqual([[2], [2], [1]]);
    const [id] = giveInv("weapon", 1, 1, { after: 2 });
    expect(ctx.proj.weapons.find((w: any) => w.id === id).name).toBe("Iron Sword of the Bear");
  });
  it("makes a stronger potion, and drops the text that is no longer true", () => {
    const [id] = giveInv("item", 1, 3);
    expect(ctx.proj.items.find((x: any) => x.id === id)).toMatchObject({ name: "Strong Potion", hp: 75, desc: "" });
    expect(G.inv.item).toEqual({ [id]: 3 });
  });
  it("comes back from a save, and forgets what nobody has", () => {
    const id = makePiece("weapon", 1, [[1, 4]]), gone = makePiece("weapon", 1, [[1, 2]]);
    ann.weaponId = id;
    forgetUnused();
    const saved = JSON.parse(JSON.stringify(G.made));
    expect(Object.keys(saved.list)).toEqual([String(id)]);
    ctx.proj = project();
    restoreMade(saved);
    expect(ctx.proj.weapons.map((w: any) => w.name)).toEqual(["Iron Sword", "Jagged Iron Sword", "Relic"]);
    expect(ctx.proj.weapons.some((w: any) => w.id === gone)).toBe(false);
    restoreMade();
    expect(ctx.proj.weapons).toHaveLength(2);
  });
  it("names the piece in the message that follows the chest", () => {
    const interp = new Interp(null), [id] = giveInv("weapon", 1, 1, "always");
    interp.given = { weapon1: [id] };
    expect(interp.nameGiven("Found \\weapon[1] and \\weapon[2]!")).toBe("Found \\weapon[" + id + "] and \\weapon[2]!");
  });
});

describe("blacksmith and shop", () => {
  it("adds to plain gear only where that is offered, and swaps it on the hero", () => {
    const p: any = { kind: "weapon", id: 1, a: ann, key: "weaponId" };
    expect(forgeJobs(p, {})).toEqual([]);
    expect(forgeJobs(p, { add: true })).toEqual([["before"], ["after"], ["before", "after"]]);
    expect(forgePrice(p, { price: 10, rate: 50 }, ["before", "after"])).toBe(120);
    const next = forgePiece(p, ["before"]);
    swapPiece(p, next);
    expect(ann.weaponId).toBe(next);
    expect(ctx.proj.weapons.find((w: any) => w.id === next).name).toBe("Jagged Iron Sword");
  });
  it("keeps the special pieces of a shop until it is time for others", () => {
    const shop = { t: "shop", goods: [{ kind: "weapon", id: 1 }], special: { count: 2, every: -1 } };
    openStock(shop, 7);
    const first = JSON.stringify(G.shopStock);
    expect(Object.values(G.shopStock as any).map((s: any) => s.goods.length)).toEqual([2]);
    openStock(shop, 7);
    expect(JSON.stringify(G.shopStock)).toBe(first);
  });
});

describe("custom values", () => {
  it("adds up hero, gear and a prefix, for conditions, formulas and plugins", () => {
    ann.weaponId = makePiece("weapon", 1, [[4, 5]]);
    expect([customValue(ann, "holy power"), customValue(ann, 2), customValue(ann, "nothing")]).toEqual([10, true, null]);
    const i = new Interp(null);
    expect(i.testCond({ kind: "custom", id: 1, actorId: 0, cmp: ">=", val: 10 })).toBe(true);
    expect(i.testCond({ kind: "custom", id: 2, actorId: 1, val: false })).toBe(false);
    const f: any = parseFormula("a.custom[1] * 2 + b.custom[9]"), who: any = { custom: (id: number) => (id === 1 ? 10 : 0) };
    expect(f.formula.eval({ a: who, b: {}, v: () => 0, randomInt: () => 0 })).toBe(20);
    expect(parseFormula("a.custom[b.atk]").ok).toBe(false);
  });
});
