/* RPGAtlas — tests-unit/text-lines.test.ts
   Edit Game Text: lines that are added, removed or given to someone else, in
   every place a line can stand, and taking it back. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it, vi } from "vitest";
import { GameText, homeOf, textStrings, type TextEntry } from "../src/editor/tools/game-text";
import { addLine, giveLine, partsAt, removeLine } from "../src/editor/tools/text-lines";
import { cloneCovered, cloneScoped, restoreScoped } from "../src/editor/scoped-restore";
import { commandNumber, nthCommand } from "../src/editor/event-editor/command-list";
import { compileGraph, connect, decompileCommands } from "../src/shared/event-graph";

vi.mock("../src/editor/editor-state", () => ({ RA: {}, editorState: {}, t: (s: string) => s }));
vi.mock("../src/editor/dom", () => ({ h: () => null }));
vi.mock("../src/editor/persistence", () => ({ touch: () => {} }));
vi.mock("../src/editor/map-editor/status", () => ({ flashStatus: () => {} }));
vi.mock("../src/editor/event-editor/command-defs", () => ({}));

const say = (name: string, text: string, more = {}) => ({ t: "text", name, text, face: name.toLowerCase(), ...more }) as any;
const event = (id: number, commands: any[], more = {}) => ({ id, name: "E" + id, pages: [{ commands, ...more }] });
const project = (...events: any[]): any => ({ maps: [{ id: 1, name: "M", events }], dialogues: [], system: {} });
const open = (p: any) => new GameText(() => p);
const all = (g: GameText) => g.sections.flatMap((s) => s.blocks.flatMap((b) => b.entries));
const entry = (g: GameText, value: string) => all(g).find((e) => e.value === value)!;
const lines = (list: any[]): any[] => list.map((c) => (c.t === "text" ? c.text : c.t));
const list = (p: any, event = 0) => p.maps[0].events[event].pages[0].commands;
/** Does it as the window does: change, then read only that event again. */
const change = (g: GameText, e: TextEntry, act: () => unknown) => { const done = act(); g.reread(homeOf(e.line!.root)); return done; };

describe("lines in events", () => {
  it("come before and after a line, in the same voice and window", () => {
    const p = project(event(1, [say("Ann", "One.", { background: 1 }), { t: "se", name: "x" }, say("Bo", "Two.")])), g = open(p);
    const e = entry(g, "One.");
    change(g, e, () => addLine(p, e.line!, true));
    change(g, e, () => addLine(p, e.line!, false));
    expect(lines(list(p))).toEqual(["", "One.", "", "se", "Two."]);
    expect(list(p)[2]).toEqual(say("Ann", "", { background: 1 }));
    expect(all(g).filter((x) => x.line).map((x) => x.value)).toEqual(["", "One.", "", "Two."]);
    entry(g, "Two.").set("Three."); // its place moved on, and it still writes there
    expect(lines(list(p))).toEqual(["", "One.", "", "se", "Three."]);
  });
  it("come and go inside choices, conditions and fights", () => {
    const p = project(event(1, [{ t: "choices", options: ["A", "B"], branches: [[], [{ t: "battle", onWin: [say("", "Won.")] }]] }])), g = open(p), e = entry(g, "Won.");
    const made = change(g, e, () => addLine(p, e.line!, true));
    const won = () => list(p)[0].branches[1][0].onWin;
    expect(won()[1]).toBe(made);
    change(g, e, () => removeLine(p, e.line!));
    expect(lines(won())).toEqual([""]);
    expect(removeLine(p, e.line!)).toBe(false); // gone already
  });
  it("work in common events and battles", () => {
    const p = { ...project(), commonEvents: [{ id: 3, name: "C", commands: [say("", "C.")] }], troops: [{ id: 2, name: "T", pages: [{ commands: [] }, { commands: [say("", "T.")] }] }] }, g = open(p);
    for (const word of ["C.", "T."]) { const e = entry(g, word); change(g, e, () => addLine(p, e.line!, true)); }
    expect(lines(p.commonEvents[0].commands)).toEqual(["C.", ""]);
    expect(lines(p.troops[0].pages[1].commands)).toEqual(["T.", ""]);
  });
  it("show empty lines, which share nothing", () => {
    const g = open(project(event(1, [say("Ann", ""), say("Ann", "")])));
    expect(all(g).filter((e) => e.line).map((e) => e.same.length)).toEqual([1, 1]);
  });
  it("can be given to someone else", () => {
    const p = project(event(1, [say("Ann", "Hi."), say("Ann", "Bye."), say("Bo", "Oh.")])), g = open(p), e = entry(g, "Hi.");
    change(g, e, () => giveLine(p, e.line!, "Bo", "bo"));
    expect([e.speaker, list(p)[0].face]).toEqual(["Bo", "bo"]);
    entry(g, "Ann").set("Anna"); // no longer her line
    entry(g, "Bo").set("Bob");
    expect(list(p).map((c: any) => c.name)).toEqual(["Bob", "Anna", "Bob"]);
    change(g, e, () => giveLine(p, e.line!, "Cy"));
    expect(g.names).toEqual([{ name: "Anna", face: "ann" }, { name: "Bob", face: "bo" }, { name: "Cy", face: "" }]);
  });
});

