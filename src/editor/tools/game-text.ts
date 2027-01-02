/* RPGAtlas — src/editor/tools/game-text.ts
   Every word a player can read in a project, in the order the story tells it:
   what people say on each map, choices, quests, names and descriptions, and the
   words inside scripts and plugins (script-text.ts). Serves Tools ▸ Edit Game
   Text. Names only the author sees (events, switches, troops) are left out.
   Pure data in, data out — no DOM. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import type { Place } from "../../shared/project-refs";
import { customValues } from "../../shared/custom-values";
import { compileGraph } from "../../shared/event-graph";
import { ScriptDoc } from "./script-text";

/** One place in the project that holds a string. Its path names things by id, so
 *  that it still leads to the same text after a map before it was deleted.
 *  `copies` = every object that keeps this string, `at` included. */
interface Slot { at: any; key: string | number; path: string; copies?: any[] }
const write = (s: Slot, value: string): void => { for (const at of s.copies || [s.at]) at[s.key] = value; };

/** A line of dialogue that can get another one before or after it (text-lines.ts). */
export interface LineSpot {
  /** Path of the page, common event or dialogue it is in. */
  root: string;
  /** The Show Text command, or the line of a dialogue. */
  at: any;
  kind: "command" | "step";
}

/** One text. It stays the same object while the window is open, also when lines
 *  are added around it or the project is read again: see GameText.read(). */
export class TextEntry {
  /** What it said when the window opened. */
  was: string;
  /** What it said when the list was made. */
  original: string;
  /** Every entry that says the same words in the same role, this one included. */
  same: TextEntry[] = [this];
  /** Was made in this window. */
  added = false;
  /** In the list: stays there although it is empty or no longer fits the search. */
  stay = false;

  constructor(
    public id: string,
    /** "Line", "Choice", "Description"… */
    public label: string,
    public value: string,
    private store: (value: string) => void,
    private more: {
      /** How deep inside choices and conditions it is said. */
      depth?: number;
      /** A name or a choice: has no line breaks. */
      oneLine?: boolean;
      /** Found in a script, and may be a name the code needs. */
      unsure?: boolean;
      max?: number;
      line?: LineSpot;
      speaker?: () => string;
    } = {},
  ) { this.was = this.original = value; }

  get depth(): number { return this.more.depth || 0; }
  get oneLine(): boolean { return !!this.more.oneLine; }
  get unsure(): boolean { return !!this.more.unsure; }
  get max(): number | undefined { return this.more.max; }
  get line(): LineSpot | undefined { return this.more.line; }
  /** Whose name stands over it. */
  get speaker(): string { return this.more.speaker ? this.more.speaker() : ""; }
  get changed(): boolean { return this.added || this.value !== this.was; }
  /** Says nothing, and never did: there is no box for it. An empty line of
   *  dialogue is an empty box in the game, so that one is shown. */
  get blank(): boolean { return !has(this.value) && !this.line && !this.changed; }
  set(value: string): void { this.value = value; this.store(value); }
  /** The same text, found again in the project as it is now. */
  follow(now: TextEntry): void {
    this.id = now.id; this.value = now.value; this.store = now.store; this.more = now.more;
  }
}
/** One event, item or quest and its texts. */
export interface TextBlock { id: string; title: string; place?: Place; entries: TextEntry[] }
export interface TextSection { id: string; group: string; title: string; blocks: TextBlock[] }

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);
const has = (s: any): s is string => typeof s === "string" && /\S/.test(s);
const idOf = (e: any, i: number): string => String(e.id ?? "#" + i);

/** Lists of commands inside a command, besides the branches of a choice. */
const INNER = ["then", "else", "body", "onWin", "onEscape", "onLose"];
/** Every list of commands inside a command. */
export const listsIn = (c: any): any[][] => [...arr(c.branches), ...INNER.map((k) => c[k])].map(arr);

/** The part of the project that is read again when something in it changed:
 *  one event, one dialogue, one entry of the Database. */
export const homeOf = (path: string): string => {
  const keys = path.split("/");
  return keys.slice(0, keys[0] === "maps" && keys[2] === "events" ? 4 : 2).join("/");
};
/** Follows a path of ids to what it names, or undefined when that is gone. */
export function findAt(p: any, path: string): any {
  let at = p, before = "";
  for (const key of path.split("/")) {
    at = !Array.isArray(at) ? at && at[key] : before === "pages" ? at[Number(key)] : at.find((e, i) => e && idOf(e, i) === key);
    before = key;
  }
  return at;
}

