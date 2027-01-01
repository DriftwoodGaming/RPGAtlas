/* RPGAtlas — tests-unit/game-text.test.ts
   Edit Game Text: what counts as text, and that changing it changes nothing
   else — not the code of a script, not the rest of the project.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";
import { ScriptDoc } from "../src/editor/tools/script-text";
import { collectText, fillIns, replaceIn, searchPattern, textStrings } from "../src/editor/tools/game-text";
import { cloneScoped, restoreScoped } from "../src/editor/scoped-restore";

const words = (code: string, unsure = false) => new ScriptDoc(code).texts.filter((t) => t.unsure === unsure).map((t) => t.original);
const change = (code: string, value: string) => {
  const doc = new ScriptDoc(code);
  doc.texts[0].value = value;
  return doc.code();
};

describe("words inside scripts", () => {
  it("finds what the player reads and skips names, keys and styles", () => {
    expect(words(`se("notify"); deal({ face: "trader", who: "The fish market", unit: "silver coins", lines: ["Fresh.", "Well. Make an offer."] });`))
      .toEqual(["The fish market", "silver coins", "Fresh.", "Well. Make an offer."]);
    expect(words(`el.className = "Big Box"; document.querySelector(".Shop Title"); a["Some Key"] = 1; x.style.cssText = "position:absolute; color:red";`)).toEqual([]);
    expect(words(`// "Not This One"\n/* 'Nor This' */ const r = /["']Quote Me/g, half = total / 2; say("Only this.");`)).toEqual(["Only this."]);
    expect(words(`if (e.key === "Enter") go("ArrowUp"); load("asset:pictures/Big-Window");`)).toEqual([]);
    expect(words(`say("Half price, 50% off today");`)).toEqual(["Half price, 50% off today"]);
  });
  it("marks words the code compares with as unsure", () => {
    const code = `const who = "Me"; if (who === "Me") say("It is me.");`;
    expect(words(code)).toEqual(["It is me."]);
    expect(words(code, true)).toEqual(["Me", "Me"]);
  });
  it("shows filled-in values by name, and texts inside them", () => {
    const code = "say(`Paid ${money(sum)} to ${who}${late ? \"Too late.\" : \"\"}`);";
    expect(words(code)).toEqual(["Paid {sum} to {who}{3}", "Too late."]);
    expect(change(code, "{who} got {sum}")).toBe("say(`${who} got ${money(sum)}`);");
  });
  it("offers the words between HTML tags, not the tags", () => {
    const code = "box.innerHTML = `<h2 class=\"${c}\">The bakery</h2><p>Salt &amp; bread</p>`;";
    expect(words(code)).toEqual(["The bakery", "Salt & bread"]);
    expect(change(code, "A <b> & c")).toContain("\">A &lt;b&gt; &amp; c</h2>");
  });
  it("keeps the spaces that join a sentence together", () => {
    expect(change(`n + " boats in the bay"`, "ships")).toBe(`n + " ships"`);
  });
  it("takes any words without breaking the script, and leaves the rest alone", () => {
    const nasty = "It's \"x\" `y` ${z} \\ {w}\nend\\";
    for (const q of ["\"", "'", "`"]) {
      const code = `const a = 1; out = ${q}Good morning.${q}; b = ${q}ok${q};`;
      const next = change(code, nasty);
      const box: Record<string, unknown> = {};
      new Script(next.replace("const a", "a")).runInNewContext(box);
      expect(box.out).toBe(nasty);
      expect(box.b).toBe("ok");
      expect(new ScriptDoc(next).texts[0].original).toBe(nasty);
    }
  });
  it("gives back an untouched or unreadable script letter for letter", () => {
    for (const file of ["js/plugins.js", "js/quests.js", "js/data.js"]) {
      const code = readFileSync(new URL("../" + file, import.meta.url), "utf8");
      expect(new ScriptDoc(code).code()).toBe(code);
    }
    const broken = `say("Never closed`;
    expect(new ScriptDoc(broken).code()).toBe(broken);
    expect(new ScriptDoc(broken).texts).toEqual([]);
  });
});

