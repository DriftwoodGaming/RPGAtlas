/* RPGAtlas — tests-unit/equip-slots.test.ts
   Equipment slots from Database ▸ Types: which slots there are, where a piece
   goes, who may wear it, two-handed weapons, and heroes with traits of their
   own that stay when they change class. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { beforeEach, describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env.js";
import { ctx } from "../src/engine/state/engine-context.js";
import {
  G, actorEffCarrier, canActorEquip, gainExp, learnedSkills, makeActor, param, sanitizeEquipment,
} from "../src/engine/state/game-state.js";
import { bestGear, changeFor, gearChoices, gearSlots, noGear, statsOf, statsWith, wear } from "../src/engine/scenes/party-info.js";
import { forceGear, slotDefs, typeOfPiece, wornIds } from "../src/shared/equip-slots.js";
import { collectRefs } from "../src/shared/project-refs";

const zero = { mhp: 0, mmp: 0, atk: 0, def: 0, mat: 0, mdf: 0, agi: 0 };
const TYPES = [
  { id: 1, name: "Weapon" }, { id: 2, name: "Shield" }, { id: 3, name: "Head" }, { id: 4, name: "Body" },
  { id: 5, name: "Ring", count: 2 },
];
function project(): any {
  return {
    system: { types: { equipTypes: TYPES.map((t) => ({ ...t })) } },
    actors: [{ id: 1, name: "Ann", classId: 1, level: 1, weaponId: 1, armorId: 1, equips: { "slot:2": 2 }, traits: [{ type: "param", key: "atk", value: 200 }] }],
    classes: [
      { id: 1, name: "Fighter", base: { mhp: 100, mmp: 10, atk: 20, def: 10, mat: 5, mdf: 5, agi: 8 }, growth: zero, traits: [] },
      { id: 2, name: "Healer", base: { mhp: 60, mmp: 40, atk: 4, def: 6, mat: 20, mdf: 15, agi: 8 }, growth: zero, traits: [], cannotWear: { slots: [2], armorTypes: [4] } },
    ],
    weapons: [
      { id: 1, name: "Sword", wtypeId: 2, params: { atk: 5 } },
      { id: 2, name: "Greatsword", wtypeId: 2, params: { atk: 9 }, traits: [{ type: "equip", key: "seal:slot:2", value: 100 }] },
    ],
    armors: [
      { id: 1, name: "Coat", etypeId: 4, atypeId: 1, params: { def: 4 } },
      { id: 2, name: "Shield", etypeId: 2, atypeId: 5, params: { def: 5 } },
      { id: 3, name: "Power Ring", etypeId: 5, atypeId: 1, params: { atk: 1 }, traits: [{ type: "skill", key: "add:7", value: 100 }] },
      { id: 4, name: "Plate", etypeId: 4, atypeId: 4, params: { def: 12 } },
      { id: 5, name: "Lost", etypeId: 99, params: { def: 1 } },
    ],
    skills: [{ id: 7, name: "Roar", type: "phys" }], items: [], states: [], enemies: [], troops: [], maps: [],
  };
}
let ann: any;
beforeEach(() => {
  ctx.proj = project();
  Object.assign(G, { vars: {}, inv: { item: {}, weapon: {}, armor: {} } });
  ann = makeActor(1);
  G.party = [ann];
});
const keys = () => gearSlots(ann).map((s) => s.key);

describe("the slots a project has", () => {
  it("one for each equipment type, and two for a type worn twice", () => {
    expect(slotDefs(ctx.proj).map((s) => [s.key, s.label])).toEqual([
      ["weaponId", "Weapon"], ["slot:2", "Shield"], ["slot:3", "Head"], ["armorId", "Body"], ["slot:5", "Ring 1"], ["slot:5:2", "Ring 2"],
    ]);
  });
  it("a new type is a slot at once, and can hold weapons", () => {
    ctx.proj.system.types.equipTypes.push({ id: 6, name: "Belt" }, { id: 7, name: "Throwing", holds: "weapon" });
    expect(slotDefs(ctx.proj).slice(-2)).toMatchObject([{ key: "slot:6", kind: "armor" }, { key: "slot:7", kind: "weapon" }]);
  });
  it("a project without the list keeps the classic weapon and armor", () => {
    expect(slotDefs({}).map((s) => s.key)).toEqual(["weaponId", "armorId"]);
    expect(slotDefs({}, true).map((s) => s.key)).toEqual(["weaponId", "weapon2Id", "armorId"]);
  });
  it("without a Body type the first armor type is the main one", () => {
    ctx.proj.system.types.equipTypes = [{ id: 1, name: "Weapon" }, { id: 8, name: "Suit" }];
    expect(slotDefs(ctx.proj).map((s) => s.key)).toEqual(["weaponId", "armorId"]);
  });
  it("a piece whose type is gone is worn on the body", () => {
    expect(typeOfPiece(ctx.proj, "armor", ctx.proj.armors[4])).toBe(4);
    expect(typeOfPiece(ctx.proj, "armor", ctx.proj.armors[1])).toBe(2);
  });
});

describe("wearing it", () => {
  it("every slot adds its stats", () => {
    expect(param(ann, "def")).toBe(10 + 4 + 5);
    expect(wornIds(ctx.proj, ann, "armor").sort()).toEqual([1, 2]);
  });
  it("offers a slot only what is made for it", () => {
    G.inv.armor = { 1: 1, 3: 1, 4: 1 };
    const of = (key: string) => gearChoices(ann, gearSlots(ann).find((s) => s.key === key)!).fits.map((p) => p.name);
    expect(of("armorId")).toEqual(["Plate", "Coat"]);
    expect(of("slot:5")).toEqual(["Power Ring"]);
    expect(of("slot:3")).toEqual([]);
  });
  it("two rings go on two fingers, and their skill is known while worn", () => {
    G.inv.armor = { 3: 2 };
    wear(ann, bestGear(ann));
    expect(ann.equips).toEqual({ "slot:2": 2, "slot:5": 3, "slot:5:2": 3 });
    expect(G.inv.armor).toEqual({});
    expect(learnedSkills(ann).map((s) => s.name)).toEqual(["Roar"]);
    wear(ann, noGear(ann));
    expect(G.inv).toMatchObject({ weapon: { 1: 1 }, armor: { 1: 1, 2: 1, 3: 2 } });
    expect(learnedSkills(ann)).toEqual([]);
  });
  it("a preview leaves the hero alone", () => {
    const before = JSON.stringify(ann), change = { "slot:2": 0, weaponId: 2 };
    expect(statsWith(ann, change).def).toBe(14);
    expect(JSON.stringify(ann)).toBe(before);
  });
  it("a two-handed weapon sends the shield back to the bag, and the other way round", () => {
    G.inv.weapon = { 2: 1 };
    const promised = statsWith(ann, { weaponId: 2 });
    wear(ann, { weaponId: 2 });
    expect(statsOf(ann)).toEqual(promised);
    expect(G.inv.armor).toEqual({ 2: 1 });
    const shield = gearSlots(ann).find((s) => s.key === "slot:2")!;
    expect(shield.neededBy!.piece.name).toBe("Greatsword");
    expect(shield.locked).toBe(false);
    wear(ann, changeFor(shield, 2));
    expect([ann.weaponId, ann.equips["slot:2"]]).toEqual([0, 2]);
    expect(G.inv).toMatchObject({ weapon: { 2: 1 }, armor: {} });
  });
  it("best gear weighs the greatsword against sword and shield together", () => {
    G.inv.weapon = { 2: 1 };
    ctx.proj.armors[1].params.def = 1;
    expect(bestGear(ann)).toMatchObject({ weaponId: 2, "slot:2": 0 });
    ctx.proj.armors[1].params.def = 30;
    expect(bestGear(ann)).toMatchObject({ weaponId: 1, "slot:2": 2 });
  });
});

describe("who can wear what", () => {
  it("a class can lack a slot or a kind of armor", () => {
    ann.classId = 2;
    expect(keys()).not.toContain("slot:2");
    expect(canActorEquip(ann, "armor", 2)).toBe(false);
    expect(canActorEquip(ann, "armor", 4)).toBe(false);
    expect(canActorEquip(ann, "armor", 1)).toBe(true);
  });
  it("the hero's own limits count as well", () => {
    ctx.proj.actors[0].cannotWear = { weaponTypes: [2] };
    expect(canActorEquip(ann, "weapon", 1)).toBe(false);
  });
  it("a new class hands back what it can't use", () => {
    ann.classId = 2;
    expect(sanitizeEquipment(ann)).toEqual([{ kind: "armor", id: 2 }]);
    expect(ann.equips["slot:2"]).toBeUndefined();
    expect(ann.armorId).toBe(1);
  });
  it("a shield kept in the old single armor slot moves to its own", () => {
    const old = { ...makeActor(1), armorId: 2, equips: undefined };
    expect(sanitizeEquipment(old)).toEqual([]);
    expect([old.armorId, (old as any).equips]).toEqual([0, { "slot:2": 2 }]);
  });
});

describe("Change Equipment", () => {
  it("puts a piece where it belongs, and takes off one slot or all armor", () => {
    forceGear(ctx.proj, ann, "armor", 3);
    forceGear(ctx.proj, ann, 5, 3);
    expect(ann.equips).toEqual({ "slot:2": 2, "slot:5": 3, "slot:5:2": 3 });
    forceGear(ctx.proj, ann, 2, 0);
    expect(ann.equips["slot:2"]).toBeUndefined();
    forceGear(ctx.proj, ann, "armor", 0);
    expect(wornIds(ctx.proj, ann, "armor")).toEqual([]);
    expect(ann.weaponId).toBe(1);
  });
});

describe("the hero's own traits", () => {
  it("count beside the class's, and stay in another class", () => {
    expect(param(ann, "atk")).toBe((20 + 5) * 2);
    ann.classId = 2;
    expect(param(ann, "atk")).toBe((4 + 5) * 2);
    expect(actorEffCarrier(ann).traits).toContainEqual({ type: "param", key: "atk", value: 200 });
  });
  it("a level cap stops the hero there", () => {
    ctx.proj.actors[0].maxLevel = 3;
    gainExp(ann, 1e6, null, true);
    expect(ann.level).toBe(3);
  });
});

it("Find Uses sees starting gear in every slot", () => {
  expect(collectRefs(ctx.proj).filter((r) => r.kind === "armor").map((r) => r.id).sort()).toEqual([1, 2]);
});