/** A page drawn as a graph keeps each command twice: in its node, which the
 *  editor reads, and in the list made from it, which the game runs (more than
 *  once where paths join). Finds the copies of each command in that list, the
 *  node's own first; null when the list was not made from this graph. */
function graphCopies(pg: any): Map<any, any[]> | null {
  const sources: any[] = [], groups = new Map<number, any[]>();
  const mark = (c: any): any => {
    const m: any = { ...c, source: sources.push(c) - 1 };
    if (c.branches) m.branches = arr(c.branches).map((b) => arr(b).map(mark));
    for (const k of INNER) if (c[k]) m[k] = arr(c[k]).map(mark);
    return m;
  };
  const pair = (made: any[], list: any[]): boolean => made.length === list.length && made.every((m, i) => {
    const c = list[i];
    if (!c || c.t !== m.t) return false;
    const group = groups.get(m.source) || [sources[m.source]];
    group.push(c);
    groups.set(m.source, group);
    const a = listsIn(m), b = listsIn(c);
    return a.length === b.length && a.every((l, n) => pair(l, b[n]));
  });
  const nodes = arr(pg.graph.nodes).map((n) => (n.cmd ? { ...n, cmd: mark(n.cmd) } : n));
  if (!pair(compileGraph({ ...pg.graph, nodes }).commands, arr(pg.commands))) return null;
  const copies = new Map<any, any[]>();
  for (const group of groups.values()) for (const c of group) copies.set(c, group);
  return copies;
}

/** `said` = a line with a name over it, in the same command. */
type Kind = { label: string; said?: boolean; speaker?: () => string; line?: LineSpot; depth?: number; oneLine?: boolean; script?: boolean; max?: number };
interface Visitor {
  section(group: string, id: string, title: string): void;
  block(id: string, title: string, place?: Place): void;
  text(slot: Slot, kind: Kind): void;
}

/** Shows a visitor each string a player can read, and each script. With `homes`
 *  only those in these parts of the project (and the few of the System). */
