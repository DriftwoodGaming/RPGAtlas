/* RPGAtlas — tests-unit/atlas-quest.test.ts
   The sample game players get (Atlas_Quest.json, written by
   scripts/build-atlas-quest.mjs) can be played from start to finish: every map
   is walked with the engine's own movement rules, stage by stage, and
   everything the story needs can be reached in the order it is needed.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { validateProject } from "../src/shared/schema";
import { buildGridOf, coverAt } from "../src/shared/blocks";
import { bakeMapCollision, canStep, isPassable } from "../src/shared/sim/collision";

const text = readFileSync(join(__dirname, "..", "Atlas_Quest.json"), "utf8");
const project: any = JSON.parse(text);
const mapNamed = (name: string) => project.maps.find((m: any) => m.name === name);
/** Only there to be looked at, from the shore. */
const OUT_AT_SEA = "Whirlpool";
const WATER = 7; // the built-in tile a boat can sail on
const switchId = (name: string) => project.system.switches.indexOf(name) + 1;

/** Which page shows, given the switches that are on (nothing else has happened). */
function pageOf(event: any, on: number[]): any {
  return event.pages.filter((p: any) => {
    const c = p.cond || {};
    return (!c.switchId || on.includes(c.switchId)) && !c.selfSw && !c.questId && !c.objectiveQuestId;
  }).at(-1);
}
/** Scenes that play by themselves: nobody has to walk to them. */
const SCENE = /^(Opening|Arrival|Ending|Sunrise)$/;

/** Squares somebody stands on, or something is in the way of. Creatures move, or are beaten. */
function inTheWay(map: any, on: number[]): Set<string> {
  const solid = new Set<string>();
  for (const e of map.events) {
    const p = pageOf(e, on);
    const fights = JSON.stringify(p || {}).includes('"battle"') && (p.moveType === "random" || map.name === "The Lantern Sea");
    if (p && p.priority === "same" && !p.through && !fights) solid.add(e.x + "," + e.y);
  }
  return solid;
}
/** Every square the player can walk to. */
function walk(map: any, x: number, y: number, on: number[] = []): Set<string> {
  const open = bakeMapCollision(project, map), solid = inTheWay(map, on);
  const seen = new Set([x + "," + y]), queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [dir, dx, dy] of [[0, 0, 1], [1, -1, 0], [2, 1, 0], [3, 0, -1]]) {
      const nx = cx + dx, ny = cy + dy, key = nx + "," + ny;
      if (seen.has(key) || solid.has(key) || !canStep(open, cx, cy, dir)) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
}
/** Everywhere the boat can sail to, and every square of land it can put you down on. */
function sail(map: any, x: number, y: number, on: number[]): { water: Set<string>; land: Set<string> } {
  const open = bakeMapCollision(project, map), solid = inTheWay(map, on);
  const built = buildGridOf(map)!;
  const water = new Set([x + "," + y]), land = new Set<string>(), queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, key = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height || water.has(key) || solid.has(key)) continue;
      if (isPassable(open, nx, ny)) for (const k of land.has(key) ? [] : walk(map, nx, ny, on)) land.add(k);
      // A small boat needs plain water with nothing built or lying on it.
      const cell = ny * map.width + nx;
      if (map.layers.ground[cell] !== WATER || map.layers.decor[cell] || map.layers.decor2[cell] || coverAt(built, nx, ny)) continue;
      water.add(key);
      queue.push([nx, ny]);
    }
  }
  return { water, land };
}
/** Stand on it or right next to it. */
const reached = (seen: Set<string>, e: any) =>
  [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => seen.has(e.x + dx + "," + (e.y + dy)));
const missed = (map: any, seen: Set<string>) =>
  map.events.filter((e: any) => !SCENE.test(e.name) && e.name !== OUT_AT_SEA && !reached(seen, e)).map((e: any) => e.name);

