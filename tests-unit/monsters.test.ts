/* RPGAtlas — tests-unit/monsters.test.ts
   The built-in monsters as data, copying them into an older project, the newer things
   an enemy can do on its turn, and map events that chase the player.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../src/engine/net/headless-env.js";
import { RA as headless } from "../src/shared/deps.js";
import { addBuiltInEnemies, addBuiltInTroops, missingEnemies, missingTroops } from "../src/editor/monster-library";
import { CHASE_RANGE, chaseStep } from "../src/shared/chase";
import { fairLevel } from "../src/shared/fair-level";
import { getFormula } from "../src/shared/formula";
import { checkProject } from "../src/shared/project-check";
import { collectRefs, findUses } from "../src/shared/project-refs";
import { traitWords } from "../src/shared/trait-words";
import { fight } from "./fight-harness";
import { dataScript, stockProject } from "./stock-project";

const { RA } = dataScript();
(headless as any).TRAIT_SPECIALS = RA.TRAIT_SPECIALS;
const byName = (list: any[], name: string) => list.find((x) => x.name === name);

describe("the built-in monsters", () => {
  const p = stockProject();

  it("are many, each with its own name, a drawn picture and something to do", () => {
    expect(p.enemies.length).toBeGreaterThanOrEqual(74);
    expect(p.troops.length).toBeGreaterThanOrEqual(62);
    const art = readFileSync("js/art-battlers.js", "utf8") + readFileSync("js/art-monsters.js", "utf8");
    for (const list of [p.enemies, p.troops, p.skills]) expect(new Set(list.map((x: any) => x.name)).size).toBe(list.length);
    for (const e of p.enemies) {
      expect(art, e.name).toMatch(new RegExp("\\b" + e.sprite + "\\b"));
      expect(e.actions.length, e.name).toBeGreaterThan(0);
      expect(e.traits.length, e.name).toBeGreaterThan(0);
      expect(e.categoryId, e.name).toBeGreaterThan(0);
    }
  });
  it("say what is special about them in plain words", () => {
    for (const e of p.enemies) for (const t of e.traits) {
      const words = traitWords(p, t);
      expect(words, e.name + " " + JSON.stringify(t)).toMatch(/\S/);
      expect(words, e.name).not.toMatch(/undefined|NaN|State \d|Skill \d/);
    }
  });
  it("point only at things that exist, and every enemy can be met", () => {
    expect(checkProject(p).filter((f) => /enem|troop|skill/i.test(f.text) && f.level === "error")).toEqual([]);
    const met = new Set(p.troops.flatMap((t: any) => t.enemies));
    for (const e of p.enemies) for (const a of e.actions) if (a.enemyId) met.add(a.enemyId);
    expect(p.enemies.filter((e: any) => !met.has(e.id)).map((e: any) => e.name)).toEqual([]);
    for (const s of p.skills) if (s.formula && s.formula !== "0") expect(getFormula(s.formula), s.name).toBeTruthy();
  });
  it("come in every strength, and bosses are harder than their crowd", () => {
    const level = (name: string) => fairLevel(p, byName(p.troops, name).enemies.map((id: any) => p.enemies.find((e: any) => e.id === id)));
    expect(level("Slime x2")).toBe(1);
    expect(level("Boss: King Slime")).toBeLessThan(level("Boss: Vampire"));
    expect(level("Boss: Vampire")).toBeLessThan(level("Boss: Red Dragon"));
    expect(level("Boss: Red Dragon")).toBeLessThan(25);
  });
});

describe("adding built-in monsters to an older game", () => {
  /** A game from before the library, whose own lists use other numbers. */
  function older(): any {
    const p = stockProject();
    p.skills = [{ id: 40, name: "Bite", type: "phys", power: 1, scope: "enemy", mp: 0 }];
    p.states = [{ id: 9, name: "Poison" }];
    p.animations = []; p.items = []; p.weapons = []; p.armors = [];
    p.enemies = [{ id: 5, name: "Slime", sprite: "slime", stats: {}, actions: [] }];
    p.troops = [{ id: 3, name: "Slimes", enemies: [5] }];
    p.system.types.enemyCategories = [{ id: 1, name: "Critter" }];
    return p;
  }
  it("brings everything they need, and uses what is already there", () => {
    const p = older(), stock = stockProject();
    const missing = missingEnemies(p, stock);
    expect(missing.map((e) => e.name)).not.toContain("Slime");
    const ids = addBuiltInEnemies(p, missing, stock);
    expect(new Set(ids).size).toBe(missing.length);
    expect(missingEnemies(p, stock)).toEqual([]);
    expect(p.enemies.filter((e: any) => e.name === "Slime")).toHaveLength(1);
    expect(p.skills.filter((s: any) => s.name === "Bite")).toEqual([expect.objectContaining({ id: 40, power: 1 })]);
    for (const kind of ["skill", "state", "enemy", "animation"] as const) {
      const list = { skill: p.skills, state: p.states, enemy: p.enemies, animation: p.animations }[kind];
      const lost = collectRefs(p).filter((r) => r.kind === kind && r.place.label && /Enem|Skill/i.test(r.place.kind || "") && !list.some((x: any) => x.id === r.id));
      expect(lost, kind).toEqual([]);
    }
    for (const e of p.enemies) for (const a of e.actions) {
      if (a.skillId) expect(p.skills.some((s: any) => s.id === a.skillId), e.name).toBe(true);
      if (a.enemyId) expect(p.enemies.some((x: any) => x.id === a.enemyId), e.name).toBe(true);
    }
    // The same things by name as in the library.
    const says = (proj: any, name: string) => byName(proj.enemies, name).traits.map((t: any) => traitWords(proj, t));
    for (const e of missing) expect(says(p, e.name), e.name).toEqual(says(stock, e.name));
    expect(byName(p.system.types.enemyCategories, "Beast")).toBeTruthy();
    expect(p.enemies.some((e: any) => e.drops)).toBe(false); // this game has no such items
  });
  it("brings a troop with its members", () => {
    const p = older(), stock = stockProject(), wanted = byName(stock.troops, "Goblin Ambush");
    const [id] = addBuiltInTroops(p, [wanted], stock), troop = p.troops.find((t: any) => t.id === id);
    expect(troop.enemies.map((e: any) => p.enemies.find((x: any) => x.id === e).name)).toEqual(["Goblin Sneak", "Goblin Shaman", "Goblin Sneak"]);
    expect(missingTroops(p, stock).map((t) => t.name)).not.toContain("Goblin Ambush");
    expect(findUses(p, "enemy", troop.enemies[0]).length).toBeGreaterThan(0);
    expect(JSON.stringify(stock)).toBe(JSON.stringify(stockProject())); // the library itself is untouched
  });
  it("makes a second copy only when asked for one", () => {
    const p = stockProject(), stock = stockProject(), n = p.enemies.length;
    addBuiltInEnemies(p, [byName(stock.enemies, "Mimic")], stock);
    expect(p.enemies.length).toBe(n + 1);
    expect(p.skills.length).toBe(stock.skills.length);
  });
});

