/* RPGAtlas — tests-unit/unleash.test.ts
   Weapon Unleash and Armor Unleash: the rules, the words, and whole battles on the
   headless engine, which shares this code with the game's own battle scene.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
import { fight } from "./fight-harness";
import { stockProject } from "./stock-project";
import { answersBlow, gearStrength, unleashBonus, unleashWords, type Blow } from "../src/shared/unleash";
import { collectRefs } from "../src/shared/project-refs";

const stock = stockProject();
const id = (name: string) => stock.skills.find((s: any) => s.name === name).id;
const row = (skill: string, more: any = {}) => ({ skillId: id(skill), chance: 100, ...more });

/** One enemy that only attacks (or uses `skill`), and a party in which heroes 1 and 4
 *  wear weapon 1 and armor 1, heroes 2 and 3 weapon 3 and armor 3. */
function game(change: (p: any) => void, foe: any = {}): any {
  const p = stockProject();
  p.enemies = [{ id: 1, name: "Dummy", stats: { mhp: 4000, mmp: 0, atk: 12, def: 5, mat: 4, mdf: 5, agi: 1 }, actions: [{ skillId: 0, weight: 1 }], traits: [], exp: 0, gold: 0, ...foe }];
  p.troops = [{ id: 1, name: "One", enemies: [1], pages: [] }];
  for (const c of p.classes) { c.traits = []; delete c.cannotWear; }
  for (const g of [...p.weapons, ...p.armors]) { delete g.unleash; delete g.traits; }
  change(p);
  return p;
}
const only = (what: string) => (_p: any, d: any) => ({ kind: "battleCmd", cmds: d.yours.map(() => ({ type: what, enemy: 0 })) });
const lines = (log: string[], re: RegExp) => log.filter((l) => re.test(l));
const damage = (log: string[], who: string, skill: string) => lines(log, new RegExp("^" + who + " casts " + skill)).map((l) => Number(/takes (\d+)/.exec(l)![1]));

describe("the rules", () => {
  it("count a piece's best stat, and a quarter of the others", () => {
    expect(gearStrength({ params: { atk: 20, agi: 4, mhp: 500 } })).toBe(21);
    expect(gearStrength({ params: { def: 8, mdf: 8, agi: -5 } })).toBe(10);
    expect(gearStrength({})).toBe(0);
    expect(unleashBonus({ params: { atk: 20 } }, { skillId: 1, chance: 5, gear: 50 })).toBe(10);
  });
  it("know which hits armor answers", () => {
    const hit = (o: Partial<Blow>): Blow => ({ phys: true, elements: ["physical"], ...o }), u = (o: any) => ({ skillId: 1, chance: 5, ...o });
    expect(answersBlow(u({}), hit({}))).toBe(true);
    expect(answersBlow(u({}), hit({ dodged: true }))).toBe(false);
    expect(answersBlow(u({ when: "dodge" }), hit({ dodged: true }))).toBe(true);
    expect(answersBlow(u({}), hit({ fell: true }))).toBe(false);
    expect(answersBlow(u({ when: "fall" }), hit({ fell: true }))).toBe(true);
    expect(answersBlow(u({ when: "magic" }), hit({}))).toBe(false);
    expect(answersBlow(u({ when: "guard" }), hit({}))).toBe(false);
    expect(answersBlow(u({ element: "fire" }), hit({}))).toBe(false);
    expect(answersBlow(u({ element: "fire" }), hit({ phys: false, elements: ["fire"] }))).toBe(true);
  });
  it("read as a sentence", () => {
    expect(unleashWords(stock, "weapon", row("Fireball", { chance: 20 }))).toBe("Unleashes Fireball in place of an attack (20%)");
    expect(unleashWords(stock, "armor", row("Heal", { chance: 30, element: "fire", aim: "all", times: 2 }))).toBe("Unleashes Heal on the whole party when hit by Fire (30%, 2 times a battle)");
    expect(unleashWords(stock, "armor", { skillId: 99999, chance: 30 })).toBe("");
  });
  it("show up where a skill is used", () => {
    const p = game((q) => { q.weapons[0].unleash = [row("Fireball")]; });
    expect(collectRefs(p).some((r: any) => r.kind === "skill" && r.id === id("Fireball") && /Unleash/.test(r.how || r.what || JSON.stringify(r)))).toBe(true);
  });
});

