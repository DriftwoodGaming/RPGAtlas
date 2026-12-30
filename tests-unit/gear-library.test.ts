/* RPGAtlas — tests-unit/gear-library.test.ts
   The ready-made weapons and armor: that every piece is whole, that a better one is
   better, who can use what, and bringing them into an older game.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { beforeAll, describe, expect, it, vi } from "vitest";
import { dataScript, stockProject } from "./stock-project";

const { RA, DataDefaults } = dataScript();
vi.stubGlobal("window", { RPGAtlasDeps: { RA, DataDefaults, Assets: {} } });

const p = stockProject(), pieces = [...p.weapons.map((x: any) => ["weapon", x]), ...p.armors.map((x: any) => ["armor", x])] as ["weapon" | "armor", any][];
let lib: typeof import("../src/editor/gear-library"), rules: typeof import("../src/shared/unleash"), slots: typeof import("../src/shared/equip-slots"), refs: typeof import("../src/shared/project-refs"), sounds: typeof import("../src/shared/sound-picks");
let heroes: typeof import("../src/editor/hero-library");
beforeAll(async () => {
  lib = await import("../src/editor/gear-library");
  heroes = await import("../src/editor/hero-library");
  rules = await import("../src/shared/unleash");
  slots = await import("../src/shared/equip-slots");
  refs = await import("../src/shared/project-refs");
  sounds = await import("../src/shared/sound-picks");
});
const cls = (name: string) => p.classes.find((c: any) => c.name === name);
const typeId = (list: string, name: string) => p.system.types[list].find((t: any) => t.name === name).id;

describe("the ready-made gear", () => {
  it("is a lot, with a name, an icon and a price each", () => {
    expect(p.weapons.length).toBeGreaterThan(130);
    expect(p.armors.length).toBeGreaterThan(130);
    expect(new Set(pieces.map(([, x]) => x.name)).size).toBe(pieces.length);
    for (const [kind, x] of pieces) {
      expect(x.icon, x.name).toBeGreaterThan(0);
      expect(x.price, x.name).toBeGreaterThan(0);
      for (const v of Object.values(x.params)) expect(Number.isInteger(v), x.name).toBe(true);
      expect(lib.gearFacts(p, kind, x).join(), x.name).not.toMatch(/undefined|NaN|\?/);
      expect(rules.unleashesOf(x).length, x.name).toBe(rules.pieceUnleashes(p, kind, x).length);
    }
  });
  it("points at nothing that is missing", () => {
    const lost = refs.collectRefs(p).filter((r: any) => ["skill", "state", "weapon", "armor"].includes(r.kind) && r.id && !p[r.kind + "s"].some((x: any) => x.id === r.id));
    expect(lost).toEqual([]);
  });
  it("gives every weapon type six metals, each stronger and dearer than the last", () => {
    for (const t of p.system.types.weaponTypes) {
      const line = p.weapons.filter((w: any) => w.id > 100 && w.wtypeId === t.id && /^(Bronze|Steel|Ember|Crystal|Golden|Shadow) (?!Pistol|Crossbow)/.test(w.name)).slice(0, 6);
      expect(line.length, t.name).toBe(6);
      for (let i = 1; i < 6; i++) {
        expect(rules.gearStrength(line[i]), line[i].name).toBeGreaterThan(rules.gearStrength(line[i - 1]));
        expect(line[i].price).toBeGreaterThan(line[i - 1].price);
      }
      expect(p.weapons.filter((w: any) => w.wtypeId === t.id && w.unleash).length, t.name).toBeGreaterThan(3);
    }
  });
  it("sounds like what it is, whatever its name", () => {
    for (const w of p.weapons) expect(sounds.weaponSound(w, false, p), w.name).not.toBe("hit");
    expect(sounds.weaponSound(p.weapons.find((w: any) => w.name === "Harvest Moon"), false, p)).toBe("stab");
  });
  it("has the robe that turns fire into healing for everybody", () => {
    const robe = p.armors.find((a: any) => a.name === "Flamebath Robe");
    expect(rules.pieceUnleashes(p, "armor", robe)).toEqual(["Unleashes Group Heal when hit by Fire (50%)"]);
  });
});

describe("what the classes can use", () => {
  const weapons = (name: string) => p.system.types.weaponTypes.filter((t: any) => !cls(name).cannotWear.weaponTypes.includes(t.id)).map((t: any) => t.name);
  const armors = (name: string) => p.system.types.armorTypes.filter((t: any) => !cls(name).cannotWear.armorTypes.includes(t.id)).map((t: any) => t.name);
  it("is what a player would expect", () => {
    expect(weapons("Mage")).toEqual(["Dagger", "Staff", "Wand"]);
    expect(armors("Mage")).not.toContain("Heavy Armor");
    expect(weapons("Cleric")).toEqual(["Staff", "Wand", "Claw", "Club"]);
    expect(weapons("Warrior")).toEqual(["Dagger", "Sword", "Axe", "Spear", "Club"]);
    expect(weapons("Ranger")).toContain("Bow");
    expect(armors("Paladin")).toContain("Shield");
  });
  it("lets every hero wear what they start with, and leaves each class a choice everywhere", () => {
    for (const a of p.actors) {
      const c = p.classes.find((x: any) => x.id === a.classId), limits = [a.cannotWear, c.cannotWear];
      expect(slots.pieceAllowed(p, limits, "weapon", p.weapons.find((w: any) => w.id === a.weaponId)), a.name).toBe(true);
      expect(slots.pieceAllowed(p, limits, "armor", p.armors.find((w: any) => w.id === a.armorId)), a.name).toBe(true);
    }
    for (const c of p.classes) for (const t of p.system.types.equipTypes) {
      const kind = slots.kindOfType(t), list = kind === "weapon" ? p.weapons : p.armors;
      expect(list.filter((x: any) => slots.typeOfPiece(p, kind, x) === t.id && slots.pieceAllowed(p, [c.cannotWear], kind, x)).length, c.name + " " + t.name).toBeGreaterThan(3);
    }
  });
});

describe("bringing gear into an older game", () => {
  const older = () => {
    const q = stockProject();
    Object.assign(q, { skills: [{ id: 7, name: "Heal", type: "heal", power: 1, scope: "ally" }], states: [], animations: [], weapons: [{ id: 3, name: "Bronze Dagger" }], armors: [], classes: [], enemies: [], troops: [], maps: [], actors: [] });
    q.system.types.weaponTypes = [{ id: 1, name: "Sword" }, { id: 2, name: "Dagger" }];
    return q;
  };
  it("comes with its type, its skills and its states", () => {
    const q = older(), find = (n: string) => p.weapons.find((w: any) => w.name === n);
    const [pan, staff, own] = lib.addBuiltInGear(q, "weapon", [find("Frying Pan"), find("Healer's Staff"), find("Bronze Dagger")], p).map((id) => q.weapons.find((w: any) => w.id === id));
    expect(own).toEqual({ id: 3, name: "Bronze Dagger" });
    expect(q.system.types.weaponTypes.map((t: any) => t.name)).toEqual(["Sword", "Dagger", "Club", "Staff"]);
    expect(rules.pieceUnleashes(q, "weapon", pan)).toEqual(rules.pieceUnleashes(p, "weapon", find("Frying Pan")));
    expect(staff.unleash[0].skillId).toBe(7); // the game's own Heal
    expect(lib.gearFacts(q, "weapon", pan)).toEqual(lib.gearFacts(p, "weapon", find("Frying Pan")));
    expect(lib.missingGear(q, p, "weapon").length).toBe(p.weapons.length - 3);
  });
  it("can bring all of it", () => {
    const q = older();
    lib.addBuiltInGear(q, "weapon", p.weapons, p);
    lib.addBuiltInGear(q, "armor", p.armors, p);
    for (const a of q.armors) expect(lib.gearFacts(q, "armor", a), a.name).toEqual(lib.gearFacts(p, "armor", p.armors.find((x: any) => x.name === a.name)));
  });
  it("knows what a ready-made class can use by the names of the types", () => {
    const q = older(), c = heroes.addBuiltInClass(q, cls("Cleric"), p);
    expect(c.cannotWear.weaponTypes.sort()).toEqual([1, 2]);
    expect(c.cannotWear.armorTypes).toEqual([typeId("armorTypes", "Heavy Armor")]);
  });
});
