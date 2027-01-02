/* RPGAtlas — tests-unit/command-catalog.test.ts
   The Add Command window knows every command, and its search finds them by the words
   people use. GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMANDS, COMMAND_GROUPS, commandSearch, nearly, plainWords } from "../src/editor/event-editor/command-catalog";
import { hasIcon } from "../src/editor/event-editor/command-icons";

const read = (f: string) => readFileSync(new URL("../src/editor/event-editor/" + f, import.meta.url), "utf8");
const defs = [...(read("command-defs.ts") + read("scene-commands.ts")).matchAll(/(?:\{ t: "(\w+)", label: tr\("([^"]*)"\)(, hidden: true)?|plain\("(\w+)", tr\("([^"]*)")/g)]
  .filter((m) => !m[3]).map((m) => ({ id: m[1] || m[4], label: m[2] || m[5] }));
const search = commandSearch(defs.map((d) => ({ ...d, about: COMMANDS[d.id]?.about || "", find: COMMANDS[d.id]?.find || "" })));
const name = (id: string) => defs.find((d) => d.id === id)!.label;

describe("the list of commands", () => {
  it("has every command that can be added, each once, and no other", () => {
    expect(defs.length).toBeGreaterThan(110);
    expect(defs.map((d) => d.id).sort()).toEqual(Object.keys(COMMANDS).sort());
  });
  it("gives each a group, an icon and a short line", () => {
    const groups = COMMAND_GROUPS.map((g) => g.id);
    for (const [id, c] of Object.entries(COMMANDS)) {
      expect(groups, id).toContain(c.group);
      expect(hasIcon(c.icon), id + " " + c.icon).toBe(true);
      expect(c.about.length, id).toBeGreaterThan(8);
      expect(c.about.length, id).toBeLessThan(62);
    }
    for (const g of COMMAND_GROUPS) expect(hasIcon(g.icon), g.icon).toBe(true);
  });
});

describe("the search", () => {
  it("finds a command by its name, however it is written", () => {
    for (const q of ["Fade-Out Screen", "fade out", "fadeout", "FADE-OUT", "fadeout screen"]) expect(search(q)[0], q).toBe("fadeOut");
    for (const d of defs) expect(search(d.label)[0], d.label).toBe(d.id);
  });
  it("finds it by everyday words", () => {
    const asked: Record<string, string> = {
      "npc says something": "text", question: "choices", teleport: "transfer", "give item": "item", "give money": "gold", earthquake: "shake",
      "black screen": "fadeOut", lightning: "flash", rain: "weather", letterbox: "bars", comment: "note", "go to map": "transfer", hide: "hud",
      damage: "changeHp", "join party": "party", "open door": "openEvent", "walk": "move", "save point": "save", sleep: "wait", "learn skill": "changeSkill",
    };
    for (const [q, id] of Object.entries(asked)) expect(search(q).slice(0, 6).map(name), q).toContain(name(id));
  });
  it("finds it by the name RPG Maker uses", () => {
    const rm: Record<string, string> = {
      "Exit Event Processing": "exitEvent", "Comment": "note", "Battle Processing": "battle", "Shop Processing": "shop", "Name Input Processing": "nameInput",
      "Set Event Location": "eventPlace", "Play BGM": "music", "Play SE": "se", "Play ME": "me", "Play BGS": "bgs", "Fadeout BGM": "fadeAudio",
      "Change Battle BGM": "battleMusic", "Show Animation": "playAnim", "Set Weather Effect": "weather", "Open Menu Screen": "openMenu", "Control Variables": "var", "Change Party Member": "party",
    };
    for (const [q, id] of Object.entries(rm)) expect(search(q)[0], q).toBe(id);
    expect(search("Recover All").slice(0, 2)).toContain("heal"); // beside Enemy Recover All
  });
  it("keeps the letters of other languages whole", () => {
    expect(plainWords("Écran: Fondu")).toBe("ecran fondu");
    expect(plainWords("フェード")).toBe("フェード");
    expect(plainWords("전투 중단")).toBe("전투 중단");
  });
  it("forgives one wrong letter, but only when nothing is spelled that way", () => {
    expect(search("wether")[0]).toBe("weather");
    expect(search("trasnfer")[0]).toBe("transfer");
    expect(search("varaible")[0]).toBe("var");
    expect(search("dark").map(name)).not.toContain("Label"); // "mark"
  });
  it("leaves out a word that means nothing here, and finds nothing for nonsense", () => {
    expect(search("xyzzy fade out").slice(0, 2)).toContain("fadeOut");
    expect(search("qqqqzz")).toEqual([]);
    expect(search("  ")).toHaveLength(defs.length);
  });
  it("is quick", () => {
    const from = performance.now();
    for (let i = 0; i < 20; i++) search("wethr varble skren");
    expect((performance.now() - from) / 20).toBeLessThan(15);
  });
});

it("compares words letter by letter", () => {
  expect([nearly("door", "door"), nearly("dor", "door"), nearly("doorr", "door"), nearly("doro", "door"), nearly("deer", "door"), nearly("d", "door")]).toEqual([true, true, true, true, false, false]);
  expect(plainWords("Écran: Fade-Out (1/2)…")).toBe("ecran fade out 1 2");
});