describe("what enemies can do on their turn", () => {
  /** Two of `enemy` against heroes who only guard or hit, as `cmd` says. */
  async function meet(enemy: any, cmd: "guard" | "attack", more: { alone?: boolean; rounds?: number; others?: any[] } = {}) {
    const p = stockProject();
    p.enemies = [{ id: 1, name: "Foe", sprite: "slime", stats: { mhp: 60, mmp: 0, atk: 1, def: 0, mat: 1, mdf: 0, agi: 1 }, exp: 0, gold: 0, actions: [], traits: [], ...enemy }, ...(more.others || [])];
    p.troops = [{ id: 1, name: "T", enemies: more.alone ? [1] : [1, 1], pages: [] }];
    return fight(p, 1, 5, 77, (_p, d) => ({ kind: "battleCmd", cmds: d.yours.map(() => (d.round > (more.rounds || 3) && d.canEscape ? { type: "escape" } : cmd === "guard" ? { type: "guard" } : { type: "attack", enemy: d.enemies.find((e: any) => e.alive).i })) }));
  }
  const count = (log: string[], what: RegExp) => log.filter((l) => what.test(l)).length;

  it("say something and run away", async () => {
    const r = await meet({ actions: [{ skillId: 0, weight: 1, act: "flee", say: "{name} squeaks!" }] }, "guard");
    expect(r.log.some((l) => /Foe.* squeaks!/.test(l))).toBe(true);
    expect(r.rounds).toBeLessThanOrEqual(2);
  });
  it("call a friend, but not more often than they may", async () => {
    const r = await meet({ actions: [{ skillId: 0, weight: 9, act: "call", enemyId: 2, times: 1 }] }, "guard", {
      alone: true, others: [{ id: 2, name: "Helper", sprite: "bat", stats: { mhp: 10, atk: 1, def: 0, mat: 0, mdf: 0, agi: 1 }, exp: 0, gold: 0, actions: [{ skillId: 0, weight: 1, act: "wait" }], traits: [] }],
    });
    expect(count(r.log, /Helper/)).toBeGreaterThan(0);
    expect(count(r.log, /call/i)).toBe(1);
  });
  it("only do some things when they are alone", async () => {
    const row = { actions: [{ skillId: 0, weight: 1, act: "wait", say: "So lonely.", cond: { kind: "alone" } }] };
    expect(count((await meet(row, "guard", { alone: true })).log, /So lonely/)).toBeGreaterThan(0);
    expect(count((await meet(row, "guard")).log, /So lonely/)).toBe(0);
  });
  it("get up again, once", async () => {
    const r = await meet({ traits: [{ type: "special", key: "riseAgain", value: 100 }] }, "attack", { alone: true, rounds: 50 });
    expect(r.result).toBe("win");
    expect(count(r.log, /gets back up!/)).toBe(1);
  });
  it("use a last skill as they fall", async () => {
    const id = byName(stockProject().skills, "Self-Destruct").id;
    const r = await meet({ traits: [{ type: "special", key: "fallSkill", value: id }] }, "attack", { alone: true, rounds: 50 });
    expect(r.log.some((l) => l.includes("Self-Destruct"))).toBe(true);
  });
});