function walk(p: any, v: Visitor, homes?: Set<string>): void {
  const maps = homes && new Set([...homes].map((home) => home.split("/").slice(0, 2).join("/")));
  const skip = (home: string) => !!homes && !homes.has(home);
  const put = (at: any, key: string | number, path: string, label: string, more: Partial<Kind> = {}, copies?: any[]) => {
    if (at && typeof at[key] === "string") v.text({ at, key, path: path + "/" + key, copies }, { label: t(label), ...more });
  };
  const list = (at: any, path: string, label: string, more: Partial<Kind> = {}) =>
    arr(at).forEach((_x, i) => put(at, i, path, label, more));

  const commands = (all: any, path: string, depth: number, root: string, twins?: Map<any, any[]> | null): void => arr(all).forEach((c, i) => {
    if (!c) return;
    const copies = twins ? twins.get(c) : undefined;
    if (copies && copies[1] !== c) return; // shown where it is said first
    const here = path + "/" + i, inside = { depth, oneLine: true };
    switch (c.t) {
      case "text": put(c, "text", here, "Line", { depth, said: true, speaker: () => String(c.name || ""), line: { root, at: copies ? copies[0] : c, kind: "command" } }, copies); break;
      case "scrollText": put(c, "text", here, "Scrolling text", { depth }, copies); break;
      case "banner": put(c, "title", here, "Banner", inside, copies); put(c, "sub", here, "Line under it", inside, copies); break;
      case "nameInput": put(c, "prompt", here, "Question over the name", inside, copies); break;
      case "changeName": put(c, "name", here, "New name", inside, copies); break;
      case "changeNickname": put(c, "nickname", here, "New nickname", inside, copies); break;
      case "changeProfile": put(c, "profile", here, "New profile", { depth }, copies); break;
      case "script": case "mzScript": put(c, "code", here, "Script", { depth, script: true }, copies); break;
    }
    const branches = arr(c.branches), options = c.t === "choices" ? arr(c.options) : [];
    for (let n = 0; n < Math.max(branches.length, options.length); n++) {
      if (n < options.length) put(options, n, here + "/options", "Choice", inside, copies && copies.map((x) => x.options));
      commands(branches[n], here + "/branches/" + n, depth + 1, root, twins);
    }
    for (const k of INNER) commands(c[k], here + "/" + k, depth + 1, root, twins);
  });

  // ---- the story ----
  arr(p.maps).forEach((m, mi) => {
    if (maps && !maps.has("maps/" + idOf(m, mi))) return;
    v.section(t("Story"), "map" + m.id, m.name || t("Map {id}", { id: m.id }));
    arr(m.events).forEach((ev, ei) => {
      const pages = arr(ev.pages), home = "maps/" + idOf(m, mi) + "/events/" + idOf(ev, ei);
      if (skip(home)) return;
      pages.forEach((pg, pi) => {
        const path = home + "/pages/" + pi;
        v.block(path, (ev.name || t("Event {id}", { id: ev.id })) + (pages.length > 1 ? " " + t("(page {n})", { n: pi + 1 }) : ""),
          { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id, page: pi });
        const twins = pg.graph ? graphCopies(pg) : undefined;
        // A graph with a mistake in it makes no list: show what its nodes say.
        if (twins === null) commands(arr(pg.graph.nodes).map((n) => n.cmd), path + "/graph", 0, path);
        else commands(pg.commands, path + "/commands", 0, path, twins);
        const fight = (pg.combat || {}).own || {};
        arr(fight.phases).forEach((ph, i) => put(ph, "say", path + "/combat/" + i, "Said in battle"));
      });
    });
  });
  arr(p.dialogues).forEach((d, di) => {
    const path = "dialogues/" + idOf(d, di), name = (id: any) => String((arr(d.speakers).find((s) => s.id === id) || {}).name || "");
    if (skip(path)) return;
    v.section(t("Story"), "dialogue" + d.id, t("Dialogue: {name}", { name: d.name }));
    for (const n of arr(d.nodes)) {
      const at = path + "/nodes/" + n.id;
      v.block(at, t("Step {n}", { n: n.id }), { label: d.name, dialogueId: d.id, nodeId: n.id });
      put(n, "text", at, "Line", { speaker: () => name(n.speakerId), ...(n.kind === "line" ? { line: { root: path, at: n, kind: "step" } } : {}) });
      arr(n.options).forEach((o, i) => put(o, "text", at + "/options/" + i, "Choice", { oneLine: true }));
      if (n.kind === "hub") put(n, "exitText", at, "Choice", { oneLine: true });
      commands(n.commands, at + "/commands", 0, path);
    }
    v.block(path + "/topics", t("Topics"), { label: d.name, dialogueId: d.id });
    arr(d.topics).forEach((tp, i) => put(tp, "text", path + "/topics/" + idOf(tp, i), "Topic", { oneLine: true }));
  });
  const db = (group: string, key: string, title: string, tab: string, each: (e: any, path: string) => void) => {
    v.section(group, key, t(title));
    arr(p[key]).forEach((e, i) => {
      const at = key + "/" + (e ? idOf(e, i) : "");
      if (!e || skip(at)) return;
      v.block(at, e.name || "#" + e.id, { label: tab + ": " + e.name, tab, entryId: e.id });
      each(e, at);
      for (const c of customValues(p))
        if (c.type === "text" && e.custom && typeof e.custom[c.id] === "string")
          v.text({ at: e.custom, key: String(c.id), path: at + "/custom/" + c.id }, { label: c.name });
    });
  };
  db(t("Story"), "commonEvents", "Common Events", "Common Events", (e, at) => commands(e.commands, at + "/commands", 0, at));
  db(t("Story"), "troops", "Said in battles", "Troops", (e, at) =>
    arr(e.pages).forEach((pg, i) => commands(pg.commands, at + "/pages/" + i, 0, at + "/pages/" + i)));
  db(t("Story"), "quests", "Quests", "Quests", (e, at) => {
    put(e, "name", at, "Name", { oneLine: true });
    put(e, "shortDesc", at, "Short description", { oneLine: true });
    put(e, "desc", at, "Description");
    arr(e.objectives).forEach((o, i) => put(o, "label", at + "/objectives/" + i, "Goal", { oneLine: true }));
    put(e, "failText", at, "When it fails");
  });
  arr(p.plugins).forEach((pl, i) => {
    if (!pl || !pl.on || pl.builtin || skip("plugins/" + idOf(pl, i))) return;
    v.section(t("Story"), "plugin" + pl.id, t("Plugin: {name}", { name: pl.name }));
    v.block("plugins/" + idOf(pl, i), t("Words in this plugin"));
    put(pl, "code", "plugins/" + idOf(pl, i), "Text", { script: true });
  });

  // ---- the game itself ----
  const sys = p.system || {}, group = t("Names and descriptions");
  v.section(group, "game", t("Title and labels"));
  v.block("system", t("The game"), { label: "System", tab: "System" });
  put(sys, "title", "system", "Game title", { oneLine: true });
  put(sys, "currency", "system", "Money", { oneLine: true });
  v.block("system/hud", t("On the screen"));
  arr((sys.hudDesign || {}).widgets).forEach((w, i) => {
    const at = "system/hud/" + idOf(w, i);
    put(w, "label", at, "Label", { oneLine: true });
    if (w.type === "text") put(w, "text", at, "Text", { oneLine: true });
    arr(w.menuItems).forEach((it, n) => put(it, "label", at + "/menu/" + n, "Button", { oneLine: true }));
  });
  v.block("multiplayer", t("Preset phrases"), { label: "Multiplayer", tab: "Multiplayer" });
  list((sys.multiplayer || {}).presets, "multiplayer/presets", "Text", { oneLine: true, max: 60 });
  const types = (key: string, title: string) => {
    v.block("system/types/" + key, t(title), { label: "Types", tab: "Types" });
    arr((sys.types || {})[key]).forEach((e, i) => put(e, "name", "system/types/" + key + "/" + idOf(e, i), "Name", { oneLine: true }));
  };
  types("currencyTypes", "Currency Types");
  types("elements", "Elements");
  types("skillTypes", "Skill Types");
  types("weaponTypes", "Weapon Types");
  types("armorTypes", "Armor Types");
  types("equipTypes", "Equipment Types");
  types("itemRarities", "Item Rarities");
  types("enemyCategories", "Enemy Categories");
  v.section(group, "places", t("Places"));
  arr(p.maps).forEach((m, i) => {
    if (maps && !maps.has("maps/" + idOf(m, i))) return;
    v.block("maps/" + idOf(m, i), t("Map {id}", { id: m.id }), { label: m.name, mapId: m.id });
    put(m, "name", "maps/" + idOf(m, i), "Name", { oneLine: true });
  });
  const entry = (key: string, title: string, tab: string, more?: (e: any, at: string) => void) =>
    db(group, key, title, tab, (e, at) => {
      put(e, "name", at, "Name", { oneLine: true });
      if (more) more(e, at);
      put(e, "desc", at, "Description");
    });
  const gear = (e: any, at: string) => arr(e.unleash).forEach((u, i) => put(u, "say", at + "/unleash/" + i, "When it is unleashed", { oneLine: true }));
  entry("actors", "Heroes", "Actors", (e, at) => { put(e, "nickname", at, "Nickname", { oneLine: true }); put(e, "profile", at, "Profile"); });
  entry("classes", "Classes", "Classes");
  entry("skills", "Skills", "Skills");
  entry("items", "Items", "Items");
  entry("weapons", "Weapons", "Weapons", gear);
  entry("armors", "Armor", "Armors", gear);
  entry("enemies", "Enemies", "Enemies", (e, at) => {
    arr(e.actions).forEach((a, i) => put(a, "say", at + "/actions/" + i, "Said in battle", { oneLine: true }));
    arr((e.map || {}).phases).forEach((ph, i) => put(ph, "say", at + "/phases/" + i, "Said in battle", { oneLine: true }));
  });
  entry("states", "States", "States", (e, at) => {
    put(e, "msgAdd", at, "When it lands", { oneLine: true });
    put(e, "msgHeld", at, "When it decides the turn", { oneLine: true });
    put(e, "msgEnd", at, "When it ends", { oneLine: true });
  });
  v.section(group, "gearParts", t("Prefixes & Suffixes"));
  v.block("gearParts", "", { label: "Prefixes & Suffixes", tab: "Prefixes & Suffixes" });
  arr((p.gearParts || {}).list).forEach((e, i) => put(e, "name", "gearParts/" + idOf(e, i), "Name", { oneLine: true }));
}
const SPEAKER = "/speaker"; // what follows a line's path in the path of the name over it

