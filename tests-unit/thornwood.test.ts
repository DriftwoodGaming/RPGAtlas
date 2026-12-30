/* RPGAtlas — tests-unit/thornwood.test.ts
   The second sample game (Thornwood.json, written by scripts/build-thornwood.mjs) can be
   played from start to finish: every map is walked with the engine's own movement rules,
   and each gate opens with something that can be reached before it.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateProject } from "../src/shared/schema";
import { bakeMapCollision, canStep, isPassable } from "../src/shared/sim/collision";
import { checkProject } from "../src/shared/project-check";
import { FOE_KINDS, foeOf } from "../src/shared/map-foe";

const text = readFileSync(join(__dirname, "..", "Thornwood.json"), "utf8");
const project: any = JSON.parse(text);
const map = (name: string): any => project.maps.find((m: any) => m.name === name);
const on = (name: string): number => { const id = project.system.switches.indexOf(name) + 1; expect(id, name).toBeGreaterThan(0); return id; };

const pageOf = (e: any, set: number[]): any => e.pages.filter((p: any) => (!p.cond.switchId || set.includes(p.cond.switchId)) && !p.cond.selfSw).at(-1);
/** Every square the player can walk to. Enemies move, or are beaten. */
function walk(m: any, x: number, y: number, set: number[]): Set<string> {
  const open = bakeMapCollision(project, m), solid = new Set<string>();
  for (const e of m.events) {
    const p = pageOf(e, set);
    if (p && p.priority === "same" && !p.through && !p.combat.enabled) solid.add(e.x + "," + e.y);
  }
  const seen = new Set([x + "," + y]), queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [dir, dx, dy] of [[0, 0, 1], [1, -1, 0], [2, 1, 0], [3, 0, -1]]) {
      const key = cx + dx + "," + (cy + dy);
      if (seen.has(key) || solid.has(key) || !canStep(open, cx, cy, dir)) continue;
      seen.add(key);
      queue.push([cx + dx, cy + dy]);
    }
  }
  return seen;
}
const reached = (seen: Set<string>, e: any): boolean => [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => seen.has(e.x + dx + "," + (e.y + dy)));
const event = (m: any, name: string): any => { const e = m.events.find((x: any) => x.name === name); expect(e, name).toBeTruthy(); return e; };
const can = (m: any, seen: Set<string>, ...names: string[]): void => { for (const n of names) for (const e of m.events.filter((x: any) => x.name === n)) expect(reached(seen, e), m.name + ": " + n + " at " + e.x + "," + e.y).toBe(true); };
const cannot = (m: any, seen: Set<string>, ...names: string[]): void => { for (const n of names) expect(reached(seen, event(m, n)), m.name + ": " + n).toBe(false); };