describe("a map event that chases the player", () => {
  const rt = (x: number, y: number, page: any = {}) => ({ x, y, dir: 0, page: { moveType: "chase", ...page } });
  const open = () => true;
  it("notices the player from a few tiles away, and only then", () => {
    expect(chaseStep(rt(0, 0), { x: CHASE_RANGE, y: 0 }, open)).toEqual({ dir: 2, caught: false });
    expect(chaseStep(rt(0, 0), { x: CHASE_RANGE + 1, y: 0 }, open)).toBeNull();
    expect(chaseStep(rt(0, 0, { chaseRange: 9 }), { x: 0, y: -8 }, open)).toEqual({ dir: 3, caught: false });
    expect(chaseStep(rt(0, 0), null, open)).toBeNull();
  });
  it("goes round what is in the way, or gives up", () => {
    expect(chaseStep(rt(0, 0), { x: 3, y: 1 }, (x) => x === 0)).toEqual({ dir: 0, caught: false });
    expect(chaseStep(rt(0, 0), { x: 3, y: 1 }, () => false)).toBeNull();
  });
  it("has caught the player once it stands beside them", () => {
    expect(chaseStep(rt(4, 4), { x: 3, y: 4 }, open)).toEqual({ dir: 1, caught: true });
    expect(chaseStep(rt(4, 4), { x: 3, y: 5 }, open)).toMatchObject({ caught: false });
  });
});