function project(): any {
  const talk = (name: string, text: string) => ({ t: "text", name, text, face: "ann" });
  return {
    system: { title: "Moon Tea", currency: "G", switches: ["Met Ann"] },
    maps: [
      { id: 1, name: "Village", events: [{ id: 1, name: "Ann", pages: [{ commands: [
        talk("Ann", "Good morning."),
        { t: "choices", options: ["Hello!", "Not yet"], branches: [[talk("Ann", "Oh, you can talk.")], []] },
        { t: "if", then: [talk("", "You have {sum}.")], else: [] },
        { t: "script", code: `deed("You met Ann.");` },
        { t: "se", name: "knock" },
      ] }] }] },
      { id: 2, name: "Village, winter", events: [{ id: 1, name: "Ann", pages: [{ commands: [talk("Ann", "Good morning.")] }] }] },
    ],
    items: [{ id: 1, name: "Tea", desc: "Warm." }, { id: 2, name: "Cup", desc: "" }],
    plugins: [{ id: 1, name: "Mine", on: true, code: `show("The End.");` }, { id: 2, name: "Off", on: false, code: `show("Unused words.");` }],
  };
}
const all = (p: any) => collectText(p).flatMap((s) => s.blocks.flatMap((b) => b.entries));
const entry = (p: any, value: string) => all(p).find((e) => e.value === value)!;

describe("the text of a project", () => {
  it("lists it in the order it is told, without names only the author sees", () => {
    const village = collectText(project())[0];
    expect(village.title).toBe("Village");
    expect(village.blocks[0].entries.map((e) => [e.value, e.depth]))
      .toEqual([["Good morning.", 0], ["Hello!", 0], ["Oh, you can talk.", 1], ["Not yet", 0], ["You have {sum}.", 1], ["You met Ann.", 0]]);
    const values = all(project()).map((e) => e.value);
    for (const v of ["Moon Tea", "Tea", "Warm.", "The End.", "Village, winter"]) expect(values).toContain(v);
    for (const v of ["knock", "Met Ann", "ann", "", "Unused words."]) expect(values).not.toContain(v);
  });
  it("writes changes where they came from", () => {
    const p = project();
    entry(p, "Not yet").set("Later");
    entry(p, "You met Ann.").set("You \"met\" Ann.");
    entry(p, "Ann").set("Anna");
    const c = p.maps[0].events[0].pages[0].commands;
    expect(c[1].options).toEqual(["Hello!", "Later"]);
    expect(c[3].code).toBe(`deed("You \\"met\\" Ann.");`);
    expect([c[0].name, c[1].branches[0][0].name, p.maps[1].events[0].pages[0].commands[0].name]).toEqual(["Anna", "Anna", "Anna"]);
    expect(c[2].then[0].name).toBe("");
  });
  it("knows which lines are said twice", () => {
    expect(entry(project(), "Good morning.").same).toHaveLength(2);
    expect(entry(project(), "Hello!").same).toHaveLength(1);
  });
  it("can be undone as one small step", () => {
    const p = project(), before = structuredClone(p);
    const scope = { label: "Text edit", get: () => textStrings(p) };
    const was = cloneScoped(scope);
    for (const e of all(p)) e.set(e.value + "!");
    expect(p).not.toEqual(before);
    restoreScoped(scope, was);
    expect(p).toEqual(before);
  });
});

describe("finding and replacing", () => {
  it("can mind capitals and whole words", () => {
    const count = (text: string, o = {}) => ("Al also met al. Álvaro".match(searchPattern({ text, ...o })!) || []).length;
    expect(count("al")).toBe(3);
    expect(count("Al", { capitals: true })).toBe(1);
    expect(count("al", { words: true })).toBe(2);
    expect(searchPattern({ text: "" })).toBeNull();
    expect("Why? (Yes)".replace(searchPattern({ text: "? (" })!, "!")).toBe("Why!Yes)");
  });
  it("leaves the parts the game fills in alone", () => {
    expect(fillIns("\\c[2]{name}\\c[0] is here")).toEqual(["\\c[2]", "{name}", "\\c[0]"]);
    expect(replaceIn("{name}, your name is $&", /name/gu, "$1")).toBe("{name}, your $1 is $&");
  });
});