describe("the Thornwood sample", () => {
  it("loads, and Check My Project finds nothing wrong", () => {
    expect(() => validateProject(JSON.parse(text), "load")).not.toThrow();
    expect(checkProject(project).map((f) => f.text + " | " + f.place.label)).toEqual([]);
  });
  it("lands every doorway on free ground, and puts no enemy in a wall", () => {
    const bad: string[] = [];
    for (const m of project.maps) for (const e of m.events) for (const p of e.pages) {
      if (p.combat.enabled && !isPassable(bakeMapCollision(project, m), e.x, e.y)) bad.push(m.name + ": " + e.name);
      for (const c of p.commands) if (c.t === "transfer") {
        const to = project.maps.find((x: any) => x.id === c.mapId);
        if (!isPassable(bakeMapCollision(project, to), c.x, c.y)) bad.push(e.name + " → " + to.name);
      }
    }
    expect(bad).toEqual([]);
  });
  it("teaches one thing at a time in the yard", () => {
    const m = map("Wardens' Yard"), start = (set: number[]) => walk(m, project.system.startX, project.system.startY, set);
    const first = start([]);
    can(m, first, "Straw Dummy", "Captain Hilda", "Bo's Forge", "Bram", "Save Crystal");
    cannot(m, first, "Seed Popper", "Fern", "To the meadow");
    const second = start([on("Dummies beaten")]);
    can(m, second, "Seed Popper");
    cannot(m, second, "To the meadow");
    const third = start([on("Dummies beaten"), on("Seed Popper beaten")]);
    can(m, third, "Fern");
    cannot(m, third, "To the meadow");
    can(m, start([on("Dummies beaten"), on("Seed Popper beaten"), on("Fern has joined")]), "To the meadow");
  });
  it("keeps every front door shut, and nothing stands in front of it", () => {
    for (const name of ["Wardens' Yard", "Wardens' Yard, the Morning After"]) {
      const m = map(name), all = walk(m, 17, 27, project.system.switches.map((_: string, i: number) => i + 1));
      for (const door of ["Smithy door", "Lodge door"]) {
        const e = event(m, door);
        expect(all.has(e.x + "," + (e.y + 1)), door).toBe(true);
        expect(m.build.pieces.filter((p: any) => p.kind === "prop" && Math.abs(p.x + ((p.w || 1) - 1) / 2 - e.x) < 1.5 && p.y > e.y && p.y < e.y + 4).map((p: any) => p.name), door).toEqual([]);
        expect(JSON.stringify(e.pages[0].commands)).toContain("firmly locked");
      }
    }
  });
  it("shuts its gates with pictures that open once", () => {
    const shut = project.maps.flatMap((m: any) => m.events.filter((e: any) => e.pages.some((p: any) => /^(gate_|thorn_wall|lever|door_)/.test(p.charset))));
    expect(shut.length).toBeGreaterThan(10);
    for (const e of shut) expect(e.pages.some((p: any) => p.play), e.name).toBe(true);
  });
  it("needs an arrow over the river, and shares a line with the orb", () => {
    const m = map("Clover Meadow"), west = walk(m, 8, 28, []), orb = event(m, "Bridge Orb");
    expect(reached(west, orb)).toBe(false);
    expect([...west].some((k) => { const [x, y] = k.split(",").map(Number); return y === orb.y && orb.x - x <= 7 && orb.x > x; })).toBe(true);
    const all = walk(m, 8, 28, [on("Bridge flames are out")]);
    can(m, all, "Wild Boar", "Chest", "To the Thornwood", "Slime", "Pocket Rat");
  });
  it("opens the forest gate with three hearts, and the keep with a lever and a key", () => {
    const wood = map("The Thornwood"), before = walk(wood, 1, 19, []);
    expect(wood.events.filter((e: any) => e.name === "Thorn Heart")).toHaveLength(3);
    can(wood, before, "Thorn Heart", "Pepper", "Save Crystal", "Chest", "Dusk Wolf", "Goblin Archer", "To the meadow");
    cannot(wood, before, "To the keep");
    // The gate withers when somebody comes near: a step or a push away from the open road.
    const near = walk(wood, 1, 19, [on("Thorn Gate is open")]);
    can(wood, near, "Close to the gate", "Thorn Gate");
    cannot(wood, near, "To the keep");
    can(wood, walk(wood, 1, 19, [on("Thorn Gate is open"), on("Thorn Gate has withered")]), "To the keep");
    const keep = map("The Old Keep"), hall = walk(keep, 16, 31, []);
    can(keep, hall, "Lever", "The Key Keeper", "Rusty Guard");
    cannot(keep, hall, "To the throne");
    cannot(keep, walk(keep, 16, 31, [on("Have the Keep Key")]), "To the throne");
    can(keep, walk(keep, 16, 31, [on("Have the Keep Key"), on("Keep flames are out"), on("Keep gate is open")]), "To the throne", "Chest", "Save Crystal");
  });
  it("ends with a boss who changes as he weakens, and a way home", () => {
    const m = map("The Thorn Throne");
    can(m, walk(m, 12, 19, []), "The talk", "To the keep");
    const king = project.enemies.find((e: any) => e.name === "The Thorn King"), foe = foeOf(king, event(m, "The Thorn King").pages[1].combat);
    expect(foe).toMatchObject({ kind: "boss", leash: 0 });
    expect(foe.phases.map((p) => p.below)).toEqual([70, 40]);
    expect(JSON.stringify(event(m, "The Thorn King").pages[1].commands)).toContain('"mapId":' + map("Wardens' Yard, the Morning After").id);
  });
  it("shows nearly every character an enemy can have", () => {
    const met = new Set<string>();
    for (const m of project.maps) for (const e of m.events) for (const p of e.pages) if (p.combat.enabled) met.add(foeOf(project.enemies.find((x: any) => x.id === p.combat.enemyId), p.combat).kind);
    expect(FOE_KINDS.map((k) => k.id).filter((id) => !met.has(id))).toEqual([]);
  });
});