describe("Weapon Unleash in battle", () => {
  it("uses the skill in place of the attack, for no MP", async () => {
    const { log } = await fight(game((p) => { p.weapons[0].unleash = [row("Fireball")]; }), 1, 1, 5, only("attack"));
    expect(lines(log, /Ardan's Bronze Sword unleashes Fireball!/).length).toBeGreaterThan(3);
    expect(lines(log, /^Ardan attacks/)).toEqual([]);
    expect(lines(log, /^Mira attacks/).length).toBeGreaterThan(3); // hers has none
  });
  it("hits harder with a better weapon, and with a stronger hero", async () => {
    const mean = async (atk: number, level: number, more: any = {}) => {
      const { log } = await fight(game((p) => { p.weapons[0].params = { atk }; p.weapons[0].unleash = [row("Fireball", more)]; }, { stats: { mhp: 20000, mmp: 0, atk: 1, def: 5, mat: 1, mdf: 5, agi: 1 } }), 1, level, 5, only("attack"));
      const all = damage(log, "Ardan", "Fireball");
      return all.reduce((s, v) => s + v, 0) / all.length;
    };
    const weak = await mean(5, 1), strong = await mean(60, 1);
    expect(strong).toBeGreaterThan(weak + 60);
    expect(await mean(5, 4)).toBeGreaterThan(weak);
    expect(await mean(60, 1, { gear: 0 })).toBeLessThan(weak);
    expect(await mean(60, 1, { power: 50 })).toBeLessThan(strong * 0.6);
  });
  it("can follow the attack, or a defeat, and keeps to its limit", async () => {
    const { log } = await fight(game((p) => { p.weapons[0].unleash = [row("Fireball", { when: "after", times: 2 })]; }), 1, 1, 5, only("attack"));
    expect(lines(log, /Ardan's .* unleashes/).length).toBe(2);
    expect(lines(log, /^Ardan attacks/).length).toBeGreaterThan(3);
    const p = game((q) => { q.weapons[0].unleash = [row("Heal", { when: "defeat", aim: "self" })]; q.troops[0].enemies = [1, 1, 1]; }, { stats: { mhp: 30, mmp: 0, atk: 30, def: 0, mat: 1, mdf: 0, agi: 99 } });
    const kills = (await fight(p, 1, 1, 5, only("attack"))).log;
    for (let i = 0; i < kills.length; i++) if (/unleashes/.test(kills[i])) expect(kills.slice(0, i).reverse().find((l) => !/recovers/.test(l))).toMatch(/is defeated/);
  });
  it("attacks as usual when a healing skill would help nobody", async () => {
    const { log } = await fight(game((p) => { p.weapons[0].unleash = [row("Heal")]; }, { actions: [{ act: "wait", weight: 1 }] }), 1, 1, 5, only("attack"));
    expect(lines(log, /unleashes/)).toEqual([]);
    expect(lines(log, /^Ardan attacks/).length).toBeGreaterThan(3);
  });
});

describe("Armor Unleash in battle", () => {
  const fire = { actions: [{ skillId: id("Fireball"), weight: 1 }] };
  it("a Flamebath Robe heals the whole party when fire hits its wearer", async () => {
    const wear = (p: any) => { p.armors[0].unleash = [row("Heal", { element: "fire", aim: "all" })]; };
    const { log } = await fight(game(wear, fire), 1, 1, 5, only("attack"));
    const at = log.findIndex((l) => /'s Leather Vest unleashes Heal!/.test(l));
    expect(at).toBeGreaterThan(0);
    expect(lines(log.slice(at + 1, at + 5), /recovers \d+ HP/).length).toBeGreaterThan(1);
    expect(lines((await fight(game(wear), 1, 1, 5, only("attack"))).log, /unleashes/)).toEqual([]); // no fire
  });
  it("strikes back at the attacker, and only while guarding if it says so", async () => {
    const wear = (p: any) => { p.armors[0].unleash = [row("Fireball", { when: "guard" })]; };
    expect(lines((await fight(game(wear), 1, 1, 5, only("guard"))).log, /casts Fireball — Dummy takes/).length).toBeGreaterThan(3);
    expect(lines((await fight(game(wear), 1, 1, 5, only("attack"))).log, /unleashes/)).toEqual([]);
  });
  it("gets its wearer back up, once", async () => {
    const strong = { stats: { mhp: 9000, mmp: 0, atk: 400, def: 5, mat: 1, mdf: 5, agi: 1 } };
    const { log } = await fight(game((p) => { p.armors[0].unleash = [row("Revive", { when: "fall", aim: "self", times: 1 })]; }, strong), 1, 1, 5, only("attack"));
    expect(lines(log, /^Ardan's Leather Vest unleashes/).length).toBe(1);
    expect(lines(log, /Ardan is revived/).length).toBe(1);
    expect(lines(log, /Ardan falls/).length).toBe(2);
  });
  it("can go off as its wearer falls, and win the battle that way", async () => {
    const doom = { stats: { mhp: 900, mmp: 0, atk: 900, def: 5, mat: 1, mdf: 5, agi: 1 } };
    const r = await fight(game((p) => { for (const a of p.armors) a.unleash = [row("Fireball", { when: "fall", power: 9000 })]; }, doom), 1, 1, 5, only("guard"));
    expect(r.result).toBe("win");
  });
});
