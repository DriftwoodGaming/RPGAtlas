/* RPGAtlas — tests-unit/hero-library.test.ts
   The ready-made skills and classes, traits that come at a level, and bringing both
   into an older game.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
// Must come first: it stands in for the page the modules below expect.
import "../src/engine/net/headless-env.js";
import { MONSTER_SKILLS, addBuiltInClass, addBuiltInSkills, missingSkills, skillFacts, skillHeadings } from "../src/editor/hero-library";
import { collectRefs } from "../src/shared/project-refs";
import { traitLevel, traitsAt, traitsBetween } from "../src/shared/level-traits";
import { traitWords } from "../src/shared/trait-words";
import { dataScript, stockProject } from "./stock-project";

const { RA } = dataScript();
const p = stockProject(), cls = (name: string) => p.classes.find((c: any) => c.name === name);
const skillOf = (proj: any, l: any) => proj.skills.find((s: any) => s.id === l.skillId);

describe("traits that come at a level", () => {
  const rows = [{ type: "param", key: "atk", value: 110, level: 10 }, { type: "special", key: "critChance", value: 5 }] as any[];
  it("count from their level on, and not one level sooner", () => {
    expect(traitsAt(rows, 9)).toEqual([rows[1]]);
    expect(traitsAt(rows, 10)).toEqual(rows);
    expect(traitsBetween(rows, 9, 10)).toEqual([rows[0]]);
    expect(traitsBetween(rows, 10, 11)).toEqual([]);
    expect(rows.map(traitLevel)).toEqual([10, 1]);
  });
});

describe("the ready-made classes", () => {
  it("learn something at level 1, at 99, and at least every ten levels between", () => {
    for (const c of p.classes) {
      const levels = c.learnings.map((l: any) => l.level);
      expect([levels[0], levels[levels.length - 1]], c.name).toEqual([1, 99]);
      levels.forEach((lv: number, i: number) => { if (i) { expect(lv, c.name).toBeGreaterThan(levels[i - 1]); expect(lv - levels[i - 1], c.name).toBeLessThanOrEqual(10); } });
      expect(new Set(c.learnings.map((l: any) => l.skillId)).size, c.name).toBe(levels.length);
      expect(c.traits.filter((t: any) => t.level > 1).length, c.name).toBeGreaterThan(8);
      for (const t of c.traits) expect(traitWords(p, t), c.name).not.toMatch(/undefined|NaN|\?\?/);
    }
    const many = cls("Mage").learnings.length / cls("Warrior").learnings.length;
    expect(many).toBeGreaterThanOrEqual(2);
    expect(many).toBeLessThanOrEqual(3);
  });
  it("can pay for a skill when they learn it, more than once", () => {
    for (const c of p.classes) for (const l of c.learnings) {
      const mmp = c.base.mmp + c.growth.mmp * (l.level - 1);
      expect(mmp / Math.max(1, skillOf(p, l).mp), c.name + ": " + skillOf(p, l).name).toBeGreaterThan(1.4);
    }
  });
  it("use skills with names, icons and pictures of their own", () => {
    const hero = p.skills.slice(p.skills.length - RA.HERO_SKILL_ROWS.length);
    expect(hero.length).toBeGreaterThan(120);
    expect(new Set(p.skills.map((s: any) => s.name)).size).toBe(p.skills.length);
    expect(new Set(hero.map((s: any) => s.icon)).size).toBe(hero.length);
    const learned = new Set(p.classes.flatMap((c: any) => c.learnings.map((l: any) => l.skillId)));
    for (const s of hero) {
      expect(s.icon, s.name).toBeGreaterThanOrEqual(90000);
      expect(learned.has(s.id), s.name).toBe(true);
      expect(s.desc.length, s.name).toBeGreaterThan(5);
      expect(skillFacts(p, s).join(), s.name).not.toMatch(/undefined|NaN/);
    }
    expect(skillHeadings(p).get("Fireball")).toBe("Mage");
    expect(skillHeadings(p).get("Bite")).toBe(MONSTER_SKILLS);
  });
});

describe("bringing them into an older game", () => {
  const older = () => {
    const q = stockProject();
    q.skills = [{ id: 7, name: "Fireball", type: "magic", power: 1, scope: "enemy", mp: 0 }];
    q.states = [{ id: 4, name: "Poison" }];
    q.animations = [];
    q.classes = [{ id: 3, name: "Baker", icon: 5, base: { mhp: 1 }, growth: {}, traits: [], learnings: [] }];
    q.enemies = []; q.troops = []; q.maps = []; q.actors = []; q.items = []; q.weapons = []; q.armors = [];
    return q;
  };
  const lost = (q: any) => collectRefs(q).filter((r: any) => ["skill", "state", "animation"].includes(r.kind) && !q[r.kind + "s"].some((x: any) => x.id === r.id));
  it("a class comes with its skills, states and animations", () => {
    const q = older(), c = addBuiltInClass(q, cls("Cleric"), p);
    expect(c.id).toBe(4);
    expect(c.learnings.map((l: any) => [l.level, skillOf(q, l).name])).toEqual(cls("Cleric").learnings.map((l: any) => [l.level, skillOf(p, l).name]));
    expect(c.traits.map((t: any) => [t.level, traitWords(q, t)])).toEqual(cls("Cleric").traits.map((t: any) => [t.level, traitWords(p, t)]));
    expect(lost(q)).toEqual([]);
  });
  it("a class of the game can take over the skills and traits, and keeps the rest", () => {
    const q = older(), [baker] = q.classes, same = addBuiltInClass(q, cls("Mage"), p, baker);
    expect(same).toBe(baker);
    expect([baker.id, baker.name, baker.icon, baker.base, q.classes.length]).toEqual([3, "Baker", 5, { mhp: 1 }, 1]);
    expect(baker.learnings[0]).toEqual({ level: 1, skillId: 7 }); // the game's own Fireball
    expect(q.skills[0].power).toBe(1);
  });
  it("every skill can come, once", () => {
    const q = older(), ids = addBuiltInSkills(q, missingSkills(q, p), p);
    expect(new Set(ids).size).toBe(p.skills.length - 1);
    expect(missingSkills(q, p)).toEqual([]);
    expect(lost(q)).toEqual([]);
    expect(addBuiltInSkills(q, [p.skills[30]], p)).toEqual([q.skills.find((s: any) => s.name === p.skills[30].name).id]);
  });
});