describe("lines in pages drawn as a graph", () => {
  const made = (commands: any[]) => { const graph = decompileCommands(commands); return project(event(1, compileGraph(graph).commands, { graph })); };
  it("go into the graph and into the list made from it", () => {
    const p = made([say("A", "One."), { t: "choices", options: ["Y"], branches: [[say("A", "Two.")]] }, say("A", "Three.")]), g = open(p), page = p.maps[0].events[0].pages[0];
    for (const word of ["One.", "Two.", "Three."]) for (const below of [true, false]) {
      const e = entry(g, word), line = change(g, e, () => addLine(p, e.line!, below)) as any;
      all(g).find((x) => x.line?.at === line)!.set(word + below);
      expect(compileGraph(page.graph).commands).toEqual(page.commands);
    }
    expect(lines(page.commands)).toEqual(["One.false", "One.", "One.true", "choices", "Three.false", "Three.", "Three.true"]);
    expect(lines(page.commands[3].branches[0])).toEqual(["Two.false", "Two.", "Two.true"]);
    const spots = page.graph.nodes.map((n: any) => n.x + "," + n.y);
    expect(new Set(spots).size).toBe(spots.length); // none lies on another
    const e = entry(g, "One.");
    change(g, e, () => removeLine(p, e.line!));
    expect(lines(page.commands).slice(0, 2)).toEqual(["One.false", "One.true"]);
  });
  it("go inside a node that holds commands of its own", () => {
    const p = made([{ t: "battle", troopId: 1, onWin: [say("", "Won.")], onLose: [] }]), g = open(p), e = entry(g, "Won.");
    change(g, e, () => addLine(p, e.line!, true));
    expect(lines(list(p)[0].onWin)).toEqual(["Won.", ""]);
  });
  it("keep the last good list while the graph has a mistake", () => {
    const p = made([say("", "Round"), say("", "and round.")]), page = p.maps[0].events[0].pages[0], { nodes } = page.graph, was = structuredClone(page.commands);
    connect(page.graph, nodes[1].id, 0, nodes[0].id);
    const g = open(p), e = entry(g, "Round");
    change(g, e, () => addLine(p, e.line!, true));
    expect(page.graph.nodes).toHaveLength(3);
    expect(page.commands).toEqual(was);
  });
});

describe("lines in dialogues", () => {
  const talk = () => ({ ...project(), dialogues: [{ id: 5, name: "D", startNodeId: 1, speakers: [{ id: 1, name: "Ann", portrait: "ann" }], topics: [{ id: 1, text: "Weather?", nextId: 4 }], nodes: [
    { id: 1, kind: "line", speakerId: 1, text: "Hello.", key: "k", voice: "v", nextId: 2 },
    { id: 2, kind: "choice", speakerId: 1, text: "Tea?", nextId: 0, options: [{ text: "Yes", nextId: 3 }, { text: "No", nextId: 1 }] },
    { id: 3, kind: "line", speakerId: 1, text: "Here.", nextId: 6 },
    { id: 4, kind: "line", speakerId: 0, text: "Rain.", nextId: 0 },
    { id: 6, kind: "hub", text: "Ask me.", nextId: 0 },
  ] }] });
  it("are linked in, and back out", () => {
    const p = talk(), d = p.dialogues[0], g = open(p), step = (id: number) => d.nodes.find((n: any) => n.id === id) as any, first = entry(g, "Hello.");
    expect(entry(g, "Tea?").line).toBeUndefined();
    const above: any = change(g, first, () => addLine(p, first.line!, false));
    expect(above).toMatchObject({ kind: "line", speakerId: 1, text: "", key: "", voice: "", nextId: 1 });
    expect([d.startNodeId, step(2).options[1].nextId]).toEqual([above.id, 1]); // "No" still goes back to the old line
    const below: any = change(g, first, () => addLine(p, first.line!, true));
    expect([step(1).nextId, below.nextId]).toEqual([below.id, 2]);
    const rain = entry(g, "Rain."), before: any = change(g, rain, () => addLine(p, rain.line!, false));
    expect(d.topics[0].nextId).toBe(before.id);
    const here = entry(g, "Here.");
    change(g, here, () => removeLine(p, here.line!));
    expect(step(2).options[0].nextId).toBe(6);
  });
  it("can be given to a speaker, known or new", () => {
    const p = talk(), d = p.dialogues[0], g = open(p), rain = entry(g, "Rain.");
    change(g, rain, () => giveLine(p, rain.line!, "Ann"));
    expect([rain.speaker, d.speakers.length]).toEqual(["Ann", 1]);
    change(g, rain, () => giveLine(p, rain.line!, "Bo", "bo"));
    expect([rain.speaker, d.speakers[1]]).toEqual(["Bo", { id: 2, name: "Bo", portrait: "bo" }]);
    change(g, rain, () => giveLine(p, rain.line!, ""));
    expect(rain.speaker).toBe("");
  });
});

