/* RPGAtlas — tests-unit/game-text.test.ts
   Edit Game Text: what counts as text, and that changing it changes nothing
   else — not the code of a script, not the rest of the project.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";
import { ScriptDoc } from "../src/editor/tools/script-text";
import { collectText, fillIns, GameText, replaceIn, searchPattern, textStrings } from "../src/editor/tools/game-text";
import { changedPart, cloneCovered, cloneScoped, restoreScoped } from "../src/editor/scoped-restore";
import { addNode, compileGraph, connect, decompileCommands } from "../src/shared/event-graph";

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
  it("is quick with long words full of dashes", () => {
    const start = performance.now();
    expect(words(`load("a${"-b".repeat(400)}=");`)).toEqual([]);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(words(`load("big-red_door.v2"); say("Yo-yo");`)).toEqual(["Yo-yo"]);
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
  it("undoes only its own texts, also after a map was deleted", () => {
    const p = project(), scope = { label: "Text edit", partial: true, get: () => textStrings(p) };
    p.maps.push({ id: 3, name: "Harbor", events: [{ id: 1, name: "Bo", pages: [{ commands: [{ t: "text", name: "Bo", text: "Ahoy." }] }] }] });
    const was = cloneScoped(scope);
    entry(p, "Ahoy.").set("Hello, sailor.");
    const step = changedPart(scope, was, cloneScoped(scope));
    expect(Object.values(step)).toEqual(["Ahoy."]);
    p.maps = p.maps.filter((m: any) => m.id !== 1);
    p.plugins[0].code = `show("Written later.");`;
    const again = cloneCovered(scope, step);
    restoreScoped(scope, step);
    expect(p.maps.map((m: any) => [m.name, m.events[0].pages[0].commands[0].text])).toEqual([["Village, winter", "Good morning."], ["Harbor", "Ahoy."]]);
    expect(p.plugins[0].code).toBe(`show("Written later.");`);
    restoreScoped(scope, again);
    expect(p.maps[1].events[0].pages[0].commands[0].text).toBe("Hello, sailor.");
  });
});

describe("a list that goes through undo", () => {
  /** The window's own undo: a step is what takeChanges() says. */
  const desk = (p: any) => {
    const g = new GameText(() => p), steps: Record<string, string>[] = [];
    const scope = (data?: any) => ({ label: "x", partial: true, get: () => textStrings(p, data) });
    return {
      g, list: () => g.sections.flatMap((s) => s.blocks.flatMap((b) => b.entries)),
      step(act: () => void) { act(); steps.push(g.takeChanges()!); },
      undo() { restoreScoped(scope(), steps.pop()!); g.read(); },
    };
  };
  it("keeps every entry, whatever was emptied, and nothing else changes", () => {
    const p = project(), before = structuredClone(p), { g, list, step, undo } = desk(p), entries = list(), words = entries.map((e) => e.value);
    expect(g.sections.flatMap((s) => s.blocks.flatMap((b) => b.entries)).some((e) => e.blank)).toBe(true); // the cup has no description
    const some = entries.filter((e) => e.value.trim());
    step(() => some.forEach((e) => e.set("")));
    const empty = structuredClone(p);
    step(() => some.forEach((e, i) => e.set("New " + i)));
    undo();
    expect(list()).toEqual(entries);
    expect(list().every((e, i) => e === entries[i])).toBe(true);
    expect(some.every((e) => e.value === "" && !e.blank)).toBe(true);
    expect(p).toEqual(empty);
    undo();
    expect(list().map((e) => e.value)).toEqual(words);
    expect(list().every((e, i) => e === entries[i])).toBe(true);
    expect(p).toEqual(before);
  });
  it("finds the words of a script again that no longer read like words", () => {
    const p = project(), { list, step, undo } = desk(p), met = list().find((e) => e.value === "You met Ann.")!;
    step(() => met.set("x"));
    step(() => met.set("You saw Ann."));
    undo();
    expect(list()).toContain(met);
    expect(met.value).toBe("x");
    met.set("Hello again.");
    expect(p.maps[0].events[0].pages[0].commands[3].code).toBe(`deed("Hello again.");`);
  });
  it("never ties empty texts together that said different things", () => {
    const p = project(), { list, step, undo } = desk(p), at = (v: string) => list().find((e) => e.value === v)!;
    const [hello, later, morning] = [at("Hello!"), at("Not yet"), at("Good morning.")], copies = [...morning.same];
    step(() => [hello, later, ...copies].forEach((e) => e.set("")));
    step(() => hello.set("Hi!"));
    undo();
    expect(hello.same).toEqual([hello]);
    expect(later.same).toEqual([later]);
    expect(morning.same).toEqual(copies); // these two did say the same
  });
  it("keeps two people apart who were given one name", () => {
    const p = project();
    p.maps[1].events[0].pages[0].commands[0].name = "Bo";
    const { list, step, undo } = desk(p), people = list().filter((e) => e.id.startsWith("speaker/"));
    expect(people.map((e) => e.value)).toEqual(["Ann", "Bo"]);
    step(() => people[0].set("Bo"));
    step(() => people[1].set("Cy"));
    undo();
    expect(list().filter((e) => e.id.startsWith("speaker/"))).toEqual(people);
    people[1].set("Di");
    expect(p.maps.map((m: any) => m.events[0].pages[0].commands[0].name)).toEqual(["Bo", "Di"]);
  });
});