describe("the sample game", () => {
  let village: any, woods: any, cave: any, shore: any, dawn: any;
  beforeAll(() => {
    village = mapNamed("Meridian Village"); woods = mapNamed("Whispering Woods"); cave = mapNamed("Whispering Cave");
    shore = mapNamed("Driftwood Shore"); dawn = mapNamed("Driftwood Shore at Dawn");
  });

  it("loads without complaints", () => {
    expect(() => validateProject(JSON.parse(text), "load")).not.toThrow();
  });

  it("puts nobody inside a wall, and lands every doorway on free ground", () => {
    const bad: string[] = [];
    const visit = (list: any[], from: string) => {
      for (const c of list || []) {
        if (c.t === "transfer") {
          const to = project.maps.find((m: any) => m.id === c.mapId);
          if (!to || !isPassable(bakeMapCollision(project, to), c.x, c.y)) bad.push(`${from} → ${to && to.name} ${c.x},${c.y}`);
          else if (to.events.some((e: any) => e.x === c.x && e.y === c.y && !SCENE.test(e.name))) bad.push(`${from} lands on somebody`);
        }
        for (const k of ["then", "else", "body", "onWin", "onLose", "onEscape"]) visit(c[k], from);
        for (const b of c.branches || []) visit(b, from);
      }
    };
    for (const map of project.maps) for (const e of map.events) {
      for (const p of e.pages) visit(p.commands, map.name + " / " + e.name);
      const p = e.pages[0];
      if (map.id !== 8 && p.moveType === "random" && !isPassable(bakeMapCollision(project, map), e.x, e.y)) bad.push(`${map.name}: ${e.name} is stuck in something`);
    }
    expect(bad).toEqual([]);
  });

  it("Meridian Village: everyone can be visited and the north road is open", () => {
    const { startX, startY } = project.system;
    expect(missed(village, walk(village, startX, startY))).toEqual([]);
    expect(missed(village, walk(village, startX, startY, [switchId("Story has begun")]))).toEqual([]);
  });

  it("indoors: everything is within reach", () => {
    expect(missed(mapNamed("The Sleepy Lantern"), walk(mapNamed("The Sleepy Lantern"), 9, 12))).toEqual([]);
    expect(missed(mapNamed("Tilda's Cottage"), walk(mapNamed("Tilda's Cottage"), 9, 12))).toEqual([]);
  });

  it("Whispering Woods: all three stones can be reached, and only then the cave", () => {
    const before = walk(woods, 9, 34);
    expect(missed(woods, before)).toEqual(["Cave mouth"]);
    expect(missed(woods, walk(woods, 9, 34, [switchId("Cave is open")]))).toEqual([]);
  });

  it("Whispering Cave: both levers first, then the crystal, then the shore", () => {
    const before = walk(cave, 7, 27);
    expect(missed(cave, before).sort()).toEqual(["Save Crystal", "Sign", "The Whispering Crystal", "To the shore", "To the shore"]);
    expect(missed(cave, walk(cave, 7, 27, [switchId("Cave flames are out")]))).toEqual([]);
  });

  it("Driftwood Shore: everybody, and the lighthouse door, are within reach", () => {
    expect(missed(shore, walk(shore, 4, 8))).toEqual([]);
    expect(missed(dawn, walk(dawn, 27, 17, [switchId("Ending seen"), switchId("Have the boat")]))).toEqual([]);
  });

  it("the lighthouse: three lanterns open the stairs, and the Gloom waits at the very top", () => {
    const [ground, stairs, loft, top, sunrise] = ["Ground Floor", "The Stairwell", "Keeper's Loft", "The Lamp", "The Lamp at Sunrise"].map((n) => mapNamed("Lighthouse: " + n));
    expect(missed(ground, walk(ground, 10, 12))).toEqual([]);
    expect(missed(stairs, walk(stairs, 7, 3))).toEqual(["Stairs up"]);
    expect(missed(stairs, walk(stairs, 7, 3, [switchId("Stairwell lanterns lit")]))).toEqual([]);
    expect(missed(loft, walk(loft, 7, 3))).toEqual([]);
    expect(missed(top, walk(top, 13, 22))).toEqual([]);
    expect(missed(sunrise, walk(sunrise, 13, 22))).toEqual([]);
    // The Gloom is up there and nowhere else, and only beating it lets you light the lamp.
    expect(project.maps.filter((m: any) => m.events.some((e: any) => e.name === "The Gloom")).map((m: any) => m.name)).toEqual(["Lighthouse: The Lamp"]);
    const lamp = top.events.find((e: any) => e.name === "The Lamp");
    expect(JSON.stringify(pageOf(lamp, []))).not.toContain('"transfer"');
    expect(JSON.stringify(pageOf(lamp, [switchId("Gloom defeated")]))).toContain(`"transfer","mapId":${sunrise.id}`);
  });

  it("the Lantern Sea: whirlpools keep the far side shut until the bell has rung", () => {
    const sea = mapNamed("The Lantern Sea"), gone = switchId("Whirlpools are gone");
    const first = sail(sea, 16, 15, []), later = sail(sea, 16, 15, [gone]);
    const near = ["Meridian Village", "Driftwood Shore", "Bellhaven", "Echo Grotto", "Gull", "Drowned Sailors"], far = ["Palm Key", "Door of Ice", "Ember Isle", "Old Inky"];
    const there = (at: typeof first, name: string) => { const e = sea.events.find((x: any) => x.name === name); return reached(at.land, e) || reached(at.water, e); };
    expect(near.filter((n) => !there(first, n))).toEqual([]);
    expect(far.filter((n) => there(first, n))).toEqual([]);
    expect([...near, ...far].filter((n) => !there(later, n))).toEqual([]);
    expect([...first.water, ...first.land].filter((k) => Number(k.split(",")[0]) > 36)).toEqual([]);
    // Every chest and every bundle of silk, sooner or later.
    expect(sea.events.filter((e: any) => /Chest|Silk/.test(e.name) && !reached(later.land, e))).toEqual([]);
    // Every landing place has water for the boat and firm ground for its crew.
    for (const [boat, foot] of [["16,15", "15,15"], ["18,22", "19,22"], ["38,12", "39,12"]]) { expect(later.water.has(boat), boat).toBe(true); expect(later.land.has(foot), foot).toBe(true); }
  });

  it("Bellhaven, its inn and Palm Key: everyone can be visited", () => {
    const bell = mapNamed("Bellhaven"), gull = mapNamed("The Drowsy Gull"), palm = mapNamed("Palm Key");
    expect(missed(bell, walk(bell, 7, 16))).toEqual([]);
    expect(missed(gull, walk(gull, 9, 12))).toEqual([]);
    expect(missed(palm, walk(palm, 7, 12))).toEqual([]);
  });

  it("Echo Grotto: the wheel opens one side at a time, and the lever opens the way to Old Barnacle", () => {
    const grotto = mapNamed("Echo Grotto"), tide = switchId("Tide wheel turned"), gate = switchId("Grotto gate is open");
    const east = missed(grotto, walk(grotto, 17, 27)), west = missed(grotto, walk(grotto, 17, 27, [tide]));
    expect(east).toContain("Moon Clam"); expect(east).not.toContain("Lever"); expect(east).toContain("Old Barnacle");
    expect(west).toContain("Lever"); expect(west).not.toContain("Moon Clam");
    const open = [walk(grotto, 17, 27, [gate]), walk(grotto, 17, 27, [gate, tide])];
    expect(grotto.events.filter((e: any) => !open.some((seen) => reached(seen, e))).map((e: any) => e.name)).toEqual([]);
  });

  it("is laid out for a large widescreen window, with flat pictures that face it", () => {
    expect([project.system.screenWidth, project.system.screenHeight]).toEqual([1280, 720]);
    expect(project.system.billboard).toEqual({ characters: "screen", props: "screen" });
  });

  it("keeps every promise its quests make", () => {
    const all = JSON.stringify(project.maps);
    for (const q of project.quests) {
      expect(all, q.name).toContain(`"questStart","questId":${q.id}`);
      expect(all, q.name).toContain(`"questComplete","questId":${q.id}`);
    }
    expect(all.match(new RegExp(`"questAdvanceObj","questId":1,"objIndex":0`, "g"))).toHaveLength(3);
    // Three bundles of sea silk, each counted once.
    expect(all.match(new RegExp(`"questAdvanceObj","questId":5,"objIndex":1`, "g"))).toHaveLength(3);
  });
});
