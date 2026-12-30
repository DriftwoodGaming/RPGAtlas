/* RPGAtlas — tests-unit/map-foe.test.ts
   Action Combat's rules without a map: personalities and settings, what enemies have on
   their mind, the places attacks reach, weapon styles, and how old projects are read.
   SHOW=1 prints how hard every built-in enemy is. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
import { FACING, outline, reaches } from "../src/shared/fight-shapes";
import { FORGET, lineClear, newMind, NOTICE, patrolStep, pickAttack, think, type Senses } from "../src/shared/foe-brain";
import { attacksOf, dangerOf, FIGHT, FOE_ATTACKS, FOE_KINDS, foeOf, foeSentence, foeShort, IDLE, phaseNow } from "../src/shared/map-foe";
import { styleByName, styleOfWeapon, strokeTicks, weaponStyle, WEAPON_STYLES } from "../src/shared/weapon-moves";
import { dataScript, stockProject } from "./stock-project";

const HERO = { mhp: 60, atk: 16, def: 10, mat: 8, mdf: 8 };
const enemy = (more: any = {}): any => ({ id: 1, name: "Slime", stats: { mhp: 30, mmp: 0, atk: 10, def: 5, mat: 5, mdf: 5, agi: 5 }, ...more });
const see = (more: Partial<Senses> = {}): Senses => ({ dist: 3, clear: true, strayed: 0, share: 100, roused: false, ...more });

describe("what an enemy on the map is like", () => {
  it("puts the kind, the database entry and the event together, nearest last", () => {
    const e = enemy({ map: { kind: "guard", sight: 6 } });
    expect(foeOf(e)).toMatchObject({ kind: "guard", idle: "stand", sight: 6, speed: 3, attacks: ["strike"] });
    expect(foeOf(e, { own: { sight: 2 } })).toMatchObject({ kind: "guard", sight: 2, idle: "stand" });
    // Another kind for one event starts afresh: a guard's sight says nothing about an archer.
    expect(foeOf(e, { own: { kind: "archer" } })).toMatchObject({ kind: "archer", sight: 7, fight: "distance" });
    expect(foeOf(e, { own: { kind: "guard", speed: 5 } })).toMatchObject({ sight: 6, speed: 5 });
  });
  it("guesses from what the enemy is in battle when nobody chose", () => {
    expect(foeOf(enemy()).kind).toBe("wanderer");
    expect(foeOf(enemy({ boss: true })).kind).toBe("boss");
    expect(foeOf(enemy({ stats: { ...enemy().stats, mat: 20 }, actions: [{ skillId: 3, weight: 1 }] })).kind).toBe("archer");
    expect(foeOf(enemy({ actions: [{ skillId: 0, weight: 1, act: "flee" }] })).fleeAt).toBe(30);
    expect(foeOf(null).kind).toBe("wanderer");
  });
  it("knows every word its own tables use", () => {
    for (const k of FOE_KINDS) {
      const f = foeOf(enemy(), { own: { kind: k.id } });
      expect(attacksOf(f), k.id).toHaveLength(f.attacks.length);
      expect(IDLE.some((o) => o.v === f.idle) && FIGHT.some((o) => o.v === f.fight), k.id).toBe(true);
      expect(foeSentence("Slime", f)).not.toMatch(/undefined|NaN/);
      expect(foeShort(f)).toContain(k.name);
    }
    for (const a of FOE_ATTACKS) expect(!!a.shape || !!a.shot || a.id === "skill", a.id).toBe(true);
  });
  it("changes with its phases, the deepest one reached last", () => {
    const f = foeOf(enemy(), { own: { kind: "boss", phases: [{ below: 30, speed: 5 }, { below: 60, pace: 3, attacks: ["ring"] }] } });
    expect(phaseNow(f, 80).index).toBe(-1);
    expect(phaseNow(f, 50)).toMatchObject({ index: 1, foe: { pace: 3, attacks: ["ring"] } });
    expect(phaseNow(f, 10)).toMatchObject({ index: 0, foe: { pace: 3, attacks: ["ring"], speed: 5 } });
  });
  it("says how hard it is, and that a dummy is harmless", () => {
    expect(dangerOf(enemy(), foeOf(enemy(), { own: { kind: "dummy" } }), HERO)).toMatchObject({ word: "Harmless", bears: Infinity });
    const weak = dangerOf(enemy(), foeOf(enemy()), HERO), strong = dangerOf(enemy({ stats: { ...enemy().stats, mhp: 900, atk: 60 } }), foeOf(enemy()), HERO);
    expect(weak.hits).toBeLessThan(strong.hits);
    expect(["Very easy", "Easy", "Fair"]).toContain(weak.word);
    expect(strong.word).toBe("Far too strong");
  });
  it("gives every built-in enemy a character of its own", () => {
    const p = stockProject(), at = (level: number): any => {
      const c = p.classes[0], w = p.weapons[0].params || {}, a = p.armors[0].params || {};
      const v = (k: string): number => c.base[k] + c.growth[k] * (level - 1) + (w[k] || 0) + (a[k] || 0);
      return { mhp: v("mhp"), atk: v("atk"), def: v("def"), mat: v("mat"), mdf: v("mdf") };
    };
    for (const e of p.enemies) {
      expect(FOE_KINDS.some((k) => k.id === e.map.kind), e.name).toBe(true);
      const f = foeOf(e);
      expect(attacksOf(f), e.name).toHaveLength(f.attacks.length);
      for (const ph of f.phases) if (ph.helper) expect(p.enemies.some((x: any) => x.id === ph.helper), e.name).toBe(true);
      if (process.env.SHOW) console.log(e.name.padEnd(18), foeShort(f).padEnd(34), [1, 5, 10, 15].map((l) => { const d = dangerOf(e, f, at(l)); return (d.word + " " + d.hits + "/" + d.bears).padEnd(24); }).join(""));
    }
    expect(p.enemies.filter((e: any) => e.boss).every((e: any) => e.map.kind === "boss")).toBe(true);
  });
});

describe("what it has on its mind", () => {
  const guard = foeOf(enemy(), { own: { kind: "guard" } });
  it("notices, stares for a moment, fights, and goes home when it strays too far", () => {
    const m = newMind(guard);
    expect(think(m, guard, see({ dist: 9 }))).toEqual({ wish: "idle", said: "" });
    expect(think(m, guard, see())).toEqual({ wish: "rest", said: "noticed" });
    for (let i = 0; i < NOTICE - 1; i++) expect(think(m, guard, see()).wish).toBe("rest");
    expect(think(m, guard, see()).wish).toBe("near");
    expect(think(m, guard, see({ strayed: guard.leash + 1 }))).toEqual({ wish: "home", said: "lost" });
    // Somebody just in sight doesn't turn it around on the way.
    expect(think(m, guard, see({ dist: guard.sight, strayed: 4 })).wish).toBe("home");
    expect(think(m, guard, see({ dist: 9, strayed: 0 })).wish).toBe("idle");
  });
  it("does not see through walls, and forgets who is gone", () => {
    const m = newMind(guard);
    expect(think(m, guard, see({ clear: false })).said).toBe("");
    think(m, guard, see());
    let lost = false;
    for (let i = 0; i <= FORGET + 1; i++) lost = think(m, guard, see({ clear: false })).said === "lost" || lost;
    expect(lost).toBe(true);
  });
  it("wakes up when it is hit from out of sight", () => {
    expect(think(newMind(guard), guard, see({ dist: 12, roused: true })).said).toBe("noticed");
  });
  it("keeps its distance, runs away, and hides", () => {
    const run = (kind: string, s: Senses): string => {
      const f = foeOf(enemy(), { own: { kind } }), m = newMind(f);
      let out = "";
      for (let i = 0; i < NOTICE + 2; i++) out = think(m, f, i ? s : see({ dist: 1 })).wish;
      return out;
    };
    expect(run("archer", see({ dist: 2 }))).toBe("apart");
    expect(run("archer", see({ dist: 4 }))).toBe("rest");
    expect(run("archer", see({ dist: 6.5 }))).toBe("near");
    expect(run("coward", see({ dist: 3 }))).toBe("away");
    expect(run("turret", see({ dist: 3 }))).toBe("rest");
    expect(run("dummy", see({ dist: 1 }))).toBe("idle");
    expect(newMind(foeOf(enemy(), { own: { kind: "ambusher" } })).mood).toBe("hidden");
    const f = foeOf(enemy(), { own: { fleeAt: 40 } }), m = newMind(f);
    for (let i = 0; i < NOTICE + 2; i++) think(m, f, see());
    expect(think(m, f, see({ share: 30 })).wish).toBe("away");
  });
  it("picks attacks that fit the distance, and not the same one twice", () => {
    const list = attacksOf(foeOf(enemy(), { own: { kind: "boss" } }));
    expect(pickAttack(list, 4, true, 0.5, "")!.id).toBe("charge");
    expect(pickAttack(list, 4, false, 0.5, "")).toBeNull();
    expect(pickAttack(list, 1, true, 0, "strike")!.id).toBe("slam");
  });
  it("patrols, and looks along straight lines", () => {
    expect(patrolStep("sides", 3, 0)).toEqual({ x: 3, y: 0, next: 1 });
    expect(patrolStep("sides", 3, 1)).toEqual({ x: -3, y: 0, next: 0 });
    expect(patrolStep("square", 2, 3)).toEqual({ x: 0, y: 2, next: 0 });
    const wall = (x: number): boolean => x !== 3;
    expect(lineClear(1, 1, 5, 1, wall)).toBe(false);
    expect(lineClear(1, 1, 2, 4, wall)).toBe(true);
    expect(lineClear(1, 1, 3, 1, wall)).toBe(true); // the goal itself doesn't stand in the way
  });
});

describe("where attacks reach", () => {
  it("reaches the tile ahead in all eight directions, and not the one behind", () => {
    for (const style of WEAPON_STYLES) for (const s of style.strokes) {
      if (!s.shape) { expect(s.shots!.length).toBeGreaterThan(0); continue; }
      FACING.forEach(([x, y], dir) => {
        const dx = Math.sign(Math.round(x * 2)), dy = Math.sign(Math.round(y * 2));
        expect(reaches(s.shape!, x, y, dx, dy), style.id + " " + dir).toBe(true);
        expect(reaches(s.shape!, x, y, -dx, -dy), style.id + " behind " + dir).toBe(false);
      });
    }
  });
  it("tells a lane, a slice and a circle apart", () => {
    const lane = { kind: "lane", r: 3, w: 0.2 } as const, arc = { kind: "arc", r: 1.3, deg: 110 } as const, ring = { kind: "arc", r: 2, deg: 360 } as const;
    expect(reaches(lane, 1, 0, 3, 0)).toBe(true);
    expect(reaches(lane, 1, 0, 2, 1)).toBe(false);
    expect(reaches(arc, 1, 0, 1, 1)).toBe(true);
    expect(reaches(arc, 1, 0, 0, 1)).toBe(false);
    expect(reaches(ring, 1, 0, -2, 0)).toBe(true);
    expect(reaches({ kind: "circle", r: 0.7, at: 1 }, 0, 1, 0, 2)).toBe(true);
    for (const s of [lane, arc, ring]) expect(outline(s, 0, 1).length).toBeGreaterThan(3);
  });
});

describe("weapon styles", () => {
  it("follow the author, then the type, then the type's name", () => {
    const p = stockProject(), types = p.system.types.weaponTypes, byName = (n: string): any => ({ wtypeId: types.find((t: any) => t.name === n).id });
    for (const [type, style] of [["Dagger", "dagger"], ["Sword", "sword"], ["Axe", "axe"], ["Spear", "spear"], ["Bow", "bow"], ["Staff", "staff"], ["Wand", "wand"], ["Claw", "claw"], ["Club", "club"]])
      expect(styleOfWeapon(p, byName(type)).id).toBe(style);
    expect(styleOfWeapon(p, null).id).toBe("fists");
    p.system.abs = { styles: { [byName("Sword").wtypeId]: "spear" } };
    expect(styleOfWeapon(p, byName("Sword")).id).toBe("spear");
    expect(styleOfWeapon(p, { ...byName("Sword"), mapStyle: "axe" }).id).toBe("axe");
    expect(styleByName("Warhammer")).toBe("club");
    expect(styleByName("Something odd")).toBe("sword");
    expect(weaponStyle("nonsense").id).toBe("fists");
  });
  it("are about equally strong over time, the riskier ones a little more so", () => {
    for (const s of WEAPON_STYLES) {
      const a = s.strokes.reduce((n, x) => n + x.power, 0) / s.strokes.reduce((n, x) => n + strokeTicks(x), 0) * 60;
      expect(a, s.id).toBeGreaterThan(1.3);
      expect(a, s.id).toBeLessThan(3.9);
      expect(s.charged.power, s.id).toBeGreaterThan(s.strokes[0].power);
    }
  });
});

describe("enemies from before version 2.12", () => {
  const convert = (page: any): any => { const p = { moveType: "fixed", ...page }; return JSON.parse(JSON.stringify(dataScript().RA.convertActionCombat(p))); };
  it("keep hunting, hurting and falling as they did", () => {
    const c = convert({ moveType: "chase", maxDistance: 6, chaseRange: 7, combat: { enabled: true, enemyId: 1, ai: "none", hp: 40, touchDamage: 6, knockbackTiles: 0, invulnFrames: 30, defeatSelfSwitch: "B" } });
    expect(c).toMatchObject({ enabled: true, enemyId: 1, defeatSelfSwitch: "B" });
    const f = foeOf(enemy({ map: { kind: "boss" } }), c); // what the Database says today doesn't change an old event
    expect(f).toMatchObject({ kind: "wanderer", idle: "wander", fight: "chase", sight: 7, walls: false, leash: 6, roam: 6, touch: true, damage: 6, push: 0, solid: 30, hp: 40 });
    expect(foeSentence("Slime", f)).not.toMatch(/undefined|NaN/);
  });
  it("are read from a game that was saved yesterday, not only from very old files", () => {
    const p = stockProject(), { RA, DataDefaults } = dataScript(), e = DataDefaults.newEvent(1, 3, 3, "Slime");
    e.pages[0].combat = { enabled: true, enemyId: 1, ai: "chase", hp: 25, touchDamage: 3, knockbackTiles: 1, invulnFrames: 24, defeatSelfSwitch: "" };
    p.meta.formatVersion = RA.FORMAT_VERSION;
    p.maps[0].events = [e];
    const c = RA.migrateProject(p).maps[0].events[0].pages[0].combat;
    expect(c.own).toMatchObject({ fight: "chase", hp: 25, damage: 3 });
    expect(c).not.toHaveProperty("touchDamage");
  });
  it("stay harmless when they were", () => {
    const f = foeOf(enemy(), convert({ combat: { enabled: true, enemyId: 1, ai: "none", touchDamage: 0 } }));
    expect(f).toMatchObject({ idle: "stand", fight: "ignore", touch: false });
    expect(dangerOf(enemy(), f, HERO).word).toBe("Harmless");
  });
  it("leaves pages made today, and pages that are nobody's, alone", () => {
    const today = { enabled: true, enemyId: 3, rewards: true, runs: true, gone: "back", back: 20, own: { kind: "archer" }, defeatSwitch: 4 };
    expect(convert({ combat: today })).toEqual(today);
    expect(convert({})).toEqual({ enabled: false, enemyId: 0 });
    expect(convert({ combat: { enabled: false, enemyId: 0, ai: "none", hp: 0, touchDamage: 0, knockbackTiles: 1, invulnFrames: 24, defeatSelfSwitch: "" } })).toEqual({ enabled: false, enemyId: 0 });
  });
});