/** The names of the people in a dialogue, which its lines point at. */
function speakers(p: any, each: (slot: Slot) => void, homes?: Set<string>): void {
  arr(p.dialogues).forEach((d, i) => {
    const home = "dialogues/" + idOf(d, i);
    if (!homes || homes.has(home)) arr(d.speakers).forEach((s, n) => each({ at: s, key: "name", path: home + "/speakers/" + idOf(s, n) + "/name" }));
  });
}

interface Found { sections: TextSection[]; names: Slot[] }
/** A name many places share, and where it stands. */
interface Person { entry: TextEntry; slots: Slot[] }

/** Everything there is to read in a project, as a list to edit. */
export class GameText {
  /** With the texts that are empty (see TextEntry.blank): they may have words
   *  again after the next undo, and then have to be the same entries. */
  sections: TextSection[] = [];
  /** What the last read() found changed from outside: undo, another window. */
  news: TextEntry[] = [];
  private people: Person[] = [];
  private pending = new Map<string, { slot: Slot; was: string; doc?: ScriptDoc }>();
  /** Scripts as they were left after each step: the script they were made from,
   *  and its words now. Words that were emptied can't be found in the code again. */
  private scripts = new Map<string, { source: string; values: string[] }>();

  constructor(private project: () => any) { this.read(); }

