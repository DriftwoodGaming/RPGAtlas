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
import { bakeMapCollision, canStep, isPassable } from "../src/shared/sim/collision";

const text = readFileSync(join(__dirname, "..", "Atlas_Quest.json"), "utf8");
const project: any = JSON.parse(text);
const mapNamed = (name: string) => project.maps.find((m: any) => m.name === name);
const switchId = (name: string) => project.system.switches.indexOf(name) + 1;

/** Which page shows, given the switches that are on (nothing else has happened). */
function pageOf(event: any, on: number[]): any {
  return event.pages.filter((p: any) => {
    const c = p.cond || {};
    return (!c.switchId || on.includes(c.switchId)) && !c.selfSw && !c.questId && !c.objectiveQuestId;
  }).at(-1);
}
/** Scenes that play by themselves: nobody has to walk to them. */
const SCENE = /^(Opening|Arrival|Ending)$/;

/** Every square the player can walk to. People stand still; creatures move. */
function walk(map: any, x: number, y: number, on: number[] = []): Set<string> {
  const open = bakeMapCollision(project, map);
  const solid = new Set<string>();
  for (const e of map.events) {
    const p = pageOf(e, on);
    const fights = JSON.stringify(p || {}).includes('"battle"') && p.moveType === "random";
    if (p && p.priority === "same" && !p.through && !fights) solid.add(e.x + "," + e.y);
  }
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
/** Stand on it or right next to it. */
const reached = (seen: Set<string>, e: any) =>
  [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx, dy]) => seen.has(e.x + dx + "," + (e.y + dy)));
const missed = (map: any, seen: Set<string>) =>
  map.events.filter((e: any) => !SCENE.test(e.name) && !reached(seen, e)).map((e: any) => e.name);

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
    expect(missed(mapNamed("The Sleepy Lantern"), walk(mapNamed("The Sleepy Lantern"), 6, 7))).toEqual([]);
    expect(missed(mapNamed("Tilda's Cottage"), walk(mapNamed("Tilda's Cottage"), 5, 6))).toEqual([]);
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

  it("Driftwood Shore: the Gloom blocks the lighthouse until it is beaten", () => {
    expect(missed(shore, walk(shore, 4, 8))).toEqual(["Lighthouse door"]);
    expect(missed(shore, walk(shore, 4, 8, [switchId("Gloom defeated")]))).toEqual([]);
    expect(missed(dawn, walk(dawn, 27, 17, [switchId("Ending seen")]))).toEqual([]);
  });

  it("keeps every promise its quests make", () => {
    const all = JSON.stringify(project.maps);
    for (const q of project.quests) {
      expect(all, q.name).toContain(`"questStart","questId":${q.id}`);
      expect(all, q.name).toContain(`"questComplete","questId":${q.id}`);
    }
    expect(all.match(new RegExp(`"questAdvanceObj","questId":1,"objIndex":0`, "g"))).toHaveLength(3);
  });
});
