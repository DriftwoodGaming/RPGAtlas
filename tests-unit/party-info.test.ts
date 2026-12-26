/* RPGAtlas — tests-unit/party-info.test.ts
   What the Skills, Equip, Status and Items menus work out: comparisons, gear
   choices and swaps, who knows a skill, and what menu healing does. Runs on a
   small project of its own. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { beforeEach, describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env.js";
import { ctx } from "../src/engine/state/engine-context.js";
import { G, makeActor, param } from "../src/engine/state/game-state.js";
import {
  bestGear, castFromMenu, castProblem, changesGear, comparisons, fightStats, gearChoices, gearSlots,
  knownSkills, nextSkillLevel, noGear, skillStrength, spellEffect, itemEffect, statsOf, statsWith, vitalsAfter,
  wasteReason, wear, worksInMenu,
} from "../src/engine/scenes/party-info.js";
import { traitText } from "../src/engine/scenes/trait-text.js";
import { playTimeText } from "../src/engine/state/play-time.js";

const flat = { mhp: 0, mmp: 0, atk: 0, def: 0, mat: 0, mdf: 0, agi: 0 };
function project(): any {
  return {
    system: {},
    actors: [
      { id: 1, name: "Ann", classId: 1, level: 1, weaponId: 1 },
      { id: 2, name: "Bo", classId: 2, level: 1 },
    ],
    classes: [
      { id: 1, name: "Fighter", base: { mhp: 100, mmp: 10, atk: 20, def: 10, mat: 2, mdf: 5, agi: 8 }, growth: { ...flat, atk: 2 },
        learnings: [{ level: 1, skillId: 1 }, { level: 5, skillId: 2 }], traits: [] },
      { id: 2, name: "Healer", base: { mhp: 60, mmp: 40, atk: 4, def: 6, mat: 20, mdf: 15, agi: 8 }, growth: { ...flat, mat: 2 },
        learnings: [{ level: 1, skillId: 1 }, { level: 1, skillId: 2 }, { level: 1, skillId: 3 }], traits: [] },
    ],
    skills: [
      { id: 1, name: "Hit", type: "phys", mp: 3, power: 10, scope: "enemy" },
      { id: 2, name: "Mend", type: "heal", mp: 4, power: 10, scope: "ally" },
      { id: 3, name: "Lift", type: "heal", mp: 2, power: 0, formula: "0", stateId: 2, scope: "ally" },
      { id: 4, name: "Cleanse", type: "heal", mp: 2, power: 1, stateId: 1, stateOp: "remove", scope: "ally" },
    ],
    weapons: [
      { id: 1, name: "Stick", params: { atk: 2 } },
      { id: 2, name: "Axe", params: { atk: 9, agi: -2 } },
      { id: 3, name: "Wand", params: { atk: 1, mat: 8 } },
    ],
    armors: [{ id: 1, name: "Coat", params: { def: 4, mhp: 20 } }],
    items: [{ id: 1, name: "Potion", hp: 50 }],
    states: [{ id: 1, name: "Poison" }, { id: 2, name: "Float" }],
    enemies: [], troops: [], maps: [],
  };
}
let ann: any, bo: any;
beforeEach(() => {
  ctx.proj = project();
  Object.assign(G, { vars: {}, inv: { item: {}, weapon: {}, armor: {} } });
  ann = makeActor(1);
  bo = makeActor(2);
  G.party = [ann, bo];
});

describe("comparisons", () => {
  it("offers the party average, each friend, no gear and the next level", () => {
    const all = comparisons(ann);
    expect(all.map((c) => c.label)).toEqual(["Party average", "Bo", "Without gear", "At level 2"]);
    expect(all[0].stats.atk).toBe(Math.round((param(ann, "atk") + param(bo, "atk")) / 2));
    expect(all[2].stats.atk).toBe(param(ann, "atk") - 2);
    expect(all[3].stats.atk).toBe(param(ann, "atk") + 2);
  });
  it("leaves the party out for a hero travelling alone", () => {
    G.party = [ann];
    expect(comparisons(ann).map((c) => c.label)).toEqual(["Without gear", "At level 2"]);
  });
  it("does not change the hero", () => {
    const before = JSON.stringify(ann);
    comparisons(ann);
    expect(JSON.stringify(ann)).toBe(before);
  });
  it("shows Luck only in games that use it", () => {
    expect(fightStats()).not.toContain("luk");
    ctx.proj.classes[0].base.luk = 5;
    expect(fightStats()).toContain("luk");
  });
});

describe("gear", () => {
  const weapon = () => gearSlots(ann)[0];
  it("lists what is in the bag, best for this class first", () => {
    G.inv.weapon = { 2: 1, 3: 1 };
    expect(gearChoices(ann, weapon()).fits.map((w) => w.name)).toEqual(["Axe", "Wand"]);
    expect(gearChoices(bo, gearSlots(bo)[0]).fits.map((w) => w.name)).toEqual(["Wand", "Axe"]);
  });
  it("previews stats without putting anything on", () => {
    const now = statsOf(ann), next = statsWith(ann, { weaponId: 2 });
    expect(next.atk - now.atk).toBe(7);
    expect(next.agi - now.agi).toBe(-2);
    expect(ann.weaponId).toBe(1);
  });
  it("swaps with the bag, and the preview was right", () => {
    G.inv.weapon = { 2: 1 };
    const promised = statsWith(ann, { weaponId: 2 });
    wear(ann, { weaponId: 2 });
    expect(statsOf(ann)).toEqual(promised);
    expect(G.inv.weapon).toEqual({ 1: 1 });
  });
  it("picks the best set, and keeps what is already best", () => {
    G.inv.weapon = { 2: 1, 3: 1 };
    G.inv.armor = { 1: 1 };
    expect(bestGear(ann)).toEqual({ weaponId: 2, armorId: 1 });
    wear(ann, bestGear(ann));
    expect(changesGear(ann, bestGear(ann))).toBe(false);
  });
  it("takes everything off, and never leaves more HP than the maximum", () => {
    G.inv.armor = { 1: 1 };
    wear(ann, { armorId: 1 });
    ann.hp = param(ann, "mhp");
    wear(ann, noGear(ann));
    expect(ann.hp).toBe(param(ann, "mhp"));
    expect([ann.weaponId, ann.armorId]).toEqual([0, 0]);
    expect(G.inv).toMatchObject({ weapon: { 1: 1 }, armor: { 1: 1 } });
  });
  it("leaves a locked slot alone", () => {
    ctx.proj.classes[0].traits = [{ type: "equip", key: "lock:weapon", value: 1 }];
    G.inv.weapon = { 2: 1 };
    expect(bestGear(ann)).not.toHaveProperty("weaponId");
    expect(noGear(ann)).not.toHaveProperty("weaponId");
    wear(ann, { weaponId: 2 });
    expect(ann.weaponId).toBe(1);
  });
  it("gives two hands two different pieces from the bag", () => {
    ctx.proj.classes[0].traits = [{ type: "special", key: "dualWield", value: 1 }];
    G.inv.weapon = { 2: 1 };
    const change = bestGear(ann);
    expect([change.weaponId, change.weapon2Id].sort()).toEqual([1, 2]);
    wear(ann, change);
    expect(G.inv.weapon).toEqual({});
  });
});

describe("skills", () => {
  it("lists each skill once, with everyone who knows it", () => {
    const known = knownSkills(G.party);
    expect(known.find((k) => k.skill.name === "Hit")!.owners).toEqual([ann, bo]);
    expect(known.find((k) => k.skill.name === "Mend")!.owners).toEqual([bo]);
    expect(known).toHaveLength(3);
  });
  it("knows when the next one comes", () => {
    expect(nextSkillLevel(ann)).toBe(5);
    expect(nextSkillLevel(bo)).toBe(0);
  });
  it("rates attacks by who uses them", () => {
    const hit = ctx.proj.skills[0];
    expect(skillStrength(ann, hit)!).toBeGreaterThan(skillStrength(bo, hit)!);
    expect(skillStrength(bo, ctx.proj.skills[1])).toBeNull();
  });
  it("says why a hero cannot cast", () => {
    const mend = ctx.proj.skills[1];
    expect(castProblem(bo, mend)).toBe("");
    bo.mp = 3;
    expect(castProblem(bo, mend)).toContain("MP");
    bo.hp = 0;
    expect(castProblem(bo, mend)).toContain("fallen");
  });
  it("keeps battle-only spells out of the menu", () => {
    expect(ctx.proj.skills.map(worksInMenu)).toEqual([false, true, false, true]);
  });
});

describe("healing from the menu", () => {
  it("does what the preview shows, and pays the cost once for the whole party", () => {
    ann.hp = 10;
    bo.hp = 5;
    const mend = ctx.proj.skills[1];
    const shown = G.party.map((t: any) => vitalsAfter(spellEffect(bo, mend, t), t).hp);
    castFromMenu(bo, mend, G.party);
    expect(G.party.map((t: any) => t.hp)).toEqual(shown);
    expect(bo.mp).toBe(40 - 4);
  });
  it("never goes over the maximum", () => {
    ann.hp = param(ann, "mhp") - 1;
    castFromMenu(bo, ctx.proj.skills[1], [ann]);
    expect(ann.hp).toBe(param(ann, "mhp"));
  });
  it("cures the state it is made for", () => {
    ann.states = [{ id: 1, turns: 3 }, { id: 2, turns: 3 }];
    castFromMenu(bo, ctx.proj.skills[3], [ann]);
    expect(ann.states.map((s: any) => s.id)).toEqual([2]);
  });
  it("warns before something is wasted", () => {
    const potion = itemEffect(ctx.proj.items[0], ann);
    expect(wasteReason(potion, ann)).toContain("doesn't need");
    ann.hp = 1;
    expect(wasteReason(potion, ann)).toBe("");
    ann.hp = 0;
    expect(wasteReason(potion, ann)).toContain("fallen");
    const feather = itemEffect({ id: 2, name: "Feather", hp: 30, revive: true }, ann);
    expect(wasteReason(feather, ann)).toBe("");
    expect(vitalsAfter(feather, ann).hp).toBe(30);
    expect(wasteReason(feather, bo)).toContain("standing");
  });
});

describe("words", () => {
  it("puts traits in plain sentences", () => {
    expect(traitText({ type: "param", key: "atk", value: 110 })).toBe("Attack +10%");
    expect(traitText({ type: "param", key: "atk", value: 100 })).toBe("");
    expect(traitText({ type: "special", key: "critChance", value: 8 })).toBe("8% chance of a critical hit");
    expect(traitText({ type: "state", key: "resist:1", value: 0 })).toBe("Immune to Poison");
  });
  it("writes play time as hours and minutes", () => {
    expect([0, 59, 7 * 60, 12 * 3600 + 40 * 60, null].map(playTimeText)).toEqual(["0:00", "0:00", "0:07", "12:40", "0:00"]);
  });
});