  /** Everyone who says something, in order of appearance. */
  get names(): { name: string; face: string }[] {
    return this.people.filter((p) => p.entry.value.trim()).map((p) => ({ name: p.entry.value, face: String(p.slots.map((s) => s.at.face || s.at.portrait).find(Boolean) || "") }));
  }

  /** The texts of one event, dialogue or entry. */
  in(home: string): TextEntry[] {
    return this.sections.flatMap((s) => s.blocks.filter((b) => homeOf(b.id) === home).flatMap((b) => b.entries));
  }

  /** What the texts edited since the last call said before, for one step of undo. */
  takeChanges(): Record<string, string> | null {
    for (const { doc } of this.pending.values())
      if (doc) this.scripts.set(doc.code(), { source: doc.source, values: doc.texts.map((x) => x.value) });
    const was = [...this.pending].filter(([, c]) => c.slot.at[c.slot.key] !== c.was).map(([path, c]) => [path, c.was]);
    this.pending.clear();
    return was.length ? Object.fromEntries(was) : null;
  }

  private write(slot: Slot, value: string, doc?: ScriptDoc): void {
    if (!this.pending.has(slot.path)) this.pending.set(slot.path, { slot, was: slot.at[slot.key], doc });
    write(slot, value);
  }

  private find(homes?: Set<string>): Found {
    const sections: TextSection[] = [], names: Slot[] = [];
    let block: TextBlock = { id: "", title: "", entries: [] };
    const named = (slot: Slot) => { if (typeof slot.at[slot.key] === "string") names.push(slot); };
    walk(this.project(), {
      section(group, id, title) { sections.push({ id, group, title, blocks: [] }); },
      block(id, title, place) { block = { id, title, place, entries: [] }; sections[sections.length - 1].blocks.push(block); },
      text: (slot, kind) => {
        const { at, key, path, copies } = slot, { label, ...more } = kind;
        if (kind.said) named({ at, key: "name", path: path + SPEAKER, copies });
        if (!kind.script) { block.entries.push(new TextEntry(path, label, at[key], (value) => this.write(slot, value), more)); return; }
        const known = this.scripts.get(at[key]), doc = new ScriptDoc(known ? known.source : at[key]);
        if (known) doc.texts.forEach((x, i) => { x.value = known.values[i]; });
        doc.texts.forEach((t, i) => block.entries.push(new TextEntry(path + "#" + i, label, t.value,
          (value) => { t.value = value; this.write(slot, doc.code(), doc); }, { ...more, unsure: t.unsure })));
      },
    }, homes);
    speakers(this.project(), named, homes);
    return { sections, names };
  }

  private person(name: string, slots: Slot[]): Person {
    return { slots, entry: new TextEntry("speaker/" + name, t("Name"), name, (value) => { for (const s of slots) this.write(s, value); }, { oneLine: true }) };
  }

