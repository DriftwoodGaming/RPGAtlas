/* RPGAtlas — tests-unit/states.test.ts
   States: the rules in src/shared/state-rules.ts, what they do in a battle
   (src/engine/scenes/battle-states.ts), and the built-in library: every one is
   sound, and an older project is given the ones it lacks.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env.js";
import { RA as headless } from "../src/shared/deps.js";
import { ctx } from "../src/engine/state/engine-context.js";
import { G, makeActor, param } from "../src/engine/state/game-state.js";
import { createBattleStates } from "../src/engine/scenes/battle-states.js";
import { useItemStates } from "../src/engine/state/item-states.js";
import { EFFECTS } from "../src/shared/battle-effects";
import {
  STATE_GROUPS, STATE_LOOKS, endsState, hitPercent, isGoodState, putState, rollHold, stateFacts, stateLength, stateLine, sureHold, takeLoss, wildTarget,
} from "../src/shared/state-rules";
import { traitWords, elementName, stateName } from "../src/shared/trait-words";
import { NO_STATE_GROUP, addBuiltInStates, missingStates, offerNewStates, stateGroupOf, stateGroupOrder } from "../src/editor/state-library";
import { STATE_ICONS } from "../scripts/state-icons.mjs";

const plain = (v: any) => JSON.parse(JSON.stringify(v));
const page: any = vm.createContext({ console, Assets: { T: {} } });
for (const file of ["js/plugins.js", "js/data.js"]) vm.runInContext(readFileSync(file, "utf8"), page);
const { RA, DataDefaults } = vm.runInContext("({ RA, DataDefaults })", page);
(headless as any).TRAIT_SPECIALS = RA.TRAIT_SPECIALS; // the words of the Status menu
const stock: any[] = plain(RA.defaultStates());
const named = (name: string, from = stock) => from.find((s) => s.name === name);
const typed = { system: { types: { elements: ["physical", "fire", "ice", "thunder", "poison", "magic"].map((key) => ({ key, name: key[0].toUpperCase() + key.slice(1) })) } } };
const facts = (d: any, states = stock) => {
  const proj = { ...typed, states };
  return stateFacts(d, { state: (id) => stateName(proj, id), element: (k) => elementName(proj, k), trait: (t) => traitWords(proj, t) });
};

describe("the built-in states", () => {
  it("there are many, each with its own name, number, icon and heading", () => {
    expect(stock.length).toBeGreaterThan(120);
    expect(stock.map((s) => s.id)).toEqual(stock.map((_s, i) => i + 1));
    expect(new Set(stock.map((s) => s.name)).size).toBe(stock.length);
    for (const s of stock) expect(STATE_GROUPS, s.name).toContain(s.group);
    const icons = stock.map((s) => s.icon);
    expect(icons).toEqual(icons.map((_i, n) => RA.STATE_ICON_BASE + n));
    expect(Object.keys(STATE_ICONS).sort()).toEqual(stock.map((s) => s.name).sort());
  });
  it("the first eight are the ones every older game knows", () => {
    expect(stock.slice(0, 8).map((s) => s.name)).toEqual(["Poison", "Stun", "Regen", "Burn", "Bleed", "Sleep", "Blessing", "Float"]);
  });
  it("names only effects, looks, elements, traits and states that exist", () => {
    const elements = typed.system.types.elements.map((e) => e.key), looks = STATE_LOOKS.map((l) => l.v), specials = RA.TRAIT_SPECIALS.map((t: any) => t.v);
    const ids = new Set(stock.map((s) => s.id));
    for (const s of stock) {
      if (s.effect) expect(EFFECTS[s.effect], s.name + ": " + s.effect).toBeTruthy();
      if (s.motion) expect(looks, s.name).toContain(s.motion);
      for (const e of (s.endedBy || []).concat(s.element || [])) expect(elements, s.name).toContain(e);
      for (const id of (s.replaces || []).concat(s.becomes || [])) { expect(ids.has(id), s.name).toBe(true); expect(id, s.name).not.toBe(s.id); }
      for (const t of s.traits || []) {
        if (t.type === "special") expect(specials, s.name).toContain(t.key);
        if (t.type === "element") expect(elements, s.name).toContain(t.key.replace("attack:", ""));
        if (t.type === "state") expect(ids.has(Number(t.key.split(":")[1])), s.name).toBe(true);
      }
    }
  });
  it("each does something, says so in plain words, and has sensible turns", () => {
    for (const s of stock) {
      const said = facts(s);
      expect(said.length, s.name).toBeGreaterThan(0);
      for (const f of said) expect(f, s.name).not.toMatch(/undefined|NaN|: |100% less|[ (]-\d/);
      expect(s.maxTurns, s.name).toBeGreaterThanOrEqual(s.minTurns);
      for (const line of [s.msgAdd, s.msgEnd]) if (line) expect(line, s.name).toMatch(/\{name\}/);
      expect(typeof s.good === "boolean" ? s.good : isGoodState(s), s.name).toBe(isGoodState(s));
    }
  });
  it("nothing keeps a fighter from acting for ever", () => {
    for (const s of stock) if (s.restrict !== "none") { expect(s.forever, s.name).toBeFalsy(); expect(s.maxTurns, s.name).toBeLessThanOrEqual(6); }
    // ... nor do two states turn into each other in a circle.
    for (const s of stock) {
      const seen = new Set<number>();
      for (let d = s; d && d.becomes; d = stock[d.becomes - 1]) { expect(seen.has(d.id), s.name).toBe(false); seen.add(d.id); }
    }
  });
  it.runIf(process.env.STATE_FACTS)("write them down to read", () => {
    writeFileSync(process.env.STATE_FACTS!, stock.map((s) => s.id + " " + s.name + " [" + stateLength(s) + "] " + facts(s).join(" | ")).join("\n"));
  });
});

describe("a project and the library", () => {
  const old = () => ({ ...typed, meta: {} as any, states: [
    { id: 1, name: "Poison", restrict: "none", hpTurn: -30 }, { id: 5, name: "Sugar Rush", restrict: "none", hpTurn: 0 },
    { id: 9, name: "Sleep", restrict: "none", hpTurn: 5 },
  ] as any[] });
  it("an older one is given those it lacks, once, and its own keep doing what they did", () => {
    const p = old(), before = plain(p.states);
    expect(offerNewStates(p, stock)).toBe(stock.length - 2);
    expect(p.states.slice(1, 3)).toEqual(before.slice(1));
    expect(p.states[0]).toEqual({ ...before[0], group: "Hurts every turn" });
    expect(new Set(p.states.map((s) => s.id)).size).toBe(p.states.length);
    p.states.splice(10, 5);
    expect(offerNewStates(p, stock)).toBe(0);
    expect(missingStates(p, stock).length).toBe(5);
  });
  it("references follow the states to their new numbers", () => {
    const p = old();
    offerNewStates(p, stock);
    const byId = (id: number) => p.states.find((s) => s.id === id).name;
    expect(byId(named("Chilled", p.states).becomes)).toBe("Frozen");
    expect(named("Frozen", p.states).replaces.map(byId)).toEqual(["Burn", "Chilled", "Heatstroke"]);
    expect(named("Pure", p.states).traits.map((t: any) => byId(Number(t.key.split(":")[1])))).toContain("Poison");
    expect(byId(Number(named("Icy Weapon", p.states).traits.find((t: any) => t.type === "state").key.split(":")[1]))).toBe("Chilled");
  });
  it("adding one brings along what it can't do without, and no more", () => {
    const p = { ...typed, states: [] as any[] };
    const [id] = addBuiltInStates(p, [named("Icy Weapon")], stock);
    expect(p.states.map((s) => s.name)).toEqual(["Icy Weapon", "Chilled", "Frozen"]);
    expect(p.states[0].id).toBe(id);
    expect(p.states[0].replaces).toBeUndefined(); // no other weapons here
  });
  it("leaves out elements that the project does not have", () => {
    const p = { system: { types: { elements: [{ key: "physical", name: "Physical" }] } }, states: [] as any[] };
    addBuiltInStates(p, [named("Rainbow Shield"), named("Frozen")], stock);
    expect(p.states[0].traits).toEqual([]);
    expect(p.states[1].endedBy).toBeUndefined();
  });
  it("a new project has nothing left to be offered", () => {
    const p = plain(DataDefaults.newProject());
    expect(offerNewStates(p, stock)).toBe(0);
  });
  it("headings: own ones first, then the built-in order", () => {
    expect(stateGroupOf({ name: "x" })).toBe(NO_STATE_GROUP);
    expect(stateGroupOrder(["Stronger", "Zoo", "Can't act", NO_STATE_GROUP])).toEqual([NO_STATE_GROUP, "Zoo", "Can't act", "Stronger"]);
  });
});

describe("the rules", () => {
  it("not being able to act comes before attacking the wrong side", () => {
    const berserk = named("Berserk"), stun = named("Stun"), sometimes = named("Paralyzed");
    expect(sureHold([berserk, stun])).toBe(stun);
    expect(sureHold([sometimes])).toBeNull();
    expect(rollHold([sometimes], () => 0.49)).toBe(sometimes);
    expect(rollHold([sometimes, berserk], () => 0.5)).toBe(berserk);
    expect(rollHold([stun], () => { throw new Error("rolled for a sure thing"); })).toBe(stun);
  });
  it("wild attacks stay on the right side", () => {
    expect(wildTarget("foe", ["f"], ["a"], () => 0.99)).toBe("f");
    expect(wildTarget("ally", ["f"], ["a"], () => 0)).toBe("a");
    expect(wildTarget("any", ["f"], ["a"], () => 0.99)).toBe("a");
    expect(wildTarget("ally", ["f"], [], () => 0)).toBeNull();
  });
  it("Blind takes from 100, a hit chance of its own stands alone", () => {
    expect(hitPercent([])).toBeNull();
    expect(hitPercent([{ value: -50 }, { value: -25 }])).toBe(25);
    expect(hitPercent([{ value: 95 }, { value: -50 }])).toBe(45);
  });
  it("cure-alls take bad states, dispels good ones, and both leave protected ones", () => {
    const defOf = (id: any) => (id === 500 ? { id, name: "Story", good: false, stays: true } : stock[id - 1]);
    const cure = endsState({ stateOp: "cure" }, defOf), dispel = endsState({ stateOp: "dispel" }, defOf);
    expect([1, 3, 500].map((id) => cure(id))).toEqual([true, false, false]);
    expect([1, 3, 500].map((id) => dispel(id))).toEqual([false, true, false]);
  });
  it("a barrier soaks damage until it breaks, and a last chance works once", () => {
    const defs: any = { 1: { id: 1, absorb: 25 }, 2: { id: 2, lastStand: 30 } }, defOf = (id: any) => defs[id];
    const list: any[] = [{ id: 1, turns: 3 }, { id: 2, turns: 3 }];
    expect(takeLoss(list, defOf, 100, 100, 10)).toMatchObject({ hp: 100, lost: 0, soaked: 10, broken: [] });
    const hit = takeLoss(list, defOf, 100, 100, 200);
    expect(hit).toMatchObject({ hp: 30, soaked: 15, broken: [defs[1]], saved: defs[2] });
    expect(list).toEqual([]);
    expect(takeLoss(list, defOf, 30, 100, 200).hp).toBe(0);
  });
  it("states from before all this act as they did", () => {
    const poison = { id: 1, name: "Poison", restrict: "none", hpTurn: -12, minTurns: 3, maxTurns: 5, removeAtEnd: true };
    expect(isGoodState(poison)).toBe(false);
    expect(stateLine(poison, "add", "Ann")).toBe("Ann is afflicted by Poison!");
    expect(facts(poison)).toEqual(["Loses 12% HP each turn"]);
    expect(stateLength(poison)).toBe("Lasts 3 to 5 turns");
  });
});

/** A small battle: `team` and `foes` are plain fighters, dice are given. */
function arena(dice: number[] = []) {
  const said: string[] = [];
  const fighter = (name: string, enemy = false): any => ({ name, enemy, hp: 100, mp: 20, stats: { mhp: 100, mmp: 20, luk: 0 }, traits: [], states: [] });
  const team = [fighter("Ann"), fighter("Bo")], foes = [fighter("Slime", true)];
  const proj = { ...typed, states: stock, classes: [] };
  const roll = () => (dice.length ? dice.shift()! : 0.5);
  const carrier = (b: any) => ({ traits: b.traits.concat(b.states.flatMap((s: any) => (stock[s.id - 1].traits || []))) });
  const host: any = {
    proj, rnd: (n: number) => Math.floor(roll() * n), rndf: roll,
    isEnemy: (b: any) => b.enemy, alive: (b: any) => b.hp > 0, name: (b: any) => b.name,
    everyone: () => team.concat(foes).filter((b) => b.hp > 0), friends: (b: any) => (b.enemy ? foes : team).filter((o) => o.hp > 0),
    carrier, stat: (b: any, key: string) => b.stats[key] || 0, clampVitals: () => {},
    say: async (text: string) => { said.push(text); },
    hurt: async (b: any, n: number) => states.lose(b, n),
    heal: (b: any, n: number) => { b.hp = Math.min(b.stats.mhp, b.hp + n); }, addMp: (b: any, n: number) => { b.mp = Math.max(0, Math.min(b.stats.mmp, b.mp + n)); }, addTp: () => {},
  };
  const states = createBattleStates(host);
  return { states, said, ann: team[0], bo: team[1], slime: foes[0] };
}
const give = (b: any, name: string, turns = 3) => b.states.push({ id: named(name).id, turns });
const has = (b: any, name: string) => b.states.some((s: any) => s.id === named(name).id);