describe("pages drawn as a graph", () => {
  const say = (text: string) => ({ t: "text", name: "Ann", text }) as any;
  const made = (graph: any) => ({ maps: [{ id: 1, name: "M", events: [{ id: 1, name: "E", pages: [{ graph, commands: compileGraph(graph).commands }] }] }] }) as any;
  const pageOf = (p: any) => p.maps[0].events[0].pages[0];
  it("changes the nodes and the list made from them alike", () => {
    const p = made(decompileCommands([
      say("Hi."), { t: "choices", options: ["Yes", "No"], branches: [[say("Good.")], [say("Hi.")]] } as any,
      { t: "battle", troopId: 1, onWin: [say("You won!")], onLose: [] } as any, { t: "script", code: `deed("Done well.");` } as any,
    ]));
    for (const [from, to] of [["Yes", "Sure"], ["Good.", "Great."], ["You won!", "Well fought!"], ["Done well.", "All done."], ["Ann", "Anna"]]) entry(p, from).set(to);
    entry(p, "Hi.").set("Hello."); // only the first of the two
    const { graph, commands } = pageOf(p), text = JSON.stringify(commands);
    for (const word of ["Sure", "Great.", "Well fought!", "All done.", "Anna", "Hello.", "Hi."]) expect(text).toContain(word);
    expect(text).not.toContain('"Ann"');
    expect(compileGraph(graph).commands).toEqual(commands);
  });
  it("lists a line once when two paths lead to it, and undoes it in both", () => {
    const g = decompileCommands([{ t: "choices", options: ["A", "B"], branches: [[], []] } as any]);
    const end = addNode(g, say("The same end."), 0, 0), start = g.nodes.find((n) => n.cmd && n.cmd.t === "choices")!;
    connect(g, start.id, 0, end.id);
    connect(g, start.id, 1, end.id);
    const p = made(g), before = structuredClone(p), scope = { label: "x", partial: true, get: () => textStrings(p) }, was = cloneScoped(scope);
    expect(all(p).filter((e) => e.value === "The same end.")).toHaveLength(1);
    entry(p, "The same end.").set("Another end.");
    expect(pageOf(p).commands[0].branches.map((b: any) => b[0].text)).toEqual(["Another end.", "Another end."]);
    expect(compileGraph(pageOf(p).graph).commands).toEqual(pageOf(p).commands);
    restoreScoped(scope, changedPart(scope, was, cloneScoped(scope)));
    expect(p).toEqual(before);
  });
  it("shows what the nodes say when the graph can't be turned into a list", () => {
    const p = made(decompileCommands([say("Round"), say("and round.")])), { graph } = pageOf(p);
    connect(graph, graph.nodes[1].id, 0, graph.nodes[0].id); // in a circle
    graph.nodes[0].cmd.text = "Around";
    entry(p, "Around").set("About");
    expect(graph.nodes[0].cmd.text).toBe("About");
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