  /** Who stands over the lines now. Someone who got another name, or none, is
   *  still the same person: known by the lines, not by what the name says. */
  private meet(names: Slot[]): void {
    const places = new Map<any, Slot>(names.map((s) => [s.at, s])), taken = new Set<Slot>(), people: Person[] = [];
    for (const { entry, slots } of this.people) {
      const mine = slots.map((s) => places.get(s.at)).filter((s): s is Slot => !!s && !taken.has(s));
      const says = new Set<string>(mine.map((s) => s.at[s.key]));
      if (says.size > 1 && !says.has(entry.value)) continue; // not one person any more
      const name = says.size === 1 ? [...says][0] : entry.value, stays = mine.filter((s) => s.at[s.key] === name);
      if (!stays.length) continue;
      for (const s of stays) taken.add(s);
      const now = this.person(name, stays);
      if (entry.value !== name) this.news.push(entry);
      entry.follow(now.entry);
      people.push({ entry, slots: stays });
    }
    const first = !this.sections.length, known = new Map(people.map((p) => [p.entry.value, p]));
    for (const s of names) {
      const name = s.at[s.key], person = known.get(name);
      if (taken.has(s) || !has(name)) continue;
      if (person) { person.slots.push(s); continue; }
      const made = this.person(name, [s]);
      known.set(name, made);
      people.push(made);
      if (!first) this.news.push(made.entry);
    }
    this.people = people;
  }

  /** Reads the whole project (again). Texts that are still there stay the same entries. */
  read(): void {
    const first = !this.sections.length;
    this.news = [];
    const { sections, names } = this.find(), blocks = new Map<string, TextBlock>();
    for (const s of this.sections) for (const b of s.blocks) blocks.set(b.id, b);
    for (const s of sections) {
      s.blocks = s.blocks.filter((b) => b.entries.length);
      for (const b of s.blocks) {
        const old = blocks.get(b.id);
        if (old) b.entries = pair(old.entries, b.entries, this.news);
        else if (!first) this.news.push(...b.entries.filter((e) => !e.blank));
      }
    }
    this.meet(names);
    if (this.people.length) sections.push({ id: "people", group: t("Names and descriptions"), title: t("People who talk"), blocks: [
      { id: "people", title: t("Changing a name here changes it over every line that person says"), entries: this.people.map((p) => p.entry) }] });
    const order = [t("Story"), t("Names and descriptions")];
    const rank = (s: TextSection) => (s.id === "people" ? 0 : 1);
    this.sections = sections.filter((s) => s.blocks.length)
      .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || rank(a) - rank(b));

    const twins = new Map<string, TextEntry[]>(), emptied = new Map<TextEntry[], TextEntry[]>(), fresh = t("New dialogue line.");
    for (const s of this.sections) for (const b of s.blocks) for (const e of b.entries) {
      e.original = e.value;
      // Lines nobody has written yet have nothing in common.
      if (e.value === fresh) { e.same = [e]; continue; }
      // Empty ones neither, unless they said the same before they were emptied.
      if (!has(e.value)) {
        const before = e.same, group = emptied.get(before);
        if (group) { group.push(e); e.same = group; } else emptied.set(before, e.same = [e]);
        continue;
      }
      const key = [e.label, e.speaker, e.value].join("\u0000"), same = twins.get(key);
      if (same) { same.push(e); e.same = same; } else twins.set(key, e.same = [e]);
    }
  }

  /** Reads one part of the project again after lines came, went or moved in it.
   *  `home`: see homeOf(). Costs the same in a small project and in a big one. */
  reread(home: string): void {
    const { sections, names } = this.find(new Set([home])), inHome = (b: TextBlock) => homeOf(b.id) === home;
    for (const now of sections) {
      const section = this.sections.find((s) => s.id === now.id), blocks = now.blocks.filter((b) => b.entries.length && inHome(b));
      if (!section) continue;
      const at = section.blocks.findIndex(inHome), old = section.blocks.filter(inHome);
      if (at < 0) continue;
      const kept = new Set<TextEntry>();
      for (const b of blocks) {
        const before = old.find((x) => x.id === b.id);
        if (before) b.entries = pair(before.entries, b.entries, [], true);
        for (const e of b.entries) kept.add(e);
      }
      for (const b of old) for (const e of b.entries) if (!kept.has(e) && e.same.length > 1) e.same.splice(e.same.indexOf(e), 1);
      section.blocks.splice(at, old.length, ...blocks);
    }
    // The names: forget those that are gone or changed in here, then look again.
    const places = new Map<any, Slot>(names.map((s) => [s.at, s]));
    for (const p of this.people) for (let i = p.slots.length; i--;) {
      if (homeOf(p.slots[i].path) !== home) continue;
      const now = places.get(p.slots[i].at);
      if (now && now.at[now.key] === p.entry.value) { p.slots[i] = now; places.delete(now.at); } else p.slots.splice(i, 1);
    }
    const block = this.sections.find((s) => s.id === "people")?.blocks[0];
    for (const slot of places.values()) {
      const name = slot.at[slot.key];
      if (!has(name)) continue;
      const known = this.people.find((p) => p.entry.value === name);
      if (known) { known.slots.push(slot); continue; }
      const made = this.person(name, [slot]);
      this.people.push(made);
      if (block) block.entries.push(made.entry);
    }
    this.people = this.people.filter((p) => p.slots.length);
    if (block) block.entries = this.people.map((p) => p.entry);
  }
}