describe("states in a battle", () => {
  beforeEach(() => { ctx.proj = { ...typed, states: stock, classes: [], actors: [], weapons: [], armors: [], skills: [], enemies: [] }; });
  it("Haste ends Slowed, with the author's own words", async () => {
    const { states, ann, said } = arena();
    give(ann, "Slowed");
    await states.addStateTo(ann, named("Haste").id);
    expect([has(ann, "Slowed"), has(ann, "Haste")]).toEqual([false, true]);
    expect(said).toEqual(["Ann speeds up!"]);
  });
  it("fire thaws a frozen fighter, a plain blow does not", async () => {
    const { states, slime } = arena();
    give(slime, "Frozen");
    await states.afterHit(slime, 10, ["physical"]);
    expect(has(slime, "Frozen")).toBe(true);
    await states.afterHit(slime, 10, ["fire"]);
    expect(has(slime, "Frozen")).toBe(false);
  });
  it("Chilled turns into Frozen, and Doom ends the fight for whoever has it", async () => {
    const { states, ann, slime, said } = arena();
    give(slime, "Chilled", 1); give(ann, "Doom", 1);
    await states.tickStates();
    expect(has(slime, "Frozen")).toBe(true);
    expect(ann.hp).toBe(0);
    expect(said).toContain("Ann falls!");
  });
  it("the plague spreads to friends only, and for one round at a time", async () => {
    const { states, ann, bo, slime } = arena([0.1, 0.5]);
    give(ann, "Plague", 1);
    await states.tickStates();
    expect([has(ann, "Plague"), has(bo, "Plague"), has(slime, "Plague")]).toEqual([true, true, false]);
    expect(bo.hp).toBe(100);
  });
  it("a barrier takes the damage and then breaks; a phoenix gets you back up", async () => {
    const { states, ann, said } = arena();
    give(ann, "Barrier"); give(ann, "Phoenix Blessing");
    expect(states.lose(ann, 20)).toBe(0);
    expect(states.lose(ann, 300)).toBe(295);
    expect(ann.hp).toBe(30);
    await states.tell(ann);
    expect(said).toEqual(["Ann's barrier soaks up 20!", "Ann's barrier is gone.", "The phoenix lifts Ann back up!"]);
  });
  it("Vampire drinks from the blow, Thorn Armor pricks back", async () => {
    const { states, ann, slime } = arena();
    ann.hp = 50; give(ann, "Vampire"); give(slime, "Thorn Armor");
    await states.afterBlow(ann, slime, 40);
    expect(ann.hp).toBe(50 + 12 - 16);
  });
  it("a cure for everything leaves the good states", async () => {
    const { states, ann } = arena();
    for (const n of ["Poison", "Haste", "Silenced"]) give(ann, n);
    await states.applySkillState({ stateOp: "cure" }, ann);
    expect(ann.states.map((s: any) => stock[s.id - 1].name)).toEqual(["Haste"]);
  });
  it("fighting styles last the battle and end with it", async () => {
    const { states, ann } = arena();
    await states.addStateTo(ann, named("Attack Stance").id);
    for (let i = 0; i < 9; i++) await states.tickStates();
    expect(has(ann, "Attack Stance")).toBe(true);
    await states.addStateTo(ann, named("Swift Stance").id);
    give(ann, "Well Fed");
    expect(has(ann, "Attack Stance")).toBe(false);
    states.afterBattle(ann);
    expect(ann.states.map((s: any) => stock[s.id - 1].name)).toEqual(["Well Fed"]);
  });
});