describe("taking it back", () => {
  it("restores the page exactly, and redo brings the line again", () => {
    const graph = decompileCommands([say("A", "One."), say("A", "Two.")]);
    for (const p of [project(event(1, [say("A", "One."), say("A", "Two.")])), project(event(1, compileGraph(graph).commands, { graph }))]) {
      const g = open(p), e = entry(g, "Two."), scope = { label: "x", get: () => partsAt(p, e.line!.root) };
      const start = structuredClone(p), was = cloneScoped(scope);
      removeLine(p, e.line!);
      const after = structuredClone(p), again = cloneCovered(scope, was);
      restoreScoped(scope, was);
      expect(p).toEqual(start);
      restoreScoped(scope, again);
      expect(p).toEqual(after);
    }
    const gone = { label: "x", get: () => partsAt(project(), "maps/1/events/9/pages/0") };
    expect(() => restoreScoped(gone, { commands: [] })).not.toThrow(); // the event was deleted since
  });
  it("words are remembered as they are typed, without looking through the game", () => {
    const p = project(event(1, [say("Ann", "One."), say("Ann", "Two.")]), event(2, [say("Ann", "Three.")])), g = open(p), start = structuredClone(p);
    expect(g.takeChanges()).toBeNull();
    entry(g, "One.").set("1");
    entry(g, "1").set("One!");
    entry(g, "Two.").set("2");
    entry(g, "2").set("Two."); // as it was
    entry(g, "Ann").set("Anna");
    const was = g.takeChanges()!;
    expect(Object.keys(was)).toHaveLength(4);
    expect(g.takeChanges()).toBeNull();
    const scope = { label: "x", partial: true, get: (data?: any) => textStrings(p, data) };
    restoreScoped(scope, was);
    expect(p).toEqual(start);
    const near = Object.keys(textStrings(p, { "maps/1/events/2/pages/0/commands/0/text": "" }));
    expect(near.some((k) => k.includes("events/2"))).toBe(true);
    expect(near.some((k) => k.includes("events/1"))).toBe(false);
  });
});

describe("a list that was read again", () => {
  it("keeps what each text said when the window opened", () => {
    const p = project(event(1, [say("A", "One."), say("A", "Two."), say("A", "Three.")])), g = open(p), three = entry(g, "Three.");
    three.set("Drei.");
    list(p).splice(0, 1, say("B", "New."), say("B", "Newer.")); // in the event editor
    g.read();
    expect(entry(g, "Drei.")).toBe(three);
    expect([three.was, three.changed, entry(g, "Two.").changed]).toEqual(["Three.", true, false]);
    expect(g.news.map((e) => e.value)).toEqual(["New.", "Newer.", "B"]);
  });
  it("keeps copies together when one of their events changes", () => {
    const p = project(event(1, [say("A", "Hi.")]), event(2, [say("A", "Hi.")]), event(3, [say("A", "Hi.")])), g = open(p);
    const [a, b, c] = all(g).filter((e) => e.value === "Hi.");
    change(g, a, () => addLine(p, a.line!, false));
    expect(a.same).toEqual([a, b, c]);
    change(g, b, () => removeLine(p, b.line!));
    expect(a.same).toEqual([a, c]);
  });
  it("tells new lines apart while they are all empty", () => {
    const p = project(event(1, [say("A", "One."), say("A", "Two.")])), g = open(p), one = entry(g, "One.");
    for (let i = 0; i < 3; i++) {
      const made = change(g, one, () => addLine(p, one.line!, true));
      all(g).find((e) => e.line?.at === made)!.added = true;
    }
    expect(all(g).filter((e) => e.line).map((e) => e.added)).toEqual([false, true, true, true, false]);
  });
  it("finds a command again in a copy of its page", () => {
    const page = [say("", "1"), { t: "if", then: [say("", "2")], else: [say("", "3")] }, say("", "4")] as any[], copy = structuredClone(page);
    expect(nthCommand(copy, commandNumber(page, page[1].else[0]))).toBe(copy[1].else[0]);
    expect(nthCommand(copy, commandNumber(page, {}))).toBeNull();
  });
});