/** Matches the texts of a block with those found there now. What is still there
 *  keeps its entry; the rest is new, and told to `news` with what reads differently.
 *  `steady`: the lines are still the same objects, which tells apart two that read alike. */
function pair(old: TextEntry[], now: TextEntry[], news: TextEntry[], steady = false): TextEntry[] {
  const alike = (a: TextEntry, b: TextEntry) =>
    a.value === b.value && a.label === b.label && !(steady && a.line && b.line && a.line.at !== b.line.at);
  let start = 0, end = 0;
  const most = Math.min(old.length, now.length);
  while (start < most && alike(old[start], now[start])) start++;
  while (end < most - start && alike(old[old.length - 1 - end], now[now.length - 1 - end])) end++;
  const even = old.length === now.length;
  return now.map((n, i) => {
    const from = i < start || (even && old[i].label === n.label) ? old[i] : i >= now.length - end ? old[i - now.length + old.length] : null;
    if (!from || from.value !== n.value) news.push(from || n);
    if (!from) return n;
    from.follow(n);
    return from;
  });
}

/** What there is to read in a project: no empty texts, blocks or sections. */
export const collectText = (p: any): TextSection[] => new GameText(() => p).sections
  .map((s) => ({ ...s, blocks: s.blocks.map((b) => ({ ...b, entries: b.entries.filter((e) => !e.blank) })).filter((b) => b.entries.length) }))
  .filter((s) => s.blocks.length);

/** The same strings as one flat object that reads from and writes to the project:
 *  a small thing for undo to remember, instead of every map. With `data` only
 *  those that stand near its paths, which is all an undo of them needs. */
export function textStrings(p: any, data?: Record<string, unknown>): Record<string, string> {
  const view: Record<string, string> = {}, homes = data && new Set(Object.keys(data).map(homeOf));
  const show = (slot: Slot) => Object.defineProperty(view, slot.path, {
    enumerable: true, configurable: true, get: () => slot.at[slot.key], set: (value) => write(slot, value),
  });
  walk(p, {
    section() { /* only the strings matter */ }, block() { /* only the strings matter */ },
    text(slot, kind) {
      show(slot);
      if (kind.said && typeof slot.at.name === "string") show({ ...slot, key: "name", path: slot.path + SPEAKER });
    },
  }, homes);
  speakers(p, (slot) => { if (typeof slot.at.name === "string") show(slot); }, homes);
  return view;
}

/** Parts the game replaces as it runs: {name}, \v[3], \c[2]. */
export function fillIns(text: string): string[] {
  return text.match(/\{[\w$]+\}|\\[a-z]+\[[^\]]*\]/gi) || [];
}

/** Replaces what was found, but never inside those parts. */
export function replaceIn(text: string, find: RegExp, by: string): string {
  return text.split(/(\{[\w$]+\}|\\[a-z]+\[[^\]]*\])/gi).map((bit, i) => (i % 2 ? bit : bit.replace(find, () => by))).join("");
}

export interface Search { text: string; capitals?: boolean; words?: boolean }
/** Finds the search words in a text; null when there is nothing to look for. */
export function searchPattern(s: Search): RegExp | null {
  if (!s.text) return null;
  const plain = s.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(s.words ? "(?<![\\p{L}\\p{N}_])" + plain + "(?![\\p{L}\\p{N}_])" : plain, s.capitals ? "gu" : "giu");
}