describe("states outside a battle", () => {
  beforeEach(() => {
    const flat = { mhp: 0, mmp: 0, atk: 0, def: 0, mat: 0, mdf: 0, agi: 0 };
    ctx.proj = { ...typed, states: stock, actors: [{ id: 1, name: "Ann", classId: 1, level: 1, weaponId: 1 }],
      classes: [{ id: 1, name: "Hero", base: { mhp: 100, mmp: 10, atk: 20, def: 10, mat: 2, mdf: 5, agi: 8 }, growth: flat, learnings: [], traits: [] }],
      weapons: [{ id: 1, name: "Stick", params: { atk: 10 } }], armors: [], skills: [], items: [], enemies: [], troops: [], maps: [] };
    Object.assign(G, { vars: {}, inv: { item: {}, weapon: {}, armor: {} } });
  });
  it("a road state counts in the stats, and Disarmed takes the weapon away", () => {
    const ann: any = makeActor(1);
    ann.states = [];
    G.party = [ann];
    expect([param(ann, "mhp"), param(ann, "atk")]).toEqual([100, 30]);
    putState(ann.states, named("Well Fed").id, named("Well Fed"));
    expect(param(ann, "mhp")).toBeGreaterThan(110);
    ann.states = [];
    putState(ann.states, named("Disarmed").id, named("Disarmed"));
    expect(param(ann, "atk")).toBe(14); // 20 without the stick, at 70%
  });
  it("food feeds the hungry, and a cure-all item cures", () => {
    const ann: any = makeActor(1);
    ann.states = [];
    G.party = [ann];
    putState(ann.states, named("Hungry").id, named("Hungry"));
    useItemStates({ stateOp: "add", stateId: named("Well Fed").id, stateChance: 100 }, ann, () => 0);
    expect(ann.states.map((s: any) => stock[s.id - 1].name)).toEqual(["Well Fed"]);
    putState(ann.states, 1, stock[0]);
    useItemStates({ stateOp: "cure" }, ann, () => 0);
    expect(ann.states.map((s: any) => stock[s.id - 1].name)).toEqual(["Well Fed"]);
  });
});
