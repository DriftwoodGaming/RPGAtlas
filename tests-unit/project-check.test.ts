import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkProject } from "../src/shared/project-check";
import { collectRefs, findUses } from "../src/shared/project-refs";

/* eslint-disable @typescript-eslint/no-explicit-any */

const page = (over: any = {}) => ({ cond: {}, trigger: "action", commands: [], ...over });
function project(over: any = {}): any {
  return {
    system: { startMapId: 1, startX: 1, startY: 1, party: [1], switches: ["Door"], variables: ["Coins"] },
    maps: [{ id: 1, name: "Town", width: 10, height: 8, events: [] }],
    commonEvents: [], dialogues: [], plugins: [], quests: [],
    items: [{ id: 1, name: "Potion" }], weapons: [], armors: [], enemies: [{ id: 1, name: "Slime" }],
    troops: [{ id: 1, name: "Slimes", enemies: [1] }], actors: [{ id: 1, name: "Hero", classId: 1 }],
    classes: [{ id: 1, name: "Knight" }], skills: [], states: [], animations: [],
    ...over,
  };
}
const withPages = (...pages: any[]) => {
  const p = project();
  p.maps[0].events.push({ id: 7, name: "Guard", x: 2, y: 2, pages });
  return p;
};
const texts = (p: any) => checkProject(p).map((f) => f.level + ": " + f.text);

describe("findUses", () => {
  it("finds a switch in nested branches, grouped conditions, routes, scripts and the database", () => {
    const p = withPages(page({
      cond: { switchId: 1 },
      commands: [
        { t: "if", cond: { kind: "all", conds: [{ kind: "any", conds: [{ kind: "switch", id: 1 }] }] }, then: [], else: [
          { t: "loop", body: [{ t: "switch", id: 1, val: true }] },
        ] },
        { t: "move", route: ["up", { k: "switch", id: 1, on: true }] },
        { t: "script", code: "game.setSwitch(1, true); game.setSwitch(12, true)" },
      ],
    }));
    p.commonEvents.push({ id: 3, name: "Clock", trigger: "parallel", switchId: 1, commands: [] });
    p.enemies[0].actions = [{ skillId: 0, cond: { kind: "switch", switchId: 1 } }];
    p.quests.push({ id: 1, name: "Lost Cat", failEffects: [{ kind: "switch", id: 1 }] });
    const uses = findUses(p, "switch", 1);
    expect(uses.map((u) => u.what).sort()).toEqual([
      "Common event condition", "Conditional Branch", "Control Switch", "Enemy action condition",
      "Fail effect", "Page condition", "Script", "Set Move Route",
    ]);
    expect(uses.find((u) => u.what === "Control Switch")!.place).toMatchObject({ label: "Town → Guard", mapId: 1, eventId: 7 });
    expect(findUses(p, "switch", 12)).toHaveLength(1);
    expect(findUses(p, "switch", 2)).toEqual([]);
  });

  it("tells items, weapons and armors apart", () => {
    const p = withPages(page({ commands: [{ t: "item", kind: "weapon", id: 1, op: "add", val: 1 }, { t: "shop", goods: [{ kind: "item", id: 1 }] }] }));
    expect(findUses(p, "weapon", 1).map((u) => u.what)).toEqual(["Change Items"]);
    expect(findUses(p, "item", 1).map((u) => u.what)).toEqual(["Open Shop"]);
  });

  it("treats 0 as none", () => {
    const p = withPages(page({ cond: { switchId: 0, varId: 0 }, commands: [{ t: "timer", op: "start", common: 0 }] }));
    expect(collectRefs(p).filter((r) => r.id < 1)).toEqual([]);
  });
});

describe("checkProject", () => {
  it("is happy with a healthy project and the shipped games", () => {
    expect(checkProject(project())).toEqual([]);
    for (const file of ["Atlas_Quest.json", "Atlas_Quest_Coop.json"])
      expect(checkProject(JSON.parse(readFileSync(file, "utf8"))), file).toEqual([]);
  });

  it("reports things that point at nothing, once per place, problems first", () => {
    const p = withPages(page({ trigger: "auto", commands: [{ t: "text", text: "hi" }] }), page({
      commands: [{ t: "transfer", mapId: 9, x: 0, y: 0 }, { t: "transfer", mapId: 9, x: 1, y: 1 }, { t: "battle", troopId: 4 }],
    }));
    const found = checkProject(p);
    expect(found.map((f) => f.level)).toEqual(["problem", "problem", "tip"]);
    expect(found[0].text).toBe("Transfer Player: Map 9 doesn't exist. It may have been deleted.");
    expect(found[0].place.label).toBe("Town → Guard (page 2)");
  });

  it("reports destinations and start positions outside the map", () => {
    const p = withPages(page({ commands: [{ t: "transfer", mapId: 1, x: 10, y: 0 }] }));
    p.system.startY = 8;
    p.maps[0].events[0].x = 30;
    expect(texts(p).filter((s) => s.startsWith("problem"))).toHaveLength(3);
  });

  it("warns about an Autorun that never ends, but not one that finishes itself", () => {
    const forever = [{ t: "text", text: "hi" }, { t: "if", cond: { kind: "gold" }, then: [{ t: "wait", frames: 5 }], else: [] }];
    expect(texts(withPages(page({ trigger: "auto", commands: forever })))[0]).toMatch(/never ends/);
    for (const end of [{ t: "selfsw", key: "A", val: true }, { t: "erase" }, { t: "myPluginCommand" }])
      expect(texts(withPages(page({ trigger: "auto", commands: [...forever, end] })))).toEqual([]);
    expect(texts(withPages(page({ trigger: "action", commands: forever })))).toEqual([]);
  });

  it("warns about waiting for a switch nothing turns on", () => {
    const waiting = page({ cond: { switchId: 1 } });
    expect(texts(withPages(waiting))).toEqual([
      "tip: Page condition: waits for Switch 1 (Door), but nothing in the game ever turns it on.",
    ]);
    expect(texts(withPages(waiting, page({ commands: [{ t: "switch", id: 1, val: true }] })))).toEqual([]);
    // "is OFF" is already true, and a script or plugin may well set it.
    expect(texts(withPages(page({ commands: [{ t: "if", cond: { kind: "switch", id: 1, val: false }, then: [], else: [] }] })))).toEqual([]);
    expect(texts(withPages(waiting, page({ commands: [{ t: "script", code: "game.setSwitch(n, true)" }] })))).toEqual([]);
    expect(texts({ ...withPages(waiting), plugins: [{ on: true, name: "Mine" }] })).toEqual([]);
  });

  it("copes with a project that is missing whole sections", () => {
    expect(() => checkProject({ system: {}, maps: [{ id: 1, name: "M", width: 1, height: 1 }] })).not.toThrow();
  });
});
