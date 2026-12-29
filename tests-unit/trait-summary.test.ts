/* RPGAtlas — tests-unit/trait-summary.test.ts
   What the Status menu says a hero's traits add up to. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
// Must come first: it stands in for the page the engine modules expect.
import "../src/engine/net/headless-env";
import { RA as headless } from "../src/shared/deps";
import { mixTraits, traitSummary } from "../src/shared/trait-summary";

// The project helpers as the game has them.
const page: any = vm.createContext({ console, Assets: { T: {} } });
for (const file of ["js/plugins.js", "js/data.js"]) vm.runInContext(readFileSync(file, "utf8"), page);
const { RA, DataDefaults } = vm.runInContext("({ RA, DataDefaults })", page);
Object.assign(headless as any, RA);

const proj: any = {
  system: { types: DataDefaults.newProject().system.types }, skills: [{ id: 4, name: "Cure" }],
  states: [{ id: 1, name: "Poison" }, { id: 2, name: "Regen", good: true }],
};
const one = (type: string, key: string, value: number) => [{ type, key, value }];
const rows = (traits: any[], title: string) => traitSummary(proj, [{ from: "Ardan", traits }]).groups.find((g) => g.title === title)?.rows || [];

describe("traits from several places", () => {
  it("multiplies rates and adds up chances, and says where they come from", () => {
    const out = mixTraits([
      { from: "Ardan", traits: [...one("param", "atk", 120), ...one("special", "critChance", 5)] },
      { from: "Warrior", traits: [...one("param", "atk", 110), ...one("special", "critChance", 8)] },
      { from: "Warrior", traits: undefined as any },
    ]);
    expect(out.map((o) => [o.t.key, o.t.value, o.from])).toEqual([["atk", 132, ["Ardan", "Warrior"]], ["critChance", 13, ["Ardan", "Warrior"]]]);
  });
  it("leaves the project's own traits as they are", () => {
    const traits = one("param", "atk", 120);
    mixTraits([{ from: "a", traits }, { from: "b", traits }]);
    expect(traits[0].value).toBe(120);
  });
});

describe("the elements", () => {
  it("lists every element, with what is special about it", () => {
    const { elements } = traitSummary(proj, [
      { from: "Ardan", traits: [...one("element", "fire", 50), ...one("element", "ice", 150), ...one("element", "thunder", 0)] },
      { from: "Ring", traits: [...one("element", "fire", 50), ...one("element", "absorb:poison", 100)] },
    ]);
    const by = Object.fromEntries(elements.map((e) => [e.name, [e.value, e.mood]]));
    expect(by).toMatchObject({ Physical: ["Normal", 0], Fire: ["−75%", 1], Ice: ["+50%", -1], Thunder: ["Immune", 1], Poison: ["Heals", 1] });
    expect(elements.find((e) => e.name === "Fire")!.from).toEqual(["Ardan", "Ring"]);
  });
});

describe("the other groups", () => {
  it("knows good from bad", () => {
    expect(rows(one("state", "1", 50), "States")).toMatchObject([{ words: "Poison is 50% less likely", mood: 1 }]);
    expect(rows(one("state", "2", 50), "States")[0].mood, "less of a good thing").toBe(-1);
    expect(rows(one("special", "mpCost", 50), "Special")[0].mood).toBe(1);
    expect(rows(one("special", "hpRegen", -5), "Special")[0].mood).toBe(-1);
    expect(rows(one("skill", "magic", 130), "Skills")[0].mood).toBe(1);
    expect(rows(one("skill", "seal:4", 1), "Skills")).toMatchObject([{ words: "Can't use Cure", mood: -1 }]);
  });
  it("leaves out what changes nothing", () => {
    expect(traitSummary(proj, [{ from: "x", traits: [...one("param", "atk", 100), ...one("equip", "weapon", 3)] }]).groups).toEqual([]);
  });
});
